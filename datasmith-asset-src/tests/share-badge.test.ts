// 개인 / 공동 이름표가 저장된 공유 설정 값을 그대로 읽는지 확인합니다.
import { describe, expect, it } from 'vitest';
import { shareBadge } from '@/lib/shareBadge';

describe('개인 · 공동 이름표', () => {
  it('공유 설정이 없으면 개인으로 표시한다', () => {
    const s = shareBadge(undefined);
    expect(s.shared).toBe(false);
    expect(s.label).toBe('개인');
    expect(s.hint).toBe('나만 보고 있습니다.');
  });

  it('자산 공유를 켜면 카드에서 공동으로 표시한다', () => {
    const s = shareBadge({ asset: true, fixedCost: false }, 'asset');
    expect(s.label).toBe('공동');
    expect(s.hint).toBe('자산 정보를 함께 보고 있습니다.');
  });

  it('고정비만 공유하면 자산 카드는 개인, 고정비 줄은 공동이다', () => {
    const scope = { asset: false, fixedCost: true };
    expect(shareBadge(scope, 'asset').label).toBe('개인');
    expect(shareBadge(scope, 'fixedCost').label).toBe('공동');
    expect(shareBadge(scope, 'fixedCost').hint).toBe('월 고정비를 함께 보고 있습니다.');
  });

  it('예전 기록처럼 두 가지 모두 켜져 있으면 둘 다 공동이다', () => {
    const scope = { asset: true, fixedCost: true };
    expect(shareBadge(scope, 'asset').label).toBe('공동');
    expect(shareBadge(scope, 'fixedCost').label).toBe('공동');
  });

  it('이상한 값이 들어와도 개인으로 안전하게 표시한다', () => {
    expect(shareBadge(null).label).toBe('개인');
    // 예전 저장 값이 문자열이거나 비어 있어도 화면이 깨지지 않아야 합니다.
    expect(shareBadge({ asset: 'yes' } as never).label).toBe('개인');
    expect(shareBadge({} as never).label).toBe('개인');
  });

  it('필드를 지정하지 않으면 자산 기준으로 본다', () => {
    expect(shareBadge({ asset: true, fixedCost: false }).label).toBe('공동');
    expect(shareBadge({ asset: false, fixedCost: true }).label).toBe('개인');
  });
});
