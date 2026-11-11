-- ============================================================
-- 1080-traffic-drop-old-overload.sql — 접속 통계 「가장 알맞은 함수를 고를 수 없음」 오류 수정
-- 원인: 1061 의 admin_traffic_summary(일수, 서비스) 와 1072 의 admin_traffic_summary(일수, 서비스, 기기) 가 함께 있어 인자 2개로 부르면 어느 쪽인지 모호.
-- 조치: 옛 2개 인자 함수만 삭제(데이터 표는 건드리지 않음). 3개 인자 함수는 기기 인자가 생략되면 전체 기기로 동작하므로 기능 동일.
-- 안전: 3개 인자 함수가 있을 때만 삭제, 여러 번 실행해도 안전.
-- ============================================================
do $a$
begin
  if to_regprocedure('public.admin_traffic_summary(integer,text,text)') is null then
    raise exception '3개 인자 함수(1072)가 없어 중단합니다. 1072 를 먼저 실행해 주세요.';
  end if;
  drop function if exists public.admin_traffic_summary(integer, text);
end
$a$;
