-- 1273 · 「탄비네」에 이미 들어와 있는 구성원에게도 반려동물 기록 함께 쓰기를 켬 (2026-11-29 대표 「이미 초대된 사람들은 기본적으로 가계부랑 반려동물 기록 허용으로 · 탄비네는」)
-- 가계부 권한은 두 구성원 모두 이미 「보기 · 추가 · 수정 · 삭제」라 바꾸지 않음.
-- 바뀌는 것: 가족을 만든 사람 ↔ 아직 연결이 없던 구성원 1명 사이에 연결(ds_links) 1줄 + 반려동물 함께 쓰기(ds_link_shares 'pet') 2줄이 새로 생김. 이미 있던 줄은 바꾸지 않음(1272 의 _biz_join_also_pet 그대로 씀).
-- 되돌리기: 1273-rollback.sql
begin;
do $$
declare pid uuid := '28d81afd-b8df-4319-8bef-240b6cba03c7'; ow uuid; r record;
begin
  ow := public.biz_owner_of(pid);
  if ow is null then raise exception 'no owner'; end if;
  for r in select user_id from public.biz_members where profile_id = pid and user_id <> ow loop
    perform public._biz_join_also_pet(ow, r.user_id);
  end loop;
end $$;
commit;
