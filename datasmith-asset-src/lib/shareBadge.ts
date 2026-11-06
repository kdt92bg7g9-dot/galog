// 개인 / 공동 이름표에 쓰는 값을 계산합니다.
//
// 왜 따로 두었나
//   화면(AssetCard, FixedCostPanel)과 자동 테스트가 "같은 규칙"을 쓰도록 한 곳에 모읍니다.
//   이 파일은 서버·브라우저 저장소를 전혀 읽지 않습니다(계산만). 그래서 테스트에서도 안전합니다.
//
// 규칙
//   - 이미 저장된 공유 설정(ShareScope)의 값을 그대로 읽습니다. 새로 추측해서 만들지 않습니다.
//   - 자산 카드  → field 'asset'      (자산 정보를 함께 보는가)
//   - 고정비 줄  → field 'fixedCost'  (월 고정비를 함께 보는가)
//   - 값이 없거나(한 번도 체크한 적 없음) 이상한 값이면 '개인'으로 표시합니다.
import type { ShareScope } from './household';

export type ShareField = keyof ShareScope;
export type ShareBadgeState = { shared: boolean; label: '공동' | '개인'; hint: string };

export function shareBadge(scope: ShareScope | undefined | null, field: ShareField = 'asset'): ShareBadgeState {
  const safe = scope && typeof scope === 'object' ? scope : null;
  const shared = safe?.[field] === true;
  const hint = shared
    ? field === 'fixedCost'
      ? '월 고정비를 함께 보고 있습니다.'
      : '자산 정보를 함께 보고 있습니다.'
    : '나만 보고 있습니다.';
  return { shared, label: shared ? '공동' : '개인', hint };
}
