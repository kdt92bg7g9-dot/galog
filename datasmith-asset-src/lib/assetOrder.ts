// 목록 정렬 규칙 — "지금 쓰는 자산"을 먼저, "이미 내보낸 자산"은 최하단로.
//
// 왜 필요한가
//   판매 완료·기부 완료처럼 이미 처분이 끝난 자산이 목록 중간에 섞여 있으면
//   지금 내가 가진 것이 무엇인지 한눈에 보기 어렵습니다.
//   그래서 끝난 항목은 순서를 최하단로 내리고, 글자도 연한 회색으로 낮춥니다.
//
// 원칙
//   - 순서만 바꿉니다. 항목을 지우거나 숨기지 않고, 합계 금액도 바꾸지 않습니다.
//   - 같은 무리 안에서는 원래 순서를 그대로 지킵니다(안정 정렬).
import type { AssetStatus } from './types';
import { NOT_HELD_STATUSES } from './categories';

/** 이미 처분이 끝나 '보유 중'으로 세지 않는 상태인가 */
export function isDoneStatus(status: AssetStatus | string | undefined | null): boolean {
  return NOT_HELD_STATUSES.includes(status as AssetStatus);
}

/** 지금 가진 것을 먼저, 끝난 것을 뒤로. 같은 무리 안에서는 원래 순서 유지. */
export function sortByHeldFirst<T extends { status: AssetStatus | string }>(list: T[]): T[] {
  const alive: T[] = [];
  const done: T[] = [];
  for (const item of Array.isArray(list) ? list : []) {
    if (isDoneStatus(item.status)) done.push(item);
    else alive.push(item);
  }
  return [...alive, ...done];
}

/** 카드에 입히는 글자 색 — 끝난 항목은 연한 회색으로 낮춥니다. */
export function toneForCard(done: boolean) {
  return {
    dot: done ? '#C3C9D2' : null,
    accentBar: done ? '#D7DCE3' : null,
    status: done ? 'text-slate-400' : 'text-slate-500',
    name: done ? 'text-slate-400' : 'text-slate-900',
    meta: done ? 'text-slate-300' : 'text-slate-500',
    amountMain: done ? 'text-slate-400' : 'text-slate-900',
    amountSub: done ? 'text-slate-300' : 'text-slate-400',
    label: done ? 'text-slate-400' : 'text-slate-500',
  };
}
