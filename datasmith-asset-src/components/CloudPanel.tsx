'use client';
import {goToLogin} from '@/lib/authNavigation';
import {useEffect,useState} from 'react';
import {currentSession,signOut} from '@/lib/supabase/auth';
import {setDataScope} from '@/lib/storage';
import {diagnose,type Diagnosis} from '@/lib/supabase/health';
export default function CloudPanel(){
 const [email,E]=useState(''),[diag,D]=useState<Diagnosis|null>(null),[message,M]=useState(''),[busy,B]=useState(false);
 async function refresh(){try{const s=await currentSession();E(s?.email??'');D(await diagnose(s?.email));}catch{M('연결 진단을 확인하지 못했습니다.');}}
 useEffect(()=>{void refresh();},[]);
 return <section className="card card-pad"><h3 className="h-sec">내 계정</h3><p className="sub mt-2">{email?`${email}로 로그인되어 있습니다.`:'로그인 확인 중'}</p><p className="sub mt-2">자산·처분·거래·사진·시세·서식 변경을 자동으로 계정에 저장합니다. 저장 여부는 오른쪽 하단 표시로 확인해 주시길 바랍니다.</p><p className="sub-2 mt-1">다른 기기의 변경은 실시간 연결 또는 약 15초 간격으로 확인합니다. 충돌 시 자동 덮어쓰기 대신 선택을 요청합니다.</p><button disabled={busy} className="btn-ghost mt-3" onClick={async()=>{B(true);try{const r=await signOut();if(!r.ok){M(r.message);return;}setDataScope(null);goToLogin('logged_out');}catch{M('로그아웃을 처리하지 못했습니다. 다시 시도해 주시길 바랍니다.');}finally{B(false);}}}>로그아웃</button><details className="mt-3"><summary className="text-sm cursor-pointer">연결 진단</summary><button className="btn-ghost mt-2" onClick={()=>void refresh()}>다시 확인</button>{diag?.checks.map(c=><div key={c.key} className="border-b py-2 text-sm"><strong>{c.label} · {c.ok?'응답 확인':'확인 필요.'}</strong><p className="sub-2">{c.detail}</p></div>)}</details><p role="status" className="sub mt-2">{message}</p></section>;
}
