-- 1095 알림 실패 기록 장치 (되돌리기: 1095-notify-failure-log-rollback.sql)
-- · 알림을 만들다 오류가 나도 본 작업은 계속되게(그대로) 두되, 어떤 알림이 왜 실패했는지 한 줄씩 남겨요(최근 90일).
-- · 이용자 기록은 건드리지 않아요. 알림 함수 15개의 「오류가 나도 조용히 넘어가는 자리」에 기록 호출 한 줄만 더해요(자리를 못 찾으면 그 함수는 그대로 둠).
-- · 관리자 화면: 오류·상태 ▸ 알림 실패
begin;
do $chk$ begin
  if to_regprocedure('public.datasmith_is_super_admin()') is null then raise exception '먼저 최고관리자 함수가 필요합니다.'; end if;
end $chk$;

create table if not exists public.ds_notify_failures (
  id  bigserial primary key,
  at  timestamptz not null default now(),
  src text not null,
  msg text
);
create index if not exists ds_notify_failures_at on public.ds_notify_failures(at desc);
alter table public.ds_notify_failures enable row level security;
revoke all on public.ds_notify_failures from public, anon, authenticated;

-- 기록 도우미: 어떤 경우에도 오류를 내지 않음(기록 자체가 본 작업을 막으면 안 되니까)
create or replace function public._ds_notify_fail(p_src text, p_msg text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $f$
begin
  insert into public.ds_notify_failures(src, msg) values (left(coalesce(p_src, '?'), 60), left(coalesce(p_msg, ''), 300));
  if random() < 0.02 then delete from public.ds_notify_failures where at < now() - interval '90 days'; end if;
exception when others then null;
end $f$;
revoke all on function public._ds_notify_fail(text, text) from public, anon, authenticated;

-- 최고관리자: 최근 실패 요약
create or replace function public.admin_notify_failures(p_days int default 7)
returns json language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare d int := greatest(1, least(coalesce(p_days, 7), 90));
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return json_build_object('days', d,
    'total', (select count(*) from public.ds_notify_failures where at >= now() - make_interval(days => d)),
    'first', (select min(at) from public.ds_notify_failures),
    'by_src', coalesce((select json_agg(x) from (select src, count(*)::int as n, max(at) as last from public.ds_notify_failures where at >= now() - make_interval(days => d) group by src order by n desc limit 30) x), '[]'::json),
    'recent', coalesce((select json_agg(x) from (select at, src, msg from public.ds_notify_failures where at >= now() - make_interval(days => d) order by at desc limit 30) x), '[]'::json));
end $f$;
revoke all on function public.admin_notify_failures(int) from public, anon;
grant execute on function public.admin_notify_failures(int) to authenticated;

-- 알림을 만드는 함수의 「조용히 넘어가는 자리」에 기록 한 줄 추가
do $p$
declare nm text; oid_ regprocedure; d text; n text; cnt int;
begin
  foreach nm in array array['datasmith_err_spike','datasmith_notify','datasmith_trig_announcements','datasmith_trig_livfolio_assets','datasmith_trig_livfolio_simple',
                            'datasmith_trig_memberships','datasmith_trig_moapet','datasmith_trig_req_status','datasmith_trig_resume','ds_chat_notify',
                            'ds_login_device_alert','ds_report_notify','ds_signup_alert','_ds_trial_notify_admins','ds_trial_review_decide'] loop
    for oid_ in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = nm loop
      d := pg_get_functiondef(oid_);
      continue when position('_ds_notify_fail' in d) > 0;
      n := regexp_replace(d, 'exception\s+when\s+others\s+then\s+return\s+null\s*;', 'exception when others then perform public._ds_notify_fail(''' || nm || ''', sqlerrm); return null;', 'gi');
      n := regexp_replace(n, 'exception\s+when\s+others\s+then\s+return\s*;', 'exception when others then perform public._ds_notify_fail(''' || nm || ''', sqlerrm); return;', 'gi');
      n := regexp_replace(n, 'exception\s+when\s+others\s+then\s+null\s*;', 'exception when others then perform public._ds_notify_fail(''' || nm || ''', sqlerrm);', 'gi');
      if n <> d then execute n; end if;
    end loop;
  end loop;
end $p$;

-- 통합 백업: 운영 로그 표라 이용자 백업 대상이 아님(제외 사유 등록)
do $b$
declare d text; n text;
begin
  if to_regprocedure('public.ds_export_complete()') is not null then
    d := pg_get_functiondef('public.ds_export_complete()'::regprocedure);
    if position('ds_notify_failures' in d) = 0 then
      n := replace(d, '''public.ds_input_strikes''', '''public.ds_input_strikes'',''public.ds_notify_failures''');
      if n <> d then execute n; end if;
    end if;
  end if;
end $b$;
commit;
select '완료: 1095 알림 실패 기록 장치' as result;
