'use client';

// 가계부 함께 보기 — 내가 켠 상대만 내 가계부를 봅니다(보기 전용, 언제든 끌 수 있음).
//   · 누가 볼 수 있는지는 서버(book_shares)가 정하고 매번 검사합니다. 화면에서만 숨기는 방식이 아닙니다.
//   · 상대는 「함께 쓰기」로 이미 연결된 사람 중에서만 고를 수 있습니다.
//   · 서버 준비(SQL 1135)가 안 된 곳에서는 ready=false 를 돌려주고, 화면은 이 영역을 보여 주지 않습니다.
import { getSupabase } from './supabase/client';
import { isBookRow, type BookRow } from './book';

const MISSING = /could not find the function|does not exist|schema cache|function .* not found/i;
export type ShareResult<T> = { ok: true; data: T } | { ok: false; ready: boolean; message: string };
export type SharedBook = { ownerId: string; ownerEmail: string; rows: BookRow[] };

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<ShareResult<T>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, ready: false, message: '계정 연결이 없습니다.' };
  try {
    const { data, error } = await sb.rpc(fn, args ?? {});
    if (error) return { ok: false, ready: !MISSING.test(error.message ?? ''), message: '잠시 뒤 다시 시도해 주시길 바랍니다.' };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, ready: true, message: '인터넷 연결을 확인해 주시길 바랍니다.' };
  }
}

/** 내가 가계부를 보여 주고 있는 사람(계정 번호) */
export async function loadBookShare(): Promise<ShareResult<string[]>> {
  const res = await call<unknown>('book_share_get');
  if (!res.ok) return res;
  return { ok: true, data: Array.isArray(res.data) ? res.data.filter((x): x is string => typeof x === 'string') : [] };
}

/** 보여 줄 사람을 정합니다. 빈 목록이면 모두 끕니다. */
export async function saveBookShare(memberIds: string[]): Promise<ShareResult<string[]>> {
  const res = await call<unknown>('book_share_set', { p_members: memberIds });
  if (!res.ok) return res;
  return { ok: true, data: Array.isArray(res.data) ? res.data.filter((x): x is string => typeof x === 'string') : [] };
}

/** 나에게 가계부를 보여 주는 사람들의 기록(보기 전용). 형식이 맞지 않는 줄은 버립니다. */
export async function loadSharedBooks(): Promise<ShareResult<SharedBook[]>> {
  const res = await call<unknown>('book_shared_snapshot');
  if (!res.ok) return res;
  const list = Array.isArray(res.data) ? res.data : [];
  return {
    ok: true,
    data: list
      .filter((x): x is { owner_id: string; owner_email?: string; rows?: unknown } => Boolean(x) && typeof (x as { owner_id?: unknown }).owner_id === 'string')
      .map((x) => ({ ownerId: x.owner_id, ownerEmail: String(x.owner_email ?? ''), rows: Array.isArray(x.rows) ? x.rows.filter(isBookRow) : [] })),
  };
}
