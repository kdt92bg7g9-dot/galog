'use client';

// 개별 등록 화면의 「기존 항목 불러오기」
//   관리비·전기료 같은 고정비나 통장·투자 잔액처럼 이미 등록된 항목은 새로 만들지 않고,
//   불러와서 날짜별 금액을 이어서 쌓습니다(가장 최근 날짜 금액이 홈에 보입니다).
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { loadAssets } from '@/lib/storage';
import { CATEGORY_META } from '@/lib/categories';
import { latestEntry } from '@/lib/amountHistory';
import { formatKrw } from '@/lib/format';
import AmountHistoryPanel, { usesAmountHistory } from '@/components/AmountHistoryPanel';

const GONE = new Set(['sold', 'gifted', 'traded_in', 'returned', 'donated', 'disposed', 'lost']);

export default function LoadExistingPanel() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Asset[]>([]);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Asset | null>(null);

  useEffect(() => {
    if (!open) return;
    setItems(loadAssets().filter((a) => usesAmountHistory(a) && !GONE.has(a.status)));
  }, [open]);

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return k ? items.filter((a) => a.name.toLowerCase().includes(k)) : items;
  }, [items, q]);

  function pick(a: Asset) {
    setSel(a);
  }

  function amountText(a: Asset): string {
    const last = latestEntry(a);
    const v = last ? last.amount : Number(a.purchasePrice ?? 0);
    return v > 0 ? formatKrw(v) : '금액 없음';
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-[52px] w-full flex-col items-center justify-center rounded-[10px] border border-[#17324F] bg-white px-3 text-[13px] font-bold text-[#17324F]">
        기존 항목 불러오기
        <span className="mt-0.5 text-[11px] font-medium text-slate-500">관리비·잔액 등 이미 있는 항목에 이번 금액을 이어서 쌓기</span>
      </button>
    );
  }

  return (
    <section className="card card-pad space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="h-sec">기존 항목 불러오기</h3>
        <button type="button" onClick={() => { setOpen(false); setSel(null); setQ(''); }} className="min-h-[32px] text-[12px] font-bold text-slate-500">
          닫기
        </button>
      </div>

      {sel ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-[10px] bg-slate-50 px-3 py-2">
            <div className="min-w-0">
              <div className="truncate text-[13.5px] font-extrabold text-slate-800">{sel.name}</div>
              <div className="sub-2">{CATEGORY_META[sel.category]?.label ?? ''} · 최근 {amountText(sel)}</div>
            </div>
            <button type="button" onClick={() => setSel(null)} className="min-h-[36px] shrink-0 rounded-[8px] border border-slate-300 px-3 text-[12px] font-bold text-slate-600">
              다른 항목
            </button>
          </div>
          <AmountHistoryPanel asset={sel} onSaved={(a) => { setSel(a); setItems((prev) => prev.map((x) => (x.id === a.id ? a : x))); }} />
          <Link prefetch={false} href={`/assets/view/?id=${encodeURIComponent(sel.id)}`} className="block text-center text-[12px] font-bold text-[#17324F] underline underline-offset-2">
            이 항목 상세 화면 열기
          </Link>
        </div>
      ) : (
        <>
          <p className="sub-2 leading-5">
            이미 등록한 고정비(관리비·전기료 등)와 현금·예금·투자자산을 고르면, 새로 만들지 않고 그 항목에 날짜별 금액을 이어서 쌓습니다.
          </p>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="항목 이름 검색"
            className="input w-full"
            aria-label="항목 이름 검색"
          />
          {shown.length ? (
            <ul className="max-h-[320px] divide-y divide-slate-100 overflow-auto rounded-[10px] border border-slate-200 bg-white">
              {shown.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => pick(a)} className="flex min-h-[52px] w-full items-center justify-between gap-2 px-3 py-2 text-left">
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-bold text-slate-800">{a.name}</span>
                      <span className="sub-2">{CATEGORY_META[a.category]?.label ?? ''}</span>
                    </span>
                    <span className="num shrink-0 text-[12.5px] font-bold text-slate-600">{amountText(a)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sub-2 rounded-[10px] bg-slate-50 px-3 py-3 text-center">
              {items.length ? '검색 결과가 없습니다.' : '불러올 항목이 없습니다. 고정비나 현금·투자자산을 먼저 등록해 주세요.'}
            </p>
          )}
        </>
      )}
    </section>
  );
}
