-- ============================================================
-- DATASMITH v2.34.38 — (선택) 보안 경고 정리: touch_* 트리거 함수 search_path 고정
-- Supabase Security Advisor: function_search_path_mutable
--
-- 대상: updated_at = now() 만 하는 단순 트리거 함수 6개 (다른 객체를 참조하지 않아
--       search_path 를 비워도 동작이 바뀌지 않음). 데이터 변경 없음.
-- 제외: moapet.gen_invite_code / _unique_ds_code / _force_ds_invite_prefix
--       (다른 객체를 참조할 수 있어 별도 확인 후 처리)
-- 존재하지 않는 함수는 건너뜁니다. 여러 번 실행해도 안전.
--
-- 되돌리기: 맨 아래 주석의 [ROLLBACK] 블록 실행
-- ============================================================
do $$
declare r record;
begin
  for r in
    select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as args
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where (n.nspname, p.proname) in (
       ('public','touch_updated_at'), ('livfolio','touch_updated_at'),
       ('moapet','touch_updated_at'),  ('moapet','touch_user_state'),
       ('resume_archive','touch_profile'))
  loop
    execute format('alter function %I.%I(%s) set search_path = ''''', r.nspname, r.proname, r.args);
  end loop;
end $$;

-- [ROLLBACK]
-- do $$ declare r record; begin
--   for r in select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as args
--       from pg_proc p join pg_namespace n on n.oid=p.pronamespace
--      where (n.nspname,p.proname) in (('public','touch_updated_at'),('livfolio','touch_updated_at'),
--        ('moapet','touch_updated_at'),('moapet','touch_user_state'),('resume_archive','touch_profile'))
--   loop execute format('alter function %I.%I(%s) reset search_path', r.nspname, r.proname, r.args); end loop;
-- end $$;
