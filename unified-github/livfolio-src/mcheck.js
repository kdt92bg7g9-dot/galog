const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:4721';
async function seed(p, plan) {
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.evaluate((plan) => {
    const now = '2026-10-31T00:00:00.000Z';
    localStorage.setItem('assetly.demo.assets.v1', JSON.stringify([{ id:'seed1', workspaceId:'ws_personal_demo',
      name:'아이폰 15', category:'electronics', brand:'Apple', model:'iPhone 15 128GB', quantity:1, status:'in_use',
      isPackage:false, purchasePrice:1200000, purchaseDate:'2025-03-01', residualValue:0, usefulLifeYears:5,
      createdAt:now, updatedAt:now, createdBy:'d', updatedBy:'d' }]));
    localStorage.setItem('assetly.demo.disposals.v2', '[]');
    localStorage.setItem('assetly.demo.transactions.v1', '[]');
    localStorage.setItem('assetly.demo.market.v1', JSON.stringify([
      { id:'m1', assetId:'seed1', basis:'asking_price', price:620000, sourceLabel:'당근', collectedAt:now },
      { id:'m2', assetId:'seed1', basis:'confirmed_deal', price:580000, sourceLabel:'번개장터', collectedAt:now },
      { id:'m3', assetId:'seed1', basis:'asking_price', price:650000, sourceLabel:'중고나라', collectedAt:now },
      { id:'m4', assetId:'seed1', basis:'asking_price', price:610000, sourceLabel:'당근', collectedAt:now },
      { id:'m5', assetId:'seed1', basis:'confirmed_deal', price:600000, sourceLabel:'당근', collectedAt:now, conditionNote:'배터리 91%' }
    ]));
    localStorage.setItem('assetly.demo.prefs.v1', JSON.stringify({ primaryMode:'light', secondaryModes:['saver'],
      notificationsEnabled:false, plan, updatedAt:now }));
  }, plan);
}
(async () => {
  const b = await chromium.launch();
  const out = {};
  // --- 베이직 ---
  const p1 = await b.newPage({ viewport: { width: 390, height: 844 } });
  const e1 = []; p1.on('pageerror', e => e1.push(e.message));
  await seed(p1, 'basic');
  await p1.goto(BASE + '/assets/view/?id=seed1', { waitUntil: 'networkidle' });
  await p1.waitForTimeout(900);
  out.basicProChip = await p1.locator('text=PRO').count();
  out.basicLinks = await p1.locator('a:has-text("당근")').count();
  out.basicNoAdd = (await p1.locator('text=확인한 가격 추가').count()) === 0;
  out.basicErrors = e1;
  const card = p1.locator('section', { hasText: '중고 시세' }).first();
  await card.screenshot({ path: '/home/user/assetly/shot-market-basic.png' });

  // --- 프로 ---
  const p2 = await b.newPage({ viewport: { width: 390, height: 844 } });
  const e2 = []; p2.on('pageerror', e => e2.push(e.message));
  await seed(p2, 'pro');
  await p2.goto(BASE + '/assets/view/?id=seed1', { waitUntil: 'networkidle' });
  await p2.waitForTimeout(900);
  out.proAddBox = await p2.locator('text=확인한 가격 추가').count();
  out.proMedian = (await p2.locator('section', { hasText: '중고 시세' }).first().innerText()).match(/가운데 값[^0-9]*([\d,]+원)/);
  out.proRows = await p2.locator('section', { hasText: '중고 시세' }).first().locator('li').count();
  out.proSuggest = await p2.locator('text=이 가격을 권합니다').count();
  out.proCompare = await p2.locator('text=내 감가상각 계산값').count();

  // 가격 추가 동작
  await p2.locator('input[placeholder="예: 450000"]').fill('630000');
  await p2.locator('button:has-text("추가")').first().click();
  await p2.waitForTimeout(900);
  const after = await p2.locator('section', { hasText: '중고 시세' }).first().innerText();
  out.afterAddCount = (after.match(/(\d+)건 확인/) || [])[1];
  out.afterAddMedian = (after.match(/가운데 값[^0-9]*([\d,]+원)/) || [])[1];
  // 빼기 동작
  await p2.locator('button:has-text("빼기")').first().click();
  await p2.waitForTimeout(800);
  const after2 = await p2.locator('section', { hasText: '중고 시세' }).first().innerText();
  out.afterExcludeCount = (after2.match(/(\d+)건 확인/) || [])[1];
  out.excludedNote = after2.includes('통계에서 뺀 값');
  // 새로고침 유지
  await p2.reload({ waitUntil: 'networkidle' });
  await p2.waitForTimeout(900);
  out.persisted = (await p2.locator('section', { hasText: '중고 시세' }).first().innerText()).includes('6건 확인');
  const card2 = p2.locator('section', { hasText: '중고 시세' }).first();
  await card2.screenshot({ path: '/home/user/assetly/shot-market-pro.png' });
  await p2.screenshot({ path: '/home/user/assetly/shot-asset-full.png', fullPage: true });
  out.proErrors = e2;
  console.log(JSON.stringify(out, null, 2));
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
