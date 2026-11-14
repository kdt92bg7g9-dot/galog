-- [1161] 되돌리기 — 분석 함수들을 다시 최고관리자만 빼도록 돌리고, 「분석에서 빼기」 표·함수를 걷어 냅니다.
do $re$
declare f record;
begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname <> 'ds_is_excluded_uid' and p.prosrc like '%ds_is_excluded_uid(%'
  loop execute replace(pg_get_functiondef(f.oid), 'ds_is_excluded_uid(', 'ds_is_super_uid('); end loop;
end $re$;
drop function if exists public.admin_analytics_exclude_list();
drop function if exists public.admin_analytics_exclude_set(uuid, boolean, text);
drop function if exists public.ds_is_excluded_uid(uuid);
drop table if exists public.ds_analytics_exclude;
notify pgrst, 'reload schema';
select '1161 rollback ok' as ok;
