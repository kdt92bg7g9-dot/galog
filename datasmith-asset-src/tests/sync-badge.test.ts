// =====================================================================
// v2.1.14 검사: 저장 표시가 화면 위쪽을 덮지 않는지
//
// 사용자 지적
//   "휴대폰으로 볼때 서버 저장 완료 저렇게 보여서 거슬려.
//    폰이든 패드든 그 화면 환경에 맞게 제대로 보여지게 해줘."
//
// 화면 모양은 눈으로 봐야 정확하지만, 코드에 남은 흔적은 검사할 수 있습니다.
//   ① 위쪽에 붙는 껍데기가 남아 있지 않은지
//   ② 저장이 끝나면 스스로 사라지는 규칙이 맞는지
//   ③ 아이폰 안전 영역(safe-area)을 쓰는지
// =====================================================================
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  HIDE_SAVED_AFTER,
  isProblemState,
  labelFor,
  shouldAutoHide,
  SHORT_LABEL,
} from '@/lib/syncBadge';

const read = (p: string) => readFileSync(p, 'utf8');

describe('저장 표시 규칙', () => {
  it('휴대폰에서는 짧은 말을 쓴다', () => {
    expect(labelFor('saved')).toBe('저장됨');
    expect(labelFor('saving')).toBe('저장 중');
    expect(labelFor('offline')).toBe('연결 대기');
    expect(labelFor('모르는값')).toBe('저장');
    for (const value of Object.values(SHORT_LABEL)) {
      // 한 손에 들어오는 길이 (알약이 화면을 덮지 않게)
      expect(value.length).toBeLessThanOrEqual(6);
    }
  });

  it('저장이 끝나면 스스로 사라지고, 문제가 있으면 남는다', () => {
    expect(shouldAutoHide('saved', 0, 0)).toBe(true);
    expect(shouldAutoHide('saved', 1, 0)).toBe(false); // 아직 보낼 것이 남음
    expect(shouldAutoHide('saved', 0, 2)).toBe(false); // 충돌 확인 필요
    expect(shouldAutoHide('saving', 0, 0)).toBe(false);
    expect(shouldAutoHide('offline', 0, 0)).toBe(false);
    // 사라지기까지의 시간은 짧아야 합니다(2~3초).
    expect(HIDE_SAVED_AFTER).toBeGreaterThanOrEqual(1500);
    expect(HIDE_SAVED_AFTER).toBeLessThanOrEqual(3000);
  });

  it('문제 상태를 정확히 가려낸다', () => {
    expect(isProblemState('error', 0, 0)).toBe(true);
    expect(isProblemState('offline', 0, 0)).toBe(true);
    expect(isProblemState('saved', 0, 1)).toBe(true);
    expect(isProblemState('saved', 0, 0)).toBe(false);
    expect(isProblemState('saving', 0, 0)).toBe(false);
  });
});

describe('화면 배치', () => {
  const autoSync = read('components/AutoSync.tsx');

  it('저장 알림이 화면 위쪽에 붙지 않는다', () => {
    expect(autoSync).not.toContain('top-0');
    expect(autoSync).not.toContain('pt-3');
    expect(autoSync).toContain('bottom-0');
  });

  it('아이폰 안전 영역을 계산한다', () => {
    expect(autoSync).toContain('env(safe-area-inset-bottom)');
    expect(read('components/BottomNav.tsx')).toContain('env(safe-area-inset-top)');
    expect(read('components/CommentNotifications.tsx')).toContain('env(safe-area-inset-top)');
  });

  it('좁은 화면에서는 설명을 숨기고 넓은 화면에서만 보여 준다', () => {
    expect(autoSync).toContain('hidden min-w-0 truncate');
    expect(autoSync).toContain('sm:inline');
  });
});

describe('세로 메뉴·본문이 아이폰 상태 표시줄과 겹치지 않는다', () => {
  it('왼쪽 메뉴가 위쪽 안전 영역만큼 내려온다', () => {
    const nav = read('components/BottomNav.tsx');
    expect(nav).toMatch(/paddingTop: '[^']*env\(safe-area-inset-top\)/);   // 공통 상단 바 높이를 더한 뒤에도 안전 영역은 그대로 반영
  });

  it('본문 위쪽 여백에 안전 영역을 더한다', () => {
    const gate = read('components/AuthGate.tsx');
    expect(gate).toContain('env(safe-area-inset-top)');
    expect(gate).toContain('env(safe-area-inset-bottom)');
  });
});
