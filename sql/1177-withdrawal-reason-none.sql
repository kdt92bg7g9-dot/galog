-- ============================================================
-- [1177] 탈퇴 이유에 「말하고 싶지 않습니다」(none) 받기 (2026-11-16 대표 지시 「이유는 하나라도 꼭」)
--   · 탈퇴 화면에서 이유를 하나 이상 골라야 탈퇴 단추가 진행됩니다. 탈퇴를 어렵게 하지 않도록 「말하고 싶지 않습니다」도 고를 수 있게 하고, 서버 허용 목록에 none 을 더합니다.
--   · 함수 하나만 바꿉니다(허용 값 한 개 추가). 이용자 데이터 변경 없음. 되돌리기: sql/1159-withdrawal-reasons.sql 의 같은 함수 다시 실행.
-- ============================================================
create or replace function public.ds_withdrawal_reason(p_reasons text[], p_note text default null)
returns json language plpgsql security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); rs text[]; nt text;
begin
  if me is null then return json_build_object('ok', false, 'why', 'login'); end if;
  select coalesce(array_agg(distinct r), '{}') into rs from unnest(coalesce(p_reasons, '{}')) r
   where r in ('feature', 'hard', 'idle', 'other_app', 'bug', 'price', 'privacy', 'noti', 'rejoin', 'etc', 'none');
  nt := nullif(left(btrim(regexp_replace(coalesce(p_note, ''), '\s+', ' ', 'g')), 200), '');
  delete from public.ds_withdrawal_pending where at < now() - interval '2 days';
  insert into public.ds_withdrawal_pending (user_id, reasons, note, at) values (me, rs, nt, now())
    on conflict (user_id) do update set reasons = excluded.reasons, note = excluded.note, at = now();
  return json_build_object('ok', true);
end $fn$;
revoke all on function public.ds_withdrawal_reason(text[], text) from public, anon;
grant execute on function public.ds_withdrawal_reason(text[], text) to authenticated;
