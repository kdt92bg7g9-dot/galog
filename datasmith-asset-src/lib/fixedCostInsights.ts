// 고정비 화면의 작은 계산들 — 비중(%)과 최근 금액 변경.
//
// 지키는 것
//   - 전체가 0원이면 비중을 만들지 않습니다(0으로 나누기 금지).
//   - 금액 변경 기록이 없으면 '없음'으로 돌려줍니다(지어내지 않음).
import type { Asset } from './types';
import { latestEntry, previousEntry } from './amountHistory';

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
