-- [1029 롤백] 1025 의 원래 ds_link_request(항상 같은 응답)로 되돌립니다
create or replace function public.ds_link_request(p_target text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); t text := lower(trim(coalesce(p_target, ''))); other uuid; a uuid; b uuid; lid uuid; st text; who text;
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
  if other is null or other = me then return jsonb_build_object('ok', true); end if;
  a := least(me, other); b := greatest(me, other);
  select id, status into lid, st from public.ds_links where user_a = a and user_b = b;
  if lid is not null then return jsonb_build_object('ok', true, 'state', st); end if;
  insert into public.ds_links(user_a, user_b, requested_by) values (a, b, me) returning id into lid;
  who := public._ds_disp(me);
  insert into public.livera_notifications(user_id, svc, title, body, href, important)
  values (other, 'os', '함께 쓰기 요청이 왔어요', who || '님이 함께 쓰기를 요청했습니다. 수락하면 서로 선택한 서비스만 함께 쓸 수 있어요.', 'ds-link:' || lid::text, true);
  return jsonb_build_object('ok', true, 'state', 'pending');
end $$;

