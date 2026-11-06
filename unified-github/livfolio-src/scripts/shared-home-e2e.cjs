// 아내 계정(공유받는 사람)으로 홈 화면을 열어 '함께 보는 항목'이 실제로 그려지는지 확인
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
const wife = '22222222-2222-4222-8222-222222222222';
const tok = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' +
  Buffer.from(JSON.stringify({ sub: wife, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url') + '.t';
const session = { access_token: tok, refresh_token: 't', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user: { id: wife, email: 'gohyeon971125@naver.com', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} } };
const ab = { workspaceId: 'w', quantity: 1, isPackage: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-10-31T00:00:00Z', createdBy: 'u', updatedBy: 'u' };
// 남편이 공유한 항목(서버가 돌려주는 모양 그대로)
const snapshot = [
  { owner_id: 'hh', owner_email: 'itsgibum@naver.com', record_id: 's1', asset: true, fixed_cost: false, value: { ...ab, id: 's1', name: '휴대폰 (iPhone)', category: 'electronics', status: 'in_use', purchasePrice: 940000 } },
  { owner_id: 'hh', owner_email: 'itsgibum@naver.com', record_id: 's2', asset: false, fixed_cost: true, value: { ...ab, id: 's2', name: '전세자금 (계약금) 대출', category: 'loan', status: 'in_use', purchasePrice: 12000000, annualRate: 0, loanTermMonths: 12, loanRepayment: 'equal_payment' } },
];
const json = (b) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: 2 });
  await ctx.addInitScript(({ session, wife }) => {
    localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify(session));
    localStorage.setItem(`assetly.u.${wife}.assets`, '[]'); // 아내는 자기 자산 0건
  }, { session, wife });
  await ctx.route('**/auth/v1/user', (r) => r.fulfill(json({ id: wife, email: 'gohyeon971125@naver.com', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} })));
  await ctx.route('**/rest/v1/rpc/household_shared_snapshot', (r) => r.fulfill(json(snapshot)));
  await ctx.route('**/rest/v1/rpc/household_share_map', (r) => r.fulfill(json({})));
  await ctx.route('**/rest/v1/rpc/sync_account_changes', (r) => r.fulfill(json({ revision: 1, entries: {}, conflicts: [] })));
  await ctx.route('**/rest/v1/rpc/household_list', (r) => r.fulfill(json({ members: [], joined: [], invites: [] })));
  for (const t of ['assets', 'disposals', 'transactions', 'account_sync_state']) await ctx.route('**/rest/v1/' + t + '*', (r) => r.fulfill(json([])));
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.getByText('함께 보는 항목').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  const main = await page.locator('main').innerText();
  await page.locator('main').screenshot({ path: 'shot-shared-home.png' });
  const panel = page.locator('section', { hasText: '함께 보는 항목' }).first();
  await panel.screenshot({ path: 'shot-shared-panel.png' });
  const out = {
    hasSharedCard: main.includes('함께 보는 항목'),
    showsPhone: main.includes('휴대폰 (iPhone)'),
    showsLoan: main.includes('전세자금 (계약금) 대출'),
    showsOwner: main.includes('itsgibum'),
    showsMonthly: main.includes('1,000,000원 / 월'),
    showsSharedFixedLine: main.includes('함께 보는 고정비'),
    errors: errs,
  };
  fs.writeFileSync('shared-home-results.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
  if (errs.length || !out.hasSharedCard || !out.showsPhone) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
