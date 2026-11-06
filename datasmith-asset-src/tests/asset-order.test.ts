// 판매 완료 항목이 목록 맨 아래로 가고, 연한 회색으로 바뀌는지 확인합니다.
import { describe, expect, it } from 'vitest';
import { isDoneStatus, sortByHeldFirst, toneForCard } from '@/lib/assetOrder';

const row = (status: string, name: string) => ({ status, name });

describe('목록 정렬 · 판매 완료는 맨 아래', () => {
  it('이미 끝난 상태를 판별한다', () => {
    expect(isDoneStatus('sold')).toBe(true);
    expect(isDoneStatus('gifted')).toBe(true);
    expect(isDoneStatus('disposed')).toBe(true);
    expect(isDoneStatus('closed')).toBe(true);
    expect(isDoneStatus('returned')).toBe(true);
  });

  it('지금 쓰는 상태는 끝난 것으로 보지 않는다', () => {
    expect(isDoneStatus('in_use')).toBe(false);
    expect(isDoneStatus('stored')).toBe(false);
    expect(isDoneStatus('repairing')).toBe(false);
    expect(isDoneStatus('selling')).toBe(false);
    expect(isDoneStatus(undefined)).toBe(false);
  });

  it('사용 중이 먼저, 판매 완료가 뒤로 간다', () => {
    const sorted = sortByHeldFirst([
      row('sold', 'A'),
      row('in_use', 'B'),
      row('stored', 'C'),
      row('gifted', 'D'),
    ]);
    expect(sorted.map((r) => r.name)).toEqual(['B', 'C', 'A', 'D']);
  });

  it('같은 무리 안에서는 원래 순서를 지킨다', () => {
    const sorted = sortByHeldFirst([
      row('sold', 's1'),
      row('sold', 's2'),
      row('in_use', 'u1'),
      row('in_use', 'u2'),
    ]);
    expect(sorted.map((r) => r.name)).toEqual(['u1', 'u2', 's1', 's2']);
  });

  it('항목을 지우거나 숨기지 않는다', () => {
    const input = [row('sold', 'A'), row('in_use', 'B'), row('disposed', 'C')];
    expect(sortByHeldFirst(input)).toHaveLength(input.length);
    expect(sortByHeldFirst([])).toEqual([]);
  });

  it('끝난 항목은 글자를 연한 회색으로 낮춘다', () => {
    const done = toneForCard(true);
    const alive = toneForCard(false);
    expect(done.name).toContain('slate-400');
    expect(alive.name).toContain('slate-900');
    expect(done.amountMain).toContain('slate-400');
    expect(alive.amountMain).toContain('slate-900');
  });
});
