-- [1165] 친구 추천 보상: 추천한 분 10,000 → 5,000 크레딧 (2026-11-15 대표 지시: 양쪽 모두 5,000, 재실행 안전)
--   · 가입한 분 5,000(ds_referral_claim)은 그대로. 추천한 분에게 주는 함수(ds_referral_pay)의 금액·알림 문구만 바꿉니다.
--   · 실행 전 운영 확인: 추천 기록 0건(지급 대기 0건) — 이미 10,000을 약속받은 분이 없어 따로 옛 금액을 지킬 대상이 없음.
--   · 이용자 데이터는 바꾸지 않음. 되돌리기: 1165-referral-5000-rollback.sql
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
    insert into public.ds_credit_ledger (user_id, amount, kind, note) values (r.inviter, 5000, 'earn_referral', '추천한 분이 첫 기록을 남김');
    if public.datasmith_notif_channel_ok(r.inviter, 'os', '계정 및 멤버십', 'referral.paid', 'in_app') then
      insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (r.inviter, 'os', 'event', '추천 보상 크레딧 5,000을 받았습니다', '추천 코드로 가입한 분이 첫 기록을 남겼습니다. 공방 상점에서 쓸 수 있습니다.', '/workshop/?tab=shop', false, '계정 및 멤버십', 'os:referral.paid:' || NEW.user_id, 'os:referral.paid:' || NEW.user_id)
      on conflict do nothing;
    end if;
  exception when others then null;   -- 보상이 실패해도 기록은 막지 않습니다
  end;
  return NEW;
end $fn$;
select '1165 ok' as ok;
