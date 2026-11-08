-- 1023 되돌리기: 직접 추가한 종목 이름으로 저장된 기록은 「기타」로 바뀝니다(기록 자체는 삭제되지 않음). 먼저 백업을 권장합니다.
update public.wk_sessions set sport = 'etc' where sport not in ('gym','golf','baseball','soccer','tennis','running','etc');
alter table public.wk_sessions drop constraint if exists wk_sessions_sport_name_chk;
alter table public.wk_sessions add constraint wk_sessions_sport_check check (sport in ('gym','golf','baseball','soccer','tennis','running','etc'));
do $$ begin
  if to_regclass('public.wk_flows') is not null then
    update public.wk_flows set sport = 'etc', is_public = false where sport not in ('gym','golf','baseball','soccer','tennis','running','etc');
    alter table public.wk_flows drop constraint if exists wk_flows_sport_name_chk;
    alter table public.wk_flows add constraint wk_flows_sport_check check (sport in ('gym','golf','baseball','soccer','tennis','running','etc'));
  end if;
end $$;
