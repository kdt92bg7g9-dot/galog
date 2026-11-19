-- [1213 되돌리기] 탈퇴 알림 본문을 1167 때 내용(플랜 줄 포함)으로
create or replace function public.ds_withdraw_alert() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $fn$
declare a record; total bigint; ttl text; bd text; rs text; tk text;
  RL jsonb := '{"feature":"필요한 기능이 없음","hard":"쓰는 방법이 어려움","idle":"자주 쓰지 않게 됨","other_app":"다른 방법으로 기록","bug":"오류·느림","price":"요금·플랜 부담","privacy":"개인정보 걱정","noti":"알림이 많음","rejoin":"새 계정으로 다시 가입","etc":"기타"}';
  TL jsonb := '{"free":"입문","plus":"견습","premium":"숙련","elite":"달인","master":"명장","super":"장인","business":"Business"}';
  SV jsonb := '{"asset":"가계부","pet":"반려동물","cv":"이력서","workout":"운동","envelope":"경조사","business":"사업"}';
begin
  begin
    select count(*) into total from auth.users;
    select string_agg(coalesce(RL->>x, x), ', ') into rs from unnest(coalesce(new.reasons, '{}')) x;
    tk := coalesce(TL->>new.tier, new.tier, '-');
    ttl := '[탈퇴] ' || case new.kind when 'self' then '직접 탈퇴' when 'dormant' then '장기 미이용 정리' else coalesce(new.kind, '탈퇴') end || ' · ' || coalesce(new.days_used, 0) || '일 사용';
    bd := '플랜: ' || tk
      || E'\n쓴 서비스: ' || coalesce((select string_agg(coalesce(SV->>x, x), ', ') from unnest(coalesce(new.services, '{}')) x), '없음')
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

select '1213 rollback ok' as ok;
