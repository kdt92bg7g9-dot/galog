'use client';
import { confirmTwice } from '@/lib/confirmTwice';
import MoneyInput from '@/components/MoneyInput';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

// 중고 시세 조사
// 이 앱은 다른 사이트를 자동으로 긁어오지 않습니다(브라우저 보안 정책상 불가).
// 대신 ① 검색 링크를 눌러 바로 열고 ② 확인한 가격을 입력하면 ③ 통계·제안가를 계산합니다.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { Asset, MarketSample, PriceBasis } from '@/lib/types';
import { loadPrefs, marketSamplesFor, removeMarketSample, upsertMarketSample } from '@/lib/storage';
import { PRICE_BASIS_META, DOMESTIC_MARKETPLACES, OVERSEAS_MARKETPLACES, buildSearchQuery, buildOverseasQuery, newSampleId, priceStats, statsSentence, suggestPrice } from '@/lib/market';
import { computeDepreciation, depMethodFields } from '@/lib/depreciation';
import { formatKrw } from '@/lib/format';
import SegSelect from '@/components/SegSelect';

const SOURCE_OPTIONS = [
  '당근',
  '번개장터',
  '중고나라',
  '후르츠패밀리',
  '헬로마켓',
  '아이디어스',
  '필웨이',
  '알라딘·YES24',
  'eBay',
  '메르카리',
  'Yahoo 경매',
  'Vinted',
  '네이버 카페',
  '직접 확인',
  '기타',
];

export default function MarketPanel({ asset }: { asset: Asset }) {
  const [samples, setSamples] = useState<MarketSample[]>([]);
  const [ready, setReady] = useState(false);

  const [price, setPrice] = useState('');
  const [sourceUrl,setSourceUrl]=useState('');
  const [score,setScore]=useState<number|undefined>(undefined);
  const [basis, setBasis] = useState<PriceBasis>('asking_price');
  const [source, setSource] = useState('당근');
  const [conditionNote, setConditionNote] = useState('');
  const [message, setMessage] = useState('');
  // 해외 사이트는 수가 많아 처음에는 일부만 보여 주고, 필요할 때 펼칩니다.
  const [showAllOverseas, setShowAllOverseas] = useState(false);

  const load = useCallback(() => {
    setSamples(marketSamplesFor(asset.id));
    setReady(true);
  }, [asset.id]);

  useEffect(() => {
    load();
  }, [load]);

  useRemoteRefresh(()=>{void load();});

  const query = useMemo(() => buildSearchQuery(asset), [asset]);
  const overseasQuery = useMemo(() => buildOverseasQuery(asset), [asset]);
  const domestic = DOMESTIC_MARKETPLACES;
  const overseas = OVERSEAS_MARKETPLACES;
  const overseasShown = showAllOverseas ? overseas : overseas.slice(0, 6);
  const stats = useMemo(() => priceStats(samples), [samples]);

  const dep = useMemo(
    () =>
      computeDepreciation({
        purchasePrice: asset.purchasePrice ?? null,
        purchaseDate: asset.purchaseDate ?? null,
        usefulLifeYears: asset.usefulLifeYears ?? null,
        residualValue: asset.residualValue ?? 0,
        ...depMethodFields(asset),
      }),
    [asset],
  );

  const suggestion = useMemo(() => suggestPrice(stats, score), [stats,score]);

  function add() {
    const n = Number(price.replace(/[^0-9]/g, ''));
    if (!n || n <= 0) {
      setMessage('가격을 숫자로 입력해 주시길 바랍니다.');
      return;
    }
    const sample: MarketSample = {
      id: newSampleId(),
      assetId: asset.id,
      basis,
      price: n,
      sourceLabel: source,
      sourceUrl: /^https?:\/\//.test(sourceUrl)?sourceUrl:undefined,
      collectedAt: new Date().toISOString(),
      conditionNote: conditionNote.trim() || undefined,
    };
    if (!upsertMarketSample(sample)) {
      setMessage('저장하지 못했습니다. 기기 저장 공간을 확인해 주시길 바랍니다.');
      return;
    }
    setPrice('');
    setConditionNote('');
    setMessage('추가했습니다.');
    load();
    setTimeout(() => setMessage(''), 2000);
  }

  function toggleExclude(s: MarketSample) {
    upsertMarketSample({ ...s, excluded: !s.excluded });
    load();
  }

  function remove(id: string) {
    if (!confirmTwice('이 시세 기록')) return;
    removeMarketSample(id);
    load();
  }

  if (!ready) return null;

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">중고 시세</h3>
        <span className="num sub-2">{stats.count}건 확인</span>
      </div>

      {/* 1. 검색 링크 — 국내 */}
      <div className="mt-2 flex items-baseline justify-between">
        <span className="text-[11px] font-semibold text-slate-500">국내</span>
        <span className="num text-[10px] font-medium text-slate-400">{domestic.length}곳</span>
      </div>
      <div className="mt-1 grid grid-cols-3 gap-1.5">
        {domestic.map((m) => (
          <a
            key={m.key}
            href={m.href(query)}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[44px] flex-col items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[12px] font-bold leading-4 text-slate-800"
          >
            {m.name}
            <span className="text-[10px] font-medium text-slate-400">{m.note}</span>
          </a>
        ))}
      </div>
      <p className="sub-2 mt-1.5 leading-4">검색어: {query}</p>

      {/* 1-2. 해외 시세 — 영어 제품명이 결과가 잘 나옴 */}
      {overseas.length > 0 ? (
        <>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="text-[11px] font-semibold text-slate-500">해외</span>
            <button
              type="button"
              onClick={() => setShowAllOverseas((v) => !v)}
              className="min-h-[28px] text-[11px] font-semibold text-slate-500 underline"
            >
              {showAllOverseas ? '접기' : `${overseas.length}곳 모두 보기`}
            </button>
          </div>
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            {overseasShown.map((m) => (
              <a
                key={m.key}
                href={m.href(overseasQuery || query)}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[44px] flex-col items-center justify-center rounded-[9px] border border-slate-300 bg-slate-50 px-1 text-center text-[11px] font-bold leading-4 text-slate-800"
              >
                <span className="break-all">{m.name}</span>
                <span className="text-[10px] font-medium text-slate-400">{m.note}</span>
              </a>
            ))}
          </div>
          <p className="sub-2 mt-1 leading-4">해외 검색어: {overseasQuery || query}</p>
          <p className="sub-2 mt-0.5 leading-4">
            해외 가격은 환율·배송비·관세가 달라 국내 시세와 그대로 비교할 수 없습니다. 참고용으로만 보시길 바랍니다.
          </p>
        </>
      ) : null}

      {/* 2. 결과 요약 */}
      <div className="mt-3 rounded-[10px] bg-slate-50 px-3 py-2.5">
        <div className="text-[11px] font-semibold text-slate-500">가운데 값 (중앙값)</div>
        <div className="num mt-0.5 text-[21px] font-extrabold leading-none tracking-[-0.02em] text-slate-900">
          {stats.count > 0 ? formatKrw(stats.median) : '-'}
        </div>
        <p className="mt-1.5 text-[11.5px] leading-4 text-slate-600">{statsSentence(stats)}</p>
        {stats.count > 0 ? (
          <p className="sub-2 mt-1 leading-4">
            표본 충분도: <strong className="text-slate-700">{stats.reliability}</strong> · {stats.reliabilityWhy}
          </p>
        ) : null}
        <p className="sub-2 mt-1">표본 수에 따른 표시이며 가격 정확도·판매 성사를 보증하지 않습니다.</p>
      </div>

      <label className="mt-3 block text-sm">보유 자산 상태 <SegSelect aria-label="시세 상태 점수" className="ml-2 border rounded p-2" value={score??''} onChange={e=>setScore(e.target.value?Number(e.target.value):undefined)}><option value="">미확인 · 보정 없음</option>{[10,9,8,7,6,5,4,3,2,1].map(n=><option key={n} value={n}>{n}/10</option>)}</SegSelect></label>
      {/* 3. 제안 가격 */}
      {suggestion ? (
        <div className="mt-2">
          <div className="h-cap">계산해 본 판매가 · 실제 거래 보장 아님</div>
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            <PriceTile label="부르는 값" value={suggestion.ask} tone="ask" />
            <PriceTile label="기준" value={suggestion.base} tone="base" />
            <PriceTile label="빨리 팔기" value={suggestion.quick} tone="quick" />
          </div>
        </div>
      ) : null}

      {/* 4. 내 계산값과 비교 */}
      {stats.count > 0 && dep.ok ? (
        <div className="mt-2.5 flex items-baseline justify-between rounded-[9px] border border-slate-200 px-3 py-2">
          <span className="text-[11.5px] font-semibold text-slate-700">내 감가상각 계산값</span>
          <span className="num text-[12px] font-bold text-slate-900">
            {formatKrw(dep.estimatedValue)}
            <span className={`ml-1.5 text-[11px] ${stats.median > dep.estimatedValue ? 'text-red-600' : 'text-green-700'}`}>
              시세가 {formatKrw(Math.abs(stats.median - dep.estimatedValue))} {stats.median > dep.estimatedValue ? '높음' : '낮음'}
            </span>
          </span>
        </div>
      ) : null}

      {/* 5. 가격 추가 */}
      <div className="mt-3 border-t border-slate-200 pt-2.5">
        <div className="h-sec">확인한 가격 추가</div>
        <div className="mt-2 flex items-center gap-2">
          <MoneyInput
            ariaLabel="확인한 가격"
            value={price}
            onChange={setPrice}
            placeholder="예: 450,000"
            className="num min-w-0 flex-1"
          />
          <button
            type="button"
            onClick={add}
            className="act-btn act-primary shrink-0"
          >
            추가
          </button>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <SegSelect
            value={basis}
            onChange={(e) => setBasis(e.target.value as PriceBasis)}
            className="w-full min-w-0"
          >
            {PRICE_BASIS_META.map((b) => (
              <option key={b.key} value={b.key}>
                {b.short} · {b.label}
              </option>
            ))}
          </SegSelect>
          <SegSelect
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="w-full min-w-0"
          >
            {SOURCE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SegSelect>
        </div>

        <input
          type="text"
          value={conditionNote}
          onChange={(e) => setConditionNote(e.target.value)}
          placeholder="상태 메모 (예: 액정 기스, 배터리 89%) — 선택"
          className="mt-1.5 w-full rounded-[9px] border border-slate-300 px-3 py-2 text-[12.5px]"
        />

        {message ? (
          <p role="status" className="sub mt-1.5 rounded-[8px] bg-slate-50 px-2.5 py-1.5 text-slate-700">
            {message}
          </p>
        ) : null}
      </div>

      <label className="block mt-3"><span className="h-cap block">매물 원문 링크</span><input aria-label="매물 원문 링크" type="url" value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder="https://… (선택)" className="mt-1.5 w-full" /></label>
      {/* 6. 모은 가격 목록 */}
      {samples.length > 0 ? (
        <ul className="mt-2.5 border-t border-slate-200 pt-1">
          {samples.map((s) => {
            const meta = PRICE_BASIS_META.find((b) => b.key === s.basis);
            const isOutlier = stats.outlierIds.includes(s.id);
            return (
              <li key={s.id} className={`stmt-row ${s.excluded ? 'opacity-45' : ''}`}>
                <div className="min-w-0">
                  <div className="num text-[13px] font-bold text-slate-900">{formatKrw(s.price)}</div>
                  <div className="sub-2 truncate">
                    {s.sourceLabel} · {meta?.short ?? '참고'} · {s.collectedAt.slice(0,10)}
                    {s.conditionNote ? ` · ${s.conditionNote}` : ''}
                    {isOutlier ? ' · 확인 필요.' : ''}
                  </div>
                </div>
                {s.sourceUrl && /^https?:\/\//.test(s.sourceUrl)?<a className="text-xs text-blue-700" target="_blank" rel="noreferrer" href={s.sourceUrl}>원문</a>:null}
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => toggleExclude(s)}
                    className="min-h-[30px] rounded-[6px] border border-slate-300 px-2 text-[11px] font-bold text-slate-600"
                  >
                    {s.excluded ? '되돌리기' : '빼기'}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(s.id)}
                    aria-label="삭제"
                    className="min-h-[30px] rounded-[6px] border border-red-200 px-2 text-[11px] font-bold text-red-600"
                  >
                    삭제
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {stats.excludedCount > 0 ? (
        <p className="sub-2 mt-1.5 leading-4">
          통계에서 뺀 값 {stats.excludedCount}개 (내 계산값 포함)
        </p>
      ) : null}

      <p className="sub-2 mt-2 leading-4">
        직접 확인한 가격을 기록해 비교해 주시길 바랍니다. 시세 기록은 사진 포함 계정 백업에도 담깁니다.
      </p>
    </section>
  );
}

function PriceTile({ label, value, tone }: { label: string; value: number; tone: 'ask' | 'base' | 'quick' }) {
  const cls =
    tone === 'base' ? 'border-blue-700 bg-blue-50' : tone === 'ask' ? 'border-slate-200 bg-white' : 'border-slate-200 bg-white';
  return (
    <div className={`rounded-[9px] border px-2 py-2 ${cls}`}>
      <div className="text-[10px] font-semibold text-slate-500">{label}</div>
      <div className="num mt-0.5 text-[13px] font-extrabold leading-tight text-slate-900">{formatKrw(value)}</div>
    </div>
  );
}
