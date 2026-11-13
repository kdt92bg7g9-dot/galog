'use client';

// 홈 화면의 "월 고정비" 요약 — 고정비와 대출만 따로 모아 보여 줍니다.
// 값이 모자라 계산하지 못한 건은 0원으로 섞지 않고 따로 알려 줍니다.
// 각 줄 이름 앞에는 그 항목이 개인인지 공동인지 이름표를 붙입니다(저장된 공유 설정을 그대로 읽음).
//
// v2.1.11 추가
//   ① 전체 고정비 대비 각 항목의 비중(%)을 함께 적습니다. (모드와 무관하게 항상)
//   ② 비중이 큰 항목에는 "고정비 비중이 높습니다. 절감을 검토해 보시길 바랍니다"를 붙이고, 누르면 그 항목으로 갑니다.
//   ③ 금액을 올리거나 내린 기록이 있으면 최근 한 건을 ↑/↓ 로 보여 줍니다.
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { formatKrw } from '@/lib/format';
import { contractInfo, fixedCostSummary, fixedCostYearStats } from '@/lib/fixedCost';
import type { ShareMap } from '@/lib/household';
import ShareBadge from '@/components/ShareBadge';
import { isHighShare, lastCostChange, sharePercent, variableTrendSummary } from '@/lib/fixedCostInsights';

/** 화면에서도 같은 계산을 쓰도록 다시 내보냅니다. (계산은 lib/fixedCostInsights.ts) */
export { HIGH_SHARE_RATIO, lastCostChange, sharePercent } from '@/lib/fixedCostInsights';

export default function FixedCostPanel({
  assets,
  shareMap,
  sharedFixed,
}: {
  assets: Asset[];
  shareMap?: ShareMap;
  /** 함께 쓰는 사람이 공유한 고정비 합계 (내 합계와 섞지 않고 따로 보여 줍니다) */
  sharedFixed?: { count: number; total: number };
}) {
  const summary = fixedCostSummary(assets);
  const year = fixedCostYearStats(assets);
  const sharedTotal = sharedFixed?.total ?? 0;
  if (summary.items.length === 0 && summary.incomplete === 0 && sharedTotal <= 0) return null;

  const byId = new Map(assets.map((a) => [a.id, a]));

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">월 고정비</h3>
        <span className="chip">{summary.items.length}건</span>
      </div>

      <p className="num mt-1.5 text-[22px] font-extrabold leading-none tracking-[-0.03em] text-slate-900">
        {formatKrw(summary.total)}
      </p>
      <p className="sub-2 mt-1.5">
        고정비 {formatKrw(summary.subscriptions)} · 대출 {formatKrw(summary.loans)}
      </p>

      {year.yearTotal > 0 ? (
        <div className="mt-2 rounded-[8px] bg-slate-50 px-3 py-2.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[12px] text-slate-600">연간 고정비 (12개월 합계)</span>
            <span className="num text-[13.5px] font-bold text-slate-900">{formatKrw(year.yearTotal)}</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-[12px] text-slate-600">월평균{year.enteredMonths < 12 ? ` (입력 ${year.enteredMonths}개월 기준)` : ''}</span>
            <span className="num text-[12px] font-semibold text-slate-700">{formatKrw(year.avgEntered)}</span>
          </div>
          {year.maxMonth ? (
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-[12px] text-slate-600">최고 지출 월</span>
              <span className="num text-[12px] font-semibold text-slate-700">{year.maxMonth}월 {formatKrw(year.maxAmount)}</span>
            </div>
          ) : null}
          {year.minMonth ? (
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-[12px] text-slate-600">최저 지출 월</span>
              <span className="num text-[12px] font-semibold text-slate-700">{year.minMonth}월 {formatKrw(year.minAmount)}</span>
            </div>
          ) : null}
          <div className="mt-2 flex items-end gap-[3px]" aria-hidden="true">
            {year.perMonth.map((x) => {
              const h = year.maxAmount > 0 ? Math.max(2, Math.round((x.total / year.maxAmount) * 28)) : 2;
              return (
                <div
                  key={x.month}
                  title={`${x.month}월 ${formatKrw(x.total)}`}
                  style={{ height: h + 'px' }}
                  className={'flex-1 rounded-[2px] ' + (x.total > 0 ? 'bg-[#0C1E36]' : 'bg-slate-200')}
                />
              );
            })}
          </div>
          <p className="sub-2 mt-1">1월부터 12월까지 월별 고정비 추이입니다.</p>
        </div>
      ) : null}

      {(() => {
        // 매월 변동 항목 가운데 지난번보다 늘어난 것·줄어든 것을 한 줄로 알립니다(2026-11-13).
        const ts = variableTrendSummary(summary.items.map((it) => byId.get(it.assetId)));
        if (ts.up === 0 && ts.down === 0) return null;
        return (
          <p className={`mt-2 rounded-[8px] border px-3 py-2 text-[12px] font-bold leading-5 ${ts.net > 0 ? 'border-red-200 bg-red-50 text-[#B5342A]' : 'border-green-200 bg-green-50 text-green-800'}`}>
            매월 변동 항목: {ts.up > 0 ? `지난번보다 늘어난 항목 ${ts.up}개` : ''}{ts.up > 0 && ts.down > 0 ? ' · ' : ''}{ts.down > 0 ? `줄어든 항목 ${ts.down}개` : ''}
            {ts.net !== 0 ? ` · 합쳐서 ${formatKrw(Math.abs(ts.net))} ${ts.net > 0 ? '늘었습니다' : '줄었습니다'}` : ''}
          </p>
        );
      })()}
      {summary.items.length > 0 ? (
        <ul className="mt-2 border-t border-slate-200 pt-1">
          {summary.items.map((it) => {
            const pct = sharePercent(it.monthly, summary.total);
            const high = isHighShare(it.monthly, summary.total);
            const change = lastCostChange(byId.get(it.assetId));
            return (
              <li key={it.assetId} className="border-b border-slate-100 last:border-0">
                <Link
                  prefetch={false}
                  href={`/assets/view/?id=${encodeURIComponent(it.assetId)}`}
                  className="block py-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <ShareBadge scope={shareMap?.[it.assetId]} field="fixedCost" />
                        <span className="min-w-0 truncate text-[14px] font-semibold text-slate-900">{it.name}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-slate-500">
                        <span>{it.kind === 'loan' ? '대출' : '고정비'}</span>
                        {it.variability === 'yearly' ? (
                          <span className="rounded-[4px] bg-slate-100 px-1.5 py-[1px] text-[10px] font-bold text-[#0C1E36]">매년 변동</span>
                        ) : null}
                        {it.variability === 'variable' ? (
                          <span
                            className={
                              'rounded-[4px] px-1.5 py-[1px] text-[10px] font-bold ' +
                              (it.monthFilled ? 'bg-slate-100 text-[#0C1E36]' : 'bg-amber-50 text-amber-800')
                            }
                          >
                            {it.lastDate
                              ? `매월 변동 · 최근 ${it.lastDate.slice(2).replace(/-/g, '.')}`
                              : it.monthFilled ? '매월 변동' : '매월 변동 · 이번 달 미입력'}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="num text-[15px] font-bold leading-5 text-slate-900">{formatKrw(it.monthly)}</div>
                      <div className="num mt-0.5 flex items-center justify-end gap-1.5 text-[10.5px] text-slate-400">
                        {change ? (
                          <span className={`font-bold ${change.up ? 'text-[#B5342A]' : 'text-green-700'}`}>
                            {change.up ? '↑' : '↓'}
                            {formatKrw(change.diff)}
                          </span>
                        ) : null}
                        <span>비중 {pct > 0 ? pct + '%' : it.monthly > 0 ? '1% 미만' : '0%'}</span>
                      </div>
                    </div>
                  </div>
                  {(() => {
                    const ci = contractInfo(byId.get(it.assetId) as Asset);
                    if (!ci) return null;
                    const ratio = ci.started && ci.months > 0 ? Math.min(100, Math.round((ci.elapsed / ci.months) * 100)) : 0;
                    return (
                      <div className="mt-2">
                        {ci.started ? (
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`약정 ${ratio}% 경과`}>
                            <div className="h-full rounded-full bg-[#0C1E36]" style={{ width: ratio + '%' }} />
                          </div>
                        ) : null}
                        <div className="num mt-1 flex flex-wrap items-baseline justify-between gap-x-3 text-[11px] leading-4 text-slate-500">
                          <span>약정 {ci.months}개월 · 총 {formatKrw(ci.total)}</span>
                          {ci.started ? <span>{ci.elapsed}개월 경과 · 잔여 {ci.remaining}개월 ({formatKrw(ci.remainingAmount)})</span> : null}
                        </div>
                      </div>
                    );
                  })()}
                </Link>
                {high ? (
                  <Link prefetch={false}
                    href={`/assets/view/?id=${encodeURIComponent(it.assetId)}`}
                    className="mb-1.5 block rounded-[8px] bg-amber-50 px-2.5 py-1.5 text-[11px] leading-4 text-amber-800"
                  >
                    고정비 비중이 높습니다. 절감을 검토해 보시길 바랍니다 · {pct}%
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {summary.incomplete > 0 ? (
        <p className="mt-2 rounded-[8px] bg-amber-50 px-2.5 py-2 text-[11px] leading-4 text-amber-800">
          {summary.incomplete}건은 금액·기간이 비어 있어 합계에서 빠졌습니다. 그 자산을 열어 값을 입력해 주시길 바랍니다.
        </p>
      ) : null}

      {sharedTotal > 0 ? (
        <Link prefetch={false} href="/shared/" className="stmt-row mt-2 border-t border-slate-200 pt-2">
          <span className="stmt-label flex min-w-0 items-center gap-1.5">
            <ShareBadge scope={{ asset: false, fixedCost: true }} field="fixedCost" />
            <span className="truncate">함께 보는 고정비 {sharedFixed?.count ?? 0}건</span>
          </span>
          <span className="stmt-value num">{formatKrw(sharedTotal)}</span>
        </Link>
      ) : null}

      <p className="sub-2 mt-2 leading-4">
        입력한 결제 금액·주기·금리로 계산한 값입니다. 실제 청구서·은행 상환액과 다를 수 있습니다. 매월 변동 항목은 입력한 월별 금액으로 계산합니다.
      </p>
    </section>
  );
}
