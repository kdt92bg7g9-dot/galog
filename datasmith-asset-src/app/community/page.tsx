'use client';

// 커뮤니티 (토론장) — v2.5.0
// 설정 하단에서 들어옵니다. 글을 올리면
//  ① 나의 목표: 모드 · 등급 · 점수 · 전체 목표 달성률
//  ② 자산 지표: 홈의 대표 지표(회수한 가치 등), 일일 사용 비용, 1년 이상 사용, 배지
//  ③ 월 고정비 합계와 자산 개수
// 가 자동으로 함께 담깁니다. 조언을 받고 싶은 자산 하나를 직접 첨부할 수도 있습니다.
// 새 글이 올라오면 모든 사용자의 알림함에 표시됩니다.

import { confirmTwice } from '@/lib/confirmTwice';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import type { ModeProgress } from '@/lib/modeProgress';
import { computeModeProgress } from '@/lib/modeProgress';
import { loadAssets, loadDisposals, loadMarketSamples, loadPrefs, loadTransactions } from '@/lib/storage';
import { formatKrw } from '@/lib/format';
import {
  buildAssetCard,
  buildSnapshot,
  createPost,
  createReply,
  currentUserId,
  deletePost,
  deleteReply,
  listPosts,
  listReplies,
  NICK_MAX,
  POST_MAX,
  REPLY_MAX,
  timeText,
  type CommunityAssetCard,
  type CommunityPost,
  type CommunityReply,
  type CommunitySnapshot,
} from '@/lib/community';

export default function CommunityPage() {
  const [posts, setPosts] = useState<CommunityPost[] | null>(null);
  const [error, setError] = useState<{ message: string; needsSetup?: boolean } | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [nickname, setNickname] = useState('');
  const [body, setBody] = useState('');
  const [assetId, setAssetId] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [thread, setThread] = useState<CommunityPost | null>(null);
  const [replies, setReplies] = useState<CommunityReply[] | null>(null);
  const [replyBody, setReplyBody] = useState('');
  // 나의 목표·지표(글에 함께 담깁니다)
  const [progress, setProgress] = useState<ModeProgress | null>(null);
  const [snapshot, setSnapshot] = useState<CommunitySnapshot | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);

  async function refresh() {
    const res = await listPosts();
    if (res.ok) {
      setPosts(res.data);
      setError(null);
    } else {
      setError({ message: res.message, needsSetup: res.needsSetup });
    }
  }

  useEffect(() => {
    void (async () => {
      const uid = await currentUserId();
      setMe(uid);
      const saved = loadAssets();
      setAssets(saved);
      const prefs = loadPrefs();
      const p = computeModeProgress(prefs.primaryMode, {
        assets: saved,
        disposals: loadDisposals(),
        tx: loadTransactions(),
        market: loadMarketSamples(),
      });
      setProgress(p);
      setSnapshot(buildSnapshot(p, saved));
      // 별명 기본값 = 이메일 앞부분 (서버에 이메일은 저장하지 않습니다)
      const { getSupabase } = await import('@/lib/supabase/client');
      const sb = getSupabase();
      const { data } = sb ? await sb.auth.getUser() : { data: null };
      setNickname((data?.user?.email ?? '').split('@')[0].slice(0, NICK_MAX));
      await refresh();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function openThread(post: CommunityPost) {
    setThread(post);
    setReplies(null);
    const res = await listReplies(post.id);
    setReplies(res.ok ? res.data : []);
    if (!res.ok) setNote(res.message);
  }

  async function submitPost() {
    if (!snapshot) return;
    setBusy(true);
    setNote('');
    const picked = assets.find((a) => a.id === assetId) ?? null;
    const res = await createPost({ nickname, body, snapshot, assetCard: picked ? buildAssetCard(picked) : null });
    setBusy(false);
    if (!res.ok) {
      setNote(res.message);
      return;
    }
    setBody('');
    setAssetId('');
    setNote('글을 올렸습니다.');
    window.dispatchEvent(new Event('assetly-community-change'));
    await refresh();
  }

  async function submitReply() {
    if (!thread) return;
    setBusy(true);
    setNote('');
    const res = await createReply(thread.id, { nickname, body: replyBody });
    setBusy(false);
    if (!res.ok) {
      setNote(res.message);
      return;
    }
    setReplyBody('');
    const list = await listReplies(thread.id);
    if (list.ok) setReplies(list.data);
    await refresh();
  }

  async function removePost(post: CommunityPost) {
    if (!confirmTwice('이 글과 답글 전체')) return;
    const res = await deletePost(post.id);
    if (!res.ok) {
      setNote(res.message);
      return;
    }
    setThread(null);
    await refresh();
  }

  async function removeReply(reply: CommunityReply) {
    if (!confirmTwice('이 답글')) return;
    const res = await deleteReply(reply.id);
    if (!res.ok) {
      setNote(res.message);
      return;
    }
    if (thread) {
      const list = await listReplies(thread.id);
      if (list.ok) setReplies(list.data);
    }
    await refresh();
  }

  const pickedAsset = assets.find((a) => a.id === assetId) ?? null;
  const assetCardPreview = pickedAsset ? buildAssetCard(pickedAsset) : null;

  return (
    <main className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">커뮤니티</h2>
        <Link prefetch={false} href="/settings/" className="text-[11px] font-bold text-[#0C1E36]">
          설정으로
        </Link>
      </div>
      <p className="sub">
        자산에 대한 조언을 주고받고, 나의 목표와 기록을 공유하는 토론장입니다. 글에는 요약 지표가 담기며, 조언을 받고 싶은 자산 하나를 직접 첨부할 수 있습니다.
      </p>

      {error ? (
        <section className="card card-pad">
          <p className="text-[12.5px] font-semibold leading-5 text-slate-700">{error.message}</p>
        </section>
      ) : null}

      {/* ── 글 올리기 ── */}
      {progress && snapshot ? (
        <section className="card card-pad">
          <h3 className="h-sec">글 올리기</h3>
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value.slice(0, NICK_MAX))}
            placeholder="별명"
            aria-label="별명"
            className="mt-2 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13px]"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value.slice(0, POST_MAX))}
            placeholder="예: 일일 사용 비용을 더 낮추려면 무엇부터 바꾸면 좋겠습니까?"
            rows={3}
            aria-label="글 내용"
            className="mt-2 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13px]"
          />
          <p className="mt-1 text-[10.5px] text-slate-400">{body.length}/{POST_MAX}자</p>

          <label className="mt-2 block">
            <span className="text-[11px] font-bold text-slate-600">조언을 받고 싶은 자산 첨부 (선택)</span>
            <select
              value={assetId}
              onChange={(e) => setAssetId(e.target.value)}
              aria-label="첨부할 자산"
              className="mt-1 w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13px]"
            >
              <option value="">첨부하지 않습니다</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          {assetCardPreview ? (
            <div className="mt-2">
              <AssetCardView c={assetCardPreview} />
            </div>
          ) : null}

          {/* 내 글에 함께 담길 기록 카드 미리보기 */}
          <div className="mt-2 rounded-[10px] border border-slate-200 bg-slate-50 px-3 py-2.5">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">이 기록이 글에 함께 담깁니다</p>
            <SnapshotCard s={snapshot} />
          </div>

          <button type="button" onClick={() => void submitPost()} disabled={busy} className="btn-primary mt-3 w-full">
            {busy ? '보내는 중…' : '글 올리기'}
          </button>
        </section>
      ) : null}

      {note ? (
        <p role="status" className="rounded-[8px] border border-slate-200 bg-slate-50 px-3 py-2 text-[11.5px] text-slate-700">
          {note}
        </p>
      ) : null}

      {/* ── 글 목록 / 답글 화면 ── */}
      {thread ? (
        <section className="space-y-2">
          <button type="button" onClick={() => setThread(null)} className="text-[11.5px] font-bold text-[#0C1E36]">
            ‹ 목록으로
          </button>
          <PostCard post={thread} me={me} onOpen={() => {}} onDelete={() => void removePost(thread)} />
          <h3 className="h-sec pt-1">답글 {replies ? replies.length : '…'}</h3>
          {replies && replies.length === 0 ? <p className="sub">아직 답글이 없습니다. 첫 조언을 남겨 보시길 바랍니다.</p> : null}
          {replies?.map((r) => (
            <div key={r.id} className="card px-3 py-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11.5px] font-extrabold text-slate-800">{r.nickname}</span>
                <span className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">{timeText(r.createdAt)}</span>
                  {r.userId === me ? (
                    <button type="button" onClick={() => void removeReply(r)} className="text-[11px] font-bold text-red-600">
                      삭제
                    </button>
                  ) : null}
                </span>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-5 text-slate-700">{r.body}</p>
            </div>
          ))}
          <div className="card card-pad">
            <textarea
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value.slice(0, REPLY_MAX))}
              rows={2}
              placeholder="조언을 남겨 주시길 바랍니다"
              aria-label="답글 내용"
              className="w-full rounded-[9px] border border-slate-300 bg-white px-3 py-2.5 text-[13px]"
            />
            <p className="mt-1 text-[10.5px] text-slate-400">{replyBody.length}/{REPLY_MAX}자</p>
            <button type="button" onClick={() => void submitReply()} disabled={busy} className="btn-primary mt-2 w-full">
              답글 달기
            </button>
          </div>
        </section>
      ) : (
        <section className="space-y-2">
          {posts === null && !error ? <p className="sub">불러오는 중입니다.</p> : null}
          {posts !== null && posts.length === 0 ? (
            <p className="card px-4 py-6 text-center text-[12.5px] leading-5 text-slate-500">
              아직 글이 없습니다. 첫 글로 나의 기록을 소개해 보시길 바랍니다.
            </p>
          ) : null}
          {posts?.map((post) => (
            <PostCard key={post.id} post={post} me={me} onOpen={() => void openThread(post)} onDelete={() => void removePost(post)} />
          ))}
        </section>
      )}
    </main>
  );
}

/** 나의 목표 + 자랑 카드 (글 목록·미리보기 공용) */
function SnapshotCard({ s }: { s: CommunitySnapshot }) {
  return (
    <div className="mt-1.5 rounded-[12px] bg-[#0C1E36] px-3.5 py-3 text-white">
      {/* 나의 목표 */}
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-extrabold">
          {s.emoji} {s.modeName} · {s.rankEmoji} {s.rank}
        </span>
        <span className="num text-[11px] font-bold text-slate-300">{s.xp.toLocaleString('ko-KR')}점</span>
      </div>
      <p className="mt-0.5 text-[11px] text-slate-300">
        {s.nextRank ? `다음 등급 «${s.nextRank}»까지 ${s.toNext}점` : '최고 등급 달성'}
      </p>
      <div className="mt-1.5 flex items-center gap-2">
        <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-white/80" style={{ width: `${Math.max(2, Math.min(100, s.overall))}%` }} />
        </div>
        <span className="num shrink-0 text-[11px] font-bold text-slate-300">전체 목표 {s.overall}%</span>
      </div>

      {/* 대표 지표 */}
      <div className="mt-3 border-t border-white/15 pt-2.5">
        <p className="text-[11px] font-semibold text-slate-300">{s.hero.label}</p>
        <p className="num mt-0.5 text-[19px] font-extrabold leading-none tracking-[-0.03em]">{s.hero.value}</p>
        <p className="mt-0.5 text-[11px] text-slate-300">{s.hero.sub}</p>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-2">
        {s.subs.map((k) => (
          <div key={k.label}>
            <p className="text-[11px] font-semibold text-slate-300">{k.label}</p>
            <p className="num text-[13px] font-bold">{k.value}</p>
            <p className="text-[9.5px] text-slate-400">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* 배지 */}
      <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/15 pt-2.5">
        {s.badges.map((b) => (
          <span
            key={b.label}
            className={`rounded-full px-2 py-[3px] text-[9.5px] font-bold ${
              b.earned ? 'bg-white text-[#0C1E36]' : 'border border-white/25 text-slate-400'
            }`}
          >
            {b.earned ? '★' : '☆'} {b.label}
          </span>
        ))}
      </div>

      {/* 규모 */}
      <p className="mt-2.5 text-[11px] text-slate-300">
        보유 자산 {s.assetCount}개 · 월 고정비 {formatKrw(s.fixedTotal)} ({s.fixedCount}건)
      </p>
    </div>
  );
}

function PostCard({
  post,
  me,
  onOpen,
  onDelete,
}: {
  post: CommunityPost;
  me: string | null;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="card card-pad">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11.5px] font-extrabold text-slate-800">{post.nickname}</span>
        <span className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400">{timeText(post.createdAt)}</span>
          {post.userId === me ? (
            <button type="button" onClick={onDelete} className="text-[11px] font-bold text-red-600">
              삭제
            </button>
          ) : null}
        </span>
      </div>
      <div className="mt-1.5">
        <SnapshotCard s={post.snapshot} />
      </div>
      {post.assetCard ? <AssetCardView c={post.assetCard} /> : null}
      {post.body ? <p className="mt-2 whitespace-pre-wrap text-[12.5px] leading-5 text-slate-700">{post.body}</p> : null}
      <button type="button" onClick={onOpen} className="mt-2 text-[11.5px] font-bold text-[#0C1E36]">
        답글 {post.replyCount}건 보기 ›
      </button>
    </div>
  );
}

/** 첨부한 자산 한 건의 기본 정보 (조언용) */
function AssetCardView({ c }: { c: CommunityAssetCard }) {
  return (
    <div className="mt-2 rounded-[10px] border border-[#0C1E36]/15 bg-[#F4F6F9] px-3 py-2.5">
      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">조언을 받고 싶은 자산</p>
      <p className="mt-0.5 text-[13.5px] font-extrabold text-[#0C1E36]">{c.name}</p>
      <p className="text-[10.5px] leading-4 text-slate-500">
        {c.category}
        {c.brand ? ` · ${c.brand}` : ''}
        {c.model ? ` · ${c.model}` : ''}
      </p>
      <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">
        <div>
          <p className="text-[9.5px] font-semibold text-slate-400">구매가</p>
          <p className="num text-[12px] font-bold text-slate-800">{c.purchasePrice === null ? '-' : formatKrw(c.purchasePrice)}</p>
        </div>
        <div>
          <p className="text-[9.5px] font-semibold text-slate-400">현재 가치 (추정)</p>
          <p className="num text-[12px] font-bold text-slate-800">{c.currentValue === null ? '-' : formatKrw(c.currentValue)}</p>
        </div>
        <div>
          <p className="text-[9.5px] font-semibold text-slate-400">보유 기간</p>
          <p className="num text-[12px] font-bold text-slate-800">{c.heldDays === null ? '-' : `${c.heldDays.toLocaleString('ko-KR')}일`}</p>
        </div>
        <div>
          <p className="text-[9.5px] font-semibold text-slate-400">일일 사용 비용</p>
          <p className="num text-[12px] font-bold text-slate-800">{c.dailyCost === null ? '-' : formatKrw(c.dailyCost)}</p>
        </div>
      </div>
      <p className="mt-1.5 text-[9.5px] leading-4 text-slate-400">
        {c.dailyFromDepreciation
          ? '일일 사용 비용은 등록하신 감가 기준(내용연수·잔존가치)으로 계산됐습니다.'
          : '감가 정보(내용연수)가 없어 구매가 ÷ 보유 기간으로 계산됐습니다.'}
      </p>
    </div>
  );
}
