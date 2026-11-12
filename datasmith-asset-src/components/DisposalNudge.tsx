'use client';

// Saver Mode 전용 — 감가가 많이 진행된 자산을 짚어 주고 처분 화면으로 바로 보냅니다.
//
// 계산 근거
//   누적 감가상각 = 구매가 − 추정 현재 가치 (lib/depreciation.ts 가 계산한 값 그대로)
//   비율 = 누적 감가상각 ÷ 구매가
//   구매가가 없거나 계산할 수 없는 자산은 목록에서 뺍니다(0으로 채우지 않음).
//
// 조건
//   - 지금 가지고 있는 자산만 (판매·기부 등 이미 끝난 상태 제외)
//   - 감가상각 대상 카테고리만 (현금·예금·대출·고정비 제외)
//   - 비율 50% 이상, 큰 순서로 최대 3건
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { loadAssets, loadPrefs } from '@/lib/storage';
import { formatKrw } from '@/lib/format';
import { highDepreciationAssets } from '@/lib/highDepreciation';

/** 이 비율을 넘으면 '처분을 검토해 보시길 바랍니다'로 알립니다. (계산은 lib/highDepreciation.ts) */
export { NUDGE_RATIO, highDepreciationAssets } from '@/lib/highDepreciation';

export default function DisposalNudge() {
  const [mode, setMode] = useState<string>('light');
  const [rows, setRows] = useState<ReturnType<typeof highDepreciationAssets>>([]);

  // 자산 목록과 목표 모드를 함께 읽습니다. 저장이 바뀔 때마다 다시 읽습니다.
  useEffect(() => {
    const load = () => {
      setRows(highDepreciationAssets(loadAssets()));
      setMode(loadPrefs().primaryMode);
    };
    load();
    window.addEventListener('assetly-data-change', load);
    return () => window.removeEventListener('assetly-data-change', load);
  }, []);

  // Saver Mode 에서만 보여 줍니다.
  if (mode !== 'saver') return null;
  if (rows.length === 0) return null;

  return (
    <section className="card card-pad">
      <div className="flex items-baseline justify-between">
        <h3 className="h-sec">처분을 검토해 보시길 바랍니다</h3>
        <span className="chip num">{rows.length}건</span>
      </div>
      <p className="sub-2 mt-1 leading-4">
        구매가에서 지금 가치를 뺀 금액이 큰 자산입니다. 팔지 않아도, 내보낼 방법을 한 번 정해 두면 지출이 줄어듭니다.
      </p>
      <ul className="mt-2">
        {rows.map((row) => (
          <li key={row.asset.id} className="border-t border-slate-100 py-2 first:border-0 first:pt-0">
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-[12.5px] font-semibold text-slate-800">{row.asset.name}</span>
              <span className="num shrink-0 text-[12px] font-bold text-[#B5342A]">
                −{formatKrw(row.accumulated)} · {Math.round(row.ratio * 100)}%
              </span>
            </div>
            <Link prefetch={false}
              href={`/disposals/new/?assetId=${encodeURIComponent(row.asset.id)}`}
              className="mt-1 flex min-h-[34px] items-center justify-center rounded-[8px] border border-[#B5342A] bg-white text-[12px] font-bold text-[#B5342A]"
            >
              처분하기
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
