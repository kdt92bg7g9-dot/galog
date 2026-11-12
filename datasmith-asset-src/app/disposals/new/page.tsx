'use client';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import type { Asset } from '@/lib/types';
import { loadAssets, loadDisposals, upsertDisposal, newId, loadWorkspace } from '@/lib/storage';
import { DISPOSAL_METHODS, DISPOSAL_METHOD_ORDER } from '@/lib/disposal';
import { CATEGORY_META } from '@/lib/categories';

function MethodPicker() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const assetId = searchParams.get('assetId') ?? '';
  const [asset, setAsset] = useState<Asset | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setAsset(loadAssets().find((a) => a.id === assetId) ?? null);
    setReady(true);
  }, [assetId]);
  useRemoteRefresh(()=>{
    setAsset(loadAssets().find((a) => a.id === assetId) ?? null);
    setReady(true);
  });

  function choose(methodKey: (typeof DISPOSAL_METHOD_ORDER)[number]) {
    if (!asset) return;
    const now = new Date().toISOString();
    const existing = loadDisposals().find(
      (d) => d.assetId === asset.id && d.method === methodKey && d.stage !== 'complete',
    );
    const record = existing ?? {
      id: newId('disp'),
      assetId: asset.id,
      workspaceId: loadWorkspace().id,
      method: methodKey,
      stage: 'condition' as const,
      approvedByUser: false,
      createdAt: now,
      updatedAt: now,
    };
    upsertDisposal(record);
    router.push(`/disposals/view/?id=${encodeURIComponent(record.id)}`);
  }

  if (!ready) return <p className="text-[13px] text-slate-500">불러오는 중입니다.</p>;
  if (!asset) {
    return (
      <main className="space-y-3">
        <p className="card px-4 py-6 text-center text-[13px] text-slate-600">
          어떤 자산을 내보낼지 먼저 정해야 합니다. 자산 상세 화면에서 시작해 주시길 바랍니다.
        </p>
        <Link prefetch={false} href="/assets/" className="block text-center text-[13px] font-semibold text-blue-600">
          자산 목록으로
        </Link>
      </main>
    );
  }

  const cat = CATEGORY_META[asset.category] ?? CATEGORY_META.other;
  const families = [
    { key: 'paid', label: '유상 처분' },
    { key: 'free', label: '값 없이 양도 · 빌려주기' },
    { key: 'institution', label: '기관에 기부' },
    { key: 'reuse', label: '고쳐 쓰기 · 되살리기' },
    { key: 'waste', label: '버리기' },
    { key: 'reverse', label: '산 것을 되돌리기' },
  ] as const;

  return (
    <main className="space-y-4">
      <div className="flex items-center gap-2">
        <Link prefetch={false}
          href={`/assets/view/?id=${encodeURIComponent(asset.id)}`}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-600"
        >
          ←
        </Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">처분 방법 선택</h2>
      </div>

      <div className="card card-pad">
        <div className="flex items-center gap-2">
          <span aria-hidden className="text-lg">{cat.emoji}</span>
          <span className="text-[13.5px] font-bold text-slate-800">{asset.name}</span>
        </div>
        <p className="mt-1 text-[12px] text-slate-500">
          판매만 있는 것은 아닙니다. 지금 상황에 맞는 처분 방법을 선택해 주시길 바랍니다.
        </p>
      </div>

      {families.map((family) => {
        const items = DISPOSAL_METHOD_ORDER.map((k) => DISPOSAL_METHODS[k]).filter((m) => m.family === family.key);
        if (items.length === 0) return null;
        return (
          <section key={family.key} className="space-y-2">
            <h3 className="px-1 text-[12px] font-bold text-slate-500">{family.label}</h3>
            <ul className="space-y-2">
              {items.map((m) => (
                <li key={m.key}>
                  <button
                    type="button"
                    onClick={() => choose(m.key)}
                    className="w-full card card-pad text-left active:bg-slate-50"
                  >
                    <div className="flex items-start gap-3">
                      <span aria-hidden className="text-xl">{m.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-bold text-slate-900">{m.label}</div>
                        <div className="mt-0.5 text-[12px] leading-5 text-slate-500">{m.oneLiner}</div>
                        <div className="mt-1.5 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                          {m.moneyLabel}
                        </div>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <p className="pb-2 text-center text-[11px] leading-4 text-slate-400">
        어떤 방법이든 마지막에 사용자가 직접 확인해야 완료됩니다. DATASMITH Asset가 대신 처리하지 않습니다.
      </p>
    </main>
  );
}

export default function NewDisposalPage() {
  return (
    <Suspense fallback={<p className="text-[13px] text-slate-500">불러오는 중입니다.</p>}>
      <MethodPicker />
    </Suspense>
  );
}
