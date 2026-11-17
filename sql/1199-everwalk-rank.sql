-- 1199 Tailstar by Everwalk 「오래 달리기」 순위표 (2026-11-17 대표 지시)
-- 올라가는 것: 아이 이름(10자까지 · 연락처 모양은 가림) · 동물 종류 · 가장 멀리 달린 거리(m). 이용자가 「올리기」를 고른 뒤에만 올라가고, 언제든 내릴 수 있음.
-- 계정 · 이메일은 순위표에 보이지 않음. 계정을 지우면 함께 사라짐. 다른 표 · 이용자 기록은 바꾸지 않습니다. 재실행 안전. 되돌리기: sql/1199-everwalk-rank-rollback.sql
begin;
create table if not exists public.everwalk_rank (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 10),
  kind text not null default '' check (char_length(kind) <= 20),
  score integer not null check (score between 1 and 200000),
  updated_at timestamptz not null default now());
alter table public.everwalk_rank enable row level security;
revoke all on public.everwalk_rank from anon, authenticated;   -- 표는 직접 읽고 쓰지 못함 — 아래 함수로만
create index if not exists everwalk_rank_score on public.everwalk_rank (score desc, updated_at);

create or replace function public.everwalk_rank_submit(p_score integer, p_name text, p_kind text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); nm text;
begin
  if uid is null then return jsonb_build_object('ok', false); end if;
  if p_score is null or p_score < 1 or p_score > 200000 then return jsonb_build_object('ok', false); end if;
  nm := left(btrim(regexp_replace(coalesce(public.datasmith_scrub(p_name, 10), ''), '[<>&"'']', '', 'g')), 10);
  insert into public.everwalk_rank (user_id, name, kind, score) values (uid, nm, left(coalesce(p_kind, ''), 20), p_score)
  on conflict (user_id) do update set name = excluded.name, kind = excluded.kind, score = greatest(public.everwalk_rank.score, excluded.score),
    updated_at = case when excluded.score > public.everwalk_rank.score then now() else public.everwalk_rank.updated_at end;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.everwalk_rank_remove()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then return jsonb_build_object('ok', false); end if;
  delete from public.everwalk_rank where user_id = auth.uid();   -- 본인이 올린 순위표 한 줄만 내림(게임 진행 기록은 그대로)
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.everwalk_rank_top()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with t as (select user_id, name, kind, score, row_number() over (order by score desc, updated_at) as r from public.everwalk_rank)
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object('r', r, 'n', name, 'k', kind, 's', score, 'me', user_id = auth.uid()) order by r) from t where r <= 50), '[]'::jsonb),
    'me', (select r from t where user_id = auth.uid()));
$$;
revoke all on function public.everwalk_rank_submit(integer, text, text), public.everwalk_rank_remove(), public.everwalk_rank_top() from public, anon;
grant execute on function public.everwalk_rank_submit(integer, text, text), public.everwalk_rank_remove() to authenticated;
grant execute on function public.everwalk_rank_top() to anon, authenticated;
commit;
notify pgrst, 'reload schema';
select '1199 ok' as ok;
