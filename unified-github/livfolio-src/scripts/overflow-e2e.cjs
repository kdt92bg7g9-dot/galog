// 넘침(글자/상자) 검사 — 지정 화면을 아이폰 크기로 열어 화면 밖으로 나간 요소를 모두 찾습니다.
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
const uid = '11111111-1111-4111-8111-111111111111';
const tok = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' +
  Buffer.from(JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url') + '.t';
const session = { access_token: tok, refresh_token: 't', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user: { id: uid, email: 'shot@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} } };
const ab = { workspaceId: 'w', quantity: 1, isPackage: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-10-31T00:00:00Z', createdBy: uid, updatedBy: uid };
const assets = [
  { ...ab, id: 'loan1', name: '전세자금 (계약금) 대출', category: 'loan', status: 'in_use', purchasePrice: 66000000, purchaseDate: '2026-01-05', loanPlan: { principal: 66000000, annualRate: 3.4, months: 24, method: 'equal_payment' } },
  { ...ab, id: 'a1', name: '휴대폰 (iPhone)', category: 'electronics', status: 'in_use', brand: '애플', model: '16프로 티타늄블랙', purchasePrice: 1550000, purchaseDate: '2026-02-01', warrantyEndDate: '2027-02-01', usefulLifeYears: 5 },
  { ...ab, id: 'fc1', name: '인터넷 + TV 결합 요금 (3년 약정)', category: 'fixedcost', status: 'in_use', purchasePrice: 66000, cycle: 'monthly' },
  { ...ab, id: 'a3', name: '시계 (Galaxy Watch)', category: 'electronics', status: 'sold', brand: '삼성', purchasePrice: 320000, purchaseDate: '2026-04-01' },
];
const json = (b) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
const pages = ['/assets/view/?id=loan1', '/assets/view/?id=fc1', '/assets/view/?id=a1', '/assets/', '/', '/settings/', '/assets/new/', '/assets/bulk/', '/assets/bulk-edit/', '/disposals/methods/', '/disposals/', '/reports/'];
(async () => {
  const browser = await chromium.launch();
  const out = {};
  for (const width of [390, 320]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: 2 });
    await ctx.addInitScript(({ session, uid, assets }) => {
      localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify(session));
      localStorage.setItem(`assetly.u.${uid}.assets`, JSON.stringify(assets));
    }, { session, uid, assets });
    await ctx.route('**/auth/v1/user', (r) => r.fulfill(json({ id: uid, email: 'shot@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} })));
    for (const rpc of ['household_share_map', 'household_shared_snapshot', 'sync_account_changes', 'household_list']) await ctx.route('**/rest/v1/rpc/' + rpc, (r) => r.fulfill(json(rpc === 'household_list' ? [] : rpc === 'sync_account_changes' ? { revision: 1, entries: {}, conflicts: [] } : {})));
    for (const t of ['assets', 'disposals', 'transactions', 'account_sync_state']) await ctx.route('**/rest/v1/' + t + '*', (r) => r.fulfill(json([])));
    const page = await ctx.newPage();
    for (const path of pages) {
      await page.goto(base + path, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(2200);
      const res = await page.evaluate(() => {
        const vw = window.innerWidth;
        const bad = [];
        document.querySelectorAll('main *').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (r.right > vw + 1 || r.left < -1) {
            const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 34);
            if (!text) return;
            bad.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 40), right: Math.round(r.right), text });
          }
        });
        return { vw, docScroll: document.documentElement.scrollWidth, bad: bad.slice(0, 8) };
      });
      const key = width + ' ' + path;
      out[key] = res;
      await page.screenshot({ path: `shot-ov-${width}-${path.replace(/[^a-z0-9]+/gi, '_')}.png`, fullPage: true });
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync('overflow-results.json', JSON.stringify(out, null, 2));
  for (const [k, v] of Object.entries(out)) console.log(k, '| doc', v.docScroll, '/', v.vw, '| 넘침', v.bad.length, v.bad.length ? JSON.stringify(v.bad.slice(0, 3)) : '');
})().catch((e) => { console.error(e); process.exit(1); });
