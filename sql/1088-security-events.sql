-- 1088 공격 의심 내역 집계 (v3.11.1) — 관리자 「오류·상태」 ▸ 「보안 이벤트 집계」
-- 선행: 1086(부정 이용 감시) · 1087(공격용 코드 입력 경고). 재실행 안전. 기존 데이터는 바꾸지 않아요(표 1개·함수 3개 추가만).
-- 하는 일
--   · 이미 쌓이는 의심 기록(공격용 코드 입력 경고 · 계정 이용 제한 · IP 차단 · 차단된 IP 재접근)을 한 화면에서 기간별로 집계
--   · 앞으로 새 방어 로직이 생기면 _ds_security_log('종류','심각도','설명', 계정, IP해시) 한 줄만 부르면 같은 집계에 자동으로 합쳐짐
--     (이용자 화면에서는 부를 수 없고, 서버 함수·트리거에서만 부를 수 있어요 — 이용자가 가짜 기록을 만들지 못하게)
--   · 설명에는 입력한 글 원문·비밀번호·토큰을 넣지 마세요(사유·위치만). 180일 뒤 자동 삭제
-- 되돌리기: 1088-security-events-rollback.sql
begin;

do $$ begin
  if to_regclass('public.ds_input_strikes') is null then raise exception '먼저 sql/1087 (ds_input_strikes)이 필요합니다.'; end if;
  if to_regclass('public.ds_guard_events') is null then raise exception '먼저 sql/1086 (ds_guard_events)이 필요합니다.'; end if;
end $$;

create table if not exists public.ds_security_events (
  id         bigserial primary key,
  at         timestamptz not null default now(),
  kind       text not null check (char_length(kind) between 1 and 40),
  severity   text not null default 'warn' check (severity in ('info','warn','high')),
  detail     text not null default '',
  user_id    uuid references auth.users(id) on delete set null,
  ip_hash    text
);
create index if not exists ds_security_events_at on public.ds_security_events (at desc);
alter table public.ds_security_events enable row level security;
revoke all on public.ds_security_events from public, anon, authenticated;
revoke all on sequence public.ds_security_events_id_seq from public, anon, authenticated;

-- 서버 안에서만 부르는 기록 함수(이용자에게 실행 권한 없음)
create or replace function public._ds_security_log(p_kind text, p_severity text default 'warn', p_detail text default '', p_user uuid default null, p_ip text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.ds_security_events(kind, severity, detail, user_id, ip_hash)
  values (left(coalesce(nullif(trim(p_kind), ''), 'other'), 40), case when p_severity in ('info','warn','high') then p_severity else 'warn' end, left(coalesce(p_detail, ''), 300), p_user, p_ip);
  if random() < 0.02 then delete from public.ds_security_events where at < now() - interval '180 days'; end if;
exception when others then null;   -- 기록 실패가 원래 동작을 막지 않게
end $$;
revoke all on function public._ds_security_log(text, text, text, uuid, text) from public, anon, authenticated;

-- 최고관리자: 기간별 집계 (읽기 전용)
create or replace function public.ds_security_summary(p_days int default 7)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare dd int := greatest(1, least(coalesce(p_days, 7), 180)); since timestamptz; res jsonb;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  since := now() - make_interval(days => dd);
  with ev as (
    select s.created_at as at, 'input_strike'::text as typ, 'warn'::text as sev, (s.kind || ' · ' || s.reason) as detail, s.user_id as uid, s.ip_hash as ip from public.ds_input_strikes s
    union all select r.created_at, 'restricted', 'high', (r.reason || coalesce(' · ' || r.detail, '')), r.user_id, r.ip_hash from public.ds_account_restrictions r
    union all select b.created_at, 'ip_block', 'high', b.reason, null::uuid, b.ip_hash from public.ds_ip_blocks b
    union all select g.at, 'blocked_try', 'warn', '차단된 IP 접근', g.user_id, g.ip_hash from public.ds_guard_events g where g.kind = 'blocked_try'
    union all select e.at, e.kind, e.severity, e.detail, e.user_id, e.ip_hash from public.ds_security_events e
  ), w as (select * from ev where at >= since)
  select jsonb_build_object(
    'days', dd, 'since', since, 'total', (select count(*) from w),
    'high', (select count(*) from w where sev = 'high'),
    'accounts', (select count(distinct uid) from w where uid is not null),
    'ips', (select count(distinct ip) from w where ip is not null),
    'by_type', coalesce((select jsonb_agg(jsonb_build_object('type', typ, 'count', c, 'accounts', a, 'last_at', l) order by c desc)
        from (select typ, count(*) c, count(distinct uid) a, max(at) l from w group by typ) t), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'count', c) order by d)
        from (select (at at time zone 'Asia/Seoul')::date d, count(*) c from w group by 1) t), '[]'::jsonb),
    'top_accounts', coalesce((select jsonb_agg(jsonb_build_object('who', public._ds_guard_mask(uid), 'user_id', uid, 'count', c, 'last_at', l) order by c desc, l desc)
        from (select uid, count(*) c, max(at) l from w where uid is not null group by uid order by count(*) desc, max(at) desc limit 10) t), '[]'::jsonb),
    'top_ips', coalesce((select jsonb_agg(jsonb_build_object('ip', left(ip, 8), 'count', c, 'accounts', a, 'last_at', l) order by c desc, l desc)
        from (select ip, count(*) c, count(distinct uid) a, max(at) l from w where ip is not null group by ip order by count(*) desc, max(at) desc limit 10) t), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'type', typ, 'severity', sev, 'detail', detail, 'who', case when uid is null then null else public._ds_guard_mask(uid) end, 'ip', left(ip, 8)) order by at desc)
        from (select * from w order by at desc limit 50) t), '[]'::jsonb)
  ) into res;
  return res;
end $f$;
revoke all on function public.ds_security_summary(int) from public, anon;
grant execute on function public.ds_security_summary(int) to authenticated;

-- 통합 백업(ds_export_complete)에 이 표가 이용자 개인 기록으로 섞이지 않게 제외 목록에 추가(이미 들어 있으면 건너뜀)
do $$
declare def text; anchor text := chr(39) || 'public.ds_input_strikes' || chr(39) || ']';
begin
  if to_regprocedure('public.ds_export_complete()') is null then return; end if;
  def := pg_get_functiondef('public.ds_export_complete()'::regprocedure);
  if position('ds_security_events' in def) = 0 and position(anchor in def) > 0 then
    execute replace(def, anchor, chr(39) || 'public.ds_input_strikes' || chr(39) || ',' || chr(39) || 'public.ds_security_events' || chr(39) || ']');
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
