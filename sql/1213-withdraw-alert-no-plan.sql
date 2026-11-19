-- [1213] 탈퇴 알림 본문에서 「플랜」 줄을 뺌 (2026-11-19 대표 지시 — 플랜 종료). 서비스 이름도 지금 이름(장부 · 돌봄 · 스포츠)으로. 함수만 바꾸며 기록은 건드리지 않음. 재실행 안전.
--   되돌리기: 1213-withdraw-alert-no-plan-rollback.sql
create or replace function public.ds_withdraw_alert() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare a record; total bigint; ttl text; bd text; rs text;
  RL jsonb := '{"feature":"필요한 기능이 없음","hard":"쓰는 방법이 어려움","idle":"자주 쓰지 않게 됨","other_app":"다른 방법으로 기록","bug":"오류·느림","price":"요금 부담","privacy":"개인정보 걱정","noti":"알림이 많음","rejoin":"새 계정으로 다시 가입","etc":"기타"}';
  SV jsonb := '{"asset":"장부","pet":"돌봄","cv":"이력서","workout":"스포츠","envelope":"주고받은 돈","business":"매출·손익"}';
begin
  begin
    select count(*) into total from auth.users;
    select string_agg(coalesce(RL->>x, x), ', ') into rs from unnest(coalesce(new.reasons, '{}')) x;
    ttl := '[탈퇴] ' || case new.kind when 'self' then '직접 탈퇴' when 'dormant' then '장기 미이용 정리' else coalesce(new.kind, '탈퇴') end || ' · ' || coalesce(new.days_used, 0) || '일 사용';
    bd := '쓴 서비스: ' || coalesce((select string_agg(coalesce(SV->>x, x), ', ') from unnest(coalesce(new.services, '{}')) x), '없음')
      || E'\n관심 서비스: ' || coalesce((select string_agg(coalesce(SV->>x, x), ', ') from unnest(coalesce(new.interests, '{}')) x), '고르지 않음')
      || E'\n이유: ' || coalesce(rs, '남기지 않음')
      || case when coalesce(btrim(new.note), '') <> '' then E'\n남긴 말: ' || left(regexp_replace(new.note, '\s+', ' ', 'g'), 80) else '' end
      || E'\n시각: ' || to_char(coalesce(new.withdrawn_at, now()) at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') || E' (한국 시간)\n남은 회원: ' || total || '명';
    for a in select ur.user_id from public.user_roles ur where ur.role = 'super_admin' loop
      begin
        perform public.datasmith_notif_insert(a.user_id, 'os', ttl, bd, '/admin-growth.html', '탈퇴', 'os:withdraw.new:' || new.id::text, null);
      exception when others then perform public._ds_notify_fail('ds_withdraw_alert', sqlerrm); end;
    end loop;
  exception when others then perform public._ds_notify_fail('ds_withdraw_alert', sqlerrm);   -- 알림이 실패해도 탈퇴는 막지 않습니다
  end;
  return new;
end $fn$;
revoke all on function public.ds_withdraw_alert() from public, anon, authenticated;

select '1213 ok' as ok;
