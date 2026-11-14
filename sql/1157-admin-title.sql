-- ============================================================
-- [1157] 운영자 전용 칭호 「DATASMITH ADMIN TEAM」  (v3.27.0, 2026-11-14 대표 지시, 재실행 안전)
--   · 키 x_admin. 슈퍼어드민만 대표 칭호로 고를 수 있습니다(서버가 확인). 칭호 목록·칭호 수·랭킹에는 들어가지 않습니다.
--   · 고르면 공방·랭킹에서 다른 회원에게 이름만 보입니다. 이용자 데이터를 바꾸거나 지우지 않습니다.
--   · 되돌리기: sql/1157-admin-title-rollback.sql (1153 의 ds_titles_pick 으로 돌림)
-- ============================================================
create or replace function public.ds_titles_pick(p_key text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_key = 'x_admin' then
    if not coalesce(public.datasmith_is_super_admin(), false) then return jsonb_build_object('ok', false, 'why', 'not_owned'); end if;
  elsif p_key is not null and not exists (select 1 from public.ds_titles_owned where user_id = me and k = p_key) then
    return jsonb_build_object('ok', false, 'why', 'not_owned');
  end if;
  update public.ds_ws_profile set title = p_key where user_id = me;
  if not found then return jsonb_build_object('ok', false, 'why', 'need_setup'); end if;
  return jsonb_build_object('ok', true, 'pick', p_key);
end $$;
revoke all on function public.ds_titles_pick(text) from public, anon;
grant execute on function public.ds_titles_pick(text) to authenticated;
notify pgrst, 'reload schema';
select '1157 ok' as ok;
