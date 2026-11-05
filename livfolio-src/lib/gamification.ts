// 게이미피케이션: 의미 있는 활동만 보상하고, 같은 활동의 중복 지급을 막습니다. (13장)
import type { XpEntry } from './types';

export type XpRule = { reason: string; label: string; amount: number };

export const XP_RULES: Record<string, XpRule> = {
  asset_created: { reason: 'asset_created', label: '자산 등록', amount: 20 },
  purchase_filled: { reason: 'purchase_filled', label: '구매 정보 입력', amount: 10 },
  condition_check: { reason: 'condition_check', label: '상태 점검 완료', amount: 15 },
  maintenance_logged: { reason: 'maintenance_logged', label: '수리 이력 기록', amount: 15 },
  category_organized: { reason: 'category_organized', label: '분류 청산 완료', amount: 10 },
  long_life_care: { reason: 'long_life_care', label: '오래 쓰기 관리', amount: 15 },
  recycle_choice: { reason: 'recycle_choice', label: '재사용·기부 선택', amount: 15 },
};

export function levelFromXp(totalXp: number): { level: number; currentXp: number; nextLevelXp: number } {
  const safe = Number.isFinite(totalXp) && totalXp > 0 ? Math.floor(totalXp) : 0;
  // 레벨 n → n+1 에 필요한 경험치는 100 * n (1→2: 100, 2→3: 200 ...)
  let level = 1;
  let remaining = safe;
  let need = 100;
  while (remaining >= need && level < 99) {
    remaining -= need;
    level += 1;
    need = 100 * level;
  }
  return { level, currentXp: remaining, nextLevelXp: need };
}

/**
 * 같은 미션/같은 자산/같은 기간에 대한 중복 지급을 막습니다.
 * 이미 지급된 키가 있으면 지급하지 않고 added=false 를 돌려줍니다.
 */
export function awardXp(
  ledger: XpEntry[],
  input: {
    workspaceId: string;
    reason: string;
    subjectId?: string;
    period?: string; // 예: '2026-10' (월간 미션), 없으면 1회성
    amount?: number;
    now?: string;
  },
): { ledger: XpEntry[]; added: boolean; entry: XpEntry | null; totalXp: number } {
  const rule = XP_RULES[input.reason];
  const amount = input.amount ?? rule?.amount ?? 0;
  const period = input.period ?? 'once';
  const idempotencyKey = [input.workspaceId, input.reason, input.subjectId ?? '-', period].join('|');

  const already = ledger.some((e) => e.idempotencyKey === idempotencyKey);
  const totalXp = ledger.reduce((s, e) => s + e.amount, 0);
  if (already || amount <= 0) {
    return { ledger, added: false, entry: null, totalXp };
  }
  const entry: XpEntry = {
    id: `xp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    workspaceId: input.workspaceId,
    reason: input.reason,
    amount,
    idempotencyKey,
    createdAt: input.now ?? new Date().toISOString(),
  };
  const next = [...ledger, entry];
  return { ledger: next, added: true, entry, totalXp: totalXp + amount };
}
