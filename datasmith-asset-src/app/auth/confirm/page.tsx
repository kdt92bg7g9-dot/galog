'use client';

// 확인 메일의 링크를 눌렀을 때 도착하는 화면 (가입 확인 · 이메일 변경 공용)
// - 새 방식: 링크에 token_hash 가 붙어 오면 여기서 직접 확인을 완료합니다.
// - 기존 방식: 주소 뒤쪽에 인증 정보가 붙어 오면 라이브러리가 감지하는 것을 기다립니다.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase/client';

export default function AuthConfirmPage() {
  const [state, setState] = useState<'checking' | 'ok' | 'stale'>('checking');
  const [email, setEmail] = useState('');

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      setState('stale');
      return;
    }
    let alive = true;
    const url = new URL(window.location.href);
    const tokenHash = url.searchParams.get('token_hash');
    const type = url.searchParams.get('type');

    if (tokenHash && type === 'email_change') {
      void sb.auth
        .verifyOtp({ type: 'email_change', token_hash: tokenHash })
        .then(({ data, error }) => {
          if (!alive) return;
          if (error) setState('stale');
          else {
            setEmail(data.session?.user?.email ?? '');
            setState('ok');
          }
        });
      return () => {
        alive = false;
      };
    }

    // token_hash 가 없는 기존 방식 — 라이브러리가 주소의 인증 정보를 처리하면 USER_UPDATED 이벤트가 옵니다.
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'USER_UPDATED' && session?.user) {
        setEmail(session.user.email ?? '');
        setState('ok');
      }
    });
    const timer = setTimeout(() => {
      if (alive) setState((s) => (s === 'checking' ? 'stale' : s));
    }, 2500);
    return () => {
      alive = false;
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  return (
    <main className="mx-auto max-w-[520px] space-y-3">
      {state === 'checking' ? (
        <p className="card px-4 py-6 text-center text-[12.5px] text-slate-500">링크를 확인하는 중…</p>
      ) : state === 'ok' ? (
        <section className="card card-pad">
          <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">이메일 변경 완료</h2>
          <p className="sub mt-1.5">
            이메일이 <strong>{email || '새 주소'}</strong>(으)로 변경됐습니다. 다음 로그인부터 새 주소를 사용해 주시길 바랍니다.
          </p>
          <Link prefetch={false} href="/settings/" className="btn-primary mt-2.5 w-full">
            설정으로 이동
          </Link>
        </section>
      ) : (
        <section className="card card-pad">
          <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">링크를 확인하지 못했습니다</h2>
          <p className="sub mt-1.5">
            링크가 만료되었거나 이미 사용됐습니다. 설정의 이메일 변경에서 확인 메일을 다시 보내시길 바랍니다. 설정에
            「변경 대기 중」 주소가 보이면 아직 완료되지 않은 것입니다.
          </p>
          <Link prefetch={false} href="/settings/" className="btn-primary mt-2.5 w-full">
            설정으로 이동
          </Link>
        </section>
      )}
    </main>
  );
}
