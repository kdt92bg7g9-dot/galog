-- ============================================================
-- [1028] DATASMITH 통합 「함께 쓰기」 3단계(Business) — 내 계정에서 Business 공유·메뉴별 권한 설정 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)  /  선행: 1015(또는 BUNDLE-A) · 1025 · 1027
--   변경 내용
--   · 내 계정에서 「Business 공유」를 켜면 상대가 내 모든 사업장의 멤버가 되고, 메뉴별 권한(없음/보기/편집)은 내 계정에서 정합니다.
--     끄거나 연결을 끊으면 그 사람의 멤버 권한이 서버에서 즉시 해제됩니다(기록은 그대로 남습니다).
--   · 새로 만든 사업장에도 켜 둔 상대는 자동으로 멤버가 됩니다.
--   · 기존 Business 멤버(초대 코드로 참여한 사람)는 그대로 유지되고, 현재 권한이 계정 설정으로 복사됩니다.
--   · 롤백: 1028-account-links-business-rollback.sql (트리거·함수만 삭제, 데이터 영향 없음)
-- ============================================================

create or replace function public._ds_sync_biz(p_owner uuid, p_member uuid, p_on boolean, p_scope jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare sp jsonb := public.biz_clean_perms(coalesce(p_scope->'perms', '{}'::jsonb)); nm text;
begin
  if p_on then
    nm := left(public._ds_disp(p_member), 20);
    insert into public.biz_members(profile_id, user_id, display_name, perms, invited_by)
    select p.id, p_member, coalesce(nm, '멤버'),
           case when sp = '{}'::jsonb then '{"report":"view","entry":"view","inv":"view","fix":"view","asset":"view","ar":"view","goal":"view"}'::jsonb else sp end, p_owner
      from public.biz_profiles p where p.user_id = p_owner
    on conflict (profile_id, user_id) do update
      set perms = case when sp = '{}'::jsonb then public.biz_members.perms else sp end;
  else
    delete from public.biz_members m using public.biz_profiles p where m.profile_id = p.id and p.user_id = p_owner and m.user_id = p_member;
  end if;
end $$;
revoke all on function public._ds_sync_biz(uuid, uuid, boolean, jsonb) from public, anon, authenticated;

create or replace function public._ds_sync_service(p_link uuid, p_service text) returns void
language plpgsql security definer set search_path = public as $$
declare l public.ds_links%rowtype; ea boolean; eb boolean;
begin
  select * into l from public.ds_links where id = p_link;
  if not found then return; end if;
  select coalesce(bool_or(enabled), false) into ea from public.ds_link_shares where link_id = l.id and owner_id = l.user_a and service_key = p_service;
  select coalesce(bool_or(enabled), false) into eb from public.ds_link_shares where link_id = l.id and owner_id = l.user_b and service_key = p_service;
  if l.status <> 'accepted' then ea := false; eb := false; end if;

  if p_service = 'livfolio' and to_regclass('livfolio.household_links') is not null then
    -- owner → member 한 방향씩
    if ea then insert into livfolio.household_links(owner_id, member_id) values (l.user_a, l.user_b) on conflict do nothing;
    else
      delete from livfolio.shared_items where owner_id = l.user_a and member_id = l.user_b;
      delete from livfolio.household_links where owner_id = l.user_a and member_id = l.user_b;
    end if;
    if eb then insert into livfolio.household_links(owner_id, member_id) values (l.user_b, l.user_a) on conflict do nothing;
    else
      delete from livfolio.shared_items where owner_id = l.user_b and member_id = l.user_a;
      delete from livfolio.household_links where owner_id = l.user_b and member_id = l.user_a;
    end if;
  elsif p_service = 'business' and to_regclass('public.biz_members') is not null and to_regclass('public.biz_profiles') is not null then
    perform public._ds_sync_biz(l.user_a, l.user_b, ea, (select scope from public.ds_link_shares where link_id = l.id and owner_id = l.user_a and service_key = 'business'));
    perform public._ds_sync_biz(l.user_b, l.user_a, eb, (select scope from public.ds_link_shares where link_id = l.id and owner_id = l.user_b and service_key = 'business'));
  elsif p_service = 'moapet' and to_regclass('moapet.pet_members') is not null then
    if ea and eb then
      perform moapet.ensure_owner_pets(l.user_a);
      perform moapet.ensure_owner_pets(l.user_b);
      insert into moapet.pet_members(pet_id, user_id, role) select p.id, l.user_b, 'co-guardian' from moapet.pets p where p.owner_id = l.user_a on conflict (pet_id, user_id) do nothing;
      insert into moapet.pet_members(pet_id, user_id, role) select p.id, l.user_a, 'co-guardian' from moapet.pets p where p.owner_id = l.user_b on conflict (pet_id, user_id) do nothing;
    else
      delete from moapet.pet_members m using moapet.pets p where m.pet_id = p.id and ((p.owner_id = l.user_a and m.user_id = l.user_b) or (p.owner_id = l.user_b and m.user_id = l.user_a));
    end if;
  end if;
end $$;
revoke all on function public._ds_sync_service(uuid, text) from public, anon, authenticated;

create or replace function public._ds_trg_share() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('ds.nosync', true), '') = '1' then return new; end if;
  if new.service_key in ('livfolio','moapet','business') then perform public._ds_sync_service(new.link_id, new.service_key); end if;
  return new;
end $$;
revoke all on function public._ds_trg_share() from public, anon, authenticated;
drop trigger if exists ds_share_sync on public.ds_link_shares;
create trigger ds_share_sync after insert or update of enabled, scope on public.ds_link_shares for each row execute function public._ds_trg_share();

-- 연결 삭제 시 Business 멤버 권한도 정리
create or replace function public._ds_trg_link_del() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if to_regclass('livfolio.household_links') is not null then
    delete from livfolio.shared_items where (owner_id = old.user_a and member_id = old.user_b) or (owner_id = old.user_b and member_id = old.user_a);
    delete from livfolio.household_links where (owner_id = old.user_a and member_id = old.user_b) or (owner_id = old.user_b and member_id = old.user_a);
  end if;
  if to_regclass('moapet.pet_members') is not null then
    delete from moapet.pet_members m using moapet.pets p where m.pet_id = p.id and ((p.owner_id = old.user_a and m.user_id = old.user_b) or (p.owner_id = old.user_b and m.user_id = old.user_a));
  end if;
  if to_regclass('public.biz_members') is not null and to_regclass('public.biz_profiles') is not null then
    delete from public.biz_members m using public.biz_profiles p where m.profile_id = p.id and ((p.user_id = old.user_a and m.user_id = old.user_b) or (p.user_id = old.user_b and m.user_id = old.user_a));
  end if;
  return old;
end $$;
revoke all on function public._ds_trg_link_del() from public, anon, authenticated;

-- 새 사업장 → 켜 둔 상대를 자동으로 멤버로
create or replace function public._ds_trg_new_biz() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select case when l.user_a = new.user_id then l.user_b else l.user_a end as other, s.scope
             from public.ds_links l join public.ds_link_shares s on s.link_id = l.id
            where l.status = 'accepted' and s.owner_id = new.user_id and s.service_key = 'business' and s.enabled loop
    perform public._ds_sync_biz(new.user_id, r.other, true, r.scope);
  end loop;
  return new;
end $$;
revoke all on function public._ds_trg_new_biz() from public, anon, authenticated;
do $t$ begin
  if to_regclass('public.biz_profiles') is not null then
    drop trigger if exists ds_new_biz_sync on public.biz_profiles;
    create trigger ds_new_biz_sync after insert on public.biz_profiles for each row execute function public._ds_trg_new_biz();
  end if;
end $t$;

-- 계정 화면용: 내가 정한 범위(scope)도 함께 돌려줌 + scope 크기 제한
create or replace function public.ds_link_list() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) into r from (
    select jsonb_build_object(
      'id', l.id, 'status', l.status, 'mine', l.requested_by = me, 'created_at', l.created_at,
      'other_id', o.oid, 'name', public._ds_disp(o.oid),
      'my', coalesce((select jsonb_object_agg(s.service_key, s.enabled) from public.ds_link_shares s where s.link_id = l.id and s.owner_id = me), '{}'::jsonb),
      'their', coalesce((select jsonb_object_agg(s.service_key, s.enabled) from public.ds_link_shares s where s.link_id = l.id and s.owner_id = o.oid), '{}'::jsonb),
      'my_scope', coalesce((select jsonb_object_agg(s.service_key, s.scope) from public.ds_link_shares s where s.link_id = l.id and s.owner_id = me), '{}'::jsonb)
    ) x
    from public.ds_links l
    cross join lateral (select case when l.user_a = me then l.user_b else l.user_a end oid) o
    where me in (l.user_a, l.user_b)
  ) q;
  return r;
end $$;

create or replace function public.ds_link_set_share(p_link uuid, p_service text, p_enabled boolean, p_scope jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_scope is not null and length(p_scope::text) > 2000 then raise exception 'INVALID_SCOPE'; end if;
  if not exists (select 1 from public.ds_links where id = p_link and status = 'accepted' and me in (user_a, user_b)) then raise exception 'NOT_LINKED'; end if;
  if p_service not in ('livfolio','moapet','resume','business','workout') then raise exception 'INVALID_SERVICE'; end if;
  insert into public.ds_link_shares(link_id, owner_id, service_key, enabled, scope)
  values (p_link, me, p_service, coalesce(p_enabled, false), coalesce(p_scope, '{}'::jsonb))
  on conflict (link_id, owner_id, service_key) do update
    set enabled = excluded.enabled, scope = case when p_scope is null then public.ds_link_shares.scope else excluded.scope end, updated_at = now();
end $$;

-- ============ 이관: 기존 멤버의 현재 권한을 계정 설정(scope)으로 복사 (멤버십 자체는 그대로) ============
do $mig$
begin
  if to_regclass('public.biz_members') is not null and to_regclass('public.biz_profiles') is not null then
    perform set_config('ds.nosync', '1', true);
    update public.ds_link_shares s
       set scope = jsonb_build_object('perms', coalesce((
             select m.perms from public.biz_members m join public.biz_profiles p on p.id = m.profile_id
              join public.ds_links l on l.id = s.link_id
              where p.user_id = s.owner_id and m.user_id = case when l.user_a = s.owner_id then l.user_b else l.user_a end
              order by m.created_at limit 1), '{}'::jsonb))
     where s.service_key = 'business' and s.enabled and (s.scope is null or s.scope = '{}'::jsonb);
    perform set_config('ds.nosync', '', true);
  end if;
end $mig$;
