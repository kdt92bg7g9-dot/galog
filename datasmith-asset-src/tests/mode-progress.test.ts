import { describe, expect, it } from 'vitest';
import { computeModeProgress } from '@/lib/modeProgress';
import { LIFESTYLE_MODES } from '@/lib/lifestyle';
import type { Asset, DisposalCase, DisposalTransaction, LifestyleModeKey, MarketSample } from '@/lib/types';

const TODAY = '2026-10-31';

function asset(p: Partial<Asset> & { id: string }): Asset {
  return {
    workspaceId: 'w',
    name: '자산',
    category: 'electronics',
    quantity: 1,
    status: 'in_use',
    isPackage: false,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    createdBy: 'u',
    updatedBy: 'u',
    ...p,
  } as Asset;
}

function disposal(p: Partial<DisposalCase> & { id: string; assetId: string }): DisposalCase {
  return {
    workspaceId: 'w',
    method: 'sell',
    stage: 'complete',
    approvedByUser: true,
    completedAt: '2026-06-01T00:00:00.000Z',
    createdAt: '2026-05-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
    ...p,
  } as DisposalCase;
}

function tx(p: Partial<DisposalTransaction> & { id: string; assetId: string }): DisposalTransaction {
  return {
    disposalId: `d_${p.id}`,
    workspaceId: 'w',
    method: 'sell',
    occurredAt: '2026-06-01',
    income: 0,
    cost: 0,
    deposit: 0,
    refund: 0,
    net: 0,
    ...p,
  } as DisposalTransaction;
}

const data = {
  today: TODAY,
  assets: [
    asset({ id: 'a1', name: '노트북', purchasePrice: 2_000_000, purchaseDate: '2024-10-31', usefulLifeYears: 4, brand: 'Apple', model: 'MacBook Pro', memo: '업무용' }),
    asset({ id: 'a2', name: '카메라', purchasePrice: 1_000_000, purchaseDate: '2023-10-31', usefulLifeYears: 5, brand: 'Sony', model: 'A7', photoUrl: 'p.jpg', useStartDate: '2023-11-01', warrantyEndDate: '2026-11-15' }),
    asset({ id: 'a3', name: '노트북', purchasePrice: 1_500_000, purchaseDate: '2025-10-31', usefulLifeYears: 4, brand: 'Apple', model: 'MacBook Pro' }),
    asset({ id: 'a4', name: '텀블러', category: 'other', status: 'stored' }),
    asset({ id: 'a5', name: '현금', category: 'cash', purchasePrice: 5_000_000 }),
  ],
  disposals: [
    disposal({ id: 'd1', assetId: 'a9', reason: 'upgrade', listingDraft: '[판매] 아이폰' }),
    disposal({ id: 'd2', assetId: 'a10', method: 'donation' }),
    disposal({ id: 'd3', assetId: 'a11', method: 'recycle', keepInstead: true }),
    disposal({ id: 'd4', assetId: 'a12', method: 'sell', stage: 'draft' }),
  ],
  tx: [
    tx({ id: 't1', assetId: 'a9', income: 700_000, cost: 5_000, net: 695_000, purchasePrice: 600_000, realizedAmount: 100_000, realizedKind: 'gain', realizedBasis: 600_000 } as never),
    tx({ id: 't2', assetId: 'a10', method: 'donation', income: 0, cost: 0, net: 0, realizedAmount: -200_000, realizedKind: 'loss' } as never),
  ],
  market: [{ id: 'm1', assetId: 'a1', basis: 'asking_price', price: 1_500_000, sourceLabel: '당근', collectedAt: '2026-10-30' }] as MarketSample[],
};

const keys = LIFESTYLE_MODES.map((m) => m.key);

describe('목표 모드별 진행 구조', () => {
  it('11개 모드 모두 계산되고 값이 서로 다르다', () => {
    const results = keys.map((k) => computeModeProgress(k as LifestyleModeKey, data));
    expect(results).toHaveLength(11);
    for (const r of results) {
      expect(Number.isFinite(r.xp)).toBe(true);
      expect(r.xp).toBeGreaterThanOrEqual(0);
      expect(r.level).toBeGreaterThanOrEqual(1);
      expect(r.rank.length).toBeGreaterThan(0);
      expect(r.hero.label.length).toBeGreaterThan(0);
      expect(r.earnLine.length).toBeGreaterThan(0);
      expect(r.quests.length).toBeGreaterThan(0);
      expect(r.badges.length).toBeGreaterThan(0);
      expect(r.sections.length).toBeGreaterThan(0);
    }
    // 모드마다 점수 규칙이 다르므로 점수가 전부 같으면 설정이 무의미하다.
    expect(new Set(results.map((r) => r.xp)).size).toBeGreaterThan(1);
  });

  it('같은 데이터면 몇 번 계산해도 같은 점수 (중복 지급 없음)', () => {
    const a = computeModeProgress('saver', data);
    const b = computeModeProgress('saver', data);
    expect(a.xp).toBe(b.xp);
    expect(a.hero.value).toBe(b.hero.value);
  });

  it('절약 모드는 일일 사용 비용과 회수 금액을 보여 준다', () => {
    const r = computeModeProgress('saver', data);
    expect(r.hero.label).toBe('회수한 가치');
    expect(r.sub.some((x) => x.label === '일일 사용 비용')).toBe(true);
    const daily = r.sub.find((x) => x.label === '일일 사용 비용')!;
    expect(daily.value).not.toBe('-');
    // 현금 자산은 감가상각 계산에서 빠진다.
    expect(r.contributions.every((x) => x.count >= 0)).toBe(true);
  });

  it('재판매 모드는 수익률과 시세·초안 건수를 보여 준다', () => {
    const r = computeModeProgress('resell_master', data);
    expect(r.hero.label).toBe('수익률');
    expect(r.hero.value).toMatch(/%$/);
    expect(r.sub.find((x) => x.label === '확인한 시세')!.value).toBe('1건');
    expect(r.sub.find((x) => x.label === '판매글 초안')!.value).toBe('1건');
  });

  it('수집가는 품목 수와 종류를 보여 준다', () => {
    const r = computeModeProgress('collector', data);
    expect(r.hero.value).toMatch(/점$/);
    expect(r.sub.find((x) => x.label === '수집 종류')!.value).toMatch(/종$/);
  });

  it('미니멀은 처분한 만큼 점수를 준다', () => {
    const base = computeModeProgress('minimalist', { ...data, disposals: [] });
    const more = computeModeProgress('minimalist', data);
    expect(more.xp).toBeGreaterThan(base.xp);
    expect(more.hero.label).toBe('내보낸 자산');
    expect(more.hero.value).toBe('3개');
  });

  it('친환경은 기부·재활용·양도 비율로 계산한다', () => {
    const r = computeModeProgress('eco_life', data);
    expect(r.hero.label).toBe('다시 쓴 비율');
    expect(r.sub.find((x) => x.label === '다시 쓴 자산')!.value).toBe('2건');
    expect(r.sub.find((x) => x.label === '수리 후 사용')!.value).toBe('1건');
  });

  it('오래 쓰기는 평균 사용 기간과 보증 건수를 보여 준다', () => {
    const r = computeModeProgress('long_life', data);
    expect(r.hero.label).toBe('평균 사용 기간');
    expect(r.hero.value).toMatch(/일$/);
    expect(r.sub.find((x) => x.label === '보증 관리')!.value).toBe('1개');
  });

  it('모드마다 홈 화면 순서가 다르다', () => {
    const orders = keys.map((k) => computeModeProgress(k as LifestyleModeKey, data).sections.join(','));
    expect(new Set(orders).size).toBeGreaterThan(3);
    expect(computeModeProgress('saver', data).sections[0]).toBe('statement');
    expect(computeModeProgress('long_life', data).sections[0]).toBe('reminders');
  });

  it('기록이 하나도 없어도 깨지지 않는다', () => {
    for (const k of keys) {
      const r = computeModeProgress(k as LifestyleModeKey, { assets: [], disposals: [], tx: [], market: [], today: TODAY });
      expect(r.xp).toBe(0);
      expect(r.level).toBe(1);
      expect(r.percent).toBe(0);
      expect(r.hero.value.length).toBeGreaterThan(0);
    }
  });

  it('칭호는 점수가 오르면 바뀐다', () => {
    const low = computeModeProgress('light', { assets: [], disposals: [], tx: [], market: [], today: TODAY });
    const many = Array.from({ length: 40 }, (_, i) => asset({ id: `x${i}`, purchasePrice: 1000, purchaseDate: '2025-01-01' }));
    const high = computeModeProgress('light', { assets: many, disposals: [], tx: [], market: [], today: TODAY });
    expect(low.rank).toBe('기록 시작');
    expect(high.level).toBeGreaterThan(low.level);
    expect(high.rank).not.toBe(low.rank);
  });
});

describe('자영업자 모드', () => {
  it('고정비가 없으면 월 고정비는 "-"이고, 고정비를 등록하면 합계가 나온다', () => {
    const empty = computeModeProgress('business_owner', { assets: [], disposals: [], tx: [], market: [], today: '2026-11-07' });
    expect(empty.hero.label).toBe('월 고정비');
    expect(empty.hero.value).toBe('-');
    expect(empty.xp).toBe(0);
    const withFixed = computeModeProgress('business_owner', {
      assets: [{ id: 'f1', workspaceId: 'w', name: '매장 임대료', category: 'fixedcost', quantity: 1, status: 'in_use', purchasePrice: 1000000 } as never],
      disposals: [], tx: [], market: [], today: '2026-11-07',
    });
    expect(withFixed.hero.value).not.toBe('-');
    expect(withFixed.xp).toBeGreaterThan(0);
  });
});
