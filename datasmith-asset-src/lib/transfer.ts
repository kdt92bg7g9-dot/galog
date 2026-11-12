'use client';

// =====================================================================
// DATASMITH Asset 사용자끼리 자산 정보 양도 (양도)
//
// 왜 서버가 필요한가
//   "내 자산 정보를 다른 사람 계정으로 보내기"는 브라우저 저장소만으로는 불가능합니다.
//   상대 계정에 새 자산을 만들어 넣으려면 서버가 "누가 누구에게 보냈는지"를
//   기록하고 검사해야 합니다. 그래서 supabase 함수 4개를 씁니다.
//
// 흐름
//   1) 보내는 사람: 처분을 마친 뒤 상대 이메일을 적고 [정보 양도]
//      → 서버(asset_transfers)에 '기다리는 중' 상태로 한 줄 생깁니다.
//   2) 받는 사람: 자기 계정으로 로그인 → [받은 양도]에 보입니다 → [내 자산으로 받기]
//      → 서버가 상대 계정에 새 자산 한 개를 만들어 입력합니다.
//   3) 받지 않으려면 [거절], 보낸 사람은 [보내기 취소]를 할 수 있습니다.
//
// 원칙
//   · 받는 사람은 '기다리는 중'인 자기 앞 양도만 볼 수 있습니다(RLS).
//   · 구매 가격·구매처·메모·일련번호 같은 개인 정보는 전달하지 않습니다.
//     상대에게 필요한 것은 '무엇인지'이지 '얼마에 샀는지'가 아닙니다.
//   · 대여(lend)는 소유권이 내게 남으므로 넘길 수 없습니다.
//   · 기부는 기관에 주는 것이라 계정 양도 대상이 아닙니다.
// =====================================================================
import { getSupabase } from './supabase/client';
import type { DisposalMethodKey } from './types';

export type TransferStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export type TransferRow = {
  id: string;
  fromEmail: string;
  toEmail: string;
  assetName: string;
  note?: string | null;
  status: TransferStatus;
  createdAt: string;
  /** 내가 보낸 것인지(true) 받은 것인지(false) */
  mine: boolean;
};

export type TransferResult<T> = { ok: true; data: T } | { ok: false; message: string };

/** 양도(계정 넘김)가 말이 되는 처분 방법인지 */
export function canHandoff(method: DisposalMethodKey): boolean {
  // 판매·보상판매·지인 양도는 자산이 상대에게 실제로 전달됩니다.
  // 기부는 기관, 폐기·재활용은 폐기, 반품은 판매자에게 돌아가므로 계정 양도가 아닙니다.
  // 대여는 소유권이 내게 남으므로 전달하지 않습니다.
  return method === 'sell' || method === 'trade_in' || method === 'private_transfer';
}

/** 넘길 수 없을 때 이유를 한 줄로 알려 줍니다. 넘길 수 있으면 빈 문자열. */
export function handoffBlockedReason(method: DisposalMethodKey): string {
  if (canHandoff(method)) return '';
  if (method === 'lend') return '대여는 소유권이 사용자에게 남아 있어 상대 계정으로 양도하지 않습니다.';
  if (method === 'donation') return '기부는 기관에 전달하는 것이라 계정 양도 대상이 아닙니다.';
  if (method === 'return_refund') return '반품은 자산이 판매자에게 돌아가므로 양도할 수 없습니다.';
  return '폐기·재활용으로 보낸 자산은 양도할 수 없습니다.';
}

/** 이메일 형식 검사 (초대 검사와 같은 규칙) */
export function checkEmail(value: string): TransferResult<string> {
  const email = value.trim().toLowerCase();
  if (!email) return { ok: false, message: '받는 사람의 DATASMITH Asset 가입 이메일을 입력해 주시길 바랍니다.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: '이메일 주소 형식을 확인해 주시길 바랍니다.' };
  if (email.length > 200) return { ok: false, message: '이메일이 너무 깁니다.' };
  return { ok: true, data: email };
}

/** 남은 시간을 사람이 읽는 말로. 7일이 지나면 '만료'. */
export function remainingText(createdAt: string, now: number = Date.now()): string {
  const sent = new Date(createdAt).getTime();
  if (!Number.isFinite(sent)) return '';
  const days = Math.floor((now - sent) / 86400000);
  const left = 7 - days;
  if (left <= 0) return '만료';
  if (left === 1) return '오늘까지';
  return `${left}일 남음`;
}

/** 서버가 준 한 줄을 화면 모양으로 다듬습니다. 이상한 값은 버립니다. */
export function normalizeTransfer(raw: unknown, myEmail: string): TransferRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id : '';
  if (!id) return null;
  const status = r.status;
  if (status !== 'pending' && status !== 'accepted' && status !== 'declined' && status !== 'cancelled') return null;
  const fromEmail = typeof r.from_email === 'string' ? r.from_email : '';
  return {
    id,
    fromEmail,
    toEmail: typeof r.to_email === 'string' ? r.to_email : '',
    assetName: typeof r.asset_name === 'string' ? r.asset_name : '이름 없는 자산',
    note: typeof r.note === 'string' ? r.note : null,
    status,
    createdAt: typeof r.created_at === 'string' ? r.created_at : '',
    mine: fromEmail !== '' && fromEmail.toLowerCase() === myEmail.trim().toLowerCase(),
  };
}

// ---------------------------------------------------------------------
// 서버 호출
// ---------------------------------------------------------------------
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<TransferResult<T>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '계정에 연결하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다.' };
  const { data, error } = await sb.rpc(fn, args);
  if (error) return { ok: false, message: friendly(error.message ?? '') };
  return { ok: true, data: data as T };
}

/** 서버가 주는 영어 오류를 화면에 보여 줄 말로 */
export function friendly(message: string): string {
  const text = (message ?? '').trim();
  if (!text) return '알 수 없는 문제가 생겼습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.';
  const pairs: [string, string][] = [
    ['could not find the function', '서비스 준비가 아직 완료되지 않았습니다. 관리자에게 알려 주시길 바랍니다.'],
    ['does not exist', '서비스 준비가 아직 완료되지 않았습니다. 관리자에게 알려 주시길 바랍니다.'],
    ['schema cache', '서비스 준비가 아직 완료되지 않았습니다. 관리자에게 알려 주시길 바랍니다.'],
    ['authentication required', '로그인이 필요합니다. 다시 로그인해 주시길 바랍니다.'],
    ['cannot send to yourself', '본인 계정으로는 양도할 수 없습니다.'],
    ['asset not found', '양도할 자산을 찾지 못했습니다. 화면을 새로고침해 주시길 바랍니다.'],
    ['transfer not found', '이미 처리되었거나 만료된 양도입니다.'],
    ['no pending transfer', '이미 처리된 양도입니다.'],
  ];
  for (const [needle, korean] of pairs) if (text.includes(needle)) return korean;
  return text;
}

/** 자산 정보를 상대에게 보냅니다(받는 사람이 [받기]를 눌러야 실제로 전달됩니다). */
export async function sendTransfer(
  recordId: string,
  email: string,
  note: string,
): Promise<TransferResult<{ id: string }>> {
  const checked = checkEmail(email);
  if (!checked.ok) return checked;
  return rpc<{ id: string }>('transfer_send', {
    p_record_id: recordId,
    p_email: checked.data,
    p_note: note.trim() ? note.trim().slice(0, 300) : null,
  });
}

/** 내 앞으로 온 양도 + 내가 보낸 양도 */
export async function loadTransfers(myEmail: string): Promise<TransferResult<TransferRow[]>> {
  const res = await rpc<unknown>('transfer_list', {});
  if (!res.ok) return res;
  const rows = Array.isArray(res.data) ? res.data : [];
  return {
    ok: true,
    data: rows.map((r) => normalizeTransfer(r, myEmail)).filter((r): r is TransferRow => r !== null),
  };
}

/** 받기 — 상대 계정에 새 자산 한 개가 생깁니다. */
export async function acceptTransfer(id: string): Promise<TransferResult<{ id: string }>> {
  return rpc<{ id: string }>('transfer_accept', { p_id: id });
}

export async function declineTransfer(id: string): Promise<TransferResult<{ ok: boolean }>> {
  return rpc<{ ok: boolean }>('transfer_decline', { p_id: id });
}

export async function cancelTransfer(id: string): Promise<TransferResult<{ ok: boolean }>> {
  return rpc<{ ok: boolean }>('transfer_cancel', { p_id: id });
}

/**
 * 이 양도 한 줄을 볼 수 있는 사람인가.
 *
 * 왜 코드에도 두나
 *   서버 RLS(asset_transfer_select)와 똑같은 규칙을 여기에 적어 두고 자동 검사로 확인합니다.
 *   규칙은 세 가지입니다 — 보낸 사람 / 받는 사람(계정 번호) / 받는 사람(이메일 일치).
 *   제3자는 어느 것도 아니라서 볼 수 없습니다.
 */
export function canSeeTransfer(
  row: { fromUser: string; toUser?: string | null; toEmail: string },
  viewer: { userId: string; email: string },
): boolean {
  if (!viewer.userId) return false;
  if (row.fromUser === viewer.userId) return true;
  if (row.toUser && row.toUser === viewer.userId) return true;
  return row.toEmail.trim().toLowerCase() === viewer.email.trim().toLowerCase();
}
