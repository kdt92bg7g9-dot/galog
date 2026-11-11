-- 1109 되돌리기: 메일 초대·패밀리 표시를 없앱니다. 이미 참여한 멤버(biz_members)와 사업장 기록은 그대로 둡니다.
create or replace function public.trg_free_trial_on_signup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin perform public.datasmith_grant_free_trial(new.id); exception when others then null; end;
  return new;
end $$;
drop function if exists public.biz_invite_email_create(uuid, text, jsonb, text);
drop function if exists public.biz_invite_mail_payload(uuid);
drop function if exists public.biz_family_claim();
drop function if exists public.biz_family_state();
delete from public.biz_invites where email is not null and used_at is null;   -- 아직 쓰지 않은 메일 초대만
drop index if exists public.biz_invites_email_open;
alter table public.biz_invites drop column if exists mail_sent_at;
alter table public.biz_invites drop column if exists email;
drop table if exists public.biz_family;
select '1109 rollback ok' as ok;
