-- DATASMITH Workout 2-2단계: 실시간 랭킹 · 타이틀 (선택 · 1018 적용 후 실행)
-- 안전장치: 이미 있으면 건너뜀(여러 번 실행 가능) · 기존 표/데이터 삭제 없음 · 되돌리기: 1019-workout-ranking-rollback.sql
-- 순서: 1017 → 1018 → 1019. (1019 를 적용한 뒤에는 1018 을 다시 실행하지 마세요 — 피드 함수의 타이틀 표시가 사라집니다)
-- 랭킹은 커뮤니티를 켠 이용자가 「공개」한 오늘(KST) 운동만 집계합니다. 타이틀은 서버가 기록을 보고 직접 부여하므로 조작할 수 없습니다.

alter table public.wk_community add column if not exists title_key text;

create table if not exists public.wk_titles (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (key ~ '^[a-z0-9_]{2,30}$'),
  earned_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.wk_titles enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='wk_titles' and policyname='wk_titles_own') then
    create policy wk_titles_own on public.wk_titles for select using (user_id = auth.uid());
  end if;
end $$;
revoke all on public.wk_titles from anon, authenticated;
grant select on public.wk_titles to authenticated;

-- 내부용: 오늘(KST) 공개 운동 집계 (직접 호출 불가)
create or replace function public.wk_rank_rows(p_metric text)
returns table(user_id uuid, value numeric, live boolean) language sql stable security definer set search_path = public as $$
  select s.user_id,
         case when p_metric = 'volume'
              then coalesce(sum((select coalesce(sum(t.reps * t.weight_kg), 0) from public.wk_sets t where t.session_id = s.id)), 0)::numeric
              else coalesce(sum(least(coalesce(s.duration_sec, extract(epoch from now() - s.started_at)::int), 14400)), 0)::numeric end as value,
         bool_or(s.ended_at is null) as live
  from public.wk_sessions s
  join public.wk_community c on c.user_id = s.user_id and c.enabled and c.nickname is not null
  where s.is_public and (s.started_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date
  group by s.user_id
  having case when p_metric = 'volume' then sum((select coalesce(sum(t.reps * t.weight_kg), 0) from public.wk_sets t where t.session_id = s.id)) > 0 else true end;
$$;
revoke all on function public.wk_rank_rows(text) from public, anon, authenticated;

create or replace function public.wk_rank_today(p_metric text default 'time')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); m text := case when p_metric = 'volume' then 'volume' else 'time' end;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  return jsonb_build_object('metric', m, 'total', (select count(*) from public.wk_rank_rows(m)),
    'rows', coalesce((select jsonb_agg(x order by x.rank) from (
      select rank() over (order by r.value desc) as rank, c.nickname as nick, c.title_key as ttl, r.value, r.live, (r.user_id = me) as mine
      from public.wk_rank_rows(m) r join public.wk_community c on c.user_id = r.user_id
      order by r.value desc limit 20) x), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', q.rank, 'value', q.value) from (
      select r.user_id, r.value, rank() over (order by r.value desc) as rank from public.wk_rank_rows(m) r) q where q.user_id = me));
end $$;

-- 내 기록을 보고 타이틀을 부여(이미 가진 것은 그대로). 새로 얻은 타이틀 키 목록과 보유 목록을 돌려줍니다.
create or replace function public.wk_titles_sync()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int; vol numeric; best int; cur int; k text; newk text[] := '{}'; ins int; top_v numeric; my_v numeric; cnt int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select count(*) into n from public.wk_sessions where user_id = me and ended_at is not null;
  select coalesce(sum(t.reps * t.weight_kg), 0) into vol from public.wk_sets t join public.wk_sessions s on s.id = t.session_id where s.user_id = me and s.ended_at is not null;
  select coalesce(max(c), 0) into best from (
    select count(*) c from (select d, d - (row_number() over (order by d))::int g from (
      select distinct (started_at at time zone 'Asia/Seoul')::date d from public.wk_sessions where user_id = me and ended_at is not null) z) y group by g) w;
  for k in select unnest(array[
      case when n >= 10 then 'ses10' end, case when n >= 50 then 'ses50' end, case when n >= 100 then 'ses100' end,
      case when vol >= 10000 then 'vol10t' end, case when vol >= 100000 then 'vol100t' end,
      case when best >= 3 then 'streak3' end, case when best >= 7 then 'streak7' end, case when best >= 30 then 'streak30' end]) loop
    if k is not null then insert into public.wk_titles(user_id, key) values (me, k) on conflict do nothing; get diagnostics ins = row_count; if ins > 0 then newk := array_append(newk, k); end if; end if;
  end loop;
  -- 오늘 1등(참여자 2명 이상, 본인 10분 이상 / 볼륨은 1,000kg 이상)
  if public.wk_me_enabled() then
    select count(*), max(value) into cnt, top_v from public.wk_rank_rows('time');
    select value into my_v from public.wk_rank_rows('time') where user_id = me;
    if cnt >= 2 and my_v is not null and my_v >= 600 and my_v >= top_v then
      insert into public.wk_titles(user_id, key) values (me, 'first_rank') on conflict do nothing; get diagnostics ins = row_count; if ins > 0 then newk := array_append(newk, 'first_rank'::text); end if;
    end if;
    select count(*), max(value) into cnt, top_v from public.wk_rank_rows('volume');
    select value into my_v from public.wk_rank_rows('volume') where user_id = me;
    if cnt >= 2 and my_v is not null and my_v >= 1000 and my_v >= top_v then
      insert into public.wk_titles(user_id, key) values (me, 'vol_rank') on conflict do nothing; get diagnostics ins = row_count; if ins > 0 then newk := array_append(newk, 'vol_rank'::text); end if;
    end if;
  end if;
  return jsonb_build_object('new', to_jsonb(newk), 'owned', (select coalesce(jsonb_agg(key order by earned_at), '[]'::jsonb) from public.wk_titles where user_id = me),
    'current', (select title_key from public.wk_community where user_id = me), 'stats', jsonb_build_object('sessions', n, 'volume', vol, 'streak', best));
end $$;

create or replace function public.wk_title_set(p_key text)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_key is not null and not exists (select 1 from public.wk_titles where user_id = me and key = p_key) then raise exception 'TITLE_NOT_OWNED'; end if;
  update public.wk_community set title_key = p_key, updated_at = now() where user_id = me;
  if not found then raise exception 'COMMUNITY_OFF'; end if;
  return p_key;
end $$;

grant execute on function public.wk_rank_today(text), public.wk_titles_sync(), public.wk_title_set(text) to authenticated;

-- 타이틀 표시를 위해 피드·상세 함수를 교체(내용은 1018 과 같고 title 항목만 추가)
create or replace function public.wk_feed(p_limit int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  return coalesce((select jsonb_agg(x order by x.live desc, x.sort_at desc) from (
    select s.id, c.nickname as nick, c.title_key as ttl, e.field as expert, s.sport, s.parts, s.title, s.started_at, s.ended_at, s.duration_sec,
           (s.ended_at is null) as live, coalesce(s.ended_at, s.started_at) as sort_at,
           (select count(*) from public.wk_sets t where t.session_id = s.id) as sets_n,
           (select coalesce(sum(t.reps * t.weight_kg), 0) from public.wk_sets t where t.session_id = s.id) as volume,
           (select count(*) from public.wk_likes l where l.session_id = s.id) as likes,
           exists (select 1 from public.wk_likes l where l.session_id = s.id and l.user_id = me) as liked,
           (select count(*) from public.wk_advice a where a.session_id = s.id) as advice_n,
           (s.user_id = me) as mine
    from public.wk_sessions s
    join public.wk_community c on c.user_id = s.user_id and c.enabled and c.nickname is not null
    left join public.wk_experts e on e.user_id = s.user_id
    where s.is_public and (s.ended_at is not null or s.started_at > now() - interval '6 hours')
    order by (s.ended_at is null) desc, coalesce(s.ended_at, s.started_at) desc
    limit greatest(1, least(coalesce(p_limit, 30), 60))
  ) x), '[]'::jsonb);
end $$;

create or replace function public.wk_feed_detail(p_session uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); s record; owner uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  select * into s from public.wk_sessions where id = p_session and is_public;
  if not found or not exists (select 1 from public.wk_community c where c.user_id = s.user_id and c.enabled) then raise exception 'NOT_FOUND'; end if;
  owner := s.user_id;
  return jsonb_build_object(
    'id', s.id, 'mine', owner = me, 'live', s.ended_at is null,
    'sets', (select coalesce(jsonb_agg(jsonb_build_object('exercise_name', t.exercise_name, 'part', t.part, 'set_no', t.set_no, 'reps', t.reps, 'weight_kg', t.weight_kg) order by t.done_at), '[]'::jsonb) from public.wk_sets t where t.session_id = s.id),
    'advice', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'body', a.body, 'created_at', a.created_at, 'nick', c.nickname, 'ttl', c.title_key, 'expert', e.field,
                 'mine', a.user_id = me, 'can_delete', a.user_id = me or owner = me or public.livera_is_super_admin()) order by a.created_at), '[]'::jsonb)
               from public.wk_advice a left join public.wk_community c on c.user_id = a.user_id left join public.wk_experts e on e.user_id = a.user_id where a.session_id = s.id));
end $$;

grant execute on function public.wk_feed(int), public.wk_feed_detail(uuid) to authenticated;
