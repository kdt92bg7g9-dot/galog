-- DATASMITH — 1053-live-chat-rollback.sql : 실시간 채팅 문의 되돌리기
-- ⚠ 모든 채팅 대화·메시지가 삭제됩니다(복원 불가). 필요하면 관리자 화면에서 먼저 CSV로 내려받으세요.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime drop table public.ds_chat_messages; exception when others then null; end;
    begin alter publication supabase_realtime drop table public.ds_chat_conversations; exception when others then null; end;
  end if;
end $$;
drop function if exists public.ds_chat_stats(int);
drop function if exists public.ds_chat_admin_list(text,int);
drop function if exists public.ds_chat_delete(uuid);
drop function if exists public.ds_chat_close(uuid);
drop function if exists public.ds_chat_read(uuid);
drop function if exists public.ds_chat_send(uuid,text);
drop function if exists public.ds_chat_start(text,text,text,text);
drop function if exists public.ds_chat_notify(uuid,text,text,text,text,text);
drop table if exists public.ds_chat_messages;
drop table if exists public.ds_chat_conversations;
do $$ begin
  if to_regclass('public.livera_notif_events') is not null then
    delete from public.livera_notif_events where service = 'os' and category = '실시간 문의';
  end if;
end $$;
