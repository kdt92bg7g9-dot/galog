'use client';

// =====================================================================
// 함께 쓰기 — 설정 화면에 들어가는 부분
//
// 화면 순서 (쉬운 말)
//   1) 지금 함께 쓰는 사람이 몇 명인지
//   2) 초대하기 (이메일로 코드 생성 → 코드/링크를 직접 전달)
//   3) 초대받았을 때 코드 넣기
//   4) 내가 함께 쓰고 있는 집(초대해 준 사람) 목록
//
// 왜 이메일을 자동으로 보내지 않나
//   서버 메일 발송 설정(SMTP)이 아직 없어서, 보낸 것처럼 표시하면 거짓이 됩니다.
//   그래서 코드를 만들어 보여 주고, 카카오톡·문자로 직접 전달하도록 안내합니다.
// =====================================================================
import { useCallback, useEffect, useState } from 'react';
import {
  MAX_HOUSEHOLD_MEMBERS,
  acceptInvite,
  createInvite,
  householdAvailable,
  inviteCodeFromUrl,
  leaveHousehold,
  loadHousehold,
  removeHouseholdMember,
  type HouseholdState,
} from '@/lib/household';
import { pushNotice } from '@/lib/notifications';

const STORAGE_NOTE = '함께 쓰기는 계정에 저장됩니다. 상대가 로그인해야 보입니다.';

function expiryText(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const days = Math.ceil((t - Date.now()) / (24 * 60 * 60 * 1000));
  if (days < 0) return '기간 지남';
  if (days === 0) return '오늘까지';
  return `${days}일 뒤까지`;
}

export default function HouseholdPanel() {
  const [state, setState] = useState<HouseholdState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [created, setCreated] = useState<{ email: string; link: string } | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  // 두 번 눌러야 실제로 삭제됩니다(실수 방지). 삭제할 대상의 이메일을 표시합니다.
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const res = await loadHousehold();
    if (res.ok) {
      setState(res.data);
      setError('');
    } else {
      setState(null);
      setError(res.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    // 초대 링크로 들어온 경우 코드를 미리 채워 둡니다.
    const fromUrl = inviteCodeFromUrl(window.location.search);
    if (fromUrl) setCode(fromUrl);
  }, [refresh]);

  function inviteLink(token: string): string {
    const base = `${window.location.origin}/settings/`;
    return `${base}?invite=${token}`;
  }

  async function onInvite() {
    setBusy(true);
    setMessage('');
    setCreated(null);
    const res = await createInvite(email);
    setBusy(false);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    setCreated({ email: res.data.email, link: inviteLink(res.data.token) });
    setEmail('');
    setMessage('초대 코드를 생성했습니다. 아래 링크를 상대에게 직접 전송해 주시길 바랍니다. (7일 동안 쓸 수 있습니다)');
    void refresh();
  }

  async function onAccept() {
    setBusy(true);
    setMessage('');
    const res = await acceptInvite(code);
    setBusy(false);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    setCode('');
    setMessage(
      res.data.already
        ? `${res.data.ownerEmail}님의 집에 이미 함께 쓰고 있습니다.`
        : `${res.data.ownerEmail}님의 집에 함께 쓰기로 연결했습니다. 그분이 공유한 항목만 보입니다.`,
    );
    void refresh();
  }

  async function onRemoveMember(memberId: string, email: string) {
    if (confirmRemove !== memberId) {
      setConfirmRemove(memberId);
      setMessage(`${email} 님과의 연결을 끊으려면 [정말 삭제]를 한 번 더 눌러 주시길 바랍니다. 그분이 보던 공유 항목도 함께 사라집니다.`);
      return;
    }
    setBusy(true);
    setMessage('');
    const res = await removeHouseholdMember(memberId);
    setBusy(false);
    setConfirmRemove(null);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    setMessage(
      `${email} 님과의 연결을 끊었습니다. 공유 기록 ${res.data.unshared}건도 함께 삭제하 그분 화면에서 사라집니다.`,
    );
    pushNotice(
      {
        type: 'asset_updated',
        title: `${email} 님과의 함께 쓰기를 해제했습니다.`,
        detail: '그분이 보던 공유 항목도 함께 삭제했습니다.',
        href: '/settings/',
      },
      { dedupeKey: `unshare:${memberId}:${Date.now()}` },
    );
    void refresh();
  }

  async function onLeave(ownerId: string, email: string) {
    if (confirmLeave !== ownerId) {
      setConfirmLeave(ownerId);
      setMessage(`${email} 님의 집에서 나가려면 [정말 나가기]를 한 번 더 눌러 주시길 바랍니다.`);
      return;
    }
    setBusy(true);
    setMessage('');
    const res = await leaveHousehold(ownerId);
    setBusy(false);
    setConfirmLeave(null);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    setMessage(`${email} 님의 집에서 나왔습니다. 그분이 공유한 항목은 더 이상 보이지 않습니다.`);
    pushNotice(
      {
        type: 'asset_updated',
        title: `${email} 님의 집에서 나왔습니다.`,
        href: '/settings/',
      },
      { dedupeKey: `leave:${ownerId}:${Date.now()}` },
    );
    void refresh();
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('복사했습니다. 카카오톡·문자에 붙여넣어 전송해 주시길 바랍니다.');
    } catch {
      setMessage('복사가 되지 않았습니다. 링크를 길게 눌러 직접 복사해 주시길 바랍니다.');
    }
  }

  if (!householdAvailable()) {
    return (
      <section className="card card-pad">
        <h3 className="h-sec">함께 쓰기</h3>
        <p className="sub mt-1">계정 연결이 없어 함께 쓰기를 쓸 수 없습니다.</p>
      </section>
    );
  }

  const members = state?.members ?? [];
  const joined = state?.joined ?? [];
  const invites = state?.invites ?? [];
  const pending = invites.filter((i) => i.status === 'pending');

  return (
    <section className="card card-pad space-y-3">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">함께 쓰기</h3>
        <span className="chip">{members.length}명 공유 중</span>
      </div>
      <p className="sub leading-5">
        함께 쓰는 사람과 서비스별 공유 설정은 <strong className="font-semibold text-slate-700">DATASMITH 내 계정</strong>에서 한곳에서 관리합니다.
        자산과 월 고정비는 항목마다 선택해 공유하며, 체크하지 않은 항목은 상대 화면으로 전혀 전송되지 않습니다.
      </p>
      {loading ? <p className="sub-2">불러오는 중입니다.</p> : null}
      {error ? (
        <p className="rounded-[9px] bg-amber-50 px-3 py-2.5 text-[11.5px] leading-5 text-amber-800">{error}</p>
      ) : null}
      {members.length > 0 ? (
        <div>
          <p className="h-cap">내 자산을 볼 수 있는 사람</p>
          <ul className="mt-1 border-t border-slate-200">
            {members.map((m) => (
              <li key={m.memberId} className="flex items-center gap-2 border-b border-slate-100 py-1.5 last:border-b-0">
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-700">{m.email}</span>
                <span className="shrink-0 text-[11px] text-slate-500">공유 중</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {joined.length > 0 ? (
        <div>
          <p className="h-cap">나에게 공유해 준 사람</p>
          <ul className="mt-1 border-t border-slate-200">
            {joined.map((j) => (
              <li key={j.ownerId} className="flex items-center gap-2 border-b border-slate-100 py-1.5 last:border-b-0">
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-700">{j.email}</span>
                <span className="shrink-0 text-[11px] text-slate-500">공유받는 중</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <a href="/account.html#share" className="btn-ghost btn-inline block text-center text-[13px]">
        내 계정에서 설정하기
      </a>
      <p className="sub-2 leading-4">{STORAGE_NOTE}</p>
    </section>
  );
}
