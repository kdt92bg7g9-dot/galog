'use client';

// =====================================================================
// 알림 벨 (v2.5.0)
//
// 두 종류의 알림을 한 곳에서 보여 줍니다.
//  1) 토론장 알림 — 다른 사용자가 새 글을 올리면 로그인 서버에서 도착합니다.
//     서버에 저장되므로 기기를 바꾸어도 남아 있습니다.
//  2) 이 기기 알림 — 등록·수정·처분 완료처럼 이 기기에서 일어난 일의 기록입니다.
//     이 기기의 계정 저장 공간에만 남습니다.
//
// 지키는 것
//  - 서버 준비(LIVFOLIO_SQL_13)가 없으면 토론장 알림은 조용히 생략합니다(오류 화면 없음).
//  - 알림을 눌러도 자동으로 '읽음'만 표시하고, 화면 이동은 사용자가 고른 곳으로만 갑니다.
//  - 알림이 없으면 '알림이 없습니다'라고만 적습니다(지어내지 않음).
// =====================================================================
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  NOTICE_EVENT,
  NOTICE_TYPE_LABEL,
  clearNotices,
  loadNotices,
  markAllNoticesRead,
  markNoticeRead,
  timeAgo,
  unreadCount,
  type Notice,
} from '@/lib/notifications';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type CommunityNotification,
} from '@/lib/community';

export default function NotificationBell({ uid }: { uid: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Notice[]>([]);
  const [server, setServer] = useState<CommunityNotification[]>([]);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(() => {
    setItems(loadNotices());
    void (async () => {
      const res = await listNotifications();
      if (res.ok) setServer(res.data);
      else setServer([]);
    })();
  }, []);

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener(NOTICE_EVENT, onChange);
    window.addEventListener('assetly-data-change', onChange);
    window.addEventListener('assetly-community-change', onChange);
    return () => {
      window.removeEventListener(NOTICE_EVENT, onChange);
      window.removeEventListener('assetly-data-change', onChange);
      window.removeEventListener('assetly-community-change', onChange);
    };
  }, [refresh, uid]);

  const serverUnread = server.filter((n) => !n.read).length;
  const unread = unreadCount(items) + serverUnread;

  function openSheet() {
    setOpen(true);
    refresh();
  }

  function goLocal(notice: Notice) {
    markNoticeRead(notice.id);
    refresh();
    setOpen(false);
    if (notice.href) router.push(notice.href);
  }

  async function goServer(n: CommunityNotification) {
    setOpen(false);
    await markNotificationRead(n.id);
    refresh();
    router.push('/community/');
  }

  async function readAll() {
    markAllNoticesRead();
    await markAllNotificationsRead();
    refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={openSheet}
        aria-label={unread > 0 ? `알림 ${unread}개 읽지 않음` : '알림'}
        className={`relative flex h-full min-h-[52px] w-full flex-col items-center justify-center gap-[4px] ${
          unread > 0 ? 'bg-[#FFF8E1]' : ''
        }`}
      >
        <span className="relative">
          <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden>
            <path
              d="M5.5 8.2a4.5 4.5 0 0 1 9 0v2.4l1.2 2.1H4.3l1.2-2.1zM8 14.6a2 2 0 0 0 4 0"
              stroke={unread > 0 ? '#0C1E36' : '#94A0AE'}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {unread > 0 ? (
            <span
              aria-hidden
              className="num absolute -right-[7px] -top-[5px] flex h-[14px] min-w-[14px] items-center justify-center rounded-full bg-[#C2410C] px-[3px] text-[8.5px] font-bold leading-none text-white"
            >
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </span>
        <span className={`text-[9.5px] leading-none ${unread > 0 ? 'font-bold text-[#0C1E36]' : 'font-semibold text-slate-400'}`}>
          알림
        </span>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 sm:items-center" role="dialog" aria-modal="true" aria-label="알림">
          <button type="button" aria-label="닫기" onClick={() => setOpen(false)} className="absolute inset-0 cursor-default" />
          <div
            className="relative max-h-[78vh] w-full max-w-xl overflow-y-auto rounded-t-[14px] border border-slate-200 bg-white px-4 pb-4 sm:rounded-[14px] sm:mx-4"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}
          >
            <div className="sticky top-0 -mx-4 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
              <div className="flex items-baseline gap-2">
                <h2 className="h-sec">알림</h2>
                <span className="num text-[11px] text-slate-500">안 읽음 {unread}개</span>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="btn-mini-ghost">
                닫기
              </button>
            </div>

            {items.length === 0 && server.length === 0 ? (
              <p className="sub-2 py-6 text-center leading-5">
                아직 알림이 없습니다. 자산을 등록하거나 처분을 마치면, 토론장에 새 글이 올라오면 여기에 표시됩니다.
              </p>
            ) : null}

            {/* ── 토론장 알림 (서버) ── */}
            {server.length > 0 ? (
              <div className="mt-1">
                <p className="mt-2 px-1 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">토론장</p>
                <ul>
                  {server.map((n) => (
                    <li key={`s_${n.id}`} className="border-b border-slate-100 last:border-b-0">
                      <button type="button" onClick={() => void goServer(n)} className="flex w-full items-start gap-2 py-2.5 text-left">
                        <span
                          aria-hidden
                          className={`mt-[6px] h-[6px] w-[6px] shrink-0 rounded-full ${n.read ? 'bg-slate-200' : 'bg-[#C2410C]'}`}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline gap-1.5">
                            <span className="chip shrink-0">커뮤니티</span>
                            <span className={`min-w-0 flex-1 truncate text-[13px] ${n.read ? 'font-medium text-slate-500' : 'font-bold text-slate-800'}`}>
                              {n.title}
                            </span>
                          </span>
                          {n.body ? <span className="mt-[2px] block truncate text-[11.5px] text-slate-500">{n.body}</span> : null}
                          <span className="num mt-[2px] block text-[10.5px] text-slate-400">{timeAgo(n.createdAt)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* ── 이 기기 알림 ── */}
            {items.length > 0 ? (
              <div className="mt-1">
                <p className="mt-2 px-1 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">이 기기 기록</p>
                <ul>
                  {items.map((n) => (
                    <li key={n.id} className="border-b border-slate-100 last:border-b-0">
                      <button
                        type="button"
                        onClick={() => goLocal(n)}
                        className="flex w-full items-start gap-2 py-2.5 text-left"
                      >
                        <span
                          aria-hidden
                          className={`mt-[6px] h-[6px] w-[6px] shrink-0 rounded-full ${n.read ? 'bg-slate-200' : 'bg-[#C2410C]'}`}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline gap-1.5">
                            <span className="chip shrink-0">{NOTICE_TYPE_LABEL[n.type]}</span>
                            <span className={`min-w-0 flex-1 truncate text-[13px] ${n.read ? 'font-medium text-slate-500' : 'font-bold text-slate-800'}`}>
                              {n.title}
                            </span>
                          </span>
                          {n.detail ? <span className="mt-[2px] block truncate text-[11.5px] text-slate-500">{n.detail}</span> : null}
                          <span className="num mt-[2px] block text-[10.5px] text-slate-400">{timeAgo(n.createdAt)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-3 flex gap-1.5">
              <button
                type="button"
                onClick={() => void readAll()}
                disabled={unread === 0}
                className="btn-mini-ghost flex-1"
              >
                모두 읽음
              </button>
              <button
                type="button"
                onClick={() => {
                  clearNotices();
                  refresh();
                }}
                disabled={items.length === 0}
                className="btn-mini-ghost flex-1"
              >
                기기 알림 삭제
              </button>
            </div>

            <p className="sub-2 mt-2 leading-4">
              토론장 알림은 로그인 서버에 저장되어 기기와 관계없이 도착합니다. 이 기기 기록은 이 기기의 사용자 계정에만 저장됩니다.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
