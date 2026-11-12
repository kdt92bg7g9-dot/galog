'use client';

// 목표 모드 진행 카드
// 예전에는 어느 모드를 골라도 "Lv.3 · 다음까지 40 XP" 하나만 보였습니다.
// 이제는 모드마다 ① 등급 ② 가장 크게 보는 숫자 ③ 점수를 준 행동 ④ 배지 ⑤ 오늘의 할 일
// 이 전부 다르게 보입니다. 계산은 lib/modeProgress.ts 에서 저장된 기록만으로 합니다.

import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ModeProgress } from '@/lib/modeProgress';

/**
 * 지표를 감싸는 부품. metricKey 가 있으면 눌러서 상세 목록으로 갑니다.
 * 없으면 그냥 상자로 남습니다(누를 수 없는 곳에 링크를 만들지 않음).
 */
function MetricLink({
  metricKey,
  className,
  children,
}: {
  metricKey?: string;
  className: string;
  children: ReactNode;
}) {
  if (!metricKey) return <div className={className}>{children}</div>;
  return (
    <Link prefetch={false}
      href={`/metrics/?key=${encodeURIComponent(metricKey)}`}
      className={`${className} transition-colors active:bg-slate-100`}
      aria-label="상세 목록 보기"
    >
      {children}
    </Link>
  );
}

export default function ModeProgressPanel({ progress }: { progress: ModeProgress }) {
  const toneClass =
    progress.hero.tone === 'good'
      ? 'text-green-700'
      : progress.hero.tone === 'bad'
        ? 'text-red-600'
        : 'text-slate-900';

  return (
    <section className="card card-pad">
      {/* 머리: 모드 · 등급 · 진행률 */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="h-cap">나의 목표</div>
          <div className="mt-1 flex items-center gap-1.5">
            <span aria-hidden className="text-[13px] leading-none">
              {progress.emoji}
            </span>
            <span className="truncate text-[13px] font-extrabold tracking-[-0.01em] text-slate-900">
              {progress.name.split(' · ')[0]}
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="h-cap">등급</div>
          <div className="mt-1 text-[12.5px] font-extrabold text-[#0C1E36]">
            <span aria-hidden className="mr-1 text-[10px] text-slate-400">
              {progress.rankEmoji}
            </span>
            {progress.rank}
          </div>
        </div>
      </div>

      {/* 진행 막대 */}
      <div className="mt-2.5">
        <div className="h-[6px] w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-[#0C1E36] transition-[width] duration-500"
            style={{ width: `${progress.percent}%` }}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            aria-label="다음 등급까지"
          />
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="sub-2 num">
            {progress.xp.toLocaleString('ko-KR')}점
            {progress.nextRank ? ` · 다음 등급 «${progress.nextRank}»까지 ${progress.toNext}점` : ' · 최고 등급'}
          </span>
          <span className="num text-[10px] font-semibold text-slate-400">{progress.percent}%</span>
        </div>
      </div>

      {/* 이 모드에서 가장 크게 보는 숫자 — 누르면 상세 목록 */}
      <MetricLink metricKey={progress.hero.metricKey} className="mt-3 block rounded-[10px] bg-slate-50 px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500">{progress.hero.label}</div>
            <div className={`num mt-0.5 text-[22px] font-extrabold leading-none tracking-[-0.02em] ${toneClass}`}>
              {progress.hero.value}
            </div>
            <p className="mt-1.5 break-keep text-[11.5px] leading-4 text-slate-600">{progress.hero.sub}</p>
          </div>
          {progress.hero.metricKey ? (
            <span aria-hidden className="mt-0.5 shrink-0 text-[12px] font-bold text-slate-400">자세히 ›</span>
          ) : null}
        </div>
      </MetricLink>

      {/* 보조 지표 2개 — 각각 누르면 상세 목록 */}
      <div className="mt-2 grid grid-cols-2 gap-2">
        {progress.sub.map((s) => (
          <MetricLink
            key={s.label}
            metricKey={s.metricKey}
            className="rounded-[9px] border border-slate-200 px-2.5 py-2"
          >
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0 text-[11px] font-semibold text-slate-500">{s.label}</div>
              {s.metricKey ? (
                <span aria-hidden className="shrink-0 text-[10px] font-bold text-slate-300">›</span>
              ) : null}
            </div>
            <div
              className={`num mt-0.5 text-[15px] font-extrabold leading-none ${
                s.tone === 'good' ? 'text-green-700' : s.tone === 'bad' ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {s.value}
            </div>
            <div className="mt-1 break-keep text-[10px] leading-3 text-slate-400">{s.sub}</div>
          </MetricLink>
        ))}
      </div>

      {/* 배지 */}
      <div className="mt-3 flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-500">배지</span>
        <span className="num text-[10px] font-medium text-slate-400">
          {progress.badges.filter((b) => b.earned).length}/{progress.badges.length}
        </span>
      </div>
      <ul className="mt-1.5 grid grid-cols-3 gap-1.5">
        {progress.badges.map((b) => (
          <li
            key={b.key}
            title={b.detail}
            className={`flex min-h-[46px] flex-col items-center justify-center rounded-[9px] border px-1 text-center ${
              b.earned ? 'border-[#0C1E36] bg-[#0C1E36] text-white' : 'border-dashed border-slate-300 bg-white text-slate-400'
            }`}
          >
            <span aria-hidden className="text-[11px] leading-none">
              {b.earned ? '★' : '☆'}
            </span>
            <span className={`mt-0.5 text-[10px] font-bold leading-3 ${b.earned ? 'text-white' : 'text-slate-400'}`}>
              {b.label}
            </span>
          </li>
        ))}
      </ul>

      {/* 오늘의 할 일 */}
      <div className="mt-3 text-[11px] font-semibold text-slate-500">오늘의 할 일</div>
      <ul className="mt-1">
        {progress.quests.map((q) => (
          <li key={q.key} className="border-t border-slate-100 first:border-0">
            <Link prefetch={false} href={q.href} className="flex min-h-[40px] items-center justify-between gap-2 py-1.5">
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  aria-hidden
                  className={`flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-[4px] text-[10px] font-bold ${
                    q.done ? 'bg-[#0C1E36] text-white' : 'border border-slate-300 text-transparent'
                  }`}
                >
                  ✓
                </span>
                <span className="min-w-0">
                  <span
                    className={`block truncate text-[12px] font-bold ${
                      q.done ? 'text-slate-400 line-through' : 'text-slate-800'
                    }`}
                  >
                    {q.label}
                  </span>
                  <span className="block truncate text-[10px] leading-3 text-slate-400">{q.detail}</span>
                </span>
              </span>
              <span aria-hidden className="shrink-0 text-[12px] text-slate-300">
                ›
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {/* 점수 기준 */}
      <p className="mt-2 rounded-[8px] bg-slate-50 px-2.5 py-2 text-[11px] leading-4 text-slate-500">
        <strong className="font-bold text-slate-700">점수 기준</strong> · {progress.earnLine}
      </p>
      {progress.contributions.length > 0 ? (
        <ul className="mt-1.5">
          {progress.contributions.map((c) => (
            <li key={c.key} className="flex items-baseline justify-between border-t border-slate-100 py-[5px]">
              <span className="text-[11px] text-slate-600">
                {c.label} <span className="num text-slate-400">{c.count}건</span>
              </span>
              <span className="num text-[11px] font-bold text-slate-800">+{c.xp}점</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="sub-2 mt-1.5">아직 점수를 준 활동이 없습니다. 위의 오늘의 할 일부터 해 보시길 바랍니다.</p>
      )}

      <p className="sub-2 mt-1.5">
        점수는 저장된 기록에서 다시 계산합니다. 조작할 수 없고, 기기를 바꿔도 같은 값이 나옵니다.
      </p>
      <p className="sub-2 mt-1">
        위의 숫자를 누르면 그 숫자가 무엇인지, 어떤 자산이 들어 있는지 볼 수 있습니다.
      </p>
    </section>
  );
}
