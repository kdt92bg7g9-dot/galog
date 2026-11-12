-- 1114 되돌리기: CV 메일 보내기 함수와 발송 기록 표를 없앱니다(이력서·보기 코드 등 이용자 데이터는 건드리지 않습니다).
drop function if exists datasmith_cv.cv_mail_begin(integer, text, boolean);
drop table if exists datasmith_cv.mail_log;
