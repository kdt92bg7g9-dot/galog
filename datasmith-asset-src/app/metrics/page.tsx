'use client';

// =====================================================================
// 가치·비용 분석 + 지표 상세
//
// v2.6.0: /metrics/ 로 메뉴에서 들어오면(key 파라미터 없음) 「가치·비용 분석」
// 화면이 열립니다. ?key=… 로 들어오면 기존의 지표 상세 화면이 그대로 열립니다.
//
// 가치·비용 분석의 계산은 자산 상세·홈에서 쓰던 lib/depreciation.ts 의
// 정액법 참고용 추정을 그대로 사용합니다. 새로운 감가율이나 시장 가격을
// 만들어 내지 않고, 저장된 자산 기록(구매가·구매일·내용연수·잔존가치)만 씁니다.
// =====================================================================
import { Suspense, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { loadAssets, loadDisposals, loadMarketSamples, loadTransactions } from '@/lib/storage';
import { buildMetric } from '@/lib/metricLists';
import { isHeld } from '@/lib/insights';
import { NON_DEPRECIATING_CATEGORIES } from '@/lib/categories';
import { computeDepreciation, todayString, depMethodFields } from '@/lib/depreciation';
import { formatKrw, formatKrwShort } from '@/lib/format';
import { useRemoteRefresh } from '@/lib/useRemoteRefresh';
import type { Asset, DisposalCase, DisposalTransaction, MarketSample } from '@/lib/types';

// ---------------------------------------------------------------------
// 지표 상세 (기존 화면 — ?key= 있을 때)
// ---------------------------------------------------------------------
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
        <p className="sub-2 mt-1">홈으로 이동한 뒤 다시 눌러 주시길 바랍니다.</p>
        <Link prefetch={false}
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
        <Link prefetch={false}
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
          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-400">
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
              <Link prefetch={false}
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
                    <Link prefetch={false} href={it.href} className="min-w-0 flex-1">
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
                        <Link prefetch={false}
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
              <Link prefetch={false}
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

// ---------------------------------------------------------------------
// 가치·비용 분석 (v2.6.0 — key 없이 /metrics/ 로 들어온 때)
// ---------------------------------------------------------------------
type Range = 'all' | '1y' | '3y' | '5y';
const RANGES: { key: Range; label: string; years: number | null }[] = [
  { key: 'all', label: '전체', years: null },
  { key: '1y', label: '1년', years: 1 },
  { key: '3y', label: '3년', years: 3 },
  { key: '5y', label: '5년', years: 5 },
];

type AssetVal = {
  asset: Asset;
  purchasePrice: number;
  purchaseDate: string;
  estimated: number;
  accumulated: number;
};

/** 보유 자산 중 감가 추정이 가능한 것만 — lib/highDepreciation.ts 와 같은 기준. */
function valueRows(assets: Asset[], asOf: string): AssetVal[] {
  const today = todayString();
  const rows: AssetVal[] = [];
  for (const a of assets) {
    if (!isHeld(a)) continue;
    if (NON_DEPRECIATING_CATEGORIES.includes(a.category)) continue;
    const dep = computeDepreciation({
      purchasePrice: a.purchasePrice ?? null,
      purchaseDate: a.purchaseDate ?? null,
      usefulLifeYears: a.usefulLifeYears ?? null,
      residualValue: a.residualValue ?? 0,
      ...depMethodFields(a),
      asOf,
    });
    if (!dep.ok) continue;
    // 과거 시점 그래프에서는 그때 아직 사지 않은 자산을 포함하지 않습니다.
    if (asOf !== today && dep.purchaseDate > asOf) continue;
    rows.push({
      asset: a,
      purchasePrice: dep.purchasePrice,
      purchaseDate: dep.purchaseDate,
      estimated: dep.estimatedValue,
      accumulated: dep.accumulatedDepreciation,
    });
  }
  return rows;
}

function addMonthsYm(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** '2026-11' → 그 달의 마지막 날 '2026-11-30' */
function monthEnd(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

/** 축 눈금을 1·2·2.5·5×10ⁿ 중에 깔끔하게 올립니다. */
function niceCeil(v: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) {
    if (v <= m * p) return m * p;
  }
  return 10 * p;
}

type Point = { ym: string; v: number };

/** 저장된 기록만으로 그리는 가벼운 선 그래프 (라이브러리 추가 없이 SVG). */
function LineChart({ points, tone, name }: { points: Point[]; tone: 'value' | 'dep'; name: string }) {
  const W = 560;
  const H = 190;
  const PL = 54;
  const PR = 12;
  const PT = 12;
  const PB = 24;
  const stroke = tone === 'value' ? '#0C1E36' : '#b5342a';
  const fill = tone === 'value' ? 'rgba(12,30,54,0.06)' : 'rgba(181,52,42,0.07)';
  const maxV = Math.max(...points.map((p) => p.v), 1);
  const top = niceCeil(maxV);
  const x = (i: number) => PL + (i * (W - PL - PR)) / Math.max(points.length - 1, 1);
  const y = (v: number) => PT + (1 - v / top) * (H - PT - PB);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  const area = `${line}L${x(points.length - 1).toFixed(1)},${(H - PB).toFixed(1)}L${PL},${(H - PB).toFixed(1)}Z`;
  // x 축 눈금: 처음·중간·마지막 위주로 최대 5개
  const ticks: number[] = [];
  const tickCount = Math.min(5, points.length);
  for (let k = 0; k < tickCount; k++) {
    ticks.push(Math.round((k * (points.length - 1)) / Math.max(tickCount - 1, 1)));
  }
  const yTicks = [0, top / 2, top];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={`${name} 그래프`}>
      {yTicks.map((t, i) => (
        <g key={i}>
          <line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} stroke="#e3e6eb" strokeWidth="1" />
          <text x={PL - 6} y={y(t) + 3} textAnchor="end" fontSize="9" fill="#98a1b0">
            {formatKrwShort(Math.round(t))}
          </text>
        </g>
      ))}
      <path d={area} fill={fill} stroke="none" />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(0)} cy={y(points[0].v)} r="3" fill={stroke} />
      <circle cx={x(points.length - 1)} cy={y(points[points.length - 1].v)} r="3.5" fill={stroke} />
      {ticks.map((ti, k) => (
        <text
          key={k}
          x={x(ti)}
          y={H - 8}
          textAnchor={k === 0 ? 'start' : k === ticks.length - 1 ? 'end' : 'middle'}
          fontSize="9"
          fill="#98a1b0"
        >
          {points[ti].ym.slice(0, 4)}.{Number(points[ti].ym.slice(5, 7))}
        </text>
      ))}
    </svg>
  );
}

function Won({ v, size = 19, signed = false }: { v: number; size?: number; signed?: boolean }) {
  const n = Math.round(v);
  const body = signed
    ? `${n > 0 ? '+' : n < 0 ? '-' : ''}${Math.abs(n).toLocaleString('ko-KR')}`
    : n.toLocaleString('ko-KR');
  return (
    <span className="num font-extrabold leading-none tracking-[-0.02em] text-slate-900" style={{ fontSize: size }}>
      {body}
      <span className="ml-[3px] text-[11.5px] font-bold text-slate-400">원</span>
    </span>
  );
}

function MetricBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="t-note font-semibold text-slate-500">{label}</div>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function ValueCostAnalysis() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [range, setRange] = useState<Range>('all');

  useEffect(() => {
    const load = () => setAssets(loadAssets());
    load();
    window.addEventListener('assetly-data-change', load);
    return () => window.removeEventListener('assetly-data-change', load);
  }, []);
  useRemoteRefresh(() => setAssets(loadAssets()));

  const today = todayString();
  const rows = useMemo(() => valueRows(assets, today), [assets, today]);

  const series = useMemo(() => {
    if (rows.length === 0) return { points: [] as Point[], depPoints: [] as Point[], clamped: null as string | null };
    const todayYm = today.slice(0, 7);
    const chosen = RANGES.find((r) => r.key === range) ?? RANGES[0];
    const startYm = chosen.years ? addMonthsYm(todayYm, -chosen.years * 12) : null;
    const earliestYm = rows.map((r) => r.purchaseDate.slice(0, 7)).sort()[0];
    const fromYm = startYm ? (startYm > earliestYm ? startYm : earliestYm) : earliestYm;
    const totalMonths =
      (Number(todayYm.slice(0, 4)) - Number(fromYm.slice(0, 4))) * 12 +
      (Number(todayYm.slice(5, 7)) - Number(fromYm.slice(5, 7)));
    const step = totalMonths > 72 ? 3 : 1; // 6년을 넘으면 분기 간격으로 모아 그립니다.
    const calc = (ym: string): Point => {
      const asOf = ym === todayYm ? today : monthEnd(ym);
      const rs = valueRows(assets, asOf);
      return { ym, v: rs.reduce((s, r) => s + r.estimated, 0) };
    };
    const calcDep = (ym: string): Point => {
      const asOf = ym === todayYm ? today : monthEnd(ym);
      const rs = valueRows(assets, asOf);
      return { ym, v: rs.reduce((s, r) => s + r.accumulated, 0) };
    };
    const points: Point[] = [];
    const depPoints: Point[] = [];
    let ym = fromYm;
    while (ym < todayYm) {
      points.push(calc(ym));
      depPoints.push(calcDep(ym));
      ym = addMonthsYm(ym, step);
    }
    points.push(calc(todayYm));
    depPoints.push(calcDep(todayYm));
    return { points, depPoints, clamped: startYm && startYm < earliestYm ? earliestYm : null };
  }, [rows, assets, range, today]);

  const totalValue = rows.reduce((s, r) => s + r.estimated, 0);
  const totalPurchase = rows.reduce((s, r) => s + r.purchasePrice, 0);
  const totalDep = rows.reduce((s, r) => s + r.accumulated, 0);
  const rate = totalPurchase > 0 ? (totalValue / totalPurchase) * 100 : null;
  const byDep = [...rows].sort((a, b) => b.accumulated - a.accumulated);

  return (
    <div className="pb-4">
      <header className="pt-3">
        <Link prefetch={false} href="/" className="inline-flex min-h-[28px] items-center gap-1 text-[11.5px] font-bold text-slate-500">
          <span aria-hidden>←</span> 홈
        </Link>
        <h1 className="t-title mt-1">가치·비용 분석</h1>
        <p className="sub mt-1">가지고 있는 자산의 지금 가치와 줄어든 값(감가)을 정리합니다.</p>
      </header>

      {rows.length === 0 ? (
        <section className="card card-pad mt-3">
          <h2 className="h-sec">아직 계산할 수 있는 자산이 없습니다</h2>
          <p className="sub mt-2">
            구매가·구매일·내용연수가 입력된 보유 자산이 있으면 지금 가치와 누적 감가를 이 화면에서
            함께 보여 드립니다. 현금·예금·대출·고정비는 감가 계산 대상이 아닙니다.
          </p>
          <Link prefetch={false} href="/assets/new/" className="btn-primary mt-3">
            자산 등록하기
          </Link>
        </section>
      ) : (
        <>
          {/* 1. 숫자 — 현재 가치 · 구매 금액 · 누적 감가 · 가치 유지율 */}
          <section className="card card-pad mt-3">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
              <MetricBlock label="현재 자산 가치">
                <Won v={totalValue} />
              </MetricBlock>
              <MetricBlock label="총 구매 금액">
                <Won v={totalPurchase} />
              </MetricBlock>
              <MetricBlock label="누적 감가">
                <Won v={totalDep} />
              </MetricBlock>
              <MetricBlock label="가치 유지율">
                {rate === null ? (
                  <span className="text-[13px] font-bold text-slate-400">-</span>
                ) : (
                  <span className="num font-extrabold leading-none tracking-[-0.02em] text-slate-900" style={{ fontSize: 19 }}>
                    {rate.toFixed(1)}
                    <span className="ml-[3px] text-[11.5px] font-bold text-slate-400">%</span>
                  </span>
                )}
              </MetricBlock>
            </div>
            <p className="sub-2 mt-3">
              {rows.some((r) => r.asset.depMethod === 'rate' || r.asset.depMethod === 'manual')
                ? `보유 자산 ${rows.length}건 기준. 자산마다 고른 감가 방식(정액·정률·직접 입력 시세)으로 계산한 참고용 추정치이며, 회계·세무상 감가상각이나 실제 중고 시세가 아닙니다.`
                : `보유 자산 ${rows.length}건 기준. 자산 상세와 같은 정액법 참고용 추정치이며, 회계·세무상 감가상각이나 실제 중고 시세가 아닙니다.`}
            </p>
          </section>

          {/* 2. 기간 필터 — 기록이 있는 기간만 의미가 있습니다 */}
          <div className="mt-3 flex gap-1 rounded-[9px] border border-slate-200 bg-white p-[3px]" role="group" aria-label="분석 기간">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRange(r.key)}
                aria-pressed={range === r.key}
                className={`min-h-[30px] flex-1 rounded-[7px] text-[11.5px] font-bold ${
                  range === r.key ? 'bg-[#0C1E36] text-white' : 'text-slate-500'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          {series.clamped ? (
            <p className="sub-2 mt-1.5">
              기록이 {series.clamped.slice(0, 4)}년 {Number(series.clamped.slice(5, 7))}월부터 시작되어
              표시 기간을 그 이후로 맞췄습니다.
            </p>
          ) : null}

          {/* 3. 그래프 — 가치 변화 → 누적 감가 */}
          <section className="card card-pad mt-2.5">
            <h2 className="h-sec">자산 가치 변화</h2>
            {series.points.length >= 2 ? (
              <LineChart points={series.points} tone="value" name="자산 가치 변화" />
            ) : (
              <p className="sub mt-2">
                그래프를 그릴 만큼 기간이 쌓이지 않았습니다. 위의 현재 가치를 먼저 확인해 주시길 바랍니다.
              </p>
            )}
          </section>

          <section className="card card-pad mt-2.5">
            <h2 className="h-sec">누적 감가</h2>
            {series.depPoints.length >= 2 ? (
              <LineChart points={series.depPoints} tone="dep" name="누적 감가" />
            ) : (
              <p className="sub mt-2">
                그래프를 그릴 만큼 기간이 쌓이지 않았습니다. 위의 누적 감가를 먼저 확인해 주시길 바랍니다.
              </p>
            )}
          </section>

          {/* 4. 자산별 — 카드 목록 */}
          <section className="card card-pad mt-2.5">
            <h2 className="h-sec">자산별 가치</h2>
            {/* v2.34.2: 표 대신 카드 목록 — 가로 스크롤 없이 모든 폭에서 같은 구조 (PC는 열만 늘어남) */}
            <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {byDep.map((r) => (
                <li key={r.asset.id} className="rounded-[10px] border border-slate-100 px-3 py-2.5">
                  <Link prefetch={false}
                    href={`/assets/view/?id=${encodeURIComponent(r.asset.id)}`}
                    className="t-body fit block font-bold text-slate-900"
                  >
                    {r.asset.name}
                  </Link>
                  <dl className="mt-1.5 grid grid-cols-3 gap-2 text-right">
                    <div className="min-w-0 text-left">
                      <dt className="t-cap text-slate-400">구매가</dt>
                      <dd className="num fit text-[12px] font-semibold text-slate-600">
                        {r.purchasePrice.toLocaleString('ko-KR')}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="t-cap text-slate-400">현재가</dt>
                      <dd className="num fit text-[12px] font-bold text-slate-900">
                        {r.estimated.toLocaleString('ko-KR')}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="t-cap text-slate-400">감가</dt>
                      <dd
                        className="num fit text-[12px] font-bold"
                        style={{ color: r.accumulated > 0 ? 'var(--loss)' : 'var(--ink-4)' }}
                      >
                        {r.accumulated > 0 ? `-${r.accumulated.toLocaleString('ko-KR')}` : '0'}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
            <p className="sub-2 mt-2">
              감가 계산에 필요한 값(구매가·구매일·내용연수)이 없는 자산은 목록에 넣지 않았습니다.
            </p>
          </section>
        </>
      )}
    </div>
  );
}

// ?key= 가 있으면 기존 지표 상세, 없으면 가치·비용 분석 화면입니다.
function MetricRoute() {
  const params = useSearchParams();
  const key = params.get('key') ?? '';
  return key ? <MetricInner /> : <ValueCostAnalysis />;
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
      <MetricRoute />
    </Suspense>
  );
}
