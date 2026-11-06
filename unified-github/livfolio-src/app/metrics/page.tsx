'use client';

// =====================================================================
// 지표 상세 — 홈에 보이는 숫자를 누르면 여기로 옵니다.
//
// 예전에는 "정리 3건", "검토 후보 5개" 같은 숫자만 있어서 무엇을 뜻하는지
// 알 수 없었습니다. 이 화면은 ① 이 숫자가 무슨 뜻인지 ② 어떤 조건으로
// 골랐는지 ③ 그 숫자에 들어간 자산 목록 을 함께 보여 줍니다.
// =====================================================================
import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { loadAssets, loadDisposals, loadMarketSamples, loadTransactions } from '@/lib/storage';
import { buildMetric } from '@/lib/metricLists';
import { useRemoteRefresh } from '@/lib/useRemoteRefresh';
import type { Asset, DisposalCase, DisposalTransaction, MarketSample } from '@/lib/types';

function MetricInner() {
  const params = useSearchParams();
  const key = params.get('key') ?? '';

  const [assets, setAssets] = useState<Asset[]>([]);
  const [disposals, setDisposals] = useState<DisposalCase[]>([]);
  const [tx, setTx] = useState<DisposalTransaction[]>([]);
  const [market, setMarket] = useState<MarketSample[]>([]);

  useEffect(() => {
    const load = () => {
      setAssets(loadAssets());
      setDisposals(loadDisposals());
      setTx(loadTransactions());
      setMarket(loadMarketSamples());
    };
    load();
    window.addEventListener('assetly-data-change', load);
    return () => window.removeEventListener('assetly-data-change', load);
  }, []);
  useRemoteRefresh(() => {
    setAssets(loadAssets());
    setDisposals(loadDisposals());
    setTx(loadTransactions());
    setMarket(loadMarketSamples());
  });

  const detail = useMemo(
    () => buildMetric(key, { assets, disposals, tx, market }),
    [key, assets, disposals, tx, market],
  );

  if (!detail) {
    return (
      <div className="card card-pad mt-3">
        <p className="text-[13px] font-bold text-slate-900">지원하지 않는 지표입니다.</p>
        <p className="sub-2 mt-1">홈으로 이동한 뒤 다시 눌러 주십시오.</p>
        <Link
          href="/"
          className="mt-3 flex min-h-[44px] items-center justify-center rounded-[10px] border border-slate-300 bg-white text-[13px] font-bold text-slate-800"
        >
          홈으로
        </Link>
      </div>
    );
  }

  const countLabel =
    detail.countsAs === 'money' ? '합계' : detail.countsAs === 'rate' ? '대상' : '개수';

  return (
    <div className="pb-4">
      {/* 머리 */}
      <div className="flex items-center gap-2 pt-3">
        <Link
          href="/"
          aria-label="홈으로"
          className="flex h-[32px] w-[32px] items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[15px] text-slate-600"
        >
          ‹
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-extrabold tracking-[-0.01em] text-slate-900">
            {detail.title}
          </h1>
          <p className="text-[10.5px] font-semibold text-slate-400">
            {countLabel} {detail.items.length}개
          </p>
        </div>
      </div>

      {/* 이 숫자가 무엇인지 */}
      <section className="card card-pad mt-3">
        <div className="h-cap">이 숫자는</div>
        <p className="mt-1 text-[12.5px] leading-5 text-slate-700">{detail.definition}</p>
        <div className="mt-2.5 rounded-[9px] bg-slate-50 px-2.5 py-2">
          <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
            선택 조건
          </div>
          <p className="mt-0.5 text-[11.5px] leading-4 text-slate-600">{detail.rule}</p>
        </div>
      </section>

      {/* 목록 */}
      <section className="card card-pad mt-2.5">
        <div className="flex items-baseline justify-between">
          <h2 className="h-sec">여기에 들어간 자산</h2>
          <span className="num text-[11px] font-bold text-slate-400">{detail.items.length}개</span>
        </div>

        {detail.items.length === 0 ? (
          <div className="mt-2">
            <p className="text-[12.5px] leading-5 text-slate-600">{detail.emptyText}</p>
            {detail.action ? (
              <Link
                href={detail.action.href}
                className="mt-2.5 flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#0C1E36] px-3 text-[13px] font-bold text-white"
              >
                {detail.action.label}
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            <ul className="mt-1.5">
              {detail.items.map((it, i) => (
                <li key={`${it.id}-${i}`} className="border-t border-slate-100 first:border-0">
                  <div className="flex items-center gap-2 py-2">
                    <Link href={it.href} className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-bold text-slate-900">{it.name}</div>
                      <div className="mt-0.5 break-keep text-[10.5px] leading-4 text-slate-500">
                        {it.reason}
                      </div>
                    </Link>
                    <div className="shrink-0 text-right">
                      {it.amount ? (
                        <div className="num text-[12px] font-extrabold text-slate-800">{it.amount}</div>
                      ) : null}
                      {it.action ? (
                        <Link
                          href={it.action.href}
                          className="mt-1 inline-flex min-h-[28px] items-center rounded-[7px] border border-slate-300 px-2 text-[10.5px] font-bold text-slate-700"
                        >
                          {it.action.label}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {detail.action ? (
              <Link
                href={detail.action.href}
                className="mt-2 flex min-h-[44px] items-center justify-center rounded-[10px] border border-slate-300 bg-white px-3 text-[12.5px] font-bold text-slate-800"
              >
                {detail.action.label}
              </Link>
            ) : null}
            <p className="sub-2 mt-2">
              목록은 저장된 기록에서 바로 계산합니다. 위의 개수와 이 목록의 길이는 항상 같습니다.
            </p>
          </>
        )}
      </section>
    </div>
  );
}

export default function MetricPage() {
  return (
    <Suspense
      fallback={
        <div className="card card-pad mt-3">
          <p className="sub-2">불러오는 중입니다.</p>
        </div>
      }
    >
      <MetricInner />
    </Suspense>
  );
}
