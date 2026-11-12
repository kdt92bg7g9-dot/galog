// =====================================================================
// 홈 지표 → 상세 목록
//
// 왜 만들었나
//   홈에 "정리 3건", "검토 후보 5개" 같은 숫자만 있어서 무슨 뜻인지 알 수 없었습니다.
//   이제 지표마다 "그 숫자에 들어간 자산 목록"을 함께 돌려줍니다.
//
// 지키는 원칙
//   1. 개수 지표는 목록 길이(items.length)가 그대로 화면 숫자가 됩니다.
//      → 숫자와 목록을 따로 계산하지 않습니다.
//   2. 목록의 각 줄에는 "왜 여기에 들어왔는지" 이유를 반드시 붙입니다.
//   3. 저장된 기록만 씁니다. 없는 활동을 지어내지 않습니다.
// =====================================================================
import type { Asset, DisposalCase, DisposalTransaction, MarketSample } from './types';
import {
  CATEGORY_META,
  NON_DEPRECIATING_CATEGORIES,
  NOT_HELD_STATUSES,
  normalizeCategory,
} from './categories';
import { computeDepreciation, depMethodFields } from './depreciation';
import { daysSince, formatKrw } from './format';
import { fixedCostSummary } from './fixedCost';

// ---------------------------------------------------------------- 타입
export type MetricItem = {
  id: string;
  name: string;
  /** 왜 이 목록에 들어왔는지 */
  reason: string;
  /** 참고 값 (금액·날짜·개수) */
  amount?: string;
  href: string;
  /** 다음에 할 수 있는 일 */
  action?: { label: string; href: string };
};

export type MetricDetail = {
  key: string;
  title: string;
  /** 이 숫자가 무엇인지 */
  definition: string;
  /** 어떤 조건으로 골랐는지 */
  rule: string;
  /** count = 개수 / rate = 비율·평균 / money = 금액 */
  countsAs: 'count' | 'rate' | 'money';
  items: MetricItem[];
  emptyText: string;
  action?: { label: string; href: string };
};

export type MetricData = {
  assets: Asset[];
  disposals: DisposalCase[];
  tx: DisposalTransaction[];
  market: MarketSample[];
  today?: string;
};

// ---------------------------------------------------------------- 도우미
const isHeld = (a: Asset) => !NOT_HELD_STATUSES.includes(a.status);
const isDepreciable = (a: Asset) => !NON_DEPRECIATING_CATEGORIES.includes(a.category);
const hasPrice = (a: Asset) => typeof a.purchasePrice === 'number' && a.purchasePrice > 0;
const catLabel = (a: Asset) => CATEGORY_META[normalizeCategory(a.category)]?.label ?? '기타';
const assetHref = (a: Asset) => `/assets/view/?id=${encodeURIComponent(a.id)}`;
const disposalHref = (d: DisposalCase) => `/disposals/view/?id=${encodeURIComponent(d.id)}`;
const disposeHref = (a: Asset) => `/disposals/new/?assetId=${encodeURIComponent(a.id)}`;
const editHref = (a: Asset) => `/assets/new/?id=${encodeURIComponent(a.id)}`;
const clip = (text: string, max = 64) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const nameOf = (a: Asset) => a.name?.trim() || '이름 없는 자산';

function toDate(today?: string): Date {
  return today ? new Date(`${today}T00:00:00Z`) : new Date();
}

function ageOf(a: Asset, today: Date): number | null {
  return daysSince(a.purchaseDate ?? a.useStartDate, today);
}

function estimated(a: Asset): number | null {
  const d = computeDepreciation({
    purchasePrice: a.purchasePrice ?? null,
    purchaseDate: a.purchaseDate ?? null,
    usefulLifeYears: a.usefulLifeYears ?? null,
    residualValue: a.residualValue ?? 0,
    ...depMethodFields(a),
  });
  return d.ok ? d.estimatedValue : null;
}

/** 자산 한 줄 (상세 + 처분 바로가기) */
function assetItem(a: Asset, reason: string, amount?: string): MetricItem {
  return {
    id: a.id,
    name: nameOf(a),
    reason,
    amount,
    href: assetHref(a),
    action: { label: '처분', href: disposeHref(a) },
  };
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    in_use: '사용 중',
    stored: '보관 중',
    repairing: '수리 중',
    lent: '대여 중',
    selling: '판매 중',
    closed: '정리됨',
    sold: '판매 완료',
    gifted: '양도함',
    traded_in: '보상판매',
    returned: '반품',
    donated: '기부함',
    disposed: '폐기함',
  };
  return map[status] ?? status;
}

const METHOD_LABEL: Record<string, string> = {
  sell: '중고 판매',
  private_transfer: '지인 양도',
  donation: '기부',
  trade_in: '보상판매',
  lend: '대여',
  recycle: '재활용',
  discard: '폐기',
  return: '반품',
};

const doneList = (data: MetricData) => data.disposals.filter((d) => d.stage === 'complete');
const ECO_METHODS = ['donation', 'recycle', 'private_transfer', 'lend'];
const methodLabel = (m: unknown) => METHOD_LABEL[String(m)] ?? String(m ?? '-');

function nameOfDisposal(data: MetricData, d: DisposalCase): string {
  const a = data.assets.find((x) => x.id === d.assetId);
  return a ? nameOf(a) : '이름 없는 자산';
}

function numberFrom(text: string): number {
  return Number(text.replace(/[^0-9-]/g, '')) || 0;
}

// ---------------------------------------------------------------- 자산 목록
export function listAllAssets(data: MetricData): MetricItem[] {
  return data.assets.map((a) =>
    assetItem(
      a,
      `${catLabel(a)} · ${statusLabel(a.status)}`,
      hasPrice(a) ? formatKrw(a.purchasePrice) : '구매가 없음',
    ),
  );
}

export function listHeld(data: MetricData): MetricItem[] {
  return data.assets
    .filter(isHeld)
    .map((a) =>
      assetItem(
        a,
        `${catLabel(a)} · ${statusLabel(a.status)}`,
        hasPrice(a) ? formatKrw(a.purchasePrice) : '구매가 없음',
      ),
    );
}

export function listWithPrice(data: MetricData): MetricItem[] {
  return data.assets
    .filter(hasPrice)
    .map((a) => assetItem(a, '구매가를 입력했습니다.', formatKrw(a.purchasePrice)));
}

export function listNoPrice(data: MetricData): MetricItem[] {
  return data.assets
    .filter((a) => !hasPrice(a))
    .map((a) => assetItem(a, '구매가가 비어 있습니다.', catLabel(a)));
}

export function listWithModel(data: MetricData): MetricItem[] {
  return data.assets
    .filter(isHeld)
    .filter((a) => (a.model ?? '').trim() || (a.brand ?? '').trim())
    .map((a) =>
      assetItem(a, `${(a.brand ?? '').trim() || '브랜드 없음'} · ${(a.model ?? '').trim() || '모델 없음'}`, catLabel(a)),
    );
}

export function listNoModel(data: MetricData): MetricItem[] {
  return data.assets
    .filter(isHeld)
    .filter((a) => !(a.model ?? '').trim() && !(a.brand ?? '').trim())
    .map((a) => assetItem(a, '브랜드와 모델명이 모두 비어 있습니다.', catLabel(a)));
}

export function listWithUseStart(data: MetricData): MetricItem[] {
  return data.assets
    .filter(isHeld)
    .filter((a) => Boolean(a.useStartDate))
    .map((a) => assetItem(a, `사용 시작일 ${a.useStartDate}`, catLabel(a)));
}

export function listNoUseStart(data: MetricData): MetricItem[] {
  return data.assets
    .filter(isHeld)
    .filter((a) => !a.useStartDate)
    .map((a) => assetItem(a, '사용 시작일이 없어 사용 기간을 셀 수 없습니다.', catLabel(a)));
}

export function listWithWarranty(data: MetricData): MetricItem[] {
  return data.assets
    .filter(isHeld)
    .filter((a) => Boolean(a.warrantyEndDate))
    .map((a) => assetItem(a, `보증 종료일 ${a.warrantyEndDate}`, catLabel(a)));
}

export function listNoWarranty(data: MetricData): MetricItem[] {
  return data.assets
    .filter(isHeld)
    .filter((a) => !a.warrantyEndDate)
    .map((a) => assetItem(a, '보증 종료일이 없어 만료 알림을 받을 수 없습니다.', catLabel(a)));
}

export function listWithNote(data: MetricData): MetricItem[] {
  return data.assets
    .filter(isHeld)
    .filter((a) => (a.memo ?? '').trim() || (a.description ?? '').trim())
    .map((a) => assetItem(a, clip(((a.memo ?? a.description) ?? '').trim()), catLabel(a)));
}

export function listStored(data: MetricData): MetricItem[] {
  return data.assets
    .filter((a) => isHeld(a) && a.status === 'stored')
    .map((a) => assetItem(a, '상태가 「보관 중」입니다.', hasPrice(a) ? formatKrw(a.purchasePrice) : catLabel(a)));
}

export function listInUse(data: MetricData): MetricItem[] {
  return data.assets
    .filter((a) => isHeld(a) && a.status === 'in_use')
    .map((a) => assetItem(a, '상태가 「사용 중」입니다.', hasPrice(a) ? formatKrw(a.purchasePrice) : catLabel(a)));
}

/** 오래 보유한 자산 (일수 많은 순) */
export function listLongHeld(data: MetricData, minDays: number): MetricItem[] {
  const today = toDate(data.today);
  return data.assets
    .filter(isHeld)
    .map((a) => ({ a, d: ageOf(a, today) }))
    .filter((x): x is { a: Asset; d: number } => x.d !== null && x.d >= minDays)
    .sort((x, y) => y.d - x.d)
    .map(({ a, d }) =>
      assetItem(
        a,
        `${Math.floor(d / 365)}년 ${Math.floor((d % 365) / 30)}개월 · ${d.toLocaleString('ko-KR')}일 보유`,
        hasPrice(a) ? formatKrw(a.purchasePrice) : catLabel(a),
      ),
    );
}

/** 중복 그룹 */
export function duplicateGroups(data: MetricData): Asset[][] {
  const groups = new Map<string, Asset[]>();
  for (const a of data.assets.filter(isHeld)) {
    const brand = (a.brand ?? '').trim().toLowerCase();
    const model = (a.model ?? '').trim().toLowerCase();
    const key = `${normalizeCategory(a.category)}|${
      brand || model ? `${brand}/${model}` : a.name.trim().toLowerCase()
    }`;
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}

/** 중복 후보 = 그룹마다 대표 1개를 뺀 나머지 (숫자와 같은 셈) */
export function listDuplicates(data: MetricData): MetricItem[] {
  return duplicateGroups(data).flatMap((group) =>
    group.slice(1).map((a) =>
      assetItem(
        a,
        `같은 자산이 ${group.length}개 · 대표는 「${nameOf(group[0])}」`,
        statusLabel(a.status),
      ),
    ),
  );
}

export function listDupGroups(data: MetricData): MetricItem[] {
  return duplicateGroups(data).map((g, i) => ({
    id: `group-${i}`,
    name: (g[0].brand ?? '').trim() || (g[0].model ?? '').trim() || nameOf(g[0]),
    reason: `${g.length}개가 겹칩니다 · ${g.map(nameOf).join(', ')}`,
    amount: `${g.length}개`,
    href: assetHref(g[0]),
    action: { label: '첫 번째 열기', href: assetHref(g[0]) },
  }));
}

export function listKinds(data: MetricData): MetricItem[] {
  const byCat = new Map<string, Asset[]>();
  for (const a of data.assets.filter(isHeld)) {
    const k = normalizeCategory(a.category);
    byCat.set(k, [...(byCat.get(k) ?? []), a]);
  }
  return [...byCat.entries()].map(([k, list]) => ({
    id: k,
    name: CATEGORY_META[k as keyof typeof CATEGORY_META]?.label ?? '기타',
    reason: `${list.length}개 · ${list.slice(0, 2).map(nameOf).join(', ')}${list.length > 2 ? ' 외' : ''}`,
    amount: `${list.length}개`,
    href: `/assets/?category=${encodeURIComponent(k)}`,
  }));
}

export function listValue(data: MetricData): MetricItem[] {
  return data.assets
    .filter((a) => isHeld(a) && isDepreciable(a) && hasPrice(a))
    .map((a) => ({ a, est: estimated(a) }))
    .filter((x): x is { a: Asset; est: number } => x.est !== null)
    .map(({ a, est }) => ({
      a,
      est,
      diff: Math.max(0, (a.purchasePrice as number) - est),
    }))
    .sort((x, y) => y.est - x.est)
    .map(({ a, est, diff }) =>
      assetItem(a, `구매가 ${formatKrw(a.purchasePrice)} − 누적 감가상각 ${formatKrw(diff)}`, formatKrw(est)),
    );
}

export function listDepreciation(data: MetricData): MetricItem[] {
  return data.assets
    .filter((a) => isHeld(a) && isDepreciable(a) && hasPrice(a))
    .map((a) => ({ a, est: estimated(a) }))
    .filter((x): x is { a: Asset; est: number } => x.est !== null)
    .map(({ a, est }) => ({ a, est, diff: Math.max(0, (a.purchasePrice as number) - est) }))
    .sort((x, y) => y.diff - x.diff)
    .map(({ a, est, diff }) =>
      assetItem(a, `구매가 ${formatKrw(a.purchasePrice)} → 현재 ${formatKrw(est)}`, formatKrw(diff)),
    );
}

export function listDailyCost(data: MetricData): MetricItem[] {
  const today = toDate(data.today);
  return data.assets
    .filter((a) => isHeld(a) && isDepreciable(a) && hasPrice(a))
    .map((a) => ({ a, d: ageOf(a, today) }))
    .filter((x): x is { a: Asset; d: number } => x.d !== null && x.d > 0)
    .map(({ a, d }) => ({
      a,
      per: Math.round((a.purchasePrice as number) / d),
      d,
    }))
    .sort((x, y) => y.per - x.per)
    .map(({ a, per, d }) =>
      assetItem(a, `${formatKrw(a.purchasePrice)} ÷ ${d.toLocaleString('ko-KR')}일`, `하루 ${per.toLocaleString('ko-KR')}원`),
    );
}

export function listRecovered(data: MetricData): MetricItem[] {
  return data.assets
    .filter((a) => isHeld(a) && isDepreciable(a) && hasPrice(a))
    .map((a) => ({ a, est: estimated(a) }))
    .filter((x): x is { a: Asset; est: number } => x.est !== null)
    .map(({ a, est }) => ({ a, est, got: Math.max(0, (a.purchasePrice as number) - est) }))
    .sort((x, y) => y.got - x.got)
    .map(({ a, est, got }) =>
      assetItem(a, `구매가 ${formatKrw(a.purchasePrice)} − 추정 ${formatKrw(est)}`, formatKrw(got)),
    );
}

export function listAge(data: MetricData): MetricItem[] {
  const today = toDate(data.today);
  return data.assets
    .filter((a) => isHeld(a) && isDepreciable(a))
    .map((a) => ({ a, d: ageOf(a, today) }))
    .filter((x): x is { a: Asset; d: number } => x.d !== null)
    .sort((x, y) => y.d - x.d)
    .map(({ a, d }) =>
      assetItem(a, a.purchaseDate ? `구매일 ${a.purchaseDate}` : `사용 시작일 ${a.useStartDate ?? '-'}`, `${d.toLocaleString('ko-KR')}일`),
    );
}

// ---------------------------------------------------------------- 처분 관련
function disposalItem(d: DisposalCase, name: string, reason: string, amount?: string): MetricItem {
  return {
    id: d.id,
    name,
    reason,
    amount,
    href: disposalHref(d),
  };
}

export function listDisposed(data: MetricData): MetricItem[] {
  return doneList(data).map((d) =>
    disposalItem(
      d,
      nameOfDisposal(data, d),
      `${methodLabel(d.method)}${d.method === 'recycle' && d.keepInstead ? ' · 계속 보유' : ' · 내보냄'}`,
      d.completedAt ? `완료 ${d.completedAt.slice(0, 10)}` : '완료',
    ),
  );
}

export function listEco(data: MetricData): MetricItem[] {
  return doneList(data)
    .filter((d) => ECO_METHODS.includes(String(d.method)))
    .map((d) =>
      disposalItem(d, nameOfDisposal(data, d), `${methodLabel(d.method)}로 다시 쓰게 했습니다.`, d.completedAt?.slice(0, 10)),
    );
}

export function listFixedCost(data: MetricData): MetricItem[] {
  return fixedCostSummary(data.assets).items.map((it) => {
    const a = data.assets.find((x) => x.id === it.assetId);
    return {
      id: it.assetId,
      name: it.name,
      reason: `${it.kind === 'loan' ? '대출 상환' : '고정비'} · ${it.variability === 'variable' ? '월별 변동' : it.variability === 'yearly' ? '매년 변동' : '정액'}`,
      amount: `월 ${formatKrw(it.monthly)}`,
      href: a ? assetHref(a) : '/assets/',
    };
  });
}

export function listKeptInstead(data: MetricData): MetricItem[] {
  return doneList(data)
    .filter((d) => d.keepInstead === true)
    .map((d) =>
      disposalItem(d, nameOfDisposal(data, d), '재활용 대신 「계속 보유」을 골랐습니다.', d.completedAt?.slice(0, 10)),
    );
}

export function listReason(data: MetricData): MetricItem[] {
  return doneList(data)
    .filter((d) => Boolean(d.reason) || (d.reasonNote ?? '').trim().length > 0)
    .map((d) =>
      disposalItem(
        d,
        nameOfDisposal(data, d),
        clip((d.reasonNote ?? '').trim() || String(d.reason ?? '이유 기록됨')),
        methodLabel(d.method),
      ),
    );
}

export function listDraft(data: MetricData): MetricItem[] {
  return doneList(data)
    .filter((d) => (d.listingDraft ?? '').trim().length > 0)
    .map((d) =>
      disposalItem(
        d,
        nameOfDisposal(data, d),
        clip((d.listingDraft ?? '').replace(/\s+/g, ' ').trim()),
        '판매글 있음',
      ),
    );
}

export function listMarket(data: MetricData): MetricItem[] {
  const held = new Set(data.assets.filter(isHeld).map((a) => a.id));
  return data.market
    .filter((s) => held.has(s.assetId))
    .map((s) => {
      const a = data.assets.find((x) => x.id === s.assetId);
      return {
        id: s.id,
        name: a ? nameOf(a) : '이름 없는 자산',
        reason: `${s.sourceLabel || '직접 입력'} · ${(s.collectedAt ?? '').slice(0, 10)}`,
        amount: formatKrw(s.price),
        href: a ? assetHref(a) : '/assets/',
        action: a ? { label: '시세 보기', href: assetHref(a) } : undefined,
      };
    });
}

export function listRealized(data: MetricData): MetricItem[] {
  return data.tx
    .filter((t) => t.realizedAmount !== undefined)
    .map((t) => {
      const a = data.assets.find((x) => x.id === t.assetId);
      const basis = t.purchasePrice ?? a?.purchasePrice ?? 0;
      const net = t.net ?? 0;
      return {
        id: t.id,
        name: a ? nameOf(a) : '이름 없는 자산',
        reason: `수입 ${formatKrw(t.income)} − 구매가 ${formatKrw(basis)}`,
        amount: `${net > 0 ? '+' : ''}${formatKrw(net)}`,
        href: t.disposalId ? `/disposals/view/?id=${encodeURIComponent(t.disposalId)}` : '/disposals/',
      };
    });
}

export function listCost(data: MetricData): MetricItem[] {
  return data.tx
    .filter((t) => t.cost > 0)
    .map((t) => {
      const a = data.assets.find((x) => x.id === t.assetId);
      return {
        id: t.id,
        name: a ? nameOf(a) : '이름 없는 자산',
        reason: '배송비·수수료 등 나간 비용을 기록했습니다.',
        amount: formatKrw(t.cost),
        href: t.disposalId ? `/disposals/view/?id=${encodeURIComponent(t.disposalId)}` : '/disposals/',
      };
    });
}

// ---------------------------------------------------------------- 지표 정의
type Recipe = {
  title: string;
  definition: string;
  rule: string;
  countsAs: 'count' | 'rate' | 'money';
  emptyText: string;
  action?: { label: string; href: string };
  build: (data: MetricData) => MetricItem[];
};

const ASSET_ACTION = { label: '자산 등록', href: '/assets/new/' };

export const METRIC_RECIPES: Record<string, Recipe> = {
  'all-assets': {
    title: '등록한 자산',
    definition: '사용자 계정에 저장된 모든 자산입니다. 보관·판매 등 상태와 상관없이 셉니다.',
    rule: '자산 목록 전체',
    countsAs: 'count',
    emptyText: '아직 등록한 자산이 없습니다.',
    action: ASSET_ACTION,
    build: listAllAssets,
  },
  held: {
    title: '보유 중인 자산',
    definition: '지금 내 손에 있는 자산입니다. 판매 완료·양도·폐기한 자산은 빠집니다.',
    rule: '상태가 판매 완료·양도·폐기·반품·정리됨이 아닌 것',
    countsAs: 'count',
    emptyText: '보유 중으로 표시된 자산이 없습니다.',
    action: ASSET_ACTION,
    build: listHeld,
  },
  'price-filled': {
    title: '구매가를 입력한 자산',
    definition: '구매가가 있어야 감가상각·현재 가치·일일 사용 비용을 계산할 수 있습니다.',
    rule: '구매가가 0원보다 큰 자산',
    countsAs: 'count',
    emptyText: '구매가를 입력한 자산이 없습니다.',
    build: listWithPrice,
  },
  'no-price': {
    title: '구매가가 비어 있는 자산',
    definition: '구매가가 없으면 감가상각·현재 가치·일일 사용 비용을 계산할 수 없습니다.',
    rule: '구매가가 0원이거나 입력되지 않은 자산',
    countsAs: 'count',
    emptyText: '모든 자산에 구매가가 입력되어 있습니다.',
    build: listNoPrice,
  },
  'model-filled': {
    title: '브랜드·모델이 있는 자산',
    definition: '브랜드나 모델명이 있어야 같은 자산인지 비교하고 시세를 찾기 쉽습니다.',
    rule: '브랜드 또는 모델명이 있는 보유 자산',
    countsAs: 'rate',
    emptyText: '브랜드·모델이 있는 자산이 없습니다.',
    build: listWithModel,
  },
  'no-model': {
    title: '브랜드·모델이 비어 있는 자산',
    definition: '브랜드나 모델명이 있어야 같은 자산인지 비교하고 시세를 찾기 쉽습니다.',
    rule: '브랜드와 모델명이 둘 다 비어 있는 보유 자산',
    countsAs: 'count',
    emptyText: '모든 보유 자산에 브랜드나 모델명이 있습니다.',
    build: listNoModel,
  },
  'use-start-filled': {
    title: '사용 시작일을 입력한 자산',
    definition: '사용 시작일이 있어야 사용 기간과 일일 사용 비용을 셀 수 있습니다.',
    rule: '사용 시작일이 있는 보유 자산',
    countsAs: 'rate',
    emptyText: '사용 시작일을 입력한 자산이 없습니다.',
    build: listWithUseStart,
  },
  'no-use-start': {
    title: '사용 시작일이 비어 있는 자산',
    definition: '사용 시작일이 있어야 사용 기간과 일일 사용 비용을 셀 수 있습니다.',
    rule: '사용 시작일이 입력되지 않은 보유 자산',
    countsAs: 'count',
    emptyText: '모든 보유 자산에 사용 시작일이 있습니다.',
    build: listNoUseStart,
  },
  'warranty-filled': {
    title: '보증 종료일을 입력한 자산',
    definition: '보증 종료일을 입력하면 끝나기 전에 홈에서 알려 줍니다.',
    rule: '보증 종료일이 있는 보유 자산',
    countsAs: 'count',
    emptyText: '보증 종료일을 입력한 자산이 없습니다.',
    build: listWithWarranty,
  },
  'no-warranty': {
    title: '보증 종료일이 비어 있는 자산',
    definition: '보증 종료일을 입력하면 끝나기 전에 홈에서 알려 줍니다.',
    rule: '보증 종료일이 입력되지 않은 보유 자산',
    countsAs: 'count',
    emptyText: '모든 보유 자산에 보증 종료일이 있습니다.',
    build: listNoWarranty,
  },
  note: {
    title: '메모를 남긴 자산',
    definition: '메모나 설명을 남긴 자산입니다. 그 자산에 담긴 이야기입니다.',
    rule: '메모나 설명이 있는 보유 자산',
    countsAs: 'rate',
    emptyText: '아직 메모를 남긴 자산이 없습니다.',
    build: listWithNote,
  },
  'no-note': {
    title: '메모가 비어 있는 자산',
    definition: '언제, 왜 샀는지 남겨 두면 나중에 처분을 결정할 때 도움이 됩니다.',
    rule: '메모와 설명이 둘 다 비어 있는 보유 자산',
    countsAs: 'count',
    emptyText: '모든 보유 자산에 메모가 있습니다.',
    build: (data) =>
      data.assets
        .filter(isHeld)
        .filter((a) => !(a.memo ?? '').trim() && !(a.description ?? '').trim())
        .map((a) => assetItem(a, '메모와 설명이 모두 비어 있습니다.', catLabel(a))),
  },
  stored: {
    title: '보관 중인 자산',
    definition: '「보관 중」 상태는 쓰지 않고 두고 있는 자산입니다.',
    rule: '상태가 「보관 중」인 자산',
    countsAs: 'count',
    emptyText: '보관 중인 자산이 없습니다. 모두 사용 중입니다.',
    build: listStored,
  },
  'in-use': {
    title: '사용 중인 자산',
    definition: '지금 실제로 쓰고 있는 자산입니다.',
    rule: '상태가 「사용 중」인 자산',
    countsAs: 'rate',
    emptyText: '사용 중으로 표시된 자산이 없습니다.',
    build: listInUse,
  },
  'long-1y': {
    title: '1년 넘게 보유한 자산',
    definition: '구매일(없으면 사용 시작일)로부터 365일이 지난 자산입니다. 오래 쓸수록 하루 비용이 줄어듭니다.',
    rule: '보유 기간 365일 이상',
    countsAs: 'count',
    emptyText: '1년 넘게 보유한 자산이 없습니다.',
    build: (data) => listLongHeld(data, 365),
  },
  'long-3y': {
    title: '3년 넘게 보유한 자산',
    definition: '구매일(없으면 사용 시작일)로부터 1,095일이 지난 자산입니다.',
    rule: '보유 기간 1,095일 이상',
    countsAs: 'count',
    emptyText: '3년 넘게 보유한 자산이 없습니다.',
    build: (data) => listLongHeld(data, 1095),
  },
  dup: {
    title: '중복 후보',
    definition:
      '같은 분류에서 브랜드·모델(없으면 이름)이 똑같은 자산입니다. 그룹마다 대표 1개를 빼고 셉니다.',
    rule: '같은 분류 + 같은 브랜드·모델(또는 이름)이 2개 이상인 그룹의 나머지',
    countsAs: 'count',
    emptyText: '겹치는 자산이 없습니다.',
    build: listDuplicates,
  },
  'dup-groups': {
    title: '같은 분류로 묶인 그룹',
    definition: '중복으로 묶인 그룹 수입니다. 그룹 하나에 2개 이상 들어 있습니다.',
    rule: '같은 분류 + 같은 브랜드·모델(또는 이름)으로 묶인 그룹',
    countsAs: 'count',
    emptyText: '겹치는 그룹이 없습니다.',
    build: listDupGroups,
  },
  kinds: {
    title: '수집 종류',
    definition: '보유 자산을 분류별로 묶은 것입니다. 종류가 늘어나면 수집 범위가 넓어진 것입니다.',
    rule: '보유 자산의 분류',
    countsAs: 'count',
    emptyText: '보유 자산이 없습니다.',
    build: listKinds,
  },
  value: {
    title: '현재 가치',
    definition:
      '감가상각으로 계산한 지금의 추정 가치입니다. 실제로 팔면 받은 금액과는 다릅니다.',
    rule: '구매가·구매일이 있고 감가상각이 계산되는 보유 자산 (현금·투자·고정비·대출 제외)',
    countsAs: 'money',
    emptyText: '계산할 수 있는 자산이 없습니다. 구매가와 구매일을 입력해 주시길 바랍니다.',
    build: listValue,
  },
  depreciation: {
    title: '누적 감가상각',
    definition: '구매가에서 현재 추정 가치를 뺀 금액입니다. 지금까지 줄어든 값입니다.',
    rule: '구매가·구매일이 있고 감가상각이 계산되는 보유 자산',
    countsAs: 'money',
    emptyText: '계산할 수 있는 자산이 없습니다.',
    build: listDepreciation,
  },
  daily: {
    title: '일일 사용 비용',
    definition:
      '전체 구매가를 전체 사용일수로 나눈 값입니다. 자산별 하루 비용을 더한 값이 아니라, 통째로 나눈 평균입니다. 아래 목록은 자산별 하루 비용입니다.',
    rule: '구매가가 있고 구매일(또는 사용 시작일)이 지난 보유 자산',
    countsAs: 'rate',
    emptyText: '계산할 수 있는 자산이 없습니다. 구매가와 구매일을 입력해 주시길 바랍니다.',
    build: listDailyCost,
  },
  recovered: {
    title: '회수한 가치',
    definition: '구매가에서 지금의 추정 가치를 뺀 금액입니다. 써서 이미 건진 값이라고 볼 수 있습니다.',
    rule: '구매가·구매일이 있고 감가상각이 계산되는 보유 자산',
    countsAs: 'money',
    emptyText: '계산할 수 있는 자산이 없습니다.',
    build: listRecovered,
  },
  'avg-age': {
    title: '평균 사용 기간',
    definition: '보유 자산의 사용 일수를 모두 더해 개수로 나눈 값입니다.',
    rule: '구매일(또는 사용 시작일)이 있는 보유 자산',
    countsAs: 'rate',
    emptyText: '사용 기간을 계산할 자산이 없습니다. 구매일을 입력해 주시길 바랍니다.',
    build: listAge,
  },
  'profit-rate': {
    title: '수익률',
    definition: '실현 손익을 그 판매의 구매가로 나눈 값입니다. 구매가가 없는 판매는 계산에서 빠집니다.',
    rule: '실제 받은 금액이 확정된 판매 기록',
    countsAs: 'rate',
    emptyText: '판매를 완료하고 받은 금액을 확정하면 계산됩니다.',
    action: { label: '처분 기록 보기', href: '/disposals/' },
    build: listRealized,
  },
  disposed: {
    title: '처분 완료',
    definition: '처분을 끝까지 마친 기록입니다. 모든 처분 방법이 포함됩니다.',
    rule: '단계가 「완료」인 처분 기록',
    countsAs: 'count',
    emptyText: '아직 완료한 처분이 없습니다.',
    action: { label: '처분 시작', href: '/disposals/methods/' },
    build: listDisposed,
  },
  eco: {
    title: '재사용 자산',
    definition: '기부·재활용·양도·대여로 보낸 자산입니다. 버리지 않고 다른 곳에서 다시 쓰입니다.',
    rule: '완료된 처분 중 방법이 기부·재활용·지인 양도·대여',
    countsAs: 'rate',
    emptyText: '기부·재활용으로 보낸 자산이 없습니다.',
    action: { label: '처분 방법 보기', href: '/disposals/methods/' },
    build: listEco,
  },
  'fixed-cost': {
    title: '월 고정비',
    definition: '매달 나가는 고정비(임대·렌탈·보험·구독·대출 상환)의 월 환산 합계입니다.',
    rule: '보유 중인 고정비·대출 항목 중 금액이 입력된 것',
    countsAs: 'money',
    emptyText: '등록된 고정비가 없습니다.',
    action: { label: '고정비 등록', href: '/assets/' },
    build: listFixedCost,
  },
  'keep-instead': {
    title: '수리 후 사용 계속 쓴 자산',
    definition: '재활용 단계에서 「계속 보유」을 선택해 보유로 되돌린 기록입니다.',
    rule: '완료된 처분 중 「계속 보유」을 선택한 기록',
    countsAs: 'count',
    emptyText: '수리 후 사용 계속 쓰기로 한 기록이 없습니다.',
    build: listKeptInstead,
  },
  reason: {
    title: '내보낸 이유를 남긴 기록',
    definition: '왜 내보냈는지 적어 둔 처분입니다. 다음 결정에 도움이 됩니다.',
    rule: '완료된 처분 중 이유나 메모가 있는 기록',
    countsAs: 'count',
    emptyText: '이유를 남긴 처분이 없습니다.',
    build: listReason,
  },
  draft: {
    title: '판매글 초안을 만든 기록',
    definition: '기록에서 자동으로 만든 판매글 초안이 있는 처분입니다.',
    rule: '완료된 처분 중 판매글 초안이 있는 기록',
    countsAs: 'count',
    emptyText: '판매글 초안이 없습니다.',
    build: listDraft,
  },
  market: {
    title: '확인한 시세',
    definition: '내가 직접 확인해 저장한 시세입니다. 앱이 대신 긁어오지 않습니다.',
    rule: '보유 자산에 연결된 시세 기록',
    countsAs: 'count',
    emptyText: '아직 저장한 시세가 없습니다.',
    action: { label: '자산에서 시세 확인', href: '/assets/' },
    build: listMarket,
  },
  cost: {
    title: '처분 비용을 남긴 기록',
    definition: '배송비·수수료처럼 자산을 내보내며 지출한 금액을 적은 기록입니다.',
    rule: '비용이 0원보다 큰 거래 기록',
    countsAs: 'count',
    emptyText: '비용을 남긴 기록이 없습니다.',
    build: listCost,
  },
  realized: {
    title: '손익이 확정된 판매',
    definition: '실제로 받은 금액이 확정되어 손익을 계산할 수 있는 기록입니다.',
    rule: '실제 받은 금액이 입력된 거래 기록',
    countsAs: 'count',
    emptyText: '손익이 확정된 판매가 없습니다.',
    build: listRealized,
  },
};

export function buildMetric(key: string, data: MetricData): MetricDetail | null {
  const recipe = METRIC_RECIPES[key];
  if (!recipe) return null;
  return {
    key,
    title: recipe.title,
    definition: recipe.definition,
    rule: recipe.rule,
    countsAs: recipe.countsAs,
    items: recipe.build(data),
    emptyText: recipe.emptyText,
    action: recipe.action,
  };
}

export { editHref, numberFrom };
