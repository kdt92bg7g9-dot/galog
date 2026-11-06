// 판매 완료가 맨 아래로 가고 연한 회색으로 보이는지 실제 화면에서 확인
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
const uid = '11111111-1111-4111-8111-111111111111';
const tok = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' +
  Buffer.from(JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url') + '.t';
const session = { access_token: tok, refresh_token: 't', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user: { id: uid, email: 'shot@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} } };
const ab = { workspaceId: 'w', quantity: 1, isPackage: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-10-31T00:00:00Z', createdBy: uid, updatedBy: uid };
// 화면과 같은 순서로 저장: 판매 완료가 중간에 섞여 있음
const assets = [
  { ...ab, id: 'a1', name: '휴대폰 (Galaxy Fold)', category: 'electronics', status: 'sold', brand: '삼성', model: '폴드8 256GB 크림', purchasePrice: 2189700, purchaseDate: '2026-03-01', usefulLifeYears: 5 },
  { ...ab, id: 'a2', name: '휴대폰 (iPhone)', category: 'electronics', status: 'in_use', brand: '애플', model: '16프로 티타늄블랙', purchasePrice: 940000, purchaseDate: '2026-02-01', usefulLifeYears: 5 },
  { ...ab, id: 'a3', name: '시계 (Galaxy Watch)', category: 'electronics', status: 'sold', brand: '삼성', model: '갤럭시워치 9 40mm 크림', purchasePrice: 320000, purchaseDate: '2026-04-01', usefulLifeYears: 5 },
  { ...ab, id: 'a4', name: '노트북 (MacBook Air)', category: 'electronics', status: 'stored', brand: '애플', model: 'M4 13인치', purchasePrice: 1590000, purchaseDate: '2026-05-01', usefulLifeYears: 5 },
];
const json = (b) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: 2 });
  await ctx.addInitScript(({ session, uid, assets }) => {
    localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify(session));
    localStorage.setItem(`assetly.u.${uid}.assets`, JSON.stringify(assets));
  }, { session, uid, assets });
  await ctx.route('**/auth/v1/user', (r) => r.fulfill(json({ id: uid, email: 'shot@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} })));
  await ctx.route('**/rest/v1/rpc/household_share_map', (r) => r.fulfill(json({})));
  await ctx.route('**/rest/v1/rpc/household_shared_snapshot', (r) => r.fulfill(json([])));
  await ctx.route('**/rest/v1/rpc/sync_account_changes', (r) => r.fulfill(json({ revision: 1, entries: {}, conflicts: [] })));
  for (const t of ['assets', 'disposals', 'transactions', 'account_sync_state']) await ctx.route('**/rest/v1/' + t + '*', (r) => r.fulfill(json([])));
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(base + '/assets/', { waitUntil: 'domcontentloaded' });
  await page.getByText('휴대폰 (iPhone)').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  // 카드 순서 (DOM 기준)
  const names = await page.locator('main ul li h3').evaluateAll((els) => els.map((e) => e.innerText.trim()));
  // 판매 완료 카드의 이름 색
  const soldColor = await page.locator('main ul li', { hasText: 'Galaxy Fold' }).first().locator('h3 span').first().evaluate((e) => getComputedStyle(e).color);
  const aliveColor = await page.locator('main ul li', { hasText: 'iPhone' }).first().locator('h3 span').first().evaluate((e) => getComputedStyle(e).color);
  await page.locator('main').screenshot({ path: 'shot-order-list.png' });
  const out = { order: names, soldColor, aliveColor, errors: errs };
  fs.writeFileSync('asset-order-results.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
  if (errs.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
