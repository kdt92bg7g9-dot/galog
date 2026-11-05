// 개인 / 공동 이름표가 실제 화면의 "이름 앞"에 보이는지 눈으로 확인하는 검사
// (서버는 가짜 응답으로 대체합니다 — 실제 계정 없이 화면만 확인)
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
const uid = '11111111-1111-4111-8111-111111111111';
const token = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' +
  Buffer.from(JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url') + '.test';
const session = { access_token: token, refresh_token: 'test', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user: { id: uid, email: 'shot@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} } };

const base1 = { workspaceId: 'w', quantity: 1, isPackage: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-10-31T00:00:00Z', createdBy: uid, updatedBy: uid };
const assets = [
  { ...base1, id: 'a1', name: '휴대폰 (iPhone)', category: 'electronics', status: 'in_use', brand: '애플', model: '16프로 티타늄블랙', purchasePrice: 940000, purchaseDate: '2026-02-01', usefulLifeYears: 5 },
  { ...base1, id: 'a2', name: '휴대폰 (Galaxy Fold)', category: 'electronics', status: 'sold', brand: '삼성', model: '폴드8 256GB 크림', purchasePrice: 2189700, purchaseDate: '2026-03-01', usefulLifeYears: 5 },
  { ...base1, id: 'fc1', name: '통신비', category: 'fixedcost', status: 'in_use', purchasePrice: 55000, billingCycle: 'monthly' },
  { ...base1, id: 'ln1', name: '전세자금 (계약금) 대출', category: 'loan', status: 'in_use', purchasePrice: 200000000, annualRate: 3.5, loanTermMonths: 360, loanRepayment: 'equal_payment' },
];
// a1 = 자산·고정비 모두 공동, a2 = 개인, fc1 = 개인, ln1 = 고정비만 공동
const shareMap = { a1: { asset: true, fixedCost: true }, ln1: { asset: false, fixedCost: true } };

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: 2 });
  await context.addInitScript(({ session, uid, assets }) => {
    localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify(session));
    localStorage.setItem(`assetly.u.${uid}.assets`, JSON.stringify(assets));
  }, { session, uid, assets });
  await context.route('**/auth/v1/user', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ id: uid, email: 'shot@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} }) }));
  await context.route('**/rest/v1/rpc/household_share_map', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(shareMap) }));
  await context.route('**/rest/v1/rpc/household_shared_snapshot', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }));
  await context.route('**/rest/v1/rpc/sync_account_changes', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ revision: 1, entries: {}, conflicts: [] }) }));
  for (const table of ['assets', 'disposals', 'transactions', 'account_sync_state']) {
    await context.route('**/rest/v1/' + table + '*', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }));
  }

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // 자산 목록 — 카드 이름 바로 앞에 이름표가 붙는지
  await page.goto(base + '/assets/', { waitUntil: 'domcontentloaded' });
  await page.getByText('휴대폰 (iPhone)').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  const listBadges = await page.locator('main').innerText();
  await page.locator('main').screenshot({ path: 'shot-share-list.png' });

  // 홈 — 고정비 각 줄 이름 앞 이름표
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.getByText('한 달 고정비').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  const homeText = await page.locator('main').innerText();
  const fixed = page.locator('section', { hasText: '한 달 고정비' }).first();
  await fixed.screenshot({ path: 'shot-share-fixedcost.png' });
  await page.locator('main').screenshot({ path: 'shot-share-home.png' });

  const result = {
    listHasBadges: { 공동: listBadges.includes('공동'), 개인: listBadges.includes('개인') },
    fixedHasBadges: { 공동: homeText.includes('공동'), 개인: homeText.includes('개인') },
    errors,
  };
  fs.writeFileSync('share-badge-results.json', JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
  if (errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
