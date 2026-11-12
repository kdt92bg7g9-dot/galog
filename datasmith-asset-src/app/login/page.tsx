'use client';
import {safeReturnPath} from '@/lib/authNavigation';

// 로그인 화면
// 이메일 인증 · 비밀번호 재설정 모두 "1회용 링크" 방식입니다.
// 비밀번호를 이메일 본문에 담아 보내지 않습니다.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { configProblem, isConfigured, getSupabase } from '@/lib/supabase/client';
import { currentSession, sendResetLink, signIn, signUp, resendConfirmation } from '@/lib/supabase/auth';


type Mode = 'in' | 'up' | 'reset';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    setProblem(configProblem());
    const sb=getSupabase();if(!sb)return;
    const query=new URLSearchParams(window.location.search);
    if(query.has('code')||window.location.hash.includes('access_token')){
      void (async()=>{const {data,error}=await sb.auth.getUser();if(!error&&data.user?.email_confirmed_at)window.location.replace((process.env.NEXT_PUBLIC_BASE_PATH||'')+'/');else setError('가입 확인 링크를 처리하지 못했습니다. 로그인하거나 새 링크를 요청해 주시길 바랍니다.');})();
    }else{void (async()=>{const s=await currentSession();const base=process.env.NEXT_PUBLIC_BASE_PATH||'';if(s)window.location.replace(base+'/');else window.location.replace('/login.html?next='+encodeURIComponent(base+'/'));})();}

  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!email.includes('@')) {
      setError('이메일 주소 형식이 올바르지 않습니다.');
      return;
    }
    if (mode !== 'reset') {
      if (password.length < 8) {
        setError('비밀번호는 8자 이상으로 입력해 주시길 바랍니다.');
        return;
      }
      if (mode === 'up' && password !== password2) {
        setError('비밀번호가 일치하지 않습니다.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'in') {
        const r = await signIn(email, password);
        if (!r.ok) setError(r.message);
        else {
          // 계정별 저장 공간으로 전환합니다. (다른 사람 기록과 섞이지 않게)

          setMessage(r.message);
          const raw=new URLSearchParams(window.location.search).get('next');
          const next=safeReturnPath(raw);
          window.location.replace(next);
        }
      } else if (mode === 'up') {
        const r = await signUp(email, password, name);
        if (!r.ok) setError(r.message);
        else {setMessage(r.message);const s=await currentSession();if(s)window.location.replace((process.env.NEXT_PUBLIC_BASE_PATH||'')+'/');}
      } else {
        const r = await sendResetLink(email);
        if (!r.ok) setError(r.message);
        else setMessage(r.message);
      }
    } catch(e) {
      setError(e instanceof Error?e.message:'요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.');
    } finally {
      setBusy(false);
    }
  }

  const title = mode === 'in' ? '로그인' : mode === 'up' ? '회원가입' : '비밀번호 재설정';

  return (
    <main className="space-y-3">
      <div className="flex items-center gap-2">
        <Link prefetch={false}
          href="/settings/"
          aria-label="뒤로"
          className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[13.5px] text-slate-600"
        >
          ←
        </Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">{title}</h2>
      </div>

      <p className="sub">로그인이 필요합니다. 가입한 계정으로 로그인해 주시길 바랍니다.</p>
      {problem || !isConfigured() ? (
        <p className="rounded-[10px] border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11.5px] leading-5 text-amber-900">
          <strong>연결 설정이 없습니다.</strong> {problem ?? 'URL·공개 키가 비어 있습니다.'}
          <br />
          연결 설정을 확인하기 전에는 로그인과 기록 화면을 이용할 수 없습니다.
        </p>
      ) : null}

      <p className="sub">이메일과 비밀번호로 인증된 계정만 이용할 수 있습니다.</p>
      <div className="grid grid-cols-3 gap-1.5">
        {(['in', 'up', 'reset'] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setError('');
              setMessage('');
            }}
            aria-pressed={mode === m}
            className={`min-h-[40px] rounded-[9px] border text-[12px] font-bold ${
              mode === m ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            {m === 'in' ? '로그인' : m === 'up' ? '가입' : '재설정'}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="card card-pad space-y-2.5">
        {mode === 'up' ? (
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">이름 (선택)</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="nickname"
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
            />
          </label>
        ) : null}

        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">이메일</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="me@example.com"
            autoComplete="email"
            inputMode="email"
            required
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>

        {mode !== 'reset' ? (
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">비밀번호 (8자 이상)</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
              required
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
            />
          </label>
        ) : null}

        {mode === 'up' ? (
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-slate-600">비밀번호 확인</span>
            <input
              type="password"
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
              autoComplete="new-password"
              required
              className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
            />
          </label>
        ) : null}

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
          {busy ? '처리 중입니다.' : mode === 'in' ? '로그인' : mode === 'up' ? '가입하기' : '재설정 링크 받기'}
        </button>
      </form>

      <section className="card card-pad"><h3 className="h-sec">메일이 오지 않는 경우</h3><p className="sub mt-2">기본 발송 서비스는 허용 주소·발송 횟수가 제한됩니다. 재요청은 도착 보장이 아닙니다. localhost로 이동하면 운영자가 Site URL과 허용 주소를 고쳐야 합니다.</p><button type="button" className="btn-ghost mt-2 w-full" disabled={busy} onClick={async()=>{if(!email.includes('@')){setError('위에 이메일을 먼저 입력해 주시길 바랍니다.');return;}setBusy(true);setError('');try{const r=await resendConfirmation(email);if(r.ok)setMessage(r.message);else setError(r.message);}catch{setError('확인 메일을 요청하지 못했습니다. 잠시 뒤 다시 눌러 주시길 바랍니다.');}finally{setBusy(false);}}}>가입 확인 메일 다시 받기</button></section>
      <section className="card card-pad">
        <h3 className="h-sec">안전 안내</h3>
        <ul className="mt-1.5 space-y-1">
          <li className="sub">• 비밀번호를 이메일로 보내지 않습니다. 항상 한 번만 쓰는 링크를 보냅니다.</li>
          <li className="sub">• 링크는 시간이 지나면 만료됩니다.</li>
          <li className="sub">• 같은 비밀번호를 다른 사이트와 함께 쓰지 마시길 바랍니다.</li>
          <li className="sub">• 로그인해도 이 기기의 기존 기록은 자동으로 삭제하지 않습니다.</li>
        </ul>
      </section>

    </main>
  );
}
