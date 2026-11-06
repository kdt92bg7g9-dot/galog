import { describe, expect, it } from 'vitest';
import { BULK_LIMIT, firstStageOf, planBulkDelete, planBulkDispose } from '@/lib/bulkAction';
import type { Asset, DisposalCase, DisposalTransaction } from '@/lib/types';

const asset = (id: string, over: Partial<Asset> = {}): Asset =>
  ({
    id,
    workspaceId: 'w',
    name: `자산 ${id}`,
    category: 'electronics',
    quantity: 1,
    status: 'in_use',
    isPackage: false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdBy: 'u',
    updatedBy: 'u',
    ...over,
  }) as Asset;

const disp = (id: string, assetId: string, over: Partial<DisposalCase> = {}): DisposalCase =>
  ({
    id,
    assetId,
    workspaceId: 'w',
    method: 'sell',
    stage: 'condition',
    approvedByUser: false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...over,
  }) as DisposalCase;

const tx = (assetId: string): DisposalTransaction =>
  ({
    id: `t-${assetId}`,
    disposalId: `d-${assetId}`,
    assetId,
    workspaceId: 'w',
    method: 'sell',
    occurredAt: '2026-01-02',
    income: 1000,
    cost: 0,
    deposit: 0,
    refund: 0,
    net: 1000,
    realizedKind: 'unknown',
  }) as DisposalTransaction;

describe('일괄 처분 (v2.1.8)', () => {
  it('진행 중인 같은 방법 기록이 있으면 건너뜁니다', () => {
    const plan = planBulkDispose([asset('a'), asset('b')], [disp('d1', 'a')], ['a', 'b'], 'sell');
    expect(plan.ids).toEqual(['b']);
    expect(plan.blocked).toHaveLength(1);
    expect(plan.blocked[0].reason).toContain('진행 중');
  });
  it('이미 끝난 자산은 넘기지 않습니다', () => {
    const plan = planBulkDispose([asset('a', { status: 'sold' })], [], ['a'], 'sell');
    expect(plan.ids).toEqual([]);
    expect(plan.blocked[0].reason).toContain('이미 처분');
  });
  it('완료된 기록은 중복으로 보지 않습니다', () => {
    const done = disp('d1', 'a', { stage: 'complete', completedAt: '2026-02-01T00:00:00Z' });
    const plan = planBulkDispose([asset('a')], [done], ['a'], 'sell');
    expect(plan.ids).toEqual(['a']);
  });
  it('같은 자산을 두 번 넣어도 기록은 하나만 만듭니다', () => {
    const plan = planBulkDispose([asset('a')], [], ['a', 'a'], 'sell');
    expect(plan.ids).toEqual(['a']);
  });
  it('한도를 넘으면 아무것도 처리하지 않습니다', () => {
    const many = Array.from({ length: BULK_LIMIT + 1 }, (_, i) => asset(`a${i}`));
    const plan = planBulkDispose(many, [], many.map((a) => a.id), 'sell');
    expect(plan.ids).toEqual([]);
    expect(plan.blocked[0].reason).toContain(String(BULK_LIMIT));
  });
  it('방법마다 첫 단계는 초안 다음 단계입니다', () => {
    expect(firstStageOf('sell')).toBe('condition');
    expect(firstStageOf('donation')).not.toBe('draft');
  });
});

describe('일괄 삭제 (v2.1.8)', () => {
  it('처분 기록이 있으면 지우지 않습니다', () => {
    const plan = planBulkDelete([asset('a'), asset('b')], [disp('d1', 'a')], [], ['a', 'b']);
    expect(plan.ids).toEqual(['b']);
    expect(plan.blocked[0].reason).toContain('처분 기록');
  });
  it('거래 기록이 있으면 지우지 않습니다', () => {
    const plan = planBulkDelete([asset('a')], [], [tx('a')], ['a']);
    expect(plan.ids).toEqual([]);
    expect(plan.blocked[0].reason).toContain('거래 기록');
  });
  it('아무 기록이 없으면 지웁니다', () => {
    const plan = planBulkDelete([asset('a'), asset('b')], [], [], ['a', 'b']);
    expect(plan.ids).toEqual(['a', 'b']);
    expect(plan.blocked).toEqual([]);
  });
  it('없는 자산은 조용히 넘기지 않고 이유를 남깁니다', () => {
    const plan = planBulkDelete([asset('a')], [], [], ['a', 'zzz']);
    expect(plan.ids).toEqual(['a']);
    expect(plan.blocked[0].id).toBe('zzz');
  });
});
