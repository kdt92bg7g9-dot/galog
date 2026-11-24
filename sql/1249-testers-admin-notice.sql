-- 1249 테스터 지정(최고관리자) · 테스터에게만 공지(2026-11-24 대표 지시 「super admin 권한 설정에서 테스터 지정 · 지정한 테스터 대상으로 공지를 따로」)
-- 실행은 대표 「실행해」 뒤에만. 되돌리기: sql/1249-testers-admin-notice-rollback.sql
-- ✔ 운영 적용 2026-11-24(대표 「1249 실행해」). 확인(되돌림 시험): 테스터 공지 — 테스터 아닌 회원 0건 · 테스터 1건 보임, 알림도 테스터에게만.
-- 바뀌는 것: ① 공지 표(announcements)에 받는 사람 칸 audience('all' 기본 · 'testers') — 이미 있는 공지는 모두 'all' 그대로
--           ② 공지 읽기 규칙: 'testers' 공지는 테스터(시험 계정)와 최고관리자만 봄 ③ 새 공지 알림(알림 센터)도 'testers' 공지는 테스터에게만
--           ④ 최고관리자용 함수 admin_testers_list · admin_tester_set(회원 관리 화면에서 테스터 지정 · 해제)
-- 테스터 = ds_early_testers 에 넣은 계정 + 비공개 테스트 신청자(ds_submissions closed_test) + 최고관리자(1247 · 1248 과 같은 기준). 이용자 기록은 바꾸지 않습니다.

alter table public.announcements add column if not exists audience text not null default 'all';
alter table public.announcements drop constraint if exists announcements_audience_chk;
alter table public.announcements add constraint announcements_audience_chk check (audience in ('all', 'testers'));

create or replace function public._ds_is_tester(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p is not null and (
    exists (select 1 from public.ds_early_testers t where t.user_id = p)
    or exists (select 1 from public.ds_submissions s where s.user_id = p and s.category = 'closed_test')
    or exists (select 1 from public.user_roles r where r.user_id = p and r.role = 'super_admin'))
$$;
revoke all on function public._ds_is_tester(uuid) from public, anon, authenticated;

create or replace function public.ds_early_tester() returns boolean
language sql stable security definer set search_path = public as $$ select public._ds_is_tester(auth.uid()) $$;
revoke all on function public.ds_early_tester() from public, anon;
grant execute on function public.ds_early_tester() to authenticated;

drop policy if exists "announcements read" on public.announcements;
create policy "announcements read" on public.announcements for select
  using ((is_active = true and (audience = 'all' or public.ds_early_tester())) or public.datasmith_is_super_admin());

-- 새 공지 알림: 테스터 공지는 테스터에게만(이미 바꿨으면 건너뜀)
do $$ declare d text; begin
  d := pg_get_functiondef('public.datasmith_trig_announcements()'::regprocedure);
  if position('_ds_is_tester' in d) = 0 then
    d := replace(d, 'where public.datasmith_notif_channel_ok(u.id', 'where (NEW.audience is distinct from ''testers'' or public._ds_is_tester(u.id)) and public.datasmith_notif_channel_ok(u.id');
    if position('_ds_is_tester' in d) = 0 then raise exception 'trigger text not found'; end if;
    execute d;
  end if;
end $$;

create or replace function public.admin_testers_list()
returns table(user_id uuid, email text, note text, added_at timestamptz, source text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return query
    select x.user_id, x.em, x.note, x.at, x.src from (
      select t.user_id, left(u.email, 2) || '***@' || split_part(u.email, '@', 2) em, t.note, t.added_at at, 'manual'::text src
        from public.ds_early_testers t join auth.users u on u.id = t.user_id
      union all
      select s.user_id, left(u.email, 2) || '***@' || split_part(u.email, '@', 2), null::text, s.created_at, 'closed_test'::text
        from public.ds_submissions s join auth.users u on u.id = s.user_id
       where s.category = 'closed_test' and not exists (select 1 from public.ds_early_testers t2 where t2.user_id = s.user_id)) x
    order by x.at desc;
end $$;
revoke all on function public.admin_testers_list() from public, anon;
grant execute on function public.admin_testers_list() to authenticated;

create or replace function public.admin_tester_set(p_user uuid, p_on boolean, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_on then insert into public.ds_early_testers (user_id, note) values (p_user, left(coalesce(p_note, '관리자 지정'), 200)) on conflict (user_id) do nothing;
  else delete from public.ds_early_testers where user_id = p_user; end if;
  return json_build_object('ok', true, 'on', p_on);
end $$;
revoke all on function public.admin_tester_set(uuid, boolean, text) from public, anon;
grant execute on function public.admin_tester_set(uuid, boolean, text) to authenticated;
