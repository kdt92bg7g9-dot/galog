-- 1231 되돌리기: 가입 때 7일 체험 · DATASMITH 알림을 예전처럼
CREATE OR REPLACE FUNCTION public.trg_free_trial_on_signup()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  begin
    if coalesce(new.raw_user_meta_data->>'app', '') = 'everwalk' then return new; end if;
  exception when others then null; end;
  begin
    if new.email is not null and exists (select 1 from public.biz_invites i where lower(i.email) = lower(new.email) and i.used_at is null and i.expires_at > now()) then
      return new;
    end if;
  exception when others then null; end;
  begin perform public.datasmith_grant_free_trial(new.id); exception when others then null; end;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.os_notify_entitlement()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
  declare lbl text;
  begin
    lbl := case new.service_key when 'asset' then 'Asset' when 'pet' then 'Pet' when 'cv' then 'CV'
                                when 'business' then 'Business' when 'workout' then 'Workout' when 'envelope' then 'Envelope'
                                else new.service_key end;
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
    values (new.user_id, new.service_key, 'entitlement',
      'DATASMITH ' || lbl || ' 이용 권한이 추가됐습니다.',
      case new.source when 'free7' then '7일 무료 체험이 시작됐습니다.'
                      when 'admin' then '운영자가 이용 권한을 추가했습니다.'
                      else '이용 권한이 활성화됐습니다.' end
      || case when new.expires_at is null then '' else ' · 만료: ' || to_char(new.expires_at, 'YYYY-MM-DD HH24:MI') end,
      '/', new.source = 'admin',
      'svc:' || new.user_id || ':' || new.service_key || ':' || coalesce(new.source, 'x'))
    on conflict do nothing;
    return new;
  end $function$;

CREATE OR REPLACE FUNCTION public.os_notify_membership_ins()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  insert into public.datasmith_notifications(user_id, svc, title, body, href, important)
  values (new.user_id, 'os', 'DATASMITH에 오신 것을 환영합니다.',
    '홈 화면에서 쓸 수 있는 서비스를 확인해 보시길 바랍니다.', '/', false);
  return new;
end $function$;
