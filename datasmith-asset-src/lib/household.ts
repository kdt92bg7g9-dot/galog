'use client';

// =====================================================================
// 함께 쓰기(가족 공유)
//
// 왜 서버가 필요한가
//   "내 자산 중 일부만 아내에게 보여 주기"는 브라우저 저장소(localStorage)만으로는
//   만들 수 없습니다. 남의 기기로 데이터를 보내려면 서버에 "누가 무엇을 볼 수 있는지"를
//   적어 두고, 서버가 매번 검사해야 합니다. 화면에서 체크박스만 숨기는 방식은
//   주소를 직접 입력하면 그만이므로 안전하지 않습니다.
//
// 그래서 이렇게 동작합니다
//   1) 내가 항목마다 [자산 공유] [고정비 공유] 체크 → 서버(shared_items)에 기록
//   2) 상대는 자기 계정으로 로그인 → 서버가 "나에게 공유된 것"만 선택하여 돌려줌(RLS)
//   3) 공유를 끄면 서버에서 행이 삭제하지고, 상대 화면에서 즉시 사라짐
//   4) 공유된 항목만 상대가 고칠 수 있음(household_update_shared 함수가 검사)
//
// 원칙
//   - 공유하지 않은 항목은 서버에서 내려오지 않습니다(화면에서 숨기는 방식 아님).
//   - 초대는 이메일이 일치하는 계정만 받을 수 있습니다.
//   - 공유 항목을 고쳐도 번호(id)·소유자(workspaceId)·만든 사람은 바뀌지 않습니다.
// =====================================================================
import { getSupabase } from './supabase/client';
import { currentScope } from './storage';
import { monthlyFixedCost } from './fixedCost';
import type { Asset } from './types';

// 함께 볼 항목. members 를 비워 두면 "구성원 전원"과 공유한 것으로 읽습니다(예전 기록 호환).
export type ShareScope = { asset: boolean; fixedCost: boolean; members?: string[] };
/** 자산 번호 → 공유 상태 */
export type ShareMap = Record<string, ShareScope>;
export type ShareFilter = 'all' | 'shared' | 'private';

export type HouseholdMember = { memberId: string; email: string; since: string };
export type HouseholdInvite = {
  id: string;
  email: string;
  token: string;
  status: 'pending' | 'accepted';
  expiresAt: string;
};
export type HouseholdState = {
  members: HouseholdMember[];
  joined: { ownerId: string; email: string; since: string }[];
  invites: HouseholdInvite[];
};

/** 상대가 나에게 공유해 준 항목 */
export type SharedItem = {
  ownerId: string;
  ownerEmail: string;
  recordId: string;
  asset: boolean;
  fixedCost: boolean;
  value: Asset | null;
  updatedAt?: string;
};

export type Result<T> = { ok: true; data: T; warning?: string } | { ok: false; message: string };

export const SHARE_FILTERS: { key: ShareFilter; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'shared', label: '공동' },
  { key: 'private', label: '개인' },
];

export const MAX_HOUSEHOLD_MEMBERS = 3;

// ---------------------------------------------------------------------
// 화면에 쓰는 순수 함수 (서버 없이도 검사 가능)
// ---------------------------------------------------------------------

/** 초대 이메일 검사. 형식이 틀리면 이유를 돌려줍니다. */
export function validateInviteEmail(value: string): Result<string> {
  const email = value.trim().toLowerCase();
  if (!email) return { ok: false, message: '초대할 사람의 이메일을 입력해 주시길 바랍니다.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: '이메일 주소 형식을 확인해 주시길 바랍니다.' };
  if (email.length > 200) return { ok: false, message: '이메일이 너무 깁니다.' };
  return { ok: true, data: email };
}

/** 서버에서 온 공유 지도를 안전한 모양으로 다듬습니다. 이상한 값은 버립니다. */
export function normalizeShareMap(raw: unknown): ShareMap {
  const map: ShareMap = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return map;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!id || id.length > 180 || !value || typeof value !== 'object') continue;
    const row = value as Record<string, unknown>;
    if (row.asset !== true && row.fixedCost !== true) continue;
    // 함께 볼 사람 목록 — 서버가 준 값만 씁니다. 형식이 다르면 '전원'으로 둡니다.
    const members = Array.isArray(row.members)
      ? row.members.filter((m): m is string => typeof m === 'string' && m.length > 0 && m.length <= 64)
      : undefined;
    map[id] = {
      asset: row.asset === true,
      fixedCost: row.fixedCost === true,
      members: members && members.length ? members : undefined,
    };
  }
  return map;
}

export function scopeOf(map: ShareMap, assetId: string): ShareScope {
  return map[assetId] ?? { asset: false, fixedCost: false };
}

/** 목록에 붙는 이름표 — 개인 / 공동 */
export function shareLabel(scope: ShareScope | undefined): '공동' | '개인' {
  return scope && (scope.asset || scope.fixedCost) ? '공동' : '개인';
}

/** 자산 공유를 켠 것만 '공동'으로 봅니다(고정비만 켠 구독·대출은 목록에서 개인). */
export function isAssetShared(scope: ShareScope | undefined): boolean {
  return scope?.asset === true;
}

export function filterByShare(list: Asset[], map: ShareMap, filter: ShareFilter): Asset[] {
  if (filter === 'all') return list;
  if (filter === 'shared') return list.filter((a) => isAssetShared(map[a.id]));
  return list.filter((a) => !isAssetShared(map[a.id]));
}

export type ShareSummary = { total: number; shared: number; sharedPurchase: number };
export function shareSummary(list: Asset[], map: ShareMap): ShareSummary {
  let shared = 0;
  let sharedPurchase = 0;
  for (const a of list) {
    if (!isAssetShared(map[a.id])) continue;
    shared += 1;
    sharedPurchase += Number(a.purchasePrice ?? 0);
  }
  return { total: list.length, shared, sharedPurchase };
}

/** 공유받은 항목 중 고정비(구독·대출)만 선택하여 한 달 합계를 냅니다. */
export function sharedFixedCostTotal(items: SharedItem[]): number {
  let total = 0;
  for (const item of items) {
    if (!item.fixedCost || !item.value) continue;
    const a = item.value;
    if (a.category !== 'fixedcost' && a.category !== 'subscription' && a.category !== 'loan') continue;
    total += monthlyFixedCost(a);
  }
  return total;
}

/**
 * 이 자산을 몇 명이 보는지 사람이 읽는 말로 바꿉니다.
 *  - 아직 함께 쓰는 사람이 없으면 「함께 쓰는 사람 없음」
 *  - 아무도 고르지 않았으면 공유가 아니므로 「나만 보기」
 *  - 전원을 다 골랐으면 「전원 N명」, 일부만 골랐으면 「N명」
 */
export function audienceText(selected: number, total: number): string {
  if (total <= 0) return '함께 쓰는 사람 없음';
  if (selected <= 0) return '나만 보기';
  if (selected >= total) return `전원 ${total}명`;
  return `${selected}명`;
}

/** 초대 주소에서 코드만 뽑습니다. (예: /shared/?invite=abc → abc) */
export function inviteCodeFromUrl(search: string): string | null {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const code = (params.get('invite') ?? '').trim();
  return code && /^[a-z0-9]{16,128}$/i.test(code) ? code : null;
}

const MESSAGES: [string, string][] = [
  ['SQL not applied', '서버 준비(SQL)가 아직 적용되지 않았습니다. 안내한 SQL을 먼저 실행해 주시길 바랍니다.'],
  ['Could not find the function', '서버 준비(SQL)가 아직 적용되지 않았습니다. 안내한 SQL을 먼저 실행해 주시길 바랍니다.'],
  ['does not exist', '서버 준비(SQL)가 아직 적용되지 않았습니다. 안내한 SQL을 먼저 실행해 주시길 바랍니다.'],
  ['authentication required', '로그인이 필요합니다.'],
  ['invalid email', '이메일 주소 형식을 확인해 주시길 바랍니다.'],
  ['you cannot invite yourself', '내 계정은 초대할 수 없습니다.'],
  ['household member limit reached', '함께 쓰는 사람은 최대 3명까지입니다.'],
  ['already a member', '이미 함께 쓰는 사람입니다.'],
  ['invite not found', '초대 코드를 찾을 수 없습니다. 코드를 다시 확인해 주시길 바랍니다.'],
  ['invite expired', '초대 기간(7일)이 지났습니다. 새로 만들어 주시길 바랍니다.'],
  ['invite is not usable', '이미 사용했거나 취소된 초대입니다.'],
  ['invite email does not match this account', '초대받은 이메일과 지금 로그인한 계정이 다릅니다. 초대받은 주소로 로그인해 주시길 바랍니다.'],
  ['you cannot join your own household', '내가 만든 초대는 내가 받을 수 없습니다.'],
  ['no household member yet', '먼저 함께 쓸 사람을 초대해 주시길 바랍니다.'],
  ['this item is not shared with you', '공유된 항목이 아니라 수정할 수 없습니다.'],
  ['shared item not found', '상대 계정에서 그 항목을 찾을 수 없습니다. 상대에게 새로고침을 부탁해 주시길 바랍니다.'],
  ['invalid record', '저장할 내용 형식이 올바르지 않습니다.'],
  ['member not found', '이미 연결이 끊긴 사람입니다. 새로고침해 주시길 바랍니다.'],
  ['invalid member', '삭제할 사람을 찾을 수 없습니다.'],
  ['use household_leave to leave your own seat', '내 자리는 [나가기]로 나가야 합니다.'],
];

/** 서버가 준 영어 오류를 화면에 보여 줄 한국어로 바꿉니다. */
export function friendlyHouseholdError(message: string | undefined | null): string {
  const text = (message ?? '').trim();
  if (!text) return '알 수 없는 문제가 생겼습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.';
  for (const [needle, korean] of MESSAGES) if (text.includes(needle)) return korean;
  return text;
}

// ---------------------------------------------------------------------
// 서버 호출
// ---------------------------------------------------------------------

export function householdAvailable(): boolean {
  return Boolean(getSupabase());
}

/** 서버에 없는 함수(새 SQL 미적용)를 구분하기 위한 표시 */
const MISSING_FUNCTION = /could not find the function|does not exist|schema cache|function .* not found/i;

/** 원본 오류 문장까지 필요한 경우에 쓰는 호출 */
async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<{ ok: true; data: T } | { ok: false; raw: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, raw: 'no server' };
  const { data, error } = await sb.rpc(fn, args ?? {});
  if (error) return { ok: false, raw: error.message ?? String(error) };
  return { ok: true, data: data as T };
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<Result<T>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '계정 연결이 없어 함께 쓰기를 쓸 수 없습니다.' };
  const { data, error } = await sb.rpc(fn, args ?? {});
  if (error) return { ok: false, message: friendlyHouseholdError(error.message) };
  return { ok: true, data: data as T };
}

type RawHousehold = {
  members?: { member_id: string; email: string; since: string }[];
  joined?: { owner_id: string; email: string; since: string }[];
  invites?: { id: string; email: string; token: string; status: 'pending' | 'accepted'; expires_at: string }[];
};

export async function loadHousehold(): Promise<Result<HouseholdState>> {
  const res = await call<RawHousehold>('household_list');
  if (!res.ok) return res;
  const raw = res.data ?? {};
  return {
    ok: true,
    data: {
      members: (raw.members ?? []).map((m) => ({ memberId: m.member_id, email: m.email, since: m.since })),
      joined: (raw.joined ?? []).map((m) => ({ ownerId: m.owner_id, email: m.email, since: m.since })),
      invites: (raw.invites ?? []).map((i) => ({
        id: i.id,
        email: i.email,
        token: i.token,
        status: i.status,
        expiresAt: i.expires_at,
      })),
    },
  };
}

export async function createInvite(email: string): Promise<Result<{ token: string; email: string }>> {
  const checked = validateInviteEmail(email);
  if (!checked.ok) return checked;
  const res = await call<{ token: string; email: string }>('household_invite', { p_email: checked.data });
  if (!res.ok) return res;
  return { ok: true, data: { token: res.data.token, email: res.data.email ?? checked.data } };
}

export async function acceptInvite(token: string): Promise<Result<{ ownerEmail: string; already: boolean }>> {
  const code = token.trim();
  if (!code) return { ok: false, message: '초대 코드를 입력해 주시길 바랍니다.' };
  const res = await call<{ owner_email: string; already: boolean }>('household_accept', { p_token: code });
  if (!res.ok) return res;
  return { ok: true, data: { ownerEmail: res.data.owner_email, already: Boolean(res.data.already) } };
}

const CACHE_PREFIX = 'assetly.shares.v1.';

function cacheKey(): string {
  return `${CACHE_PREFIX}${currentScope() ?? 'anon'}`;
}

function readCache(): ShareMap {
  try {
    return normalizeShareMap(JSON.parse(localStorage.getItem(cacheKey()) ?? 'null'));
  } catch {
    return {};
  }
}

function writeCache(map: ShareMap): void {
  try {
    localStorage.setItem(cacheKey(), JSON.stringify(map));
  } catch {
    // 저장 공간이 가득 차면 화면 표시만 하고 넘어갑니다.
  }
}

/** 지운 사람이 캐시(화면 표시용)에 남아 있지 않게 정리합니다. */
export function forgetMemberInCache(memberId: string): void {
  const map = readCache();
  let touched = false;
  for (const [id, scope] of Object.entries(map)) {
    if (!scope.members || !scope.members.includes(memberId)) continue;
    const rest = scope.members.filter((m) => m !== memberId);
    map[id] = rest.length
      ? { ...scope, members: rest }
      : { ...scope, asset: false, fixedCost: false, members: undefined };
    touched = true;
  }
  if (touched) writeCache(map);
}

/** 공유 캐시를 통째로 비웁니다(나갈 때). 다음에 서버에서 다시 받습니다. */
export function clearShareCache(): void {
  try {
    localStorage.removeItem(cacheKey());
  } catch {
    // 삭제하지 못해도 서버 기준으로 다시 받으므로 문제되지 않습니다.
  }
}

/** 내가 공유 중인 항목 지도. 서버에 닿지 않으면 마지막으로 받은 값을 씁니다. */
export async function loadShareMap(): Promise<ShareMap> {
  const res = await call<unknown>('household_share_map');
  if (!res.ok) return readCache();
  const map = normalizeShareMap(res.data);
  writeCache(map);
  return map;
}

export function cachedShareMap(): ShareMap {
  return readCache();
}

/** 한 항목의 공유 상태를 바꿉니다. 둘 다 끄면 서버에서 공유가 사라집니다. */
export async function setShare(assetId: string, scope: ShareScope): Promise<Result<ShareScope>> {
  const picked = Array.isArray(scope.members)
    ? Array.from(new Set(scope.members.filter((m) => typeof m === 'string' && m.length > 0))).slice(0, MAX_HOUSEHOLD_MEMBERS)
    : [];
  const next: ShareScope = {
    asset: Boolean(scope.asset),
    fixedCost: Boolean(scope.fixedCost),
    members: picked.length ? picked : undefined,
  };
  if (!next.asset && !next.fixedCost) {
    const res = await call<{ deleted: number }>('household_unshare', { p_record_id: assetId });
    if (!res.ok) return res;
  } else {
    // ① 사람별 공유 함수(v2.1.5 서버 준비)를 먼저 시도합니다.
    const raw = await rpc<{ members: number }>('household_share_to', {
      p_record_id: assetId,
      p_asset: next.asset,
      p_fixed_cost: next.fixedCost,
      p_members: picked.length ? picked : null,
    });
    if (raw.ok) {
      next.members = picked.length ? picked : undefined;
    } else if (MISSING_FUNCTION.test(raw.raw)) {
      // ② 아직 새 SQL을 넣지 않은 계정 — 예전 함수(구성원 전원 공유)로 계속 쓸 수 있게 합니다.
      const old = await call<{ members: number }>('household_share', {
        p_record_id: assetId,
        p_asset: next.asset,
        p_fixed_cost: next.fixedCost,
      });
      if (!old.ok) return old;
      next.members = undefined;
      writeCache({ ...readCache(), [assetId]: next });
      return {
        ok: true,
        data: next,
        warning:
          '사람을 선택해서 공유하려면 서비스 준비가 필요합니다. 지금은 함께 쓰는 사람 전원에게 공유됐습니다.',
      };
    } else {
      return { ok: false, message: friendlyHouseholdError(raw.raw) };
    }
  }
  const map = { ...readCache() };
  map[assetId] = next;
  writeCache(map);
  return { ok: true, data: next };
}

/**
 * 함께 보는 사람의 '보이는 선택' 계산.
 * 공유를 둘 다 끈 상태에서는 아무도 선택되지 않은 것으로 봅니다.
 * (공유를 꺼 두고 사람 이름에 체크가 남아 있으면 "보내고 있다"고 오해하기 때문입니다)
 */
export function visibleSelection(
  scope: ShareScope | undefined,
  allMembers: string[],
): { selected: string[]; shared: boolean } {
  const shared = Boolean(scope?.asset || scope?.fixedCost);
  if (!shared) return { selected: [], shared: false };
  const picked = scope?.members && scope.members.length ? scope.members : allMembers;
  const selected = picked.filter((id) => allMembers.includes(id));
  return { selected, shared: true };
}

/**
 * 집주인이 함께 보는 사람을 내보냅니다(연결 + 공유 기록을 함께 삭제).
 * 서버가 지운 뒤에만 성공을 돌려주며, 이 기기의 공유 캐시에서도 그 사람을 삭제합니다.
 */
export async function removeHouseholdMember(memberId: string): Promise<Result<{ removed: number; unshared: number }>> {
  if (!memberId) return { ok: false, message: '삭제할 사람을 찾을 수 없습니다.' };
  const res = await call<{ removed: number; unshared: number }>('household_remove_member', { p_member: memberId });
  if (!res.ok) return res;
  forgetMemberInCache(memberId);
  return { ok: true, data: { removed: Number(res.data?.removed ?? 0), unshared: Number(res.data?.unshared ?? 0) } };
}

/** 함께 보던 사람이 스스로 나갑니다(연결 + 공유 기록 삭제). */
export async function leaveHousehold(ownerId: string): Promise<Result<{ removed: number; unshared: number }>> {
  if (!ownerId) return { ok: false, message: '나갈 집을 찾을 수 없습니다.' };
  const res = await call<{ removed: number; unshared: number }>('household_leave', { p_owner: ownerId });
  if (!res.ok) return res;
  clearShareCache();
  return { ok: true, data: { removed: Number(res.data?.removed ?? 0), unshared: Number(res.data?.unshared ?? 0) } };
}

type RawShared = {
  owner_id: string;
  owner_email: string;
  record_id: string;
  asset: boolean;
  fixed_cost: boolean;
  value: Asset | null;
  updated_at?: string;
}[];

/** 나에게 공유된 항목만 받아 옵니다(서버가 선택하여 줍니다). */
export async function loadSharedWithMe(): Promise<Result<SharedItem[]>> {
  const res = await call<RawShared>('household_shared_snapshot');
  if (!res.ok) return res;
  const rows = Array.isArray(res.data) ? res.data : [];
  return {
    ok: true,
    data: rows.map((r) => ({
      ownerId: r.owner_id,
      ownerEmail: r.owner_email,
      recordId: r.record_id,
      asset: Boolean(r.asset),
      fixedCost: Boolean(r.fixed_cost),
      value: r.value ?? null,
      updatedAt: r.updated_at,
    })),
  };
}

/** 공유받은 항목 고치기. 이름·금액·상태·메모만 보냅니다. */
export async function updateSharedAsset(
  recordId: string,
  patch: Partial<Pick<Asset, 'name' | 'purchasePrice' | 'status' | 'memo' | 'location'>>,
): Promise<Result<true>> {
  const clean: Record<string, unknown> = {};
  if (patch.name !== undefined) {
    const name = String(patch.name).trim();
    if (!name) return { ok: false, message: '이름을 비울 수 없습니다.' };
    if (name.length > 120) return { ok: false, message: '이름이 너무 깁니다.' };
    clean.name = name;
  }
  if (patch.purchasePrice !== undefined) {
    const n = Number(patch.purchasePrice);
    if (!Number.isSafeInteger(n) || n < 0) return { ok: false, message: '금액은 0 이상의 숫자로 입력해 주시길 바랍니다.' };
    clean.purchasePrice = n;
  }
  if (patch.status !== undefined) clean.status = patch.status;
  if (patch.memo !== undefined) clean.memo = String(patch.memo).slice(0, 2000);
  if (patch.location !== undefined) clean.location = String(patch.location).slice(0, 120);
  if (Object.keys(clean).length === 0) return { ok: false, message: '바꾼 내용이 없습니다.' };

  const res = await call<{ revision: number }>('household_update_shared', {
    p_record_id: recordId,
    p_patch: clean,
  });
  if (!res.ok) return res;
  return { ok: true, data: true };
}
