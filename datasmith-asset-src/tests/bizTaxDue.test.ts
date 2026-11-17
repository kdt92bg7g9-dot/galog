import { describe, expect, it } from 'vitest';
import { taxDue } from '@/lib/bizLink';

describe('세금 신고·납부 달 알림(참고)', () => {
  it('개인 일반과세자: 12월에는 다음 달(1월) 부가세를 알립니다', () => {
    expect(taxDue({ entity: 'sole', vat_kind: 'general' }, new Date(2026, 11, 10))).toEqual([{ key: 'vat', month: 1, thisMonth: false }]);
  });
  it('개인사업자: 5월에는 종합소득세(이번 달)', () => {
    expect(taxDue({ entity: 'sole', vat_kind: 'simple' }, new Date(2026, 4, 3))).toEqual([{ key: 'income', month: 5, thisMonth: true }]);
  });
  it('법인·형태 미선택은 알리지 않습니다', () => {
    expect(taxDue({ entity: 'corp', vat_kind: 'general' }, new Date(2026, 0, 3))).toEqual([]);
    expect(taxDue({}, new Date(2026, 0, 3))).toEqual([]);
  });
});
