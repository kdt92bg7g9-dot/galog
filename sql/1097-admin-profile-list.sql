-- 1097 프로필 관리: 모든 서비스의 프로필을 서비스별로 걸러서 조회(최고관리자 전용, 조회는 감사 기록에 남음)
-- · 보이는 것: 이름·한 줄 소개·가려진 이메일·만든/고친 날 등 프로필 겉 정보만. 기록 내용, 연락처, 키·몸무게 같은 건강 정보, 사진 주소는 보이지 않아요.
-- · Pet 반려동물 프로필은 기존 admin_pet_list 를 그대로 써요(가족 묶음). 이 함수는 그 밖의 서비스용이에요.
-- 되돌리기: 1097-admin-profile-list-rollback.sql
begin;
do $chk$ begin
  if to_regprocedure('public.datasmith_is_super_admin()') is null then raise exception '먼저 최고관리자 함수가 필요합니다.'; end if;
end $chk$;

create or replace function public.admin_profile_list(p_service text default 'all', p_q text default null, p_limit int default 30, p_offset int default 0)
returns json language plpgsql volatile security definer set search_path = public, auth, pg_temp as $f$
declare
  lim int := greatest(1, least(coalesce(p_limit, 30), 100)); off int := greatest(0, coalesce(p_offset, 0));
  sv text := coalesce(nullif(p_service, ''), 'all'); q text := nullif(btrim(coalesce(p_q, '')), ''); total bigint := 0; rows json; cnt json;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if sv not in ('all','cv','business','workout','asset','community','walk') then raise exception 'INVALID_SERVICE'; end if;
  create temp table if not exists _pf (service text, name text, sub text, email text, extra jsonb, created_at timestamptz, updated_at timestamptz) on commit drop;
  truncate _pf;
  if to_regclass('datasmith_cv.profile') is not null then
    insert into _pf select 'cv', coalesce(nullif(p.full_name, ''), '(이름 없음)'), nullif(p.role, ''), u.email,
      jsonb_build_object('소재지', p.location, '언어', p.lang, '사진', (coalesce(p.photo_url, '') <> '')), null, p.updated_at
      from datasmith_cv.profile p left join auth.users u on u.id = p.owner_id;
  end if;
  if to_regclass('public.biz_profiles') is not null then
    insert into _pf select 'business', coalesce(nullif(b.name, ''), '(이름 없음)'), b.template_key || ' · ' || b.currency, u.email,
      jsonb_build_object('구성원 수', (select count(*) from public.biz_members m where m.profile_id = b.id)), b.created_at, b.updated_at
      from public.biz_profiles b left join auth.users u on u.id = b.user_id;
  end if;
  if to_regclass('public.wk_profile') is not null then
    insert into _pf select 'workout', '(운동 프로필)', null, u.email,
      jsonb_build_object('동의', (w.consent_at is not null)), null, w.updated_at
      from public.wk_profile w left join auth.users u on u.id = w.user_id;   -- 키·몸무게·출생연도는 건강 정보라 조회하지 않음
  end if;
  if to_regclass('datasmith_asset.profiles') is not null then
    insert into _pf select 'asset', coalesce(nullif(a.display_name, ''), '(이름 없음)'), null, coalesce(u.email, a.email),
      '{}'::jsonb, a.created_at, a.updated_at
      from datasmith_asset.profiles a left join auth.users u on u.id = a.id;
  end if;
  if to_regclass('public.community_profiles') is not null then
    insert into _pf select 'community', coalesce(nullif(c.nickname, ''), '(별명 없음)'), nullif(left(c.bio, 80), ''), u.email,
      jsonb_build_object('아바타', (coalesce(c.avatar_path, '') <> ''), '동의 버전', c.consent_ver), c.created_at, c.updated_at
      from public.community_profiles c left join auth.users u on u.id = c.user_id;
  end if;
  if to_regclass('datasmith_pet.walk_profiles') is not null then
    insert into _pf select 'walk', coalesce(nullif(w.pet_name, ''), '(이름 없음)'), '@' || w.handle || coalesce(' · ' || nullif(left(w.bio, 60), ''), ''), u.email,
      jsonb_build_object('종', w.species, '크기', w.size, '목록 공개', w.listed), null, w.updated_at
      from datasmith_pet.walk_profiles w left join auth.users u on u.id = w.user_id;
  end if;
  update _pf set email = case when email is null then null else left(email, 2) || '***@' || split_part(email, '@', 2) end
   where true;
  select coalesce(json_object_agg(service, n), '{}'::json) into cnt from (select service, count(*)::int n from _pf group by service) z;
  select count(*) into total from _pf where (sv = 'all' or service = sv) and (q is null or name ilike '%' || q || '%' or coalesce(sub, '') ilike '%' || q || '%' or coalesce(email, '') ilike '%' || q || '%');
  select coalesce(json_agg(x), '[]'::json) into rows from (
    select service, name, sub, email, extra, created_at, updated_at from _pf
     where (sv = 'all' or service = sv) and (q is null or name ilike '%' || q || '%' or coalesce(sub, '') ilike '%' || q || '%' or coalesce(email, '') ilike '%' || q || '%')
     order by updated_at desc nulls last, name limit lim offset off) x;
  if to_regprocedure('public.datasmith_audit_write(text,text,jsonb)') is not null then
    perform public.datasmith_audit_write('profile_list', left(sv || ':' || coalesce(q, ''), 60), jsonb_build_object('limit', lim, 'offset', off, 'total', total));
  end if;
  return json_build_object('total', total, 'counts', cnt, 'rows', rows);
end $f$;
revoke all on function public.admin_profile_list(text, text, int, int) from public, anon;
grant execute on function public.admin_profile_list(text, text, int, int) to authenticated;
commit;
select '완료: 1097 프로필 관리(전 서비스)' as result;
