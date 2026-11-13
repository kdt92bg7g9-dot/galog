-- 1142 되돌리기 · 통합 백업 제외 목록에서 everwalk_settings 만 뺍니다 (데이터 변경 없음)
do $$
declare d text;
begin
  if to_regprocedure('public.ds_export_complete()') is null then return; end if;
  select pg_get_functiondef('public.ds_export_complete()'::regprocedure) into d;
  if position('''public.everwalk_settings'',' in d) = 0 then return; end if;
  execute replace(d, '''public.everwalk_settings'',', '');
end $$;
