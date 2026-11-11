-- 1100 프로필 관리: 활성/삭제 상태 표시 (되돌리기: 1100-profile-status-rollback.sql)
-- · Pet: 앱 저장값에 있으면 「활성」, 서버 표에만 남아 있고 그 계정의 앱 저장값에서는 빠졌으면 「삭제됨(이용자가 앱에서 지움)」, 계정의 앱 저장값 자체가 없으면 「앱 저장 없음」. 마지막 저장 시각도 함께.
-- · 그 밖의 서비스: 이용자가 지우면 표에서 바로 사라지므로 목록에 있는 것은 활성이고, 계정이 없는 프로필은 「계정 없음」.
-- · 이용자 기록은 바꾸거나 지우지 않아요(조회만). 현재 운영 함수 본문에서 한 줄씩만 바꿔요(자리를 못 찾으면 중단).
begin;
do $p$
declare d text; n text;
begin
  d := pg_get_functiondef('public.admin_pet_list(text,integer,integer)'::regprocedure);
  if position('as last_saved' in d) = 0 then
    n := replace(d, 's.updated_at as at', 's.updated_at as at, ''active''::text as st');
    if n = d then raise exception 'PET_ANCHOR_1'; end if; d := n;
    n := replace(d, 'p.updated_at as at', 'p.updated_at as at, case when exists (select 1 from datasmith_pet.user_state us where us.user_id = p.owner_id) then ''deleted'' else ''nostate'' end as st');
    if n = d then raise exception 'PET_ANCHOR_2'; end if; d := n;
    n := replace(d, 'r.conditions, r.at', 'r.conditions, r.at, r.st');
    if n = d then raise exception 'PET_ANCHOR_3'; end if; d := n;
    n := replace(d, 'order by usr.hid, lower(r.name), r.species,', 'order by usr.hid, lower(r.name), r.species, (r.st = ''active'') desc,');
    if n = d then raise exception 'PET_ANCHOR_4'; end if; d := n;
    n := replace(d, 'allergies, conditions, guardians', 'allergies, conditions, guardians, st as status, at as last_saved');
    if n = d then raise exception 'PET_ANCHOR_5'; end if;
    execute n;
  end if;

  d := pg_get_functiondef('public.admin_profile_list(text,text,integer,integer)'::regprocedure);
  if position('as status' in d) = 0 then
    n := replace(d, 'select service, name, sub, email, extra, created_at, updated_at from _pf', 'select service, name, sub, email, extra, created_at, updated_at, case when email is null then ''orphan'' else ''active'' end as status from _pf');
    if n = d then raise exception 'PROFILE_ANCHOR'; end if;
    execute n;
  end if;
end $p$;
commit;
select '완료: 1100 프로필 활성/삭제 상태' as result;
