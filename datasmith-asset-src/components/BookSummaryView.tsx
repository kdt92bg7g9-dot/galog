'use client';

// 가계부 한 달 요약 — ① 예산 현황(예산을 정한 분류와 전체 예산) ② 수입·지출·남은 돈 ③ 예산 없이 쓴 분류.
//   (2026-11-13 대표 지시: 예산을 정했다면 예산 현황을 가장 먼저, 수입·지출·남은 돈은 그 아래)
// 홈(대시보드)·가계부 화면·함께 보는 가계부가 같은 모양을 씁니다.
import { formatKrw } from '@/lib/format';
import type { CategoryLine, MonthSummary } from '@/lib/book';

function BudgetRow({ label, amount, budget }: { label: string; amount: number; budget: number }) {
  const pct = Math.round((amount / budget) * 100);
  const over = amount > budget;
  const warn = !over && pct >= 80;
  return (
    <li>
      <div className="bk-row"><span>{label}</span>
        <b className={'num' + (over ? ' bk-over' : '')}>{formatKrw(amount)} / {formatKrw(budget)}</b></div>
      <div className="bk-bar"><i className={over ? 'bk-over-bg' : warn ? 'bk-warn-bg' : ''} style={{ width: Math.min(100, pct) + '%' }} /></div>
      <div className={'bk-state num' + (over ? ' bk-over' : '')}>{pct}% 사용 · {over ? `${formatKrw(amount - budget)} 넘었습니다` : `${formatKrw(budget - amount)} 남았습니다`}</div>
    </li>
  );
}

export default function BookSummaryView({ summary, diff, limit }: { summary: MonthSummary; diff?: number | null; limit?: number }) {
  const s = summary;
  const withBudget: CategoryLine[] = s.categories.filter((c) => c.budget > 0);
  const noBudget: CategoryLine[] = s.categories.filter((c) => c.budget <= 0 && c.amount > 0);
  const hasBudget = s.budgetTotal > 0 || withBudget.length > 0;
  const rest = limit ? noBudget.slice(0, limit) : noBudget;
  const hidden = noBudget.length - rest.length;
  return (
    <div className="bk-sum">
      {hasBudget && (
        <>
          <p className="bk-cap">한 달 예산 현황</p>
          <ul className="bk-cats">
            {s.budgetTotal > 0 && <BudgetRow label="전체 지출" amount={s.expense} budget={s.budgetTotal} />}
            {withBudget.map((c) => <BudgetRow key={c.key} label={c.label} amount={c.amount} budget={c.budget} />)}
          </ul>
        </>
      )}

      <div className={'bk-tiles' + (hasBudget ? ' bk-gap' : '')}>
        <div className="bk-tile"><span className="bk-k">수입</span><b className="bk-v num">{formatKrw(s.income)}</b></div>
        <div className="bk-tile"><span className="bk-k">지출</span><b className="bk-v num">{formatKrw(s.expense)}</b>
          {s.fixed > 0 && <span className="bk-s num">고정비 {formatKrw(s.fixed)} 포함</span>}
        </div>
        <div className={'bk-tile bk-left' + (s.left < 0 ? ' bk-neg' : '')}><span className="bk-k">남은 돈 (수입 − 지출)</span><b className="bk-v num">{s.left < 0 ? '-' : ''}{formatKrw(Math.abs(s.left))}</b>
          {s.income === 0 && s.expense > 0 && <span className="bk-s">이번 달 수입을 적으면 남은 돈이 맞게 계산됩니다</span>}
          {diff != null && diff !== 0 && <span className="bk-s num">지출이 지난달보다 {formatKrw(Math.abs(diff))} {diff > 0 ? '늘었습니다' : '줄었습니다'}</span>}
        </div>
      </div>

      {rest.length > 0 && (
        <>
          <p className="bk-cap bk-gap">{hasBudget ? '예산을 정하지 않은 지출' : '어디에 썼는지'}</p>
          <ul className="bk-cats">
            {rest.map((c) => {
              const share = s.expense > 0 ? Math.round((c.amount / s.expense) * 100) : 0;
              return (
                <li key={c.key}>
                  <div className="bk-row"><span>{c.label}{c.key === 'fixed' ? ' (적어 둔 고정비를 자동으로 넣음)' : ''}</span><b className="num">{formatKrw(c.amount)}</b></div>
                  <div className="bk-bar"><i style={{ width: Math.min(100, share) + '%' }} /></div>
                  <div className="bk-state num">이번 달 지출의 {share}%</div>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {hidden > 0 && <p className="bk-more">그 밖의 분류 {hidden}개는 가계부에서 볼 수 있습니다</p>}
    </div>
  );
}
