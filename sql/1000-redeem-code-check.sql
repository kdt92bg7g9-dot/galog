-- =====================================================================
-- DATASMITH v2.37.2 — 1000-redeem-code-check.sql  (필수 · 유료 멤버십 가입 시 Redeem Code 사전 확인)
-- 가입 화면에서 코드를 입력했을 때, 계정을 만들기 전에 "이 코드가 유효하고 선택한 등급과 맞는지"만 확인합니다.
-- · 코드를 사용 처리(소진)하지 않습니다. 실제 활성화는 기존대로 로그인 후 redeem_code 가 수행합니다.
-- · 함수 1개만 추가합니다. 기존 테이블·데이터·RLS·인증은 건드리지 않습니다.
-- · 실행하지 않으면 유료(Plus·Premium·Elite) 멤버십 가입은 진행되지 않습니다(잘못된 코드를 통과시키지 않기 위함). Free 가입은 영향 없음.
-- · 되돌리기: 맨 아래 [ROLLBACK] 또는 sql/1000-redeem-code-check-rollback.sql
-- =====================================================================
create or replace function public.redeem_code_check(p_code text, p_tier text)
returns json language plpgsql stable security definer set search_path = public as $$
declare c public.livera_redeem_codes%rowtype;
begin
  if p_tier is null or p_tier not in ('plus','premium','elite') then
    return json_build_object('ok', false, 'reason', 'TIER_MISMATCH');
  end if;
  if p_code is null or length(btrim(p_code)) < 8 then
    return json_build_object('ok', false, 'reason', 'CODE_INVALID');
  end if;
  select * into c from public.livera_redeem_codes where code = upper(btrim(p_code));
  if not found or c.status <> 'active' then
    return json_build_object('ok', false, 'reason', 'CODE_INVALID');
  end if;
  if c.expires_at is not null and c.expires_at < now() then
    return json_build_object('ok', false, 'reason', 'CODE_EXPIRED');
  end if;
  if c.used_count >= c.max_uses then
    return json_build_object('ok', false, 'reason', 'CODE_USED_UP');
  end if;
  if c.tier <> p_tier then
    return json_build_object('ok', false, 'reason', 'TIER_MISMATCH');
  end if;
  return json_build_object('ok', true);
end $$;
revoke all on function public.redeem_code_check(text, text) from public;
grant execute on function public.redeem_code_check(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- [ROLLBACK]
-- drop function if exists public.redeem_code_check(text, text);
-- ---------------------------------------------------------------------
