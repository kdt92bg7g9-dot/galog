-- [1212 되돌리기] 굵은 표시를 걷어 1210 글로 되돌립니다. 이용자 기록은 건드리지 않습니다.
update public.announcements set updated_at = now(),
message = replace(replace(replace(replace(message,
  '**「이력서」**와 **「스포츠」** 서비스는', '이력서와 스포츠 서비스는'),
  '**「이력서」**나 **「스포츠」** 서비스를', '이력서나 스포츠 서비스를'),
  '**Resume** and **Sports** will run', 'Resume and Sports will run'),
  'to use **Resume** or **Sports**,', 'to use Resume or Sports,')
where id = '067cc973-13bc-46ad-b957-20c346b492d9';
