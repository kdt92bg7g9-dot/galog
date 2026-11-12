-- 1119 멤버십 이름 2안: 「장인」을 가장 높은 등급으로 (2026-11-12 대표 지시)
--   입문(free) · 견습(plus) · 숙련(premium) · 달인(elite) · 명장(master) · 장인(super) — Business 는 그대로. 내부 값(free/plus/…)과 이용자 데이터는 바뀌지 않습니다.
-- · os_notify_membership_upd: 운영을 스테이징과 같은 내용으로 맞춥니다(같은 알림이 두 번 생기지 않게 dedupe_key 사용) + 새 이름.
-- · ds_trial_issue_code / ds_trial_review_decide: 관리자·이용자 알림 글의 등급 이름만 바꿉니다(review_decide 는 영어 Elite 등 → 한글 이름).
-- · 실행 전 원래 함수는 public._ds_fn_backup(tag '1119')에 담습니다. 1118 을 먼저 실행한 뒤 실행하십시오. 재실행 안전.
-- · 되돌리기: sql/1119-tier-names-jangin-top-rollback.sql
create table if not exists public._ds_fn_backup (tag text not null, fn text not null, def text not null, saved_at timestamptz not null default now(), primary key (tag, fn));
alter table public._ds_fn_backup enable row level security;
revoke all on public._ds_fn_backup from public, anon, authenticated;
insert into public._ds_fn_backup(tag, fn, def)
select '1119', 'public.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', pg_get_functiondef(p.oid)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('os_notify_membership_upd', 'ds_trial_issue_code', 'ds_trial_review_decide')
on conflict do nothing;

create or replace function public.os_notify_membership_upd()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare lbl text; st text;
begin
  if new.tier is not distinct from old.tier and new.status is not distinct from old.status then return new; end if;
  lbl := case new.tier when 'free' then '입문' when 'plus' then '견습' when 'premium' then '숙련'
         when 'elite' then '달인' when 'master' then '명장' when 'super' then '장인' when 'business' then 'Business' else coalesce(new.tier, '-') end;
  st := case new.status when 'active' then '활성' when 'grandfathered' then '기존 이용자'
        when 'revoked' then '권한 회수' when 'canceled' then '해지' else coalesce(new.status, '-') end;
  insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, 'os', 'membership',
    '멤버십 등급이 ' || lbl || ' (' || st || ') 상태로 바뀌었습니다.',
    '계정 페이지에서 자세한 내용을 확인할 수 있습니다.', '/account.html', true,
    'mem:' || new.user_id || ':' || coalesce(new.tier, '-') || ':' || coalesce(new.status, '-'))
  on conflict do nothing;
  return new;
end $function$;

do $do$
declare d text; o text;
begin
  select pg_get_functiondef(p.oid) into o from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ds_trial_issue_code';
  if o is not null then
    d := replace(o, '''장인 이상(자동 발급 상한', '''달인 이상(자동 발급 상한');
    d := replace(d, 'when ''elite'' then ''장인''', 'when ''elite'' then ''달인''');
    if d is distinct from o then execute d; end if;
  end if;
  select pg_get_functiondef(p.oid) into o from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ds_trial_review_decide';
  if o is not null then
    d := replace(o, 'initcap(tier) || '' 멤버십 코드', '(case tier when ''free'' then ''입문'' when ''plus'' then ''견습'' when ''premium'' then ''숙련'' when ''elite'' then ''달인'' when ''master'' then ''명장'' when ''super'' then ''장인'' else initcap(tier) end) || '' 멤버십 코드');
    d := replace(d, '''장인 이상 요청''', '''달인 이상 요청''');
    if d is distinct from o then execute d; end if;
  end if;
end $do$;
select '1119 ok' as ok;
