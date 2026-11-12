import { describe, expect, it } from 'vitest';
import {
  allocatePackagePrice,
  computeDepreciation,
  daysBetween,
  parseDateStrict,
} from '../lib/depreciation';
import { awardXp, levelFromXp, XP_RULES } from '../lib/gamification';
import { formatKrw } from '../lib/format';
import type { XpEntry } from '../lib/types';

describe('parseDateStrict', () => {
  it('정상 날짜를 통과시킨다', () => {
    expect(parseDateStrict('2026-10-30')).not.toBeNull();
  });
  it('존재하지 않는 날짜를 막는다', () => {
    expect(parseDateStrict('2026-02-30')).toBeNull();
    expect(parseDateStrict('2026-13-01')).toBeNull();
    expect(parseDateStrict('2026-1-1')).toBeNull();
    expect(parseDateStrict('')).toBeNull();
    expect(parseDateStrict(null)).toBeNull();
  });
});

describe('daysBetween (윤년)', () => {
  it('2024 윤년 2월 29일을 포함해 2일', () => {
    expect(daysBetween(new Date(Date.UTC(2024, 1, 28)), new Date(Date.UTC(2024, 2, 1)))).toBe(2);
  });
  it('평년은 1일', () => {
    expect(daysBetween(new Date(Date.UTC(2025, 1, 28)), new Date(Date.UTC(2025, 2, 1)))).toBe(1);
  });
});

describe('computeDepreciation 예외 처리 (8-4 / 27-3)', () => {
  const base = {
    purchasePrice: 1_000_000,
    purchaseDate: '2025-01-01',
    usefulLifeYears: 5,
    residualValue: 100_000,
    asOf: '2026-01-01',
  };

  it('정상 계산: 1년 경과 시 약 18만원 감가', () => {
    const r = computeDepreciation(base);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.elapsedDays).toBe(365);
    expect(r.annualDepreciation).toBe(180_000);
    expect(r.accumulatedDepreciation).toBe(180_000);
    expect(r.estimatedValue).toBe(820_000);
  });

  it('일일 추정치를 제공한다', () => {
    const r = computeDepreciation(base);
    if (!r.ok) throw new Error('should be ok');
    expect(r.dailyDepreciation).toBe(Math.round(180_000 / 365));
    expect(r.dailyDepreciation).toBe(493);
  });

  it('내용연수 0 이면 계산하지 않는다', () => {
    const r = computeDepreciation({ ...base, usefulLifeYears: 0 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.code).toBe('INVALID_USEFUL_LIFE');
  });

  it('내용연수 음수도 막는다', () => {
    const r = computeDepreciation({ ...base, usefulLifeYears: -3 });
    expect(r.ok).toBe(false);
  });

  it('잔존가치가 구매가보다 크면 오류', () => {
    const r = computeDepreciation({ ...base, residualValue: 2_000_000 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.code).toBe('RESIDUAL_EXCEEDS_PRICE');
  });

  it('음수 구매가는 오류', () => {
    const r = computeDepreciation({ ...base, purchasePrice: -1 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.code).toBe('INVALID_PRICE');
  });

  it('구매가 누락은 오류', () => {
    const r = computeDepreciation({ ...base, purchasePrice: null });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.code).toBe('MISSING_PRICE');
  });

  it('잘못된 구매일은 오류', () => {
    const r = computeDepreciation({ ...base, purchaseDate: '2025-02-30' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.code).toBe('INVALID_PURCHASE_DATE');
  });

  it('기준일이 구매일보다 이르면 경과일 0, 음수 감가 없음', () => {
    const r = computeDepreciation({ ...base, asOf: '2024-01-01' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.elapsedDays).toBe(0);
    expect(r.accumulatedDepreciation).toBe(0);
    expect(r.estimatedValue).toBe(1_000_000);
    expect(r.clampedToPurchaseDate).toBe(true);
  });

  it('내용연수를 넘겨도 잔존가치 아래로 내려가지 않는다', () => {
    const r = computeDepreciation({ ...base, asOf: '2040-01-01' });
    if (!r.ok) throw new Error('should be ok');
    expect(r.clampedToResidual).toBe(true);
    expect(r.estimatedValue).toBe(100_000);
    expect(r.estimatedValue).toBeGreaterThanOrEqual(r.residualValue);
  });

  it('잔존가치 0 이면 0원까지 내려간다', () => {
    const r = computeDepreciation({ ...base, residualValue: 0, asOf: '2035-01-01' });
    if (!r.ok) throw new Error('should be ok');
    expect(r.estimatedValue).toBe(0);
  });

  it('잔존가치 누락은 0으로 처리', () => {
    const r = computeDepreciation({ ...base, residualValue: undefined });
    expect(r.ok).toBe(true);
  });

  it('큰 금액도 반올림 오차 없이 정수 원으로 표시', () => {
    const r = computeDepreciation({ purchasePrice: 12_345_678, purchaseDate: '2020-03-15', usefulLifeYears: 7, residualValue: 123_456, asOf: '2026-10-30' });
    if (!r.ok) throw new Error('should be ok');
    expect(Number.isInteger(r.estimatedValue)).toBe(true);
    expect(Number.isInteger(r.dailyDepreciation)).toBe(true);
    expect(Number.isNaN(r.estimatedValue)).toBe(false);
  });

  it('계산 방식과 기준일을 결과에 담아 준다', () => {
    const r = computeDepreciation(base);
    if (!r.ok) throw new Error('should be ok');
    expect(r.method).toBe('straight_line');
    expect(r.asOf).toBe('2026-01-01');
    expect(r.notes.join(' ')).toContain('실제 중고 거래가와 다릅니다');
  });
});

describe('allocatePackagePrice (6-4)', () => {
  it('60/30/10 비율로 100만원을 나눈다', () => {
    const r = allocatePackagePrice(1_000_000, [
      { key: 'a', weight: 60 },
      { key: 'b', weight: 30 },
      { key: 'c', weight: 10 },
    ]);
    if (!r.ok) throw new Error('should be ok');
    expect(r.allocations.map((x) => x.amount)).toEqual([600_000, 300_000, 100_000]);
    expect(r.total).toBe(1_000_000);
  });

  it('반올림이 생겨도 합계가 정확히 일치한다', () => {
    const r = allocatePackagePrice(100_000, [
      { key: 'a', weight: 1 },
      { key: 'b', weight: 1 },
      { key: 'c', weight: 1 },
    ]);
    if (!r.ok) throw new Error('should be ok');
    expect(r.total).toBe(100_000);
    expect(r.allocations.reduce((s, x) => s + x.amount, 0)).toBe(100_000);
  });

  it('가중치 합이 0이면 오류', () => {
    const r = allocatePackagePrice(10_000, [{ key: 'a', weight: 0 }]);
    expect(r.ok).toBe(false);
  });

  it('구성품이 없으면 오류', () => {
    expect(allocatePackagePrice(10_000, []).ok).toBe(false);
  });

  it('중복 키는 오류', () => {
    expect(allocatePackagePrice(10_000, [{ key: 'a', weight: 1 }, { key: 'a', weight: 1 }]).ok).toBe(false);
  });
});

describe('gamification (13장)', () => {
  it('레벨 계산', () => {
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100).level).toBe(2);
    expect(levelFromXp(299).level).toBe(2);
    expect(levelFromXp(300).level).toBe(3);
    expect(levelFromXp(-50).level).toBe(1);
  });

  it('같은 활동에 경험치를 두 번 주지 않는다', () => {
    const first = awardXp([], { workspaceId: 'w1', reason: 'asset_created', subjectId: 'a1' });
    expect(first.added).toBe(true);
    const second = awardXp(first.ledger, { workspaceId: 'w1', reason: 'asset_created', subjectId: 'a1' });
    expect(second.added).toBe(false);
    expect(second.totalXp).toBe(XP_RULES.asset_created.amount);
  });

  it('월간 미션은 같은 달에 한 번만 지급한다', () => {
    const a = awardXp([], { workspaceId: 'w1', reason: 'condition_check', subjectId: 'a1', period: '2026-10' });
    const b = awardXp(a.ledger, { workspaceId: 'w1', reason: 'condition_check', subjectId: 'a1', period: '2026-10' });
    const c = awardXp(b.ledger, { workspaceId: 'w1', reason: 'condition_check', subjectId: 'a1', period: '2026-11' });
    expect(b.added).toBe(false);
    expect(c.added).toBe(true);
  });

  it('워크스페이스가 다르면 별도로 지급한다', () => {
    const a = awardXp([], { workspaceId: 'w1', reason: 'asset_created', subjectId: 'a1' });
    const b = awardXp(a.ledger, { workspaceId: 'w2', reason: 'asset_created', subjectId: 'a1' });
    expect(b.added).toBe(true);
  });
});

describe('formatKrw', () => {
  it('숫자를 원화로 표시한다', () => {
    expect(formatKrw(1_234_567)).toBe('1,234,567원');
  });
  it('없는 값은 - 로 표시한다', () => {
    expect(formatKrw(null)).toBe('-');
    expect(formatKrw(undefined)).toBe('-');
    expect(formatKrw(Number.NaN)).toBe('-');
  });
  it('0원은 0원으로 표시한다', () => {
    expect(formatKrw(0)).toBe('0원');
  });
});
