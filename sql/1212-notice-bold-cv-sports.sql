-- ============================================================
-- [1212] 「서비스 개편 공지」에서 이력서 · 스포츠를 **「이력서」** · **「스포츠」** 로 굵게(2026-11-19 대표 지시)
--   · 글만 바꿉니다(올린 때는 그대로). 이용자 기록은 건드리지 않습니다.
--   · 되돌리기: 1212-notice-bold-cv-sports-rollback.sql
-- ============================================================
update public.announcements set updated_at = now(),
message = replace(replace(replace(replace(message,
  '이력서와 스포츠 서비스는', '**「이력서」**와 **「스포츠」** 서비스는'),
  '이력서나 스포츠 서비스를', '**「이력서」**나 **「스포츠」** 서비스를'),
  'Resume and Sports will run', '**Resume** and **Sports** will run'),
  'to use Resume or Sports,', 'to use **Resume** or **Sports**,')
where id = '067cc973-13bc-46ad-b957-20c346b492d9';
