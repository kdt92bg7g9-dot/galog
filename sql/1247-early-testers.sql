-- 1247 미리 써 보는 시험 계정(2026-11-24 대표 「12월 배포 예정인 기능은 앱에 넣어 놔도 됨 — 어차피 내부 테스터」)
-- ✔ 운영 적용 2026-11-24(대표 「앱들에는 실행해둬」). 시험 계정 표에는 심사 계정 1개만 넣음(최고관리자는 자동).
-- 실행은 대표 「실행해」 뒤에만. 되돌리기: sql/1247-early-testers-rollback.sql
-- · 12월에 열리는 기능(육아 기록 계정 저장 · 함께 쓰기 · 사진 함께 보기 — 12/20, 장부 다른 기기에서 보기 · 앱 알림 — 12/23)을
--   최고관리자와 이 표에 넣은 시험 계정만 날짜 전에 쓸 수 있게 한다. 날짜가 지나면 모두에게 열리는 것은 그대로.
-- · 시험 계정 줄은 저장소에 적지 않고 운영에서만 넣는다(관리 화면 없음 — 표에 직접 접근 불가, 서비스 키로만).
-- · 이용자 기록은 바꾸지 않는다(함수 날짜 조건과 육아 저장 규칙 한 줄만 바뀜).
create table if not exists public.ds_early_testers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  note text,
  added_at timestamptz not null default now()
);
alter table public.ds_early_testers enable row level security;
revoke all on public.ds_early_testers from anon, authenticated;

create or replace function public.ds_early_tester() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    exists (select 1 from public.ds_early_testers t where t.user_id = auth.uid())
    or exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'super_admin'))
$$;
revoke all on function public.ds_early_tester() from public, anon;
grant execute on function public.ds_early_tester() to authenticated;

-- 12월 20일 날짜 조건이 든 함수 다섯 개: 「날짜가 지났거나 시험 계정」으로(이미 바꿨으면 건너뜀)
do $$ declare f text; d text; begin
  foreach f in array array['public._ds_baby_photo_ok()', 'public.ds_share_auto_get()', 'public.ds_share_auto_set(text,boolean)',
                           'public.ds_share_auto_person_set(text,uuid,boolean)', 'public.ds_link_set_share(uuid,text,boolean,jsonb)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position('ds_early_tester' in d) > 0 then continue; end if;
    d := replace(d, 'now() >= ''2026-12-20 00:00:00+09''', '(now() >= ''2026-12-20 00:00:00+09'' or public.ds_early_tester())');
    d := replace(d, 'now() < ''2026-12-20 00:00:00+09''', '(now() < ''2026-12-20 00:00:00+09'' and not public.ds_early_tester())');
    execute d;
  end loop;
end $$;

-- 육아 기록 계정 저장(1224): 새 줄 넣기 규칙
drop policy if exists baby_own_insert on public.ds_baby_state;
create policy baby_own_insert on public.ds_baby_state for insert
  with check (user_id = auth.uid() and (now() >= '2026-12-20 00:00:00+09' or public.ds_early_tester()));
