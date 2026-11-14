import { parsePasted, aiPrompt } from '@/lib/bookBulk';
import { describe, it, expect } from 'vitest';
describe('ai', () => {
  it('parses', () => {
    const t = '| 날짜 | 구분 | 분류 | 금액 | 메모 |\n|---|---|---|---|---|\n| 2026-11-13 | 지출 | 식비 | 12000 | 점심 |\n어제 점심 12000원\n오늘 택시 8,400원\n월급 3000000\n```\n2026-11-10\t수입\t부수입\t50000\t강의\n```';
    const r = parsePasted(t, '2026-11-14');
    expect(r.length).toBe(5);
    expect(r[0]).toMatchObject({ date: '2026-11-13', kind: 'expense', category: 'food', amount: '12000' });
    expect(r[1]).toMatchObject({ date: '2026-11-13', category: 'food', amount: '12000' });
    expect(r[2]).toMatchObject({ date: '2026-11-14', category: 'transport', amount: '8400' });
    expect(r[3]).toMatchObject({ kind: 'income', category: 'salary', amount: '3000000' });
    expect(r[4]).toMatchObject({ kind: 'income', category: 'side', amount: '50000' });
    expect(aiPrompt('2026-11-14')).toContain('식비');
  });
});
