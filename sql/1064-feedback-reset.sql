-- =====================================================================
-- DATASMITH 1064-feedback-reset.sql  (선택 · 서비스 평가 집계 초기화)
-- · 관리자 콘솔 「서비스 평가」의 별점·희망 구독료·의견·표시 횟수 집계를 0부터 다시 시작해요.
-- · 지우는 것은 public.ds_feedback 의 기록뿐이에요. 회원 데이터·계정·설문 설정(ds_feedback_config)은 그대로예요.
-- · 「다시 보지 않기」(never)를 누른 이용자의 선택은 지우지 않아요 → 그분들께는 설문이 다시 뜨지 않아요.
--   이것까지 지우려면 [2단계]의 「where action <> 'never'」 줄을 지우고 실행하세요.
-- · 초기화 후에는 이용자별 표시 간격도 처음부터 다시 계산돼서, 조건을 채운 이용자에게 설문이 다시 보일 수 있어요.
-- · 지우기 전에 모든 기록을 public.ds_feedback_backup 에 복사해 두므로 되돌릴 수 있어요.
-- · 운영·스테이징 각각 실행합니다. 되돌리기: sql/1064-feedback-reset-rollback.sql
-- =====================================================================

-- [1단계] 지금 쌓인 기록 확인 (조회만)
select action, count(*) as rows, count(distinct user_id) as users
from public.ds_feedback group by action order by action;

-- [2단계] 백업 후 초기화
begin;
create table if not exists public.ds_feedback_backup (like public.ds_feedback);
alter table public.ds_feedback_backup add column if not exists backed_up_at timestamptz not null default now();
alter table public.ds_feedback_backup enable row level security;
revoke all on public.ds_feedback_backup from anon, authenticated;   -- 백업은 SQL Editor 에서만 볼 수 있어요
insert into public.ds_feedback_backup select f.*, now() from public.ds_feedback f
  where not exists (select 1 from public.ds_feedback_backup b where b.id = f.id);
delete from public.ds_feedback
  where action <> 'never';
commit;

-- [3단계] 결과 확인 (남은 기록은 「다시 보지 않기」뿐이어야 해요)
select action, count(*) as rows from public.ds_feedback group by action order by action;
