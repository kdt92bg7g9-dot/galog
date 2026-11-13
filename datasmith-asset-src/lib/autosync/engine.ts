import {isMaintenance} from './maintenance';
import {getSupabase} from '../supabase/client';
import {currentScope,loadAssets,loadDisposals,loadTransactions,loadPrefs,loadWorkspace,loadXp,loadMarketSamples,loadListingTemplates,loadBook} from '../storage';
import {assetFromRow,disposalFromRow,txFromRow} from '../supabase/sync';
import {listAllEvidence,saveEvidence,deleteEvidence,getEvidence} from '../photos';
import {COLLECTIONS,beginSilent,endSilent,syncMuted,readJournal,writeJournal,enqueueDiff,acknowledge,keyOf,equivalent,type Collection,type SyncEntry,type Operation} from './journal';
import {validateRecord} from '../recordValidation';
import type {EvidencePhoto} from '../types';
export type AutoStatus={state:'starting'|'saving'|'saved'|'offline'|'error'|'conflict';pending:number;message:string;lastSaved?:string;conflicts:string[]};
let status:AutoStatus={state:'starting',pending:0,message:'자동 저장 준비 중',conflicts:[]};
export const getAutoStatus=()=>status;
function notify(p:Partial<AutoStatus>){status={...status,...p};window.dispatchEvent(new Event('assetly-sync-status'));}
export const syncIsMuted=syncMuted;
function accountData():Record<string,unknown>{return {assets:loadAssets(),disposals:loadDisposals(),tx:loadTransactions(),prefs:loadPrefs(),workspace:loadWorkspace(),xp:loadXp(),market:loadMarketSamples(),templates:loadListingTemplates(),book:loadBook()};}
export function startAutoSync(uid:string){
 const sb=getSupabase();if(!sb)return()=>{};
 notify({state:'starting',pending:Object.keys(readJournal(uid).pending).length,message:'자동 저장 준비 중',conflicts:[],lastSaved:undefined});
 let active=true,busy=false,timer:ReturnType<typeof setTimeout>|undefined,again=false,remoteDeferred=false;
 const valid=()=>active&&currentScope()===uid;
 const assert=()=>{if(!valid())throw new Error('계정이 바뀌어 자동 저장을 중단했습니다.');};
 const schedule=(delay=500)=>{if(!valid())return;if(timer)clearTimeout(timer);timer=setTimeout(()=>void flush(),delay);};
 async function rpc(ops:Operation[]){
  const {data,error}=await sb!.rpc('sync_account_changes',{ops}).abortSignal(AbortSignal.timeout(20000));assert();
  if(error)throw new Error(error.message.includes('sync_account_changes')?'자동 저장 SQL을 먼저 적용해 주시길 바랍니다. 기기 기록은 보관 중입니다.':error.message);
  return data as {revision:number;entries:Record<string,SyncEntry>;conflicts:{key:string}[]};
 }
 async function initialize(){
  let j=readJournal(uid);if(j.initialized)return;
  const snapshot=await rpc([]);assert();
  // Preserve existing local records. Missing values are never interpreted as deletions during first sync.
  const local=accountData();
  for(const c of COLLECTIONS.filter(c=>c!=='photos')){enqueueDiff(uid,c,{},local[c]);}
  const photos=await listAllEvidence();assert();enqueueDiff(uid,'photos',[],photos.map(({blob,...meta})=>meta));
  if(Object.keys(snapshot.entries).length===0){
   // Import previous manual cloud rows once, without overwriting nonempty local records.
   const [a,d,t]=await Promise.all([sb!.from('assets').select('*'),sb!.from('disposals').select('*'),sb!.from('transactions').select('*')]);assert();
   if(a.error||d.error||t.error)throw new Error('이전 계정 기록 조회에 실패해 초기 자동 저장을 보류했습니다.');
   for(const [c,values]of [['assets',(a.data??[]).map(assetFromRow)],['disposals',(d.data??[]).map(disposalFromRow)],['tx',(t.data??[]).map(txFromRow)]] as [Collection,{id:string}[]][]){
    const ids=new Set((local[c] as {id:string}[]).map(x=>x.id));enqueueDiff(uid,c,[],values.filter(x=>!ids.has(x.id)));
   }
  }
  // A fresh device must not reset remote preferences to the app defaults.
  j=readJournal(uid);
  for(const c of ['prefs','workspace'] as Collection[]){if(localStorage.getItem(`assetly.u.${uid}.${c}`)===null)delete j.pending[keyOf(c,'main')];}
  // Identical cached records need no write; differing existing records become explicit conflicts.
  for(const [key,op]of Object.entries(j.pending)){const remote=snapshot.entries[key];if(remote&&!op.deleted&&!remote.deleted&&equivalent(op.value,remote.value))delete j.pending[key];}
  j.versions=snapshot.entries;j.latest=snapshot.entries;j.initialized=true;writeJournal(uid,j);
 }
 async function preparePhotos(){
  const j=readJournal(uid);
  for(const [key,op]of Object.entries(j.pending)){
   if(op.collection!=='photos'||op.deleted)continue;
   const value=op.value as EvidencePhoto&{storagePath?:string};if(value.storagePath?.startsWith(uid+'/'))continue;
   const photo=await getEvidence(op.id);assert();if(!photo)throw new Error('전송할 사진을 기기에서 찾지 못했습니다.');
   const path=`${uid}/autosave/${op.id}/${op.change_id}.jpg`;
   const result=await sb!.storage.from('evidence').upload(path,photo.blob,{contentType:photo.mime,upsert:false});assert();
   if(result.error&&!result.error.message.toLowerCase().includes('already exists'))throw new Error(`사진 자동 저장 실패: ${result.error.message}`);
   const latest=readJournal(uid);if(latest.pending[key]?.change_id===op.change_id){latest.pending[key].value={...value,storagePath:path};writeJournal(uid,latest);}
  }
 }
 async function hydrate(entries:Record<string,SyncEntry>){
  assert();if(isMaintenance(uid))return;const j=readJournal(uid);const combined={...entries};
  for(const [key,op]of Object.entries(j.pending))combined[key]={...op,revision:op.base};
  const data:Record<string,unknown>={};for(const c of COLLECTIONS){const rows=Object.values(combined).filter(e=>e.collection===c&&!e.deleted).map(e=>e.value);data[c]=(c==='prefs'||c==='workspace')?rows[0]??null:rows;}
  for(const c of COLLECTIONS){const rows=(c==='prefs'||c==='workspace')?[data[c]]:data[c] as unknown[];for(const row of rows){if(row!==null&&!validateRecord(c,row))throw new Error('계정 기록 형식이 올바르지 않습니다. 기기 원본을 보관하고 파일 백업을 만들어 주시길 바랍니다.');}}
  let photosChanged=false;
  const changed=COLLECTIONS.filter(c=>c!=='photos').some(c=>data[c]!==null&&!equivalent(JSON.parse(localStorage.getItem(`assetly.u.${uid}.${c}`)??'null'),data[c]));
  const editing=document.activeElement instanceof HTMLInputElement||document.activeElement instanceof HTMLTextAreaElement||document.activeElement instanceof HTMLSelectElement;
  if(changed&&(editing||document.querySelector('[data-unsaved="true"]'))){remoteDeferred=true;notify({message:'다른 기기 변경이 있습니다. 입력을 마친 뒤 반영됩니다.'});return;}
  // Individual remote photo writes are silent; user edits are never globally muted.
  try{
   for(const c of COLLECTIONS.filter(c=>c!=='photos'))if(data[c]!==null)localStorage.setItem(`assetly.u.${uid}.${c}`,JSON.stringify(data[c]));
   for(const raw of data.photos as (EvidencePhoto&{storagePath?:string})[]){
    if(!raw.storagePath)continue;const existing=await getEvidence(raw.id);assert();
    if(existing&&(raw.sha256?existing.sha256===raw.sha256:(existing as EvidencePhoto&{storagePath?:string}).storagePath===raw.storagePath))continue;
    if(!raw.storagePath.startsWith(uid+'/'))throw new Error('다른 계정의 사진 경로를 거부했습니다.');
    const r=await sb!.storage.from('evidence').download(raw.storagePath);assert();if(r.error)throw new Error('사진을 불러오지 못했습니다');
    const newest=readJournal(uid);if(newest.pending[keyOf('photos',raw.id)]||isMaintenance(uid))continue;
    if(!await saveEvidence(raw,r.data,true))throw new Error('사진 기기 저장 실패');photosChanged=true;
   }
   for(const e of Object.values(entries)){if(e.collection==='photos'&&e.deleted&&!j.pending[keyOf('photos',e.id)]){assert();const oldPhoto=await getEvidence(e.id);assert();if(oldPhoto){await deleteEvidence(e.id,true);photosChanged=true;}}}
  }finally{/* no global mute across async work */}
  const applied=readJournal(uid);applied.versions=entries;writeJournal(uid,applied);
  remoteDeferred=false;if(changed||photosChanged)window.dispatchEvent(new Event('assetly-remote-change'));
 }
 async function flush(){
  if(navigator.locks){await navigator.locks.request(`assetly-sync-${uid}`,{ifAvailable:true},async lock=>{if(lock)await flushLocked();});}else await flushLocked();
 }
 async function flushLocked(){
  if(!valid()||isMaintenance(uid))return;if(busy){again=true;return;}if(!navigator.onLine){notify({state:'offline',message:'인터넷 연결을 기다리는 중 · 변경은 기기에 보관됩니다.',pending:Object.keys(readJournal(uid).pending).length});return;}
  busy=true;const waiting=Object.keys(readJournal(uid).pending).length;notify({state:waiting?'saving':status.lastSaved?'saved':'starting',pending:waiting,message:waiting?'계정에 자동 저장 중':status.lastSaved?'계정에 저장됨':'계정 기록 확인 중'});
  try{
   await initialize();assert();await preparePhotos();assert();
   const sent=Object.values(readJournal(uid).pending).slice(0,200);const response=await rpc(sent);assert();
   const j0=readJournal(uid);const cleanup:string[]=[];
   for(const op of sent){if(op.collection!=='photos')continue;const key=keyOf(op.collection,op.id),accepted=response.entries[key];if(accepted?.change_id!==op.change_id)continue;const oldPath=(j0.versions[key]?.value as {storagePath?:string}|undefined)?.storagePath;const newPath=(op.value as {storagePath?:string}|null)?.storagePath;if(oldPath&&(op.deleted||oldPath!==newPath))cleanup.push(oldPath);}
   const j=acknowledge(j0,sent,Object.values(response.entries));j.cleanup=[...new Set([...j.cleanup,...cleanup])];writeJournal(uid,j);
   // Confirmed writes remain acknowledged even if later photo download fails.
   await hydrate(response.entries);assert();
   const cleanupPaths=readJournal(uid).cleanup;
   if(cleanupPaths.length){if(cleanupPaths.some(path=>!path.startsWith(uid+'/')))throw new Error('잘못된 사진 정리 경로를 거부했습니다.');const removed=await sb!.storage.from('evidence').remove(cleanupPaths);assert();if(removed.error)throw new Error('사진 변경은 저장했지만 이전 사진 파일 정리를 재시도해야 합니다.');const latest=readJournal(uid);latest.cleanup=latest.cleanup.filter(p=>!cleanupPaths.includes(p));writeJournal(uid,latest);}
   const conflicts=response.conflicts.map(c=>c.key);const pending=Object.keys(readJournal(uid).pending).length;
   notify({state:conflicts.length?'conflict':pending?'saving':'saved',pending,conflicts,lastSaved:pending?status.lastSaved:new Date().toISOString(),message:conflicts.length?'동일한 기록이 다른 기기에서 바뀌었습니다. 저장할 내용을 선택해 주시길 바랍니다.':pending?'남은 변경 자동 전송 중':remoteDeferred?'다른 기기 변경은 입력을 마치면 반영됩니다.':'계정에 저장됨'});
   if(pending&&!conflicts.length)again=true;
  }catch(e){if(valid())notify({state:navigator.onLine?'error':'offline',pending:Object.keys(readJournal(uid).pending).length,message:e instanceof Error?e.message:'자동 저장 실패 · 다시 시도합니다.'});}
  finally{busy=false;if(again&&valid()){again=false;schedule(300);}}
 }
 const changed=()=>{if(!syncIsMuted()&&valid()){const pending=Object.keys(readJournal(uid).pending).length;if(pending)notify({state:navigator.onLine?'saving':'offline',pending,message:navigator.onLine?'계정 저장 대기 중':'인터넷 연결 대기 · 미전송 변경 보관 중'});schedule();}};const online=()=>schedule(0);const focus=()=>schedule(0);const blur=()=>{if(remoteDeferred)schedule(0);};
 window.addEventListener('assetly-data-change',changed);window.addEventListener('assetly-sync-retry',online);window.addEventListener('online',online);window.addEventListener('focus',focus);window.addEventListener('storage',changed);window.addEventListener('focusout',blur);
 // The notification is only a hint; every download remains protected by RLS and the RPC.
 const channel=sb.channel(`account-autosave-${uid}`).on('postgres_changes',{event:'UPDATE',schema:'public',table:'account_sync_state',filter:`user_id=eq.${uid}`},()=>schedule(300)).subscribe();
 const poll=setInterval(()=>schedule(0),15000);schedule(0);
 return()=>{active=false;if(timer)clearTimeout(timer);clearInterval(poll);window.removeEventListener('assetly-data-change',changed);window.removeEventListener('assetly-sync-retry',online);window.removeEventListener('online',online);window.removeEventListener('focus',focus);window.removeEventListener('storage',changed);window.removeEventListener('focusout',blur);void sb.removeChannel(channel);};
}
export function resolveSyncConflict(uid:string,key:string,choice:'local'|'server'){
 if(currentScope()!==uid)return;const j=readJournal(uid);if(choice==='server')delete j.pending[key];else if(j.pending[key]){j.pending[key].base=j.latest[key]?.revision??j.versions[key]?.revision??0;j.pending[key].change_id=crypto.randomUUID();}writeJournal(uid,j);window.dispatchEvent(new Event('assetly-sync-retry'));
}
