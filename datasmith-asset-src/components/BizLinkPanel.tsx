'use client';

// 매출·손익 연동 칸(2026-11-17 대표 지시): 내 사업장의 지난달·이번 달 매출·비용·영업이익과 매달 나가는 사업 고정비를
// 가계부 화면에 함께 보여 줍니다. 가계부 합계에는 섞지 않고, 「가계부에 적기」를 누르면 사업소득 칸을 채운 적기 화면으로 갑니다.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatKrw } from '@/lib/format';
import { bizMemo, bizMemoOld, loadBizLink, type BizLink } from '@/lib/bizLink';
import { loadBook } from '@/lib/storage';

const thisMonth = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })();
function signed(v: number): string { return (v < 0 ? '−' : '') + formatKrw(Math.abs(v)); }
function mLabel(m: string): string { return Number(m.slice(5, 7)) + '월'; }

export default function BizLinkPanel({ compact = false }: { compact?: boolean }) {
  const [list, setList] = useState<BizLink[] | null>(null);
  const [memos, setMemos] = useState<Set<string>>(new Set());
  useEffect(() => {
    let live = true;
    void loadBizLink().then((r) => { if (live) setList(r); });
    try { setMemos(new Set(loadBook().filter((r) => r.type === 'entry' && (r.category === 'biz' || r.category === 'salary')).map((r) => String((r as { memo?: string }).memo || '')))); } catch { /* 기기 저장소를 못 읽으면 표시만 생략 */ }
    return () => { live = false; };
  }, []);
  if (!list || !list.length) return null;

  return (
    <section className="card card-pad" aria-label="매출·손익 연동" data-ds-new="2026-11-17">
      <div className="flex items-center justify-between gap-2">
        <h3 className="h-sec">내 사업 · 매출·손익 연동</h3>
        <a href="/business/" className="bk-link text-[12px]">매출·손익 열기</a>
      </div>
      <p className="sub-2 mt-1 leading-4">매출·손익에 적은 기록으로 계산합니다. 가계부 합계에는 넣지 않으며, 가져갈 돈은 「가계부에 적기」로 직접 저장합니다.</p>
      {list.map((b) => (
        <div key={b.id} className="mt-3">
          {list.length > 1 ? <p className="text-[13px] font-bold">{b.name}</p> : null}
          {(compact ? b.months.slice(-1) : b.months).map((m) => {
            const st = b.settings, corp = st.entity === 'corp', shr = st.share && st.share < 100 ? st.share / 100 : 1;
            const mine = Math.round(m.OP * shr);
            const memo = bizMemo(b.name, m.month, corp), done = memos.has(memo) || (!corp && memos.has(bizMemoOld(b.name, m.month)));
            const href = corp
              ? '/book/?add=1&qa=1&kind=income&cat=salary&memo=' + encodeURIComponent(memo)
              : '/book/?add=1&qa=1&kind=income&cat=biz&amt=' + Math.max(0, mine) + '&memo=' + encodeURIComponent(memo);
            return (
              <div key={m.month} className="mt-2 border-t border-slate-200 pt-2">
                <div className="stmt-row"><span className="stmt-label">{mLabel(m.month)} 매출</span><span className="stmt-value num">{formatKrw(m.R)}</span></div>
                <div className="stmt-row"><span className="stmt-label">원가 · 고정비 · 그 밖의 비용</span><span className="stmt-value num">{formatKrw(m.C + m.F + m.V)}</span></div>
                <div className="stmt-row"><span className="stmt-label font-bold">{mLabel(m.month)} {corp ? '회사 영업이익(세금 전)' : '영업이익(세금 전)'}</span><span className="stmt-value num font-bold">{signed(m.OP)}</span></div>
                {!corp && shr < 1 ? <div className="stmt-row"><span className="stmt-label">내 몫 {st.share}%</span><span className="stmt-value num">{signed(mine)}</span></div> : null}
                {m.month === thisMonth ? <p className="sub-2 mt-1">이번 달은 아직 끝나지 않아 오늘까지의 숫자입니다. 달이 끝난 뒤 가계부에 적을 수 있습니다.</p>
                  : done ? <p className="sub-2 mt-1">{corp ? '이 달 대표 급여를 가계부에 적어 두었습니다.' : '이 달 사업에서 받은 돈을 가계부에 적어 두었습니다.'}</p>
                  : corp ? <Link prefetch={false} href={href} className="btn-mini-ghost mt-1.5 inline-flex">{mLabel(m.month)} 대표 급여 적기</Link>
                  : mine > 0 ? <><Link prefetch={false} href={href} className="btn-mini-ghost mt-1.5 inline-flex">{mLabel(m.month)} 사업에서 받은 돈 적기</Link><p className="sub-2 mt-1 leading-4">영업이익을 채워 둡니다. 실제로 내 통장에 옮긴 금액으로 고쳐 저장하시길 바랍니다.</p></>
                  : null}
              </div>
            );
          })}
          {b.settings.entity === 'corp' ? (
            <p className="sub-2 mt-2 leading-4">법인의 영업이익은 회사 돈이라 개인 수입이 아닙니다. 대표 급여로 받은 돈(통장에 들어온 금액)을 「급여」로 적으시길 바랍니다.</p>
          ) : null}
          {b.settings.vat_incl && b.settings.vat_kind !== 'exempt' ? (
            <p className="sub-2 mt-1 leading-4">적은 금액에 부가세가 들어 있어, 매출과 영업이익에는 나중에 낼 부가세가 섞여 있을 수 있습니다.</p>
          ) : null}
          {!b.settings.entity ? (
            <p className="sub-2 mt-1 leading-4">매출·손익 「설정」에서 사업 형태(개인사업자·법인)를 고르면 더 바르게 보여 드립니다.</p>
          ) : null}
          {b.fixedCount > 0 ? (
            <div className="stmt-row mt-2 border-t border-slate-200 pt-2">
              <span className="stmt-label">사업 고정비 {b.fixedCount}건 · 매달</span>
              <span className="stmt-value num">{formatKrw(b.fixedMonthly)}</span>
            </div>
          ) : null}
        </div>
      ))}
      <p className="sub-2 mt-2 leading-4">계산 결과는 참고용이며 세무·회계 자문이 아닙니다.</p>
    </section>
  );
}
