// 브라우저에서 실제로 Supabase 에 닿는지 확인합니다. (설정 → 서버 연결 진단)
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:4601';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  const out = {};

  // 1) 로그인 화면
  await page.goto(BASE + '/login/', { waitUntil: 'networkidle' });
  out.loginTitle = await page.locator('h2').first().innerText();
  out.emailInputs = await page.locator('input[type=email]').count();
  out.pwInputs = await page.locator('input[type=password]').count();
  out.noEnvWarning = !(await page.locator('text=서버 연결 설정이 없습니다').count());

  // 2) 틀린 비밀번호로 로그인 → 서버가 응답하는지
  await page.fill('input[type=email]', 'probe-not-a-user@assetly.invalid');
  await page.fill('input[type=password]', 'wrongpassword123');
  await page.click('button[type=submit]');
  await page.waitForTimeout(3500);
  out.loginError = (await page.locator('[role=alert]').first().innerText().catch(() => '')).trim();

  // 3) 설정 화면 진단 결과
  await page.goto(BASE + '/settings/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(6000);
  const panel = page.locator('section', { hasText: '서버 연결' }).first();
  out.panelText = (await panel.innerText()).replace(/\n+/g, ' | ').slice(0, 900);
  out.diagRows = await panel.locator('li').allInnerTexts();

  // 4) 홈이 여전히 동작
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  out.homeOk = await page.locator('text=보유 자산').count();

  out.errors = errors;
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
})().catch((e) => {
  console.error('FAIL', e.message);
  process.exit(1);
});
