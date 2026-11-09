-- =====================================================================
-- DATASMITH v2.80.0 — 1035-storage-quota.sql  (선택 · 이용자별 저장 용량 기준·사용량 계산·초과 시 업로드 차단)
-- ■ 하는 일
--   1) 등급별 기본 용량표 livera_storage_plans (무료 100MB · Plus 500MB · Premium 2GB · Elite 5GB · Business 10GB · Master 20GB · Super 50GB)
--      → 숫자는 표에서 바로 고칠 수 있습니다(코드를 고칠 필요 없음). 구독 플랜 가격 정책은 이 표만 바꾸면 반영됩니다.
--   2) 추가 용량(과금·이벤트용) livera_storage_extra: 사람별로 용량을 더해 줄 수 있고 만료일을 둘 수 있습니다(결제 연동 시 이 표에 한 줄 기록).
--   3) 어디에 저장된 용량을 세는지 목록 livera_storage_sources: Asset 데이터·Pet 데이터(사진 포함)·Asset 증빙 사진·Asset 백업·Workout 인증 파일.
--      새 서비스가 파일을 저장하게 되면 이 표에 한 줄만 추가하면 됩니다.
--   4) 내 사용량 조회 my_storage_status() — 화면(내 계정 > 저장 용량)이 이 값을 보여 줍니다.
--   5) 초과 시 막는 방법
--      · 사진·파일 업로드(Storage): 사용량이 기본 용량에 도달하면 새 업로드만 막습니다(보기·내려받기·삭제는 항상 가능).
--      · Pet·Asset 데이터(사진이 데이터 안에 들어가는 방식): 사용량이 기본 용량의 110%를 넘는 "큰 증가(4KB 초과)"만 막습니다.
--        글자 위주의 작은 수정(4KB 이하)이나 줄어드는 저장은 언제나 통과 → 용량이 가득 차도 기존 기록 수정·삭제는 됩니다.
--   6) 관리자: 용량 상위 이용자 admin_storage_top(), 추가 용량 부여 admin_storage_set_extra() (최고관리자만).
-- ■ 건드리지 않는 것: 기존 데이터·기존 함수·기존 정책. 새 표 3개·함수·트리거 3개·정책 1개만 추가합니다.
-- ■ 주의(솔직하게)
--   · 파일 1개가 올라가는 순간에는 크기를 미리 알 수 없어, 마지막 1개(최대 5MB~25MB 한도)만큼은 기본 용량을 조금 넘을 수 있습니다.
--   · 등급 만료·해지에 따른 자동 하향은 하지 않습니다(멤버십 로직과 맞춰야 함). 지금은 현재 등급값 그대로 계산합니다.
--   · 서버 비용 기준 숫자는 제안값입니다. 실제 사용 패턴을 본 뒤 표의 숫자만 조정하세요.
-- ■ 선행: 1020(livera_memberships)·최고관리자 함수 livera_is_super_admin. 재실행 안전.
-- ■ 되돌리기: sql/1035-storage-quota-rollback.sql
-- =====================================================================
do $$
begin
  if to_regclass('public.livera_memberships') is null then raise exception '먼저 멤버십 표(livera_memberships)가 필요합니다.'; end if;
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(livera_is_super_admin)가 필요합니다.'; end if;
end $$;

-- 1) 등급별 기본 용량 ------------------------------------------------------
create table if not exists public.livera_storage_plans (
  tier        text primary key,
  label       text not null,
  quota_bytes bigint not null check (quota_bytes >= 0),
  sort        int not null default 100
);
alter table public.livera_storage_plans enable row level security;
drop policy if exists storage_plans_read on public.livera_storage_plans;
create policy storage_plans_read on public.livera_storage_plans for select using (true);
revoke all on public.livera_storage_plans from anon, authenticated;
grant select on public.livera_storage_plans to anon, authenticated;
insert into public.livera_storage_plans(tier, label, quota_bytes, sort) values
  ('free',     '무료',     104857600,   10),   -- 100MB
  ('plus',     'Plus',     536870912,   20),   -- 512MB
  ('premium',  'Premium',  2147483648,  30),   -- 2GB
  ('elite',    'Elite',    5368709120,  40),   -- 5GB
  ('business', 'Business', 10737418240, 50),   -- 10GB
  ('master',   'Master',   21474836480, 60),   -- 20GB
  ('super',    'Super',    53687091200, 70)    -- 50GB
on conflict (tier) do nothing;

-- 2) 추가 용량(과금·이벤트·개별 부여) -------------------------------------
create table if not exists public.livera_storage_extra (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  extra_bytes bigint not null default 0 check (extra_bytes >= 0),
  expires_at  timestamptz,
  note        text not null default '',
  updated_at  timestamptz not null default now()
);
alter table public.livera_storage_extra enable row level security;
revoke all on public.livera_storage_extra from anon, authenticated;

-- 3) 용량을 세는 위치 ------------------------------------------------------
create table if not exists public.livera_storage_sources (
  key         text primary key check (key ~ '^[a-z0-9_-]{2,40}$'),
  label       text not null,
  kind        text not null check (kind in ('json_column','bucket')),
  schema_name text,
  table_name  text,
  user_expr   text,      -- 표 별칭 t 기준, 이 행이 누구 것인지 알려주는 식 (예: t.user_id)
  data_col    text,      -- 크기를 잴 열(JSON)
  bucket      text,      -- Storage 버킷 이름(파일 경로 첫 폴더 = 이용자 id)
  active      boolean not null default true
);
alter table public.livera_storage_sources enable row level security;
revoke all on public.livera_storage_sources from anon, authenticated;
insert into public.livera_storage_sources(key,label,kind,schema_name,table_name,user_expr,data_col,bucket) values
  ('asset_data',    'Asset 데이터',        'json_column','livfolio','account_sync_state','t.user_id','entries',null),
  ('pet_data',      'Pet 데이터·사진',      'json_column','moapet','user_state','t.user_id','payload',null),
  ('pet_pet_data',  'Pet 반려동물별 기록',  'json_column','moapet','pet_state','(select p.owner_id from moapet.pets p where p.id = t.pet_id)','payload',null),
  ('asset_evidence','Asset 증빙 사진',     'bucket',null,null,null,null,'evidence'),
  ('asset_backup',  'Asset 백업 파일',     'bucket',null,null,null,null,'assetly-backups'),
  ('workout_proof', 'Workout 인증 파일',   'bucket',null,null,null,null,'wk-proofs')
on conflict (key) do nothing;

-- 4) 계산 함수 -------------------------------------------------------------
create or replace function public.livera_storage_quota(p_uid uuid)
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select quota_bytes from public.livera_storage_plans
                    where tier = coalesce((select m.tier from public.livera_memberships m where m.user_id = p_uid), 'free')),
                  (select quota_bytes from public.livera_storage_plans where tier = 'free'), 104857600)
       + coalesce((select e.extra_bytes from public.livera_storage_extra e
                    where e.user_id = p_uid and (e.expires_at is null or e.expires_at > now())), 0);
$$;

create or replace function public.livera_storage_breakdown(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare s record; b bigint; res jsonb := '[]'::jsonb;
begin
  for s in select * from public.livera_storage_sources where active order by key loop
    b := 0;
    begin
      if s.kind = 'json_column' then
        if to_regclass(format('%I.%I', s.schema_name, s.table_name)) is not null then
          execute format('select coalesce(sum(octet_length(t.%I::text)),0) from %I.%I t where (%s) = $1',
                         s.data_col, s.schema_name, s.table_name, s.user_expr) into b using p_uid;
        end if;
      elsif to_regclass('storage.objects') is not null then
        select coalesce(sum(coalesce((o.metadata->>'size')::bigint, 0)), 0) into b
          from storage.objects o where o.bucket_id = s.bucket and o.name like p_uid::text || '/%';
      end if;
    exception when others then b := 0;   -- 한 곳이 실패해도 전체 계산·저장이 멈추지 않게
    end;
    res := res || jsonb_build_array(jsonb_build_object('key', s.key, 'label', s.label, 'bytes', b));
  end loop;
  return res;
end $$;

create or replace function public.livera_storage_used(p_uid uuid)
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum((x->>'bytes')::bigint), 0)::bigint from jsonb_array_elements(public.livera_storage_breakdown(p_uid)) x;
$$;
revoke all on function public.livera_storage_quota(uuid), public.livera_storage_breakdown(uuid), public.livera_storage_used(uuid) from public, anon, authenticated;

-- 5) 내 용량 현황(화면용) --------------------------------------------------
create or replace function public.my_storage_status()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); t text; q bigint; br jsonb; u bigint;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select coalesce((select m.tier from public.livera_memberships m where m.user_id = uid), 'free') into t;
  q := public.livera_storage_quota(uid); br := public.livera_storage_breakdown(uid);
  select coalesce(sum((x->>'bytes')::bigint), 0) into u from jsonb_array_elements(br) x;
  return jsonb_build_object('tier', t,
    'tier_label', coalesce((select label from public.livera_storage_plans where tier = t), t),
    'quota', q, 'used', u, 'pct', case when q > 0 then round(u * 100.0 / q, 1) else 100 end,
    'state', case when u >= q then 'full' when u >= q * 0.8 then 'warn' else 'ok' end,
    'items', br);
end $$;
revoke all on function public.my_storage_status() from public, anon;
grant execute on function public.my_storage_status() to authenticated;

-- 6) 차단 ------------------------------------------------------------------
-- 6-1) 파일 업로드(Storage): 목록에 있는 버킷에 새 파일을 올릴 때, 이미 기본 용량에 도달했으면 막음
create or replace function public.livera_storage_upload_ok(p_bucket text)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return true; end if;
  if not exists (select 1 from public.livera_storage_sources s where s.active and s.kind = 'bucket' and s.bucket = p_bucket) then return true; end if;
  return public.livera_storage_used(uid) < public.livera_storage_quota(uid);
end $$;
revoke all on function public.livera_storage_upload_ok(text) from public, anon;
grant execute on function public.livera_storage_upload_ok(text) to authenticated;
do $$ begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists livera_quota_insert on storage.objects';
    execute 'create policy livera_quota_insert on storage.objects as restrictive for insert to authenticated with check (public.livera_storage_upload_ok(bucket_id))';
  end if;
end $$;

-- 6-2) 데이터 안에 사진이 들어가는 저장(Pet·Asset): 큰 증가만 기본 용량의 110% 에서 막음
create or replace function public.livera_quota_guard()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare col text := tg_argv[0]; uid uuid := auth.uid(); nw bigint; od bigint := 0; delta bigint;
begin
  if uid is null then return new; end if;                       -- 서버 점검·관리 작업은 통과
  nw := coalesce(octet_length(to_jsonb(new) ->> col), 0);
  if tg_op = 'UPDATE' then od := coalesce(octet_length(to_jsonb(old) ->> col), 0); end if;
  delta := nw - od;
  if delta <= 4096 then return new; end if;                      -- 줄어들거나 작은 글자 수정은 항상 통과
  if public.livera_storage_used(uid) + delta > public.livera_storage_quota(uid) * 1.1 then
    raise exception 'quota_exceeded';
  end if;
  return new;
end $$;
revoke all on function public.livera_quota_guard() from public, anon, authenticated;
do $$ declare r record; begin
  for r in select * from (values ('livfolio','account_sync_state','entries'),('moapet','user_state','payload'),('moapet','pet_state','payload')) v(sch,tbl,col) loop
    if to_regclass(format('%I.%I', r.sch, r.tbl)) is not null then
      execute format('drop trigger if exists livera_quota_guard on %I.%I', r.sch, r.tbl);
      execute format('create trigger livera_quota_guard before insert or update on %I.%I for each row execute function public.livera_quota_guard(%L)', r.sch, r.tbl, r.col);
    end if;
  end loop;
end $$;

-- 7) 관리자 ----------------------------------------------------------------
create or replace function public.admin_storage_set_extra(p_user uuid, p_extra_bytes bigint, p_days int default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  if p_extra_bytes is null or p_extra_bytes < 0 or p_extra_bytes > 1099511627776 then raise exception 'invalid_bytes'; end if;
  insert into public.livera_storage_extra(user_id, extra_bytes, expires_at, note, updated_at)
  values (p_user, p_extra_bytes, case when p_days is null then null else now() + make_interval(days => p_days) end, left(coalesce(p_note, ''), 200), now())
  on conflict (user_id) do update set extra_bytes = excluded.extra_bytes, expires_at = excluded.expires_at, note = excluded.note, updated_at = now();
  return jsonb_build_object('ok', true, 'quota', public.livera_storage_quota(p_user));
end $$;

create or replace function public.admin_storage_top(p_limit int default 30)
returns table(r_user uuid, r_email text, r_tier text, r_used bigint, r_quota bigint, r_pct numeric)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  return query
    select x.id, x.email::text, x.tier, x.u, x.q, case when x.q > 0 then round(x.u * 100.0 / x.q, 1) else 100 end
    from (select a.id, a.email, coalesce(m.tier, 'free') as tier, public.livera_storage_used(a.id) as u, public.livera_storage_quota(a.id) as q
          from (select id, email from auth.users order by last_sign_in_at desc nulls last limit 500) a
          left join public.livera_memberships m on m.user_id = a.id) x
    order by x.u desc limit greatest(1, least(p_limit, 200));
end $$;
revoke all on function public.admin_storage_set_extra(uuid, bigint, int, text), public.admin_storage_top(int) from public, anon;
grant execute on function public.admin_storage_set_extra(uuid, bigint, int, text), public.admin_storage_top(int) to authenticated;

notify pgrst, 'reload schema';
