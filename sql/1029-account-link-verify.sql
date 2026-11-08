-- ============================================================
-- [1029] DATASMITH 통합 「함께 쓰기」 — 연결 요청 시 가입 여부 확인 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)  /  선행: 1025
--   변경 내용
--   · 이메일(또는 고유 ID)로 요청을 보낼 때 가입된 계정인지 먼저 확인합니다.
--       가입 안 된 이메일·없는 고유 ID → 요청이 만들어지지 않고 「가입된 계정이 아닙니다」 안내
--       가입된 계정 → 상대 알림 센터로 요청이 가고, 상대가 수락하면 바로 연결됩니다.
--   · 상대가 이미 나에게 요청을 보낸 상태면 새로 만들지 않고 「상대의 요청이 와 있어요」로 안내합니다.
--   · 계정 존재 여부를 알아내는 시도를 막기 위해, 실패한 시도도 하루 30회 한도에 포함됩니다(기존 한도 그대로).
--   · 롤백: 1029-account-link-verify-rollback.sql (1025 의 이전 동작으로 복귀)
-- ============================================================
create or replace function public.ds_link_request(p_target text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); t text := lower(trim(coalesce(p_target, ''))); other uuid; a uuid; b uuid; lid uuid; st text; rb uuid; who text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if length(t) < 4 or length(t) > 120 then raise exception 'INVALID_TARGET'; end if;
  if (select count(*) from public.ds_link_attempts where user_id = me and at > now() - interval '1 day') >= 30 then raise exception 'TOO_MANY_REQUESTS'; end if;
  insert into public.ds_link_attempts(user_id) values (me);
  if (select count(*) from public.ds_links where requested_by = me and status = 'pending') >= 20 then raise exception 'TOO_MANY_PENDING'; end if;
  if position('@' in t) > 0 then
    select id into other from auth.users where lower(email) = t limit 1;
  else
    select user_id into other from public.ds_profiles where lower(ds_code) = t limit 1;
  end if;
  if other is null then return jsonb_build_object('ok', false, 'error', 'NOT_REGISTERED'); end if;
  if other = me then return jsonb_build_object('ok', false, 'error', 'SELF'); end if;
  a := least(me, other); b := greatest(me, other);
  select id, status, requested_by into lid, st, rb from public.ds_links where user_a = a and user_b = b;
  if lid is not null then return jsonb_build_object('ok', true, 'state', st, 'incoming', (st = 'pending' and rb <> me)); end if;
  insert into public.ds_links(user_a, user_b, requested_by) values (a, b, me) returning id into lid;
  who := public._ds_disp(me);
  insert into public.livera_notifications(user_id, svc, title, body, href, important)
  values (other, 'os', '함께 쓰기 요청이 왔어요', who || '님이 함께 쓰기를 요청했습니다. 수락하면 서로 선택한 서비스만 함께 쓸 수 있어요.', 'ds-link:' || lid::text, true);
  return jsonb_build_object('ok', true, 'state', 'pending');
end $$;
