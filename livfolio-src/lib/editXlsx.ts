'use client';

// =====================================================================
// 일괄 수정 — 색과 메모가 들어간 엑셀(.xlsx) 생성 / 읽기
//
// 왜 엑셀인가
//   CSV는 글자만 담는 파일이라 "이 칸은 빨간색" 같은 표시를 할 수 없습니다.
//   사용자가 요청한 '빨간색 표시 + 칸마다 설명'은 엑셀 파일에서만 가능합니다.
//   그래서 같은 내용을 두 가지로 내려받게 했습니다.
//     · CSV  — 열 이름 앞에 [수정금지] 글자 표식
//     · XLSX — 잠긴 열 머리글 빨간색 + 칸마다 메모 + 「사용법」 시트
//
// 읽을 때
//   엑셀 파일을 올리면 여기서 '표 글자'로 바꿔 기존 검사(lib/bulkEdit)에 넘깁니다.
//   검사 규칙을 두 벌로 만들지 않기 위해서입니다.
// =====================================================================
import type { Asset, DisposalCase, DisposalTransaction } from './types';
import type { EditSnapshot } from './bulkEdit';
import { displayAssetValue, editColumnsForExport } from './bulkEdit';
import { FREE_COLUMNS, LOCKED_COLUMNS, LOCK_MARK, isLockedHeader } from './editGuide';

const RED_FILL = 'FFFDE2E2';
const RED_TEXT = 'FF9B1C1C';
const FREE_FILL = 'FFEAF1F8';
const FREE_TEXT = 'FF0C1E36';
const HEAD_FILL = 'FFF1F5F9';

function reasonOf(header: string): string {
  const hit = [...LOCKED_COLUMNS, ...FREE_COLUMNS].find((c) => c.header === header);
  return hit ? hit.reason : '';
}

function display(a: Asset, key: string): string {
  return displayAssetValue(a, key);
}

function shareText(scope?: { asset: boolean; fixedCost: boolean }): string {
  return scope && (scope.asset || scope.fixedCost) ? '1' : '0';
}

/** 엑셀 파일 한 장을 만듭니다. 브라우저에서만 호출합니다. */
export async function buildEditXlsx(
  snapshot: EditSnapshot,
  disposals: DisposalCase[],
  tx: DisposalTransaction[],
): Promise<Uint8Array> {
  const mod = await import('exceljs');
  // 번들러·검사 환경에 따라 default 가 다르게 들어와서 둘 다 받아 둡니다.
  const ExcelJS = ((mod as unknown as { default?: unknown }).default ?? mod) as typeof import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'LIVFOLIO';
  wb.created = new Date();

  const columns = editColumnsForExport();
  const headers = ['수정파일번호', ...columns.map((c) => c.header), '수정제한'];

  const ws = wb.addWorksheet('자산', { views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }] });

  // ── 1행: 열 이름. 잠긴 칸은 빨간색, 고칠 수 있는 칸은 파란색 계열 ──
  const head = ws.addRow(headers);
  head.height = 30;
  head.eachCell((cell, col) => {
    const text = String(cell.value ?? '');
    const locked = isLockedHeader(text);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: locked ? RED_FILL : FREE_FILL } };
    cell.font = { bold: true, size: 10, color: { argb: locked ? RED_TEXT : FREE_TEXT } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
    const reason = reasonOf(text);
    if (reason) {
      // 칸 위에 마우스를 올리면 설명이 뜹니다 (메모).
      cell.note = {
        texts: [{ text: `${locked ? '🔒 수정 금지 — ' : '✏️ 수정 가능 — '}${reason}` }],
        margins: { insetmode: 'custom', inset: [0.13, 0.13, 0.13, 0.13] },
      };
    }
    if (col === 0) ws.getColumn(col).width = 38;
  });

  // ── 데이터 줄 ──
  snapshot.assets.forEach((a) => {
    const locked = Boolean(
      disposals.some((d) => d.assetId === a.id) || tx.some((t) => t.assetId === a.id),
    );
    const row = ws.addRow([
      snapshot.token,
      ...columns.map((c) => (c.key === 'share' ? shareText(snapshot.share?.[a.id]) : display(a, c.key))),
      locked ? '수정 불가: 처분·거래 내역 또는 처분 관련 상태' : '',
    ]);
    row.eachCell((cell, col) => {
      const text = String(headers[col - 1] ?? '');
      const isLocked = isLockedHeader(text);
      cell.font = { size: 10, color: { argb: isLocked ? RED_TEXT : 'FF1F2937' } };
      if (isLocked) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDF2F2' } };
      if (locked) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F8F8' } };
      cell.alignment = { vertical: 'middle', wrapText: false };
    });
  });

  // ── 열 너비 ──
  ws.columns.forEach((col, i) => {
    if (i === 0) return;
    col.width = i === 1 ? 14 : 18;
  });

  // ── 「사용법」 시트: 잠금/가능 표 ──
  const guide = wb.addWorksheet('사용법');
  guide.getColumn(1).width = 4;
  guide.getColumn(2).width = 22;
  guide.getColumn(3).width = 74;

  const title = guide.addRow(['', '일괄 수정 — 어디를 고쳐도 되나요?']);
  title.font = { bold: true, size: 13, color: { argb: FREE_TEXT } };
  guide.mergeCells(`B${title.number}:C${title.number}`);

  const intro = guide.addRow([
    '',
    '',
    '빨간 머리글 = 절대 건드리면 되지 않는 칸입니다. 파란 머리글 = 수정 가능 항목입니다.',
  ]);
  intro.font = { size: 10, color: { argb: 'FF475569' } };
  guide.mergeCells(`B${intro.number}:C${intro.number}`);
  const intro2 = guide.addRow(['', '', '수정한 뒤에는 이 파일(.xlsx)을 그대로 업로드하거나, CSV로 저장해 업로드해도 됩니다.']);
  intro2.font = { size: 10, color: { argb: 'FF475569' } };
  guide.mergeCells(`B${intro2.number}:C${intro2.number}`);

  guide.addRow([]);

  const lockHead = guide.addRow(['', '🔒 수정 금지', '이유']);
  lockHead.font = { bold: true, size: 11, color: { argb: RED_TEXT } };
  lockHead.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: RED_FILL } };
    c.alignment = { vertical: 'middle' };
  });
  LOCKED_COLUMNS.forEach((c) => {
    const r = guide.addRow(['', c.header, c.reason]);
    r.getCell(2).font = { bold: true, size: 10, color: { argb: RED_TEXT } };
    r.getCell(3).font = { size: 10, color: { argb: 'FF334155' } };
    r.getCell(3).alignment = { wrapText: true, vertical: 'top' };
  });

  guide.addRow([]);
  const freeHead = guide.addRow(['', '✏️ 수정 가능', '설명']);
  freeHead.font = { bold: true, size: 11, color: { argb: FREE_TEXT } };
  freeHead.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FREE_FILL } };
  });
  FREE_COLUMNS.forEach((c) => {
    const r = guide.addRow(['', c.header, c.reason]);
    r.getCell(2).font = { bold: true, size: 10, color: { argb: FREE_TEXT } };
    r.getCell(3).font = { size: 10, color: { argb: 'FF334155' } };
    r.getCell(3).alignment = { wrapText: true, vertical: 'top' };
  });

  guide.addRow([]);
  const foot = guide.addRow(['', '주의', `'${LOCK_MARK.trim()}' 표식이 붙은 열은 CSV에서도 고치면 되지 않습니다.`]);
  foot.getCell(2).font = { bold: true, size: 10 };
  foot.getCell(3).font = { size: 10, color: { argb: 'FF334155' } };
  foot.getCell(3).alignment = { wrapText: true };

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

/** 엑셀 한 칸의 값을 글자로 바꿉니다(날짜·수식·여러 조각 글자 모두 대응). */
function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (Array.isArray(o.richText)) {
      return (o.richText as { text?: string }[]).map((t) => t.text ?? '').join('');
    }
    if (o.text !== undefined) return cellText(o.text);
    if (o.result !== undefined) return cellText(o.result);
    if (o.hyperlink !== undefined && o.text !== undefined) return cellText(o.text);
  }
  return '';
}

/** 엑셀 파일을 '표 글자(CSV)'로 바꿉니다. 첫 시트만 읽습니다. */
export async function readEditXlsx(data: ArrayBuffer): Promise<string> {
  const mod = await import('exceljs');
  // 번들러·검사 환경에 따라 default 가 다르게 들어와서 둘 다 받아 둡니다.
  const ExcelJS = ((mod as unknown as { default?: unknown }).default ?? mod) as typeof import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data);
  const ws = wb.worksheets.find((s) => s.name === '자산') ?? wb.worksheets[0];
  if (!ws) throw new Error('엑셀 파일에서 표를 찾지 못했습니다. 이 화면에서 내려받은 파일을 사용하십시오.');

  const lines: string[] = [];
  const quote = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  for (let r = 1; r <= ws.rowCount; r += 1) {
    const row = ws.getRow(r);
    const cells: string[] = [];
    for (let c = 1; c <= ws.columnCount; c += 1) cells.push(cellText(row.getCell(c).value));
    if (cells.every((v) => !v.trim())) continue;
    lines.push(cells.map(quote).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
