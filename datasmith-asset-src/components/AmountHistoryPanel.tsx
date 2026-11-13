'use client';

// 자산 상세 화면의 "금액 내역" — 날짜별로 쌓아 두면 가장 최근 값이 홈과 합계에 쓰입니다.
//  · 변동형 고정비: 월 납부액(관리비·전기료 등)
//  · 현금·투자자산: 잔액·평가금액 (가장 최근 값이 잔액·확인일을 바꿉니다)
import { useState } from 'react';
import type { Asset } from '@/lib/types';
import { upsertAsset } from '@/lib/storage';
import { isValidDateKey, latestEntry, todayKey, withEntry } from '@/lib/amountHistory';
import AmountHistoryEditor from '@/components/AmountHistoryEditor';
import { formatKrw } from '@/lib/format';
import { variableTrend } from '@/lib/fixedCostInsights';

export function usesAmountHistory(asset: Asset): boolean {
  if (asset.category === 'cash' || asset.category === 'investment') return true;
  // 고정비는 모두 카드가 보입니다. 매월 변동이 아니면 「매월 변동으로 바꾸기」 안내가 먼저 나옵니다.
  return asset.category === 'fixedcost' || asset.category === 'subscription';
}

export default function AmountHistoryPanel({ asset, onSaved }: { asset: Asset; onSaved: (a: Asset) => void }) {
  const [error, setError] = useState('');
  const isValueAsset = asset.category === 'cash' || asset.category === 'investment';
  const last = latestEntry(asset);

  const isFixed = asset.category === 'fixedcost' || asset.category === 'subscription';
  const notVariable = isFixed && asset.amountVariability !== 'variable';
  const [confirming, setConfirming] = useState(false);

  /** 매월 동일 → 매월 변동. 지금 금액이 있으면 그 값을 첫 내역으로 남깁니다(없는 값은 지어내지 않음). */
  function convert() {
    const price = Number(asset.purchasePrice ?? 0);
    const date = isValidDateKey(asset.purchaseDate) && !asset.purchaseDateUnknown && (asset.purchaseDate as string) <= todayKey() ? (asset.purchaseDate as string) : todayKey();
    const seed = asset.billingCycle === 'monthly' || !asset.billingCycle ? withEntry(undefined, date, price) : null;
    const updated: Asset = { ...asset, amountVariability: 'variable', amountHistory: seed ?? {}, updatedAt: new Date().toISOString() };
    const res = upsertAsset(updated);
    if (!res.saved) { setError('저장하지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.'); return; }
    setError(''); setConfirming(false);
    onSaved(res.assets.find((a) => a.id === asset.id) ?? updated);
  }

  function change(next: Record<string, number>) {
    let updated: Asset = { ...asset, amountHistory: next, updatedAt: new Date().toISOString() };
    if (isValueAsset) {
      const top = latestEntry({ amountHistory: next });
      if (top) updated = { ...updated, purchasePrice: top.amount, purchaseDate: top.date, purchaseDateUnknown: false };
    }
    const res = upsertAsset(updated);
    if (!res.saved) { setError('저장하지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.'); return; }
    setError('');
    onSaved(res.assets.find((a) => a.id === asset.id) ?? updated);
  }

  if (notVariable) {
    const yearly = asset.amountVariability === 'yearly';
    const hasContract = Number(asset.contractMonths ?? 0) > 0;
    return (
      <section className="card card-pad">
        <h3 className="h-sec">월 납부액 내역</h3>
        <p className="sub-2 mb-2 mt-1">
          {yearly
            ? '이 항목은 「매년 변동」 방식입니다. 해마다 낸 금액은 자산 수정 화면의 연도별 금액에 적습니다.'
            : '이 항목은 「매월 동일」 방식이라 금액이 항상 같습니다. 관리비·전기료처럼 매달 달라지는 비용이라면 「매월 변동」으로 바꾸고, 낸 금액을 날짜별로 쌓아 가시길 바랍니다.'}
        </p>
        {!yearly && !hasContract ? (
          confirming ? (
            <div className="space-y-2 rounded-[10px] bg-slate-50 p-2.5">
              <p className="text-[12px] leading-5 text-slate-700">
                매월 변동으로 바꿉니다. 지금 금액({formatKrw(asset.purchasePrice)})이 첫 내역으로 남고, 이후 가장 최근 금액이 월 고정비가 됩니다.
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={convert} className="act-btn act-primary flex-1">바꾸기</button>
                <button type="button" onClick={() => setConfirming(false)} className="act-btn act-sub flex-1">취소</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="act-btn act-line w-full">
              매월 변동으로 바꾸고 내역 쌓기
            </button>
          )
        ) : null}
        {hasContract && !yearly ? <p className="sub-2">약정 기간이 있는 항목은 금액이 정해져 있어 바꾸지 않습니다.</p> : null}
        {error ? <p className="mt-2 text-[12px] font-bold text-red-600" role="alert">{error}</p> : null}
      </section>
    );
  }

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="h-sec">{isValueAsset ? '잔액·평가금액 내역' : '월 납부액 내역'}</h3>
        {last ? <span className="num sub-2">최근 {formatKrw(last.amount)}</span> : null}
      </div>
      <p className="sub-2 mb-2 mt-1">
        {isValueAsset
          ? '날짜별로 쌓아 두면 가장 최근 값이 잔액으로 쓰입니다. 이전 값은 그대로 남습니다.'
          : '매달 낸 금액을 날짜별로 쌓아 두면 가장 최근 값이 월 고정비로 쓰이고, 월별 통계에도 반영됩니다.'}
      </p>
      {(() => {
        // 매월 변동 항목: 지난번보다 늘었는지·줄었는지 먼저 보여 줍니다(2026-11-13).
        const t = isValueAsset ? null : variableTrend(asset);
        if (!t) return null;
        const up = t.diff > 0, same = t.diff === 0;
        const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
        return (
          <div className={`mb-2.5 rounded-[10px] border px-3 py-2.5 ${same ? 'border-slate-200 bg-slate-50' : up ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'}`} data-fc-skip>
            <p className={`text-[13px] font-bold leading-5 ${same ? 'text-slate-700' : up ? 'text-[#B5342A]' : 'text-green-800'}`}>
              {same ? '지난번과 같습니다.' : `지난번보다 ${formatKrw(Math.abs(t.diff))}${t.pct !== null ? ` (${Math.abs(t.pct)}%)` : ''} ${up ? '늘었습니다.' : '줄었습니다.'}`}
            </p>
            <p className="num mt-0.5 text-[11.5px] leading-5 text-slate-600">
              {md(t.prevDate)} {formatKrw(t.prev)} → {md(t.curDate)} {formatKrw(t.cur)}
            </p>
            {t.avg !== null && t.avgPct !== null ? (
              <p className="num mt-0.5 text-[11.5px] leading-5 text-slate-600">
                그 전 {t.avgCount}번 평균 {formatKrw(t.avg)}{t.avgPct === 0 ? '과 같은 수준입니다.' : `보다 ${Math.abs(t.avgPct)}% ${t.avgPct > 0 ? '많습니다.' : '적습니다.'}`}
              </p>
            ) : null}
          </div>
        );
      })()}
      <AmountHistoryEditor
        value={asset.amountHistory}
        onChange={change}
        amountLabel={isValueAsset ? '잔액·평가금액' : '낸 금액'}
        addLabel={isValueAsset ? '잔액 내역 추가' : '이번 금액 추가'}
      />
      {error ? <p className="mt-2 text-[12px] font-bold text-red-600" role="alert">{error}</p> : null}
    </section>
  );
}
