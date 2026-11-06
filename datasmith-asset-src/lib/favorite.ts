// =====================================================================
// 즐겨찾기(★) — 저장된 자산에 favorite 표시를 켜고 끕니다.
//
// 원칙
//  1) 예전에 저장한 자산에는 favorite 값이 없습니다. 그때는 '즐겨찾기 아님'으로 읽습니다.
//     (값이 없다고 오류를 내거나, 임의로 즐겨찾기라고 지어내지 않습니다)
//  2) 목록을 새로 만들어 돌려줍니다. 원본 배열은 건드리지 않습니다.
//  3) 서버 전송·공유와는 무관합니다. 즐겨찾기는 이 계정의 화면 정리용 표시입니다.
// =====================================================================
import type { Asset } from './types';

/** 즐겨찾기인지. 값이 없으면(예전 기록) false 입니다. */
export function isFavorite(asset: Pick<Asset, 'favorite'>): boolean {
  return asset.favorite === true;
}

/** 즐겨찾기한 자산만, 저장된 순서 그대로. */
export function favoriteAssets(list: Asset[]): Asset[] {
  return list.filter(isFavorite);
}

/** 즐겨찾기 개수 */
export function favoriteCount(list: Asset[]): number {
  return list.filter(isFavorite).length;
}

/**
 * 한 자산의 즐겨찾기만 뒤집은 새 목록을 돌려줍니다.
 * 없는 번호를 주면 목록을 그대로 돌려줍니다(새로 만들지 않음).
 */
export function withFavoriteToggled(list: Asset[], id: string, at = new Date().toISOString()): Asset[] {
  if (!list.some((a) => a.id === id)) return list;
  return list.map((a) => (a.id === id ? { ...a, favorite: a.favorite !== true, updatedAt: at } : a));
}
