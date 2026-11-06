'use client';

// 항목 상세 화면 최상단에 붙는 '대표 코멘트' 띠.
//
// 지키는 것
//   - 대표 코멘트가 없으면 아무것도 그리지 않습니다(빈 칸을 만들지 않음).
//   - 코멘트가 바뀌면 다시 읽어 최신 대표 코멘트를 보여 줍니다.
import { useCallback, useEffect, useState } from 'react';
import { loadComments, loadLocalComments, pinnedComment, sortComments, type Comment } from '@/lib/comments';

export default function PinnedComment({ recordId }: { recordId: string }) {
  const [pinned, setPinned] = useState<Comment | null>(null);

  const refresh = useCallback(async () => {
    const res = await loadComments(recordId);
    const list = res.ok ? res.data : sortComments(loadLocalComments(recordId));
    setPinned(pinnedComment(list));
  }, [recordId]);

  useEffect(() => {
    void refresh();
    const onChange = () => void refresh();
    window.addEventListener('assetly-comments-change', onChange);
    window.addEventListener('assetly-data-change', onChange);
    return () => {
      window.removeEventListener('assetly-comments-change', onChange);
      window.removeEventListener('assetly-data-change', onChange);
    };
  }, [refresh]);

  if (!pinned) return null;

  return (
    <section className="rounded-[10px] border border-[#0C1E36] bg-[#F7F9FC] px-3 py-2.5">
      <p className="flex items-center gap-1.5">
        <span className="rounded-[4px] bg-[#0C1E36] px-1.5 py-[1px] text-[9.5px] font-bold text-white">대표</span>
        <span className="text-[10px] font-bold uppercase tracking-[0.07em] text-slate-500">대표 코멘트</span>
      </p>
      <p className="mt-1 whitespace-pre-wrap text-[13px] font-semibold leading-5 text-slate-900">{pinned.body}</p>
      <p className="mt-0.5 text-[10.5px] text-slate-500">
        {pinned.authorLabel} · {pinned.createdAt.slice(0, 10).replace(/-/g, '.')}
      </p>
    </section>
  );
}
