'use client';
// 일일 사용 비용 — "이 가격에, 이날 팔았다고 치면 하루에 얼마 쓴 셈인가"
//
// v2.1.5에서 고친 것
//   1) 아이폰에서 '회수 예상일' 칸이 다른 칸과 높이·글자 크기가 달라 어긋나 보이던 문제
//      → 두 칸을 같은 상자 규칙(.daily-cost-input)으로 맞추고, 날짜는 읽기 쉬운 한국어로 한 줄 더 보여 줍니다.
//   2) 날짜를 고를 수 있는 범위를 화면에 분명히 적었습니다(구매일 ~ 오늘).
//   3) '오늘로' 버튼으로 오늘 날짜를 한 번에 되돌릴 수 있게 했습니다.
import { useEffect } from 'react';
import { useSessionDraft } from '@/lib/sessionDraft';
import MoneyInput from '@/components/MoneyInput';
import Link from 'next/link';
import type { Asset, DisposalTransaction } from '@/lib/types';
import { computeUsageCost, costForTransaction, isSale, type UsageCostResult } from '@/lib/usageCost';
import { formatKrw, formatDate } from '@/lib/format';
import { todayString } from '@/lib/depreciation';
import { dateText, koreanDate } from '@/lib/dateText';

export function dailyWon(n: number) {
  return `${Math.abs(n).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}원`;
}

function Result({ result }: { result: UsageCostResult }) {
  if (!result.ok) return <p role="status" className="sub mt-2">{result.message}</p>;
  return (
    <>
      <p className="num mt-2 text-[24px] font-extrabold text-slate-900">
        하루 {dailyWon(result.dailyCost)}
        {result.dailyCost < 0 ? ' 이익' : ''}
      </p>
      <p className="sub mt-1">
        {result.dailyCost < 0
          ? '구매가보다 높은 가격에 판매했습니다.'
          : result.dailyCost === 0
            ? '구매가를 모두 회수했습니다.'
            : '사용 후 판매했을 때 최종적으로 남는 부담액입니다.'}
      </p>
      <dl className="mt-3">
        <div className="stmt-row">
          <dt>보유 기간</dt>
          <dd>{result.days.toLocaleString('ko-KR')}일</dd>
        </div>
        <div className="stmt-row">
          <dt>산 값 → 받은 금액</dt>
          <dd>
            {formatKrw(result.purchasePrice)} → {formatKrw(result.salePrice)}
          </dd>
        </div>
        <div className="stmt-row">
          <dt>{result.totalCost < 0 ? '차액 이익' : '매각 차액'}</dt>
          <dd>{formatKrw(Math.abs(result.totalCost))}</dd>
        </div>
        <div className="stmt-row">
          <dt>배송비·수수료 포함</dt>
          <dd>
            하루 {dailyWon(result.netDailyCost)}
            {result.netDailyCost < 0 ? ' 이익' : ''}
          </dd>
        </div>
      </dl>
      <p className="sub-2 mt-2">
        {formatDate(result.purchaseDate)} 구매 · {formatDate(result.recoveredAt)} 대금 회수
      </p>
    </>
  );
}

export default function DailyCostPanel({ asset, transactions }: { asset: Asset; transactions: DisposalTransaction[] }) {
  const actual = transactions.filter((t) => t.assetId === asset.id && isSale(t));
  const today = todayString();
  const [simulation, update] = useSessionDraft(`daily-cost:${asset.id}`, { price: '', date: today, fees: '' });
  const { price, date, fees } = simulation;
  const P = (price: string) => update((v) => ({ ...v, price }));
  const D = (date: string) => update((v) => ({ ...v, date }));
  const F = (fees: string) => update((v) => ({ ...v, fees }));

  // 예전에 임시 보관된 날짜가 오늘이나 구매일 범위를 벗어나 있으면 오늘로 되돌립니다.
  // (아이폰에서 날짜칸에 엉뚱한 날짜가 남아 보이던 문제)
  useEffect(() => {
    const tooLate = date > today;
    const tooEarly = Boolean(asset.purchaseDate && date && date < asset.purchaseDate);
    if (tooLate || tooEarly) D(today);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, today, asset.purchaseDate]);

  const hypothetical = computeUsageCost({
    purchasePrice: asset.purchasePrice,
    purchaseDate: asset.purchaseDate,
    salePrice: price.trim() ? Number(price.replaceAll(',', '')) : undefined,
    recoveredAt: date,
    sellingCosts: fees.trim() ? Number(fees.replaceAll(',', '')) : 0,
  });

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">일일 사용 비용</h3>
        <span className="chip">{actual.length ? '실제 거래' : '가정 산출'}</span>
      </div>

      {actual.length > 1 ? (
        <p className="sub mt-2">
          같은 자산의 판매 기록이 여러 개라 보유 기간이 겹칠 수 있습니다. 중복 기록이나 부분 판매를 확인해 주시길 바랍니다.
        </p>
      ) : null}

      {actual.map((t) => (
        <div key={t.id} className="mt-2">
          <Result result={costForTransaction(asset, t)} />
          {!t.recoveredAt ? (
            <Link prefetch={false} className="btn-ghost mt-2" href={`/disposals/edit/?id=${encodeURIComponent(t.disposalId)}`}>
              대금 받은 날 입력
            </Link>
          ) : null}
        </div>
      ))}

      {!actual.length ? (
        <>
          <p className="sub mt-2">얼마에, 언제 판다고 가정하면 하루에 얼마를 쓰는 셈인지 볼 수 있습니다.</p>

          <div className="daily-cost-grid mt-3">
            <label className="min-w-0">
              <span className="block text-[11.5px] font-semibold text-slate-600">예상 판매가</span>
              <MoneyInput
                ariaLabel="가정 판매가"
                className="daily-cost-input mt-1 num"
                placeholder="예: 400,000"
                value={price}
                onChange={P}
              />
            </label>
            <label className="min-w-0">
              <span className="block text-[11.5px] font-semibold text-slate-600">회수 예상일</span>
              {/* v2.1.7: 아이폰 기본 날짜칸은 글자를 상자 위쪽에 붙여 그립니다.
                  그래서 보이는 글자는 우리가 직접 가운데에 그리고, 진짜 날짜칸은 투명하게 덮어
                  누르면 달력이 열리게 했습니다. */}
              <span className="daily-cost-input daily-cost-date mt-1">
                <span className="daily-cost-date-text num">{dateText(date)}</span>
                <input
                  aria-label="회수 예상일"
                  type="date"
                  min={asset.purchaseDate ?? undefined}
                  max={today}
                  value={date}
                  onChange={(e) => D(e.target.value)}
                />
              </span>
            </label>
          </div>

          {/* 날짜칸 숫자가 흐리게 보여도 뜻이 분명하도록 한 줄로 다시 적어 줍니다 */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[11.5px] font-semibold text-slate-700">{koreanDate(date)}</span>
            {date === today ? <span className="chip">오늘</span> : null}
            {date !== today ? (
              <button
                type="button"
                onClick={() => D(today)}
                className="text-[11.5px] font-bold text-[#0C1E36] underline"
              >
                오늘로
              </button>
            ) : null}
            <span className="text-[11px] text-slate-400">
              구매일부터 오늘까지만 선택할 수 있습니다.
            </span>
          </div>

          <label className="mt-2 block">
            <span className="block text-[11.5px] font-semibold text-slate-600">예상 배송비·수수료</span>
            <MoneyInput
              ariaLabel="가정 판매 비용"
              className="daily-cost-input mt-1 num"
              placeholder="없으면 0원"
              value={fees}
              onChange={F}
            />
          </label>

          <Result result={hypothetical} />
          <p className="sub-2 mt-2">
            가정한 값은 장부에 저장하거나 실제 수익에 더하지 않습니다. 오늘까지의 보유 기간을 비교하는 참고용입니다.
          </p>
        </>
      ) : null}

      <details className="mt-3 border-t pt-2">
        <summary className="cursor-pointer text-xs">계산 기준</summary>
        <p className="sub-2 mt-2">
          기본값 = (구매가 − 실제 판매가) ÷ 구매일부터 대금 회수일까지의 일수. 비용 포함 = (구매가 + 판매 비용 − 실제
          판매가) ÷ 같은 일수.
        </p>
        <p className="sub-2 mt-1">
          실제 대여 요금이나 시장의 렌트 가격이 아닙니다. 사용하지 않은 보관 기간도 포함되며, 수리비·전기료 등 기록하지
          않은 유지비는 제외합니다. 감가상각 계산과는 별개입니다.
        </p>
      </details>
    </section>
  );
}
