// =====================================================================
// 커뮤니티 (토론장) — v2.4.0
// 설정 하단의 「커뮤니티」에서 들어옵니다.
// 목적: 내가 가진 자산에 대한 조언을 다른 사람에게 받고,
//       내 목표·기록(지표·배지)을 자랑합니다.
//
// 원칙
//  1) 글에 첨부되는 숫자는 전부 저장된 기록에서 계산한 값입니다(조작 불가).
//  2) 이메일·사진·계정 정보는 보내지 않습니다. 별명과 요약 숫자, 그리고
//     첨부를 선택한 자산의 기본 정보(이름·분류·구매가 등)만 담습니다.
//  3) 서버 준비(DATASMITH_SQL_12, DATASMITH_SQL_13)가 없으면 안내 문구로 알려 줍니다.
// =====================================================================
import type { Asset, LifestyleModeKey } from './types';
import type { ModeProgress } from './modeProgress';
import { overallPct } from './modeProgress';
import { fixedCostSummary } from './fixedCost';
import { computeDepreciation, depMethodFields } from './depreciation';
import { daysSince } from './format';
import { CATEGORY_META, normalizeCategory } from './categories';
import { getSupabase } from './supabase/client';

export const NICK_MAX = 12;
export const POST_MAX = 1000;
export const REPLY_MAX = 500;

export type CommunityKpi = { label: string; value: string; sub: string };

/** 글에 함께 담기는 "자랑 카드" 한 장 분량의 요약. */
export type CommunitySnapshot = {
  modeKey: LifestyleModeKey;
  modeName: string;
  emoji: string;
  rank: string;
  rankEmoji: string;
  xp: number;
  nextRank: string | null;
  toNext: number;
  /** 전체 목표(최고 등급) 기준 달성률 0~100 */
  overall: number;
  hero: CommunityKpi;
  subs: CommunityKpi[];
  badges: { label: string; earned: boolean }[];
  assetCount: number;
  /** 월 고정비 합계(구독+대출, 월 환산) */
  fixedTotal: number;
  fixedCount: number;
};

export function buildSnapshot(progress: ModeProgress, assets: Asset[]): CommunitySnapshot {
  const fx = fixedCostSummary(assets);
  return {
    modeKey: progress.key,
    modeName: progress.name,
    emoji: progress.emoji,
    rank: progress.rank,
    rankEmoji: progress.rankEmoji,
    xp: progress.xp,
    nextRank: progress.nextRank,
    toNext: progress.toNext,
    overall: overallPct(progress),
    hero: { label: progress.hero.label, value: progress.hero.value, sub: progress.hero.sub },
    subs: progress.sub.map((k) => ({ label: k.label, value: k.value, sub: k.sub })),
    badges: progress.badges.map((b) => ({ label: b.label, earned: b.earned })),
    assetCount: assets.length,
    fixedTotal: fx.total,
    fixedCount: fx.items.length,
  };
}

/** 글에 첨부하는 자산 한 건의 기본 정보 (조언을 받기 위해). */
export type CommunityAssetCard = {
  name: string;
  category: string;
  brand: string;
  model: string;
  purchasePrice: number | null;
  purchaseDate: string;
  heldDays: number | null;
  currentValue: number | null;
  dailyCost: number | null;
  /** true면 감가(내용연수·잔존가치) 기준, false면 구매가 ÷ 보유 기간 기준 */
  dailyFromDepreciation: boolean;
};

/** 자산 기록에서 첨부 카드를 계산합니다(저장된 값만 사용). */
export function buildAssetCard(a: Asset): CommunityAssetCard {
  const base = a.purchaseDate ?? a.useStartDate ?? null;
  const d = base ? daysSince(base, new Date()) : null;
  const dep = computeDepreciation({
    purchasePrice: a.purchasePrice ?? null,
    purchaseDate: a.purchaseDate ?? null,
    usefulLifeYears: a.usefulLifeYears ?? null,
    residualValue: a.residualValue ?? 0,
    ...depMethodFields(a),
  });
  const cat = normalizeCategory(a.category) as keyof typeof CATEGORY_META;
  // 일일 사용 비용 — 사용자가 등록한 감가 정보(내용연수·잔존가치)를 기준으로 계산합니다.
  // 등록한 감가 정보가 없는 자산은 구매가를 보유 기간으로 나눈 값을 잠시 사용합니다.
  const life =
    a.usefulLifeYears !== null && a.usefulLifeYears !== undefined && Number(a.usefulLifeYears) > 0
      ? Number(a.usefulLifeYears) * 365
      : null;
  const residual = a.residualValue ?? 0;
  const price = typeof a.purchasePrice === 'number' ? a.purchasePrice : null;
  let dailyCost: number | null = null;
  let dailyFromDepreciation = false;
  if (a.depMethod === 'rate' || a.depMethod === 'manual') {
    // 정률·직접 입력 시세는 지금까지 줄어든 값을 보유 일수로 나눠 일일 비용으로 봅니다.
    if (dep.ok && dep.elapsedDays > 0) {
      dailyCost = Math.max(0, Math.round(dep.accumulatedDepreciation / dep.elapsedDays));
      dailyFromDepreciation = true;
    } else if (price !== null && d !== null && d > 0) {
      dailyCost = Math.round(price / d);
    }
  } else if (price !== null && life !== null && life > 0) {
    dailyCost = Math.max(0, Math.round((price - residual) / life));
    dailyFromDepreciation = true;
  } else if (price !== null && d !== null && d > 0) {
    dailyCost = Math.round(price / d);
  }
  return {
    name: (a.name ?? '').trim() || '자산',
    category: CATEGORY_META[cat]?.label ?? a.category,
    brand: (a.brand ?? '').trim(),
    model: (a.model ?? '').trim(),
    purchasePrice: typeof a.purchasePrice === 'number' ? a.purchasePrice : null,
    purchaseDate: a.purchaseDate ?? '',
    heldDays: d,
    currentValue: dep.ok ? dep.estimatedValue : null,
    dailyCost,
    dailyFromDepreciation,
  };
}

export type CommunityPost = {
  id: string;
  userId: string;
  nickname: string;
  body: string;
  snapshot: CommunitySnapshot;
  assetCard: CommunityAssetCard | null;
  createdAt: string;
  replyCount: number;
};

export type CommunityReply = {
  id: string;
  userId: string;
  nickname: string;
  body: string;
  createdAt: string;
};

export type CommunityResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; needsSetup?: boolean; needLogin?: boolean };

export function clampNickname(v: string): string {
  const t = v.trim().replace(/\s+/g, ' ');
  return (t.length > 0 ? t : '익명').slice(0, NICK_MAX);
}

function clampBody(v: string, max: number): string {
  return v.trim().slice(0, max);
}

function friendly(message: string | undefined | null): { message: string; needsSetup?: boolean } {
  const m = message ?? '';
  if (/relation .* does not exist|column .* does not exist|schema cache|42P01|asset_card/i.test(m)) {
    return { message: '커뮤니티 서버 준비가 아직 없습니다. 관리자에게 DATASMITH_SQL_12와 DATASMITH_SQL_13(자산 첨부·알림) 실행을 요청해 주시길 바랍니다.', needsSetup: true };
  }
  return { message: '커뮤니티를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.' };
}

/** 로그인한 사용자 id (없으면 null) */
export async function currentUserId(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user?.id ?? null;
}

type RawPost = {
  id: string;
  user_id: string;
  nickname: string;
  body: string;
  snapshot: CommunitySnapshot;
  asset_card: CommunityAssetCard | null;
  created_at: string;
};

type RawReply = {
  id: string;
  user_id: string;
  nickname: string;
  body: string;
  created_at: string;
};

/** 글 목록(최근 50건). 서버 준비가 없으면 needsSetup 안내를 돌려 줍니다. */
export async function listPosts(): Promise<CommunityResult<CommunityPost[]>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '커뮤니티는 로그인이 필요합니다.', needsSetup: true };
  const { data, error } = await sb.from('community_posts').select('*').order('created_at', { ascending: false }).limit(50);
  if (error) return { ok: false, ...friendly(error.message) };
  const rows = (data ?? []) as RawPost[];
  let counts: Record<string, number> = {};
  if (rows.length > 0) {
    const { data: reps, error: e2 } = await sb.from('community_replies').select('post_id').in('post_id', rows.map((r) => r.id));
    if (!e2 && reps) {
      counts = (reps as { post_id: string }[]).reduce<Record<string, number>>((acc, r) => {
        acc[r.post_id] = (acc[r.post_id] ?? 0) + 1;
        return acc;
      }, {});
    }
  }
  return {
    ok: true,
    data: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      nickname: r.nickname,
      body: r.body,
      snapshot: r.snapshot,
      assetCard: r.asset_card ?? null,
      createdAt: r.created_at,
      replyCount: counts[r.id] ?? 0,
    })),
  };
}

/** 글 올리기 — 나의 목표·지표 스냅샷과 (선택한) 자산 첨부 카드를 함께 저장합니다. */
export async function createPost(input: { nickname: string; body: string; snapshot: CommunitySnapshot; assetCard?: CommunityAssetCard | null }): Promise<CommunityResult<null>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '커뮤니티는 로그인이 필요합니다.', needsSetup: true };
  const body = clampBody(input.body, POST_MAX);
  if (body.length === 0) return { ok: false, message: '내용을 입력해 주시길 바랍니다.' };
  const { data, error: uErr } = await sb.auth.getUser();
  if (uErr || !data.user) return { ok: false, message: '로그인이 필요합니다.', needLogin: true };
  const row = {
    user_id: data.user.id,
    nickname: clampNickname(input.nickname),
    body,
    snapshot: input.snapshot,
    asset_card: input.assetCard ?? null,
  };
  let { error } = await sb.from('community_posts').insert(row);
  if (error && /asset_card|column .* does not exist/i.test(error.message)) {
    // 서버에 첨부 칸이 아직 없으면(DATASMITH_SQL_13 미실행) — 자산 첨부를 뺀 나머지로 올립니다.
    const fallback = { user_id: row.user_id, nickname: row.nickname, body: row.body, snapshot: row.snapshot };
    ({ error } = await sb.from('community_posts').insert(fallback));
  }
  if (error) return { ok: false, ...friendly(error.message) };
  return { ok: true, data: null };
}

/** 답글 목록 */
export async function listReplies(postId: string): Promise<CommunityResult<CommunityReply[]>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '커뮤니티는 로그인이 필요합니다.', needsSetup: true };
  const { data, error } = await sb
    .from('community_replies')
    .select('*')
    .eq('post_id', postId)
    .order('created_at', { ascending: true })
    .limit(300);
  if (error) return { ok: false, ...friendly(error.message) };
  return {
    ok: true,
    data: ((data ?? []) as RawReply[]).map((r) => ({
      id: r.id,
      userId: r.user_id,
      nickname: r.nickname,
      body: r.body,
      createdAt: r.created_at,
    })),
  };
}

/** 답글 달기 */
export async function createReply(postId: string, input: { nickname: string; body: string }): Promise<CommunityResult<null>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '커뮤니티는 로그인이 필요합니다.', needsSetup: true };
  const body = clampBody(input.body, REPLY_MAX);
  if (body.length === 0) return { ok: false, message: '내용을 입력해 주시길 바랍니다.' };
  const { data, error: uErr } = await sb.auth.getUser();
  if (uErr || !data.user) return { ok: false, message: '로그인이 필요합니다.', needLogin: true };
  const { error } = await sb.from('community_replies').insert({
    post_id: postId,
    user_id: data.user.id,
    nickname: clampNickname(input.nickname),
    body,
  });
  if (error) return { ok: false, ...friendly(error.message) };
  return { ok: true, data: null };
}

/** 내 글 삭제 (서버 규칙에서 본인 글만 허용) */
export async function deletePost(id: string): Promise<CommunityResult<null>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '커뮤니티는 로그인이 필요합니다.', needsSetup: true };
  const { error } = await sb.from('community_posts').delete().eq('id', id);
  if (error) return { ok: false, message: '내가 쓴 글만 삭제할 수 있습니다.' };
  return { ok: true, data: null };
}

/** 내 답글 삭제 */
export async function deleteReply(id: string): Promise<CommunityResult<null>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '커뮤니티는 로그인이 필요합니다.', needsSetup: true };
  const { error } = await sb.from('community_replies').delete().eq('id', id);
  if (error) return { ok: false, message: '내가 쓴 답글만 삭제할 수 있습니다.' };
  return { ok: true, data: null };
}

// ---------------------------------------------------------------- 알림 (토론장)
export type CommunityNotification = {
  id: string;
  postId: string | null;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
};

type RawNotification = {
  id: string;
  post_id: string | null;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
};

/** 토론장 알림 목록 (최근 30건). 서버 준비가 없으면 ok:false. */
export async function listNotifications(): Promise<CommunityResult<CommunityNotification[]>> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: '커뮤니티는 로그인이 필요합니다.', needsSetup: true };
  const { data, error } = await sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(30);
  if (error) return { ok: false, message: error.message, needsSetup: /does not exist|schema cache|42P01/i.test(error.message ?? '') };
  return {
    ok: true,
    data: ((data ?? []) as RawNotification[]).map((r) => ({
      id: r.id,
      postId: r.post_id,
      title: r.title,
      body: r.body,
      read: r.read,
      createdAt: r.created_at,
    })),
  };
}

/** 토론장 알림을 모두 읽음으로 표시합니다. */
export async function markAllNotificationsRead(): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { error } = await sb.from('notifications').update({ read: true }).eq('read', false);
  return !error;
}

/** 알림 하나를 읽음으로 표시합니다. */
export async function markNotificationRead(id: string): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { error } = await sb.from('notifications').update({ read: true }).eq('id', id);
  return !error;
}

/** 화면에 보여 줄 시각 (YYYY. M. D. HH:MM) */
export function timeText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
