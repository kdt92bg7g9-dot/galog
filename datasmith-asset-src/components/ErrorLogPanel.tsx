'use client';

import { confirmTwice } from '@/lib/confirmTwice';
import { useEffect, useState } from 'react';
import { clearLogs, loadLogs, logsAsText } from '@/lib/logs';

export default function ErrorLogPanel() {
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    setCount(loadLogs().length);
  }, []);

  async function onCopy() {
    const text = logsAsText();
    try {
      await navigator.clipboard.writeText(text);
      setCopied('복사했습니다. 문의할 때 붙여입력해 주세요.');
    } catch {
      setCopied('복사가 막혔습니다. 화면의 내용을 길게 눌러 복사해 주세요.');
    }
  }

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <div>
          <h3 className="h-sec">오류 기록</h3>
          <p className="sub mt-1.5">
            화면에서 문제가 생기면 이 기기에만 짧게 남습니다. 서버로 보내지 않습니다.
          </p>
        </div>
        <span className="num sub-2">{count}건</span>
      </div>

      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => setOpen((v) => !v)} className="btn-ghost flex-1">
          {open ? '접기' : '내용 보기'}
        </button>
        <button type="button" onClick={() => void onCopy()} className="btn-ghost flex-1">
          복사
        </button>
        <button
          type="button"
          onClick={() => {
            if (!window.confirm('오류 기록을 모두 지울까요? 복원할 수 없습니다.')) return;
            clearLogs();
            setCount(0);
            setOpen(false);
          }}
          className="btn-ghost"
        >
          삭제
        </button>
      </div>

      {copied ? <p className="sub-2 mt-1.5 text-green-700">{copied}</p> : null}

      {open ? (
        <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-[8px] bg-slate-50 px-2.5 py-2 text-[11px] leading-4 text-slate-600">
          {logsAsText()}
        </pre>
      ) : null}
    </section>
  );
}
