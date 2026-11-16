import { describe, expect, it } from 'vitest';
import { makeEntry, monthSummary, spentDiff, groupByDate, type BookRow } from '@/lib/book';

// 개인 돈으로 낸 사업 경비(bizexp)는 내 지출 합계·예산·지난달 비교에 넣지 않고 따로 셉니다(2026-11-17)
describe('사업 경비(가게 돈)', () => {
  const rows = [
    makeEntry({ kind: 'expense', date: '2026-11-03', amount: 9000, category: 'food', memo: '점심' }, 'a'),
    makeEntry({ kind: 'expense', date: '2026-11-03', amount: 50000, category: 'bizexp', memo: '가게 소모품' }, 'b'),
    makeEntry({ kind: 'expense', date: '2026-10-03', amount: 1000, category: 'food' }, 'c'),
    makeEntry({ kind: 'income', date: '2026-11-25', amount: 3000000, category: 'biz', memo: '내 가게 11월 사업에서 가져온 돈' }, 'd'),
  ].filter(Boolean) as BookRow[];
  it('합계에서 빼고 bizOut 으로 따로 셉니다', () => {
    const s = monthSummary(rows, '2026-11');
    expect(s.spent).toBe(9000);
    expect(s.bizOut).toBe(50000);
    expect(s.income).toBe(3000000);
    expect(s.categories.some((c) => c.key === 'bizexp')).toBe(false);
  });
  it('날짜별 지출과 지난달 비교에도 넣지 않습니다', () => {
    expect(groupByDate(rows, '2026-11').find((g) => g.date === '2026-11-03')?.expense).toBe(9000);
    expect(spentDiff(rows, '2026-11')).toBe(8000);
  });
});
