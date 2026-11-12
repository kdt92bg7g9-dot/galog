'use client';

// 공유한 항목의 코멘트 — 쓰기·고치기·삭제·대표 코멘트 지정.
//
// 지키는 것
//   - 서버(함께 쓰기)가 준비되지 않았으면 '이 기기에만 저장됩니다'를 화면에 그대로 적습니다.
//     상대에게 전달된 것처럼 보이게 하지 않습니다.
//   - 대표 코멘트는 한 항목에 하나만 켜집니다(새로 켜면 이전 것은 자동으로 꺼짐).
//   - 내가 쓴 코멘트에만 '수정'이 보입니다. 삭제는 쓴 사람만.
import { confirmTwice } from '@/lib/confirmTwice';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MAX_COMMENT_LENGTH,
  MAX_COMMENTS,
  addComment,
  applyPin,
  deleteComment,
  editComment,
  loadComments,
  loadLocalComments,
  pinComment,
  pinnedComment,
  saveLocalComments,
  sortComments,
  validateBody,
  type Comment,
} from '@/lib/comments';
import { currentScope } from '@/lib/storage';
import { pushNotice } from '@/lib/notifications';

export default function CommentPanel({
  recordId,
  title = '코멘트',
  onPinned,
}: {
  recordId: string;
  title?: string;
  /** 대표 코멘트가 바뀌면 알려 줍니다(상세 화면 최상단에 보여 주기 위해) */
  onPinned?: (comment: Comment | null) => void;
}) {
  const [list, setList] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [localOnly, setLocalOnly] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const me = currentScope() ?? '';

  const refresh = useCallback(async () => {
    const res = await loadComments(recordId);
    if (res.ok) {
      setList(res.data);
      setLocalOnly(false);
      return;
    }
    // 서버를 못 쓰면 이 기기 기록을 보여 주고, 그 사실을 알립니다.
    setList(sortComments(loadLocalComments(recordId)));
    setLocalOnly(true);
    setNotice(res.message);
  }, [recordId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // 주소에 #comment-<번호> 가 붙어 있으면 그 코멘트로 이동합니다.
  // (목록이 서버에서 늦게 오므로, 요소가 생길 때까지 잠깐 다시 시도합니다)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (!hash.startsWith('#comment-')) return;
    const target = hash.slice(1);
    let frame = 0;
    const started = performance.now();
    const tryScroll = () => {
      const el = document.getElementById(target);
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      if (performance.now() - started < 3000) frame = requestAnimationFrame(tryScroll);
    };
    frame = requestAnimationFrame(tryScroll);
    return () => cancelAnimationFrame(frame);
  }, [list.length]);

  const pinned = useMemo(() => pinnedComment(list), [list]);
  useEffect(() => {
    onPinned?.(pinned);
  }, [pinned, onPinned]);

  async function submit() {
    const check = validateBody(text);
    if (!check.ok) {
      setNotice(check.message);
      return;
    }
    if (list.length >= MAX_COMMENTS) {
      setNotice(`한 항목에 ${MAX_COMMENTS}개까지 남길 수 있습니다. 오래된 코멘트를 삭제하 주시길 바랍니다.`);
      return;
    }
    setBusy(true);
    const res = await addComment(recordId, check.value);
    setBusy(false);
    if (!res.ok) {
      // 서버 준비 전이면 기기에 저장합니다(같은 기기에서만 보임).
      if (!res.server) {
        const now = new Date().toISOString();
        const row: Comment = {
          id: `local_${Date.now().toString(36)}`,
          recordId,
          body: check.value,
          authorId: me,
          authorLabel: '나',
          createdAt: now,
          updatedAt: now,
          pinned: false,
        };
        const next = sortComments([row, ...list]);
        saveLocalComments(recordId, next);
        setList(next);
        setText('');
        setLocalOnly(true);
        setNotice('이 기기에만 저장했습니다. 상대 계정에는 보이지 않습니다.');
        return;
      }
      setNotice(res.message);
      return;
    }
    setText('');
    setNotice('');
    // 내가 남긴 코멘트도 알림함에 한 줄 남깁니다(상대에게 알림이 가는지는 서버 규칙).
    pushNotice(
      {
        type: 'comment',
        title: '코멘트를 남겼습니다.',
        detail: check.value.slice(0, 80),
        href: `/assets/view/?id=${encodeURIComponent(recordId)}`,
      },
      { dedupeKey: `comment:${recordId}:${Date.now()}` },
    );
    await refresh();
  }

  async function saveEdit(id: string) {
    const check = validateBody(editText);
    if (!check.ok) {
      setNotice(check.message);
      return;
    }
    const res = await editComment(id, check.value);
    if (!res.ok && res.server) {
      setNotice(res.message);
      return;
    }
    if (!res.ok) {
      const next = list.map((c) => (c.id === id ? { ...c, body: check.value, updatedAt: new Date().toISOString() } : c));
      saveLocalComments(recordId, next);
      setList(next);
    } else {
      await refresh();
    }
    setEditing(null);
    setEditText('');
  }

  async function remove(id: string) {
    if (!confirmTwice('이 댓글')) return;
    const res = await deleteComment(id);
    if (!res.ok && res.server) {
      setNotice(res.message);
      return;
    }
    if (!res.ok) {
      const next = list.filter((c) => c.id !== id);
      saveLocalComments(recordId, next);
      setList(next);
    } else {
      await refresh();
    }
  }

  async function togglePin(comment: Comment) {
    const next = comment.pinned ? false : true;
    const res = await pinComment(comment.id, next);
    if (!res.ok && res.server) {
      setNotice(res.message);
      return;
    }
    const updated = applyPin(list, comment.id, next);
    if (!res.ok) {
      saveLocalComments(recordId, updated);
      setList(updated);
    } else {
      await refresh();
    }
  }

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">{title}</h3>
        <span className="chip num">{list.length}</span>
      </div>
      <p className="sub-2 mt-1 leading-4">
        함께 쓰는 사람과 주고받는 짧은 메모입니다. 대표 코멘트로 정하면 이 항목 최상단에 계속 보입니다.
      </p>

      {localOnly ? (
        <p className="mt-2 rounded-[8px] bg-amber-50 px-2.5 py-2 text-[11px] leading-4 text-amber-800">
          {notice || '이 기기에만 저장됩니다.'} 상대 계정과 주고받으려면 함께 쓰기 준비가 필요합니다.
        </p>
      ) : notice ? (
        <p role="status" className="mt-2 rounded-[8px] bg-slate-50 px-2.5 py-2 text-[11px] leading-4 text-slate-700">
          {notice}
        </p>
      ) : null}

      {/* 쓰기 */}
      <div className="mt-2">
        <label className="block">
          <span className="sr-only">코멘트 내용</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={MAX_COMMENT_LENGTH}
            placeholder="예: 판매 시 상자 동봉."
            className="w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13px] leading-5 outline-none focus:border-blue-500"
          />
        </label>
        <div className="mt-1 flex items-center justify-between">
          <span className="num text-[10.5px] text-slate-400">
            {text.length} / {MAX_COMMENT_LENGTH}
          </span>
          <button type="button" onClick={() => void submit()} disabled={busy} className="btn-mini">
            {busy ? '남기는 중…' : '코멘트 남기기'}
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <p className="sub-2 mt-2 border-t border-slate-100 pt-2">아직 코멘트가 없습니다.</p>
      ) : (
        <ul className="mt-2 border-t border-slate-200 pt-1">
          {sortComments(list).map((c) => {
            const mine = c.authorId === me;
            const isEditing = editing === c.id;
            return (
              <li
                key={c.id}
                id={`comment-${c.id}`}
                className="scroll-mt-[16px] border-b border-slate-100 py-2 last:border-0"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="min-w-0 truncate text-[11.5px] font-bold text-slate-700">{c.authorLabel}</span>
                    {c.pinned ? (
                      <span className="shrink-0 rounded-[4px] bg-[#0C1E36] px-1.5 py-[1px] text-[9.5px] font-bold text-white">
                        대표
                      </span>
                    ) : null}
                  </span>
                  <span className="num shrink-0 text-[10px] text-slate-400">
                    {c.createdAt.slice(0, 10).replace(/-/g, '.')}
                    {c.updatedAt !== c.createdAt ? ' · 수정됨' : ''}
                  </span>
                </div>

                {isEditing ? (
                  <div className="mt-1">
                    <textarea
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={2}
                      maxLength={MAX_COMMENT_LENGTH}
                      className="w-full rounded-[8px] border border-slate-300 bg-white px-2.5 py-2 text-[12.5px] leading-5 outline-none focus:border-blue-500"
                    />
                    <div className="mt-1 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void saveEdit(c.id)}
                        className="btn-mini flex-1"
                      >
                        저장
                      </button>
                      <button type="button" onClick={() => setEditing(null)} className="btn-ghost flex-1 text-[11.5px]">
                        취소
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-5 text-slate-800">{c.body}</p>
                )}

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <button
                    type="button"
                    onClick={() => void togglePin(c)}
                    aria-pressed={c.pinned}
                    className={`text-[11px] font-bold ${c.pinned ? 'text-[#0C1E36]' : 'text-slate-500'} underline underline-offset-2`}
                  >
                    {c.pinned ? '대표 해제' : '대표 코멘트'}
                  </button>
                  {mine ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(c.id);
                          setEditText(c.body);
                        }}
                        className="text-[11px] font-bold text-slate-500 underline underline-offset-2"
                      >
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove(c.id)}
                        className="text-[11px] font-bold text-[#B5342A] underline underline-offset-2"
                      >
                        삭제
                      </button>
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
