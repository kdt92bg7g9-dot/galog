-- =====================================================================
-- DATASMITH v3.03.0 — 1053-live-chat.sql  (실시간 채팅 문의 — 선택)
-- ■ 하는 일
--   1) ds_chat_conversations · ds_chat_messages 표: 로그인한 회원의 1:1 문의 대화와 메시지
--      · 회원은 자기 대화만, 최고관리자(livera_is_super_admin)만 전체를 볼 수 있습니다(RLS).
--      · 표에 직접 쓰기는 막고, 아래 함수로만 기록합니다(보낸 사람·시간을 서버가 정함).
--   2) 회원 함수: ds_chat_start(새 대화) · ds_chat_send(보내기) · ds_chat_read(읽음) · ds_chat_close(종료) · ds_chat_delete(내 문의 내역 삭제)
--   3) 알림: 새 문의/답변 후 추가 문의 → 최고관리자 알림 센터(클릭 시 /admin-chat.html?c=대화) ·
--            관리자 답변 → 회원 알림 센터 + 이메일(15분 주기 발송기, 문의 답변은 꼭 필요한 알림이라 이메일 기본 발송)
--   4) 최고관리자 함수: ds_chat_admin_list(목록·이메일) · ds_chat_stats(문의 분석)
--   5) 실시간: 두 표를 supabase_realtime 발행에 추가(없으면 화면이 몇 초마다 새로 확인)
-- ■ 건드리지 않는 것: 기존 표·함수·서비스 데이터. ■ 재실행 안전. ■ 되돌리기: sql/1053-live-chat-rollback.sql
-- ■ 개인정보: 대화 내용·문의 유형·시작한 화면 주소만 저장(탈퇴 시 함께 삭제). 화면에 「연락처·계좌·비밀번호를 적지 마세요」 안내.
-- =====================================================================
do $$ begin
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(livera_is_super_admin)가 필요합니다.'; end if;
  if to_regclass('public.livera_notifications') is null then raise exception '먼저 통합 알림 표(livera_notifications, sql/930)가 필요합니다.'; end if;
end $$;

-- 1) 표 ----------------------------------------------------------------
create table if not exists public.ds_chat_conversations (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  topic             text not null default 'etc' check (topic in ('howto','bug','billing','account','idea','etc')),
  service           text check (service is null or service ~ '^[a-z]{2,20}$'),
  page              text check (page is null or char_length(page) <= 200),
  status            text not null default 'open' check (status in ('open','answered','closed')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  last_user_at      timestamptz,
  last_admin_at     timestamptz,
  first_response_at timestamptz,
  user_unread       int not null default 0,
  admin_unread      int not null default 0
);
create index if not exists ds_chat_conv_user on public.ds_chat_conversations(user_id, updated_at desc);
create index if not exists ds_chat_conv_status on public.ds_chat_conversations(status, updated_at desc);

create table if not exists public.ds_chat_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ds_chat_conversations(id) on delete cascade,
  sender          text not null check (sender in ('user','admin','system')),
  author_id       uuid references auth.users(id) on delete set null,
  body            text not null check (char_length(body) between 1 and 2000),
  created_at      timestamptz not null default now()
);
create index if not exists ds_chat_msg_conv on public.ds_chat_messages(conversation_id, created_at);

alter table public.ds_chat_conversations enable row level security;
alter table public.ds_chat_messages enable row level security;
revoke all on public.ds_chat_conversations from anon, authenticated;
revoke all on public.ds_chat_messages from anon, authenticated;
grant select on public.ds_chat_conversations to authenticated;   -- 읽기만(아래 정책으로 본인/최고관리자 제한)
grant select on public.ds_chat_messages to authenticated;

drop policy if exists ds_chat_conv_read on public.ds_chat_conversations;
create policy ds_chat_conv_read on public.ds_chat_conversations for select to authenticated
  using (user_id = auth.uid() or public.livera_is_super_admin());
drop policy if exists ds_chat_msg_read on public.ds_chat_messages;
create policy ds_chat_msg_read on public.ds_chat_messages for select to authenticated
  using (exists (select 1 from public.ds_chat_conversations c where c.id = conversation_id
                  and (c.user_id = auth.uid() or public.livera_is_super_admin())));

-- 2) 알림 종류 카탈로그 ----------------------------------------------------
do $$ begin
  if to_regclass('public.livera_notif_events') is not null then
    insert into public.livera_notif_events(service, category, event_key, label) values
      ('os', '실시간 문의', 'chat.reply', '문의 답변 도착'),
      ('os', '실시간 문의', 'chat.new',   '새 실시간 문의(관리자)')
    on conflict (service, category, event_key) do update set label = excluded.label;
  end if;
end $$;

-- 알림 넣기(실패해도 채팅은 계속) — 기존 공통 헬퍼(livera_notif_insert, sql/980)가 있으면 사용, 없으면 기본 컬럼으로
create or replace function public.ds_chat_notify(p_to uuid, p_event text, p_title text, p_body text, p_href text, p_eid text)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  if p_to is null then return; end if;
  begin
    if to_regprocedure('public.livera_notif_insert(uuid,text,text,text,text,text,text,uuid)') is not null then
      perform public.livera_notif_insert(p_to, 'os', p_title, p_body, p_href, '실시간 문의', p_eid, auth.uid());
    else
      insert into public.livera_notifications(user_id, svc, title, body, href) values (p_to, 'os', p_title, p_body, p_href);
    end if;
  exception when others then return; end;
end $fn$;
revoke all on function public.ds_chat_notify(uuid,text,text,text,text,text) from public, anon, authenticated;

-- 3) 회원·관리자 공용 함수 ---------------------------------------------------
-- 새 대화 시작(첫 메시지 포함)
create or replace function public.ds_chat_start(p_topic text, p_body text, p_service text default null, p_page text default null)
returns uuid language plpgsql security definer set search_path = public as $fn$
declare me uuid := auth.uid(); cid uuid; b text := btrim(coalesce(p_body,'')); a record; pv text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if b = '' then raise exception 'EMPTY'; end if;
  if char_length(b) > 2000 then raise exception 'TOO_LONG'; end if;
  if p_topic not in ('howto','bug','billing','account','idea','etc') then p_topic := 'etc'; end if;
  if p_service is not null and p_service !~ '^[a-z]{2,20}$' then p_service := null; end if;
  if (select count(*) from public.ds_chat_conversations where user_id = me and created_at > now() - interval '1 day') >= 5 then
    raise exception 'RATE_LIMIT';
  end if;
  insert into public.ds_chat_conversations(user_id, topic, service, page, status, last_user_at, admin_unread)
    values (me, p_topic, p_service, left(p_page, 200), 'open', now(), 1) returning id into cid;
  insert into public.ds_chat_messages(conversation_id, sender, author_id, body) values (cid, 'user', me, b);
  pv := left(regexp_replace(b, '\s+', ' ', 'g'), 80);
  for a in select ur.user_id from public.user_roles ur where ur.role = 'super_admin' loop
    perform public.ds_chat_notify(a.user_id, 'chat.new', '[실시간 문의] 새 문의가 왔어요', pv, '/admin-chat.html?c=' || cid, 'os:chat.new:' || cid || ':start');
  end loop;
  return cid;
end $fn$;

-- 메시지 보내기 — 대화 주인이면 회원, 최고관리자면 관리자 메시지
create or replace function public.ds_chat_send(p_conv uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $fn$
declare me uuid := auth.uid(); c public.ds_chat_conversations; b text := btrim(coalesce(p_body,'')); mid uuid; who text; a record; pv text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if b = '' then raise exception 'EMPTY'; end if;
  if char_length(b) > 2000 then raise exception 'TOO_LONG'; end if;
  select * into c from public.ds_chat_conversations where id = p_conv for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if c.user_id = me then who := 'user';
  elsif public.livera_is_super_admin() then who := 'admin';
  else raise exception 'NO_PERMISSION'; end if;
  if who = 'user' and (select count(*) from public.ds_chat_messages m join public.ds_chat_conversations x on x.id = m.conversation_id
                        where x.user_id = me and m.sender = 'user' and m.created_at > now() - interval '5 minutes') >= 20 then
    raise exception 'RATE_LIMIT';
  end if;
  insert into public.ds_chat_messages(conversation_id, sender, author_id, body) values (p_conv, who, me, b) returning id into mid;
  pv := left(regexp_replace(b, '\s+', ' ', 'g'), 80);
  if who = 'user' then
    update public.ds_chat_conversations set status = 'open', updated_at = now(), last_user_at = now(), admin_unread = admin_unread + 1 where id = p_conv;
    if c.status <> 'open' then   -- 답변 뒤 다시 묻거나 종료된 대화를 다시 열 때만 관리자에게 알림(메시지마다 알리지 않음)
      for a in select ur.user_id from public.user_roles ur where ur.role = 'super_admin' loop
        perform public.ds_chat_notify(a.user_id, 'chat.new', '[실시간 문의] 추가 문의가 왔어요', pv, '/admin-chat.html?c=' || p_conv, 'os:chat.new:' || p_conv || ':' || mid);
      end loop;
    end if;
  else
    update public.ds_chat_conversations set status = 'answered', updated_at = now(), last_admin_at = now(),
      first_response_at = coalesce(first_response_at, now()), user_unread = user_unread + 1, admin_unread = 0 where id = p_conv;
    -- 회원 알림(30분에 한 번까지 — 연달아 답해도 메일이 여러 통 가지 않게)
    perform public.ds_chat_notify(c.user_id, 'chat.reply', '[DATASMITH] 문의에 답변이 도착했어요', pv, '/support.html#chat',
      'os:chat.reply:' || p_conv || ':' || floor(extract(epoch from now()) / 1800)::bigint);
  end if;
  return mid;
end $fn$;

-- 읽음 처리(보는 쪽의 안 읽음 수를 0으로)
create or replace function public.ds_chat_read(p_conv uuid)
returns void language plpgsql security definer set search_path = public as $fn$
declare me uuid := auth.uid(); c public.ds_chat_conversations;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into c from public.ds_chat_conversations where id = p_conv;
  if not found then return; end if;
  if c.user_id = me then update public.ds_chat_conversations set user_unread = 0 where id = p_conv;
  elsif public.livera_is_super_admin() then update public.ds_chat_conversations set admin_unread = 0 where id = p_conv;
  end if;
end $fn$;

-- 대화 종료(회원·관리자 모두 가능, 다시 보내면 자동으로 열림)
create or replace function public.ds_chat_close(p_conv uuid)
returns void language plpgsql security definer set search_path = public as $fn$
declare me uuid := auth.uid(); c public.ds_chat_conversations;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into c from public.ds_chat_conversations where id = p_conv;
  if not found then raise exception 'NOT_FOUND'; end if;
  if c.user_id <> me and not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  update public.ds_chat_conversations set status = 'closed', updated_at = now() where id = p_conv;
  insert into public.ds_chat_messages(conversation_id, sender, author_id, body)
    values (p_conv, 'system', me, case when c.user_id = me then '회원이 대화를 종료했어요.' else '상담이 종료되었어요. 더 궁금한 점이 있으면 이어서 보내 주세요.' end);
end $fn$;

-- 4) 최고관리자 전용 ---------------------------------------------------------
create or replace function public.ds_chat_admin_list(p_status text default null, p_limit int default 200)
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return coalesce((select jsonb_agg(row_to_json(t) order by t.admin_unread > 0 desc, t.updated_at desc) from (
    select c.id, c.user_id, u.email, c.topic, c.service, c.page, c.status, c.created_at, c.updated_at,
           c.first_response_at, c.admin_unread, c.user_unread,
           (select m.body from public.ds_chat_messages m where m.conversation_id = c.id order by m.created_at desc limit 1) as last_body,
           (select m.sender from public.ds_chat_messages m where m.conversation_id = c.id order by m.created_at desc limit 1) as last_sender,
           (select count(*) from public.ds_chat_messages m where m.conversation_id = c.id) as msg_count
      from public.ds_chat_conversations c left join auth.users u on u.id = c.user_id
     where p_status is null or c.status = p_status
     order by c.updated_at desc limit greatest(1, least(coalesce(p_limit, 200), 1000))) t), '[]'::jsonb);
end $fn$;

-- 문의 분석: 기간(일) 안의 대화 기준
create or replace function public.ds_chat_stats(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365))); r jsonb;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  with cv as (select * from public.ds_chat_conversations where created_at >= since)
  select jsonb_build_object(
    'days', p_days,
    'total', (select count(*) from cv),
    'open', (select count(*) from public.ds_chat_conversations where status = 'open'),
    'answered_rate', (select case when count(*) = 0 then null else round(100.0 * count(first_response_at) / count(*), 1) end from cv),
    'avg_first_min', (select round(avg(extract(epoch from first_response_at - created_at)) / 60.0, 1) from cv where first_response_at is not null),
    'median_first_min', (select round((percentile_cont(0.5) within group (order by extract(epoch from first_response_at - created_at)) / 60.0)::numeric, 1) from cv where first_response_at is not null),
    'users', (select count(distinct user_id) from cv),
    'messages', (select count(*) from public.ds_chat_messages m join cv on cv.id = m.conversation_id where m.sender <> 'system'),
    'by_topic', coalesce((select jsonb_object_agg(topic, n) from (select topic, count(*) n from cv group by topic) x), '{}'::jsonb),
    'by_service', coalesce((select jsonb_object_agg(coalesce(service, 'home'), n) from (select service, count(*) n from cv group by service) x), '{}'::jsonb),
    'by_day', coalesce((select jsonb_object_agg(d, n) from (select to_char(created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') d, count(*) n from cv group by 1) x), '{}'::jsonb),
    'by_hour', coalesce((select jsonb_object_agg(h, n) from (select extract(hour from created_at at time zone 'Asia/Seoul')::int h, count(*) n from cv group by 1) x), '{}'::jsonb),
    'texts', coalesce((select jsonb_agg(m.body) from (select m.body from public.ds_chat_messages m join cv on cv.id = m.conversation_id
                         where m.sender = 'user' order by m.created_at desc limit 1000) m), '[]'::jsonb)
  ) into r;
  return r;
end $fn$;


-- 내 문의 내역 삭제(회원 본인만 — 대화와 메시지가 모두 지워지며 되돌릴 수 없음)
create or replace function public.ds_chat_delete(p_conv uuid)
returns void language plpgsql security definer set search_path = public as $fn$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.ds_chat_conversations where id = p_conv and user_id = me) then raise exception 'NOT_FOUND'; end if;
  delete from public.ds_chat_conversations where id = p_conv and user_id = me;   -- 메시지는 함께 삭제(on delete cascade)
end $fn$;
revoke all on function public.ds_chat_delete(uuid) from public, anon;
grant execute on function public.ds_chat_delete(uuid) to authenticated;

grant execute on function public.ds_chat_start(text,text,text,text) to authenticated;
grant execute on function public.ds_chat_send(uuid,text) to authenticated;
grant execute on function public.ds_chat_read(uuid) to authenticated;
grant execute on function public.ds_chat_close(uuid) to authenticated;
grant execute on function public.ds_chat_admin_list(text,int) to authenticated;
grant execute on function public.ds_chat_stats(int) to authenticated;
revoke execute on function public.ds_chat_start(text,text,text,text) from anon;
revoke execute on function public.ds_chat_send(uuid,text) from anon;
revoke execute on function public.ds_chat_read(uuid) from anon;
revoke execute on function public.ds_chat_close(uuid) from anon;
revoke execute on function public.ds_chat_admin_list(text,int) from anon;
revoke execute on function public.ds_chat_stats(int) from anon;

-- 5) 실시간(있으면) ---------------------------------------------------------
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.ds_chat_messages; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.ds_chat_conversations; exception when duplicate_object then null; end;
  end if;
end $$;
