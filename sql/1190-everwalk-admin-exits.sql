-- 1190 Everwalk 탈퇴 사유 보기(관리 화면용) — 2026-11-17 대표 지시 「탈퇴 사유도 적을 수 있게 · admin console 에서 서비스 방향 잡는 데 쓰기」
-- · 탈퇴 사유 저장은 이미 있는 길을 그대로 씁니다: ds_withdrawal_reason(고른 사유·한 줄 메모) → 탈퇴 때 ds_withdrawals 에 이름·이메일 없이 남음.
--   everwalk.app/delete.html 은 메모 앞에 「[Everwalk]」 표식을 붙여 보냅니다(DATASMITH 탈퇴와 구분).
-- · 이 파일은 그 표식이 붙은 기록만 모아 보여 주는 읽기 전용 함수 하나를 더합니다. 표·기록은 바꾸지 않습니다. 최고 관리자만.
-- 되돌리기: sql/1190-everwalk-admin-exits-rollback.sql
create or replace function public.everwalk_admin_exits(p_days integer default 90) returns json
language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare n int := greatest(1, least(coalesce(p_days, 90), 730)); t0 timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 90), 730)));
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return json_build_object(
    'days', n,
    'total', (select count(*) from public.ds_withdrawals where withdrawn_at >= t0 and note like '[Everwalk]%'),
    'all_time', (select count(*) from public.ds_withdrawals where note like '[Everwalk]%'),
    'avg_days', (select round(avg(days_used)) from public.ds_withdrawals where withdrawn_at >= t0 and note like '[Everwalk]%' and days_used is not null),
    'by_reason', (select coalesce(json_agg(x), '[]'::json) from (select r as k, count(*)::int n from public.ds_withdrawals d, unnest(d.reasons) r where d.withdrawn_at >= t0 and d.note like '[Everwalk]%' group by 1 order by 2 desc) x),
    'by_used', (select coalesce(json_agg(x), '[]'::json) from (
        select b.label as k, count(d.id)::int n from (values (1, '가입 7일 안', 0, 7), (2, '8~30일', 8, 30), (3, '31~90일', 31, 90), (4, '91일 이상', 91, 100000)) b(ord, label, lo, hi)
          left join public.ds_withdrawals d on d.withdrawn_at >= t0 and d.note like '[Everwalk]%' and d.days_used between b.lo and b.hi group by b.ord, b.label order by b.ord) x),
    'notes', (select coalesce(json_agg(x), '[]'::json) from (
        select to_char(d.withdrawn_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') as day, d.days_used, d.reasons, nullif(btrim(substr(d.note, 11)), '') as note
          from public.ds_withdrawals d where d.withdrawn_at >= t0 and d.note like '[Everwalk]%' order by d.withdrawn_at desc limit 100) x)
  );
end $f$;
revoke all on function public.everwalk_admin_exits(integer) from public, anon;
grant execute on function public.everwalk_admin_exits(integer) to authenticated;
select '1190 ok' as ok;
