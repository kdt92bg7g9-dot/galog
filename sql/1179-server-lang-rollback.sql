-- 1179 되돌리기: 알림 영어 변환을 끄고 추가한 함수·표를 지웁니다(이용자 기록·알림은 그대로).
drop trigger if exists ds_notif_lang on public.datasmith_notifications;
drop function if exists public._ds_notif_lang();
drop function if exists public.ds_t_en(text);
drop function if exists public.ds_set_lang(text);
drop function if exists public.ds_user_lang(uuid);
drop table if exists public.ds_i18n_missing;
drop table if exists public.ds_i18n_server;
-- 설정 JSON 의 lang 값은 남아 있어도 아무 영향이 없습니다.
