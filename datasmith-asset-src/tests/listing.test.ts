import { describe, expect, it } from 'vitest';
import { DEFAULT_DELIVERY_NOTE, buildListingDraft, draftGaps } from '@/lib/listing';

describe('판매 글 초안 (v1.2)', () => {
  it('입력한 순서대로 항목이 나온다', () => {
    const text = buildListingDraft({
      name: '테스트',
      purchaseDate: '2026-10-31',
      purchaseChannel: '당근',
      ownerStage: '2차',
      conditionScore: 10,
      conditionNotes: '박스 개봉만 함',
      includes: '본체, 충전기',
      price: 450_000,
      place: '강남역 2번 출구',
      trade: 'direct',
    });
    const order = ['[판매] 테스트', '구매 시기', '구매 채널', '상태:', '상태 설명', '구성품', '가격', '거래 장소', '거래 방식'];
    let last = -1;
    for (const key of order) {
      const at = text.indexOf(key);
      expect(at, key).toBeGreaterThan(last);
      last = at;
    }
  });

  it('구매 채널과 차수를 한 줄에 합친다', () => {
    const text = buildListingDraft({ name: 'x', purchaseChannel: '쿠팡', ownerStage: '1차 (새 제품)' });
    expect(text).toContain('구매 채널: 쿠팡 · 1차 (새 제품)');
  });

  it('비어 있는 항목은 줄 자체를 만들지 않는다', () => {
    const text = buildListingDraft({ name: 'x', conditionScore: 8 });
    expect(text).not.toContain('구매 채널:');
    expect(text).not.toContain('거래 장소:');
    expect(text).not.toContain('브랜드/모델:');
  });

  it('상태·구성품·가격은 비면 확인 필요로 남긴다', () => {
    const text = buildListingDraft({ name: 'x' });
    expect(text).toContain('상태: 확인 필요');
    expect(text).toContain('상태 설명: 확인 필요');
    expect(text).toContain('구성품: 확인 필요');
    expect(text).toContain('가격: 확인 필요');
    expect(draftGaps(text)).toBe(4);
  });

  it('택배를 고르면 노리턴·노클레임 문구가 들어간다', () => {
    const text = buildListingDraft({ name: 'x', trade: 'delivery' });
    expect(text).toContain('노리턴');
    expect(text).toContain('노클레임');
  });

  it('직거래만 고르면 택배 문구가 없다', () => {
    const text = buildListingDraft({ name: 'x', trade: 'direct' });
    expect(text).not.toContain('노리턴');
  });

  it('택배 조건 문구를 직접 고치면 그 문구가 들어간다', () => {
    const text = buildListingDraft({
      name: 'x',
      trade: 'both',
      deliveryNote: '택배는 선불만, 파손 보상 없음',
    });
    expect(text).toContain('택배는 선불만, 파손 보상 없음');
    expect(text).not.toContain(DEFAULT_DELIVERY_NOTE);
  });

  it('무료 나눔은 가격 대신 무료 나눔으로 쓴다', () => {
    const text = buildListingDraft({ name: '책상', isFree: true, conditionScore: 6 });
    expect(text.startsWith('[나눔]')).toBe(true);
    expect(text).toContain('가격: 무료 나눔');
  });

  it('금액은 원 단위 쉼표로 쓴다', () => {
    const text = buildListingDraft({ name: 'x', price: 450_000 });
    expect(text).toContain('가격: 450,000원');
  });
});
