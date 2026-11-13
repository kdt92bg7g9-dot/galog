// =====================================================================
// 함께 쓰기 코멘트 — 공유한 항목에 짧은 메모를 주고받습니다.
//
// 원칙
//  1) 남의 항목에는 쓸 수 없습니다. 나(소유자)이거나, 그 항목을 공유받은 사람만 씁니다.
//     → 화면에서 버튼을 숨기는 것만으로 끝내지 않고 서버 함수도 같은지 검사합니다.
//  2) 고치기·삭제는 '쓴 사람'만. 대표 코멘트 지정은 '소유자 또는 쓴 사람'.
//  3) 대표 코멘트는 한 항목에 하나만. 새로 지정하면 이전 것은 자동으로 풀립니다.
//  4) 서버(함께 쓰기)가 아직 준비되지 않았으면 이 기기에만 저장하고, 그 사실을 화면에 적습니다.
//     (상대에게 간 것처럼 보이게 하지 않습니다)
// =====================================================================
import { getSupabase } from './supabase/client';
import { currentScope } from './storage';

export type Comment = {
  id: string;
  recordId: string;
  body: string;
  authorId: string;
  authorLabel: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  /** 어느 줄(예: 「매달 이자」)에 단 코멘트인지. 예전 코멘트는 비어 있습니다. */
  fieldKey?: string;
  /** 부른 사람(@) 계정 번호 */
  mentions?: string[];
  /** 지정한 사람만 보는 코멘트면 true */
  only?: boolean;
};

/** 대표 코멘트를 켜고 끌 수 있는 사람인가 (소유자 또는 쓴 사람) */
export type CommentPermissions = { canComment: boolean; canPin: boolean };

export const MAX_COMMENT_LENGTH = 500;
/** 한 항목에 쌓을 수 있는 코멘트 수 (무한정 쌓이지 않게) */
export const MAX_COMMENTS = 60;

export type Validation = { ok: true; value: string } | { ok: false; message: string };

/** 코멘트 본문 검사 — 빈 칸·너무 긴 글을 막습니다. */
export function validateBody(raw: string): Validation {
  const value = String(raw ?? '').trim();
  if (value.length === 0) return { ok: false, message: '내용을 입력해 주시길 바랍니다.' };
  if (value.length > MAX_COMMENT_LENGTH) {
    return { ok: false, message: `내용은 ${MAX_COMMENT_LENGTH}자까지 쓸 수 있습니다. (지금 ${value.length}자)` };
  }
  return { ok: true, value };
}

/** 대표 코멘트를 맨 앞으로, 나머지는 최근 것부터. */
export function sortComments(list: Comment[]): Comment[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

/** 한 항목의 대표 코멘트 (없으면 null) */
export function pinnedComment(list: Comment[]): Comment | null {
  return list.find((c) => c.pinned) ?? null;
}

/** 대표 코멘트는 하나만 — 새로 지정한 것만 켜고 나머지는 끕니다. */
export function applyPin(list: Comment[], id: string, pinned: boolean): Comment[] {
  const target = list.find((c) => c.id === id);
  if (!target) return list;
  const recordId = target.recordId;
  return list.map((c) => {
    if (c.recordId !== recordId) return c;
    if (c.id === id) return { ...c, pinned };
    return pinned && c.pinned ? { ...c, pinned: false } : c;
  });
}

/** 이메일에서 사람을 알아볼 이름만 (앞부분). 비어 있으면 '함께 쓰는 사람'. */
export function authorLabelOf(email: string | null | undefined): string {
  const value = String(email ?? '').trim();
  if (!value) return '함께 쓰는 사람';
  const at = value.indexOf('@');
  return at > 0 ? value.slice(0, at) : value;
}

export function commentCount(list: Comment[]): number {
  return list.length;
}

// ---------------------------------------------------------------------
// 이 기기 저장 (서버를 못 쓸 때)
// ---------------------------------------------------------------------
const LOCAL_PREFIX = 'assetly.comments.v1';

function localKey(recordId: string): string {
  const scope = currentScope() ?? 'guest';
  return `${LOCAL_PREFIX}.${scope}.${recordId}`;
}

export function loadLocalComments(recordId: string): Comment[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(localKey(recordId));
    if (!raw) return [];
    const rows = JSON.parse(raw) as unknown;
    if (!Array.isArray(rows)) return [];
    return rows.filter(
      (r): r is Comment =>
        Boolean(r) &&
        typeof (r as Comment).id === 'string' &&
        typeof (r as Comment).body === 'string' &&
        typeof (r as Comment).createdAt === 'string',
    );
  } catch {
    return [];
  }
}

export function saveLocalComments(recordId: string, list: Comment[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(localKey(recordId), JSON.stringify(list.slice(0, MAX_COMMENTS)));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------
// 서버 (함께 쓰기)
// ---------------------------------------------------------------------
type Raw = {
  id?: string;
  record_id?: string;
  body?: string;
  author_id?: string;
  author_email?: string;
  created_at?: string;
  updated_at?: string;
  pinned?: boolean;
  field_key?: string | null;
  mentions?: unknown;
  author_label?: string;
  audience?: unknown;
};

function toComment(row: Raw, fallbackRecordId: string): Comment {
  return {
    id: String(row.id ?? ''),
    recordId: String(row.record_id ?? fallbackRecordId),
    body: String(row.body ?? ''),
    authorId: String(row.author_id ?? ''),
    authorLabel: authorLabelOf(row.author_email),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
    pinned: row.pinned === true,
    fieldKey: typeof row.field_key === 'string' ? row.field_key : '',
    mentions: Array.isArray(row.mentions) ? (row.mentions as unknown[]).filter((v): v is string => typeof v === 'string') : [],
    only: Array.isArray(row.audience),
  };
}

const MISSING = /could not find the function|does not exist|schema cache|function .* not found|relation .* does not exist/i;
const NOT_ALLOWED = /not shared with you|authentication required|permission denied/i;

export type CommentResult<T> =
  | { ok: true; data: T; server: boolean; warning?: string }
  | { ok: false; message: string; server: boolean };

function client() {
  const sb = getSupabase();
  return sb;
}

/** 서버 코멘트 목록. 서버를 못 쓰면 { ok:false, server:false } 로 알려 줍니다. */
export async function loadComments(recordId: string): Promise<CommentResult<Comment[]>> {
  const sb = client();
  if (!sb) return { ok: false, message: '이 기기에만 저장된 코멘트입니다.', server: false };
  const { data, error } = await sb.rpc('comments_list', { p_record_id: recordId });
  if (error) {
    if (MISSING.test(error.message ?? '')) {
      return { ok: false, message: '함께 쓰기 준비가 아직 되지 않아 이 기기에만 저장됩니다.', server: false };
    }
    if (NOT_ALLOWED.test(error.message ?? '')) {
      return { ok: false, message: '이 항목을 공유받은 사람만 코멘트를 볼 수 있습니다.', server: false };
    }
    return { ok: false, message: '코멘트를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.', server: false };
  }
  const rows = Array.isArray(data) ? (data as Raw[]) : [];
  return { ok: true, data: sortComments(rows.map((r) => toComment(r, recordId))), server: true };
}

async function mutate(
  fn: string,
  args: Record<string, unknown>,
): Promise<CommentResult<null>> {
  const sb = client();
  if (!sb) return { ok: false, message: '함께 쓰기가 연결되어 있지 않습니다.', server: false };
  const { error } = await sb.rpc(fn, args);
  if (error) {
    if (MISSING.test(error.message ?? '')) {
      return { ok: false, message: '함께 쓰기 준비가 아직 되지 않았습니다.', server: false };
    }
    if (NOT_ALLOWED.test(error.message ?? '')) {
      return { ok: false, message: '이 작업을 할 수 있는 사람이 아닙니다.', server: true };
    }
    if (/only the author/i.test(error.message ?? '')) {
      return { ok: false, message: '내가 쓴 코멘트만 고치거나 삭제할 수 있습니다.', server: true };
    }
    return { ok: false, message: '저장하지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.', server: true };
  }
  return { ok: true, data: null, server: true };
}

export const addComment = (recordId: string, body: string) =>
  mutate('comments_add', { p_record_id: recordId, p_body: body });
export const editComment = (id: string, body: string) => mutate('comments_edit', { p_id: id, p_body: body });
export const deleteComment = (id: string) => mutate('comments_delete', { p_id: id });
export const pinComment = (id: string, pinned: boolean) => mutate('comments_pin', { p_id: id, p_pinned: pinned });

// ---------------------------------------------------------------------
// 줄마다 다는 코멘트 + @부르기 (2026-11-13)
//  · 부를 수 있는 사람은 「이 항목을 함께 보는 사람」뿐입니다(서버가 다시 검사).
//  · 서버 준비 전(함수 없음)이면 ready:false — 화면은 예전 코멘트 칸을 그대로 보여 줍니다.
// ---------------------------------------------------------------------
export type CommentPerson = { id: string; label: string; me: boolean };
export type PeopleResult = { ready: boolean; people: CommentPerson[] };

export async function loadPeople(recordId: string): Promise<PeopleResult> {
  const sb = client();
  if (!sb) return { ready: false, people: [] };
  const { data, error } = await sb.rpc('comments_people', { p_record_id: recordId });
  if (error) return { ready: false, people: [] };
  const rows = Array.isArray(data) ? (data as { id?: string; label?: string; me?: boolean }[]) : [];
  return {
    ready: true,
    people: rows.filter((r) => typeof r.id === 'string').map((r) => ({ id: String(r.id), label: String(r.label ?? '함께 쓰는 사람'), me: r.me === true })),
  };
}

/** only=true 면 고른 사람(과 나)만 볼 수 있는 코멘트로 남깁니다. 서버가 아직 그 기능을 모르면 only 없이 다시 보내지 않고 실패를 알립니다. */
export const addFieldComment = (recordId: string, fieldKey: string, body: string, mentions: string[], only = false) =>
  mutate('comments_add_field', only
    ? { p_record_id: recordId, p_field: fieldKey, p_body: body, p_mentions: mentions, p_only: true }
    : { p_record_id: recordId, p_field: fieldKey, p_body: body, p_mentions: mentions });

/** 줄 이름별로 묶습니다(최근 코멘트가 있는 줄부터). 예전 코멘트(줄 없음)는 '' 로 묶입니다. */
export function groupByField(list: Comment[]): { field: string; items: Comment[] }[] {
  const map = new Map<string, Comment[]>();
  for (const c of list) {
    const k = c.fieldKey ?? '';
    const arr = map.get(k);
    if (arr) arr.push(c); else map.set(k, [c]);
  }
  return Array.from(map.entries())
    .map(([field, items]) => ({ field, items: [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) }))
    .sort((a, b) => (b.items[b.items.length - 1]?.createdAt ?? '').localeCompare(a.items[a.items.length - 1]?.createdAt ?? ''));
}

/** 주소 뒤 #fc=줄이름(&rec=항목) 을 읽습니다. */
export function parseFieldHash(hash: string): { field: string; rec: string } | null {
  const h = String(hash || '').replace(/^#/, '');
  if (!/(^|&)fc=/.test(h)) return null;
  const out = { field: '', rec: '' };
  for (const part of h.split('&')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    let v = part.slice(i + 1);
    try { v = decodeURIComponent(v); } catch { /* 그대로 씁니다 */ }
    if (part.slice(0, i) === 'fc') out.field = v;
    if (part.slice(0, i) === 'rec') out.rec = v;
  }
  return out;
}

export function fieldHash(field: string, rec?: string): string {
  return '#' + (rec ? 'rec=' + encodeURIComponent(rec) + '&' : '') + 'fc=' + encodeURIComponent(field);
}
