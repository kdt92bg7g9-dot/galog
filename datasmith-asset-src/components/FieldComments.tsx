'use client';

// 줄마다 다는 코멘트 + @부르기 (2026-11-13 대표 지시)
//
//  · 자산 상세의 각 줄(예: 「매달 이자」)에 마우스를 올리거나 누르면 그 줄에 코멘트를 달 수 있습니다.
//  · @로 부를 수 있는 사람은 「이 항목을 함께 보는 사람」뿐입니다(서버가 다시 검사).
//  · 부르면 그 사람의 알림 센터에 뜨고, 누르면 이 줄로 바로 옵니다(주소 뒤 #fc=줄이름).
//  · 서버 준비 전에는 `legacy`(예전 코멘트 칸)를 그대로 보여 줍니다. 예전 코멘트는 지우지 않고 「이전 코멘트」로 남깁니다.
//
//  mode="scope": children 안의 `.stmt-row` 줄을 누를 수 있게 만듭니다(자산 상세).
//  mode="list" : 줄 이름별로 묶은 목록을 보여 줍니다(함께 보기 화면 — 그 화면에는 줄 자체가 없기 때문).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  MAX_COMMENT_LENGTH,
  addFieldComment,
  deleteComment,
  groupByField,
  loadComments,
  loadPeople,
  parseFieldHash,
  validateBody,
  type Comment,
  type CommentPerson,
} from '@/lib/comments';
import { confirmTwice } from '@/lib/confirmTwice';

const BASIC_FIELD = '항목 전체';

function rowLabel(row: Element): string {
  const el = row.querySelector('.stmt-label') ?? row.firstElementChild;
  if (!el) return '';
  // 라벨 아래 작은 설명이 붙은 줄은 첫 글만 씁니다.
  const first = Array.from(el.childNodes).find((n) => (n.textContent ?? '').trim() !== '');
  return ((first?.textContent ?? el.textContent ?? '').replace(/\s+/g, ' ').trim()).slice(0, 60);
}
function rowValue(row: Element): string {
  const el = row.querySelector('.stmt-value') ?? row.lastElementChild;
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
}
function day(iso: string): string {
  return iso.slice(0, 10).replace(/-/g, '.');
}

export default function FieldComments({
  recordId,
  mode,
  children,
  legacy,
}: {
  recordId: string;
  mode: 'scope' | 'list';
  children?: ReactNode;
  /** 서버 준비 전에 대신 보여 줄 예전 코멘트 칸 */
  legacy?: ReactNode;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState<boolean | null>(null);
  const [people, setPeople] = useState<CommentPerson[]>([]);
  const [list, setList] = useState<Comment[]>([]);
  const [open, setOpen] = useState<{ field: string; value: string } | null>(null);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const me = people.find((p) => p.me)?.id ?? '';
  const others = useMemo(() => people.filter((p) => !p.me), [people]);
  const nameOf = useCallback((id: string) => people.find((p) => p.id === id)?.label ?? '함께 쓰는 사람', [people]);
  const groups = useMemo(() => groupByField(list), [list]);
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of list) if (c.fieldKey) m[c.fieldKey] = (m[c.fieldKey] ?? 0) + 1;
    return m;
  }, [list]);
  const legacyOld = useMemo(() => list.filter((c) => !c.fieldKey), [list]);

  const refresh = useCallback(async () => {
    const res = await loadComments(recordId);
    if (res.ok) setList(res.data);
  }, [recordId]);

  useEffect(() => {
    let alive = true;
    void loadPeople(recordId).then((r) => {
      if (!alive) return;
      setReady(r.ready);
      setPeople(r.people);
      if (r.ready) void refresh();
    });
    return () => { alive = false; };
  }, [recordId, refresh]);

  // 줄에 표시 달기(누를 수 있음 · 코멘트 수). 화면이 다시 그려져도 다시 답니다.
  useEffect(() => {
    if (mode !== 'scope' || !ready || !box.current) return;
    const root = box.current;
    const mark = () => {
      root.querySelectorAll('div.stmt-row').forEach((row) => {
        if (row.closest('[data-fc-skip]')) return;
        const label = rowLabel(row);
        if (!label) return;
        if (row.getAttribute('data-fc') !== label) row.setAttribute('data-fc', label);
        if (!row.hasAttribute('tabindex')) { row.setAttribute('tabindex', '0'); row.setAttribute('role', 'button'); }
        const n = counts[label] ?? 0;
        const want = n > 0 ? String(n) : null;
        if (row.getAttribute('data-fc-n') !== want) { if (want) row.setAttribute('data-fc-n', want); else row.removeAttribute('data-fc-n'); }
        const al = `${label} 코멘트${n ? ` ${n}개` : ' 달기'}`;
        if (row.getAttribute('aria-label') !== al) row.setAttribute('aria-label', al);
      });
    };
    mark();
    const mo = new MutationObserver(mark);
    mo.observe(root, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [mode, ready, counts]);

  // 알림에서 넘어온 경우(#fc=줄이름): 그 줄로 가서 열어 줍니다.
  const jump = useCallback(() => {
    if (!ready) return;
    const h = parseFieldHash(window.location.hash);
    if (!h || !h.field) return;
    if (h.rec && h.rec !== recordId) return;
    if (mode === 'scope' && box.current) {
      const row = Array.from(box.current.querySelectorAll('[data-fc]')).find((r) => r.getAttribute('data-fc') === h.field);
      if (row) {
        row.scrollIntoView({ block: 'center', behavior: 'smooth' });
        row.classList.add('fc-flash');
        window.setTimeout(() => row.classList.remove('fc-flash'), 2600);
        setOpen({ field: h.field, value: rowValue(row) });
        return;
      }
    }
    if (mode === 'list' && box.current) box.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setOpen({ field: h.field, value: '' });
  }, [ready, mode, recordId]);

  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(jump, 350);
    window.addEventListener('hashchange', jump);
    window.addEventListener('assetly-fc-go', jump);
    return () => { window.clearTimeout(t); window.removeEventListener('hashchange', jump); window.removeEventListener('assetly-fc-go', jump); };
  }, [ready, jump]);

  function pick(e: React.MouseEvent | React.KeyboardEvent) {
    if (!ready) return;
    const t = e.target as HTMLElement;
    if (t.closest('a,button,input,select,textarea,label')) return;
    const row = t.closest('[data-fc]');
    if (!row || !box.current?.contains(row)) return;
    if ('key' in e && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    start(row.getAttribute('data-fc') ?? '', rowValue(row));
  }
  function start(field: string, value: string) {
    setOpen({ field, value }); setText(''); setPicked([]); setMsg('');
  }

  async function send() {
    if (!open || busy) return;
    const v = validateBody(text);
    if (!v.ok) { setMsg(v.message); return; }
    setBusy(true);
    const res = await addFieldComment(recordId, open.field === BASIC_FIELD ? '' : open.field, v.value, picked);
    setBusy(false);
    if (!res.ok) { setMsg(res.message); return; }
    setText(''); setMsg(picked.length ? `${picked.map(nameOf).join(', ')} 님에게 알림을 보냈습니다.` : '코멘트를 남겼습니다.');
    setPicked([]);
    await refresh();
    window.dispatchEvent(new Event('assetly-comments-change'));
  }
  async function remove(c: Comment) {
    if (!confirmTwice('이 코멘트')) return;
    const res = await deleteComment(c.id);
    if (!res.ok) { setMsg(res.message); return; }
    await refresh();
  }

  // 자산 상세: 준비 여부와 상관없이 같은 자리에 그려 화면이 다시 만들어지지 않게 합니다.
  if (mode === 'scope' && !ready) return <div ref={box} className="space-y-3">{children}{ready === false ? (legacy ?? null) : null}</div>;
  if (ready === null) return null;
  if (!ready) return <>{legacy ?? null}</>;

  const thread = open ? list.filter((c) => (open.field === BASIC_FIELD ? !c.fieldKey : c.fieldKey === open.field)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : [];
  const canWrite = open ? open.field !== BASIC_FIELD || mode === 'list' : false;

  const sheet = open ? (
    <div className="fc-back" role="dialog" aria-modal="true" aria-label={`${open.field} 코멘트`} onClick={(e) => { if (e.target === e.currentTarget) setOpen(null); }}>
      <div className="fc-sheet">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="h-cap">이 줄에 코멘트</p>
            <h3 className="mt-0.5 truncate text-[15px] font-extrabold tracking-[-0.02em] text-slate-900">{open.field}</h3>
            {open.value ? <p className="num mt-0.5 text-[12.5px] font-bold text-slate-600">{open.value}</p> : null}
          </div>
          <button type="button" onClick={() => setOpen(null)} className="shrink-0 text-[12px] font-bold text-slate-500 underline underline-offset-2">닫기</button>
        </div>

        <ul className="fc-thread">
          {thread.length === 0 ? <li className="py-3 text-center text-[12px] text-slate-500">아직 코멘트가 없습니다.</li> : null}
          {thread.map((c) => (
            <li key={c.id} className="fc-item">
              <p className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-[11.5px] font-bold text-slate-700">{c.authorId === me ? '나' : nameOf(c.authorId)}</span>
                <span className="num shrink-0 text-[10px] text-slate-400">{day(c.createdAt)}</span>
              </p>
              {(c.mentions ?? []).length > 0 ? (
                <p className="mt-0.5 flex flex-wrap gap-1">{(c.mentions ?? []).map((id) => <span key={id} className={`fc-at ${id === me ? 'fc-at-me' : ''}`}>@{id === me ? '나' : nameOf(id)}</span>)}</p>
              ) : null}
              <p className="mt-0.5 whitespace-pre-wrap text-[13px] leading-5 text-slate-900">{c.body}</p>
              {c.authorId === me ? <button type="button" onClick={() => void remove(c)} className="mt-0.5 text-[10.5px] font-bold text-slate-400 underline underline-offset-2">삭제</button> : null}
            </li>
          ))}
        </ul>

        {canWrite ? (
          <div className="mt-2 border-t border-slate-200 pt-2.5">
            {others.length > 0 ? (
              <div>
                <p className="h-cap">부를 사람 (함께 보는 사람만)</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {others.map((p) => {
                    const on = picked.includes(p.id);
                    return (
                      <button key={p.id} type="button" aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id])} className={`fc-chip ${on ? 'fc-chip-on' : ''}`}>
                        @{p.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="sub-2">이 항목을 함께 보는 사람이 없어 부를 사람이 없습니다. 위쪽 [자산 정보 공유]를 켜면 부를 수 있습니다. 코멘트는 나만 보는 메모로 남습니다.</p>
            )}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              maxLength={MAX_COMMENT_LENGTH}
              placeholder={picked.length ? '부른 사람에게 전할 말을 적어 주시길 바랍니다' : '이 줄에 남길 말을 적어 주시길 바랍니다'}
              className="mt-2 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13.5px]"
            />
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="num text-[10.5px] text-slate-400">{text.length} / {MAX_COMMENT_LENGTH}</span>
              <button type="button" disabled={busy} onClick={() => void send()} className="btn-primary btn-inline text-[12.5px]">{busy ? '보내는 중' : picked.length ? '부르고 남기기' : '남기기'}</button>
            </div>
          </div>
        ) : (
          <p className="sub-2 mt-2 border-t border-slate-200 pt-2">예전 방식으로 남긴 코멘트입니다. 새 코멘트는 각 줄을 눌러 남겨 주시길 바랍니다.</p>
        )}
        {msg ? <p className="mt-1.5 text-[11.5px] font-bold text-slate-700" role="status">{msg}</p> : null}
      </div>
    </div>
  ) : null;

  if (mode === 'list') {
    return (
      <div ref={box} className="border-t border-slate-200 pt-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="h-cap">줄별 코멘트</p>
          <button type="button" onClick={() => start(BASIC_FIELD, '')} className="text-[11px] font-bold text-blue-600">코멘트 남기기</button>
        </div>
        {groups.length === 0 ? <p className="sub-2 mt-1">아직 코멘트가 없습니다.</p> : (
          <ul className="mt-1 space-y-1">
            {groups.map((g) => {
              const last = g.items[g.items.length - 1];
              const called = g.items.some((c) => (c.mentions ?? []).includes(me));
              return (
                <li key={g.field || '-'}>
                  <button type="button" onClick={() => start(g.field || BASIC_FIELD, '')} className="fc-group">
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] font-bold text-slate-800">{g.field || BASIC_FIELD}{called ? <span className="fc-at fc-at-me ml-1">@나</span> : null}</span>
                      <span className="mt-0.5 block truncate text-[11.5px] text-slate-500">{last ? last.body : ''}</span>
                    </span>
                    <span className="num shrink-0 text-[11px] font-bold text-slate-500">{g.items.length}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {sheet}
      </div>
    );
  }

  return (
    <div ref={box} className="fc-scope space-y-3" onClick={pick} onKeyDown={pick}>
      {children}
      <p className="fc-hint">각 줄(예: 매달 이자)을 누르면 그 줄에 코멘트를 남기고, 함께 보는 사람을 @로 부를 수 있습니다.</p>
      {legacyOld.length > 0 ? (
        <button type="button" onClick={() => start(BASIC_FIELD, '')} className="btn-ghost w-full text-[12.5px]">이전 코멘트 {legacyOld.length}개 보기</button>
      ) : null}
      {sheet}
    </div>
  );
}
