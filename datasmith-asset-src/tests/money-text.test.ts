import { describe, expect, it } from 'vitest';
import { caretAfterDigits, digitsBeforeCaret, formatMoney, moneyToNumber, onlyDigits } from '@/lib/moneyText';

describe('금액 입력 쉼표 (v2.1.6)', () => {
  it('세 자리마다 쉼표를 넣습니다', () => {
    expect(formatMoney('1550000')).toBe('1,550,000');
    expect(formatMoney('1000')).toBe('1,000');
    expect(formatMoney('999')).toBe('999');
    expect(formatMoney('0')).toBe('0');
    expect(formatMoney('')).toBe('');
  });
  it('이미 쉼표가 있어도 두 번 넣지 않습니다', () => {
    expect(formatMoney('1,550,000')).toBe('1,550,000');
  });
  it('저장할 때는 숫자만 남깁니다 (쉼표 없음)', () => {
    expect(onlyDigits('1,550,000원')).toBe('1550000');
    expect(moneyToNumber('1,550,000')).toBe(1550000);
    expect(moneyToNumber('')).toBeNull();
    expect(moneyToNumber('0')).toBe(0);
  });
  it('커서 위치를 숫자 기준으로 기억해 되돌립니다', () => {
    expect(digitsBeforeCaret('1,550', 3)).toBe(2); // "1,5" 까지 → 숫자 2개
    expect(caretAfterDigits('1,550,000', 2)).toBe(3); // "1,5" 뒤
    expect(caretAfterDigits('1,550,000', 0)).toBe(0);
    expect(caretAfterDigits('1,550,000', 7)).toBe(9);
  });
  it('앞자리 0은 지어내지 않고 하나만 남깁니다', () => {
    expect(formatMoney('01550000')).toBe('1,550,000');
  });
});

import { dateText } from '@/lib/dateText';
describe('날짜 글자 (v2.1.7)', () => {
  it('앞자리 0을 떼어 읽기 쉽게 보여 줍니다', () => {
    expect(dateText('2026-11-02')).toBe('2026. 11. 2.');
    expect(dateText('2026-01-09')).toBe('2026. 1. 9.');
    expect(dateText('이상한값')).toBe('이상한값');
  });
});
