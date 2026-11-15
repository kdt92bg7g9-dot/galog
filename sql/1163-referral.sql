-- ============================================================
-- [1163] 친구 추천 크레딧 (2026-11-15 대표 지시, 재실행 안전)
--   · 추천 코드 = 계정마다 이미 있는 고유 코드(ds_profiles.ds_code, DS-XXXX-XXXX)
--   · 새로 가입한 분이 가입 7일 안에 추천 코드를 넣으면: 가입한 분 +5,000 크레딧(바로) · 추천한 분 +10,000 크레딧(가입한 분이 첫 기록을 남겼을 때)
--   · 막는 것: 자기 코드, 한 계정은 한 번만, 가입 7일이 지난 계정, 이메일 인증 전, 추천한 분은 한 달에 20명까지 보상(넘으면 기록만)
--   · 크레딧은 현금이 아니며 돈으로 바꿀 수 없음(이용약관 크레딧 조항과 같음)
--   · 이용자 데이터를 바꾸거나 지우지 않습니다. 되돌리기: sql/1163-referral-rollback.sql
-- ============================================================
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid = 'public.ds_credit_ledger'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%kind%';
  if c is not null then execute 'alter table public.ds_credit_ledger drop constraint ' || quote_ident(c); end if;
end $$;
alter table public.ds_credit_ledger add constraint ds_credit_ledger_kind_check check (kind = any (array['earn_streak','admin_grant','admin_revoke','admin_adjust','spend_cv_mail','spend_ws','spend_ws_gift','earn_record','earn_combo','earn_breadth','earn_attend','earn_referral']));

create table if not exists public.ds_referrals (
  invitee uuid primary key references auth.users(id) on delete cascade,
  inviter uuid references auth.users(id) on delete set null,
  at timestamptz not null default now(),
  inviter_paid_at timestamptz,
  capped boolean not null default false
);
alter table public.ds_referrals enable row level security;
revoke all on public.ds_referrals from anon, authenticated;
create index if not exists ds_referrals_inviter_idx on public.ds_referrals (inviter);

insert into public.datasmith_notif_events (service, category, event_key, label)
values ('os', '계정 및 멤버십', 'referral.paid', '추천 보상 크레딧 받음') on conflict do nothing;

create or replace function public.ds_referral_claim(p_code text) returns json
language plpgsql security definer set search_path to 'public', 'auth' as $fn$
declare me uuid := auth.uid(); u auth.users%rowtype; inv uuid; c text := upper(btrim(coalesce(p_code, '')));
begin
  if me is null then return json_build_object('ok', false, 'why', 'login'); end if;
  select * into u from auth.users where id = me;
  if u.email_confirmed_at is null then return json_build_object('ok', false, 'why', 'unconfirmed'); end if;
  if u.created_at < now() - interval '7 days' then return json_build_object('ok', false, 'why', 'late'); end if;
  if exists (select 1 from public.ds_referrals where invitee = me) then return json_build_object('ok', false, 'why', 'done'); end if;
  select user_id into inv from public.ds_profiles where upper(ds_code) = c limit 1;
  if inv is null then return json_build_object('ok', false, 'why', 'nocode'); end if;
  if inv = me then return json_build_object('ok', false, 'why', 'self'); end if;
  insert into public.ds_referrals (invitee, inviter) values (me, inv);
  insert into public.ds_credit_ledger (user_id, amount, kind, note) values (me, 5000, 'earn_referral', '추천 코드로 가입');
  return json_build_object('ok', true, 'amount', 5000);
end $fn$;
revoke all on function public.ds_referral_claim(text) from public, anon;
grant execute on function public.ds_referral_claim(text) to authenticated;

create or replace function public.ds_referral_me() returns json
language plpgsql stable security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid();
begin
  if me is null then return null; end if;
  return json_build_object(
    'code', (select ds_code from public.ds_profiles where user_id = me),
    'invited', (select count(*) from public.ds_referrals where inviter = me),
    'paid', (select count(*) from public.ds_referrals where inviter = me and inviter_paid_at is not null and not capped),
    'earned', (select coalesce(sum(amount), 0) from public.ds_credit_ledger where user_id = me and kind = 'earn_referral'),
    'joined_by', (select inviter is not null from public.ds_referrals where invitee = me));
end $fn$;
revoke all on function public.ds_referral_me() from public, anon;
grant execute on function public.ds_referral_me() to authenticated;

-- 가입한 분이 첫 기록을 남기면(기록한 날이 처음 생기면) 추천한 분에게 10,000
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
drop trigger if exists ds_referral_pay on public.ds_engage_days;
create trigger ds_referral_pay after insert on public.ds_engage_days for each row execute function public.ds_referral_pay();
notify pgrst, 'reload schema';
select '1163 ok' as ok;
