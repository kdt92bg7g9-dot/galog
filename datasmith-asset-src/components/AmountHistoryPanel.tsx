'use client';

// 자산 상세 화면의 "금액 내역" — 날짜별로 쌓아 두면 가장 최근 값이 홈과 합계에 쓰입니다.
//  · 변동형 고정비: 월 납부액(관리비·전기료 등)
//  · 현금·투자자산: 잔액·평가금액 (가장 최근 값이 잔액·확인일을 바꿉니다)
import { useState } from 'react';
import type { Asset } from '@/lib/types';
import { upsertAsset } from '@/lib/storage';
import { latestEntry } from '@/lib/amountHistory';
import AmountHistoryEditor from '@/components/AmountHistoryEditor';
import { formatKrw } from '@/lib/format';

export function usesAmountHistory(asset: Asset): boolean {
  if (asset.category === 'cash' || asset.category === 'investment') return true;
  return (asset.category === 'fixedcost' || asset.category === 'subscription') && asset.amountVariability === 'variable';
}

export default function AmountHistoryPanel({ asset, onSaved }: { asset: Asset; onSaved: (a: Asset) => void }) {
  const [error, setError] = useState('');
  const isValueAsset = asset.category === 'cash' || asset.category === 'investment';
  const last = latestEntry(asset);

  function change(next: Record<string, number>) {
    let updated: Asset = { ...asset, amountHistory: next, updatedAt: new Date().toISOString() };
    if (isValueAsset) {
      const top = latestEntry({ amountHistory: next });
      if (top) updated = { ...updated, purchasePrice: top.amount, purchaseDate: top.date, purchaseDateUnknown: false };
    }
    const res = upsertAsset(updated);
    if (!res.saved) { setError('저장하지 못했습니다. 잠시 후 다시 시도하십시오.'); return; }
    setError('');
    onSaved(res.assets.find((a) => a.id === asset.id) ?? updated);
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
