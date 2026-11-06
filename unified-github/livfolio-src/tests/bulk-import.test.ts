import { describe, expect, it } from 'vitest';
import {
  BULK_COLUMNS,
  MAX_BULK_ROWS,
  REQUIRED_HEADERS,
  buildTemplateCsv,
  columnLetter,
  duplicateKey,
  mapHeaders,
  matchCategoryKey,
  matchStatusKey,
  normalizeDate,
  parseDelimited,
  parsePrice,
  prepareBulkImport,
} from '@/lib/bulkImport';

const context = {
  workspaceId: 'ws_personal_demo',
  userId: 'user_1',
  now: '2026-10-31T10:00:00.000Z',
};

const header = BULK_COLUMNS.map((c) => c.header).join(',');

/** 칸 13개짜리 한 줄을 만듭니다 (값을 지정하지 않은 칸은 빈칸). */
function line(values: Partial<Record<string, string>> = {}): string {
  return BULK_COLUMNS.map((c) => values[c.key] ?? '').join(',');
}

const filled = { name: '아이폰 16 프로', category: '전자기기', quantity: '1', status: '사용 중' };

describe('일괄 등록 — 표 읽기', () => {
  it('쉼표 CSV를 줄과 칸으로 나눈다', () => {
    expect(parseDelimited('a,b,c\r\n1,2,3\r\n')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);
  });

  it('따옴표 안의 쉼표는 칸 구분으로 보지 않는다', () => {
    const rows = parseDelimited('이름,메모\n"가방, 검정",좋음\n');
    expect(rows[1]).toEqual(['가방, 검정', '좋음']);
  });

  it('엑셀에서 복사한 탭 구분도 읽는다', () => {
    expect(parseDelimited('자산이름\t구매가격\n아이폰\t1000\n')[1]).toEqual(['아이폰', '1000']);
  });

  it('빈 줄은 버린다', () => {
    expect(parseDelimited('a,b\n\n\n1,2\n').length).toBe(2);
  });

  it('열 위치를 엑셀처럼 알파벳으로 표시한다', () => {
    expect(columnLetter(0)).toBe('A');
    expect(columnLetter(4)).toBe('E');
    expect(columnLetter(26)).toBe('AA');
  });
});

describe('일괄 등록 — 머리글 알아보기', () => {
  it('양식의 모든 열을 알아본다', () => {
    const map = mapHeaders(BULK_COLUMNS.map((c) => c.header));
    for (const column of BULK_COLUMNS) expect(map[column.key]).not.toBeUndefined();
  });

  it('띄어쓰기·동의어 머리글도 받는다', () => {
    const map = mapHeaders(['자산 이름', '구입처', '가격']);
    expect(map.name).toBe(0);
    expect(map.purchaseVendor).toBe(1);
    expect(map.purchasePrice).toBe(2);
  });

  it('필수 칸 목록은 4개다', () => {
    expect(REQUIRED_HEADERS).toEqual(['자산이름', '카테고리', '수량', '상태']);
  });
});

describe('일괄 등록 — 값 해석', () => {
  it('날짜를 여러 형태로 받는다', () => {
    expect(normalizeDate('2026-01-31')).toBe('2026-01-31');
    expect(normalizeDate('2026.1.5')).toBe('2026-01-05');
    expect(normalizeDate('2026년 3월 2일')).toBe('2026-03-02');
    expect(normalizeDate('20260131')).toBe('2026-01-31');
  });

  it('달력에 없는 날짜는 받지 않는다', () => {
    expect(normalizeDate('2026-02-31')).toBeNull();
    expect(normalizeDate('아무날')).toBeNull();
  });

  it('쉼표·원 표시가 붙은 가격을 숫자로 바꾼다', () => {
    expect(parsePrice('1,550,000원')).toBe(1550000);
    expect(parsePrice('')).toBeNull();
    expect(parsePrice('비쌈')).toBeNull();
  });

  it('카테고리와 상태를 한국어로 알아본다', () => {
    expect(matchCategoryKey('전자기기')).toBe('electronics');
    expect(matchCategoryKey('의류')).toBe('fashion');
    expect(matchCategoryKey('우주선')).toBeNull();
    expect(matchStatusKey('사용 중')).toBe('in_use');
    expect(matchStatusKey('???')).toBeNull();
  });
});

describe('일괄 등록 — 값을 임의로 채우지 않고 거절한다', () => {
  it('자산이름이 비면 등록하지 않고 이름 칸을 지목한다', () => {
    const result = prepareBulkImport(`${header}\n${line({ ...filled, name: '' })}`, context);
    expect(result.fatal).toBeNull();
    expect(result.rows[0].asset).toBeNull();
    const issue = result.issues.find((i) => i.field === '자산이름');
    expect(issue?.reason).toBe('missing');
    expect(issue?.rowNumber).toBe(1);
    expect(issue?.column).toBe('A열');
  });

  it('카테고리가 비면 등록하지 않는다 (기타로 채우지 않음)', () => {
    const result = prepareBulkImport(`${header}\n${line({ ...filled, category: '' })}`, context);
    expect(result.rows[0].asset).toBeNull();
    expect(result.issues.some((i) => i.field === '카테고리' && i.reason === 'missing')).toBe(true);
  });

  it('수량이 비면 등록하지 않는다 (1로 채우지 않음)', () => {
    const result = prepareBulkImport(`${header}\n${line({ ...filled, quantity: '' })}`, context);
    expect(result.rows[0].asset).toBeNull();
    expect(result.issues.some((i) => i.field === '수량' && i.reason === 'missing')).toBe(true);
  });

  it('상태가 비면 등록하지 않는다 (사용 중으로 채우지 않음)', () => {
    const result = prepareBulkImport(`${header}\n${line({ ...filled, status: '' })}`, context);
    expect(result.rows[0].asset).toBeNull();
    expect(result.issues.some((i) => i.field === '상태' && i.reason === 'missing')).toBe(true);
  });

  it('구매일을 비우면 오늘로 채우지 않고 그대로 비워 둔다', () => {
    const result = prepareBulkImport(`${header}\n${line(filled)}`, context);
    expect(result.rows[0].asset).not.toBeNull();
    expect(result.rows[0].asset?.purchaseDate).toBeUndefined();
    expect(result.issues.length).toBe(0);
  });

  it('날짜가 이상하면 오늘로 바꾸지 않고 그대로 거절한다', () => {
    const result = prepareBulkImport(`${header}\n${line({ ...filled, purchaseDate: '2026-13-45' })}`, context);
    expect(result.rows[0].asset).toBeNull();
    const issue = result.issues.find((i) => i.field === '구매일');
    expect(issue?.reason).toBe('invalid');
    expect(issue?.rawValue).toBe('2026-13-45');
  });

  it('잘못된 카테고리는 받아 주지 않고 쓸 수 있는 값을 알려 준다', () => {
    const result = prepareBulkImport(`${header}\n${line({ ...filled, category: '우주선' })}`, context);
    expect(result.rows[0].asset).toBeNull();
    const issue = result.issues.find((i) => i.field === '카테고리');
    expect(issue?.reason).toBe('invalid');
    expect(issue?.message).toContain('전자기기');
  });

  it('여러 줄의 문제를 줄마다 따로 모아서 보여 준다', () => {
    const result = prepareBulkImport(
      `${header}\n${line({ name: '아이폰' })}\n${line({ name: '지갑', category: '패션잡화' })}`,
      context,
    );
    expect(result.rows.length).toBe(2);
    expect(result.rows[0].issues.length).toBe(3); // 카테고리·수량·상태
    expect(result.rows[1].issues.length).toBe(2); // 수량·상태
    expect(result.issues.length).toBe(5);
    expect(result.summary.ok).toBe(0);
    expect(result.summary.failed).toBe(2);
    // 문제 안내에는 항상 줄 번호가 붙습니다.
    expect(result.issues.every((i) => i.rowNumber === 1 || i.rowNumber === 2)).toBe(true);
  });

  it('글자가 하나도 없는 줄은 표에서 제외한다', () => {
    const result = prepareBulkImport(`${header}\n${line()}\n${line(filled)}`, context);
    expect(result.rows.length).toBe(1);
    expect(result.summary.ok).toBe(1);
  });

  it('첫 문제에서 멈추지 않고 한 줄의 모든 문제를 모은다', () => {
    const result = prepareBulkImport(`${header}\n${line({ name: '', category: '', quantity: '0', status: '몰라' })}`, context);
    const fields = result.rows[0].issues.map((i) => i.field);
    expect(fields).toContain('자산이름');
    expect(fields).toContain('카테고리');
    expect(fields).toContain('수량');
    expect(fields).toContain('상태');
    expect(result.rows[0].issues.length).toBe(4);
  });
});

describe('일괄 등록 — 파일 전체를 막는 경우', () => {
  it('자산이름 열이 없으면 아무것도 읽지 않는다', () => {
    const result = prepareBulkImport('가격,브랜드\n1000,Apple\n', context);
    expect(result.rows.length).toBe(0);
    expect(result.fatal).toContain('자산이름');
  });

  it('필수 머리글이 빠지면 파일 전체를 거절하고 그 칸 이름을 알려 준다', () => {
    const result = prepareBulkImport('자산이름,구매가격\n아이폰,1000\n', context);
    expect(result.rows.length).toBe(0);
    expect(result.fatal).toContain('카테고리');
    expect(result.fatal).toContain('수량');
    expect(result.fatal).toContain('상태');
    expect(result.fatal).toContain('아무것도 저장하지 않았습니다');
    expect(result.issues.some((i) => i.field === '카테고리' && i.reason === 'header')).toBe(true);
    expect(result.issues.some((i) => i.field === '수량' && i.reason === 'header')).toBe(true);
    expect(result.issues.some((i) => i.field === '상태' && i.reason === 'header')).toBe(true);
  });

  it('데이터 줄이 없으면 이유를 알려 준다', () => {
    const result = prepareBulkImport(header, context);
    expect(result.fatal).toContain('데이터 줄이 없습니다');
  });

  it('줄이 너무 많으면 일부만 등록하지 않고 전부 거절한다', () => {
    const lines = Array.from({ length: MAX_BULK_ROWS + 3 }, (_, i) =>
      line({ ...filled, name: `자산${i}` }),
    );
    const result = prepareBulkImport(`${header}\n${lines.join('\n')}`, context);
    expect(result.rows.length).toBe(0);
    expect(result.fatal).toContain(String(MAX_BULK_ROWS));
  });
});

describe('일괄 등록 — 정상 파일', () => {
  it('모든 칸이 맞으면 그대로 등록한다', () => {
    const result = prepareBulkImport(`${header}\n${line(filled)}`, context);
    expect(result.fatal).toBeNull();
    expect(result.issues.length).toBe(0);
    expect(result.summary.ok).toBe(1);
    const asset = result.rows[0].asset;
    expect(asset?.name).toBe('아이폰 16 프로');
    expect(asset?.category).toBe('electronics');
    expect(asset?.quantity).toBe(1);
    expect(asset?.status).toBe('in_use');
    expect(asset?.purchaseDate).toBeUndefined();
  });

  it('현금·투자자산은 감가상각 값을 넣지 않는다', () => {
    const result = prepareBulkImport(
      `${header}\n${line({ ...filled, name: '비상금', category: '현금·예금' })}`,
      context,
    );
    expect(result.rows[0].asset?.usefulLifeYears).toBeUndefined();
    expect(result.rows[0].asset?.residualValue).toBeUndefined();
  });

  it('일반 자산은 감가상각 기본값(5년·잔존 0)을 넣는다', () => {
    const result = prepareBulkImport(`${header}\n${line(filled)}`, context);
    expect(result.rows[0].asset?.usefulLifeYears).toBe(5);
    expect(result.rows[0].asset?.residualValue).toBe(0);
  });

  it('이미 있는 자산은 중복으로 막는다', () => {
    const existingKeys = [duplicateKey({ name: '아이폰 16 프로', brand: '', model: '' })];
    const result = prepareBulkImport(`${header}\n${line(filled)}`, { ...context, existingKeys });
    expect(result.rows[0].asset).toBeNull();
    expect(result.issues[0].reason).toBe('duplicate');
  });

  it('중복 허용을 켜면 통과한다', () => {
    const existingKeys = [duplicateKey({ name: '아이폰 16 프로' })];
    const result = prepareBulkImport(`${header}\n${line(filled)}`, { ...context, existingKeys, allowDuplicate: true });
    expect(result.issues.length).toBe(0);
    expect(result.summary.ok).toBe(1);
  });
});

describe('일괄 등록 — 양식 파일', () => {
  it('양식을 다시 읽으면 모든 칸이 연결된다', () => {
    const table = parseDelimited(buildTemplateCsv());
    expect(Object.keys(mapHeaders(table[0])).length).toBe(BULK_COLUMNS.length);
    expect(table.length).toBe(3); // 머리글 + 예시 2줄
  });

  it('양식 예시 줄은 고치지 않아도 그대로 등록된다', () => {
    const result = prepareBulkImport(buildTemplateCsv(), { ...context, allowDuplicate: true });
    expect(result.fatal).toBeNull();
    expect(result.issues.length).toBe(0);
    expect(result.rows.length).toBe(2);
    expect(result.rows[0].asset?.name).toBe('아이폰 16 프로');
    expect(result.rows[1].asset?.category).toBe('fashion');
  });
});
