'use client';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Asset, DisposalCase, DisposalTransaction } from '@/lib/types';
import { loadAssets, loadDisposals, loadTransactions, removeAsset, upsertAsset, newId } from '@/lib/storage';
import { categoryProfile, showsDisposal, showsMarket } from '@/lib/categoryFields';
import { remainingPrincipal } from '@/lib/windDown';
import WindDownPanel from '@/components/WindDownPanel';
import { CATEGORY_META, NON_DEPRECIATING_CATEGORIES, STATUS_META } from '@/lib/categories';
import { formatDate, formatKrw, formatSignedKrw } from '@/lib/format';
import { getMethod, isCompleted, moneyTotals } from '@/lib/disposal';
import DailyCostPanel from '@/components/DailyCostPanel';
import ValueSummary from '@/components/ValueSummary';
import RepeatPurchasePanel from '@/components/RepeatPurchasePanel';
import MarketPanel from '@/components/MarketPanel';
import AssetExtraPanel from '@/components/AssetExtraPanel';
import AmountHistoryPanel, { usesAmountHistory } from '@/components/AmountHistoryPanel';
import AssetSharePanel from '@/components/AssetSharePanel';
import CommentPanel from '@/components/CommentPanel';
import PinnedComment from '@/components/PinnedComment';
import FieldComments from '@/components/FieldComments';
import { cachedShareMap, loadShareMap, type ShareMap } from '@/lib/household';

function AssetDetail() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id') ?? '';
  const router = useRouter();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [disposals, setDisposals] = useState<DisposalCase[]>([]);
  const [tx, setTx] = useState<DisposalTransaction[]>([]);
  const [ready, setReady] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [shareMap, setShareMap] = useState<ShareMap>({});

  useEffect(() => {
    setAsset(loadAssets().find((a) => a.id === id) ?? null);
    setDisposals(loadDisposals().filter((d) => d.assetId === id));
    setTx(loadTransactions().filter((t) => t.assetId === id));
    setShareMap(cachedShareMap());
    void loadShareMap().then(setShareMap);
    setReady(true);
  }, [id]);
  useRemoteRefresh(()=>{
    setAsset(loadAssets().find((a) => a.id === id) ?? null);
    setDisposals(loadDisposals().filter((d) => d.assetId === id));
    setTx(loadTransactions().filter((t) => t.assetId === id));
    setReady(true);
  });

  if (!ready) return <p className="sub">불러오는 중입니다.</p>;

  if (!asset) {
    return (
      <main className="space-y-3">
        <p className="card px-4 py-6 text-center text-[12.5px] leading-5 text-slate-600">
          자산을 찾을 수 없습니다. 삭제되었거나 이 기기에 기록이 없습니다.
        </p>
        <Link prefetch={false} href="/assets/" className="block text-center text-[12.5px] font-bold text-blue-600">
          목록으로
        </Link>
      </main>
    );
  }

  const cat = CATEGORY_META[asset.category] ?? CATEGORY_META.other;
  const status = STATUS_META[asset.status] ?? STATUS_META.other;
  const noDep = NON_DEPRECIATING_CATEGORIES.includes(asset.category);
  // 자산(되팔 수 있는 것)에만 중고 시세와 처분 8가지를 보여 줍니다.
  const withMarket = showsMarket(asset.category);
  const withDisposal = showsDisposal(asset.category);
  const loanAssets = loadAssets().filter((a) => a.category === 'loan' && a.status !== 'closed');

  /** 정리 기록을 저장합니다. 실패하면 이유를 돌려줍니다. */
  function applyWindDown(result: { patch: Partial<Asset>; alsoUpdate?: { id: string; patch: Partial<Asset> }[] }): string | null {
    if (!asset) return '자산을 찾을 수 없습니다.';
    const merged = { ...asset, ...result.patch } as Asset;
    const saved = upsertAsset(merged);
    if (!saved.saved) return '저장하지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.';
    for (const item of result.alsoUpdate ?? []) {
      const target = saved.assets.find((a) => a.id === item.id);
      if (!target) continue;
      const done = upsertAsset({ ...target, ...item.patch } as Asset);
      if (!done.saved) return '연결된 대출 기록을 저장하지 못했습니다.';
    }
    if (result.patch.category === 'investment') {
      const now = new Date().toISOString();
      upsertAsset({
        id: newId('asset'),
        workspaceId: asset.workspaceId,
        name: merged.name,
        category: 'investment',
        purchasePrice: merged.purchasePrice,
        purchaseDate: merged.purchaseDate,
        quantity: 1,
        status: 'in_use',
        isPackage: false,
        createdAt: now,
        updatedAt: now,
        createdBy: asset.createdBy,
        updatedBy: asset.updatedBy,
      } as Asset);
    }
    setAsset({ ...merged, ...(result.alsoUpdate ? {} : {}) });
    setTx(loadTransactions().filter((t) => t.assetId === id));
    return null;
  }

  function onDelete() {
    if (!asset) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    if(loadDisposals().some(d=>d.assetId===asset.id)||loadTransactions().some(t=>t.assetId===asset.id)){window.alert('연결된 처분·장부 기록이 있습니다. 그 기록을 먼저 정리한 뒤 자산을 삭제해 주시길 바랍니다.');setConfirmDelete(false);return;}
    if(!removeAsset(asset.id).saved){window.alert('삭제하지 못했습니다. 다시 시도해 주시길 바랍니다.');return;}
    router.push('/assets/');
  }

  const kind = asset.status === 'sold' || asset.status === 'gifted' || asset.status === 'traded_in';

  return (
    <main className="space-y-3">
      <div className="flex items-center justify-between">
        <Link prefetch={false}
          href="/assets/"
          aria-label="뒤로"
          className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[13.5px] text-slate-600"
        >
          ←
        </Link>
        <div className="flex gap-1.5">
          <Link prefetch={false} href={`/assets/edit/?id=${encodeURIComponent(asset.id)}`} className="btn-ghost">
            수정
          </Link>
          <button
            type="button"
            onClick={onDelete}
            className="flex min-h-[38px] items-center rounded-[9px] border border-red-200 bg-white px-3 text-[12.5px] font-bold text-red-600"
          >
            {confirmDelete ? '한 번 더' : '삭제'}
          </button>
        </div>
      </div>

      {confirmDelete ? (
        <p className="rounded-[8px] border border-red-200 bg-red-50 px-3 py-2 text-[11.5px] leading-5 text-red-700">
          삭제는 계정과 다른 기기에도 반영됩니다. 연결된 처분·장부가 있으면 먼저 정리해야 합니다.
        </p>
      ) : null}

      {/* 각 줄을 누르면 그 줄에 코멘트·@부르기. 서버 준비 전에는 예전 코멘트 칸을 그대로 보여 줍니다. */}
      <FieldComments
        recordId={asset.id}
        mode="scope"
        legacy={<><PinnedComment recordId={asset.id} /><CommentPanel recordId={asset.id} /></>}
      >
      <section className="card card-pad">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span aria-hidden className="h-[5px] w-[5px] rounded-full" style={{ background: status.tone }} />
              <span className="text-[10px] font-bold uppercase tracking-[0.07em] text-slate-500">{status.label}</span>
            </div>
            <h2 className="mt-1 text-[16px] font-extrabold leading-6 tracking-[-0.02em] text-slate-900">{asset.name}</h2>
            <p className="mt-0.5 text-[11.5px] text-slate-500">
              {cat.label}
              {asset.brand ? ` · ${asset.brand}` : ''}
              {asset.model ? ` · ${asset.model}` : ''}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div className="h-cap">{asset.category === 'loan' ? '남은 원금' : asset.category === 'cash' ? '잔액' : (asset.category === 'fixedcost' || asset.category === 'subscription') ? '월 결제액' : asset.category === 'investment' ? '평가금액' : '구매가'}</div>
            <div className="num mt-0.5 text-[15px] font-bold text-slate-900">{formatKrw(asset.purchasePrice)}</div>
          </div>
        </div>

        <dl className="mt-3 border-t border-slate-200 pt-1">
          <Row label={asset.category === 'loan' ? '받은 날' : asset.category === 'cash' ? '잔액 확인일' : asset.category === 'subscription' ? '결제 시작일' : asset.category === 'investment' ? '매수일' : '구매일'} value={formatDate(asset.purchaseDate)} />
          {showsMarket(asset.category) ? <Row label="사용 시작일" value={formatDate(asset.useStartDate)} /> : null}
          {categoryProfile(asset.category).showQuantity ? <Row label="수량" value={`${asset.quantity}개`} /> : null}
          {asset.category !== 'loan' && asset.category !== 'cash' ? <Row label="보관 위치" value={asset.location ?? '-'} /> : null}
          {asset.category === 'loan' ? <Row label="남은 원금" value={formatKrWon(remainingPrincipal(asset))} tone="font-bold text-slate-900" /> : null}
          <Row label="최근 수정" value={formatDate(asset.updatedAt.slice(0, 10))} />
        </dl>
        {asset.memo ? (
          <p className="mt-2.5 whitespace-pre-wrap rounded-[8px] bg-slate-50 px-3 py-2.5 text-[11.5px] leading-5 text-slate-600">
            {asset.memo}
          </p>
        ) : null}
      </section>

      <AssetSharePanel
        assetId={asset.id}
        shareMap={shareMap}
        isFixedCost={asset.category === 'fixedcost' || asset.category === 'subscription' || asset.category === 'loan'}
        onChanged={() => {
          setShareMap(cachedShareMap());
          void loadShareMap().then(setShareMap);
        }}
      />

      {usesAmountHistory(asset) ? <AmountHistoryPanel asset={asset} onSaved={setAsset} /> : null}

      {noDep ? (
        <>
          <AssetExtraPanel asset={asset} />
          <WindDownPanel asset={asset} loans={loanAssets} onApply={applyWindDown} />
        </>
      ) : (
        <>
          <ValueSummary asset={asset} />
          <DailyCostPanel asset={asset} transactions={tx} />
        </>
      )}

      {/* 반복 구매 — 자주 사는 물건의 교체 기록을 모아 둡니다. */}
      {!noDep ? (
        <RepeatPurchasePanel
          asset={asset}
          onReplaced={(nextId) => router.push(`/assets/view/?id=${encodeURIComponent(nextId)}`)}
        />
      ) : null}

      {/* 중고 시세는 되팔 수 있는 자산에만 뜻이 있습니다. */}
      {withMarket ? <MarketPanel asset={asset} /> : null}

      {/* 이 자산에서 실제로 오간 돈 */}
      {tx.length > 0 ? (
        <section className="card card-pad">
          <div className="flex items-baseline justify-between">
            <h3 className="h-sec">이 자산의 거래</h3>
            <span className="num sub-2">{tx.length}건</span>
          </div>
          {tx.map((t) => {
            const spec = getMethod(t.method);
            const tk = t.transferKind === 'paid' ? '유상' : t.transferKind === 'free' ? '무상' : '';
            return (
              <div key={t.id} className="mt-2.5 border-t border-slate-200 pt-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] font-bold text-slate-800">
                    {spec.label}
                    {tk ? <span className="ml-1 font-medium text-slate-400">{tk}</span> : null}
                  </span>
                  <span className="num text-[11px] text-slate-400">{formatDate(t.occurredAt.slice(0, 10))}</span>
                </div>
                <dl className="mt-1">
                  {t.income > 0 ? <Row label="수입" value={`+${formatKrw(t.income)}`} tone="text-green-700" /> : null}
                  {t.cost > 0 ? <Row label="지출한 금액" value={`-${formatKrw(t.cost)}`} tone="text-red-600" /> : null}
                  {t.deposit > 0 ? <Row label="보증금" value={formatKrw(t.deposit)} tone="text-amber-800" /> : null}
                  {t.refund > 0 ? <Row label="환불금" value={formatKrw(t.refund)} tone="text-blue-600" /> : null}
                  <Row label="차액" value={formatSignedKrw(t.net)} tone="font-bold text-slate-900" />
                  <Row
                    label="구매가 대비"
                    value={t.realizedAmount === undefined ? '계산 불가' : formatSignedKrw(t.realizedAmount)}
                    tone={
                      t.realizedAmount !== undefined && t.realizedAmount > 0
                        ? 'text-green-700'
                        : t.realizedAmount !== undefined && t.realizedAmount < 0
                          ? 'text-red-600'
                          : 'text-slate-500'
                    }
                  />
                </dl>
              </div>
            );
          })}
        </section>
      ) : null}

      {withDisposal ? (
      <section className="card card-pad">
        <div className="flex items-baseline justify-between">
          <h3 className="h-sec">처분</h3>
          <Link prefetch={false} href="/disposals/" className="text-[11px] font-bold text-blue-600">
            처분 기록
          </Link>
        </div>
        <p className="sub mt-1.5">
          판매 · 양도 · 기부 · 보상판매 · 대여 · 재활용 · 폐기 · 반품의 8가지 방법으로 처리할 수 있습니다.
        </p>

        {disposals.length > 0 ? (
          <ul className="mt-2 space-y-1.5">
            {disposals.map((d) => {
              const spec = getMethod(d.method);
              const done = isCompleted(d);
              const t = moneyTotals(d);
              return (
                <li key={d.id}>
                  <Link prefetch={false}
                    href={`/disposals/view/?id=${encodeURIComponent(d.id)}`}
                    className="flex items-center justify-between rounded-[8px] border border-slate-200 px-3 py-2.5 active:bg-slate-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] font-bold text-slate-800">{spec.label}</span>
                      <span className="num sub-2 mt-0.5 block">
                        {done ? '완료' : '진행 중'}
                        {t.income > 0 || t.cost > 0 ? ` · ${formatSignedKrw(t.net)}` : ''}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-[5px] border px-1.5 py-0.5 text-[10px] font-bold ${
                        done ? 'border-green-100 bg-green-50 text-green-800' : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                    >
                      {done ? '완료' : '진행'}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}

        <Link prefetch={false}
          href={`/disposals/new/?assetId=${encodeURIComponent(asset.id)}`}
          className="btn-primary mt-3"
        >
          처분 시작
        </Link>
        <p className="sub-2 mt-2">
          마지막 확인은 직접 해야 완료됩니다. DATASMITH Asset가 대신 팔거나 버리지 않습니다.
          {kind ? '' : ''}
        </p>
      </section>
      ) : null}

      </FieldComments>
    </main>
  );
}

function formatKrWon(n: number): string {
  return formatKrw(n);
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="stmt-row">
      <dt className="stmt-label">{label}</dt>
      <dd className={`stmt-value num ${tone ?? 'text-slate-800'}`}>{value}</dd>
    </div>
  );
}

export default function AssetDetailPage() {
  return (
    <Suspense fallback={<p className="sub">불러오는 중입니다.</p>}>
      <AssetDetail />
    </Suspense>
  );
}
