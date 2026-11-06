// 사진 저장소(IndexedDB) 동작 검사
// 브라우저 없이도 저장/불러오기/삭제 로직이 맞는지 확인합니다.
import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { setDataScope } from '../lib/storage';
beforeAll(()=>setDataScope('photo-test-user'));
import type { EvidencePhoto } from '../lib/types';
import { deleteEvidence, deleteEvidenceForDisposal, listEvidence, saveEvidence } from '../lib/photos';

function photo(id: string, disposalId = 'disp_1'): EvidencePhoto {
  return {
    id,
    disposalId,
    assetId: 'asset_1',
    fileName: `${id}.jpg`,
    mime: 'image/jpeg',
    bytes: 1234,
    originalBytes: 40960,
    width: 1280,
    height: 960,
    sha256: 'a'.repeat(64),
    capturedAt: '2026-10-30T10:00:00.000Z',
  };
}

describe('증빙 사진 저장', () => {
  it('저장한 사진을 다시 불러온다 (새로고침해도 남는 이유)', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });
    const ok = await saveEvidence(photo('ev_1'), blob);
    expect(ok).toBe(true);

    const rows = await listEvidence('disp_1');
    expect(rows.length).toBe(1);
    expect(rows[0].id).toBe('ev_1');
    expect(rows[0].sha256).toHaveLength(64);
    expect(rows[0].blob).toBeInstanceOf(Blob);
    expect(rows[0].blob.size).toBe(3);
  });

  it('한 처분에 사진 여러 장을 붙일 수 있다', async () => {
    const blob = new Blob(['x'], { type: 'image/jpeg' });
    await saveEvidence(photo('ev_2'), blob);
    await saveEvidence(photo('ev_3'), blob);
    const rows = await listEvidence('disp_1');
    expect(rows.map((r) => r.id)).toEqual(['ev_1', 'ev_2', 'ev_3']);
  });

  it('다른 처분의 사진은 섮이지 않는다 (공간 분리)', async () => {
    const blob = new Blob(['y'], { type: 'image/jpeg' });
    await saveEvidence(photo('ev_9', 'disp_other'), blob);
    const mine = await listEvidence('disp_1');
    const other = await listEvidence('disp_other');
    expect(mine.some((r) => r.id === 'ev_9')).toBe(false);
    expect(other).toHaveLength(1);
  });

  it('사진 한 장을 지우면 목록에서 빠진다', async () => {
    expect(await deleteEvidence('ev_2')).toBe(true);
    const rows = await listEvidence('disp_1');
    expect(rows.map((r) => r.id)).toEqual(['ev_1', 'ev_3']);
  });

  it('처분 기록을 지우면 그 사진도 함께 정리된다', async () => {
    const removed = await deleteEvidenceForDisposal('disp_1');
    expect(removed).toBe(2);
    expect(await listEvidence('disp_1')).toEqual([]);
    expect(await listEvidence('disp_other')).toHaveLength(1);
  });
});
