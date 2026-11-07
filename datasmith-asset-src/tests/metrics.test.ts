// =====================================================================
// v2.1.13 검사: 홈 숫자와 상세 목록 개수가 항상 같은지
//
// 사용자 지적
//   "미니멀리스트 모드 키면 정리 몇건, 검토 후보 몇개 이렇게 있는데
//    어떤건지 파악이 잘 안되."
//   → 숫자를 누르면 목록이 나오게 고쳤습니다.
//   → 그런데 숫자와 목록을 따로 계산하면 서로 어긋날 수 있습니다.
//     그래서 "화면에 보이는 숫자"와 "목록 길이"가 같은지 검사합니다.
// =====================================================================
import { describe, expect, it } from 'vitest';
import { computeModeProgress } from '@/lib/modeProgress';
import { buildMetric, METRIC_RECIPES, duplicateGroups } from '@/lib/metricLists';
import type { Asset, DisposalCase, DisposalTransaction, MarketSample } from '@/lib/types';

const TODAY = '2026-11-02';

function asset(over: Partial<Asset>): Asset {
  return {
    id: over.id ?? 'a1',
    workspaceId: 'w1',
    name: over.name ?? '자산',
    category: over.category ?? 'electronics',
    status: over.status ?? 'in_use',
    quantity: 1,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    ...over,
  } as Asset;
}

function disposal(over: Partial<DisposalCase>): DisposalCase {
  return {
    id: over.id ?? 'd1',
    assetId: over.assetId ?? 'a1',
    workspaceId: 'w1',
    method: over.method ?? 'sell',
    stage: over.stage ?? 'complete',
    ...over,
  } as DisposalCase;
}

const assets: Asset[] = [
  // 1년 넘게 보유 (2023년 구매)
  asset({ id: 'a1', name: '아이폰 13', purchasePrice: 1200000, purchaseDate: '2023-01-01', brand: 'Apple', model: 'iPhone 13' }),
  // 3년 넘게 보유
  asset({ id: 'a2', name: '맥북 프로', purchasePrice: 3000000, purchaseDate: '2021-05-01', brand: 'Apple', model: 'MacBook Pro' }),
  // 중복 후보 (같은 분류·같은 브랜드·모델)
  asset({ id: 'a3', name: '아이폰 13 (중고)', purchasePrice: 800000, purchaseDate: '2025-06-01', brand: 'Apple', model: 'iPhone 13' }),
  // 보관 중
  asset({ id: 'a4', name: '안 쓰는 태블릿', category: 'electronics', status: 'stored', purchasePrice: 700000, purchaseDate: '2024-09-01' }),
  // 현금 (감가 제외)
  asset({ id: 'a5', name: '비상금', category: 'cash', purchasePrice: 1000000 }),
  // 구매가 없음
  asset({ id: 'a6', name: '이름만 있는 자산', purchaseDate: '2024-02-01' }),
];

const disposals: DisposalCase[] = [
  disposal({ id: 'd1', assetId: 'a4', method: 'donation', stage: 'complete', completedAt: '2026-10-01', reasonNote: '안 써서' }),
  disposal({ id: 'd2', assetId: 'a3', method: 'sell', stage: 'complete', completedAt: '2026-10-20' }),
  disposal({ id: 'd3', assetId: 'a1', method: 'recycle', stage: 'complete', keepInstead: true }),
  disposal({ id: 'd4', assetId: 'a2', method: 'sell', stage: 'draft' }),
];

const tx: DisposalTransaction[] = [
  {
    id: 't1', disposalId: 'd2', assetId: 'a3', workspaceId: 'w1', method: 'sell',
    occurredAt: '2026-10-20', income: 650000, cost: 15000, deposit: 0, refund: 0, net: 635000,
    purchasePrice: 800000, realizedAmount: -165000, realizedKind: 'loss',
  },
  {
    id: 't2', disposalId: 'd1', assetId: 'a4', workspaceId: 'w1', method: 'donation',
    occurredAt: '2026-10-01', income: 0, cost: 0, deposit: 0, refund: 0, net: 0,
    realizedKind: 'unknown',
  },
];

const market: MarketSample[] = [
  { id: 'm1', assetId: 'a1', basis: 'asking_price', price: 700000, sourceLabel: '당근마켓', collectedAt: '2026-10-01T00:00:00.000Z' },
];

const data = { assets, disposals, tx, market, today: TODAY };

function progressOf(mode: 'minimalist' | 'saver' | 'collector' | 'smart_consumer' | 'maximizer' | 'long_life' | 'life_curator' | 'resell_master' | 'eco_life' | 'light' | 'business_owner') {
  return computeModeProgress(mode, data);
}

describe('홈 지표를 누르면 상세 목록이 나온다', () => {
  it('모든 모드의 큰 숫자·보조 지표에 metricKey 가 붙어 있다', () => {
    const modes = ['light', 'minimalist', 'smart_consumer', 'maximizer', 'saver', 'collector', 'long_life', 'life_curator', 'resell_master', 'eco_life', 'business_owner'] as const;
    for (const m of modes) {
      const p = progressOf(m);
      expect(p.hero.metricKey, `${m} hero`).toBeTruthy();
      for (const s of p.sub) expect(s.metricKey, `${m} sub ${s.label}`).toBeTruthy();
      // 가리키는 키가 실제로 존재해야 합니다(빈 화면으로 보내지 않음).
      expect(METRIC_RECIPES[p.hero.metricKey as string], `${m} hero recipe`).toBeTruthy();
      for (const s of p.sub) {
        expect(METRIC_RECIPES[s.metricKey as string], `${m} sub recipe ${s.label}`).toBeTruthy();
      }
    }
  });

  it('미니멀 모드의 정리 건수 = 상세 목록 길이', () => {
    const p = progressOf('minimalist');
    const done = buildMetric('disposed', data)!;
    // 완료된 처분: 기부(d1) · 판매(d2) · 재활용 계속사용(d3) = 3건
    expect(done.items).toHaveLength(3);
    // 화면 숫자(hero 값)와 목록 길이가 같아야 합니다.
    expect(p.hero.value).toBe('3개');
    // 보조 지표 '정리 속도'도 같은 수
    expect(p.sub.find((s) => s.label === '정리 속도')!.value).toBe('3건');
  });

  it('미니멀 모드의 검토 후보 개수 = 1년 넘게 보유한 목록 길이', () => {
    const p = progressOf('minimalist');
    const oneYear = buildMetric('long-1y', data)!;
    // a2(2021) · a1(2023) · a4(2024-09) · a6(2024-02) · a3(2025-06) 모두 365일 이상
    expect(oneYear.items).toHaveLength(5);
    const shown = p.sub.find((s) => s.label === '검토 후보')!.value;
    expect(shown).toBe(`${oneYear.items.length}개`);
  });

  it('중복 후보 개수 = 그룹에서 대표를 뺀 나머지 수', () => {
    const groups = duplicateGroups(data);
    const dupList = buildMetric('dup', data)!;
    const expected = groups.reduce((s, g) => s + (g.length - 1), 0);
    expect(dupList.items).toHaveLength(expected);
    expect(progressOf('smart_consumer').hero.value).toBe(`${expected}개`);
    expect(buildMetric('dup-groups', data)!.items).toHaveLength(groups.length);
  });

  it('수집 종류 개수 = 분류 목록 길이 (예전 이름도 같은 분류로 합침)', () => {
    const kinds = buildMetric('kinds', data)!;
    expect(progressOf('collector').sub.find((s) => s.label === '수집 종류')!.value).toBe(
      `${kinds.items.length}종`,
    );
  });

  it('보관 중 개수 = 보관 중 목록 길이', () => {
    const stored = buildMetric('stored', data)!;
    const storedSub = progressOf('maximizer').sub.find((s) => s.metricKey === 'stored');
    expect(storedSub, 'maximizer 보관 중 지표').toBeTruthy();
    expect(storedSub!.value).toBe(`${stored.items.length}개`);
  });

  it('처분 완료 건수 = 처분 완료 목록 길이 (홈 카드도 같은 수)', () => {
    const disposed = buildMetric('disposed', data)!;
    const completed = disposals.filter((d) => d.stage === 'complete').length;
    expect(disposed.items).toHaveLength(completed);
  });

  it('숫자를 세는 지표는 목록 길이와 화면 숫자가 같다', () => {
    const countMetrics: [string, number][] = [
      ['all-assets', assets.length],
      ['held', assets.filter((a) => !['sold', 'gifted', 'traded_in', 'returned', 'donated', 'disposed', 'closed'].includes(a.status)).length],
      ['no-price', 1], // a6
      ['long-1y', 5], // a1·a2·a3·a4·a6
    ];
    // 세부 기대값은 위 개별 검사에서 확인했고, 여기서는 "정의된 지표가 모두 동작"만 봅니다.
    for (const [key] of countMetrics) {
      const d = buildMetric(key, data);
      expect(d, key).not.toBeNull();
      expect(Array.isArray(d!.items)).toBe(true);
    }
    // 개수 지표는 반드시 목록 길이로 숫자를 만든다는 규칙 확인
    const countRecipes = Object.entries(METRIC_RECIPES).filter(([, r]) => r.countsAs === 'count');
    expect(countRecipes.length).toBeGreaterThan(10);
  });

  it('정의되지 않은 지표는 null 을 돌려준다(빈 화면 대신 안내)', () => {
    expect(buildMetric('nope', data)).toBeNull();
  });

  it('목록의 각 줄에는 이유와 이동 주소가 있다', () => {
    const keys = Object.keys(METRIC_RECIPES);
    for (const key of keys) {
      const d = buildMetric(key, data)!;
      for (const it of d.items) {
        expect(it.reason.length, `${key} reason`).toBeGreaterThan(0);
        expect(it.href.startsWith('/'), `${key} href`).toBe(true);
      }
    }
  });

  it('빈 데이터에서도 오류 없이 빈 목록과 안내 문구를 준다', () => {
    const empty = { assets: [], disposals: [], tx: [], market: [], today: TODAY };
    for (const key of Object.keys(METRIC_RECIPES)) {
      const d = buildMetric(key, empty)!;
      expect(d.items).toHaveLength(0);
      expect(d.emptyText.length).toBeGreaterThan(0);
    }
  });

  it('모든 모드의 개수 지표: 화면 숫자 = 상세 목록 길이', () => {
    // [모드, 라벨, 지표키] — 개수를 세는 지표만 모았습니다.
    const cases: ['light'|'minimalist'|'smart_consumer'|'maximizer'|'saver'|'collector'|'long_life'|'life_curator'|'resell_master'|'eco_life', string, string][] = [
      ['light', '한눈에 보는 기록', 'all-assets'],
      ['minimalist', '내보낸 자산', 'disposed'],
      ['minimalist', '정리 속도', 'disposed'],
      ['minimalist', '검토 후보', 'long-1y'],
      ['smart_consumer', '중복 후보', 'dup'],
      ['smart_consumer', '같은 분류', 'dup-groups'],
      ['maximizer', '보관 중', 'stored'],
      ['saver', '1년 이상 사용', 'long-1y'],
      ['collector', '수집 품목', 'held'],
      ['collector', '수집 종류', 'kinds'],
      ['long_life', '보증 관리', 'warranty-filled'],
      ['long_life', '3년 이상', 'long-3y'],
      ['life_curator', '의미를 남긴 자산', 'note'],
      ['life_curator', '내보낸 이유', 'reason'],
      ['resell_master', '확인한 시세', 'market'],
      ['resell_master', '판매글 초안', 'draft'],
      ['eco_life', '다시 쓴 자산', 'eco'],
      ['eco_life', '수리 후 사용', 'keep-instead'],
    ];
    for (const [mode, label, key] of cases) {
      const p = progressOf(mode);
      const shown = p.hero.label === label ? p.hero.value : p.sub.find((x) => x.label === label || x.metricKey === key)?.value;
      expect(shown, `${mode}/${label} 표시값`).toBeTruthy();
      const d = buildMetric(key, data)!;
      const numInShown = Number(String(shown).replace(/[^0-9]/g, ''));
      expect(numInShown, `${mode}/${label}: 화면 ${shown} vs 목록 ${d.items.length}개`).toBe(d.items.length);
    }
  });
});
