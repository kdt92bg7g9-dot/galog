-- 1276 · 초대할 때 반려동물 기록 종류도 미리 고르기 (2026-11-29 대표 「여기도 누르면 세분화된 권한 설정」)
-- 바뀌는 것(이용자 기록은 바꾸지 않음): 초대 링크(biz_join_links.also)에 「보내지 않을 종류」(pet_hide)를 함께 담고, 참여하는 순간 그 사람의 ds_share_perms.hide_kinds 로 적용.
--   새 함수 1개(_biz_join_pet_hide) · biz_join_link_make · biz_join_link_accept 2개 고침. 종류를 고르지 않은 링크는 지금과 같음.
-- 먼저 1274 가 있어야 함. 되돌리기: 1276-rollback.sql
begin;
create or replace function public._biz_join_pet_hide(p_owner uuid, p_me uuid, p_hide jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare k text[];
begin
  if p_owner is null or p_me is null or p_owner = p_me or jsonb_typeof(p_hide) is distinct from 'array' then return; end if;
  k := public._ds_share_kinds_ok(array(select jsonb_array_elements_text(p_hide)));
  if cardinality(k) = 0 then return; end if;   -- 고르지 않은 링크는 이미 있는 설정을 건드리지 않음
  insert into public.ds_share_perms (owner_id, member_id, svc, can_view, can_add, can_edit, can_del, hide_kinds, updated_at)
  values (p_owner, p_me, 'pet', true, true, true, true, k, now())
  on conflict (owner_id, member_id, svc) do update set hide_kinds = excluded.hide_kinds, updated_at = now();
end $$;
revoke all on function public._biz_join_pet_hide(uuid, uuid, jsonb) from public, anon, authenticated;

do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('public.biz_join_link_make(uuid,jsonb,jsonb)'::regprocedure);
  n := replace(d, $a$case when (p_also->>'pet') = 'true' then jsonb_build_object('pet', true) else '{}'::jsonb end$a$,
    $b$case when (p_also->>'pet') = 'true' then jsonb_build_object('pet', true, 'pet_hide', to_jsonb(public._ds_share_kinds_ok(array(select jsonb_array_elements_text(case when jsonb_typeof(p_also->'pet_hide') = 'array' then p_also->'pet_hide' else '[]'::jsonb end))))) else '{}'::jsonb end$b$);
  if n = d then raise exception '1276: biz_join_link_make 에서 고칠 자리를 찾지 못했습니다'; end if;
  execute n;
  d := pg_get_functiondef('public.biz_join_link_accept(text)'::regprocedure);
  n := replace(d, $a$perform public._biz_join_also_pet(l.created_by, me); end if;$a$, $b$perform public._biz_join_also_pet(l.created_by, me); perform public._biz_join_pet_hide(l.created_by, me, l.also->'pet_hide'); end if;$b$);
  if n = d then raise exception '1276: biz_join_link_accept 에서 고칠 자리를 찾지 못했습니다'; end if;
  execute n;
end $do$;
commit;
notify pgrst, 'reload schema';
