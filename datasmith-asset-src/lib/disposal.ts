import {parseDateStrict,todayString} from './depreciation';
// =====================================================================
// 처분(내보내기) 8가지 경로 + 돈의 흐름
// 중고 판매만 있던 구조를 일반화한 파일입니다.
// 원칙
//  1) 모든 경로는 같은 단계(stage) 흐름을 씁니다 → 화면을 8개 만들 필요 없음
//  2) 돈은 4방향으로 분리합니다: income(들어옴) / cost(나감) / deposit(보증금) / refund(환불)
//     → 보증금과 환불은 "수익"이 아닙니다. 여기 섞으면 숫자가 거짓말을 합니다.
//  3) 경로마다 필요한 금액 항목만 켭니다(moneyFields)
//  4) 예상 금액(incomeExpected)과 실제 금액(incomeActual)을 따로 받습니다
//  5) 자동으로 완료하지 않습니다. 사용자가 마지막에 직접 승인해야 합니다.
// =====================================================================
import type {
  Asset,
  DisposalCase,
  DisposalMethodKey,
  DisposalPickupMethod,
  DisposalProofType,
  DisposalReasonKey,
  DisposalRecipientType,
  DisposalStage,
  DisposalTransaction,
  DisposalTransferKind,
} from './types';

export type DisposalFamily = 'paid' | 'free' | 'institution' | 'reuse' | 'waste' | 'reverse';
export type DisposalOutcome = 'sold' | 'gifted' | 'donated' | 'traded_in' | 'returned' | 'disposed' | 'lent';

/** 돈 항목 키. 방향이 이름에 들어 있습니다. */
export type MoneyKey =
  | 'incomeActual'
  | 'incomeExpected'
  | 'costActual'
  | 'costExpected'
  | 'deposit'
  | 'refund';

export type MoneyField = {
  key: MoneyKey;
  label: string;
  help?: string;
  required: boolean;
  direction: 'in' | 'out' | 'held' | 'back';
};

export type DisposalMethodSpec = {
  key: DisposalMethodKey;
  label: string;
  short: string;
  emoji: string;
  family: DisposalFamily;
  familyLabel: string;
  oneLiner: string;
  moneyLabel: string;
  moneyFields: MoneyField[];
  recipientLabel: string;
  recipientType: DisposalRecipientType;
  channelExamples: string[];
  pickupOptions: { value: DisposalPickupMethod; label: string }[];
  proofOptions: { value: DisposalProofType; label: string }[];
  requires: {
    condition: boolean;
    recipient: boolean;
    document: boolean;
    pickup: boolean;
    listing: boolean;
    schedule: boolean;
    newAsset: boolean;
    transferKind: boolean;
  };
  outcome: DisposalOutcome;
  flow: DisposalStage[];
  checklist: string[];
  cautions: string[];
  taxNote?: string;
};

const PICKUP_BASE: { value: DisposalPickupMethod; label: string }[] = [
  { value: 'none', label: '해당 없음' },
  { value: 'direct', label: '직접 만나서 전달' },
  { value: 'delivery', label: '택배 발송' },
  { value: 'courier', label: '용달·퀵' },
  { value: 'visitor_dropoff', label: '방문 수거' },
  { value: 'store_visit', label: '매장 방문 반납' },
  { value: 'curbside', label: '집 앞 배출' },
];

const PROOF_BASE: { value: DisposalProofType; label: string }[] = [
  { value: 'none', label: '증빙 없음' },
  { value: 'receipt', label: '영수증·거래내역' },
  { value: 'photo', label: '사진' },
  { value: 'message', label: '메시지·인수 확인' },
];

const FLOW_FULL: DisposalStage[] = ['condition', 'terms', 'document', 'approve', 'complete'];

export const DISPOSAL_METHODS: Record<DisposalMethodKey, DisposalMethodSpec> = {
  sell: {
    key: 'sell',
    label: '중고 판매',
    short: '판매',
    emoji: '🏷️',
    family: 'paid',
    familyLabel: '유상 처분',
    oneLiner: '중고 거래 플랫폼이나 직거래로 돈을 받고 넘깁니다.',
    moneyLabel: '판매 금액이 들어오고, 배송비 같은 비용이 나갑니다.',
    moneyFields: [
      { key: 'incomeActual', label: '실제 받은 판매 금액', required: true, direction: 'in' },
      { key: 'incomeExpected', label: '처음 적었던 희망 가격 (선택)', help: '예상과 실제를 비교해 볼 수 있습니다.', required: false, direction: 'in' },
      { key: 'costActual', label: '판매에 든 비용 (배송비·수수료)', required: false, direction: 'out' },
    ],
    recipientLabel: '구매자',
    recipientType: 'individual',
    channelExamples: ['당근', '번개장터', '중고나라', '직거래', '기타'],
    pickupOptions: PICKUP_BASE,
    proofOptions: [...PROOF_BASE, { value: 'receipt', label: '정산 내역' }],
    requires: { condition: true, recipient: false, document: true, pickup: true, listing: true, schedule: false, newAsset: false, transferKind: false },
    outcome: 'sold',
    flow: FLOW_FULL,
    checklist: ['전원이 켜지고 정상 작동하는가', '화면·외관 흠집 상태', '배터리 상태', '구성품(충전기·케이스) 포함 여부', '수리 이력 여부', '초기화·개인정보 삭제 완료'],
    cautions: [
      '판매 글에는 확인하지 않은 상태를 사실처럼 쓰지 않습니다.',
      '게시와 거래는 사용자가 직접 합니다. DATASMITH Asset이 대신 올리지 않습니다.',
    ],
  },

  private_transfer: {
    key: 'private_transfer',
    label: '지인 양도',
    short: '양도',
    emoji: '🤲',
    family: 'free',
    familyLabel: '값 없이 양도 · 값 받고 양도',
    oneLiner: '가족·친구·지인에게 넘깁니다. 무상·유상 양도를 모두 지원합니다.',
    moneyLabel: '무상이면 돈이 없고, 유상이면 받은 금액을 기록합니다.',
    moneyFields: [],
    recipientLabel: '받는 사람',
    recipientType: 'friend_family',
    channelExamples: ['가족', '친구', '이웃', '당근 나눔', '회사 동료', '기타'],
    pickupOptions: PICKUP_BASE,
    proofOptions: [
      { value: 'none', label: '증빙 없음' },
      { value: 'message', label: '메시지·인수 확인' },
      { value: 'photo', label: '인계 사진' },
      { value: 'receipt', label: '계좌이체 내역' },
    ],
    requires: { condition: true, recipient: true, document: true, pickup: true, listing: false, schedule: false, newAsset: false, transferKind: true },
    outcome: 'gifted',
    flow: FLOW_FULL,
    checklist: ['전달 전 상태를 한 번 더 확인했는가', '개인정보(계정·사진) 삭제 완료', '구성품을 함께 전달했는가', '고장 난 부분을 상대에게 알렸는가'],
    cautions: [
      '고장·하자를 숨기고 거래하면 나중에 문제가 됩니다. 상태를 먼저 알려 주시길 바랍니다.',
      '유상 양도는 중고 판매와 세금·소비자 보호 적용이 다를 수 있습니다. 금액을 정확히 남겨 두시길 바랍니다.',
    ],
    taxNote: '무상으로 양도하는 경우에도 고가 물품이면 증여로 볼 수 있습니다. 유상 양도는 양도소득 여부를 따질 수 있습니다. 세금 판단은 세무 전문가 확인이 필요하며, DATASMITH Asset은 기록만 남깁니다.',
  },

  donation: {
    key: 'donation',
    label: '기부',
    short: '기부',
    emoji: '🎗️',
    family: 'institution',
    familyLabel: '기관·단체에 기부',
    oneLiner: '복지관·재단·단체 등 기관에 기부합니다.',
    moneyLabel: '돈은 받지 않습니다. 전달 비용이 들면 기록합니다.',
    moneyFields: [
      { key: 'costActual', label: '전달에 든 비용 (운송비 등)', required: false, direction: 'out' },
    ],
    recipientLabel: '기부 기관',
    recipientType: 'institution',
    channelExamples: ['지역 복지관', '아동복지단체', '재단', '학교', '교회·성당·사찰', '기타'],
    pickupOptions: PICKUP_BASE,
    proofOptions: [
      { value: 'donation_receipt', label: '기부금영수증' },
      { value: 'receipt', label: '인수증·확인서' },
      { value: 'photo', label: '사진' },
      { value: 'none', label: '증빙 없음' },
    ],
    requires: { condition: true, recipient: true, document: true, pickup: true, listing: false, schedule: false, newAsset: false, transferKind: false },
    outcome: 'donated',
    flow: FLOW_FULL,
    checklist: ['기관이 그 물품을 받는지 미리 확인했는가', '세탁·소독·청산 완료', '파손된 부분이 없는가', '기부금영수증 발급 가능 여부 확인'],
    cautions: ['기부금영수증은 기관마다 발급 조건이 다릅니다. 발급 여부를 먼저 확인해 주시길 바랍니다.'],
    taxNote: '기부금영수증은 연말정산에 쓰일 수 있지만, 요건과 한도는 해마다 달라집니다. 국세청 안내를 확인해 주시길 바랍니다.',
  },

  trade_in: {
    key: 'trade_in',
    label: '보상판매·교환',
    short: '보상판매',
    emoji: '🔁',
    family: 'paid',
    familyLabel: '새 자산과 바꾸기',
    oneLiner: '매장에 기존 제품을 반납하고 새 제품 값을 깎습니다.',
    moneyLabel: '보상 금액만큼 새 제품 값이 깎이고, 차액을 더 냅니다.',
    moneyFields: [
      { key: 'incomeActual', label: '보상(할인) 받은 금액', required: true, direction: 'in' },
      { key: 'incomeExpected', label: '처음 안내받은 예상 보상 금액 (선택)', required: false, direction: 'in' },
      { key: 'costActual', label: '추가로 낸 금액', help: '새 제품 가격에서 보상 금액을 뺀 차액입니다.', required: true, direction: 'out' },
    ],
    recipientLabel: '반납한 매장',
    recipientType: 'store',
    channelExamples: ['제조사 공식 매장', '통신사', '가전 매장', '온라인 보상판매', '기타'],
    pickupOptions: [
      { value: 'store_visit', label: '매장 방문 반납' },
      { value: 'courier', label: '택배 반납' },
      { value: 'visitor_dropoff', label: '방문 수거' },
      { value: 'none', label: '해당 없음' },
    ],
    proofOptions: [
      { value: 'trade_in_slip', label: '보상판매 전표' },
      { value: 'receipt', label: '새 제품 영수증' },
      { value: 'none', label: '증빙 없음' },
    ],
    requires: { condition: true, recipient: true, document: true, pickup: true, listing: false, schedule: false, newAsset: true, transferKind: false },
    outcome: 'traded_in',
    flow: FLOW_FULL,
    checklist: ['기존 제품 초기화 완료', '보상 금액 견적 확인', '새 제품 구매 내역 확인', '반납 후 기존 기기 접속 차단 확인'],
    cautions: [
      '보상 금액은 매장 견적에 따라 달라집니다. 견적서에 적힌 금액과 실제 적용 금액을 비교해 보시길 바랍니다.',
      '보상판매로 새로 구매한 자산은 자산으로 다시 등록해야 전체 자산이 맞습니다.',
    ],
  },

  lend: {
    key: 'lend',
    label: '대여·임대',
    short: '대여',
    emoji: '🤝',
    family: 'free',
    familyLabel: '빌려주기 (돌려받음)',
    oneLiner: '다른 사람에게 빌려 줍니다. 보유 자산은 그대로 남습니다.',
    moneyLabel: '대여료는 수익, 보증금은 반환 대상 금액(수익 제외)',
    moneyFields: [
      { key: 'incomeActual', label: '받은 대여료', required: false, direction: 'in' },
      { key: 'deposit', label: '받은 보증금 (나중에 돌려줌)', help: '보증금은 반환 대상이므로 수익에 포함되지 않습니다.', required: false, direction: 'held' },
      { key: 'incomeExpected', label: '약속한 대여료 (선택)', required: false, direction: 'in' },
      { key: 'costActual', label: '대여에 든 비용 (선택)', required: false, direction: 'out' },
    ],
    recipientLabel: '빌려 간 사람',
    recipientType: 'friend_family',
    channelExamples: ['가족', '친구', '동료', '이웃', '기타'],
    pickupOptions: PICKUP_BASE,
    proofOptions: [
      { value: 'message', label: '메시지·약속 확인' },
      { value: 'photo', label: '인계 사진' },
      { value: 'none', label: '증빙 없음' },
    ],
    requires: { condition: true, recipient: true, document: true, pickup: true, listing: false, schedule: true, newAsset: false, transferKind: false },
    outcome: 'lent',
    flow: FLOW_FULL,
    checklist: ['빌려줄 기간을 정했는가', '돌려받을 날짜를 기록했는가', '파손 시 책임 범위를 이야기했는가', '구성품 목록을 확인했는가'],
    cautions: [
      '대여는 처분이 아닙니다. 자산은 계속 내 것으로 남고 상태만 "대여 중"이 됩니다.',
      '보증금은 반환해야 하므로 대시보드에서 "반환 예정 금액"으로 따로 표시됩니다.',
    ],
  },

  recycle: {
    key: 'recycle',
    label: '재활용·수리 후 재사용',
    short: '재활용',
    emoji: '♻️',
    family: 'reuse',
    familyLabel: '고쳐 쓰거나 되살리기',
    oneLiner: '수리 후 사용 계속 쓰거나, 재활용 업체에 넘겨 자원을 되살립니다.',
    moneyLabel: '수리비가 나갑니다. 부품을 팔면 조금 들어옵니다.',
    moneyFields: [
      { key: 'costActual', label: '수리·처리 비용', help: '직접 수리했다면 0원으로 두시길 바랍니다.', required: true, direction: 'out' },
      { key: 'costExpected', label: '예상했던 수리비 (선택)', required: false, direction: 'out' },
      { key: 'incomeActual', label: '부품 판매 등으로 받은 금액 (선택)', required: false, direction: 'in' },
    ],
    recipientLabel: '수리점·재활용 업체',
    recipientType: 'store',
    channelExamples: ['수리점', '재활용 센터', '중고 부품상', '제조사 서비스센터', '기타'],
    pickupOptions: PICKUP_BASE,
    proofOptions: [
      { value: 'receipt', label: '수리·처리 영수증' },
      { value: 'photo', label: '사진' },
      { value: 'none', label: '증빙 없음' },
    ],
    requires: { condition: true, recipient: true, document: true, pickup: true, listing: false, schedule: false, newAsset: false, transferKind: false },
    outcome: 'disposed',
    flow: FLOW_FULL,
    checklist: ['수리비가 새 제품 가격보다 합리적인가', '부품을 구할 수 있는가', '수리 후 사용할 곳이 있는가', '수리점에 맡길지 직접 할지 정했는가'],
    cautions: [
      '"수리 후 사용"을 선택하면 자산은 팔지 않고 그대로 보유합니다.',
      '수리 이력은 자산 상세의 유지보수 기록에도 남기는 것이 좋습니다.',
    ],
  },

  discard: {
    key: 'discard',
    label: '폐기·대형폐기물',
    short: '폐기',
    emoji: '🗑️',
    family: 'waste',
    familyLabel: '버리기',
    oneLiner: '지자체 규칙에 따라 배출 신고하고 버립니다.',
    moneyLabel: '수수료가 나갑니다.',
    moneyFields: [
      { key: 'costActual', label: '폐기 수수료', help: '무상 수거라면 0원으로 두시길 바랍니다.', required: true, direction: 'out' },
      { key: 'costExpected', label: '예상했던 수수료 (선택)', required: false, direction: 'out' },
    ],
    recipientLabel: '배출 지자체·수거 업체',
    recipientType: 'waste_office',
    channelExamples: ['우리 동 주민센터', '대형폐기물 신고 사이트', '수거 업체', '기타'],
    pickupOptions: [
      { value: 'curbside', label: '집 앞 배출' },
      { value: 'visitor_dropoff', label: '방문 수거' },
      { value: 'store_visit', label: '주민센터 방문' },
      { value: 'none', label: '해당 없음' },
    ],
    proofOptions: [
      { value: 'waste_report', label: '대형폐기물 신고필증' },
      { value: 'receipt', label: '수수료 납부 영수증' },
      { value: 'photo', label: '배출 사진' },
      { value: 'none', label: '증빙 없음' },
    ],
    requires: { condition: true, recipient: true, document: true, pickup: true, listing: false, schedule: true, newAsset: false, transferKind: false },
    outcome: 'disposed',
    flow: FLOW_FULL,
    checklist: ['개인정보가 든 저장장치를 제거·초기화했는가', '지자체 배출 규칙을 확인했는가', '수수료를 납부했는가', '재활용 가능 부품을 먼저 분리했는가'],
    cautions: [
      '냉장고·에어컨 등은 폐가전 무상 방문수거를 먼저 확인하면 비용을 줄일 수 있습니다.',
      '저장장치(하드·SSD·SD카드)는 반드시 따로 처리해 주시길 바랍니다.',
    ],
  },

  return_refund: {
    key: 'return_refund',
    label: '반품·환불',
    short: '반품',
    emoji: '↩️',
    family: 'reverse',
    familyLabel: '산 것을 되돌리기',
    oneLiner: '구매처에 돌려보내고 결제 금액을 돌려받습니다.',
    moneyLabel: '환불금은 돌아온 돈(수익 아님), 반품 배송비는 지출한 금액',
    moneyFields: [
      { key: 'refund', label: '환불받은 금액', help: '구매를 취소하고 돌려받은 금액입니다. 판매 수익과 합산하지 않습니다.', required: true, direction: 'back' },
      { key: 'costActual', label: '반품 배송비', help: '무료 반품이면 0원으로 두시길 바랍니다.', required: true, direction: 'out' },
    ],
    recipientLabel: '구매처',
    recipientType: 'store',
    channelExamples: ['온라인 쇼핑몰', '오프라인 매장', '제조사', '기타'],
    pickupOptions: [
      { value: 'courier', label: '택배 반송' },
      { value: 'store_visit', label: '매장 방문 반품' },
      { value: 'visitor_dropoff', label: '방문 수거' },
      { value: 'none', label: '해당 없음' },
    ],
    proofOptions: [
      { value: 'return_receipt', label: '반품 접수증' },
      { value: 'receipt', label: '환불 영수증' },
      { value: 'none', label: '증빙 없음' },
    ],
    requires: { condition: true, recipient: true, document: true, pickup: true, listing: false, schedule: false, newAsset: false, transferKind: false },
    outcome: 'returned',
    flow: FLOW_FULL,
    checklist: ['반품 기한이 남아 있는가', '포장·구성품이 온전한가', '사용 흔적이 없는가', '환불 금액과 배송비를 확인했는가'],
    cautions: [
      '반품 기한과 조건은 판매처 정책에 따릅니다. DATASMITH Asset은 기한을 판단하지 않습니다.',
      '개봉·사용 흔적이 있으면 반품이 거절될 수 있습니다.',
    ],
  },
};

export const DISPOSAL_METHOD_ORDER: DisposalMethodKey[] = [
  'sell',
  'private_transfer',
  'donation',
  'trade_in',
  'lend',
  'recycle',
  'discard',
  'return_refund',
];

export const DISPOSAL_REASONS: { key: DisposalReasonKey; label: string }[] = [
  { key: 'upgrade', label: '더 좋은 것으로 바꾸려고' },
  { key: 'unused', label: '요즘 쓰지 않아서' },
  { key: 'moving', label: '이사·정리 때문에' },
  { key: 'declutter', label: '자산을 줄이려고' },
  { key: 'broken', label: '고장 나서' },
  { key: 'duplicate', label: '같은 자산이 여러 개라서' },
  { key: 'unwanted_gift', label: '선물받았는데 안 써서' },
  { key: 'return_window', label: '반품 기간이라서' },
  { key: 'other', label: '기타' },
];

export function getMethod(key: DisposalMethodKey): DisposalMethodSpec {
  return DISPOSAL_METHODS[key] ?? DISPOSAL_METHODS.sell;
}

// ---------------------------------------------------------------------
// 돈 항목: 방법 + 선택(무상/유상)에 따라 달라집니다.
// ---------------------------------------------------------------------
export function moneyFieldsFor(spec: DisposalMethodSpec, d: Pick<DisposalCase, 'transferKind'>): MoneyField[] {
  if (spec.key === 'private_transfer') {
    if (d.transferKind === 'paid') {
      return [
        { key: 'incomeActual', label: '받은 금액 (유상 양도)', required: true, direction: 'in' },
        { key: 'incomeExpected', label: '처음 생각한 금액 (선택)', required: false, direction: 'in' },
        { key: 'costActual', label: '양도에 든 비용 (선택)', required: false, direction: 'out' },
      ];
    }
    if (d.transferKind === 'free') {
      return [{ key: 'costActual', label: '전달에 든 비용 (선택)', required: false, direction: 'out' }];
    }
    return [];
  }
  return spec.moneyFields;
}

const num = (v: number | null | undefined): number => {
  if (v === null || v === undefined) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export type MoneyTotals = {
  income: number;
  cost: number;
  deposit: number;
  refund: number;
  /** income − cost (보증금·환불 제외) */
  net: number;
  /** 실제로 손에 남은 현금: income − cost + deposit + refund */
  cashOnHand: number;
};

export function moneyTotals(d: Pick<DisposalCase, 'money'>): MoneyTotals {
  const income = num(d.money?.incomeActual);
  const cost = num(d.money?.costActual);
  const deposit = num(d.money?.deposit);
  const refund = num(d.money?.refund);
  return {
    income,
    cost,
    deposit,
    refund,
    net: income - cost,
    cashOnHand: income - cost + deposit + refund,
  };
}

/** 예상 금액과 실제 금액의 차이 */
export function expectedVsActual(
  d: Pick<DisposalCase, 'money'>,
  direction: 'income' | 'cost',
): { expected?: number; actual?: number; diff?: number } | null {
  const expected = direction === 'income' ? d.money?.incomeExpected : d.money?.costExpected;
  const actual = direction === 'income' ? d.money?.incomeActual : d.money?.costActual;
  if (expected === undefined && actual === undefined) return null;
  const e = expected === undefined ? undefined : num(expected);
  const a = actual === undefined ? undefined : num(actual);
  return {
    expected: e,
    actual: a,
    diff: e !== undefined && a !== undefined ? a - e : undefined,
  };
}

// ---------------------------------------------------------------------
// 실현 손익: 구매가와 비교
// ---------------------------------------------------------------------
export type RealizedKind = 'gain' | 'loss' | 'break_even' | 'expense_only' | 'unknown';

export type RealizedOutcome = {
  kind: RealizedKind;
  amount: number; // + 이익 / − 손실 / − 비용
  label: string;
  explain: string;
};

/** 돈을 받고 내보내는 경로인지 (손익 계산 대상) */
export function isPaidPath(spec: DisposalMethodSpec, d: Pick<DisposalCase, 'transferKind'>): boolean {
  if (spec.key === 'sell' || spec.key === 'trade_in') return true;
  if (spec.key === 'private_transfer') return d.transferKind === 'paid';
  return false;
}

export function realizedOutcome(
  spec: DisposalMethodSpec,
  d: Pick<DisposalCase, 'money' | 'transferKind'>,
  purchasePrice?: number,
): RealizedOutcome {
  const t = moneyTotals(d);
  const hasPrice = typeof purchasePrice === 'number' && Number.isFinite(purchasePrice) && purchasePrice > 0;

  if (spec.key === 'return_refund') {
    const amount = t.refund - t.cost - num(purchasePrice);
    if (!hasPrice) {
      return { kind: 'unknown', amount: 0, label: '구매가 미입력', explain: '구매 가격이 없어 손실을 계산할 수 없습니다.' };
    }
    return {
      kind: amount < 0 ? 'loss' : amount > 0 ? 'gain' : 'break_even',
      amount,
      label: amount < 0 ? '환불 후 손실' : amount > 0 ? '환불 후 이익' : '손익 없음',
      explain: '환불받은 금액에서 반품 배송비와 구매가를 뺀 값입니다. 환불금 자체는 수익이 아닙니다.',
    };
  }

  if (isPaidPath(spec, d)) {
    if (!hasPrice) {
      return { kind: 'unknown', amount: 0, label: '구매가 미입력', explain: '구매 가격이 없어 이익·손실을 계산할 수 없습니다.' };
    }
    const amount = t.net - num(purchasePrice);
    return {
      kind: amount > 0 ? 'gain' : amount < 0 ? 'loss' : 'break_even',
      amount,
      label: amount > 0 ? '이익' : amount < 0 ? '손실' : '본전',
      explain:
        spec.key === 'trade_in'
          ? '(보상 금액 − 추가로 낸 금액)에서 구매가를 뺀 값입니다. 보상은 현금이 아니라 새 제품 값 할인입니다.'
          : '(받은 금액 − 나간 비용)에서 구매가를 뺀 값입니다.',
    };
  }

  // 돈을 받지 않는 경로: 이익·손실을 말하지 않고 "든 비용"만 기록
  if (t.cost > 0) {
    return {
      kind: 'expense_only',
      amount: -t.cost,
      label: '든 비용',
      explain: '돈을 받지 않고 내보냈으므로 판매 손익은 없습니다. 실제로 나간 비용만 기록합니다.',
    };
  }
  return {
    kind: 'expense_only',
    amount: 0,
    label: '비용 없음',
    explain: '돈을 받지도, 쓰지도 않고 내보냈습니다. 판매 손익은 없습니다.',
  };
}

// ---------------------------------------------------------------------
// 단계 이동
// ---------------------------------------------------------------------
export function stageLabel(spec: DisposalMethodSpec, stage: DisposalStage): string {
  switch (stage) {
    case 'draft':
      return '방법 선택';
    case 'condition':
      return '상태 확인';
    case 'terms':
      return '금액·인계 조건';
    case 'document':
      return spec.family === 'waste' ? '신고·증빙' : '증빙·서류';
    case 'approve':
      return '최종 확인';
    case 'complete':
      return '완료';
    default:
      return stage;
  }
}

export function flowOf(spec: DisposalMethodSpec): DisposalStage[] {
  return ['draft', ...spec.flow];
}

export function stepIndex(spec: DisposalMethodSpec, stage: DisposalStage): number {
  const idx = flowOf(spec).indexOf(stage);
  return idx < 0 ? 0 : idx;
}

export function progress(spec: DisposalMethodSpec, stage: DisposalStage): { current: number; total: number; percent: number } {
  const flow = flowOf(spec);
  const current = stepIndex(spec, stage) + 1;
  return { current, total: flow.length, percent: Math.round((current / flow.length) * 100) };
}

export function nextStage(spec: DisposalMethodSpec, stage: DisposalStage): DisposalStage {
  const flow = flowOf(spec);
  const idx = flow.indexOf(stage);
  if (idx < 0 || idx >= flow.length - 1) return flow[flow.length - 1];
  return flow[idx + 1];
}

export function prevStage(spec: DisposalMethodSpec, stage: DisposalStage): DisposalStage {
  const flow = flowOf(spec);
  const idx = flow.indexOf(stage);
  if (idx <= 0) return 'draft';
  return flow[idx - 1];
}

// ---------------------------------------------------------------------
// 필수 입력 검사
// ---------------------------------------------------------------------
export function missingForStage(spec: DisposalMethodSpec, d: DisposalCase): string[] {
  const missing: string[] = [];
  const order = stepIndex(spec, d.stage);
  if(d.recoveredAt){const date=parseDateStrict(d.recoveredAt);const today=parseDateStrict(todayString())!;if(!date)missing.push('대금 받은 날을 올바르게 입력해 주시길 바랍니다.');else if(date>today)missing.push('실제 대금 받은 날은 미래일 수 없습니다.');}

  if (spec.requires.condition && order >= stepIndex(spec, 'condition')) {
    if (d.conditionScore === undefined || d.conditionScore === null) {
      missing.push('상태 점수(1~10)를 선택해 주시길 바랍니다.');
    } else if (d.conditionScore < 1 || d.conditionScore > 10) {
      missing.push('상태 점수는 1에서 10 사이여야 합니다.');
    }
  }

  if (spec.requires.transferKind && order >= stepIndex(spec, 'terms') && !d.transferKind) {
    missing.push('무상 양도인지, 대금을 받는 유상 양도인지 선택해 주시길 바랍니다.');
  }

  if (order >= stepIndex(spec, 'terms')) {
    if (spec.requires.recipient && !d.recipientName?.trim()) {
      missing.push(`${spec.recipientLabel}을(를) 입력해 주시길 바랍니다.`);
    }

    for (const field of moneyFieldsFor(spec, d)) {
      const value = d.money?.[field.key];
      if (value !== undefined && value !== null && !Number.isFinite(Number(value))) {
        missing.push(`${field.label}이(가) 숫자가 아닙니다.`);
        continue;
      }
      if (value !== undefined && value !== null && Number(value) < 0) {
        missing.push(`${field.label}은(는) 0원보다 작을 수 없습니다.`);
        continue;
      }
      if (field.required && (value === undefined || value === null || value === ('' as unknown as number))) {
        missing.push(`${field.label}을(를) 입력해 주시길 바랍니다. (0원도 문제없습니다)`);
      }
    }

    if (spec.requires.schedule && !d.scheduledAt) missing.push('날짜를 정해 주시길 바랍니다.');
  }

  if (order >= stepIndex(spec, 'document')) {
    if (spec.requires.document && !d.proofType) missing.push('증빙 종류를 선택해 주시길 바랍니다. (없으면 "증빙 없음")');
  }

  return missing;
}

export function canComplete(spec: DisposalMethodSpec, d: DisposalCase): { ok: boolean; missing: string[] } {
  const missing = missingForStage(spec, { ...d, stage: 'approve' });
  if (!d.approvedByUser) missing.push('사용자 최종 승인이 필요합니다.');
  return { ok: missing.length === 0, missing };
}

/** 완료 시 자산 상태를 무엇으로 바꿀지 결정합니다. */
export function outcomeStatus(
  spec: DisposalMethodSpec,
  d: Pick<DisposalCase, 'keepInstead'>,
): 'sold' | 'gifted' | 'donated' | 'traded_in' | 'returned' | 'disposed' | 'lent' | 'in_use' {
  if (spec.key === 'recycle' && d.keepInstead) return 'in_use';
  return spec.outcome;
}

export function isCompleted(d: Pick<DisposalCase, 'stage' | 'completedAt'>): boolean {
  return d.stage === 'complete' && Boolean(d.completedAt);
}

// ---------------------------------------------------------------------
// 거래 기록 생성 — 완료 시 1건 생성
// ---------------------------------------------------------------------
export function buildTransaction(d: DisposalCase, asset: Asset | null, now?: string): DisposalTransaction {
  const spec = getMethod(d.method);
  const t = moneyTotals(d);
  const realized = realizedOutcome(spec, d, asset?.purchasePrice);
  return {
    id: `tx_${d.id}`,
    disposalId: d.id,
    assetId: d.assetId,
    workspaceId: d.workspaceId,
    method: d.method,
    transferKind: d.transferKind,
    occurredAt: now ?? d.completedAt ?? new Date().toISOString(),
    income: t.income,
    cost: t.cost,
    deposit: t.deposit,
    refund: t.refund,
    net: t.net,
    purchasePrice: asset?.purchasePrice,
    purchaseDate: asset?.purchaseDate,
    recoveredAt: d.recoveredAt,
    realizedAmount: realized.kind === 'unknown' ? undefined : realized.amount,
    realizedKind: realized.kind,
  };
}

// ---------------------------------------------------------------------
// 요약
// ---------------------------------------------------------------------
export type DisposalSummary = {
  total: number;
  inProgress: number;
  completed: number;
  byMethod: { key: DisposalMethodKey; label: string; emoji: string; count: number }[];
  proceeds: number;
  costs: number;
  net: number;
  depositsHeld: number;
  refunds: number;
  reuseCount: number;
  lentCount: number;
};

export function summarizeDisposals(list: DisposalCase[]): DisposalSummary {
  const done = list.filter(isCompleted);
  const byMethodMap = new Map<DisposalMethodKey, number>();
  for (const d of list) byMethodMap.set(d.method, (byMethodMap.get(d.method) ?? 0) + 1);

  const totals = done.reduce(
    (acc, d) => {
      const t = moneyTotals(d);
      return {
        income: acc.income + t.income,
        cost: acc.cost + t.cost,
        deposit: acc.deposit + t.deposit,
        refund: acc.refund + t.refund,
      };
    },
    { income: 0, cost: 0, deposit: 0, refund: 0 },
  );

  return {
    total: list.length,
    inProgress: list.filter((d) => !isCompleted(d)).length,
    completed: done.length,
    byMethod: DISPOSAL_METHOD_ORDER.filter((k) => byMethodMap.has(k)).map((k) => ({
      key: k,
      label: DISPOSAL_METHODS[k].label,
      emoji: DISPOSAL_METHODS[k].emoji,
      count: byMethodMap.get(k) ?? 0,
    })),
    proceeds: totals.income,
    costs: totals.cost,
    net: totals.income - totals.cost,
    depositsHeld: totals.deposit,
    refunds: totals.refund,
    reuseCount: done.filter((d) => ['private_transfer', 'donation', 'recycle'].includes(d.method)).length,
    lentCount: list.filter((d) => d.method === 'lend' && !isCompleted(d)).length,
  };
}

// ---------------------------------------------------------------------
// 판매·양도 글 초안: 확인하지 않은 내용은 "확인 필요"로 남깁니다.
// ---------------------------------------------------------------------
// 판매·양도 글 초안은 lib/listing.ts 에서 만듭니다.
export { buildListingDraft } from './listing';
export type { ListingInput } from './listing';

export type { DisposalTransferKind };
