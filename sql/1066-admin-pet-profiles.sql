-- 1066 최고관리자 전용 Pet 반려동물 프로필 조회 (되돌리기: 1066-admin-pet-profiles-rollback.sql)
-- · 누가: 최고관리자(super_admin)만. 일반 관리자·회원은 서버에서 거절돼요.
-- · 무엇을: 반려동물 프로필(이름·종·품종·생일·성별·중성화·체중·알러지·건강 상태)과 보호자(이름·이메일은 일부 가림).
-- · 한 가족(공동 보호자)이 같은 아이를 각자 계정에 가지고 있으면 한 줄로 묶고, 보호자를 함께 보여줘요.
-- · 프로필은 앱이 저장한 값(moapet.user_state)을 읽어요. 없으면 moapet.pets 값을 써요.
-- · 무엇을 안 보나: 급여·산책·방문 기록, 사진, 메모, 위치, 커뮤니티 글 등 기록 내용은 돌려주지 않아요.
-- · 기록: 조회할 때마다 관리자 감사 기록에 남아요(sql/1045 가 있으면).
-- · 개인정보 처리방침·이용약관에 반영돼 있어요. (다시 실행해도 안전해요)
begin;

do $$ begin
  if to_regclass('moapet.pets') is null then raise exception '먼저 Pet 표(moapet.pets)가 필요합니다.'; end if;
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 sql/1033 의 최고관리자 판별 함수가 필요합니다.'; end if;
end $$;

drop function if exists public.admin_pet_detail(uuid);

create or replace function public.admin_pet_list(p_q text default null, p_limit int default 50, p_offset int default 0)
returns json language plpgsql volatile security definer set search_path = public, moapet, auth, pg_temp as $fn$
declare lim int := greatest(1, least(coalesce(p_limit, 50), 100)); off int := greatest(0, coalesce(p_offset, 0));
        q text := nullif(btrim(coalesce(p_q, '')), ''); total bigint := 0; rows json;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  with pu as (  -- 아이별 관련 계정(소유자 + 공동 보호자)
    select id as pet_id, owner_id as user_id from moapet.pets
    union select pet_id, user_id from moapet.pet_members
  ), hh as (    -- 계정별 가족 대표(같은 아이를 같이 돌보는 계정끼리 묶음)
    select a.user_id, min(b.user_id::text) as hid
      from pu a join pu b on b.pet_id = a.pet_id group by a.user_id
  ), usr as (
    select u.id as user_id, coalesce(h.hid, u.id::text) as hid, u.email,
           (select f.display_name from moapet.profiles f where f.id = u.id) as dname
      from auth.users u left join hh h on h.user_id = u.id
  ), jp as (    -- 앱에 저장된 프로필
    select s.user_id, e.v->>'name' as name, coalesce(nullif(e.v->>'species',''), 'dog') as species,
           e.v->>'breed' as breed, e.v->>'birth' as birth, e.v->>'sex' as sex,
           case when e.v->>'neutered' in ('true','false') then (e.v->>'neutered')::boolean end as neutered,
           case when e.v->>'weight' ~ '^[0-9]+(\.[0-9]+)?$' then (e.v->>'weight')::numeric end as weight,
           case when e.v->>'targetWeight' ~ '^[0-9]+(\.[0-9]+)?$' then (e.v->>'targetWeight')::numeric end as tw,
           (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(case when jsonb_typeof(e.v->'allergies') = 'array' then e.v->'allergies' else '[]'::jsonb end) x)
             || (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(case when jsonb_typeof(e.v->'custom') = 'array' then e.v->'custom' else '[]'::jsonb end) x) as allergies,
           (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(case when jsonb_typeof(e.v->'conditions') = 'array' then e.v->'conditions' else '[]'::jsonb end) x) as conditions,
           s.updated_at as at
      from moapet.user_state s
      cross join lateral jsonb_array_elements(case when jsonb_typeof(s.payload->'pets') = 'array' then s.payload->'pets' else '[]'::jsonb end) e(v)
     where coalesce(e.v->>'name', '') <> ''
  ), tp as (    -- 표에만 있는 아이(앱 저장값이 없는 경우)
    select p.owner_id as user_id, p.name, coalesce(p.species, 'dog') as species, p.breed, p.birth::text as birth, p.sex, p.neutered,
           p.weight::numeric as weight, p.target_weight::numeric as tw,
           coalesce(p.allergies, '{}') || coalesce(p.custom_allergies, '{}') as allergies, coalesce(p.conditions, '{}') as conditions, p.updated_at as at
      from moapet.pets p
     where not exists (select 1 from jp where jp.user_id = p.owner_id and lower(jp.name) = lower(p.name))
  ), raw as (
    select * from jp union all select * from tp
  ), g as (     -- 가족 + 이름 + 종으로 한 줄
    select distinct on (usr.hid, lower(r.name), r.species)
           usr.hid, r.name, r.species, r.breed, r.birth, r.sex, r.neutered, r.weight, r.tw, r.allergies, r.conditions, r.at
      from raw r join usr on usr.user_id = r.user_id
     order by usr.hid, lower(r.name), r.species,
              ((coalesce(r.breed, '') <> '')::int + (coalesce(r.birth, '') <> '')::int + (r.weight is not null)::int) desc, r.at desc nulls last
  ), gg as (
    select g.*, (select json_agg(json_build_object(
                    'name', coalesce(nullif(u.dname, ''), '(이름 없음)'),
                    'email', left(u.email, 2) || '***@' || split_part(u.email, '@', 2),
                    'role', case when u.user_id::text = g.hid then '대표 보호자' else '공동 보호자' end)
                  order by (u.user_id::text = g.hid) desc, u.email)
                  from usr u where u.hid = g.hid) as guardians,
           (select string_agg(lower(u.email), ' ') from usr u where u.hid = g.hid) as emails
      from g
  ), f as (
    select * from gg
     where q is null or name ilike '%' || q || '%' or coalesce(breed, '') ilike '%' || q || '%' or coalesce(emails, '') ilike '%' || q || '%'
  )
  select (select count(*) from f),
         coalesce((select json_agg(x) from (
           select name, species, breed, birth, sex, neutered, weight, tw as target_weight, allergies, conditions, guardians
             from f order by name, hid limit lim offset off) x), '[]'::json)
    into total, rows;
  if to_regprocedure('public.livera_audit_write(text,text,jsonb)') is not null then
    perform public.livera_audit_write('pet_profile_list', left(coalesce(q, ''), 60), jsonb_build_object('limit', lim, 'offset', off, 'total', total));
  end if;
  return json_build_object('total', total, 'rows', rows);
end $fn$;
revoke all on function public.admin_pet_list(text, int, int) from public, anon;
grant execute on function public.admin_pet_list(text, int, int) to authenticated;

commit;
