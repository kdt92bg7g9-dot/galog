'use client';

// 홈 화면의 '즐겨찾기' 묶음.
//
// 왜 따로 있나
//   최근 자산은 '마지막에 손댄 순서'라서, 자주 보는 자산이 아래로 밀립니다.
//   별을 눌러 둔 자산은 순서와 상관없이 홈 위쪽에 모아 보여 줍니다.
//
// 지키는 것
//   - 저장된 favorite 값만 읽습니다. 별을 누른 적 없는 자산을 지어내지 않습니다.
//   - 별을 해제하면 이 묶음에서 바로 빠집니다.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Asset } from '@/lib/types';
import { loadFavoriteAssets } from '@/lib/storage';
import { favoriteCount } from '@/lib/favorite';
import AssetCard from '@/components/AssetCard';
import { sortByHeldFirst } from '@/lib/assetOrder';

export default function FavoritesPanel() {
  const [items, setItems] = useState<Asset[]>([]);

  useEffect(() => {
    const load = () => setItems(loadFavoriteAssets());
    load();
    window.addEventListener('assetly-data-change', load);
    return () => window.removeEventListener('assetly-data-change', load);
  }, []);

  if (items.length === 0) return null;

  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="h-sec">즐겨찾기</h3>
        <span className="chip num">{favoriteCount(items)}</span>
      </div>
      <ul className="space-y-2">
        {sortByHeldFirst(items).map((a) => (
          <li key={a.id}>
            <AssetCard asset={a} />
          </li>
        ))}
      </ul>
      <p className="sub-2 mt-1.5 leading-4">
        카드 왼쪽 상단 별을 누르면 이 목록에 담기거나 빠집니다.{' '}
        <Link prefetch={false} href="/assets/" className="font-bold text-[#0C1E36] underline underline-offset-2">
          전체 자산
        </Link>
      </p>
    </section>
  );
}
