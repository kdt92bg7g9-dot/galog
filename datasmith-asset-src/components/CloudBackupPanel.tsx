'use client';
import {useState,useEffect} from 'react';
import {listCloudCopies,saveCloudCopy,restoreCloudCopy,type CloudCopy} from '@/lib/supabase/cloudBackup';
import {loadPrefs} from '@/lib/storage';
export default function CloudBackupPanel(){
 const [copies,C]=useState<CloudCopy[]>([]),[message,M]=useState(''),[busy,B]=useState(false),[confirm,F]=useState('');
 async function run(fn:()=>Promise<void>){B(true);M('');try{await fn();}catch(e){M(e instanceof Error?e.message:'요청을 처리하지 못했습니다');}finally{B(false);}}
 return <section className="card card-pad"><h3 className="h-sec">사진까지 계정에 보관</h3><p className="sub mt-2">자산·처분·장부·사진·시세·판매 서식을 한 파일에 묶습니다. 내 계정만 열 수 있고 최근 3개를 보관합니다.</p>{<><button disabled={busy} className="btn-primary w-full mt-3" onClick={()=>void run(async()=>{const r=await saveCloudCopy();M(r.message);C(await listCloudCopies());})}>{busy?'처리 중입니다.':'사진 포함 계정 백업'}</button><button disabled={busy} className="btn-ghost w-full mt-2" onClick={()=>void run(async()=>{C(await listCloudCopies());M('백업 목록을 확인했습니다.');})}>계정 백업 목록 확인</button>{copies.map(c=><div key={c.name} className="border-b py-3"><p className="text-sm">{c.createdAt?new Date(c.createdAt).toLocaleString('ko-KR'):c.name}</p><p className="sub-2">{Math.round(c.bytes/1024)}KB</p><button disabled={busy} className="btn-ghost mt-2" onClick={()=>{if(confirm!==c.name){F(c.name);return;}void run(async()=>{const r=await restoreCloudCopy(c.name);F('');M(`복원 완료 · 자산 ${r.assets}개 · 사진 ${r.photos}장. 다른 화면에서 확인해 주세요.`);});}}>{confirm===c.name?'기록을 병합합니다 · 한 번 더 누르면 복원':'이 백업 복원'}</button></div>)}</>}<p role="status" className="sub mt-2 whitespace-pre-wrap">{message}</p><p className="sub-2 mt-2">로그인과 v1.5 SQL 적용이 필요합니다. 복원 전 파일 백업을 권장합니다. 실서버 업로드·다른 계정 접근 차단은 아직 검증 전입니다.</p></section>;
}
