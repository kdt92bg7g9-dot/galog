// =====================================================================
// 알림함 (v2.2.2)
//
// 무엇을 하나
//   등록·수정·처분 완료·코멘트가 일어나면 알림을 한 줄씩 남기고,
//   왼쪽 메뉴의 벨(🔔)에서 읽지 않은 개수와 목록을 보여 줍니다.
//
// 지키는 것
//  1) 알림은 이 기기의 계정 저장 공간(assetly.u.<내 id>.notices.v1)에만 남습니다.
//     서버로 보내지 않으므로 다른 기기에서는 보이지 않습니다(그 사실을 화면에도 적습니다).
//  2) 다른 기기에서 내려온 변경(자동 저장 반영)으로는 알림을 만들지 않습니다.
//     내가 이 기기에서 한 일만 알림이 됩니다. (storage 계층에서 syncMuted 로 걸러 줌)
//  3) 로그아웃 상태에서는 아무것도 저장하지 않고 빈 목록을 돌려줍니다.
//  4) 같은 일이 짧은 시간에 여러 번 저장되어도 같은 알림이 쌓이지 않습니다.
// =====================================================================
import type { Asset, DisposalCase } from './types';

export type NoticeType = 'asset_created' | 'asset_updated' | 'disposal_completed' | 'comment' | 'budget';

export type Notice = {
  id: string;
  type: NoticeType;
  /** 한 줄 제목 (예: '아이폰 16 프로'을 등록했습니다) */
  title: string;
  /** 짧은 덧붙임 (코멘트 내용 등) */
  detail?: string;
  /** 누르면 이동할 주소 */
  href?: string;
  createdAt: string;
  read: boolean;
};

export type NoticeInput = {
  type: NoticeType;
  title: string;
  detail?: string;
  href?: string;
};

/** 한 계정에 보관하는 최대 개수 (넘치면 오래된 것부터 지움) */
export const MAX_NOTICES = 60;

/** 알림 목록이 바뀌면 화면에 알려 주는 신호 이름 */
export const NOTICE_EVENT = 'assetly-notice-change';

export const NOTICE_TYPE_LABEL: Record<NoticeType, string> = {
  asset_created: '등록',
  asset_updated: '변경',
  disposal_completed: '처분',
  comment: '코멘트',
  budget: '예산',
};

let scope: string | null = null;

/** 로그인/로그아웃 때 storage 가 불러 줍니다. (계정마다 알림을 따로 보관) */
export function setNoticeScope(uid: string | null): void {
  scope = uid;
}

export function noticeScope(): string | null {
  return scope;
}

const isBrowser = () => typeof window !== 'undefined';

function storageKey(): string | null {
  return scope ? `assetly.u.${scope}.notices.v1` : null;
}

function newId(): string {
  return `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function sanitize(raw: unknown): Notice | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const type = row.type;
  if (
    type !== 'asset_created' &&
    type !== 'asset_updated' &&
    type !== 'disposal_completed' &&
    type !== 'comment'
  ) {
    return null;
  }
  if (typeof row.id !== 'string' || !row.id) return null;
  if (typeof row.title !== 'string' || !row.title) return null;
  return {
    id: row.id,
    type,
    title: row.title.slice(0, 160),
    detail: typeof row.detail === 'string' ? row.detail.slice(0, 200) : undefined,
    href: typeof row.href === 'string' && row.href.startsWith('/') ? row.href : undefined,
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : new Date().toISOString(),
    read: row.read === true,
  };
}

export function loadNotices(): Notice[] {
  const key = storageKey();
  if (!key || !isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitize).filter((n): n is Notice => n !== null).slice(0, MAX_NOTICES);
  } catch {
    return [];
  }
}

function save(list: Notice[]): boolean {
  const key = storageKey();
  if (!key || !isBrowser()) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(list.slice(0, MAX_NOTICES)));
    window.dispatchEvent(new Event(NOTICE_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function unreadCount(list?: Notice[]): number {
  return (list ?? loadNotices()).filter((n) => !n.read).length;
}

/** 알림 한 줄 추가. 같은 제목·같은 주소가 10초 안에 또 오면 쌓지 않습니다. */
export function pushNotice(input: NoticeInput, opts?: { dedupeKey?: string; at?: string }): Notice | null {
  if (!scope) return null;
  const list = loadNotices();
  if (opts?.dedupeKey) {
    const hit = list.find((n) => n.id === `k_${opts.dedupeKey}`);
    if (hit) return null;
  }
  const now = opts?.at ?? new Date().toISOString();
  const recent = list.slice(0, 10).find(
    (n) => n.title === input.title && (n.href ?? '') === (input.href ?? '') && Math.abs(Date.parse(now) - Date.parse(n.createdAt)) < 10_000,
  );
  if (recent) return null;
  const row: Notice = {
    id: opts?.dedupeKey ? `k_${opts.dedupeKey}` : newId(),
    type: input.type,
    title: input.title.slice(0, 160),
    detail: input.detail ? input.detail.slice(0, 200) : undefined,
    href: input.href,
    createdAt: now,
    read: false,
  };
  if (!save([row, ...list.filter((n) => n.id !== row.id)])) return null;
  return row;
}

export function markNoticeRead(id: string): void {
  const list = loadNotices();
  if (!list.some((n) => n.id === id && !n.read)) return;
  save(list.map((n) => (n.id === id ? { ...n, read: true } : n)));
}

export function markAllNoticesRead(): void {
  const list = loadNotices();
  if (!list.some((n) => !n.read)) return;
  save(list.map((n) => ({ ...n, read: true })));
}

export function clearNotices(): void {
  save([]);
}

/** '방금', '3분 전', '어제' 처럼 짧게 표시합니다. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return '';
  const diff = Math.max(0, now.getTime() - at);
  const minute = 60_000;
  if (diff < minute) return '방금';
  if (diff < 60 * minute) return `${Math.floor(diff / minute)}분 전`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))}시간 전`;
  const days = Math.floor(diff / (24 * 60 * minute));
  if (days === 1) return '어제';
  if (days < 7) return `${days}일 전`;
  return new Date(at).toISOString().slice(0, 10);
}

function nameFor(list: Asset[], id: string | undefined): string {
  if (!id) return '자산';
  const hit = list.find((a) => a.id === id);
  return hit?.name?.trim() ? hit.name.trim() : '자산';
}

/**
 * 자산 목록이 바뀐 것을 알림으로 남깁니다.
 * 저장 계층(lib/storage.ts)이 실제로 저장한 뒤에만 부릅니다.
 */
export function notifyFromAssetList(prev: Asset[] | null, next: Asset[] | null): void {
  if (!scope) return;
  const before = new Map((prev ?? []).map((a) => [a.id, a]));
  const after = next ?? [];
  const added = after.filter((a) => !before.has(a.id));
  const changed = after.filter((a) => {
    const old = before.get(a.id);
    if (!old) return false;
    return JSON.stringify(old) !== JSON.stringify(a);
  });

  if (added.length === 1) {
    pushNotice(
      {
        type: 'asset_created',
        title: `‘${added[0].name}’을 등록했습니다.`,
        detail: '자산 상세에서 금액과 상태를 확인할 수 있습니다.',
        href: `/assets/view/?id=${encodeURIComponent(added[0].id)}`,
      },
      { dedupeKey: `create:${added[0].id}` },
    );
  } else if (added.length > 1) {
    pushNotice(
      {
        type: 'asset_created',
        title: `자산 ${added.length}개를 등록했습니다.`,
        href: '/assets/',
      },
      { dedupeKey: `create:${added.map((a) => a.id).sort().join(',')}` },
    );
  }

  if (changed.length === 1) {
    pushNotice(
      {
        type: 'asset_updated',
        title: `‘${changed[0].name}’ 정보를 수정했습니다.`,
        href: `/assets/view/?id=${encodeURIComponent(changed[0].id)}`,
      },
      { dedupeKey: `update:${changed[0].id}:${changed[0].updatedAt}` },
    );
  } else if (changed.length > 1) {
    pushNotice({
      type: 'asset_updated',
      title: `자산 ${changed.length}개를 수정했습니다.`,
      href: '/assets/',
    });
  }
}

/**
 * 처분 기록이 '완료'가 된 것을 알림으로 남깁니다.
 * nameOf 는 자산 번호로 이름을 찾는 함수입니다(자산 목록 없이도 동작하게).
 */
export function notifyFromDisposalList(
  prev: DisposalCase[] | null,
  next: DisposalCase[] | null,
  nameOf: (assetId: string) => string = (id) => nameFor([], id),
): void {
  if (!scope) return;
  const before = new Map((prev ?? []).map((d) => [d.id, d]));
  const done = (next ?? []).filter(
    (d) => d.stage === 'complete' && (!before.has(d.id) || before.get(d.id)?.stage !== 'complete'),
  );
  if (done.length === 1) {
    pushNotice(
      {
        type: 'disposal_completed',
        title: `‘${nameOf(done[0].assetId)}’ 처분을 완료했습니다.`,
        detail: '처분 손익이 장부에 반영됐습니다.',
        href: `/disposals/view/?id=${encodeURIComponent(done[0].id)}`,
      },
      { dedupeKey: `disposal:${done[0].id}` },
    );
  } else if (done.length > 1) {
    pushNotice(
      {
        type: 'disposal_completed',
        title: `처분 ${done.length}건을 완료했습니다.`,
        href: '/disposals/',
      },
      { dedupeKey: `disposal:${done.map((d) => d.id).sort().join(',')}` },
    );
  }
}
