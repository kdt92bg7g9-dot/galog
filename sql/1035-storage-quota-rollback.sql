-- DATASMITH 1035 되돌리기 — 용량 차단·계산 함수·표를 모두 제거합니다(이용자 데이터는 건드리지 않음). 추가 용량 부여 기록은 사라집니다.
do $$ declare r record; begin
  for r in select * from (values ('livfolio','account_sync_state'),('moapet','user_state'),('moapet','pet_state')) v(sch,tbl) loop
    if to_regclass(format('%I.%I', r.sch, r.tbl)) is not null then execute format('drop trigger if exists livera_quota_guard on %I.%I', r.sch, r.tbl); end if;
  end loop;
  if to_regclass('storage.objects') is not null then execute 'drop policy if exists livera_quota_insert on storage.objects'; end if;
end $$;
drop function if exists public.admin_storage_top(int);
drop function if exists public.admin_storage_set_extra(uuid, bigint, int, text, bigint);
drop function if exists public.livera_quota_guard();
drop function if exists public.livera_storage_upload_ok(text);
drop function if exists public.my_storage_status();
drop function if exists public.livera_storage_used(uuid, text);
drop function if exists public.livera_storage_breakdown(uuid);
drop function if exists public.livera_storage_quota(uuid, text);
drop table if exists public.livera_storage_sources;
drop table if exists public.livera_storage_extra;
drop table if exists public.livera_storage_plans;
notify pgrst, 'reload schema';
