const { chromium } = require('playwright');
const fs = require('fs');
const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
const uid = '11111111-1111-4111-8111-111111111111';
const tok = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' +
  Buffer.from(JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url') + '.t';
const session = { access_token: tok, refresh_token: 't', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user: { id: uid, email: 's@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} } };
const ab = { workspaceId: 'w', quantity: 1, isPackage: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-10-31T00:00:00Z', createdBy: uid, updatedBy: uid };
const assets = [{ ...ab, id: 'loan1', name: '전세자금 (계약금) 대출', category: 'loan', status: 'in_use', purchasePrice: 66000000, purchaseDate: '2026-01-05', loanPlan: { principal: 66000000, annualRate: 3.4, months: 24, method: 'equal_payment' } }];
const json = (b) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
(async () => {
  const browser = await chromium.launch();
  const report = {};
  for (const width of [390, 320]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', deviceScaleFactor: 2 });
    await ctx.addInitScript(({ session, uid, assets }) => {
      localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify(session));
      localStorage.setItem(`assetly.u.${uid}.assets`, JSON.stringify(assets));
    }, { session, uid, assets });
    await ctx.route('**/auth/v1/user', (r) => r.fulfill(json({ id: uid, email: 's@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} })));
    for (const rpc of ['household_share_map', 'household_shared_snapshot', 'household_list']) await ctx.route('**/rest/v1/rpc/' + rpc, (r) => r.fulfill(json(rpc === 'household_list' ? [] : {})));
    await ctx.route('**/rest/v1/rpc/sync_account_changes', (r) => r.fulfill(json({ revision: 1, entries: {}, conflicts: [] })));
    for (const t of ['assets', 'disposals', 'transactions', 'account_sync_state']) await ctx.route('**/rest/v1/' + t + '*', (r) => r.fulfill(json([])));
    const page = await ctx.newPage();
    await page.goto(base + '/assets/view/?id=loan1', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);
    // 대출 정리 폼을 펼칩니다
    const tab = page.getByRole('button', { name: /정리|상환|정산/ }).first();
    if (await tab.count()) { await tab.click().catch(() => {}); await page.waitForTimeout(800); }
    const btn = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((e) => /기록하기/.test(e.textContent || ''));
      if (!b) return null;
      const r = b.getBoundingClientRect();
      const cs = getComputedStyle(b);
      return {
        text: (b.textContent || '').trim(),
        width: Math.round(r.width), height: Math.round(r.height),
        overflowX: b.scrollWidth - b.clientWidth, overflowY: b.scrollHeight - b.clientHeight,
        fontSize: cs.fontSize, whiteSpace: cs.whiteSpace, parentWidth: Math.round(b.parentElement.getBoundingClientRect().width),
      };
    });
    // 홈 화면 뷰포트 폭 (320에서 980이 나온 원인 확인)
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    const home = await page.evaluate(() => ({ innerWidth: window.innerWidth, meta: document.querySelector('meta[name=viewport]')?.getAttribute('content') ?? null, scroll: document.documentElement.scrollWidth }));
    report[width] = { button: btn, home };
    await ctx.close();
  }
  await browser.close();
  console.log(JSON.stringify(report, null, 2));
  fs.writeFileSync('overflow-verify.json', JSON.stringify(report, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
