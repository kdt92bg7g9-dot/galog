// =====================================================================
// 금액 내역(날짜별 누적) — 변동형 고정비의 월 납부액, 현금·투자자산의 잔액 변화를 날짜별로 쌓아 둡니다.
//
// 원칙
//  1) 값은 사용자가 입력한 것만 씁니다. 비어 있는 날·달을 지어내지 않습니다.
//  2) '가장 최근(날짜순)' 값이 지금 값입니다. 오늘 이후 날짜는 현재 값으로 쓰지 않습니다.
//  3) 같은 날짜에 다시 입력하면 그 날짜 값을 덮어씁니다.
//  4) 한 달에 여러 건이면 그 달의 마지막 날짜 값을 그 달의 값으로 봅니다.
// =====================================================================
import type { Asset } from './types';

export type HistoryEntry = { date: string; amount: number };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDateKey(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const m = DATE_RE.exec(v);
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

export function todayKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** 저장된 값에서 올바른 항목만 골라 냅니다(깨진 값·0원 이하는 버림). */
export function cleanHistory(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!isValidDateKey(k)) continue;
    const n = typeof v === 'number' ? v : Number(v);
    if (Number.isFinite(n) && n > 0) out[k] = Math.round(n);
  }
  return out;
}

/** 날짜 내림차순(최신이 먼저) */
export function historyEntries(asset: Pick<Asset, 'amountHistory'> | undefined | null): HistoryEntry[] {
  const h = cleanHistory(asset?.amountHistory);
  return Object.keys(h)
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .map((date) => ({ date, amount: h[date] }));
}

export function hasHistory(asset: Pick<Asset, 'amountHistory'> | undefined | null): boolean {
  return Object.keys(cleanHistory(asset?.amountHistory)).length > 0;
}

/** 가장 최근 내역 (오늘 이후 날짜는 제외). 없으면 null */
export function latestEntry(asset: Pick<Asset, 'amountHistory'> | undefined | null, now: Date = new Date()): HistoryEntry | null {
  const today = todayKey(now);
  return historyEntries(asset).find((e) => e.date <= today) ?? null;
}

/** 바로 직전 내역(가장 최근 다음) — 증감 계산용 */
export function previousEntry(asset: Pick<Asset, 'amountHistory'> | undefined | null, now: Date = new Date()): HistoryEntry | null {
  const today = todayKey(now);
  const list = historyEntries(asset).filter((e) => e.date <= today);
  return list[1] ?? null;
}

/** 특정 연·월(1~12)의 값: 그 달에 입력한 것 중 가장 늦은 날짜. 없으면 null */
export function monthEntry(asset: Pick<Asset, 'amountHistory'> | undefined | null, year: number, month1to12: number): HistoryEntry | null {
  const prefix = `${year}-${String(month1to12).padStart(2, '0')}-`;
  return historyEntries(asset).find((e) => e.date.startsWith(prefix)) ?? null;
}

/** 내역 하나를 넣거나(같은 날짜면 덮어씀) 새 객체로 돌려줍니다. 올바르지 않은 값이면 null */
export function withEntry(history: Record<string, number> | undefined, date: string, amount: number): Record<string, number> | null {
  if (!isValidDateKey(date)) return null;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { ...cleanHistory(history), [date]: Math.round(amount) };
}

export function withoutEntry(history: Record<string, number> | undefined, date: string): Record<string, number> {
  const h = { ...cleanHistory(history) };
  delete h[date];
  return h;
}
