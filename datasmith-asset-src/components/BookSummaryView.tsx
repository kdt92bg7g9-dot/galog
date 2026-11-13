'use client';

// 가계부 한 달 요약 — 수입·지출·남은 돈(큰 숫자)과 분류별 막대(예산이 있으면 예산 대비).
// 홈(대시보드)·가계부 화면·함께 보는 가계부가 같은 모양을 씁니다.
import { formatKrw } from '@/lib/format';
import type { MonthSummary } from '@/lib/book';

export default function BookSummaryView({ summary, diff, limit }: { summary: MonthSummary; diff?: number | null; limit?: number }) {
  const s = summary;
  const top = Math.max(1, ...s.categories.map((c) => Math.max(c.amount, c.budget)));
  const cats = limit ? s.categories.slice(0, limit) : s.categories;
  const rest = s.categories.length - cats.length;
  return (
    <div className="bk-sum">
      <div className="bk-tiles">
        <div className="bk-tile"><span className="bk-k">수입</span><b className="bk-v num">{formatKrw(s.income)}</b></div>
        <div className="bk-tile"><span className="bk-k">지출</span><b className="bk-v num">{formatKrw(s.expense)}</b>
          {s.fixed > 0 && <span className="bk-s num">고정비 {formatKrw(s.fixed)} 포함</span>}
        </div>
        <div className={'bk-tile bk-left' + (s.left < 0 ? ' bk-neg' : '')}><span className="bk-k">남은 돈</span><b className="bk-v num">{s.left < 0 ? '-' : ''}{formatKrw(Math.abs(s.left))}</b>
          {diff != null && diff !== 0 && <span className="bk-s num">지출이 지난달보다 {formatKrw(Math.abs(diff))} {diff > 0 ? '늘었습니다' : '줄었습니다'}</span>}
        </div>
      </div>

      {s.budgetPct != null && (
        <div className="bk-budget">
          <div className="bk-row"><span>한 달 예산 {formatKrw(s.budgetTotal)}</span>
            <b className={'num' + (s.expense > s.budgetTotal ? ' bk-over' : '')}>{s.expense > s.budgetTotal ? `${formatKrw(s.expense - s.budgetTotal)} 넘었습니다` : `${formatKrw(s.budgetTotal - s.expense)} 남았습니다`}</b></div>
          <div className="bk-bar"><i className={s.expense > s.budgetTotal ? 'bk-over-bg' : ''} style={{ width: Math.min(100, s.budgetPct) + '%' }} /></div>
        </div>
      )}

      {cats.length > 0 && (
        <ul className="bk-cats">
          {cats.map((c) => (
            <li key={c.key}>
              <div className="bk-row"><span>{c.label}</span>
                <b className={'num' + (c.over ? ' bk-over' : '')}>{formatKrw(c.amount)}{c.budget > 0 ? ` / ${formatKrw(c.budget)}` : ''}</b></div>
              <div className="bk-bar">
                <i className={c.over ? 'bk-over-bg' : ''} style={{ width: Math.min(100, c.budget > 0 ? (c.amount / c.budget) * 100 : (c.amount / top) * 100) + '%' }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {rest > 0 && <p className="bk-more">그 밖의 분류 {rest}개는 가계부에서 볼 수 있습니다</p>}
    </div>
  );
}
