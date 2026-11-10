-- 1062 신규 가입 알림 — 새 회원이 가입하면 최고관리자(super_admin)에게만 알림 센터 알림 1건
-- · 받는 사람: user_roles 의 role = 'super_admin' 인 계정만(일반 관리자·회원에게는 가지 않아요).
-- · 내용: 가입 시각 · 가입 방식 · 이메일(앞 글자만 보이게 가림) · 현재 전체 회원 수. 비밀번호 등은 다루지 않아요.
-- · 가입 처리에는 영향을 주지 않아요(알림 단계에서 오류가 나도 가입은 그대로 됩니다).
-- · 알림 센터가 바로 보이도록 알림 표를 실시간 전달 목록(supabase_realtime)에 넣어요(이미 있으면 건너뜀).
-- 되돌리기: sql/1062-signup-alert-rollback.sql
begin;

do $$ begin
  if to_regclass('public.livera_notifications') is null then raise exception '먼저 통합 알림 표(livera_notifications, sql/930)가 필요합니다.'; end if;
  if to_regclass('public.user_roles') is null then raise exception '먼저 권한 표(user_roles, sql/970)가 필요합니다.'; end if;
end $$;

do $$ begin
  if to_regclass('public.livera_notif_events') is not null then
    insert into public.livera_notif_events(service, category, event_key, label) values ('os', '신규 가입', 'signup.new', '신규 가입(최고관리자)')
    on conflict (service, category, event_key) do update set label = excluded.label;
  end if;
end $$;

create or replace function public.ds_signup_alert() returns trigger
language plpgsql security definer set search_path = public, auth, pg_temp as $fn$
declare a record; em text; mk text; prov text; total bigint; ttl text; bd text;
begin
  begin
    em := coalesce(new.email, '');
    mk := case when position('@' in em) > 1 then left(em, 1) || '***' || substr(em, position('@' in em)) else '(이메일 없음)' end;
    prov := case coalesce(new.raw_app_meta_data->>'provider', 'email') when 'email' then '이메일' when 'google' then 'Google' when 'kakao' then '카카오' when 'apple' then 'Apple' else coalesce(new.raw_app_meta_data->>'provider', '이메일') end;
    select count(*) into total from auth.users;
    ttl := '[신규 가입] ' || mk;
    bd := E'새 회원이 가입했어요.\n가입 방식: ' || prov || E'\n가입 시각: ' || to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') || E' (한국 시간)\n전체 회원: ' || total || '명';
    for a in select ur.user_id from public.user_roles ur where ur.role = 'super_admin' and ur.user_id <> new.id loop
      begin
        if to_regprocedure('public.livera_notif_insert(uuid,text,text,text,text,text,text,uuid)') is not null then
          perform public.livera_notif_insert(a.user_id, 'os', ttl, bd, '/admin-members.html', '신규 가입', 'os:signup.new:' || new.id::text, null);
        else
          insert into public.livera_notifications(user_id, svc, title, body, href) values (a.user_id, 'os', ttl, bd, '/admin-members.html');
        end if;
      exception when others then null; end;
    end loop;
  exception when others then null;   -- 알림이 실패해도 가입은 막지 않아요
  end;
  return new;
end $fn$;
revoke all on function public.ds_signup_alert() from public, anon, authenticated;

drop trigger if exists ds_signup_alert on auth.users;
create trigger ds_signup_alert after insert on auth.users for each row execute function public.ds_signup_alert();

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'livera_notifications') then
    alter publication supabase_realtime add table public.livera_notifications;
  end if;
end $$;

commit;
