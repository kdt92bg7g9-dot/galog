// 중고 시세 조사 도우미 
// 정직하게 말하면: 이 앱은 다른 사이트를 자동으로 긁어오지 않습니다(브라우저 보안 정책상 불가).
// 대신 ① 검색 링크를 바로 열어 주고 ② 확인한 가격을 입력하면 ③ 통계·제안가를 자동 계산합니다.
import type { Asset, MarketSample, PriceBasis } from './types';

export const PRICE_BASIS_META: {
  key: PriceBasis;
  label: string;
  short: string;
  why: string;
  /** 시세 통계에 넣을지 (내 감가상각 계산값은 섞지 않음) */
  inStats: boolean;
}[] = [
  { key: 'confirmed_deal', label: '실제 거래된 가격', short: '실거래', why: '실제 거래된 값이라 참고하기 좋습니다.', inStats: true },
  { key: 'asking_price', label: '판매자가 부른 가격', short: '부른 가격', why: '보통 깎여서 팔립니다.', inStats: true },
  { key: 'estimated', label: '예상 판매가', short: '예상가', why: '내가 본 값', inStats: true },
  { key: 'reference', label: '참고용 추정', short: '참고', why: '참고만 해 주시길 바랍니다', inStats: true },
  { key: 'internal_depreciation', label: '내 감가상각 계산값', short: '내 계산', why: '계산값이라 시세와 섞지 않습니다.', inStats: false },
];

export type MarketplaceKey =
  // 국내
  | 'daangn'
  | 'bunjang'
  | 'joongna'
  | 'fruitsfamily'
  | 'hellomarket'
  | 'idus'
  | 'feelway'
  | 'aladin'
  | 'yes24'
  // 해외
  | 'ebay'
  | 'mercari'
  | 'yahoo_auction'
  | 'rakuma'
  | 'paypay'
  | 'mercari_us'
  | 'vinted'
  | 'depop'
  | 'poshmark'
  | 'grailed'
  | 'vestiaire'
  | 'kleinanzeigen'
  | 'marktplaats'
  | 'blocket'
  | 'finn'
  | 'goofish'
  | 'carousell';

/** 어느 지역 사이트인지. 화면에서 국내/해외를 나눠 보여 줄 때 씁니다. */
export type MarketRegion = '국내' | '일본' | '미국' | '영국' | '유럽' | '독일' | '네덜란드' | '스웨덴' | '노르웨이' | '중국' | '동남아';

/**
 * 중고 시세를 확인할 수 있는 거래 사이트 목록.
 * - href: 검색어를 넣어 그 사이트의 검색 결과를 바로 여는 주소
 * - overseas: 해외 사이트(화면에서 따로 묶어서 보여 줌)
 * 사이트 주소는 2026-10-31 기준으로 실제 접속해 확인했습니다.
 */
export const MARKETPLACES: {
  key: MarketplaceKey;
  name: string;
  note: string;
  region: MarketRegion;
  overseas?: boolean;
  href: (query: string) => string;
}[] = [
  // ───────────── 국내 ─────────────
  {
    key: 'daangn',
    name: '당근',
    note: '동네 매물',
    region: '국내',
    href: (q) => `https://www.daangn.com/search/${encodeURIComponent(q)}`,
  },
  {
    key: 'bunjang',
    name: '번개장터',
    note: '전국 매물',
    region: '국내',
    href: (q) => `https://m.bunjang.co.kr/keywords/${encodeURIComponent(q)}`,
  },
  {
    key: 'joongna',
    name: '중고나라',
    note: '전국 매물',
    region: '국내',
    href: (q) => `https://web.joongna.com/search?keyword=${encodeURIComponent(q)}`,
  },
  {
    key: 'fruitsfamily',
    name: '후르츠패밀리',
    note: '패션·명품',
    region: '국내',
    href: (q) => `https://fruitsfamily.com/search/${encodeURIComponent(q)}`,
  },
  {
    key: 'hellomarket',
    name: '헬로마켓',
    note: '전국 매물',
    region: '국내',
    href: (q) => `https://www.hellomarket.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    key: 'idus',
    name: '아이디어스',
    note: '공예·핸드메이드',
    region: '국내',
    href: (q) => `https://www.idus.com/search?keyword=${encodeURIComponent(q)}`,
  },
  {
    key: 'feelway',
    name: '필웨이',
    note: '명품·패션',
    region: '국내',
    href: (q) => `https://www.feelway.com/search.php?keyword=${encodeURIComponent(q)}`,
  },
  {
    key: 'aladin',
    name: '알라딘',
    note: '중고 도서',
    region: '국내',
    href: (q) =>
      `https://www.aladin.co.kr/search/wsearchresult.aspx?SearchTarget=Used&SearchWord=${encodeURIComponent(q)}`,
  },
  {
    key: 'yes24',
    name: 'YES24',
    note: '중고 도서',
    region: '국내',
    href: (q) => `https://www.yes24.com/product/search?query=${encodeURIComponent(q)}&domain=USED`,
  },

  // ───────────── 해외 ─────────────
  {
    key: 'ebay',
    name: 'eBay',
    note: '미국 · 실거래',
    region: '미국',
    overseas: true,
    // LH_Sold=1 + LH_Complete=1: 실제로 팔린(종료된) 매물만. _sop=13: 최근에 끝난 순서.
    href: (q) =>
      `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(q)}&LH_Sold=1&LH_Complete=1&_sop=13`,
  },
  {
    key: 'mercari',
    name: '메르카리 JP',
    note: '일본 · 실거래',
    region: '일본',
    overseas: true,
    // 일본 메르카리: status=sold_out 으로 판매 완료된 것만
    href: (q) => `https://jp.mercari.com/search?keyword=${encodeURIComponent(q)}&status=sold_out`,
  },
  {
    key: 'yahoo_auction',
    name: 'Yahoo 경매',
    note: '일본 · 낙찰가',
    region: '일본',
    overseas: true,
    href: (q) => `https://auctions.yahoo.co.jp/search/search?p=${encodeURIComponent(q)}`,
  },
  {
    key: 'rakuma',
    name: '라쿠마',
    note: '일본',
    region: '일본',
    overseas: true,
    href: (q) => `https://fril.jp/s?query=${encodeURIComponent(q)}`,
  },
  {
    key: 'paypay',
    name: 'PayPay플리마',
    note: '일본',
    region: '일본',
    overseas: true,
    href: (q) => `https://paypayfleamarket.yahoo.co.jp/search/${encodeURIComponent(q)}`,
  },
  {
    key: 'mercari_us',
    name: '메르카리 US',
    note: '미국',
    region: '미국',
    overseas: true,
    href: (q) => `https://www.mercari.com/search/?keyword=${encodeURIComponent(q)}`,
  },
  {
    key: 'poshmark',
    name: 'Poshmark',
    note: '미국 · 패션',
    region: '미국',
    overseas: true,
    href: (q) => `https://poshmark.com/search?query=${encodeURIComponent(q)}`,
  },
  {
    key: 'grailed',
    name: 'Grailed',
    note: '미국 · 남성패션',
    region: '미국',
    overseas: true,
    href: (q) => `https://www.grailed.com/shop?query=${encodeURIComponent(q)}`,
  },
  {
    key: 'depop',
    name: 'Depop',
    note: '영국 · 패션',
    region: '영국',
    overseas: true,
    href: (q) => `https://www.depop.com/search/?q=${encodeURIComponent(q)}`,
  },
  {
    key: 'vinted',
    name: 'Vinted',
    note: '유럽 · 패션',
    region: '유럽',
    overseas: true,
    href: (q) => `https://www.vinted.com/catalog?search_text=${encodeURIComponent(q)}`,
  },
  {
    key: 'vestiaire',
    name: 'Vestiaire',
    note: '유럽 · 명품',
    region: '유럽',
    overseas: true,
    href: (q) => `https://www.vestiairecollective.com/search/?q=${encodeURIComponent(q)}`,
  },
  {
    key: 'kleinanzeigen',
    name: 'Kleinanzeigen',
    note: '독일',
    region: '독일',
    overseas: true,
    href: (q) => `https://www.kleinanzeigen.de/s-suchanfrage.html?keywords=${encodeURIComponent(q)}`,
  },
  {
    key: 'marktplaats',
    name: 'Marktplaats',
    note: '네덜란드',
    region: '네덜란드',
    overseas: true,
    href: (q) => `https://www.marktplaats.nl/q/${encodeURIComponent(q)}/`,
  },
  {
    key: 'blocket',
    name: 'Blocket',
    note: '스웨덴',
    region: '스웨덴',
    overseas: true,
    href: (q) => `https://www.blocket.se/annonser/hela_sverige?q=${encodeURIComponent(q)}`,
  },
  {
    key: 'finn',
    name: 'Finn',
    note: '노르웨이',
    region: '노르웨이',
    overseas: true,
    href: (q) => `https://www.finn.no/recommerce/forsale/search?q=${encodeURIComponent(q)}`,
  },
  {
    key: 'goofish',
    name: 'Goofish',
    note: '중국 · 闲鱼',
    region: '중국',
    overseas: true,
    href: (q) => `https://www.goofish.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    key: 'carousell',
    name: 'Carousell',
    note: '동남아',
    region: '동남아',
    overseas: true,
    href: (q) => `https://www.carousell.com/search/${encodeURIComponent(q)}`,
  },
];

/** 국내 사이트만 (화면에서 먼저 보여 줌) */
export const DOMESTIC_MARKETPLACES = MARKETPLACES.filter((m) => m.region === '국내');
/** 해외 사이트만 (지역 이름과 함께 묶어서 보여 줌) */
export const OVERSEAS_MARKETPLACES = MARKETPLACES.filter((m) => m.region !== '국내');

/**
 * 해외 사이트용 검색어. 영문 제품명이 결과가 잘 나옵니다.
 * 브랜드·모델명에 영문이 있으면 그걸 쓰고, 한글만 있으면 그대로 씁니다.
 */
export function buildOverseasQuery(asset: Pick<Asset, 'name' | 'brand' | 'model'>): string {
  const brand = (asset.brand ?? '').trim();
  const model = (asset.model ?? '').trim();
  const name = (asset.name ?? '').trim();
  const parts = [brand, model].filter(Boolean).join(' ').trim();
  if (parts && /[A-Za-z]/.test(parts)) return parts;
  if (/[A-Za-z]/.test(name)) return name;
  return parts || name || brand;
}

/** 검색어를 만듭니다. 브랜드 + 모델명을 우선 쓰고, 없으면 이름을 씁니다. */
export function buildSearchQuery(asset: Pick<Asset, 'name' | 'brand' | 'model'>): string {
  const brand = (asset.brand ?? '').trim();
  const model = (asset.model ?? '').trim();
  const name = (asset.name ?? '').trim();
  if (model) return [brand, model].filter(Boolean).join(' ');
  if (brand && name && !name.includes(brand)) return `${brand} ${name}`;
  return name || brand;
}

export type PriceStats = {
  /** 통계에 쓴 샘플 (제외 표시·내 계산값 제외) */
  used: MarketSample[];
  count: number;
  median: number;
  mean: number;
  min: number;
  max: number;
  /** 통계에서 뺀 샘플 수 (사용자가 제외 표시한 것 + 내 계산값) */
  excludedCount: number;
  /** 값이 너무 튀어 확인이 필요한 샘플 id */
  outlierIds: string[];
  /** 기준별 개수 */
  byBasis: { key: PriceBasis; short: string; count: number }[];
  /** 믿을 수 있는 정도 */
  reliability: '없음' | '낮음' | '보통' | '높음';
  reliabilityWhy: string;
};

const EMPTY: PriceStats = {
  used: [],
  count: 0,
  median: 0,
  mean: 0,
  min: 0,
  max: 0,
  excludedCount: 0,
  outlierIds: [],
  byBasis: [],
  reliability: '없음',
  reliabilityWhy: '확인한 가격이 없습니다.',
};

function medianOf(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** 사분위 범위(IQR)를 써서 "너무 튀는 값"을 찾습니다. 삭제하지는 않고 표시만 합니다. */
function findOutliers(prices: number[]): number[] {
  if (prices.length < 4) return [];
  const s = [...prices].sort((a, b) => a - b);
  const q1 = s[Math.floor((s.length - 1) * 0.25)];
  const q3 = s[Math.floor((s.length - 1) * 0.75)];
  const iqr = q3 - q1;
  if (iqr <= 0) return [];
  const low = q1 - 1.5 * iqr;
  const high = q3 + 1.5 * iqr;
  return prices.filter((p) => p < low || p > high);
}

export function priceStats(samples: MarketSample[] | undefined): PriceStats {
  const all = samples ?? [];
  if (all.length === 0) return EMPTY;

  const inStatsBasis = new Set(PRICE_BASIS_META.filter((b) => b.inStats).map((b) => b.key));
  const used = all.filter((s) => !s.excluded && inStatsBasis.has(s.basis) && Number.isFinite(s.price) && s.price > 0);
  const excludedCount = all.length - used.length;

  const byBasis = PRICE_BASIS_META.map((b) => ({
    key: b.key,
    short: b.short,
    count: used.filter((s) => s.basis === b.key).length,
  })).filter((b) => b.count > 0);

  if (used.length === 0) {
    return { ...EMPTY, excludedCount, byBasis };
  }

  const prices = used.map((s) => s.price).sort((a, b) => a - b);
  const outlierValues = findOutliers(prices);
  const outlierIds = used.filter((s) => outlierValues.includes(s.price)).map((s) => s.id);

  const confirmed = used.filter((s) => s.basis === 'confirmed_deal').length;
  let reliability: PriceStats['reliability'] = '낮음';
  let reliabilityWhy = '표본이 적어 참고만 해 주시길 바랍니다.';
  if (used.length >= 5 && confirmed >= 2) {
    reliability = '높음';
    reliabilityWhy = `입력 표본 ${used.length}개 중 실거래로 표시한 값 ${confirmed}개. 원문 사실 여부는 자동 검증하지 않았습니다.`;
  } else if (used.length >= 3) {
    reliability = '보통';
    reliabilityWhy = `확인한 값 ${used.length}개입니다. 실거래를 1~2개 더 입력하면 정확해집니다.`;
  } else {
    reliability = '낮음';
    reliabilityWhy = '값이 1~2개뿐입니다. 3개 이상 모으는 것을 권합니다.';
  }

  return {
    used,
    count: used.length,
    median: medianOf(prices),
    mean: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
    min: prices[0],
    max: prices[prices.length - 1],
    excludedCount,
    outlierIds,
    byBasis,
    reliability,
    reliabilityWhy,
  };
}

/** 상태 점수에 따라 값을 조정하는 비율. 10점을 100%로 봅니다. */
export function conditionFactor(score?: number): number {
  if (score === undefined || score === null) return 1;
  if (score >= 10) return 1;
  if (score === 9) return 0.97;
  if (score === 8) return 0.94;
  if (score === 7) return 0.9;
  if (score === 6) return 0.85;
  if (score === 5) return 0.8;
  return 0.75;
}

/** 보기 좋은 숫자로 반올림합니다. (1만원 아래는 1천원, 위는 5천원 단위) */
export function roundPrice(n: number): number {
  if (n <= 0) return 0;
  if (n < 10000) return Math.round(n / 1000) * 1000;
  if (n < 100000) return Math.round(n / 1000) * 1000;
  return Math.round(n / 5000) * 5000;
}

export type PriceSuggestion = {
  /** 부르는 값 (조금 여유를 둔 가격) */
  ask: number;
  /** 빨리 팔고 싶을 때 */
  quick: number;
  /** 시세 중앙값 기준 그대로 */
  base: number;
  /** 상태 점수를 반영한 비율 */
  conditionRatio: number;
};

export function suggestPrice(stats: PriceStats, conditionScore?: number): PriceSuggestion | null {
  if (stats.count === 0) return null;
  const ratio = conditionFactor(conditionScore);
  const base = roundPrice(stats.median * ratio);
  return {
    base,
    ask: roundPrice(base * 1.05),
    quick: roundPrice(base * 0.9),
    conditionRatio: ratio,
  };
}

/** 내 감가상각 계산값과 시세를 비교합니다. */
export function compareWithDepreciation(
  stats: PriceStats,
  estimatedValue: number | null,
): { diff: number; marketHigher: boolean; percent: number } | null {
  if (stats.count === 0 || estimatedValue === null || estimatedValue <= 0) return null;
  const diff = stats.median - estimatedValue;
  return {
    diff,
    marketHigher: diff > 0,
    percent: Math.round((diff / estimatedValue) * 100),
  };
}

/** 화면에 보여 줄 시세 요약 한 줄 */
export function statsSentence(stats: PriceStats): string {
  if (stats.count === 0) return '확인한 가격이 아직 없습니다.';
  if (stats.count === 1) return `확인한 1건은 ${stats.median.toLocaleString('ko-KR')}원입니다.`;
  return `확인한 ${stats.count}건은 ${stats.min.toLocaleString('ko-KR')}원 ~ ${stats.max.toLocaleString(
    'ko-KR',
  )}원이고, 가운데 값은 ${stats.median.toLocaleString('ko-KR')}원입니다.`;
}

export function newSampleId(): string {
  return `ms_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
