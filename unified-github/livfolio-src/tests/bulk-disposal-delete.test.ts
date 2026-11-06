// 처분 기록 일괄 삭제 (v2.1.9)
//  - 한 건씩 지울 때와 같은 범위(처분 기록 + 그 기록의 장부)를 지우는지 확인합니다.
//  - 자산의 현재 상태는 건드리지 않는지 확인합니다(한 건 삭제와 동일).
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Asset, DisposalCase, DisposalTransaction } from '../lib/types';
import {
  BULK_DISPOSAL_LIMIT,
  applyBulkDisposalDelete,
  planBulkDisposalDelete,
} from '../lib/bulkDisposalAction';
import {
  loadAssets,
  loadDisposals,
  loadTransactions,
  saveAssets,
  saveDisposals,
  saveTransactions,
  setDataScope,
} from '../lib/storage';

const now = '2026-11-02T00:00:00.000Z';

const asset = (id: string, over: Partial<Asset> = {}): Asset =>
  ({
    id,
    workspaceId: 'w',
    name: `자산 ${id}`,
    category: 'electronics',
    quantity: 1,
    status: 'sold',
    isPackage: false,
    createdAt: now,
    updatedAt: now,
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
    stage: 'complete',
    approvedByUser: true,
    createdAt: now,
    updatedAt: now,
    ...over,
  }) as DisposalCase;

const tx = (disposalId: string, assetId: string): DisposalTransaction =>
  ({
    id: `tx_${disposalId}`,
    disposalId,
    assetId,
    workspaceId: 'w',
    method: 'sell',
    occurredAt: now,
    income: 100000,
    cost: 0,
    deposit: 0,
    refund: 0,
    net: 100000,
    realizedKind: 'gain',
    realizedAmount: 100000,
  }) as DisposalTransaction;

let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => store.delete(k),
    },
    dispatchEvent: () => {},
  });
  setDataScope(`bulk-disp-${crypto.randomUUID()}`);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function seed() {
  saveAssets([asset('a'), asset('b'), asset('c')]);
  saveDisposals([disp('d1', 'a'), disp('d2', 'b'), disp('d3', 'c')]);
  saveTransactions([tx('d1', 'a'), tx('d2', 'b'), tx('d3', 'c')]);
}

describe('처분 기록 일괄 삭제 — 계획', () => {
  it('고른 기록만 지울 대상으로 잡는다', () => {
    const plan = planBulkDisposalDelete([disp('d1', 'a'), disp('d2', 'b')], [asset('a'), asset('b')], ['d1']);
    expect(plan.ids).toEqual(['d1']);
    expect(plan.blocked).toHaveLength(0);
  });

  it('없는 기록은 지우지 않고 이유를 알려 준다', () => {
    const plan = planBulkDisposalDelete([disp('d1', 'a')], [asset('a')], ['d1', 'nope']);
    expect(plan.ids).toEqual(['d1']);
    expect(plan.blocked).toHaveLength(1);
    expect(plan.blocked[0].id).toBe('nope');
  });

  it('같은 기록을 두 번 골라도 한 번만 센다', () => {
    const plan = planBulkDisposalDelete([disp('d1', 'a')], [asset('a')], ['d1', 'd1']);
    expect(plan.ids).toEqual(['d1']);
  });

  it(`한 번에 ${BULK_DISPOSAL_LIMIT}건을 넘으면 아무것도 지우지 않는다`, () => {
    const many = Array.from({ length: BULK_DISPOSAL_LIMIT + 1 }, (_, i) => `d${i}`);
    const plan = planBulkDisposalDelete(
      many.map((id) => disp(id, 'a')),
      [asset('a')],
      many,
    );
    expect(plan.ids).toEqual([]);
    expect(plan.blocked[0].reason).toContain(`${BULK_DISPOSAL_LIMIT}건`);
  });
});

describe('처분 기록 일괄 삭제 — 실행', () => {
  it('고른 기록과 그 장부만 지운다', () => {
    seed();
    const res = applyBulkDisposalDelete(['d1', 'd3']);
    expect(res.saved).toBe(true);
    expect(res.deleted).toBe(2);
    expect(res.transactions).toBe(2);
    expect(loadDisposals().map((d) => d.id)).toEqual(['d2']);
    expect(loadTransactions().map((t) => t.disposalId)).toEqual(['d2']);
  });

  it('자산의 현재 상태는 되돌리지 않는다 (한 건 삭제와 동일)', () => {
    seed();
    applyBulkDisposalDelete(['d1']);
    const a = loadAssets().find((x) => x.id === 'a')!;
    expect(a.status).toBe('sold');
    expect(loadAssets()).toHaveLength(3);
  });

  it('지운 기록의 자산 이름을 결과에 남긴다', () => {
    seed();
    const res = applyBulkDisposalDelete(['d2']);
    expect(res.names).toEqual(['자산 b']);
  });

  it('아무것도 고르지 않으면 아무것도 지우지 않는다', () => {
    seed();
    const res = applyBulkDisposalDelete([]);
    expect(res.deleted).toBe(0);
    expect(loadDisposals()).toHaveLength(3);
    expect(loadTransactions()).toHaveLength(3);
  });

  it('저장에 실패하면 기록도 장부도 그대로 둔다', () => {
    seed();
    const uid = [...store.keys()].find((k) => k.endsWith('.disposals'))!.slice('assetly.u.'.length, -'.disposals'.length);
    const original = window.localStorage.setItem;
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          if (k === `assetly.u.${uid}.disposals`) throw new Error('QuotaExceededError');
          store.set(k, v);
        },
        removeItem: (k: string) => store.delete(k),
      },
      dispatchEvent: () => {},
    });
    void original;
    const res = applyBulkDisposalDelete(['d1']);
    expect(res.saved).toBe(false);
    expect(res.deleted).toBe(0);
    expect(loadDisposals()).toHaveLength(3);
    expect(loadTransactions()).toHaveLength(3);
  });
});
