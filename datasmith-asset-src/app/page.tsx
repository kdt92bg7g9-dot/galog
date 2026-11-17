'use client';
import InsightSlot from '@/components/InsightSlot';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { Asset, DisposalCase, DisposalTransaction, MarketSample } from '@/lib/types';
import { loadAssets, loadDisposals, loadMarketSamples, loadPrefs, loadTransactions } from '@/lib/storage';
import { warrantyAlerts } from '@/lib/notify';
import { cachedShareMap, loadShareMap, loadSharedWithMe, sharedFixedCostTotal, type ShareMap, type SharedItem } from '@/lib/household';
import { computeDepreciation, depMethodFields } from '@/lib/depreciation';
import { CATEGORY_META, NON_DEPRECIATING_CATEGORIES } from '@/lib/categories';
import { formatKrwShort } from '@/lib/format';
import { computeModeProgress, type ModeSection } from '@/lib/modeProgress';
import { isCompleted } from '@/lib/disposal';
import { summarizeLedger } from '@/lib/ledger';
import AssetCard from '@/components/AssetCard';
import FixedCostPanel from '@/components/FixedCostPanel';
import BizLinkPanel from '@/components/BizLinkPanel';
import SharedHomePanel from '@/components/SharedHomePanel';
import BookHomePanel from '@/components/BookHomePanel';
import MoneyStatement from '@/components/MoneyStatement';
import InsightPanel from '@/components/InsightPanel';
import DonutChart from '@/components/DonutChart';
import ModeProgressPanel from '@/components/ModeProgressPanel';
import AppFooter from '@/components/AppFooter';
import FavoritesPanel from '@/components/FavoritesPanel';
import DisposalNudge from '@/components/DisposalNudge';
import { isHeld } from '@/lib/insights';
import { sortByHeldFirst } from '@/lib/assetOrder';

export default function HomePage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [disposals, setDisposals] = useState<DisposalCase[]>([]);
  const [tx, setTx] = useState<DisposalTransaction[]>([]);
  const [market, setMarket] = useState<MarketSample[]>([]);
  const [modeKey, setModeKey] = useState<string>('light');
  // 개인 / 공동 이름표용 — 저장된 공유 설정을 그대로 읽습니다(추측해서 만들지 않음).
  const [shareMap, setShareMap] = useState<ShareMap>({});
  // 함께 쓰는 사람이 나에게 공유한 항목 — 홈에서 바로 보이도록 서버에서 받아 옵니다.
  const [sharedItems, setSharedItems] = useState<SharedItem[]>([]);
  const [ready, setReady] = useState(false);

  function load() {
    setAssets(loadAssets());
    void warrantyAlerts(loadAssets());
    setDisposals(loadDisposals());
    setTx(loadTransactions());
    setMarket(loadMarketSamples());
    setModeKey(loadPrefs().primaryMode);
    setShareMap(cachedShareMap());
    void loadShareMap().then(setShareMap);
    setReady(true);
  }

  function loadShared() {
    // 로그인 전이거나 서버에 닿지 못하면 빈 목록으로 둡니다(없는 항목을 지어내지 않음).
    void loadSharedWithMe().then((res) => setSharedItems(res.ok ? res.data : []));
  }

  useEffect(() => {
    load();
    loadShared();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useRemoteRefresh(() => {
    load();
    loadShared();
  });

  const stats = useMemo(() => {
    const depreciable = assets.filter((a) => isHeld(a) && !NON_DEPRECIATING_CATEGORIES.includes(a.category));
    const totalPurchase = depreciable.reduce((s, a) => s + (a.purchasePrice ?? 0), 0);
    let totalEstimated = 0;
    let totalAccumulated = 0;
    for (const a of depreciable) {
      const d = computeDepreciation({
        purchasePrice: a.purchasePrice ?? null,
        purchaseDate: a.purchaseDate ?? null,
        usefulLifeYears: a.usefulLifeYears ?? null,
        residualValue: a.residualValue ?? 0,
        ...depMethodFields(a),
      });
      if (!d.ok) continue;
      totalEstimated += d.estimatedValue;
      totalAccumulated += d.accumulatedDepreciation;
    }
    const byCategory = Object.entries(
      assets.reduce<Record<string, number>>((acc, a) => {
        acc[a.category] = (acc[a.category] ?? 0) + 1;
        return acc;
      }, {}),
    );
    return { totalPurchase, totalEstimated, totalAccumulated, byCategory, count: assets.length };
  }, [assets]);

  // 모드별 점수·지표·화면 순서는 lib/modeProgress.ts 에서 계산합니다.
  const progress = useMemo(
    () => computeModeProgress(modeKey as never, { assets, disposals, tx, market }),
    [modeKey, assets, disposals, tx, market],
  );

  const ledger = summarizeLedger(tx);
  // 처분 완료 = '완료' 단계에 도달한 처분 기록의 수.
  // 상세 목록(/metrics?key=disposed)도 같은 기준으로 세므로 숫자와 목록이 어긋나지 않습니다.
  const completed = disposals.filter((d) => isCompleted(d)).length;
  const pending = disposals.filter((d) => !isCompleted(d)).length;

  // 위쪽 한 줄 요약 — 아래 카드에서 이미 계산한 값(보유 수·현재 가치·구매가·처분 준비)만 문장으로 묶습니다.
  const heldCount = assets.filter((a) => isHeld(a)).length;
  const glance = (() => {
    if (assets.length === 0) return '오늘 쓴 돈을 적으면 이번 달 남은 돈을, 가진 물건을 등록하면 지금 가치를 계산해 드립니다.';
    const gap = stats.totalPurchase > 0 ? Math.round((stats.totalEstimated / stats.totalPurchase - 1) * 100) : null;
    const val = gap === null ? '' : gap === 0 ? '로 구매가와 같고' : `로 구매가보다 ${Math.abs(gap)}% ${gap < 0 ? '낮고' : '높고'}`;
    const tail = pending > 0 ? `처분 준비 중인 자산이 ${pending}건 있습니다.` : '지금 챙길 처분 건은 없습니다.';
    return `보유 자산 ${heldCount}개의 현재 가치는 ${formatKrwShort(stats.totalEstimated)}${val || '이고'}, ${tail}`;
  })();
  // 한 줄 요약 속 값(개수·금액·%)은 누르면 그 값의 상세 목록으로 갑니다. 문장은 위 glance 와 같은 값으로 만듭니다.
  const glanceNode = (() => {
    if (assets.length === 0) return glance;
    const gap = stats.totalPurchase > 0 ? Math.round((stats.totalEstimated / stats.totalPurchase - 1) * 100) : null;
    const V = (key: string, text: string) => (
      <Link prefetch={false} href={`/metrics/?key=${key}`} className="glv">{text}</Link>
    );
    return (
      <>
        보유 자산 {V('all-assets', `${heldCount}개`)}의 현재 가치는 {V('value', formatKrwShort(stats.totalEstimated))}
        {gap === null ? '이고' : gap === 0 ? '로 구매가와 같고' : <>로 구매가보다 {V('depreciation', `${Math.abs(gap)}%`)} {gap < 0 ? '낮고' : '높고'}</>}
        , {pending > 0 ? <>처분 준비 중인 자산이 <Link prefetch={false} href="/disposals/" className="glv">{pending}건</Link> 있습니다.</> : '지금 챙길 처분 건은 없습니다.'}
      </>
    );
  })();

  // ── 화면 조각들 (모드에 따라 순서만 바뀝니다)
  const blocks: Record<ModeSection, React.ReactNode> = {
    holdings: (
      <section key="holdings" className="rounded-[12px] bg-[#0C1E36] px-4 py-4 text-white">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-slate-300">보유 자산</span>
          <span className="text-[11px] text-slate-300">Every Asset. One Place.</span>
        </div>
        <p className="num mt-1.5 text-[22px] font-extrabold leading-none tracking-[-0.03em]">
          {formatKrwShort(stats.totalPurchase)}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-2.5 border-t border-white/15 pt-3">
          <Metric label="자산" value={`${stats.count}개`} metricKey="all-assets" />
          <Metric label="현재 가치" value={formatKrwShort(stats.totalEstimated)} metricKey="value" />
          <Metric label="누적 감가상각" value={formatKrwShort(stats.totalAccumulated)} metricKey="depreciation" />
          <Metric label="처분 완료" value={`${completed}건`} metricKey="disposed" />
        </div>
      </section>
    ),
    statement: <MoneyStatement key="statement" ledger={ledger} completedCount={completed} pendingCount={pending} />,
    reminders: <InsightPanel key="reminders" />,
    categories: stats.byCategory.length > 0 ? (
      <section key="categories" className="card card-pad">
        <h3 className="h-sec">카테고리</h3>
        <div className="mt-3">
          <DonutChart label="카테고리별 자산 비중" centerTop={`${stats.count}개`} centerBottom="전체 자산"
            items={stats.byCategory.map(([key, count]) => ({ key, label: (CATEGORY_META[key as keyof typeof CATEGORY_META] ?? CATEGORY_META.other).label, value: count, href: `/assets/?category=${encodeURIComponent(key)}`, tip: `${count}개` }))} />
        </div>
        <ul className="mt-2">
          {stats.byCategory.map(([key, count]) => {
            const meta = CATEGORY_META[key as keyof typeof CATEGORY_META] ?? CATEGORY_META.other;
            return (
              <li key={key} className="border-t border-slate-100 first:border-0">
                {/* 카테고리를 누르면 그 카테고리만 모아 보여 줍니다 */}
                <Link prefetch={false}
                  href={`/assets/?category=${encodeURIComponent(key)}`}
                  className="flex min-h-[40px] items-center justify-between gap-2 py-[7px] active:opacity-70"
                  aria-label={`${meta.label} ${count}개만 보기`}
                >
                  <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-slate-700">
                    <span aria-hidden className="h-[3px] w-[3px] shrink-0 rounded-full" style={{ background: meta.color }} />
                    <span className="truncate">{meta.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="num text-[12.5px] font-bold text-slate-900">{count}</span>
                    <span aria-hidden className="text-[13px] leading-none text-slate-300">
                      ›
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    ) : null,
    recent: (
      <section key="recent">
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="h-sec">최근 자산</h3>
          <Link prefetch={false} href="/assets/" className="text-[11px] font-bold text-[#0C1E36]">
            전체
          </Link>
        </div>
        {ready && assets.length === 0 ? (
          <p className="card px-4 py-6 text-center text-[12.5px] leading-5 text-slate-500">
            등록된 자산이 없습니다.
            <br />
            아래 <strong className="text-slate-700">+ 개별 등록</strong>을 눌러 시작해 주시길 바랍니다.
          </p>
        ) : (
          <ul className="space-y-2">
            {sortByHeldFirst(assets).slice(0, 3).map((a) => (
              <li key={a.id}>
                <AssetCard asset={a} shareScope={shareMap[a.id]} />
              </li>
            ))}
          </ul>
        )}
      </section>
    ),
  };

  return (
    <main className="space-y-3">
      <section className="card card-pad" aria-label={glance} data-glance="asset"><p className="text-[13px] font-semibold leading-relaxed">{glanceNode}</p></section>
      {/* 가계부 — 이번 달 수입·지출·남은 돈(맨 위, 2026-11-13 대표 지시) */}
      <BookHomePanel />
      {/* 모드별 진행 카드 */}
      <ModeProgressPanel progress={progress} />

      {/* Saver Mode: 감가가 많이 진행된 자산 → 처분 화면으로 바로 */}
      <DisposalNudge />

      {/* 별을 눌러 둔 자산은 순서와 상관없이 위쪽에 모아 보여 줍니다 */}
      <FavoritesPanel />

      {/* 모드별 화면 조각 */}
      {progress.sections.map((s) => blocks[s])}

      <FixedCostPanel
        assets={assets}
        shareMap={shareMap}
        sharedFixed={{
          count: sharedItems.filter((i) => i.fixedCost && i.value).length,
          total: sharedFixedCostTotal(sharedItems),
        }}
      />

      {/* 매출·손익 연동: 내 사업장의 영업이익·사업 고정비(가계부 합계와 따로) */}
      <BizLinkPanel />

      {/* 함께 쓰는 사람이 나에게 공유한 항목 — 홈에서 바로 보입니다 */}
      <SharedHomePanel items={sharedItems} />

      <div className="grid grid-cols-2 gap-2">
        <Link prefetch={false}
          href="/assets/new/"
          className="flex min-h-[46px] items-center justify-center rounded-[10px] bg-[#0C1E36] text-[13.5px] font-extrabold text-white shadow-[0_3px_12px_rgba(12,30,54,0.35)]"
        >
          + 개별 등록
        </Link>
        <Link prefetch={false}
          href="/assets/bulk/"
          className="flex min-h-[46px] items-center justify-center rounded-[10px] bg-[#0C1E36] text-[13.5px] font-extrabold text-white shadow-[0_3px_12px_rgba(12,30,54,0.35)]"
        >
          + 일괄 등록
        </Link>
      </div>

      <Link prefetch={false} href="/settings/" className="flex min-h-[46px] flex-col items-center justify-center rounded-[10px] border border-slate-300 bg-white px-3">
        <span className="text-[13px] font-bold text-slate-900">목표 재설정</span>
        <span className="mt-0.5 text-[11px] font-medium text-slate-500">
          현재는 {progress.name.split(' · ')[0]}(으)로 설정되어 있습니다.
        </span>
      </Link>

      {/* 기록 조합 분석(2026-11-16): 가계부·자산 처분 기록을 하나·둘·셋씩 묶어 비교 — /asset-insight.js */}
      <InsightSlot svc="asset" />

      <AppFooter />
    </main>
  );
}

function Metric({ label, value, metricKey }: { label: string; value: string; metricKey?: string }) {
  const inner = (
    <>
      <div className="flex items-center gap-1">
        <span className="text-[11px] font-semibold text-slate-300">{label}</span>
        {metricKey ? (
          <span aria-hidden className="text-[11px] font-bold leading-none text-white/40">›</span>
        ) : null}
      </div>
      <div className="num mt-0.5 text-[13px] font-bold">{value}</div>
    </>
  );
  if (!metricKey) return <div>{inner}</div>;
  return (
    <Link prefetch={false} href={`/metrics/?key=${encodeURIComponent(metricKey)}`} className="block min-w-0">
      {inner}
    </Link>
  );
}
