-- =====================================================================
-- DATASMITH v2.80.0 — 1035-storage-quota.sql  (선택 · 이용자별 저장 용량 기준·사용량 계산·초과 시 업로드 차단)
-- ■ 하는 일
--   1) 등급별 기본 용량표 livera_storage_plans — 용량을 두 칸으로 따로 둡니다.
--      · 데이터 칸(db): 앱을 열 때마다 내려받는 데이터(Pet·Asset 데이터, 지금은 Pet 사진 포함). 서버 비용·전송량에 민감해 작게.
--        무료 30MB · Plus 100MB · Premium 300MB · Elite 600MB · Business 1GB · Master 2GB · Super 5GB (Pet 사진을 파일로 옮긴 뒤 낮출 예정)
--      · 파일 칸(file): 사진·증빙·백업 파일. 필요할 때만 받으므로 넉넉하게.
--        무료 50MB · Plus 512MB · Premium 2GB · Elite 5GB · Business 10GB · Master 20GB · Super 50GB
--      → 숫자는 표에서 바로 고칠 수 있습니다(코드를 고칠 필요 없음). 구독 플랜 가격 정책은 이 표만 바꾸면 반영됩니다.
--   2) 추가 용량(과금·이벤트용) livera_storage_extra: 사람별로 용량을 더해 줄 수 있고 만료일을 둘 수 있습니다(결제 연동 시 이 표에 한 줄 기록).
--   3) 어디에 저장된 용량을 세는지 목록 livera_storage_sources: Asset 데이터·Pet 데이터(사진 포함)·Asset 증빙 사진·Asset 백업·Workout 인증 파일.
--      새 서비스가 파일을 저장하게 되면 이 표에 한 줄만 추가하면 됩니다.
--   4) 내 사용량 조회 my_storage_status() — 화면(내 계정 > 저장 용량)이 이 값을 보여 줍니다.
--   5) 초과 시 막는 방법
--      · 사진·파일 업로드(Storage): 파일 칸이 기본 용량에 도달하면 새 업로드만 막습니다(보기·내려받기·삭제는 항상 가능).
--      · Pet·Asset 데이터(사진이 데이터 안에 들어가는 방식): 데이터 칸이 기본 용량의 110%를 넘는 "큰 증가(4KB 초과)"만 막습니다.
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
  quota_bytes bigint not null check (quota_bytes >= 0),      -- 파일 칸
  db_quota_bytes bigint not null default 0 check (db_quota_bytes >= 0),   -- 데이터 칸
  sort        int not null default 100
);
alter table public.livera_storage_plans add column if not exists db_quota_bytes bigint not null default 0;
alter table public.livera_storage_plans enable row level security;
drop policy if exists storage_plans_read on public.livera_storage_plans;
create policy storage_plans_read on public.livera_storage_plans for select using (true);
revoke all on public.livera_storage_plans from anon, authenticated;
grant select on public.livera_storage_plans to anon, authenticated;
insert into public.livera_storage_plans(tier, label, quota_bytes, db_quota_bytes, sort) values
  ('free',     '무료',     52428800,    31457280,   10),   -- 파일 50MB / 데이터 30MB
  ('plus',     'Plus',     536870912,   104857600,  20),   -- 512MB / 100MB
  ('premium',  'Premium',  2147483648,  314572800,  30),   -- 2GB / 300MB
  ('elite',    'Elite',    5368709120,  629145600,  40),   -- 5GB / 600MB
  ('business', 'Business', 10737418240, 1073741824, 50),   -- 10GB / 1GB
  ('master',   'Master',   21474836480, 2147483648, 60),   -- 20GB / 2GB
  ('super',    'Super',    53687091200, 5368709120, 70)    -- 50GB / 5GB
on conflict (tier) do nothing;

-- 이미 예전 버전으로 표가 만들어져 있던 경우(데이터 칸이 0 으로 남음) 바로잡기: 0 인 칸만 기본값으로 채움(직접 고친 값은 건드리지 않음)
update public.livera_storage_plans p set db_quota_bytes = v.d
from (values ('free',31457280::bigint),('plus',104857600),('premium',314572800),('elite',629145600),('business',1073741824),('master',2147483648),('super',5368709120)) v(t,d)
where p.tier = v.t and p.db_quota_bytes = 0;

-- 2) 추가 용량(과금·이벤트·개별 부여) -------------------------------------
create table if not exists public.livera_storage_extra (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  extra_bytes bigint not null default 0 check (extra_bytes >= 0),      -- 파일 칸 추가
  extra_db_bytes bigint not null default 0 check (extra_db_bytes >= 0), -- 데이터 칸 추가
  expires_at  timestamptz,
  note        text not null default '',
  updated_at  timestamptz not null default now()
);
alter table public.livera_storage_extra add column if not exists extra_db_bytes bigint not null default 0;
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
create or replace function public.livera_storage_quota(p_uid uuid, p_pool text default 'file')
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select case when p_pool = 'db'
    then coalesce((select p.db_quota_bytes from public.livera_storage_plans p where p.tier = coalesce((select m.tier from public.livera_memberships m where m.user_id = p_uid), 'free')), 31457280)
       + coalesce((select e.extra_db_bytes from public.livera_storage_extra e where e.user_id = p_uid and (e.expires_at is null or e.expires_at > now())), 0)
    else coalesce((select p.quota_bytes from public.livera_storage_plans p where p.tier = coalesce((select m.tier from public.livera_memberships m where m.user_id = p_uid), 'free')), 52428800)
       + coalesce((select e.extra_bytes from public.livera_storage_extra e where e.user_id = p_uid and (e.expires_at is null or e.expires_at > now())), 0)
  end;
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
    res := res || jsonb_build_array(jsonb_build_object('key', s.key, 'label', s.label, 'bytes', b,
                                                       'pool', case when s.kind = 'json_column' then 'db' else 'file' end));
  end loop;
  return res;
end $$;

create or replace function public.livera_storage_used(p_uid uuid, p_pool text default 'file')
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum((x->>'bytes')::bigint), 0)::bigint from jsonb_array_elements(public.livera_storage_breakdown(p_uid)) x
   where x->>'pool' = p_pool;
$$;
revoke all on function public.livera_storage_quota(uuid, text), public.livera_storage_breakdown(uuid), public.livera_storage_used(uuid, text) from public, anon, authenticated;

-- 5) 내 용량 현황(화면용) --------------------------------------------------
create or replace function public.my_storage_status()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); t text; br jsonb; dq bigint; fq bigint; du bigint; fu bigint; ds text; fs text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select coalesce((select m.tier from public.livera_memberships m where m.user_id = uid), 'free') into t;
  br := public.livera_storage_breakdown(uid);
  dq := public.livera_storage_quota(uid, 'db'); fq := public.livera_storage_quota(uid, 'file');
  select coalesce(sum((x->>'bytes')::bigint) filter (where x->>'pool' = 'db'), 0), coalesce(sum((x->>'bytes')::bigint) filter (where x->>'pool' = 'file'), 0) into du, fu from jsonb_array_elements(br) x;
  ds := case when du >= dq then 'full' when du >= dq * 0.8 then 'warn' else 'ok' end;
  fs := case when fu >= fq then 'full' when fu >= fq * 0.8 then 'warn' else 'ok' end;
  return jsonb_build_object('tier', t,
    'tier_label', coalesce((select label from public.livera_storage_plans where tier = t), t),
    'db',   jsonb_build_object('quota', dq, 'used', du, 'pct', case when dq > 0 then round(du * 100.0 / dq, 1) else 100 end, 'state', ds),
    'file', jsonb_build_object('quota', fq, 'used', fu, 'pct', case when fq > 0 then round(fu * 100.0 / fq, 1) else 100 end, 'state', fs),
    'state', case when 'full' in (ds, fs) then 'full' when 'warn' in (ds, fs) then 'warn' else 'ok' end,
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
  return public.livera_storage_used(uid, 'file') < public.livera_storage_quota(uid, 'file');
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
  if public.livera_storage_used(uid, 'db') + delta > public.livera_storage_quota(uid, 'db') * 1.1 then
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
create or replace function public.admin_storage_set_extra(p_user uuid, p_extra_bytes bigint, p_days int default null, p_note text default '', p_extra_db_bytes bigint default 0)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  if p_extra_bytes is null or p_extra_bytes < 0 or p_extra_bytes > 1099511627776 then raise exception 'invalid_bytes'; end if;
  insert into public.livera_storage_extra(user_id, extra_bytes, extra_db_bytes, expires_at, note, updated_at)
  values (p_user, p_extra_bytes, greatest(0, coalesce(p_extra_db_bytes, 0)), case when p_days is null then null else now() + make_interval(days => p_days) end, left(coalesce(p_note, ''), 200), now())
  on conflict (user_id) do update set extra_bytes = excluded.extra_bytes, extra_db_bytes = excluded.extra_db_bytes, expires_at = excluded.expires_at, note = excluded.note, updated_at = now();
  return jsonb_build_object('ok', true, 'file_quota', public.livera_storage_quota(p_user, 'file'), 'db_quota', public.livera_storage_quota(p_user, 'db'));
end $$;

drop function if exists public.admin_storage_top(int);
create or replace function public.admin_storage_top(p_limit int default 30)
returns table(r_user uuid, r_email text, r_tier text, r_db_used bigint, r_db_quota bigint, r_file_used bigint, r_file_quota bigint)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  return query
    select x.id, x.email::text, x.tier, x.du, x.dq, x.fu, x.fq
    from (select a.id, a.email, coalesce(m.tier, 'free') as tier,
                 public.livera_storage_used(a.id, 'db') as du, public.livera_storage_quota(a.id, 'db') as dq,
                 public.livera_storage_used(a.id, 'file') as fu, public.livera_storage_quota(a.id, 'file') as fq
          from (select id, email from auth.users order by last_sign_in_at desc nulls last limit 500) a
          left join public.livera_memberships m on m.user_id = a.id) x
    order by (x.du + x.fu) desc limit greatest(1, least(p_limit, 200));
end $$;
revoke all on function public.admin_storage_set_extra(uuid, bigint, int, text, bigint), public.admin_storage_top(int) from public, anon;
grant execute on function public.admin_storage_set_extra(uuid, bigint, int, text, bigint), public.admin_storage_top(int) to authenticated;

notify pgrst, 'reload schema';
