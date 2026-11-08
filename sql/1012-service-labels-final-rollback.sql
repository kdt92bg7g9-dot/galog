-- [1012 롤백] 이용 권한 알림 문구를 973 시점(Business 문구 없음)으로 되돌립니다.
create or replace function public.os_notify_entitlement() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text;
begin
  select case new.service_key when 'livfolio' then 'DATASMITH Asset' when 'moapet' then 'DATASMITH Pet'
         when 'resume' then 'DATASMITH CV' else new.service_key end into lbl;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, new.service_key, 'entitlement',
    lbl || ' 이용 권한이 추가되었습니다.',
    case new.source when 'free7' then '7일 무료 체험이 시작되었습니다.'
                    when 'admin' then '운영자가 이용 권한을 부여했습니다.'
                    else '이용 권한이 활성화되었습니다.' end
    || case when new.expires_at is null then '' else ' · 만료: ' || to_char(new.expires_at, 'YYYY-MM-DD HH24:MI') end,
    '/', new.source = 'admin',
    'svc:' || new.user_id || ':' || new.service_key || ':' || coalesce(new.source, 'x'))
  on conflict do nothing;
  return new;
end $$;
