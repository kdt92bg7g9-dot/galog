// Persistent per-account outbox. Server hydration must not enqueue writes.
export const COLLECTIONS=['assets','disposals','tx','prefs','workspace','xp','market','templates','photos','book'] as const;   // book: 가계부(수입·지출·예산) — 서버 SQL 1135
export type Collection=typeof COLLECTIONS[number];
export type SyncEntry={collection:Collection;id:string;value:unknown;deleted:boolean;revision:number;change_id:string};
export type Operation={collection:Collection;id:string;value:unknown;deleted:boolean;base:number;change_id:string};
export type Journal={initialized:boolean;pending:Record<string,Operation>;versions:Record<string,SyncEntry>;latest:Record<string,SyncEntry>;cleanup:string[]};
export const keyOf=(c:string,id:string)=>`${c}/${id}`;
export function emptyJournal():Journal{return {initialized:false,pending:{},versions:{},latest:{},cleanup:[]};}
export function readJournal(uid:string):Journal{try{return {...emptyJournal(),...JSON.parse(window.localStorage.getItem(`assetly.u.${uid}.outbox.v1`)??'{}')};}catch{return emptyJournal();}}
export function writeJournal(uid:string,j:Journal){window.localStorage.setItem(`assetly.u.${uid}.outbox.v1`,JSON.stringify(j));}
export function equivalent(a:unknown,b:unknown):boolean{
 const stable=(v:unknown):string=>{if(Array.isArray(v))return '['+v.map(stable).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable((v as Record<string,unknown>)[k])).join(',')+'}';return JSON.stringify(v);};return stable(a)===stable(b);
}
export function rows(value:unknown,collection:Collection):Record<string,unknown>{
 if(collection==='prefs'||collection==='workspace')return value?{main:value}:{};
 return Object.fromEntries((Array.isArray(value)?value:[]).filter(x=>x&&typeof x.id==='string').map(x=>[x.id,x]));
}
export function enqueueDiff(uid:string,collection:Collection,before:unknown,after:unknown){
 const a=rows(before,collection),b=rows(after,collection),j=readJournal(uid);
 for(const id of new Set([...Object.keys(a),...Object.keys(b)])){
  if(equivalent(a[id],b[id]))continue;
  const key=keyOf(collection,id),old=j.pending[key];
  j.pending[key]={collection,id,value:b[id]??null,deleted:!(id in b),base:old?.base??j.versions[key]?.revision??0,change_id:crypto.randomUUID()};
 }
 writeJournal(uid,j);
}
export function acknowledge(j:Journal,sent:Operation[],entries:SyncEntry[]):Journal{
 for(const entry of entries){const key=keyOf(entry.collection,entry.id);j.latest[key]=entry;const op=sent.find(o=>keyOf(o.collection,o.id)===key);if(op&&entry.change_id===op.change_id){j.versions[key]=entry;const current=j.pending[key];if(current?.change_id===op.change_id)delete j.pending[key];else if(current)current.base=entry.revision;}}
 return j;
}

let depth=0;
export const syncMuted=()=>depth>0;
export const beginSilent=()=>{depth++;};
export const endSilent=()=>{depth=Math.max(0,depth-1);};
