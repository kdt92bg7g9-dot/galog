'use client';
import {useEffect,useState} from 'react';
import {usePathname} from 'next/navigation';
import Link from 'next/link';
import {getSupabase} from '@/lib/supabase/client';
import {currentScope,setDataScope} from '@/lib/storage';
import {createSessionGuard,type GuardState} from '@/lib/supabase/sessionGuard';
import {goToLogin} from '@/lib/authNavigation';
import BottomNav from './BottomNav';
import RegisterFab from './RegisterFab';
import AutoSync from './AutoSync';
import PageContinuity from './PageContinuity';
import CommentNotifications from './CommentNotifications';
const PUBLIC_PATHS=new Set(['/login','/reset','/privacy','/terms']);
export function isPublicPath(path:string){return (path==='/auth-login.html'||path==='/auth-login'||path==='/auth-login/')||PUBLIC_PATHS.has(path.replace(/\/index\.html$/,'').replace(/\/$/,'')||'/');}
export default function AuthGate({children}:{children:React.ReactNode}){
 const path=usePathname()||'/',publicPage=isPublicPath(path);
 const [state,S]=useState<GuardState>({userId:null,checked:false,blocked:true,needsLogin:false,message:''});
 useEffect(()=>{
  const sb=getSupabase();if(!sb){S({userId:null,checked:true,blocked:true,needsLogin:false,message:'계정 연결이 준비되지 않았습니다. 관리자에게 문의해 주시길 바랍니다.'});return;}
  const guard=createSessionGuard(sb.auth,setDataScope,S);void guard.verify();
  const sub=sb.auth.onAuthStateChange((event,session)=>guard.event(event,session));
  const resume=()=>{if(document.visibilityState==='visible')void guard.verify();};
  const show=()=>void guard.verify();
  window.addEventListener('pageshow',show);window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);window.addEventListener('assetly-auth-retry',show);
  return()=>{guard.stop();sub.data.subscription.unsubscribe();window.removeEventListener('pageshow',show);window.removeEventListener('focus',resume);document.removeEventListener('visibilitychange',resume);window.removeEventListener('assetly-auth-retry',show);};
 },[]);
 useEffect(()=>{if(!publicPage&&state.needsLogin)goToLogin('login_required',window.location.pathname+window.location.search);},[publicPage,state.needsLogin,path]);
 if(publicPage)return <div className="mx-auto max-w-xl px-4" style={{paddingTop:"calc(env(safe-area-inset-top) + 16px)",paddingBottom:"calc(env(safe-area-inset-bottom) + 16px)"}}>{children}</div>;
 if(state.blocked||!state.userId||currentScope()!==state.userId)return <main className="mx-auto max-w-xl px-6" role="status" style={{paddingTop:"calc(env(safe-area-inset-top) + 24px)"}}>{state.checked?<h1 className="h-sec">로그인 확인이 필요합니다.</h1>:null}{state.checked?<p className="sub mt-2">{state.message||'로그인한 계정의 기록만 열 수 있습니다.'}</p>:null}{state.checked&&!state.needsLogin?<button className="btn-primary mt-3" onClick={()=>window.dispatchEvent(new Event('assetly-auth-retry'))}>연결 다시 확인</button>:null}{state.needsLogin?<Link prefetch={false} className="btn-primary mt-3" href="/login/">로그인 · 회원가입</Link>:null}</main>;
 return <><AutoSync key={state.userId} uid={state.userId}/><CommentNotifications key={`n-${state.userId}`} uid={state.userId}/><PageContinuity uid={state.userId}/><div key={state.userId} className="mx-auto w-full max-w-xl px-4 sm:max-w-3xl sm:px-6 lg:max-w-5xl" style={{paddingTop:"calc(env(safe-area-inset-top) + 14px)",paddingBottom:"calc(env(safe-area-inset-bottom) + 28px)"}}>{children}</div><BottomNav/><RegisterFab/></>;
}
