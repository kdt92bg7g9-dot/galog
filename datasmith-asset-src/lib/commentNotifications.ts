// =====================================================================
// 코멘트 알림 — 내가 함께 보는 항목에 덧글이 달리면 알려 줍니다.
//
// 원칙
//  1) 내 알림만 읽습니다(서버 함수가 본인 것만 돌려줌).
//  2) 코멘트를 쓴 사람에게는 알림이 가지 않습니다(서버 규칙).
//  3) 서버가 준비되지 않았으면 알림을 지어내지 않고 '없음'으로 처리합니다.
//  4) 한 번 닫은 알림은 이 탭(세션)에서 다시 띄우지 않습니다.
// =====================================================================
import { getSupabase } from './supabase/client';
import { loadAssets } from './storage';

export type Notice = {
  id: string;
  commentId: string;
  recordId: string;
  authorLabel: string;
  bodyPreview: string;
  createdAt: string;
  /** 어느 줄에 단 코멘트인지(없으면 예전 코멘트) */
  fieldKey?: string;
  /** 나를 부른(@) 코멘트인지 */
  mentioned?: boolean;
};

/** 한 번에 보여 줄 최대 개수 */
export const NOTICE_LIMIT = 5;

const MISSING = /could not find the function|does not exist|schema cache|function .* not found|relation .* does not exist/i;
const SEEN_KEY = 'assetly.notice.dismissed.v1';

type Raw = {
  id?: string;
  comment_id?: string;
  record_id?: string;
  author_email?: string;
  body_preview?: string;
  created_at?: string;
  field_key?: string | null;
  mentioned?: boolean;
};

function labelOf(email: string | undefined): string {
  const value = String(email ?? '').trim();
  if (!value) return '함께 쓰는 사람';
  const at = value.indexOf('@');
  return at > 0 ? value.slice(0, at) : value;
}

export type NoticeResult =
  | { ok: true; data: Notice[] }
  | { ok: false; message: string; missing: boolean };

export async function loadUnreadNotices(): Promise<NoticeResult> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '연결 설정이 없습니다.', missing: true };
  const { data, error } = await sb.rpc('comments_unread');
  if (error) {
    const missing = MISSING.test(error.message ?? '');
    return {
      ok: false,
      missing,
      message: missing ? '코멘트 알림 준비가 아직 되지 않았습니다.' : '알림을 불러오지 못했습니다.',
    };
  }
  const rows = Array.isArray(data) ? (data as Raw[]) : [];
  const list: Notice[] = rows
    .filter((r) => typeof r.id === 'string' && typeof r.comment_id === 'string')
    .map((r) => ({
      id: String(r.id),
      commentId: String(r.comment_id),
      recordId: String(r.record_id ?? ''),
      authorLabel: labelOf(r.author_email),
      bodyPreview: String(r.body_preview ?? ''),
      createdAt: String(r.created_at ?? new Date().toISOString()),
      fieldKey: typeof r.field_key === 'string' ? r.field_key : '',
      mentioned: r.mentioned === true,
    }));
  return { ok: true, data: list.slice(0, NOTICE_LIMIT) };
}

export async function markNoticeRead(id: string): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { error } = await sb.rpc('comments_mark_read', { p_id: id });
  return !error;
}

export async function markAllNoticesRead(): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { error } = await sb.rpc('comments_mark_all_read');
  return !error;
}

// ---------------------------------------------------------------- 이 탭에서 닫은 알림
export function dismissedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(SEEN_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function isDismissed(id: string): boolean {
  return dismissedIds().includes(id);
}

export function dismissSession(ids: string[]): void {
  if (typeof window === 'undefined' || ids.length === 0) return;
  try {
    const next = Array.from(new Set([...dismissedIds(), ...ids])).slice(-200);
    window.sessionStorage.setItem(SEEN_KEY, JSON.stringify(next));
  } catch {
    /* 저장 실패해도 알림 기능은 계속 동작합니다 */
  }
}

/**
 * 알림을 눌렀을 때 갈 주소.
 *  - 내 기기에 그 자산이 있으면 자산 상세의 코멘트 위치로
 *  - 없으면(공유받은 항목) 함께 보기 화면의 그 코멘트 위치로
 */
export function noticeHref(notice: Notice, hasLocalAsset?: (id: string) => boolean): string {
  const anchor = `#comment-${notice.commentId}`;
  let mine = false;
  if (hasLocalAsset) {
    mine = hasLocalAsset(notice.recordId);
  } else {
    try {
      mine = loadAssets().some((a) => a.id === notice.recordId);
    } catch {
      // 브라우저 밖(검사 환경)에서는 내 자산 목록이 없습니다 → 공유 화면으로 보냅니다.
      mine = false;
    }
  }
  // 줄에 단 코멘트면 그 줄로 바로 갑니다.
  if (notice.fieldKey) {
    const fc = `fc=${encodeURIComponent(notice.fieldKey)}`;
    if (mine) return `/assets/view/?id=${encodeURIComponent(notice.recordId)}#${fc}`;
    return `/shared/#rec=${encodeURIComponent(notice.recordId)}&${fc}`;
  }
  if (mine) return `/assets/view/?id=${encodeURIComponent(notice.recordId)}${anchor}`;
  return `/shared/${anchor}`;
}

/** "3분 전" 같은 짧은 표기 */
export function shortAgo(iso: string, now: Date = new Date()): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const diff = Math.max(0, now.getTime() - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}시간 전`;
  const day = Math.floor(hour / 24);
  if (day < 30) return `${day}일 전`;
  return iso.slice(0, 10).replace(/-/g, '.');
}
