-- 1082 새 기기 로그인 알림 — 처음 보는 기기에서 로그인하면 본인 알림 센터에 알림 1건
-- · 기기 구분: 로그인 때 기록되는 접속 환경 문자열(user agent)에서 숫자(버전)를 뺀 값의 해시만 보관해요(원문·IP는 저장하지 않아요).
-- · 처음 한 번은 조용히 기록만 해요(기존 회원이 이 SQL 직후 첫 로그인에서 알림을 받지 않도록). 두 번째 새 기기부터 알림이 가요.
-- · 알림이 실패해도 로그인은 절대 막지 않아요(오류는 삼킴). 표는 앱(API)으로 읽거나 쓸 수 없어요(권한 없음).
-- · 계정을 삭제하면 이 기록도 함께 삭제돼요.
-- 되돌리기: sql/1082-login-device-alert-rollback.sql
begin;

do $$ begin
  if to_regclass('public.datasmith_notifications') is null then raise exception '먼저 통합 알림 표(datasmith_notifications)가 필요합니다.'; end if;
  if to_regclass('auth.sessions') is null then raise exception 'auth.sessions 표를 찾지 못해 중단합니다.'; end if;
end $$;

create table if not exists public.datasmith_login_devices (
  user_id  uuid not null references auth.users(id) on delete cascade,
  fp       text not null,
  label    text,
  first_at timestamptz not null default now(),
  last_at  timestamptz not null default now(),
  primary key (user_id, fp)
);
alter table public.datasmith_login_devices enable row level security;
revoke all on public.datasmith_login_devices from public, anon, authenticated;

do $$ begin
  if to_regclass('public.datasmith_notif_events') is not null then
    insert into public.datasmith_notif_events(service, category, event_key, label) values ('os', '보안', 'login.newdevice', '새 기기 로그인')
    on conflict (service, category, event_key) do update set label = excluded.label;
  end if;
end $$;

create or replace function public.ds_login_device_alert() returns trigger
language plpgsql security definer set search_path = public, auth, pg_temp as $fn$
declare j jsonb; v_uid uuid; v_ua text; v_fp text; v_label text; v_known int; v_seen boolean; v_ttl text; v_bd text;
begin
  begin
    j := to_jsonb(new);
    v_uid := nullif(j->>'user_id', '')::uuid;
    if v_uid is null then return new; end if;
    v_ua := coalesce(j->>'user_agent', '');
    v_fp := md5(lower(regexp_replace(v_ua, '[0-9._]+', '', 'g')));
    v_label := case when v_ua ~* 'iphone|ipad' then 'iPhone·iPad' when v_ua ~* 'android' then 'Android'
                    when v_ua ~* 'windows' then 'Windows' when v_ua ~* 'mac os|macintosh' then 'Mac'
                    when v_ua ~* 'linux' then 'Linux' else '알 수 없는 기기' end;
    select count(*) into v_known from public.datasmith_login_devices where user_id = v_uid;
    select exists(select 1 from public.datasmith_login_devices where user_id = v_uid and fp = v_fp) into v_seen;
    if v_seen then
      update public.datasmith_login_devices set last_at = now() where user_id = v_uid and fp = v_fp;
    else
      insert into public.datasmith_login_devices(user_id, fp, label) values (v_uid, v_fp, v_label) on conflict do nothing;
      if v_known > 0 then
        v_ttl := '[보안] 새 기기에서 로그인했어요';
        v_bd := E'처음 보는 기기에서 로그인했어요.\n기기: ' || v_label || E'\n시각: ' || to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') || E' (한국 시간)\n본인이 아니라면 「내 계정」에서 「다른 모든 기기에서 로그아웃」을 누르고 비밀번호를 바꿔 주세요.';
        begin
          if to_regprocedure('public.datasmith_notif_insert(uuid,text,text,text,text,text,text,uuid)') is not null then
            perform public.datasmith_notif_insert(v_uid, 'os', v_ttl, v_bd, '/account.html', '보안', 'os:login.newdevice:' || coalesce(j->>'id', gen_random_uuid()::text), null);
          else
            insert into public.datasmith_notifications(user_id, svc, title, body, href) values (v_uid, 'os', v_ttl, v_bd, '/account.html');
          end if;
        exception when others then null; end;
      end if;
    end if;
  exception when others then null;   -- 어떤 오류도 로그인을 막지 않아요
  end;
  return new;
end $fn$;
revoke all on function public.ds_login_device_alert() from public, anon, authenticated;

drop trigger if exists ds_login_device_alert on auth.sessions;
create trigger ds_login_device_alert after insert on auth.sessions for each row execute function public.ds_login_device_alert();

commit;
