'use client';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Asset, DisposalCase, DisposalTransaction } from '@/lib/types';
import { loadAssets, loadDisposals, loadTransactions } from '@/lib/storage';
import { getMethod, isCompleted, moneyTotals, progress } from '@/lib/disposal';
import { summarizeLedger } from '@/lib/ledger';
import { formatKrw, formatSignedKrw } from '@/lib/format';
import { CATEGORY_META } from '@/lib/categories';
import MoneyStatement from '@/components/MoneyStatement';
import BulkDisposalPanel from '@/components/BulkDisposalPanel';

export default function DisposalsPage() {
  const [list, setList] = useState<DisposalCase[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [tx, setTx] = useState<DisposalTransaction[]>([]);
  const [ready, setReady] = useState(false);
  // 여러 기록을 선택하여 한 번에 삭제하는 모드 (v2.1.9)
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  function toggleSelect(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function exitSelect() {
    setSelectMode(false);
    setSelected([]);
  }

  useEffect(() => {
    setList(loadDisposals());
    setAssets(loadAssets());
    setTx(loadTransactions());
    setReady(true);
  }, []);
  useRemoteRefresh(()=>{
    setList(loadDisposals());
    setAssets(loadAssets());
    setTx(loadTransactions());
    setReady(true);
  });

  const ledger = summarizeLedger(tx);
  const pending = list.filter((d) => !isCompleted(d)).length;
  const doneList = list.filter(isCompleted);

  return (
    <main className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">처분 기록</h2>
        <div className="flex shrink-0 gap-1.5">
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
          <Link prefetch={false} href="/disposals/methods/" className="btn-ghost">
            처분 방법 보기
          </Link>
        </div>
      </div>

      <MoneyStatement ledger={ledger} completedCount={ledger.count} pendingCount={pending} />

      <div className="grid grid-cols-2 gap-2">
        <div className="card px-3.5 py-3">
          <div className="h-cap">진행 중</div>
          <div className="num mt-1 text-[16px] font-bold text-slate-900">{pending}</div>
        </div>
        <div className="card px-3.5 py-3">
          <div className="h-cap">완료</div>
          <div className="num mt-1 text-[16px] font-bold text-slate-900">{doneList.length}</div>
        </div>
      </div>

      <section className="card card-pad">
        <h3 className="h-sec">방법별 차액</h3>
        {ledger.byMethod.length === 0 ? (
          <p className="sub mt-2">완료된 기록이 없습니다.</p>
        ) : (
          <ul className="mt-1">
            {ledger.byMethod.map((m) => (
              <li key={m.key} className="flex items-center justify-between border-t border-slate-100 py-2 first:border-0">
                <span className="flex items-baseline gap-1.5">
                  <span className="text-[12.5px] font-semibold text-slate-700">{m.label}</span>
                  <span className="num text-[11px] text-slate-400">{m.count}건</span>
                </span>
                <span
                  className={`num text-[12.5px] font-bold ${
                    m.net > 0 ? 'text-green-700' : m.net < 0 ? 'text-red-600' : 'text-slate-500'
                  }`}
                >
                  {formatSignedKrw(m.net)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="h-sec">기록 목록</h3>
        {selectMode ? (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelected(selected.length === list.length ? [] : list.map((d) => d.id))
              }
              className="text-[12px] font-bold text-[#0C1E36] underline"
            >
              {selected.length === list.length ? '선택 해제' : '모두 선택'}
            </button>
            <span className="num sub-2">{selected.length}건 선택</span>
          </div>
        ) : (
          <span className="num sub-2">전체 {list.length}건</span>
        )}
      </div>

      {ready && list.length === 0 ? (
        <p className="card px-4 py-6 text-center text-[12.5px] leading-5 text-slate-500">
          아직 처분 기록이 없습니다.
          <br />
          자산 상세에서 <strong className="text-slate-700">처분</strong>를 눌러 시작해 주시길 바랍니다.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {list.map((d) => {
            const spec = getMethod(d.method);
            const asset = assets.find((a) => a.id === d.assetId);
            const cat = asset ? CATEGORY_META[asset.category] ?? CATEGORY_META.other : CATEGORY_META.other;
            const bar = progress(spec, d.stage);
            const done = isCompleted(d);
            const t = moneyTotals(d);
            const kind = d.transferKind === 'paid' ? '유상' : d.transferKind === 'free' ? '무상' : '';
            return (
              <li key={d.id} className="relative">
                <Link prefetch={false}
                  href={`/disposals/view/?id=${encodeURIComponent(d.id)}`}
                  className="card relative block overflow-hidden py-3 pl-[15px] pr-4 active:bg-slate-50"
                >
                  <span aria-hidden className="absolute left-0 top-0 h-full w-[3px]" style={{ background: cat.color }} />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="truncate text-[13.5px] font-bold tracking-[-0.02em] text-slate-900">
                        {asset?.name ?? '삭제된 자산'}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {spec.label}
                        {kind ? ` · ${kind}` : ''}
                        {d.recipientName ? ` · ${d.recipientName}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-right">
                      <span
                        className={`num inline-block rounded-[5px] border px-1.5 py-0.5 text-[11px] font-bold ${
                          done
                            ? 'border-green-100 bg-green-50 text-green-800'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        {done ? '완료' : `${bar.current}/${bar.total} 단계`}
                      </span>
                      {d.editCount ? (
                        <span className="num mt-0.5 block text-[11px] font-bold text-amber-700">수정 {d.editCount}회</span>
                      ) : null}
                    </span>
                  </div>
                  <div className="mt-2 flex items-end justify-between border-t border-slate-100 pt-2">
                    <span className="num text-[11px] text-slate-400">
                      {t.income > 0 ? `+${formatKrw(t.income)}` : ''}
                      {t.cost > 0 ? ` -${formatKrw(t.cost)}` : ''}
                      {t.income === 0 && t.cost === 0 ? '금액 없음' : ''}
                    </span>
                    <span className="num text-[13px] font-bold text-slate-900">
                      {t.income > 0 || t.cost > 0 ? formatSignedKrw(t.net) : '-'}
                    </span>
                  </div>
                  {t.deposit > 0 || t.refund > 0 ? (
                    <p className="num mt-1 text-[11px] text-slate-400">
                      {t.deposit > 0 ? `보증금 ${formatKrw(t.deposit)}` : ''}
                      {t.deposit > 0 && t.refund > 0 ? ' · ' : ''}
                      {t.refund > 0 ? `환불 ${formatKrw(t.refund)}` : ''}
                    </p>
                  ) : null}
                </Link>
                {selectMode ? (
                  <button
                    type="button"
                    onClick={() => toggleSelect(d.id)}
                    aria-pressed={selected.includes(d.id)}
                    aria-label={`${asset?.name ?? '처분 기록'} 선택`}
                    className={`absolute inset-0 z-10 rounded-[12px] ${
                      selected.includes(d.id) ? 'bg-[#0C1E36]/5 ring-2 ring-inset ring-[#0C1E36]' : ''
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-[5px] border text-[11px] font-bold ${
                        selected.includes(d.id)
                          ? 'border-[#0C1E36] bg-[#0C1E36] text-white'
                          : 'border-slate-400 bg-white text-transparent'
                      }`}
                    >
                      ✓
                    </span>
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {selectMode ? (
        <>
          <div className="h-[92px]" aria-hidden />
          <BulkDisposalPanel
            selected={selected}
            onClear={exitSelect}
            onChanged={() => {
              setList(loadDisposals());
              setTx(loadTransactions());
            }}
          />
        </>
      ) : null}
    </main>
  );
}
