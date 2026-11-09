-- 1037 되돌리기: 서비스 평가 함수·표를 지웁니다(모인 평가 데이터도 함께 사라집니다. 필요하면 먼저 admin-feedback 화면에서 CSV 로 내려받으세요).
drop function if exists public.ds_feedback_my_state(text);
drop function if exists public.ds_feedback_submit(text,text,int,text,text,int,text,text);
drop function if exists public.ds_feedback_summary();
drop function if exists public.ds_feedback_list(int,text);
drop function if exists public.ds_feedback_set_phase(text,int,int,int,int);
drop table if exists public.ds_feedback;
drop table if exists public.ds_feedback_config;
notify pgrst, 'reload schema';
