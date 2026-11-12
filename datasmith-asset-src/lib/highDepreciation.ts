// 감가가 많이 진행된 자산 찾기 — Saver Mode 의 '처분을 검토해 보시길 바랍니다' 목록.
//
// 계산 근거
//   누적 감가상각 = 구매가 − 추정 현재 가치 (lib/depreciation.ts 가 계산한 값 그대로)
//   비율 = 누적 감가상각 ÷ 구매가
//   구매가가 없거나 계산할 수 없는 자산은 목록에서 뺍니다(0으로 채우지 않음).
//
// 조건
//   - 지금 가지고 있는 자산만 (판매·기부 등 이미 끝난 상태 제외)
//   - 감가상각 대상 카테고리만 (현금·예금·대출·고정비 제외)
//   - 비율 50% 이상, 큰 순서로 최대 3건
import type { Asset } from './types';
import { computeDepreciation, depMethodFields } from './depreciation';
import { NON_DEPRECIATING_CATEGORIES } from './categories';
import { isDoneStatus } from './assetOrder';

/** 이 비율을 넘으면 '처분을 검토해 보시길 바랍니다'로 알립니다. */
export const NUDGE_RATIO = 0.5;
/** 한 번에 보여 줄 최대 건수 */
export const NUDGE_LIMIT = 3;

export type HighDepreciationRow = { asset: Asset; accumulated: number; ratio: number };

export function highDepreciationAssets(assets: Asset[], limit = NUDGE_LIMIT): HighDepreciationRow[] {
  const rows: HighDepreciationRow[] = [];
  for (const a of assets) {
    if (isDoneStatus(a.status)) continue;
    if (NON_DEPRECIATING_CATEGORIES.includes(a.category)) continue;
    const price = Number(a.purchasePrice ?? 0);
    if (!(price > 0)) continue;
    const dep = computeDepreciation({
      purchasePrice: price,
      purchaseDate: a.purchaseDate ?? null,
      usefulLifeYears: a.usefulLifeYears ?? null,
      residualValue: a.residualValue ?? 0,
      ...depMethodFields(a),
    });
    if (!dep.ok) continue;
    const accumulated = dep.accumulatedDepreciation;
    if (!(accumulated > 0)) continue;
    const ratio = accumulated / price;
    if (ratio < NUDGE_RATIO) continue;
    rows.push({ asset: a, accumulated, ratio });
  }
  rows.sort((x, y) => y.ratio - x.ratio || y.accumulated - x.accumulated);
  return rows.slice(0, limit);
}
