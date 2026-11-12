'use client';

// 가치 추정 요약 — "한눈에 읽히게" 다시 만든 화면
// 원칙
//  1) 가장 중요한 숫자(지금 추정 가치)를 최상단에 크게 둡니다.
//  2) 숫자 4개를 나열하지 않고, 문장 한 줄로 뜻을 먼저 말합니다.
//  3) 앞으로의 변화는 막대(비율)로 보여 줍니다.
//  4) 계산 근거는 접어 두고, 궁금할 때만 펼칩니다.
import { useEffect, useState } from 'react';
import type { Asset } from '@/lib/types';
import { computeDepreciation, todayString, depMethodFields } from '@/lib/depreciation';
import { formatKrw } from '@/lib/format';

type Milestone = { label: string; value: number; ratio: number };

function addMonths(dateStr: string, months: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1 + months, d));
  return base.toISOString().slice(0, 10);
}

export default function ValueSummary({ asset }: { asset: Asset }) {
  const [asOf, setAsOf] = useState(todayString());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setAsOf(todayString());
  }, []);

  const input = {
    purchasePrice: asset.purchasePrice ?? null,
    purchaseDate: asset.purchaseDate ?? null,
    usefulLifeYears: asset.usefulLifeYears ?? null,
    residualValue: asset.residualValue ?? 0,
    ...depMethodFields(asset),
  };

  const result = computeDepreciation({ ...input, asOf });

  if (!result.ok) {
    return (
      <section className="card card-pad">
        <h3 className="h-sec">현재 가치</h3>
        <div className="mt-2 rounded-[9px] bg-slate-50 px-3 py-3">
          <p className="text-[12.5px] font-semibold leading-5 text-slate-700">{result.message}</p>
          <p className="sub-2 mt-1.5 leading-4">구매가 · 구매일 · 내용연수를 입력하면 감가상각까지 계산해 드립니다.</p>
        </div>
        <a
          href={`/assets/edit/?id=${encodeURIComponent(asset.id)}`}
          className="btn-ghost mt-2.5 w-full"
        >
          값 입력하러 가기
        </a>
      </section>
    );
  }

  const percent = result.purchasePrice > 0 ? Math.round((result.estimatedValue / result.purchasePrice) * 100) : 0;

  // 앞으로의 변화 (6개월 · 1년 · 2년)
  const points: { months: number; label: string }[] = [
    { months: 6, label: '6개월 후' },
    { months: 12, label: '1년 후' },
    { months: 24, label: '2년 후' },
  ];
  const milestones: Milestone[] = points.map((p) => {
    const r = computeDepreciation({ ...input, asOf: addMonths(result.asOf, p.months) });
    const value = r.ok ? r.estimatedValue : result.estimatedValue;
    return {
      label: p.label,
      value,
      ratio: result.estimatedValue > 0 ? value / result.estimatedValue : 0,
    };
  });

  const dropPerDay = Math.round(result.dailyDepreciation);

  return (
    <section className="card card-pad">
      <div className="flex items-center justify-between">
        <h3 className="h-sec">현재 가치</h3>
        <input
          type="date"
          value={asOf}
          onChange={(e) => setAsOf(e.target.value)}
          aria-label="계산 기준일"
          className="num rounded-[7px] border border-slate-300 px-2 py-1 text-[11px] text-slate-600"
        />
      </div>

      {/* 1. 가장 중요한 숫자 */}
      <div className="mt-2.5">
        <div className="text-[11.5px] font-semibold text-slate-500">사용기간 기준 현재 가치</div>
        <div className="num mt-0.5 text-[24px] font-extrabold leading-none tracking-[-0.03em] text-slate-900">
          {formatKrw(result.estimatedValue)}
        </div>

        {/* 추정 가격 바로 밑에 감가상각을 붙여 둡니다 — 두 숫자를 따로 찾아보지 않아도 되게 */}
        <dl className="mt-2 rounded-[9px] border border-slate-200 px-3 py-2">
          <Reason label="누적 감가상각" value={formatKrw(result.accumulatedDepreciation)} />
          <Reason label="1일 감가액" value={formatKrw(result.dailyDepreciation)} />
        </dl>

        <div className="sub-2 mt-1.5 leading-4">
          산 값 {formatKrw(result.purchasePrice)}의 {percent}% · {result.elapsedDays.toLocaleString('ko-KR')}일 지남
        </div>
      </div>

      {/* 2. 문장 한 줄 — 숫자 4개 대신 */}
      <p className="mt-3 rounded-[9px] bg-slate-50 px-3 py-2.5 text-[12px] leading-5 text-slate-700">
        {result.method === 'manual_market' ? (
          <>
            <strong className="num">{result.marketValueAt}</strong>에 내가 적은 시세입니다. 이후 시세 변화는 반영되지
            않습니다. 시세가 바뀌면 수정 화면에서 다시 적어 주시길 바랍니다.
          </>
        ) : dropPerDay > 0 ? (
          <>
            하루에 <strong className="num">{formatKrw(dropPerDay)}</strong>씩, 1년에{' '}
            <strong className="num">{formatKrw(result.annualDepreciation)}</strong>씩 값이 줄어든다고 보고
            계산했습니다.
          </>
        ) : (
          <>지금은 값이 줄지 않는 것으로 계산됐습니다.</>
        )}
      </p>

      {/* 3. 앞으로의 변화 — 막대 (직접 입력 시세는 앞날을 예측하지 않아 보여 주지 않습니다) */}
      {result.method !== 'manual_market' ? (
      <div className="mt-3">
        <div className="h-cap">같은 기준으로 계산하면</div>
        <ul className="mt-1.5 space-y-1.5">
          {milestones.map((m) => (
            <li key={m.label} className="flex items-center gap-2">
              <span className="w-[52px] shrink-0 text-[11px] font-semibold text-slate-500">{m.label}</span>
              <span className="relative h-[18px] flex-1 overflow-hidden rounded-[4px] bg-slate-100">
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 rounded-[4px] bg-blue-700/25"
                  style={{ width: `${Math.max(4, Math.min(100, Math.round(m.ratio * 100)))}%` }}
                />
              </span>
              <span className="num w-[82px] shrink-0 text-right text-[11.5px] font-bold text-slate-800">
                {formatKrw(m.value)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      ) : null}

      {/* 4. 계산 근거 — 접어 둠 */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="mt-3 flex w-full items-center justify-between border-t border-slate-200 pt-2.5 text-left"
      >
        <span className="text-[11.5px] font-bold text-slate-600">계산 근거</span>
        <span className="text-[11px] font-bold text-blue-600">{open ? '접기' : '보기'}</span>
      </button>

      {open ? (
        <dl className="mt-1.5">
          <Reason label="1년에 줄어드는 값" value={formatKrw(result.annualDepreciation)} />
          <Reason label="1일 감가액" value={formatKrw(result.dailyDepreciation)} />
          {result.method === 'declining_balance' ? (
            <>
              <Reason label="계산 방식" value={`정률 · 연 ${result.depRate}%`} />
              <Reason label="더 줄지 않는 값" value={formatKrw(result.residualValue)} />
            </>
          ) : result.method === 'manual_market' ? (
            <>
              <Reason label="계산 방식" value="직접 입력 시세" />
              <Reason label="시세 입력일" value={result.marketValueAt ?? '-'} />
            </>
          ) : (
            <>
              <Reason label="몇 년 쓴다고 봤나" value={`${result.usefulLifeYears}년`} />
              <Reason label="수명이 끝나도 남는 값" value={formatKrw(result.residualValue)} />
            </>
          )}
        </dl>
      ) : null}

      {result.clampedToResidual ? (
        <p className="sub mt-2 rounded-[8px] bg-amber-50 px-2.5 py-2 text-amber-800">
          {result.method === 'declining_balance' ? '남는 값 아래로는 줄지 않아 거기서 멈췄습니다.' : '내용연수를 지나 남는 값에서 멈췄습니다.'}
        </p>
      ) : null}
      {result.clampedToPurchaseDate ? (
        <p className="sub mt-2 rounded-[8px] bg-amber-50 px-2.5 py-2 text-amber-800">
          기준일이 구매일보다 빨라 0일로 두었습니다.
        </p>
      ) : null}

      <p className="sub-2 mt-2.5 leading-4">
        참고용 추정입니다. 회계·세무상 감가상각도, 실제 중고 판매가도 아닙니다.
      </p>
    </section>
  );
}

function Reason({ label, value }: { label: string; value: string }) {
  return (
    <div className="stmt-row">
      <dt className="stmt-label">{label}</dt>
      <dd className="stmt-value num text-slate-800">{value}</dd>
    </div>
  );
}
