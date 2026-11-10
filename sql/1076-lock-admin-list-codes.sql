-- ============================================================
-- 1076-lock-admin-list-codes.sql  (v3.5.1) — 일반 계정이 Redeem Code 목록을 받던 문제 차단
-- 원인: 운영 DB 의 admin_list_codes() 가 호출자 권한이 아닌 높은 권한으로 동작해 RLS(관리자만 허용)를 우회했습니다(운영 점검 결과: 표 직접 조회 0건 · 함수 호출 2건).
-- 조치: 함수 맨 앞에 「관리자 확인」을 넣어 관리자가 아니면 빈 목록 [] 만 돌려주게 하고(회원 이메일 조회를 위해 서버 권한 방식은 유지), 익명(로그인 안 한 사용자)의 실행 권한을 회수합니다.
-- · 관리자 화면 동작은 그대로(관리자는 전체 목록, 일반 계정은 빈 목록 []). 데이터·표는 바꾸지 않습니다. 여러 번 실행해도 안전.
-- · 되돌리기: 필요 없음(이전 동작은 보안 결함이었음).
-- ============================================================
create or replace function public.admin_list_codes()
returns json language plpgsql stable security definer set search_path = public as $f$
begin
  if not coalesce(public.datasmith_is_admin(), false) then
    return '[]'::json;
  end if;
  return (
    select coalesce(json_agg(x order by x.created_at desc), '[]'::json)
    from (
      select c.id, c.code, c.tier, c.max_uses, c.used_count, c.duration_days,
             c.expires_at, c.status, c.note, c.created_at,
             (select count(*) from public.datasmith_redeem_uses u where u.code_id = c.id) as use_records,
             (select coalesce(json_agg(json_build_object('email', au.email, 'used_at', u.used_at, 'services', u.services)
                       order by u.used_at desc), '[]'::json)
                from public.datasmith_redeem_uses u
                join auth.users au on au.id = u.user_id
               where u.code_id = c.id) as users
      from public.datasmith_redeem_codes c
    ) x);
end $f$;
revoke all on function public.admin_list_codes() from public, anon;
grant execute on function public.admin_list_codes() to authenticated;
