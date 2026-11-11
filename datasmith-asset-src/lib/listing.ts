// 판매·양도 글 자동 작성 도우미
// 원칙: 사용자가 실제로 입력한 값만 글에 씁니다. 확인하지 않은 값은 "확인 필요"로 남깁니다.
import { formatKrw } from './format';
import type { DisposalTradeMethod } from './types';

export const TRADE_METHODS: { key: DisposalTradeMethod; label: string; short: string }[] = [
  { key: 'direct', label: '직거래만', short: '직거래' },
  { key: 'delivery', label: '택배만', short: '택배' },
  { key: 'both', label: '직거래 · 택배 모두', short: '직거래 · 택배' },
];

/** 몇 번째 구매자인지 — 중고 거래에서 가장 먼저 묻는 정보입니다. */
export const OWNER_STAGES = [...Array.from({length:10}, (_,i)=>`${i+1}차`), '모름'];

/** 택배 거래 시 기본으로 넣는 조건 문구입니다. 그대로 두지 말고 자기 상황에 맞게 고치라고 안내합니다. */
export const DEFAULT_DELIVERY_NOTE =
  '단순 변심은 노리턴·노클레임 조건으로 거래 전에 협의합니다. 설명과 다른 하자·오배송은 별도로 해결하며, 관련 법령에 따른 권리를 배제하지 않습니다.';

export type ListingInput = {
  name: string;
  brand?: string;
  model?: string;
  purchaseDate?: string;
  /** 구매 채널 (쿠팡, 당근, 오프라인 매장 등) */
  purchaseChannel?: string;
  /** 내 구매 순서 */
  ownerStage?: string;
  conditionScore?: number;
  conditionNotes?: string;
  /** 구성품 */
  includes?: string;
  price?: number;
  isFree?: boolean;
  /** 거래 장소 */
  place?: string;
  /** 거래 방식 */
  trade?: DisposalTradeMethod;
  /** 택배 조건 문구 (직접 수정 가능) */
  deliveryNote?: string;
  /** 제품 설명·특이사항 */
  description?: string;
};

function tradeLabel(key: DisposalTradeMethod | undefined): string {
  const found = TRADE_METHODS.find((t) => t.key === key);
  return found ? found.short : '직거래';
}

/**
 * 판매(또는 나눔) 글을 만듭니다.
 * 값이 없는 항목은 줄 자체를 넣지 않습니다. (빈 "판매 채널:" 같은 줄이 남지 않게)
 * 단, 구매자는 반드시 알아야 하는 상태·구성품·가격은 "확인 필요"로 남겨 채우도록 만듭니다.
 */
export function buildListingDraft(input: ListingInput): string {
  const lines: string[] = [];
  const name = (input.name ?? '').trim();
  lines.push(`[${input.isFree ? '나눔' : '판매'}] ${name || '이름 미입력'}`);

  if (input.brand?.trim() || input.model?.trim()) {
    lines.push(`브랜드/모델: ${[input.brand?.trim(), input.model?.trim()].filter(Boolean).join(' ')}`);
  }
  if (input.purchaseDate?.trim()) lines.push(`구매 시기: ${input.purchaseDate.trim()}`);

  const channel = [input.purchaseChannel?.trim(), input.ownerStage?.trim()].filter(Boolean).join(' · ');
  if (channel) lines.push(`구매 채널: ${channel}`);

  lines.push(`상태: ${input.conditionScore ? `${input.conditionScore}/10` : '확인 필요'}`);
  lines.push(`상태 설명: ${input.conditionNotes?.trim() || '확인 필요'}`);

  lines.push(`구성품: ${input.includes?.trim() || '확인 필요'}`);

  if (input.isFree) {
    lines.push('가격: 무료 나눔');
  } else {
    lines.push(`가격: ${input.price ? formatKrw(input.price) : '확인 필요'}`);
  }

  if (input.place?.trim()) lines.push(`거래 장소: ${input.place.trim()}`);
  lines.push(`거래 방식: ${tradeLabel(input.trade)}`);

  if (input.trade === 'delivery' || input.trade === 'both') {
    lines.push(input.deliveryNote?.trim() || DEFAULT_DELIVERY_NOTE);
  }

  if (input.description?.trim()) {
    lines.push('');
    lines.push(input.description.trim());
  }

  // v2.1.7: 글 끝에 붙던 안내 문구는 사용자 요청으로 넣지 않습니다.
  return lines.join('\n').trimEnd();
}

/** 초안에서 "확인 필요"가 남은 항목 수 — 다 채우기 전에 게시하지 않도록 알려 줍니다. */
export function draftGaps(text: string | undefined): number {
  if (!text) return 0;
  return (text.match(/확인 필요/g) ?? []).length;
}

/** 글자 수 (중고 거래 앱의 글자 제한을 넘는지 확인용) */
export function draftLength(text: string | undefined): number {
  return text ? text.length : 0;
}
