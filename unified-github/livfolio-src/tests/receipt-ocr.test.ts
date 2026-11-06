import { describe, expect, it } from 'vitest';
import { extractReceiptFields } from '../lib/receiptOcr';

describe('extractReceiptFields', () => {
  it('영수증 형태에서 이름·가격·구매일·카테고리를 찾습니다', () => {
    const text = [
      '쿠팡 로고',
      '주문일자 2026. 11. 01',
      '삼성전자 리콩 무선 청소기',
      '수량 1',
      '결제 금액 39,800원',
      '합계 39,800원',
    ].join('\n');
    const fields = extractReceiptFields(text, new Date('2026-11-05T00:00:00Z'));
    expect(fields.date).toBe('2026-11-01');
    expect(fields.price).toBe(39800);
    expect(fields.name).toContain('청소기');
    expect(fields.category).toBe('appliance');
    expect(fields.vendor).toBe('쿠팡');
    expect(fields.brand).toBe('삼성전자');
    expect(fields.model).toBe('리콩 무선 청소기');
  });

  it('연도 없는 날짜는 올해로 읽습니다', () => {
    const fields = extractReceiptFields(
      '나이키 에어포스 운동화\n11월 2일\n129,000원',
      new Date('2026-11-05T00:00:00Z'),
    );
    expect(fields.date).toBe('2026-11-02');
    expect(fields.price).toBe(129000);
    expect(fields.category).toBe('fashion');
    expect(fields.brand).toBe('나이키');
    expect(fields.model).toBe('에어포스 운동화');
    expect(fields.vendor).toBeNull();
  });

  it('미래 날짜는 구매일로 쓰지 않습니다', () => {
    const fields = extractReceiptFields(
      '주문일자 2027. 01. 01\n볼펜 12세트\n3,900원',
      new Date('2026-11-05T00:00:00Z'),
    );
    expect(fields.date).toBeNull();
    expect(fields.price).toBe(3900);
  });

  it('값이 전혀 없으면 null을 돌려줍니다', () => {
    const fields = extractReceiptFields('');
    expect(fields.name).toBeNull();
    expect(fields.price).toBeNull();
    expect(fields.date).toBeNull();
    expect(fields.category).toBeNull();
  });
});
