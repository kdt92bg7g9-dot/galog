// =====================================================================
// 카테고리별 "화면에 무엇을 보여 줄지"를 한곳에서 정합니다.
//
// 왜 필요한가
//   자산(전자기기·가구)과 돈(현금·대출·구독)은 관리 방식이 다릅니다.
//   자산은 '얼마에 팔 수 있나(시세)'와 '보증·사용 시작일'이 중요하고,
//   돈은 '얼마가 남았나(잔액·남은 원금)'와 '매달 얼마 나가나'가 중요합니다.
//
// 원칙
//   1) 화면을 만들 때 if 문을 여기저기 흩뿌리지 않고 이 파일 하나만 봅니다.
//   2) 숨기는 것은 '보여 주지 않는 것'일 뿐, 저장된 값은 삭제하지 않습니다.
//      (카테고리를 바꿔도 이전에 적은 값은 그대로 남아 있습니다)
//   3) 이름은 금융·자산관리 앱에서 실제로 쓰는 말을 따릅니다.
//      - 대출: 금융기관 / 상품명 / 남은 원금
//      - 구독: 서비스 제공사 / 요금제
//      - 현금·예금: 금융기관 / 계좌 이름 / 잔액
//      - 투자자산: 증권사·거래소 / 종목·상품명 / 평가금액
// =====================================================================
import type { AssetCategoryKey } from './types';

export type CategoryProfile = {
  /** 이름 칸의 이름 (자산은 '자산 이름', 고정비는 '고정비 명목') */
  nameLabel: string;
  namePlaceholder: string;
  /** 큰 금액 칸의 이름 */
  priceLabel: string;
  pricePlaceholder: string;
  /** 큰 금액 칸 위의 작은 이름 (상세 화면 오른쪽 상단) */
  priceShort: string;
  /** 날짜 칸의 이름 */
  dateLabel: string;
  brandLabel: string;
  brandPlaceholder: string;
  modelLabel: string;
  modelPlaceholder: string;
  /** 구매처 칸의 이름. 빈 문자열이면 그 카테고리에서는 쓰지 않습니다. */
  vendorLabel: string;
  vendorPlaceholder: string;
  vendorHelp: string;
  /** 보증 종료일을 쓰는가 */
  showWarranty: boolean;
  /** 사용 시작일을 쓰는가 (일일 사용 비용 계산용 → 자산만) */
  showUseStart: boolean;
  /** 감가상각·1일 비용을 계산하는가 */
  showDepreciation: boolean;
  /** 중고 시세(플랫폼 검색)를 보여 주는가 */
  showMarket: boolean;
  /** 처분 8가지(판매·양도·기부…)를 보여 주는가 */
  showDisposal: boolean;
  showQuantity: boolean;
  showLocation: boolean;
};

/** 값을 입력하는 화면에서 쓰는 기본값 */
const GOODS: CategoryProfile = {
  nameLabel: '자산 이름',
  namePlaceholder: '예: 맥북 프로 14인치',
  priceLabel: '구매 가격 (원)',
  pricePlaceholder: '예: 1990000',
  priceShort: '구매가',
  dateLabel: '구매일',
  brandLabel: '브랜드',
  brandPlaceholder: '예: Apple',
  modelLabel: '모델명',
  modelPlaceholder: '예: M3 Pro',
  vendorLabel: '구매처',
  vendorPlaceholder: '예: ○○스토어, ○○몰',
  vendorHelp: '산 곳을 적어 두면 나중에 가격을 비교하기 쉽습니다.',
  showWarranty: false,
  showUseStart: true,
  showDepreciation: true,
  showMarket: true,
  showDisposal: true,
  showQuantity: true,
  showLocation: true,
};

const PROFILES: Record<AssetCategoryKey, CategoryProfile> = {
  electronics: { ...GOODS, showWarranty: true },
  appliance: { ...GOODS, showWarranty: true },
  furniture: { ...GOODS, showWarranty: true },
  fashion: { ...GOODS, showWarranty: true, modelPlaceholder: '예: 토트백 30', brandPlaceholder: '예: COACH' },
  stationery: { ...GOODS, showWarranty: false },
  other: { ...GOODS, showWarranty: false },

  // 예전 이름(호환용) — 새 이름과 같은 설정을 씁니다.
  clothing: { ...GOODS, showWarranty: true },

  // ── 돈: 시세·내보내기·보증·사용 시작일이 모두 해당 없음
  cash: {
    nameLabel: '통장 이름',
    namePlaceholder: '예: 생활비 통장',
    priceLabel: '잔액 (원)',
    pricePlaceholder: '예: 3000000',
    priceShort: '잔액',
    dateLabel: '잔액 확인일',
    brandLabel: '금융기관',
    brandPlaceholder: '예: 카카오뱅크',
    modelLabel: '계좌 이름',
    modelPlaceholder: '예: 생활비 통장',
    vendorLabel: '개설 기관',
    vendorPlaceholder: '예: 카카오뱅크 판교점',
    vendorHelp: '계좌를 만든 곳입니다. 비워 두어도 됩니다.',
    showWarranty: false,
    showUseStart: false,
    showDepreciation: false,
    showMarket: false,
    showDisposal: false,
    showQuantity: false,
    showLocation: false,
  },
  loan: {
    nameLabel: '대출 이름',
    namePlaceholder: '예: 전세자금대출',
    priceLabel: '받은 원금 (원)',
    pricePlaceholder: '예: 12000000',
    priceShort: '원금',
    dateLabel: '받은 날',
    brandLabel: '금융기관',
    brandPlaceholder: '예: 신한은행',
    modelLabel: '상품명',
    modelPlaceholder: '예: 전세자금대출',
    vendorLabel: '취급 지점',
    vendorPlaceholder: '예: 신한은행 판교점',
    vendorHelp: '대출을 진행한 곳입니다. 비워 두어도 됩니다.',
    showWarranty: false,
    showUseStart: false,
    showDepreciation: false,
    showMarket: false,
    showDisposal: false,
    showQuantity: false,
    showLocation: false,
  },
  fixedcost: {
    nameLabel: '고정비 명목',
    namePlaceholder: '예: 통신비, 전기세, 넷플릭스',
    priceLabel: '결제 금액 (원)',
    pricePlaceholder: '예: 17000',
    priceShort: '월 결제액',
    dateLabel: '결제 시작일',
    brandLabel: '결제처',
    brandPlaceholder: '예: SKT, 한국전력',
    modelLabel: '요금제·항목',
    modelPlaceholder: '예: 5G 요금제, 주거용',
    vendorLabel: '결제 수단',
    vendorPlaceholder: '예: 카드, 자동이체',
    vendorHelp: '어디서 빠져나가는지 적어 두면 정리하기 쉽습니다.',
    showWarranty: false,
    showUseStart: false,
    showDepreciation: false,
    showMarket: false,
    showDisposal: false,
    showQuantity: false,
    showLocation: false,
  },
  subscription: {
    nameLabel: '고정비 명목',
    namePlaceholder: '예: 통신비, 전기세, 넷플릭스',
    priceLabel: '결제 금액 (원)',
    pricePlaceholder: '예: 17000',
    priceShort: '월 결제액',
    dateLabel: '결제 시작일',
    brandLabel: '서비스 제공사',
    brandPlaceholder: '예: 넷플릭스',
    modelLabel: '요금제',
    modelPlaceholder: '예: 스탠다드',
    vendorLabel: '결제처',
    vendorPlaceholder: '예: 앱스토어, 구글플레이',
    vendorHelp: '실제로 결제가 빠져나가는 곳입니다.',
    showWarranty: false,
    showUseStart: false,
    showDepreciation: false,
    showMarket: false,
    showDisposal: false,
    showQuantity: false,
    showLocation: false,
  },
  investment: {
    nameLabel: '종목·상품명',
    namePlaceholder: '예: TIGER 미국S&P500',
    priceLabel: '평가금액 (원)',
    pricePlaceholder: '예: 5000000',
    priceShort: '평가금액',
    dateLabel: '매수일',
    brandLabel: '증권사·거래소',
    brandPlaceholder: '예: 미래에셋',
    modelLabel: '종목·상품명',
    modelPlaceholder: '예: TIGER 미국S&P500',
    vendorLabel: '거래 채널',
    vendorPlaceholder: '예: 미래에셋 M-STOCK',
    vendorHelp: '구매·판매처입니다. 비워 두어도 됩니다.',
    showWarranty: false,
    showUseStart: false,
    showDepreciation: false,
    showMarket: false,
    showDisposal: false,
    showQuantity: true,
    showLocation: false,
  },
};

export function categoryProfile(category: AssetCategoryKey | undefined): CategoryProfile {
  return PROFILES[(category ?? 'other') as AssetCategoryKey] ?? PROFILES.other;
}

/** 중고 시세(플랫폼 검색)를 보여 줄 카테고리인가 — 되팔 수 있는 자산만 */
export function showsMarket(category: AssetCategoryKey): boolean {
  return categoryProfile(category).showMarket;
}

/** 처분 8가지(판매·양도·기부…)를 보여 줄 카테고리인가 */
export function showsDisposal(category: AssetCategoryKey): boolean {
  return categoryProfile(category).showDisposal;
}

/** 돈(현금·예금·대출·구독·투자자산)인가 — 정리 방식이 다릅니다 */
export function isMoneyCategory(category: AssetCategoryKey): boolean {
  return !categoryProfile(category).showDisposal;
}

/** 매달 같은 금액이 지출 금액(고정비·대출)인가 */
export function isFixedCostCategory(category: AssetCategoryKey): boolean {
  return category === 'fixedcost' || category === 'subscription' || category === 'loan';
}

/** 감가상각을 계산하는 자산인가 */
export function showsDepreciation(category: AssetCategoryKey): boolean {
  return categoryProfile(category).showDepreciation;
}
