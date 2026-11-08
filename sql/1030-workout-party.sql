-- ============================================================
-- [1030] DATASMITH Workout 함께 운동(파티) — 연결된 사용자끼리 운동 현황을 거의 실시간으로 공유 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)  /  선행: 1017(Workout 저장소) · 1025(계정 연결) · 1027
--   변경 내용
--   · 새 표 3개: wk_parties(파티) · wk_party_members(참여자·내 현재 운동 상태) · wk_party_cheers(응원)
--     표는 앱에서 직접 읽거나 쓸 수 없고, 아래 함수로만 접근합니다(본인이 참여한 파티만).
--   · 파티는 「내 계정 > 함께 쓰기」에서 서로 Workout 공유를 켠 연결 사용자끼리만 초대할 수 있습니다.
--   · 공유되는 것: 표시 이름, 지금 하는 종목·세트·경과 시간(상태 한 줄). 이메일·몸 기록·식단은 공유되지 않습니다.
--   · 공유를 끄거나 연결을 끊으면 해당 사용자와 같이 있던 파티에서 자동으로 나가집니다.
--   · 파티는 12시간이 지나면 종료로 취급하고, 7일이 지난 파티 기록은 새 파티를 만들 때 정리합니다.
--   · 롤백: 1030-workout-party-rollback.sql (새 표·함수만 삭제)
-- ============================================================
create table if not exists public.wk_parties (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '함께 운동' check (char_length(title) between 1 and 30),
  sport text not null default '' check (char_length(sport) <= 20),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create table if not exists public.wk_party_members (
  party_id uuid not null references public.wk_parties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited','joined','left')),
  state jsonb not null default '{}'::jsonb,
  state_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (party_id, user_id)
);
create index if not exists wk_party_members_user_idx on public.wk_party_members(user_id, status);
create table if not exists public.wk_party_cheers (
  id bigserial primary key,
  party_id uuid not null references public.wk_parties(id) on delete cascade,
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists wk_party_cheers_idx on public.wk_party_cheers(party_id, to_id);
alter table public.wk_parties enable row level security;
alter table public.wk_party_members enable row level security;
alter table public.wk_party_cheers enable row level security;
revoke all on public.wk_parties, public.wk_party_members, public.wk_party_cheers from anon, authenticated, public;

-- 두 사람이 서로 Workout 공유를 켰는지
create or replace function public._wk_mutual(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.ds_links l
     where l.status = 'accepted' and l.user_a = least(p_a, p_b) and l.user_b = greatest(p_a, p_b)
       and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = p_a and s.service_key = 'workout' and s.enabled)
       and exists (select 1 from public.ds_link_shares s where s.link_id = l.id and s.owner_id = p_b and s.service_key = 'workout' and s.enabled))
$$;
revoke all on function public._wk_mutual(uuid, uuid) from public, anon, authenticated;

create or replace function public._wk_party_live(p_party uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.wk_parties where id = p_party and ended_at is null and created_at > now() - interval '12 hours')
$$;
revoke all on function public._wk_party_live(uuid) from public, anon, authenticated;

create or replace function public.wk_party_create(p_title text, p_sport text, p_invitees uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pid uuid; u uuid; inv uuid[]; ttl text := left(trim(coalesce(p_title, '')), 30); who text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if ttl = '' then ttl := '함께 운동'; end if;
  select coalesce(array_agg(distinct x), '{}') into inv from unnest(coalesce(p_invitees, '{}')) x where x <> me;
  if coalesce(array_length(inv, 1), 0) < 1 then raise exception 'NO_INVITEE'; end if;
  if array_length(inv, 1) > 7 then raise exception 'TOO_MANY'; end if;
  if (select count(*) from public.wk_parties where host_id = me and ended_at is null and created_at > now() - interval '12 hours') >= 3 then raise exception 'TOO_MANY_PARTIES'; end if;
  foreach u in array inv loop
    if not public._wk_mutual(me, u) then raise exception 'NOT_LINKED'; end if;
  end loop;
  delete from public.wk_parties where created_at < now() - interval '7 days';
  insert into public.wk_parties(host_id, title, sport) values (me, ttl, left(coalesce(p_sport, ''), 20)) returning id into pid;
  insert into public.wk_party_members(party_id, user_id, status) values (pid, me, 'joined');
  who := public._ds_disp(me);
  foreach u in array inv loop
    insert into public.wk_party_members(party_id, user_id, status) values (pid, u, 'invited');
    insert into public.livera_notifications(user_id, svc, title, body, href, important)
    values (u, 'workout', '함께 운동 초대가 왔어요', who || '님이 「' || ttl || '」에 초대했습니다. Workout 에서 참여할 수 있어요.', '/datasmith-workout/', true);
  end loop;
  return pid;
end $$;

create or replace function public.wk_party_respond(p_party uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); h uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public._wk_party_live(p_party) then raise exception 'PARTY_ENDED'; end if;
  select host_id into h from public.wk_parties where id = p_party;
  if p_accept and not public._wk_mutual(me, h) then raise exception 'NOT_LINKED'; end if;
  update public.wk_party_members set status = case when p_accept then 'joined' else 'left' end
   where party_id = p_party and user_id = me and status = 'invited';
end $$;

create or replace function public.wk_party_leave(p_party uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  update public.wk_party_members set status = 'left', state = '{}'::jsonb where party_id = p_party and user_id = me;
  update public.wk_parties set ended_at = now() where id = p_party and host_id = me and ended_at is null;
end $$;

create or replace function public.wk_party_end(p_party uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.wk_parties set ended_at = now() where id = p_party and host_id = auth.uid() and ended_at is null;
end $$;

-- 내 현재 운동 상태(요약 한 줄)만 올립니다. 허용 항목 외는 버립니다.
create or replace function public.wk_party_update(p_party uuid, p_state jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); s jsonb := '{}'::jsonb; v text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_state is null or length(p_state::text) > 800 then raise exception 'INVALID_STATE'; end if;
  if not public._wk_party_live(p_party) then return; end if;
  if (p_state->>'on') = 'true' then s := s || '{"on":true}'::jsonb; else s := s || '{"on":false}'::jsonb; end if;
  v := left(coalesce(p_state->>'sport', ''), 20); if v <> '' then s := s || jsonb_build_object('sport', v); end if;
  v := left(coalesce(p_state->>'ex', ''), 30); if v <> '' then s := s || jsonb_build_object('ex', v); end if;
  foreach v in array array['setNo','setTotal','sec','doneSets'] loop
    if (p_state->>v) ~ '^[0-9]{1,6}$' then s := s || jsonb_build_object(v, (p_state->>v)::int); end if;
  end loop;
  update public.wk_party_members set state = s, state_at = now()
   where party_id = p_party and user_id = me and status = 'joined';
end $$;

create or replace function public.wk_party_get(p_party uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.wk_parties%rowtype; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.wk_party_members where party_id = p_party and user_id = me and status in ('invited','joined')) then raise exception 'NOT_MEMBER'; end if;
  select * into p from public.wk_parties where id = p_party;
  select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', m.user_id, 'name', public._ds_disp(m.user_id), 'status', m.status,
      'is_host', m.user_id = p.host_id, 'is_me', m.user_id = me,
      'state', case when m.status = 'joined' then m.state else '{}'::jsonb end, 'state_at', m.state_at,
      'cheers', (select count(*) from public.wk_party_cheers c where c.party_id = m.party_id and c.to_id = m.user_id)
    ) order by (m.user_id = p.host_id) desc, m.created_at), '[]'::jsonb) into r
    from public.wk_party_members m where m.party_id = p_party and m.status in ('invited','joined');
  return jsonb_build_object('id', p.id, 'title', p.title, 'sport', p.sport, 'created_at', p.created_at,
    'live', public._wk_party_live(p.id), 'host_id', p.host_id, 'members', r);
end $$;

create or replace function public.wk_party_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'title', p.title, 'sport', p.sport, 'created_at', p.created_at, 'status', m.status,
      'host_name', public._ds_disp(p.host_id), 'is_host', p.host_id = me,
      'joined', (select count(*) from public.wk_party_members x where x.party_id = p.id and x.status = 'joined')
    ) order by p.created_at desc)
    from public.wk_party_members m join public.wk_parties p on p.id = m.party_id
   where m.user_id = me and m.status in ('invited','joined') and public._wk_party_live(p.id)), '[]'::jsonb);
end $$;

create or replace function public.wk_party_cheer(p_party uuid, p_to uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_to = me or not public._wk_party_live(p_party) then return; end if;
  if (select count(*) from public.wk_party_members where party_id = p_party and user_id in (me, p_to) and status = 'joined') < 2 then raise exception 'NOT_MEMBER'; end if;
  if exists (select 1 from public.wk_party_cheers where party_id = p_party and from_id = me and to_id = p_to and at > now() - interval '5 seconds') then return; end if;
  if (select count(*) from public.wk_party_cheers where party_id = p_party and from_id = me and at > now() - interval '1 hour') >= 200 then return; end if;
  insert into public.wk_party_cheers(party_id, from_id, to_id) values (p_party, me, p_to);
end $$;

-- 공유를 끄거나 연결을 끊으면 같은 파티에서 서로 나가게 함
create or replace function public._wk_break(p_a uuid, p_b uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- 파티는 「주최자 ↔ 참여자」 연결을 기준으로 하므로, 그 둘 사이가 끊기면 참여자가 나가집니다.
  update public.wk_party_members m set status = 'left', state = '{}'::jsonb
    from public.wk_parties p
   where p.id = m.party_id and p.ended_at is null and m.status in ('invited','joined')
     and ((p.host_id = p_a and m.user_id = p_b) or (p.host_id = p_b and m.user_id = p_a));
end $$;
revoke all on function public._wk_break(uuid, uuid) from public, anon, authenticated;

create or replace function public._wk_trg_share() returns trigger
language plpgsql security definer set search_path = public as $$
declare l public.ds_links%rowtype;
begin
  if new.service_key = 'workout' and not new.enabled then
    select * into l from public.ds_links where id = new.link_id;
    if found then perform public._wk_break(l.user_a, l.user_b); end if;
  end if;
  return new;
end $$;
revoke all on function public._wk_trg_share() from public, anon, authenticated;
drop trigger if exists wk_share_break on public.ds_link_shares;
create trigger wk_share_break after update of enabled on public.ds_link_shares for each row execute function public._wk_trg_share();

create or replace function public._wk_trg_link_del() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public._wk_break(old.user_a, old.user_b);
  return old;
end $$;
revoke all on function public._wk_trg_link_del() from public, anon, authenticated;
drop trigger if exists wk_link_del_break on public.ds_links;
create trigger wk_link_del_break before delete on public.ds_links for each row execute function public._wk_trg_link_del();

revoke all on function public.wk_party_create(text, text, uuid[]) from public, anon;
revoke all on function public.wk_party_respond(uuid, boolean) from public, anon;
revoke all on function public.wk_party_leave(uuid) from public, anon;
revoke all on function public.wk_party_end(uuid) from public, anon;
revoke all on function public.wk_party_update(uuid, jsonb) from public, anon;
revoke all on function public.wk_party_get(uuid) from public, anon;
revoke all on function public.wk_party_list() from public, anon;
revoke all on function public.wk_party_cheer(uuid, uuid) from public, anon;
grant execute on function public.wk_party_create(text, text, uuid[]) to authenticated;
grant execute on function public.wk_party_respond(uuid, boolean) to authenticated;
grant execute on function public.wk_party_leave(uuid) to authenticated;
grant execute on function public.wk_party_end(uuid) to authenticated;
grant execute on function public.wk_party_update(uuid, jsonb) to authenticated;
grant execute on function public.wk_party_get(uuid) to authenticated;
grant execute on function public.wk_party_list() to authenticated;
grant execute on function public.wk_party_cheer(uuid, uuid) to authenticated;
notify pgrst, 'reload schema';
