'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { CATEGORY_META, STATUS_META, NON_DEPRECIATING_CATEGORIES } from '@/lib/categories';
import { computeDepreciation, depMethodFields } from '@/lib/depreciation';
import { formatKrw } from '@/lib/format';
import { billingLabel, loanPlan, monthlyAmountForCycle } from '@/lib/fixedCost';
import type { ShareScope } from '@/lib/household';
import ShareBadge from '@/components/ShareBadge';
import { isDoneStatus, toneForCard } from '@/lib/assetOrder';
import { isFavorite } from '@/lib/favorite';
import { toggleFavorite } from '@/lib/storage';

export default function AssetCard({ asset, shareScope }: { asset: Asset; shareScope?: ShareScope }) {
  // 함께 보는 항목은 '공동', 나만 보는 항목은 '개인' 이름표를 답니다.
  // (공유 설정이 아직 없는 항목도 '개인'으로 표시 — 이름표가 있을 때와 없을 때가 섞이지 않게)
  const cat = CATEGORY_META[asset.category] ?? CATEGORY_META.other;
  const status = STATUS_META[asset.status] ?? STATUS_META.other;
  // 판매·기부·폐기처럼 이미 끝난 항목은 연한 회색으로 낮춰서 지금 쓰는 것과 구분합니다.
  const done = isDoneStatus(asset.status);
  const tone = toneForCard(done);
  // 즐겨찾기 — 카드에서 바로 켜고 끕니다. 저장된 기록이 바뀌면 목록이 다시 그려집니다.
  const [fav, setFav] = useState<boolean>(isFavorite(asset));

  const dep = computeDepreciation({
    purchasePrice: asset.purchasePrice ?? null,
    purchaseDate: asset.purchaseDate ?? null,
    usefulLifeYears: asset.usefulLifeYears ?? null,
    residualValue: asset.residualValue ?? 0,
    ...depMethodFields(asset),
  });

  const meta = [
    cat.label,
    asset.brand,
    asset.model,
    // 반복 구매로 여러 번 산 물건은 교체 횟수를 함께 적습니다.
    Number.isFinite(asset.repeatIndex) && Number(asset.repeatIndex) >= 2
      ? `교체 ${Number(asset.repeatIndex) - 1}회`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  // 감가상각이 의미 없는 항목(구독·대출·현금)은 그 성격에 맞는 숫자를 보여 줍니다.
  let rightTop = formatKrw(asset.purchasePrice);
  let rightBottom = dep.ok ? `현재 가치 ${formatKrw(dep.estimatedValue)}` : '현재 가치 계산 불가';
  // 구매가에서 지금 가치를 뺀 값 — 카드 오른쪽 하단에 함께 적습니다.
  let depLine = dep.ok && dep.accumulatedDepreciation > 0 ? `누적 감가상각 ${formatKrw(dep.accumulatedDepreciation)}` : '';
  if (asset.category === 'fixedcost' || asset.category === 'subscription') {
    const monthly = monthlyAmountForCycle(Number(asset.purchasePrice ?? 0), asset.billingCycle);
    rightTop = monthly > 0 ? `${formatKrw(monthly)} / 월` : formatKrw(asset.purchasePrice);
    rightBottom = `고정비 · ${billingLabel(asset.billingCycle)}`;
    depLine = '';
  } else if (asset.category === 'loan') {
    const plan = loanPlan({
      principal: asset.purchasePrice,
      annualRate: asset.annualRate,
      months: asset.loanTermMonths,
      method: asset.loanRepayment,
    });
    rightTop = plan.ok ? `${formatKrw(plan.monthlyPayment)} / 월` : formatKrw(asset.purchasePrice);
    rightBottom = plan.ok ? '대출 상환액' : '대출 · 조건 미입력';
    depLine = '';
  } else if (asset.category === 'cash') {
    rightTop = asset.purchasePrice != null ? formatKrw(asset.purchasePrice) : '잔액 미입력';
    rightBottom = asset.annualRate != null ? `연 ${asset.annualRate}%` : '현금·예금';
    depLine = '';
  } else if (NON_DEPRECIATING_CATEGORIES.includes(asset.category)) {
    rightTop = formatKrw(asset.purchasePrice);
    rightBottom = '감가상각 제외';
    depLine = '';
  }

  function onStar(event: React.MouseEvent) {
    // 카드 전체가 링크라서, 별을 눌렀을 때 상세 화면으로 넘어가지 않게 막습니다.
    event.preventDefault();
    event.stopPropagation();
    const next = toggleFavorite(asset.id);
    if (next.saved) setFav(next.favorite);
  }

  return (
    <Link prefetch={false}
      href={`/assets/view/?id=${encodeURIComponent(asset.id)}`}
      className="card relative block overflow-hidden py-3 pl-[15px] pr-4 active:bg-slate-50"
    >
      <span
        aria-hidden
        className="absolute left-0 top-0 h-full w-[3px]"
        style={{ background: tone.accentBar ?? cat.color }}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onStar}
              aria-pressed={fav}
              aria-label={fav ? `${asset.name} 즐겨찾기 해제` : `${asset.name} 즐겨찾기`}
              className="-ml-1 flex h-[20px] w-[20px] items-center justify-center rounded-[5px] active:bg-slate-100"
            >
              <svg width="14" height="14" viewBox="0 0 20 20" aria-hidden>
                <path
                  d="M10 2.5l2.35 4.76 5.25.77-3.8 3.7.9 5.23L10 14.5l-4.7 2.46.9-5.23-3.8-3.7 5.25-.77z"
                  fill={fav ? '#C9A227' : 'none'}
                  stroke={fav ? '#C9A227' : '#AEB6C2'}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <span aria-hidden className="h-[5px] w-[5px] rounded-full" style={{ background: tone.dot ?? status.tone }} />
            <span className={`text-[11px] font-bold uppercase tracking-[0.07em] ${tone.status}`}>{status.label}</span>
          </span>
          <h3 className="mt-1 flex min-w-0 items-center gap-1.5">
            <ShareBadge scope={shareScope} field="asset" />
            <span className={`truncate text-[15px] font-bold tracking-[-0.02em] ${tone.name}`}>{asset.name}</span>
          </h3>
          <p className={`mt-0.5 truncate text-[11px] ${tone.meta}`}>{meta}</p>
        </div>
        <div className="shrink-0 text-right">
          <div className={`num text-[13.5px] font-bold ${tone.amountMain}`}>{rightTop}</div>
          <div className={`num mt-0.5 text-[11px] ${tone.amountSub}`}>{rightBottom}</div>
          {depLine ? <div className={`num mt-0.5 text-[11px] ${tone.amountSub}`}>{depLine}</div> : null}
        </div>
      </div>
    </Link>
  );
}
