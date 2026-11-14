-- 1159 의 마지막 조각 — 탈퇴 화면에서 고른 이유를 저장하는 함수(운영에서 자동 실행 확인이 막혀 대표가 SQL 편집기에 붙여 넣어 실행). 재실행 안전. 되돌리기는 1159-withdrawal-reasons-rollback.sql
create or replace function public.ds_withdrawal_reason(p_reasons text[], p_note text default null)
returns json language plpgsql security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); rs text[]; nt text;
begin
  if me is null then return json_build_object('ok', false, 'why', 'login'); end if;
  select coalesce(array_agg(distinct r), '{}') into rs from unnest(coalesce(p_reasons, '{}')) r
   where r in ('feature', 'hard', 'idle', 'other_app', 'bug', 'price', 'privacy', 'noti', 'rejoin', 'etc');
  nt := nullif(left(btrim(regexp_replace(coalesce(p_note, ''), '\s+', ' ', 'g')), 200), '');
  delete from public.ds_withdrawal_pending where at < now() - interval '2 days';
  insert into public.ds_withdrawal_pending (user_id, reasons, note, at) values (me, rs, nt, now())
    on conflict (user_id) do update set reasons = excluded.reasons, note = excluded.note, at = now();
  return json_build_object('ok', true);
end $fn$;
revoke all on function public.ds_withdrawal_reason(text[], text) from public, anon;
grant execute on function public.ds_withdrawal_reason(text[], text) to authenticated;
notify pgrst, 'reload schema';
select '1159b ok' as ok;
