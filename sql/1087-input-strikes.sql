-- 1087 공격용 코드 입력 경고 · 3번이면 자동 계정 이용 제한 (v3.11.0)
-- 선행: 1086(부정 이용 감시). 재실행 안전. 기존 데이터는 바꾸지 않아요(표·칸·함수 추가만, 제한 사유 목록에 1개 추가).
-- 동작: 화면(datasmith-guard.js)이 공격용 코드가 든 글의 저장을 막을 때 ds_input_strike() 를 불러 경고 1회를 기록.
--       최근 strike_window_days(기본 90일) 안에 strike_limit(기본 3)번이면 _ds_guard_restrict(…, 'malicious_input') → 이용 제한 + 최고관리자 알림.
--       같은 계정의 4초 안 중복 기록은 1번으로 셈(두 번 누름 방지). 최고관리자는 기록만 하고 제한하지 않음.
-- 되돌리기: 1087-input-strikes-rollback.sql

begin;

-- 1) 제한 사유 목록에 'malicious_input' 추가 (기존 제한 기록은 그대로)
do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.ds_account_restrictions'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%reason%' loop
    execute format('alter table public.ds_account_restrictions drop constraint %I', c);
  end loop;
  alter table public.ds_account_restrictions add constraint ds_account_restrictions_reason_check
    check (reason in ('ip_issue_burst','ip_survey_burst','too_fast','blocked_ip','manual','malicious_input'));
end $$;

-- 2) 설정: 몇 번이면 제한할지 · 며칠 안의 경고를 셀지
alter table public.ds_guard_config add column if not exists strike_limit int not null default 3;
alter table public.ds_guard_config add column if not exists strike_window_days int not null default 90;

-- 3) 경고 기록 (입력한 글 원문은 저장하지 않음 — 사유·화면 위치·시각만)
create table if not exists public.ds_input_strikes (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null,             -- 화면 위치(예: datasmith-pet, community)
  reason     text not null,             -- 사유(예: 웹페이지 조작 코드(스크립트))
  ip_hash    text,
  created_at timestamptz not null default now()
);
create index if not exists ds_input_strikes_user_idx on public.ds_input_strikes(user_id, created_at desc);
alter table public.ds_input_strikes enable row level security;
revoke all on public.ds_input_strikes from public, anon, authenticated;

-- 4) 제한 알림 문구에 새 사유 추가 (1086 의 함수와 같고 label 한 줄만 추가)
create or replace function public._ds_guard_restrict(p_user uuid, p_reason text, p_detail text, p_ip text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare label text;
begin
  if p_user is null or public.ds_is_super_uid(p_user) then return; end if;
  insert into public.ds_account_restrictions(user_id, reason, detail, ip_hash)
  values (p_user, p_reason, left(p_detail, 300), p_ip)
  on conflict (user_id) do update set reason = excluded.reason, detail = excluded.detail, ip_hash = excluded.ip_hash,
    created_at = now(), lifted_at = null, lifted_by = null, lift_note = null
  where public.ds_account_restrictions.lifted_at is not null;
  if not found then return; end if;
  update public.datasmith_redeem_codes c set status = 'revoked', note = coalesce(note, '') || ' · [부정 이용 감시로 중지]'
   where c.bound_user = p_user and c.status = 'active'
     and not exists (select 1 from public.datasmith_redeem_uses u where u.code_id = c.id);
  label := case p_reason when 'ip_issue_burst' then '같은 IP 에서 자동 발급이 연속으로 요청됨' when 'ip_survey_burst' then '같은 IP 에서 설문이 짧은 시간에 몰림'
                         when 'too_fast' then '사람이 읽을 수 없는 속도로 발급 요청' when 'blocked_ip' then '차단된 IP 에서 다시 요청'
                         when 'malicious_input' then '공격용 코드 입력 경고 누적' else '관리자 제한' end;
  perform public._ds_trial_notify_admins('계정 이용을 제한했어요', format('%s · 사유: %s. 확인 후 서비스 평가 집계 ▸ 부정 이용 감시에서 풀 수 있어요.', public._ds_guard_mask(p_user), label));
end $f$;
revoke all on function public._ds_guard_restrict(uuid, text, text, text) from public, anon, authenticated;

-- 5) 경고 1회 기록 (로그인한 이용자만)
create or replace function public.ds_input_strike(p_kind text, p_reason text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare uid uuid := auth.uid(); cfg public.ds_guard_config%rowtype; n int; lim int; win int; ip text; last timestamptz; done boolean := false;
begin
  if uid is null then return jsonb_build_object('error', 'LOGIN_REQUIRED'); end if;
  select * into cfg from public.ds_guard_config limit 1;
  lim := greatest(coalesce(cfg.strike_limit, 3), 1); win := greatest(coalesce(cfg.strike_window_days, 90), 1);
  if coalesce(cfg.enabled, true) is false then return jsonb_build_object('count', 0, 'limit', lim, 'restricted', false, 'off', true); end if;
  select max(created_at) into last from public.ds_input_strikes where user_id = uid;
  begin ip := public._ds_req_ip_hash(); exception when others then ip := null; end;
  if last is null or last < now() - interval '4 seconds' then
    insert into public.ds_input_strikes(user_id, kind, reason, ip_hash)
    values (uid, left(coalesce(nullif(p_kind, ''), 'unknown'), 60), left(coalesce(nullif(p_reason, ''), '공격용 코드'), 80), ip);
  end if;
  select count(*) into n from public.ds_input_strikes where user_id = uid and created_at > now() - make_interval(days => win);
  if n >= lim and not public.ds_is_super_uid(uid) then
    perform public._ds_guard_restrict(uid, 'malicious_input', format('최근 %s일 안 경고 %s번 · 마지막 사유: %s', win, n, left(coalesce(p_reason, ''), 80)), ip);
    done := true;
  end if;
  return jsonb_build_object('count', least(n, lim), 'limit', lim, 'restricted', done or public.ds_is_restricted(uid));
end $f$;
revoke all on function public.ds_input_strike(text, text) from public, anon;
grant execute on function public.ds_input_strike(text, text) to authenticated;

-- 6) 오래된 경고 정리(보관 기간 = 경고를 세는 기간의 2배, 최소 180일) — 1086 의 정리와 같은 방식, 호출은 관리자 목록을 열 때
create or replace function public._ds_input_strike_cleanup()
returns void language sql volatile security definer set search_path = public, pg_temp as $f$
  delete from public.ds_input_strikes where created_at < now() - make_interval(days => greatest(180, 2 * coalesce((select strike_window_days from public.ds_guard_config limit 1), 90)))
$f$;
revoke all on function public._ds_input_strike_cleanup() from public, anon, authenticated;

-- 7) 관리자: 최근 경고 목록(이메일은 가려서)
create or replace function public.ds_guard_admin_strikes()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  perform public._ds_input_strike_cleanup();
  return coalesce((select jsonb_agg(x order by x->>'at' desc) from (
    select jsonb_build_object('who', public._ds_guard_mask(s.user_id), 'user_id', s.user_id, 'kind', s.kind, 'reason', s.reason, 'at', s.created_at,
           'total', (select count(*) from public.ds_input_strikes z where z.user_id = s.user_id)) x
      from public.ds_input_strikes s order by s.created_at desc limit 100) q), '[]'::jsonb);
end $f$;
revoke all on function public.ds_guard_admin_strikes() from public, anon;
grant execute on function public.ds_guard_admin_strikes() to authenticated;

-- 8) 보안 점검(데이터 변경 없음): 예전 선택 SQL(991)로 만들 수 있었던 백업 표가 남아 있으면 외부에서 못 읽게 잠금
do $$ begin
  if to_regclass('public._bk_pet_members_991') is not null then
    execute 'alter table public._bk_pet_members_991 enable row level security';
    execute 'revoke all on public._bk_pet_members_991 from public, anon, authenticated';
  end if;
end $$;

-- 9) 관리자 보안 점검표: 행 보안(RLS)이 꺼진 표 목록(읽기 전용, 아무것도 바꾸지 않음)
create or replace function public.ds_security_report()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'tables_without_rls', coalesce((select jsonb_agg(n.nspname || '.' || c.relname order by 1)
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind = 'r' and not c.relrowsecurity
        and n.nspname not in ('pg_catalog','information_schema','auth','storage','realtime','supabase_functions','extensions','graphql','graphql_public','vault','pgsodium','net','cron','supabase_migrations','pgbouncer')
        and n.nspname not like 'bk_%' and n.nspname not like 'pg_%'), '[]'::jsonb),
    'checked_at', now());
end $f$;
revoke all on function public.ds_security_report() from public, anon;
grant execute on function public.ds_security_report() to authenticated;

commit;
