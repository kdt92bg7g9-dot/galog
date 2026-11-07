import { describe, expect, it } from 'vitest';
import { monthlyFixedCost, fixedCostSummary } from '@/lib/fixedCost';
import { assetFromRow, assetRow } from '@/lib/supabase/sync';
import type { Asset } from '@/lib/types';

const y = new Date().getFullYear();
const base = { id: 'a1', workspaceId: 'w', name: '자동차세', category: 'fixedcost', quantity: 1, status: 'using', createdAt: '2025-01-01T00:00:00Z', updatedAt: '2025-01-01T00:00:00Z', billingCycle: 'yearly' } as unknown as Asset;

describe('매년 변동 고정비', () => {
  it('올해 금액 ÷ 12 를 월 고정비로 계산하고 입력 없는 해는 0원', () => {
    const a = { ...base, amountVariability: 'yearly', yearlyAmounts: { [String(y)]: 240000, [String(y - 1)]: 120000 } } as Asset;
    expect(monthlyFixedCost(a)).toBe(20000);
    const none = { ...base, amountVariability: 'yearly', yearlyAmounts: { [String(y - 1)]: 120000 } } as Asset;
    expect(monthlyFixedCost(none)).toBe(0);
    expect(fixedCostSummary([a]).items[0].variability).toBe('yearly');
    expect(fixedCostSummary([none]).incomplete).toBe(1);
  });
  it('DB 구조 변경 없이 monthly_amounts 에 담았다가 그대로 복원', () => {
    const a = { ...base, amountVariability: 'yearly', yearlyAmounts: { [String(y)]: 240000 } } as Asset;
    const row = assetRow(a, 'u1') as Record<string, unknown>;
    expect(row.amount_variability).toBe('same');
    const back = assetFromRow({ ...row, id: 'a1', workspace_id: 'w', name: 'x', category: 'fixedcost', status: 'using' });
    expect(back.amountVariability).toBe('yearly');
    expect(back.yearlyAmounts?.[String(y)]).toBe(240000);
  });
});

import { contractInfo } from '@/lib/fixedCost';
describe('약정 기간 총 부담액', () => {
  it('월 고정비 × 전체 개월 수, 시작일 기준 경과·잔여', () => {
    const a = { ...base, billingCycle: 'monthly', amountVariability: 'same', purchasePrice: 30000, purchaseDate: '2026-01-10', contractMonths: 36 } as unknown as Asset;
    const c = contractInfo(a, new Date(2026, 6, 15))!; // 2026-07-15
    expect(c.total).toBe(1080000);
    expect(c.elapsed).toBe(7);
    expect(c.remaining).toBe(29);
    expect(c.remainingAmount).toBe(870000);
    expect(c.endDate).toBe('2029-01-10');
    expect(contractInfo({ ...a, contractMonths: undefined } as Asset)).toBeNull();
  });
});

describe('약정 개월 서버 왕복', () => {
  it('c_months 로 저장·복원, 월별 금액에는 섞이지 않음', () => {
    const a = { ...base, amountVariability: 'same', purchasePrice: 30000, contractMonths: 24 } as unknown as Asset;
    const row = assetRow(a, 'u1') as Record<string, unknown>;
    const back = assetFromRow({ ...row, id: 'a1', workspace_id: 'w', name: 'x', category: 'fixedcost', status: 'using' });
    expect(back.contractMonths).toBe(24);
    expect(back.monthlyAmounts).toBeUndefined();
  });
});
