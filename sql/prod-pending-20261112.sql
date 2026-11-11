-- [2026-11-12 02:58] 이 파일의 1104·1106·1107·1108 은 모두 운영에 반영됐습니다. 다시 실행해도 안전하지만 실행할 필요는 없습니다.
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


-- ===================== 1107 — Envelope 「형태 직접 추가」 칸 (선택) =====================
-- =====================================================================
-- DATASMITH v3.14.30 — 1107-envelope-gift-label.sql  (Envelope 「형태 직접 추가」 — 선택)
-- ■ 하는 일: envelope_entries 에 gift_label(최대 20자) 칸 추가 — 형태가 「기타」일 때 이용자가 직접 적은 이름(예: 상품권·근조기)을 저장.
--   저장할 때 형태가 기타가 아니면 자동으로 비우고, 백업 복원(envelope_import)에서도 함께 되살립니다.
-- ■ 건드리지 않는 것: 기존 기록(한 줄도 바꾸지 않음. 새 칸은 비어 있는 채로 추가)·다른 표.
-- ■ 선행: Envelope 기본 표(envelope_entries)와 1039(kind_label). ■ 재실행 안전. ■ 되돌리기: sql/1107-envelope-gift-label-rollback.sql
-- ■ 이 SQL 이 없으면: 화면에 「직접 추가」 입력칸이 나타나지 않습니다(형태는 현금·선물·화환·조화·기타 네 가지만).
-- =====================================================================
do $$ begin
  if to_regclass('public.envelope_entries') is null then raise exception 'envelope_entries 표가 없습니다. Envelope 기본 SQL 을 먼저 실행해 주세요.'; end if;
end $$;
alter table public.envelope_entries add column if not exists gift_label text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'envelope_entries_gift_label_chk') then
    alter table public.envelope_entries add constraint envelope_entries_gift_label_chk check (gift_label is null or char_length(gift_label) <= 20);
  end if;
end $$;

create or replace function public.envelope_entries_guard() returns trigger language plpgsql set search_path = public as $$
begin
  new.person := btrim(new.person); new.updated_at := now();
  new.kind_label := case when new.kind = 'etc' then nullif(btrim(coalesce(new.kind_label, '')), '') else null end;
  new.gift_label := case when new.gift = 'etc' then nullif(btrim(coalesce(new.gift_label, '')), '') else null end;
  if tg_op = 'INSERT' and (select count(*) from public.envelope_entries where user_id = new.user_id) >= 5000 then raise exception 'envelope_limit_reached'; end if;
  return new;
end $$;

-- 백업 복원: 기존 함수 본문에 「gift_label 되살리기」 한 줄만 끼워 넣습니다(이미 들어 있으면 건너뜀).
do $$ declare d text; begin
  d := pg_get_functiondef('public.envelope_import(jsonb)'::regprocedure);
  if position('gift_label' in d) = 0 then
    d := replace(d, E'    n := n + 1;', E'    if r ? ''gift_label'' then update public.envelope_entries set gift_label = r->>''gift_label'' where id = (r->>''id'')::uuid and user_id = me; end if;\n    n := n + 1;');
    execute d;
  end if;
end $$;

-- 확인: 칸 1개, 조건 1개, 두 함수에 gift_label 이 들어 있어야 합니다.
select (select count(*) from information_schema.columns where table_schema='public' and table_name='envelope_entries' and column_name='gift_label') as col,
       (select count(*) from pg_constraint where conname='envelope_entries_gift_label_chk') as chk,
       position('gift_label' in pg_get_functiondef('public.envelope_entries_guard()'::regprocedure)) > 0 as guard_ok,
       position('gift_label' in pg_get_functiondef('public.envelope_import(jsonb)'::regprocedure)) > 0 as import_ok;


-- ===================== 1108 — 통합 백업 「빠짐없이 보강」의 스키마 이름 고치기 =====================
-- =====================================================================
-- DATASMITH v3.14.33 — 1108-complete-backup-schema-names.sql  (통합 백업의 「빠짐없이 보강」이 옛 스키마 이름을 보고 있던 문제)
-- ■ 문제: ds_export_complete(1040)는 public·livfolio·moapet·resume_archive 를 훑도록 돼 있는데, 스키마 이름을
--   datasmith_asset·datasmith_pet·datasmith_cv 로 바꾼 뒤로는 public 만 훑고 있었습니다.
--   그래서 기본 목록(export_all_my_data)에 없는 표 — Pet 산책 친구·산책 파티(walk_*), Asset 자산 넘겨주기(asset_transfers) — 가 통합 백업에서 빠졌습니다.
-- ■ 하는 일: 함수 본문에서 옛 스키마 이름만 새 이름으로 바꿉니다(본문 나머지는 그대로). 읽기 전용 함수이며 데이터는 한 줄도 바꾸지 않습니다.
-- ■ 재실행 안전(이미 바뀌어 있으면 아무것도 하지 않음). ■ 되돌리기: sql/1108-complete-backup-schema-names-rollback.sql
-- =====================================================================
do $$ declare d text; begin
  if to_regprocedure('public.ds_export_complete()') is null then raise exception '먼저 1040-complete-backup.sql 을 실행해 주세요.'; end if;
  d := pg_get_functiondef('public.ds_export_complete()'::regprocedure);
  if position('''livfolio''' in d) > 0 or position('moapet.' in d) > 0 then
    d := replace(d, '(''public'',''livfolio'',''moapet'',''resume_archive'')', '(''public'',''datasmith_asset'',''datasmith_pet'',''datasmith_cv'')');
    d := replace(d, 'livfolio.', 'datasmith_asset.');
    d := replace(d, 'moapet.', 'datasmith_pet.');
    d := replace(d, '''datasmith_asset.account_deletions'',', '''datasmith_asset.account_deletions'',''datasmith_asset.account_deletions_backup'',');
    execute d;
  end if;
end $$;

-- 확인: old_names 는 false, new_names 는 true 여야 합니다.
select position('livfolio' in pg_get_functiondef('public.ds_export_complete()'::regprocedure)) > 0 as old_names,
       position('datasmith_pet.walk_links' in pg_get_functiondef('public.ds_export_complete()'::regprocedure)) > 0 as new_names;
