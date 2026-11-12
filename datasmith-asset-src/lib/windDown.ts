// =====================================================================
// 돈(현금·예금·대출·구독·투자자산)의 "정리(종료)" 처리
//
// 왜 따로 만드나
//   기존 '처분 8가지'는 자산을 남에게 넘기는 과정입니다.
//   대출·구독·예금은 넘길 자산이 없으므로 판매·기부·폐기가 성립하지 않습니다.
//   대신 금융 앱에서 쓰는 방식 그대로 처리합니다.
//
// 방식 (시장 통용)
//   대출  · 상환 완료(일시납)  → 남은 원금을 한 번에 갚고 대출 종료
//   대출  · 부분 상환(분할납)  → 낸 만큼 남은 원금이 줄고 대출은 계속 유지
//                                 (남은 원금이 0이 되면 그때 상환 완료)
//   구독  · 구독 종료          → 종료일 기록, 그달까지 금액만 계산
//   현금  · 자산 구매          → 잔액에서 차감 (지출 기록)
//   현금  · 투자자산으로 전환  → 잔액 차감 + 투자자산 새로 생성
//   현금  · 대출 상환          → 잔액 차감 + 해당 대출 남은 원금 차감
//   투자  · 매도               → 매도 금액 기록하고 종료
//
// 원칙
//   1) 확인 없이 자동으로 끝내지 않습니다. 사용자가 직접 누릅니다.
//   2) 없는 값을 지어내지 않습니다. 금액이 비면 계산하지 않고 이유를 알려 줍니다.
//   3) 남은 원금(remainingPrincipal)을 따로 저장합니다. 원금(purchasePrice)은 그대로 둡니다.
//      → "얼마를 빌렸고, 얼마 남았나"를 동시에 볼 수 있습니다.
// =====================================================================
import type { Asset, AssetStatus } from './types';
import { parseDateStrict, todayString } from './depreciation';

export type WindDownMethodKey =
  | 'loan_payoff'
  | 'loan_partial'
  | 'sub_end'
  | 'cash_buy'
  | 'cash_invest'
  | 'cash_loan_pay'
  | 'inv_sell';

export type WindDownSpec = {
  key: WindDownMethodKey;
  label: string;
  short: string;
  help: string;
  /** 금액을 반드시 적어야 하는가 */
  needsAmount: boolean;
  amountLabel: string;
  /** 이 방법을 쓰면 그 항목이 끝나는가 */
  closes: boolean;
};

const SPECS: Record<WindDownMethodKey, WindDownSpec> = {
  loan_payoff: {
    key: 'loan_payoff',
    label: '상환 완료 (일시납)',
    short: '일시납',
    help: '남은 원금을 한 번에 갚습니다. 대출이 끝나고 목록에서 내려갑니다.',
    needsAmount: true,
    amountLabel: '갚은 금액 (남은 원금)',
    closes: true,
  },
  loan_partial: {
    key: 'loan_partial',
    label: '부분 상환 (분할납)',
    short: '분할납',
    help: '낸 만큼 남은 원금이 줄어듭니다. 대출은 계속 남아 있습니다.',
    needsAmount: true,
    amountLabel: '이번에 갚은 금액',
    closes: false,
  },
  sub_end: {
    key: 'sub_end',
    label: '고정비 종료',
    short: '종료',
    help: '해지한 날을 적으면 그달까지의 금액만 계산하고 월 고정비에서 빠집니다.',
    needsAmount: false,
    amountLabel: '위약금·마지막 결제액 (선택)',
    closes: true,
  },
  cash_buy: {
    key: 'cash_buy',
    label: '자산 구매',
    short: '구매',
    help: '이 돈에서 결제한 금액만큼 잔액이 줄어듭니다.',
    needsAmount: true,
    amountLabel: '결제한 금액',
    closes: false,
  },
  cash_invest: {
    key: 'cash_invest',
    label: '투자자산으로 전환',
    short: '투자 전환',
    help: '잔액이 줄고, 같은 금액의 투자자산이 새로 만들어집니다.',
    needsAmount: true,
    amountLabel: '옮긴 금액',
    closes: false,
  },
  cash_loan_pay: {
    key: 'cash_loan_pay',
    label: '대출 상환',
    short: '대출 상환',
    help: '이 돈으로 대출을 갚습니다. 잔액과 대출 남은 원금이 함께 줄어듭니다.',
    needsAmount: true,
    amountLabel: '갚은 금액',
    closes: false,
  },
  inv_sell: {
    key: 'inv_sell',
    label: '매도 (정리)',
    short: '매도',
    help: '처분 금액을 입력하면 평가 금액 대신 실제로 받은 금액으로 계산합니다.',
    needsAmount: true,
    amountLabel: '실제로 받은 금액',
    closes: true,
  },
};

export function getWindDown(key: WindDownMethodKey): WindDownSpec {
  return SPECS[key];
}

/** 그 카테고리에서 쓸 수 있는 정리 방법 */
export function windDownMethods(category: Asset['category']): WindDownSpec[] {
  switch (category) {
    case 'loan':
      return [SPECS.loan_payoff, SPECS.loan_partial];
    case 'fixedcost':
    case 'subscription':
      return [SPECS.sub_end];
    case 'cash':
      return [SPECS.cash_buy, SPECS.cash_invest, SPECS.cash_loan_pay];
    case 'investment':
      return [SPECS.inv_sell];
    default:
      return [];
  }
}

/** 대출의 남은 원금 (기록이 없으면 처음 원금) */
export function remainingPrincipal(asset: Pick<Asset, 'remainingPrincipal' | 'purchasePrice'>): number {
  const r = asset.remainingPrincipal;
  if (r === undefined || r === null || !Number.isFinite(Number(r))) return Number(asset.purchasePrice ?? 0);
  return Number(r);
}

export type WindDownCloseLog = { at: string; method: WindDownMethodKey; amount?: number; note?: string };

export type WindDownInput = {
  asset: Asset;
  method: WindDownMethodKey;
  amount?: number | null;
  date?: string;
  note?: string;
  /** 현금으로 대출을 갚을 때: 고른 대출의 자산 번호 */
  targetLoanId?: string | null;
  /** 고를 수 있는 대출 목록 */
  loans?: Asset[];
  now?: string;
};

export type WindDownOutcome = {
  ok: true;
  /** 이 자산에 적용할 변경 */
  patch: Partial<Asset>;
  /** 함께 바뀌는 다른 자산 (대출 상환 등) */
  alsoUpdate?: { id: string; patch: Partial<Asset> }[];
  /** 새로 만들 자산 (투자 전환) */
  create?: Partial<Asset>;
  message: string;
};

export function planWindDown(input: WindDownInput): WindDownOutcome | { ok: false; message: string } {
  const { asset, method } = input;
  const spec = SPECS[method];
  if (!spec) return { ok: false, message: '청산 방법을 고를 수 없습니다.' };
  if (!windDownMethods(asset.category).some((m) => m.key === method)) {
    return { ok: false, message: '이 항목에서는 쓸 수 없는 방법입니다.' };
  }

  const date = input.date && input.date.trim() !== '' ? input.date : todayString();
  if (!parseDateStrict(date)) return { ok: false, message: '날짜를 2026-01-31 형식으로 입력해 주시길 바랍니다.' };
  const nowIso = input.now ?? new Date().toISOString();
  const note = (input.note ?? '').trim() || undefined;
  const amount = input.amount === null || input.amount === undefined ? null : Number(input.amount);

  if (spec.needsAmount) {
    if (amount === null || !Number.isFinite(amount) || amount <= 0) {
      return { ok: false, message: `${spec.amountLabel}을(를) 0원보다 크게 입력해 주시길 바랍니다.` };
    }
  }
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
    return { ok: false, message: '금액은 0 이상의 숫자로 입력해 주시길 바랍니다.' };
  }

  const log = [...(asset.closeLog ?? [])];
  const pushLog = (m: WindDownMethodKey, a?: number) => {
    log.push({ at: `${date}T00:00:00.000Z`, method: m, amount: a, note });
  };
  const closedBase: Partial<Asset> = {
    closedAt: `${date}T00:00:00.000Z`,
    status: 'closed' as AssetStatus,
    updatedAt: nowIso,
  };

  switch (method) {
    case 'loan_payoff': {
      const remain = remainingPrincipal(asset);
      if (remain <= 0) return { ok: false, message: '이미 상환이 끝난 대출입니다.' };
      if (amount !== null && amount < remain) {
        return {
          ok: false,
          message: `일시납은 남은 원금 ${remain.toLocaleString('ko-KR')}원 전부를 갚는 방법입니다. 덜 갚으려면 ‘부분 상환’을 선택해 주시길 바랍니다.`,
        };
      }
      pushLog('loan_payoff', amount ?? remain);
      return {
        ok: true,
        patch: { ...closedBase, remainingPrincipal: 0, closedMethod: 'loan_payoff', closeLog: log },
        message: `대출을 모두 갚았습니다. 남은 원금 0원 · ${date}`,
      };
    }

    case 'loan_partial': {
      const remain = remainingPrincipal(asset);
      if (remain <= 0) return { ok: false, message: '이미 상환이 끝난 대출입니다.' };
      if (amount === null) return { ok: false, message: '갚은 금액을 입력해 주시길 바랍니다.' };
      if (amount > remain) {
        return {
          ok: false,
          message: `남은 원금 ${remain.toLocaleString('ko-KR')}원보다 많이 갚을 수 없습니다. 전부 갚으려면 ‘상환 완료’를 선택해 주시길 바랍니다.`,
        };
      }
      const next = remain - amount;
      pushLog('loan_partial', amount);
      if (next === 0) {
        return {
          ok: true,
          patch: { ...closedBase, remainingPrincipal: 0, closedMethod: 'loan_payoff', closeLog: log },
          message: `남은 원금을 모두 갚았습니다. 대출이 끝났습니다. · ${date}`,
        };
      }
      return {
        ok: true,
        patch: { remainingPrincipal: next, closeLog: log, updatedAt: nowIso },
        message: `${amount.toLocaleString('ko-KR')}원을 갚았습니다. 남은 원금 ${next.toLocaleString('ko-KR')}원`,
      };
    }

    case 'sub_end': {
      pushLog('sub_end', amount ?? undefined);
      return {
        ok: true,
        patch: { ...closedBase, closedMethod: 'sub_end', closeLog: log },
        message: `구독을 종료했습니다. 월 고정비에서 빠집니다. · ${date}`,
      };
    }

    case 'cash_buy': {
      const balance = Number(asset.purchasePrice ?? 0);
      if (balance <= 0) return { ok: false, message: '잔액이 0원이라 차감할 수 없습니다.' };
      if (amount === null) return { ok: false, message: '결제한 금액을 입력해 주시길 바랍니다.' };
      if (amount > balance) {
        return { ok: false, message: `잔액 ${balance.toLocaleString('ko-KR')}원보다 많이 쓸 수 없습니다.` };
      }
      const next = balance - amount;
      pushLog('cash_buy', amount);
      return {
        ok: true,
        patch: { purchasePrice: next, closeLog: log, updatedAt: nowIso } as Partial<Asset>,
        message: `잔액 ${next.toLocaleString('ko-KR')}원 남았습니다. 구매한 자산은 ‘자산 등록’에서 따로 추가해 주시길 바랍니다.`,
      };
    }

    case 'cash_invest': {
      const balance = Number(asset.purchasePrice ?? 0);
      if (balance <= 0) return { ok: false, message: '잔액이 0원이라 옮길 수 없습니다.' };
      if (amount === null) return { ok: false, message: '옮긴 금액을 입력해 주시길 바랍니다.' };
      if (amount > balance) {
        return { ok: false, message: `잔액 ${balance.toLocaleString('ko-KR')}원보다 많이 옮길 수 없습니다.` };
      }
      const next = balance - amount;
      pushLog('cash_invest', amount);
      return {
        ok: true,
        patch: { purchasePrice: next, closeLog: log, updatedAt: nowIso } as Partial<Asset>,
        create: {
          category: 'investment',
          name: `${asset.name} → 투자 전환`,
          purchasePrice: amount,
          purchaseDate: date,
          quantity: 1,
          status: 'in_use',
        },
        message: `투자자산 ${amount.toLocaleString('ko-KR')}원이 새로 생겼습니다. 잔액 ${next.toLocaleString('ko-KR')}원`,
      };
    }

    case 'cash_loan_pay': {
      const balance = Number(asset.purchasePrice ?? 0);
      const loans = (input.loans ?? []).filter((l) => l.category === 'loan' && l.status !== 'closed');
      const target = loans.find((l) => l.id === input.targetLoanId) ?? (loans.length === 1 ? loans[0] : null);
      if (balance <= 0) return { ok: false, message: '잔액이 0원이라 갚을 수 없습니다.' };
      if (!target) return { ok: false, message: '갚을 대출을 먼저 등록하거나 선택해 주시길 바랍니다.' };
      if (amount === null) return { ok: false, message: '갚은 금액을 입력해 주시길 바랍니다.' };
      const loanRemain = remainingPrincipal(target);
      if (loanRemain <= 0) return { ok: false, message: '고른 대출은 이미 상환이 끝났습니다.' };
      if (amount > balance) {
        return { ok: false, message: `잔액 ${balance.toLocaleString('ko-KR')}원보다 많이 갚을 수 없습니다.` };
      }
      if (amount > loanRemain) {
        return { ok: false, message: `대출 남은 원금 ${loanRemain.toLocaleString('ko-KR')}원보다 많이 갚을 수 없습니다.` };
      }
      const nextBalance = balance - amount;
      const nextLoan = loanRemain - amount;
      pushLog('cash_loan_pay', amount);
      const loanLog = [...(target.closeLog ?? [])];
      loanLog.push({ at: `${date}T00:00:00.000Z`, method: 'loan_partial', amount, note });
      return {
        ok: true,
        patch: { purchasePrice: nextBalance, closeLog: log, updatedAt: nowIso } as Partial<Asset>,
        alsoUpdate: [
          {
            id: target.id,
            patch: {
              remainingPrincipal: nextLoan,
              closeLog: loanLog,
              updatedAt: nowIso,
              ...(nextLoan === 0 ? { closedAt: `${date}T00:00:00.000Z`, status: 'closed' as AssetStatus, closedMethod: 'loan_payoff' } : {}),
            },
          },
        ],
        message: `${amount.toLocaleString('ko-KR')}원을 갚았습니다. 이 계좌 잔액 ${nextBalance.toLocaleString('ko-KR')}원 · 대출 남은 원금 ${nextLoan.toLocaleString('ko-KR')}원`,
      };
    }

    case 'inv_sell': {
      if (amount === null) return { ok: false, message: '실제로 받은 금액을 입력해 주시길 바랍니다.' };
      const cost = Number(asset.purchasePrice ?? 0);
      pushLog('inv_sell', amount);
      const diff = cost > 0 ? amount - cost : null;
      return {
        ok: true,
        patch: { ...closedBase, closedMethod: 'inv_sell', closeLog: log, saleProceeds: amount },
        message:
          diff === null
            ? `매도 금액 ${amount.toLocaleString('ko-KR')}원을 기록했습니다.`
            : `매도 금액 ${amount.toLocaleString('ko-KR')}원 · 평가금액 대비 ${diff >= 0 ? '+' : ''}${diff.toLocaleString('ko-KR')}원`,
      };
    }

    default:
      return { ok: false, message: '청산 방법을 고를 수 없습니다.' };
  }
}
