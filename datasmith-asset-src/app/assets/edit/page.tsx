'use client';
import {useRemoteRefresh} from '@/lib/useRemoteRefresh';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { Asset } from '@/lib/types';
import { loadAssets } from '@/lib/storage';
import AssetForm from '@/components/AssetForm';

function EditAsset() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id') ?? '';
  const [asset, setAsset] = useState<Asset | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setAsset(loadAssets().find((a) => a.id === id) ?? null);
    setReady(true);
  }, [id]);
  useRemoteRefresh(()=>{
    setAsset(loadAssets().find((a) => a.id === id) ?? null);
    setReady(true);
  });

  if (!ready) return <p className="text-[13px] text-slate-500">불러오는 중입니다.</p>;
  if (!asset) {
    return (
      <main className="space-y-3">
        <p className="card px-4 py-6 text-center text-[13px] text-slate-600">
          수정할 자산을 찾을 수 없습니다.
        </p>
        <Link prefetch={false} href="/assets/" className="block text-center text-[13px] font-semibold text-blue-600">
          목록으로
        </Link>
      </main>
    );
  }

  return (
    <main className="space-y-4">
      <div className="flex items-center gap-2">
        <Link prefetch={false}
          href={`/assets/view/?id=${encodeURIComponent(asset.id)}`}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-600"
        >
          ←
        </Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">자산 수정</h2>
      </div>
      <AssetForm asset={asset} />
    </main>
  );
}

export default function EditAssetPage() {
  return (
    <Suspense fallback={<p className="text-[13px] text-slate-500">불러오는 중입니다.</p>}>
      <EditAsset />
    </Suspense>
  );
}
