const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

// static export 서버
const root = '/home/user/assetly/out';
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  let file = path.join(root, url);
  try { if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html'); } catch { file = path.join(root, '404.html'); }
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwcJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPDs0NDP/wAALCAABAAEBAREA/8QAFAABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AmAA/9k=',
  'base64'
);

(async () => {
  await new Promise((r) => server.listen(4511, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));

  const now = '2026-10-30T10:00:00.000Z';
  const asset = { id: 'asset_e2e', workspaceId: 'ws', name: 'E2E 아이폰', category: 'electronics', quantity: 1,
    purchasePrice: 1000000, purchaseDate: '2025-01-10', usefulLifeYears: 3, residualValue: 100000,
    status: 'in_use', createdAt: now, updatedAt: now, createdBy: 'me', updatedBy: 'me' };
  const disp = { id: 'disp_e2e', assetId: 'asset_e2e', workspaceId: 'ws', method: 'sell', stage: 'document',
    conditionScore: 7, recipientName: '당근 구매자', money: { incomeActual: 600000, costActual: 5000 },
    proofType: 'photo', approvedByUser: false, createdAt: now, updatedAt: now };

  await page.goto('http://127.0.0.1:4511/');
  await page.evaluate(([a, d]) => {
    localStorage.setItem('assetly.demo.assets.v1', JSON.stringify([a]));
    localStorage.setItem('assetly.demo.disposals.v2', JSON.stringify([d]));
  }, [asset, disp]);

  await page.goto('http://127.0.0.1:4511/disposals/view/?id=disp_e2e');
  await page.waitForSelector('text=증빙 사진', { timeout: 15000 });
  const before = await page.locator('text=/0장/').count();

  // 사진 첨부 (파일 고르기와 같은 경로)
  await page.setInputFiles('input[type="file"]', '/tmp/receipt.jpg');
  await page.waitForSelector('img[alt*="증빙"]', { timeout: 20000 });
  const countAfterAttach = await page.locator('img[alt*="증빙"]').count();
  const headerAfterAttach = await page.locator('text=/1장/').count();
  const idbAfterAttach = await page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('assetly_demo_media_v1', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const rows = await new Promise((res, rej) => { const t = db.transaction('evidence', 'readonly'); const q = t.objectStore('evidence').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    return rows.map((r) => ({ id: r.id, bytes: r.blob && r.blob.size, sha: (r.sha256 || '').slice(0, 8) }));
  });

  // ★ 새로고침 후에도 남아 있는지
  await page.reload();
  await page.waitForSelector('text=증빙 사진', { timeout: 15000 });
  await page.waitForTimeout(1200);
  const countAfterReload = await page.locator('img[alt*="증빙"]').count();
  const headerAfterReload = await page.locator('text=/1장/').count();

  // ★ 완료된 기록 수정 화면 진입 + 저장
  await page.evaluate(() => {
    const list = JSON.parse(localStorage.getItem('assetly.demo.disposals.v2'));
    list[0].stage = 'complete';
    list[0].completedAt = '2026-10-30T09:00:00.000Z';
    localStorage.setItem('assetly.demo.disposals.v2', JSON.stringify(list));
  });
  await page.goto('http://127.0.0.1:4511/disposals/view/?id=disp_e2e');
  await page.waitForTimeout(800);
  const hasEditBtn = await page.locator('a:has-text("수정")').count();
  const photoOnCompleted = await page.locator('img[alt*="증빙"]').count();
  await page.goto('http://127.0.0.1:4511/disposals/edit/?id=disp_e2e');
  await page.waitForSelector('text=기록 수정', { timeout: 15000 });
  const moneyInput = page.locator('input[inputmode="numeric"]').first();
  await moneyInput.fill('700000');
  await page.locator('button:has-text("저장")').last().click();
  await page.waitForTimeout(800);
  const saveMsg = await page.locator('text=저장했습니다').count();
  const stored = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('assetly.demo.disposals.v2'))[0];
    const tx = JSON.parse(localStorage.getItem('assetly.demo.transactions.v1') || '[]');
    return { editCount: d.editCount, editedAt: d.editedAt, income: d.money.incomeActual, txIncome: tx[0] && tx[0].income, txNet: tx[0] && tx[0].net };
  });

  console.log(JSON.stringify({
    before0: before, countAfterAttach, headerAfterAttach, idbAfterAttach,
    RELOAD: { countAfterReload, headerAfterReload },
    completed: { hasEditBtn, photoOnCompleted },
    edit: { saveMsg, stored },
    errors: errs,
  }, null, 2));
  await browser.close();
  server.close();
})().catch((e) => { console.error('FATAL', e.message); process.exit(1); });
