-- 1066 최고관리자 전용 Pet 반려동물 프로필 조회 (되돌리기: 1066-admin-pet-profiles-rollback.sql)
-- · 누가: 최고관리자(super_admin)만. 일반 관리자·회원은 서버에서 거절돼요.
-- · 무엇을: 반려동물 프로필(이름·종·품종·생일·성별·중성화·체중·알러지·건강 상태·등록일)과 보호자 이메일(목록은 일부 가림).
-- · 무엇을 안 보나: 급여·산책·방문 기록, 사진, 메모, 위치, 커뮤니티 글 등 기록 내용은 돌려주지 않아요(개수만).
-- · 기록: 조회할 때마다 관리자 감사 기록(누가·언제·무엇을)에 남아요(sql/1045 가 있으면).
-- · 개인정보 처리방침·이용약관에 이 내용이 반영돼 있어요(v3.3.79).
begin;

do $$ begin
  if to_regclass('moapet.pets') is null then raise exception '먼저 Pet 표(moapet.pets)가 필요합니다.'; end if;
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 sql/1033 의 최고관리자 판별 함수가 필요합니다.'; end if;
end $$;

create or replace function public.admin_pet_list(p_q text default null, p_limit int default 50, p_offset int default 0)
returns json language plpgsql volatile security definer set search_path = public, moapet, auth, pg_temp as $fn$
declare lim int := greatest(1, least(coalesce(p_limit, 50), 100)); off int := greatest(0, coalesce(p_offset, 0));
        q text := nullif(btrim(coalesce(p_q, '')), ''); total bigint; rows json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select count(*) into total from moapet.pets p join auth.users u on u.id = p.owner_id
   where q is null or p.name ilike '%' || q || '%' or u.email ilike '%' || q || '%' or coalesce(p.breed, '') ilike '%' || q || '%';
  select coalesce(json_agg(x), '[]'::json) into rows from (
    select p.id, p.name, p.species, p.breed, p.birth, p.sex, p.neutered, p.weight,
           (coalesce(p.allergies, '{}') || coalesce(p.custom_allergies, '{}')) as allergies, p.conditions, p.created_at,
           left(u.email, 2) || '***@' || split_part(u.email, '@', 2) as owner_masked,
           (select count(*) from moapet.pet_members m where m.pet_id = p.id) as guardians
      from moapet.pets p join auth.users u on u.id = p.owner_id
     where q is null or p.name ilike '%' || q || '%' or u.email ilike '%' || q || '%' or coalesce(p.breed, '') ilike '%' || q || '%'
     order by p.created_at desc limit lim offset off) x;
  if to_regprocedure('public.livera_audit_write(text,text,jsonb)') is not null then
    perform public.livera_audit_write('pet_profile_list', left(coalesce(q, ''), 60), jsonb_build_object('limit', lim, 'offset', off, 'total', total));
  end if;
  return json_build_object('total', total, 'rows', rows);
end $fn$;
revoke all on function public.admin_pet_list(text, int, int) from public, anon;
grant execute on function public.admin_pet_list(text, int, int) to authenticated;

create or replace function public.admin_pet_detail(p_pet uuid)
returns json language plpgsql volatile security definer set search_path = public, moapet, auth, pg_temp as $fn$
declare r json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select json_build_object(
      'id', p.id, 'name', p.name, 'species', p.species, 'breed', p.breed, 'birth', p.birth, 'sex', p.sex, 'neutered', p.neutered,
      'weight', p.weight, 'target_weight', p.target_weight, 'allergies', p.allergies, 'custom_allergies', p.custom_allergies,
      'conditions', p.conditions, 'created_at', p.created_at, 'updated_at', p.updated_at,
      'owner_email', u.email, 'owner_name', (select display_name from moapet.profiles f where f.id = p.owner_id),
      'guardians', (select count(*) from moapet.pet_members m where m.pet_id = p.id),
      'counts', json_build_object(
        'feed', (select count(*) from moapet.feed_logs x where x.pet_id = p.id),
        'walks', (select count(*) from moapet.walks x where x.pet_id = p.id),
        'vaccinations', (select count(*) from moapet.vaccinations x where x.pet_id = p.id),
        'weights', (select count(*) from moapet.weights x where x.pet_id = p.id)))
    into r from moapet.pets p join auth.users u on u.id = p.owner_id where p.id = p_pet;
  if r is null then raise exception 'NOT_FOUND'; end if;
  if to_regprocedure('public.livera_audit_write(text,text,jsonb)') is not null then
    perform public.livera_audit_write('pet_profile_view', p_pet::text, null);
  end if;
  return r;
end $fn$;
revoke all on function public.admin_pet_detail(uuid) from public, anon;
grant execute on function public.admin_pet_detail(uuid) to authenticated;

commit;
