-- 1125 되돌리기: 모든 플랜 하루 30명, 크레딧 전송 없음(sql/1114-cv-mail.sql 의 cv_mail_begin 을 다시 실행해 주십시오).
-- 이미 쓴 크레딧 줄(spend_cv_mail)은 장부에 그대로 둡니다(지우지 않음). 그래서 종류 제한(check)도 그대로 둡니다.
drop function if exists datasmith_cv.cv_mail_quota();
drop function if exists datasmith_cv.cv_mail_allow_credit();
drop table if exists datasmith_cv.mail_credit_ok;
select '1125 rollback: 이어서 sql/1114-cv-mail.sql 의 cv_mail_begin 부분을 실행' as next;
