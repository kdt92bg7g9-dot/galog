-- =====================================================================
-- ASSETLY 초기 스키마 초안 (v0.3)
-- ⚠️ 상태: "검증되지 않음(unverified)" — 실제 Supabase 프로젝트에 적용해 본 적이 없습니다.
--    실제 고객의 민감한 정보를 저장하기 전에 반드시 RLS 정책을 하나씩 테스트해야 합니다.
-- 적용 순서: Supabase 대시보드 → SQL Editor → 이 파일 전체 붙여넣기 → Run
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------
-- 1. 열거형
-- ---------------------------------------------------------------
create type workspace_type as enum ('personal', 'home', 'business');
create type workspace_role as enum ('owner', 'admin', 'member', 'viewer');
create type invitation_status as enum ('draft','queued','sent','failed','pending_accept','accepted','expired','revoked');
create type asset_status as enum ('in_use','stored','repairing','lent','selling','sold','donated','disposed','lost','other');
create type disposal_method as enum ('sell','donate','recycle','discard');
create type disposal_stage as enum ('draft','checklist','price_checked','draft_created','user_approved','completed');
create type price_basis as enum ('asking_price','confirmed_deal','estimated','reference','internal_depreciation');

-- ---------------------------------------------------------------
-- 2. 기본 테이블
-- ---------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  type workspace_type not null,
  name text not null,
  legal_name text,
  business_number text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role workspace_role not null default 'member',
  joined_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create table invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  email text not null,
  role workspace_role not null default 'member',
  status invitation_status not null default 'draft',
  token_hash text not null,           -- 원본 토큰은 저장하지 않고 해시만 저장
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  label text not null,
  color text,
  icon text,
  is_system boolean not null default true
);

create table assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  name text not null,
  category_key text not null default 'other',
  sub_category text,
  brand text,
  model text,
  serial_number text,
  photo_path text,
  purchase_date date,
  purchase_price numeric(14,0),
  purchase_vendor text,
  warranty_end_date date,
  use_start_date date,
  quantity int not null default 1 check (quantity > 0),
  location text,
  assignee_id uuid references auth.users(id),
  status asset_status not null default 'in_use',
  description text,
  memo text,
  useful_life_years numeric(5,2) check (useful_life_years is null or useful_life_years > 0),
  residual_value numeric(14,0) default 0 check (residual_value is null or residual_value >= 0),
  is_package boolean not null default false,
  parent_asset_id uuid references assets(id) on delete set null,
  created_by uuid not null references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint residual_le_price check (
    residual_value is null or purchase_price is null or residual_value <= purchase_price
  )
);

create table purchase_transactions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  purchased_at date,
  total_amount numeric(14,0) check (total_amount is null or total_amount >= 0),
  vendor text,
  method text,
  is_package boolean not null default false,
  receipt_path text,
  memo text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table purchase_line_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references purchase_transactions(id) on delete cascade,
  asset_id uuid references assets(id) on delete set null,
  label text not null,
  quantity int not null default 1 check (quantity > 0),
  allocated_amount numeric(14,0) not null default 0 check (allocated_amount >= 0),
  weight numeric(10,4) check (weight is null or weight >= 0),
  created_at timestamptz not null default now()
);

create table asset_events (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references assets(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  event_type text not null,           -- status_changed / price_changed / assignee_changed / location_changed ...
  before_value jsonb,
  after_value jsonb,
  reason text,
  actor_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table condition_reports (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references assets(id) on delete cascade,
  score int check (score between 0 and 10),
  answers jsonb not null default '{}'::jsonb,
  notes text,
  confirmed_by_user boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table maintenance_records (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references assets(id) on delete cascade,
  performed_at date,
  kind text,
  description text,
  cost numeric(14,0) check (cost is null or cost >= 0),
  vendor text,
  parts_replaced text,
  warranty_applied boolean,
  photo_path text,
  memo text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table valuation_snapshots (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references assets(id) on delete cascade,
  as_of date not null,
  amount numeric(14,0) not null,
  basis price_basis not null default 'internal_depreciation',
  source_label text,
  source_url text,
  confidence text,
  memo text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table market_samples (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references assets(id) on delete cascade,
  basis price_basis not null,
  price numeric(14,0) not null,
  source_label text not null,
  source_url text,
  collected_at timestamptz not null default now(),
  condition_note text,
  excluded boolean not null default false,
  exclude_reason text
);

create table disposal_cases (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references assets(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  method disposal_method not null default 'sell',
  stage disposal_stage not null default 'draft',
  approved_by_user boolean not null default false,
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  final_price numeric(14,0),
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table lifestyle_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid references workspaces(id) on delete cascade,
  primary_mode text not null default 'light',
  secondary_modes text[] not null default '{}',
  notifications_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, workspace_id)
);

create table mission_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_key text not null,
  subject_id text,
  period text not null default 'once',
  completed_at timestamptz not null default now(),
  unique (workspace_id, user_id, mission_key, subject_id, period)
);

create table xp_ledger (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  amount int not null check (amount > 0),
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_table text,
  target_id uuid,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index idx_assets_workspace on assets (workspace_id) where deleted_at is null;
create index idx_assets_category on assets (workspace_id, category_key);
create index idx_members_user on workspace_members (user_id);
create index idx_events_asset on asset_events (asset_id, created_at desc);

-- ---------------------------------------------------------------
-- 3. 권한 판별 도우미 함수
--    SECURITY DEFINER 로 RLS 재귀를 피합니다.
--    ⚠️ search_path 고정 필수
-- ---------------------------------------------------------------
create or replace function is_workspace_member(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from workspace_members m
    where m.workspace_id = p_workspace_id and m.user_id = auth.uid()
  );
$$;

create or replace function has_workspace_role(p_workspace_id uuid, p_roles workspace_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from workspace_members m
    where m.workspace_id = p_workspace_id
      and m.user_id = auth.uid()
      and m.role = any(p_roles)
  );
$$;

create or replace function can_write_workspace(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from workspace_members m
    where m.workspace_id = p_workspace_id
      and m.user_id = auth.uid()
      and m.role in ('owner','admin','member')
  );
$$;

-- ---------------------------------------------------------------
-- 4. RLS 활성화
--    원칙: 화면에서 버튼을 숨기는 것과 무관하게 DB에서 막는다.
-- ---------------------------------------------------------------
alter table profiles enable row level security;
alter table workspaces enable row level security;
alter table workspace_members enable row level security;
alter table invitations enable row level security;
alter table categories enable row level security;
alter table assets enable row level security;
alter table purchase_transactions enable row level security;
alter table purchase_line_items enable row level security;
alter table asset_events enable row level security;
alter table condition_reports enable row level security;
alter table maintenance_records enable row level security;
alter table valuation_snapshots enable row level security;
alter table market_samples enable row level security;
alter table disposal_cases enable row level security;
alter table lifestyle_preferences enable row level security;
alter table mission_events enable row level security;
alter table xp_ledger enable row level security;
alter table audit_logs enable row level security;

-- profiles: 본인 것만
create policy profiles_select_self on profiles for select using (id = auth.uid());
create policy profiles_update_self on profiles for update using (id = auth.uid());
create policy profiles_insert_self on profiles for insert with check (id = auth.uid());

-- categories: 로그인 사용자 읽기 전용 (운영자만 수정: 서비스 롤 키 사용)
create policy categories_read on categories for select to authenticated using (true);

-- workspaces: 구성원만 조회, 생성자는 생성 가능
create policy workspaces_select_member on workspaces for select
  using (is_workspace_member(id));
create policy workspaces_insert_self on workspaces for insert
  with check (created_by = auth.uid());
create policy workspaces_update_owner on workspaces for update
  using (has_workspace_role(id, array['owner']::workspace_role[]));
create policy workspaces_delete_owner on workspaces for delete
  using (has_workspace_role(id, array['owner']::workspace_role[]));

-- workspace_members: 같은 공간 구성원은 목록 조회, 관리자 이상만 추가/삭제
create policy members_select on workspace_members for select
  using (is_workspace_member(workspace_id));
create policy members_insert_admin on workspace_members for insert
  with check (has_workspace_role(workspace_id, array['owner','admin']::workspace_role[]));
create policy members_update_admin on workspace_members for update
  using (has_workspace_role(workspace_id, array['owner','admin']::workspace_role[]));
create policy members_delete_admin on workspace_members for delete
  using (has_workspace_role(workspace_id, array['owner','admin']::workspace_role[]));

-- invitations: 관리자 이상만 조회/생성/취소
create policy invitations_admin_all on invitations for all
  using (has_workspace_role(workspace_id, array['owner','admin']::workspace_role[]))
  with check (has_workspace_role(workspace_id, array['owner','admin']::workspace_role[]));

-- assets: 구성원 조회, 쓰기 권한자는 등록/수정, 삭제는 owner/admin
create policy assets_select_member on assets for select
  using (is_workspace_member(workspace_id) and deleted_at is null);
create policy assets_insert_writer on assets for insert
  with check (can_write_workspace(workspace_id) and created_by = auth.uid());
create policy assets_update_writer on assets for update
  using (can_write_workspace(workspace_id))
  with check (can_write_workspace(workspace_id));
create policy assets_delete_admin on assets for delete
  using (has_workspace_role(workspace_id, array['owner','admin']::workspace_role[]));

-- purchase_transactions
create policy pt_select_member on purchase_transactions for select
  using (is_workspace_member(workspace_id));
create policy pt_insert_writer on purchase_transactions for insert
  with check (can_write_workspace(workspace_id) and created_by = auth.uid());
create policy pt_update_writer on purchase_transactions for update
  using (can_write_workspace(workspace_id));

-- purchase_line_items: 거래를 통해 권한 확인
create policy pli_select_member on purchase_line_items for select
  using (exists (
    select 1 from purchase_transactions t
    where t.id = purchase_line_items.transaction_id and is_workspace_member(t.workspace_id)
  ));
create policy pli_write_writer on purchase_line_items for all
  using (exists (
    select 1 from purchase_transactions t
    where t.id = purchase_line_items.transaction_id and can_write_workspace(t.workspace_id)
  ))
  with check (exists (
    select 1 from purchase_transactions t
    where t.id = purchase_line_items.transaction_id and can_write_workspace(t.workspace_id)
  ));

-- 자산의 하위 기록들 (자산 → 워크스페이스 권한 상속)
create policy events_select_member on asset_events for select
  using (is_workspace_member(workspace_id));
create policy events_insert_writer on asset_events for insert
  with check (can_write_workspace(workspace_id));

create policy cond_select_member on condition_reports for select
  using (exists (select 1 from assets a where a.id = condition_reports.asset_id and is_workspace_member(a.workspace_id)));
create policy cond_write_writer on condition_reports for all
  using (exists (select 1 from assets a where a.id = condition_reports.asset_id and can_write_workspace(a.workspace_id)))
  with check (exists (select 1 from assets a where a.id = condition_reports.asset_id and can_write_workspace(a.workspace_id) and condition_reports.created_by = auth.uid()));

create policy maint_select_member on maintenance_records for select
  using (exists (select 1 from assets a where a.id = maintenance_records.asset_id and is_workspace_member(a.workspace_id)));
create policy maint_write_writer on maintenance_records for all
  using (exists (select 1 from assets a where a.id = maintenance_records.asset_id and can_write_workspace(a.workspace_id)))
  with check (exists (select 1 from assets a where a.id = maintenance_records.asset_id and can_write_workspace(a.workspace_id)));

create policy val_select_member on valuation_snapshots for select
  using (exists (select 1 from assets a where a.id = valuation_snapshots.asset_id and is_workspace_member(a.workspace_id)));
create policy val_write_writer on valuation_snapshots for all
  using (exists (select 1 from assets a where a.id = valuation_snapshots.asset_id and can_write_workspace(a.workspace_id)))
  with check (exists (select 1 from assets a where a.id = valuation_snapshots.asset_id and can_write_workspace(a.workspace_id)));

create policy market_select_member on market_samples for select
  using (exists (select 1 from assets a where a.id = market_samples.asset_id and is_workspace_member(a.workspace_id)));
create policy market_write_writer on market_samples for all
  using (exists (select 1 from assets a where a.id = market_samples.asset_id and can_write_workspace(a.workspace_id)))
  with check (exists (select 1 from assets a where a.id = market_samples.asset_id and can_write_workspace(a.workspace_id)));

-- 처분: 승인 플래그는 관리자 이상만 바꿀 수 있도록 별도 정책 검토 필요 (미검증)
create policy disposal_select_member on disposal_cases for select
  using (is_workspace_member(workspace_id));
create policy disposal_write_writer on disposal_cases for all
  using (can_write_workspace(workspace_id))
  with check (can_write_workspace(workspace_id));

-- 개인 설정
create policy prefs_self on lifestyle_preferences for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 미션 / 경험치: 본인 것만 조회, 기록은 서버(서비스 롤)에서만 생성
create policy mission_select_self on mission_events for select using (user_id = auth.uid());
create policy xp_select_self on xp_ledger for select using (user_id = auth.uid());

-- 감사 로그: 조회 불가(서비스 롤 전용)
-- 정책을 만들지 않으면 일반 사용자는 아무 것도 볼 수 없습니다.

-- ---------------------------------------------------------------
-- 5. 자산 수정 시 변경 이력 자동 기록 (예시 트리거)
-- ---------------------------------------------------------------
create or replace function log_asset_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    insert into asset_events (asset_id, workspace_id, event_type, before_value, after_value, actor_id)
    values (new.id, new.workspace_id, 'status_changed',
            jsonb_build_object('status', old.status),
            jsonb_build_object('status', new.status),
            auth.uid());
  end if;
  if new.purchase_price is distinct from old.purchase_price then
    insert into asset_events (asset_id, workspace_id, event_type, before_value, after_value, actor_id)
    values (new.id, new.workspace_id, 'price_changed',
            jsonb_build_object('purchase_price', old.purchase_price),
            jsonb_build_object('purchase_price', new.purchase_price),
            auth.uid());
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_assets_log_changes
before update on assets
for each row execute function log_asset_changes();

-- ---------------------------------------------------------------
-- 6. 기본 카테고리
-- ---------------------------------------------------------------
insert into categories (key, label, color, icon) values
  ('electronics','전자기기','#2563eb','💻'),
  ('clothing','의류','#7c3aed','👕'),
  ('appliance','가전제품','#ea7317','🔌'),
  ('furniture','가구','#8b5e34','🪑'),
  ('cash','현금·예금','#15803d','💵'),
  ('investment','투자자산','#0d9488','📈'),
  ('stationery','문구류','#ca8a04','✏️'),
  ('other','기타','#6b7280','📦')
on conflict (key) do nothing;

-- =====================================================================
-- 남은 검증 과제 (지금 파일은 "초안"입니다)
-- 1) 소유자 이전(owner transfer) 정책 — 현재는 관리자 권한만으로 역할 변경이 가능해 위험
-- 2) 초대 수락 흐름 — token_hash 검증 + status 전이를 서버 함수로 처리해야 함
-- 3) 초대 링크 소지자가 권한 없이 데이터를 보는 경로가 없는지 확인
-- 4) 처분 승인(approved_by_user)을 일반 구성원이 임의로 true 로 바꿀 수 있는지 확인
-- 5) 자식 테이블 정책의 재귀/성능 문제 확인 (explain analyze)
-- 6) 파일 저장소(Storage) 버킷 비공개 + 서명 URL 만료 정책
-- 7) 삭제(deleted_at) 후 개인정보 파기 절차
-- =====================================================================
