-- [1165 되돌리기] 추천한 분 보상을 10,000 으로 되돌립니다(1163 과 같은 상태)
create or replace function public.ds_referral_pay() returns trigger
language plpgsql security definer set search_path to 'public' as $fn$
declare r record; n int;
begin
  begin
    select * into r from public.ds_referrals where invitee = NEW.user_id and inviter_paid_at is null and inviter is not null;
    if not found then return NEW; end if;
    select count(*) into n from public.ds_referrals where inviter = r.inviter and inviter_paid_at > now() - interval '30 days' and not capped;
    if n >= 20 then update public.ds_referrals set inviter_paid_at = now(), capped = true where invitee = NEW.user_id; return NEW; end if;
    update public.ds_referrals set inviter_paid_at = now() where invitee = NEW.user_id;
    insert into public.ds_credit_ledger (user_id, amount, kind, note) values (r.inviter, 10000, 'earn_referral', '추천한 분이 첫 기록을 남김');
    if public.datasmith_notif_channel_ok(r.inviter, 'os', '계정 및 멤버십', 'referral.paid', 'in_app') then
      insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (r.inviter, 'os', 'event', '추천 보상 크레딧 10,000을 받았습니다', '추천 코드로 가입한 분이 첫 기록을 남겼습니다. 공방 상점에서 쓸 수 있습니다.', '/workshop/?tab=shop', false, '계정 및 멤버십', 'os:referral.paid:' || NEW.user_id, 'os:referral.paid:' || NEW.user_id)
      on conflict do nothing;
    end if;
  exception when others then null;   -- 보상이 실패해도 기록은 막지 않습니다
  end;
  return NEW;
end $fn$;
select '1165 rollback ok' as ok;
