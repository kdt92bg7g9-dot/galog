import { describe, expect, it } from 'vitest';
import { budgetsOf, fixedForMonth, groupByDate, isBookRow, makeBudget, makeEntry, monthSummary, shiftMonth, spentDiff, type BookRow } from '../lib/book';
import { validateRecord, validateRows } from '../lib/recordValidation';
import { COLLECTIONS } from '../lib/autosync/journal';
import { parseBackup } from '../lib/backup';
import type { Asset } from '../lib/types';

const at = new Date('2026-11-13T03:00:00.000Z');
const e = (id: string, kind: 'income' | 'expense', date: string, amount: number, category: string, memo?: string) => makeEntry({ kind, date, amount, category, memo }, id, at)!;

describe('가계부 기록 형식', () => {
  it('맞는 기록만 통과합니다', () => {
    expect(isBookRow(e('a', 'expense', '2026-11-13', 12000, 'food'))).toBe(true);
    expect(makeEntry({ kind: 'expense', date: '2026-02-30', amount: 1, category: 'food' }, 'x')).toBeNull();
    expect(makeEntry({ kind: 'expense', date: '2026-11-13', amount: 0, category: 'food' }, 'x')).toBeNull();
    expect(makeEntry({ kind: 'expense', date: '2026-11-13', amount: -5, category: 'food' }, 'x')).toBeNull();
    expect(isBookRow({ id: 'a', type: 'entry', kind: 'gift', date: '2026-11-13', amount: 1, category: 'food' })).toBe(false);
    expect(isBookRow({ id: 'budget:food', type: 'budget', category: 'cafe', amount: 1000 })).toBe(false);
    expect(isBookRow(makeBudget('food', 300000, at))).toBe(true);
  });
  it('메모는 80자까지만 남깁니다', () => {
    expect(e('a', 'expense', '2026-11-13', 1, 'food', '가'.repeat(200)).memo).toHaveLength(80);
  });
  it('자동 저장과 백업이 가계부를 알아봅니다', () => {
    expect(COLLECTIONS).toContain('book');
    expect(validateRecord('book', e('a', 'income', '2026-11-01', 3000000, 'salary'))).toBe(true);
    expect(validateRecord('book', { id: 'a' })).toBe(false);
    expect(validateRows('book', [e('a', 'expense', '2026-11-01', 1, 'food'), e('a', 'expense', '2026-11-02', 1, 'food')])).toBe(false);
  });
});

describe('한 달 요약', () => {
  const rows: BookRow[] = [
    e('1', 'income', '2026-11-01', 3000000, 'salary'),
    e('2', 'expense', '2026-11-03', 12000, 'food'),
    e('3', 'expense', '2026-11-03', 8000, 'food'),
    e('4', 'expense', '2026-11-10', 50000, 'transport'),
    e('5', 'expense', '2026-10-20', 40000, 'food'),
    makeBudget('food', 15000, at)!,
    makeBudget('cafe', 30000, at)!,
    makeBudget('all', 1000000, at)!,
  ];
  it('수입·지출·남은 돈과 분류별 합계를 냅니다', () => {
    const s = monthSummary(rows, '2026-11', [{ assetId: 'f', name: '통신비', amount: 62000 }]);
    expect(s.income).toBe(3000000);
    expect(s.spent).toBe(70000);
    expect(s.fixed).toBe(62000);
    expect(s.expense).toBe(132000);
    expect(s.left).toBe(2868000);
    expect(s.count).toBe(4);
    const food = s.categories.find((c) => c.key === 'food')!;
    expect(food.amount).toBe(20000);
    expect(food.over).toBe(true);
    expect(s.categories.find((c) => c.key === 'cafe')!.amount).toBe(0);
    expect(s.categories.find((c) => c.key === 'fixed')!.amount).toBe(62000);
    expect(s.budgetPct).toBe(13);
  });
  it('기록이 없는 달은 0이고 지어내지 않습니다', () => {
    const s = monthSummary(rows, '2026-09');
    expect([s.income, s.expense, s.left, s.count]).toEqual([0, 0, 0, 0]);
    expect(spentDiff(rows, '2026-09')).toBeNull();
  });
  it('지난달과 비교는 두 달 모두 기록이 있을 때만 합니다', () => {
    expect(spentDiff(rows, '2026-11')).toBe(30000);
    expect(spentDiff(rows, '2026-10')).toBeNull();
  });
  it('날짜별로 묶고 최근 날짜를 먼저 보여 줍니다', () => {
    const g = groupByDate(rows, '2026-11');
    expect(g.map((x) => x.date)).toEqual(['2026-11-10', '2026-11-03', '2026-11-01']);
    expect(g[1].expense).toBe(20000);
  });
  it('달을 넘길 때 해가 바뀝니다', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(budgetsOf(rows)).toHaveLength(3);
  });
});

describe('고정비 자동 반영', () => {
  const base = { quantity: 1, isPackage: false, status: 'in_use', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', workspaceId: 'w' } as unknown as Asset;
  const assets = [
    { ...base, id: 'f1', name: '통신비', category: 'fixedcost', purchasePrice: 62000, billingCycle: 'monthly', purchaseDate: '2026-03-10' },
    { ...base, id: 'f2', name: '끝난 구독', category: 'fixedcost', purchasePrice: 9900, billingCycle: 'monthly', status: 'closed' },
    { ...base, id: 'a1', name: '노트북', category: 'electronics', purchasePrice: 1800000 },
  ] as Asset[];
  const now = new Date('2026-11-13T03:00:00.000Z');
  it('보유 중인 고정비만, 시작한 달부터 넣습니다', () => {
    expect(fixedForMonth(assets, '2026-11', now)).toEqual([{ assetId: 'f1', name: '통신비', amount: 62000 }]);
    expect(fixedForMonth(assets, '2026-02', now)).toEqual([]);
  });
  it('다른 해에는 넣지 않습니다', () => {
    expect(fixedForMonth(assets, '2025-11', now)).toEqual([]);
  });
});

describe('백업 파일', () => {
  const file = (data: Record<string, unknown>) => JSON.stringify({ app: 'assetly', schema: 2, exportedAt: at.toISOString(), data: { assets: [], disposals: [], ...data } });
  it('가계부가 없는 예전 파일도 읽고, 가계부 칸을 만들지 않습니다', () => {
    const r = parseBackup(file({}));
    expect(r.ok).toBe(true);
    if (r.ok) expect('book' in r.payload.data).toBe(false);
  });
  it('가계부가 든 파일을 읽고, 형식이 틀리면 거절합니다', () => {
    const ok = parseBackup(file({ book: [e('1', 'expense', '2026-11-03', 12000, 'food')] }));
    expect(ok.ok && ok.payload.data.book?.length).toBe(1);
    expect(parseBackup(file({ book: [{ id: 'x' }] })).ok).toBe(false);
  });
});

import { budgetAlerts } from '../lib/book';
describe('예산 알림', () => {
  const B = [makeBudget('food', 100000, at)!, makeBudget('all', 1000000, at)!];
  const x = (id: string, amount: number, category = 'food') => makeEntry({ kind: 'expense', date: '2026-11-05', amount, category }, id, at)!;
  it('선을 넘는 순간에만, 가장 높은 선 하나만 알립니다', () => {
    expect(budgetAlerts(B, [...B, x('1', 40000)], '2026-11')).toEqual([]);
    const half = budgetAlerts([...B, x('1', 40000)], [...B, x('1', 40000), x('2', 15000)], '2026-11');
    expect(half.map((a) => [a.category, a.step])).toEqual([['food', 50]]);
    expect(budgetAlerts([...B, x('1', 55000)], [...B, x('1', 55000), x('2', 1000)], '2026-11')).toEqual([]);
    const jump = budgetAlerts([...B, x('1', 40000)], [...B, x('1', 40000), x('2', 70000)], '2026-11');
    expect(jump.map((a) => [a.category, a.step])).toEqual([['food', 100]]);
    expect(jump[0].title).toBe('식비 예산을 넘었습니다');
  });
  it('전체 예산은 고정비를 포함해 봅니다', () => {
    const fixed = [{ assetId: 'f', name: '통신비', amount: 450000 }];
    const r = budgetAlerts(B, [...B, x('1', 60000, 'transport')], '2026-11', fixed);
    expect(r.map((a) => [a.category, a.step])).toEqual([['all', 50]]);
  });
  it('예산 금액을 바꾼 것만으로는 알리지 않습니다', () => {
    const rows = [x('1', 90000)];
    expect(budgetAlerts([makeBudget('food', 200000, at)!, ...rows], [makeBudget('food', 100000, at)!, ...rows], '2026-11')).toEqual([]);
  });
});

import { repeatDates } from '../lib/book';
import { bookMonthlyForExport, bookRowsForExport } from '../lib/bookXlsx';
describe('매달 반복과 엑셀 내보내기', () => {
  it('같은 날짜로 다음 달들을 만들고, 없는 날은 그 달 마지막 날로', () => {
    expect(repeatDates('2026-11-30', 4)).toEqual(['2026-11-30', '2026-12-30', '2027-01-30', '2027-02-28']);
    expect(repeatDates('2026-11-13', 1)).toEqual(['2026-11-13']);
    expect(repeatDates('2026-01-31', 2)).toEqual(['2026-01-31', '2026-02-28']);
  });
  it('기간 안의 기록만 날짜순으로, 월별 합계를 냅니다', () => {
    const rows = [
      makeEntry({ kind: 'expense', date: '2026-11-03', amount: 12000, category: 'food', memo: '점심' }, 'a', at)!,
      makeEntry({ kind: 'income', date: '2026-11-01', amount: 3000000, category: 'salary' }, 'b', at)!,
      makeEntry({ kind: 'expense', date: '2026-10-20', amount: 5000, category: 'cafe' }, 'c', at)!,
    ];
    const r = bookRowsForExport(rows, { from: '2026-11-01', to: '2026-11-31' });
    expect(r.map((x) => [x.date, x.kind, x.category, x.amount])).toEqual([['2026-11-01', '수입', '급여', 3000000], ['2026-11-03', '지출', '식비', 12000]]);
    expect(bookMonthlyForExport(rows)).toEqual([{ month: '2026-10', income: 0, expense: 5000, left: -5000 }, { month: '2026-11', income: 3000000, expense: 12000, left: 2988000 }]);
  });
});
