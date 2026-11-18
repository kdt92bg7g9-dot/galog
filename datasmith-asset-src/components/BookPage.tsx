'use client';

// 가계부 화면 — 수입·지출 적기 · 한 달 요약 · 한 달 예산 · 날짜별 목록 · 함께 보기.
//   · 저장은 이용자가 「저장하기」를 눌렀을 때만 합니다. 지우기는 두 번 눌러야 지워집니다.
//   · 함께 보기는 내가 켠 상대만(보기 전용). 서버 준비가 안 된 곳에서는 그 영역을 보여 주지 않습니다.
import BizLinkPanel from '@/components/BizLinkPanel';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { loadAssets, loadBook, newId, removeBookRow, upsertBookRow } from '@/lib/storage';
import { useRemoteRefresh } from '@/lib/useRemoteRefresh';
import { formatKrw } from '@/lib/format';
import { moneyToNumber } from '@/lib/moneyText';
import { koreanDate } from '@/lib/dateText';
import {
  BUDGET_ALL, EXPENSE_CATEGORIES, INCOME_CATEGORIES, MAX_MEMO, budgetAlerts, budgetsOf, type BudgetAlert, categoryLabel, fixedForMonth, groupByDate, makeBudget, makeEntry,
  assetNewHref, assetSource, installMemo, isAssetable, MAX_INSTALL, MAX_REPEAT, monthLabel, monthOf, monthSummary, repeatDates, shiftMonth, spentDiff, splitInstallment, todayText, type BookEntry, type BookKind, type BookRow,
} from '@/lib/book';
import { loadHousehold, type HouseholdMember } from '@/lib/household';
import { pushNotice } from '@/lib/notifications';
import { buildBookXlsx } from '@/lib/bookXlsx';
import { loadBookShare, loadSharedBooks, saveBookShare, type SharedBook } from '@/lib/bookShare';
import MoneyInput from './MoneyInput';
import DateField from './DateField';
import BookSummaryView from './BookSummaryView';
import BookBulk from './BookBulk';

type Form = { id: string | null; kind: BookKind; date: string; amount: string; category: string; memo: string; createdAt?: string; repeat: number; inst: number; link?: string };
const blank = (kind: BookKind = 'expense'): Form => ({ id: null, kind, date: todayText(), amount: '', category: kind === 'expense' ? 'food' : 'salary', memo: '', repeat: 1, inst: 1 });
const shortEmail = (e: string) => e.split('@')[0] || e;

export default function BookPage() {
  const [rows, setRows] = useState<BookRow[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  /* 지출 → 물건(자산) 전환(2026-11-17 대표 지시): 방금 적은 지출을 물건으로도 등록하는 길 */
  const [toAsset, setToAsset] = useState<BookEntry | null>(null);
  /* 개인 돈으로 낸 사업 경비 → 매출·손익 비용 적기(2026-11-17): 매출·손익 화면의 적기 칸을 채워 엽니다(저장은 이용자) */
  const [toBiz, setToBiz] = useState<BookEntry | null>(null);
  function sendToBiz(e: BookEntry) {
    try { localStorage.setItem('ds.qa', JSON.stringify({ v: 2, svc: 'business', act: 'expense', amt: e.amount, memo: ((e.memo || '사업 경비') + ' (개인 돈으로 냄)').slice(0, 200), date: e.date, auto: false, at: Date.now(), t: e.memo || '사업 경비' })); } catch { /* 저장소를 못 쓰면 빈 화면으로 엽니다 */ }
    window.location.href = '/business/';
  }
  const [ym, setYm] = useState(monthOf(todayText()));
  const [form, setForm] = useState<Form>(blank());
  const [repCustom, setRepCustom] = useState(false);
  const [instCustom, setInstCustom] = useState(false);   // 무이자 할부 「직접 정하기」(2026-11-18)   // 매달 반복 「직접 정하기」(2026-11-13)
  const [msg, setMsg] = useState('');
  const [armed, setArmed] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<BudgetAlert[]>([]);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);
  /* 저장한 뒤 뜨는 창(2026-11-18 대표 지시 「등록됐는지 모르겠음 — 계속 등록하기 · 대시보드로 이동하기 선택권을」) */
  const [done, setDone] = useState<{ title: string; detail: string } | null>(null);
  useEffect(() => {
    if (!done) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDone(null); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [done]);
  // 함께 보기
  const [shareReady, setShareReady] = useState(false);
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [shared, setShared] = useState<string[]>([]);
  const [shareMsg, setShareMsg] = useState('');
  const [others, setOthers] = useState<SharedBook[]>([]);

  function load() { setRows(loadBook()); setAssets(loadAssets()); }
  const [xbusy, setXbusy] = useState(false);
  async function exportXlsx(month: string | null) {
    if (xbusy) return;
    setXbusy(true);
    try {
      const range = month ? { from: month + '-01', to: month + '-31' } : {};
      const bytes = await buildBookXlsx(loadBook(), range);
      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = `DATASMITH 가계부_${month ?? '전체'}.xlsx`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMsg('엑셀 파일을 만들었습니다.');
    } catch { setMsg('엑셀 파일을 만들지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.'); }
    finally { setXbusy(false); }
  }
  useEffect(() => {
    load();
    window.addEventListener('assetly-data-change', load);
    if (typeof window !== 'undefined' && /[?&]add=1/.test(window.location.search)) setTimeout(() => formRef.current?.scrollIntoView({ block: 'start' }), 50);
    /* 홈 「최근에 적은 기록」의 고치기(2026-11-16): ?edit=<id> 로 들어오면 그 기록을 고치는 칸을 엽니다 */
    /* 홈 한 줄 「가계부 예산 정하기」(2026-11-17): ?budget=1 이면 예산 정하기 칸을 엽니다 */
    if (typeof window !== 'undefined' && /[?&]budget=1/.test(window.location.search)) {
      const bq = new URLSearchParams(window.location.search), bc = bq.get('cat'), ba = bq.get('amt');
      setTimeout(() => { openBudget(); if (bc && ba && /^\d+$/.test(ba)) { setBudgetDraft((d) => ({ ...d, [bc]: ba })); setMsg('홈에서 적은 예산을 채웠습니다. 「예산 저장하기」를 눌러 주시길 바랍니다.'); } }, 80);
    }
    if (typeof window !== 'undefined' && /[?&]edit=/.test(window.location.search)) {
      const eid = new URLSearchParams(window.location.search).get('edit');
      const hit = loadBook().find((r) => r.type === 'entry' && r.id === eid) as BookEntry | undefined;
      if (hit) setTimeout(() => edit(hit), 80);
    }
    /* 홈 「한 줄로 바로 적기」(2026-11-15 대표 지시): ?qa=1&amt=&memo=&kind=&cat= 로 들어오면 적기 칸을 미리 채웁니다(저장은 이용자가 누름) */
    if (typeof window !== 'undefined' && /[?&]qa=1/.test(window.location.search)) {
      const q = new URLSearchParams(window.location.search);
      const kind: BookKind = q.get('kind') === 'income' ? 'income' : 'expense';
      const list = kind === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
      const cat = list.some((c) => c.key === q.get('cat')) ? (q.get('cat') as string) : (kind === 'expense' ? 'etc' : 'etc_in');
      const amt = String(Math.max(0, Math.floor(Number(q.get('amt') || 0))) || '');
      /* 날짜(어제·N일 전)와 매달 반복 횟수도 한 줄에서 넘어옵니다(2026-11-15) */
      const dt = /^\d{4}-\d{2}-\d{2}$/.test(q.get('date') || '') ? (q.get('date') as string) : todayText();
      const ins = kind === 'expense' ? Math.max(1, Math.min(MAX_INSTALL, Math.floor(Number(q.get('inst') || 1)) || 1)) : 1;   /* 한 줄 기록의 「3개월 할부」 */
      const rep = ins > 1 ? 1 : Math.max(1, Math.min(MAX_REPEAT, Math.floor(Number(q.get('rep') || 1)) || 1));
      if (ins > 1 && ![2, 3, 6, 12].includes(ins)) setInstCustom(true);
      const lk = /^biz:[0-9a-f-]{36}:\d{4}-\d{2}:(draw|salary)$/.test(q.get('link') || '') ? (q.get('link') as string) : undefined;   /* 매출·손익에서 옮겨 적는 달의 표식 */
      setForm({ ...blank(kind), date: dt, repeat: rep, inst: ins, amount: amt, category: cat, memo: (q.get('memo') || '').slice(0, MAX_MEMO), link: lk });
      setMsg('홈에서 적은 내용을 채웠습니다. 맞으면 「저장」을 누르시길 바랍니다.');
      setTimeout(() => formRef.current?.scrollIntoView({ block: 'start' }), 80);
    }
    void (async () => {
      const mine = await loadBookShare();
      if (!mine.ok) return;   // 서버 준비 전이거나 연결이 없으면 이 영역을 보여 주지 않습니다
      setShareReady(true); setShared(mine.data);
      /* 홈 한 줄 「가계부 가족과 함께 보기」(2026-11-17): ?share=1 이면 함께 보기 칸으로 내려 줍니다 */
      if (/[?&]share=1/.test(window.location.search)) setTimeout(() => document.getElementById('bk-share')?.scrollIntoView({ block: 'start' }), 200);
      const h = await loadHousehold(); if (h.ok) setMembers(h.data.members);
      const o = await loadSharedBooks(); if (o.ok) setOthers(o.data);
    })();
    return () => window.removeEventListener('assetly-data-change', load);
  }, []);
  useRemoteRefresh(load);
  /* 함께 쓰는 사람이 가계부를 바꾸면(실시간 신호, 2026-11-13) 공유받은 가계부도 새로 읽습니다 */
  useRemoteRefresh(() => { void loadSharedBooks().then((o) => { if (o.ok) setOthers(o.data); }); });

  const fixed = useMemo(() => fixedForMonth(assets, ym), [assets, ym]);
  const summary = useMemo(() => monthSummary(rows, ym, fixed), [rows, ym, fixed]);
  const groups = useMemo(() => groupByDate(rows, ym), [rows, ym]);
  const cats = form.kind === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  function setKind(kind: BookKind) { setForm((f) => ({ ...f, kind, inst: 1, category: kind === 'expense' ? 'food' : 'salary' })); setInstCustom(false); }

  function save() {
    const amount = moneyToNumber(form.amount);
    if (!amount || amount <= 0) { setMsg('금액을 적어 주시길 바랍니다.'); return; }
    // 무이자 할부(새 지출일 때만): 총액을 개월 수로 나눠 달마다 한 줄씩. 첫 줄이 이번 달 몫입니다.
    const parts = !form.id && form.kind === 'expense' && form.inst > 1 ? splitInstallment(amount, form.inst) : [];
    const inst = parts.length > 1 ? parts.length : 1;
    if (form.inst > 1 && inst === 1 && !form.id && form.kind === 'expense') { setMsg('금액이 너무 작아 나눌 수 없습니다. 금액과 개월 수를 확인해 주시길 바랍니다.'); return; }
    const row = makeEntry({ kind: form.kind, date: form.date, amount: inst > 1 ? parts[0] : amount, category: form.category, memo: inst > 1 ? installMemo(form.memo, 1, inst) : form.memo, link: form.link }, form.id ?? newId('bk'));
    if (!row) { setMsg('날짜와 금액을 다시 확인해 주시길 바랍니다.'); return; }
    const next: BookEntry = form.id ? { ...row, createdAt: form.createdAt ?? row.createdAt, updatedAt: new Date().toISOString() } : row;
    const before = loadBook();
    let res = upsertBookRow(next);
    if (!res.saved) { setMsg('저장하지 못했습니다. 기기의 저장 공간을 확인해 주시길 바랍니다.'); return; }
    // 매달 반복: 다음 달부터 같은 날짜로 따로따로 더 적어 둡니다(새 기록일 때만).
    let more = 0;
    if (inst > 1) {
      repeatDates(next.date, inst).slice(1).forEach((d, i) => {
        const r = makeEntry({ kind: 'expense', date: d, amount: parts[i + 1], category: form.category, memo: installMemo(form.memo, i + 2, inst) }, newId('bk'));
        if (!r) return;
        const rr = upsertBookRow(r); if (rr.saved) { res = rr; more += 1; }
      });
    } else if (!form.id && form.repeat > 1) {
      for (const d of repeatDates(next.date, form.repeat).slice(1)) {
        const r = makeEntry({ kind: form.kind, date: d, amount, category: form.category, memo: form.memo }, newId('bk'));
        if (!r) continue;
        const rr = upsertBookRow(r); if (rr.saved) { res = rr; more += 1; }
      }
    }
    setRows(res.rows); setYm(monthOf(next.date));
    // 예산의 50%·80%·100% 를 넘는 순간에만 알립니다(알림 센터에도 한 번씩 남깁니다).
    const nym = monthOf(next.date);
    const crossed = next.kind === 'expense' ? budgetAlerts(before, res.rows, nym, fixedForMonth(assets, nym)) : [];
    setAlerts(crossed);
    for (const al of crossed) {
      pushNotice({ type: 'budget', title: al.title, detail: al.detail, href: '/book/' }, { dedupeKey: `budget-${nym}-${al.category}-${al.step}` });
      try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(al.step >= 100 ? [120, 80, 120] : 120); } catch { /* 진동을 지원하지 않는 기기 */ }
    }
    setMsg(form.id ? '고친 내용을 저장했습니다.' : inst > 1 ? `${formatKrw(amount)}을 ${inst}개월로 나눠 적었습니다. 이번 달 ${formatKrw(parts[0])}, 다음 달부터 ${formatKrw(parts[1])}씩 같은 날짜로 적어 두었습니다(각각 고치거나 지울 수 있습니다).` : `${form.kind === 'expense' ? '지출' : '수입'} ${formatKrw(amount)}을 적었습니다.` + (more ? ` 다음 ${more}달에도 같은 날짜로 적어 두었습니다(각각 고치거나 지울 수 있습니다).` : ''));
    /* 할부로 나눠 적은 것은 물건으로 등록할 때 총액 · 원래 이름으로(첫 달 몫 · 「(할부 1/3)」이 아니라) */
    const asSrc: BookEntry = inst > 1 ? { ...next, amount, memo: form.memo.trim() || undefined } : next;
    setToAsset(!form.id && assetable(asSrc) && !assetOf(asSrc) ? asSrc : null);
    setDone({
      title: form.id ? '고친 내용을 저장했습니다' : inst > 1 ? `${inst}개월로 나눠 기록했습니다` : '기록했습니다',
      detail: form.id ? `${categoryLabel(next.category)} · ${formatKrw(next.amount)}`
        : inst > 1 ? `${categoryLabel(next.category)} · 총 ${formatKrw(amount)} — 이번 달 ${formatKrw(parts[0])}, 다음 달부터 ${formatKrw(parts[1])}씩`
        : `${next.kind === 'expense' ? '지출' : '수입'} · ${categoryLabel(next.category)} · ${formatKrw(amount)}` + (more ? ` · 다음 ${more}달에도 같은 날짜로` : ''),
    });
    setToBiz(!form.id && next.kind === 'expense' && next.category === 'bizexp' ? next : null);
    setForm({ ...blank(form.kind), date: form.date, category: form.category }); setRepCustom(false); setInstCustom(false);
  }

  /* 지출 → 물건: 이름 · 구입가 · 구입일은 lib/book.ts assetSource 가 정합니다(할부 묶음은 합계 · 첫 달 날짜 · 표시 뗀 이름) */
  function assetable(e: BookEntry): boolean { return isAssetable(e, rows); }
  function assetName(e: BookEntry): string { return assetSource(e, rows).name; }
  /* 이미 물건으로 등록했는지: 같은 이름·구입가·구입일인 물건이 있으면 그 물건 */
  function assetOf(e: BookEntry): Asset | undefined { const x = assetSource(e, rows); return assets.find((a) => a.name === x.name && a.purchasePrice === x.price && a.purchaseDate === x.date); }
  function assetHref(e: BookEntry): string { return assetNewHref(assetSource(e, rows)); }

  /* 자주 적는 기록(2026-11-15 대표 지시): 최근 90일에 같은 종류·분류·금액·메모로 2번 넘게 적은 것 4개 — 누르면 오늘 날짜로 바로 적고 되돌릴 수 있습니다 */
  const quick = useMemo(() => {
    const since = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
    const m = new Map<string, { e: BookEntry; n: number; last: string }>();
    for (const r of rows) {
      if (r.type !== 'entry' || r.date < since) continue;
      const k = [r.kind, r.category, r.amount, (r.memo || '').trim()].join('|');
      const o = m.get(k); if (o) { o.n += 1; if (r.date > o.last) o.last = r.date; } else m.set(k, { e: r, n: 1, last: r.date });
    }
    return [...m.values()].filter((x) => x.n >= 2).sort((a, b) => b.n - a.n || (a.last < b.last ? 1 : -1)).slice(0, 4).map((x) => x.e);
  }, [rows]);
  const [undoId, setUndoId] = useState<string | null>(null);
  function quickSave(e: BookEntry) {
    const row = makeEntry({ kind: e.kind, date: todayText(), amount: e.amount, category: e.category, memo: e.memo ?? '' }, newId('bk'));
    if (!row) return;
    const res = upsertBookRow(row);
    if (!res.saved) { setMsg('저장하지 못했습니다. 기기의 저장 공간을 확인해 주시길 바랍니다.'); return; }
    setRows(res.rows); setYm(monthOf(row.date)); setUndoId(row.id);
    setMsg(`오늘 ${e.kind === 'expense' ? '지출' : '수입'} ${formatKrw(e.amount)}(${(e.memo || categoryLabel(e.category))})을 적었습니다.`);
  }
  function undoQuick() {
    if (!undoId) return; const res = removeBookRow(undoId);
    if (res.saved) { setRows(res.rows); setMsg('방금 적은 기록을 되돌렸습니다.'); }
    setUndoId(null);
  }

  function edit(e: BookEntry) {
    setForm({ id: e.id, kind: e.kind, date: e.date, amount: String(e.amount), category: e.category, memo: e.memo ?? '', createdAt: e.createdAt, repeat: 1, inst: 1, link: e.link });
    setMsg(''); setArmed(null);
    formRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function remove(id: string) {
    if (armed !== id) { setArmed(id); return; }
    const res = removeBookRow(id);
    if (res.saved) { setRows(res.rows); setMsg('지웠습니다.'); if (form.id === id) setForm(blank()); }
    setArmed(null);
  }

  function openBudget() {
    const cur = Object.fromEntries(budgetsOf(rows).map((b) => [b.category, String(b.amount)]));
    setBudgetDraft(cur); setBudgetOpen(true);
  }
  function saveBudget() {
    let list = loadBook();
    for (const key of [BUDGET_ALL, ...EXPENSE_CATEGORIES.map((c) => c.key)]) {
      const n = moneyToNumber(budgetDraft[key] ?? '');
      const id = 'budget:' + key;
      if (n && n > 0) {
        const b = makeBudget(key, n);
        if (!b) continue;
        const old = list.find((r) => r.id === id);
        if (old && old.amount === b.amount) continue;   // 바꾸지 않은 칸은 다시 저장하지 않습니다
        const res = upsertBookRow(b); list = res.rows;
      } else if (list.some((r) => r.id === id)) {
        const res = removeBookRow(id); list = res.rows;
      }
    }
    setRows(list); setBudgetOpen(false); setMsg('예산을 저장했습니다.');
  }

  async function toggleShare(id: string) {
    const next = shared.includes(id) ? shared.filter((x) => x !== id) : [...shared, id];
    setShareMsg('');
    const res = await saveBookShare(next);
    if (!res.ok) { setShareMsg(res.message); return; }
    setShared(res.data);
    setShareMsg(res.data.includes(id) ? '이제 이분이 내 가계부를 볼 수 있습니다.' : '이분에게 보여 주기를 껐습니다.');
  }

  return (
    <main className="space-y-3 bk-page">
      <div className="flex items-center gap-2">
        <Link prefetch={false} href="/" className="bk-back" aria-label="대시보드로">←</Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">가계부</h2>
      </div>

      {quick.length > 0 && !form.id && (
        <section className="card card-pad" aria-label="자주 적는 기록" data-ds-new="2026-11-15">
          <h3 className="h-sec">자주 적는 기록</h3>
          <p className="text-[12.5px] opacity-70" style={{ margin: '0 0 8px' }}>누르면 오늘 날짜로 바로 적힙니다.</p>
          <div className="gm-chips">
            {quick.map((e) => (
              <button key={e.id} type="button" className="gm-chip" onClick={() => quickSave(e)}>{(e.memo || categoryLabel(e.category))} {formatKrw(e.amount)}</button>
            ))}
          </div>
          {undoId && <button type="button" className="gm-chip" style={{ marginTop: 8 }} onClick={undoQuick}>방금 적은 것 되돌리기</button>}
        </section>
      )}
      {/* 적기 */}
      <section ref={formRef} className="card card-pad" aria-label="수입·지출 적기">
        <h3 className="h-sec">{form.id ? '기록 고치기' : '수입·지출 적기'}</h3>
        <div className="bk-kind" role="radiogroup" aria-label="종류">
          {(['expense', 'income'] as BookKind[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={form.kind === k} className={form.kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k === 'expense' ? '지출' : '수입'}</button>
          ))}
        </div>
        <div className="bk-grid">
          <label className="bk-f"><span>금액</span>
            <MoneyInput value={form.amount} onChange={(v) => setForm((f) => ({ ...f, amount: v }))} placeholder="0" ariaLabel="금액" maxDigits={12} />
          </label>
          <label className="bk-f"><span>날짜</span>
            <DateField value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value || todayText() }))} ariaLabel="날짜" max="2099-12-31" />
          </label>
        </div>
        <div className="bk-f"><span>분류</span>
          <div className="gm-chips" role="radiogroup" aria-label="분류">
            {cats.map((c) => (
              <button key={c.key} type="button" role="radio" aria-checked={form.category === c.key} className={'gm-chip' + (form.category === c.key ? ' on' : '')} onClick={() => setForm((f) => ({ ...f, category: c.key }))}>{c.label}</button>
            ))}
          </div>
        </div>
        <label className="bk-f"><span>메모 (선택)</span>
          <input type="text" value={form.memo} maxLength={MAX_MEMO} onChange={(e) => setForm((f) => ({ ...f, memo: e.target.value }))} placeholder="예: 점심, 마트 장보기" />
        </label>
        {!form.id && form.kind === 'expense' && (
          <div className="bk-f" data-ds-new="2026-11-18"><span>무이자 할부 (선택)</span>
            <div className="gm-chips" role="radiogroup" aria-label="무이자 할부">
              {[1, 2, 3, 6, 12].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={!instCustom && form.inst === n} className={'gm-chip' + (!instCustom && form.inst === n ? ' on' : '')} onClick={() => { setInstCustom(false); setForm((f) => ({ ...f, inst: n, repeat: n > 1 ? 1 : f.repeat })); if (n > 1) setRepCustom(false); }}>{n === 1 ? '일시불' : `${n}개월`}</button>
              ))}
              <button type="button" role="radio" aria-checked={instCustom} className={'gm-chip' + (instCustom ? ' on' : '')} onClick={() => { setInstCustom(true); setRepCustom(false); setForm((f) => ({ ...f, repeat: 1, inst: f.inst > 1 ? f.inst : 4 })); }}>직접 정하기</button>
            </div>
            {instCustom && (
              <span className="bk-rep">
                <input type="number" inputMode="numeric" min={2} max={MAX_INSTALL} value={form.inst} aria-label="몇 개월로 나눌지"
                  onChange={(e) => { const v = Math.round(Number(e.target.value)); setForm((f) => ({ ...f, inst: Number.isFinite(v) ? Math.max(1, Math.min(MAX_INSTALL, v)) : 2 })); }} />
                <span>개월 (최대 {MAX_INSTALL}개월)</span>
              </span>
            )}
            {form.inst > 1 && (() => {
              const ps = splitInstallment(moneyToNumber(form.amount) || 0, form.inst);
              return (
                <p className="bk-inst" role="status">
                  {ps.length > 1
                    ? <><b>매달 {formatKrw(ps[1])}</b><span>금액 칸에는 결제한 총액을 적습니다. 이번 달부터 {ps.length}개월 동안 나눠 적고{ps[0] !== ps[1] ? `, 나머지 ${formatKrw(ps[0] - ps[1])}은 첫 달에 더합니다` : ''}. 고른 분류에 그대로 들어갑니다.</span></>
                    : <span>금액 칸에 결제한 총액을 적으면 매달 얼마씩인지 보여 드립니다.</span>}
                </p>
              );
            })()}
          </div>
        )}
        {!form.id && form.inst <= 1 && (
          <div className="bk-f" data-ds-new="2026-11-13"><span>매달 반복 (선택)</span>
            <div className="gm-chips" role="radiogroup" aria-label="매달 반복">
              {[1, 3, 6, 12].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={!repCustom && form.repeat === n} className={'gm-chip' + (!repCustom && form.repeat === n ? ' on' : '')} onClick={() => { setRepCustom(false); setForm((f) => ({ ...f, repeat: n })); }}>{n === 1 ? '한 번만' : `${n}달 동안`}</button>
              ))}
              <button type="button" role="radio" aria-checked={repCustom} className={'gm-chip' + (repCustom ? ' on' : '')} onClick={() => { setRepCustom(true); setForm((f) => ({ ...f, repeat: f.repeat > 1 ? f.repeat : 2 })); }}>직접 정하기</button>
            </div>
            {repCustom && (
              <span className="bk-rep">
                <input type="number" inputMode="numeric" min={2} max={MAX_REPEAT} value={form.repeat} aria-label="몇 달 동안 반복할지"
                  onChange={(e) => { const v = Math.round(Number(e.target.value)); setForm((f) => ({ ...f, repeat: Number.isFinite(v) ? Math.max(1, Math.min(MAX_REPEAT, v)) : 2 })); }} />
                <span>달 동안 (이번 달 포함, 최대 {MAX_REPEAT}달)</span>
              </span>
            )}
          </div>
        )}
        <div className="bk-actions">
          <button type="button" className="btn-primary" onClick={save}>{form.id ? '고친 내용 저장' : '저장하기'}</button>
          {form.id && <button type="button" className="btn-ghost" onClick={() => { setForm(blank()); setMsg(''); }}>고치기 그만두기</button>}
        </div>
        {msg && <p className="bk-msg" role="status">{msg}</p>}
        {toBiz ? (
          <p className="sub-2 mt-1.5" data-ds-new="2026-11-17">
            가게 비용은 매출·손익에도 비용으로 적어야 손익이 맞습니다.{' '}
            <button type="button" className="bk-link" onClick={() => sendToBiz(toBiz)}>매출·손익에 비용으로 적기</button>
          </p>
        ) : null}
        {toAsset ? (
          <p className="sub-2 mt-1.5" data-ds-new="2026-11-17">
            「{assetName(toAsset)}」을 물건으로도 등록하면 처분·가치 계산까지 이어서 볼 수 있습니다.{' '}
            <Link prefetch={false} href={assetHref(toAsset)} className="bk-link">물건으로 등록</Link>
          </p>
        ) : null}
        {alerts.map((al) => (
          <p key={al.category + al.step} className={'bk-alert' + (al.step >= 100 ? ' bk-alert-over' : '')} role="alert">{al.title}<span className="num">{al.detail}</span></p>
        ))}
      </section>

      {done && (
        <div className="bk-done-back" role="dialog" aria-modal="true" aria-labelledby="bk-done-t">
          <button type="button" aria-label="닫기" className="bk-done-x" onClick={() => setDone(null)} />
          <div className="bk-done">
            <span className="bk-done-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
            <h3 id="bk-done-t" className="bk-done-t">{done.title}</h3>
            <p className="bk-done-d num">{done.detail}</p>
            {alerts.map((al) => (
              <p key={'d' + al.category + al.step} className={'bk-alert' + (al.step >= 100 ? ' bk-alert-over' : '')} role="alert">{al.title}<span className="num">{al.detail}</span></p>
            ))}
            {toAsset ? (
              <Link prefetch={false} href={assetHref(toAsset)} className="bk-done-more">「{assetName(toAsset)}」을 물건으로도 등록 <span aria-hidden="true">›</span></Link>
            ) : null}
            {toBiz ? (
              <button type="button" className="bk-done-more" onClick={() => { setDone(null); sendToBiz(toBiz); }}>매출·손익에 비용으로 적기 <span aria-hidden="true">›</span></button>
            ) : null}
            <div className="bk-done-acts">
              <button type="button" className="btn-primary" autoFocus onClick={() => { setDone(null); setTimeout(() => { formRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); (formRef.current?.querySelector('.bk-grid input') as HTMLInputElement | null)?.focus(); }, 60); }}>계속 적기</button>
              <button type="button" className="btn-ghost" onClick={() => { setDone(null); setTimeout(() => listRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); }}>이번 달 내역 보기</button>
              <Link prefetch={false} href="/" className="btn-ghost">대시보드로 가기</Link>
            </div>
          </div>
        </div>
      )}

      {/* 여러 건 한꺼번에(2026-11-13) */}
      <BookBulk onSaved={(nr, n) => { setRows(nr); setMsg(''); const first = nr.find((r) => r.type === 'entry'); if (first && 'date' in first) setYm(monthOf(first.date)); void n; }} />

      {/* 한 달 요약 */}
      <section className="card card-pad" aria-label="한 달 요약">
        <div className="bk-month">
          <button type="button" onClick={() => setYm(shiftMonth(ym, -1))} aria-label="이전 달">‹</button>
          <h3 className="h-sec">{monthLabel(ym)}</h3>
          <button type="button" onClick={() => setYm(shiftMonth(ym, 1))} aria-label="다음 달">›</button>
        </div>
        <BookSummaryView summary={summary} diff={spentDiff(rows, ym)} />
        {summary.bizOut > 0 ? (
          <p className="sub-2 mt-1.5" data-ds-new="2026-11-17">개인 돈으로 낸 사업 경비 {formatKrw(summary.bizOut)} — 내 지출 합계·예산에는 넣지 않았습니다. 매출·손익에도 비용으로 적어 두시길 바랍니다.</p>
        ) : null}
        {fixed.length > 0 && (
          <details className="bk-fixed">
            <summary>함께 넣은 고정비 {fixed.length}건 · {formatKrw(summary.fixed)}</summary>
            <ul>{fixed.map((f) => (<li key={f.assetId}><span>{f.name}</span><b className="num">{formatKrw(f.amount)}</b></li>))}</ul>
            <p>이미 적어 둔 고정비를 그 달 지출에 함께 넣어 계산합니다. 고정비는 올해의 달에만 넣으며, 금액은 고정비 화면에서 고칩니다.</p>
          </details>
        )}
        <button type="button" className="btn-ghost bk-budget-btn" onClick={() => (budgetOpen ? setBudgetOpen(false) : openBudget())}>{budgetOpen ? '예산 닫기' : '한 달 예산 정하기'}</button>
        {budgetOpen && (
          <div className="bk-budget-edit">
            <p className="sub-2">분류마다 한 달에 쓸 금액을 적어 두면 얼마나 썼고 얼마가 남았는지 보여 드립니다. 예산의 절반·80%·전부를 쓰는 순간에는 알림으로 알려 드립니다. 비워 두면 예산 없이 봅니다.</p>
            {[{ key: BUDGET_ALL, label: '전체 (모든 지출)' }, ...EXPENSE_CATEGORIES.filter((c) => c.key !== 'bizexp')].map((c) => (
              <label key={c.key} className="bk-brow"><span>{c.label}</span>
                <MoneyInput value={budgetDraft[c.key] ?? ''} onChange={(v) => setBudgetDraft((d) => ({ ...d, [c.key]: v }))} placeholder="예산 없음" ariaLabel={c.label + ' 예산'} maxDigits={12} />
              </label>
            ))}
            <button type="button" className="btn-primary" onClick={saveBudget}>예산 저장하기</button>
          </div>
        )}
      </section>

      {/* 매출·손익 연동(내 사업장이 있을 때만) */}
      <BizLinkPanel compact />

      {/* 날짜별 목록 */}
      <section ref={listRef} className="card card-pad" aria-label="기록 목록">
        <div className="flex items-baseline justify-between"><h3 className="h-sec">기록</h3><span className="chip">{summary.count}건</span></div>
        {groups.length === 0 ? (
          <p className="sub-2 mt-1.5">{monthLabel(ym)}에 적은 기록이 없습니다.</p>
        ) : groups.map((g) => (
          <div key={g.date} className="bk-day">
            <div className="bk-dayhead"><span>{koreanDate(g.date)}</span>
              <span className="num">{g.income > 0 ? `+${formatKrw(g.income)} ` : ''}{g.expense > 0 ? `-${formatKrw(g.expense)}` : ''}</span></div>
            <ul>
              {g.items.map((e) => (
                <li key={e.id} className="bk-item">
                  <div className="bk-it"><b>{categoryLabel(e.category)}</b>{e.memo ? <span>{e.memo}</span> : null}</div>
                  <b className={'num bk-amt ' + (e.kind === 'income' ? 'bk-in' : '')}>{e.kind === 'income' ? '+' : '-'}{formatKrw(e.amount)}</b>
                  <div className="bk-ops">
                    {e.kind === 'expense' && e.category === 'bizexp' ? <button type="button" className="btn-mini-ghost" onClick={() => sendToBiz(e)} data-ds-new="2026-11-17">매출·손익에</button> : null}
                    {assetable(e) ? (assetOf(e)
                      ? <Link prefetch={false} href={'/assets/view/?id=' + encodeURIComponent(assetOf(e)!.id)} className="btn-mini-ghost">물건 보기</Link>
                      : <Link prefetch={false} href={assetHref(e)} className="btn-mini-ghost" data-ds-new="2026-11-17">물건으로</Link>) : null}
                    <button type="button" className="btn-mini-ghost" onClick={() => edit(e)}>수정</button>
                    <button type="button" className={'btn-mini-ghost' + (armed === e.id ? ' bk-danger' : '')} onClick={() => remove(e.id)}>{armed === e.id ? '한 번 더 누르면 지웁니다' : '삭제'}</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {/* 함께 보기 — 내가 켠 상대만 */}
      {shareReady && (
        <section id="bk-share" className="card card-pad" aria-label="가계부 함께 보기">
          <h3 className="h-sec">가계부 함께 보기</h3>
          {members.length === 0 ? (
            <p className="sub-2 mt-1.5">함께 쓰는 사람을 먼저 연결하면 내 가계부를 보여 줄 수 있습니다. <Link prefetch={false} href="/shared/" className="bk-link">함께 쓰기 열기</Link></p>
          ) : (
            <>
              <p className="sub-2 mt-1.5">켠 사람만 내 가계부(수입·지출·예산)를 봅니다. 보기만 할 수 있고 고칠 수 없습니다. 언제든 끌 수 있습니다.</p>
              <ul className="bk-share">
                {members.map((m) => (
                  <li key={m.memberId}><span>{shortEmail(m.email)}</span>
                    <button type="button" role="switch" aria-checked={shared.includes(m.memberId)} className={'bk-switch' + (shared.includes(m.memberId) ? ' on' : '')} onClick={() => void toggleShare(m.memberId)}>{shared.includes(m.memberId) ? '보여 주는 중' : '꺼짐'}</button>
                  </li>
                ))}
              </ul>
              {shareMsg && <p className="bk-msg" role="status">{shareMsg}</p>}
            </>
          )}
        </section>
      )}

      {others.map((o) => {
        const s = monthSummary(o.rows, ym);
        return (
          <section key={o.ownerId} className="card card-pad" aria-label="함께 보는 가계부">
            <div className="flex items-baseline justify-between"><h3 className="h-sec">{shortEmail(o.ownerEmail)} 님의 가계부 · {monthLabel(ym)}</h3><span className="chip">보기 전용</span></div>
            {s.count === 0 ? <p className="sub-2 mt-1.5">이 달에 적은 기록이 없습니다.</p> : <BookSummaryView summary={s} />}
            {s.count > 0 && <p className="bk-more">직접 적은 수입·지출만 보입니다(고정비 제외).</p>}
          </section>
        );
      })}

      <section className="card card-pad" aria-label="엑셀로 내보내기" data-ds-new="2026-11-13">
        <h3 className="h-sec">엑셀로 내보내기</h3>
        <p className="sub-2 mt-1.5">기록·월별 요약·예산을 엑셀 파일 하나로 내려받습니다. 이 기기에서 바로 만들며 서버로 보내지 않습니다.</p>
        <div className="bk-actions">
          <button type="button" className="btn-ghost" disabled={xbusy} onClick={() => void exportXlsx(ym)}>{monthLabel(ym)} 기록만</button>
          <button type="button" className="btn-ghost" disabled={xbusy} onClick={() => void exportXlsx(null)}>전체 기록</button>
        </div>
      </section>

      <p className="bk-note">가계부는 직접 적은 금액으로만 계산하는 참고용 기록입니다. 은행·카드와 연결하지 않습니다.</p>
    </main>
  );
}
