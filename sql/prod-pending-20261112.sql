-- =====================================================================
-- 운영에 아직 실행하지 않은 SQL 한 파일 (2026-11-12 기준) — 위에서 아래로 한 번에 실행하면 됩니다.
--   ① 1104 Pet: 앱에서 지운 반려동물이 서버 표에 남지 않게 앞으로 자동 정리 (필수는 아님 · 권장)
--   ② 1106 회원 관리: 마지막 접속일 표시 (실행해야 운영 화면에 날짜가 보임)
-- 포함하지 않은 것: 1105 Lifeties (스테이징 전용 — 운영에는 실행하지 않습니다)
-- 지금 있는 이용자 데이터를 바꾸거나 지우지 않습니다. ①은 "앞으로 이용자가 앱에서 지운 반려동물"만 서버 표에서도 지웁니다.
-- 되돌리기: sql/1104-pet-mirror-cleanup-rollback.sql · sql/1106-admin-last-seen-rollback.sql
-- 여러 번 실행해도 안전합니다(같은 결과).
-- =====================================================================

-- ───────────── ① 1104 ─────────────
-- 1104 이용자가 앱에서 지운 반려동물이 서버의 가족 연결용 표(datasmith_pet.pets)에 남는 문제 정리 (되돌리기: 1104-pet-mirror-cleanup-rollback.sql)
-- · 원인: 그 표는 가족 연결 때 앱 저장값을 한 번 복사해 둔 표라, 앱에서 지워도 따라서 지워지지 않았어요.
-- · 앞으로: 앱 저장값이 저장될 때 그 계정 표에서 앱에는 없는 아이를 지워요. 지우지 않는 경우: (1) 함께 돌보는 보호자가 연결돼 있을 때 (2) 앱 저장값에 아이가 하나도 없거나 형식이 이상할 때. 실패해도 저장은 막지 않고 알림 실패 기록에 남겨요.
-- · 지금 쌓여 있는 것은 한 번 정리하지 않아요(현재 운영·스테이징에 해당하는 행 없음). 이용자가 지운 정보를 지우는 것이라 백업 표 bk_20261111 에 복사본이 있어요.
begin;
do $chk$ begin
  if to_regclass('datasmith_pet.pets') is null or to_regclass('datasmith_pet.user_state') is null then raise exception '먼저 Pet 표가 필요합니다.'; end if;
  if to_regclass('datasmith_pet.pet_members') is null then raise exception '먼저 pet_members 가 필요합니다.'; end if;
end $chk$;

create or replace function datasmith_pet.trg_pet_mirror_cleanup()
returns trigger language plpgsql security definer set search_path = datasmith_pet, public, pg_temp as $f$
begin
  begin
    if jsonb_typeof(new.payload -> 'pets') = 'array' and jsonb_array_length(new.payload -> 'pets') > 0 then
      delete from datasmith_pet.pets p
       where p.owner_id = new.user_id
         and not exists (select 1 from jsonb_array_elements(new.payload -> 'pets') e(v) where lower(btrim(coalesce(e.v ->> 'name', ''))) = lower(btrim(p.name)))
         and not exists (select 1 from datasmith_pet.pet_members m where m.pet_id = p.id and m.user_id <> p.owner_id);
    end if;
  exception when others then
    begin perform public._ds_notify_fail('pet_mirror_cleanup', sqlerrm); exception when others then null; end;
  end;
  return null;
end $f$;
revoke all on function datasmith_pet.trg_pet_mirror_cleanup() from public, anon, authenticated;

drop trigger if exists trg_pet_mirror_cleanup on datasmith_pet.user_state;
create trigger trg_pet_mirror_cleanup after update of payload on datasmith_pet.user_state
  for each row when (old.payload is distinct from new.payload) execute function datasmith_pet.trg_pet_mirror_cleanup();
commit;
select '완료: 1104 Pet 삭제 반영(가족 연결 표 정리)' as result;

-- ───────────── ② 1106 ─────────────
-- 1106 회원 관리: 마지막 접속일 표시 (최고관리자 전용) — 2026-11-12 대표 지시
-- 무엇이 바뀌나: admin_search_members 결과에 last_seen(마지막 접속 시각) 한 칸 추가. 최고관리자가 부를 때만 값이 나오고, 일반 관리자는 null.
--   값 = 휴면 관리용으로 이미 모으는 ds_account_state.last_seen_at 과 로그인 시각(auth.users.last_sign_in_at) 중 더 최근 것.
-- 이용자 데이터: 바꾸거나 지우지 않음(읽기만). 새로 모으는 정보 없음. 되돌리기: sql/1106-admin-last-seen-rollback.sql
create or replace function public.admin_search_members(p_query text default null, p_reveal boolean default false)
returns json language plpgsql volatile security definer set search_path = public as $$
declare r json; sup boolean := public.datasmith_is_super_admin();
begin
  if not public.datasmith_is_admin() then raise exception 'FORBIDDEN'; end if; -- DS_GUARD
  perform public.datasmith_audit_write(case when p_reveal then 'member.search.reveal_email' else 'member.search' end,
                                    null, jsonb_build_object('query', left(coalesce(p_query,''), 100)));
  select coalesce(json_agg(x order by x.email), '[]'::json) into r
  from (
    select au.id,
           case when p_reveal then au.email else public.datasmith_mask_email(au.email) end as email,
           au.created_at, m.tier, m.status, m.source, m.started_at,
           case when sup then greatest(s.last_seen_at, au.last_sign_in_at) else null end as last_seen,
           (select coalesce(json_agg(json_build_object('service_key', e.service_key, 'source', e.source,
                      'expires_at', e.expires_at) order by e.service_key), '[]'::json)
              from public.datasmith_entitlements e
             where e.user_id = au.id and (e.expires_at is null or e.expires_at > now())) as services
      from auth.users au
      left join public.datasmith_memberships m on m.user_id = au.id
      left join public.ds_account_state s on s.user_id = au.id
     where p_query is null or btrim(p_query) = ''
        or au.email ilike '%' || btrim(p_query) || '%'
        or au.id::text ilike '%' || btrim(p_query) || '%'
     limit 25
  ) x;
  return r;
end $$;
revoke all on function public.admin_search_members(text, boolean) from public, anon;
grant execute on function public.admin_search_members(text, boolean) to authenticated;

-- ───────────── 확인: 두 칸 모두 true 면 끝 ─────────────
select (select count(*) from pg_trigger where tgname = 'trg_pet_mirror_cleanup') > 0 as "1104 적용됨",
       (select prosrc like '%last_seen%' from pg_proc where proname = 'admin_search_members') as "1106 적용됨";
