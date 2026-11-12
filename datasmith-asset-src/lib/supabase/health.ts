// 응답으로 확인한 범위만 안내합니다. 공개 키는 로그인 토큰으로 쓰지 않습니다.
import {SUPABASE_KEY,SUPABASE_URL,configProblem,isConfigured,getSupabase} from './client';
export type Check={key:string;label:string;ok:boolean;detail:string;fix?:string};
export type Diagnosis={configured:boolean;allOk:boolean;checks:Check[];signedInEmail?:string};
async function request(path:string,token?:string,body?:unknown){const res=await fetch(`${SUPABASE_URL}${path}`,{method:body?'POST':'GET',headers:{apikey:SUPABASE_KEY,...(token?{Authorization:`Bearer ${token}`} : {}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});return {status:res.status,body:await res.json().catch(()=>null)};}
export async function diagnose(signedInEmail?:string):Promise<Diagnosis>{
 const checks:Check[]=[];const problem=configProblem();
 checks.push({key:'env',label:'연결 설정',ok:isConfigured()&&!problem,detail:problem??'URL·공개 키가 들어 있습니다.'});
 if(!isConfigured()||problem)return {configured:false,allOk:false,checks,signedInEmail};
 let token:string|undefined,uid:string|undefined;
 try{const s=await getSupabase()?.auth.getSession();token=s?.data.session?.access_token;uid=s?.data.session?.user.id;}catch{}
 try{const r=await request('/auth/v1/health');checks.push({key:'auth',label:'로그인 서버',ok:r.status===200,detail:`서버 응답 ${r.status} · 메일 도착 여부는 별도 확인이 필요합니다.`});}catch{checks.push({key:'auth',label:'로그인 서버',ok:false,detail:'로그인 서버에 연결하지 못했습니다.'});}
 try{const r=await request('/rest/v1/assets?select=id&limit=1',token);checks.push({key:'tables',label:'데이터 표',ok:r.status===200,detail:r.status===200?'표 조회 요청 정상 (200). 계정 간 접근 차단은 별도 검증이 필요합니다.':`표 조회 응답 ${r.status}. 인증·권한·SQL 적용 여부를 확인해 주시길 바랍니다.`,fix:r.status===200?undefined:'SQL을 반복 실행하기 전에 Supabase 오류 로그를 확인해 주시길 바랍니다.'});}catch{checks.push({key:'tables',label:'데이터 표',ok:false,detail:'연결하지 못했습니다.'});}
 if(!token||!uid){checks.push({key:'storage',label:'사진 포함 계정 백업',ok:false,detail:'로그인 전이므로 비공개 저장소 접근을 확인하지 않았습니다. 저장소가 없다는 뜻은 아닙니다.',fix:'로그인 후 다시 확인해 주시길 바랍니다. 관리 화면에서는 Storage의 assetly-backups 버킷을 확인할 수 있습니다.'});}
 else{try{const r=await request('/storage/v1/object/list/assetly-backups',token,{prefix:uid,limit:1});checks.push({key:'storage',label:'사진 포함 계정 백업',ok:r.status===200,detail:r.status===200?'계정 폴더 목록 요청 정상 (200). 실제 업로드·복원은 별도 확인이 필요합니다.':`목록 요청 응답 ${r.status}. 버킷 부재 또는 접근 권한 문제일 수 있습니다.`,fix:r.status===200?undefined:'Storage에서 assetly-backups 버킷과 비공개 접근 정책을 확인해 주시길 바랍니다.'});}catch{checks.push({key:'storage',label:'사진 포함 계정 백업',ok:false,detail:'접근 여부를 확인하지 못했습니다.'});}}
 checks.push({key:'session',label:'로그인 상태',ok:Boolean(token&&signedInEmail),detail:token&&signedInEmail?`${signedInEmail}로 로그인됨`:'로그아웃 상태 · 기기에 저장 중',fix:token&&signedInEmail?undefined:'가입 확인 메일을 받은 뒤 로그인해 주시길 바랍니다. 메일이 없으면 발송 설정·인증 로그 확인이 필요합니다.'});
 return {configured:true,allOk:checks.every(c=>c.ok),checks,signedInEmail};
}
