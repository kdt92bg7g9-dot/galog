-- [1239] 켜져 있는 공지 3건의 링크 주소를 datasmith.co.kr → galog.kr 로 (2026-11-22 대표 「데이터스미스 링크 일부러 넣은 거야?」 — 사이트는 이미 galog.kr)
--   · 공지 글(운영자 글)의 링크 주소만 바꿉니다. 이용자 기록은 건드리지 않습니다. 「DATASMITH가 가록으로 바뀝니다」 같은 이름 안내 문장은 그대로 둡니다.
--   · 되돌리기: 1239-notice-links-galog-rollback.sql
update public.announcements
   set message = replace(message, 'https://datasmith.co.kr/', 'https://galog.kr/'), updated_at = now()
 where id in ('c8fd0e27-ae1b-43d6-9ef4-17e57d291be5', '067cc973-13bc-46ad-b957-20c346b492d9', '37a804d3-0a97-427b-980e-af590d61d960')
   and message like '%https://datasmith.co.kr/%';
