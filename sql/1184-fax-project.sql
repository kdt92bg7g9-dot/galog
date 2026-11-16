-- ============================================================
-- [1184] 주간 요약(팩스)·한 해 돌아보기 숫자에 계획서(PROJECT) 더하기 (2026-11-16 대표 지시)
--   · ds_fax_nums(p_uid, s, e) 가 돌려주는 값에 'project' 를 더합니다:
--       plans(진행 중 계획 수) · done(기간 안에 마친 할 일) · added(기간 안에 새로 적은 할 일)
--       spent(기간 안에 낸 것으로 표시한 예산 항목 합계) · next_title/next_due(가장 가까운 목표일 계획)
--   · 내 계획 + 함께 계획하는(수락한) 계획만 셉니다. 읽기만 하며 이용자 데이터를 바꾸지 않습니다.
--   · 바꾸기 전 정의는 backup_1184_fn 에 보관. 되돌리기: 1184-fax-project-rollback.sql
-- ============================================================
create table if not exists public.backup_1184_fn (sig text primary key, def text not null, saved_at timestamptz not null default now());
alter table public.backup_1184_fn enable row level security;
revoke all on public.backup_1184_fn from public, anon, authenticated;

do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('public.ds_fax_nums(uuid,date,date)'::regprocedure);
  insert into public.backup_1184_fn(sig, def) values ('ds_fax_nums(uuid,date,date)', d) on conflict (sig) do nothing;
  if position('''project''' in d) > 0 then return; end if;
  n := replace(d, E'  return r;\nend $function$', $blk$  begin
    if to_regclass('public.ds_proj') is not null then
      r := r || jsonb_build_object('project', (
        with P as (select p.id, p.title, p.due_on, p.status from ds_proj p
                    where p.user_id = p_uid or exists (select 1 from ds_proj_members m where m.proj_id = p.id and m.user_id = p_uid and m.status = 'on'))
        select jsonb_build_object(
          'plans', (select count(*) from P where status = 'on'),
          'done', (select count(*) from ds_proj_items i join P on P.id = i.proj_id where i.type = 'task' and i.done and i.done_at >= s1 and i.done_at < e1),
          'added', (select count(*) from ds_proj_items i join P on P.id = i.proj_id where i.type = 'task' and i.created_at >= s1 and i.created_at < e1),
          'spent', (select coalesce(sum(i.amount), 0) from ds_proj_items i join P on P.id = i.proj_id where i.type = 'cost' and i.paid and i.updated_at >= s1 and i.updated_at < e1),
          'next_title', (select title from P where status = 'on' and due_on >= e order by due_on limit 1),
          'next_due', (select due_on from P where status = 'on' and due_on >= e order by due_on limit 1))));
    end if;
  exception when others then null; end;
  return r;
end $function$$blk$);
  if n <> d then execute n; end if;
end $do$;
