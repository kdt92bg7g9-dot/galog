'use client';
// 가계부 여러 건 한꺼번에 등록 (v3.16.14, 2026-11-13 대표 지시)
//   ① 표에 직접 적기(줄 추가) ② 엑셀에서 복사해 붙여 넣기 ③ 엑셀·CSV 파일 불러오기 → 모두 아래 표로 옮겨 확인한 뒤 「n건 저장하기」.
//   이미 있는 기록·잘못된 줄은 표시만 하고 저장하지 않습니다. 파일은 이 기기 안에서만 읽습니다.
import { useMemo, useRef, useState } from 'react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, makeEntry, todayText, type BookKind, type BookRow } from '@/lib/book';
import { MAX_BULK, aiPrompt, blankDraft, checkDrafts, parsePasted, parseXlsx, type BulkDraft } from '@/lib/bookBulk';
import { loadBook, newId, saveBook } from '@/lib/storage';
import { formatKrw } from '@/lib/format';
import DateField from './DateField';

export default function BookBulk({ onSaved }: { onSaved: (rows: BookRow[], n: number) => void }) {
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<BulkDraft[]>(() => [blankDraft(), blankDraft(), blankDraft()]);
  const [paste, setPaste] = useState('');
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  async function copyPrompt() {
    const t = aiPrompt(todayText());
    try { await navigator.clipboard.writeText(t); }
    catch { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch { /* 무시 */ } ta.remove(); }
    setCopied(true); setMsg('지시문을 복사했습니다. AI 도구에 붙여 넣고 영수증·문자를 함께 넣어 주시길 바랍니다.'); setTimeout(() => setCopied(false), 2500);
  }
  const checks = useMemo(() => checkDrafts(drafts, typeof window === 'undefined' ? [] : loadBook()), [drafts]);
  const filled = drafts.map((d, i) => ({ d, c: checks[i] })).filter((x) => x.d.amount || x.d.memo);
  const good = filled.filter((x) => x.c.ok);
  const total = good.reduce((s, x) => s + (x.d.kind === 'expense' ? -1 : 1) * Number(x.d.amount), 0);

  function set(i: number, p: Partial<BulkDraft>) {
    setDrafts((ds) => ds.map((d, j) => {
      if (j !== i) return d;
      const nd = { ...d, ...p };
      if (p.kind && p.kind !== d.kind) nd.category = p.kind === 'income' ? 'salary' : 'food';
      return nd;
    }));
  }
  function addRows(list: BulkDraft[], how: string) {
    if (!list.length) { setMsg('읽을 수 있는 줄이 없습니다. 날짜와 금액이 있는지 확인해 주시길 바랍니다.'); return; }
    setDrafts((ds) => [...ds.filter((d) => d.amount || d.memo), ...list].slice(0, MAX_BULK));
    setMsg(`${how} ${list.length}줄을 표로 옮겼습니다. 아래에서 확인하고 저장해 주시길 바랍니다.`);
  }
  async function readFile(f: File) {
    try {
      if (f.size > 5 * 1048576) { setMsg('파일이 너무 큽니다(5MB까지).'); return; }
      if (/\.csv$|text\/csv/i.test(f.name + ' ' + f.type)) addRows(parsePasted(await f.text()), '파일에서');
      else addRows(await parseXlsx(await f.arrayBuffer()), '파일에서');
    } catch { setMsg('파일을 읽지 못했습니다. 엑셀(.xlsx) 또는 CSV 파일인지 확인해 주시길 바랍니다.'); }
  }
  function saveAll() {
    if (!good.length) { setMsg('저장할 줄이 없습니다. 금액과 날짜를 적어 주시길 바랍니다.'); return; }
    const now = new Date();
    const made = good.map((x) => makeEntry({ kind: x.d.kind, date: x.d.date, amount: Number(x.d.amount), category: x.d.category, memo: x.d.memo }, newId('bk'), now)).filter((r): r is NonNullable<typeof r> => !!r);
    const rows = [...made, ...loadBook()];
    if (!saveBook(rows)) { setMsg('저장하지 못했습니다. 기기의 저장 공간을 확인해 주시길 바랍니다.'); return; }
    onSaved(rows, made.length);
    setDrafts([blankDraft(), blankDraft(), blankDraft()]); setPaste('');
    setMsg(`${made.length}건을 저장했습니다.` + (filled.length > good.length ? ` 확인이 필요한 ${filled.length - good.length}줄은 저장하지 않았습니다.` : ''));
  }

  return (
    <section className="card card-pad bk-bulk" aria-label="여러 건 한꺼번에 등록" data-ds-new="2026-11-13">
      <button type="button" className="bk-bulk-h" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <b>여러 건 한꺼번에 적기</b><span>표에 적거나, 엑셀에서 붙여 넣거나, 파일로 불러옵니다</span><i aria-hidden="true">{open ? '▴' : '▾'}</i>
      </button>
      {open && (
        <div className="bk-bulk-b">
          <div className="bk-ai" data-ds-new="2026-11-14">
            <b>AI 도구로 한 번에 정리하기</b>
            <ol className="bk-ai-steps">
              <li><i>1</i><span>지시문 복사</span></li><li><i>2</i><span>AI 도구에 지시문과 영수증·결제 문자를 함께 붙여 넣기</span></li><li><i>3</i><span>받은 결과를 아래 칸에 붙여 넣고 「표로 옮기기」</span></li>
            </ol>
            <button type="button" className="btn-primary" onClick={copyPrompt}>{copied ? '복사했습니다' : '지시문 복사'}</button>
            <p className="sub-2">카드번호·계좌번호는 지우고 넣으시길 바랍니다. AI 도구에 넣은 내용은 그 도구의 정책을 따릅니다. 「어제 점심 12000원」처럼 한 줄씩 적어 붙여 넣어도 읽습니다.</p>
          </div>
          <div className="bk-bulk-src">
            <label className="bk-f"><span>엑셀·AI 도구에서 복사해 붙여 넣기 (선택)</span>
              <textarea rows={3} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'날짜 · 구분 · 분류 · 금액 · 메모 순서\n2026-11-13\t지출\t식비\t12000\t점심\n어제 점심 12000원'} />
            </label>
            <div className="bk-bulk-btns">
              <button type="button" className="btn-ghost" onClick={() => addRows(parsePasted(paste, todayText()), '붙여 넣은')} disabled={!paste.trim()}>표로 옮기기</button>
              <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>엑셀·CSV 파일 불러오기</button>
              <input ref={fileRef} type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void readFile(f); }} />
            </div>
            <p className="sub-2">「엑셀로 내보내기」로 받은 파일도 그대로 불러올 수 있습니다. 파일은 이 기기 안에서만 읽습니다.</p>
          </div>
          <ol className="bk-bulk-rows">
            {drafts.map((d, i) => {
              const c = checks[i], empty = !d.amount && !d.memo, cats = d.kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
              return (
                <li key={i} className={'bk-brow2' + (!empty && !c.ok ? ' bad' : '')}>
                  <div className="bk-brow2-g">
                    <DateField value={d.date} max="2099-12-31" ariaLabel={`${i + 1}번째 줄 날짜`} onChange={(e) => set(i, { date: e.target.value })} />
                    <select value={d.kind} aria-label={`${i + 1}번째 줄 구분`} onChange={(e) => set(i, { kind: e.target.value as BookKind })}><option value="expense">지출</option><option value="income">수입</option></select>
                    <select value={d.category} aria-label={`${i + 1}번째 줄 분류`} onChange={(e) => set(i, { category: e.target.value })}>{cats.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
                    <input inputMode="numeric" value={d.amount ? Number(d.amount).toLocaleString('ko-KR') : ''} placeholder="금액(원)" aria-label={`${i + 1}번째 줄 금액`} onChange={(e) => set(i, { amount: e.target.value.replace(/[^\d]/g, '').slice(0, 12) })} />
                    <input value={d.memo} maxLength={80} placeholder="메모 (선택)" aria-label={`${i + 1}번째 줄 메모`} onChange={(e) => set(i, { memo: e.target.value })} />
                    <button type="button" className="btn-ghost bk-brow2-x" aria-label={`${i + 1}번째 줄 지우기`} onClick={() => setDrafts((ds) => ds.length > 1 ? ds.filter((_, j) => j !== i) : [blankDraft()])}>빼기</button>
                  </div>
                  {!empty && !c.ok && <p className="bk-brow2-why">{c.reason}{c.dup ? ' — 저장하지 않습니다' : ''}</p>}
                </li>
              );
            })}
          </ol>
          <button type="button" className="btn-ghost" onClick={() => setDrafts((ds) => [...ds, blankDraft(ds[ds.length - 1]?.kind ?? 'expense', ds[ds.length - 1]?.date || todayText())].slice(0, MAX_BULK))}>+ 줄 추가</button>
          <div className="bk-bulk-foot">
            <span>저장할 기록 <b className="num">{good.length}건</b>{good.length ? <> · 합계 <b className="num">{total >= 0 ? '+' : '-'}{formatKrw(Math.abs(total))}</b></> : null}</span>
            <button type="button" className="btn-primary" onClick={saveAll} disabled={!good.length}>{good.length ? `${good.length}건 저장하기` : '저장하기'}</button>
          </div>
          {msg && <p className="bk-msg" role="status">{msg}</p>}
        </div>
      )}
    </section>
  );
}
