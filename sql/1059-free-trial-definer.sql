-- 1059 Free 7일 체험 시작 오류 수정: "new row violates row-level security policy for table livera_free_used"
-- 원인: start_free_trial 이 「호출한 사람 권한(invoker)」으로 돌아, 회원이 직접 쓸 수 없는 표(무료 사용 기록·권한·등급)에 쓰다가 막힘.
-- 조치: 「서버 권한(definer)」으로 바꿈. 로그인 확인(auth.uid())·1회 제한·기존 유료 회원 보호 조건은 그대로. 회원 데이터는 바꾸지 않아요. 재실행 안전.
-- 되돌리기: sql/1059-free-trial-definer-rollback.sql
begin;
create or replace function public.start_free_trial(p_service text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  exp timestamptz := now() + interval '7 days';
  svcs text[] := public.counted_services();
  s text;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if svcs is null or array_length(svcs, 1) is null then raise exception 'INVALID_SERVICE'; end if;
  if exists (select 1 from public.livera_memberships m
             where m.user_id = uid and m.tier in ('plus','premium','elite','master','super')
               and m.status in ('active','grandfathered')) then
    raise exception 'MEMBERSHIP_EXISTS';
  end if;
  if exists (select 1 from public.livera_free_used f where f.user_id = uid) then
    raise exception 'FREE_ALREADY_USED';
  end if;
  insert into public.livera_free_used(user_id) values (uid);
  foreach s in array svcs loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at)
    values (uid, s, 'free7', exp)
    on conflict (user_id, service_key) do update
      set source = 'free7', expires_at = exp
      where public.livera_entitlements.source = 'free7';
  end loop;
  insert into public.livera_memberships(user_id, tier, status)
  values (uid, 'free', 'active')
  on conflict (user_id) do update set tier = 'free', updated_at = now()
    where public.livera_memberships.tier = 'free';
  return json_build_object('services', to_json(svcs), 'expires_at', exp);
end $$;
revoke all on function public.start_free_trial(text) from public;
grant execute on function public.start_free_trial(text) to authenticated;
commit;
