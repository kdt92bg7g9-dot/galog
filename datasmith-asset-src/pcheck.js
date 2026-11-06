const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:4731';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.evaluate(() => {
    const now = '2026-10-31T00:00:00.000Z';
    localStorage.setItem('assetly.demo.assets.v1', JSON.stringify([{ id:'s1', workspaceId:'ws_personal_demo',
      name:'아이폰 15', category:'electronics', brand:'Apple', model:'iPhone 15', quantity:1, status:'in_use',
      isPackage:false, purchasePrice:1200000, purchaseDate:'2025-03-01', residualValue:0, usefulLifeYears:5,
      createdAt:now, updatedAt:now, createdBy:'d', updatedBy:'d' }]));
    localStorage.setItem('assetly.demo.market.v1', '[]');
    localStorage.setItem('assetly.demo.prefs.v1', JSON.stringify({ primaryMode:'light', secondaryModes:['saver'],
      notificationsEnabled:false, plan:'pro', updatedAt:now }));
  });
  await p.goto(BASE + '/assets/view/?id=s1', { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const card = () => p.locator('section', { hasText: '중고 시세' }).first();
  await p.locator('input[placeholder="예: 450000"]').fill('555000');
  await p.locator('button:has-text("추가")').first().click();
  await p.waitForTimeout(700);
  const before = await card().innerText();
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const after = await card().innerText();
  // 삭제 후에도 반영되는지
  await p.locator('button:has-text("삭제")').first().click();
  await p.waitForTimeout(700);
  const afterDel = await card().innerText();
  console.log(JSON.stringify({
    savedBefore: (before.match(/(\d+)건 확인/)||[])[1],
    afterReload: (after.match(/(\d+)건 확인/)||[])[1],
    priceSurvived: after.includes('555,000원'),
    afterDelete: (afterDel.match(/(\d+)건 확인/)||[])[1],
    errors: errs,
  }, null, 2));
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
