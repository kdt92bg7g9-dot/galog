-- 1201 되돌리기 — 지운 시험 문의 1건과 메시지 3건을 백업에서 다시 넣습니다.
insert into public.ds_chat_conversations select * from bk_20261118.ds_chat_conversations on conflict (id) do nothing;
insert into public.ds_chat_messages select * from bk_20261118.ds_chat_messages on conflict (id) do nothing;
