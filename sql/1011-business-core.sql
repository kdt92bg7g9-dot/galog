-- ============================================================
-- [1011] DATASMITH Business 2단계 — 사업장·항목·매출/비용 기록 테이블 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)
--   실행 순서: 1010 → 1011   (1010 을 먼저 실행해야 Business 이용 권한이 생깁니다)
--   필요 여부: Business 서비스 화면을 실제로 쓰려면 필요 / 안 쓰면 실행하지 않아도 됩니다
--
--   변경 내용 (모두 "새로 추가" — 기존 테이블·함수·데이터·권한은 변경 없음)
--   · 새 테이블 3개: biz_profiles(사업장) · biz_categories(매출/원가/비용 항목) · biz_entries(기록)
--   · 새 함수 3개: biz_monthly_summary(월별 집계) · biz_export(백업) · biz_import(복원)
--   · 보안(RLS): 본인 데이터만 조회·수정. 기록 추가·수정은 Business 이용 권한이 있을 때만,
--     조회·삭제는 권한이 끝난 뒤에도 본인 데이터에 한해 가능(내려받기·정리 보장)
--   · 계정을 삭제하면 본인의 Business 데이터도 함께 삭제됩니다 (auth.users 연쇄 삭제)
--   · 롤백: 1011-business-core-rollback.sql (※ 저장된 Business 데이터가 모두 삭제됩니다)
-- ============================================================

create table if not exists public.biz_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  template_key text,
  currency text not null default 'KRW',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists biz_profiles_user_idx on public.biz_profiles(user_id);

create table if not exists public.biz_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  kind text not null check (kind in ('revenue','cogs','expense')),
  name text not null check (char_length(name) between 1 and 40),
  behavior text not null default 'variable' check (behavior in ('variable','fixed')),
  sort int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists biz_categories_profile_idx on public.biz_categories(profile_id);

create table if not exists public.biz_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  category_id uuid not null references public.biz_categories(id) on delete restrict,
  entry_date date not null,
  amount numeric(18,2) not null check (amount >= 0 and amount < 1000000000000),
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists biz_entries_profile_date_idx on public.biz_entries(profile_id, entry_date);
create index if not exists biz_entries_category_idx on public.biz_entries(category_id);

alter table public.biz_profiles enable row level security;
alter table public.biz_categories enable row level security;
alter table public.biz_entries enable row level security;

drop policy if exists biz_profiles_sel on public.biz_profiles;
drop policy if exists biz_profiles_ins on public.biz_profiles;
drop policy if exists biz_profiles_upd on public.biz_profiles;
drop policy if exists biz_profiles_del on public.biz_profiles;
create policy biz_profiles_sel on public.biz_profiles for select to authenticated using (user_id = auth.uid());
create policy biz_profiles_ins on public.biz_profiles for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business'));
create policy biz_profiles_upd on public.biz_profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.has_service_access('business'));
create policy biz_profiles_del on public.biz_profiles for delete to authenticated using (user_id = auth.uid());

drop policy if exists biz_categories_sel on public.biz_categories;
drop policy if exists biz_categories_ins on public.biz_categories;
drop policy if exists biz_categories_upd on public.biz_categories;
drop policy if exists biz_categories_del on public.biz_categories;
create policy biz_categories_sel on public.biz_categories for select to authenticated using (user_id = auth.uid());
create policy biz_categories_ins on public.biz_categories for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_categories_upd on public.biz_categories for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_profiles p where p.id = profile_id and p.user_id = auth.uid()));
create policy biz_categories_del on public.biz_categories for delete to authenticated using (user_id = auth.uid());

drop policy if exists biz_entries_sel on public.biz_entries;
drop policy if exists biz_entries_ins on public.biz_entries;
drop policy if exists biz_entries_upd on public.biz_entries;
drop policy if exists biz_entries_del on public.biz_entries;
create policy biz_entries_sel on public.biz_entries for select to authenticated using (user_id = auth.uid());
create policy biz_entries_ins on public.biz_entries for insert to authenticated
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_entries.profile_id and c.user_id = auth.uid()));
create policy biz_entries_upd on public.biz_entries for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.has_service_access('business')
    and exists (select 1 from public.biz_categories c where c.id = category_id and c.profile_id = biz_entries.profile_id and c.user_id = auth.uid()));
create policy biz_entries_del on public.biz_entries for delete to authenticated using (user_id = auth.uid());

revoke all on public.biz_profiles, public.biz_categories, public.biz_entries from anon, public;
grant select, insert, update, delete on public.biz_profiles, public.biz_categories, public.biz_entries to authenticated;

-- 월별·항목별 합계 (손익 대시보드용) — RLS 적용(security invoker): 본인 데이터만 집계
create or replace function public.biz_monthly_summary(p_profile uuid, p_from date, p_to date)
returns table(month date, category_id uuid, total numeric, cnt bigint)
language sql stable security invoker set search_path = public as $$
  select date_trunc('month', e.entry_date)::date, e.category_id, sum(e.amount), count(*)
    from public.biz_entries e
   where e.profile_id = p_profile and e.user_id = auth.uid()
     and e.entry_date >= p_from and e.entry_date < p_to
   group by 1, 2
$$;

-- 백업: 본인의 Business 데이터 전체(JSON). 통합 백업 파일의 "business" 섹션에 들어갑니다.
create or replace function public.biz_export()
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'app', 'datasmith-business', 'version', 1,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'profiles',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.biz_profiles t where t.user_id = me),
    'categories', (select coalesce(jsonb_agg(to_jsonb(t) order by t.sort, t.created_at), '[]'::jsonb) from public.biz_categories t where t.user_id = me),
    'entries',    (select coalesce(jsonb_agg(to_jsonb(t) order by t.entry_date, t.created_at), '[]'::jsonb) from public.biz_entries t where t.user_id = me)
  );
end $$;

-- 복원: 현재 Business 데이터를 백업 시점의 내용으로 교체(한 트랜잭션 — 중간에 실패하면 전부 취소되어 기존 데이터 유지)
create or replace function public.biz_import(p_json jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n_p int := 0; n_c int := 0; n_e int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-business' then raise exception 'INVALID_BACKUP'; end if;

  delete from public.biz_entries where user_id = me;
  delete from public.biz_categories where user_id = me;
  delete from public.biz_profiles where user_id = me;

  for r in select * from jsonb_array_elements(coalesce(p_json->'profiles','[]'::jsonb)) loop
    insert into public.biz_profiles(id, user_id, name, template_key, currency, created_at, updated_at)
    values ((r->>'id')::uuid, me, r->>'name', r->>'template_key', coalesce(r->>'currency','KRW'),
            coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_p := n_p + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'categories','[]'::jsonb)) loop
    insert into public.biz_categories(id, user_id, profile_id, kind, name, behavior, sort, archived, created_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, r->>'kind', r->>'name', coalesce(r->>'behavior','variable'),
            coalesce((r->>'sort')::int, 0), coalesce((r->>'archived')::boolean, false), coalesce((r->>'created_at')::timestamptz, now()));
    n_c := n_c + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.biz_entries(id, user_id, profile_id, category_id, entry_date, amount, memo, created_at, updated_at)
    values ((r->>'id')::uuid, me, (r->>'profile_id')::uuid, (r->>'category_id')::uuid, (r->>'entry_date')::date,
            (r->>'amount')::numeric, r->>'memo', coalesce((r->>'created_at')::timestamptz, now()), coalesce((r->>'updated_at')::timestamptz, now()));
    n_e := n_e + 1;
  end loop;
  return jsonb_build_object('profiles', n_p, 'categories', n_c, 'entries', n_e);
end $$;

revoke all on function public.biz_monthly_summary(uuid, date, date) from public, anon;
revoke all on function public.biz_export() from public, anon;
revoke all on function public.biz_import(jsonb) from public, anon;
grant execute on function public.biz_monthly_summary(uuid, date, date) to authenticated;
grant execute on function public.biz_export() to authenticated;
grant execute on function public.biz_import(jsonb) to authenticated;
