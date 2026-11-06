// v2.1.5에서 바뀐 규칙을 확인합니다.
//   1) 자산마다 함께 볼 사람을 고를 수 있는가 (예전 기록은 '전원'으로 읽기)
//   2) 하루 사용 비용의 날짜 표기·범위
import { describe, expect, it } from 'vitest';
import { normalizeShareMap, scopeOf } from '@/lib/household';
import { koreanDate } from '@/lib/dateText';
import { computeUsageCost } from '@/lib/usageCost';

describe('자산별 공유 대상', () => {
  it('저장된 사람 목록을 그대로 읽는다', () => {
    const map = normalizeShareMap({ a1: { asset: true, fixedCost: false, members: ['m1', 'm2'] } });
    expect(map.a1.members).toEqual(['m1', 'm2']);
    expect(scopeOf(map, 'a1').members).toEqual(['m1', 'm2']);
  });

  it('예전 기록(사람 목록 없음)은 전원 공유로 읽는다', () => {
    const map = normalizeShareMap({ a1: { asset: true, fixedCost: true } });
    expect(map.a1.members).toBeUndefined();
    expect(map.a1.asset).toBe(true);
  });

  it('이상한 사람 값은 버린다', () => {
    const map = normalizeShareMap({ a1: { asset: true, fixedCost: false, members: ['good', 3, '', null] } });
    expect(map.a1.members).toEqual(['good']);
  });

  it('공유하지 않은 항목은 지도에 남기지 않는다', () => {
    const map = normalizeShareMap({ a1: { asset: false, fixedCost: false, members: ['m1'] } });
    expect(map.a1).toBeUndefined();
  });
});

describe('가정 회수일 표시', () => {
  it('저장된 날짜를 한국어로 읽기 쉽게 바꾼다', () => {
    expect(koreanDate('2026-11-02')).toBe('2026년 11월 2일');
    expect(koreanDate('2026-01-31')).toBe('2026년 1월 31일');
  });

  it('형식이 다르면 그대로 돌려준다(지어내지 않음)', () => {
    expect(koreanDate('')).toBe('');
    expect(koreanDate('2026. 11. 2.')).toBe('2026. 11. 2.');
  });

  it('미래 날짜로는 계산하지 않고 이유를 알려 준다', () => {
    const r = computeUsageCost({
      purchasePrice: 1000000,
      purchaseDate: '2026-01-01',
      salePrice: 400000,
      recoveredAt: '2026-12-31',
      asOf: '2026-11-01',
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('future_date');
  });

  it('같은 날 판매는 0으로 나누지 않고 이유를 알려 준다', () => {
    const r = computeUsageCost({
      purchasePrice: 1000000,
      purchaseDate: '2026-11-01',
      salePrice: 400000,
      recoveredAt: '2026-11-01',
      asOf: '2026-11-01',
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('same_day');
  });
});
