'use client';
// 화면에서 예기치 않은 오류가 나도 "Application error" 흰 화면 대신 안내와 복구 버튼을 보여 줍니다.
// · 배포 직후 옛 화면이 새 파일을 못 찾는 경우(ChunkLoadError)는 1회 자동 새로고침합니다.
// · 오류 내용은 이 기기 화면에만 표시하며 서버로 보내지 않습니다.
import { useEffect } from 'react';

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const msg = String(error?.message || '');
  const stale = /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported|Importing a module script failed|Load failed/i.test(
    `${error?.name || ''} ${msg}`,
  );
  useEffect(() => {
    if (!stale) return;
    try {
      if (sessionStorage.getItem('ds-chunk-reload') !== '1') {
        sessionStorage.setItem('ds-chunk-reload', '1');
        window.location.reload();
        return;
      }
      sessionStorage.removeItem('ds-chunk-reload');
    } catch {
      /* 저장소를 쓸 수 없으면 아래 안내만 표시 */
    }
  }, [stale]);
  return (
    <main className="mx-auto max-w-xl space-y-3 px-4 py-10" role="alert">
      <h2 className="text-[16px] font-extrabold text-[#0C1E36]">화면을 불러오지 못했습니다</h2>
      <p className="sub">
        {stale
          ? '새 버전이 배포되어 화면 파일이 바뀌었습니다. 다시 불러오면 해결됩니다.'
          : '일시적인 오류일 수 있습니다. 다시 시도해도 반복되면 아래 내용을 관리팀에 알려 주세요. 입력한 자산 기록은 이 기기와 계정에 그대로 있습니다.'}
      </p>
      <p className="sub-2 break-all rounded-[8px] bg-slate-100 px-3 py-2">{msg || '알 수 없는 오류'}</p>
      <div className="flex gap-2">
        <button type="button" className="btn-ghost flex-1" onClick={() => reset()}>
          다시 시도
        </button>
        <button type="button" className="btn-ghost flex-1" onClick={() => window.location.reload()}>
          새로고침
        </button>
        <a className="btn-ghost flex-1 text-center" href="/datasmith-asset/assets/">
          자산 목록
        </a>
      </div>
    </main>
  );
}
