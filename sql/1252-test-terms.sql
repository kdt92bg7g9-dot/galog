-- 1252 비공개 테스트 참여 동의(2026-11-25 대표 「ㅇㅋ」 — 테스터에게 변경 안내 방식을 따로 알리고 동의받기)
--   · ds_submissions 에 「테스트 참여 동의」 일시 · 판을 남기는 칸 두 개를 더합니다(새로 모으는 개인정보 없음 — 동의 기록만).
--   · 회원은 함수로만 자기 줄에 동의를 남깁니다. 이미 있는 줄의 다른 값은 바꾸지 않습니다. 재실행 안전.
--   · 되돌리기: 1252-test-terms-rollback.sql
begin;
alter table public.ds_submissions add column if not exists terms_at timestamptz;
alter table public.ds_submissions add column if not exists terms_v text check (terms_v is null or length(terms_v) between 1 and 40);

create or replace function public.ds_submission_terms(p_category text, p_version text)
 returns text language plpgsql security definer set search_path to 'public' as $function$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_category not in ('closed_test') then raise exception 'INVALID_CATEGORY'; end if;
  if p_version is null or length(p_version) not between 1 and 40 then raise exception 'INVALID_VERSION'; end if;
  update public.ds_submissions set terms_at = now(), terms_v = p_version, updated_at = now()
   where user_id = auth.uid() and category = p_category;
  if not found then raise exception 'NOT_FOUND'; end if;
  return 'ok';
end $function$;

-- 내 신청 보기: 동의한 판도 함께
create or replace function public.ds_submission_mine(p_category text)
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object('email', s.email, 'created_at', s.created_at, 'terms_v', s.terms_v, 'terms_at', s.terms_at) from public.ds_submissions s
   where s.user_id = auth.uid() and s.category = p_category;
$function$;

revoke all on function public.ds_submission_terms(text, text) from public, anon;
grant execute on function public.ds_submission_terms(text, text) to authenticated;
commit;
