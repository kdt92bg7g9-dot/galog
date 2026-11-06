// Run only inside an authorized CI/server environment. Never put this token in NEXT_PUBLIC_*.
import {readFileSync,existsSync,mkdtempSync,rmSync,readdirSync,statSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
const SITE='797a3e0b-f84d-4e40-88a4-fcf75193c4d6';
const EXPECTED_NAME='leafy-phoenix-ebf722';
const token=process.env.NETLIFY_AUTH_TOKEN;
const checkOnly=process.argv.includes('--check-only');
function fail(message){console.error(message);process.exit(1);}
if(!existsSync('out/auth-login.html')||!existsSync('out/_headers'))fail('배포용 빌드가 없습니다. 먼저 검증과 빌드를 실행하세요.');
if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)fail('공개 서버 연결 변수 2개를 CI Variables에 설정하세요.');
let bundled=false;function scan(dir){for(const n of readdirSync(dir)){const p=join(dir,n);if(statSync(p).isDirectory())scan(p);else if(p.endsWith('.js')&&readFileSync(p,'utf8').includes(process.env.NEXT_PUBLIC_SUPABASE_URL))bundled=true;}}scan('out/_next');if(!bundled)fail('빌드에 서버 URL이 없습니다. 연결 설정 없이 배포하지 않습니다.');
if(checkOnly){console.log('배포 파일·공개 연결 설정 검사 통과. 서버에 게시하지 않았습니다.');process.exit(0);}
if(!token)fail('Netlify 배포 권한이 없습니다. 토큰은 GitHub Actions Secret에만 저장하세요. 채팅에 붙여넣지 마세요.');
const api='https://api.netlify.com/api/v1';
async function request(path,options={}){const r=await fetch(api+path,{...options,headers:{Authorization:`Bearer ${token}`,...options.headers},signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error(`Netlify 요청 실패 (HTTP ${r.status}). 비밀 값이나 서버 원문은 출력하지 않았습니다.`);return r.json();}
const temp=mkdtempSync(join(tmpdir(),'assetly-publish-'));
try{
 const site=await request(`/sites/${SITE}`);if(site.id!==SITE||site.name!==EXPECTED_NAME)throw Error('대상 사이트 ID/이름 불일치. 다른 사이트에는 배포하지 않습니다.');
 const zip=join(temp,'website.zip');const p=spawnSync('zip',['-qr',zip,'.'],{cwd:resolve('out'),encoding:'utf8'});if(p.status!==0)throw Error('배포 압축 실패');
 let deploy=await request(`/sites/${SITE}/deploys`,{method:'POST',headers:{'Content-Type':'application/zip'},body:readFileSync(zip)});
 for(let i=0;i<60&&!['ready','error'].includes(deploy.state);i++){await new Promise(r=>setTimeout(r,2000));deploy=await request(`/deploys/${deploy.id}`);}
 if(deploy.state!=='ready')throw Error('배포가 아직 준비되지 않았습니다. Netlify Deploys 상태를 확인하세요.');
 console.log(JSON.stringify({siteId:SITE,deployId:deploy.id,state:deploy.state,url:site.ssl_url??site.url},null,2));
}catch(e){fail(e.message);}finally{rmSync(temp,{recursive:true,force:true});}
