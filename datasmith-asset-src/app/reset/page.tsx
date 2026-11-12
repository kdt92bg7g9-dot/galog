'use client';

// 비밀번호 재설정 링크를 눌렀을 때 도착하는 화면
// 메일의 링크에는 한 번만 쓸 수 있는 표시(token)가 붙어 있습니다.
// 그 표시로 로그인 상태를 잠깐 만들고, 새 비밀번호만 저장합니다.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getSupabase } from '@/lib/supabase/client';
import { updatePassword } from '@/lib/supabase/auth';

export default function ResetPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      setReady(true);
      return;
    }
    let alive = true;

    // 링크에 붙은 표시를 라이브러리가 처리할 시간을 조금 줍니다.
    const check = async () => {
      const { data } = await sb.auth.getSession();
      if (!alive) return;
      setHasSession(Boolean(data.session));
      setReady(true);
    };
    void check();

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (session) setHasSession(true);
    });
    const timer = setTimeout(() => void check(), 1500);

    return () => {
      alive = false;
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    if (pw.length < 8) {
      setError('비밀번호는 8자 이상으로 입력해 주시길 바랍니다.');
      return;
    }
    if (pw !== pw2) {
      setError('비밀번호가 일치하지 않습니다.');
      return;
    }
    setBusy(true);
    const r = await updatePassword(pw);
    setBusy(false);
    if (!r.ok) {
      setError(r.message);
      return;
    }
    setMessage(r.message + ' 잠시 뒤 홈으로 이동합니다.');
    setTimeout(() => router.push((process.env.NEXT_PUBLIC_BASE_PATH||'')+'/'), 1200);
  }

  return (
    <main className="space-y-3">
      <div className="flex items-center gap-2">
        <Link prefetch={false}
          href="/login/"
          aria-label="뒤로"
          className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[13.5px] text-slate-600"
        >
          ←
        </Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">새 비밀번호 설정</h2>
      </div>

      {!ready ? (
        <p className="card px-4 py-6 text-center text-[12.5px] text-slate-500">링크를 확인하는 중…</p>
      ) : !hasSession ? (
        <section className="card card-pad">
          <p className="text-[12.5px] leading-5 text-slate-700">
            링크가 만료되었거나 이미 사용됐습니다. 재설정 링크는 <strong>한 번만</strong> 쓸 수 있고, 시간이 지나면
            만료됩니다.
          </p>
          <Link prefetch={false} href="/login/" className="btn-primary mt-2.5 w-full">
            재설정 링크 다시 받기
          </Link>
        </section>
      ) : (
        <form onSubmit={onSubmit} className="card card-pad space-y-2.5">
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">새 비밀번호 (8자 이상)</span>
            <input
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              autoComplete="new-password"
              required
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">새 비밀번호 확인</span>
            <input
              type="password"
              value={pw2}
              onChange={(e) => setPw2(e.target.value)}
              autoComplete="new-password"
              required
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
            />
          </label>

          {error ? (
            <p role="alert" className="rounded-[8px] border border-red-200 bg-red-50 px-2.5 py-2 text-[11.5px] leading-5 text-red-700">
              {error}
            </p>
          ) : null}
          {message ? (
            <p role="status" className="rounded-[8px] border border-green-200 bg-green-50 px-2.5 py-2 text-[11.5px] leading-5 text-green-800">
              {message}
            </p>
          ) : null}

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? '저장 중…' : '새 비밀번호 저장'}
          </button>
        </form>
      )}

      <p className="sub-2 pb-2 text-center">
        새 비밀번호는 이 화면에서만 입력합니다. 이메일로 비밀번호를 주고받지 않습니다.
      </p>
    </main>
  );
}
