// =====================================================================
// v2.2.0 사용자간 양도 검사
//
// 세 가지를 확인합니다.
//  1) 넘길 수 있는 처분 방법 / 넘길 수 없는 방법과 그 이유
//  2) 서버 RLS 와 같은 규칙으로 '제3자는 그 줄을 볼 수 없다'를 판정
//  3) SQL 파일이 실제로 그 규칙(RLS·정책·권한)을 담고 있는지
// =====================================================================
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { canHandoff, canSeeTransfer, checkEmail, handoffBlockedReason, remainingText } from '../lib/transfer';

const SQL_PATH = join(process.cwd(), 'supabase/migrations/202611020004_transfer.sql');
const EDITOR_PATH = join(process.cwd(), 'supabase/sql-editor/LIVFOLIO_SQL_08_사용자간_양도.sql');
const sql = readFileSync(SQL_PATH, 'utf-8');

describe('어떤 처분이 양도가 되는가', () => {
  it('판매·보상판매·지인 양도는 넘길 수 있다', () => {
    expect(canHandoff('sell')).toBe(true);
    expect(canHandoff('trade_in')).toBe(true);
    expect(canHandoff('private_transfer')).toBe(true);
  });

  it('대여는 소유권이 내게 남으므로 넘기지 않는다', () => {
    expect(canHandoff('lend')).toBe(false);
    expect(handoffBlockedReason('lend')).toContain('소유권');
  });

  it('기부·폐기·재활용·반품도 넘기지 않는다', () => {
    for (const m of ['donation', 'discard', 'recycle', 'return_refund'] as const) {
      expect(canHandoff(m)).toBe(false);
      expect(handoffBlockedReason(m).length).toBeGreaterThan(5);
    }
  });

  it('넘길 수 있으면 막는 이유가 없다', () => {
    expect(handoffBlockedReason('sell')).toBe('');
  });
});

describe('누가 그 양도를 볼 수 있는가 (서버 RLS 와 같은 규칙)', () => {
  const A = 'aaaa-1111';
  const B = 'bbbb-2222';
  const C = 'cccc-3333';
  const row = { fromUser: A, toUser: null as string | null, toEmail: 'b@example.com' };

  it('보낸 사람은 볼 수 있다', () => {
    expect(canSeeTransfer(row, { userId: A, email: 'a@example.com' })).toBe(true);
  });

  it('받는 사람은 이메일이 맞으면 볼 수 있다', () => {
    expect(canSeeTransfer(row, { userId: B, email: 'B@Example.com' })).toBe(true);
  });

  it('제3자는 볼 수 없다', () => {
    expect(canSeeTransfer(row, { userId: C, email: 'c@example.com' })).toBe(false);
  });

  it('계정 번호가 찍힌 뒤에도 받는 사람만 본다', () => {
    const accepted = { fromUser: A, toUser: B, toEmail: 'b@example.com' };
    expect(canSeeTransfer(accepted, { userId: B, email: 'b@example.com' })).toBe(true);
    expect(canSeeTransfer(accepted, { userId: C, email: 'c@example.com' })).toBe(false);
  });

  it('로그인하지 않으면 아무것도 못 본다', () => {
    expect(canSeeTransfer(row, { userId: '', email: '' })).toBe(false);
  });
});

describe('이메일·남은 기간', () => {
  it('형식이 틀리면 이유를 알려 준다', () => {
    expect(checkEmail('').ok).toBe(false);
    expect(checkEmail('not-an-email').ok).toBe(false);
    expect(checkEmail(' B@Example.com ').ok && (checkEmail(' B@Example.com ') as { data: string }).data).toBe(
      'b@example.com',
    );
  });

  it('7일이 지나면 만료로 표시한다', () => {
    const now = Date.parse('2026-11-10T00:00:00Z');
    expect(remainingText('2026-11-04T00:00:00Z', now)).toBe('오늘까지');
    expect(remainingText('2026-11-03T00:00:00Z', now)).toBe('만료');
    expect(remainingText('2026-11-07T00:00:00Z', now)).toBe('4일 남음');
  });
});

describe('서버 준비 SQL', () => {
  for (const path of [SQL_PATH, EDITOR_PATH]) {
    const text = path === SQL_PATH ? sql : readFileSync(path, 'utf-8');
    const name = path.split('/').pop();

    it(`${name}: 표에 RLS 를 켠다`, () => {
      expect(text).toContain('create table if not exists public.asset_transfers');
      expect(text).toContain('alter table public.asset_transfers enable row level security');
    });

    it(`${name}: 조회는 보낸 사람·받는 사람으로만 제한한다`, () => {
      const select = text.slice(text.indexOf('create policy asset_transfer_select'));
      const body = select.slice(0, select.indexOf(');'));
      expect(body).toContain('from_user = auth.uid()');
      expect(body).toContain('to_user = auth.uid()');
      expect(body).toContain("lower(to_email) = lower(coalesce(auth.jwt() ->> 'email', ''))");
      expect(body).not.toMatch(/using\s*\(\s*true\s*\)/);
    });

    it(`${name}: 표를 직접 고치지 못하게 막는다`, () => {
      expect(text).toContain('revoke all on public.asset_transfers from anon, authenticated');
      expect(text).toContain('grant select on public.asset_transfers to authenticated');
      expect(text).not.toMatch(/grant (insert|update|delete)[^;]*on public\.asset_transfers/i);
    });

    it(`${name}: 가격·구매처·메모·사진은 넘기지 않는다`, () => {
      const snap = text.slice(text.indexOf("jsonb_build_object(\n      'name'"), text.indexOf('nullif(btrim'));
      expect(snap).not.toContain('purchasePrice');
      expect(snap).not.toContain('purchaseVendor');
      expect(snap).not.toContain('serialNumber');
      expect(snap).not.toContain('photoUrl');
    });

    it(`${name}: 함수 5개와 권한 설정이 있다`, () => {
      for (const fn of ['transfer_send', 'transfer_list', 'transfer_accept', 'transfer_decline', 'transfer_cancel']) {
        expect(text).toContain(`function public.${fn}`);
        expect(text).toContain(`grant execute on function public.${fn}`);
      }
    });
  }
});
