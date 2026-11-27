-- [1262 되돌리기] 돌봄 말풍선을 끕니다. 돌봄 범위(pet · baby · parent)로 남은 말풍선이 있으면 범위 제약을 되돌릴 수 없으므로,
--   먼저 건수를 확인하고(아래 select), 0건일 때만 제약을 예전으로 돌립니다. 있으면 함수만 예전으로 돌려 새 글을 막습니다(글은 지우지 않음).
begin;
create or replace function public._rn_people(p_scope text, p_owner uuid, p_profile uuid) returns table(uid uuid)
language sql stable security definer set search_path to 'public', 'datasmith_asset', 'pg_temp' as $fn$
  select p_owner where p_scope = 'book' and p_owner is not null
  union select s.member_id from datasmith_asset.book_shares s where p_scope = 'book' and s.owner_id = p_owner
  union select b.user_id from public.biz_profiles b where p_scope = 'biz' and b.id = p_profile
  union select m.user_id from public.biz_members m where p_scope = 'biz' and m.profile_id = p_profile and m.user_id is not null
  union select p.user_id from public.ds_proj p where p_scope = 'proj' and p.id = p_profile
  union select m.user_id from public.ds_proj_members m where p_scope = 'proj' and m.proj_id = p_profile and m.status = 'on' and m.user_id is not null
$fn$;
revoke all on function public._rn_people(text, uuid, uuid) from public, anon, authenticated;
do $$ begin
  if not exists (select 1 from public.ds_rec_notes where scope in ('pet', 'baby', 'parent')) then
    alter table public.ds_rec_notes drop constraint if exists ds_rec_notes_scope_check;
    alter table public.ds_rec_notes add constraint ds_rec_notes_scope_check check (scope in ('book', 'biz', 'proj'));
    alter table public.ds_rec_notes drop constraint if exists ds_rec_notes_check;
    alter table public.ds_rec_notes add constraint ds_rec_notes_check check (
         (scope = 'book' and owner_id is not null and profile_id is null and proj_id is null)
      or (scope = 'biz' and profile_id is not null and owner_id is null and proj_id is null)
      or (scope = 'proj' and proj_id is not null and owner_id is null and profile_id is null));
  end if;
end $$;
drop function if exists public._rn_care_open(text);
commit;
-- ds_note_add 는 돌봄 범위를 받지 못하게 된(_rn_people 에서 빠진) 뒤에도 살림 쪽은 예전과 똑같이 동작하므로 그대로 둡니다.
