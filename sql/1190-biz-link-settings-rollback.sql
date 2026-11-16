-- 1190 되돌리기: 연동 설정 칸을 뺍니다(매출·손익 기록은 그대로)
alter table public.biz_profiles drop constraint if exists biz_profiles_link_settings_chk;
alter table public.biz_profiles drop column if exists link_settings;
notify pgrst, 'reload schema';
