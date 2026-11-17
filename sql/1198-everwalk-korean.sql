-- 1198 Everwalk 국내용 정리: 알림을 한국어로 · 구글 가입의 7일 체험 보류 · Tailstar 진행을 계정에 저장 (2026-11-17 대표 지시 「ㄱㄱ」)
-- ① ds_user_lang: Everwalk 계정도 한국어(계정 설정에서 영어를 고른 사람만 영어). everwalk.app 이 한국어 전용이 됐기 때문.
-- ② 투약 · 그루밍 알림: Everwalk 계정에 가던 영어 글을 한국어 글로(주소는 지금처럼 /care/). 알림을 새로 만들지 않고 글만 바뀜.
-- ③ everwalk_trial_hold(): everwalk.app 에서 구글로 막 가입한 계정(만든 지 20분 안 · 계정 정보 app = everwalk)이 부르면, 가입 순간 자동으로 시작된 DATASMITH 7일 체험을
--    시작 전 상태로 돌려 둠(체험 사용 표시와 체험으로 받은 이용 권한만 — 돈을 내고 받은 권한 · 플랜 · 기록은 건드리지 않음). 이메일로 가입한 Everwalk 계정과 같은 상태가 됨.
-- ④ everwalk_tailstar: Tailstar 진행(레벨 · 별 · 스테이지 · 꾸미기 · 칭호)을 계정에 한 줄로 저장. 본인만 읽고 쓸 수 있음. 계정을 지우면 함께 사라짐.
-- 이미 보낸 알림 · 이용자 기록은 바꾸지 않습니다. 재실행 안전. 되돌리기: sql/1198-everwalk-korean-rollback.sql
begin;
create or replace function public.ds_user_lang(p_uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when (select prefs->>'lang' from public.datasmith_user_prefs where user_id = p_uid) = 'en' then 'en' else 'kr' end;
$$;
revoke all on function public.ds_user_lang(uuid) from public, anon;

do $do$
declare def text; a text; pairs text[][] := array[
  ['public.ds_pet_med_due_notifications(timestamptz)', $x$case when v_ew then to_char(slot, 'FMHH12:MI AM')$x$, $x$case when false then to_char(slot, 'FMHH12:MI AM')$x$],
  ['public.ds_pet_med_due_notifications(timestamptz)', $x$case when v_ew then coalesce(nullif(left(petn, 30), '') || ' · ', '')$x$, $x$case when false then coalesce(nullif(left(petn, 30), '') || ' · ', '')$x$],
  ['public.ds_pet_groom_due_notifications(timestamptz)', $x$case when v_ew then coalesce(nullif(left(p->>'name', 30), ''), 'Your pet')$x$, $x$case when false then coalesce(nullif(left(p->>'name', 30), ''), 'Your pet')$x$],
  ['public.ds_pet_groom_due_notifications(timestamptz)', $x$case when v_ew then 'It has been '$x$, $x$case when false then 'It has been '$x$]];
  i int;
begin
  for i in 1 .. array_length(pairs, 1) loop
    if to_regprocedure(pairs[i][1]) is null then raise exception '1198: 함수가 없습니다 %', pairs[i][1]; end if;
    def := pg_get_functiondef(pairs[i][1]::regprocedure);
    if position(pairs[i][3] in def) > 0 then continue; end if;                       -- 이미 바뀜
    if position(pairs[i][2] in def) = 0 then raise exception '1198: 알림 함수 모양이 예상과 다릅니다 (%)', i; end if;
    execute replace(def, pairs[i][2], pairs[i][3]);
  end loop;
end $do$;

create or replace function public.everwalk_trial_hold() returns jsonb
language plpgsql volatile security definer set search_path = public, auth, pg_temp as $fn$
declare me uuid := auth.uid(); u record; n int := 0;
begin
  if me is null then return jsonb_build_object('ok', false, 'reason', 'login'); end if;
  select created_at, coalesce(raw_user_meta_data->>'app', '') app into u from auth.users where id = me;
  if u.app <> 'everwalk' or u.created_at < now() - interval '20 minutes' then return jsonb_build_object('ok', false, 'reason', 'not_new'); end if;
  if exists (select 1 from public.datasmith_memberships m where m.user_id = me and m.tier <> 'free') then return jsonb_build_object('ok', false, 'reason', 'plan'); end if;
  delete from public.datasmith_entitlements where user_id = me and source = 'free7';
  get diagnostics n = row_count;
  delete from public.datasmith_free_used where user_id = me;
  return jsonb_build_object('ok', true, 'held', n);
end $fn$;
revoke all on function public.everwalk_trial_hold() from public, anon;
grant execute on function public.everwalk_trial_hold() to authenticated;

create table if not exists public.everwalk_tailstar (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 60000),
  updated_at timestamptz not null default now());
alter table public.everwalk_tailstar enable row level security;
revoke all on public.everwalk_tailstar from anon;
grant select, insert, update on public.everwalk_tailstar to authenticated;
drop policy if exists everwalk_tailstar_own on public.everwalk_tailstar;
create policy everwalk_tailstar_own on public.everwalk_tailstar for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
commit;
notify pgrst, 'reload schema';
select '1198 ok' as ok;
