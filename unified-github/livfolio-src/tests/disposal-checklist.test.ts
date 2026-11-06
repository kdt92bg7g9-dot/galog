import { describe, it, expect } from 'vitest';
import { checklistFor, hasCategoryChecklist, GENERIC_SELL_CHECKLIST } from '@/lib/disposalChecklist';
import { DISPOSAL_METHODS, DISPOSAL_METHOD_ORDER } from '@/lib/disposal';
import { CATEGORY_KEYS, CATEGORY_META, migrateAssetCategory, normalizeCategory } from '@/lib/categories';

const text = (list: string[]) => list.join(' | ');

describe('처분 확인 목록 — 자산 종류별', () => {
  it('전자기기 판매는 배터리·초기화 항목을 포함한다', () => {
    const list = checklistFor('sell', 'electronics');
    expect(text(list)).toContain('배터리');
    expect(text(list)).toContain('초기화');
  });

  it('가구 판매에는 배터리·화면 항목이 없고 흔들림·분해 항목이 있다', () => {
    const list = checklistFor('sell', 'furniture');
    expect(text(list)).toContain('흔들림');
    expect(text(list)).toContain('분해');
    expect(text(list)).not.toContain('배터리');
    expect(text(list)).not.toContain('화면');
  });

  it('패션잡화 판매는 옷·가방·신발을 함께 다루고 배터리 항목이 없다', () => {
    const list = checklistFor('sell', 'fashion');
    expect(text(list)).toContain('사이즈');
    expect(text(list)).toContain('잠금장치');
    expect(text(list)).toContain('정품');
    expect(text(list)).not.toContain('배터리');
  });

  it('예전 이름(clothing)으로 저장된 기록도 패션잡화 목록을 쓴다', () => {
    expect(checklistFor('sell', 'clothing')).toEqual(checklistFor('sell', 'fashion'));
    expect(hasCategoryChecklist('sell', 'clothing')).toBe(true);
  });

  it('가전 판매에는 필터·설치 항목이 있다', () => {
    const list = checklistFor('sell', 'appliance');
    expect(text(list)).toContain('필터');
    expect(text(list)).toContain('설치');
  });

  it('문구류·기타는 배터리 항목 없이 일반 목록을 쓴다', () => {
    for (const category of ['stationery', 'other'] as const) {
      const list = checklistFor('sell', category);
      expect(list.length).toBeGreaterThanOrEqual(3);
      expect(text(list)).not.toContain('배터리');
    }
  });

  it('카테고리를 모르면 일반 판매 목록으로 대신한다', () => {
    expect(checklistFor('sell', undefined)).toEqual(GENERIC_SELL_CHECKLIST);
    expect(checklistFor('sell', null)).toEqual(GENERIC_SELL_CHECKLIST);
  });

  it('모든 처분 방법 × 모든 카테고리에서 빈 목록이 나오지 않는다', () => {
    for (const method of DISPOSAL_METHOD_ORDER) {
      for (const category of [...CATEGORY_KEYS, undefined]) {
        const list = checklistFor(method, category);
        expect(list.length).toBeGreaterThanOrEqual(3);
        expect(list.every((item) => item.trim().length > 0)).toBe(true);
        expect(new Set(list).size).toBe(list.length);
      }
    }
  });

  it('기부·재활용·폐기도 카테고리에 따라 문구가 달라진다', () => {
    expect(text(checklistFor('donation', 'fashion'))).toContain('세탁');
    expect(text(checklistFor('donation', 'furniture'))).toContain('운반');
    expect(text(checklistFor('recycle', 'furniture'))).toContain('나사');
    expect(text(checklistFor('discard', 'appliance'))).toContain('폐기물');
  });

  it('카테고리 전용 목록이 있는지 구분할 수 있다', () => {
    expect(hasCategoryChecklist('sell', 'furniture')).toBe(true);
    expect(hasCategoryChecklist('sell', 'cash')).toBe(false);
    expect(hasCategoryChecklist('sell', undefined)).toBe(false);
  });

  it('기존 처분 방법 정의는 그대로 남아 있다(호환)', () => {
    for (const method of DISPOSAL_METHOD_ORDER) {
      expect(DISPOSAL_METHODS[method].checklist.length).toBeGreaterThan(0);
    }
  });
});

describe('카테고리 이름 변경 — 패션잡화', () => {
  it('선택 목록에는 패션잡화가 보이고 예전 이름은 빠진다', () => {
    expect(CATEGORY_KEYS).toContain('fashion');
    expect(CATEGORY_KEYS).not.toContain('clothing');
    expect(CATEGORY_META.fashion.label).toBe('패션잡화');
  });

  it('예전 값은 새 이름으로 바뀌고 모르는 값은 기타로 간다', () => {
    expect(normalizeCategory('clothing')).toBe('fashion');
    expect(normalizeCategory('fashion')).toBe('fashion');
    expect(normalizeCategory('electronics')).toBe('electronics');
    expect(normalizeCategory('없는값')).toBe('other');
    expect(normalizeCategory(undefined)).toBe('other');
  });

  it('예전 이름 라벨도 패션잡화로 보인다(기존 기록 표시용)', () => {
    expect(CATEGORY_META.clothing.label).toBe('패션잡화');
  });
});

describe('예전 기록 이전 — 저장된 자산', () => {
  it('저장된 의류 카테고리 자산이 패션잡화로 읽힌다', () => {
    const old = { id: 'a1', name: '겨울 코트', category: 'clothing', status: 'in_use', quantity: 1 };
    const fixed = migrateAssetCategory(old) as typeof old;
    expect(fixed.category).toBe('fashion');
    expect(fixed.name).toBe('겨울 코트');
    expect(fixed.id).toBe('a1');
  });

  it('새 이름·다른 카테고리는 그대로 둔다', () => {
    expect(migrateAssetCategory({ category: 'fashion' }).category).toBe('fashion');
    expect(migrateAssetCategory({ category: 'furniture' }).category).toBe('furniture');
    expect(migrateAssetCategory({ category: 'cash' }).category).toBe('cash');
  });
});
