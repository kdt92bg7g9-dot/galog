// =====================================================================
// 고정비(구독 · 대출) 계산
//
// 목적: "매달 지출 금액이 얼마인지"를 한곳에서 보여 줍니다.
// 원칙
//  1) 사용자가 입력한 값만 씁니다. 비어 있는 값을 지어내지 않습니다.
//  2) 계산식을 화면에 짧게 밝힙니다(원리금균등 = 매달 같은 금액).
//  3) 구독(내가 내는 결제액)과 대출(갚아야 하는 돈)은 성격이 달라 따로 합산합니다.
//  4) 이자율 0%도 정상 입력으로 받습니다.
// =====================================================================
import type { Asset, BillingCycle, LoanRepaymentKey } from './types';
import { NOT_HELD_STATUSES } from './categories';
import { hasHistory, latestEntry, monthEntry } from './amountHistory';

export const BILLING_CYCLES: { key: BillingCycle; label: string; perYear: number }[] = [
  { key: 'monthly', label: '매월', perYear: 12 },
  { key: 'quarterly', label: '3개월마다.', perYear: 4 },
  { key: 'yearly', label: '매년', perYear: 1 },
  { key: 'weekly', label: '매주', perYear: 52 },
];

export const DEFAULT_BILLING_CYCLE: BillingCycle = 'monthly';

export function billingLabel(cycle: BillingCycle | undefined): string {
  return (BILLING_CYCLES.find((c) => c.key === (cycle ?? DEFAULT_BILLING_CYCLE)) ?? BILLING_CYCLES[0]).label;
}

/** 결제 금액을 "월 기준"으로 바꿉니다. (매년 결제 → 12로 나눔) */
export function monthlyAmountForCycle(amount: number, cycle: BillingCycle | undefined): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const c = BILLING_CYCLES.find((x) => x.key === (cycle ?? DEFAULT_BILLING_CYCLE)) ?? BILLING_CYCLES[0];
  return Math.round((amount * c.perYear) / 12);
}

export const LOAN_REPAYMENTS: { key: LoanRepaymentKey; label: string; help: string }[] = [
  { key: 'equal_payment', label: '원리금균등', help: '매달 같은 금액을 냅니다. 가장 흔합니다.' },
  { key: 'equal_principal', label: '원금균등', help: '매달 원금을 같게 나눠 냅니다. 처음에 많이 내고 점점 줄어듭니다.' },
  { key: 'interest_only', label: '이자만 내고 만기 상환', help: '매달 이자만 내다가 마지막에 원금을 한 번에 갚습니다.' },
];

export const DEFAULT_LOAN_REPAYMENT: LoanRepaymentKey = 'equal_payment';

export function loanRepaymentLabel(method: LoanRepaymentKey | undefined): string {
  return (LOAN_REPAYMENTS.find((m) => m.key === (method ?? DEFAULT_LOAN_REPAYMENT)) ?? LOAN_REPAYMENTS[0]).label;
}

export type LoanPlan =
  | {
      ok: true;
      method: LoanRepaymentKey;
      /** 매달 내는 금액(원금균등은 첫 달 금액) */
      monthlyPayment: number;
      firstPayment: number;
      lastPayment: number;
      totalInterest: number;
      totalPayment: number;
    }
  | { ok: false; message: string };

/**
 * 대출 상환 계획
 *  원리금균등: 매달 = P × i ÷ (1 − (1+i)^−n)     (i = 연이율 ÷ 12 ÷ 100)
 *  원금균등  : 첫 달 = P ÷ n + P × i, 마지막 달 = P ÷ n + (P ÷ n) × i
 *  만기일시  : 매달 = P × i, 마지막 달 = P × i + P
 */
export function loanPlan(input: {
  principal?: number | null;
  annualRate?: number | null;
  months?: number | null;
  method?: LoanRepaymentKey;
}): LoanPlan {
  const principal = Number(input.principal ?? 0);
  const rate = Number(input.annualRate ?? 0);
  const months = Math.round(Number(input.months ?? 0));
  const method = input.method ?? DEFAULT_LOAN_REPAYMENT;

  if (!Number.isFinite(principal) || principal <= 0) return { ok: false, message: '받은 원금을 입력해 주시길 바랍니다.' };
  if (!Number.isFinite(rate) || rate < 0) return { ok: false, message: '연 이율은 0 이상의 숫자로 입력해 주시길 바랍니다.' };
  if (!Number.isFinite(months) || months < 1) return { ok: false, message: '상환 기간을 1개월 이상으로 입력해 주시길 바랍니다.' };

  const i = rate / 100 / 12;

  if (method === 'equal_principal') {
    const principalPart = principal / months;
    const first = principalPart + principal * i;
    const last = principalPart + principalPart * i;
    const totalInterest = (principal * i * (months + 1)) / 2;
    return {
      ok: true,
      method,
      monthlyPayment: Math.round(first),
      firstPayment: Math.round(first),
      lastPayment: Math.round(last),
      totalInterest: Math.round(totalInterest),
      totalPayment: Math.round(principal + totalInterest),
    };
  }

  if (method === 'interest_only') {
    const monthlyInterest = principal * i;
    return {
      ok: true,
      method,
      monthlyPayment: Math.round(monthlyInterest),
      firstPayment: Math.round(monthlyInterest),
      lastPayment: Math.round(monthlyInterest + principal),
      totalInterest: Math.round(monthlyInterest * months),
      totalPayment: Math.round(principal + monthlyInterest * months),
    };
  }

  const monthly = i === 0 ? principal / months : (principal * i) / (1 - Math.pow(1 + i, -months));
  const totalPayment = monthly * months;
  return {
    ok: true,
    method: 'equal_payment',
    monthlyPayment: Math.round(monthly),
    firstPayment: Math.round(monthly),
    lastPayment: Math.round(monthly),
    totalInterest: Math.round(totalPayment - principal),
    totalPayment: Math.round(totalPayment),
  };
}

export type CashKind = 'checking' | 'savings' | 'deposit' | 'cash';

export const CASH_KINDS: { key: CashKind; label: string }[] = [
  { key: 'checking', label: '입출금 통장' },
  { key: 'savings', label: '적금' },
  { key: 'deposit', label: '예금' },
  { key: 'cash', label: '현금' },
];

export function cashKindLabel(kind: CashKind | undefined): string {
  if (!kind) return '종류 미입력';
  return CASH_KINDS.find((k) => k.key === kind)?.label ?? '종류 미입력';
}

export function isFixedCost(asset: Asset): boolean {
  // '구독'은 v2.1.0부터 '고정비' 안에 들어갔습니다. 예전 기록도 그대로 계산합니다.
  return asset.category === 'fixedcost' || asset.category === 'subscription' || asset.category === 'loan';
}

/** 고정비로 직접 입력한 명목의 빠른 선택 목록 (사용자가 직접 적어도 됩니다) */
export const FIXED_COST_PRESETS = [
  '통신비',
  '전기세',
  '수도세',
  '가스비',
  '관리비',
  '보험료',
  '넷플릭스',
  '유튜브 프리미엄',
  '정수기 렌탈',
];

/** 자산 하나가 한 달에 차지하는 고정비 */
export function monthlyFixedCost(asset: Asset): number {
  if (asset.category === 'fixedcost' || asset.category === 'subscription') {
    // 매년 변동: 연 1회 결제하며 금액이 해마다 다름 — "올해" 결제 금액 ÷ 12 (올해 금액이 없으면 0원, 지어내지 않음)
    if (asset.amountVariability === 'yearly') return yearlyMonthly(asset, new Date().getFullYear());
    // 변동형 고정비: 날짜별 내역이 있으면 "가장 최근(날짜순)" 금액이 지금 월 고정비입니다.
    // 내역이 없는 예전 기록은 이전처럼 "이번 달" 월별 금액을 씁니다(입력 없은 달은 0원).
    if (asset.amountVariability === 'variable') {
      const last = latestEntry(asset);
      if (last) return last.amount;
      return fixedMonthAmount(asset, new Date().getMonth() + 1);
    }
    return monthlyAmountForCycle(Number(asset.purchasePrice ?? 0), asset.billingCycle);
  }
  if (asset.category === 'loan') {
    const plan = loanPlan({
      principal: asset.purchasePrice,
      annualRate: asset.annualRate,
      months: asset.loanTermMonths,
      method: asset.loanRepayment,
    });
    return plan.ok ? plan.monthlyPayment : 0;
  }
  return 0;
}

/** 약정(계약) 기간이 있는 고정비 — 월 고정비 × 전체 개월 수 = 총 부담액. 시작일(구매·결제 시작일)로 경과·잔여를 계산합니다. */
export type ContractInfo = { months: number; monthly: number; total: number; elapsed: number; remaining: number; paid: number; remainingAmount: number; endDate: string | null; started: boolean };
export function contractInfo(asset: Asset, now: Date = new Date()): ContractInfo | null {
  const months = Number(asset.contractMonths ?? 0);
  if (!Number.isInteger(months) || months < 1) return null;
  if (asset.category !== 'fixedcost' && asset.category !== 'subscription') return null;
  if (asset.amountVariability === 'variable') return null;
  const monthly = monthlyFixedCost(asset);
  if (monthly <= 0) return null;
  let elapsed = 0;
  let started = false;
  let endDate: string | null = null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(asset.purchaseDate ?? '');
  if (m && !asset.purchaseDateUnknown) {
    const sy = Number(m[1]), sm = Number(m[2]) - 1, sd = Number(m[3]);
    started = true;
    elapsed = (now.getFullYear() - sy) * 12 + (now.getMonth() - sm) + (now.getDate() >= sd ? 1 : 0);
    elapsed = Math.min(months, Math.max(0, elapsed));
    const end = new Date(sy, sm + months, sd);
    endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
  }
  const total = monthly * months;
  return { months, monthly, total, elapsed, remaining: months - elapsed, paid: monthly * elapsed, remainingAmount: total - monthly * elapsed, endDate, started };
}

export type FixedCostItem = { assetId: string; name: string; kind: 'subscription' | 'loan'; monthly: number; variability: 'same' | 'variable' | 'yearly'; monthFilled: boolean; /** 변동형: 가장 최근 내역의 날짜(YYYY-MM-DD) */ lastDate?: string };
export type FixedCostSummary = {
  subscriptions: number;
  loans: number;
  total: number;
  items: FixedCostItem[];
  /** 값이 모자라 계산하지 못한 건수 (지어내지 않고 알려 줍니다) */
  incomplete: number;
};

export function fixedCostSummary(assets: Asset[]): FixedCostSummary {
  const items: FixedCostItem[] = [];
  let subscriptions = 0;
  let loans = 0;
  let incomplete = 0;

  const nowM = new Date().getMonth() + 1;
  for (const a of assets) {
    if (!isFixedCost(a)) continue;
    if (NOT_HELD_STATUSES.includes(a.status)) continue;
    const kind = a.category === 'loan' ? 'loan' : 'subscription';
    const variable = kind === 'subscription' && a.amountVariability === 'variable';
    // 변동형 고정비는 월별 금액이 하나라도 있어야 계산 대상. 이번 달 미입력은 0원으로 합산하고 따로 알립니다.
    if (variable && !hasAnyMonthAmount(a)) {
      incomplete += 1;
      continue;
    }
    const yearly = kind === 'subscription' && a.amountVariability === 'yearly';
    const monthly = monthlyFixedCost(a);
    if (monthly <= 0 && !variable) {
      incomplete += 1;
      continue;
    }
    if (kind === 'subscription') subscriptions += monthly;
    else loans += monthly;
    const lastE = variable ? latestEntry(a) : null;
    items.push({ assetId: a.id, name: a.name, kind, monthly, variability: variable ? 'variable' : yearly ? 'yearly' : 'same', monthFilled: !variable || !!lastE || hasMonthAmount(a, nowM), lastDate: lastE?.date });
  }

  items.sort((a, b) => b.monthly - a.monthly);
  return { subscriptions, loans, total: subscriptions + loans, items, incomplete };
}

// =====================================================================
// 변동형 고정비 — 1~12월 월별 금액 (v2.14.0)
// 고정성(매달 나옴)과 변동성(금액이 같은지)은 별개입니다. 가스비·수도세·
// 전기료·관리비처럼 매달 나오지만 금액이 다른 비용도 고정비로 유지하고,
// 달마다 실제 낸 금액을 저장합니다. 입력 없은 달은 지어내지 않고 0원으로 뺍니다.
// =====================================================================

/** 매년 변동 — 그 해 결제 금액(원). 입력 없으면 0 */
export function yearlyAmountFor(asset: Asset, year: number): number {
  const v = asset.yearlyAmounts?.[String(year)];
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
}

/** 매년 변동 — 그 해 금액을 월 기준으로 환산 */
export function yearlyMonthly(asset: Asset, year: number): number {
  return Math.round(yearlyAmountFor(asset, year) / 12);
}

/** 월 키 '01'~'12' */
export const MONTH_KEYS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

export function monthKey(month1to12: number): string {
  return MONTH_KEYS[Math.min(12, Math.max(1, Math.round(month1to12))) - 1] ?? '01';
}

/** 그 달(올해)에 입력한 금액이 있는지 — 날짜별 내역 또는 예전 월별 입력 */
export function hasMonthAmount(asset: Asset, month1to12: number): boolean {
  if (monthEntry(asset, new Date().getFullYear(), month1to12)) return true;
  const v = asset.monthlyAmounts?.[monthKey(month1to12)];
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

/** 월별 금액을 하나라도 입력했는지 */
export function hasAnyMonthAmount(asset: Asset): boolean {
  if (hasHistory(asset)) return true;
  return MONTH_KEYS.some((k) => {
    const v = asset.monthlyAmounts?.[k];
    return typeof v === 'number' && Number.isFinite(v) && v > 0;
  });
}

/** 자산의 특정 달(1~12) 고정비 금액. 변동형은 입력값, 정액형은 환산 월액, 대출은 상환 계획의 월액. */
export function fixedMonthAmount(asset: Asset, month1to12: number): number {
  if (asset.category === 'fixedcost' || asset.category === 'subscription') {
    if (asset.amountVariability === 'yearly') return yearlyMonthly(asset, new Date().getFullYear());
    if (asset.amountVariability === 'variable') {
      // 올해 그 달에 쌓은 내역(그 달의 마지막 날짜 값)이 우선, 없으면 예전 월별 입력
      const e = monthEntry(asset, new Date().getFullYear(), month1to12);
      if (e) return e.amount;
      const v = asset.monthlyAmounts?.[monthKey(month1to12)];
      return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
    }
    return monthlyAmountForCycle(Number(asset.purchasePrice ?? 0), asset.billingCycle);
  }
  if (asset.category === 'loan') {
    const plan = loanPlan({
      principal: asset.purchasePrice,
      annualRate: asset.annualRate,
      months: asset.loanTermMonths,
      method: asset.loanRepayment,
    });
    return plan.ok ? plan.monthlyPayment : 0;
  }
  return 0;
}

export type FixedCostYearStats = {
  /** 1~12월 합계 = 연간 총액 */
  yearTotal: number;
  /** 한 달이라도 금액이 잡힌 달의 수 */
  enteredMonths: number;
  perMonth: { month: number; total: number; entered: boolean }[];
  /** 월평균 — 금액이 잡힌 달 기준 (연간 총액 ÷ 입력 개월 수) */
  avgEntered: number;
  maxMonth: number | null;
  maxAmount: number;
  minMonth: number | null;
  minAmount: number;
};

/** 연간 고정비 통계 — 정액형은 12개월 동일, 변동형은 입력한 달의 실제 금액으로 계산합니다. */
export function fixedCostYearStats(assets: Asset[]): FixedCostYearStats {
  const totals = Array.from({ length: 12 }, () => 0);
  const entered = Array.from({ length: 12 }, () => false);
  for (const a of assets) {
    if (!isFixedCost(a)) continue;
    if (NOT_HELD_STATUSES.includes(a.status)) continue;
    if (a.category === 'fixedcost' || a.category === 'subscription') {
      if (a.amountVariability === 'yearly') {
        const mm = yearlyMonthly(a, new Date().getFullYear());
        if (mm <= 0) continue;
        for (let m = 1; m <= 12; m++) { totals[m - 1] += mm; entered[m - 1] = true; }
        continue;
      }
      if (a.amountVariability === 'variable') {
        if (!hasAnyMonthAmount(a)) continue;
        for (let m = 1; m <= 12; m++) {
          if (hasMonthAmount(a, m)) {
            totals[m - 1] += fixedMonthAmount(a, m);
            entered[m - 1] = true;
          }
        }
        continue;
      }
      const mm = monthlyAmountForCycle(Number(a.purchasePrice ?? 0), a.billingCycle);
      if (mm <= 0) continue;
      for (let m = 1; m <= 12; m++) {
        totals[m - 1] += mm;
        entered[m - 1] = true;
      }
      continue;
    }
    const plan = loanPlan({
      principal: a.purchasePrice,
      annualRate: a.annualRate,
      months: a.loanTermMonths,
      method: a.loanRepayment,
    });
    if (!plan.ok || plan.monthlyPayment <= 0) continue;
    for (let m = 1; m <= 12; m++) {
      totals[m - 1] += plan.monthlyPayment;
      entered[m - 1] = true;
    }
  }
  const rounded = totals.map((t) => Math.round(t));
  const yearTotal = rounded.reduce((s, v) => s + v, 0);
  const enteredMonths = entered.filter(Boolean).length;
  let maxMonth: number | null = null;
  let maxAmount = 0;
  let minMonth: number | null = null;
  let minAmount = Number.POSITIVE_INFINITY;
  rounded.forEach((v, i) => {
    if (v > maxAmount) { maxAmount = v; maxMonth = i + 1; }
    if (v > 0 && v < minAmount) { minAmount = v; minMonth = i + 1; }
  });
  return {
    yearTotal,
    enteredMonths,
    perMonth: rounded.map((total, i) => ({ month: i + 1, total, entered: entered[i] })),
    avgEntered: enteredMonths ? Math.round(yearTotal / enteredMonths) : 0,
    maxMonth,
    maxAmount,
    minMonth,
    minAmount: minMonth !== null ? minAmount : 0,
  };
}