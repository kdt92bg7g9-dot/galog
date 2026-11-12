// v2.1.11 새 기능 검사 — 화면 없이 계산만 확인합니다.
import { describe, expect, it, beforeAll, afterAll, vi } from 'vitest';
import type { Asset } from '../lib/types';
import { highDepreciationAssets, NUDGE_RATIO } from '../lib/highDepreciation';
import { HIGH_SHARE_RATIO, isHighShare, lastCostChange, sharePercent } from '../lib/fixedCostInsights';
import { requiresIncome } from '../lib/bulkAction';
import { favoriteAssets, favoriteCount, isFavorite, withFavoriteToggled } from '../lib/favorite';

function asset(over: Partial<Asset>): Asset {
  return {
    id: 'a1',
    workspaceId: 'w1',
    name: '테스트',
    category: 'electronics',
    status: 'in_use',
    quantity: 1,
    isPackage: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    createdBy: 'u1',
    updatedBy: 'u1',
    ...over,
  } as Asset;
}

describe('즐겨찾기', () => {
  it('값이 없으면 즐겨찾기 아님', () => {
    expect(isFavorite(asset({}))).toBe(false);
  });
  it('켜고 끄기', () => {
    const list = [asset({ id: 'a' }), asset({ id: 'b', favorite: true })];
    expect(favoriteCount(list)).toBe(1);
    const next = withFavoriteToggled(list, 'a');
    // 저장된 순서를 그대로 지킵니다(새로 정렬하지 않음).
    expect(favoriteAssets(next).map((x) => x.id)).toEqual(['a', 'b']);
    expect(favoriteAssets(withFavoriteToggled(next, 'a'))).toHaveLength(1);
  });
  it('없는 번호는 목록을 그대로', () => {
    const list = [asset({ id: 'a' })];
    expect(withFavoriteToggled(list, 'zzz')).toBe(list);
  });
});

describe('고정비 비중', () => {
  it('% 계산과 0 나누기 방지', () => {
    expect(sharePercent(30_000, 100_000)).toBe(30);
    expect(sharePercent(0, 100_000)).toBe(0);
    expect(sharePercent(50_000, 0)).toBe(0);
  });
  it('높은 비중 판정', () => {
    expect(isHighShare(30_000, 100_000)).toBe(true);
    expect(isHighShare(29_000, 100_000)).toBe(false);
    expect(HIGH_SHARE_RATIO).toBe(0.3);
  });
  it('금액 변경 기록', () => {
    const up = lastCostChange(asset({ costHistory: [{ at: '2026-11-01T00:00:00Z', from: 15_000, to: 18_000 }] }));
    expect(up).toMatchObject({ up: true, diff: 3_000 });
    const down = lastCostChange(asset({ costHistory: [{ at: '2026-11-01T00:00:00Z', from: 18_000, to: 12_000 }] }));
    expect(down).toMatchObject({ up: false, diff: 6_000 });
    expect(lastCostChange(asset({}))).toBeNull();
    expect(lastCostChange(asset({ costHistory: [{ at: 'x', from: 10, to: 10 }] }))).toBeNull();
  });
});

describe('감가 큰 자산 찾기 (Saver)', () => {
  it('감가 비율이 높은 것만, 큰 순서로', () => {
    const rows = highDepreciationAssets([
      asset({ id: 'old', name: '오래된 것', purchasePrice: 1_000_000, purchaseDate: '2020-01-01', usefulLifeYears: 5 }),
      asset({ id: 'new', name: '새 것', purchasePrice: 1_000_000, purchaseDate: '2026-10-01', usefulLifeYears: 5 }),
    ]);
    expect(rows.map((r) => r.asset.id)).toEqual(['old']);
    expect(rows[0].ratio).toBeGreaterThanOrEqual(NUDGE_RATIO);
  });
  it('이미 내보낸 자산·현금은 빠진다', () => {
    const rows = highDepreciationAssets([
      asset({ id: 'sold', status: 'sold', purchasePrice: 1_000_000, purchaseDate: '2020-01-01', usefulLifeYears: 5 }),
      asset({ id: 'cash', category: 'cash', purchasePrice: 1_000_000, purchaseDate: '2020-01-01', usefulLifeYears: 5 }),
      asset({ id: 'nop', purchasePrice: undefined, purchaseDate: '2020-01-01', usefulLifeYears: 5 }),
    ]);
    expect(rows).toHaveLength(0);
  });
  it('최대 3건', () => {
    const many = Array.from({ length: 6 }, (_, i) =>
      asset({ id: `x${i}`, purchasePrice: 1_000_000, purchaseDate: '2020-01-01', usefulLifeYears: 5 }),
    );
    expect(highDepreciationAssets(many)).toHaveLength(3);
  });
});

describe('일괄 처분 바로 완료 — 금액을 지어내지 않는지', () => {
  it('판매는 받은 금액이 반드시 필요', () => {
    expect(requiresIncome('sell')).toBe(true);
    expect(requiresIncome('trade_in')).toBe(true);
    expect(requiresIncome('donation')).toBe(false);
    expect(requiresIncome('recycle')).toBe(false);
  });
  it('양도는 유상일 때만 금액 필요', () => {
    expect(requiresIncome('private_transfer', 'paid')).toBe(true);
    expect(requiresIncome('private_transfer', 'free')).toBe(false);
  });
});

// ---------------------------------------------------------------- v2.1.12 코멘트
import {
  MAX_COMMENT_LENGTH,
  applyPin,
  authorLabelOf,
  pinnedComment,
  sortComments,
  validateBody,
  type Comment,
} from '../lib/comments';
import { noticeHref, shortAgo, type Notice } from '../lib/commentNotifications';

function cm(over: Partial<Comment>): Comment {
  return {
    id: 'c1',
    recordId: 'a1',
    body: '내용',
    authorId: 'u1',
    authorLabel: '나',
    createdAt: '2026-11-02T00:00:00.000Z',
    updatedAt: '2026-11-02T00:00:00.000Z',
    pinned: false,
    ...over,
  };
}

describe('코멘트 규칙', () => {
  it('빈 칸·너무 긴 글은 막는다', () => {
    expect(validateBody('   ')).toMatchObject({ ok: false });
    expect(validateBody('가'.repeat(MAX_COMMENT_LENGTH + 1))).toMatchObject({ ok: false });
    expect(validateBody('  팔 때 상자 같이 보내기  ')).toEqual({ ok: true, value: '팔 때 상자 같이 보내기' });
  });
  it('대표 코멘트는 한 항목에 하나만', () => {
    const list = [cm({ id: 'a' }), cm({ id: 'b' }), cm({ id: 'z', recordId: 'other' })];
    const first = applyPin(list, 'a', true);
    const second = applyPin(first, 'b', true);
    expect(second.filter((c) => c.pinned).map((c) => c.id)).toEqual(['b']);
    // 다른 항목의 대표 코멘트는 건드리지 않는다
    const withOther = [...second, cm({ id: 'other-1', recordId: 'other', pinned: true })];
    const after = applyPin(withOther, 'a', true);
    expect(after.find((c) => c.id === 'other-1')?.pinned).toBe(true);
    expect(after.find((c) => c.id === 'b')?.pinned).toBe(false);
  });
  it('대표 코멘트가 맨 앞', () => {
    const sorted = sortComments([cm({ id: 'old', createdAt: '2026-11-01T00:00:00.000Z' }), cm({ id: 'new', createdAt: '2026-11-02T01:00:00.000Z' }), cm({ id: 'pin', pinned: true, createdAt: '2026-10-01T00:00:00.000Z' })]);
    expect(sorted.map((c) => c.id)).toEqual(['pin', 'new', 'old']);
    expect(pinnedComment(sorted)?.id).toBe('pin');
    expect(pinnedComment([cm({})])).toBeNull();
  });
  it('이메일에서 이름만', () => {
    expect(authorLabelOf('wife@example.com')).toBe('wife');
    expect(authorLabelOf('')).toBe('함께 쓰는 사람');
  });
});

describe('코멘트 알림', () => {
  const base: Notice = {
    id: 'n1',
    commentId: 'c9',
    recordId: 'a1',
    authorLabel: 'wife',
    bodyPreview: '상자 같이 보내기로 했습니다',
    createdAt: '2026-11-02T00:00:00.000Z',
  };
  it('바로가기 주소에 코멘트 위치(#comment-…)가 붙는다', () => {
    const href = noticeHref(base, (id) => id === 'a1');
    expect(href).toContain('/assets/view/?id=a1');
    expect(href).toContain('#comment-c9');
    const shared = noticeHref({ ...base, recordId: 'not-mine' }, (id) => id === 'a1');
    expect(shared).toBe('/shared/#comment-c9');
  });
  it('짧은 시간 표기', () => {
    const now = new Date('2026-11-02T00:30:00.000Z');
    expect(shortAgo('2026-11-02T00:29:30.000Z', now)).toBe('방금');
    expect(shortAgo('2026-11-02T00:00:00.000Z', now)).toBe('30분 전');
  });
});
