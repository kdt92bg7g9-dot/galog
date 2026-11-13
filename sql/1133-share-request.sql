-- 1133 — 함께 쓰기: 「상대에게 공유 요청하기」 → 상대가 수락하면 상대의 공유가 켜짐 (2026-11-13 대표 지시)
--  · 필수(요청 단추를 쓰려면). 그 전에는 단추가 보이지 않고 지금처럼 각자 스위치로 켭니다.
--  · 이용자 데이터는 바꾸거나 지우지 않습니다. 요청 표 1개와 함수 3개를 더합니다. 공유는 상대가 「수락」을 눌렀을 때만 켜집니다(대신 켜 주지 않음).
--  · 같은 상대·같은 서비스에는 대기 중인 요청이 하나만, 거절된 뒤에는 24시간 뒤에 다시 요청할 수 있습니다.
--  · 되돌리기: sql/1133-share-request-rollback.sql
create table if not exists public.ds_share_requests (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.ds_links(id) on delete cascade,
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  service_key text not null,
  status text not null default 'pending',     -- pending · accepted · declined
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create unique index if not exists ds_share_requests_one_pending on public.ds_share_requests (link_id, to_id, service_key) where status = 'pending';
alter table public.ds_share_requests enable row level security;
revoke all on public.ds_share_requests from anon, authenticated;

insert into public.datasmith_notif_events (service, category, event_key, label)
select v.* from (values ('os', '함께 쓰기', 'share.request', '공유 요청을 받음'), ('os', '함께 쓰기', 'share.answer', '내 공유 요청에 답함')) v(service, category, event_key, label)
where not exists (select 1 from public.datasmith_notif_events e where e.service = v.service and e.event_key = v.event_key);

create or replace function public._ds_share_label(p_service text) returns text language sql immutable as $fn$
  select case p_service when 'calendar' then '홈 캘린더' when 'asset' then 'Asset' when 'pet' then 'Pet' when 'workout' then 'Workout' when 'business' then 'Business' when 'cv' then 'CV' else p_service end
$fn$;

create or replace function public.ds_share_request(p_link uuid, p_service text)
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); oth uuid; svc text := public.ds_svc_norm(p_service); rid uuid; eid text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if svc not in ('asset','pet','cv','business','workout','calendar') then raise exception 'INVALID_SERVICE'; end if;
  select case when l.user_a = me then l.user_b else l.user_a end into oth from public.ds_links l where l.id = p_link and l.status = 'accepted' and me in (l.user_a, l.user_b);
  if oth is null then raise exception 'NOT_LINKED'; end if;
  if exists (select 1 from public.ds_link_shares s where s.link_id = p_link and s.owner_id = oth and s.service_key = svc and s.enabled) then return jsonb_build_object('ok', false, 'why', 'already'); end if;
  if exists (select 1 from public.ds_share_requests q where q.link_id = p_link and q.to_id = oth and q.service_key = svc and q.status = 'pending') then return jsonb_build_object('ok', false, 'why', 'pending'); end if;
  if exists (select 1 from public.ds_share_requests q where q.link_id = p_link and q.to_id = oth and q.service_key = svc and q.status = 'declined' and q.answered_at > now() - interval '24 hours') then return jsonb_build_object('ok', false, 'why', 'soon'); end if;
  insert into public.ds_share_requests(link_id, from_id, to_id, service_key) values (p_link, me, oth, svc) returning id into rid;
  begin
    eid := 'share.request:' || rid;
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    values (oth, 'os', 'event', left(public._ds_disp(me), 30) || ' 님이 ' || public._ds_share_label(svc) || ' 공유를 요청했습니다',
            '수락하면 회원님의 ' || public._ds_share_label(svc) || ' 기록이 이분에게 공유됩니다. 눌러서 수락하거나 거절하실 수 있습니다.', '/account.html#share', false, '함께 쓰기', eid, eid)
    on conflict do nothing;
  exception when others then null;
  end;
  return jsonb_build_object('ok', true, 'id', rid);
end $fn$;

create or replace function public.ds_share_respond(p_request uuid, p_accept boolean)
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); q record; eid text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into q from public.ds_share_requests where id = p_request and to_id = me and status = 'pending';
  if not found then raise exception 'NOT_FOUND'; end if;
  if not exists (select 1 from public.ds_links l where l.id = q.link_id and l.status = 'accepted' and me in (l.user_a, l.user_b)) then raise exception 'NOT_LINKED'; end if;
  update public.ds_share_requests set status = case when coalesce(p_accept, false) then 'accepted' else 'declined' end, answered_at = now() where id = q.id;
  if coalesce(p_accept, false) then   -- 수락한 본인의 공유를 켭니다(본인이 스위치를 켠 것과 같음)
    insert into public.ds_link_shares(link_id, owner_id, service_key, enabled, scope) values (q.link_id, me, q.service_key, true, '{}'::jsonb)
    on conflict (link_id, owner_id, service_key) do update set enabled = true, updated_at = now();
  end if;
  begin
    eid := 'share.answer:' || q.id;
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    values (q.from_id, 'os', 'event', left(public._ds_disp(me), 30) || ' 님이 ' || public._ds_share_label(q.service_key) || ' 공유 요청을 ' || case when coalesce(p_accept, false) then '수락했습니다' else '거절했습니다' end,
            case when coalesce(p_accept, false) then '이제 이분의 ' || public._ds_share_label(q.service_key) || ' 기록이 함께 보입니다.' else '하루 뒤에 다시 요청할 수 있습니다.' end, '/account.html#share', false, '함께 쓰기', eid, eid)
    on conflict do nothing;
  exception when others then null;
  end;
  return jsonb_build_object('ok', true, 'accepted', coalesce(p_accept, false));
end $fn$;

create or replace function public.ds_share_requests_list()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'incoming', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'link_id', q.link_id, 'service_key', q.service_key, 'name', public._ds_disp(q.from_id), 'created_at', q.created_at) order by q.created_at desc)
                            from public.ds_share_requests q where q.to_id = me and q.status = 'pending'), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(jsonb_build_object('link_id', q.link_id, 'service_key', q.service_key))
                            from public.ds_share_requests q where q.from_id = me and q.status = 'pending'), '[]'::jsonb));
end $fn$;

revoke all on function public.ds_share_request(uuid, text) from public, anon;
revoke all on function public.ds_share_respond(uuid, boolean) from public, anon;
revoke all on function public.ds_share_requests_list() from public, anon;
grant execute on function public.ds_share_request(uuid, text) to authenticated;
grant execute on function public.ds_share_respond(uuid, boolean) to authenticated;
grant execute on function public.ds_share_requests_list() to authenticated;
notify pgrst, 'reload schema';
select '1133 ok' as ok;
