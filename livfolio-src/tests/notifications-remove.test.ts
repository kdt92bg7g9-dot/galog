// =====================================================================
// v2.2.2 검사 — 알림함 + 함께 보는 사람 삭제
//
// 확인하는 것
//  1) 공유를 끄면 사람 목록의 체크도 풀려 보인다(오해 방지)
//  2) 함께 보는 사람을 지우면 '공유 기록(shared_items)'까지 지운다
//     → 목록에서만 사라지고 계속 볼 수 있는 상태가 되지 않게 함
//  3) 이 기기의 공유 캐시에서도 그 사람이 사라진다
//  4) 알림은 내가 한 일만 쌓이고, 로그아웃 상태에서는 쌓이지 않는다
// =====================================================================
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  clearShareCache,
  forgetMemberInCache,
  visibleSelection,
  type ShareScope,
} from '../lib/household';
import {
  MAX_NOTICES,
  clearNotices,
  loadNotices,
  markAllNoticesRead,
  markNoticeRead,
  notifyFromAssetList,
  notifyFromDisposalList,
  pushNotice,
  setNoticeScope,
  timeAgo,
  unreadCount,
} from '../lib/notifications';
import type { Asset, DisposalCase } from '../lib/types';

const MIGRATION = join(process.cwd(), 'supabase/migrations/202611020005_remove_member.sql');
const EDITOR = join(process.cwd(), 'supabase/sql-editor/LIVFOLIO_SQL_09_함께보는사람_삭제.sql');
const COMBINED = join(process.cwd(), 'supabase/sql-editor/LIVFOLIO_SQL_00_전체_한번에.sql');

// ---- 아주 작은 localStorage 흉내 (테스트 환경은 node 라서 브라우저가 없음) ----
class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}

const store = new MemoryStorage();
// lib/household.ts 의 캐시는 전역 localStorage 를 씁니다(브라우저와 같은 이름).
(globalThis as unknown as { localStorage: MemoryStorage }).localStorage = store;
(globalThis as unknown as { window: unknown }).window = {
  localStorage: store,
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
};

describe('공유를 끄면 사람 체크도 풀려 보인다', () => {
  const all = ['u1', 'u2'];

  it('공유를 모두 끄면 아무도 선택되지 않은 것으로 본다', () => {
    const scope: ShareScope = { asset: false, fixedCost: false, members: ['u1', 'u2'] };
    expect(visibleSelection(scope, all)).toEqual({ selected: [], shared: false });
  });

  it('공유를 켜면 고른 사람만 선택된 것으로 본다', () => {
    const scope: ShareScope = { asset: true, fixedCost: false, members: ['u2'] };
    expect(visibleSelection(scope, all)).toEqual({ selected: ['u2'], shared: true });
  });

  it('사람을 고르지 않은 예전 기록은 전원으로 읽는다', () => {
    expect(visibleSelection({ asset: true, fixedCost: false }, all)).toEqual({ selected: all, shared: true });
  });

  it('이미 빠진 사람은 목록에 남지 않는다', () => {
    const scope: ShareScope = { asset: true, fixedCost: false, members: ['u1', 'ghost'] };
    expect(visibleSelection(scope, all).selected).toEqual(['u1']);
  });
});

describe('함께 보는 사람 삭제 — 실제로 볼 수 없게 만드는가', () => {
  const sql = readFileSync(MIGRATION, 'utf8');

  it('연결(household_links)과 공유 기록(shared_items)을 함께 지운다', () => {
    // 공유 기록을 남기면 목록에서만 사라지고 그 사람은 계속 내 자산을 볼 수 있습니다.
    expect(sql).toMatch(/delete from public\.shared_items[\s\S]*owner_id = who and member_id = p_member/);
    expect(sql).toMatch(/delete from public\.household_links[\s\S]*owner_id = who and member_id = p_member/);
  });

  it('집주인만 지울 수 있다(내 연결 범위로 한정)', () => {
    expect(sql).toContain('owner_id = who');
    expect(sql).not.toMatch(/delete from public\.household_links\s*;/);
    // 내 자리는 [나가기]로만
    expect(sql).toContain('use household_leave to leave your own seat');
  });

  it('나가기도 공유 기록을 함께 지운다', () => {
    expect(sql).toMatch(/delete from public\.shared_items[\s\S]*member_id = who and owner_id = p_owner/);
  });

  it('로그인한 사람만 실행할 수 있다', () => {
    expect(sql).toContain('authentication required');
    expect(sql).toContain('grant execute on function public.household_remove_member(uuid) to authenticated');
    expect(sql).toContain('revoke all on function public.household_remove_member(uuid) from public');
  });

  it('SQL Editor 파일과 전체 파일에도 들어 있다', () => {
    expect(readFileSync(EDITOR, 'utf8')).toContain('household_remove_member');
    expect(readFileSync(COMBINED, 'utf8')).toContain('household_remove_member');
  });
});

describe('공유 캐시 정리', () => {
  // (캐시 키는 로그인 계정이 없으면 anon — 테스트 환경과 같은 조건)
  beforeEach(() => {
    store.clear();
  });

  it('지운 사람이 캐시에서 사라진다', () => {
    store.setItem(
      'assetly.shares.v1.anon',
      JSON.stringify({ a1: { asset: true, fixedCost: false, members: ['u1', 'u2'] } }),
    );
    forgetMemberInCache('u2');
    const map = JSON.parse(store.getItem('assetly.shares.v1.anon') ?? '{}');
    expect(map.a1.members).toEqual(['u1']);
    expect(map.a1.asset).toBe(true);
  });

  it('한 사람만 보던 항목은 공유가 꺼진 상태가 된다', () => {
    store.setItem('assetly.shares.v1.anon', JSON.stringify({ a1: { asset: true, fixedCost: true, members: ['u2'] } }));
    forgetMemberInCache('u2');
    const map = JSON.parse(store.getItem('assetly.shares.v1.anon') ?? '{}');
    expect(map.a1).toMatchObject({ asset: false, fixedCost: false });
  });

  it('나가면 캐시를 비운다', () => {
    store.setItem('assetly.shares.v1.anon', JSON.stringify({ a1: { asset: true } }));
    clearShareCache();
    expect(store.getItem('assetly.shares.v1.anon')).toBeNull();
  });
});

const asset = (id: string, name: string, extra: Partial<Asset> = {}): Asset =>
  ({
    id,
    workspaceId: 'w1',
    name,
    category: 'electronics',
    status: 'in_use',
    quantity: 1,
    isPackage: false,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
    createdBy: 'me',
    updatedBy: 'me',
    ...extra,
  }) as Asset;

describe('알림함', () => {
  beforeEach(() => {
    store.clear();
    setNoticeScope('me');
  });

  it('로그아웃 상태에서는 알림을 만들지 않는다', () => {
    setNoticeScope(null);
    expect(pushNotice({ type: 'asset_created', title: '등록' })).toBeNull();
    expect(loadNotices()).toEqual([]);
  });

  it('등록하면 한 줄, 수정하면 한 줄 남는다', () => {
    const before = [asset('a1', '아이폰')];
    notifyFromAssetList([], before);
    expect(loadNotices()).toHaveLength(1);
    expect(loadNotices()[0].title).toContain('아이폰');
    expect(loadNotices()[0].type).toBe('asset_created');

    notifyFromAssetList(before, [{ ...before[0], name: '아이폰 16' }]);
    const list = loadNotices();
    expect(list).toHaveLength(2);
    expect(list[0].type).toBe('asset_updated');
    expect(list[0].title).toContain('아이폰 16');
  });

  it('여러 개를 한 번에 등록하면 묶어서 한 줄만 남는다', () => {
    notifyFromAssetList([], [asset('a1', '가방'), asset('a2', '신발'), asset('a3', '노트북')]);
    const list = loadNotices();
    expect(list).toHaveLength(1);
    expect(list[0].title).toContain('3개');
  });

  it('같은 저장이 두 번 와도 알림이 겹치지 않는다', () => {
    const list = [asset('a1', '아이폰')];
    notifyFromAssetList([], list);
    notifyFromAssetList([], list);
    expect(loadNotices()).toHaveLength(1);
  });

  it('처분을 마치면 처분 알림이 남는다', () => {
    const draft = { id: 'd1', assetId: 'a1', method: 'sell', stage: 'document', money: {} } as DisposalCase;
    const done = { ...draft, stage: 'complete' } as DisposalCase;
    notifyFromDisposalList([draft], [done], () => '아이폰');
    const list = loadNotices();
    expect(list[0].type).toBe('disposal_completed');
    expect(list[0].title).toContain('아이폰');
    expect(list[0].href).toContain('/disposals/view/');
  });

  it('읽음 표시와 안 읽은 개수', () => {
    pushNotice({ type: 'asset_created', title: '하나' }, { dedupeKey: 'k1' });
    pushNotice({ type: 'asset_created', title: '둘' }, { dedupeKey: 'k2' });
    expect(unreadCount()).toBe(2);
    markNoticeRead('k_k1');
    expect(unreadCount()).toBe(1);
    markAllNoticesRead();
    expect(unreadCount()).toBe(0);
  });

  it('보관 개수를 넘으면 오래된 것부터 지운다', () => {
    for (let i = 0; i < MAX_NOTICES + 5; i++) pushNotice({ type: 'comment', title: `알림 ${i}` });
    expect(loadNotices()).toHaveLength(MAX_NOTICES);
    expect(loadNotices()[0].title).toBe(`알림 ${MAX_NOTICES + 4}`);
  });

  it('모두 지우기', () => {
    pushNotice({ type: 'comment', title: '하나' });
    clearNotices();
    expect(loadNotices()).toEqual([]);
  });

  it('시간 표시', () => {
    const now = new Date('2026-11-02T12:00:00Z');
    expect(timeAgo('2026-11-02T11:59:40Z', now)).toBe('방금');
    expect(timeAgo('2026-11-02T11:30:00Z', now)).toBe('30분 전');
    expect(timeAgo('2026-11-02T09:00:00Z', now)).toBe('3시간 전');
    expect(timeAgo('2026-11-01T09:00:00Z', now)).toBe('어제');
  });
});

describe('삭제하면 정말로 볼 수 없게 되는가 (권한 근거 확인)', () => {
  const share = readFileSync(join(process.cwd(), 'supabase/migrations/202611010001_household_share.sql'), 'utf8');

  it('상대가 보는 목록은 shared_items 에서만 나온다 (남는 기록이 없으면 볼 것도 없다)', () => {
    // household_shared_snapshot 이 다른 곳(연결표 등)을 근거로 값을 돌려주면,
    // shared_items 만 지워도 계속 보이게 됩니다. 그런 경로가 없는지 확인합니다.
    const fn = share.slice(share.indexOf('function public.household_shared_snapshot'));
    const body = fn.slice(0, fn.indexOf('$$;'));
    expect(body).toContain('from public.shared_items s');
    expect(body).toMatch(/where s\.member_id = who/);
    // 연결표(household_links)를 조인해 값을 만들어 내지 않는지
    expect(body).not.toContain('household_links');
  });

  it('공유받은 항목 수정도 shared_items 에 남은 행이 있어야만 통과한다', () => {
    const fn = share.slice(share.indexOf('function public.household_update_shared'));
    const body = fn.slice(0, fn.indexOf('$$;'));
    expect(body).toContain('from public.shared_items s');
    expect(body).toContain('this item is not shared with you');
  });

  it('삭제 함수는 shared_items 를 먼저 지우고 연결을 지운다 (순서 근거)', () => {
    const sql = readFileSync(MIGRATION, 'utf8');
    const remove = sql.slice(sql.indexOf('function public.household_remove_member'));
    const body = remove.slice(0, remove.indexOf('$$;'));
    const shareAt = body.indexOf('delete from public.shared_items');
    const linkAt = body.indexOf('delete from public.household_links');
    expect(shareAt).toBeGreaterThan(-1);
    expect(linkAt).toBeGreaterThan(shareAt);
  });
});
