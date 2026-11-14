-- ============================================================
-- [1151] 기록 보상 — 서비스마다 기록 10개마다 크레딧 + 여러 서비스를 함께 쓰면 보너스  (v3.20.0, 2026-11-14 대표 지시, 재실행 안전)
--   · 세는 것: 각 서비스에서 기록을 저장한 횟수만(서비스 이름·날짜·횟수). 기록 내용은 읽거나 저장하지 않습니다.
--   · 한 서비스 기록 10개마다 +10(설정값), 하루에 서로 다른 서비스 3곳에 기록하면 +5(하루 1번),
--     기록 10개를 넘긴 서비스가 3곳이 되면 +20, 6곳 모두면 +50(각 1인 1회).
--   · 부정 방지: 같은 서비스는 20초에 1번만 세고, 하루 20번까지만 셉니다. 보상은 한 번 받은 단계는 다시 주지 않습니다(지웠다 다시 써도 그대로).
--   · 값은 ds_credit_settings.rec(jsonb) 에서 최고관리자가 바꿀 수 있습니다(크레딧 관리 화면). 크레딧 전체가 꺼져 있으면 세기만 하고 주지 않습니다.
--   · 이용자 데이터를 바꾸거나 지우지 않습니다(표·칸·함수 추가만). 되돌리기: sql/1151-record-rewards-rollback.sql
-- ============================================================
create table if not exists public.ds_rec_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  svc text not null check (svc in ('asset','pet','cv','workout','envelope','business')),
  total integer not null default 0,
  paid integer not null default 0,           -- 보상을 준 단계 수(10개 단위)
  day date,
  day_n integer not null default 0,
  last_at timestamptz,
  primary key (user_id, svc)
);
create table if not exists public.ds_rec_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  svcs text[] not null default '{}',
  combo boolean not null default false,
  primary key (user_id, day)
);
alter table public.ds_rec_progress enable row level security;
alter table public.ds_rec_days enable row level security;
revoke all on public.ds_rec_progress, public.ds_rec_days from anon, authenticated;

alter table public.ds_credit_settings add column if not exists rec jsonb not null default '{"on":true,"step":10,"reward":10,"daily":20,"gap":20,"combo_n":3,"combo":5,"b3":20,"b6":50}'::jsonb;

alter table public.ds_credit_ledger drop constraint if exists ds_credit_ledger_kind_check;
alter table public.ds_credit_ledger add constraint ds_credit_ledger_kind_check check (kind in ('earn_streak','admin_grant','admin_revoke','admin_adjust','spend_cv_mail','spend_ws','spend_ws_gift','earn_record','earn_combo','earn_breadth'));
create unique index if not exists ds_credit_ledger_breadth_once on public.ds_credit_ledger (user_id, note) where kind = 'earn_breadth';

create or replace function public._ds_rec_name(p text) returns text language sql immutable as $$
  select case p when 'asset' then '가계부' when 'pet' then '반려동물' when 'cv' then '이력서' when 'workout' then '운동' when 'envelope' then '경조사' when 'business' then '매출·손익' else p end
$$;

/* 현재 상태(홈 「기록 보상」 창·서비스 안내용) */
create or replace function public.ds_rec_state() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); s public.ds_credit_settings; r jsonb; td date := (now() at time zone 'Asia/Seoul')::date; svcs jsonb; tdx text[];
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into s from public.ds_credit_settings where id = 1; r := coalesce(s.rec, '{}'::jsonb);
  select coalesce(jsonb_object_agg(k, jsonb_build_object('total', coalesce(p.total, 0), 'today', case when p.day = td then p.day_n else 0 end)), '{}'::jsonb) into svcs
    from unnest(array['asset','pet','cv','workout','envelope','business']) k left join public.ds_rec_progress p on p.user_id = me and p.svc = k;
  select d.svcs into tdx from public.ds_rec_days d where d.user_id = me and d.day = td;
  return jsonb_build_object('on', coalesce(s.enabled, false) and coalesce((r->>'on')::boolean, true), 'rules', r, 'svc', svcs, 'today', to_jsonb(coalesce(tdx, '{}'::text[])),
    'combo', coalesce((select combo from public.ds_rec_days where user_id = me and day = td), false),
    'breadth', (select count(*) from public.ds_rec_progress where user_id = me and total >= coalesce((r->>'step')::int, 10)),
    'b3', exists (select 1 from public.ds_credit_ledger where user_id = me and kind = 'earn_breadth' and note like '%3곳%'),
    'b6', exists (select 1 from public.ds_credit_ledger where user_id = me and kind = 'earn_breadth' and note like '%6곳%'),
    'balance', public.ds_credit_bal(me));
end $$;

/* 기록 하나 저장 → 세고, 단계에 닿으면 크레딧 */
create or replace function public.ds_rec_add(p_service text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); s public.ds_credit_settings; r jsonb; p public.ds_rec_progress; td date := (now() at time zone 'Asia/Seoul')::date;
  step int; rew int; dmax int; gap int; cn int; cr int; b3 int; b6 int; give boolean; exp timestamptz; earned jsonb := '[]'::jsonb; dd text[]; nb int; cmb boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_service not in ('asset','pet','cv','workout','envelope','business') then return jsonb_build_object('ok', false, 'why', 'svc'); end if;
  select * into s from public.ds_credit_settings where id = 1; r := coalesce(s.rec, '{}'::jsonb);
  step := greatest(1, coalesce((r->>'step')::int, 10)); rew := greatest(0, coalesce((r->>'reward')::int, 10)); dmax := greatest(1, coalesce((r->>'daily')::int, 20)); gap := greatest(0, coalesce((r->>'gap')::int, 20));
  cn := greatest(2, coalesce((r->>'combo_n')::int, 3)); cr := greatest(0, coalesce((r->>'combo')::int, 5)); b3 := greatest(0, coalesce((r->>'b3')::int, 20)); b6 := greatest(0, coalesce((r->>'b6')::int, 50));
  give := coalesce(s.enabled, false) and coalesce((r->>'on')::boolean, true);
  exp := case when s.expire_days is null then null else now() + make_interval(days => s.expire_days) end;
  insert into public.ds_rec_progress(user_id, svc) values (me, p_service) on conflict do nothing;
  select * into p from public.ds_rec_progress where user_id = me and svc = p_service for update;
  if p.day is distinct from td then p.day := td; p.day_n := 0; end if;
  if p.last_at is not null and p.last_at > now() - make_interval(secs => gap) then return jsonb_build_object('ok', true, 'counted', false, 'why', 'gap', 'total', p.total, 'step', step); end if;
  if p.day_n >= dmax then return jsonb_build_object('ok', true, 'counted', false, 'why', 'daily', 'total', p.total, 'step', step); end if;
  p.total := p.total + 1; p.day_n := p.day_n + 1;
  /* 서비스별 10개 단계 */
  if give and rew > 0 and p.total / step > p.paid then
    insert into public.ds_credit_ledger(user_id, amount, kind, note, expires_at) values (me, rew, 'earn_record', public._ds_rec_name(p_service) || ' 기록 ' || (p.total / step) * step || '개', exp);
    earned := earned || jsonb_build_object('amount', rew, 'why', public._ds_rec_name(p_service) || ' 기록 ' || (p.total / step) * step || '개');
  end if;
  if give then p.paid := greatest(p.paid, p.total / step); end if;
  update public.ds_rec_progress set total = p.total, paid = p.paid, day = p.day, day_n = p.day_n, last_at = now() where user_id = me and svc = p_service;
  /* 오늘 함께 기록한 서비스 */
  insert into public.ds_rec_days(user_id, day, svcs) values (me, td, array[p_service])
  on conflict (user_id, day) do update set svcs = case when p_service = any(public.ds_rec_days.svcs) then public.ds_rec_days.svcs else public.ds_rec_days.svcs || p_service end
  returning svcs, combo into dd, cmb;
  if give and cr > 0 and not cmb and coalesce(array_length(dd, 1), 0) >= cn then
    update public.ds_rec_days set combo = true where user_id = me and day = td;
    insert into public.ds_credit_ledger(user_id, amount, kind, note, expires_at) values (me, cr, 'earn_combo', to_char(td, 'FMMM"월" FMDD"일"') || ' 서비스 ' || cn || '곳 기록', exp);
    earned := earned || jsonb_build_object('amount', cr, 'why', '오늘 서비스 ' || cn || '곳에 기록');
  end if;
  /* 골고루 기록: 기록 10개를 넘긴 서비스 수 */
  select count(*) into nb from public.ds_rec_progress where user_id = me and total >= step;
  if give and b3 > 0 and nb >= 3 then
    insert into public.ds_credit_ledger(user_id, amount, kind, note, expires_at) values (me, b3, 'earn_breadth', '서비스 3곳 기록 ' || step || '개 달성', exp) on conflict do nothing;
    if found then earned := earned || jsonb_build_object('amount', b3, 'why', '서비스 3곳에서 기록 ' || step || '개 달성'); end if;
  end if;
  if give and b6 > 0 and nb >= 6 then
    insert into public.ds_credit_ledger(user_id, amount, kind, note, expires_at) values (me, b6, 'earn_breadth', '서비스 6곳 기록 ' || step || '개 달성', exp) on conflict do nothing;
    if found then earned := earned || jsonb_build_object('amount', b6, 'why', '여섯 서비스 모두에서 기록 ' || step || '개 달성'); end if;
  end if;
  if jsonb_array_length(earned) > 0 and to_regprocedure('public.datasmith_notif_channel_ok(uuid,text,text,text,text)') is not null
     and public.datasmith_notif_channel_ok(me, 'os', '크레딧', 'credit.earn', 'in_app') then
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    select me, 'os', 'event', '+' || (e->>'amount') || ' 크레딧', e->>'why', '/workshop/?tab=shop', false, '크레딧', 'rec:' || me || ':' || (e->>'why') || ':' || td, 'rec:' || me || ':' || (e->>'why') || ':' || td
      from jsonb_array_elements(earned) e
    on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true, 'counted', true, 'svc', p_service, 'total', p.total, 'step', step, 'next', step - (p.total % step), 'earned', earned,
    'today', to_jsonb(dd), 'combo_n', cn, 'breadth', nb, 'balance', public.ds_credit_bal(me));
end $$;

/* 최고관리자: 기록 보상 값 */
create or replace function public.admin_rec_settings_set(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare k text; v int; out jsonb := '{}'::jsonb;
begin
  if not public.datasmith_is_super_admin() then raise exception 'forbidden'; end if;
  out := jsonb_build_object('on', coalesce((p->>'on')::boolean, true));
  foreach k in array array['step','reward','daily','gap','combo_n','combo','b3','b6'] loop
    v := (p->>k)::int; if v is null or v < 0 or v > 1000000 then raise exception 'invalid_%', k; end if;
    if k in ('step','daily') and v < 1 then raise exception 'invalid_%', k; end if;
    if k = 'combo_n' and (v < 2 or v > 6) then raise exception 'invalid_combo_n'; end if;
    out := out || jsonb_build_object(k, v);
  end loop;
  update public.ds_credit_settings set rec = out, updated_at = now(), updated_by = auth.uid() where id = 1;
  return out;
end $$;
create or replace function public.admin_rec_settings_get() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.datasmith_is_super_admin() then raise exception 'forbidden'; end if;
  return (select rec from public.ds_credit_settings where id = 1);
end $$;

revoke all on function public._ds_rec_name(text) from public, anon, authenticated;
revoke all on function public.ds_rec_state(), public.ds_rec_add(text), public.admin_rec_settings_set(jsonb), public.admin_rec_settings_get() from public, anon;
grant execute on function public.ds_rec_state(), public.ds_rec_add(text), public.admin_rec_settings_set(jsonb), public.admin_rec_settings_get() to authenticated;
notify pgrst, 'reload schema';
select '1151 ok' as ok;
