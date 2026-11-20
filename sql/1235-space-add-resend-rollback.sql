-- 1235 되돌리기: 바꾼 함수 7개를 실행 전 모습(ds_fn_backup_1235)으로 되돌리고, 새로 만든 함수를 지운다.
-- 더한 칸(biz_invites.invitee · resend_n · resent_at, ds_links.resend_n · resent_at · mail_sent_at)과 표(ds_link_sends · ds_link_invites)는
-- 기록을 지우지 않으려고 남긴다(옛 함수는 이 칸을 읽지 않음). 다 지우려면 맨 아래 주석을 대표 승인 뒤에만 실행.
begin;
do $$ declare r record; begin
  for r in select def from public.ds_fn_backup_1235 loop execute r.def; end loop;
end $$;
drop function if exists public.biz_member_add_linked(uuid, uuid, jsonb);
drop function if exists public.biz_invite_linked(uuid, uuid, jsonb);
drop function if exists public.biz_invites_pending(uuid);
drop function if exists public.biz_invite_resend(uuid);
drop function if exists public.ds_link_resend(uuid);
drop function if exists public.ds_link_mail_payload(uuid);
drop function if exists public.ds_link_invite_create();
drop function if exists public.ds_link_invite_accept(text);
commit;
-- (선택 · 대표 승인 뒤에만) drop table public.ds_link_invites; drop table public.ds_link_sends;
--   alter table public.biz_invites drop column invitee, drop column resend_n, drop column resent_at;
--   alter table public.ds_links drop column resend_n, drop column resent_at, drop column mail_sent_at;
