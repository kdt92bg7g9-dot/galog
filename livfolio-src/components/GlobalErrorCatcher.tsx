'use client';

// 화면에서 난 오류를 이 기기에만 남깁니다. 서버로 보내지 않습니다.
import { useEffect } from 'react';
import { logEntry } from '@/lib/logs';

export default function GlobalErrorCatcher() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      logEntry({ kind: 'error', message: e.message || '알 수 없는 오류', where: e.filename });
    };
    const onReject = (e: PromiseRejectionEvent) => {
      const reason = e.reason;
      logEntry({
        kind: 'error',
        message: typeof reason === 'string' ? reason : reason?.message ?? '예기치 않은 오류',
        where: 'promise',
      });
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onReject);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onReject);
    };
  }, []);
  return null;
}
