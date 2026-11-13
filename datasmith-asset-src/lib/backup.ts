import {beginMaintenance} from './autosync/maintenance';
import {enqueueDiff} from './autosync/journal';
// 백업(내보내기) / 복구(가져오기)
// 기기 저장(localStorage + IndexedDB)만 쓰기 때문에, 브라우저를 삭제하면 데이터가 사라집니다.
// 그래서 "파일로 내려받기"가 유일한 안전장치입니다. 사진까지 함께 담습니다.
import { validateRecord, validateRows, safePhotoDataUrl } from './recordValidation';
import { MAX_BACKUP_BYTES } from './limits';
import type {
  Asset,
  DisposalCase,
  DisposalTransaction,
  EvidencePhoto,
  LifestylePreference,
  Workspace,
  XpEntry,
} from './types';
import {
  loadMarketSamples, saveMarketSamples, loadListingTemplates, saveListingTemplates, loadBook,
  currentScope, commitRecords,
  DEFAULT_PREFS,
  DEMO_WORKSPACE,
  loadAssets,
  loadDisposals,
  loadPrefs,
  loadTransactions,
  loadWorkspace,
  loadXp,
  saveAssets,
  saveDisposals,
  savePrefs,
  saveTransactions,
  saveWorkspace,
  saveXp,
} from './storage';
import { loadLocalComments, saveLocalComments, type Comment } from './comments';
import { deleteEvidence, listAllEvidence, deleteEvidenceForDisposal, listEvidence, saveEvidence } from './photos';

export const BACKUP_APP = 'assetly';
export const BACKUP_SCHEMA = 2;

export type BackupPhoto = { meta: EvidencePhoto; dataUrl: string };

export type BackupPayload = {
  app: string;
  schema: number;
  exportedAt: string;
  counts: { assets: number; disposals: number; transactions: number; photos: number };
  data: {
    assets: Asset[];
    disposals: DisposalCase[];
    transactions: DisposalTransaction[];
    xp: XpEntry[];
    prefs: LifestylePreference;
    workspace: Workspace;
    evidence: BackupPhoto[];
    market?: import('./types').MarketSample[];
    templates?: import('./storage').ListingTemplate[];
    comments?: Record<string, Comment[]>;
    /** 가계부(수입·지출·예산). 예전 백업 파일에는 없습니다 — 없으면 복원할 때 지금 가계부를 그대로 둡니다. */
    book?: import('./book').BookRow[];
  };
};

export function serializeBackup(payload: BackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

/** 백업 파일을 읽을 때 "우리 파일이 맞는지" 먼저 확인합니다. */
export function parseBackup(text: string): { ok: true; payload: BackupPayload } | { ok: false; error: string } {
  if(new Blob([text]).size>MAX_BACKUP_BYTES)return {ok:false,error:'백업 파일은 25MB 이하만 불러올 수 있습니다.'};
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'JSON 파일이 아니거나 내용이 깨졌습니다.' };
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: '파일 내용이 비어 있습니다.' };

  const obj = raw as Partial<BackupPayload>;
  if (obj.app !== BACKUP_APP) return { ok: false, error: 'DATASMITH Asset 백업 파일이 아닙니다.' };
  if (typeof obj.schema !== 'number') return { ok: false, error: '백업 형식 번호가 없습니다.' };
  if (!Number.isInteger(obj.schema)||obj.schema<1)return {ok:false,error:'올바르지 않은 백업 형식 번호입니다.'};
  if (obj.schema > BACKUP_SCHEMA) {
    return { ok: false, error: '더 새로운 버전에서 만든 파일입니다. 앱을 업데이트한 뒤 다시 시도해 주시길 바랍니다.' };
  }
  const d = obj.data;
  if (!d || typeof d !== 'object') return { ok: false, error: '데이터 부분이 없습니다.' };
  if (!Array.isArray(d.assets) || !Array.isArray(d.disposals)) {
    return { ok: false, error: '자산·처분 기록 목록이 없습니다.' };
  }

  const lists=[['assets',d.assets],['disposals',d.disposals],['tx',d.transactions??[]],['xp',d.xp??[]],['market',d.market??[]],['templates',d.templates??[]]] as const;
  for(const [collection,rows]of lists)if(!validateRows(collection,rows))return {ok:false,error:`${collection} 기록 형식이 잘못되었거나 번호가 중복됩니다. 원본 기록은 변경하지 않았습니다.`};
  if(d.book!==undefined&&!validateRows('book',d.book))return {ok:false,error:'가계부 기록 형식이 잘못되었거나 번호가 중복됩니다. 원본 기록은 변경하지 않았습니다.'};
  if(d.prefs&&!validateRecord('prefs',d.prefs))return {ok:false,error:'설정 데이터 형식이 올바르지 않습니다.'};
  if(d.workspace&&!validateRecord('workspace',d.workspace))return {ok:false,error:'개인 공간 데이터 형식이 올바르지 않습니다.'};
  if(d.evidence!==undefined&&!Array.isArray(d.evidence))return {ok:false,error:'사진 목록 형식이 올바르지 않습니다.'};
  const photoIds=new Set<string>();
  for(const e of d.evidence??[]){if(!e||!validateRecord('photos',e.meta)||!safePhotoDataUrl(e.dataUrl)||photoIds.has(e.meta.id))return {ok:false,error:'사진 파일이 손상되었거나 지원하지 않는 형식입니다. 복원하지 않았습니다.'};photoIds.add(e.meta.id);}
  const comments: Record<string, Comment[]> = {};
  if (d.comments && typeof d.comments === 'object' && !Array.isArray(d.comments)) {
    let total = 0;
    for (const [rid, rows] of Object.entries(d.comments)) {
      if (rid.length > 100 || !Array.isArray(rows)) continue;
      const ok = rows.filter((r): r is Comment => Boolean(r) && typeof (r as Comment).id === 'string' && typeof (r as Comment).body === 'string' && typeof (r as Comment).createdAt === 'string').slice(0, 200);
      if (ok.length && total + ok.length <= 5000) { comments[rid] = ok; total += ok.length; }
    }
  }
  const payload: BackupPayload = {
    app: BACKUP_APP,
    schema: obj.schema,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    counts: {
      assets: d.assets.length,
      disposals: d.disposals.length,
      transactions: Array.isArray(d.transactions) ? d.transactions.length : 0,
      photos: Array.isArray(d.evidence) ? d.evidence.length : 0,
    },
    data: {
      assets: d.assets,
      disposals: d.disposals,
      transactions: Array.isArray(d.transactions) ? d.transactions : [],
      xp: Array.isArray(d.xp) ? d.xp : [],
      prefs: d.prefs ?? DEFAULT_PREFS,
      workspace: d.workspace ?? DEMO_WORKSPACE,
      evidence: Array.isArray(d.evidence) ? d.evidence : [],
      market: Array.isArray(d.market) ? d.market : [],
      templates: Array.isArray(d.templates) ? d.templates : [],
      comments,
      ...(Array.isArray(d.book) ? { book: d.book } : {}),
    },
  };
  return { ok: true, payload };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('사진을 읽지 못했습니다.'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(head ?? '')?.[1] ?? 'image/jpeg';
  const bin = typeof atob === 'function' ? atob(body ?? '') : '';
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** 지금 이 기기에 저장된 내용을 한 덩어리로 모읍니다. */
export async function collectBackup(): Promise<BackupPayload> {
  const owner=currentScope();
  const ensureOwner=()=>{if(!owner||currentScope()!==owner)throw new Error('로그인 계정이 바뀌어 백업을 중단했습니다.');};
  ensureOwner();
  const assets = loadAssets();
  const disposals = loadDisposals();
  const transactions = loadTransactions();
  const xp = loadXp();
  const prefs = loadPrefs();
  const workspace = loadWorkspace();

  const evidence: BackupPhoto[] = [];
  for (const d of disposals) {
    ensureOwner();
    const rows = await listEvidence(d.id);
    ensureOwner();
    for (const r of rows) {
      const { blob, ...meta } = r;
      try {
        const dataUrl=await blobToDataUrl(blob);
        ensureOwner();
        evidence.push({ meta: meta as EvidencePhoto, dataUrl });
      } catch {
        throw new Error('사진을 읽지 못해 백업을 중단했습니다.');
      }
    }
  }

  const comments: Record<string, Comment[]> = {};
  for (const id of [...assets.map((a) => a.id), ...disposals.map((x) => x.id), ...transactions.map((t) => t.id)]) {
    const list = loadLocalComments(id);
    if (list.length) comments[id] = list;
  }

  return {
    app: BACKUP_APP,
    schema: BACKUP_SCHEMA,
    exportedAt: new Date().toISOString(),
    counts: {
      assets: assets.length,
      disposals: disposals.length,
      transactions: transactions.length,
      photos: evidence.length,
    },
    data: { assets, disposals, transactions, xp, prefs, workspace, evidence, market:loadMarketSamples(),templates:loadListingTemplates(), comments, book:loadBook() },
  };
}

export type RestoreResult = {
  assets: number;
  disposals: number;
  transactions: number;
  photos: number;
  photoFailures: number;
};

/**
 * 백업을 되돌려 입력합니다.
 * mode='replace'  : 지금 내용을 모두 삭제하고 백업 내용으로 교체
 * mode='merge'    : 같은 id 는 백업 내용으로 덮고, 새 항목은 추가
 */
export async function restoreBackup(payload:BackupPayload,mode:'replace'|'merge'='replace'):Promise<RestoreResult>{
 const uid=currentScope();if(!uid)throw new Error('로그인이 필요합니다.');
 const check=parseBackup(serializeBackup(payload));if(!check.ok)throw new Error(check.error);
 const d=check.payload.data,finish=beginMaintenance(uid);
 const ensure=()=>{if(currentScope()!==uid)throw new Error('계정이 바뀌어 복원을 중단했습니다.');};
 const journalKey=`assetly.u.${uid}.outbox.v1`,oldJournal=window.localStorage.getItem(journalKey);
 const merge=<T extends {id:string}>(a:T[],b:T[])=>Array.from(new Map([...a,...b].map(v=>[v.id,v])).values());
 const assets=mode==='merge'?merge(loadAssets(),d.assets):d.assets;
 const disposals=mode==='merge'?merge(loadDisposals(),d.disposals):d.disposals;
 const transactions=mode==='merge'?merge(loadTransactions(),d.transactions):d.transactions;
 let before:Awaited<ReturnType<typeof listAllEvidence>>=[];let touched=false;
 try{
  before=await listAllEvidence();ensure();
  const nextIds=new Set(d.evidence.map(e=>e.meta.id));
  for(const e of d.evidence){ensure();const {storagePath:ignoredPath,...meta}=e.meta as EvidencePhoto&{storagePath?:string};touched=true;if(!await saveEvidence(meta,dataUrlToBlob(e.dataUrl),true))throw new Error('사진 복원 실패. 기존 기록을 복구합니다.');ensure();}
  if(mode==='replace')for(const old of before){ensure();if(!nextIds.has(old.id)){touched=true;if(!await deleteEvidence(old.id,true))throw new Error('이전 사진 정리에 실패했습니다.');}}
  const after=await listAllEvidence();ensure();
  enqueueDiff(uid,'photos',before.map(({blob,...meta})=>meta),after.map(({blob,...meta})=>meta));
  const ok=commitRecords({assets,disposals,tx:transactions,xp:mode==='merge'?merge(loadXp(),d.xp):d.xp,market:mode==='merge'?merge(loadMarketSamples(),d.market??[]):d.market??[],templates:mode==='merge'?merge(loadListingTemplates(),d.templates??[]):d.templates??[],prefs:d.prefs,workspace:d.workspace,...(d.book?{book:mode==='merge'?merge(loadBook(),d.book):d.book}:{})});
  if(!ok)throw new Error('복원 기록 저장하지 못했습니다. 원본 백업을 보관해 주시길 바랍니다.');
  for(const [rid,list] of Object.entries(d.comments??{})){const cur=mode==='merge'?loadLocalComments(rid):[];saveLocalComments(rid,merge(cur,list).slice(0,200));}
  return {assets:assets.length,disposals:disposals.length,transactions:transactions.length,photos:d.evidence.length,photoFailures:0};
 }catch(e){
  if(currentScope()===uid){
   if(touched){const now=await listAllEvidence();ensure();const ids=new Set(before.map(x=>x.id));for(const row of now){ensure();if(!ids.has(row.id))await deleteEvidence(row.id,true);}for(const old of before){ensure();const {blob,...meta}=old;if(!await saveEvidence(meta,blob,true))throw new Error('사진 원상복구에도 실패했습니다. 원본 백업 파일을 반드시 보관해 주시길 바랍니다.');}}
   if(oldJournal===null)window.localStorage.removeItem(journalKey);else window.localStorage.setItem(journalKey,oldJournal);
  }
  throw e;
 }finally{finish();}
}

/** 이 기기의 Asset 데이터를 전부 삭제합니다. (백업 파일은 남아 있습니다) */
export async function clearAllData():Promise<void>{
 await restoreBackup({app:BACKUP_APP,schema:BACKUP_SCHEMA,exportedAt:new Date().toISOString(),counts:{assets:0,disposals:0,transactions:0,photos:0},data:{assets:[],disposals:[],transactions:[],xp:[],prefs:DEFAULT_PREFS,workspace:loadWorkspace(),evidence:[],market:[],templates:[],book:[]}},'replace');
}

export function backupFileName(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  // 파일명은 현재 서비스명(asset)을 씁니다. JSON 내부 app:'assetly'는 기존 백업 복원용 legacy 식별자라 그대로 둡니다.
  return `asset-backup-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.json`;
}
