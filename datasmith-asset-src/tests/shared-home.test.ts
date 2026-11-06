// 함께 보는 항목이 홈 화면에 제대로 정리되는지 확인합니다.
import { describe, expect, it } from 'vitest';
import { buildSharedHome, sharedAmountText, shortOwner } from '@/lib/sharedHome';
import type { SharedItem } from '@/lib/household';
import type { Asset } from '@/lib/types';

const base = {
  workspaceId: 'w',
  quantity: 1,
  isPackage: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-10-31T00:00:00Z',
  createdBy: 'u1',
  updatedBy: 'u1',
} as const;

function asset(over: Partial<Asset>): Asset {
  return { ...base, id: 'x', name: '이름', category: 'electronics', status: 'in_use', ...over } as Asset;
}

function item(over: Partial<SharedItem>): SharedItem {
  return {
    ownerId: 'owner-1',
    ownerEmail: 'wife@example.com',
    recordId: 'r1',
    asset: true,
    fixedCost: false,
    value: asset({}),
    ...over,
  } as SharedItem;
}

describe('함께 보는 항목 · 홈 화면', () => {
  it('공유받은 것이 없으면 카드에 아무것도 그리지 않는다', () => {
    expect(buildSharedHome([]).count).toBe(0);
    expect(buildSharedHome([]).rows).toEqual([]);
    expect(buildSharedHome([]).fixedCostTotal).toBe(0);
  });

  it('자산만 공유하면 이름·금액을 보여 주고 고정비 합계는 0이다', () => {
    const view = buildSharedHome([item({ value: asset({ id: 'a1', name: '휴대폰', purchasePrice: 900000 }) })]);
    expect(view.count).toBe(1);
    expect(view.rows[0].name).toBe('휴대폰');
    expect(view.rows[0].monthly).toBeNull();
    expect(view.fixedCostTotal).toBe(0);
    expect(sharedAmountText(view.rows[0])).toBe('900,000원');
  });

  it('고정비 공유를 켜면 한 달 금액을 합계에 넣는다', () => {
    const view = buildSharedHome([
      item({
        recordId: 'ln1',
        fixedCost: true,
        asset: false,
        value: asset({
          id: 'ln1',
          name: '전세자금 대출',
          category: 'loan',
          purchasePrice: 12000000,
          annualRate: 0,
          loanTermMonths: 12,
          loanRepayment: 'equal_payment',
        }),
      }),
    ]);
    expect(view.count).toBe(1);
    expect(view.fixedCostTotal).toBe(1000000);
    expect(sharedAmountText(view.rows[0])).toBe('1,000,000원 / 월');
  });

  it('고정비 공유를 끈 대출은 한 달 합계에 넣지 않는다', () => {
    const view = buildSharedHome([
      item({
        fixedCost: false,
        asset: true,
        value: asset({ category: 'loan', purchasePrice: 12000000, annualRate: 0, loanTermMonths: 12, loanRepayment: 'equal_payment' }),
      }),
    ]);
    expect(view.fixedCostTotal).toBe(0);
  });

  it('이름이 없거나 값이 비어 있는 항목은 지어내지 않고 건너뛴다', () => {
    const view = buildSharedHome([item({ value: null }), item({ recordId: 'r2', value: asset({ name: '   ' }) })]);
    expect(view.count).toBe(0);
  });

  it('공유한 사람은 중복 없이 한 번만 표시한다', () => {
    const view = buildSharedHome([
      item({ recordId: 'r1' }),
      item({ recordId: 'r2' }),
      item({ recordId: 'r3', ownerId: 'owner-2', ownerEmail: 'mom@example.com' }),
    ]);
    expect(view.ownerEmails).toEqual(['wife@example.com', 'mom@example.com']);
    expect(view.count).toBe(3);
  });

  it('한 달 금액이 큰 항목이 먼저 온다', () => {
    const view = buildSharedHome([
      item({ recordId: 'small', value: asset({ name: '작은 것', purchasePrice: 10000 }) }),
      item({
        recordId: 'big',
        fixedCost: true,
        value: asset({ name: '큰 것', category: 'fixedcost', purchasePrice: 80000, billingCycle: 'monthly' }),
      }),
    ]);
    expect(view.rows[0].name).toBe('큰 것');
    expect(view.rows[1].name).toBe('작은 것');
  });

  it('사람 이름은 메일 앞부분만 짧게 쓴다', () => {
    expect(shortOwner('gohyeon971125@naver.com')).toBe('gohyeon971125');
    expect(shortOwner('')).toBe('함께 쓰는 사람');
  });
});
