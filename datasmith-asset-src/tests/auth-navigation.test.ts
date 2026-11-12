import {describe,it,expect,vi} from 'vitest';
import {safeReturnPath} from '../lib/authNavigation';
describe('인증 화면 이동',()=>{
 it('정상 자산 주소 유지',()=>expect(safeReturnPath('/assets/view/?id=a')).toBe('/assets/view/?id=a'));
 it('외부 주소와 프로토콜 상대 주소 차단',()=>{expect(safeReturnPath('https://attacker.invalid')).toBe('/');expect(safeReturnPath('//attacker.invalid')).toBe('/');});
 it('역슬래시와 제어 문자 차단',()=>{expect(safeReturnPath('/\\attacker.invalid')).toBe('/');expect(safeReturnPath('/\nwrong')).toBe('/');});
 it('로그인 화면 자기 반복 이동 차단',()=>{for(const path of ['/login/','/auth-login.html','/auth-login/','/reset/'])expect(safeReturnPath(path)).toBe('/');});
 it('로그아웃 이벤트가 겹쳐도 페이지 이동은 한 번만',async()=>{vi.resetModules();const replace=vi.fn();vi.stubGlobal('window',{location:{replace}});try{const {goToLogin}=await import('../lib/authNavigation');goToLogin('logged_out');goToLogin('login_required','/settings/');expect(replace).toHaveBeenCalledTimes(1);expect(String(replace.mock.calls[0][0])).toMatch(/^\/login\.html\?reason=logged_out(&|$)/);}finally{vi.unstubAllGlobals();}});
});
