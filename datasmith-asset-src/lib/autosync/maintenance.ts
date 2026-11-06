const active=new Map<string,number>();
export function isMaintenance(uid:string){return (active.get(uid)??0)>0;}
export function beginMaintenance(uid:string){active.set(uid,(active.get(uid)??0)+1);let done=false;return()=>{if(done)return;done=true;active.set(uid,Math.max(0,(active.get(uid)??1)-1));if(typeof window!=='undefined')window.dispatchEvent(new Event('assetly-sync-retry'));};}
