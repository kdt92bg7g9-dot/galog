// LIVFOLIO 공통 타입 정의
// 이 파일은 "데이터가 어떤 모양인지"를 정해 두는 설계도입니다.

// 개인 사용자 기준으로 정리했습니다. 공간 종류는 'personal' 하나입니다.
export type WorkspaceType = 'personal';

export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';

export type Workspace = {
  id: string;
  type: WorkspaceType;
  name: string;
  legalName?: string;
  businessNumber?: string;
  createdAt: string;
};

export type WorkspaceMember = {
  id: string;
  workspaceId: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  joinedAt: string;
};

export type InvitationStatus =
  | 'draft'
  | 'queued'
  | 'sent'
  | 'failed'
  | 'pending_accept'
  | 'accepted'
  | 'expired'
  | 'revoked';

export type Invitation = {
  id: string;
  workspaceId: string;
  email: string;
  role: WorkspaceRole;
  status: InvitationStatus;
  token: string;
  createdAt: string;
  expiresAt: string;
  lastError?: string;
};

export type AssetStatus =
  | 'in_use'
  | 'used_up' // 반복 구매로 교체되어 다 쓴 물건 — 기록은 교체 내역에 남겨요
  | 'closed' // 대출 상환 완료 · 구독 종료 · 투자 매도 등으로 정리됨
  | 'stored'
  | 'repairing'
  | 'lent'
  | 'selling'
  | 'sold'
  | 'gifted'
  | 'traded_in'
  | 'returned'
  | 'donated'
  | 'disposed'
  | 'lost'
  | 'other';

export type AssetCategoryKey =
  | 'electronics'
  | 'fashion' // 패션잡화 (옷·가방·신발·잡화)
  | 'clothing' // 예전 이름 — 읽을 때 'fashion'으로 바뀌어요
  | 'appliance'
  | 'furniture'
  | 'cash'
  | 'investment'
  | 'fixedcost' // 고정비 (구독·통신비·전기세·보험료처럼 매달 지출 금액)
  | 'subscription' // 예전 이름 — 읽을 때 'fixedcost'로 바뀌어요
  | 'loan' // 대출 (갚아야 하는 돈)
  | 'stationery'
  | 'other';

/** 구독 결제 주기 */
export type BillingCycle = 'monthly' | 'quarterly' | 'yearly' | 'weekly';

/** 대출 상환 방식 */
export type LoanRepaymentKey = 'equal_payment' | 'equal_principal' | 'interest_only';

/** 현금·예금 종류 */
export type CashKind = 'checking' | 'savings' | 'deposit' | 'cash';

export type Asset = {
  id: string;
  workspaceId: string;
  name: string;
  category: AssetCategoryKey;
  subCategory?: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  photoUrl?: string;
  purchaseDate?: string; // YYYY-MM-DD
  purchaseDateUnknown?: boolean;
  /** 고정비 금액 방식 — 'same': 매월 동일(정액형), 'variable': 매월 변동(변동형 고정비) */
  amountVariability?: 'same' | 'variable' | 'yearly';
  /** 매년 변동일 때 연도별 결제 금액(원). 키는 'YYYY'. 서버에는 기존 monthly_amounts(JSON)에 'y_mode'·'yYYYY' 키로 함께 저장(DB 구조 변경 없음) */
  yearlyAmounts?: Record<string, number>;
  /** 매월 변동일 때 1~12월 실제 금액(원). 키는 '01'~'12', 미입력 달은 키 없음 */
  monthlyAmounts?: Record<string, number>; // 구매 일자 모름 — 날짜 기준 계산(감가상각 등)에서 제외
  /** 날짜별 금액 내역(원). 키는 'YYYY-MM-DD'. 변동형 고정비는 날짜순 가장 최근 값이 월 고정비, 현금·투자자산은 가장 최근 값이 잔액입니다. 서버에는 기존 monthly_amounts(JSON)에 'hYYYY-MM-DD' 키로 함께 저장(DB 구조 변경 없음) */
  amountHistory?: Record<string, number>;
  purchasePrice?: number; // 원 단위
  purchaseVendor?: string;
  warrantyEndDate?: string;
  useStartDate?: string;
  quantity: number;
  location?: string;
  assigneeEmail?: string;
  status: AssetStatus;
  description?: string;
  memo?: string;
  usefulLifeYears?: number;
  residualValue?: number;
  /** 감가 방식 — 'rate' 정률 · 'manual' 직접 입력 시세. 비어 있으면 정액(기존 동작) */
  depMethod?: 'rate' | 'manual';
  /** 정률: 연 감가율(%) */
  depRate?: number;
  /** 직접 입력 시세(원)와 입력한 날(YYYY-MM-DD) */
  marketValue?: number;
  marketValueAt?: string;

  // --- 고정비 (category: 'fixedcost') ---
  /** 결제 주기. 비어 있으면 매월로 봅니다. */
  billingCycle?: BillingCycle;
  /** 매달 결제일 (1~31). 선택 입력 */
  billingDay?: number;

  // --- 대출 (category: 'loan') · 이자 있는 예금 ---
  /** 연 이율(%). 대출·예금에서 씁니다. 0도 정상 값입니다. */
  annualRate?: number;
  /** 대출 상환 기간(개월) */
  loanTermMonths?: number;
  /** 고정비(렌탈·구독·할부형) 약정(계약) 기간 개월 수 — 월 고정비 × 개월 수 = 총 부담액 */
  contractMonths?: number;
  /** 대출 상환 방식. 비어 있으면 원리금균등 */
  loanRepayment?: LoanRepaymentKey;

  // --- 현금·예금 (category: 'cash') ---
  cashKind?: CashKind;

  // --- 정리(종료) 기록: 대출 · 구독 · 투자 ---
  /** 대출의 남은 원금. 적지 않으면 purchasePrice(처음 원금)와 같은 것으로 봅니다. */
  remainingPrincipal?: number;
  /** 정리한 날 (YYYY-MM-DD 형식의 ISO) */
  closedAt?: string;
  /** 어떤 방법으로 정리했는지 */
  closedMethod?: 'loan_payoff' | 'loan_partial' | 'sub_end' | 'cash_buy' | 'cash_invest' | 'cash_loan_pay' | 'inv_sell';
  /** 정리 기록 (최근 것부터 쌓입니더) */
  closeLog?: { at: string; method: NonNullable<Asset['closedMethod']>; amount?: number; note?: string }[];
  /** 투자자산을 팔았을 때 실제로 받은 금액 */
  saleProceeds?: number;

  /** 즐겨찾기 — 홈 화면 상단쪽에 따로 모아 보여 줍니다. 예전 기록에는 없으므로 선택 입력입니다. */
  favorite?: boolean;

  // --- 반복 구매 (자주 사는 물건의 교체 기록을 한 묶음으로) ---
  /** 반복 구매 묶음 식별자. 같은 물건의 구매 기록이 이 값을 함께 가집니다. 예전 기록에는 없습니다. */
  repeatGroupKey?: string;
  /** 교체 주기 (개월). 비어 있으면 주기를 정하지 않은 것입니다. */
  repeatCycleMonths?: number;
  /** 묶음 안에서 몇 번째 구매인지 (1부터). 예전 기록에는 없습니다. */
  repeatIndex?: number;

  /**
   * 고정비·대출 금액을 올리거나 내린 기록 (최근 것부터 쌓입니다).
   * 금액이 바뀔 때마다 한 줄씩 남고, 홈 고정비 목록에 ↑/↓ 로 표시합니다.
   * 예전 기록에는 없으므로 선택 입력입니다.
   */
  costHistory?: { at: string; from: number; to: number }[];

  isPackage: boolean;
  parentAssetId?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
};

export type PriceBasis =
  | 'asking_price' // 판매자가 제시한 가격
  | 'confirmed_deal' // 실제 거래가 확인된 가격
  | 'estimated' // 예상 판매 가격
  | 'reference' // 참고용 추정
  | 'internal_depreciation'; // LIVFOLIO 내부 감가상각 추정

export type MarketSample = {
  id: string;
  assetId: string;
  basis: PriceBasis;
  price: number;
  sourceLabel: string;
  sourceUrl?: string;
  collectedAt: string;
  conditionNote?: string;
  excluded?: boolean;
  excludeReason?: string;
};

export type ConditionReport = {
  id: string;
  assetId: string;
  score: number; // 0~10
  answers: { key: string; label: string; value: boolean | string | null }[];
  notes?: string;
  createdAt: string;
  confirmedByUser: boolean;
};

// ---------------------------------------------------------------------
// 처분(내보내기) — 중고 판매만이 아니라 8가지 경로를 하나의 구조로 관리합니다.
// ---------------------------------------------------------------------
export type DisposalMethodKey =
  | 'sell' // 중고 판매
  | 'private_transfer' // 지인 양도·나눔 (무상 / 유상)
  | 'donation' // 기부
  | 'trade_in' // 보상판매·교환
  | 'lend' // 대여·임대 (돌려받음)
  | 'recycle' // 재활용·수리 후 재사용
  | 'discard' // 폐기·대형폐기물
  | 'return_refund'; // 반품·환불

export type EvidencePhoto = {
  id: string;
  disposalId: string;
  assetId: string;
  fileName: string;
  mime: string;
  /** 압축 후 크기(byte) */
  bytes: number;
  /** 고르기 전 원본 크기(byte) */
  originalBytes?: number;
  width: number;
  height: number;
  /** 사진 내용 지문(SHA-256, 16진수 64자) */
  sha256: string;
  capturedAt: string;
};

export type DisposalEdit = {
  at: string;
  by: string;
  changes: string[];
};

export type DisposalStage = 'draft' | 'condition' | 'terms' | 'document' | 'approve' | 'complete';

export type DisposalReasonKey =
  | 'upgrade'
  | 'unused'
  | 'moving'
  | 'declutter'
  | 'broken'
  | 'duplicate'
  | 'unwanted_gift'
  | 'return_window'
  | 'other';

export type DisposalRecipientType =
  | 'individual'
  | 'friend_family'
  | 'platform'
  | 'store'
  | 'institution'
  | 'collector'
  | 'waste_office'
  | 'unknown';

export type DisposalProofType =
  | 'none'
  | 'receipt'
  | 'donation_receipt'
  | 'waste_report'
  | 'trade_in_slip'
  | 'return_receipt'
  | 'photo'
  | 'message';

export type DisposalPickupMethod =
  | 'none'
  | 'direct'
  | 'delivery'
  | 'courier'
  | 'visitor_dropoff'
  | 'store_visit'
  | 'curbside';

/** 무상 나눔인지, 돈을 받는 유상 양도인지 */
export type DisposalTransferKind = 'free' | 'paid';

/**
 * 돈의 흐름을 4방향으로 분리합니다.
 *  income  : 거래로 들어온 돈 (판매가, 대여료, 보상 금액)
 *  cost    : 거래로 지출한 금액 (배송비, 수수료, 수리비, 반품 배송비)
 *  deposit : 받았지만 돌려줘야 하는 돈 (보증금) — 수익이 아님
 *  refund  : 구매를 취소하고 돌려받은 금액 — 수익이 아니라 구매 원복
 */
export type DisposalMoney = {
  incomeActual?: number;
  incomeExpected?: number;
  costActual?: number;
  costExpected?: number;
  deposit?: number;
  refund?: number;
};

/** 판매·양도 글에서 고르는 거래 방식 */
export type DisposalTradeMethod = 'direct' | 'delivery' | 'both';

export type DisposalCase = {
  id: string;
  assetId: string;
  workspaceId: string;
  method: DisposalMethodKey;
  stage: DisposalStage;
  reason?: DisposalReasonKey;
  reasonNote?: string;

  /** private_transfer 전용: 무상 / 유상 */
  transferKind?: DisposalTransferKind;

  /** 금액: 방향별로 분리 기록 */
  money?: DisposalMoney;

  // 상대방
  recipientName?: string;
  recipientType?: DisposalRecipientType;
  channel?: string;

  // 인계 방식
  pickupMethod?: DisposalPickupMethod;
  scheduledAt?: string;
  /** 실제 대금 회수일, 사용자가 확인한 YYYY-MM-DD */
  recoveredAt?: string;

  // 증빙
  proofType?: DisposalProofType;
  proofNote?: string;

  // 상태 확인
  conditionScore?: number;
  conditionNotes?: string;

  // 판매·양도 글 초안
  listingDraft?: string;

  // 판매 글 작성 정보 (사용자가 직접 입력)
  purchaseChannel?: string; // 구매 채널 (쿠팡, 당근, 매장 등)
  ownerStage?: string; // 내 구매 순서
  includes?: string; // 구성품
  place?: string; // 거래 장소
  tradeMethod?: DisposalTradeMethod; // 거래 방식
  deliveryNote?: string; // 택배 조건 문구 (직접 수정)

  // 재활용에서 "수리 후 사용"을 고른 경우
  keepInstead?: boolean;

  // 보상판매로 새로 구매한 자산
  newAssetId?: string;

  // 승인과 완료
  approvedByUser: boolean;
  approvedAt?: string;
  completedAt?: string;

  memo?: string;

  /** 완료 후 수정 이력 (최근 30건) */
  editHistory?: DisposalEdit[];
  editedAt?: string;
  editCount?: number;

  createdAt: string;
  updatedAt: string;
};

/**
 * 처분이 끝나면 남는 "거래 기록".
 * 처분 기록(DisposalCase)은 진행 과정이고, 이 기록은 돈의 결과입니다.
 * 대시보드·손익 계산은 이 기록만 봅니다.
 */
export type DisposalTransaction = {
  id: string;
  disposalId: string;
  assetId: string;
  workspaceId: string;
  method: DisposalMethodKey;
  transferKind?: DisposalTransferKind;
  occurredAt: string;
  purchaseDate?: string;
  recoveredAt?: string;

  income: number;
  cost: number;
  deposit: number;
  refund: number;

  /** income − cost (보증금·환불은 제외) */
  net: number;

  /** 구매 가격 (손익 계산 기준) */
  purchasePrice?: number;
  /** 구매가 대비 실현 손익: + 이익 / − 손실 */
  realizedAmount?: number;
  realizedKind: 'gain' | 'loss' | 'break_even' | 'expense_only' | 'unknown';
};

export type XpEntry = {
  id: string;
  workspaceId: string;
  reason: string;
  amount: number;
  idempotencyKey: string;
  createdAt: string;
};

export type LifestyleModeKey =
  | 'light'
  | 'minimalist'
  | 'smart_consumer'
  | 'maximizer'
  | 'saver'
  | 'collector'
  | 'long_life'
  | 'life_curator'
  | 'resell_master'
  | 'eco_life'
  | 'business_owner';

export type LifestylePreference = {
  primaryMode: LifestyleModeKey;
  secondaryModes: LifestyleModeKey[];
  notificationsEnabled: boolean;
  updatedAt: string;
};
