import {useCallback,useEffect,useRef,useState,type SetStateAction} from 'react';
import {currentScope} from './storage';
const MAX_AGE=24*60*60*1000;
export const draftKey=(uid:string,name:string)=>`assetly.tab.${uid}.draft.${name}`;
function compatible(base:unknown,value:unknown):boolean{
 if(base===null)return value===null||typeof value==='object';
 if(Array.isArray(base))return Array.isArray(value);
 if(typeof base==='object')return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(base as Record<string,unknown>).every(([k,v])=>compatible(v,(value as Record<string,unknown>)[k]));
 return typeof base===typeof value;
}
export function readSessionDraft<T>(uid:string|null,name:string,fallback:T):T{
 if(!uid||typeof window==='undefined')return fallback;
 try{const text=window.sessionStorage.getItem(draftKey(uid,name));if(!text)return fallback;const raw=JSON.parse(text);if(raw.uid!==uid||typeof raw.at!=='number'||Date.now()-raw.at>MAX_AGE||raw.at>Date.now()+60000||!compatible(fallback,raw.value))return fallback;return raw.value as T;}catch{return fallback;}
}
export function writeSessionDraft(uid:string|null,name:string,value:unknown){if(!uid||typeof window==='undefined')return;try{window.sessionStorage.setItem(draftKey(uid,name),JSON.stringify({uid,at:Date.now(),value}));}catch{/* Keeping the live screen still works if storage is full or disabled. */}}
export function removeSessionDraft(uid:string|null,name:string){if(uid&&typeof window!=='undefined')try{window.sessionStorage.removeItem(draftKey(uid,name));}catch{}}
export function useSessionDraft<T>(name:string,initial:T){
 const uid=currentScope();const [value,S]=useState<T>(()=>readSessionDraft(uid,name,initial));const latest=useRef(value),enabled=useRef(false);latest.current=value;
 const update=useCallback((next:SetStateAction<T>)=>{const result=typeof next==='function'?(next as (old:T)=>T)(latest.current):next;latest.current=result;enabled.current=true;writeSessionDraft(uid,name,result);S(result);},[uid,name]);
 const clear=useCallback(()=>{enabled.current=false;removeSessionDraft(uid,name);},[uid,name]);
 useEffect(()=>{const persist=()=>{if(enabled.current&&currentScope()===uid)writeSessionDraft(uid,name,latest.current);};const hide=()=>{if(document.visibilityState==='hidden')persist();};window.addEventListener('pagehide',persist);document.addEventListener('visibilitychange',hide);return()=>{window.removeEventListener('pagehide',persist);document.removeEventListener('visibilitychange',hide);};},[uid,name]);
 return [value,update,clear] as const;
}
