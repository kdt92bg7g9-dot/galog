'use client';

// 구독 · 대출 · 현금·예금은 "가치가 줄어드는 자산"이 아니라서
// 감가상각 화면 대신 그 성격에 맞는 정보만 보여 줍니다.
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { formatKrw } from '@/lib/format';
import {
  billingLabel,
  cashKindLabel,
  loanPlan,
  loanRepaymentLabel,
  monthlyAmountForCycle,
} from '@/lib/fixedCost';

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="stmt-row">
      <dt className="stmt-label">{label}</dt>
      <dd className={`stmt-value num ${tone ?? 'text-slate-800'}`}>{value}</dd>
    </div>
  );
}

function EditLink({ id }: { id: string }) {
  return (
    <Link prefetch={false} href={`/assets/edit/?id=${encodeURIComponent(id)}`} className="btn-ghost mt-2.5 w-full">
      정보 수정
    </Link>
  );
}

export default function AssetExtraPanel({ asset }: { asset: Asset }) {
  if (asset.category === 'fixedcost' || asset.category === 'subscription') {
    const amount = Number(asset.purchasePrice ?? 0);
    const monthly = monthlyAmountForCycle(amount, asset.billingCycle);
    return (
      <section className="card card-pad">
        <div className="flex items-baseline justify-between">
          <h3 className="h-sec">고정비 정보</h3>
          <span className="chip">{billingLabel(asset.billingCycle)}</span>
        </div>
        {amount > 0 ? (
          <>
            <p className="text-[11.5px] font-semibold text-slate-500">월 기준</p>
            <p className="num mt-0.5 text-[24px] font-extrabold leading-none tracking-[-0.03em] text-slate-900">
              {formatKrw(monthly)}
            </p>
          </>
        ) : (
          <p className="mt-2 rounded-[9px] bg-slate-50 px-3 py-2.5 text-[12px] leading-5 text-slate-700">
            결제 금액이 비어 있어 월 기준 금액을 계산하지 못했습니다.
          </p>
        )}
        <dl className="mt-3 border-t border-slate-200 pt-1">
          <Row label="결제 금액" value={amount > 0 ? formatKrw(amount) : '미입력'} />
          <Row label="결제 주기" value={billingLabel(asset.billingCycle)} />
          <Row label="결제일" value={asset.billingDay ? `매달 ${asset.billingDay}일` : '미입력'} />
          <Row label="1년 기준" value={monthly > 0 ? formatKrw(monthly * 12) : '계산 불가'} />
        </dl>
        <p className="sub-2 mt-2 leading-4">
          월 고정비 합계에 {monthly > 0 ? `${formatKrw(monthly)}이(가)` : '금액을 입력하면'} 더해집니다. 실제 청구서와
          다를 수 있습니다.
        </p>
        <EditLink id={asset.id} />
      </section>
    );
  }

  if (asset.category === 'loan') {
    const plan = loanPlan({
      principal: asset.purchasePrice,
      annualRate: asset.annualRate,
      months: asset.loanTermMonths,
      method: asset.loanRepayment,
    });
    return (
      <section className="card card-pad">
        <div className="flex items-baseline justify-between">
          <h3 className="h-sec">대출 상환</h3>
          <span className="chip">{loanRepaymentLabel(asset.loanRepayment)}</span>
        </div>

        {plan.ok ? (
          <>
            <p className="text-[11.5px] font-semibold text-slate-500">
              {plan.method === 'interest_only' ? '매달 이자' : plan.method === 'equal_principal' ? '첫 달 납입액' : '매달 납입액'}
            </p>
            <p className="num mt-0.5 text-[24px] font-extrabold leading-none tracking-[-0.03em] text-slate-900">
              {formatKrw(plan.monthlyPayment)}
            </p>
            <dl className="mt-3 border-t border-slate-200 pt-1">
              <Row label="받은 원금" value={formatKrw(asset.purchasePrice)} />
              <Row label="연 이율" value={`${asset.annualRate ?? 0}%`} />
              <Row label="상환 기간" value={`${asset.loanTermMonths ?? 0}개월`} />
              <Row
                label={plan.method === 'equal_principal' ? '마지막 달 납입액' : '만기 때 한 번에'}
                value={formatKrw(plan.method === 'equal_principal' ? plan.lastPayment : plan.lastPayment)}
              />
              <Row label="총 이자" value={formatKrw(plan.totalInterest)} />
              <Row label="원금 + 이자" value={formatKrw(plan.totalPayment)} />
            </dl>
            <p className="sub-2 mt-2 leading-4">
              {plan.method === 'equal_payment'
                ? '원리금균등: 매달 원금과 이자를 합쳐 같은 금액을 냅니다.'
                : plan.method === 'equal_principal'
                  ? '원금균등: 매달 원금을 같게 나눠 내서 납입액이 조금씩 줄어듭니다.'
                  : '만기일시: 매달 이자만 내고 마지막 달에 원금을 한 번에 갚습니다.'}{' '}
              실제 은행 상환액과 다를 수 있습니다.
            </p>
          </>
        ) : (
          <>
            <p className="mt-2 rounded-[9px] bg-slate-50 px-3 py-2.5 text-[12px] leading-5 text-slate-700">
              {plan.message}
            </p>
            <p className="sub-2 mt-1.5">원금 · 연 이율 · 기간을 입력하면 매달 얼마를 내는지 계산해 드립니다.</p>
          </>
        )}
        <EditLink id={asset.id} />
      </section>
    );
  }

  if (asset.category === 'cash') {
    const balance = Number(asset.purchasePrice ?? 0);
    const rate = Number(asset.annualRate ?? 0);
    const yearlyInterest = balance > 0 && rate > 0 ? Math.round((balance * rate) / 100) : 0;
    return (
      <section className="card card-pad">
        <div className="flex items-baseline justify-between">
          <h3 className="h-sec">잔액</h3>
          <span className="chip">{cashKindLabel(asset.cashKind)}</span>
        </div>
        <p className="num mt-1.5 text-[24px] font-extrabold leading-none tracking-[-0.03em] text-slate-900">
          {balance > 0 ? formatKrw(balance) : '미입력'}
        </p>
        <dl className="mt-3 border-t border-slate-200 pt-1">
          <Row label="종류" value={cashKindLabel(asset.cashKind)} />
          <Row label="연 이자율" value={asset.annualRate != null ? `${asset.annualRate}%` : '미입력'} />
          <Row label="1년 이자 (세전)" value={yearlyInterest > 0 ? formatKrw(yearlyInterest) : '계산 불가'} />
          <Row label="확인일" value={asset.purchaseDate ? asset.purchaseDate : '미입력'} />
        </dl>
        <p className="sub-2 mt-2 leading-4">
          현금·예금은 감가상각하지 않습니다. 잔액을 변경하면 이 화면의 금액이 바로 바뀝니다.
        </p>
        <EditLink id={asset.id} />
      </section>
    );
  }

  return null;
}
