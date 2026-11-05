// =====================================================================
// v2.1.5 '사람을 골라 공유' 검사
//
// 두 가지를 확인합니다.
//  1) 화면이 서버 응답(누구에게 보냈는지)을 제대로 읽는지
//  2) 서버 준비 SQL 파일이 빠짐없이 들어 있는지 (파일에 함수가 없어서
//     안내 문구가 계속 뜨던 문제를 다시 만들지 않기 위해)
// =====================================================================
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { audienceText, normalizeShareMap, scopeOf, shareLabel } from '../lib/household';

const MIGRATION = join(process.cwd(), 'supabase/migrations/202611020003_share_to.sql');
const EDITOR = join(process.cwd(), 'supabase/SQL_EDITOR_v2.1.5_SHARE_TO.sql');

describe('공유 받는 사람 읽기', () => {
  it('서버가 준 사람 목록을 그대로 보관한다', () => {
    const map = normalizeShareMap({
      a1: { asset: true, fixedCost: false, members: ['u1', 'u2'] },
    });
    expect(map.a1.members).toEqual(['u1', 'u2']);
    expect(scopeOf(map, 'a1')).toEqual({ asset: true, fixedCost: false, members: ['u1', 'u2'] });
  });

  it('사람 목록이 없으면 예전 기록으로 보고 전원 공유로 읽는다', () => {
    const map = normalizeShareMap({ a1: { asset: true, fixedCost: true } });
    expect(map.a1.members).toBeUndefined();
    expect(shareLabel(map.a1)).toBe('공동');
  });

  it('이상한 사람 값은 버린다', () => {
    const map = normalizeShareMap({
      a1: { asset: true, fixedCost: false, members: ['u1', 3, '', 'x'.repeat(200)] },
    });
    expect(map.a1.members).toEqual(['u1']);
  });

  it('빈 목록은 전원과 같은 뜻이므로 비워 둔다', () => {
    const map = normalizeShareMap({ a1: { asset: true, fixedCost: false, members: [] } });
    expect(map.a1.members).toBeUndefined();
  });

  it('받는 사람 수를 사람이 읽는 말로 바꾼다', () => {
    expect(audienceText(0, 0)).toBe('함께 쓰는 사람 없음');
    expect(audienceText(0, 2)).toBe('나만 보기');
    expect(audienceText(1, 2)).toBe('1명');
    expect(audienceText(2, 2)).toBe('전원 2명');
  });
});

describe('서버 준비 SQL', () => {
  for (const path of [MIGRATION, EDITOR]) {
    const sql = readFileSync(path, 'utf-8');

    it(`${path.split('/').pop()} 에 사람별 공유 함수가 있다`, () => {
      expect(sql).toContain('create or replace function public.household_share_to');
      expect(sql).toContain('p_members uuid[]');
      expect(sql).toContain('grant execute on function public.household_share_to');
    });

    it(`${path.split('/').pop()} 이 공유 지도에 받는 사람을 담는다`, () => {
      expect(sql).toContain('create or replace function public.household_share_map');
      expect(sql).toContain("'members', members");
    });

    it(`${path.split('/').pop()} 은 여러 번 실행해도 안전하다`, () => {
      expect(sql).not.toMatch(/drop table/i);
      expect(sql).not.toMatch(/delete from public\.shared_items\s*;/i);
    });
  }
});
