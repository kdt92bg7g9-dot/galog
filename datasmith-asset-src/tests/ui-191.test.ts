import {describe,it,expect} from 'vitest';
import {readFileSync,existsSync} from 'node:fs';
describe('v1.9.1 최소 UI 수정',()=>{
 it('자동 조사 화면·서버 호출 코드 제거',()=>{expect(existsSync('components/AutoResearch.tsx')).toBe(false);expect(existsSync('supabase/functions/market-research/index.ts')).toBe(false);for(const p of ['components/MarketPanel.tsx','app/settings/page.tsx','app/privacy/page.tsx'])expect(readFileSync(p,'utf8')).not.toMatch(/AutoResearch|market-research|BRAVE_SEARCH|검색어 전송에 동의|자동 조사/);});
 it('날짜와 금액은 동일한 크기 클래스 사용',()=>{const s=readFileSync('components/DailyCostPanel.tsx','utf8');expect(s.match(/daily-cost-input mt-1/g)).toHaveLength(2);const css=readFileSync('app/globals.css','utf8');expect(css).toContain('.daily-cost-input');expect(css).toContain('height: 44px');expect(css).toContain('min-width: 0');expect(css).toContain('::-webkit-date-and-time-value');});
 it('직접 확인한 시세와 플랫폼 링크는 유지',()=>{const s=readFileSync('components/MarketPanel.tsx','utf8');expect(s).toContain('MARKETPLACES');expect(s).toContain('upsertMarketSample');expect(s).toContain('priceStats');});
});
