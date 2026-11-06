// =====================================================================
// 처분 확인 목록 — 자산 종류(카테고리)마다 확인할 것이 다릅니다.
//   전자기기: 전원·배터리·초기화
//   패션잡화: 옷·가방·신발·잡화를 함께 담는 목록(사이즈·잠금장치·정품)
//   가구:     흔들림·분해·운반
// 원칙: 카테고리를 모르면(예전 기록) 일반 목록으로 대신합니다. 빈 목록은 만들지 않습니다.
// =====================================================================
import type { AssetCategoryKey, DisposalMethodKey } from './types';

/** 카테고리를 모를 때 쓰는 판매 확인 목록 */
export const GENERIC_SELL_CHECKLIST = [
  '외관 흠집·파손 상태를 확인했는가',
  '원래 기능이 정상 작동하는가',
  '구성품·부속품이 모두 있는가',
  '수리·교체 이력이 있는가',
  '위생 상태(세척·소독)를 확인했는가',
  '개인정보가 남아 있지 않은가',
];

const SELL_BY_CATEGORY: Partial<Record<AssetCategoryKey, string[]>> = {
  electronics: [
    '전원이 켜지고 정상 작동하는가',
    '화면·외관 흠집 상태',
    '배터리 상태(교체 이력 포함)',
    '구성품(충전기·케이블·케이스) 포함 여부',
    '수리·침수 이력 여부',
    '초기화·계정 로그아웃 완료',
  ],
  // 옷·가방·신발·잡화를 모두 아우르는 목록
  fashion: [
    '표기 사이즈·실측 치수(신발은 발 길이)',
    '오염·보풀·늘어남·가죽 상태',
    '단추·지퍼·잠금장치 이상 여부',
    '세탁·드라이·보수(수선) 이력',
    '정품 여부(택·라벨·각인 확인)',
    '구성품(더스트백·여분 단추·보증서) 포함 여부',
  ],
  appliance: [
    '전원과 모든 기능이 정상 작동하는가',
    '소음·진동·냄새 상태',
    '필터·소모품 교체 시기',
    '설치·철거가 필요한 제품인가',
    '구성품(설명서·부속품) 포함 여부',
    '제조일·보증서 확인',
  ],
  furniture: [
    '흔들림·파손·곰팡이 여부',
    '오염·찢어짐 상태',
    '나사·부속품이 빠진 곳 없는가',
    '분해·운반이 가능한가',
    '냄새(반려동물·담배) 여부',
    '조립 설명서·여분 부품 포함 여부',
  ],
  stationery: [
    '필기·작동이 가능한가',
    '잉크·심 잔량',
    '파손·찢김 상태',
    '구성품(케이스·리필) 포함 여부',
    '이름·소속이 적힌 부분을 지웠는가',
  ],
  other: GENERIC_SELL_CHECKLIST,
};

const TRANSFER_BY_CATEGORY: Partial<Record<AssetCategoryKey, string[]>> = {
  electronics: ['전달 전 초기화·계정 로그아웃 완료', '구성품을 함께 전달했는가', '고장 난 부분을 상대에게 알렸는가'],
  fashion: ['세탁·정리 후 전달했는가', '사이즈·하자를 상대에게 알렸는가', '더스트백·여분 부품을 함께 전달했는가'],
  appliance: ['설치 상태 그대로 인도하기로 했는가', '설명서·부속품을 함께 전달했는가', '고장 난 부분을 상대에게 알렸는가'],
  furniture: ['분해한 부품을 빠짐없이 전달했는가', '운반 방법을 상대와 정했는가', '파손된 부분을 상대에게 알렸는가'],
};

const DONATION_BY_CATEGORY: Partial<Record<AssetCategoryKey, string[]>> = {
  electronics: ['개인정보 초기화 완료', '충전기 등 구성품을 함께 담았는가', '작동 여부를 기관에 알렸는가'],
  fashion: ['세탁·소독 완료', '파손·오염이 심한 것은 따로 분리했는가', '계절·사이즈를 표시했는가'],
  appliance: ['설치·철거가 필요한지 기관에 확인했는가', '작동 여부를 기관에 알렸는가', '구성품을 함께 담았는가'],
  furniture: ['운반·철거를 기관이 해 주는지 확인했는가', '분해한 부품을 빠짐없이 담았는가', '파손된 부분을 알렸는가'],
};

const RECYCLE_BY_CATEGORY: Partial<Record<AssetCategoryKey, string[]>> = {
  electronics: ['저장장치(메모리·SD)를 제거했는가', '개인정보를 삭제했는가', '배터리를 분리 배출했는가'],
  fashion: ['헌옷·재활용 수거함 위치를 확인했는가', '가방·신발은 재사용 가능한 곳에 먼저 보냈는가', '오염이 심한 것은 일반 폐기로 나눴는가'],
  appliance: ['냉매·오일이 있는 제품인지 확인했는가', '수거 예약을 했는가', '부속품을 분리했는가'],
  furniture: ['나사·금속 부품을 분리했는가', '재사용 가능한 부품을 먼저 나눴는가', '배출 장소를 확인했는가'],
};

const DISCARD_BY_CATEGORY: Partial<Record<AssetCategoryKey, string[]>> = {
  electronics: ['개인정보가 든 저장장치를 제거·초기화했는가', '지자체 배출 규칙을 확인했는가', '수수료를 납부했는가', '재활용 가능 부품을 먼저 분리했는가'],
  fashion: ['재사용이 어려운 상태인지 확인했는가', '가죽·금속 장식은 분리 배출했는가', '지자체 배출 규칙을 확인했는가'],
  appliance: ['대형 폐기물 신고·스티커를 했는가', '수수료를 납부했는가', '설치된 제품이면 철거를 예약했는가', '재활용 가능 부품을 먼저 분리했는가'],
  furniture: ['대형 폐기물 스티커를 붙였는가', '분해해서 일반 배출이 가능한지 확인했는가', '나사·금속을 분리했는가', '재사용 가능 부품을 먼저 나눴는가'],
};

const LEND_BY_CATEGORY: Partial<Record<AssetCategoryKey, string[]>> = {
  electronics: ['빌려줄 기간을 정했는가', '돌려받을 날짜를 기록했는가', '초기화·계정 상태를 상대에게 알렸는가', '파손 시 책임 범위를 이야기했는가'],
  fashion: ['세탁해서 빌려주는가', '돌려받을 날짜를 기록했는가', '오염·파손 시 청산 방법을 정했는가'],
};

const RETURN_BY_CATEGORY: Partial<Record<AssetCategoryKey, string[]>> = {
  electronics: ['반품 기한이 남아 있는가', '초기화·계정 로그아웃을 했는가', '포장·구성품이 온전한가', '환불 금액과 배송비를 확인했는가'],
  fashion: ['반품 기한이 남아 있는가', '택·라벨이 떼지지 않았는가', '착용 흔적이 없는가', '환불 금액과 배송비를 확인했는가'],
  furniture: ['반품 기한이 남아 있는가', '조립을 했는지 확인했는가', '포장·부속품이 온전한가', '회수(수거) 일정을 잡았는가'],
};

const TRADE_IN_BY_CATEGORY: Partial<Record<AssetCategoryKey, string[]>> = {
  electronics: ['기존 제품 초기화 완료', '계정 로그아웃 완료', '보상 금액 견적 확인', '반납 후 기존 기기 접속 차단 확인'],
  appliance: ['기존 제품 초기화·설정 삭제 완료', '보상 금액 견적 확인', '새 제품 설치 일정 확인', '철거·수거 일정 확인'],
};

type Base = {
  generic: string[];
  byCategory: Partial<Record<AssetCategoryKey, string[]>>;
};

const BASE_BY_METHOD: Partial<Record<DisposalMethodKey, Base>> = {
  sell: { generic: GENERIC_SELL_CHECKLIST, byCategory: SELL_BY_CATEGORY },
  private_transfer: {
    generic: ['전달 전 상태를 한 번 더 확인했는가', '개인정보(계정·사진) 삭제 완료', '구성품을 함께 전달했는가', '고장 난 부분을 상대에게 알렸는가'],
    byCategory: TRANSFER_BY_CATEGORY,
  },
  donation: {
    generic: ['기관이 그 물품을 받는지 미리 확인했는가', '세탁·소독·청산 완료', '파손된 부분이 없는가', '기부금영수증 발급 가능 여부 확인'],
    byCategory: DONATION_BY_CATEGORY,
  },
  trade_in: {
    generic: ['기존 제품 초기화 완료', '보상 금액 견적 확인', '새 제품 구매 내역 확인', '반납 후 기존 기기 접속 차단 확인'],
    byCategory: TRADE_IN_BY_CATEGORY,
  },
  lend: {
    generic: ['빌려줄 기간을 정했는가', '돌려받을 날짜를 기록했는가', '파손 시 책임 범위를 이야기했는가', '구성품 목록을 확인했는가'],
    byCategory: LEND_BY_CATEGORY,
  },
  recycle: {
    generic: ['개인정보가 든 저장장치를 제거·초기화했는가', '지자체 배출 규칙을 확인했는가', '수수료를 납부했는가', '재활용 가능 부품을 먼저 분리했는가'],
    byCategory: RECYCLE_BY_CATEGORY,
  },
  discard: {
    generic: ['개인정보가 든 저장장치를 제거·초기화했는가', '지자체 배출 규칙을 확인했는가', '수수료를 납부했는가', '재활용 가능 부품을 먼저 분리했는가'],
    byCategory: DISCARD_BY_CATEGORY,
  },
  return_refund: {
    generic: ['반품 기한이 남아 있는가', '포장·구성품이 온전한가', '사용 흔적이 없는가', '환불 금액과 배송비를 확인했는가'],
    byCategory: RETURN_BY_CATEGORY,
  },
};

/**
 * 처분 방법 + 자산 카테고리에 맞는 확인 목록을 돌려줍니다.
 * 카테고리를 모르거나 그 카테고리 전용 목록이 없으면 일반 목록을 씁니다.
 * 항상 3개 이상을 돌려줍니다(빈 목록 금지).
 */
export function checklistFor(method: DisposalMethodKey, category?: AssetCategoryKey | null): string[] {
  const base = BASE_BY_METHOD[method];
  if (!base) return GENERIC_SELL_CHECKLIST;
  // 예전 이름('clothing')으로 저장된 기록도 새 목록을 쓰도록 바꿔 줍니다.
  const key = category === 'clothing' ? 'fashion' : category;
  const own = key ? base.byCategory[key] : undefined;
  const list = own && own.length >= 3 ? own : base.generic;
  return [...new Set(list)];
}

/** 이 카테고리만의 목록이 따로 있는지 (화면에서 "OO 전용" 표시에 사용) */
export function hasCategoryChecklist(method: DisposalMethodKey, category?: AssetCategoryKey | null): boolean {
  const base = BASE_BY_METHOD[method];
  const key = category === 'clothing' ? 'fashion' : category;
  if (!base || !key) return false;
  return Boolean(base.byCategory[key]);
}
