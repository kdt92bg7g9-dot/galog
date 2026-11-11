'use client';

import { useEffect, useState } from 'react';
import type { Asset } from '@/lib/types';
import { computeDepreciation, todayString, depMethodFields } from '@/lib/depreciation';
import { formatKrw } from '@/lib/format';

export default function DepreciationPanel({ asset }: { asset: Asset }) {
  const [asOf, setAsOf] = useState(todayString());

  useEffect(() => {
    setAsOf(todayString());
  }, []);

  const result = computeDepreciation({
    purchasePrice: asset.purchasePrice ?? null,
    purchaseDate: asset.purchaseDate ?? null,
    usefulLifeYears: asset.usefulLifeYears ?? null,
    residualValue: asset.residualValue ?? 0,
    ...depMethodFields(asset),
    asOf,
  });

  return (
    <section className="card card-pad">
      <div className="flex items-center justify-between">
        <h3 className="h-sec">현재 가치</h3>
        <input
          type="date"
          value={asOf}
          onChange={(e) => setAsOf(e.target.value)}
          aria-label="계산 기준일"
          className="num rounded-[7px] border border-slate-300 px-2 py-1 text-[11px] text-slate-600"
        />
      </div>

      {result.ok ? (
        <>
          <div className="mt-3 rounded-[10px] bg-slate-50 px-3 py-3">
            <div className="h-cap">현재 가치</div>
            <div className="num mt-1 text-[18px] font-extrabold leading-none text-slate-900">
              {formatKrw(result.estimatedValue)}
            </div>
            <div className="sub-2 mt-1">
              구매가 {formatKrw(result.purchasePrice)} · 누적 감가상각 {formatKrw(result.accumulatedDepreciation)}
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <Cell label="하루" value={formatKrw(result.dailyDepreciation)} />
            <Cell label="1년" value={formatKrw(result.annualDepreciation)} />
            <Cell label="경과일" value={`${result.elapsedDays.toLocaleString('ko-KR')}일`} />
            {result.method === 'manual_market' ? (
              <Cell label="시세 입력일" value={result.marketValueAt ?? '-'} />
            ) : (
              <Cell label="잔존가치" value={formatKrw(result.residualValue)} />
            )}
          </div>

          {result.clampedToResidual ? (
            <p className="sub mt-2 rounded-[8px] bg-amber-50 px-2.5 py-2 text-amber-800">
              {result.method === 'declining_balance' ? '잔존가치 아래로는 줄지 않아 거기서 멈췄습니다.' : '내용연수를 지나 잔존가치에서 멈췄습니다.'}
            </p>
          ) : null}
          {result.clampedToPurchaseDate ? (
            <p className="sub mt-2 rounded-[8px] bg-amber-50 px-2.5 py-2 text-amber-800">
              기준일이 구매일보다 빨라 경과일을 0일로 두었습니다.
            </p>
          ) : null}

          <p className="sub-2 mt-2.5 border-t border-slate-200 pt-2">
            {result.method === 'declining_balance'
              ? `정률법(연 ${result.depRate}%)`
              : result.method === 'manual_market'
                ? '직접 입력한 시세'
                : '정액법'}{' '}
            · 기준 {result.asOf} · 회계·세무상 감가상각이 아니며 실제 중고 거래가도 아닙니다.
          </p>
        </>
      ) : (
        <div className="mt-3 rounded-[8px] bg-slate-50 px-3 py-2.5">
          <p className="sub text-slate-600">{result.message}</p>
          <p className="sub-2 mt-1">구매가·구매일·내용연수를 입력하면 계산합니다.</p>
        </div>
      )}
    </section>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="tile px-3 py-2">
      <div className="h-cap">{label}</div>
      <div className="num mt-0.5 text-[12.5px] font-bold text-slate-800">{value}</div>
    </div>
  );
}
