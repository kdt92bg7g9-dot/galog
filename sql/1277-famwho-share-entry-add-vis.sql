-- 1277 · ① 가족에 넣어 둔 반려동물 프로필 목록을 구성원에게도 보이게 ② 기록을 저장하는 순간부터 고른 사람에게만 보이게(알림 포함)
--   (2026-11-29 대표 「참여한 분 화면에 그 가족의 프로필이 따라 보이게 · 기록 저장 전에 볼 사람 고르기 — ㄱㄱ」)
-- 바뀌는 것(이용자 기록은 바꾸지 않음):
--   ① ds_space_share 의 종류에 'who' 추가(가족을 만든 사람이 고른 반려동물 프로필의 번호 · 이름 목록 한 줄 — 그 가계부 구성원만 읽음)
--   ② 새 함수 biz_entry_add_vis: 기록을 넣으면서 같은 묶음에서 「볼 수 있는 사람」을 정함(권한은 지금 규칙 그대로 — 넣는 사람 권한으로 넣음)
--   ③ _ds_biz_entry_notify: ②로 넣는 기록은 고른 사람(과 가계부를 만든 사람)에게만 알림
-- 먼저 1271 · 1275 가 있어야 함. 되돌리기: 1277-rollback.sql
begin;

alter table public.ds_space_share drop constraint if exists ds_space_share_kind_check;
alter table public.ds_space_share add constraint ds_space_share_kind_check check (kind = any (array['event'::text, 'asset'::text, 'draw'::text, 'who'::text]));

create or replace function public.biz_entry_add_vis(p_profile uuid, p_category uuid, p_date date, p_amount numeric, p_memo text, p_users uuid[]) returns jsonb
language plpgsql security invoker set search_path to 'public' as $fn$
declare me uuid := auth.uid(); own uuid; r record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  own := public.biz_owner_of(p_profile);
  if own is null then raise exception 'NOT_FOUND'; end if;
  -- 이 묶음 안에서만: 알림 함수가 「고른 사람에게만」 보내게 표시(끝나면 저절로 사라짐)
  perform set_config('ds.entry_vis', 'on,' || coalesce(array_to_string(p_users, ','), ''), true);
  insert into public.biz_entries (user_id, profile_id, category_id, entry_date, amount, memo, created_by)
  values (own, p_profile, p_category, p_date, p_amount, nullif(left(coalesce(p_memo, ''), 200), ''), me)
  returning id, category_id, entry_date, amount, memo, created_by, source_ref into r;
  perform public.biz_entry_vis_set(r.id, true, coalesce(p_users, '{}'));
  perform set_config('ds.entry_vis', '', true);
  return jsonb_build_object('id', r.id, 'category_id', r.category_id, 'entry_date', r.entry_date, 'amount', r.amount, 'memo', r.memo, 'created_by', r.created_by, 'source_ref', r.source_ref);
end $fn$;
revoke all on function public.biz_entry_add_vis(uuid, uuid, date, numeric, text, uuid[]) from public, anon;
grant execute on function public.biz_entry_add_vis(uuid, uuid, date, numeric, text, uuid[]) to authenticated;

do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('public._ds_biz_entry_notify()'::regprocedure);
  n := replace(d, $a$      continue when public._biz_entry_hidden_u(new.id, r.u);$a$,
    $b$      continue when public._biz_entry_hidden_u(new.id, r.u);
      continue when coalesce(current_setting('ds.entry_vis', true), '') like 'on,%' and r.u <> prof.user_id and not (r.u::text = any(string_to_array(substr(current_setting('ds.entry_vis', true), 4), ',')));$b$);
  if n = d then raise exception '1277: _ds_biz_entry_notify 에서 고칠 자리를 찾지 못했습니다'; end if;
  execute n;
end $do$;

commit;
notify pgrst, 'reload schema';
