'use client';

// =====================================================================
// 서버 자동 저장 상태 표시 (v2.1.14)
//
// 사용자 지적
//   "휴대폰으로 볼때 서버 저장 완료 저렇게 보여서 거슬려."
//   → 예전에는 화면 최상단에 가로로 꽉 찬 초록 띠가 늘 떠 있었습니다.
//     아이폰 상태 표시줄(시계·배터리)과 겹쳤고, 저장이 끝나도 계속 남았습니다.
//
// 지금
//   · 자리: 화면 상단쪽이 아니라 오른쪽 하단. 아이폰 상태 표시줄을 건드리지 않습니다.
//   · 크기: 휴대폰에서는 「● 저장됨」처럼 짧게. 넓은 화면에서만 설명을 덧붙입니다.
//   · 시간: 저장이 끝나면 2.2초 뒤 스스로 사라집니다.
//   · 문제(연결 끊김·실패·충돌)일 때만 「자세히」가 나오고, 아래에서 작게 펼쳐집니다.
// =====================================================================
import { useEffect, useRef, useState } from 'react';
import {
  getAutoStatus,
  startAutoSync,
  resolveSyncConflict,
  type AutoStatus,
} from '@/lib/autosync/engine';
import { HIDE_SAVED_AFTER, isProblemState, labelFor, shouldAutoHide } from '@/lib/syncBadge';

export default function AutoSync({ uid }: { uid: string }) {
  const [status, setStatus] = useState<AutoStatus>(getAutoStatus());
  const [hidden, setHidden] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const changed = () => setStatus({ ...getAutoStatus() });
    window.addEventListener('assetly-sync-status', changed);
    const stop = startAutoSync(uid);
    return () => {
      stop();
      window.removeEventListener('assetly-sync-status', changed);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [uid]);

  const problem = isProblemState(status.state, status.pending, status.conflicts.length);

  // 저장이 끝나면 잠시 보여 준 뒤 숨깁니다. 문제가 있으면 지속적으로 표시됩니다.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!shouldAutoHide(status.state, status.pending, status.conflicts.length)) {
      setHidden(false);
      return;
    }
    setHidden(false);
    timer.current = setTimeout(() => setHidden(true), HIDE_SAVED_AFTER);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [status.state, status.pending, status.conflicts.length]);

  if (!problem && hidden) return null;

  const tone = problem
    ? 'border-amber-300 bg-amber-50 text-amber-900'
    : status.state === 'saved'
      ? 'border-green-300 bg-green-50 text-green-800'
      : 'border-slate-300 bg-white text-slate-700';

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-end px-3"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}
    >
      <div className="pointer-events-auto w-full max-w-[280px] sm:max-w-[340px]">
        <div
          role="status"
          aria-live="polite"
          className={`ml-auto flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 shadow-[0_2px_10px_rgba(16,24,34,0.10)] ${tone}`}
        >
          <span
            aria-hidden
            className={`h-[6px] w-[6px] shrink-0 rounded-full ${
              status.state === 'saved' ? 'bg-green-600' : problem ? 'bg-amber-500' : 'bg-slate-400'
            }`}
          />
          <span className="shrink-0 text-[11px] font-bold leading-4">{labelFor(status.state)}</span>
          {status.pending > 0 ? (
            <span className="num shrink-0 text-[10.5px] font-semibold leading-4 opacity-70">
              {status.pending}건
            </span>
          ) : null}
          {/* 설명은 넓은 화면에서만. 좁은 화면에서는 잘리지 않게 감춥니다. */}
          <span className="hidden min-w-0 truncate text-[10.5px] leading-4 opacity-70 sm:inline">
            {status.message}
          </span>
          {problem ? (
            <button
              type="button"
              onClick={() => setSheetOpen((v) => !v)}
              className="ml-0.5 shrink-0 rounded-full border border-current px-1.5 py-0.5 text-[10px] font-bold"
            >
              {sheetOpen ? '닫기' : '자세히'}
            </button>
          ) : null}
        </div>

        {sheetOpen && problem ? (
          <div className="mt-1.5 rounded-[10px] border border-amber-300 bg-white p-2.5 shadow-lg">
            <p className="break-keep text-[11.5px] leading-4 text-slate-700">{status.message}</p>
            {status.pending > 0 ? (
              <p className="num mt-1 text-[10.5px] font-semibold text-slate-500">
                미전송 {status.pending}건 · 기기에 보관 중입니다
              </p>
            ) : null}

            {status.conflicts.map((key) => (
              <div key={key} className="mt-2 border-t border-slate-200 pt-2">
                <p className="break-keep text-[11px] leading-4 text-slate-700">
                  두 기기에서 같은 기록을 고쳤습니다.
                </p>
                <div className="mt-1.5 flex gap-1.5">
                  <button
                    type="button"
                    className="min-h-[32px] flex-1 rounded-[7px] border border-slate-300 px-2 text-[11px] font-bold text-slate-800"
                    onClick={() => resolveSyncConflict(uid, key, 'local')}
                  >
                    이 기기 내용
                  </button>
                  <button
                    type="button"
                    className="min-h-[32px] flex-1 rounded-[7px] border border-slate-300 px-2 text-[11px] font-bold text-slate-800"
                    onClick={() => resolveSyncConflict(uid, key, 'server')}
                  >
                    계정 내용
                  </button>
                </div>
              </div>
            ))}

            {status.state === 'error' || status.state === 'offline' ? (
              <button
                type="button"
                className="mt-2 min-h-[36px] w-full rounded-[8px] bg-[#0C1E36] px-3 text-[11.5px] font-bold text-white"
                onClick={() => window.dispatchEvent(new Event('assetly-sync-retry'))}
              >
                다시 시도
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
