// =====================================================================
// 자동 저장 표시 규칙 (화면과 따로 계산)
//
// 왜 파일을 나눴나
//   "언제 사라져야 하는지"를 화면 코드 안에 두면 검사하기 어렵습니다.
//   규칙만 따로 두고 자동 검사로 확인합니다.
// =====================================================================

export type SyncDisplayState = 'starting' | 'saving' | 'saved' | 'offline' | 'error' | 'conflict';

/** 좁은 화면(휴대폰)에 쓰는 짧은 말 */
export const SHORT_LABEL: Record<string, string> = {
  saved: '저장됨',
  saving: '저장 중',
  starting: '확인 중',
  offline: '연결 대기',
  error: '저장 못 함',
  conflict: '확인 필요.',
};

/** 저장이 끝난 안내는 이 시간 뒤 스스로 사라집니다. */
export const HIDE_SAVED_AFTER = 2200;

/** 사용자가 손을 봐야 하는 상태인가 */
export function isProblemState(state: string, pending: number, conflicts: number): boolean {
  return state === 'error' || state === 'offline' || conflicts > 0 || pending < 0;
}

/** 잠시 뒤 스스로 숨겨도 되는 상태인가 (완전히 저장이 끝난 때만) */
export function shouldAutoHide(state: string, pending: number, conflicts: number): boolean {
  return state === 'saved' && pending === 0 && conflicts === 0;
}

/** 알약에 보여 줄 말 */
export function labelFor(state: string): string {
  return SHORT_LABEL[state] ?? '저장';
}
