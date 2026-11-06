import { describe, expect, it } from 'vitest';
import {
  billingLabel,
  cashKindLabel,
  fixedCostSummary,
  loanPlan,
  loanRepaymentLabel,
  monthlyAmountForCycle,
  monthlyFixedCost,
} from '../lib/fixedCost';
import type { Asset } from '../lib/types';

function asset(partial: Partial<Asset> & { id: string }): Asset {
  return {
    workspaceId: 'ws',
    name: partial.id,
    category: 'subscription',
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

/** 원리금균등을 "한 달씩 장부를 적어 보는" 방식으로 따로 계산합니다(계산식 검산용). */
function amortize(principal: number, annualRate: number, months: number): { payment: number; lastBalance: number } {
  const i = annualRate / 100 / 12;
  const payment = i === 0 ? principal / months : (principal * i) / (1 - Math.pow(1 + i, -months));
  let balance = principal;
  for (let m = 0; m < months; m += 1) {
    balance = balance + balance * i - payment;
  }
  return { payment, lastBalance: balance };
}

describe('대출 월 납입액 계산', () => {
  it('원리금균등은 장부를 한 달씩 적은 값과 1원 안쪽으로 같다', () => {
    const plan = loanPlan({ principal: 12_000_000, annualRate: 5, months: 36, method: 'equal_payment' });
    const manual = amortize(12_000_000, 5, 36);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(Math.abs(plan.monthlyPayment - manual.payment)).toBeLessThanOrEqual(1);
    // 마지막 달까지 갚고 나면 남은 원금이 0에 가까워야 합니다.
    expect(Math.abs(manual.lastBalance)).toBeLessThanOrEqual(1);
    expect(plan.totalInterest).toBeGreaterThan(0);
    expect(plan.totalPayment).toBeGreaterThan(12_000_000);
  });

  it('이자율 0%는 원금을 기간으로 나눈 값과 같다', () => {
    const plan = loanPlan({ principal: 12_000_000, annualRate: 0, months: 36 });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.monthlyPayment).toBe(333_333);
    expect(plan.totalInterest).toBe(0);
  });

  it('원금균등 첫 달은 원금/기간 + 한 달 이자다', () => {
    const plan = loanPlan({ principal: 12_000_000, annualRate: 6, months: 24, method: 'equal_principal' });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    // 500,000 + 60,000
    expect(plan.firstPayment).toBe(560_000);
    expect(plan.lastPayment).toBeLessThan(plan.firstPayment);
  });

  it('만기일시는 매달 이자만, 마지막 달에 원금을 더한다', () => {
    const plan = loanPlan({ principal: 12_000_000, annualRate: 6, months: 24, method: 'interest_only' });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.monthlyPayment).toBe(60_000);
    expect(plan.lastPayment).toBe(12_060_000);
    expect(plan.totalInterest).toBe(1_440_000);
  });

  it('값이 비면 계산하지 않고 이유를 알려 준다(0원으로 채우지 않는다)', () => {
    expect(loanPlan({ principal: 0, annualRate: 5, months: 12 }).ok).toBe(false);
    expect(loanPlan({ principal: 1_000_000, annualRate: 5, months: 0 }).ok).toBe(false);
    expect(loanPlan({ principal: 1_000_000, annualRate: -1, months: 12 }).ok).toBe(false);
  });
});

describe('구독 주기 → 한 달 금액', () => {
  it('주기마다 1년에 몇 번인지로 나눠 계산한다', () => {
    expect(monthlyAmountForCycle(12_000, 'monthly')).toBe(12_000);
    expect(monthlyAmountForCycle(36_000, 'quarterly')).toBe(12_000);
    expect(monthlyAmountForCycle(120_000, 'yearly')).toBe(10_000);
    expect(monthlyAmountForCycle(3_000, 'weekly')).toBe(13_000); // 3,000 × 52 ÷ 12 = 13,000
  });

  it('금액이 없으면 0이고, 주기를 비우면 매월로 본다', () => {
    expect(monthlyAmountForCycle(0, 'monthly')).toBe(0);
    expect(monthlyAmountForCycle(9_900, undefined)).toBe(9_900);
    expect(billingLabel(undefined)).toBe('매월');
    expect(loanRepaymentLabel(undefined)).toBe('원리금균등');
    expect(cashKindLabel(undefined)).toBe('종류 미입력');
  });
});

describe('한 달 고정비 합계', () => {
  it('구독과 대출을 따로 더하고, 계산 불가 건은 합계에서 빼고 따로 센다', () => {
    const assets: Asset[] = [
      asset({ id: 'sub1', category: 'subscription', name: '넷플릭스', purchasePrice: 17_000, billingCycle: 'monthly' }),
      asset({ id: 'sub2', category: 'subscription', name: '연간 구독', purchasePrice: 120_000, billingCycle: 'yearly' }),
      asset({ id: 'loan1', category: 'loan', name: '자동차 할부', purchasePrice: 12_000_000, annualRate: 0, loanTermMonths: 36 }),
      asset({ id: 'loan2', category: 'loan', name: '금리 미입력', purchasePrice: 1_000_000 }),
      asset({ id: 'elec', category: 'electronics', name: '아이폰', purchasePrice: 1_550_000 }),
    ];
    const s = fixedCostSummary(assets);
    expect(s.subscriptions).toBe(27_000);
    expect(s.loans).toBe(333_333);
    expect(s.total).toBe(360_333);
    expect(s.items).toHaveLength(3);
    expect(s.incomplete).toBe(1);
    expect(s.items[0].monthly).toBeGreaterThanOrEqual(s.items[1].monthly);
  });

  it('이미 내보낸 구독·대출은 고정비에 넣지 않는다', () => {
    const assets: Asset[] = [
      asset({ id: 'sub1', category: 'subscription', purchasePrice: 10_000, status: 'sold' }),
    ];
    expect(fixedCostSummary(assets).total).toBe(0);
    expect(monthlyFixedCost(assets[0])).toBe(10_000);
  });
});
