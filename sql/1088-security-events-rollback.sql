-- 1088 되돌리기 — 집계 함수와 보안 이벤트 표(앞으로 새로 쌓인 기록)만 지워요. 1086·1087 기록은 그대로.
drop function if exists public.ds_security_summary(int);
drop function if exists public._ds_security_log(text, text, text, uuid, text);
drop table if exists public.ds_security_events;
