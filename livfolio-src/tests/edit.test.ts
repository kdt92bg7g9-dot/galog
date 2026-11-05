// 완료된 기록 수정 규칙 검사
import { describe, expect, it } from 'vitest';
import type { DisposalCase } from '../lib/types';
import { applyEdit, diffDisposal, wasEdited } from '../lib/disposalEdit';

const base: DisposalCase = {
  id: 'disp_1',
  assetId: 'asset_1',
  workspaceId: 'ws_1',
  method: 'sell',
  stage: 'complete',
  transferKind: undefined,
  money: { incomeActual: 600000, costActual: 5000 },
  recipientName: '당근 구매자',
  proofType: 'photo',
  approvedByUser: true,
  completedAt: '2026-10-30T09:00:00.000Z',
  createdAt: '2026-10-30T08:00:00.000Z',
  updatedAt: '2026-10-30T09:00:00.000Z',
};

describe('완료 기록 수정', () => {
  it('바뀐 항목만 골라낸다', () => {
    const after = { ...base, recipientName: '지인', money: { incomeActual: 550000, costActual: 5000 } };
    const changes = diffDisposal(base, after);
    expect(changes).toContain('상대방');
    expect(changes).toContain('금액 · 받은 금액');
    expect(changes).not.toContain('날짜');
  });

  it('금액이 바뀌면 장부를 다시 계산해야 한다는 것을 알 수 있다', () => {
    const after = { ...base, money: { incomeActual: 700000, costActual: 5000 } };
    expect(diffDisposal(base, after)).toEqual(['금액 · 받은 금액']);
  });

  it('수정하면 시각·사람·바뀐 내용이 이력으로 남는다', () => {
    const after = { ...base, recipientName: '지인' };
    const { record, changes } = applyEdit(base, after, 'demo@assetly.app', '2026-10-30T12:00:00.000Z');
    expect(changes).toEqual(['상대방']);
    expect(record.editCount).toBe(1);
    expect(record.editedAt).toBe('2026-10-30T12:00:00.000Z');
    expect(record.editHistory?.[0].by).toBe('demo@assetly.app');
    expect(record.editHistory?.[0].changes).toEqual(['상대방']);
    expect(wasEdited(record)).toBe(true);
  });

  it('바뀐 게 없으면 이력을 남기지 않는다', () => {
    const { record, changes } = applyEdit(base, { ...base }, 'demo@assetly.app', '2026-10-30T12:00:00.000Z');
    expect(changes).toEqual([]);
    expect(record.editCount).toBeUndefined();
    expect(wasEdited(record)).toBe(false);
  });

  it('여러 번 고쳐도 이력이 30건을 넘지 않는다', () => {
    let cur = base;
    for (let i = 0; i < 35; i += 1) {
      const r = applyEdit(cur, { ...cur, recipientName: `상대${i}` }, 'me', `2026-10-30T12:${String(i).padStart(2, '0')}:00.000Z`);
      cur = r.record;
    }
    expect(cur.editHistory?.length).toBe(30);
    expect(cur.editCount).toBe(35);
    expect(cur.editHistory?.[29].changes).toEqual(['상대방']);
  });

  it('무상·유상 변경과 방법 변경을 구분해 기록한다', () => {
    const after = { ...base, transferKind: 'free' as const };
    expect(diffDisposal(base, after)).toEqual(['무상·유상']);

    const methodChanged = { ...base, method: 'donation' as const };
    expect(diffDisposal(base, methodChanged)[0]).toContain('방법:');
  });
});
