-- =====================================================================
-- DATASMITH v3.00.0 — 1047-client-errors.sql  (권장 · 오류 알림 안전망)
-- ■ 하는 일: 이용자 화면에서 자바스크립트 오류가 나면 「화면 주소·오류 문구·브라우저 종류」를 기록합니다(익명).
--   · 누가 겪었는지(계정)는 저장하지 않습니다. 이메일·긴 숫자는 저장 전에 가립니다.
--   · 최고관리자는 ADMIN CONSOLE ▸ 「오류·상태」에서 최근 오류를 묶어서 봅니다. 30일이 지난 기록은 자동 삭제합니다.
--   · 한꺼번에 너무 많이 들어오면(10분에 300건 초과) 기록을 건너뜁니다(도배·비용 방지).
-- ■ 되돌리기: 1047-client-errors-rollback.sql
-- =====================================================================
create table if not exists public.livera_client_errors (
  id    bigserial primary key,
  at    timestamptz not null default now(),
  page  text not null,
  msg   text not null,
  stack text,
  ua    text,
  fp    text not null
);
create index if not exists livera_client_errors_at on public.livera_client_errors (at desc);
create index if not exists livera_client_errors_fp on public.livera_client_errors (fp, at desc);
alter table public.livera_client_errors enable row level security;
revoke all on public.livera_client_errors from anon, authenticated;

create or replace function public.livera_scrub(p text, n int) returns text
language sql immutable as $$
  select left(regexp_replace(regexp_replace(coalesce(p,''), '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[이메일]', 'g'), '[0-9]{6,}', '[숫자]', 'g'), n)
$$;

create or replace function public.report_client_error(p_page text, p_msg text, p_stack text default null, p_ua text default null)
returns void language plpgsql volatile security definer set search_path = public as $$
declare pg text := public.livera_scrub(split_part(coalesce(p_page,''), '?', 1), 200); m text := public.livera_scrub(p_msg, 400);
begin
  if length(m) < 2 then return; end if;
  if (select count(*) from public.livera_client_errors where at > now() - interval '10 minutes') > 300 then return; end if;
  insert into public.livera_client_errors(page, msg, stack, ua, fp)
  values (pg, m, nullif(public.livera_scrub(p_stack, 1500), ''), left(coalesce(p_ua,''), 160), md5(pg || '|' || m));
  if random() < 0.02 then delete from public.livera_client_errors where at < now() - interval '30 days'; end if;
end $$;
revoke all on function public.report_client_error(text, text, text, text) from public;
grant execute on function public.report_client_error(text, text, text, text) to anon, authenticated;

create or replace function public.admin_errors_summary(p_days int default 7) returns json
language plpgsql stable security definer set search_path = public as $$
declare d int := greatest(1, least(coalesce(p_days, 7), 30));
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return json_build_object(
    'total', (select count(*) from public.livera_client_errors where at > now() - make_interval(days => d)),
    'last_hour', (select count(*) from public.livera_client_errors where at > now() - interval '1 hour'),
    'groups', (select coalesce(json_agg(g order by g.n desc), '[]'::json) from (
        select e.fp, e.page, e.msg, count(*) as n, max(e.at) as last_at, min(e.at) as first_at,
               (array_agg(e.stack order by e.at desc))[1] as stack, (array_agg(e.ua order by e.at desc))[1] as ua
          from public.livera_client_errors e where e.at > now() - make_interval(days => d)
         group by e.fp, e.page, e.msg order by count(*) desc limit 50) g));
end $$;
revoke all on function public.admin_errors_summary(int) from public, anon;
grant execute on function public.admin_errors_summary(int) to authenticated;
