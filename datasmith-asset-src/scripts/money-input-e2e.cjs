// 금액 입력칸에 쉼표가 들어가고, 저장되는 값은 숫자인지 확인
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
  await p.addInitScript(() => {
    localStorage.setItem('assetly.demo.assets.v1', JSON.stringify([]));
  });
  await p.goto(base + '/assets/new/', { waitUntil: 'networkidle' });
  const price = p.locator('input[aria-label="구매 가격 (원)"]');
  await price.click();
  await price.type('1550000', { delay: 20 });
  const shown = await price.inputValue();
  // 수량 칸이 있는지
  const hasQtyGoods = await p.locator('text=수량').count();
  // 카테고리: 대출
  await p.getByRole('button', { name: /대출/ }).first().click();
  await p.waitForTimeout(200);
  const hasQtyLoan = await p.locator('text=수량').count();
  const loanPrice = p.locator('input[aria-label="받은 원금 (원)"]');
  const loanShown = loanPrice ? await loanPrice.inputValue() : '(칸 없음)';
  await p.getByRole('button', { name: /현금/ }).first().click();
  await p.waitForTimeout(150);
  const hasQtyCash = await p.locator('text=수량').count();
  await p.getByRole('button', { name: /고정비/ }).first().click();
  await p.waitForTimeout(150);
  const hasQtyFixed = await p.locator('text=수량').count();
  const out = { shown, hasQtyGoods, hasQtyLoan, hasQtyCash, hasQtyFixed, loanShown };
  console.log(JSON.stringify(out));
  await b.close();
})();
