-- 1189 되돌리기: 시간대·Everwalk 구분을 끕니다(알림은 다시 한국 시간·한국어, 체험은 모든 가입에). 이용자 기록은 건드리지 않습니다.
-- 알림 함수는 그대로 두고, 그 함수가 묻는 두 도우미가 늘 「한국 시간·Everwalk 아님」이라고 답하게 해 1189 이전과 같게 움직입니다.
create or replace function public.ds_user_tz(p_uid uuid) returns text language sql stable security definer set search_path = public, pg_temp as $f$ select 'Asia/Seoul'::text $f$;
create or replace function public.ds_is_everwalk(p_uid uuid) returns boolean language sql stable security definer set search_path = public, pg_temp as $f$ select false $f$;
create or replace function public.ds_user_lang(p_uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when (select prefs->>'lang' from public.datasmith_user_prefs where user_id = p_uid) = 'en' then 'en' else 'kr' end;
$$;
create or replace function public.trg_free_trial_on_signup()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  begin
    if new.email is not null and exists (select 1 from public.biz_invites i where lower(i.email) = lower(new.email) and i.used_at is null and i.expires_at > now()) then
      return new;
    end if;
  exception when others then null; end;
  begin perform public.datasmith_grant_free_trial(new.id); exception when others then null; end;
  return new;
end $function$;
select '1189 rollback ok' as ok;
