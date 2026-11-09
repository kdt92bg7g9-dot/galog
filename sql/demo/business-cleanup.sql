-- ============================================================
-- DATASMITH 체험용 가짜 데이터 정리 — Business
-- 대상: 대상 계정(_demo_target)의 사업장 중 이름이 정확히 「[데모] 달빛골목 커피」인 것과 그 하위 데이터만 삭제합니다.
-- 다른 사업장·다른 계정의 데이터, 이름이 다른 사업장은 건드리지 않습니다. (sql/demo/00-header.sql 을 먼저 실행해 대상 계정을 지정)
-- 하위 데이터는 사업장 id 로 연결되므로 사업장 단위로 지웁니다(기록→항목 순서 제약 때문에 자식 표부터 차례로).
-- ============================================================
do $demo_biz_clean$
declare
  uid uuid := (select id from _demo_target);
  r record; n int := 0;
begin
  if uid is null then raise exception '_demo_target 이 비어 있습니다. 먼저 00-header.sql 을 실행하세요.'; end if;
  if to_regclass('public.biz_profiles') is null then raise notice 'Business 테이블이 없어 건너뜁니다.'; return; end if;
  for r in select id from public.biz_profiles where user_id = uid and name = '[데모] 달빛골목 커피' loop
    delete from public.biz_bills        where profile_id = r.id;
    delete from public.biz_partners     where profile_id = r.id;
    delete from public.biz_goals        where profile_id = r.id;
    delete from public.biz_tax_calcs    where profile_id = r.id;
    delete from public.biz_assets       where profile_id = r.id;
    delete from public.biz_fixed_costs  where profile_id = r.id;
    delete from public.biz_stock_moves  where profile_id = r.id;
    delete from public.biz_items        where profile_id = r.id;
    delete from public.biz_entries      where profile_id = r.id;
    delete from public.biz_categories   where profile_id = r.id;
    delete from public.biz_profiles     where id = r.id;   -- 멤버·초대(있다면)는 사업장 삭제 때 함께 정리됨
    n := n + 1;
  end loop;
  raise notice 'Business 데모 정리: 사업장 %개와 하위 데이터를 삭제했습니다.', n;
end
$demo_biz_clean$;
