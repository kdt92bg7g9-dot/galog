'use client';
import {useSessionDraft} from '@/lib/sessionDraft';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { Asset, AssetStatus } from '@/lib/types';
import { loadAssets } from '@/lib/storage';
import { CATEGORY_META, CATEGORY_KEYS, STATUS_META } from '@/lib/categories';
import { SHARE_FILTERS, cachedShareMap, filterByShare, loadShareMap, shareSummary, type ShareFilter, type ShareMap } from '@/lib/household';
import { formatKrw } from '@/lib/format';
import AssetCard from '@/components/AssetCard';
import BulkAssetsPanel from '@/components/BulkAssetsPanel';
import { sortByHeldFirst } from '@/lib/assetOrder';
import SegSelect from '@/components/SegSelect';

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [query, setQuery] = useSessionDraft('asset-search','');
  const [category, setCategory] = useSessionDraft<string>('asset-category','all');
  const [status, setStatus] = useSessionDraft<string>('asset-status','all');
  const [shareFilter, setShareFilter] = useSessionDraft<ShareFilter>('asset-share','all');
  const [shareMap, setShareMap] = useState<ShareMap>({});
  const [ready, setReady] = useState(false);
  // 여러 개를 선택하여 한 번에 처리하는 모드 (v2.1.8)
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  function toggleSelect(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function exitSelect() {
    setSelectMode(false);
    setSelected([]);
  }

  const refreshShares = useCallback(() => {
    setShareMap(cachedShareMap());
    void loadShareMap().then(setShareMap);
  }, []);

  // 홈에서 카테고리를 눌러 들어오면(?category=electronics) 그 카테고리만 보여 줍니다.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('category');
    if (wanted && CATEGORY_KEYS.includes(wanted as never)) setCategory(wanted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setAssets(loadAssets());
    setReady(true);
    refreshShares();
  }, [refreshShares]);

  useRemoteRefresh(()=>{
    setAssets(loadAssets());
    setReady(true);
    refreshShares();
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byShare = filterByShare(assets, shareMap, shareFilter);
    const matched = byShare.filter((a) => {
      if (category !== 'all' && a.category !== category) return false;
      if (status !== 'all' && a.status !== status) return false;
      if (!q) return true;
      return [a.name, a.brand, a.model, a.location].some((v) => (v ?? '').toLowerCase().includes(q));
    });
    // 판매·기부·폐기처럼 이미 끝난 자산은 목록 최하단로 보냅니다(지금 쓰는 것과 구분).
    return sortByHeldFirst(matched);
  }, [assets, query, category, status, shareFilter, shareMap]);

  const summary = useMemo(() => shareSummary(assets, shareMap), [assets, shareMap]);

  return (
    <main className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">자산</h2>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => (selectMode ? exitSelect() : setSelectMode(true))}
            aria-pressed={selectMode}
            className={`flex min-h-[36px] items-center rounded-[9px] border px-2.5 text-[12px] font-bold ${
              selectMode ? 'border-[#0C1E36] bg-[#0C1E36] text-white' : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            {selectMode ? '선택 종료' : '선택'}
          </button>
          <Link prefetch={false} href="/assets/bulk-edit/" className="flex min-h-[36px] items-center rounded-[9px] border border-slate-300 bg-white px-2 text-[12px] font-bold text-slate-700">일괄 수정</Link>
          <Link prefetch={false}
            href="/assets/bulk/"
            className="flex min-h-[36px] items-center rounded-[9px] border border-slate-300 bg-white px-2.5 text-[12.5px] font-bold text-slate-700"
          >
            일괄 등록
          </Link>
          <Link prefetch={false}
            href="/assets/new/"
            className="flex min-h-[36px] items-center rounded-[9px] bg-blue-700 px-3 text-[12.5px] font-bold text-white"
          >
            개별 등록
          </Link>
        </div>
      </div>

      <div className="space-y-2">
        <label className="block">
          <span className="sr-only">자산 검색</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름 · 브랜드 · 모델 · 위치"
            className="w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>

        {/* 개인 / 공동 구분 — 함께 쓰는 항목만 따로 볼 수 있습니다 */}
        <div className="flex gap-1.5" role="group" aria-label="공유 범위">
          {SHARE_FILTERS.map((f) => {
            const active = shareFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setShareFilter(f.key)}
                aria-pressed={active}
                className={`flex min-h-[34px] flex-1 items-center justify-center rounded-[9px] border text-[12.5px] font-bold ${
                  active
                    ? 'border-[#0C1E36] bg-[#0C1E36] text-white'
                    : 'border-slate-300 bg-white text-slate-600'
                }`}
              >
                {f.label}
                <span className="num ml-1 text-[11px] opacity-80">
                  {f.key === 'all' ? summary.total : f.key === 'shared' ? summary.shared : summary.total - summary.shared}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <SegSelect
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="카테고리"
            className="w-full min-w-0 rounded-[9px] border border-slate-300 bg-white px-2.5 py-2 text-[13.5px]"
          >
            <option value="all">모든 카테고리</option>
            {CATEGORY_KEYS.map((key) => (
              <option key={key} value={key}>
                {CATEGORY_META[key].label}
              </option>
            ))}
          </SegSelect>
          <SegSelect
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="상태"
            className="w-full min-w-0 rounded-[9px] border border-slate-300 bg-white px-2.5 py-2 text-[13.5px]"
          >
            <option value="all">모든 상태</option>
            {(Object.keys(STATUS_META) as AssetStatus[]).map((key) => (
              <option key={key} value={key}>
                {STATUS_META[key].label}
              </option>
            ))}
          </SegSelect>
        </div>
      </div>

      {category !== 'all' ? (
        <div className="flex items-center justify-between gap-2 rounded-[9px] bg-slate-100 px-3 py-2">
          <span className="min-w-0 truncate text-[12px] font-semibold text-slate-700">
            {CATEGORY_META[category as keyof typeof CATEGORY_META]?.label ?? category}만 보는 중
          </span>
          <button
            type="button"
            onClick={() => setCategory('all')}
            className="shrink-0 text-[12px] font-bold text-[#0C1E36] underline"
          >
            전체 보기
          </button>
        </div>
      ) : null}

      <div className="flex items-baseline justify-between">
        <p className="num sub">
          전체 {assets.length}건 중 {filtered.length}건
        </p>
        {summary.shared > 0 ? (
          <p className="num sub-2">
            공동 {summary.shared}개 · {formatKrw(summary.sharedPurchase)}
          </p>
        ) : null}
      </div>

      {ready && filtered.length === 0 ? (
        <p className="card px-4 py-6 text-center text-[12.5px] leading-5 text-slate-500">
          {assets.length === 0
            ? '등록된 자산이 없습니다.'
            : shareFilter === 'shared'
              ? '아직 함께 보는 자산이 없습니다. 자산을 열어 [자산 정보 공유]를 선택해 주시길 바랍니다.'
              : '조건에 맞는 자산이 없습니다.'}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {filtered.map((a) => (
            <li key={a.id} className="relative">
              <AssetCard asset={a} shareScope={shareMap[a.id]} />
              {selectMode ? (
                <button
                  type="button"
                  onClick={() => toggleSelect(a.id)}
                  aria-pressed={selected.includes(a.id)}
                  aria-label={`${a.name} 선택`}
                  className={`absolute inset-0 z-10 rounded-[12px] ${
                    selected.includes(a.id) ? 'bg-[#0C1E36]/5 ring-2 ring-inset ring-[#0C1E36]' : ''
                  }`}
                >
                  <span
                    aria-hidden
                    className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-[5px] border text-[11px] font-bold ${
                      selected.includes(a.id)
                        ? 'border-[#0C1E36] bg-[#0C1E36] text-white'
                        : 'border-slate-400 bg-white text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {selectMode ? (
        <>
          <div className="h-[92px]" aria-hidden />
          <BulkAssetsPanel
            assets={assets}
            selected={selected}
            onClear={exitSelect}
            onChanged={() => {
              setAssets(loadAssets());
              refreshShares();
            }}
          />
        </>
      ) : null}
    </main>
  );
}
