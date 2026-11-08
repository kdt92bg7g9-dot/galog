-- =====================================================================
-- DATASMITH v2.62.0 — 1023-workout-custom-sports.sql  (Workout: 내가 종목 이름을 직접 추가)
-- ■ 선택 실행(1017 다음, 1022 를 썼다면 그 다음). 새 표는 없고, 「종목」 칸에 허용하는 값만 넓힙니다.
-- ■ 하는 일: wk_sessions.sport · wk_flows.sport 가 기본 7종(헬스·골프·야구·축구·테니스·러닝·기타)만 허용하던 것을
--           한글·영문·숫자·공백·_·- 1~12자 이름으로 넓힙니다. 기존 기록은 그대로입니다.
-- ■ 실행하지 않으면: 기본 7종만 쓸 수 있고 「+ 종목 추가」는 준비 중 안내가 나옵니다.
-- ■ 실행: Supabase SQL Editor 에서 전체 실행(재실행 안전). 되돌리기: sql/1023-workout-custom-sports-rollback.sql
-- =====================================================================
alter table public.wk_sessions drop constraint if exists wk_sessions_sport_check;
alter table public.wk_sessions drop constraint if exists wk_sessions_sport_name_chk;
alter table public.wk_sessions add constraint wk_sessions_sport_name_chk check (sport ~ '^[0-9A-Za-z가-힣 _-]{1,12}$');
do $$ begin
  if to_regclass('public.wk_flows') is not null then
    alter table public.wk_flows drop constraint if exists wk_flows_sport_check;
    alter table public.wk_flows drop constraint if exists wk_flows_sport_name_chk;
    alter table public.wk_flows add constraint wk_flows_sport_name_chk check (sport ~ '^[0-9A-Za-z가-힣 _-]{1,12}$');
  end if;
end $$;
