'use client';

// 홈(대시보드) 맨 위의 가계부 영역 — 이번 달 수입·지출·남은 돈을 한눈에.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { loadAssets, loadBook, removeBookRow } from '@/lib/storage';
import { formatKrw } from '@/lib/format';
import { useRemoteRefresh } from '@/lib/useRemoteRefresh';
import { assetNewHref, assetSource, categoryLabel, fixedForMonth, isAssetable, monthLabel, monthOf, monthSummary, spentDiff, todayText, type BookEntry, type BookRow } from '@/lib/book';
import BookSummaryView from './BookSummaryView';

export default function BookHomePanel() {
  const [rows, setRows] = useState<BookRow[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [ready, setReady] = useState(false);
  const [armed, setArmed] = useState<string | null>(null);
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
  /* 최근에 적은 기록(2026-11-16 대표 지시 「등록·관리·수정이 쉬워야」): 대시보드에서 최근 5건을 보고 바로 고치거나 지웁니다.
     고치기는 가계부의 수정 칸(?edit=), 지우기는 가계부와 같이 두 번 눌러 지웁니다. */
  const recent = (rows.filter((r) => r.type === 'entry') as BookEntry[])
    .slice().sort((a, b) => ((b.updatedAt || b.createdAt) > (a.updatedAt || a.createdAt) ? 1 : -1)).slice(0, 5);
  function del(id: string) {
    if (armed !== id) { setArmed(id); return; }
    const res = removeBookRow(id);
    if (res.saved) setRows(res.rows);
    setArmed(null);
  }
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
      {recent.length > 0 && (
        <div className="bk-recent" data-ds-new="2026-11-16">
          <h4 className="bk-rh">최근에 적은 기록</h4>
          <ul>
            {recent.map((e) => (
              <li key={e.id} className="bk-item">
                <div className="bk-it"><b>{categoryLabel(e.category)}</b><span>{e.date.slice(5).replace('-', '/')}{e.memo ? ' · ' + e.memo : ''}</span></div>
                <b className={'num bk-amt ' + (e.kind === 'income' ? 'bk-in' : '')}>{e.kind === 'income' ? '+' : '-'}{formatKrw(e.amount)}</b>
                <div className="bk-ops">
                  {/* 지출 → 물건(2026-11-18 대표 지적: 여기에는 「물건으로」가 없었음) — 가계부 목록과 같은 기준 */}
                  {isAssetable(e, rows) ? (() => {
                    const x = assetSource(e, rows), has = assets.find((v) => v.name === x.name && v.purchasePrice === x.price && v.purchaseDate === x.date);
                    return has
                      ? <Link prefetch={false} href={'/assets/view/?id=' + encodeURIComponent(has.id)} className="btn-mini-ghost">물건 보기</Link>
                      : <Link prefetch={false} href={assetNewHref(x)} className="btn-mini-ghost">물건으로</Link>;
                  })() : null}
                  <Link prefetch={false} href={'/book/?edit=' + encodeURIComponent(e.id)} className="btn-mini-ghost">고치기</Link>
                  <button type="button" className={'btn-mini-ghost' + (armed === e.id ? ' bk-danger' : '')} onClick={() => del(e.id)}>{armed === e.id ? '한 번 더 누르면 지웁니다' : '지우기'}</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Link prefetch={false} href="/book/?add=1" className="bk-add">수입·지출 적기</Link>
    </section>
  );
}
