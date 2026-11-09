-- ============================================================
-- [1041] C&C 관계에 「학교」 추가 (선택 · 재실행 안전)
--   · 관계 허용 목록에 'school'(학교: 동창·선후배·선생님 등) 추가 — 장부(cnc_entries)·주소록(cnc_contacts)
--   · 기존 데이터·정책 변경 없음. 이 SQL 을 실행하기 전에는 「학교」를 골라도 「친구」로 저장하고 화면에서 안내합니다.
--   롤백: 1041-cnc-relation-school-rollback.sql (학교로 저장된 줄은 「친구」로 바꾼 뒤 제약을 되돌림)
--   선행: 1036 (주소록 줄은 1038)
-- ============================================================
do $$
declare t text; c record;
begin
  foreach t in array array['cnc_entries','cnc_contacts'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    for c in select conname from pg_constraint
              where conrelid = ('public.' || t)::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%relation%' loop
      execute format('alter table public.%I drop constraint %I', t, c.conname);
    end loop;
    execute format('alter table public.%I add constraint %I check (relation in (''family'',''relative'',''friend'',''school'',''work'',''acquaint'',''etc''))', t, t || '_relation_check');
  end loop;
end $$;

-- 화면이 「학교」 저장 가능 여부를 확인하는 용도
create or replace function public.cnc_has_school() returns boolean language sql immutable as $$ select true $$;
grant execute on function public.cnc_has_school() to authenticated;
