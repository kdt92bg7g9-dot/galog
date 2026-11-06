'use client';
import {useEffect,useRef} from 'react';
import {usePathname} from 'next/navigation';
import {currentScope} from '@/lib/storage';
export default function PageContinuity({uid}:{uid:string}){
 const path=usePathname();const first=useRef(true);
 useEffect(()=>{
  const key=()=>`assetly.tab.${uid}.scroll.${window.location.pathname}${window.location.search}`;
  const save=()=>{if(currentScope()!==uid)return;try{sessionStorage.setItem(key(),JSON.stringify({y:window.scrollY,at:Date.now()}));}catch{}};
  const hide=()=>{if(document.visibilityState==='hidden')save();};
  window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',hide);
  let cancelled=false,frame=0;const cancel=()=>{cancelled=true;cancelAnimationFrame(frame);};
  if(first.current){first.current=false;const navigation=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
   if(navigation?.type==='reload'||navigation?.type==='back_forward'){
    try{const value=JSON.parse(sessionStorage.getItem(key())??'null');if(value&&Number.isFinite(value.y)&&value.y>=0&&Date.now()-value.at<24*60*60*1000){const started=performance.now();const restore=()=>{if(cancelled||currentScope()!==uid)return;const enough=document.documentElement.scrollHeight-window.innerHeight>=value.y-2;if(enough){window.scrollTo({top:value.y,behavior:'instant' as ScrollBehavior});return;}if(performance.now()-started<5000)frame=requestAnimationFrame(restore);};frame=requestAnimationFrame(restore);}}catch{}
   }
  }
  for(const event of ['touchstart','pointerdown','wheel','keydown'])window.addEventListener(event,cancel,{passive:true});
  return()=>{window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',hide);for(const event of ['touchstart','pointerdown','wheel','keydown'])window.removeEventListener(event,cancel);cancel();};
 },[uid,path]);
 return null;
}
