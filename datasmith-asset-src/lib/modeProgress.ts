// =====================================================================
// 목표 모드별 진행 구조 (XP · 등급 · 배지 · 오늘의 목표 · 화면 순서)
//
// 왜 이렇게 바꾸었나
//   예전에는 레벨이 앱 전체에 하나뿐이라 무엇을 해도 같은 숫자만 올랐습니다.
//   그래서 목표를 골라도 화면이 똑같아 "껍데기"처럼 보였습니다.
//   이제는 모드마다 ① 점수를 주는 행동 ② 가장 크게 보여 줄 숫자 ③ 화면 순서
//   가 전부 다르고, 점수는 저장된 기록에서 다시 계산합니다(조작 불가·기기 간 동일).
//
// 중요한 원칙
//   - 점수는 실제 저장된 값에서만 계산합니다. 없는 활동을 가정하지 않습니다.
//   - 같은 기록은 몇 번 계산해도 같은 점수가 나옵니다(중복 지급 없음).
//   - 현금·투자자산은 감가상각 계산에서 제외합니다(기존 규칙 유지).
// =====================================================================
import type {
  Asset,
  DisposalCase,
  DisposalTransaction,
  LifestyleModeKey,
  MarketSample,
} from './types';
import { CATEGORY_META, NON_DEPRECIATING_CATEGORIES, NOT_HELD_STATUSES, normalizeCategory } from './categories';
import { computeDepreciation, depMethodFields } from './depreciation';
import { daysSince, formatKrw, formatKrwShort } from './format';
import { getMode } from './lifestyle';
import { summarizeLedger } from './ledger';
import { fixedCostSummary } from './fixedCost';

// ---------------------------------------------------------------- 타입
export type ModeSection = 'statement' | 'reminders' | 'categories' | 'recent' | 'holdings';

export type ModeKpi = {
  label: string;
  /** 홈에서 이 숫자를 누르면 열리는 상세 목록 (lib/metricLists.ts 의 키) */
  metricKey?: string;
  value: string;
  sub: string;
  tone: 'good' | 'bad' | 'plain';
};

export type XpContribution = {
  key: string;
  label: string;
  count: number;
  xp: number;
  /** 더 얻으려면 무엇을 하면 되는지 */
  hint: string;
};

export type ModeBadge = { key: string; label: string; earned: boolean; detail: string };

export type ModeQuest = {
  key: string;
  label: string;
  done: boolean;
  detail: string;
  href: string;
};

export type ModeProgress = {
  key: LifestyleModeKey;
  name: string;
  emoji: string;
  goal: string;
  /** 이 모드에서 점수를 버는 행동 한 줄 요약 */
  earnLine: string;
  xp: number;
  level: number;
  rank: string;
  rankEmoji: string;
  nextRank: string | null;
  toNext: number;
  percent: number;
  hero: ModeKpi;
  sub: ModeKpi[];
  contributions: XpContribution[];
  badges: ModeBadge[];
  quests: ModeQuest[];
  sections: ModeSection[];
};

export type ModeData = {
  assets: Asset[];
  disposals: DisposalCase[];
  tx: DisposalTransaction[];
  market: MarketSample[];
  /** 오늘 날짜 YYYY-MM-DD. 비우면 실행 시각을 씁니다. */
  today?: string;
};

// ---------------------------------------------------------------- 등급
// [필요 점수, 등급] — 모드마다 이름이 다릅니다.
const RANKS: Record<LifestyleModeKey, [number, string][]> = {
  light: [
    [0, '기록 시작'],
    [120, '가벼운 기록자'],
    [400, '체계적 정리'],
    [900, '한눈에 보는 사람'],
    [1800, '라이트 마스터'],
  ],
  minimalist: [
    [0, '첫 정리'],
    [100, '첫 처분 완료'],
    [350, '미니멀 루틴'],
    [800, '적게 가진 삶'],
    [1600, '미니멀 마스터'],
  ],
  smart_consumer: [
    [0, '첫 점검'],
    [100, '중복 방지'],
    [350, '합리적 소비'],
    [800, '소비 설계자'],
    [1600, '스마트 마스터'],
  ],
  maximizer: [
    [0, '첫 활용'],
    [100, '쓰임 찾기'],
    [350, '활용 루틴'],
    [800, '낭비 제로'],
    [1600, '맥시마이저'],
  ],
  saver: [
    [0, '첫 기록'],
    [100, '검약 실천'],
    [350, '절약 루틴'],
    [800, '지출 설계자'],
    [1600, '세이버 마스터'],
  ],
  collector: [
    [0, '첫 수집'],
    [120, '컬렉션 시작'],
    [400, '큐레이션'],
    [900, '희소성 감별'],
    [1800, '컬렉터 마스터'],
  ],
  long_life: [
    [0, '첫 관리'],
    [120, '오래 쓰기'],
    [400, '장수 루틴'],
    [900, '수명 연장'],
    [1800, '롱라이프 마스터'],
  ],
  life_curator: [
    [0, '첫 기록'],
    [100, '의미 찾기'],
    [350, '삶의 큐레이터'],
    [800, '이야기 수집가'],
    [1600, '라이프 큐레이터'],
  ],
  resell_master: [
    [0, '첫 시세'],
    [100, '첫 판매'],
    [400, '수익 루틴'],
    [900, '마진 설계자'],
    [1800, '리셀 마스터'],
  ],
  eco_life: [
    [0, '첫 재사용'],
    [100, '순환 시작'],
    [350, '제로 웨이스트'],
    [800, '자원 순환'],
    [1600, '에코 마스터'],
  ],
  business_owner: [
    [0, '장부 시작'],
    [100, '비용 파악'],
    [350, '운영 루틴'],
    [800, '원가 설계자'],
    [1600, '사장님 마스터'],
  ],
};

const RANK_EMOJI = ['•', '◆', '◆◆', '★', '★★'];

// ---------------------------------------------------------------- 화면 순서
// 모드마다 가장 먼저 봐야 하는 것이 다릅니다.
const SECTIONS: Record<LifestyleModeKey, ModeSection[]> = {
  light: ['holdings', 'reminders', 'recent', 'categories'],
  minimalist: ['holdings', 'categories', 'statement', 'recent'],
  smart_consumer: ['categories', 'holdings', 'recent', 'statement'],
  maximizer: ['holdings', 'categories', 'recent', 'statement'],
  saver: ['statement', 'holdings', 'recent', 'categories'],
  collector: ['categories', 'holdings', 'recent', 'statement'],
  long_life: ['reminders', 'holdings', 'categories', 'recent'],
  life_curator: ['recent', 'holdings', 'categories', 'statement'],
  resell_master: ['statement', 'holdings', 'categories', 'recent'],
  eco_life: ['statement', 'holdings', 'categories', 'recent'],
  business_owner: ['statement', 'reminders', 'holdings', 'categories'],
};

// ---------------------------------------------------------------- 계산 도우미
const isHeld = (a: Asset) => !NOT_HELD_STATUSES.includes(a.status);
const isDepreciable = (a: Asset) => !NON_DEPRECIATING_CATEGORIES.includes(a.category);
const hasPrice = (a: Asset) => typeof a.purchasePrice === 'number' && a.purchasePrice > 0;
const ageDays = (a: Asset, today: Date) => daysSince(a.purchaseDate ?? a.useStartDate, today);

const ECO_METHODS = ['donation', 'recycle', 'private_transfer', 'lend'];
const isEco = (m: string) => ECO_METHODS.includes(m);

/** 감가상각을 적용한 현재 추정 가치 (계산 불가면 null) */
function estimatedValue(a: Asset): number | null {
  const d = computeDepreciation({
    purchasePrice: a.purchasePrice ?? null,
    purchaseDate: a.purchaseDate ?? null,
    usefulLifeYears: a.usefulLifeYears ?? null,
    residualValue: a.residualValue ?? 0,
    ...depMethodFields(a),
  });
  return d.ok ? d.estimatedValue : null;
}

function pct(n: number, d: number): number {
  if (!d) return 0;
  return Math.round((n / d) * 100);
}

// ---------------------------------------------------------------- 본체
export function computeModeProgress(
  modeKey: LifestyleModeKey,
  data: ModeData,
): ModeProgress {
  const today = data.today ? new Date(`${data.today}T00:00:00Z`) : new Date();
  const assets = data.assets ?? [];
  const held = assets.filter(isHeld);
  const heldDep = held.filter(isDepreciable);
  const done = (data.disposals ?? []).filter((d) => d.stage === 'complete');
  const tx = data.tx ?? [];
  const ledger = summarizeLedger(tx);
  const samples = data.market ?? [];

  const priceFilled = assets.filter(hasPrice).length;
  const over1y = held.filter((a) => {
    const d = ageDays(a, today);
    return d !== null && d >= 365;
  });
  const over3y = held.filter((a) => {
    const d = ageDays(a, today);
    return d !== null && d >= 1095;
  });
  const inUse = held.filter((a) => a.status === 'in_use');

  // 같은 분류 안에서 브랜드·모델이 겹치는 자산 = 중복 후보
  const dupGroups = new Map<string, Asset[]>();
  for (const a of held) {
    const brand = (a.brand ?? '').trim().toLowerCase();
    const model = (a.model ?? '').trim().toLowerCase();
    const key = `${a.category}|${brand || model ? `${brand}/${model}` : a.name.trim().toLowerCase()}`;
    dupGroups.set(key, [...(dupGroups.get(key) ?? []), a]);
  }
  const duplicates = [...dupGroups.values()].filter((g) => g.length > 1);
  const dupCount = duplicates.reduce((s, g) => s + (g.length - 1), 0);

  // 실현 손익의 기준이 된 구매가 합계 (수익률 계산용)
  let realizedBasis = 0;
  for (const t of tx) {
    if (t.realizedAmount === undefined) continue;
    const a = assets.find((x) => x.id === t.assetId);
    const basis = t.purchasePrice ?? a?.purchasePrice;
    if (typeof basis === 'number' && basis > 0) realizedBasis += basis;
  }
  const profitRate = realizedBasis > 0 ? (ledger.realizedNet / realizedBasis) * 100 : null;

  // 일일 사용 비용 (보유 중 + 구매가·구매일이 있는 것)
  let usageDays = 0;
  let usageCost = 0;
  for (const a of heldDep) {
    if (!hasPrice(a)) continue;
    const d = ageDays(a, today);
    if (d === null || d <= 0) continue;
    usageDays += d;
    usageCost += a.purchasePrice as number;
  }
  const dailyCost = usageDays > 0 ? usageCost / usageDays : null;

  // 쓰면서 회수한 값 = 구매가 − 현재 추정가
  let purchaseSum = 0;
  let estimatedSum = 0;
  for (const a of heldDep) {
    if (!hasPrice(a)) continue;
    const ev = estimatedValue(a);
    if (ev === null) continue;
    purchaseSum += a.purchasePrice as number;
    estimatedSum += ev;
  }
  const recovered = Math.max(0, purchaseSum - estimatedSum);

  const doneEco = done.filter((d) => isEco(String(d.method)));
  const keptInstead = done.filter((d) => d.keepInstead === true);
  const withDraft = done.filter((d) => (d.listingDraft ?? '').trim().length > 0);
  const withReason = done.filter((d) => Boolean(d.reason) || (d.reasonNote ?? '').trim().length > 0);
  const withIncludes = held.filter((a) => (a.description ?? '').trim().length > 0 || Boolean(a.photoUrl));
  const withModel = held.filter((a) => (a.model ?? '').trim().length > 0 || (a.brand ?? '').trim().length > 0);
  const withNote = held.filter((a) => (a.memo ?? '').trim().length > 0 || (a.description ?? '').trim().length > 0);
  const withWarranty = held.filter((a) => Boolean(a.warrantyEndDate));
  const withUseStart = held.filter((a) => Boolean(a.useStartDate));
  const categoryCount = new Set(held.map((a) => normalizeCategory(a.category))).size;

  const samplesForHeld = samples.filter((s) => held.some((a) => a.id === s.assetId)).length;

  let xp = 0;
  const c: XpContribution[] = [];
  const add = (key: string, label: string, count: number, per: number, hint: string) => {
    if (count <= 0) return;
    const gained = count * per;
    xp += gained;
    c.push({ key, label, count, xp: gained, hint });
  };

  let hero: ModeKpi;
  let sub: ModeKpi[] = [];
  let badges: ModeBadge[] = [];
  let quests: ModeQuest[] = [];
  let earnLine = '';

  switch (modeKey) {
    // ─────────────────────────── 가볍게 관리
    case 'light': {
      add('registered', '자산 등록', assets.length, 20, '자산을 등록할 때마다.');
      add('price', '구매가 입력', priceFilled, 10, '등록할 때 구매가를 입력하면');
      earnLine = '등록 1개 = 20점 · 구매가 입력 = 10점';
      hero = {
        label: '한눈에 보는 기록',
        metricKey: 'all-assets',
        value: `${assets.length}개`,
        sub: `오늘 확인할 일 ${done.length > 0 ? 1 : 0}건 · 준비 중 ${data.disposals.filter((d) => d.stage !== 'complete').length}건`,
        tone: 'plain',
      };
      sub = [
        { label: '구매가 입력',
        metricKey: 'price-filled', value: `${priceFilled}/${assets.length}`, sub: '입력하면 요약이 정확해집니다.', tone: 'plain' },
        { label: '정보 완성도',
        metricKey: 'model-filled', value: `${pct(withModel.length, assets.length || 1)}%`, sub: '브랜드·모델 입력 기준', tone: 'plain' },
      ];
      badges = [
        { key: 'b5', label: '첫 5개', earned: assets.length >= 5, detail: '자산 5개 등록' },
        { key: 'b15', label: '15개 정리', earned: assets.length >= 15, detail: '자산 15개 등록' },
        { key: 'bprice', label: '빈칸 없이', earned: assets.length > 0 && priceFilled === assets.length, detail: '모든 자산에 구매가 입력' },
      ];
      quests = [
        { key: 'q1', label: '자산 1개 등록', done: assets.length > 0, detail: '이름만 입력해도 저장됩니다.', href: '/assets/new/' },
        { key: 'q2', label: '구매가 입력', done: assets.length > 0 && priceFilled === assets.length, detail: '감가상각·1일 비용이 계산됩니다.', href: '/assets/' },
      ];
      break;
    }

    // ─────────────────────────── 미니멀
    case 'minimalist': {
      add('done', '내보낸 자산', done.length, 30, '처분을 끝까지 마치면');
      add('reason', '내보낸 이유 기록', withReason.length, 5, '이유를 남기면');
      earnLine = '내보내기 완료 1건 = 30점 · 이유 기록 = 5점';
      hero = {
        label: '내보낸 자산',
        metricKey: 'disposed',
        value: `${done.length}개`,
        sub: `남은 자산 ${held.length}개 · 1년 넘게 보유 ${over1y.length}개`,
        tone: done.length > 0 ? 'good' : 'plain',
      };
      sub = [
        { label: '정리 속도',
        metricKey: 'disposed', value: `${done.length}건`, sub: '완료 기준 누적', tone: 'plain' },
        { label: '검토 후보',
        metricKey: 'long-1y', value: `${over1y.length}개`, sub: '1년 넘게 보유 중', tone: over1y.length > 0 ? 'bad' : 'good' },
      ];
      badges = [
        { key: 'b1', label: '첫 처분 완료', earned: done.length >= 1, detail: '처분 1건 완료' },
        { key: 'b5', label: '처분 5건 달성', earned: done.length >= 5, detail: '처분 5건 완료' },
        { key: 'b10', label: '처분 10건 달성', earned: done.length >= 10, detail: '처분 10건 완료' },
      ];
      quests = [
        { key: 'q1', label: '1년 넘게 안 쓴 자산 찾기', done: over1y.length === 0, detail: `현재 ${over1y.length}개 후보`, href: '/assets/' },
        { key: 'q2', label: '한 자산 처분 시작', done: done.length > 0, detail: '처분 방법 중 하나 선택', href: '/disposals/methods/' },
      ];
      break;
    }

    // ─────────────────────────── 똑똑한 소비
    case 'smart_consumer': {
      add('category', '분류 입력', held.filter((a) => Boolean(a.category)).length, 10, '분류를 입력하면 찾기 쉬워집니다.');
      add('model', '브랜드·모델 입력', withModel.length, 10, '같은 자산인지 비교할 수 있습니다.');
      add('dup', '중복 정리', Math.max(0, assets.length - held.length), 15, '중복을 정리하면');
      earnLine = '분류 입력 = 10점 · 브랜드·모델 = 10점 · 중복 정리 = 15점';
      hero = {
        label: '중복 후보',
        metricKey: 'dup',
        value: `${dupCount}개`,
        sub: dupCount > 0 ? '사기 전에 가진 것을 먼저 확인해 주시길 바랍니다' : '겹치는 자산이 없습니다.',
        tone: dupCount > 0 ? 'bad' : 'good',
      };
      sub = [
        { label: '같은 분류',
        metricKey: 'dup-groups', value: `${duplicates.length}묶음`, sub: '이름·브랜드가 겹치는 그룹', tone: 'plain' },
        { label: '분류 완성도',
        metricKey: 'model-filled', value: `${pct(withModel.length, held.length || 1)}%`, sub: '브랜드·모델 기준', tone: 'plain' },
      ];
      badges = [
        { key: 'b1', label: '중복 없음', earned: held.length > 0 && dupCount === 0, detail: '겹치는 자산 0개' },
        { key: 'b2', label: '모델 정보 완성', earned: held.length > 0 && withModel.length === held.length, detail: '모든 자산에 브랜드·모델' },
        { key: 'b3', label: '첫 정리', earned: assets.length > held.length, detail: '중복 1건 정리' },
      ];
      quests = [
        { key: 'q1', label: '중복 후보 확인', done: dupCount === 0, detail: duplicates[0]?.[0]?.name ? `예: ${duplicates[0][0].name}` : '겹치는 자산 없음', href: '/assets/' },
        { key: 'q2', label: '브랜드·모델 입력', done: held.length > 0 && withModel.length === held.length, detail: '같은 제품 비교의 기준', href: '/assets/' },
      ];
      break;
    }

    // ─────────────────────────── 최대 활용
    case 'maximizer': {
      add('inuse', '사용 중 자산', inUse.length, 10, '상태를 사용 중으로 두면');
      add('usestart', '사용 시작일', withUseStart.length, 5, '사용 시작일을 입력하면');
      add('registered', '보유 등록', held.length, 5, '보유 자산을 등록하면');
      earnLine = '사용 중 1개 = 10점 · 사용 시작일 = 5점';
      hero = {
        label: '사용 중 비율',
        metricKey: 'in-use',
        value: `${pct(inUse.length, held.length || 1)}%`,
        sub: `사용 중 ${inUse.length}개 · 보관·대여 등 ${Math.max(0, held.length - inUse.length)}개`,
        tone: pct(inUse.length, held.length || 1) >= 50 ? 'good' : 'plain',
      };
      sub = [
        { label: '미사용 자산',
        metricKey: 'stored', value: `${held.filter((a) => a.status === 'stored').length}개`, sub: '보관 중 상태', tone: held.some((a) => a.status === 'stored') ? 'bad' : 'good' },
        { label: '사용 시작일',
        metricKey: 'use-start-filled', value: `${withUseStart.length}/${held.length}`, sub: '입력하면 사용 기간이 계산됩니다.', tone: 'plain' },
      ];
      badges = [
        { key: 'b1', label: '절반 사용', earned: pct(inUse.length, held.length || 1) >= 50, detail: '보유의 50% 이상 사용 중' },
        { key: 'b2', label: '전부 사용', earned: held.length > 0 && inUse.length === held.length, detail: '모든 자산이 사용 중' },
        { key: 'b3', label: '기간 기록', earned: held.length > 0 && withUseStart.length === held.length, detail: '모든 자산에 사용 시작일' },
      ];
      quests = [
        { key: 'q1', label: '보관 중 자산 쓰기', done: !held.some((a) => a.status === 'stored'), detail: '보관 중 상태를 사용 중으로', href: '/assets/' },
        { key: 'q2', label: '사용 시작일 입력', done: held.length > 0 && withUseStart.length === held.length, detail: '1일 비용 계산에 필요.', href: '/assets/' },
      ];
      break;
    }

    // ─────────────────────────── 절약
    case 'saver': {
      add('price', '구매가 입력', priceFilled, 10, '구매가를 입력해야 계산됩니다.');
      add('over1y', '1년 이상 사용', over1y.length, 20, '1년 넘게 쓰면');
      add('cost', '처분 비용 기록', tx.filter((t) => t.cost > 0).length, 5, '배송비·수수료를 남기면');
      earnLine = '구매가 입력 = 10점 · 1년 이상 사용 = 20점 · 비용 기록 = 5점';
      hero = {
        label: '회수한 가치',
        metricKey: 'recovered',
        value: formatKrwShort(recovered),
        sub: purchaseSum > 0 ? '구매가에서 현재 추정가를 뺀 금액' : '구매가를 입력하면 계산됩니다.',
        tone: recovered > 0 ? 'good' : 'plain',
      };
      sub = [
        {
          label: '일일 사용 비용',
          metricKey: 'daily',
          value: dailyCost === null ? '-' : `${Math.round(dailyCost).toLocaleString('ko-KR')}원`,
          sub: dailyCost === null ? '구매일이 있는 자산이 없습니다.' : '평균 (구매가 ÷ 사용일)',
          tone: 'plain',
        },
        { label: '1년 이상 사용', metricKey: 'long-1y', value: `${over1y.length}개`, sub: '재구매 방지 효과', tone: over1y.length > 0 ? 'good' : 'plain' },
      ];
      badges = [
        { key: 'b1', label: '첫 계산', earned: dailyCost !== null, detail: '일일 사용 비용이 계산됨' },
        { key: 'b2', label: '만 원 이하', earned: dailyCost !== null && dailyCost <= 10000, detail: '일일 사용 비용 1만원 이하' },
        { key: 'b3', label: '3년 사용', earned: over3y.length > 0, detail: '3년 넘게 쓴 자산 보유' },
      ];
      quests = [
        { key: 'q1', label: '구매가·구매일 입력', done: assets.length > 0 && dailyCost !== null, detail: '1일 비용 계산의 시작', href: '/assets/' },
        { key: 'q2', label: '처분 비용 남기기', done: tx.some((t) => t.cost > 0), detail: '배송비·수수료도 지출입니다.', href: '/disposals/' },
      ];
      break;
    }

    // ─────────────────────────── 수집가
    case 'collector': {
      add('model', '모델·버전 구분', withModel.length, 15, '버전을 구분해 기록하면');
      add('detail', '사진·설명 기록', withIncludes.length, 10, '사진이나 설명을 입력하면');
      add('kinds', '수집 종류', categoryCount, 10, '분류가 늘어나면');
      earnLine = '모델·버전 1개 = 15점 · 사진·설명 = 10점 · 수집 종류 = 10점';
      hero = {
        label: '수집 품목',
        metricKey: 'held',
        value: `${held.length}점`,
        sub: `${categoryCount}종 · ${held.filter((a) => (a.brand ?? '').trim()).length}개 브랜드`,
        tone: held.length > 0 ? 'good' : 'plain',
      };
      sub = [
        { label: '수집 종류',
        metricKey: 'kinds', value: `${categoryCount}종`, sub: '분류 기준', tone: 'plain' },
        { label: '버전 구분',
        metricKey: 'model-filled', value: `${withModel.length}/${held.length}`, sub: '모델명이 있는 품목', tone: 'plain' },
      ];
      badges = [
        { key: 'b1', label: '첫 수집', earned: held.length >= 1, detail: '품목 1개 등록' },
        { key: 'b2', label: '10점', earned: held.length >= 10, detail: '품목 10개 보유' },
        { key: 'b3', label: '버전 정리', earned: held.length > 0 && withModel.length === held.length, detail: '모든 품목에 모델명' },
      ];
      quests = [
        { key: 'q1', label: '사진 업로드', done: held.some((a) => Boolean(a.photoUrl)), detail: '가치 평가·판매에 쓰입니다.', href: '/assets/' },
        { key: 'q2', label: '모델명 입력', done: held.length > 0 && withModel.length === held.length, detail: '같은 시리즈 구분 기준', href: '/assets/' },
      ];
      break;
    }

    // ─────────────────────────── 오래 쓰기
    case 'long_life': {
      add('over1y', '1년 이상 사용', over1y.length, 20, '1년 넘게 쓰면');
      add('warranty', '보증 정보', withWarranty.length, 10, '보증 종료일을 입력하면 알림이 됩니다.');
      add('over3y', '3년 이상 사용', over3y.length, 30, '3년 넘게 쓰면');
      earnLine = '1년 이상 사용 = 20점 · 보증 정보 = 10점 · 3년 이상 = 30점';
      const ages = heldDep.map((a) => ageDays(a, today)).filter((d): d is number => d !== null);
      const avgAge = ages.length ? Math.round(ages.reduce((s, d) => s + d, 0) / ages.length) : null;
      const longest = heldDep
        .map((a) => ({ a, d: ageDays(a, today) }))
        .filter((x): x is { a: Asset; d: number } => x.d !== null)
        .sort((x, y) => y.d - x.d)[0];
      hero = {
        label: '평균 사용 기간',
        metricKey: 'avg-age',
        value: avgAge === null ? '-' : `${avgAge.toLocaleString('ko-KR')}일`,
        sub: avgAge === null ? '구매일을 입력하면 계산됩니다.' : `가장 오래 쓴 것 ${longest?.a.name ?? '-'} ${longest ? longest.d.toLocaleString('ko-KR') : '-'}일`,
        tone: avgAge !== null && avgAge >= 365 ? 'good' : 'plain',
      };
      sub = [
        { label: '보증 관리',
        metricKey: 'warranty-filled', value: `${withWarranty.length}개`, sub: '보증 종료일 입력 기준', tone: 'plain' },
        { label: '3년 이상',
        metricKey: 'long-3y', value: `${over3y.length}개`, sub: '장기 보유 자산', tone: over3y.length > 0 ? 'good' : 'plain' },
      ];
      badges = [
        { key: 'b1', label: '1년 사용', earned: over1y.length > 0, detail: '1년 넘게 쓴 자산 보유' },
        { key: 'b2', label: '3년 사용', earned: over3y.length > 0, detail: '3년 넘게 쓴 자산 보유' },
        { key: 'b3', label: '보증 정리', earned: withWarranty.length > 0, detail: '보증 종료일 1개 이상' },
      ];
      quests = [
        { key: 'q1', label: '보증 종료일 입력', done: withWarranty.length > 0, detail: '30일 전에 홈에서 알려 줍니다.', href: '/assets/' },
        { key: 'q2', label: '구매일 입력', done: held.length > 0 && ages.length === heldDep.length, detail: '사용 기간 계산의 기준', href: '/assets/' },
      ];
      break;
    }

    // ─────────────────────────── 삶을 위한 자산
    case 'life_curator': {
      add('note', '의미·메모 기록', withNote.length, 15, '왜 가지고 있는지 남기면');
      add('reason', '내보낸 이유', withReason.length, 10, '놓아준 이유도 기록입니다.');
      earnLine = '메모·의미 기록 = 15점 · 내보낸 이유 = 10점';
      hero = {
        label: '의미를 남긴 자산',
        metricKey: 'note',
        value: `${withNote.length}개`,
        sub: `전체 ${assets.length}개 중`,
        tone: withNote.length > 0 ? 'good' : 'plain',
      };
      sub = [
        { label: '기록률',
        metricKey: 'note', value: `${pct(withNote.length, assets.length || 1)}%`, sub: '메모·설명이 있는 자산', tone: 'plain' },
        { label: '내보낸 이유',
        metricKey: 'reason', value: `${withReason.length}건`, sub: '처분 기록 기준', tone: 'plain' },
      ];
      badges = [
        { key: 'b1', label: '첫 이야기', earned: withNote.length > 0, detail: '메모 1개 기록' },
        { key: 'b2', label: '열 가지 이야기', earned: withNote.length >= 10, detail: '메모 10개 기록' },
        { key: 'b3', label: '모두 기록', earned: assets.length > 0 && withNote.length === assets.length, detail: '모든 자산에 메모' },
      ];
      quests = [
        { key: 'q1', label: '한 자산에 메모', done: withNote.length > 0, detail: '언제 왜 샀는지', href: '/assets/' },
        { key: 'q2', label: '내보낸 이유 남기기', done: withReason.length > 0, detail: '처분 기록에 이유 입력', href: '/disposals/' },
      ];
      break;
    }

    // ─────────────────────────── 재판매
    case 'resell_master': {
      add('sample', '시세 확인', samplesForHeld, 10, '중고 시세를 1건 확인하면');
      add('draft', '판매글 초안', withDraft.length, 20, '초안을 만들면');
      add('done', '판매 완료', done.length, 30, '처분을 끝까지 마치면');
      add('realized', '손익 확정', tx.filter((t) => t.realizedAmount !== undefined).length, 20, '실제 받은 금액을 확정하면');
      earnLine = '시세 확인 = 10점 · 판매글 초안 = 20점 · 판매 완료 = 30점';
      hero = {
        label: '수익률',
        metricKey: 'profit-rate',
        value: profitRate === null ? '-' : `${profitRate > 0 ? '+' : ''}${profitRate.toFixed(1)}%`,
        sub:
          profitRate === null
            ? '판매를 완료하면 계산됩니다.'
            : `실현 손익 ${formatKrw(ledger.realizedNet)} · 기준 구매가 ${formatKrwShort(realizedBasis)}`,
        tone: profitRate === null ? 'plain' : profitRate >= 0 ? 'good' : 'bad',
      };
      sub = [
        { label: '확인한 시세',
        metricKey: 'market', value: `${samplesForHeld}건`, sub: '보유 자산 기준', tone: 'plain' },
        { label: '판매글 초안',
        metricKey: 'draft', value: `${withDraft.length}건`, sub: '완료된 처분 기준', tone: 'plain' },
      ];
      badges = [
        { key: 'b1', label: '첫 시세', earned: samplesForHeld >= 1, detail: '시세 1건 확인' },
        { key: 'b2', label: '첫 판매', earned: done.length >= 1, detail: '판매 완료 1건' },
        { key: 'b3', label: '흑자', earned: ledger.realizedNet > 0, detail: '실현 손익 플러스' },
      ];
      quests = [
        { key: 'q1', label: '시세 확인하기', done: samplesForHeld > 0, detail: '국내·해외 26곳 링크', href: '/assets/' },
        { key: 'q2', label: '판매글 초안 생성', done: withDraft.length > 0, detail: '기록에서 자동 생성', href: '/disposals/' },
      ];
      break;
    }

    // ─────────────────────────── 친환경
    case 'eco_life': {
      add('eco', '재사용 자산', doneEco.length, 25, '기부·재활용·양도로 보내면');
      add('keep', '수리 후 사용', keptInstead.length, 15, '버리지 않고 고쳐 쓰면');
      earnLine = '기부·재활용·양도 = 25점 · 수리 후 계속 보유 = 15점';
      const ecoRate = pct(doneEco.length, done.length || 1);
      hero = {
        label: '다시 쓴 비율',
        metricKey: 'eco',
        value: done.length === 0 ? '-' : `${ecoRate}%`,
        sub: done.length === 0 ? '내보내기를 시작하면 계산됩니다.' : `내보낸 ${done.length}건 중 ${doneEco.length}건`,
        tone: done.length > 0 && ecoRate >= 50 ? 'good' : 'plain',
      };
      sub = [
        { label: '다시 쓴 자산',
        metricKey: 'eco', value: `${doneEco.length}건`, sub: '기부·재활용·양도·대여', tone: 'plain' },
        { label: '수리 후 사용',
        metricKey: 'keep-instead', value: `${keptInstead.length}건`, sub: '버리지 않은 기록', tone: 'plain' },
      ];
      badges = [
        { key: 'b1', label: '첫 순환', earned: doneEco.length >= 1, detail: '기부·재활용 1건' },
        { key: 'b2', label: '절반 순환', earned: done.length > 0 && ecoRate >= 50, detail: '내보낸 것의 50% 이상' },
        { key: 'b3', label: '수리', earned: keptInstead.length >= 1, detail: '고쳐서 계속 보유' },
      ];
      quests = [
        { key: 'q1', label: '기부·재활용으로 보내기', done: doneEco.length > 0, detail: '폐기 대신 다시 쓰기', href: '/disposals/methods/' },
        { key: 'q2', label: '수리 후 사용', done: keptInstead.length > 0, detail: '재활용에서 "계속 보유" 선택', href: '/disposals/' },
      ];
      break;
    }

    // ─────────────────────────── 자영업자
    case 'business_owner': {
      const fixed = fixedCostSummary(assets);
      const realizedCount = tx.filter((t) => t.realizedAmount !== undefined).length;
      add('fixed', '고정비 등록', fixed.items.length, 15, '월 고정비(임대·렌탈·보험·구독)를 등록하면');
      add('warranty', '보증 기한 입력', withWarranty.length, 10, '장비 보증 종료일을 입력하면');
      add('price', '구매가 입력', priceFilled, 5, '장비 구매가를 입력하면');
      add('realized', '손익 확정', realizedCount, 20, '장비를 팔고 실제 받은 금액을 확정하면');
      earnLine = '고정비 등록 = 15점 · 보증 기한 입력 = 10점 · 손익 확정 = 20점 · 구매가 입력 = 5점';
      hero = {
        label: '월 고정비',
        metricKey: 'fixed-cost',
        value: fixed.items.length === 0 ? '-' : formatKrw(fixed.total),
        sub:
          fixed.items.length === 0
            ? '고정비를 등록하면 매달 나가는 총액이 계산됩니다.'
            : `${fixed.items.length}건 합계${fixed.incomplete > 0 ? ` · 금액 미입력 ${fixed.incomplete}건 제외` : ''}`,
        tone: 'plain',
      };
      sub = [
        {
          label: '장비 일일 비용',
          metricKey: 'daily',
          value: dailyCost === null ? '-' : `${Math.round(dailyCost).toLocaleString('ko-KR')}원`,
          sub: dailyCost === null ? '구매일이 있는 자산이 없습니다.' : '평균 (구매가 ÷ 사용일)',
          tone: 'plain',
        },
        { label: '보증 관리',
        metricKey: 'warranty-filled', value: `${withWarranty.length}개`, sub: '보증 종료일 입력 기준', tone: withWarranty.length > 0 ? 'good' : 'plain' },
      ];
      badges = [
        { key: 'b1', label: '첫 고정비', earned: fixed.items.length >= 1, detail: '고정비 1건 등록' },
        { key: 'b2', label: '보증 5건', earned: withWarranty.length >= 5, detail: '보증 종료일 5건 입력' },
        { key: 'b3', label: '흑자 정리', earned: ledger.realizedNet > 0, detail: '장비 처분 손익 플러스' },
      ];
      quests = [
        { key: 'q1', label: '월 고정비 등록', done: fixed.items.length > 0, detail: '임대료·렌탈·보험·구독', href: '/assets/' },
        { key: 'q2', label: '장비 보증 종료일 입력', done: withWarranty.length > 0, detail: '고장 전에 만료 알림 받기', href: '/assets/' },
        { key: 'q3', label: '장비 구매가 입력', done: priceFilled > 0, detail: '일일 비용 계산의 기준', href: '/assets/' },
      ];
      break;
    }
  }

  // ── 등급 계산
  const table = RANKS[modeKey];
  let level = 1;
  for (let i = 0; i < table.length; i += 1) if (xp >= table[i][0]) level = i + 1;
  const current = table[level - 1];
  const next = table[level] ?? null;
  const toNext = next ? Math.max(0, next[0] - xp) : 0;
  const span = next ? next[0] - current[0] : 1;
  const percent = next ? Math.min(100, Math.round(((xp - current[0]) / span) * 100)) : 100;

  const contributions = [...c].sort((a, b) => b.xp - a.xp);

  const modeName = getMode(modeKey);
  return {
    key: modeKey,
    name: modeName.name,
    emoji: modeName.emoji,
    goal: modeName.goal,
    earnLine,
    xp,
    level,
    rank: current[1],
    rankEmoji: RANK_EMOJI[level - 1] ?? '•',
    nextRank: next ? next[1] : null,
    toNext,
    percent,
    hero,
    sub,
    contributions,
    badges,
    quests,
    sections: SECTIONS[modeKey],
  };
}

// ---------------------------------------------------------------- 전체 목표
/** 전체 목표(최고 등급) 기준 달성률 (0~100). 커뮤니티 자랑 카드에서 씁니다. */
export function overallPct(p: ModeProgress): number {
  const table = RANKS[p.key];
  const max = table[table.length - 1][0] || 1;
  return Math.min(100, Math.round((p.xp / max) * 100));
}
