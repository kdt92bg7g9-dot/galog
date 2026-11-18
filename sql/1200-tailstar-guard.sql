-- 1200 Tailstar by Everwalk: 하루 선물 · 별 돌림판 · 오래 달리기 별을 서버가 「오늘 받았는지」 확인 + 순위표 기록 검사 (2026-11-18 대표 지시 「1,2,3 ㄱㄱ」)
-- 왜: 게임이 기기 안에서만 계산돼서, 기기 날짜를 바꾸거나 저장값을 고치면 선물 · 돌림판을 되풀이해 받고 순위표에 꾸민 기록을 올릴 수 있었음.
-- 무엇을 저장: ① 로그인한 계정이 그날 받은 것(종류 · 날짜 · 별 수) — 7일 지나면 다음에 받을 때 지움 ② 오래 달리기를 시작한 시각과 서버가 확인한 최고 거리.
-- 순위표: 달리기를 시작한 시각부터 흐른 시간으로 갈 수 있는 거리(초당 30 m + 50 m)를 넘는 기록은 받지 않고, 순위표에는 서버가 확인한 거리까지만 올림.
-- 이미 올라가 있는 순위표 기록 · 게임 진행 기록 · 다른 표는 바꾸지 않습니다. 계정을 지우면 함께 사라짐. 재실행 안전. 되돌리기: sql/1200-tailstar-guard-rollback.sql
begin;
create table if not exists public.everwalk_ts_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('gift', 'wheel', 'endless')),
  day date not null,
  amount integer not null default 0 check (amount between 0 and 1000),
  created_at timestamptz not null default now(),
  primary key (user_id, kind, day));
create table if not exists public.everwalk_ts_guard (
  user_id uuid primary key references auth.users(id) on delete cascade,
  run_at timestamptz,
  best integer not null default 0 check (best between 0 and 15000),
  updated_at timestamptz not null default now());
alter table public.everwalk_ts_daily enable row level security;
alter table public.everwalk_ts_guard enable row level security;
revoke all on public.everwalk_ts_daily, public.everwalk_ts_guard from anon, authenticated;   -- 표는 직접 읽고 쓰지 못함 — 아래 함수로만

-- 서버 시각(밀리초). 기기 시계 대신 이것으로 「오늘」을 셈. 아무 정보도 받지 않고 저장하지 않음.
create or replace function public.everwalk_now()
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select (extract(epoch from now()) * 1000)::bigint;
$$;

-- 하루 한 번 받기. 얼마를 받는지는 서버가 정함(오래 달리기만 그 판에서 주운 별 수를 받되 150까지).
create or replace function public.everwalk_ts_claim(p_kind text, p_n integer default 0)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); d date := (now() at time zone 'Asia/Seoul')::date; amt integer := 0; bag integer := 0; item text := null; r double precision := random(); got integer;
begin
  if uid is null or p_kind is null or p_kind not in ('gift', 'wheel', 'endless') then return jsonb_build_object('ok', false); end if;
  if p_kind = 'gift' then
    amt := 30 + floor(random() * 31)::integer; if random() < .25 then bag := 100; end if;
    item := case when r < .4 then 'magnet' when r < .75 then 'shield' else 'dash' end;
  elsif p_kind = 'wheel' then
    amt := case when r < .30 then 50 when r < .60 then 100 when r < .80 then 150 when r < .93 then 200 else 250 end;
  else
    amt := least(150, greatest(0, coalesce(p_n, 0)));
  end if;
  insert into public.everwalk_ts_daily (user_id, kind, day, amount) values (uid, p_kind, d, amt + bag) on conflict do nothing;
  get diagnostics got = row_count;
  delete from public.everwalk_ts_daily where user_id = uid and day < d - 7;   -- 본인의 지난 확인 기록만 정리
  if got = 0 then return jsonb_build_object('ok', true, 'already', true); end if;
  return jsonb_build_object('ok', true, 'already', false, 'stars', amt, 'bag', bag, 'item', item);
end $$;

-- 오래 달리기 시작 · 끝. 끝날 때 흐른 시간으로 갈 수 있는 거리인지 봄.
create or replace function public.everwalk_run_start()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then return jsonb_build_object('ok', false); end if;
  insert into public.everwalk_ts_guard (user_id, run_at) values (auth.uid(), now())
  on conflict (user_id) do update set run_at = now(), updated_at = now();
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.everwalk_run_end(p_score integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); g public.everwalk_ts_guard%rowtype; lim integer;
begin
  if uid is null then return jsonb_build_object('ok', false); end if;
  select * into g from public.everwalk_ts_guard where user_id = uid;
  if not found or g.run_at is null then return jsonb_build_object('ok', false, 'why', 'norun'); end if;
  lim := least(15000, floor(extract(epoch from (now() - g.run_at)) * 30)::integer + 50);
  update public.everwalk_ts_guard set run_at = null, updated_at = now(),
    best = case when p_score between 1 and lim then greatest(best, p_score) else best end where user_id = uid;
  if p_score is null or p_score < 1 or p_score > lim then return jsonb_build_object('ok', false, 'why', 'range', 'best', g.best); end if;
  return jsonb_build_object('ok', true, 'best', greatest(g.best, p_score));
end $$;

-- 순위표 올리기: 서버가 확인한 거리까지만(확인된 달리기가 없으면 올리지 않음). 이미 올라간 기록은 그대로.
create or replace function public.everwalk_rank_submit(p_score integer, p_name text, p_kind text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); nm text; ok_best integer; sc integer;
begin
  if uid is null then return jsonb_build_object('ok', false); end if;
  if p_score is null or p_score < 1 or p_score > 200000 then return jsonb_build_object('ok', false); end if;
  select best into ok_best from public.everwalk_ts_guard where user_id = uid;
  if ok_best is null or ok_best < 1 then return jsonb_build_object('ok', false, 'why', 'norun'); end if;
  sc := least(p_score, ok_best);
  nm := left(btrim(regexp_replace(coalesce(public.datasmith_scrub(p_name, 10), ''), '[<>&"'']', '', 'g')), 10);
  insert into public.everwalk_rank (user_id, name, kind, score) values (uid, nm, left(coalesce(p_kind, ''), 20), sc)
  on conflict (user_id) do update set name = excluded.name, kind = excluded.kind, score = greatest(public.everwalk_rank.score, excluded.score),
    updated_at = case when excluded.score > public.everwalk_rank.score then now() else public.everwalk_rank.updated_at end;
  return jsonb_build_object('ok', true, 'score', sc);
end $$;

revoke all on function public.everwalk_now(), public.everwalk_ts_claim(text, integer), public.everwalk_run_start(), public.everwalk_run_end(integer), public.everwalk_rank_submit(integer, text, text) from public, anon;
grant execute on function public.everwalk_now() to anon, authenticated;
grant execute on function public.everwalk_ts_claim(text, integer), public.everwalk_run_start(), public.everwalk_run_end(integer), public.everwalk_rank_submit(integer, text, text) to authenticated;
commit;
notify pgrst, 'reload schema';
select '1200 ok' as ok;
