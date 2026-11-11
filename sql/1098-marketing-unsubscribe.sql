-- 1098 마케팅 메일 수신 거부(로그인 없이 메일 속 링크 한 번으로) (되돌리기: 1098-marketing-unsubscribe-rollback.sql)
-- · 메일마다 이용자별 서명 링크를 넣고, 링크를 누르면 그 계정의 「마케팅 정보 수신」 동의만 꺼요(내 계정 화면의 같은 스위치).
-- · 서명 키는 서버 안에만 있고 밖으로 나가지 않아요. 이용자 기록은 바꾸지 않고, 동의 표시 한 칸만 바뀌어요(이용자 본인 요청).
begin;
create extension if not exists pgcrypto;

create table if not exists public.ds_marketing_secret (id int primary key default 1 check (id = 1), k text not null);
insert into public.ds_marketing_secret(id, k) values (1, encode(gen_random_bytes(32), 'hex')) on conflict (id) do nothing;
alter table public.ds_marketing_secret enable row level security;
revoke all on public.ds_marketing_secret from public, anon, authenticated;

-- 메일 발송기(서비스 키)만 호출: 이용자별 서명
create or replace function public.ds_marketing_token(p_uid uuid)
returns text language sql stable security definer set search_path = public, extensions, pg_temp as $f$
  select encode(hmac(p_uid::text, (select k from public.ds_marketing_secret where id = 1), 'sha256'), 'hex')
$f$;
revoke all on function public.ds_marketing_token(uuid) from public, anon, authenticated;
grant execute on function public.ds_marketing_token(uuid) to service_role;

-- 수신 거부 페이지(로그인 없음)가 호출: 서명이 맞을 때만 그 계정의 마케팅 동의를 끔
create or replace function public.ds_marketing_unsubscribe(p_uid uuid, p_token text)
returns boolean language plpgsql volatile security definer set search_path = public, extensions, auth, pg_temp as $f$
declare ok boolean;
begin
  if p_uid is null or coalesce(p_token, '') = '' then return false; end if;
  ok := (p_token = public.ds_marketing_token(p_uid));
  if not ok then return false; end if;
  update auth.users u set raw_user_meta_data = jsonb_set(coalesce(u.raw_user_meta_data, '{}'::jsonb), '{consent}',
      coalesce(u.raw_user_meta_data -> 'consent', '{}'::jsonb) || jsonb_build_object('marketing', false, 'marketing_at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')), true)
   where u.id = p_uid;
  return found;
end $f$;
revoke all on function public.ds_marketing_unsubscribe(uuid, text) from public;
grant execute on function public.ds_marketing_unsubscribe(uuid, text) to anon, authenticated;

-- 통합 백업: 서버 비밀 표라 이용자 백업 대상이 아님
do $b$
declare d text; n text;
begin
  if to_regprocedure('public.ds_export_complete()') is not null then
    d := pg_get_functiondef('public.ds_export_complete()'::regprocedure);
    if position('ds_marketing_secret' in d) = 0 then
      n := replace(d, '''public.ds_notify_failures''', '''public.ds_notify_failures'',''public.ds_marketing_secret''');
      if n <> d then execute n; end if;
    end if;
  end if;
end $b$;
commit;
select '완료: 1098 마케팅 수신 거부' as result;
