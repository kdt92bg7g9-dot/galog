'use client';

// 매출·손익 연동 칸(2026-11-17 대표 지시): 내 사업장의 지난달·이번 달 매출·비용·영업이익과 매달 나가는 사업 고정비를
// 가계부 화면에 함께 보여 줍니다. 가계부 합계에는 섞지 않고, 「가계부에 적기」를 누르면 사업소득 칸을 채운 적기 화면으로 갑니다.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatKrw } from '@/lib/format';
import { bizMemo, bizMemoOld, loadBizLink, taxDue, type BizLink } from '@/lib/bizLink';
import { loadAssets, loadBook } from '@/lib/storage';
import { netWorth, overlaps } from '@/lib/netWorth';
import type { Asset } from '@/lib/types';

const thisMonth = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })();
function signed(v: number): string { return (v < 0 ? '−' : '') + formatKrw(Math.abs(v)); }
function mLabel(m: string): string { return Number(m.slice(5, 7)) + '월'; }

export default function BizLinkPanel({ compact = false }: { compact?: boolean }) {
  const [list, setList] = useState<BizLink[] | null>(null);
  const [memos, setMemos] = useState<Set<string>>(new Set());
  const [links, setLinks] = useState<Set<string>>(new Set());
  const [items, setItems] = useState<Asset[]>([]);
  const [bizPaid, setBizPaid] = useState(0);
  useEffect(() => {
    let live = true;
    void loadBizLink().then((r) => { if (live) setList(r); });
    try { const y = String(new Date().getFullYear()); setBizPaid(loadBook().reduce((a, r) => a + (r.type === 'entry' && r.kind === 'expense' && r.category === 'bizexp' && r.date.startsWith(y) ? r.amount : 0), 0)); } catch { /* 표시만 생략 */ }
    try { setItems(loadAssets()); } catch { /* 물건 목록을 못 읽으면 순자산은 빼고 보여 줌 */ }
    try { setLinks(new Set(loadBook().map((r) => String((r as { link?: string }).link || '')).filter(Boolean))); } catch { /* 표식을 못 읽으면 메모로만 봄 */ }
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
            const lk = 'biz:' + b.id + ':' + m.month + ':' + (corp ? 'salary' : 'draw');   /* 사업장 번호로 알아봄 — 이름을 바꿔도 같은 달을 두 번 적지 않게(예전 기록은 메모로도 봄) */
            const memo = bizMemo(b.name, m.month, corp), done = links.has(lk) || memos.has(memo) || (!corp && memos.has(bizMemoOld(b.name, m.month)));
            const href = corp
              ? '/book/?add=1&qa=1&kind=income&cat=salary&memo=' + encodeURIComponent(memo) + '&link=' + lk
              : '/book/?add=1&qa=1&kind=income&cat=biz&amt=' + Math.max(0, mine) + '&memo=' + encodeURIComponent(memo) + '&link=' + lk;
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
          {!compact && b.settings.entity === 'corp' && bizPaid > 0 ? (
            <div className="mt-2 border-t border-slate-200 pt-2" data-ds-new="2026-11-17">
              <div className="stmt-row"><span className="stmt-label">올해 개인 돈으로 낸 사업 경비(가수금 참고)</span><span className="stmt-value num">{formatKrw(bizPaid)}</span></div>
              <p className="sub-2 mt-1 leading-4">법인 비용을 대표 개인 돈으로 냈다면 회사가 대표에게 돌려줄 돈(가수금)으로 정리될 수 있습니다. 가계부의 「사업 경비(가게 돈)」 기록을 모두 더한 값이며, 사업장이 여럿이면 나뉘지 않습니다. 정리 방법은 세무 전문가와 확인하시길 바랍니다.</p>
            </div>
          ) : null}
          {b.settings.vat_incl && b.settings.vat_kind !== 'exempt' ? (
            <p className="sub-2 mt-1 leading-4">적은 금액에 부가세가 들어 있어, 매출과 영업이익에는 나중에 낼 부가세가 섞여 있을 수 있습니다.</p>
          ) : null}
          {!b.settings.entity ? (
            <p className="sub-2 mt-1 leading-4">매출·손익 「설정」에서 사업 형태(개인사업자·법인)를 고르면 더 바르게 보여 드립니다.</p>
          ) : null}
          {!compact && b.settings.entity !== 'corp' ? (() => {
            /* ⑧ 목표 → 가져갈 돈 계획: 이익 목표가 있으면 그대로, 매출 목표만 있으면 지난달 이익률로 짐작. 세금 몫(저장한 종합소득세 계산의 실효세율)과 내 몫을 뺀 「계획」 값 */
            const last = b.months[0], shr = b.settings.share && b.settings.share < 100 ? b.settings.share / 100 : 1;
            const op = b.goal.profit ? b.goal.profit : (b.goal.revenue && last.R > 0 && last.OP > 0) ? Math.round(b.goal.revenue * (last.OP / last.R)) : 0;
            if (!op) return null;
            const plan = Math.round(op * shr * (1 - (b.incomeRate ?? 0)));
            return (
              <div className="mt-2 border-t border-slate-200 pt-2" data-ds-new="2026-11-17">
                <p className="text-[13px] font-bold">이번 달 목표를 채우면 · 가져갈 돈 계획</p>
                <div className="stmt-row"><span className="stmt-label">{b.goal.profit ? '이익 목표' : '매출 목표 × 지난달 이익률'}</span><span className="stmt-value num">{formatKrw(op)}</span></div>
                <div className="stmt-row"><span className="stmt-label font-bold">가져갈 수 있는 돈(계획)</span><span className="stmt-value num font-bold">{formatKrw(plan)}</span></div>
                <p className="sub-2 mt-1 leading-4">{b.incomeRate != null ? '저장한 종합소득세 계산의 실효세율(' + Math.round(b.incomeRate * 1000) / 10 + '%)만큼 세금 몫을 뺀 값입니다. ' : '세금 몫은 빼지 않은 값입니다(세금 계산을 저장하면 빼서 보여 드립니다). '}매출·손익의 이번 달 목표로 계산한 계획일 뿐, 실제 들어올 돈이 아닙니다.</p>
              </div>
            );
          })() : null}
          {!compact && b.settings.entity !== 'corp' ? (
            <div className="mt-2 border-t border-slate-200 pt-2" data-ds-new="2026-11-17">
              <p className="text-[13px] font-bold">세금 몫 · 모아 두면 좋은 돈(참고)</p>
              {taxDue(b.settings).map((d) => (
                <p key={d.key + d.month} className="sub-2 mt-1 leading-4">{d.thisMonth ? '이번 달' : '다음 달'}({d.month}월)은 보통 {d.key === 'vat' ? '부가가치세' : '종합소득세'}를 신고·납부하는 달입니다. 정확한 날짜는 국세청 안내를 확인하시길 바랍니다.</p>
              ))}
              {b.taxes.length ? (
                <>
                  {b.taxes.map((t) => (
                    <div key={t.kind} className="stmt-row">
                      <span className="stmt-label">{t.kind === 'income' ? '종합소득세(지방소득세 포함)' : '부가가치세'} · {t.savedAt} 저장</span>
                      <span className="stmt-value num">{formatKrw(t.amount)}</span>
                    </div>
                  ))}
                  <div className="stmt-row"><span className="stmt-label font-bold">합계</span><span className="stmt-value num font-bold">{formatKrw(b.taxes.reduce((s, t) => s + t.amount, 0))}</span></div>
                  <p className="sub-2 mt-1 leading-4">매출·손익 「세금 계산」에 저장한 결과입니다. 저장한 날의 입력으로 계산한 값이라 실제로 낼 금액과 다를 수 있습니다.</p>
                </>
              ) : (
                <p className="sub-2 mt-1 leading-4">매출·손익 「세금 계산」에서 부가가치세·종합소득세 결과를 저장하면, 나중에 낼 돈으로 여기에 모아 보여 드립니다. <a href="/business/" className="bk-link">세금 계산 열기</a></p>
              )}
            </div>
          ) : null}
          {!compact && (b.bills.recv > 0 || b.bills.pay > 0) ? (
            <div className="mt-2 border-t border-slate-200 pt-2" data-ds-new="2026-11-17">
              <p className="text-[13px] font-bold">다음 30일 · {b.settings.entity === 'corp' ? '회사' : '가게'}에 오갈 돈(참고)</p>
              <div className="stmt-row"><span className="stmt-label">들어올 돈(받을 돈)</span><span className="stmt-value num">{formatKrw(b.bills.recv)}</span></div>
              <div className="stmt-row"><span className="stmt-label">나갈 돈(줄 돈)</span><span className="stmt-value num">{formatKrw(b.bills.pay)}</span></div>
              {b.bills.overdue > 0 ? <p className="sub-2 mt-1">이 가운데 기한이 지난 돈 {formatKrw(b.bills.overdue)}이 있습니다.</p> : null}
              <p className="sub-2 mt-1 leading-4">매출·손익 「받을 돈·줄 돈」에 적은 기한으로 계산합니다. 내 가계부 합계에는 넣지 않습니다.</p>
            </div>
          ) : null}
          {b.fixedCount > 0 ? (
            <div className="stmt-row mt-2 border-t border-slate-200 pt-2">
              <span className="stmt-label">사업 고정비 {b.fixedCount}건 · 매달</span>
              <span className="stmt-value num">{formatKrw(b.fixedMonthly)}</span>
            </div>
          ) : null}
        </div>
      ))}
      {!compact ? (() => {
        const ov = list.filter((b) => b.settings.entity !== 'corp').flatMap((b) => overlaps(items, b.assets));
        const nw = netWorth(items, list);
        return (
          <>
            {ov.length ? (
              <div className="mt-3 border-t border-slate-200 pt-2" data-ds-new="2026-11-17">
                <p className="text-[13px] font-bold">물건 목록과 사업 자산에 함께 있는 것</p>
                {ov.map((o) => (
                  <p key={o.bizId} className="sub-2 mt-1 leading-4">
                    <Link prefetch={false} href={'/assets/view/?id=' + encodeURIComponent(o.itemId)} className="bk-link">{o.itemName}</Link> = 사업 자산 「{o.bizName}」
                  </p>
                ))}
                <p className="sub-2 mt-1 leading-4">같은 물건이 두 곳에 있으면 순자산에는 한 번만 셉니다(사업 자산 쪽을 뺌). 사업에 쓰는 물건이면 <a href="/business/" className="bk-link">매출·손익 사업 자산</a>에만, 집에서 쓰면 물건 목록에만 두시길 바랍니다.</p>
              </div>
            ) : null}
            <div className="mt-3 border-t border-slate-200 pt-2" data-ds-new="2026-11-17">
              <p className="text-[13px] font-bold">내 순자산(참고)</p>
              <div className="stmt-row"><span className="stmt-label">물건 지금 가치</span><span className="stmt-value num">{formatKrw(nw.items)}</span></div>
              {nw.cash ? <div className="stmt-row"><span className="stmt-label">현금·예금</span><span className="stmt-value num">{formatKrw(nw.cash)}</span></div> : null}
              {nw.invest ? <div className="stmt-row"><span className="stmt-label">투자</span><span className="stmt-value num">{formatKrw(nw.invest)}</span></div> : null}
              {nw.bizAssets ? <div className="stmt-row"><span className="stmt-label">사업 자산 장부가(내 몫)</span><span className="stmt-value num">{formatKrw(nw.bizAssets)}</span></div> : null}
              {nw.recv ? <div className="stmt-row"><span className="stmt-label">가게가 받을 돈(내 몫)</span><span className="stmt-value num">{formatKrw(nw.recv)}</span></div> : null}
              {nw.loans ? <div className="stmt-row"><span className="stmt-label">대출 남은 원금</span><span className="stmt-value num">−{formatKrw(nw.loans)}</span></div> : null}
              {nw.pay ? <div className="stmt-row"><span className="stmt-label">가게가 줄 돈(내 몫)</span><span className="stmt-value num">−{formatKrw(nw.pay)}</span></div> : null}
              <div className="stmt-row"><span className="stmt-label font-bold">합계</span><span className="stmt-value num font-bold">{signed(nw.total)}</span></div>
              <p className="sub-2 mt-1 leading-4">가계부 물건 기록과 개인사업자 사업장의 기록으로 계산합니다. 통장 잔액은 물건 목록의 현금·예금으로 적은 것만, 사업 통장·재고·보증금·낼 세금은 기록이 없어 넣지 않았습니다.{nw.corpSkipped ? ' 법인 재산은 회사 것이라 넣지 않았습니다(지분 가치는 따로 확인하시길 바랍니다).' : ''}</p>
            </div>
          </>
        );
      })() : null}
      <p className="sub-2 mt-2 leading-4">계산 결과는 참고용이며 세무·회계 자문이 아닙니다. 정확한 금액과 신고·납부 시기는 세무 전문가와 확인하시길 바랍니다.</p>
    </section>
  );
}
