import {afterEach,describe,expect,it,vi} from 'vitest';
vi.mock('../lib/supabase/client',()=>({SUPABASE_URL:'https://example.supabase.co',SUPABASE_KEY:'sb_publishable_test',configProblem:()=>null,isConfigured:()=>true,getSupabase:()=>null}));
import {diagnose} from '../lib/supabase/health';
afterEach(()=>{vi.unstubAllGlobals();});
describe('인증 진단 정직성',()=>{
 it('로그인 전 저장소 없음으로 오진하지 않는다',async()=>{const f=vi.fn(async()=>new Response('{}',{status:200}));vi.stubGlobal('fetch',f);const d=await diagnose();expect(d.checks.find(c=>c.key==='storage')?.detail).toContain('저장소가 없다는 뜻은 아닙니다');expect(f.mock.calls).toHaveLength(2);});
 it('표 조회 200을 권한 검증 완료로 표시하지 않는다',async()=>{vi.stubGlobal('fetch',async()=>new Response('[]',{status:200}));const d=await diagnose();expect(d.checks.find(c=>c.key==='tables')?.detail).toContain('별도 검증');});
 it('401은 표 정상으로 간주하지 않는다',async()=>{vi.stubGlobal('fetch',async()=>new Response('{}',{status:401}));const d=await diagnose();expect(d.checks.find(c=>c.key==='tables')?.ok).toBe(false);});
 it('공개 키를 로그인 JWT로 전송하지 않는다',async()=>{const calls:RequestInit[]=[];vi.stubGlobal('fetch',async(_:string,init:RequestInit)=>{calls.push(init);return new Response('{}',{status:200});});await diagnose();for(const c of calls)expect((c.headers as Record<string,string>).Authorization).toBeUndefined();});
});
