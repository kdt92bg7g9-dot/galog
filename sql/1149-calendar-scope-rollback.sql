-- [1149 되돌리기] 공동 일정 알림 함수만 지웁니다.
--   · ds_calendar_shared 의 「나만(mine) 고른 일정은 상대에게 보이지 않음」은 되돌리지 않습니다 — 되돌리면 이용자가 나만 보기로 고른 일정이 상대에게 보이게 됩니다.
--   · share 칸은 이용자가 고른 값이라 지우지 않습니다(남겨도 예전 화면에 영향 없음).
drop function if exists public.ds_calendar_share_notify(uuid);
notify pgrst, 'reload schema';
