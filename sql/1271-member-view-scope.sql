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

-- ---------- 기록 하나하나 (2026-11-29 대표 「특정 내역들 안에도 권한 설정」 · 「아버지를 초대할 건데 이 내역은 아버지께는 안 보이고 어머니만」) ----------
-- 가족 가계부 기록마다 「고른 사람만 보기」. 기록 표(biz_entries)는 바꾸지 않고 옆 표에 (기록 → 볼 수 있는 사람들) 한 줄만 둠.
-- 줄이 있으면 그 기록은 고른 사람 + 기록을 남긴 사람 + 가계부를 만든 사람에게만 보임 → 나중에 초대받아 들어오는 사람에게도 보이지 않음.
-- 정하는 사람: 그 기록을 남긴 사람 · 가계부를 만든 사람. 가려진 사람에게는 서버가 그 기록(보기 · 수정 · 삭제)과 그 기록의 댓글을 내주지 않음.
create table if not exists public.biz_entry_vis (
  entry_id uuid primary key references public.biz_entries(id) on delete cascade,
  users    uuid[] not null default '{}',
  created_by uuid,
  updated_at timestamptz not null default now()
);
alter table public.biz_entry_vis enable row level security;   -- 정책 없음: 직접 읽고 쓰지 못함(아래 함수로만)
revoke all on public.biz_entry_vis from public, anon, authenticated;

create or replace function public._biz_entry_hidden_u(p_entry uuid, p_user uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.biz_entry_vis v join public.biz_entries e on e.id = v.entry_id
                  where v.entry_id = p_entry and not (p_user = any(v.users))
                    and p_user is distinct from e.created_by and p_user is distinct from public.biz_owner_of(e.profile_id))
$function$;
create or replace function public._biz_entry_hidden(p_entry uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select public._biz_entry_hidden_u(p_entry, auth.uid())
$function$;
-- 댓글(ds_rec_notes scope 'biz')은 기록 번호를 글자로 들고 있음
create or replace function public._biz_rec_hidden(p_record text, p_user uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (select 1 from public.biz_entry_vis v join public.biz_entries e on e.id = v.entry_id
                  where v.entry_id::text = p_record and not (p_user = any(v.users))
                    and p_user is distinct from e.created_by and p_user is distinct from public.biz_owner_of(e.profile_id))
$function$;
revoke all on function public._biz_entry_hidden_u(uuid, uuid) from public, anon, authenticated;
revoke all on function public._biz_rec_hidden(text, uuid) from public, anon, authenticated;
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

-- 이 기록의 지금 설정 + 고를 수 있는 구성원(남긴 사람 · 만든 사람만 부름)
create or replace function public.biz_entry_vis_get(p_entry uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); e record; own uuid; us uuid[]; has boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select id, profile_id, created_by into e from public.biz_entries where id = p_entry;
  if e.id is null then raise exception 'NOT_FOUND'; end if;
  own := public.biz_owner_of(e.profile_id);
  if me <> own and me is distinct from e.created_by then raise exception 'NOT_ALLOWED'; end if;
  select users into us from public.biz_entry_vis where entry_id = p_entry; has := found;
  return jsonb_build_object('on', has, 'users', coalesce(to_jsonb(us), '[]'::jsonb),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', coalesce(nullif(m.display_name, ''), '구성원')) order by m.created_at)
      from public.biz_members m where m.profile_id = e.profile_id and m.user_id <> own and m.user_id is distinct from e.created_by and m.user_id <> me), '[]'::jsonb));
end $function$;

-- p_on = false 면 설정 줄을 지움(모두에게 보임). true 면 고른 사람만(빈 목록이면 남긴 사람 · 만든 사람만)
create or replace function public.biz_entry_vis_set(p_entry uuid, p_on boolean, p_users uuid[]) returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); e record; own uuid; ok uuid[];
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select id, profile_id, created_by into e from public.biz_entries where id = p_entry;
  if e.id is null then raise exception 'NOT_FOUND'; end if;
  own := public.biz_owner_of(e.profile_id);
  if me <> own and me is distinct from e.created_by then raise exception 'NOT_ALLOWED'; end if;
  if me <> own and not public.biz_can(e.profile_id, 'entry', 'view') then raise exception 'NOT_ALLOWED'; end if;
  if not coalesce(p_on, false) then delete from public.biz_entry_vis where entry_id = p_entry; return jsonb_build_object('on', false, 'users', '[]'::jsonb); end if;
  select coalesce(array_agg(distinct m.user_id), '{}') into ok from public.biz_members m
   where m.profile_id = e.profile_id and m.user_id = any(coalesce(p_users, '{}'));
  insert into public.biz_entry_vis (entry_id, users, created_by, updated_at) values (p_entry, ok, me, now())
  on conflict (entry_id) do update set users = excluded.users, created_by = excluded.created_by, updated_at = now();
  return jsonb_build_object('on', true, 'users', to_jsonb(ok));
end $function$;

-- 「고른 사람만 보기」가 켜진 기록 번호(목록 표시용) — 내가 남겼거나 내가 만든 가계부의 것만
create or replace function public.biz_entry_vis_mine(p_profile uuid) returns jsonb
language sql stable security definer set search_path to 'public' as $function$
  select coalesce(jsonb_object_agg(v.entry_id::text, cardinality(v.users)), '{}'::jsonb)
    from public.biz_entry_vis v join public.biz_entries e on e.id = v.entry_id
   where e.profile_id = p_profile and (e.created_by = auth.uid() or public.biz_owner_of(e.profile_id) = auth.uid())
$function$;

revoke all on function public.biz_entry_vis_get(uuid) from public, anon;
revoke all on function public.biz_entry_vis_set(uuid, boolean, uuid[]) from public, anon;
revoke all on function public.biz_entry_vis_mine(uuid) from public, anon;
grant execute on function public.biz_entry_vis_get(uuid) to authenticated;
grant execute on function public.biz_entry_vis_set(uuid, boolean, uuid[]) to authenticated;
grant execute on function public.biz_entry_vis_mine(uuid) to authenticated;

-- 가려진 기록의 댓글도 내주지 않음: 댓글 함수 세 개(보기 · 건수 · 쓰기)에 조건 한 줄씩 더함.
-- 지금 서버에 있는 함수 글을 그대로 읽어 그 자리만 바꿈(자리를 못 찾으면 멈추고 전체가 되돌아감).
do $do$
declare d text; n text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'ds_note_list';
  if position('_biz_rec_hidden' in d) = 0 then
    n := replace(d, $a$where n.scope = p_scope and n.record_id = p_record$a$, $b$where n.scope = p_scope and n.record_id = p_record and not (p_scope = 'biz' and public._biz_rec_hidden(n.record_id, auth.uid()))$b$);
    if n = d then raise exception '1271: ds_note_list 에서 바꿀 자리를 찾지 못했습니다'; end if; execute n;
  end if;
  select pg_get_functiondef(p.oid) into d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'ds_note_counts';
  if position('_biz_rec_hidden' in d) = 0 then
    n := replace(d, $a$where n.scope = p_scope and n.owner_id is not distinct from p_owner$a$, $b$where n.scope = p_scope and not (p_scope = 'biz' and public._biz_rec_hidden(n.record_id, auth.uid())) and n.owner_id is not distinct from p_owner$b$);
    if n = d then raise exception '1271: ds_note_counts 에서 바꿀 자리를 찾지 못했습니다'; end if; execute n;
  end if;
  -- 쓰기: 가려진 사람은 쓰지 못하고, 가려진 사람을 부르거나 그 사람에게 알림을 보내지 않음
  select pg_get_functiondef(p.oid) into d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'ds_note_add';
  if position('_biz_rec_hidden' in d) = 0 then
    n := replace(d, $a$if txt = '' or length(txt) > 500 then$a$, $b$if p_scope = 'biz' and public._biz_rec_hidden(p_record, me) then raise exception 'not_allowed'; end if; if txt = '' or length(txt) > 500 then$b$);
    if n = d then raise exception '1271: ds_note_add(1) 에서 바꿀 자리를 찾지 못했습니다'; end if; d := n;
    n := replace(d, $a$x where x.uid = m);$a$, $b$x where x.uid = m) and not (p_scope = 'biz' and public._biz_rec_hidden(p_record, m));$b$);
    if n = d then raise exception '1271: ds_note_add(2) 에서 바꿀 자리를 찾지 못했습니다'; end if; d := n;
    n := replace(d, $a$) z where u is not null and u <> me loop$a$, $b$) z where u is not null and u <> me and not (p_scope = 'biz' and public._biz_rec_hidden(p_record, u)) loop$b$);
    if n = d then raise exception '1271: ds_note_add(3) 에서 바꿀 자리를 찾지 못했습니다'; end if; execute n;
  end if;
end $do$;

commit;
notify pgrst, 'reload schema';
