'use client';

// 홈 화면의 "함께 보는 항목" 카드
//   함께 쓰는 사람이 나에게 공유한 항목을 홈에서 바로 보여 줍니다.
//   공유된 것만 서버에서 오므로, 공유하지 않은 항목은 이 카드에 절대 나오지 않습니다.
import Link from 'next/link';
import type { SharedItem } from '@/lib/household';
import { buildSharedHome, sharedAmountText, shortOwner } from '@/lib/sharedHome';
import { formatKrw } from '@/lib/format';

export default function SharedHomePanel({ items }: { items: SharedItem[] }) {
  const view = buildSharedHome(items);
  if (view.count === 0) return null;

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">함께 보는 항목</h3>
        <span className="chip">{view.count}건</span>
      </div>

      <p className="sub-2 mt-1.5">
        {view.ownerEmails.map(shortOwner).join(', ')} 님이 공유한 항목이에요
        {view.fixedCostTotal > 0 ? ` · 월 고정비 ${formatKrw(view.fixedCostTotal)}` : ''}
      </p>

      <ul className="mt-2 border-t border-slate-200 pt-1">
        {view.rows.map((row) => (
          <li key={row.key}>
            <Link prefetch={false} href="/shared/" className="stmt-row">
              <span className="stmt-label flex min-w-0 items-center gap-1.5">
                <span aria-hidden className="h-[6px] w-[6px] shrink-0 rounded-full" style={{ background: row.categoryColor }} />
                <span className="min-w-0 truncate">{row.name}</span>
                  <span className="ml-1 shrink-0 text-slate-400">{row.categoryLabel}</span>
              </span>
              <span className="stmt-value num">{sharedAmountText(row)}</span>
            </Link>
          </li>
        ))}
      </ul>

      <Link prefetch={false}
        href="/shared/"
        className="mt-2 flex min-h-[40px] items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[12.5px] font-bold text-slate-800"
      >
        함께 보는 항목 열기
      </Link>
    </section>
  );
}
