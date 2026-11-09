// =====================================================================
// v2.2.1 일괄 수정 — 잠금 표식·엑셀 왕복 검사
//
// 사용자 지적: "csv 다운받으면 뭘 건드려야 하고 뭘 건드리지 말아야 하는지 모르겠어."
//
// 여기서 확인하는 것
//  1) 내려받은 CSV 머리글에 [수정금지] 표식이 붙는지
//  2) 그 CSV를 그대로 다시 올리면 통과하는지(표식 때문에 거부되지 않는지)
//  3) 엑셀로 내려받고 → 읽어서 → 다시 올려도 통과하는지 (진짜 왕복)
//  4) 값 수정은 반영되고, 잠긴 칸을 고치면 거부되는지
//  5) 잠금/가능 목록이 실제 검사 규칙(EDITABLE)과 어긋나지 않는지
// =====================================================================
import { describe, expect, it } from 'vitest';
import {
  buildEditCsv,
  prepareBulkEdit,
  EDIT_COLUMNS,
  type EditSnapshot,
  type EditContext,
} from '../lib/bulkEdit';
import { buildEditXlsx, readEditXlsx } from '../lib/editXlsx';
import { LOCKED_COLUMNS, FREE_COLUMNS, LOCK_MARK, stripMark } from '../lib/editGuide';
import type { Asset } from '../lib/types';

const USER = 'user-1';

function makeAsset(over: Partial<Asset> = {}): Asset {
  return {
    id: 'a1',
    workspaceId: 'ws_personal_demo',
    name: '아이폰 16 프로',
    category: 'electronics',
    brand: 'Apple',
    model: 'iPhone 16 Pro',
    purchaseDate: '2025-09-20',
    purchasePrice: 1550000,
    purchaseVendor: '애플스토어',
    quantity: 1,
    location: '거실 서랍',
    status: 'in_use',
    memo: '통신사 약정 2년',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...over,
  } as Asset;
}

const SNAPSHOT: EditSnapshot = {
  token: 'tok-1234',
  userId: USER,
  assets: [makeAsset(), makeAsset({ id: 'a2', name: '가죽 토트백', category: 'fashion', status: 'stored' })],
  exportedAt: '2026-11-02T00:00:00.000Z',
  share: {},
};

function context(assets: Asset[] = SNAPSHOT.assets): EditContext {
  return {
    userId: USER,
    assets,
    disposals: [],
    transactions: [],
    snapshot: SNAPSHOT,
    now: '2026-11-02T01:00:00.000Z',
  };
}


/** CSV 한 칸을 안전하게 다시 쓰기 (쉼표·따옴표 포함 값도 깨지지 않게) */
function quoteCell(v: string): string {
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else quoted = false;
      } else cur += ch;
      continue;
    }
    if (ch === '"') { quoted = true; continue; }
    if (ch === ',') { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}
/** CSV 본문에서 특정 열 값만 바꾼 새 CSV 문자열을 돌려줍니다. */
function editCsvCell(source: string, rowAt: number, headerName: string, value: string): string {
  const bom = source.startsWith('\uFEFF');
  const lines = source.replace(/^\uFEFF/, '').split('\r\n');
  const head = splitCsvLine(lines[0]).map(stripMark);
  const at = head.indexOf(headerName);
  if (at < 0) throw new Error(`열을 찾을 수 없습니다: ${headerName}`);
  const cells = splitCsvLine(lines[rowAt]);
  cells[at] = value;
  lines[rowAt] = cells.map(quoteCell).join(',');
  return `${bom ? '\uFEFF' : ''}${lines.join('\r\n')}`;
}

const csv = () => buildEditCsv(SNAPSHOT, [], []);

describe('CSV 잠금 표식', () => {
  it('머리글에 [수정금지] 가 붙는다', () => {
    const head = csv().replace(/^\uFEFF/, '').split('\r\n')[0];
    expect(head).toContain(LOCK_MARK.trim());
    expect(head).toContain(`${LOCK_MARK.trim()} 자산번호`);
    expect(head).toContain(`${LOCK_MARK.trim()} 상태`);
    // 고쳐도 되는 칸에는 표식이 없다
    expect(head).not.toContain(`${LOCK_MARK.trim()} 메모`);
    expect(head).not.toContain(`${LOCK_MARK.trim()} 구매가격`);
  });

  it('표식이 붙은 CSV를 그대로 다시 올려도 통과한다', () => {
    const plan = prepareBulkEdit(csv(), context());
    expect(plan.issues).toEqual([]);
    expect(plan.count).toBe(2);
  });

  it('표식이 없는 옛 파일도 계속 통과한다', () => {
    const plain = csv()
      .replace(/^\uFEFF/, '')
      .replace(new RegExp(`\\[수정금지\\] `, 'g'), '');
    expect(prepareBulkEdit(`\uFEFF${plain}`, context()).issues).toEqual([]);
  });

  it('값을 고치면 그 줄만 변경으로 잡힌다', () => {
    const plan = prepareBulkEdit(editCsvCell(csv(), 1, '메모', '새 메모'), context());
    expect(plan.issues).toEqual([]);
    expect(plan.changes.length).toBe(1);
    expect(plan.changes[0].memo).toBe('새 메모');
  });

  it('잠긴 칸(상태)을 고치면 거부한다', () => {
    const plan = prepareBulkEdit(editCsvCell(csv(), 1, '상태', '판매 완료'), context());
    expect(plan.issues.length).toBeGreaterThan(0);
    expect(plan.issues.some((i) => i.field === '상태')).toBe(true);
    expect(plan.changes).toEqual([]);
  });
});

describe('엑셀 왕복', () => {
  it('엑셀을 만들고 다시 읽어 올리면 통과한다', async () => {
    const bytes = await buildEditXlsx(SNAPSHOT, [], []);
    expect(bytes.byteLength).toBeGreaterThan(3000);

    const back = await readEditXlsx(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    const plan = prepareBulkEdit(back, context());
    expect(plan.issues).toEqual([]);
    expect(plan.count).toBe(2);
    expect(plan.changes).toEqual([]); // 값이 같으니 변경 없음
  });

  it('엑셀에서 고친 값도 반영된다', async () => {
    const bytes = await buildEditXlsx(SNAPSHOT, [], []);
    const back = await readEditXlsx(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    const plan = prepareBulkEdit(editCsvCell(back, 1, '메모', '엑셀에서 고침'), context());
    expect(plan.issues).toEqual([]);
    expect(plan.changes.map((a) => a.memo)).toContain('엑셀에서 고침');
  });
});

describe('안내 표와 실제 규칙이 같은가', () => {
  it('잠금·가능 목록이 모든 열을 정확히 한 번씩 덮는다', () => {
    const all = ['수정파일번호', ...EDIT_COLUMNS.map((c) => c.header), '수정제한'];
    const guide = [...LOCKED_COLUMNS, ...FREE_COLUMNS].map((c) => c.header);
    expect(new Set(guide).size).toBe(guide.length); // 중복 없음
    for (const header of all) expect(guide).toContain(header);
    expect(guide.length).toBe(all.length);
  });

  it('안내에서 고쳐도 된다고 한 칸을 실제로 고치면 통과한다', () => {
    const base = csv();
    for (const col of FREE_COLUMNS) {
      // 필수·형식이 정해진 칸은 그 형식에 맞는 값으로 바꿔 본다
      if (col.header === '자산이름') continue;
      // 감가방식 4칸은 서로 짝이 맞아야 해서 한 칸만 바꾸면 거부된다 — tests/dep-method.test.ts 에서 따로 검사
      if (['감가방식', '연감가율', '현재시세', '시세입력일'].includes(col.header)) continue;
      const value =
        col.header === '카테고리' ? '전자기기'
        : col.header === '수량' ? '2'
        : ['구매일', '보증종료일', '사용시작일'].includes(col.header) ? '2025-01-02'
        : ['구매가격', '잔존가치'].includes(col.header) ? '900000'
        : col.header === '감가상각기간' ? '5'
        : col.header === '공유' ? '1'
        : col.header === '담당자이메일' ? 'a@b.co'
        : '확인값';
      const plan = prepareBulkEdit(editCsvCell(base, 1, col.header, value), context());
      expect(plan.issues, `${col.header} 는 고쳐도 된다고 안내했는데 거부되었습니다`).toEqual([]);
    }
  });
});
