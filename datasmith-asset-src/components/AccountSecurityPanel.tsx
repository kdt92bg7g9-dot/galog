'use client';

// 이메일 · 비밀번호 변경
// 원칙
//  1) 지금 쓰는 비밀번호를 한 번 더 확인합니다(다른 사람이 폰을 잡고 바꾸는 일을 막습니다).
//  2) 이메일은 바로 바뀌지 않습니다. 새 주소로 온 확인 메일의 링크를 눌러야 바뀝니다.
//  3) 비밀번호를 메일로 보내지 않습니다.
import { useEffect, useState } from 'react';
import { changeEmail, changePassword, currentSession, pendingEmailChange } from '@/lib/supabase/auth';

type Busy = '' | 'email' | 'password';

export default function AccountSecurityPanel() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);

  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMessage, setEmailMessage] = useState('');
  const [emailError, setEmailError] = useState('');
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPassword2, setNewPassword2] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const s = await currentSession();
        if (alive) setEmail(s?.email ?? '');
        const pending = await pendingEmailChange();
        if (alive) setPendingEmail(pending);
      } catch {
        if (alive) setEmail('');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function onSubmitEmail(e: React.FormEvent) {
    e.preventDefault();
    setEmailError('');
    setEmailMessage('');
    const target = newEmail.trim().toLowerCase();
    if (!target) {
      setEmailError('새 이메일 주소를 입력해 주세요.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setEmailError('이메일 주소 형식이 올바르지 않습니다. 예: name@example.com');
      return;
    }
    if (target === email.toLowerCase()) {
      setEmailError('지금 쓰는 이메일과 같습니다. 다른 주소를 입력해 주세요.');
      return;
    }
    if (!emailPassword) {
      setEmailError('본인 확인을 위해 지금 쓰는 비밀번호를 입력해 주세요.');
      return;
    }
    setEmailBusy(true);
    const r = await changeEmail(emailPassword, target);
    setEmailBusy(false);
    if (!r.ok) {
      setEmailError(r.message);
      return;
    }
    setEmailPassword('');
    setNewEmail('');
    setEmailMessage(r.message);
    setPendingEmail(target);
  }

  async function onSubmitPassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError('');
    setPasswordMessage('');
    if (!currentPassword) {
      setPasswordError('지금 쓰는 비밀번호를 입력해 주세요.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('새 비밀번호는 8자 이상으로 입력해 주세요.');
      return;
    }
    if (newPassword !== newPassword2) {
      setPasswordError('새 비밀번호가 일치하지 않습니다.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('지금 쓰는 비밀번호와 다른 비밀번호를 입력해 주세요.');
      return;
    }
    setPasswordBusy(true);
    const r = await changePassword(currentPassword, newPassword);
    setPasswordBusy(false);
    if (!r.ok) {
      setPasswordError(r.message);
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setNewPassword2('');
    setPasswordMessage(r.message);
  }

  const busy: Busy = emailBusy ? 'email' : passwordBusy ? 'password' : '';

  return (
    <section className="card card-pad">
      <h3 className="h-sec">계정 보안</h3>
      <p className="sub mt-1.5">
        {loading ? '로그인 정보를 확인하는 중…' : email ? `${email}로 로그인되어 있습니다.` : '로그인 정보를 확인하지 못했습니다.'}
      </p>

      {/* 이메일 변경 */}
      <form onSubmit={onSubmitEmail} className="mt-3 border-t border-slate-200 pt-3">
        <p className="text-[12px] font-bold text-slate-800">이메일 변경</p>
        {pendingEmail ? (
          <p role="status" className="mt-1.5 rounded-[8px] border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11.5px] leading-5 text-amber-800">
            변경 대기 중: <strong>{pendingEmail}</strong> — 이 주소로 온 메일의 링크를 눌러야 완료됩니다. 완료 전까지는 지금 주소로 로그인합니다.
          </p>
        ) : null}
        <label className="mt-1.5 block">
          <span className="mb-1 block text-[11px] font-semibold text-slate-500">새 이메일</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="새 이메일 주소 전체를 입력"
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>
        <label className="mt-2 block">
          <span className="mb-1 block text-[11px] font-semibold text-slate-500">본인 확인 · 지금 쓰는 비밀번호</span>
          <input
            type="password"
            autoComplete="current-password"
            value={emailPassword}
            onChange={(e) => setEmailPassword(e.target.value)}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>

        {emailError ? (
          <p role="alert" className="mt-2 rounded-[8px] border border-red-200 bg-red-50 px-2.5 py-2 text-[11.5px] leading-5 text-red-700">
            {emailError}
          </p>
        ) : null}
        {emailMessage ? (
          <p role="status" className="mt-2 rounded-[8px] border border-green-200 bg-green-50 px-2.5 py-2 text-[11.5px] leading-5 text-green-800">
            {emailMessage}
          </p>
        ) : null}

        <button type="submit" className="btn-ghost mt-2.5 w-full" disabled={busy !== ''}>
          {emailBusy ? '발송 중…' : '확인 메일 보내기'}
        </button>
        <p className="sub-2 mt-1.5 leading-4">
          이메일은 메일의 링크를 누른 뒤에 변경됩니다. 기본 메일 발송 서비스는 시간당 발송 한도가 있어 메일이 지연되거나 누락될 수 있습니다. 설정에 따라 예전 주소의 메일 링크까지 눌러야 완료됩니다.
        </p>
      </form>

      {/* 비밀번호 변경 */}
      <form onSubmit={onSubmitPassword} className="mt-3 border-t border-slate-200 pt-3">
        <p className="text-[12px] font-bold text-slate-800">비밀번호 변경</p>
        <label className="mt-1.5 block">
          <span className="mb-1 block text-[11px] font-semibold text-slate-500">지금 쓰는 비밀번호</span>
          <input
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>
        <label className="mt-2 block">
          <span className="mb-1 block text-[11px] font-semibold text-slate-500">새 비밀번호 (8자 이상)</span>
          <input
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>
        <label className="mt-2 block">
          <span className="mb-1 block text-[11px] font-semibold text-slate-500">새 비밀번호 확인</span>
          <input
            type="password"
            autoComplete="new-password"
            value={newPassword2}
            onChange={(e) => setNewPassword2(e.target.value)}
            className="w-full rounded-[9px] border border-slate-300 px-3 py-2.5 text-[15px] outline-none focus:border-blue-500"
          />
        </label>

        {passwordError ? (
          <p role="alert" className="mt-2 rounded-[8px] border border-red-200 bg-red-50 px-2.5 py-2 text-[11.5px] leading-5 text-red-700">
            {passwordError}
          </p>
        ) : null}
        {passwordMessage ? (
          <p role="status" className="mt-2 rounded-[8px] border border-green-200 bg-green-50 px-2.5 py-2 text-[11.5px] leading-5 text-green-800">
            {passwordMessage}
          </p>
        ) : null}

        <button type="submit" className="btn-ghost mt-2.5 w-full" disabled={busy !== ''}>
          {passwordBusy ? '저장 중…' : '비밀번호 저장'}
        </button>
        <p className="sub-2 mt-1.5 leading-4">
          저장하면 다른 기기의 로그인은 자동으로 종료됩니다. 비밀번호를 잊었을 때는 로그인 화면의 ‘비밀번호 재설정’을
          이용해 주세요(비밀번호를 메일로 보내지 않습니다).
        </p>
      </form>
    </section>
  );
}
