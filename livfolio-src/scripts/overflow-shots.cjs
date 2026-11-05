const { chromium } = require('playwright');
const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
const uid = '11111111-1111-4111-8111-111111111111';
const tok = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' +
  Buffer.from(JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url') + '.t';
const session = { access_token: tok, refresh_token: 't', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user: { id: uid, email: 's@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} } };
const ab = { workspaceId: 'w', quantity: 1, isPackage: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-10-31T00:00:00Z', createdBy: uid, updatedBy: uid };
const assets = [
  { ...ab, id: 'loan1', name: '전세자금 (계약금) 대출', category: 'loan', status: 'in_use', purchasePrice: 66000000, purchaseDate: '2026-01-05', loanPlan: { principal: 66000000, annualRate: 3.4, months: 24, method: 'equal_payment' } },
  { ...ab, id: 'fc1', name: '인터넷 + TV 결합 요금 (3년 약정)', category: 'fixedcost', status: 'in_use', purchasePrice: 66000, cycle: 'monthly' },
  { ...ab, id: 'a1', name: '휴대폰 (iPhone)', category: 'electronics', status: 'in_use', brand: '애플', model: '16프로 티타늄블랙 다크그레이지', purchasePrice: 1550000, purchaseDate: '2026-02-01', warrantyEndDate: '2027-02-01', usefulLifeYears: 5 },
];
const json = (b) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
(async () => {
  const browser = await chromium.launch();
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
    await page.getByText('갚은 금액').first().scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(600);
    await page.screenshot({ path: `after2-loan-${width}.png`, fullPage: true });
    // 고정비 상세
    await page.goto(base + '/assets/view/?id=fc1', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `after2-fixed-${width}.png`, fullPage: true });
    // 홈
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `after2-home-${width}.png`, fullPage: true });
    await ctx.close();
  }
  await browser.close();
  console.log('shots done');
})().catch((e) => { console.error(e); process.exit(1); });
