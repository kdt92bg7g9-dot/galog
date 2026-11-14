-- [1157] 되돌리기 — ds_titles_pick 을 1153 모양으로(운영자 전용 칭호를 고를 수 없게). 이미 고른 칭호 값은 그대로 둡니다.
create or replace function public.ds_titles_pick(p_key text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_key is not null and not exists (select 1 from public.ds_titles_owned where user_id = me and k = p_key) then return jsonb_build_object('ok', false, 'why', 'not_owned'); end if;
  update public.ds_ws_profile set title = p_key where user_id = me;
  if not found then return jsonb_build_object('ok', false, 'why', 'need_setup'); end if;
  return jsonb_build_object('ok', true, 'pick', p_key);
end $$;
notify pgrst, 'reload schema';
select '1157 rollback ok' as ok;
