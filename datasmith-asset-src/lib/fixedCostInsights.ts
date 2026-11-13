// 고정비 화면의 작은 계산들 — 비중(%)과 최근 금액 변경.
//
// 지키는 것
//   - 전체가 0원이면 비중을 만들지 않습니다(0으로 나누기 금지).
//   - 금액 변경 기록이 없으면 '없음'으로 돌려줍니다(지어내지 않음).
import type { Asset } from './types';
import { historyEntries, latestEntry, previousEntry, todayKey } from './amountHistory';

/** 한 항목이 전체의 이 비율을 넘으면 '높음'으로 알립니다. */
export const HIGH_SHARE_RATIO = 0.3;

/** 항목 금액 ÷ 전체 금액 → 반올림한 퍼센트 (계산 불가면 0) */
export function sharePercent(monthly: number, total: number): number {
  if (!(total > 0) || !(monthly > 0)) return 0;
  return Math.round((monthly / total) * 100);
}

/** 이 항목이 '고정비가 높습니다' 안내를 받아야 하는가 */
export function isHighShare(monthly: number, total: number): boolean {
  if (!(total > 0) || !(monthly > 0)) return false;
  return monthly / total >= HIGH_SHARE_RATIO;
}

/** 최근 금액 변경 한 건 (없으면 null) */
export function lastCostChange(asset: Asset | undefined): { up: boolean; diff: number; at: string } | null {
  // 변동형(날짜별 내역): 가장 최근 값과 바로 직전 값을 비교합니다.
  if (asset && asset.amountVariability === 'variable') {
    const cur = latestEntry(asset);
    const prev = previousEntry(asset);
    if (cur && prev) {
      const d = cur.amount - prev.amount;
      return d === 0 ? null : { up: d > 0, diff: Math.abs(d), at: cur.date };
    }
  }
  const log = asset?.costHistory;
  if (!Array.isArray(log) || log.length === 0) return null;
  const last = log[log.length - 1];
  const diff = Number(last.to) - Number(last.from);
  if (!Number.isFinite(diff) || diff === 0) return null;
  return { up: diff > 0, diff: Math.abs(diff), at: last.at };
}

/**
 * 매월 변동 항목(관리비·수도 요금 등)의 흐름 — 지난번보다 늘었는지·줄었는지, 최근 평균과 견줘 어떤지.
 *   - 내역이 2개 미만이면 null (지어내지 않음).
 *   - 평균은 이번 값을 뺀 직전 최대 6번의 평균입니다.
 */
export type VariableTrend = {
  cur: number; curDate: string; prev: number; prevDate: string;
  diff: number; pct: number | null;
  avg: number | null; avgCount: number; avgPct: number | null;
};
export function variableTrend(asset: Pick<Asset, 'amountHistory' | 'amountVariability'> | undefined | null, now: Date = new Date()): VariableTrend | null {
  if (!asset || asset.amountVariability !== 'variable') return null;
  const today = todayKey(now);
  const list = historyEntries(asset).filter((e) => e.date <= today);
  if (list.length < 2) return null;
  const [cur, prev] = list;
  const before = list.slice(1, 7);
  const avg = before.length >= 3 ? Math.round(before.reduce((a, e) => a + e.amount, 0) / before.length) : null;
  return {
    cur: cur.amount, curDate: cur.date, prev: prev.amount, prevDate: prev.date,
    diff: cur.amount - prev.amount,
    pct: prev.amount > 0 ? Math.round(((cur.amount - prev.amount) / prev.amount) * 100) : null,
    avg, avgCount: before.length,
    avgPct: avg && avg > 0 ? Math.round(((cur.amount - avg) / avg) * 100) : null,
  };
}

/** 여러 항목을 모아: 지난번보다 늘어난 항목 수·줄어든 항목 수·증감 합계 */
export function variableTrendSummary(assets: (Asset | undefined)[], now: Date = new Date()): { up: number; down: number; net: number } {
  let up = 0, down = 0, net = 0;
  for (const a of assets) {
    const t = variableTrend(a, now);
    if (!t || t.diff === 0) continue;
    if (t.diff > 0) up++; else down++;
    net += t.diff;
  }
  return { up, down, net };
}
