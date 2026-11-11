-- ============================================================
-- 1083-exclude-superadmin-from-analytics.sql — 최고관리자(super_admin) 계정을 접속·이용 분석 지표에서 제외
-- ① 앞으로: 화면 열림·방문 경로·이탈·이벤트·체류 시간 수집 함수 5개가 최고관리자의 요청이면 아무것도 세지 않고 돌아갑니다.
--    (ds_traffic_hit · ds_visit_hit · ds_exit_hit · ds_event_hit · ds_dwell_add)
-- ② 이미 쌓인 기록: 계정 단위로 남은 표(이용한 날·체류 시간)와 회원·가입 수 계산에서 최고관리자 계정을 빼고 보여 줍니다.
--    (admin_usage_summary · admin_growth_summary · admin_growth_trend 3개 함수의 계산만 바뀜 — 저장된 행은 하나도 지우지 않아요)
-- ※ 접속 횟수 표(시간대별 화면 열림·방문 경로·이탈·이벤트)는 계정 정보 없이 합계만 저장돼 있어서, 과거 최고관리자 접속분은 따로 뺄 수 없습니다(이후부터 제외).
-- ※ 「이번 주 목표」 같은 본인용 기록(ds_engage_days)은 그대로 저장되어 본인 화면은 그대로입니다. 분석 계산에서만 뺍니다.
-- 안전장치: 바꾸기 전 원래 함수 정의를 _ds_fn_1083 에 보관(되돌리기: 1083-exclude-superadmin-from-analytics-rollback.sql) · 한 번에 전부 성공하거나 전부 취소 · 여러 번 실행해도 안전
-- ============================================================
begin;

do $a$ begin
  if to_regclass('public.user_roles') is null then raise exception '먼저 권한 표(user_roles)가 필요합니다.'; end if;
end $a$;

create table if not exists public._ds_fn_1083 (fn text primary key, def text not null);
alter table public._ds_fn_1083 enable row level security;
revoke all on public._ds_fn_1083 from public, anon, authenticated;

create or replace function public.ds_is_super_uid(p uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select p is not null and exists (select 1 from public.user_roles ur where ur.user_id = p and ur.role = 'super_admin') $$;
revoke all on function public.ds_is_super_uid(uuid) from public, anon, authenticated;

-- 도우미: 함수 정의 안의 표 이름을 「최고관리자 제외 하위 조회」로 바꿈(별칭이 있으면 유지, 없으면 표 이름을 별칭으로)
create or replace function public._ds_wrap_1083(def text, tbl text, col text, als text) returns text
language plpgsql as $f$
declare sub text := '(select x.* from ' || tbl || ' x where not public.ds_is_super_uid(x.' || col || '))'; pat text := replace(tbl, '.', '\.');
begin
  def := regexp_replace(def, pat || '(\s+(?!(where|group|order|union|join|left|right|inner|full|cross|limit|on|having|using|offset|returning|select|set)\M)[a-z_][a-z0-9_]*)', '@@T@@\1', 'gi');
  def := regexp_replace(def, pat || '\M', replace(sub, '\', '\\') || ' ' || als, 'g');
  return replace(def, '@@T@@', sub);
end $f$;

-- ① 수집 함수: 최고관리자 요청이면 세지 않음
do $b$
declare r record; d text; nd text;
begin
  for r in select p.oid, p.proname, p.prorettype from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('ds_traffic_hit','ds_visit_hit','ds_exit_hit','ds_event_hit','ds_dwell_add') loop
    d := pg_get_functiondef(r.oid);
    if position('ds_is_super_uid' in d) > 0 then continue; end if;
    if r.prorettype <> 'void'::regtype then raise exception '% 의 반환 형식이 예상과 달라 중단합니다.', r.proname; end if;
    insert into public._ds_fn_1083(fn, def) values (r.oid::regprocedure::text, d) on conflict (fn) do nothing;
    nd := regexp_replace(d, '\mbegin\M', E'begin\n  if auth.uid() is not null and public.ds_is_super_uid(auth.uid()) then return; end if;', 'i');
    if nd = d then raise exception '% 에서 시작 위치를 찾지 못해 중단합니다.', r.proname; end if;
    execute nd;
  end loop;
end $b$;

-- ② 집계 함수: 계정 단위 계산에서 최고관리자 제외
do $c$
declare r record; d text; nd text;
begin
  for r in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('admin_usage_summary','admin_growth_summary','admin_growth_trend') loop
    d := pg_get_functiondef(r.oid);
    if position('ds_is_super_uid' in d) > 0 then continue; end if;
    insert into public._ds_fn_1083(fn, def) values (r.oid::regprocedure::text, d) on conflict (fn) do nothing;
    nd := public._ds_wrap_1083(d, 'public.ds_engage_days', 'user_id', 'ds_engage_days');
    nd := public._ds_wrap_1083(nd, 'public.ds_dwell_days', 'user_id', 'ds_dwell_days');
    nd := public._ds_wrap_1083(nd, 'auth.users', 'id', 'users');
    nd := regexp_replace(nd, '(from public\.datasmith_entitlements e where e\.source = ''free7'')', '\1 and not public.ds_is_super_uid(e.user_id)');
    nd := regexp_replace(nd, '(from public\.datasmith_notifications where created_at >= now\(\) - make_interval\(days => n\))', '\1 and not public.ds_is_super_uid(user_id)');
    nd := regexp_replace(nd, '(from datasmith_pet\.user_state);', '\1 where not public.ds_is_super_uid(user_id);');
    if nd = d then raise exception '% 의 계산식을 찾지 못해 중단합니다.', r.proname; end if;
    execute nd;
  end loop;
end $c$;

drop function if exists public._ds_wrap_1083(text, text, text, text);
commit;
