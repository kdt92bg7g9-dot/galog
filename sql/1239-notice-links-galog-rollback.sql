-- [1239] 되돌리기: 같은 공지 3건의 링크를 다시 datasmith.co.kr 로
update public.announcements
   set message = replace(message, 'https://galog.kr/', 'https://datasmith.co.kr/'), updated_at = now()
 where id in ('c8fd0e27-ae1b-43d6-9ef4-17e57d291be5', '067cc973-13bc-46ad-b957-20c346b492d9', '37a804d3-0a97-427b-980e-af590d61d960');
