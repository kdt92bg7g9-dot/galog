// 자산별 감가 방식(정액·정률·직접 입력 시세) 검사
import { describe, expect, it } from 'vitest';
import { computeDepreciation, depMethodFields, applyDepMethod, normalizeDepMethod } from '@/lib/depreciation';
import { serializeBackup, parseBackup, BACKUP_APP, BACKUP_SCHEMA, type BackupPayload } from '@/lib/backup';
import { buildEditCsv, prepareBulkEdit, type EditSnapshot, type EditContext } from '@/lib/bulkEdit';
import { BULK_COLUMNS, prepareBulkImport, parseDelimited } from '@/lib/bulkImport';
import { buildAssetCard } from '@/lib/community';
import { DEFAULT_PREFS, DEMO_WORKSPACE } from '@/lib/storage';
import type { Asset } from '@/lib/types';

const legacy: Asset = {
  id: 'a1', workspaceId: 'w1', name: '시계', category: 'fashion', status: 'in_use', quantity: 1, isPackage: false,
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', createdBy: 'u1', updatedBy: 'u1',
  purchasePrice: 1_000_000, purchaseDate: '2024-01-01', usefulLifeYears: 5, residualValue: 100_000,
};
const asOf = '2026-01-01';
const input = (a: Asset) => ({
  purchasePrice: a.purchasePrice ?? null, purchaseDate: a.purchaseDate ?? null,
  usefulLifeYears: a.usefulLifeYears ?? null, residualValue: a.residualValue ?? 0, ...depMethodFields(a), asOf,
});

describe('감가 방식별 계산', () => {
  it('필드가 없으면 정액이고, 예전 계산식과 같은 값이 나온다', () => {
    const old = computeDepreciation({ purchasePrice: 1_000_000, purchaseDate: '2024-01-01', usefulLifeYears: 5, residualValue: 100_000, asOf });
    const now = computeDepreciation(input(legacy));
    expect(now).toEqual(old);
    expect(now.ok && now.method).toBe('straight_line');
    // 하루 = (100만-10만)/5/365, 731일 경과
    expect(now.ok && now.estimatedValue).toBe(Math.round(1_000_000 - (900_000 / 5 / 365) * 731));
    expect(normalizeDepMethod('이상한값')).toBe('straight');
    expect(computeDepreciation({ ...input(legacy), depMethod: '이상한값' })).toEqual(old);
  });

  it('정률: 구매가 × (1 - 감가율)^경과연수, 잔존가치 아래로는 안 내려간다', () => {
    const a = { ...legacy, depMethod: 'rate' as const, depRate: 20 };
    const r = computeDepreciation(input(a));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.method).toBe('declining_balance');
    expect(r.estimatedValue).toBe(Math.round(1_000_000 * Math.pow(0.8, 731 / 365)));
    expect(r.accumulatedDepreciation).toBe(1_000_000 - r.estimatedValue);
    const far = computeDepreciation({ ...input(a), asOf: '2060-01-01' });
    expect(far.ok && far.estimatedValue).toBe(100_000);
    expect(far.ok && far.clampedToResidual).toBe(true);
    // 구매 당일은 구매가 그대로
    const day0 = computeDepreciation({ ...input(a), asOf: '2024-01-01' });
    expect(day0.ok && day0.estimatedValue).toBe(1_000_000);
  });

  it('정률: 감가율이 없거나 범위를 벗어나면 이유를 알려 준다', () => {
    for (const depRate of [undefined, 0, -5, 100, 150, NaN]) {
      const r = computeDepreciation({ ...input(legacy), depMethod: 'rate', depRate });
      expect(r.ok).toBe(false);
    }
    const r = computeDepreciation({ ...input(legacy), depMethod: 'rate', depRate: undefined });
    expect(!r.ok && r.code).toBe('MISSING_DEP_RATE');
  });

  it('직접 입력 시세: 적은 날 이후엔 적은 값 그대로', () => {
    const a = { ...legacy, depMethod: 'manual' as const, marketValue: 650_000, marketValueAt: '2025-06-01' };
    const r = computeDepreciation(input(a));
    expect(r.ok && r.method).toBe('manual_market');
    expect(r.ok && r.estimatedValue).toBe(650_000);
    expect(r.ok && r.accumulatedDepreciation).toBe(350_000);
    expect(r.ok && r.marketValueAt).toBe('2025-06-01');
    const later = computeDepreciation({ ...input(a), asOf: '2030-01-01' });
    expect(later.ok && later.estimatedValue).toBe(650_000);
  });

  it('직접 입력 시세: 적은 날 이전 기준일은 구매가와 시세를 직선으로 잇는다', () => {
    const a = { ...legacy, depMethod: 'manual' as const, marketValue: 600_000, marketValueAt: '2025-01-01' };
    const start = computeDepreciation({ ...input(a), asOf: '2024-01-01' });
    expect(start.ok && start.estimatedValue).toBe(1_000_000);
    const mid = computeDepreciation({ ...input(a), asOf: '2024-07-01' });
    expect(mid.ok && mid.estimatedValue).toBeGreaterThan(600_000);
    expect(mid.ok && mid.estimatedValue).toBeLessThan(1_000_000);
  });

  it('직접 입력 시세: 시세·날짜가 없거나 틀리면 계산하지 않는다', () => {
    const base = { ...input(legacy), depMethod: 'manual' };
    expect(computeDepreciation(base).ok).toBe(false);
    expect(computeDepreciation({ ...base, marketValue: 1000 }).ok).toBe(false);
    expect(computeDepreciation({ ...base, marketValue: -1, marketValueAt: '2025-01-01' }).ok).toBe(false);
    expect(computeDepreciation({ ...base, marketValue: 1000, marketValueAt: '2025-02-30' }).ok).toBe(false);
  });

  it('시세가 구매가보다 높으면 누적 감가는 0원', () => {
    const r = computeDepreciation({ ...input(legacy), depMethod: 'manual', marketValue: 2_000_000, marketValueAt: '2025-06-01' });
    expect(r.ok && r.estimatedValue).toBe(2_000_000);
    expect(r.ok && r.accumulatedDepreciation).toBe(0);
  });

  it('일일 사용 비용(커뮤니티 카드)도 정액은 그대로, 정률은 누적 감가 ÷ 보유일', () => {
    const straight = buildAssetCard(legacy);
    expect(straight.dailyCost).toBe(Math.round(900_000 / (5 * 365)));
    const rate = buildAssetCard({ ...legacy, depMethod: 'rate', depRate: 20 });
    expect(rate.currentValue).not.toBe(straight.currentValue);
    expect(rate.dailyFromDepreciation).toBe(true);
  });
});

describe('저장·내보내기·가져오기', () => {
  const rate: Asset = { ...legacy, id: 'a2', depMethod: 'rate', depRate: 12.5 };
  const manual: Asset = { ...legacy, id: 'a3', depMethod: 'manual', marketValue: 700_000, marketValueAt: '2025-12-01' };
  const payload = (assets: Asset[]): BackupPayload => ({
    app: BACKUP_APP, schema: BACKUP_SCHEMA, exportedAt: '2026-01-01T00:00:00Z',
    counts: { assets: assets.length, disposals: 0, transactions: 0, photos: 0 },
    data: { assets, disposals: [], transactions: [], xp: [], prefs: DEFAULT_PREFS, workspace: DEMO_WORKSPACE, evidence: [] },
  });

  it('백업 JSON 왕복에서 새 필드가 그대로 남는다', () => {
    const back = parseBackup(serializeBackup(payload([legacy, rate, manual])));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.payload.data.assets).toEqual([legacy, rate, manual]);
  });

  it('옛 백업(새 필드 없음)도 그대로 복원되고 JSON 에 새 키가 생기지 않는다', () => {
    const text = serializeBackup(payload([legacy]));
    expect(text).not.toMatch(/depMethod|depRate|marketValue/);
    const back = parseBackup(text);
    expect(back.ok && back.payload.data.assets[0]).toEqual(legacy);
    expect(computeDepreciation(input(back.ok ? back.payload.data.assets[0] : legacy))).toEqual(computeDepreciation(input(legacy)));
  });

  it('정액으로 저장하면 필드를 모두 지워 예전 모양이 된다', () => {
    expect(applyDepMethod(rate, null)).toEqual({ ...legacy, id: 'a2' });
    expect(applyDepMethod(legacy, { method: 'straight' })).toEqual(legacy);
    expect(applyDepMethod(legacy, { method: 'rate', rate: 15 })).toMatchObject({ depMethod: 'rate', depRate: 15 });
    expect(applyDepMethod(rate, { method: 'manual', marketValue: 1, marketValueAt: '2026-01-01' })).not.toHaveProperty('depRate');
  });

  const snapshotOf = (assets: Asset[]): { snap: EditSnapshot; ctx: EditContext } => {
    const snap: EditSnapshot = { token: 't1', userId: 'u1', assets, exportedAt: '2026-01-02T00:00:00Z' };
    return { snap, ctx: { snapshot: snap, userId: 'u1', assets, disposals: [], transactions: [], now: '2026-01-03T00:00:00Z' } };
  };
  const setCell = (csv: string, field: string, value: string, row = 1) => {
    const rows = parseDelimited(csv);
    const i = rows[0].findIndex((h) => h.replace(/^\[수정금지\]\s*/, '') === field);
    rows[row][i] = value;
    return '﻿' + rows.map((r) => r.map((c) => '"' + c.replace(/"/g, '""') + '"').join(',')).join('\r\n');
  };

  it('엑셀(CSV) 내보내기 → 그대로 올리면 세 방식 모두 변경 0건', () => {
    const { snap, ctx } = snapshotOf([legacy, rate, manual]);
    const plan = prepareBulkEdit(buildEditCsv(snap, [], []), ctx);
    expect(plan.issues).toEqual([]);
    expect(plan.changes).toEqual([]);
  });

  it('엑셀에서 방식을 바꾸면 반영되고, 정액으로 돌리면 필드가 지워진다', () => {
    const { snap, ctx } = snapshotOf([legacy, rate]);
    const csv = buildEditCsv(snap, [], []);
    const toRate = prepareBulkEdit(setCell(setCell(csv, '감가방식', '정률'), '연감가율', '15%'), ctx);
    expect(toRate.issues).toEqual([]);
    expect(toRate.changes[0]).toMatchObject({ id: 'a1', depMethod: 'rate', depRate: 15 });
    const backToStraight = prepareBulkEdit(setCell(csv, '감가방식', '정액', 2), ctx);
    expect(backToStraight.issues).toEqual([]);
    const c = backToStraight.changes[0];
    expect(c.id).toBe('a2');
    expect(c).not.toHaveProperty('depMethod');
    expect(c).not.toHaveProperty('depRate');
    const blank = prepareBulkEdit(setCell(csv, '감가방식', '', 2), ctx);
    expect(blank.changes[0]).not.toHaveProperty('depRate');
  });

  it('엑셀에서 정률인데 감가율이 없거나 직접 입력인데 시세가 없으면 막는다', () => {
    const { snap, ctx } = snapshotOf([legacy]);
    const csv = buildEditCsv(snap, [], []);
    expect(prepareBulkEdit(setCell(csv, '감가방식', '정률'), ctx).issues.length).toBeGreaterThan(0);
    expect(prepareBulkEdit(setCell(csv, '감가방식', '직접 입력'), ctx).issues.length).toBeGreaterThan(0);
    expect(prepareBulkEdit(setCell(csv, '감가방식', '반반'), ctx).issues.length).toBeGreaterThan(0);
  });

  const ctxImport = { workspaceId: 'w', userId: 'u1', now: '2026-10-31T10:00:00.000Z' };
  const header = BULK_COLUMNS.map((c) => c.header).join(',');
  const line = (v: Record<string, string | undefined>) => BULK_COLUMNS.map((c) => v[c.key] ?? '').join(',');
  const base = { name: '노트북', category: '전자기기', quantity: '1', status: '사용 중', purchaseDate: '2025-01-01', purchasePrice: '2000000' };

  it('일괄 입력: 칸을 비우면 예전과 같은 자산(새 키 없음)', () => {
    const r = prepareBulkImport(`${header}\n${line(base)}`, ctxImport);
    expect(r.issues).toEqual([]);
    const a = r.rows[0].asset!;
    expect(a).not.toHaveProperty('depMethod');
    expect(a).not.toHaveProperty('marketValue');
    expect(a.usefulLifeYears).toBe(5);
  });

  it('일괄 입력: 정률·직접 입력 값이 자산에 담긴다', () => {
    const r = prepareBulkImport(
      `${header}\n${line({ ...base, depMethod: '정률', depRate: '15' })}\n${line({ ...base, name: '시계', depMethod: '직접 입력', marketValue: '"1,500,000"', marketValueAt: '2026-10-01' })}`,
      ctxImport,
    );
    expect(r.issues).toEqual([]);
    expect(r.rows[0].asset).toMatchObject({ depMethod: 'rate', depRate: 15 });
    expect(r.rows[1].asset).toMatchObject({ depMethod: 'manual', marketValue: 1_500_000, marketValueAt: '2026-10-01' });
  });

  it('일괄 입력: 값이 모자라거나 엉뚱하면 줄 전체를 등록하지 않는다', () => {
    for (const extra of [
      { depMethod: '정률' },
      { depMethod: '정률', depRate: '120' },
      { depMethod: '직접 입력', marketValue: '100' },
      { depMethod: '직접 입력', marketValueAt: '2026-10-01' },
      { depMethod: '모름' },
      { depRate: '10' },
    ]) {
      const r = prepareBulkImport(`${header}\n${line({ ...base, ...extra })}`, ctxImport);
      expect(r.rows[0].asset).toBeNull();
      expect(r.issues.length).toBeGreaterThan(0);
    }
  });
});
