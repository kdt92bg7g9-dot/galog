import {describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
// Execute the actual Edge handler with substituted network clients; no production account is touched.
const original=readFileSync('supabase/functions/delete-account/index.ts','utf8').replace(/^import[^\n]+\n/,'');
const javascript=ts.transpileModule(original,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
const uid='11111111-1111-4111-8111-111111111111';
function setup(options:{noUser?:boolean;wrongPassword?:boolean;otherUser?:boolean;shared?:boolean;storageError?:boolean;deleteError?:boolean;missingAdmin?:boolean}={}){
 const calls:string[]=[];let handler:(r:Request)=>Promise<Response>;
 const admin={from:()=>({select:()=>({eq:async()=>({data:options.shared?[{id:'w',type:'business'}]:[{id:'w',type:'personal'}],error:null})}),delete:()=>({eq:async()=>({error:null}),in:async()=>({error:null})})}),storage:{listBuckets:async()=>({data:[{id:'evidence'},{id:'assetly-backups'}],error:null}),from:(bucket:string)=>({list:async()=>({data:[{id:'file',name:'x.jpg'}],error:options.storageError?{}:null}),remove:async(names:string[])=>{calls.push('remove:'+bucket+':'+names.join(','));return {error:null};}})},auth:{admin:{deleteUser:async(id:string)=>{calls.push('delete:'+id);return {error:options.deleteError?{}:null};}}}};
 const factory=(_url:string,key:string,config?:{global?:unknown})=>key==='admin'?admin:config?.global?{auth:{getUser:async()=>({data:{user:options.noUser?null:{id:uid,email:'a@example.invalid',email_confirmed_at:'yes'}},error:options.noUser?{}:null})}}:{auth:{signInWithPassword:async()=>({data:{user:{id:options.otherUser?'other':uid},session:options.wrongPassword?null:{}},error:options.wrongPassword?{}:null}),signOut:async()=>({error:null})}};
 const Deno={env:{get:(k:string)=>({SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'public',SUPABASE_SERVICE_ROLE_KEY:options.missingAdmin?'':'admin'}[k])},serve:(h:typeof handler)=>{handler=h;}};
 new Function('Deno','createClient',javascript)(Deno,factory);
 const run=async(body:unknown={password:'a-secure-password',confirmation:'계정 영구 삭제'},origin='https://leafy-phoenix-ebf722.netlify.app',token=true)=>handler!(new Request('https://test.invalid/functions/v1/delete-account',{method:'POST',headers:{Origin:origin,...(token?{Authorization:'Bearer user-token'}:{}),'Content-Type':'application/json'},body:JSON.stringify(body)}));
 return {calls,run};
}
describe('계정 삭제 Edge handler (네트워크 대역)',()=>{
 it('익명 삭제 불가',async()=>{const t=setup();expect((await t.run(undefined,undefined,false)).status).toBe(401);expect(t.calls).toEqual([]);});
 it('허용하지 않은 출처 차단',async()=>expect((await setup().run(undefined,'https://attacker.invalid')).status).toBe(403));
 it('서버 사용자 검증 실패 차단',async()=>expect((await setup({noUser:true}).run()).status).toBe(401));
 it('비밀번호 오류시 파일도 삭제하지 않음',async()=>{const t=setup({wrongPassword:true});expect((await t.run()).status).toBe(403);expect(t.calls).toEqual([]);});
 it('다른 계정 재인증 결과 차단',async()=>expect((await setup({otherUser:true}).run()).status).toBe(403));
 it('삭제 확인 문구 필수',async()=>expect((await setup().run({password:'a-secure-password',confirmation:'yes'})).status).toBe(400));
 it('기존 공동 공간 존재시 중단',async()=>{const t=setup({shared:true});expect((await t.run()).status).toBe(409);expect(t.calls).toEqual([]);});
 it('스토리지 삭제 확인 실패는 성공으로 표시하지 않음',async()=>{const t=setup({storageError:true});expect((await t.run()).status).toBe(500);expect(t.calls.some(x=>x.startsWith('delete:'))).toBe(false);});
 it('타 계정 번호를 요청에 넣어도 인증 본인만 삭제',async()=>{const t=setup();const r=await t.run({password:'a-secure-password',confirmation:'계정 영구 삭제',userId:'victim'});expect(r.status).toBe(200);expect(t.calls.at(-1)).toBe('delete:'+uid);expect(t.calls.filter(x=>x.startsWith('remove:')).every(x=>x.includes(uid+'/'))).toBe(true);});
 it('관리자 키 미설정이면 안전하게 중단',async()=>expect((await setup({missingAdmin:true}).run()).status).toBe(503));
 it('인증 사용자 삭제 실패는 미완료로 반환',async()=>expect((await setup({deleteError:true}).run()).status).toBe(500));
 it('성공 후에도 사용자 파일/다른 기기 사본 한계를 안내',async()=>{const r=await setup().run();expect((await r.json()).message).toContain('다른 기기');});
});
