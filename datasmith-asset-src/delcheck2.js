const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:4751';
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
    localStorage.setItem('assetly.demo.market.v1', JSON.stringify([
      { id:'m1', assetId:'s1', basis:'asking_price', price:600000, sourceLabel:'당근', collectedAt:now },
      { id:'m2', assetId:'s1', basis:'asking_price', price:620000, sourceLabel:'중고나라', collectedAt:now }
    ]));
    localStorage.setItem('assetly.demo.prefs.v1', JSON.stringify({ primaryMode:'light', secondaryModes:['saver'],
      notificationsEnabled:false, plan:'pro', updatedAt:now }));
  });
  await p.goto(BASE + '/assets/view/?id=s1', { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  // '중고 시세' 카드 안의 삭제 버튼만 정확히 선택
  const card = p.locator('section', { hasText: '중고 시세' }).first();
  const delBtn = card.getByRole('button', { name: '삭제' }).first();
  const t0 = await card.innerText();
  await delBtn.click();
  await p.waitForTimeout(900);
  const t1 = await card.innerText();
  const stored = await p.evaluate(() => localStorage.getItem('assetly.demo.market.v1'));
  const remain = JSON.parse(stored || '[]');
  console.log(JSON.stringify({
    countBefore: (t0.match(/(\d+)건 확인/)||[])[1],
    countAfterDelete: (t1.match(/(\d+)건 확인/)||[])[1],
    rowsAfter: await card.locator('li').count(),
    storedRows: remain.length,
    storedIds: remain.map(r => r.id),
    assetStillThere: (await p.locator('text=아이폰 15').count()) > 0,
    errors: errs,
  }, null, 2));
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
