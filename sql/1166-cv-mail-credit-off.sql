-- [1166] CV 이력서 메일: 「하루 인원을 넘으면 크레딧으로 더 보내기」 없앰 (2026-11-15 대표 지시, 재실행 안전)
--   · 크레딧 사용 허락 함수(cv_mail_allow_credit)가 더 이상 허락하지 않게 합니다 → cv_mail_begin 은 하루 인원을 넘는 전송을 거절(기존 동작).
--   · 실행 전 운영 확인: 크레딧으로 이력서를 더 보낸 기록 0건. 이용자 데이터는 바꾸지 않음. 되돌리기: 1166-cv-mail-credit-off-rollback.sql
create or replace function datasmith_cv.cv_mail_allow_credit()
returns void language plpgsql security definer set search_path to 'datasmith_cv', 'public' as $fn$
begin
  raise exception 'CREDIT_SEND_ENDED';
end $fn$;
select '1166 ok' as ok;
