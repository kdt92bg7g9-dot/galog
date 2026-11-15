-- [1166 되돌리기] 크레딧으로 더 보내기 허락 함수를 1125 상태로 되돌립니다
create or replace function datasmith_cv.cv_mail_allow_credit()
returns void language plpgsql security definer set search_path to 'datasmith_cv', 'public' as $fn$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  insert into datasmith_cv.mail_credit_ok(owner_id, until) values (auth.uid(), now() + interval '3 minutes')
  on conflict (owner_id) do update set until = excluded.until;
end $fn$;
revoke all on function datasmith_cv.cv_mail_allow_credit() from public, anon;
grant execute on function datasmith_cv.cv_mail_allow_credit() to authenticated;
select '1166 rollback ok' as ok;
