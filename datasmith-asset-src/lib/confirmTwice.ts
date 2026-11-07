// 되돌릴 수 없는 삭제는 두 번 확인합니다. (대표님 지시: 한 번에 삭제되는 동작 금지)
export function confirmTwice(what: string): boolean {
  if (typeof window === 'undefined') return false;
  if (!window.confirm(`⚠ ${what}을(를) 삭제할까요?\n\n삭제하면 복원할 수 없습니다.`)) return false;
  return window.confirm(`정말 삭제할까요?\n\n${what}이(가) 영구 삭제되며 되돌릴 수 없습니다.`);
}
