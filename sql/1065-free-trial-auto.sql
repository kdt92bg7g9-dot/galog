-- 1065 신규 가입자 7일 무료 이용 자동 시작 (서버에서 가입 즉시 · 되돌리기: 1065-free-trial-auto-rollback.sql)
-- 문제: 가입 메일 확인을 인스타그램 등 앱 안 브라우저나 다른 기기에서 하면, 브라우저에 임시로 적어 둔 「free 선택」이 사라져
--       7일 무료 이용이 시작되지 않고 「이용 불가」가 나왔어요. 이제 가입(계정 생성) 순간 서버가 직접 시작해요.
-- 안전: 이미 쓴 계정(livera_free_used)·유료 계정은 건드리지 않아요. 가입 자체는 어떤 오류가 나도 실패하지 않아요.
begin;

create or replace function public.livera_grant_free_trial(p_uid uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  exp timestamptz := now() + interval '7 days';
  svcs text[] := public.counted_services();
  s text;
begin
  if p_uid is null or svcs is null or array_length(svcs, 1) is null then return false; end if;
  if exists (select 1 from public.livera_memberships m
             where m.user_id = p_uid and (m.tier in ('plus','premium','elite','master','super','business') or m.status = 'revoked')) then return false; end if;
  if exists (select 1 from public.livera_free_used f where f.user_id = p_uid) then return false; end if;
  insert into public.livera_free_used(user_id) values (p_uid);
  foreach s in array svcs loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at)
    values (p_uid, s, 'free7', exp)
    on conflict (user_id, service_key) do nothing;
  end loop;
  insert into public.livera_memberships(user_id, tier, status)
  values (p_uid, 'free', 'active')
  on conflict (user_id) do nothing;
  return true;
end $$;
revoke all on function public.livera_grant_free_trial(uuid) from public, anon, authenticated;

create or replace function public.trg_free_trial_on_signup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin perform public.livera_grant_free_trial(new.id); exception when others then null; end;
  return new;
end $$;
revoke all on function public.trg_free_trial_on_signup() from public, anon, authenticated;

drop trigger if exists trg_free_trial_on_signup on auth.users;
create trigger trg_free_trial_on_signup after insert on auth.users
  for each row execute function public.trg_free_trial_on_signup();

-- 이미 가입했는데 무료 이용이 시작되지 못한 계정 복구(유료·이미 쓴 계정·이용 권한이 하나라도 있던 계정은 제외)
with fixed as (
  select u.id from auth.users u
  where not exists (select 1 from public.livera_free_used f where f.user_id = u.id)
    and not exists (select 1 from public.livera_entitlements e where e.user_id = u.id)
    and not exists (select 1 from public.livera_memberships m where m.user_id = u.id and m.tier <> 'free')
)
select count(*) as 복구_대상, count(*) filter (where public.livera_grant_free_trial(id)) as 복구_완료 from fixed;

commit;
