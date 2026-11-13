'use client';

// 홈(대시보드) 맨 위의 가계부 영역 — 이번 달 수입·지출·남은 돈을 한눈에.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { loadAssets, loadBook } from '@/lib/storage';
import { useRemoteRefresh } from '@/lib/useRemoteRefresh';
import { fixedForMonth, monthLabel, monthOf, monthSummary, spentDiff, todayText, type BookRow } from '@/lib/book';
import BookSummaryView from './BookSummaryView';

export default function BookHomePanel() {
  const [rows, setRows] = useState<BookRow[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [ready, setReady] = useState(false);
  function load() { setRows(loadBook()); setAssets(loadAssets()); setReady(true); }
  useEffect(() => {
    load();
    window.addEventListener('assetly-data-change', load);
    return () => window.removeEventListener('assetly-data-change', load);
  }, []);
  useRemoteRefresh(load);
  if (!ready) return null;

  const ym = monthOf(todayText());
  const summary = monthSummary(rows, ym, fixedForMonth(assets, ym));
  const empty = summary.count === 0 && summary.fixed === 0;
  return (
    <section className="card card-pad bk-home" data-ds-new="2026-11-13">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec" data-fold-label="가계부">가계부 · {monthLabel(ym)}</h3>
        <Link prefetch={false} href="/book/" className="bk-link">전체 보기</Link>
      </div>
      {empty ? (
        <p className="sub-2 mt-1.5">오늘 쓴 돈과 들어온 돈을 적어 보시길 바랍니다. 이번 달 수입·지출·남은 돈을 여기서 바로 보여 드립니다.</p>
      ) : (
        <>
          <BookSummaryView summary={summary} diff={spentDiff(rows, ym)} limit={3} />
          {summary.budgetTotal === 0 && !summary.categories.some((c) => c.budget > 0) && (
            <p className="bk-more">분류마다 한 달 예산을 정해 두면 얼마나 썼는지 여기서 먼저 보여 드리고, 예산의 절반·80%·전부를 쓰는 순간에 알려 드립니다. <Link prefetch={false} href="/book/" className="bk-link">예산 정하기</Link></p>
          )}
        </>
      )}
      <Link prefetch={false} href="/book/?add=1" className="bk-add">수입·지출 적기</Link>
    </section>
  );
}
