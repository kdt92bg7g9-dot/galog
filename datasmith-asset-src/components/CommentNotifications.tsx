'use client';

// 로그인하면 화면 상단에 뜨는 '덧글이 달렸습니다' 알림.
//
// 지키는 것
//  - 내 알림만 읽습니다(서버가 본인 것만 돌려줌). 없으면 아무것도 그리지 않습니다.
//  - [바로가기]를 누르면 그 코멘트 위치로 이동하고 확인 처리합니다.
//  - 한 번 닫으면 이 탭에서는 다시 뜨지 않습니다(매 화면 이동마다 다시 뜨는 것 방지).
//  - 자기가 쓴 코멘트는 알림이 만들어지지 않습니다(서버 규칙).
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  dismissSession,
  isDismissed,
  loadUnreadNotices,
  markAllNoticesRead,
  markNoticeRead,
  noticeHref,
  shortAgo,
  type Notice,
} from '@/lib/commentNotifications';

export default function CommentNotifications({ uid }: { uid: string }) {
  const [items, setItems] = useState<Notice[]>([]);
  const [open, setOpen] = useState(true);

  const refresh = useCallback(async () => {
    const res = await loadUnreadNotices();
    if (!res.ok) {
      setItems([]);
      return;
    }
    setItems(res.data.filter((n) => !isDismissed(n.id)));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, uid]);

  if (!open || items.length === 0) return null;

  function close() {
    dismissSession(items.map((n) => n.id));
    setOpen(false);
  }

  async function onOpen(notice: Notice) {
    void markNoticeRead(notice.id);
    dismissSession([notice.id]);
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-40 mx-auto max-w-xl pl-[64px] pr-3"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 8px)' }}
    >
      <div className="rounded-[12px] border border-[#0C1E36] bg-white p-3 shadow-lg">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[13px] font-bold text-slate-900">
            함께 보는 항목에 덧글이 {items.length}개 달렸습니다
          </p>
          <button
            type="button"
            onClick={close}
            aria-label="알림 닫기"
            className="shrink-0 text-[11px] font-bold text-slate-500 underline underline-offset-2"
          >
            닫기
          </button>
        </div>

        <ul className="mt-2 divide-y divide-slate-100">
          {items.map((n) => (
            <li key={n.id} className="py-2 first:pt-0 last:pb-0">
              <p className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-[11.5px] font-bold text-slate-700">{n.authorLabel}</span>
                <span className="num shrink-0 text-[10px] text-slate-400">{shortAgo(n.createdAt)}</span>
              </p>
              <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-[12px] leading-5 text-slate-800">
                {n.fieldKey ? <b className="mr-1">「{n.fieldKey}」</b> : null}{n.mentioned ? <span className="fc-at fc-at-me mr-1">@나</span> : null}
                {n.bodyPreview}
              </p>
              <Link prefetch={false}
                href={noticeHref(n)}
                onClick={() => { void onOpen(n); window.setTimeout(() => window.dispatchEvent(new Event('assetly-fc-go')), 450); }}
                className="mt-1 flex min-h-[34px] items-center justify-center rounded-[8px] border border-[#0C1E36] bg-white text-[12px] font-bold text-[#0C1E36]"
              >
                바로가기
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            onClick={async () => {
              await markAllNoticesRead();
              dismissSession(items.map((n) => n.id));
              setOpen(false);
            }}
            className="btn-ghost flex-1 text-[12px]"
          >
            모두 확인
          </button>
          <Link prefetch={false} href="/shared/" onClick={close} className="btn-primary btn-inline flex-1 text-[12px]">
            함께 보는 항목
          </Link>
        </div>
      </div>
    </div>
  );
}
