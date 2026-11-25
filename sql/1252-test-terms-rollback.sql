-- 1252 되돌리기: 동의 함수와 칸을 지우고 ds_submission_mine 을 1228 모양으로 되돌립니다(신청 메일 주소는 그대로).
begin;
drop function if exists public.ds_submission_terms(text, text);
create or replace function public.ds_submission_mine(p_category text)
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object('email', s.email, 'created_at', s.created_at) from public.ds_submissions s
   where s.user_id = auth.uid() and s.category = p_category;
$function$;
alter table public.ds_submissions drop column if exists terms_v;
alter table public.ds_submissions drop column if exists terms_at;
commit;
