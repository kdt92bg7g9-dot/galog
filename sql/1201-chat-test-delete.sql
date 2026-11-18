-- 1201 — 대표 본인 계정의 시험 문의 1건 지우기 (2026-11-18 대표 지시 「테스트차 한 거라 지워 줘」)
--   대상: ds_chat_conversations id 151e5e5d-b7d1-4b57-80d9-379d61f82a0c (주제 howto · 2026-11-10 19:32 KST · 종료) 와 그 메시지 3건.
--   다른 회원의 문의는 건드리지 않습니다(이 대화 번호 하나만). 지우기 전에 bk_20261118 에 그대로 복사해 둡니다.
--   되돌리기: sql/1201-chat-test-delete-rollback.sql
create schema if not exists bk_20261118;
create table if not exists bk_20261118.ds_chat_conversations as select * from public.ds_chat_conversations where id = '151e5e5d-b7d1-4b57-80d9-379d61f82a0c';
create table if not exists bk_20261118.ds_chat_messages as select * from public.ds_chat_messages where conversation_id = '151e5e5d-b7d1-4b57-80d9-379d61f82a0c';
revoke all on schema bk_20261118 from anon, authenticated;
delete from public.ds_chat_conversations where id = '151e5e5d-b7d1-4b57-80d9-379d61f82a0c';   -- 메시지는 함께 지워짐(on delete cascade)
