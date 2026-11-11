'use client';

// =====================================================================
// 알림 센터 (v2.13.0)
//
// v2.13.0: 서버 알림 데이터 소스를 DATASMITH 통합 알림(public.datasmith_notifications, my_notifications RPC)으로
//   바꾸었습니다. DATASMITH 홈 · 공통 상단바 · DATASMITH Asset 알림 센터가 같은 저장소를 보므로
//   알림 수와 읽음 상태가 항상 같습니다. 읽음 처리도 통합 저장소의 RPC
//   (mark_notification_read / mark_all_notifications_read)로 하고,
//   datasmith:notif-changed 이벤트로 공통 상단바 배지를 즉시 다시 계산합니다.
//   기존의 배지 병합 오버라이드(window.__dsCbBadgeOverride)는 제거했습니다 —
//   배지는 통합 알림 수 하나로 통일합니다.
//
// 두 종류의 알림을 한 곳에서 보여 줍니다.
//  1) DATASMITH 통합 알림 — 모든 서비스(DATASMITH Asset · DATASMITH Pet · DATASMITH CV · DATASMITH)의 계정 알림.
//     서버에 저장되므로 기기를 바꾸어도 남아 있고, 어느 화면에서 읽어도 상태가 같습니다.
//  2) 이 기기 알림 — 등록·수정·처분 완료처럼 이 기기에서 일어난 일의 기록.
//     이 기기의 계정 저장 공간에만 남습니다.
//
// 지키는 것
//  - 통합 알림 RPC가 없으면 조용히 생략합니다(오류 화면 없음).
//  - 통합 알림을 누르면 읽음 처리 후 해당 서비스 화면(href)으로 이동합니다.
//  - 알림이 없으면 '알림이 없습니다'라고만 적습니다(지어내지 않음).
// =====================================================================
import { confirmTwice } from '@/lib/confirmTwice';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabase } from '@/lib/supabase/client';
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

/** DATASMITH 통합 알림 행 — public.datasmith_notifications (my_notifications RPC 반환) */
export type UnifiedNotification = {
  id: string;
  svc: string;
  notification_type: string;
  title: string;
  body: string;
  href: string;
  important: boolean;
  read_at: string | null;
  created_at: string;
};

const SVC_LABEL: Record<string, string> = {
  asset: 'DATASMITH Asset',
  pet: 'DATASMITH Pet',
  cv: 'DATASMITH CV',
  os: 'DATASMITH',
};

export default function NotificationBell({ uid }: { uid: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Notice[]>([]);
  const [unified, setUnified] = useState<UnifiedNotification[]>([]);
  const [open, setOpen] = useState(false);

  const refresh = useCallback(() => {
    setItems(loadNotices());
    void (async () => {
      const sb = getSupabase();
      if (!sb) {
        setUnified([]);
        return;
      }
      const res = await sb.rpc('my_notifications');
      if (res.error) {
        setUnified([]);
        return;
      }
      setUnified((res.data as UnifiedNotification[]) ?? []);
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

  // 통합 알림 기준 안 읽음 수 — 상단바·DATASMITH 홈과 같은 숫자입니다.
  const unread = unified.filter((n) => !n.read_at).length;

  // v2.23.0: 벨 클릭 가로채기를 제거했습니다 — 알림은 통합 상단바의 공통 알림 패널로만 엽니다(DATASMITH Pet와 동일).


  function goLocal(notice: Notice) {
    markNoticeRead(notice.id);
    refresh();
    setOpen(false);
    if (notice.href) router.push(notice.href);
  }

  // 통합 알림 — 읽음 처리(모든 화면 동기화) 후 해당 서비스 화면으로 이동합니다.
  async function goUnified(n: UnifiedNotification) {
    setOpen(false);
    const sb = getSupabase();
    if (sb) {
      const res = await sb.rpc('mark_notification_read', { p_id: n.id });
      if (!res.error) {
        try { document.dispatchEvent(new CustomEvent('datasmith:notif-changed')); } catch {}
      }
    }
    refresh();
    const href = n.href || '/';
    if (href.indexOf('/datasmith-asset') === 0) router.push(href.replace(/^\/datasmith-asset/, '') || '/');
    else window.location.href = href;
  }

  async function readAll() {
    markAllNoticesRead();
    const sb = getSupabase();
    if (sb) {
      const res = await sb.rpc('mark_all_notifications_read');
      if (!res.error) {
        try { document.dispatchEvent(new CustomEvent('datasmith:notif-changed')); } catch {}
      }
    }
    refresh();
  }

  if (!open) return null;

  return (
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

        {items.length === 0 && unified.length === 0 ? (
          <p className="sub-2 py-6 text-center leading-5">
            아직 알림이 없습니다. 자산을 등록하거나 처분을 마치면, 다른 서비스의 소식이 생기면 여기에 표시됩니다.
          </p>
        ) : null}

        {/* ── DATASMITH 통합 알림 (모든 서비스) ── */}
        {unified.length > 0 ? (
          <div className="mt-1">
            <p className="mt-2 px-1 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">DATASMITH 알림 · 모든 서비스</p>
            <ul>
              {unified.map((n) => {
                const isUnread = !n.read_at;
                return (
                  <li key={`u_${n.id}`} className="border-b border-slate-100 last:border-b-0">
                    <button type="button" onClick={() => void goUnified(n)} className="flex w-full items-start gap-2 py-2.5 text-left">
                      <span
                        aria-hidden
                        className={`mt-[6px] h-[6px] w-[6px] shrink-0 rounded-full ${isUnread ? 'bg-[#C2410C]' : 'bg-slate-200'}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-1.5">
                          <span className="chip shrink-0">{SVC_LABEL[n.svc] ?? n.svc}</span>
                          <span className={`min-w-0 flex-1 truncate text-[13px] ${isUnread ? 'font-bold text-slate-800' : 'font-medium text-slate-500'}`}>
                            {n.title}
                          </span>
                        </span>
                        {n.body ? <span className="mt-[2px] block truncate text-[11.5px] text-slate-500">{n.body}</span> : null}
                        <span className="num mt-[2px] block text-[10.5px] text-slate-400">{timeAgo(n.created_at)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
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
              if (!window.confirm('알림을 모두 지울까요? 지운 알림은 복원할 수 없습니다.')) return;
              clearNotices();
              refresh();
            }}
            disabled={items.length === 0}
            className="btn-mini-ghost flex-1"
          >
            기기 알림 삭제
          </button>
        </div>

        <a
          href="/?panel=notif"
          onClick={() => setOpen(false)}
          className="btn-mini-ghost mt-1.5 flex w-full items-center justify-center"
        >
          전체 알림 보기 · DATASMITH 알림 센터
        </a>

        <p className="sub-2 mt-2 leading-4">
          DATASMITH 통합 알림은 계정에 저장되어 모든 서비스·기기에서 같은 상태로 표시됩니다. 이 기기 기록은 이 기기의 사용자 계정에만 저장됩니다.
        </p>
      </div>
    </div>
  );
}
