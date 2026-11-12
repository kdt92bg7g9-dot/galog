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
  /** 감가 방식. 비어 있거나 알 수 없는 값이면 정액(기존 동작)입니다. */
  depMethod?: DepMethod | string | null;
  /** 정률: 연 감가율(%) */
  depRate?: number | null;
  /** 직접 입력 시세(원)와 입력한 날(YYYY-MM-DD) */
  marketValue?: number | null;
  marketValueAt?: string | null;
};

/** 자산별 감가 방식: straight 정액 · rate 정률 · manual 직접 입력 시세 */
export type DepMethod = 'straight' | 'rate' | 'manual';
export const DEP_METHODS: DepMethod[] = ['straight', 'rate', 'manual'];
export const DEP_METHOD_LABEL: Record<DepMethod, string> = {
  straight: '정액',
  rate: '정률',
  manual: '직접 입력',
};
export const DEP_METHOD_HELP: Record<DepMethod, string> = {
  straight: '정액: 해마다 같은 금액씩 줍니다',
  rate: '정률: 해마다 같은 비율로 줍니다',
  manual: '직접 입력: 지금 시세를 내가 적습니다',
};

/** 알 수 없는 값·빈 값은 모두 정액으로 봅니다. (예전 자산·예전 백업 호환) */
export function normalizeDepMethod(v: unknown): DepMethod {
  return v === 'rate' || v === 'manual' ? v : 'straight';
}

/** 표(CSV·엑셀)에 적힌 감가 방식 글자를 읽습니다. 빈칸은 정액, 모르는 글자는 null. */
export function parseDepMethodText(value: string): DepMethod | null {
  const t = String(value ?? '').trim().toLowerCase().replace(/\s/g, '');
  if (t === '' || ['정액', '정액법', 'straight', 'straight_line'].includes(t)) return 'straight';
  if (['정률', '정률법', 'rate', 'declining'].includes(t)) return 'rate';
  if (['직접입력', '직접', '시세', '직접입력시세', 'manual'].includes(t)) return 'manual';
  return null;
}

/** 표에 적을 감가 방식 글자. 정액은 빈칸(예전 자산과 같은 모양)으로 둡니다. */
export function depMethodCellText(m: unknown): string {
  const method = normalizeDepMethod(m);
  return method === 'straight' ? '' : DEP_METHOD_LABEL[method];
}

/** 연 감가율(%) 글자를 읽습니다. 0 초과 100 미만만 받고, 아니면 null */
export function parseDepRateText(value: string): number | null {
  const raw = String(value ?? '').replace(/[%\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(raw)) return null;
  const n = Number(raw);
  return n > 0 && n < 100 ? n : null;
}

type DepFieldsSource = { depMethod?: unknown; depRate?: unknown; marketValue?: unknown; marketValueAt?: unknown };

/** 자산에서 감가 방식 관련 값만 꺼내 computeDepreciation 입력에 펼쳐 넣습니다. */
export function depMethodFields(a: DepFieldsSource): Pick<DepreciationInput, 'depMethod' | 'depRate' | 'marketValue' | 'marketValueAt'> {
  return {
    depMethod: a.depMethod as string | undefined,
    depRate: a.depRate as number | undefined,
    marketValue: a.marketValue as number | undefined,
    marketValueAt: a.marketValueAt as string | undefined,
  };
}

/** 저장할 자산에 감가 방식 값을 반영합니다. 정액이면 관련 필드를 모두 지워 기존 자산과 똑같은 모양을 유지합니다. */
export function applyDepMethod<T extends object>(
  target: T,
  f: { method: DepMethod; rate?: number | null; marketValue?: number | null; marketValueAt?: string | null } | null,
): T {
  const out = { ...target } as Record<string, unknown>;
  delete out.depMethod;
  delete out.depRate;
  delete out.marketValue;
  delete out.marketValueAt;
  if (f && f.method === 'rate') {
    out.depMethod = 'rate';
    if (typeof f.rate === 'number') out.depRate = f.rate;
  } else if (f && f.method === 'manual') {
    out.depMethod = 'manual';
    if (typeof f.marketValue === 'number') out.marketValue = f.marketValue;
    if (f.marketValueAt) out.marketValueAt = f.marketValueAt;
  }
  return out as T;
}

export type DepreciationErrorCode =
  | 'MISSING_PRICE'
  | 'INVALID_PRICE'
  | 'MISSING_PURCHASE_DATE'
  | 'INVALID_PURCHASE_DATE'
  | 'INVALID_REFERENCE_DATE'
  | 'MISSING_USEFUL_LIFE'
  | 'INVALID_USEFUL_LIFE'
  | 'RESIDUAL_NOT_NUMERIC'
  | 'RESIDUAL_EXCEEDS_PRICE'
  | 'MISSING_DEP_RATE'
  | 'INVALID_DEP_RATE'
  | 'MISSING_MARKET_VALUE'
  | 'INVALID_MARKET_VALUE'
  | 'MISSING_MARKET_DATE'
  | 'INVALID_MARKET_DATE';

export type DepreciationResult =
  | {
      ok: true;
      method: 'straight_line' | 'declining_balance' | 'manual_market';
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
      /** 정률일 때 연 감가율(%) */
      depRate?: number;
      /** 직접 입력 시세를 적은 날 */
      marketValueAt?: string;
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
  const depMethod = normalizeDepMethod(input.depMethod);
  if (depMethod !== 'straight') return computeAlternative(input, depMethod);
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
      message: '잔존가치가 구매 가격보다 큽니다. 두 값을 확인해 주시길 바랍니다.',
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

/** 정률·직접 입력 시세 계산. (정액 계산은 위 computeDepreciation 이 그대로 맡습니다.) */
function computeAlternative(input: DepreciationInput, method: 'rate' | 'manual'): DepreciationResult {
  const notes: string[] = [];
  if (input.purchasePrice === null || input.purchasePrice === undefined || Number.isNaN(Number(input.purchasePrice))) {
    return { ok: false, code: 'MISSING_PRICE', message: '구매 가격이 입력되지 않았습니다.' };
  }
  const purchasePrice = Number(input.purchasePrice);
  if (!Number.isFinite(purchasePrice) || purchasePrice <= 0) {
    return { ok: false, code: 'INVALID_PRICE', message: '구매 가격은 0보다 큰 숫자여야 합니다.' };
  }
  if (!input.purchaseDate) {
    return { ok: false, code: 'MISSING_PURCHASE_DATE', message: '구매일이 입력되지 않았습니다.' };
  }
  const purchase = parseDateStrict(input.purchaseDate);
  if (!purchase) {
    return { ok: false, code: 'INVALID_PURCHASE_DATE', message: '구매일 형식이 올바르지 않습니다. (예: 2026-01-31)' };
  }
  const asOfRaw = input.asOf ?? todayString();
  const asOf = parseDateStrict(asOfRaw);
  if (!asOf) {
    return { ok: false, code: 'INVALID_REFERENCE_DATE', message: '계산 기준일 형식이 올바르지 않습니다.' };
  }
  let clampedToPurchaseDate = false;
  let elapsedDays = daysBetween(purchase, asOf);
  if (elapsedDays < 0) {
    elapsedDays = 0;
    clampedToPurchaseDate = true;
    notes.push('기준일이 구매일보다 이릅니다. 경과일을 0일로 처리했습니다.');
  }
  const usefulLife = Number(input.usefulLifeYears);
  const usefulLifeYears = Number.isFinite(usefulLife) && usefulLife > 0 ? usefulLife : 0;
  const elapsedYears = Number((elapsedDays / 365).toFixed(2));

  if (method === 'rate') {
    const raw = input.depRate;
    if (raw === null || raw === undefined || Number.isNaN(Number(raw))) {
      return { ok: false, code: 'MISSING_DEP_RATE', message: '연 감가율(%)이 입력되지 않았습니다.' };
    }
    const ratePct = Number(raw);
    if (!Number.isFinite(ratePct) || ratePct <= 0 || ratePct >= 100) {
      return { ok: false, code: 'INVALID_DEP_RATE', message: '연 감가율은 0보다 크고 100보다 작은 숫자여야 합니다.' };
    }
    const rawResidual = input.residualValue ?? 0;
    const residualValue = Number(rawResidual);
    if (Number.isNaN(residualValue) || !Number.isFinite(residualValue) || residualValue < 0) {
      return { ok: false, code: 'RESIDUAL_NOT_NUMERIC', message: '잔존가치는 0 이상의 숫자여야 합니다.' };
    }
    if (residualValue > purchasePrice) {
      return { ok: false, code: 'RESIDUAL_EXCEEDS_PRICE', message: '잔존가치가 구매 가격보다 큽니다. 두 값을 확인해 주시길 바랍니다.' };
    }
    const keep = 1 - ratePct / 100;
    const rawValue = purchasePrice * Math.pow(keep, elapsedDays / 365);
    const clampedToResidual = rawValue < residualValue;
    const value = clampedToResidual ? residualValue : rawValue;
    const annual = clampedToResidual ? 0 : Math.min(value * (ratePct / 100), value - residualValue);
    const daily = annual / 365;
    notes.push('정률법 기준의 참고용 추정치이며, 회계·세무상 감가상각이나 실제 중고 거래가와 다릅니다.');
    return {
      ok: true,
      method: 'declining_balance',
      annualDepreciation: roundWon(annual),
      dailyDepreciation: roundWon(daily),
      elapsedDays,
      elapsedYears,
      accumulatedDepreciation: roundWon(purchasePrice - value),
      estimatedValue: roundWon(value),
      residualValue: roundWon(residualValue),
      purchasePrice: roundWon(purchasePrice),
      usefulLifeYears,
      purchaseDate: input.purchaseDate,
      asOf: asOfRaw,
      clampedToResidual,
      clampedToPurchaseDate,
      notes,
      depRate: ratePct,
    };
  }

  // 직접 입력 시세
  if (input.marketValue === null || input.marketValue === undefined || Number.isNaN(Number(input.marketValue))) {
    return { ok: false, code: 'MISSING_MARKET_VALUE', message: '직접 입력한 시세가 없습니다.' };
  }
  const marketValue = Number(input.marketValue);
  if (!Number.isFinite(marketValue) || marketValue < 0) {
    return { ok: false, code: 'INVALID_MARKET_VALUE', message: '시세는 0 이상의 숫자여야 합니다.' };
  }
  if (!input.marketValueAt) {
    return { ok: false, code: 'MISSING_MARKET_DATE', message: '시세를 적은 날짜가 없습니다.' };
  }
  const at = parseDateStrict(input.marketValueAt);
  if (!at) {
    return { ok: false, code: 'INVALID_MARKET_DATE', message: '시세를 적은 날짜 형식이 올바르지 않습니다. (예: 2026-01-31)' };
  }
  const span = Math.max(0, daysBetween(purchase, at));
  const sinceInput = daysBetween(at, asOf);
  let value = marketValue;
  let annual = 0;
  if (sinceInput < 0 && span > 0) {
    // 시세를 적은 날보다 앞선 날짜는 구매가에서 적은 시세까지 직선으로 이어서 봅니다.
    const ratio = Math.min(1, elapsedDays / span);
    value = purchasePrice + (marketValue - purchasePrice) * ratio;
    annual = Math.max(0, ((purchasePrice - marketValue) / span) * 365);
  }
  const accumulated = Math.max(0, purchasePrice - value);
  if (value > purchasePrice) notes.push('입력한 시세가 구매가보다 높아서 누적 감가는 0원으로 보여 드립니다.');
  notes.push(`${input.marketValueAt}에 직접 입력한 시세 기준의 참고용 값입니다. 이후 시세 변화는 반영되지 않고, 실제 거래가나 회계·세무상 가치와 다릅니다.`);
  return {
    ok: true,
    method: 'manual_market',
    annualDepreciation: roundWon(annual),
    dailyDepreciation: roundWon(annual / 365),
    elapsedDays,
    elapsedYears,
    accumulatedDepreciation: roundWon(accumulated),
    estimatedValue: roundWon(value),
    residualValue: 0,
    purchasePrice: roundWon(purchasePrice),
    usefulLifeYears,
    purchaseDate: input.purchaseDate,
    asOf: asOfRaw,
    clampedToResidual: false,
    clampedToPurchaseDate,
    notes,
    marketValueAt: input.marketValueAt,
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
  if (keys.size !== items.length) return { ok: false, message: '구성품 식별자가 중복됐습니다.' };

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
