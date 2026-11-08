-- ============================================================
-- [1015] DATASMITH Business 5단계 — 사업장 멤버 공유·권한 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)
--   실행 순서: 1010 → 1011 → 1013 → 1014 → 1015   (앞의 SQL 이 먼저 실행되어 있어야 합니다)
--   필요 여부: 「멤버 공유」 기능을 쓰려면 필요 / 안 쓰면 실행하지 않아도 됩니다 (실행하지 않으면 지금과 똑같이 본인만 사용)
--
--   변경 내용
--   · 새 테이블 3개: biz_members(사업장 멤버·권한) · biz_invites(초대 코드, 코드는 암호화(해시)해서만 저장) · biz_invite_attempts(초대 코드 무차별 입력 방지)
--   · 새 함수: 권한 판정(biz_can 등) · 초대 코드 발급/수락 · 멤버 권한 변경 · 멤버 이름 조회 · biz_is_member
--   · 기존 Business 테이블 8개의 보안 규칙(RLS) 교체: 「본인 것만」 → 「사업장 마스터 또는 마스터가 초대·허용한 멤버」
--       - 마스터(= 사업장을 만든 사람)는 지금과 똑같이 모든 권한을 가집니다
--       - 멤버는 해당 사업장에 한해, 마스터가 정한 메뉴별 권한(없음/보기/편집)만 가집니다
--       - 멤버가 입력한 기록의 소유자는 항상 마스터이며, 멤버가 탈퇴·제거돼도 기록은 마스터에게 남습니다
--       - 쓰기(추가·수정)는 마스터의 Business 이용 권한이 유효할 때만 가능합니다(조회·삭제 보장은 기존과 동일)
--   · biz_monthly_summary 교체(권한 확인 포함) · biz_entries 에 입력자(created_by) 열 추가
--   · 기존 데이터는 수정·삭제하지 않습니다
--   · 롤백: 1015-business-members-rollback.sql (※ 멤버 연결·초대 코드가 삭제되고 기존(본인 전용) 규칙으로 돌아갑니다)
-- ============================================================

alter table public.biz_entries add column if not exists created_by uuid default auth.uid();

create table if not exists public.biz_members (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default '멤버' check (char_length(display_name) between 1 and 20),
  perms jsonb not null default '{}'::jsonb,
  invited_by uuid,
  created_at timestamptz not null default now(),
  unique (profile_id, user_id)
);
create index if not exists biz_members_user_idx on public.biz_members(user_id);

create table if not exists public.biz_invites (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  code_hash text not null unique,
  label text check (label is null or char_length(label) <= 30),
  perms jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists biz_invites_profile_idx on public.biz_invites(profile_id);

create table if not exists public.biz_invite_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists biz_invite_attempts_idx on public.biz_invite_attempts(user_id, at);

-- ---------- 권한 판정 함수 (security definer: RLS 안에서 안전하게 다른 표를 조회) ----------
create or replace function public.biz_owner_of(p_profile uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select user_id from public.biz_profiles where id = p_profile
$$;

create or replace function public.biz_owner_active(p_profile uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.biz_profiles p
    join public.livera_entitlements e on e.user_id = p.user_id and e.service_key = 'business'
     and (e.expires_at is null or e.expires_at > now())
    where p.id = p_profile)
$$;

-- p_mode: view(조회) / write(추가·수정) / delete(삭제). p_module '*' = 사업장 구성원이면 조회 가능(항목 목록 등)
create or replace function public.biz_can(p_profile uuid, p_module text, p_mode text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); own uuid; lvl int;
begin
  if me is null then return false; end if;
  select user_id into own from public.biz_profiles where id = p_profile;
  if own is null then return false; end if;
  if own = me then
    if p_mode = 'write' then return public.has_service_access('business'); end if;
    return true;
  end if;
  select case when p_module = '*' then 1 else case perms->>p_module when 'edit' then 2 when 'view' then 1 else 0 end end
    into lvl from public.biz_members where profile_id = p_profile and user_id = me;
  if lvl is null then return false; end if;
  if p_mode = 'view' then return lvl >= 1; end if;
  return lvl >= 2 and public.biz_owner_active(p_profile);
end $$;

create or replace function public.biz_is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.biz_members m where m.user_id = auth.uid() and public.biz_owner_active(m.profile_id))
$$;

create or replace function public.biz_clean_perms(p jsonb)
returns jsonb language plpgsql immutable as $$
declare k text; out jsonb := '{}'::jsonb;
begin
  foreach k in array array['report','entry','inv','fix','asset','tax','cats'] loop
    if p ? k and (p->>k) in ('view','edit') then out := out || jsonb_build_object(k, p->>k); end if;
  end loop;
  return out;
end $$;

-- ---------- 보안 규칙(RLS) 교체 ----------
-- 사업장
drop policy if exists biz_profiles_sel on public.biz_profiles;
drop policy if exists biz_profiles_ins on public.biz_profiles;
drop policy if exists biz_profiles_upd on public.biz_profiles;
drop policy if exists biz_profiles_del on public.biz_profiles;
create policy biz_profiles_sel on public.biz_profiles for select to authenticated using (user_id = auth.uid() or public.biz_can(id, '*', 'view'));
create policy biz_profiles_ins on public.biz_profiles for insert to authenticated with check (user_id = auth.uid() and public.has_service_access('business'));
create policy biz_profiles_upd on public.biz_profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.has_service_access('business'));
create policy biz_profiles_del on public.biz_profiles for delete to authenticated using (user_id = auth.uid());

-- biz_categories
drop policy if exists biz_categories_sel on public.biz_categories;
drop policy if exists biz_categories_ins on public.biz_categories;
drop policy if exists biz_categories_upd on public.biz_categories;
drop policy if exists biz_categories_del on public.biz_categories;
create policy biz_categories_sel on public.biz_categories for select to authenticated using (public.biz_can(profile_id, '*', 'view'));
create policy biz_categories_ins on public.biz_categories for insert to authenticated
  with check (public.biz_can(profile_id, 'cats', 'write') and user_id = public.biz_owner_of(profile_id));
create policy biz_categories_upd on public.biz_categories for update to authenticated
  using (public.biz_can(profile_id, 'cats', 'delete') and (public.biz_can(profile_id, 'cats', 'view')))
  with check (public.biz_can(profile_id, 'cats', 'write') and user_id = public.biz_owner_of(profile_id));
create policy biz_categories_del on public.biz_categories for delete to authenticated using (public.biz_can(profile_id, 'cats', 'delete'));

-- biz_entries
drop policy if exists biz_entries_sel on public.biz_entries;
drop policy if exists biz_entries_ins on public.biz_entries;
drop policy if exists biz_entries_upd on public.biz_entries;
drop policy if exists biz_entries_del on public.biz_entries;
create policy biz_entries_sel on public.biz_entries for select to authenticated using (public.biz_can(profile_id, 'entry', 'view') or public.biz_can(profile_id, 'report', 'view'));
create policy biz_entries_ins on public.biz_entries for insert to authenticated
  with check (public.biz_can(profile_id, 'entry', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_entries.profile_id));
create policy biz_entries_upd on public.biz_entries for update to authenticated
  using (public.biz_can(profile_id, 'entry', 'delete') and (public.biz_can(profile_id, 'entry', 'view')))
  with check (public.biz_can(profile_id, 'entry', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_entries.profile_id));
create policy biz_entries_del on public.biz_entries for delete to authenticated using (public.biz_can(profile_id, 'entry', 'delete'));

-- biz_items
drop policy if exists biz_items_sel on public.biz_items;
drop policy if exists biz_items_ins on public.biz_items;
drop policy if exists biz_items_upd on public.biz_items;
drop policy if exists biz_items_del on public.biz_items;
create policy biz_items_sel on public.biz_items for select to authenticated using (public.biz_can(profile_id, 'inv', 'view'));
create policy biz_items_ins on public.biz_items for insert to authenticated
  with check (public.biz_can(profile_id, 'inv', 'write') and user_id = public.biz_owner_of(profile_id));
create policy biz_items_upd on public.biz_items for update to authenticated
  using (public.biz_can(profile_id, 'inv', 'delete') and (public.biz_can(profile_id, 'inv', 'view')))
  with check (public.biz_can(profile_id, 'inv', 'write') and user_id = public.biz_owner_of(profile_id));
create policy biz_items_del on public.biz_items for delete to authenticated using (public.biz_can(profile_id, 'inv', 'delete'));

-- biz_stock_moves
drop policy if exists biz_moves_sel on public.biz_stock_moves;
drop policy if exists biz_moves_ins on public.biz_stock_moves;
drop policy if exists biz_moves_upd on public.biz_stock_moves;
drop policy if exists biz_moves_del on public.biz_stock_moves;
create policy biz_moves_sel on public.biz_stock_moves for select to authenticated using (public.biz_can(profile_id, 'inv', 'view'));
create policy biz_moves_ins on public.biz_stock_moves for insert to authenticated
  with check (public.biz_can(profile_id, 'inv', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_items i where i.id = item_id and i.profile_id = biz_stock_moves.profile_id));
create policy biz_moves_upd on public.biz_stock_moves for update to authenticated
  using (public.biz_can(profile_id, 'inv', 'delete') and (public.biz_can(profile_id, 'inv', 'view')))
  with check (public.biz_can(profile_id, 'inv', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_items i where i.id = item_id and i.profile_id = biz_stock_moves.profile_id));
create policy biz_moves_del on public.biz_stock_moves for delete to authenticated using (public.biz_can(profile_id, 'inv', 'delete'));

-- biz_fixed_costs
drop policy if exists fx_sel on public.biz_fixed_costs;
drop policy if exists fx_ins on public.biz_fixed_costs;
drop policy if exists fx_upd on public.biz_fixed_costs;
drop policy if exists fx_del on public.biz_fixed_costs;
create policy fx_sel on public.biz_fixed_costs for select to authenticated using (public.biz_can(profile_id, 'fix', 'view'));
create policy fx_ins on public.biz_fixed_costs for insert to authenticated
  with check (public.biz_can(profile_id, 'fix', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_fixed_costs.profile_id));
create policy fx_upd on public.biz_fixed_costs for update to authenticated
  using (public.biz_can(profile_id, 'fix', 'delete') and (public.biz_can(profile_id, 'fix', 'view')))
  with check (public.biz_can(profile_id, 'fix', 'write') and user_id = public.biz_owner_of(profile_id) and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_fixed_costs.profile_id));
create policy fx_del on public.biz_fixed_costs for delete to authenticated using (public.biz_can(profile_id, 'fix', 'delete'));

-- biz_assets
drop policy if exists as_sel on public.biz_assets;
drop policy if exists as_ins on public.biz_assets;
drop policy if exists as_upd on public.biz_assets;
drop policy if exists as_del on public.biz_assets;
create policy as_sel on public.biz_assets for select to authenticated using (public.biz_can(profile_id, 'asset', 'view'));
create policy as_ins on public.biz_assets for insert to authenticated
  with check (public.biz_can(profile_id, 'asset', 'write') and user_id = public.biz_owner_of(profile_id));
create policy as_upd on public.biz_assets for update to authenticated
  using (public.biz_can(profile_id, 'asset', 'delete') and (public.biz_can(profile_id, 'asset', 'view')))
  with check (public.biz_can(profile_id, 'asset', 'write') and user_id = public.biz_owner_of(profile_id));
create policy as_del on public.biz_assets for delete to authenticated using (public.biz_can(profile_id, 'asset', 'delete'));

-- biz_tax_calcs
drop policy if exists tx_sel on public.biz_tax_calcs;
drop policy if exists tx_ins on public.biz_tax_calcs;
drop policy if exists tx_upd on public.biz_tax_calcs;
drop policy if exists tx_del on public.biz_tax_calcs;
create policy tx_sel on public.biz_tax_calcs for select to authenticated using (public.biz_can(profile_id, 'tax', 'view'));
create policy tx_ins on public.biz_tax_calcs for insert to authenticated
  with check (public.biz_can(profile_id, 'tax', 'write') and user_id = public.biz_owner_of(profile_id));
create policy tx_upd on public.biz_tax_calcs for update to authenticated
  using (public.biz_can(profile_id, 'tax', 'delete') and (public.biz_can(profile_id, 'tax', 'view')))
  with check (public.biz_can(profile_id, 'tax', 'write') and user_id = public.biz_owner_of(profile_id));
create policy tx_del on public.biz_tax_calcs for delete to authenticated using (public.biz_can(profile_id, 'tax', 'delete'));

-- 'delete' 모드: 마스터는 항상 가능(권한이 끝나도 정리 보장), 멤버는 편집 권한 + 마스터 권한 유효 시 — biz_can 에서 처리
-- (위 biz_can 은 delete 를 write 와 같은 멤버 조건으로 보되 마스터는 무조건 허용합니다)

-- 멤버·초대 표
alter table public.biz_members enable row level security;
alter table public.biz_invites enable row level security;
alter table public.biz_invite_attempts enable row level security;
drop policy if exists biz_members_sel on public.biz_members;
drop policy if exists biz_members_del on public.biz_members;
create policy biz_members_sel on public.biz_members for select to authenticated using (user_id = auth.uid() or public.biz_owner_of(profile_id) = auth.uid());
create policy biz_members_del on public.biz_members for delete to authenticated using (user_id = auth.uid() or public.biz_owner_of(profile_id) = auth.uid());
drop policy if exists biz_invites_sel on public.biz_invites;
drop policy if exists biz_invites_del on public.biz_invites;
create policy biz_invites_sel on public.biz_invites for select to authenticated using (public.biz_owner_of(profile_id) = auth.uid());
create policy biz_invites_del on public.biz_invites for delete to authenticated using (public.biz_owner_of(profile_id) = auth.uid());
revoke all on public.biz_members, public.biz_invites, public.biz_invite_attempts from anon, public;
revoke all on public.biz_invite_attempts from authenticated;
revoke insert, update on public.biz_members, public.biz_invites from authenticated;
grant select, delete on public.biz_members, public.biz_invites to authenticated;
revoke all on public.biz_profiles, public.biz_categories, public.biz_entries, public.biz_items, public.biz_stock_moves, public.biz_fixed_costs, public.biz_assets, public.biz_tax_calcs from anon, public;
grant select, insert, update, delete on public.biz_profiles, public.biz_categories, public.biz_entries, public.biz_items, public.biz_stock_moves, public.biz_fixed_costs, public.biz_assets, public.biz_tax_calcs to authenticated;

-- ---------- 월별 집계: 리포트 보기 권한 확인 포함 ----------
create or replace function public.biz_monthly_summary(p_profile uuid, p_from date, p_to date)
returns table(month date, category_id uuid, total numeric, cnt bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.biz_can(p_profile, 'report', 'view') or public.biz_can(p_profile, 'entry', 'view')) then
    raise exception 'NO_PERMISSION';
  end if;
  return query
  select date_trunc('month', e.entry_date)::date, e.category_id, sum(e.amount), count(*)
    from public.biz_entries e
   where e.profile_id = p_profile and e.entry_date >= p_from and e.entry_date < p_to
   group by 1, 2;
end $$;

-- ---------- 초대 · 멤버 ----------
create or replace function public.biz_invite_create(p_profile uuid, p_perms jsonb, p_label text)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); raw text; code text; n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then raise exception 'NOT_MASTER'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  select count(*) into n from public.biz_invites where profile_id = p_profile and used_at is null and expires_at > now();
  if n >= 20 then raise exception 'TOO_MANY_INVITES'; end if;
  select count(*) into n from public.biz_members where profile_id = p_profile;
  if n >= 30 then raise exception 'TOO_MANY_MEMBERS'; end if;
  raw := upper(substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 16));
  insert into public.biz_invites(profile_id, code_hash, label, perms, created_by, expires_at)
  values (p_profile, encode(sha256(convert_to(raw, 'UTF8')), 'hex'), nullif(left(trim(coalesce(p_label, '')), 30), ''), public.biz_clean_perms(p_perms), me, now() + interval '7 days');
  return substr(raw,1,4) || '-' || substr(raw,5,4) || '-' || substr(raw,9,4) || '-' || substr(raw,13,4);
end $$;

-- 성공: {profile_id, name} / 실패(코드 오류·만료·사용됨): {error:'INVALID_CODE'} / 그 밖: 오류(TOO_MANY_ATTEMPTS, ALREADY_MASTER)
create or replace function public.biz_invite_accept(p_code text, p_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); norm text; inv public.biz_invites%rowtype; nm text; pn text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if (select count(*) from public.biz_invite_attempts where user_id = me and at > now() - interval '10 minutes') >= 10 then raise exception 'TOO_MANY_ATTEMPTS'; end if;
  norm := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  select * into inv from public.biz_invites where code_hash = encode(sha256(convert_to(norm, 'UTF8')), 'hex') and used_at is null and expires_at > now() for update;
  if not found or not public.biz_owner_active(inv.profile_id) then
    insert into public.biz_invite_attempts(user_id) values (me);   -- 실패 기록을 남기려고 오류 대신 결과값으로 돌려줍니다
    return jsonb_build_object('error', 'INVALID_CODE');
  end if;
  if public.biz_owner_of(inv.profile_id) = me then raise exception 'ALREADY_MASTER'; end if;
  nm := coalesce(nullif(left(trim(coalesce(p_name, '')), 20), ''), '멤버');
  insert into public.biz_members(profile_id, user_id, display_name, perms, invited_by)
  values (inv.profile_id, me, nm, inv.perms, inv.created_by)
  on conflict (profile_id, user_id) do update set perms = excluded.perms, display_name = excluded.display_name;
  update public.biz_invites set used_at = now(), used_by = me where id = inv.id;
  select name into pn from public.biz_profiles where id = inv.profile_id;
  return jsonb_build_object('profile_id', inv.profile_id, 'name', pn);
end $$;

create or replace function public.biz_member_set_perms(p_member uuid, p_perms jsonb, p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pid uuid;
begin
  select profile_id into pid from public.biz_members where id = p_member;
  if pid is null or public.biz_owner_of(pid) is distinct from me then raise exception 'NOT_MASTER'; end if;
  update public.biz_members set perms = public.biz_clean_perms(p_perms),
    display_name = coalesce(nullif(left(trim(coalesce(p_name, '')), 20), ''), display_name) where id = p_member;
end $$;

-- 입력자 표시용 이름 (마스터와 멤버만 조회): 마스터는 is_master=true
create or replace function public.biz_member_names(p_profile uuid)
returns table(user_id uuid, display_name text, is_master boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.biz_can(p_profile, '*', 'view') then raise exception 'NO_PERMISSION'; end if;
  return query
    select public.biz_owner_of(p_profile), '마스터'::text, true
    union all
    select m.user_id, m.display_name, false from public.biz_members m where m.profile_id = p_profile;
end $$;

revoke all on function public.biz_invite_create(uuid, jsonb, text) from public, anon;
revoke all on function public.biz_invite_accept(text, text) from public, anon;
revoke all on function public.biz_member_set_perms(uuid, jsonb, text) from public, anon;
revoke all on function public.biz_member_names(uuid) from public, anon;
revoke all on function public.biz_is_member() from public, anon;
revoke all on function public.biz_monthly_summary(uuid, date, date) from public, anon;
grant execute on function public.biz_invite_create(uuid, jsonb, text) to authenticated;
grant execute on function public.biz_invite_accept(text, text) to authenticated;
grant execute on function public.biz_member_set_perms(uuid, jsonb, text) to authenticated;
grant execute on function public.biz_member_names(uuid) to authenticated;
grant execute on function public.biz_is_member() to authenticated;
grant execute on function public.biz_monthly_summary(uuid, date, date) to authenticated;
