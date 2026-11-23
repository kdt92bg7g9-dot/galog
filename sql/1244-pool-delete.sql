-- 1244 함께 모으기 삭제(2026-11-23 대표 「함께 모으기 기록 삭제가 없다」)
-- 공간을 만든 사람이 모으기 하나를 지웁니다. 그 모으기의 「냈음」 표시(ds_pool_paid)는 함께 지워집니다(on delete cascade).
-- 화면에서 두 번 눌러야 지우며, 지우기 전에 이름 · 기록 수를 보여 줍니다. 되돌리기: 1244-pool-delete-rollback.sql(함수만 없앰 — 지운 기록은 되돌리지 못하므로 화면에서 두 번 확인)
create or replace function public.ds_pool_delete(p_pool uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare me uuid := auth.uid(); pr uuid; n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select profile_id into pr from public.ds_pools where id = p_pool;
  if pr is null then raise exception 'not_found'; end if;
  if not exists (select 1 from public.biz_profiles where id = pr and user_id = me and template_key = 'family') then raise exception 'not_owner'; end if;
  delete from public.ds_pools where id = p_pool;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n > 0);
end $$;
revoke all on function public.ds_pool_delete(uuid) from public, anon;
grant execute on function public.ds_pool_delete(uuid) to authenticated;
