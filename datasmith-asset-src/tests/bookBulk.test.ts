import { describe, expect, it } from 'vitest';
import { checkDrafts, parsePasted, readAmount, readDate, readKind, parseXlsx } from '../lib/bookBulk';
import { buildBookXlsx } from '../lib/bookXlsx';
import { makeEntry, repeatDates, MAX_REPEAT, splitInstallment, installMemo, MAX_MEMO, assetSource, isAssetable, type BookRow } from '../lib/book';

const T = '2026-11-13';
describe('가계부 여러 건 읽기', () => {
  it('날짜 여러 모양', () => {
    expect(readDate('2026-11-13', T)).toBe('2026-11-13');
    expect(readDate('2026.1.5', T)).toBe('2026-01-05');
    expect(readDate('11/3', T)).toBe('2026-11-03');
    expect(readDate('11월 3일', T)).toBe('2026-11-03');
    expect(readDate('20261113', T)).toBe('2026-11-13');
    expect(readDate('46339', T)).toBe('2026-11-13');
    expect(readDate('어제', T)).toBe('2026-11-12');   // v3.19.1 「어제」 읽기
  });
  it('금액·구분', () => {
    expect(readAmount('12,000원').n).toBe(12000);
    expect(readAmount('1.5만원').n).toBe(15000);
    expect(readAmount('-5000')).toEqual({ n: 5000, neg: true });
    expect(readKind('수입')).toBe('income');
    expect(readKind('지출')).toBe('expense');
  });
  it('엑셀에서 붙여 넣은 표(제목 줄 건너뜀)', () => {
    const t = '날짜\t구분\t분류\t금액(원)\t메모\n2026-11-13\t지출\t식비\t12,000\t점심\n2026-11-14\t수입\t급여\t3200000\t11월 월급\n';
    const r = parsePasted(t, T);
    expect(r).toHaveLength(2);
    expect(r[0]).toEqual({ date: '2026-11-13', kind: 'expense', category: 'food', amount: '12000', memo: '점심' });
    expect(r[1].kind).toBe('income'); expect(r[1].category).toBe('salary');
  });
  it('순서가 달라도 날짜·금액을 찾음, 흔한 말은 분류 짐작', () => {
    const r = parsePasted('점심 , 11/13 , 9000', T);
    expect(r[0].date).toBe('2026-11-13'); expect(r[0].amount).toBe('9000'); expect(r[0].category).toBe('food'); expect(parsePasted('물건 , 11/13 , 9000', T)[0].category).toBe('etc');
  });
  it('이미 있는 기록·잘못된 줄 표시', () => {
    const have = [makeEntry({ kind: 'expense', date: T, amount: 12000, category: 'food', memo: '점심' }, 'a')!];
    const c = checkDrafts([{ date: T, kind: 'expense', category: 'food', amount: '12000', memo: '점심' }, { date: '', kind: 'expense', category: 'food', amount: '1', memo: '' }, { date: T, kind: 'income', category: 'salary', amount: '5', memo: '' }], have);
    expect(c[0].dup).toBe(true); expect(c[1].ok).toBe(false); expect(c[2].ok).toBe(true);
  });
  it('내보낸 엑셀 파일을 다시 불러옴', async () => {
    const rows = [makeEntry({ kind: 'expense', date: T, amount: 12000, category: 'food', memo: '점심' }, 'a')!, makeEntry({ kind: 'income', date: '2026-11-01', amount: 3000000, category: 'salary' }, 'b')!];
    const buf = await buildBookXlsx(rows);
    const back = await parseXlsx(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, T);
    expect(back).toHaveLength(2);
    expect(back.find((x) => x.kind === 'income')?.amount).toBe('3000000');
  });
  it('매달 반복 직접 정하기(최대 120달)', () => {
    expect(repeatDates(T, 18)).toHaveLength(18);
    expect(repeatDates(T, 500)).toHaveLength(MAX_REPEAT);
  });
});

describe('무이자 할부 나누기', () => {
  it('합계는 항상 총액과 같고 나머지는 첫 달에', () => {
    expect(splitInstallment(300000, 3)).toEqual([100000, 100000, 100000]);
    expect(splitInstallment(100000, 3)).toEqual([33334, 33333, 33333]);
    for (const [t, n] of [[1234567, 7], [999, 12], [50000, 24]] as const) expect(splitInstallment(t, n).reduce((a, b) => a + b, 0)).toBe(t);
  });
  it('나눌 수 없으면 한 줄', () => {
    expect(splitInstallment(100000, 1)).toEqual([100000]);
    expect(splitInstallment(2, 3)).toEqual([2]);
    expect(splitInstallment(0, 3)).toEqual([]);
  });
  it('메모 표시는 길이 한도 안에서 잘리지 않음', () => {
    expect(installMemo('운동화', 2, 3)).toBe('운동화 (할부 2/3)');
    expect(installMemo('', 1, 3)).toBe('(할부 1/3)');
    const m = installMemo('가'.repeat(200), 12, 12);
    expect(m.length).toBeLessThanOrEqual(MAX_MEMO); expect(m.endsWith('(할부 12/12)')).toBe(true);
  });
});

describe('지출 → 물건: 할부 묶음은 합계로', () => {
  const mk = (id: string, date: string, amount: number, memo: string, category = 'etc') => makeEntry({ kind: 'expense', date, amount, category, memo }, id)!;
  const rows: BookRow[] = [mk('a', '2026-11-18', 81898, '시계 (할부 1/3)'), mk('b', '2026-12-18', 81896, '시계 (할부 2/3)'), mk('c', '2027-01-18', 81896, '시계 (할부 3/3)'), mk('d', '2026-11-18', 50000, '의자')];
  it('어느 줄에서 눌러도 이름 · 총액 · 첫 달 날짜', () => {
    for (const r of rows.slice(0, 3)) expect(assetSource(r as never, rows)).toEqual({ name: '시계', price: 245690, date: '2026-11-18' });
    expect(assetSource(rows[3] as never, rows)).toEqual({ name: '의자', price: 50000, date: '2026-11-18' });
  });
  it('한 줄은 3만 원이 안 돼도 묶음 합계로 물건이 될 수 있음', () => {
    const small: BookRow[] = [mk('x', '2026-11-18', 20000, '이어폰 (할부 1/3)'), mk('y', '2026-12-18', 20000, '이어폰 (할부 2/3)'), mk('z', '2027-01-18', 20000, '이어폰 (할부 3/3)')];
    expect(isAssetable(small[0] as never, small)).toBe(true);
    expect(isAssetable(mk('q', '2026-11-18', 20000, '이어폰') as never, small)).toBe(false);
  });
  it('같은 물건을 다른 달에 또 할부로 사도 섞이지 않음', () => {
    const two: BookRow[] = [...rows, mk('e', '2027-03-18', 81898, '시계 (할부 1/3)'), mk('f', '2027-04-18', 81896, '시계 (할부 2/3)'), mk('g', '2027-05-18', 81896, '시계 (할부 3/3)')];
    expect(assetSource(two[5] as never, two)).toEqual({ name: '시계', price: 245690, date: '2027-03-18' });
  });
});
