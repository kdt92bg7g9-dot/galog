// v2.1.5 네 가지 변경을 실제 화면에서 확인합니다.
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
const uid = '11111111-1111-4111-8111-111111111111';
const tok = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' +
  Buffer.from(JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url') + '.t';
const session = { access_token: tok, refresh_token: 't', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user: { id: uid, email: 's@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} } };
const ab = { workspaceId: 'w', quantity: 1, isPackage: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-10-31T00:00:00Z', createdBy: uid, updatedBy: uid };
const assets = [
  { ...ab, id: 'a1', name: '휴대폰 (iPhone)', category: 'electronics', status: 'in_use', brand: '애플', model: '16프로', purchasePrice: 1550000, purchaseDate: '2026-02-01', usefulLifeYears: 5 },
  { ...ab, id: 'a2', name: '헤드폰', category: 'electronics', status: 'in_use', brand: '보스', model: 'QC45', purchasePrice: 279000, purchaseDate: '2026-03-01', usefulLifeYears: 5 },
  { ...ab, id: 'a3', name: '가방', category: 'clothing', status: 'in_use', brand: '샘소나이트', purchasePrice: 48550, purchaseDate: '2026-04-01', usefulLifeYears: 5 },
];
const json = (b) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: 2 });
  await ctx.addInitScript(({ session, uid, assets }) => {
    localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify(session));
    localStorage.setItem(`assetly.u.${uid}.assets`, JSON.stringify(assets));
    localStorage.setItem(`assetly.shares.v1.${uid}`, JSON.stringify({ a2: { asset: true, fixedCost: false } }));
  }, { session, uid, assets });
  await ctx.route('**/auth/v1/user', (r) => r.fulfill(json({ id: uid, email: 's@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} })));
  await ctx.route('**/rest/v1/rpc/household_list', (r) => r.fulfill(json({ members: [{ member_id: '22222222-2222-4222-8222-222222222222', email: 'gohyeon@example.com', since: '2026-10-01' }], joined: [], invites: [] })));
  await ctx.route('**/rest/v1/rpc/household_share_map', (r) => r.fulfill(json({ a2: { asset: true, fixedCost: false } })));
  await ctx.route('**/rest/v1/rpc/household_shared_snapshot', (r) => r.fulfill(json([])));
  await ctx.route('**/rest/v1/rpc/sync_account_changes', (r) => r.fulfill(json({ revision: 1, entries: {}, conflicts: [] })));
  for (const t of ['assets', 'disposals', 'transactions', 'account_sync_state']) await ctx.route('**/rest/v1/' + t + '*', (r) => r.fulfill(json([])));
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const out = {};

  // ① 홈 — 보유 자산 카드 지표 + 카테고리 링크
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2600);
  out.homeMetrics = await page.locator('section', { hasText: '보유 자산' }).first().innerText();
  const catLink = page.locator('a[href*="/assets/?category="]').first();
  out.categoryHref = await catLink.getAttribute('href');
  out.categoryClickable = (await catLink.count()) > 0;
  await page.screenshot({ path: 'v215-home.png', fullPage: true });

  // ② 카테고리 클릭 → 그 카테고리만
  await catLink.click();
  await page.waitForTimeout(2600);
  out.filteredUrl = page.url();
  out.filteredCards = await page.locator('main ul li h3').evaluateAll((els) => els.map((e) => e.innerText.replace(/\n/g, ' ').trim()));
  out.filterBanner = await page.locator('text=만 보는 중').first().innerText().catch(() => null);
  await page.screenshot({ path: 'v215-category.png', fullPage: true });

  // ③ 자산 카드: 개인/공동 배지 + 현재 가치 + 누적 감가
  await page.goto(base + '/assets/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2600);
  out.cards = await page.locator('main ul li').evaluateAll((els) => els.slice(0, 3).map((e) => e.innerText.replace(/\n/g, ' | ').trim()));
  out.badgeCount = await page.locator('main ul li h3 span >> text=/^(개인|공동)$/').count();
  await page.screenshot({ path: 'v215-cards.png', fullPage: true });

  // ④ 물건별 함께 볼 사람 + 하루 사용 비용 날짜칸
  await page.goto(base + '/assets/view/?id=a1', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2600);
  out.memberPicker = await page.locator('text=함께 보는 사람').first().innerText().catch(() => null);
  out.memberEmail = await page.locator('label', { hasText: 'gohyeon@example.com' }).count();
  out.peopleCounter = await page.locator('text=/1 \\/ 1명/').count();
  const dateVal = await page.locator('input[aria-label="가정 회수일"]').inputValue();
  out.recoveryDateValue = dateVal;
  out.recoveryDateKorean = await page.locator('text=/년 .*월 .*일/').first().innerText().catch(() => null);
  const dateInput = page.locator('input[aria-label="가정 회수일"]');
  out.dateSize = await dateInput.evaluate((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { h: Math.round(r.height), w: Math.round(r.width), font: cs.fontSize, overflow: e.scrollWidth - e.clientWidth }; });
  out.dateAttrs = await dateInput.evaluate((e) => ({ min: e.getAttribute('min'), max: e.getAttribute('max') }));
  await page.screenshot({ path: 'v215-daily.png', fullPage: true });

  out.errors = errs;
  fs.writeFileSync('v215-results.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
  if (errs.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
