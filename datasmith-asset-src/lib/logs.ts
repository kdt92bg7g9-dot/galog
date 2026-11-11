// 화면에서 난 오류를 이 기기에 짧게 남겨 둡니다.
// 서버가 없으므로 어디로도 보내지 않습니다. 사용자가 "오류 기록 복사"로 직접 전달할 수 있게만 합니다.
export type LogEntry = {
  at: string;
  kind: 'error' | 'info';
  message: string;
  where?: string;
};

import {currentScope} from './storage';
const key = () => `assetly.u.${currentScope()}.logs.v1`;
const MAX = 40;

const isBrowser = () => typeof window !== 'undefined';

export function loadLogs(): LogEntry[] {
  if (!isBrowser() || !currentScope()) return [];
  try {
    const raw = window.localStorage.getItem(key());
    if (!raw) return [];
    const list = JSON.parse(raw) as LogEntry[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function logEntry(entry: Omit<LogEntry, 'at'> & { at?: string }): void {
  if (!isBrowser() || !currentScope()) return;
  try {
    const next: LogEntry[] = [
      { at: entry.at ?? new Date().toISOString(), kind: entry.kind, message: entry.message.slice(0, 400), where: entry.where },
      ...loadLogs(),
    ].slice(0, MAX);
    window.localStorage.setItem(key(), JSON.stringify(next));
  } catch {
    // 기록 실패는 무시합니다. (본 기능을 막지 않음)
  }
}

export function clearLogs(): void {
  if (!isBrowser() || !currentScope()) return;
  try {
    window.localStorage.removeItem(key());
  } catch {
    // 무시
  }
}

export function logsAsText(): string {
  const list = loadLogs();
  if (list.length === 0) return '기록된 오류가 없습니다.';
  const head = `DATASMITH Asset 오류 기록 (${list.length}건)\n브라우저: ${isBrowser() ? navigator.userAgent : '-'}\n`;
  return (
    head +
    list
      .map((l) => `[${l.at}] ${l.kind.toUpperCase()} ${l.where ? `(${l.where}) ` : ''}${l.message}`)
      .join('\n')
  );
}
