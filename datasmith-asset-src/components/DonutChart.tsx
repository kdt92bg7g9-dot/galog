'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export type DonutItem = { key: string; label: string; value: number; href?: string; tip?: string };
const HUES = [210, 28, 340, 160, 48, 270, 12, 190];

/* 목록을 도넛 그래프로 보여 줍니다. 올리면(키보드는 포커스) 말풍선, 누르면 href 로 이동합니다. 새 데이터는 만들지 않습니다. */
export default function DonutChart({ items, centerTop, centerBottom, label }: { items: DonutItem[]; centerTop: string; centerBottom: string; label: string }) {
  const router = useRouter();
  const [tip, setTip] = useState<{ x: number; y: number; text: string; sub: string } | null>(null);
  const list = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const total = list.reduce((s, i) => s + i.value, 0);
  if (!total || list.length < 2) return null;
  const R = 40, C = 2 * Math.PI * R;
  let acc = 0;
  const go = (href?: string) => { if (href) router.push(href); };
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
      <div className="relative h-[168px] w-[168px] flex-none">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="group" aria-label={label}>
          <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(127,127,127,.18)" strokeWidth="16" />
          {list.map((it, i) => {
            const len = (it.value / total) * C, off = -acc; acc += len;
            const pct = Math.round((it.value / total) * 100);
            const show = (e: { clientX: number; clientY: number }) => setTip({ x: e.clientX, y: e.clientY, text: it.label, sub: `${it.tip ?? `${it.value}개`} · 전체의 ${pct}%${it.href ? ' · 눌러서 보기' : ''}` });
            return (
              <circle key={it.key} cx="50" cy="50" r={R} fill="none" stroke={`hsl(${HUES[i % HUES.length]},58%,56%)`} strokeWidth="16"
                strokeDasharray={`${Math.max(0, len - 0.8)} ${C - len + 0.8}`} strokeDashoffset={off}
                style={{ cursor: it.href ? 'pointer' : 'default', opacity: tip && tip.text !== it.label ? 0.4 : 1, transition: 'opacity .15s' }}
                role={it.href ? 'button' : undefined} tabIndex={it.href ? 0 : -1} aria-label={`${it.label} ${pct}%`}
                onMouseEnter={show} onMouseMove={show} onMouseLeave={() => setTip(null)}
                onFocus={(e) => { const r = e.currentTarget.getBoundingClientRect(); show({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); }} onBlur={() => setTip(null)}
                onClick={() => go(it.href)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(it.href); } }} />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <b className="num text-[22px] font-extrabold leading-none">{centerTop}</b>
          <span className="mt-1 text-[11px] opacity-70">{centerBottom}</span>
        </div>
      </div>
      {tip ? (
        <div role="tooltip" className="pointer-events-none fixed z-[2000] max-w-[240px] rounded-[9px] bg-[#14161a] px-[11px] py-2 text-[12.5px] leading-relaxed text-[#f4f4f1] shadow-lg"
          style={{ left: Math.min(tip.x + 14, (typeof window !== 'undefined' ? window.innerWidth : 400) - 250), top: tip.y + 18 }}>
          <b className="block text-[13px]">{tip.text}</b>{tip.sub}
        </div>
      ) : null}
    </div>
  );
}
