'use client';
// 반복 구매 — 자주 사는 물건의 교체 기록을 한 묶음으로 모아 봅니다.
// 새 구매 내역을 생성하면 지금 기록은 「사용 완료」 상태로 바뀌고,
// 같은 묶음의 구매 기록·누적 지출 금액·평균 교체 주기를 이 화면에서 볼 수 있습니다.

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { STATUS_META } from '@/lib/categories';
import { formatKrw } from '@/lib/format';
import { parseDateStrict, todayString } from '@/lib/depreciation';
import { currentScope, loadAssets, newId, upsertAsset } from '@/lib/storage';

/** 구매일에 개월 수를 더합니다. 없는 날짜(예: 8월 31일 + 6개월)는 그 달의 마지막 날로 줄입니다. */
function addMonths(dateStr: string, months: number): string | null {
  const base = parseDateStrict(dateStr);
  if (!base) return null;
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth() + months;
  const day = base.getUTCDate();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const next = new Date(Date.UTC(year, month, Math.min(day, lastDay)));
  return `${next.getUTCFullYear()}-${pad2(next.getUTCMonth() + 1)}-${pad2(next.getUTCDate())}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export default function RepeatPurchasePanel({
  asset,
  onReplaced,
}: {
  asset: Asset;
  onReplaced: (nextId: string) => void;
}) {
  // 같은 묶음의 기록을 구매일 순서로 세웁니다. 묶음이 없으면 지금 기록 하나입니다.
  const group = useMemo(() => {
    const list = asset.repeatGroupKey
      ? loadAssets().filter((a) => a.repeatGroupKey === asset.repeatGroupKey)
      : [asset];
    return [...list].sort((a, b) => {
      const da = a.purchaseDate ?? a.createdAt.slice(0, 10);
      const db = b.purchaseDate ?? b.createdAt.slice(0, 10);
      if (da < db) return -1;
      if (da > db) return 1;
      return 0;
    });
  }, [asset]);

  const totalSpent = group.reduce((sum, a) => sum + Number(a.purchasePrice ?? 0), 0);

  // 평균 교체 주기 — 구매일 사이 간격의 평균 (개월)
  const intervals: number[] = [];
  for (let i = 1; i < group.length; i += 1) {
    const from = parseDateStrict(group[i - 1].purchaseDate ?? '');
    const to = parseDateStrict(group[i].purchaseDate ?? '');
    if (from && to && to.getTime() > from.getTime()) {
      intervals.push((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24 * 30.4375));
    }
  }
  const avgIntervalMonths =
    intervals.length > 0 ? intervals.reduce((s, v) => s + v, 0) / intervals.length : null;

  const current = group.find((a) => a.id === asset.id) ?? asset;
  const basisMonths = current.repeatCycleMonths ?? (avgIntervalMonths ? Math.round(avgIntervalMonths) : null);
  const nextDate =
    basisMonths && current.status === 'in_use' ? addMonths(current.purchaseDate ?? '', basisMonths) : null;

  const [price, setPrice] = useState(asset.purchasePrice != null ? String(asset.purchasePrice) : '');
  const [date, setDate] = useState(todayString());
  const [cycle, setCycle] = useState(asset.repeatCycleMonths != null ? String(asset.repeatCycleMonths) : '');
  const [error, setError] = useState('');

  function createNext() {
    setError('');
    const priceNum = price.trim() === '' ? null : Number(price.replace(/,/g, ''));
    if (priceNum !== null && (!Number.isFinite(priceNum) || priceNum < 0)) {
      setError('구매 가격은 0 이상의 숫자로 입력하십시오.');
      return;
    }
    if (!parseDateStrict(date)) {
      setError('구매일을 올바른 날짜로 입력하십시오.');
      return;
    }
    const cycleNum = cycle.trim() === '' ? null : Number(cycle);
    if (cycleNum !== null && (!Number.isInteger(cycleNum) || cycleNum < 1 || cycleNum > 600)) {
      setError('교체 주기는 1~600 사이의 개월 수로 입력하십시오.');
      return;
    }

    const now = new Date().toISOString();
    const groupKey = asset.repeatGroupKey ?? newId('rgroup');
    const maxIndex = group.reduce((m, a) => Math.max(m, Number(a.repeatIndex ?? 0)), 0);

    // 지금 기록은 사용 완료로 바꾸되, 묶음·주기 정보를 남깁니다.
    const updatedOld: Asset = {
      ...asset,
      status: 'used_up',
      repeatGroupKey: groupKey,
      repeatIndex: asset.repeatIndex ?? 1,
      repeatCycleMonths: cycleNum ?? asset.repeatCycleMonths,
      updatedAt: now,
      updatedBy: currentScope() ?? asset.updatedBy,
    };

    // 새 구매 내역은 같은 묶음의 다음 번호로 생성합니다. 정리·감가 관련 이전 값은 물려받지 않습니다.
    const next: Asset = {
      ...asset,
      id: newId('asset'),
      purchaseDate: date,
      purchasePrice: priceNum ?? undefined,
      status: 'in_use',
      repeatGroupKey: groupKey,
      repeatIndex: Math.max(maxIndex, Number(asset.repeatIndex ?? 0)) + 1,
      repeatCycleMonths: cycleNum ?? asset.repeatCycleMonths,
      useStartDate: date,
      warrantyEndDate: undefined,
      memo: undefined,
      closedAt: undefined,
      closedMethod: undefined,
      closeLog: undefined,
      remainingPrincipal: undefined,
      costHistory: undefined,
      createdAt: now,
      updatedAt: now,
      createdBy: currentScope() ?? asset.createdBy,
      updatedBy: currentScope() ?? asset.updatedBy,
    };

    const first = upsertAsset(updatedOld);
    if (!first.saved) {
      setError('저장하지 못했습니다. 잠시 뒤 다시 시도하십시오.');
      return;
    }
    const second = upsertAsset(next);
    if (!second.saved) {
      setError('새 구매 내역을 저장하지 못했습니다. 잠시 뒤 다시 시도하십시오.');
      return;
    }
    onReplaced(next.id);
  }

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">반복 구매</h3>
        {group.length > 1 ? <span className="num sub-2">지금까지 {group.length}번</span> : null}
      </div>
      <p className="sub mt-1.5">
        자주 사는 물건은 새 구매 내역을 생성해 교체 기록을 모아 둡니다. 새 내역을 생성하면 지금 기록은 「사용
        완료」 상태로 바뀌고 보유 중 집계에서 빠집니다.
      </p>

      {group.length > 1 ? (
        <>
          <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 rounded-[8px] bg-slate-50 px-3 py-2.5 text-[12px] text-slate-700">
            <div>
              <dt className="text-slate-500">구매 횟수</dt>
              <dd className="num mt-0.5 text-[13px] font-bold text-slate-900">{group.length}번</dd>
            </div>
            <div>
              <dt className="text-slate-500">누적 지출 금액</dt>
              <dd className="num mt-0.5 text-[13px] font-bold text-slate-900">{formatKrw(totalSpent)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">평균 교체 주기</dt>
              <dd className="num mt-0.5 text-[13px] font-bold text-slate-900">
                {avgIntervalMonths ? `${Math.round(avgIntervalMonths)}개월` : '-'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">다음 교체 예정일</dt>
              <dd className="num mt-0.5 text-[13px] font-bold text-slate-900">{nextDate ?? '-'}</dd>
            </div>
          </dl>

          <ul className="mt-2 space-y-1.5">
            {group.map((a, i) => (
              <li key={a.id}>
                <Link prefetch={false}
                  href={`/assets/view/?id=${encodeURIComponent(a.id)}`}
                  className={`flex items-center justify-between rounded-[8px] border px-3 py-2.5 active:bg-slate-50 ${
                    a.id === asset.id ? 'border-blue-200 bg-blue-50/60' : 'border-slate-200'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-bold text-slate-800">
                      {Number(a.repeatIndex ?? i + 1)}번째 구매
                      {a.id === asset.id ? ' · 지금 기록' : ''}
                    </span>
                    <span className="num sub-2 mt-0.5 block">{a.purchaseDate ?? '구매일 미입력'}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="num block text-[12px] font-bold text-slate-800">
                      {formatKrw(a.purchasePrice)}
                    </span>
                    <span className="block text-[10px] font-bold text-slate-500">
                      {STATUS_META[a.status]?.label ?? ''}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
        <p className="h-cap">새 구매 내역</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-600">구매 가격 (원)</span>
            <input
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="예: 39,800"
              className="num w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[14px]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-600">구매일</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[14px]"
            />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-600">교체 주기 (개월) · 선택</span>
          <input
            inputMode="numeric"
            value={cycle}
            onChange={(e) => setCycle(e.target.value)}
            placeholder="예: 6"
            className="num w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[14px]"
          />
          <span className="sub-2 mt-0.5 block">
            적어 두면 구매 간격을 바탕으로 다음 교체 예정일을 계산합니다.
          </span>
        </label>
        <button
          type="button"
          onClick={createNext}
          className="min-h-[46px] w-full rounded-[9px] bg-blue-700 text-[13.5px] font-bold text-white"
        >
          새 구매 내역 생성 · 지금 기록은 사용 완료
        </button>
        {error ? (
          <p role="alert" className="text-[12px] font-medium text-red-600">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
