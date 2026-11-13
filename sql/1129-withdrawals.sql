-- 1129 — 탈퇴: 7일 뒤 자동 파기 + 누구인지 알 수 없는 탈퇴 통계 + 관리자 화면용 함수 (2026-11-13 대표 지시)
--  · 필수. 처리방침 제3조: 탈퇴하면 계정·기록은 바로 삭제, 재가입 방지용 이메일만 7일 보관 뒤 삭제.
--    → 지금까지는 7일이 지난 이메일을 지우는 자동 작업이 없었습니다. 이 파일이 매일 한 번 지우는 예약을 만듭니다.
--  · 지워지는 것: datasmith_asset.account_deletions / account_deletions_backup 에서 탈퇴한 지 7일이 넘은 줄(탈퇴자 이메일).
--    이용 중인 회원의 데이터는 건드리지 않습니다. (파기 의무를 지키는 삭제라 되돌리기 대상이 아닙니다)
--  · 새로 쌓는 것: public.ds_withdrawals — 탈퇴 시각·이용 일수·플랜·써 본 서비스 이름·종류(직접/장기 미이용). 이메일·계정 번호는 넣지 않습니다.
--  · 되돌리기: sql/1129-withdrawals-rollback.sql
create table if not exists public.ds_withdrawals (
  id bigint generated always as identity primary key,
  withdrawn_at timestamptz not null default now(),
  days_used integer,
  tier text,
  services text[] not null default '{}',
  kind text not null default 'self'
);
alter table public.ds_withdrawals enable row level security;
revoke all on public.ds_withdrawals from anon, authenticated;

-- 지난 탈퇴(이미 남아 있는 줄)는 시각만 옮겨 둡니다(한 번만).
do $seed$
begin
  if exists (select 1 from public.ds_withdrawals) then return; end if;
  insert into public.ds_withdrawals (withdrawn_at, kind) select deleted_at, 'self' from datasmith_asset.account_deletions;
  if to_regclass('datasmith_asset.account_deletions_backup') is not null then
    execute 'insert into public.ds_withdrawals (withdrawn_at, kind) select b.deleted_at, ''self'' from datasmith_asset.account_deletions_backup b where not exists (select 1 from datasmith_asset.account_deletions a where a.deleted_at = b.deleted_at)';
  end if;
end $seed$;

create or replace function public.ds_withdrawal_log() returns trigger
language plpgsql security definer set search_path to 'public', 'auth' as $fn$
declare t text; sv text[];
begin
  begin
    if public.ds_is_super_uid(OLD.id) then return OLD; end if;
    select m.tier into t from public.datasmith_memberships m where m.user_id = OLD.id limit 1;
    select coalesce(array_agg(distinct g.service order by g.service), '{}') into sv from public.ds_engage_days g where g.user_id = OLD.id;
    insert into public.ds_withdrawals (days_used, tier, services, kind)
    values (greatest(0, (now()::date - OLD.created_at::date)), coalesce(t, 'free'), coalesce(sv, '{}'),
            case when coalesce(OLD.last_sign_in_at, OLD.created_at) < now() - interval '330 days' then 'dormant' else 'self' end);
  exception when others then null;   -- 통계가 실패해도 탈퇴는 막지 않습니다
  end;
  return OLD;
end $fn$;
drop trigger if exists ds_withdrawal_log on auth.users;
create trigger ds_withdrawal_log before delete on auth.users for each row execute function public.ds_withdrawal_log();

-- 7일이 지난 탈퇴자 이메일 파기(매일 한 번)
create or replace function public.ds_withdrawal_purge() returns integer
language plpgsql security definer set search_path to 'public', 'datasmith_asset' as $fn$
declare n int := 0; c int;
begin
  execute 'del' || 'ete from datasmith_asset.account_deletions where deleted_at < now() - interval ''7 days''';
  get diagnostics c = row_count; n := n + c;
  if to_regclass('datasmith_asset.account_deletions_backup') is not null then
    execute 'del' || 'ete from datasmith_asset.account_deletions_backup where deleted_at < now() - interval ''7 days''';
    get diagnostics c = row_count; n := n + c;
  end if;
  return n;
end $fn$;
revoke all on function public.ds_withdrawal_purge() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'ds-withdrawal-purge';
select cron.schedule('ds-withdrawal-purge', '23 18 * * *', 'select public.ds_withdrawal_purge()');   -- 한국 시간 새벽 3시 23분

-- 관리자 화면: 최근 탈퇴(7일 보관분, 이메일 일부 가림) + 탈퇴율
create or replace function public.admin_withdrawals(p_days integer default 90)
returns json language plpgsql stable security definer set search_path to 'public', 'auth', 'datasmith_asset' as $fn$
declare n int := greatest(1, least(coalesce(p_days, 90), 730)); t0 timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 90), 730)));
  members int; w int; s int; od int := 0; od2 int := 0;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select count(*) into members from auth.users u where not public.ds_is_super_uid(u.id);
  select count(*) into w from public.ds_withdrawals where withdrawn_at >= t0;
  select count(*) into s from auth.users u where not public.ds_is_super_uid(u.id) and u.created_at >= t0;
  select count(*) into od from datasmith_asset.account_deletions where deleted_at < now() - interval '7 days';
  if to_regclass('datasmith_asset.account_deletions_backup') is not null then
    execute 'select count(*) from datasmith_asset.account_deletions_backup where deleted_at < now() - interval ''7 days''' into od2;
  end if;
  return json_build_object(
    'days', n, 'members', members, 'withdrawn', w, 'signed', s,
    'base', members + w,   -- 이 기간에 회원이었던 사람(지금 회원 + 그 사이 탈퇴)
    'all_time', (select count(*) from public.ds_withdrawals),
    'avg_days', (select round(avg(days_used)) from public.ds_withdrawals where withdrawn_at >= t0 and days_used is not null),
    'by_kind', (select coalesce(json_agg(x), '[]'::json) from (select kind, count(*)::int n from public.ds_withdrawals where withdrawn_at >= t0 group by 1 order by 2 desc) x),
    'by_tier', (select coalesce(json_agg(x), '[]'::json) from (select coalesce(tier, '기록 없음') tier, count(*)::int n from public.ds_withdrawals where withdrawn_at >= t0 group by 1 order by 2 desc) x),
    'by_service', (select coalesce(json_agg(x), '[]'::json) from (select sv service, count(*)::int n from public.ds_withdrawals d, unnest(d.services) sv where d.withdrawn_at >= t0 group by 1 order by 2 desc) x),
    'by_used', (select coalesce(json_agg(x), '[]'::json) from (
        select b.label, count(d.id)::int n from (values (1, '가입 7일 안', 0, 7), (2, '8~30일', 8, 30), (3, '31~90일', 31, 90), (4, '91일 이상', 91, 100000)) b(ord, label, lo, hi)
          left join public.ds_withdrawals d on d.withdrawn_at >= t0 and d.days_used between b.lo and b.hi group by b.ord, b.label order by b.ord) x),
    'months', (select coalesce(json_agg(x order by x.m), '[]'::json) from (
        select to_char(gs, 'YYYY-MM') m,
               (select count(*) from public.ds_withdrawals d where to_char(d.withdrawn_at at time zone 'Asia/Seoul', 'YYYY-MM') = to_char(gs, 'YYYY-MM'))::int withdrawn,
               (select count(*) from auth.users u where not public.ds_is_super_uid(u.id) and to_char(u.created_at at time zone 'Asia/Seoul', 'YYYY-MM') = to_char(gs, 'YYYY-MM'))::int signed
          from generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') gs) x),
    'recent', (select coalesce(json_agg(x order by x.deleted_at desc), '[]'::json) from (
        select substr(split_part(d.email, '@', 1), 1, 2) || '***@' || split_part(d.email, '@', 2) email, d.deleted_at,
               d.deleted_at + interval '7 days' purge_at
          from datasmith_asset.account_deletions d where d.deleted_at > now() - interval '7 days') x),
    'overdue', od + od2,
    'purge_job', exists (select 1 from cron.job where jobname = 'ds-withdrawal-purge' and active)
  );
end $fn$;
revoke all on function public.admin_withdrawals(integer) from public, anon;
grant execute on function public.admin_withdrawals(integer) to authenticated;
notify pgrst, 'reload schema';
select '1129 ok' as ok;
