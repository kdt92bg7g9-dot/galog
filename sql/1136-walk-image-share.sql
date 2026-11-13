-- 1136 — Pet 산책 코스 그림을 공동 보호자와 함께 보기 (2026-11-13 대표 지시)
--  · 선택(코스 그림 함께 보기를 쓰려면 필수). 이미 저장된 코스 그림은 바꾸지 않습니다 — 모두 「함께 보기 꺼짐」으로 시작합니다.
--  ① ds_walk_images 에 shared(함께 보기) 칸을 더합니다. 기본은 꺼짐. 산책을 기록한 본인이 산책마다 직접 켭니다.
--  ② ds_walk_images_shared(산책 번호들): 함께 보기를 켠 코스 그림 가운데, 나와 같은 아이를 함께 돌보는 보호자(소유자·공동 보호자)가 올린 것만 돌려줍니다.
--     · 같은 아이를 함께 돌보지 않는 사람에게는 산책 번호를 알아도 내려가지 않습니다. 꺼 두면 바로 보이지 않습니다.
--  · 되돌리기: sql/1136-walk-image-share-rollback.sql
alter table public.ds_walk_images add column if not exists shared boolean not null default false;

create or replace function public.ds_walk_images_shared(p_walk_ids text[]) returns table (walk_id text, img text)
language sql stable security definer set search_path to 'public', 'datasmith_pet', 'auth' as $fn$
  select i.walk_id, i.img
    from public.ds_walk_images i
   where auth.uid() is not null
     and i.shared
     and i.user_id <> auth.uid()
     and i.walk_id = any ((coalesce(p_walk_ids, '{}'::text[]))[1:60])
     and exists (
       select 1 from datasmith_pet.pets p
        where (p.owner_id = auth.uid() or exists (select 1 from datasmith_pet.pet_members m where m.pet_id = p.id and m.user_id = auth.uid()))
          and (p.owner_id = i.user_id or exists (select 1 from datasmith_pet.pet_members m2 where m2.pet_id = p.id and m2.user_id = i.user_id)))
   limit 60;
$fn$;
revoke all on function public.ds_walk_images_shared(text[]) from public, anon;
grant execute on function public.ds_walk_images_shared(text[]) to authenticated;
notify pgrst, 'reload schema';
select '1136 ok' as ok;
