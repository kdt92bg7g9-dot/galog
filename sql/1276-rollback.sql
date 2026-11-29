-- 1276 되돌리기 · 두 함수를 1272 그대로, 새 함수 삭제(이미 적용된 hide_kinds 값은 그대로 — 권한 창에서 바꿀 수 있음)
begin;
do $do$
declare d text;
begin
  d := pg_get_functiondef('public.biz_join_link_make(uuid,jsonb,jsonb)'::regprocedure);
  execute replace(d, $b$case when (p_also->>'pet') = 'true' then jsonb_build_object('pet', true, 'pet_hide', to_jsonb(public._ds_share_kinds_ok(array(select jsonb_array_elements_text(case when jsonb_typeof(p_also->'pet_hide') = 'array' then p_also->'pet_hide' else '[]'::jsonb end))))) else '{}'::jsonb end$b$, $a$case when (p_also->>'pet') = 'true' then jsonb_build_object('pet', true) else '{}'::jsonb end$a$);
  d := pg_get_functiondef('public.biz_join_link_accept(text)'::regprocedure);
  execute replace(d, $b$ perform public._biz_join_pet_hide(l.created_by, me, l.also->'pet_hide'); end if;$b$, $a$ end if;$a$);
end $do$;
drop function if exists public._biz_join_pet_hide(uuid, uuid, jsonb);
commit;
notify pgrst, 'reload schema';
