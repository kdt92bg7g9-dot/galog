// v2.1.8 검사 — (1) 목록 선택 모드에서 일괄 처분/삭제가 실제로 보이고 눌리는지
// (2) 전체/공동/개인 버튼에 숫자가 붙는지 (3) 금액 예시가 쉼표 형식인지
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
const uid = '11111111-1111-4111-8111-111111111111';
const tok = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' +
  Buffer.from(JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url') + '.t';
const session = { access_token: tok, refresh_token: 't', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user: { id: uid, email: 'shot@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} } };
const ab = { workspaceId: 'w', quantity: 1, isPackage: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-10-31T00:00:00Z', createdBy: uid, updatedBy: uid };
const assets = [
  { ...ab, id: 'a1', name: '휴대폰', category: 'electronics', status: 'in_use', purchasePrice: 940000, purchaseDate: '2026-02-01', usefulLifeYears: 5 },
  { ...ab, id: 'a2', name: '가방', category: 'fashion', status: 'stored', purchasePrice: 48550, purchaseDate: '2026-03-01', usefulLifeYears: 5 },
  { ...ab, id: 'a3', name: '헤드폰', category: 'electronics', status: 'in_use', purchasePrice: 279000, purchaseDate: '2026-04-01', usefulLifeYears: 5 },
];
const json = (b) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(({ session, uid, assets }) => {
    localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify(session));
    localStorage.setItem(`assetly.u.${uid}.assets`, JSON.stringify(assets));
    localStorage.setItem(`assetly.u.${uid}.disposals`, JSON.stringify([]));
    localStorage.setItem(`assetly.u.${uid}.transactions`, JSON.stringify([]));
  }, { session, uid, assets });
  await ctx.route('**/auth/v1/user', (r) => r.fulfill(json({ id: uid, email: 'shot@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} })));
  await ctx.route('**/rest/v1/rpc/household_share_map', (r) => r.fulfill(json({})));
  await ctx.route('**/rest/v1/rpc/household_shared_snapshot', (r) => r.fulfill(json([])));
  await ctx.route('**/rest/v1/rpc/household_list', (r) => r.fulfill(json({ ok: true, data: { members: [], joined: [], invites: [] } })));
  await ctx.route('**/rest/v1/rpc/sync_account_changes', (r) => r.fulfill(json({ revision: 1, entries: {}, conflicts: [] })));
  for (const t of ['assets', 'disposals', 'transactions', 'account_sync_state']) await ctx.route('**/rest/v1/' + t + '*', (r) => r.fulfill(json([])));
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const out = {};

  await page.goto(base + '/assets/', { waitUntil: 'domcontentloaded' });
  await page.getByText('휴대폰', { exact: true }).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);

  // 필터 버튼 글자 (전체 / 공동 / 개인 + 숫자)
  out.filters = await page.locator('div[aria-label="공유 구분"] button').allInnerTexts();

  // 선택 모드 → 두 개 고르기
  await page.getByRole('button', { name: '선택', exact: true }).click();
  await page.waitForTimeout(300);
  out.barBeforePick = await page.getByText(/0개 선택/).first().isVisible();
  await page.getByRole('button', { name: '휴대폰 선택' }).click();
  await page.getByRole('button', { name: '가방 선택' }).click();
  await page.waitForTimeout(200);
  out.barCount = (await page.getByText(/2개 선택/).first().innerText()).trim();
  out.disposeBtnVisible = await page.getByRole('button', { name: '일괄 처분' }).isVisible();
  out.deleteBtnVisible = await page.getByRole('button', { name: '일괄 삭제' }).isVisible();

  // 일괄 처분 화면
  await page.getByRole('button', { name: '일괄 처분' }).click();
  await page.waitForTimeout(300);
  out.disposeHeading = await page.getByText('어떻게 내보낼까요?').first().isVisible();
  out.disposeCta = (await page.getByRole('button', { name: /개 처분 기록 만들기/ }).innerText()).trim();
  await page.getByRole('button', { name: '기부', exact: true }).click();
  await page.waitForTimeout(200);
  out.afterMethodPick = (await page.getByRole('button', { name: /개 처분 기록 만들기/ }).innerText()).trim();
  // 실제로 만들기
  await page.getByRole('button', { name: /개 처분 기록 만들기/ }).click();
  await page.waitForTimeout(700);
  out.disposeResult = (await page.getByText(/처분 기록 .*건을 만들었습니다/).first().innerText()).trim();
  const stored = await page.evaluate((uid) => JSON.parse(localStorage.getItem(`assetly.u.${uid}.disposals`) || '[]'), uid);
  out.createdRecords = stored.length;
  out.createdMethods = stored.map((d) => d.method + ':' + d.stage);
  await page.getByRole('button', { name: '닫기' }).click();
  await page.waitForTimeout(400);

  // 일괄 삭제 (두 번 눌러야 실행)
  await page.getByRole('button', { name: '선택', exact: true }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '헤드폰 선택' }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: '일괄 삭제' }).click();
  await page.waitForTimeout(300);
  out.deleteFirstLabel = (await page.getByRole('button', { name: '지우기' }).innerText()).trim();
  await page.getByRole('button', { name: '지우기' }).click();
  await page.waitForTimeout(300);
  out.deleteSecondLabel = (await page.getByRole('button', { name: /한 번 더/ }).innerText()).trim();
  await page.getByRole('button', { name: /한 번 더/ }).click();
  await page.waitForTimeout(700);
  out.deleteResult = (await page.getByText(/개를 지웠습니다/).first().innerText()).trim();
  const left = await page.evaluate((uid) => JSON.parse(localStorage.getItem(`assetly.u.${uid}.assets`) || '[]').map((a) => a.name), uid);
  out.assetsLeft = left;

  // 금액 예시 쉼표
  await page.goto(base + '/assets/new/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  out.pricePlaceholder = await page.evaluate(() => {
    const el = document.querySelector('input[aria-label="구매 가격 (원)"]');
    return el ? el.getAttribute('placeholder') : '(칸 없음)';
  });
  // 쉼표 입력 후 저장값 확인
  if (out.pricePlaceholder !== '(칸 없음)') {
    const el = page.locator('input[aria-label="구매 가격 (원)"]');
    await el.click();
    await el.type('1550000', { delay: 15 });
    out.typedShown = await el.inputValue();
  }
  await page.locator('main').screenshot({ path: 'shot-218-new.png' });
  out.errors = errs;
  fs.writeFileSync('release-218-results.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
  const fail = [];
  if (!out.disposeBtnVisible || !out.deleteBtnVisible) fail.push('bulk buttons missing');
  if (out.createdRecords !== 2) fail.push('dispose records wrong');
  if (!out.createdMethods.every((m) => m.startsWith('donation'))) fail.push('method wrong');
  if (!/1개를 지웠습니다/.test(out.deleteResult)) fail.push('delete count wrong');
  if (out.assetsLeft.length !== 2) fail.push('delete not applied');
  if (!(out.filters.length === 3 && out.filters.every((f) => /\d/.test(f)))) fail.push('filter counts missing: ' + out.filters.join('|'));
  if (!/,/.test(out.pricePlaceholder)) fail.push('placeholder no comma');
  if (errs.length) fail.push('js errors');
  if (fail.length) { console.error('FAIL', fail); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
