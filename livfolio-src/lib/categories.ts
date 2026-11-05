// 카테고리 정의: 색상 + 아이콘 + 글자 라벨을 함께 사용합니다. (11-2 색상만으로 구분 금지)
import type { AssetCategoryKey, AssetStatus } from './types';

type CategoryMeta = { label: string; emoji: string; color: string; soft: string };

// 카드 왼쪽 띠 색상으로만 사용합니다. (이모지 아이콘 사용 안 함)
export const CATEGORY_META: Record<AssetCategoryKey, CategoryMeta> = {
  electronics: { label: '전자기기', emoji: '💻', color: '#17324F', soft: '#EDF1F7' },
  // 옷만이 아니라 가방·신발·잡화까지 함께 담는 넓은 이름입니다.
  fashion: { label: '패션잡화', emoji: '👜', color: '#5B4B8A', soft: '#F1EDF7' },
  // 예전 버전에서 저장된 기록 호환용. 선택 목록에는 나오지 않습니다(아래 LEGACY_CATEGORY_KEYS).
  clothing: { label: '패션잡화', emoji: '👜', color: '#5B4B8A', soft: '#F1EDF7' },
  appliance: { label: '가전제품', emoji: '🔌', color: '#9A5B12', soft: '#FAF1E4' },
  furniture: { label: '가구', emoji: '🪑', color: '#7A5A3A', soft: '#F6F0E9' },
  cash: { label: '현금·예금', emoji: '💵', color: '#0E7A4B', soft: '#EFF7F2' },
  investment: { label: '투자자산', emoji: '📈', color: '#0B6B6B', soft: '#EAF5F5' },
  // 매달 지출 금액을 관리하는 항목입니다. 자산처럼 값이 줄어들지 않습니다.
  // 매달 같은 금액이 지출 금액을 한 갈래로 묶었습니다. (구독·통신비·전기세·보험료)
  fixedcost: { label: '고정비', emoji: '🔁', color: '#7A3E9D', soft: '#F4EEF9' },
  // 예전 이름. 선택 목록에는 나오지 않고, 읽을 때 '고정비'로 바뀝니다.
  subscription: { label: '고정비', emoji: '🔁', color: '#7A3E9D', soft: '#F4EEF9' },
  loan: { label: '대출', emoji: '🏦', color: '#8A2B3B', soft: '#F9EEF0' },
  stationery: { label: '문구류', emoji: '✏️', color: '#8A6413', soft: '#FAF5E9' },
  other: { label: '기타', emoji: '📦', color: '#69737F', soft: '#F6F7F9' },
};

/** 예전 이름으로 저장된 값들. 읽을 때 새 이름으로 바꿔 줍니다. */
const LEGACY_CATEGORY_KEYS: AssetCategoryKey[] = ['clothing', 'subscription'];

/** 예전 기록의 카테고리를 지금 이름으로 바꿉니다. 모르는 값은 '기타'로 둡니다. */
export function normalizeCategory(value: unknown): AssetCategoryKey {
  if (typeof value !== 'string' || !Object.prototype.hasOwnProperty.call(CATEGORY_META, value)) return 'other';
  if (value === 'clothing') return 'fashion';
  if (value === 'subscription') return 'fixedcost';
  return value as AssetCategoryKey;
}

/**
 * 예전 카테고리 이름('clothing')으로 저장된 자산을 새 이름('fashion')으로 바꿔 줍니다.
 * 데이터를 삭제하지 않고 그대로 살려 두기 위한 함수입니다. 그 밖의 값은 건드리지 않습니다.
 */
export function migrateAssetCategory<T extends { category?: unknown }>(asset: T): T {
  if (!asset) return asset;
  if (asset.category === 'clothing') return { ...asset, category: 'fashion' as AssetCategoryKey };
  // v2.1.0 — '구독'은 '고정비' 안으로 들어갔습니다. 저장된 기록은 읽을 때 자동으로 바뀝니다.
  if (asset.category === 'subscription') return { ...asset, category: 'fixedcost' as AssetCategoryKey };
  return asset;
}

/** 선택 목록에 보여 줄 카테고리 (예전 이름은 제외) */
export const CATEGORY_KEYS = (Object.keys(CATEGORY_META) as AssetCategoryKey[]).filter(
  (key) => !LEGACY_CATEGORY_KEYS.includes(key),
);

// 상태는 글자 + 점(dot) 색으로 표시합니다.
export const STATUS_META: Record<AssetStatus, { label: string; emoji: string; tone: string }> = {
  in_use: { label: '사용 중', emoji: '🟢', tone: '#0E7A4B' },
  stored: { label: '보관 중', emoji: '🟡', tone: '#8A6413' },
  repairing: { label: '수리 중', emoji: '🔧', tone: '#2B4C7E' },
  lent: { label: '대여 중', emoji: '🤝', tone: '#5B4B8A' },
  selling: { label: '판매 준비', emoji: '🏷️', tone: '#9A5B12' },
  sold: { label: '판매 완료', emoji: '✅', tone: '#69737F' },
  gifted: { label: '양도·기부 완료', emoji: '🎁', tone: '#69737F' },
  traded_in: { label: '보상판매 완료', emoji: '🔁', tone: '#69737F' },
  returned: { label: '반품 완료', emoji: '↩️', tone: '#69737F' },
  donated: { label: '기부 완료', emoji: '🎗️', tone: '#69737F' },
  disposed: { label: '폐기 완료', emoji: '🗑️', tone: '#69737F' },
  lost: { label: '분실', emoji: '❓', tone: '#B5342A' },
  // 대출 상환 완료·구독 종료·투자 매도처럼 "끝났지만 기록은 남기는" 상태
  closed: { label: '청산 완료', emoji: '✔️', tone: '#69737F' },
  // 반복 구매로 교체되어 다 쓴 물건 — 기록은 교체 내역에 남깁니다.
  used_up: { label: '사용 완료', emoji: '☑️', tone: '#69737F' },
  other: { label: '기타', emoji: '•', tone: '#98A1B0' },
};

export const STATUS_KEYS = Object.keys(STATUS_META) as AssetStatus[];

// 감가상각 계산을 적용하지 않는 카테고리 (8-6)
export const NON_DEPRECIATING_CATEGORIES: AssetCategoryKey[] = ['cash', 'investment', 'fixedcost', 'subscription', 'loan'];

// 처분 기록이 끝난 뒤에는 "보유 중"으로 세지 않습니다.
export const NOT_HELD_STATUSES: AssetStatus[] = ['sold', 'gifted', 'traded_in', 'returned', 'donated', 'disposed', 'closed', 'used_up'];
