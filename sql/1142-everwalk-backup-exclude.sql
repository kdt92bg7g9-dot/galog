-- 1142 · 통합 백업(ds_export_complete)의 「담지 않는 표」 목록에 everwalk_settings 한 줄만 더합니다 (선택)
-- 1040 파일 전체를 다시 실행하지 않습니다 — 저장소의 1040 은 스키마 이름 변경(1048) 전 이름을 써서, 통째로 실행하면 Pet 백업이 깨집니다.
-- 지금 서버에 있는 함수 정의를 그대로 읽어 그 목록에만 이름을 넣고 다시 만듭니다. 이미 들어 있으면 아무것도 하지 않습니다(여러 번 실행 안전).
-- 데이터·표·권한은 바꾸지 않습니다. 되돌리기: 1142-everwalk-backup-exclude-rollback.sql
do $$
declare d text;
begin
  if to_regprocedure('public.ds_export_complete()') is null then raise notice 'ds_export_complete 없음 — 건너뜀'; return; end if;
  select pg_get_functiondef('public.ds_export_complete()'::regprocedure) into d;
  if position('everwalk_settings' in d) > 0 then raise notice '이미 들어 있음'; return; end if;
  if position('''public.community_categories'',' in d) = 0 then raise exception '목록 위치를 찾지 못했습니다 — 손으로 확인이 필요합니다'; end if;
  execute replace(d, '''public.community_categories'',', '''public.community_categories'',''public.everwalk_settings'',');
end $$;
