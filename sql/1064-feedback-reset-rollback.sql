-- =====================================================================
-- DATASMITH 1064-feedback-reset-rollback.sql  (1064 서비스 평가 초기화 되돌리기)
-- · public.ds_feedback_backup 에 복사해 둔 기록을 public.ds_feedback 으로 되돌려요(이미 있는 기록은 건너뜀).
-- · 초기화 뒤에 새로 들어온 평가는 그대로 남아요.
-- · 백업 표는 지우지 않아요. 더 필요 없으면 맨 아래 줄의 주석(--)을 풀고 실행하세요.
-- =====================================================================
begin;
insert into public.ds_feedback (id, user_id, service, action, stars, intent, price_band, price_krw, comment, phase, app_version, created_at)
select id, user_id, service, action, stars, intent, price_band, price_krw, comment, phase, app_version, created_at
from public.ds_feedback_backup b
where exists (select 1 from auth.users u where u.id = b.user_id)   -- 그사이 탈퇴한 회원의 기록은 되돌리지 않아요
on conflict (id) do nothing;
commit;

select action, count(*) as rows from public.ds_feedback group by action order by action;
-- drop table public.ds_feedback_backup;
