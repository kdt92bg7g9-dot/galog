-- =====================================================================
-- DATASMITH v3.3.23 — 1055-error-report.sql  (「DATASMITH팀에 보고하기」 — 선택)
-- ■ 하는 일
--   화면에서 실패 메시지가 뜰 때 이용자가 「DATASMITH팀에 보고하기」를 누르면, 문제가 된 정보(오류 메시지·코드·실패한 요청)를
--   표에 기록하고 최고관리자에게 알림 + 이메일(15~30분 주기 발송기)로 보냅니다. 이메일은 정해진 보고 양식이며, 추가 정보를 묻지 않습니다.
--   ds_error_reports 표 : 접수 기록(직접 접근 불가, 최고관리자 목록 함수로만 열람, 6개월 뒤 자동 삭제)
--   ds_error_report(...) : 로그인한 회원이 보고 접수 (1시간 6건 제한, 글자 수 제한)
--   ds_error_report_list(...) : 최고관리자 목록
-- ■ 먼저 필요: 알림 표(sql/930), 최고관리자 함수(livera_is_super_admin). sql/1053 은 없어도 됩니다.
-- ■ 건드리지 않는 것: 기존 표·함수·서비스 데이터. ■ 재실행 안전. ■ 되돌리기: sql/1055-error-report-rollback.sql
-- =====================================================================
do $$ begin
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(livera_is_super_admin)가 필요합니다.'; end if;
  if to_regclass('public.livera_notifications') is null then raise exception '먼저 통합 알림 표(livera_notifications, sql/930)가 필요합니다.'; end if;
end $$;

create table if not exists public.ds_error_reports (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  service    text,
  page       text,
  version    text,
  message    text,
  code       text,
  request    text,
  env        text,
  created_at timestamptz not null default now()
);
create index if not exists ds_error_reports_created on public.ds_error_reports (created_at desc);
alter table public.ds_error_reports enable row level security;
revoke all on public.ds_error_reports from anon, authenticated;

do $$ begin
  if to_regclass('public.livera_notif_events') is not null then
    insert into public.livera_notif_events(service, category, event_key, label) values
      ('os', '오류 보고', 'report.error', '오류 보고 접수(관리자)')
    on conflict (service, category, event_key) do update set label = excluded.label;
  end if;
end $$;

create or replace function public.ds_report_notify(p_to uuid, p_title text, p_body text, p_href text, p_eid text)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  if p_to is null then return; end if;
  begin
    if to_regprocedure('public.livera_notif_insert(uuid,text,text,text,text,text,text,uuid)') is not null then
      perform public.livera_notif_insert(p_to, 'os', p_title, p_body, p_href, '오류 보고', p_eid, auth.uid());
    else
      insert into public.livera_notifications(user_id, svc, title, body, href) values (p_to, 'os', p_title, p_body, p_href);
    end if;
  exception when others then return; end;
end $fn$;
revoke all on function public.ds_report_notify(uuid,text,text,text,text) from public, anon, authenticated;

create or replace function public.ds_error_report(p_service text, p_page text, p_version text, p_message text, p_code text, p_request text, p_env text)
returns uuid language plpgsql security definer set search_path = public as $fn$
declare me uuid := auth.uid(); rid uuid; a record; body text; svc text; msg text; ttl text;
begin
  if me is null then raise exception 'NEED_LOGIN'; end if;
  if (select count(*) from public.ds_error_reports where user_id = me and created_at > now() - interval '1 hour') >= 6 then
    raise exception 'RATE_LIMITED';
  end if;
  svc := case when coalesce(p_service,'') ~ '^[a-z]{2,20}$' then p_service else 'os' end;
  msg := left(btrim(coalesce(p_message,'')), 300);
  if msg = '' then raise exception 'BAD_BODY'; end if;
  insert into public.ds_error_reports(user_id, service, page, version, message, code, request, env)
    values (me, svc, left(p_page, 200), left(p_version, 20), msg, left(p_code, 1800), left(p_request, 600), left(p_env, 240))
    returning id into rid;
  -- 6개월 지난 접수는 지움
  delete from public.ds_error_reports where created_at < now() - interval '6 months';
  ttl := '[오류 보고] ' || upper(svc) || ' · ' || left(regexp_replace(msg, '\s+', ' ', 'g'), 40);
  body := E'■ 증상\n' || msg
       || E'\n\n■ 위치\n서비스: ' || upper(svc) || E'\n화면: ' || coalesce(left(p_page, 200), '-') || E'\n앱 버전: ' || coalesce(left(p_version, 20), '-')
       || E'\n접수 시각: ' || to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') || ' (한국 시간)'
       || E'\n\n■ 문제가 된 코드\n' || coalesce(nullif(left(p_code, 1800), ''), '(잡힌 코드 없음)')
       || E'\n\n■ 실패한 요청\n' || coalesce(nullif(left(p_request, 600), ''), '(없음)')
       || E'\n\n■ 환경\n' || coalesce(nullif(left(p_env, 240), ''), '-')
       || E'\n\n■ 보낸 계정\n계정 ID: ' || me::text;
  for a in select ur.user_id from public.user_roles ur where ur.role = 'super_admin' loop
    perform public.ds_report_notify(a.user_id, ttl, body, '/admin-health.html', 'os:report.error:' || rid::text);
  end loop;
  return rid;
end $fn$;
revoke all on function public.ds_error_report(text,text,text,text,text,text,text) from public, anon;
grant execute on function public.ds_error_report(text,text,text,text,text,text,text) to authenticated;

create or replace function public.ds_error_report_list(p_limit int default 50)
returns table(id uuid, service text, page text, version text, message text, code text, request text, env text, created_at timestamptz)
language plpgsql security definer set search_path = public as $fn$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return query select r.id, r.service, r.page, r.version, r.message, r.code, r.request, r.env, r.created_at
    from public.ds_error_reports r order by r.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $fn$;
revoke all on function public.ds_error_report_list(int) from public, anon;
grant execute on function public.ds_error_report_list(int) to authenticated;
