// 사진(증빙) 저장소: IndexedDB
// localStorage 는 글자만 저장하고 용량이 약 5MB 라서 사진을 입력하면 저장이 실패합니다.
// 그래서 사진 알맹이(blob)는 IndexedDB 에 따로 넣고, 처분 기록과는 disposalId 로 연결합니다.
import type { EvidencePhoto } from './types';
import { currentScope } from './storage';
import {enqueueDiff,syncMuted} from './autosync/journal';

const DB_NAME = 'assetly_demo_media_v1';
const STORE = 'evidence';
const INDEX = 'by_disposal';

export type StoredEvidence = EvidencePhoto & { blob: Blob };

function hasIdb(): boolean {
  return typeof globalThis !== 'undefined' && typeof (globalThis as { indexedDB?: IDBFactory }).indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if(!currentScope()){reject(new Error('사진을 열려면 로그인해야 합니다.'));return;}
    if (!hasIdb()) {
      reject(new Error('사진 저장을 지원하지 않는 브라우저입니다. 사파리 최신 버전에서 열어 주시길 바랍니다.'));
      return;
    }
    const req = globalThis.indexedDB.open(currentScope() ? `${DB_NAME}_${currentScope()}` : DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex(INDEX, 'disposalId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('사진 저장소를 열지 못했습니다.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('사진을 저장하지 못했습니다.'));
    tx.onabort = () => reject(tx.error ?? new Error('사진 저장이 취소됐습니다.'));
  });
}

export async function saveEvidence(item:EvidencePhoto,blob:Blob,silent=false):Promise<boolean>{
 const uid=currentScope();if(!uid)return false;
 let old:StoredEvidence|null=null,changed=false;
 try{
  old=await getEvidence(item.id);if(currentScope()!==uid)return false;
  const db=await openDb();try{if(currentScope()!==uid)return false;const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put({...item,blob});await txDone(tx);changed=true;}finally{db.close();}
  if(!silent&&!syncMuted()&&typeof window!=='undefined'){if(currentScope()!==uid)return false;const before=old?(({blob,...meta})=>meta)(old):null;enqueueDiff(uid,'photos',before?[before]:[],[item]);window.dispatchEvent(new Event('assetly-data-change'));}
  return currentScope()===uid;
 }catch{
  if(changed&&currentScope()===uid&&!silent){if(old){const {blob,...meta}=old;await saveEvidence(meta,blob,true);}else await deleteEvidence(item.id,true);}
  return false;
 }
}

export async function listEvidence(disposalId: string): Promise<StoredEvidence[]> {
  try {
    const uid=currentScope();const db = await openDb();
    if(!uid||currentScope()!==uid){db.close();return [];}
    const tx = db.transaction(STORE, 'readonly');
    const index = tx.objectStore(STORE).index(INDEX);
    const rows = await new Promise<StoredEvidence[]>((resolve, reject) => {
      const req = index.getAll(disposalId);
      req.onsuccess = () => resolve((req.result ?? []) as StoredEvidence[]);
      req.onerror = () => reject(req.error ?? new Error('사진을 불러오지 못했습니다.'));
    });
    await txDone(tx);
    db.close();
    if(currentScope()!==uid)return [];
    return rows.sort((a, b) => (a.capturedAt < b.capturedAt ? -1 : 1));
  } catch {
    return [];
  }
}

export async function deleteEvidence(id:string,silent=false):Promise<boolean>{
 const uid=currentScope();if(!uid)return false;
 let old:StoredEvidence|null=null,changed=false;
 try{
  old=await getEvidence(id);if(currentScope()!==uid)return false;
  const db=await openDb();try{if(currentScope()!==uid)return false;const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(id);await txDone(tx);changed=true;}finally{db.close();}
  if(!silent&&!syncMuted()&&typeof window!=='undefined'){if(currentScope()!==uid)return false;const before=old?(({blob,...meta})=>meta)(old):null;enqueueDiff(uid,'photos',before?[before]:[],[]);window.dispatchEvent(new Event('assetly-data-change'));}
  return currentScope()===uid;
 }catch{
  if(changed&&old&&currentScope()===uid&&!silent){const {blob,...meta}=old;await saveEvidence(meta,blob,true);}
  return false;
 }
}

export async function deleteEvidenceForDisposal(disposalId:string):Promise<number>{
 const uid=currentScope();if(!uid)return 0;
 const rows=await listEvidence(disposalId);if(currentScope()!==uid)throw new Error('계정이 바뀌어 사진 삭제를 중단했습니다.');
 let count=0;for(const row of rows){if(currentScope()!==uid)throw new Error('계정이 바뀌어 사진 삭제를 중단했습니다.');if(!await deleteEvidence(row.id))throw new Error('사진을 삭제하지 못했습니다. 다시 시도해 주시길 바랍니다.');count++;}return count;
}

/** 기기에 남은 공간을 참고로 알려 줍니다. */
export async function storageUsage(): Promise<{ usedMB: number; quotaMB: number } | null> {
  try {
    const est = await navigator.storage?.estimate?.();
    if (!est || !est.quota) return null;
    return {
      usedMB: Math.round(((est.usage ?? 0) / (1024 * 1024)) * 10) / 10,
      quotaMB: Math.round(est.quota / (1024 * 1024)),
    };
  } catch {
    return null;
  }
}

export async function listAllEvidence():Promise<StoredEvidence[]>{
 const uid=currentScope();const db=await openDb();try{if(!uid||currentScope()!==uid)return [];const tx=db.transaction(STORE,'readonly');const all=await new Promise<StoredEvidence[]>((resolve,reject)=>{const req=tx.objectStore(STORE).getAll();req.onsuccess=()=>resolve(req.result??[]);req.onerror=()=>reject(req.error);});await txDone(tx);return currentScope()===uid?all:[];}finally{db.close();}
}
export async function getEvidence(id:string):Promise<StoredEvidence|null>{
 const uid=currentScope();if(!uid)return null;
 const db=await openDb();try{if(currentScope()!==uid)return null;const tx=db.transaction(STORE,'readonly');const row=await new Promise<StoredEvidence|undefined>((resolve,reject)=>{const req=tx.objectStore(STORE).get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});await txDone(tx);return currentScope()===uid?row??null:null;}finally{db.close();}
}
