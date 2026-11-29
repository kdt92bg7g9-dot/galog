-- 1271 구성원별 보는 범위 — 일정 · 기록 하나하나 (2026-11-29 대표 「가족 구성원들별로도 가족 안에 조회할 수 있는 정보의 범위를 제어」)
-- 이용자 기록은 바꾸지 않음. 권한 설정 값 하나(cal = 'no')만 새로 받음. 기본은 지금과 같음(모두 보임).
-- 가족 공간에 올린 일정(ds_space_share kind = 'event')을, 만든 사람이 「일정 보기」를 끈 구성원에게는 서버가 내주지 않음.
-- (가계부 금액 · 내역 보기는 SQL 없이 됨 — biz_members.perms 에서 entry · report 를 빼면 biz_can(view) 가 막음)
begin;

create or replace function public.biz_clean_perms(p jsonb) returns jsonb
language plpgsql immutable set search_path to 'public', 'pg_temp' as $function$
declare k text; out jsonb := '{}'::jsonb;
begin
  foreach k in array array['report','entry','inv','fix','asset','tax','cats','ar','goal'] loop
    if p ? k and (p->>k) in ('view','edit') then out := out || jsonb_build_object(k, p->>k); end if;
  end loop;
  foreach k in array array['entry_add','entry_edit','entry_del','cal'] loop
    if (p->>k) = 'no' then out := out || jsonb_build_object(k, 'no'); end if;
  end loop;
  return out;
end $function$;

-- 이 공간에서 내 「일정 보기」가 꺼져 있는가(만든 사람은 늘 봄)
create or replace function public._biz_cal_off(p_profile uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.biz_members m where m.profile_id = p_profile and m.user_id = auth.uid() and (m.perms->>'cal') = 'no')
$function$;
revoke all on function public._biz_cal_off(uuid) from public, anon;
grant execute on function public._biz_cal_off(uuid) to authenticated;

drop policy if exists ds_space_share_sel on public.ds_space_share;
create policy ds_space_share_sel on public.ds_space_share for select to authenticated
  using (owner_id = auth.uid() or (public.biz_can(profile_id, '*', 'view') and not (kind = 'event' and public._biz_cal_off(profile_id))));

-- ---------- 기록 하나하나 (2026-11-29 대표 「특정 내역들 안에도 권한 설정」) ----------
-- 가족 가계부 기록마다 「이 사람에게는 보이지 않게」. 기록 표(biz_entries)는 바꾸지 않고 옆 표에 (기록, 사람) 줄만 둠.
-- 정하는 사람: 그 기록을 남긴 사람 · 가계부를 만든 사람. 두 사람에게는 늘 보임. 가린 사람에게는 서버가 그 기록을 내주지 않음(보기 · 수정 · 삭제 모두).
create table if not exists public.biz_entry_hide (
  entry_id uuid not null references public.biz_entries(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  set_by   uuid,
  created_at timestamptz not null default now(),
  primary key (entry_id, user_id)
);
create index if not exists biz_entry_hide_user_idx on public.biz_entry_hide(user_id);
alter table public.biz_entry_hide enable row level security;   -- 정책 없음: 직접 읽고 쓰지 못함(아래 함수로만)
revoke all on public.biz_entry_hide from public, anon, authenticated;

create or replace function public._biz_entry_hidden(p_entry uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.biz_entry_hide h where h.entry_id = p_entry and h.user_id = auth.uid())
$function$;
revoke all on function public._biz_entry_hidden(uuid) from public, anon;
grant execute on function public._biz_entry_hidden(uuid) to authenticated;

drop policy if exists biz_entries_sel on public.biz_entries;
create policy biz_entries_sel on public.biz_entries for select to authenticated
  using ((public.biz_can(profile_id, 'entry', 'view') or public.biz_can(profile_id, 'report', 'view')) and not public._biz_entry_hidden(id));
drop policy if exists biz_entries_upd on public.biz_entries;
create policy biz_entries_upd on public.biz_entries for update to authenticated
  using (public.biz_can(profile_id, 'entry', 'update') and public.biz_can(profile_id, 'entry', 'view') and not public._biz_entry_hidden(id))
  with check (public.biz_can(profile_id, 'entry', 'update') and (user_id = public.biz_owner_of(profile_id))
    and exists (select 1 from public.biz_categories c where c.id = biz_entries.category_id and c.profile_id = biz_entries.profile_id));
drop policy if exists biz_entries_del on public.biz_entries;
create policy biz_entries_del on public.biz_entries for delete to authenticated
  using (public.biz_can(profile_id, 'entry', 'delete') and not public._biz_entry_hidden(id));

-- 이 기록을 가린 사람 목록 + 고를 수 있는 구성원(남긴 사람 · 만든 사람만 부름)
create or replace function public.biz_entry_hide_get(p_entry uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); e record; own uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select id, profile_id, created_by into e from public.biz_entries where id = p_entry;
  if e.id is null then raise exception 'NOT_FOUND'; end if;
  own := public.biz_owner_of(e.profile_id);
  if me <> own and me is distinct from e.created_by then raise exception 'NOT_ALLOWED'; end if;
  return jsonb_build_object(
    'hidden', coalesce((select jsonb_agg(h.user_id) from public.biz_entry_hide h where h.entry_id = p_entry), '[]'::jsonb),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', coalesce(nullif(m.display_name, ''), '구성원')) order by m.created_at)
      from public.biz_members m where m.profile_id = e.profile_id and m.user_id is not null and m.user_id <> own and m.user_id is distinct from e.created_by and m.user_id <> me), '[]'::jsonb));
end $function$;

create or replace function public.biz_entry_hide_set(p_entry uuid, p_users uuid[]) returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); e record; own uuid; ok uuid[];
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select id, profile_id, created_by into e from public.biz_entries where id = p_entry;
  if e.id is null then raise exception 'NOT_FOUND'; end if;
  own := public.biz_owner_of(e.profile_id);
  if me <> own and me is distinct from e.created_by then raise exception 'NOT_ALLOWED'; end if;
  if me <> own and not public.biz_can(e.profile_id, 'entry', 'view') then raise exception 'NOT_ALLOWED'; end if;
  select coalesce(array_agg(distinct m.user_id), '{}') into ok from public.biz_members m
   where m.profile_id = e.profile_id and m.user_id = any(coalesce(p_users, '{}')) and m.user_id <> own and m.user_id is distinct from e.created_by and m.user_id <> me;
  delete from public.biz_entry_hide where entry_id = p_entry and not (user_id = any(ok));
  insert into public.biz_entry_hide (entry_id, user_id, set_by) select p_entry, u, me from unnest(ok) u on conflict do nothing;
  return to_jsonb(ok);
end $function$;

-- 내가 가려 둔 기록 번호(목록에 자물쇠 표시용) — 내가 남겼거나 내가 만든 가계부의 것만
create or replace function public.biz_entry_hide_mine(p_profile uuid) returns jsonb
language sql stable security definer set search_path to 'public' as $function$
  select coalesce(jsonb_object_agg(x.entry_id::text, x.n), '{}'::jsonb) from (
    select h.entry_id, count(*) n from public.biz_entry_hide h join public.biz_entries e on e.id = h.entry_id
     where e.profile_id = p_profile and (e.created_by = auth.uid() or public.biz_owner_of(e.profile_id) = auth.uid()) group by h.entry_id) x
$function$;

revoke all on function public.biz_entry_hide_get(uuid) from public, anon;
revoke all on function public.biz_entry_hide_set(uuid, uuid[]) from public, anon;
revoke all on function public.biz_entry_hide_mine(uuid) from public, anon;
grant execute on function public.biz_entry_hide_get(uuid) to authenticated;
grant execute on function public.biz_entry_hide_set(uuid, uuid[]) to authenticated;
grant execute on function public.biz_entry_hide_mine(uuid) to authenticated;

commit;
notify pgrst, 'reload schema';
