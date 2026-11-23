-- 1243 · 모임 공간 · 함께 모으기 (2026-11-23 대표 지시 「가족은 그대로 두고 모임을 더하기 · 곗돈처럼 모임이나 가족이 돈 모을 때」)
-- · 모임 공간은 가족 공간과 같은 틀(biz_profiles · template_key 'family')을 씁니다. 모임 여부는 biz_profiles.link_settings 의 club 값(true)
--   — 이미 있는 칸이라 표는 바꾸지 않습니다. 화면(장부)이 공간을 만들 때 넣고, 만든 사람만 바꿀 수 있습니다(지금 규칙 그대로).
-- · 함께 모으기: 새 표 둘(ds_pools · ds_pool_paid) + 함수만. 표는 직접 읽지 못하고 함수로만 다룹니다(RLS 켜고 규칙 없음).
--   - 모으기를 만들고 고치고 끝내는 것은 공간을 만든 사람(총무)만.
--   - 「냈음」은 본인 것은 본인이, 모두의 것은 만든 사람이 표시 · 취소. 누가 언제 표시했는지 남김.
--   - 본인이 「냈음」을 누르면 만든 사람에게 알림 한 줄(설정에서 끌 수 있음).
--   - 정한 날(매달 며칠 — 그달에 없는 날이면 말일) 오전 10시쯤 구성원 모두에게 「모으는 날」 알림 한 번. 아직 안 낸 사람만 골라 보내지 않음.
-- · 가록은 기록만 합니다 — 돈을 맡거나 옮기지 않습니다. 순번 · 이자 계산은 두지 않습니다.
-- · 함께 고침: 주고받은 돈 상대 목록의 관계 이름(가족 · 모임 공간 구성원이 「사업」으로 보이던 것), 요청 알림 주소(/semteo/ → /ledger/).
-- · 이용자 기록은 바꾸거나 지우지 않습니다. 공간(장부)을 지우거나 회원이 탈퇴하면 모으기 · 표시 줄도 함께 지워집니다(외래 키 연쇄 삭제).
-- 되돌리기: sql/1243-space-club-pool-rollback.sql
begin;

create table if not exists public.ds_pools (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  per_amount numeric(14,0) not null check (per_amount > 0 and per_amount < 100000000),
  pay_day int not null check (pay_day between 1 and 31),
  goal numeric(14,0) check (goal is null or (goal > 0 and goal < 10000000000)),
  start_ym text not null check (start_ym ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  ended boolean not null default false,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ds_pools_profile_idx on public.ds_pools(profile_id);

create table if not exists public.ds_pool_paid (
  id uuid primary key default gen_random_uuid(),
  pool_id uuid not null references public.ds_pools(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  ym text not null check (ym ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount numeric(14,0) not null check (amount >= 0 and amount < 100000000),
  checked_by uuid references auth.users(id) on delete set null,
  checked_at timestamptz not null default now(),
  unique (pool_id, member_id, ym)
);
create index if not exists ds_pool_paid_pool_idx on public.ds_pool_paid(pool_id);

alter table public.ds_pools enable row level security;
alter table public.ds_pool_paid enable row level security;
revoke all on public.ds_pools, public.ds_pool_paid from anon, authenticated;

-- 공간 구성원(만든 사람 + 참여한 사람)
create or replace function public._ds_pool_members(p_profile uuid)
returns table (uid uuid, name text, owner boolean)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select p.user_id, left(public._ds_disp(p.user_id), 30), true from public.biz_profiles p where p.id = p_profile
  union all
  select m.user_id, left(coalesce(nullif(m.display_name, ''), public._ds_disp(m.user_id)), 30), false
    from public.biz_members m join public.biz_profiles p on p.id = m.profile_id
   where m.profile_id = p_profile and m.user_id is not null and m.user_id <> p.user_id;
$$;

-- 공간의 모으기 · 표시 · 구성원
create or replace function public.ds_pool_list(p_profile uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare me uuid := auth.uid(); own uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select user_id into own from public.biz_profiles where id = p_profile and template_key = 'family';
  if own is null or not public.biz_can(p_profile, '*', 'view') then raise exception 'not_member'; end if;
  return jsonb_build_object(
    'owner', own = me,
    'members', coalesce((select jsonb_agg(jsonb_build_object('uid', uid, 'name', name, 'owner', owner)) from public._ds_pool_members(p_profile)), '[]'::jsonb),
    'pools', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'per', per_amount, 'day', pay_day, 'goal', goal, 'start', start_ym, 'ended', ended) order by ended, created_at)
                         from public.ds_pools where profile_id = p_profile), '[]'::jsonb),
    'paid', coalesce((select jsonb_agg(jsonb_build_object('pool', d.pool_id, 'uid', d.member_id, 'ym', d.ym, 'amt', d.amount, 'by', d.checked_by, 'at', d.checked_at))
                        from public.ds_pool_paid d join public.ds_pools p on p.id = d.pool_id where p.profile_id = p_profile), '[]'::jsonb));
end $$;

-- 모으기 만들기 · 고치기 · 끝내기(만든 사람만)
create or replace function public.ds_pool_save(p_profile uuid, p_id uuid, p_name text, p_per numeric, p_day int, p_goal numeric, p_start text, p_ended boolean default false)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare me uuid := auth.uid(); nid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.biz_profiles where id = p_profile and user_id = me and template_key = 'family') then raise exception 'not_owner'; end if;
  if p_id is null then
    if (select count(*) from public.ds_pools where profile_id = p_profile and not ended) >= 10 then raise exception 'too_many'; end if;
    insert into public.ds_pools (profile_id, name, per_amount, pay_day, goal, start_ym, created_by)
    values (p_profile, left(btrim(p_name), 30), p_per, p_day, nullif(p_goal, 0), p_start, me) returning id into nid;
  else
    update public.ds_pools set name = left(btrim(p_name), 30), per_amount = p_per, pay_day = p_day, goal = nullif(p_goal, 0), start_ym = p_start, ended = coalesce(p_ended, false), updated_at = now()
     where id = p_id and profile_id = p_profile returning id into nid;
    if nid is null then raise exception 'not_found'; end if;
  end if;
  return jsonb_build_object('ok', true, 'id', nid);
end $$;

-- 「냈음」 표시 · 취소(본인 것은 본인, 모두의 것은 만든 사람)
create or replace function public.ds_pool_check(p_pool uuid, p_member uuid, p_ym text, p_on boolean)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare me uuid := auth.uid(); pl public.ds_pools; own uuid; amt numeric; lid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into pl from public.ds_pools where id = p_pool;
  if pl.id is null then raise exception 'not_found'; end if;
  select user_id into own from public.biz_profiles where id = pl.profile_id;
  if not exists (select 1 from public._ds_pool_members(pl.profile_id) m where m.uid = p_member) then raise exception 'not_member'; end if;
  if not (me = own or (me = p_member and public.biz_can(pl.profile_id, '*', 'view'))) then raise exception 'not_allowed'; end if;
  if p_ym !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'bad_month'; end if;
  if not p_on then
    delete from public.ds_pool_paid where pool_id = p_pool and member_id = p_member and ym = p_ym;
    return jsonb_build_object('ok', true, 'on', false);
  end if;
  amt := pl.per_amount;
  insert into public.ds_pool_paid (pool_id, member_id, ym, amount, checked_by) values (p_pool, p_member, p_ym, amt, me)
    on conflict (pool_id, member_id, ym) do nothing returning id into lid;
  if lid is not null and me <> own and public.datasmith_notif_channel_ok(own, 'asset', '공유 및 협업', 'pool.paid', 'in_app') then
    insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
    values (own, 'asset', 'event', left(public._ds_disp(me), 30) || ' 님이 「' || pl.name || '」에 냈음을 표시했습니다',
            to_char(to_date(p_ym || '-01', 'YYYY-MM-DD'), 'FMMM') || '월 · ' || to_char(amt, 'FM999,999,999') || '원',
            '/ledger/?go=pool&p=' || pl.profile_id, false, '공유 및 협업', 'pool.paid', 'pool.paid:' || lid, me)
    on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true, 'on', true);
end $$;

-- 정한 날 알림(매시간 돌려도 하루 한 번만 — 오전 10시대에만, 같은 달 같은 사람에게 한 줄)
create or replace function public.ds_pool_due_notifications(p_now timestamptz default now())
returns integer language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_local timestamp := p_now at time zone 'Asia/Seoul'; v_today date := v_local::date; n int := 0; c int; pl record; m record; dd int; ym text;
begin
  if extract(hour from v_local) <> 10 then return 0; end if;
  ym := to_char(v_today, 'YYYY-MM');
  for pl in select * from public.ds_pools where not ended and start_ym <= ym loop
    dd := least(pl.pay_day, extract(day from (date_trunc('month', v_today) + interval '1 month - 1 day'))::int);
    if extract(day from v_today)::int <> dd then continue; end if;
    for m in select * from public._ds_pool_members(pl.profile_id) loop
      if not public.datasmith_notif_channel_ok(m.uid, 'asset', '공유 및 협업', 'pool.due', 'in_app') then continue; end if;
      insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
      values (m.uid, 'asset', 'event', '이번 달 「' || pl.name || '」 모으는 날입니다',
              '한 사람 ' || to_char(pl.per_amount, 'FM999,999,999') || '원 · 냈다면 장부에서 「냈음」을 눌러 두시길 바랍니다.',
              '/ledger/?go=pool&p=' || pl.profile_id, false, '공유 및 협업', 'pool.due', 'pool.due:' || pl.id || ':' || ym || ':' || m.uid)
      on conflict do nothing;
      get diagnostics c = row_count; n := n + c;
    end loop;
  end loop;
  return n;
end $$;

revoke all on function public._ds_pool_members(uuid), public.ds_pool_list(uuid), public.ds_pool_save(uuid, uuid, text, numeric, int, numeric, text, boolean),
  public.ds_pool_check(uuid, uuid, text, boolean), public.ds_pool_due_notifications(timestamptz) from public, anon, authenticated;
grant execute on function public.ds_pool_list(uuid), public.ds_pool_save(uuid, uuid, text, numeric, int, numeric, text, boolean), public.ds_pool_check(uuid, uuid, text, boolean) to authenticated;
grant execute on function public.ds_pool_due_notifications(timestamptz) to service_role;

insert into public.datasmith_notif_events(service, category, event_key, label) values
  ('asset', '공유 및 협업', 'pool.due',  '가족 · 모임 공간의 함께 모으는 날'),
  ('asset', '공유 및 협업', 'pool.paid', '함께 모으기에 구성원이 「냈음」을 표시')
on conflict do nothing;

-- 주고받은 돈: 상대 목록의 관계 이름 바로잡기(가족 · 모임 공간 구성원이 「사업」으로 보이던 것)
create or replace function public.ds_give_people()
returns table (uid uuid, name text, rel text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  with me as (select auth.uid() u), p as (
    select l.member_id x, '가족' r from datasmith_asset.household_links l, me where l.owner_id = me.u
    union select l.owner_id, '가족' from datasmith_asset.household_links l, me where l.member_id = me.u
    union select l.member_id, '가족' from public.household_links l, me where l.owner_id = me.u
    union select l.owner_id, '가족' from public.household_links l, me where l.member_id = me.u
    union select m.user_id, case when b.template_key = 'family' then case when coalesce(b.link_settings->>'club', '') = 'true' then '모임' else '가족' end else '사업' end
            from public.biz_members m join public.biz_profiles b on b.id = m.profile_id, me where b.user_id = me.u and m.user_id is not null
    union select b.user_id, case when b.template_key = 'family' then case when coalesce(b.link_settings->>'club', '') = 'true' then '모임' else '가족' end else '사업' end
            from public.biz_members m join public.biz_profiles b on b.id = m.profile_id, me where m.user_id = me.u
    union select m2.user_id, case when b.template_key = 'family' then case when coalesce(b.link_settings->>'club', '') = 'true' then '모임' else '가족' end else '사업' end
            from public.biz_members m join public.biz_members m2 on m2.profile_id = m.profile_id join public.biz_profiles b on b.id = m.profile_id, me where m.user_id = me.u and m2.user_id is not null
    union select pm.user_id, '돌봄' from datasmith_pet.pets pt join datasmith_pet.pet_members pm on pm.pet_id = pt.id, me where pt.owner_id = me.u
    union select pt.owner_id, '돌봄' from datasmith_pet.pets pt join datasmith_pet.pet_members pm on pm.pet_id = pt.id, me where pm.user_id = me.u
  )
  select p.x, left(public._ds_disp(p.x), 30), string_agg(distinct p.r, ' · ')
    from p, me where p.x is not null and p.x <> me.u and me.u is not null
   group by p.x;
$$;
revoke all on function public.ds_give_people() from public, anon;
grant execute on function public.ds_give_people() to authenticated;

-- 주고받은 돈 요청 알림의 주소를 지금 장부 주소로(예전 /semteo/ — 맨 위 404 가 옮겨 주던 것)
create or replace function public.ds_give_share(p_entry uuid, p_peer uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare me uuid := auth.uid(); e public.envelope_entries; lid uuid; t text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into e from public.envelope_entries where id = p_entry and user_id = me;
  if e.id is null then raise exception 'not_owner'; end if;
  if not exists (select 1 from public.ds_give_people() g where g.uid = p_peer) then raise exception 'not_linked'; end if;
  insert into public.ds_give_links (entry_id, owner_id, peer_id) values (p_entry, me, p_peer)
    on conflict (entry_id, peer_id) do nothing returning id into lid;
  if lid is null then return jsonb_build_object('ok', true, 'already', true); end if;
  t := case when e.kind = 'etc' and e.kind_label is not null then e.kind_label else '경조사' end;
  insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
  values (p_peer, 'asset', 'event', left(public._ds_disp(me), 30) || ' 님이 주고받은 돈을 기록했습니다',
          t || ' ' || to_char(e.amount, 'FM999,999,999,999') || '원 · 내 주고받은 돈에도 추가하시겠습니까?',
          '/ledger/?give=req', true, '공유 및 협업', 'givereq:' || lid, 'givereq:' || lid, me)
  on conflict do nothing;
  return jsonb_build_object('ok', true, 'id', lid);
end $$;
create or replace function public.ds_give_shared()
returns table (link_id uuid, entry_id uuid, owner_id uuid, owner_name text, kind text, kind_label text, direction text, amount bigint, event_date date, memo text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select l.id, e.id, l.owner_id, left(public._ds_disp(l.owner_id), 30), e.kind,
         case when e.kind = 'etc' and e.kind_label = '빌린 돈' then '빌려준 돈'
              when e.kind = 'etc' and e.kind_label = '빌려준 돈' then '빌린 돈'
              when e.kind = 'etc' and e.kind_label = '대신 낸 돈' then '빌린 돈'
              else e.kind_label end,
         case when e.direction = 'in' then 'out' else 'in' end,
         e.amount, e.event_date, e.memo
    from public.ds_give_links l join public.envelope_entries e on e.id = l.entry_id
   where l.peer_id = auth.uid() and l.status = 'accepted'
   order by e.event_date desc limit 2000;
$$;

-- 기록한 사람: 내 기록을 누구와 함께 보는지
create or replace function public.ds_give_my_links()
returns table (entry_id uuid, peer_id uuid, peer_name text, status text)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select l.entry_id, l.peer_id, left(public._ds_disp(l.peer_id), 30), l.status
    from public.ds_give_links l where l.owner_id = auth.uid() order by l.created_at desc limit 3000;
$$;

revoke all on function public.ds_give_people(), public.ds_give_share(uuid, uuid), public.ds_give_requests(), public.ds_give_respond(uuid, boolean), public.ds_give_shared(), public.ds_give_my_links() from public, anon;
grant execute on function public.ds_give_people(), public.ds_give_share(uuid, uuid), public.ds_give_requests(), public.ds_give_respond(uuid, boolean), public.ds_give_shared(), public.ds_give_my_links() to authenticated;

commit;


commit;

-- 매일 정한 날 알림(오전 10시대 — 함수 안에서 시각을 다시 봄). 휴대폰 알림은 매시 17분 notify-run 이 보냅니다.
select cron.unschedule('ds-pool-due') where exists (select 1 from cron.job where jobname = 'ds-pool-due');
select cron.schedule('ds-pool-due', '7 1 * * *', 'select public.ds_pool_due_notifications()');

select '1243 space club pool ok' as ok;
