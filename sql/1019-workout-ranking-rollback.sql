-- 1019 되돌리기: 랭킹·타이틀 제거 (타이틀 기록은 삭제됩니다). 피드·상세 함수는 1018 버전으로 되돌리려면 1018 파일을 다시 실행하세요.
drop function if exists public.wk_title_set(text);
drop function if exists public.wk_titles_sync();
drop function if exists public.wk_rank_today(text);
drop function if exists public.wk_rank_rows(text);
drop table if exists public.wk_titles;
alter table public.wk_community drop column if exists title_key;
