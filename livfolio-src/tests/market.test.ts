import { describe, expect, it } from 'vitest';
import {
  MARKETPLACES,
  DOMESTIC_MARKETPLACES,
  OVERSEAS_MARKETPLACES,
  buildOverseasQuery,
  buildSearchQuery,
  compareWithDepreciation,
  conditionFactor,
  priceStats,
  roundPrice,
  statsSentence,
  suggestPrice,
} from '@/lib/market';
import type { MarketSample } from '@/lib/types';

function s(id: string, price: number, basis: MarketSample['basis'] = 'asking_price'): MarketSample {
  return {
    id,
    assetId: 'a1',
    basis,
    price,
    sourceLabel: '당근',
    collectedAt: '2026-10-31T00:00:00.000Z',
  };
}

describe('검색어 만들기', () => {
  it('브랜드와 모델명을 합친다', () => {
    expect(buildSearchQuery({ name: '아이폰', brand: 'Apple', model: 'iPhone 15 128GB' })).toBe(
      'Apple iPhone 15 128GB',
    );
  });

  it('모델명이 없으면 브랜드 + 이름', () => {
    expect(buildSearchQuery({ name: '에어팟 프로', brand: 'Apple' })).toBe('Apple 에어팟 프로');
  });

  it('브랜드가 없으면 이름만', () => {
    expect(buildSearchQuery({ name: '책상' })).toBe('책상');
  });

  it('이름에 브랜드가 이미 있으면 중복해서 쓰지 않는다', () => {
    expect(buildSearchQuery({ name: 'Apple 아이패드', brand: 'Apple' })).toBe('Apple 아이패드');
  });
});

describe('중고 사이트 링크', () => {
  it('국내 사이트는 9곳, 해외 사이트는 17곳을 제공한다', () => {
    expect(DOMESTIC_MARKETPLACES).toHaveLength(9);
    expect(OVERSEAS_MARKETPLACES).toHaveLength(17);
    expect(MARKETPLACES).toHaveLength(26);
    expect(DOMESTIC_MARKETPLACES.every((m) => !m.overseas)).toBe(true);
    expect(OVERSEAS_MARKETPLACES.every((m) => m.overseas === true)).toBe(true);
  });

  it('국내 주요 사이트 주소가 검색어를 받는다', () => {
    const q = buildSearchQuery({ name: '아이폰 15' });
    const byKey = Object.fromEntries(MARKETPLACES.map((m) => [m.key, m.href(q)]));
    expect(byKey.daangn).toContain('daangn.com/search/');
    expect(byKey.bunjang).toContain('bunjang.co.kr/keywords/');
    expect(byKey.joongna).toContain('joongna.com/search?keyword=');
    expect(byKey.fruitsfamily).toBe('https://fruitsfamily.com/search/%EC%95%84%EC%9D%B4%ED%8F%B0%2015');
    expect(byKey.hellomarket).toContain('hellomarket.com/search?q=');
    expect(byKey.idus).toContain('idus.com/search?keyword=');
    expect(byKey.feelway).toContain('feelway.com/search.php?keyword=');
    expect(byKey.aladin).toContain('SearchTarget=Used');
    expect(byKey.yes24).toContain('domain=USED');
  });

  it('해외 사이트도 검색어를 주소에 넣는다', () => {
    const q = 'iPhone 15';
    for (const m of OVERSEAS_MARKETPLACES) {
      const url = m.href(q);
      expect(url.startsWith('https://')).toBe(true);
      expect(url).toContain('iPhone%2015');
    }
  });

  it('eBay는 판매 완료(실거래)만 보여 준다', () => {
    const ebay = MARKETPLACES.find((m) => m.key === 'ebay')!;
    const url = ebay.href('iPhone 15');
    expect(url).toContain('_nkw=iPhone%2015');
    expect(url).toContain('LH_Sold=1');
    expect(url).toContain('LH_Complete=1');
    expect(ebay.overseas).toBe(true);
  });

  it('일본 메르카리는 판매 완료만, 라쿠마·PayPay·Yahoo도 있다', () => {
    const byKey = Object.fromEntries(MARKETPLACES.map((m) => [m.key, m]));
    expect(byKey.mercari.href('iPhone 15')).toContain('keyword=iPhone%2015&status=sold_out');
    expect(byKey.rakuma.href('iPhone 15')).toContain('fril.jp/s?query=');
    expect(byKey.paypay.href('iPhone 15')).toContain('paypayfleamarket.yahoo.co.jp/search/');
    expect(byKey.yahoo_auction.href('iPhone 15')).toContain('auctions.yahoo.co.jp/search/search?p=');
    expect([byKey.mercari, byKey.rakuma, byKey.paypay, byKey.yahoo_auction].every((m) => m.region === '일본')).toBe(true);
  });

  it('한글 검색어를 주소에 넣을 수 있게 변환한다', () => {
    const url = MARKETPLACES[0].href('아이폰');
    expect(url).toBe('https://www.daangn.com/search/%EC%95%84%EC%9D%B4%ED%8F%B0');
  });

  it('해외 검색어는 브랜드·모델의 영문을 우선 쓴다', () => {
    expect(buildOverseasQuery({ name: '무선 이어폰', brand: 'Sony', model: 'WF-1000XM5' } as never)).toBe(
      'Sony WF-1000XM5',
    );
    expect(buildOverseasQuery({ name: 'AirPods Pro 2' } as never)).toBe('AirPods Pro 2');
    expect(buildOverseasQuery({ name: '가죽 가방', brand: '코치' } as never)).toBe('코치');
  });
});

describe('시세 통계', () => {
  it('값이 없으면 0으로 안전하게 돌려준다', () => {
    const st = priceStats([]);
    expect(st.count).toBe(0);
    expect(st.median).toBe(0);
  });

  it('개수가 홀수면 가운데 값이 중앙값', () => {
    const st = priceStats([s('1', 400000), s('2', 500000), s('3', 600000)]);
    expect(st.median).toBe(500000);
    expect(st.min).toBe(400000);
    expect(st.max).toBe(600000);
  });

  it('개수가 짝수면 가운데 두 값의 평균', () => {
    const st = priceStats([s('1', 400000), s('2', 500000), s('3', 600000), s('4', 700000)]);
    expect(st.median).toBe(550000);
  });

  it('제외 표시한 값은 통계에서 뺀다', () => {
    const sample = s('2', 500000);
    sample.excluded = true;
    const st = priceStats([s('1', 400000), sample, s('3', 600000)]);
    expect(st.count).toBe(2);
    expect(st.median).toBe(500000);
    expect(st.excludedCount).toBe(1);
  });

  it('내 감가상각 계산값은 시세 통계에 섞지 않는다', () => {
    const st = priceStats([s('1', 500000), s('2', 300000, 'internal_depreciation')]);
    expect(st.count).toBe(1);
    expect(st.median).toBe(500000);
  });

  it('0원·음수는 통계에서 뺀다', () => {
    const st = priceStats([s('1', 500000), s('2', 0), s('3', -1000)]);
    expect(st.count).toBe(1);
  });

  it('믿을 수 있는 정도: 5개 이상 + 실거래 2개 이상이면 높음', () => {
    const st = priceStats([
      s('1', 400000, 'confirmed_deal'),
      s('2', 450000, 'confirmed_deal'),
      s('3', 500000),
      s('4', 520000),
      s('5', 480000),
    ]);
    expect(st.reliability).toBe('높음');
    expect(st.count).toBe(5);
  });

  it('1~2개면 낮음', () => {
    expect(priceStats([s('1', 1000)]).reliability).toBe('낮음');
  });

  it('너무 튀는 값을 표시한다', () => {
    const st = priceStats([
      s('1', 100000),
      s('2', 105000),
      s('3', 110000),
      s('4', 108000),
      s('5', 900000),
    ]);
    expect(st.outlierIds.length).toBeGreaterThan(0);
  });

  it('한 줄 요약을 만든다', () => {
    const st = priceStats([s('1', 400000), s('2', 500000), s('3', 600000)]);
    expect(statsSentence(st)).toContain('400,000원 ~ 600,000원');
    expect(statsSentence(st)).toContain('500,000원');
  });
});

describe('제안 가격', () => {
  it('상태 10점은 시세 그대로', () => {
    expect(conditionFactor(10)).toBe(1);
  });

  it('상태가 낮을수록 비율이 내려간다', () => {
    expect(conditionFactor(8)).toBeLessThan(conditionFactor(9));
    expect(conditionFactor(5)).toBeLessThan(conditionFactor(8));
  });

  it('부르는 값은 기준보다 조금 높고, 빨리 팔 값은 낮다', () => {
    const st = priceStats([s('1', 500000), s('2', 500000), s('3', 500000)]);
    const sug = suggestPrice(st, 10);
    expect(sug).not.toBeNull();
    expect(sug!.ask).toBeGreaterThan(sug!.base);
    expect(sug!.quick).toBeLessThan(sug!.base);
  });

  it('시세가 없으면 제안하지 않는다', () => {
    expect(suggestPrice(priceStats([]), 8)).toBeNull();
  });

  it('보기 좋은 숫자로 반올림한다', () => {
    expect(roundPrice(453217)).toBe(455000);
    expect(roundPrice(7532)).toBe(8000);
  });
});

describe('내 계산값과 비교', () => {
  it('시세가 더 높으면 차이를 양수로 알려 준다', () => {
    const st = priceStats([s('1', 600000), s('2', 600000), s('3', 600000)]);
    const c = compareWithDepreciation(st, 500000);
    expect(c!.diff).toBe(100000);
    expect(c!.marketHigher).toBe(true);
    expect(c!.percent).toBe(20);
  });

  it('계산값이 없으면 null', () => {
    const st = priceStats([s('1', 600000)]);
    expect(compareWithDepreciation(st, null)).toBeNull();
  });
});
