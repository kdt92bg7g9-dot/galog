'use client';

// 돈(현금·예금·대출·구독·투자자산)을 "정리"하는 화면입니다.
// 자산처럼 팔거나 버리는 것이 아니므로, 금융 앱에서 쓰는 방식 그대로 처리합니다.
//   대출: 상환 완료(일시납) · 부분 상환(분할납)
//   구독: 구독 종료
//   현금: 자산 구매 · 투자자산 전환 · 대출 상환
//   투자: 매도
import MoneyInput from '@/components/MoneyInput';
import { useState } from 'react';
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { formatDate, formatKrw } from '@/lib/format';
import { todayString } from '@/lib/depreciation';
import { getWindDown, planWindDown, remainingPrincipal, windDownMethods, type WindDownMethodKey } from '@/lib/windDown';

export default function WindDownPanel({
  asset,
  loans,
  onApply,
}: {
  asset: Asset;
  loans: Asset[];
  /** 실제 저장은 이 화면(자산 상세)이 담당합니다. */
  onApply: (result: { patch: Partial<Asset>; alsoUpdate?: { id: string; patch: Partial<Asset> }[] }) => string | null;
}) {
  const methods = windDownMethods(asset.category);
  const [method, setMethod] = useState<WindDownMethodKey>(methods[0]?.key ?? 'sub_end');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayString());
  const [note, setNote] = useState('');
  const [targetLoanId, setTargetLoanId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (methods.length === 0) return null;

  const spec = getWindDown(method);
  const closed = Boolean(asset.closedAt);
  const isLoan = asset.category === 'loan';
  const remain = isLoan ? remainingPrincipal(asset) : 0;

  function run() {
    setError('');
    setMessage('');
    const result = planWindDown({
      asset,
      method,
      amount: amount.trim() === '' ? null : Number(amount.replace(/,/g, '')),
      date,
      note,
      targetLoanId: targetLoanId || null,
      loans,
    });
    if ('ok' in result && result.ok === false) {
      setError(result.message);
      return;
    }
    if (!('ok' in result)) return;
    const failure = onApply({ patch: result.patch, alsoUpdate: result.alsoUpdate });
    if (failure) {
      setError(failure);
      return;
    }
    setMessage(result.message);
    setAmount('');
    setNote('');
  }

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">정리</h3>
        <span className="num sub-2">{closed ? '종료됨' : '진행 중'}</span>
      </div>

      {closed ? (
        <div className="mt-2 rounded-[9px] bg-slate-50 px-3 py-3">
          <p className="text-[12.5px] font-bold leading-5 text-slate-800">
            {asset.closedMethod ? getWindDown(asset.closedMethod).label : '청산 완료'}
          </p>
          <p className="num sub mt-0.5">{formatDate((asset.closedAt ?? '').slice(0, 10))}</p>
          {isLoan ? <p className="num sub mt-0.5">남은 원금 {formatKrw(remainingPrincipal(asset))}</p> : null}
          {asset.saleProceeds != null ? <p className="num sub mt-0.5">받은 금액 {formatKrw(asset.saleProceeds)}</p> : null}
          <p className="sub-2 mt-1.5 leading-4">
            기록은 삭제하지 않습니다. 잘못 눌렀다면 아래에서 다시 청산할 수 있습니다.
          </p>
        </div>
      ) : null}

      {isLoan ? (
        <div className="mt-2 rounded-[9px] border border-slate-200 px-3 py-2.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[11.5px] font-semibold text-slate-500">남은 원금</span>
            <span className="num text-[15px] font-extrabold text-slate-900">{formatKrw(remain)}</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-[11.5px] text-slate-500">처음 빌린 원금</span>
            <span className="num text-[12px] font-semibold text-slate-600">{formatKrw(asset.purchasePrice)}</span>
          </div>
        </div>
      ) : null}

      {asset.category === 'cash' ? (
        <div className="mt-2 rounded-[9px] border border-slate-200 px-3 py-2.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[11.5px] font-semibold text-slate-500">현재 잔액</span>
            <span className="num text-[15px] font-extrabold text-slate-900">{formatKrw(asset.purchasePrice)}</span>
          </div>
        </div>
      ) : null}

      <fieldset className="mt-3">
        <legend className="text-[11.5px] font-semibold text-slate-600">청산 방법</legend>
        <div className="mt-1.5 space-y-1.5">
          {methods.map((m) => (
            <label
              key={m.key}
              className={`flex cursor-pointer items-start gap-2 rounded-[9px] border px-3 py-2.5 ${
                method === m.key ? 'border-[#0C1E36] bg-[#0C1E36]/[0.04]' : 'border-slate-200 bg-white'
              }`}
            >
              <input
                type="radio"
                name="winddown-method"
                checked={method === m.key}
                onChange={() => setMethod(m.key)}
                className="mt-[3px] h-4 w-4 accent-[#0C1E36]"
              />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-[12.5px] font-bold leading-snug text-slate-900">{m.label}</span>
                <span className="mt-0.5 block break-words text-[11px] leading-4 text-slate-500">{m.help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {spec.needsAmount || asset.category === 'fixedcost' || asset.category === 'subscription' ? (
        <label className="mt-3 block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">
            {spec.amountLabel}
            {!spec.needsAmount ? ' · 선택' : ''}
          </span>
          <MoneyInput
            ariaLabel={spec.amountLabel}
            value={amount}
            onChange={setAmount}
            placeholder={isLoan ? remain.toLocaleString('ko-KR') : '예: 500,000'}
            className="num w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-[#0C1E36]"
          />
        </label>
      ) : null}

      {method === 'cash_loan_pay' ? (
        <label className="mt-2 block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">갚을 대출</span>
          <select
            value={targetLoanId}
            onChange={(e) => setTargetLoanId(e.target.value)}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13.5px]"
          >
            <option value="">{loans.length === 1 ? `${loans[0].name} (하나뿐이라 자동 선택)` : '선택해 주시길 바랍니다'}</option>
            {loans.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} · 남은 {formatKrw(remainingPrincipal(l))}
              </option>
            ))}
          </select>
          {loans.length === 0 ? (
            <span className="sub-2 mt-1 block">
              등록된 대출이 없습니다. 먼저 <Link prefetch={false} href="/assets/new/" className="font-bold underline">대출을 등록</Link>해
              주시길 바랍니다.
            </span>
          ) : null}
        </label>
      ) : null}

      <label className="mt-2 block">
        <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">처리한 날</span>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px]"
        />
      </label>

      <label className="mt-2 block">
        <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">메모 · 선택</span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="예: 중도상환수수료 12,000원 포함"
          className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[13.5px]"
        />
      </label>

      {error ? (
        <p role="alert" className="mt-2 rounded-[8px] border border-red-200 bg-red-50 px-2.5 py-2 text-[11.5px] leading-5 text-red-700">
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="mt-2 rounded-[8px] border border-green-200 bg-green-50 px-2.5 py-2 text-[11.5px] leading-5 text-green-800">
          {message}
        </p>
      ) : null}

      <button type="button" onClick={run} className="btn-primary mt-3 w-full">
        {spec.short} 기록하기
      </button>

      <p className="sub-2 mt-2 leading-4">
        누르기 전에는 아무것도 바뀌지 않습니다. 남은 원금·잔액은 기록으로 다시 계산되며, 원래 값은 삭제하지 않습니다.
      </p>
    </section>
  );
}
