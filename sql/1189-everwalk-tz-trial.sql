-- 1189 Everwalk 계정: 알림은 그 나라 시간으로 · DATASMITH 7일 체험은 시작하지 않음 (2026-11-17 대표 지시 「다 마무리」)
-- 하는 일
--   ① ds_user_tz(uid): 가입할 때 기억한 시간대(계정 정보 tz)가 올바르면 그 값, 없으면 Asia/Seoul. DATASMITH(한국) 계정은 지금과 같음.
--   ② ds_is_everwalk(uid): everwalk.app 에서 가입한 계정인지(계정 정보 app = everwalk).
--   ③ 투약·그루밍 알림(ds_pet_med_due_notifications · ds_pet_groom_due_notifications): 「오늘」과 「지금 몇 시」를 이용자 시간대로 계산.
--      Everwalk 계정에는 영어 글 + /care/ 주소. 투약 알림은 지금처럼 이용자가 정한 약·시각에만 보냄(새 알림 없음).
--   ④ ds_user_lang: Everwalk 계정은 영어(그 밖의 서버 알림도 영어로 바뀜, sql/1179 규칙).
--   ⑤ 가입 때 7일 체험 주기(trg_free_trial_on_signup): Everwalk 가입이면 주지 않음(이메일 가입 기준. 구글로 처음 들어온 계정은 가입 순간에 구분할 수 없어 지금처럼 체험이 시작됨).
-- 이용자 기록은 바꾸거나 지우지 않습니다. 이미 준 체험·이미 보낸 알림도 그대로입니다. 재실행 안전.
-- 되돌리기: sql/1189-everwalk-tz-trial-rollback.sql
create or replace function public.ds_user_tz(p_uid uuid) returns text
language sql stable security definer set search_path = public, auth, pg_temp as $f$
  select coalesce((select n.name from auth.users u join pg_timezone_names n on n.name = u.raw_user_meta_data->>'tz' where u.id = p_uid limit 1), 'Asia/Seoul');
$f$;
revoke all on function public.ds_user_tz(uuid) from public, anon, authenticated;

create or replace function public.ds_is_everwalk(p_uid uuid) returns boolean
language sql stable security definer set search_path = public, auth, pg_temp as $f$
  select coalesce((select u.raw_user_meta_data->>'app' = 'everwalk' from auth.users u where u.id = p_uid), false);
$f$;
revoke all on function public.ds_is_everwalk(uuid) from public, anon, authenticated;

create or replace function public.ds_user_lang(p_uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when (select prefs->>'lang' from public.datasmith_user_prefs where user_id = p_uid) = 'en' or public.ds_is_everwalk(p_uid) then 'en' else 'kr' end;
$$;
revoke all on function public.ds_user_lang(uuid) from public, anon;

create or replace function public.trg_free_trial_on_signup()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  begin
    if coalesce(new.raw_user_meta_data->>'app', '') = 'everwalk' then return new; end if;   -- everwalk.app 가입: DATASMITH 체험을 시작하지 않음
  exception when others then null; end;
  begin
    if new.email is not null and exists (select 1 from public.biz_invites i where lower(i.email) = lower(new.email) and i.used_at is null and i.expires_at > now()) then
      return new;
    end if;
  exception when others then null; end;
  begin perform public.datasmith_grant_free_trial(new.id); exception when others then null; end;
  return new;
end $function$;

-- 투약·그루밍 알림 함수는 지금 정의를 읽어 필요한 줄만 바꿉니다(다른 내용은 그대로). 이미 바뀌어 있으면 건너뜁니다.
do $do$
declare def text; n int;
begin
  -- 투약
  select pg_get_functiondef('public.ds_pet_med_due_notifications(timestamptz)'::regprocedure) into def;
  if position('ds_user_tz' in def) = 0 then
    n := 0;
    if position($a$v_local timestamp := p_now at time zone 'Asia/Seoul';$a$ in def) > 0 then n := n + 1; end if;
    if position($a$v_today text := to_char(v_local, 'YYYY-MM-DD');$a$ in def) > 0 then n := n + 1; end if;
    if position($a$jsonb_typeof(payload->'store') = 'object' loop$a$ in def) > 0 then n := n + 1; end if;
    if position($a$values (u.user_id, 'pet', 'event', ttl, bdy, '/pet/', true,$a$ in def) > 0 then n := n + 1; end if;
    if n <> 4 then raise exception '1189: 투약 알림 함수 모양이 예상과 다릅니다(%/4)', n; end if;
    def := replace(def, $a$v_local timestamp := p_now at time zone 'Asia/Seoul';$a$, $a$v_local timestamp; v_ew boolean;$a$);
    def := replace(def, $a$v_today text := to_char(v_local, 'YYYY-MM-DD');$a$, $a$v_today text;$a$);
    def := replace(def, $a$jsonb_typeof(payload->'store') = 'object' loop$a$, $a$jsonb_typeof(payload->'store') = 'object' loop
    v_local := p_now at time zone public.ds_user_tz(u.user_id); v_today := to_char(v_local, 'YYYY-MM-DD'); v_ew := public.ds_is_everwalk(u.user_id);$a$);
    def := replace(def, $a$values (u.user_id, 'pet', 'event', ttl, bdy, '/pet/', true,$a$, $a$values (u.user_id, 'pet', 'event',
                  case when v_ew then to_char(slot, 'FMHH12:MI AM') || ' medication: ' || left(m->>'name', 40) || case when coalesce(m->>'dose', '') <> '' then ' ' || left(m->>'dose', 30) else '' end else ttl end,
                  case when v_ew then coalesce(nullif(left(petn, 30), '') || ' · ', '') || 'Once given, mark it as given in your care records.' else bdy end,
                  case when v_ew then '/care/' else '/pet/' end, true,$a$);
    execute def;
  end if;
  -- 그루밍
  select pg_get_functiondef('public.ds_pet_groom_due_notifications(timestamptz)'::regprocedure) into def;
  if position('ds_user_tz' in def) = 0 then
    n := 0;
    if position($a$v_local timestamp := p_now at time zone 'Asia/Seoul'; v_today date := v_local::date;$a$ in def) > 0 then n := n + 1; end if;
    if position($a$  if extract(hour from v_local) < 9 or extract(hour from v_local) >= 20 then return 0; end if;$a$ in def) > 0 then n := n + 1; end if;
    if position($a$where jsonb_typeof(payload->'pets') = 'array' loop$a$ in def) > 0 then n := n + 1; end if;
    if position($a$(last_ts at time zone 'Asia/Seoul')::date$a$ in def) > 0 then n := n + 1; end if;
    if position($a$values (u.user_id, 'pet', 'event', petn || ' ' || lab || '할 때가 되었습니다',$a$ in def) > 0 then n := n + 1; end if;
    if position($a$'/pet/', false, '건강 및 생활', 'pet:groom.due:' || kind, dkey)$a$ in def) > 0 then n := n + 1; end if;
    if n <> 6 then raise exception '1189: 그루밍 알림 함수 모양이 예상과 다릅니다(%/6)', n; end if;
    def := replace(def, $a$v_local timestamp := p_now at time zone 'Asia/Seoul'; v_today date := v_local::date;$a$, $a$v_local timestamp; v_today date; v_tz text; v_ew boolean;$a$);
    def := replace(def, $a$  if extract(hour from v_local) < 9 or extract(hour from v_local) >= 20 then return 0; end if;$a$, '');
    def := replace(def, $a$where jsonb_typeof(payload->'pets') = 'array' loop$a$, $a$where jsonb_typeof(payload->'pets') = 'array' loop
    v_tz := public.ds_user_tz(u.user_id); v_local := p_now at time zone v_tz; v_today := v_local::date; v_ew := public.ds_is_everwalk(u.user_id);
    if extract(hour from v_local) < 9 or extract(hour from v_local) >= 20 then continue; end if;$a$);
    def := replace(def, $a$(last_ts at time zone 'Asia/Seoul')::date$a$, $a$(last_ts at time zone v_tz)::date$a$);
    def := replace(def, $a$values (u.user_id, 'pet', 'event', petn || ' ' || lab || '할 때가 되었습니다',$a$, $a$values (u.user_id, 'pet', 'event',
                case when v_ew then coalesce(nullif(left(p->>'name', 30), ''), 'Your pet') || ': time for ' || (case kind when 'bath' then 'a bath' when 'teeth' then 'teeth brushing' when 'brush' then 'brushing' else 'a nail trim' end)
                     else petn || ' ' || lab || '할 때가 되었습니다' end,
                case when v_ew then 'It has been ' || gap || ' days since the last one (your interval: ' || days || ' days). If it is done, add it under Grooming in your care records.' else$a$);
    def := regexp_replace(def, $a$',\s*'/pet/', false, '건강 및 생활', 'pet:groom.due:' \|\| kind, dkey\)$a$, $a$' end,
                case when v_ew then '/care/' else '/pet/' end, false, '건강 및 생활', 'pet:groom.due:' || kind, dkey)$a$);
    execute def;
  end if;
end $do$;
select '1189 ok' as ok;
