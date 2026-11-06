// 완료된 처분 기록을 고치는 규칙
// 돈이 바뀌면 장부(거래 기록)도 다시 계산해야 하고, 누가 언제 무엇을 고쳤는지 남겨야 합니다.
import type { DisposalCase, DisposalEdit } from './types';
import { DISPOSAL_METHODS } from './disposal';

const FIELD_LABEL: Record<string, string> = {
  method: '방법',
  stage: '단계',
  reason: '내보내는 이유',
  reasonNote: '이유 메모',
  transferKind: '무상·유상',
  recipientName: '상대방',
  channel: '경로',
  pickupMethod: '인계 방법',
  scheduledAt: '날짜',
  recoveredAt: '대금 받은 날',
  proofType: '증빙 종류',
  proofNote: '증빙 메모',
  conditionScore: '상태 점수',
  conditionNotes: '상태 설명',
  listingDraft: '판매 글',
  purchaseChannel: '구매 채널',
  ownerStage: '구매 차수',
  includes: '구성품',
  place: '거래 장소',
  tradeMethod: '거래 방식',
  deliveryNote: '택배 조건',
  keepInstead: '계속 보유',
  newAssetId: '새 자산',
  memo: '메모',
};

const MONEY_LABEL: Record<string, string> = {
  incomeActual: '받은 금액',
  incomeExpected: '예상 받은 금액',
  costActual: '나간 비용',
  costExpected: '예상 비용',
  deposit: '보증금',
  refund: '환불금',
};

function norm(v: unknown): string {
  if (v === undefined || v === null || v === '') return '';
  return String(v);
}

/** 두 기록을 비교해 "무엇이 바뀌었는지" 한국어 목록으로 돌려줍니다. */
export function diffDisposal(before: DisposalCase, after: DisposalCase): string[] {
  const changed: string[] = [];

  for (const key of Object.keys(FIELD_LABEL)) {
    const k = key as keyof DisposalCase;
    if (norm(before[k]) !== norm(after[k])) {
      if (key === 'method') {
        const b = DISPOSAL_METHODS[before.method]?.label ?? before.method;
        const a = DISPOSAL_METHODS[after.method]?.label ?? after.method;
        changed.push(`방법: ${b} → ${a}`);
      } else {
        changed.push(FIELD_LABEL[key]);
      }
    }
  }

  const beforeMoney = before.money ?? {};
  const afterMoney = after.money ?? {};
  const moneyKeys = new Set([...Object.keys(beforeMoney), ...Object.keys(afterMoney)]);
  for (const key of moneyKeys) {
    const b = (beforeMoney as Record<string, number | undefined>)[key];
    const a = (afterMoney as Record<string, number | undefined>)[key];
    if ((b ?? null) !== (a ?? null)) {
      changed.push(`금액 · ${MONEY_LABEL[key] ?? key}`);
    }
  }

  // 중복 제거 (순서 유지)
  return Array.from(new Set(changed));
}

/**
 * 수정 내용을 적용한 새 기록을 만듭니다.
 * - 수정 이력은 최근 30건까지만 남깁니다(저장 공간 보호).
 * - 바뀐 내용이 없으면 이력을 남기지 않습니다.
 */
export function applyEdit(
  before: DisposalCase,
  after: DisposalCase,
  by: string,
  now: string,
): { record: DisposalCase; changes: string[] } {
  const changes = diffDisposal(before, after);
  const record: DisposalCase = { ...after, updatedAt: now };

  if (changes.length === 0) return { record, changes };

  const entry: DisposalEdit = { at: now, by, changes };
  const history = [...(before.editHistory ?? []), entry].slice(-30);
  return {
    record: { ...record, editHistory: history, editedAt: now, editCount: (before.editCount ?? 0) + 1 },
    changes,
  };
}

export function wasEdited(d: Pick<DisposalCase, 'editCount' | 'editedAt'>): boolean {
  return Boolean(d.editCount && d.editCount > 0);
}
