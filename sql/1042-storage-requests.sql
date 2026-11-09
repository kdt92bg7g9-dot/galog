-- =====================================================================
-- DATASMITH v2.94.0 — 1042-storage-requests.sql  (선택 · 추가 용량 신청 + 관리자 사용량 집계·관리)
-- ■ 하는 일
--   1) 이용자가 「내 계정 > 저장 용량」에서 추가 용량(파일 칸)을 신청: request_storage_extra(gb, 메모), 내 신청 내역 my_storage_requests()
--      · 결제 기능은 연결돼 있지 않습니다. 신청 → 최고관리자 승인 → 추가 용량 반영(만료일 선택) 순서입니다. 요금은 이 SQL에 없습니다.
--      · 신청은 한 번에 1건만 대기 가능(중복 방지), 1~100GB.
--   2) ADMIN CONSOLE(최고관리자)
--      · admin_storage_summary(): 전체 이용자 수·등급별 인원·최근 접속 500명 사용량 합계
--      · admin_storage_list(검색어, 개수): 이용자별 사용량·기본/추가 용량·만료일(이메일 검색)
--      · admin_storage_requests(): 대기 중 신청 목록 / admin_storage_resolve(id, 승인여부, 일수, 메모)
-- ■ 건드리지 않는 것: 기존 데이터·함수(1035 의 admin_storage_set_extra 그대로 사용). 새 표 1개·함수 6개만 추가.
-- ■ 선행: 1035. 재실행 안전.  ■ 되돌리기: sql/1042-storage-requests-rollback.sql
-- =====================================================================
-- 이미 예전 버전으로 표가 만들어져 있던 경우(데이터 칸이 0 으로 남음) 바로잡기: 0 인 칸만 기본값으로 채움(직접 고친 값은 건드리지 않음)
update public.livera_storage_plans p set db_quota_bytes = v.d
from (values ('free',31457280::bigint),('plus',104857600),('premium',314572800),('elite',629145600),('business',1073741824),('master',2147483648),('super',5368709120)) v(t,d)
where p.tier = v.t and p.db_quota_bytes = 0;

create table if not exists public.livera_storage_requests (
  id          bigserial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  add_bytes   bigint not null check (add_bytes > 0 and add_bytes <= 107374182400),
  note        text not null default '',
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note  text not null default '',
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index if not exists livera_storage_requests_one_pending on public.livera_storage_requests(user_id) where status = 'pending';
alter table public.livera_storage_requests enable row level security;
revoke all on public.livera_storage_requests from anon, authenticated;

create or replace function public.request_storage_extra(p_gb int, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_gb is null or p_gb < 1 or p_gb > 100 then raise exception 'invalid_size'; end if;
  if exists (select 1 from public.livera_storage_requests where user_id = uid and status = 'pending') then raise exception 'already_pending'; end if;
  insert into public.livera_storage_requests(user_id, add_bytes, note) values (uid, p_gb::bigint * 1073741824, left(coalesce(p_note, ''), 300));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.my_storage_requests()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'gb', x.add_bytes / 1073741824, 'status', x.status, 'admin_note', x.admin_note, 'created_at', x.created_at) order by x.id desc)
    from (select * from public.livera_storage_requests where user_id = uid order by id desc limit 5) x), '[]'::jsonb);
end $$;

create or replace function public.admin_storage_requests()
returns table(r_id bigint, r_user uuid, r_email text, r_gb bigint, r_note text, r_created timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  return query select q.id, q.user_id, u.email::text, q.add_bytes / 1073741824, q.note, q.created_at
    from public.livera_storage_requests q join auth.users u on u.id = q.user_id where q.status = 'pending' order by q.id;
end $$;

-- 승인하면 그 사람의 파일 칸 추가 용량에 더해집니다(p_days 가 있으면 만료일 설정, 없으면 계속).
create or replace function public.admin_storage_resolve(p_id bigint, p_approve boolean, p_days int default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare q public.livera_storage_requests; cur public.livera_storage_extra;
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  select * into q from public.livera_storage_requests where id = p_id for update;
  if not found or q.status <> 'pending' then raise exception 'not_pending'; end if;
  if p_approve then
    select * into cur from public.livera_storage_extra where user_id = q.user_id;
    perform public.admin_storage_set_extra(q.user_id, coalesce(cur.extra_bytes, 0) + q.add_bytes, p_days, left(coalesce(nullif(p_note, ''), '추가 용량 신청 승인'), 200), coalesce(cur.extra_db_bytes, 0));
  end if;
  update public.livera_storage_requests set status = case when p_approve then 'approved' else 'rejected' end, admin_note = left(coalesce(p_note, ''), 200), resolved_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_storage_list(p_q text default '', p_limit int default 50)
returns table(r_user uuid, r_email text, r_tier text, r_db_used bigint, r_db_quota bigint, r_file_used bigint, r_file_quota bigint, r_extra bigint, r_extra_db bigint, r_expires timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  return query
    select a.id, a.email::text, coalesce(m.tier, 'free'),
           public.livera_storage_used(a.id, 'db'), public.livera_storage_quota(a.id, 'db'),
           public.livera_storage_used(a.id, 'file'), public.livera_storage_quota(a.id, 'file'),
           coalesce(e.extra_bytes, 0), coalesce(e.extra_db_bytes, 0), e.expires_at
    from (select id, email from auth.users
          where coalesce(p_q, '') = '' or email ilike '%' || replace(replace(p_q, '%', ''), '_', '') || '%'
          order by last_sign_in_at desc nulls last limit greatest(1, least(coalesce(p_limit, 50), 200))) a
    left join public.livera_memberships m on m.user_id = a.id
    left join public.livera_storage_extra e on e.user_id = a.id
    order by 4 + 6 desc;
end $$;

create or replace function public.admin_storage_summary()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  with s as (select a.id, coalesce(m.tier, 'free') tier from (select id from auth.users order by last_sign_in_at desc nulls last limit 500) a left join public.livera_memberships m on m.user_id = a.id),
       u as (select s.tier, public.livera_storage_used(s.id, 'db') du, public.livera_storage_used(s.id, 'file') fu, public.livera_storage_quota(s.id, 'db') dq, public.livera_storage_quota(s.id, 'file') fq from s)
  select jsonb_build_object(
    'users_total', (select count(*) from auth.users),
    'sampled', (select count(*) from u),
    'pending', (select count(*) from public.livera_storage_requests where status = 'pending'),
    'db_used', coalesce((select sum(du) from u), 0), 'file_used', coalesce((select sum(fu) from u), 0),
    'db_quota', coalesce((select sum(dq) from u), 0), 'file_quota', coalesce((select sum(fq) from u), 0),
    'by_tier', coalesce((select jsonb_agg(jsonb_build_object('tier', t.tier, 'users', t.n, 'db_used', t.du, 'file_used', t.fu) order by t.n desc) from (select tier, count(*) n, sum(du) du, sum(fu) fu from u group by tier) t), '[]'::jsonb)
  ) into r;
  return r;
end $$;

revoke all on function public.request_storage_extra(int, text), public.my_storage_requests(), public.admin_storage_requests(), public.admin_storage_resolve(bigint, boolean, int, text), public.admin_storage_list(text, int), public.admin_storage_summary() from public, anon;
grant execute on function public.request_storage_extra(int, text), public.my_storage_requests(), public.admin_storage_requests(), public.admin_storage_resolve(bigint, boolean, int, text), public.admin_storage_list(text, int), public.admin_storage_summary() to authenticated;
