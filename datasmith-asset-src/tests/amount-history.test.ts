import { describe, it, expect } from 'vitest';
import type { Asset } from '../lib/types';
import { cleanHistory, latestEntry, previousEntry, monthEntry, withEntry, withoutEntry, historyEntries } from '../lib/amountHistory';
import { monthlyFixedCost, fixedCostSummary, fixedCostYearStats, fixedMonthAmount } from '../lib/fixedCost';
import { lastCostChange } from '../lib/fixedCostInsights';
import { carryAmountHistory } from '../lib/storage';

const NOW = new Date();
const y = NOW.getFullYear();
const pad = (n: number) => String(n).padStart(2, '0');
const ago = (months: number, day = 5) => { const d = new Date(y, NOW.getMonth() - months, day); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function base(over: Partial<Asset>): Asset {
  return { id: 'a1', workspaceId: 'w', name: '관리비', category: 'fixedcost', status: 'in_use', quantity: 1, createdAt: '2026-01-01', updatedAt: '2026-01-01', createdBy: 'u', updatedBy: 'u', ...over } as Asset;
}

describe('금액 내역 도우미', () => {
  it('깨진 값은 버리고, 최신이 먼저 정렬된다', () => {
    const h = cleanHistory({ '2026-03-05': 100, '2026-13-01': 5, 'x': 3, '2026-05-10': -4, '2026-04-01': '200' });
    expect(Object.keys(h).sort()).toEqual(['2026-03-05', '2026-04-01']);
    expect(historyEntries({ amountHistory: h }).map((e) => e.date)).toEqual(['2026-04-01', '2026-03-05']);
  });
  it('같은 날짜는 덮어쓰고, 삭제는 해당 날짜만 지운다', () => {
    const a = withEntry(undefined, '2026-01-01', 100)!;
    const b = withEntry(a, '2026-01-01', 150)!;
    expect(b['2026-01-01']).toBe(150);
    expect(withEntry(b, '2026-02-30', 10)).toBeNull();
    expect(withEntry(b, '2026-02-01', 0)).toBeNull();
    expect(withoutEntry(b, '2026-01-01')).toEqual({});
  });
  it('오늘 이후 날짜는 최근 값으로 쓰지 않는다', () => {
    const fut = `${y + 1}-01-01`;
    const a = { amountHistory: { [ago(2)]: 100, [fut]: 999 } };
    expect(latestEntry(a)?.amount).toBe(100);
  });
});

describe('변동형 고정비 — 날짜별 내역', () => {
  const a = base({ amountVariability: 'variable', amountHistory: { [ago(2)]: 80000, [ago(1)]: 95000, [ago(0, 1)]: 70000 } });
  it('월 고정비는 날짜순 가장 최근 값', () => {
    expect(monthlyFixedCost(a)).toBe(70000);
  });
  it('내역이 없으면 예전 월별 입력(이번 달)을 쓴다', () => {
    const k = pad(NOW.getMonth() + 1);
    expect(monthlyFixedCost(base({ amountVariability: 'variable', monthlyAmounts: { [k]: 42000 } }))).toBe(42000);
  });
  it('합계·항목에 최근 날짜가 실린다', () => {
    const s = fixedCostSummary([a]);
    expect(s.total).toBe(70000);
    expect(s.items[0].lastDate).toBe(ago(0, 1));
    expect(s.incomplete).toBe(0);
  });
  it('증감은 최근 값과 바로 직전 값', () => {
    const c = lastCostChange(a);
    expect(c).toEqual({ up: false, diff: 25000, at: ago(0, 1) });
  });
  it('연간 통계: 올해 입력한 달만 그 달의 마지막 날짜 값으로 잡는다', () => {
    const t = new Date(y, 5, 10), m = pad(6);
    const b = base({ amountVariability: 'variable', amountHistory: { [`${y}-${m}-03`]: 50000, [`${y}-${m}-20`]: 60000, [`${y - 1}-${m}-10`]: 999999 } });
    expect(fixedMonthAmount(b, 6)).toBe(60000);
    const st = fixedCostYearStats([b]);
    expect(st.perMonth[5].total).toBe(60000);
    expect(st.enteredMonths).toBe(1);
    void t;
  });
});

describe('현금·투자자산 — 잔액 내역 이어 쓰기', () => {
  it('잔액을 고치면 새 값이 내역에 남고, 처음에는 이전 값도 함께 남는다', () => {
    const prev = base({ category: 'cash', purchasePrice: 1000000, purchaseDate: '2026-01-10' });
    const next = { ...prev, purchasePrice: 1200000, purchaseDate: '2026-02-10' };
    const r = carryAmountHistory(prev, next);
    expect(r.amountHistory).toEqual({ '2026-01-10': 1000000, '2026-02-10': 1200000 });
  });
  it('다른 칸만 고치면 내역을 그대로 이어 주고, 빈 값({})은 모두 지움으로 본다', () => {
    const prev = base({ category: 'cash', purchasePrice: 5, purchaseDate: '2026-01-10', amountHistory: { '2026-01-10': 5 } });
    expect(carryAmountHistory(prev, { ...prev, amountHistory: undefined, name: '통장' }).amountHistory).toEqual({ '2026-01-10': 5 });
    const v = base({ amountVariability: 'variable', amountHistory: { '2026-01-10': 5 } });
    expect(carryAmountHistory(v, { ...v, amountHistory: {} }).amountHistory).toBeUndefined();
  });
  it('고정비·일반 자산은 잔액 자동 기록을 하지 않는다', () => {
    const prev = base({ category: 'electronics', purchasePrice: 10, purchaseDate: '2026-01-10' });
    expect(carryAmountHistory(prev, { ...prev, purchasePrice: 20 }).amountHistory).toBeUndefined();
  });
});
