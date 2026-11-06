import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import {
  categoryProfile,
  isMoneyCategory,
  showsDepreciation,
  showsDisposal,
  showsMarket,
} from '../lib/categoryFields';
import {
  getWindDown,
  planWindDown,
  remainingPrincipal,
  windDownMethods,
  type WindDownOutcome,
} from '../lib/windDown';
import type { Asset } from '../lib/types';

function asset(partial: Partial<Asset> & { id: string }): Asset {
  return {
    workspaceId: 'ws',
    name: partial.id,
    category: 'electronics',
    quantity: 1,
    status: 'in_use',
    isPackage: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdBy: 'u',
    updatedBy: 'u',
    ...partial,
  } as Asset;
}

/** 성공 결과만 꺼내는 도우미 — 실패하면 그 이유를 그대로 보여 줍니다. */
function expectOk(result: WindDownOutcome | { ok: false; message: string }): WindDownOutcome {
  if (result.ok === false) throw new Error(result.message);
  return result;
}

describe('v2.0.0 카테고리별 화면 구성', () => {
  it('자산은 시세·처분·감가상각을 보여 준다', () => {
    for (const c of ['electronics', 'fashion', 'appliance', 'furniture', 'stationery', 'other'] as const) {
      expect(showsMarket(c)).toBe(true);
      expect(showsDisposal(c)).toBe(true);
      expect(showsDepreciation(c)).toBe(true);
    }
  });

  it('돈은 시세·처분·감가상각을 보여 주지 않는다', () => {
    for (const c of ['cash', 'loan', 'subscription', 'investment'] as const) {
      expect(showsMarket(c)).toBe(false);
      expect(showsDisposal(c)).toBe(false);
      expect(isMoneyCategory(c)).toBe(true);
    }
    expect(showsDepreciation('cash')).toBe(false);
    expect(showsDepreciation('loan')).toBe(false);
    expect(showsDepreciation('subscription')).toBe(false);
  });

  it('대출은 금융기관·상품명, 구독은 제공사·요금제로 이름이 바뀐다', () => {
    expect(categoryProfile('loan').brandLabel).toBe('금융기관');
    expect(categoryProfile('loan').modelLabel).toBe('상품명');
    expect(categoryProfile('loan').priceLabel).toBe('받은 원금 (원)');
    expect(categoryProfile('fixedcost').brandLabel).toBe('결제처');
    expect(categoryProfile('fixedcost').modelLabel).toBe('요금제·항목');
    expect(categoryProfile('fixedcost').nameLabel).toBe('고정비 명목');
    expect(categoryProfile('cash').priceLabel).toBe('잔액 (원)');
    expect(categoryProfile('cash').modelLabel).toBe('계좌 이름');
    expect(categoryProfile('investment').modelLabel).toBe('종목·상품명');
    expect(categoryProfile('electronics').brandLabel).toBe('브랜드');
  });

  it('보증 종료일은 전자기기·가전·가구·패션에만, 사용 시작일은 자산에만 나온다', () => {
    expect(categoryProfile('electronics').showWarranty).toBe(true);
    expect(categoryProfile('appliance').showWarranty).toBe(true);
    expect(categoryProfile('furniture').showWarranty).toBe(true);
    expect(categoryProfile('stationery').showWarranty).toBe(false);
    expect(categoryProfile('electronics').showUseStart).toBe(true);
    for (const c of ['cash', 'loan', 'subscription', 'investment'] as const) {
      expect(categoryProfile(c).showUseStart).toBe(false);
      expect(categoryProfile(c).showWarranty).toBe(false);
    }
  });
});

describe('v2.0.0 돈의 정리(종료)', () => {
  it('대출은 상환 완료·부분 상환 두 가지만 쓸 수 있다', () => {
    expect(windDownMethods('loan').map((m) => m.key)).toEqual(['loan_payoff', 'loan_partial']);
    expect(windDownMethods('subscription').map((m) => m.key)).toEqual(['sub_end']);
    expect(windDownMethods('cash').map((m) => m.key)).toEqual(['cash_buy', 'cash_invest', 'cash_loan_pay']);
    expect(windDownMethods('investment').map((m) => m.key)).toEqual(['inv_sell']);
    expect(windDownMethods('electronics')).toEqual([]);
  });

  it('일시납은 남은 원금 전부를 갚아야 하고, 끝나면 상태가 정리 완료로 바뀐다', () => {
    const loan = asset({ id: 'loan', category: 'loan', purchasePrice: 12_000_000, remainingPrincipal: 8_400_000 });
    const tooLittle = planWindDown({ asset: loan, method: 'loan_payoff', amount: 1_000_000, date: '2026-11-01' });
    expect(tooLittle.ok).toBe(false);

    const done = expectOk(planWindDown({ asset: loan, method: 'loan_payoff', amount: 8_400_000, date: '2026-11-01' }));
    expect(done.patch.remainingPrincipal).toBe(0);
    expect(done.patch.status).toBe('closed');
    expect(done.patch.closedAt).toBe('2026-11-01T00:00:00.000Z');
  });

  it('부분 상환은 남은 원금만 줄고 대출은 계속 살아 있다', () => {
    const loan = asset({ id: 'loan', category: 'loan', purchasePrice: 12_000_000, remainingPrincipal: 8_400_000 });
    const r = expectOk(planWindDown({ asset: loan, method: 'loan_partial', amount: 2_400_000, date: '2026-11-01' }));
    expect(r.patch.remainingPrincipal).toBe(6_000_000);
    expect(r.patch.status).toBeUndefined();
    expect(r.patch.closedAt).toBeUndefined();
    expect(r.patch.closeLog).toHaveLength(1);
  });

  it('부분 상환으로 0원이 되면 그때 상환 완료로 바뀐다', () => {
    const loan = asset({ id: 'loan', category: 'loan', purchasePrice: 12_000_000, remainingPrincipal: 3_000_000 });
    const r = expectOk(planWindDown({ asset: loan, method: 'loan_partial', amount: 3_000_000, date: '2026-11-01' }));
    expect(r.patch.remainingPrincipal).toBe(0);
    expect(r.patch.status).toBe('closed');
  });

  it('남은 원금 기록이 없으면 처음 원금을 남은 원금으로 본다', () => {
    expect(remainingPrincipal({ purchasePrice: 5_000_000 })).toBe(5_000_000);
    expect(remainingPrincipal({ purchasePrice: 5_000_000, remainingPrincipal: 2_000_000 })).toBe(2_000_000);
  });

  it('현금은 잔액을 넘겨 쓸 수 없고, 쓰면 잔액이 줄어든다', () => {
    const cash = asset({ id: 'cash', category: 'cash', purchasePrice: 3_000_000 });
    const over = planWindDown({ asset: cash, method: 'cash_buy', amount: 4_000_000, date: '2026-11-01' });
    expect(over.ok).toBe(false);

    const ok = expectOk(planWindDown({ asset: cash, method: 'cash_buy', amount: 450_000, date: '2026-11-01' }));
    expect(ok.patch.purchasePrice).toBe(2_550_000);
  });

  it('현금을 투자로 돌리면 잔액이 줄고 투자자산이 새로 만들어진다', () => {
    const cash = asset({ id: 'cash', category: 'cash', purchasePrice: 3_000_000 });
    const r = expectOk(planWindDown({ asset: cash, method: 'cash_invest', amount: 1_000_000, date: '2026-11-01' }));
    expect(r.patch.purchasePrice).toBe(2_000_000);
    expect(r.create?.category).toBe('investment');
    expect(r.create?.purchasePrice).toBe(1_000_000);
    expect(r.create?.purchaseDate).toBe('2026-11-01');
  });

  it('현금으로 대출을 갚으면 잔액과 남은 원금이 함께 줄어든다', () => {
    const cash = asset({ id: 'cash', category: 'cash', purchasePrice: 3_000_000 });
    const loan = asset({ id: 'loan', category: 'loan', purchasePrice: 12_000_000, remainingPrincipal: 8_400_000 });
    const r = expectOk(
      planWindDown({ asset: cash, method: 'cash_loan_pay', amount: 1_000_000, date: '2026-11-01', loans: [loan] }),
    );
    expect(r.patch.purchasePrice).toBe(2_000_000);
    expect(r.alsoUpdate?.[0].id).toBe('loan');
    expect(r.alsoUpdate?.[0].patch.remainingPrincipal).toBe(7_400_000);
  });

  it('갚을 대출이 없으면 진행하지 않고 이유를 알려 준다', () => {
    const cash = asset({ id: 'cash', category: 'cash', purchasePrice: 3_000_000 });
    const r = planWindDown({ asset: cash, method: 'cash_loan_pay', amount: 100_000, date: '2026-11-01', loans: [] });
    expect(r.ok).toBe(false);
  });

  it('구독 종료와 투자 매도는 날짜·금액을 기록하고 정리 완료 상태로 만든다', () => {
    const sub = asset({ id: 'sub', category: 'subscription', purchasePrice: 17_000, billingCycle: 'monthly' });
    const s = expectOk(planWindDown({ asset: sub, method: 'sub_end', date: '2026-11-01' }));
    expect(s.patch.status).toBe('closed');

    const inv = asset({ id: 'inv', category: 'investment', purchasePrice: 5_000_000 });
    const i = expectOk(planWindDown({ asset: inv, method: 'inv_sell', amount: 5_600_000, date: '2026-11-01' }));
    expect(i.patch.saleProceeds).toBe(5_600_000);
    expect(i.patch.status).toBe('closed');
  });

  it('돈이 아닌 자산에는 정리 방법을 적용하지 않는다', () => {
    const phone = asset({ id: 'p', category: 'electronics', purchasePrice: 1_550_000 });
    const r = planWindDown({ asset: phone, method: 'loan_payoff', amount: 10_000, date: '2026-11-01' });
    expect(r.ok).toBe(false);
  });

  it('금액이 비면 지어내지 않고 이유를 알려 준다', () => {
    const cash = asset({ id: 'cash', category: 'cash', purchasePrice: 3_000_000 });
    const r = planWindDown({ asset: cash, method: 'cash_buy', amount: null, date: '2026-11-01' });
    expect(r.ok).toBe(false);
    if (r.ok === false) expect(r.message).toContain('입력');
  });

  it('잘못된 날짜는 거절한다', () => {
    const sub = asset({ id: 'sub', category: 'subscription', purchasePrice: 17_000 });
    const r = planWindDown({ asset: sub, method: 'sub_end', date: '2026-13-45' });
    expect(r.ok).toBe(false);
  });

  it('정리 방법 이름은 실제 금융 용어를 쓴다', () => {
    expect(getWindDown('loan_payoff').label).toBe('상환 완료 (일시납)');
    expect(getWindDown('loan_partial').label).toBe('부분 상환 (분할납)');
    expect(getWindDown('sub_end').label).toBe('고정비 종료');
  });
});

describe('v2.0.0 화면 연결 확인', () => {
  it('자산 상세는 자산에만 시세·처분를 보여 주고, 돈에는 정리 화면을 붙인다', () => {
    const s = readFileSync('app/assets/view/page.tsx', 'utf8');
    expect(s).toContain('showsMarket');
    expect(s).toContain('showsDisposal');
    expect(s).toContain('WindDownPanel');
  });

  it('입력 화면은 카테고리 설정을 따른다', () => {
    const s = readFileSync('components/AssetForm.tsx', 'utf8');
    expect(s).toContain('categoryProfile');
    expect(s).toContain('profile.showUseStart');
    expect(s).toContain('profile.showWarranty');
    expect(s).toContain('profile.brandLabel');
    expect(s).toContain('profile.vendorLabel');
  });

  it('정리 완료 상태가 상태 목록과 보유 제외 목록에 들어 있다', () => {
    const c = readFileSync('lib/categories.ts', 'utf8');
    expect(c).toContain("closed: { label: '청산 완료'");
    expect(c).toContain("'closed'");
  });

  it('버전 기록이 있고 변경 기록 파일이 있다', () => {
    const v = readFileSync('lib/version.ts', 'utf8');
    expect(v).toMatch(/APP_VERSION = '\d+\.\d+\.\d+'/);
    expect(existsSync('CHANGELOG.md')).toBe(true);
  });
});
