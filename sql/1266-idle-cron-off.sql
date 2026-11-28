-- 1266 헛도는 서버 예약 작업 2개 끄기 + 열지 않기로 한 기능의 공지 내리기 (2026-11-29 대표 「헛도는 작업도 지워줘」)
-- 이용자 기록은 건드리지 않음. 함수 · 표는 그대로 둠(다시 켤 때 되돌리기 파일).
--  · ds-pool-due        : 함께 모으기 납입일 알림(매일) — 함께 모으기는 2026-11-28 에 닫음
--  · ds-parent-med-due  : 어르신 복약 알림(5분마다) — 어르신은 2026-11-28 에 종료, 서버 기록도 지움(sql/1263)
--  · 공지 c8fd0e27…     : 「가계부 설정을 다른 기기에서도 보기(12월 23일부터)」 — 열지 않기로 해 내림(줄은 남김)
select cron.unschedule('ds-pool-due')       where exists (select 1 from cron.job where jobname = 'ds-pool-due');
select cron.unschedule('ds-parent-med-due') where exists (select 1 from cron.job where jobname = 'ds-parent-med-due');
update public.announcements set is_active = false where id = 'c8fd0e27-ae1b-43d6-9ef4-17e57d291be5' and is_active;
