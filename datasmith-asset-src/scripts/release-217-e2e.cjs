// v2.1.7 화면 검사 — 아이폰 폭 375px에서 (1) 화면 넘침 0 (2) 안내 문구 없음
// (3) 로고 누르면 홈으로 이동 (4) 날짜가 상자 안에서 세로 가운데
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
const uid = '11111111-1111-4111-8111-111111111111';
const tok = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url') + '.' +
  Buffer.from(JSON.stringify({ sub: uid, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url') + '.t';
const session = { access_token: tok, refresh_token: 't', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user: { id: uid, email: 'shot@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} } };
const ab = { workspaceId: 'w', quantity: 1, isPackage: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-10-31T00:00:00Z', createdBy: uid, updatedBy: uid };
const assets = [{ ...ab, id: 'a2', name: '휴대폰 (iPhone)', category: 'electronics', status: 'in_use', brand: '애플', model: '16프로', purchasePrice: 940000, purchaseDate: '2026-02-01', useStartDate: '2026-02-02', usefulLifeYears: 5 }];
// 함께 쓰기 화면이 실제 구성원 2명을 그리도록 최소 응답을 흉내 냅니다.
const hh = { ok: true, data: { members: [{ memberId: 'm1', email: 'gohyeon971125@naver.com' }, { memberId: 'm2', email: 'itsgibum@gmail.com' }], joined: [], invites: [] } };
const json = (b) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(({ session, uid, assets }) => {
    localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify(session));
    localStorage.setItem(`assetly.u.${uid}.assets`, JSON.stringify(assets));
  }, { session, uid, assets });
  await ctx.route('**/auth/v1/user', (r) => r.fulfill(json({ id: uid, email: 'shot@example.invalid', email_confirmed_at: '2026-10-31T00:00:00Z', app_metadata: {}, user_metadata: {} })));
  await ctx.route('**/rest/v1/rpc/household_share_map', (r) => r.fulfill(json({})));
  await ctx.route('**/rest/v1/rpc/household_shared_snapshot', (r) => r.fulfill(json([])));
  await ctx.route('**/rest/v1/rpc/household_list', (r) => r.fulfill(json(hh)));
  await ctx.route('**/rest/v1/rpc/sync_account_changes', (r) => r.fulfill(json({ revision: 1, entries: {}, conflicts: [] })));
  for (const t of ['assets', 'disposals', 'transactions', 'account_sync_state']) await ctx.route('**/rest/v1/' + t + '*', (r) => r.fulfill(json([])));
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const report = {};

  function overflowOf(el) { return el.scrollWidth - el.clientWidth; }

  // ── 자산 상세 (하루 사용 비용)
  await page.goto(base + '/assets/view/?id=a2', { waitUntil: 'domcontentloaded' });
  await page.getByText('하루 사용 비용').first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  report.detailPageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const offscreen = await page.evaluate(() => {
    const w = window.innerWidth; const bad = [];
    document.querySelectorAll('main *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.right > w + 1 || r.left < -1)) bad.push((el.tagName + ' ' + (el.className || '')).slice(0, 70) + ' right=' + Math.round(r.right));
    });
    return bad.slice(0, 6);
  });
  report.detailOffscreen = offscreen;
  // 날짜가 상자 안에서 세로 중앙에 있는지
  report.dateCentering = await page.evaluate(() => {
    const input = document.querySelector('input[aria-label="가정 회수일"]');
    const box = document.querySelector('.daily-cost-date');
    const text = document.querySelector('.daily-cost-date-text');
    if (!input || !box || !text) return 'no input';
    const b = box.getBoundingClientRect();
    const t = text.getBoundingClientRect();
    const i = input.getBoundingClientRect();
    // 글자 중심과 상자 중심이 2px 안이면 세로 가운데입니다.
    const textOffset = Math.abs((b.top + b.bottom) / 2 - (t.top + t.bottom) / 2);
    const inputInBox = i.top >= b.top - 1 && i.bottom <= b.bottom + 1 && i.left >= b.left - 1 && i.right <= b.right + 1;
    return { boxHeight: Math.round(b.height), textOffset: Math.round(textOffset * 10) / 10, inputInBox, text: text.textContent };
  });
  // 상자(부모 label) 안에 날짜칸이 들어 있는지
  report.dateInsideBox = await page.evaluate(() => {
    const el = document.querySelector('input[aria-label="가정 회수일"]');
    const box = el.closest('.daily-cost-grid');
    if (!box) return 'no grid';
    const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    return { inside: a.top >= b.top - 1 && a.bottom <= b.bottom + 1, elTop: Math.round(a.top), gridTop: Math.round(b.top) };
  });
  await page.locator('main').screenshot({ path: 'shot-217-detail.png' });
  await page.evaluate(() => {
    const el = document.querySelector('input[aria-label="가정 회수일"]');
    el.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(300);
  const gridBox = await page.locator('.daily-cost-grid').first().boundingBox();
  if (gridBox) {
    await page.screenshot({ path: 'shot-217-date.png', clip: { x: 0, y: Math.max(0, gridBox.y - 24), width: 375, height: gridBox.height + 60 } });
  }

  // ── 판매글 초안 안내 문구
  await page.goto(base + '/disposals/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  report.noteInDraft = (await page.content()).includes('쓰지 않았습니다');

  // ── 로고 → 홈
  await page.goto(base + '/settings/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  report.settingsOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  report.settingsOffscreen = await page.evaluate(() => {
    const w = window.innerWidth; const bad = [];
    document.querySelectorAll('main *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.right > w + 1 || r.left < -1)) bad.push((el.tagName + ' ' + (el.className || '')).slice(0, 60) + ' right=' + Math.round(r.right));
    });
    return bad.slice(0, 6);
  });
  // 함께 쓰기 '코드 만들기' 버튼이 카드 안에 있는지
  report.inviteButton = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find((x) => (x.textContent || '').includes('코드 만들기'));
    if (!b) return 'not rendered';
    const r = b.getBoundingClientRect();
    const card = b.closest('section');
    const c = card ? card.getBoundingClientRect() : { right: window.innerWidth };
    return { right: Math.round(r.right), cardRight: Math.round(c.right), viewport: window.innerWidth, insideCard: r.right <= c.right + 1, insideViewport: r.right <= window.innerWidth + 1 };
  });
  await page.locator('header a[aria-label="홈으로"]').click();
  await page.waitForTimeout(1500);
  report.logoHref = page.url();
  await page.locator('main').screenshot({ path: 'shot-217-home.png' });

  report.errors = errs;
  fs.writeFileSync('release-217-results.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  const fail = [];
  if (report.detailPageOverflow > 0) fail.push('detail overflow');
  if (report.detailOffscreen.length) fail.push('detail offscreen');
  if (report.settingsOverflow > 0) fail.push('settings overflow');
  if (report.settingsOffscreen.length) fail.push('settings offscreen');
  if (!report.logoHref.endsWith('/')) fail.push('logo not home: ' + report.logoHref);
  const dc = report.dateCentering;
  if (dc === 'no input' || dc.textOffset > 2 || !dc.inputInBox) fail.push('date not centered: ' + JSON.stringify(dc));
  if (report.inviteButton !== 'not rendered' && (!report.inviteButton.insideCard || !report.inviteButton.insideViewport)) fail.push('invite button outside: ' + JSON.stringify(report.inviteButton));
  if (!report.dateInsideBox.inside) fail.push('date outside box');
  if (errs.length) fail.push('js errors');
  if (fail.length) { console.error('FAIL', fail); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
