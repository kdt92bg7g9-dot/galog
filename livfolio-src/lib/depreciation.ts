// 감가상각 "참고용 추정" 계산
// 중요: 이 값은 회계·세무상 감가상각도, 실제 중고 시세도 아닙니다.
// 8-4 규칙(잔존가치 > 구매가, 내용연수 0/음수, 잘못된 날짜, 윤년, 기준일 역전,
// 잔존가치 하한, 일일 추정치 제공, 실제 시장가와 구분)을 모두 코드로 처리합니다.

export type DepreciationInput = {
  purchasePrice: number | null | undefined;
  purchaseDate: string | null | undefined; // YYYY-MM-DD
  usefulLifeYears: number | null | undefined;
  residualValue?: number | null;
  asOf?: string | null; // 계산 기준일 YYYY-MM-DD
};

export type DepreciationErrorCode =
  | 'MISSING_PRICE'
  | 'INVALID_PRICE'
  | 'MISSING_PURCHASE_DATE'
  | 'INVALID_PURCHASE_DATE'
  | 'INVALID_REFERENCE_DATE'
  | 'MISSING_USEFUL_LIFE'
  | 'INVALID_USEFUL_LIFE'
  | 'RESIDUAL_NOT_NUMERIC'
  | 'RESIDUAL_EXCEEDS_PRICE';

export type DepreciationResult =
  | {
      ok: true;
      method: 'straight_line';
      annualDepreciation: number;
      dailyDepreciation: number;
      elapsedDays: number;
      elapsedYears: number;
      accumulatedDepreciation: number;
      estimatedValue: number;
      residualValue: number;
      purchasePrice: number;
      usefulLifeYears: number;
      purchaseDate: string;
      asOf: string;
      clampedToResidual: boolean;
      clampedToPurchaseDate: boolean;
      notes: string[];
    }
  | { ok: false; code: DepreciationErrorCode; message: string };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** YYYY-MM-DD 형식이면서 실제로 존재하는 날짜인지 확인합니다. (2026-02-30 같은 값 차단) */
export function parseDateStrict(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = DATE_RE.exec(value.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return d;
}

/** 두 날짜 사이의 일수 (윤년 자동 반영: 2024-02-28 → 2024-03-01 은 2일) */
export function daysBetween(from: Date, to: Date): number {
  const MS = 24 * 60 * 60 * 1000;
  return Math.round((to.getTime() - from.getTime()) / MS);
}

export function todayString(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const roundWon = (n: number) => Math.round(n);

export function computeDepreciation(input: DepreciationInput): DepreciationResult {
  const notes: string[] = [];

  // 1) 구매 가격
  if (input.purchasePrice === null || input.purchasePrice === undefined || Number.isNaN(Number(input.purchasePrice))) {
    return { ok: false, code: 'MISSING_PRICE', message: '구매 가격이 입력되지 않았습니다.' };
  }
  const purchasePrice = Number(input.purchasePrice);
  if (!Number.isFinite(purchasePrice) || purchasePrice <= 0) {
    return { ok: false, code: 'INVALID_PRICE', message: '구매 가격은 0보다 큰 숫자여야 합니다.' };
  }

  // 2) 잔존가치 (없으면 0으로 처리)
  const rawResidual = input.residualValue ?? 0;
  if (rawResidual === null || rawResidual === undefined || Number.isNaN(Number(rawResidual))) {
    return { ok: false, code: 'RESIDUAL_NOT_NUMERIC', message: '잔존가치가 숫자가 아닙니다.' };
  }
  const residualValue = Number(rawResidual);
  if (!Number.isFinite(residualValue) || residualValue < 0) {
    return { ok: false, code: 'RESIDUAL_NOT_NUMERIC', message: '잔존가치는 0 이상의 숫자여야 합니다.' };
  }
  if (residualValue > purchasePrice) {
    return {
      ok: false,
      code: 'RESIDUAL_EXCEEDS_PRICE',
      message: '잔존가치가 구매 가격보다 큽니다. 두 값을 확인하십시오.',
    };
  }

  // 3) 내용연수
  if (input.usefulLifeYears === null || input.usefulLifeYears === undefined) {
    return { ok: false, code: 'MISSING_USEFUL_LIFE', message: '예상 내용연수(몇 년 사용할지)가 입력되지 않았습니다.' };
  }
  const usefulLifeYears = Number(input.usefulLifeYears);
  if (!Number.isFinite(usefulLifeYears) || usefulLifeYears <= 0) {
    return { ok: false, code: 'INVALID_USEFUL_LIFE', message: '내용연수는 0보다 커야 계산할 수 있습니다.' };
  }

  // 4) 구매일
  if (!input.purchaseDate) {
    return { ok: false, code: 'MISSING_PURCHASE_DATE', message: '구매일이 입력되지 않았습니다.' };
  }
  const purchase = parseDateStrict(input.purchaseDate);
  if (!purchase) {
    return { ok: false, code: 'INVALID_PURCHASE_DATE', message: '구매일 형식이 올바르지 않습니다. (예: 2026-01-31)' };
  }

  // 5) 기준일
  const asOfRaw = input.asOf ?? todayString();
  const asOf = parseDateStrict(asOfRaw);
  if (!asOf) {
    return { ok: false, code: 'INVALID_REFERENCE_DATE', message: '계산 기준일 형식이 올바르지 않습니다.' };
  }

  // 6) 기준일이 구매일보다 이르면 경과일 0으로 처리 (음수 감가상각 금지)
  let clampedToPurchaseDate = false;
  let elapsedDays = daysBetween(purchase, asOf);
  if (elapsedDays < 0) {
    elapsedDays = 0;
    clampedToPurchaseDate = true;
    notes.push('기준일이 구매일보다 이릅니다. 경과일을 0일로 처리했습니다.');
  }

  const annualDepreciation = (purchasePrice - residualValue) / usefulLifeYears;
  const dailyDepreciation = annualDepreciation / 365;
  const rawAccumulated = dailyDepreciation * elapsedDays;
  const maxAccumulated = purchasePrice - residualValue;
  const clampedToResidual = rawAccumulated > maxAccumulated;
  const accumulatedDepreciation = clampedToResidual ? maxAccumulated : rawAccumulated;
  const estimatedValue = Math.max(residualValue, purchasePrice - accumulatedDepreciation);

  notes.push('정액법 기준의 참관용 추정치이며, 회계·세무상 감가상각이나 실제 중고 거래가와 다릅니다.');

  return {
    ok: true,
    method: 'straight_line',
    annualDepreciation: roundWon(annualDepreciation),
    dailyDepreciation: roundWon(dailyDepreciation),
    elapsedDays,
    elapsedYears: Number((elapsedDays / 365).toFixed(2)),
    accumulatedDepreciation: roundWon(accumulatedDepreciation),
    estimatedValue: roundWon(estimatedValue),
    residualValue: roundWon(residualValue),
    purchasePrice: roundWon(purchasePrice),
    usefulLifeYears,
    purchaseDate: input.purchaseDate,
    asOf: asOfRaw,
    clampedToResidual,
    clampedToPurchaseDate,
    notes,
  };
}

// ---------------------------------------------------------------
// 패키지 금액 배분 (6-4)
// 구성품 배분 금액의 합계는 반드시 패키지 전체 금액과 같아야 합니다.
// 반올림 차액은 "가장 큰 나머지"를 가진 구성품에 더해 정확히 맞춥니다.
// ---------------------------------------------------------------
export type AllocationItem = { key: string; weight: number };

export type AllocationResult =
  | { ok: true; allocations: { key: string; amount: number }[]; total: number; remainderAppliedTo: string | null }
  | { ok: false; message: string };

export function allocatePackagePrice(total: number, items: AllocationItem[]): AllocationResult {
  if (!Number.isFinite(total) || total < 0) return { ok: false, message: '패키지 전체 금액이 올바르지 않습니다.' };
  if (items.length === 0) return { ok: false, message: '구성품이 없습니다.' };
  const weightSum = items.reduce((s, i) => s + (Number.isFinite(i.weight) && i.weight > 0 ? i.weight : 0), 0);
  if (weightSum <= 0) return { ok: false, message: '구성품의 상대 가치 합계가 0입니다.' };
  const keys = new Set(items.map((i) => i.key));
  if (keys.size !== items.length) return { ok: false, message: '구성품 식별자가 중복되었습니다.' };

  const rows = items.map((i) => {
    const weight = Number.isFinite(i.weight) && i.weight > 0 ? i.weight : 0;
    const exact = (total * weight) / weightSum;
    const floor = Math.floor(exact);
    return { key: i.key, amount: floor, remainder: exact - floor };
  });

  let sum = rows.reduce((s, r) => s + r.amount, 0);
  let remainderAppliedTo: string | null = null;
  let diff = Math.round(total) - sum;
  const ordered = [...rows].sort((a, b) => b.remainder - a.remainder);
  let idx = 0;
  while (diff > 0) {
    const target = ordered[idx % ordered.length];
    target.amount += 1;
    if (remainderAppliedTo === null) remainderAppliedTo = target.key;
    diff -= 1;
    idx += 1;
  }
  // 이론상 발생하지 않지만, 음수 차액도 안전하게 처리
  idx = 0;
  while (diff < 0) {
    const target = ordered[idx % ordered.length];
    if (target.amount > 0) {
      target.amount -= 1;
      diff += 1;
    }
    idx += 1;
    if (idx > ordered.length * 1000) break;
  }

  sum = rows.reduce((s, r) => s + r.amount, 0);
  return {
    ok: true,
    allocations: rows.map((r) => ({ key: r.key, amount: r.amount })),
    total: sum,
    remainderAppliedTo,
  };
}
