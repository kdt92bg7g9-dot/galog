export type SessionIdentity={user:{id:string};expires_at?:number};
type Failure={status?:number;code?:string;name?:string;message?:string}|null;
type User={id:string;email?:string;email_confirmed_at?:string};
export type GuardClient={getSession:()=>Promise<{data:{session:SessionIdentity|null};error?:Failure}>;getUser:()=>Promise<{data:{user:User|null};error?:Failure}>};
export type GuardState={userId:string|null;checked:boolean;blocked:boolean;needsLogin:boolean;message:string};
export function terminalAuthError(error:Failure){return !!error&&(error.status===401||error.status===403||error.status===404||['bad_jwt','session_not_found','refresh_token_not_found','refresh_token_already_used','user_banned','user_not_found'].includes(error.code??'')||error.name==='AuthSessionMissingError');}
export function createSessionGuard(client:GuardClient,scope:(uid:string|null)=>void,publish:(state:GuardState)=>void,timeoutMs=15000){
 let alive=true,epoch=0,identity:string|null=null,expires=0,flight:Promise<void>|null=null,flightEpoch=-1;
 let state:GuardState={userId:null,checked:false,blocked:true,needsLogin:false,message:''};
 const emit=(patch:Partial<GuardState>)=>{if(!alive)return;state={...state,...patch};publish({...state});};
 function invalidate(message='로그인이 필요합니다.'){
  epoch++;identity=null;expires=0;scope(null);emit({userId:null,checked:true,blocked:true,needsLogin:true,message});
 }
 function suspendForAccountChange(){epoch++;identity=null;expires=0;scope(null);emit({userId:null,checked:false,blocked:true,needsLogin:false,message:'로그인 계정을 확인하고 있습니다.'});}
 function transient(){const usable=!!identity&&expires>Date.now()/1000;if(!usable)scope(null);emit({userId:identity,checked:true,blocked:!usable,needsLogin:false,message:usable?'연결을 다시 확인하고 있습니다.':'로그인을 확인할 수 없습니다. 연결 후 다시 시도해 주시길 바랍니다.'});}
 async function bounded<T>(request:Promise<T>):Promise<T>{let timer:ReturnType<typeof setTimeout>|undefined;try{return await Promise.race([request,new Promise<T>((_,reject)=>{timer=setTimeout(()=>reject(new Error('auth verification timeout')),timeoutMs);})]);}finally{if(timer)clearTimeout(timer);}}
 function verify(expectedId?:string):Promise<void>{
  if(!alive)return Promise.resolve();if(flight&&flightEpoch===epoch)return flight;
  const generation=epoch;flightEpoch=generation;
  const task=(async()=>{
   try{
    const stored=await bounded(client.getSession());if(!alive||generation!==epoch)return;
    if(stored.error){if(terminalAuthError(stored.error))invalidate();else transient();return;}
    const session=stored.data.session;if(!session){invalidate();return;}
    if(expectedId&&session.user.id!==expectedId){suspendForAccountChange();emit({checked:true,message:'계정 변경을 다시 확인해 주시길 바랍니다.'});return;}
    if(identity&&session.user.id!==identity){suspendForAccountChange();return verify(session.user.id);}
    const verified=await bounded(client.getUser());if(!alive||generation!==epoch)return;
    if(verified.error){if(terminalAuthError(verified.error))invalidate();else transient();return;}
    const user=verified.data.user;
    if(!user||user.id!==session.user.id||user.email&&!user.email_confirmed_at){invalidate('로그인을 다시 확인해 주시길 바랍니다.');return;}
    identity=user.id;expires=session.expires_at??0;scope(identity);emit({userId:identity,checked:true,blocked:false,needsLogin:false,message:''});
   }catch{if(alive&&generation===epoch)transient();}
  })();
  flight=task;void task.finally(()=>{if(flight===task)flight=null;});return task;
 }
 function event(event:string,session:SessionIdentity|null){
  if(!alive)return;
  if(event==='SIGNED_OUT'){invalidate();return;}
  if(session&&identity&&session.user.id!==identity)suspendForAccountChange();
  // Supabase callbacks must finish before getSession/getUser can acquire the auth lock.
  const generation=epoch;setTimeout(()=>{if(alive&&generation===epoch)void verify(session?.user.id);},0);
 }
 return {verify,event,getState:()=>({...state}),stop:()=>{alive=false;epoch++;}};
}
