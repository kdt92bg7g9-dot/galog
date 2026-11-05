import {beforeEach,describe,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({password:vi.fn(),getUser:vi.fn(),out:vi.fn()}));
vi.mock('../lib/supabase/client',()=>({getSupabase:()=>({auth:{signInWithPassword:mocks.password,getUser:mocks.getUser,signOut:mocks.out}})}));
import{signIn}from'../lib/supabase/auth';
beforeEach(()=>{vi.clearAllMocks();mocks.out.mockResolvedValue({error:null});});
describe('비밀번호 로그인은 입력 계정과 검증 계정을 대조한다',()=>{
 it('미가입/잘못된 비밀번호는 기존 세션까지 닫는다',async()=>{mocks.password.mockResolvedValue({data:{session:null,user:null},error:{message:'Invalid login credentials'}});const r=await signIn('unknown@example.invalid','bad');expect(r.ok).toBe(false);expect(mocks.out).toHaveBeenCalledWith({scope:'local'});});
 it('서버가 다른 이메일을 반환하면 거부한다',async()=>{mocks.password.mockResolvedValue({data:{session:{},user:{id:'a'}},error:null});mocks.getUser.mockResolvedValue({data:{user:{id:'a',email:'other@example.invalid',email_confirmed_at:'yes'}},error:null});expect((await signIn('a@example.invalid','correct')).ok).toBe(false);});
 it('메일 미확인 계정은 거부한다',async()=>{mocks.password.mockResolvedValue({data:{session:{},user:{id:'a'}},error:null});mocks.getUser.mockResolvedValue({data:{user:{id:'a',email:'a@example.invalid'}},error:null});expect((await signIn('a@example.invalid','correct')).ok).toBe(false);});
 it('같은 계정의 유효한 인증·확인 완료만 허용한다',async()=>{mocks.password.mockResolvedValue({data:{session:{},user:{id:'a'}},error:null});mocks.getUser.mockResolvedValue({data:{user:{id:'a',email:'A@example.invalid',email_confirmed_at:'yes'}},error:null});expect((await signIn('a@example.invalid','correct')).ok).toBe(true);});
});
