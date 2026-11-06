const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:4711';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const out = {};
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.evaluate(() => {
    const now = '2026-10-31T00:00:00.000Z';
    const asset = { id:'seed1', workspaceId:'ws_personal_demo', name:'가치 요약 검사', category:'electronics',
      quantity:1, status:'in_use', isPackage:false, purchasePrice:500000, purchaseDate:'2026-10-31',
      residualValue:0, usefulLifeYears:5, createdAt:now, updatedAt:now, createdBy:'d', updatedBy:'d' };
    localStorage.setItem('assetly.demo.assets.v1', JSON.stringify([asset]));
    localStorage.setItem('assetly.demo.disposals.v2', JSON.stringify([]));
    localStorage.setItem('assetly.demo.transactions.v1', JSON.stringify([]));
  });
  await p.goto(BASE + '/assets/view/?id=seed1', { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  out.priceBig = await p.locator('text=지금 팔면 대략').count();
  out.sentence = await p.locator('text=씩 값이 줄어든다고').count();
  out.future = await p.locator('text=앞으로 이렇게 됩니다').count();
  out.milestones = await p.locator('text=년 후').count();
  out.basisHiddenFirst = (await p.locator('text=1년에 줄어드는 값').count()) === 0;
  await p.locator('text=계산 근거').click();
  await p.waitForTimeout(400);
  out.basisAfterClick = await p.locator('text=1년에 줄어드는 값').count();
  await p.screenshot({ path: '/home/user/assetly/shot-value.png', fullPage: false });
  await p.goto(BASE + '/settings/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(500);
  out.planCard = await p.locator('text=요금제').count();
  out.proCell = await p.locator('text=제한 없음').count();
  out.legacyWords = (await p.locator('text=가정').count()) + (await p.locator('text=기업').count());
  out.modeOptions = await p.locator('select option').count();
  out.basicBadge = await p.locator('text=BASIC').count();
  await p.screenshot({ path: '/home/user/assetly/shot-plan.png', fullPage: true });
  out.errors = errs;
  console.log(JSON.stringify(out, null, 2));
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
