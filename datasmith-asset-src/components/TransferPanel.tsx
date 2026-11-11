'use client';

// 자산 정보를 DATASMITH Asset 사용자에게 넘기는 상자 (v2.2.0)
//  - 보내기: 처분을 마친 화면에서 상대 이메일을 적고 [정보 양도]
//  - 받기: 내 앞으로 온 양도를 여기서 바로 받습니다.
// 대여·기부·폐기·반품은 넘길 수 없으므로 이유를 보여 주고 버튼을 숨깁니다.
import { useCallback, useEffect, useState } from 'react';
import MoneyInput from '@/components/MoneyInput';
import { formatKrw } from '@/lib/format';
import type { Asset, DisposalMethodKey } from '@/lib/types';
import {
  acceptTransfer,
  cancelTransfer,
  checkEmail,
  declineTransfer,
  handoffBlockedReason,
  loadTransfers,
  remainingText,
  sendTransfer,
  type TransferRow,
} from '@/lib/transfer';
import { currentSession } from '@/lib/supabase/auth';

const STATUS_TEXT: Record<string, string> = {
  pending: '기다리는 중',
  accepted: '받음',
  declined: '거절함',
  cancelled: '취소함',
};

export default function TransferPanel({
  asset,
  method,
  recordId,
}: {
  asset?: Asset | null;
  method?: DisposalMethodKey;
  /** 넘길 자산 번호. 없으면 받은 양도 목록만 보여 줍니다. */
  recordId?: string;
}) {
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [rows, setRows] = useState<TransferRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [myEmail, setMyEmail] = useState('');

  const refresh = useCallback(async () => {
    const session = await currentSession();
    const me = session?.email ?? '';
    setMyEmail(me);
    const res = await loadTransfers(me);
    if (res.ok) setRows(res.data);
    else if (!res.message.includes('SQL v2.2.0')) setMessage(res.message);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function send() {
    if (!recordId) return;
    const checked = checkEmail(email);
    if (!checked.ok) {
      setMessage(checked.message);
      return;
    }
    setBusy(true);
    const res = await sendTransfer(recordId, checked.data, note);
    setBusy(false);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    setEmail('');
    setNote('');
    setMessage(`${checked.data} 님에게 보냈습니다. 상대가 [내 자산으로 받기]를 누르면 전달됩니다.`);
    void refresh();
  }

  async function act(id: string, kind: 'accept' | 'decline' | 'cancel') {
    setBusy(true);
    const res =
      kind === 'accept' ? await acceptTransfer(id) : kind === 'decline' ? await declineTransfer(id) : await cancelTransfer(id);
    setBusy(false);
    if (!res.ok) {
      setMessage(res.message);
      return;
    }
    setMessage(
      kind === 'accept'
        ? '내 자산으로 받았습니다. 자산 목록 최상단에 있습니다.'
        : kind === 'decline'
          ? '거절했습니다. 보낸 사람에게 알려지지 않습니다.'
          : '보내기를 취소했습니다.',
    );
    void refresh();
  }

  const blocked = method ? handoffBlockedReason(method) : '';
  const canSend = Boolean(recordId) && !blocked;
  const inbox = rows.filter((r) => !r.mine && r.status === 'pending');
  const sent = rows.filter((r) => r.mine && r.status === 'pending');

  return (
    <section className="card card-pad space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="h-sec">DATASMITH Asset 사용자에게 양도</h3>
        {inbox.length > 0 ? (
          <span className="num shrink-0 rounded-[5px] bg-[#0C1E36] px-1.5 py-[1px] text-[10px] font-bold text-white">
            받을 것 {inbox.length}
          </span>
        ) : null}
      </div>

      <p className="sub-2 leading-4">
        같은 앱을 쓰는 사람에게 자산 정보를 그대로 양도합니다. 상대가 수락해야 계정에서 이동합니다. 구매 가격·구매처·메모는
        전달하지 않습니다.
      </p>

      {blocked ? <p className="sub-2 leading-4 text-amber-700">{blocked}</p> : null}

      {canSend ? (
        <div className="space-y-1.5 border-t border-slate-200 pt-2">
          <label className="block">
            <span className="h-cap">받는 사람 이메일</span>
            <input
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="예: wife@example.com"
              className="mt-1 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13px]"
            />
          </label>
          <label className="block">
            <span className="h-cap">한 줄 메모 (선택)</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              placeholder="예: 상자 같이 보냈습니다."
              className="mt-1 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13px]"
            />
          </label>
          <button type="button" onClick={() => void send()} disabled={busy} className="btn-mini">
            {busy ? '보내는 중…' : '정보 양도'}
          </button>
        </div>
      ) : null}

      {message ? <p className="sub-2 leading-4">{message}</p> : null}

      {inbox.length > 0 ? (
        <ul className="border-t border-slate-200 pt-1">
          {inbox.map((r) => (
            <li key={r.id} className="border-b border-slate-100 py-2 last:border-0">
              <p className="truncate text-[12.5px] font-bold text-slate-800">{r.assetName}</p>
              <p className="sub-2 mt-0.5 truncate">
                {r.fromEmail} 님이 보냄 · {remainingText(r.createdAt)}
              </p>
              {r.note ? <p className="sub-2 mt-0.5 leading-4">{r.note}</p> : null}
              <div className="mt-1.5 flex gap-1.5">
                <button type="button" disabled={busy} onClick={() => void act(r.id, 'accept')} className="btn-mini">
                  내 자산으로 받기
                </button>
                <button type="button" disabled={busy} onClick={() => void act(r.id, 'decline')} className="btn-mini-ghost">
                  거절
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {sent.length > 0 ? (
        <div className="border-t border-slate-200 pt-2">
          <p className="h-cap">보낸 양도 · 상대 확인 중</p>
          <ul className="mt-1">
            {sent.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-1.5 last:border-0">
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-semibold text-slate-700">{r.assetName}</span>
                  <span className="sub-2 block truncate">
                    {r.toEmail} · {remainingText(r.createdAt)}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void act(r.id, 'cancel')}
                  className="shrink-0 text-[11px] font-bold text-slate-500 underline underline-offset-2"
                >
                  취소
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {rows.length === 0 && !blocked ? (
        <p className="sub-2 border-t border-slate-100 pt-2">아직 주고받은 양도가 없습니다.</p>
      ) : null}

      {!recordId && rows.some((r) => r.status === 'accepted') ? (
        <p className="sub-2">
          받은 자산은 <span className="font-bold">자산</span> 목록에서 확인할 수 있습니다.
        </p>
      ) : null}
    </section>
  );
}
