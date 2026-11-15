-- ============================================================
-- [1173] 기록 챌린지(7일·14일·30일) — 기간 안에 정한 날만큼 기록하면 크레딧과 칭호 (v3.45.0, 2026-11-16 대표 지시)
--   · 기록한 날은 ds_engage_days(서비스에 기록을 남긴 날)로 셉니다. 챌린지 정의는 _ds_chal_cat() 한 곳.
--   · 보상: 챌린지마다 처음 완주한 한 번만(크레딧 kind 'earn_chal' + 칭호 t_chal_<키>). 크레딧은 이용약관 제7조의2(연속 기록 등 활동 보상)를 따릅니다.
--   · 이용자 데이터를 바꾸거나 지우지 않습니다(새 표 + 함수 + 크레딧 종류 하나 추가). 재실행 안전. 되돌리기: 1173-challenges-rollback.sql
-- ============================================================
-- 칭호 값표에 챌린지 칭호 6개 더하기(1153-titles-catalog.sql 전체 재실행과 결과가 같음)
do $do$ declare j jsonb := public._ds_title_cat() || '{"t_chal_any7":["chal_any7",1,"일주일 도전 완주",2,"도전"],"t_chal_pet7":["chal_pet7",1,"이레 돌봄 완주",2,"도전"],"t_chal_workout14":["chal_workout14",1,"두 주 단련 완주",2,"도전"],"t_chal_asset30":["chal_asset30",1,"한 달 장부 완주",4,"도전"],"t_chal_business30":["chal_business30",1,"한 달 장사 일지 완주",4,"도전"],"t_chal_any30":["chal_any30",1,"한 달 도전 완주",4,"도전"]}'::jsonb; begin
  execute format('create or replace function public._ds_title_cat() returns jsonb language sql immutable set search_path = public, pg_temp as %L', 'select ' || quote_literal(j::text) || '::jsonb');
end $do$;
revoke all on function public._ds_title_cat() from public, anon, authenticated;

create or replace function public._ds_chal_cat() returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  select '{
    "any7":     {"svc":"any","w":7,"r":7,"cr":300,"n":"7일 연속 기록","t":"일주일 도전 완주"},
    "pet7":     {"svc":"pet","w":7,"r":7,"cr":300,"n":"반려동물 7일 연속 기록","t":"이레 돌봄 완주"},
    "workout14":{"svc":"workout","w":14,"r":6,"cr":500,"n":"2주 동안 운동 기록 6번","t":"두 주 단련 완주"},
    "asset30":  {"svc":"asset","w":30,"r":30,"cr":1500,"n":"한 달 가계부 빠짐없이","t":"한 달 장부 완주"},
    "business30":{"svc":"business","w":30,"r":25,"cr":1500,"n":"한 달 동안 매출 기록 25일","t":"한 달 장사 일지 완주"},
    "any30":    {"svc":"any","w":30,"r":30,"cr":1500,"n":"30일 연속 기록","t":"한 달 도전 완주"}
  }'::jsonb
$$;
revoke all on function public._ds_chal_cat() from public, anon, authenticated;

create table if not exists public.ds_chal (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  started_on date not null,
  status text not null default 'on' check (status in ('on', 'done', 'missed', 'quit')),
  done_on date,
  rewarded boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, key, started_on)
);
alter table public.ds_chal enable row level security;
drop policy if exists ds_chal_own on public.ds_chal;
create policy ds_chal_own on public.ds_chal for select to authenticated using (user_id = auth.uid());
revoke all on public.ds_chal from anon, authenticated;
grant select on public.ds_chal to authenticated;

-- 크레딧 종류에 'earn_chal' 더하기(지금 있는 종류 목록은 그대로 두고 하나만 더함)
do $k$ declare d text; ks text[]; begin
  select pg_get_constraintdef(oid) into d from pg_constraint where conname = 'ds_credit_ledger_kind_check';
  if d is null or position('earn_chal' in d) > 0 then return; end if;
  select array_agg(m[1]) into ks from regexp_matches(d, '''([a-z_]+)''', 'g') m;
  ks := array_append(ks, 'earn_chal'::text);
  execute 'alter table public.ds_credit_ledger drop constraint ds_credit_ledger_kind_check';
  execute format('alter table public.ds_credit_ledger add constraint ds_credit_ledger_kind_check check (kind = any (%L::text[]))', ks);
end $k$;

/* 진행 계산 + 끝난 것 정리(완주면 보상, 못 채우게 되면 missed). 목록을 돌려줍니다 */
create or replace function public.ds_chal_list() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); c jsonb := public._ds_chal_cat(); today date := (now() at time zone 'Asia/Seoul')::date;
  r record; d jsonb; n int; endd date; out jsonb := '[]'::jsonb; won jsonb := '[]'::jsonb; ever boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform pg_advisory_xact_lock(hashtext('ds_chal:' || me::text));
  for r in select * from public.ds_chal where user_id = me and status = 'on' loop
    d := c -> r.key; if d is null then continue; end if;
    endd := r.started_on + (d->>'w')::int - 1;
    select count(distinct day) into n from public.ds_engage_days where user_id = me and (d->>'svc' = 'any' or service = d->>'svc') and day between r.started_on and least(endd, today);
    if n >= (d->>'r')::int then
      ever := exists (select 1 from public.ds_chal where user_id = me and key = r.key and rewarded);
      update public.ds_chal set status = 'done', done_on = today, rewarded = not ever where user_id = me and key = r.key and started_on = r.started_on;
      if not ever then
        insert into public.ds_credit_ledger(user_id, amount, kind, note, created_by) values (me, (d->>'cr')::int, 'earn_chal', '기록 챌린지 ' || r.key, me);
        if to_regclass('public.ds_titles_owned') is not null then insert into public.ds_titles_owned(user_id, k) values (me, 't_chal_' || r.key) on conflict do nothing; end if;
        won := won || jsonb_build_object('key', r.key, 'n', d->>'n', 'cr', (d->>'cr')::int, 't', d->>'t');
        perform public._ds_ws_notify(me, 'ws.chal', '챌린지를 완주했습니다', (d->>'n') || ' · 칭호 「' || (d->>'t') || '」', 'os:ws.chal:' || me || ':' || r.key);
      end if;
    elsif today > endd or n + (endd - today) + (case when exists (select 1 from public.ds_engage_days where user_id = me and (d->>'svc' = 'any' or service = d->>'svc') and day = today) then 0 else 1 end) < (d->>'r')::int then
      update public.ds_chal set status = 'missed' where user_id = me and key = r.key and started_on = r.started_on;
    end if;
  end loop;
  for r in select key, value from jsonb_each(c) loop
    declare a record; begin
      select * into a from public.ds_chal where user_id = me and key = r.key order by started_on desc limit 1;
      n := 0;
      if a.key is not null then
        select count(distinct day) into n from public.ds_engage_days where user_id = me and (r.value->>'svc' = 'any' or service = r.value->>'svc') and day between a.started_on and least(a.started_on + (r.value->>'w')::int - 1, today);
      end if;
      out := out || jsonb_build_object('key', r.key, 'svc', r.value->>'svc', 'w', (r.value->>'w')::int, 'r', (r.value->>'r')::int, 'n', r.value->>'n', 't', r.value->>'t',
        'status', a.status, 'started_on', a.started_on, 'done_on', a.done_on, 'days', n,
        'ends_on', case when a.key is null then null else a.started_on + (r.value->>'w')::int - 1 end,
        'ever', exists (select 1 from public.ds_chal x where x.user_id = me and x.key = r.key and x.rewarded));
    end;
  end loop;
  return jsonb_build_object('list', out, 'won', won, 'today', today);
end $$;
revoke all on function public.ds_chal_list() from public, anon;
grant execute on function public.ds_chal_list() to authenticated;

/* 도전하기 / 그만두기 */
create or replace function public.ds_chal_join(p_key text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public._ds_chal_cat() -> p_key is null then return jsonb_build_object('ok', false, 'why', 'key'); end if;
  if exists (select 1 from public.ds_chal where user_id = me and key = p_key and status = 'on') then return jsonb_build_object('ok', false, 'why', 'on'); end if;
  if (select count(*) from public.ds_chal where user_id = me and status = 'on') >= 3 then return jsonb_build_object('ok', false, 'why', 'max'); end if;
  insert into public.ds_chal(user_id, key, started_on) values (me, p_key, today) on conflict (user_id, key, started_on) do update set status = 'on', done_on = null;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ds_chal_join(text) from public, anon;
grant execute on function public.ds_chal_join(text) to authenticated;

create or replace function public.ds_chal_quit(p_key text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  update public.ds_chal set status = 'quit' where user_id = me and key = p_key and status = 'on';
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ds_chal_quit(text) from public, anon;
grant execute on function public.ds_chal_quit(text) to authenticated;
