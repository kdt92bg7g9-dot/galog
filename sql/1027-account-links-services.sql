-- ============================================================
-- [1027] DATASMITH 통합 「함께 쓰기」 2단계 — Asset·Pet 을 내 계정의 공유 on/off 에 연결 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)  /  선행: 1025
--   변경 내용
--   · 내 계정에서 서비스별 공유를 켜고 끄면 서버가 실제 권한(Asset 가정 연결 · Pet 공동 보호자)을 자동으로 맞춥니다.
--       Asset  : 내가 「Asset 공유」를 켠 상대만 내 자산(내가 고른 항목)을 볼 수 있음. 끄면 그 사람에게 공유된 항목도 함께 닫힘.
--       Pet    : 두 사람이 모두 「Pet 공유」를 켜야 서로의 반려동물 기록이 함께 보임(원래 Pet 은 양쪽이 함께 보는 구조).
--   · 연결을 끊으면 두 서비스의 연결 권한도 함께 정리됩니다(자산·반려동물 기록 자체는 삭제되지 않습니다).
--   · 1025 이관 보정: Asset 표는 livfolio 스키마에 있어 1025 에서 이관이 빠졌을 수 있어, 여기서 다시 이관합니다.
--       기존 Pet 공동 보호자는 양쪽 모두 「Pet 공유 on」으로 이관 → 지금 함께 쓰는 사람은 그대로 유지됩니다.
--   · 롤백: 1027-account-links-services-rollback.sql (트리거·함수만 삭제, 데이터 영향 없음)
-- ============================================================

-- 서비스별 권한 동기화 (내부용)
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
  if coalesce(current_setting('ds.nosync', true), '') = '1' then return new; end if;  -- 이관 중에는 기존 권한을 건드리지 않음
  if new.service_key in ('livfolio','moapet') then perform public._ds_sync_service(new.link_id, new.service_key); end if;
  return new;
end $$;
revoke all on function public._ds_trg_share() from public, anon, authenticated;
drop trigger if exists ds_share_sync on public.ds_link_shares;
create trigger ds_share_sync after insert or update of enabled on public.ds_link_shares for each row execute function public._ds_trg_share();

-- 연결 수락/삭제 시 정리: 삭제 직전에 두 서비스 권한을 닫음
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
  return old;
end $$;
revoke all on function public._ds_trg_link_del() from public, anon, authenticated;
drop trigger if exists ds_link_del_sync on public.ds_links;
create trigger ds_link_del_sync before delete on public.ds_links for each row execute function public._ds_trg_link_del();

-- ============ 이관 보정(복사만, 기존 표는 건드리지 않음) ============
do $mig$
declare r record;
begin
  perform set_config('ds.nosync', '1', true);
  -- Asset: 소유자 → 구성원 (livfolio 스키마). 공유 on 으로 기록하면 트리거가 이미 있는 연결과 일치시킴
  if to_regclass('livfolio.household_links') is not null then
    for r in execute 'select owner_id, member_id from livfolio.household_links' loop
      perform public._ds_mig_link(r.owner_id, r.member_id, r.owner_id, 'livfolio');
    end loop;
  end if;
  -- Pet: 이미 연결된 쌍은 양쪽 모두 on (현재 함께 보고 있는 사람 유지)
  if to_regclass('moapet.pet_members') is not null and to_regclass('moapet.pets') is not null then
    for r in execute 'select distinct p.owner_id as o, m.user_id as u from moapet.pet_members m join moapet.pets p on p.id = m.pet_id where m.user_id <> p.owner_id' loop
      perform public._ds_mig_link(r.o, r.u, r.o, 'moapet');
      perform public._ds_mig_link(r.o, r.u, r.u, 'moapet');
    end loop;
  end if;
  perform set_config('ds.nosync', '', true);
end $mig$;

-- Asset 은 「공유 on = 연결 있음」 이므로 한 번 맞춤(Pet 은 이미 연결된 상태를 그대로 두므로 맞추지 않음)
do $sync$
declare r record;
begin
  for r in select distinct link_id, service_key from public.ds_link_shares where service_key = 'livfolio' loop
    perform public._ds_sync_service(r.link_id, r.service_key);
  end loop;
end $sync$;
