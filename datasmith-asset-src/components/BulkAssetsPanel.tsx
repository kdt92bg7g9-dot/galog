'use client';

// 자산 목록에서 여러 개를 선택하여 한 번에 '처분' 또는 '삭제'.
//
// 지키는 것
//   1) 기본은 '기록 생성'까지만 합니다. 완료는 자산마다 사용자가 직접 확인합니다.
//   2) v2.1.11: '즉시 완료까지'를 선택하면 금액을 직접 적어 한 번에 마무리합니다.
//      금액이 필요한 방법(판매·보상판매·유상 양도)에서 금액이 비면 아무것도 저장하지 않고 이유를 보여 줍니다.
//   3) 처분·거래 기록이 있는 자산은 삭제하지 않고, 이유를 그대로 보여 줍니다.
//   4) 삭제는 두 번 눌러야 실행됩니다. (한 번에 전체가 사라지는 사고 방지)
import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { Asset, DisposalMethodKey, DisposalTransferKind } from '@/lib/types';
import { DISPOSAL_METHODS, DISPOSAL_METHOD_ORDER } from '@/lib/disposal';
import {
  BULK_LIMIT,
  applyBulkDelete,
  applyBulkDispose,
  applyBulkDisposeNow,
  planBulkDelete,
  planBulkDispose,
  requiresIncome,
} from '@/lib/bulkAction';
import { loadDisposals, loadTransactions } from '@/lib/storage';
import { formatKrw } from '@/lib/format';
import MoneyInput from '@/components/MoneyInput';

type Result = {
  kind: 'dispose' | 'dispose_now' | 'delete';
  done: number;
  income?: number;
  blocked: { name: string; reason: string }[];
};

export default function BulkAssetsPanel({
  assets,
  selected,
  onClear,
  onChanged,
}: {
  assets: Asset[];
  selected: string[];
  onClear: () => void;
  onChanged: () => void;
}) {
  const [mode, setMode] = useState<'idle' | 'dispose' | 'dispose_now' | 'delete'>('idle');
  const [method, setMethod] = useState<DisposalMethodKey>('sell');
  const [transferKind, setTransferKind] = useState<DisposalTransferKind>('paid');
  const [amount, setAmount] = useState('');
  const [cost, setCost] = useState('');
  const [recipient, setRecipient] = useState('');
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);

  const count = selected.length;
  const tooMany = count > BULK_LIMIT;
  const spec = DISPOSAL_METHODS[method];
  const needAmount = requiresIncome(method, spec.requires.transferKind ? transferKind : undefined);

  const disposePlan = useMemo(
    () =>
      mode === 'dispose' || mode === 'dispose_now'
        ? planBulkDispose(assets, loadDisposals(), selected, method)
        : null,
    [mode, assets, selected, method],
  );
  const deletePlan = useMemo(
    () => (mode === 'delete' ? planBulkDelete(assets, loadDisposals(), loadTransactions(), selected) : null),
    [mode, assets, selected],
  );

  function reset() {
    setMode('idle');
    setArmed(false);
    setResult(null);
    setError('');
  }

  function runDispose() {
    setBusy(true);
    const { plan, created } = applyBulkDispose(selected, method);
    setBusy(false);
    setResult({
      kind: 'dispose',
      done: created,
      blocked: plan.blocked.map((b) => ({ name: b.name, reason: b.reason })),
    });
    onChanged();
  }

  function runDisposeNow() {
    setError('');
    const res = applyBulkDisposeNow(selected, method, {
      transferKind: spec.requires.transferKind ? transferKind : undefined,
      recipientName: recipient,
      amount: amount === '' ? undefined : Number(amount),
      cost: cost === '' ? undefined : Number(cost),
    });
    if (!res.saved) {
      setError(res.error ?? '완료하지 못했습니다.');
      return;
    }
    setResult({
      kind: 'dispose_now',
      done: res.completed,
      income: res.totalIncome,
      blocked: res.plan.blocked.map((b) => ({ name: b.name, reason: b.reason })),
    });
    setAmount('');
    setCost('');
    setRecipient('');
    onChanged();
  }

  function runDelete() {
    if (!armed) {
      setArmed(true);
      return;
    }
    setBusy(true);
    const { plan, deleted } = applyBulkDelete(selected);
    setBusy(false);
    setArmed(false);
    setResult({
      kind: 'delete',
      done: deleted,
      blocked: plan.blocked.map((b) => ({ name: b.name, reason: b.reason })),
    });
    onChanged();
  }

  const shell = (children: React.ReactNode) => (
    <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-xl px-3 pb-2">
      <div className="rounded-[12px] border border-slate-300 bg-white p-3 shadow-lg">{children}</div>
    </div>
  );

  // 결과 화면
  if (result) {
    return shell(
      <>
        <p className="text-[13px] font-bold text-slate-900">
          {result.kind === 'delete'
            ? `${result.done}개를 삭제했습니다.`
            : result.kind === 'dispose_now'
              ? `처분 ${result.done}건을 즉시 완료했습니다.`
              : `처분 기록 ${result.done}건을 생성했습니다.`}
        </p>
        <p className="sub-2 mt-1">
          {result.kind === 'delete'
            ? '처분·거래 기록이 있는 자산은 삭제하지 않고 그대로 두었습니다.'
            : result.kind === 'dispose_now'
              ? `받은 금액 합계 ${formatKrw(result.income ?? 0)} · 장부와 손익에 즉시 반영됐습니다.`
              : '각 기록을 열어 남은 단계를 확인하고 마지막 확인을 직접 눌러 주시길 바랍니다.'}
        </p>
        {result.blocked.length > 0 ? (
          <ul className="mt-2 max-h-[104px] overflow-y-auto rounded-[8px] bg-slate-50 p-2">
            {result.blocked.map((b) => (
              <li key={b.name + b.reason} className="text-[11px] leading-4 text-slate-600">
                · {b.name} — {b.reason}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              reset();
              onClear();
            }}
            className="btn-ghost flex-1 text-[12.5px]"
          >
            닫기
          </button>
          <Link prefetch={false} href="/disposals/" className="btn-primary btn-inline flex-1 text-[12.5px]">
            처분 기록 보기
          </Link>
        </div>
      </>,
    );
  }

  // 방법 고르기
  if (mode === 'dispose' || mode === 'dispose_now') {
    const now = mode === 'dispose_now';
    return shell(
      <>
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-bold text-slate-900">어떻게 내보내시겠습니까?</p>
          <button type="button" onClick={reset} className="text-[12px] font-bold text-slate-500 underline">
            취소
          </button>
        </div>
        <p className="sub-2 mt-0.5">
          {count}개 자산에 같은 방법을 적용합니다. {now ? '금액을 입력하면 즉시 완료됩니다.' : '기록만 생성합니다.'}
        </p>

        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            onClick={() => setMode('dispose')}
            aria-pressed={!now}
            className={`flex-1 rounded-[8px] border px-2 py-1.5 text-[11.5px] font-bold ${
              !now ? 'border-[#0C1E36] bg-[#0C1E36] text-white' : 'border-slate-300 bg-white text-slate-600'
            }`}
          >
            기록만 생성
          </button>
          <button
            type="button"
            onClick={() => setMode('dispose_now')}
            aria-pressed={now}
            className={`flex-1 rounded-[8px] border px-2 py-1.5 text-[11.5px] font-bold ${
              now ? 'border-[#0C1E36] bg-[#0C1E36] text-white' : 'border-slate-300 bg-white text-slate-600'
            }`}
          >
            즉시 완료까지
          </button>
        </div>

        <ul className="mt-2 grid max-h-[104px] grid-cols-2 gap-1.5 overflow-y-auto">
          {DISPOSAL_METHOD_ORDER.map((k) => {
            const m = DISPOSAL_METHODS[k];
            const on = method === k;
            return (
              <li key={k}>
                <button
                  type="button"
                  onClick={() => setMethod(k)}
                  aria-pressed={on}
                  className={`w-full rounded-[8px] border px-2 py-2 text-left text-[12px] font-bold ${
                    on ? 'border-[#0C1E36] bg-[#0C1E36] text-white' : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {m.short}
                </button>
              </li>
            );
          })}
        </ul>

        {now ? (
          <div className="mt-2 space-y-2 border-t border-slate-200 pt-2">
            {spec.requires.transferKind ? (
              <div className="flex gap-1.5">
                {(
                  [
                    { key: 'free' as DisposalTransferKind, label: '무상 나눔' },
                    { key: 'paid' as DisposalTransferKind, label: '유상 양도' },
                  ]
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTransferKind(t.key)}
                    aria-pressed={transferKind === t.key}
                    className={`flex-1 rounded-[8px] border px-2 py-1.5 text-[11.5px] font-bold ${
                      transferKind === t.key
                        ? 'border-[#0C1E36] bg-[#0C1E36] text-white'
                        : 'border-slate-300 bg-white text-slate-600'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            ) : null}

            <label className="block">
              <span className="text-[11.5px] font-semibold text-slate-600">
                받은 금액 {needAmount ? '(필수)' : '(선택)'}
              </span>
              <MoneyInput
                ariaLabel="받은 금액"
                className="mt-1 w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] num"
                placeholder="예: 400,000"
                value={amount}
                onChange={setAmount}
              />
            </label>
            <label className="block">
              <span className="text-[11.5px] font-semibold text-slate-600">나간 비용 (선택)</span>
              <MoneyInput
                ariaLabel="나간 비용"
                className="mt-1 w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] num"
                placeholder="예: 5,000"
                value={cost}
                onChange={setCost}
              />
            </label>
            <label className="block">
              <span className="text-[11.5px] font-semibold text-slate-600">상대방 (선택)</span>
              <input
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="예: 김OO"
                className="mt-1 w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
              />
            </label>
            <p className="text-[11px] leading-4 text-slate-500">
              모든 자산에 같은 금액이 들어갑니다. 자산마다 금액이 다르면 하나씩 완료해 주시길 바랍니다.
            </p>
          </div>
        ) : null}

        {disposePlan && disposePlan.blocked.length > 0 ? (
          <p className="mt-2 rounded-[8px] bg-amber-50 px-2 py-1.5 text-[11px] leading-4 text-amber-800">
            {disposePlan.blocked.length}개는 처리할 수 없습니다. {disposePlan.blocked[0].name} —{' '}
            {disposePlan.blocked[0].reason}
          </p>
        ) : null}

        {error ? (
          <p className="mt-2 rounded-[8px] bg-red-50 px-2 py-1.5 text-[11.5px] font-semibold leading-4 text-red-700">
            {error}
          </p>
        ) : null}

        <button
          type="button"
          onClick={now ? runDisposeNow : runDispose}
          disabled={busy || !disposePlan || disposePlan.ids.length === 0}
          className="btn-primary mt-2 text-[13px]"
        >
          {busy ? '처리 중입니다.' : now ? `${disposePlan?.ids.length ?? 0}개 즉시 완료하기` : `${disposePlan?.ids.length ?? 0}개 처분 기록 생성`}
        </button>
        <p className="sub-2 mt-1 leading-4">
          {now
            ? '완료와 동시에 장부·손익에 기록됩니다. 잘못 적었으면 처분 기록에서 수정할 수 있습니다.'
            : '기록만 생성합니다. 완료 처리는 자산마다 직접 확인해야 합니다.'}
        </p>
      </>,
    );
  }

  // 삭제 확인
  if (mode === 'delete') {
    return shell(
      <>
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-bold text-slate-900">정말 삭제하시겠습니까?</p>
          <button type="button" onClick={reset} className="text-[12px] font-bold text-slate-500 underline">
            취소
          </button>
        </div>
        <p className="sub-2 mt-0.5">
          {deletePlan?.ids.length ?? 0}개를 삭제합니다. 되돌릴 수 없습니다.
          {(deletePlan?.blocked.length ?? 0) > 0
            ? ` ${deletePlan?.blocked.length}개는 처분·거래 기록이 있어 남겨 둡니다.`
            : ''}
        </p>
        <button
          type="button"
          onClick={runDelete}
          disabled={busy || !deletePlan || deletePlan.ids.length === 0}
          className={`mt-2 w-full rounded-[10px] px-3 py-3 text-[13px] font-bold text-white ${
            armed ? 'bg-[#B5342A]' : 'bg-[#0C1E36]'
          }`}
        >
          {armed ? '한 번 더 누르면 삭제합니다.' : '삭제'}
        </button>
      </>,
    );
  }

  // 기본 막대
  return shell(
    <>
      <div className="flex items-center justify-between">
        <p className="num text-[12.5px] font-bold text-slate-900">{count}개 선택</p>
        <button type="button" onClick={onClear} className="text-[12px] font-bold text-slate-500 underline">
          선택 해제
        </button>
      </div>
      {tooMany ? (
        <p className="mt-1 text-[11px] leading-4 text-amber-800">한 번에 {BULK_LIMIT}개까지 됩니다.</p>
      ) : null}
      <div className="mt-2 flex gap-1.5">
        <button
          type="button"
          onClick={() => setMode('dispose')}
          disabled={count === 0 || tooMany}
          className="btn-primary flex-1 text-[12.5px]"
        >
          일괄 처분
        </button>
        <button
          type="button"
          onClick={() => setMode('delete')}
          disabled={count === 0 || tooMany}
          className="btn-ghost flex-1 text-[12.5px] text-[#B5342A]"
        >
          일괄 삭제
        </button>
      </div>
    </>,
  );
}
