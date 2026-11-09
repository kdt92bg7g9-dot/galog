-- ============================================================
-- 1050-cnc-reminders-rollback.sql — 1050 되돌리기
--   · 함수 cnc_due_notifications 와 알림 종류 카탈로그 행(cnc) 제거 → 설정 화면에서 C/C 알림 항목이 사라지고 새 알림 생성이 멈춥니다.
--   · 이미 만들어진 알림(livera_notifications)과 이용자 알림 설정(livera_notif_prefs)은 지우지 않습니다(데이터 보존).
--   · service 허용 목록의 'cnc' 는 cnc 설정 행이 하나도 없을 때만 원래대로 줄입니다(있으면 그대로 둠).
--   · notify-channels.js 의 호출은 함수가 없으면 조용히 무시되므로 화면·발송기 수정 없이 되돌릴 수 있습니다.
-- ============================================================
drop function if exists public.cnc_due_notifications(timestamptz);
delete from public.livera_notif_events where service = 'cnc' and (category, event_key) in (('경조사 일정','remind.d7'),('경조사 일정','remind.d1'),('답례','repay.new'));
do $$
declare t text; c record; vals text[]; has_cnc boolean;
begin
  foreach t in array array['livera_notif_events','livera_notif_prefs'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('select exists(select 1 from public.%I where service = ''cnc'')', t) into has_cnc;
    if has_cnc then continue; end if;
    for c in select con.conname, pg_get_constraintdef(con.oid) def from pg_constraint con
              where con.conrelid = ('public.' || t)::regclass and con.contype = 'c'
                and pg_get_constraintdef(con.oid) ~ '\mservice\M' and pg_get_constraintdef(con.oid) like '%''cnc''%' loop
      select array_agg(distinct m[1] order by m[1]) into vals from regexp_matches(c.def, '''([a-z_]+)''', 'g') m where m[1] <> 'cnc';
      execute format('alter table public.%I drop constraint %I', t, c.conname);
      execute format('alter table public.%I add constraint %I check (service in (%s))', t, c.conname,
        (select string_agg(quote_literal(x), ',') from unnest(vals) x));
    end loop;
  end loop;
end $$;
