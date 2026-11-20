-- [1233 되돌리기]
create or replace function public.trg_free_trial_on_signup()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  begin
    if coalesce(new.raw_user_meta_data->>'app', '') = 'everwalk' then return new; end if;
  exception when others then null; end;
  begin
    insert into public.datasmith_notifications(user_id, svc, title, body, href, important)
    values (new.id, 'os', '가록에 오신 것을 환영합니다.', '홈에서 장부 · 돌봄을 골라 첫 기록을 남겨 보시길 바랍니다.', '/', false);
  exception when others then null; end;
  return new;
end $function$;
