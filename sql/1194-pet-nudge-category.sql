-- 1194 반려동물 챙김 알림(산책 권유·급여/음수 변화·접종 예정)에 분류를 붙여 「알림 받기 설정」에서 따로 끌 수 있게 (2026-11-17 대표 지시 「미뤄 둔 일 진행」)
-- · 지금까지는 분류가 없어 「반려동물 전체 알림」으로만 끌 수 있었습니다.
-- · 바뀌는 것: ① 알림 목록에 「챙김 알림」 3줄 ② push_service_notification 이 위 알림에 분류를 적고, 이용자가 끈 알림은 만들지 않음.
-- · 이용자 기록·설정·이미 온 알림은 바꾸지 않습니다. 필수 아님. 되돌리기: 1194-pet-nudge-category-rollback.sql
insert into public.datasmith_notif_events (service, category, event_key, label)
select v.service, v.category, v.event_key, v.label
from (values
  ('pet', '챙김 알림', 'nudge.walk',   '산책 권유'),
  ('pet', '챙김 알림', 'nudge.intake', '급여·음수량 변화'),
  ('pet', '챙김 알림', 'nudge.vax',    '접종 예정·지남')
) as v(service, category, event_key, label)
where not exists (select 1 from public.datasmith_notif_events e where e.service = v.service and e.category = v.category and e.event_key = v.event_key);

create or replace function public.push_service_notification(p_svc text, p_type text, p_title text, p_body text, p_href text, p_dedupe text, p_important boolean default false)
 returns void
 language plpgsql
 set search_path to 'public'
as $function$
declare v_cat text; v_evt text;
begin
  p_svc := public.ds_svc_norm(p_svc);
  if p_title is null or p_title = '' then raise exception 'INVALID_NOTIFICATION'; end if;
  if p_svc = 'pet' then
    if p_type = 'walk_nudge' then v_cat := '챙김 알림'; v_evt := 'nudge.walk';
    elsif p_type in ('water_drop', 'water_spike', 'water_missing', 'kcal_shift') then v_cat := '챙김 알림'; v_evt := 'nudge.intake';
    elsif p_type in ('vax_soon', 'vax_overdue') then v_cat := '챙김 알림'; v_evt := 'nudge.vax';
    end if;
  end if;
  -- 이용자가 「알림 받기 설정」에서 끈 알림은 만들지 않습니다(분류가 있는 알림만)
  if v_cat is not null and not public.datasmith_notif_channel_ok(auth.uid(), p_svc, v_cat, v_evt, 'in_app') then return; end if;
  insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key, category)
  values (auth.uid(), coalesce(nullif(p_svc,''), 'os'), coalesce(nullif(p_type,''), 'event'),
          p_title, coalesce(p_body,''), coalesce(nullif(p_href,''), '/'), coalesce(p_important, false), nullif(p_dedupe, ''), v_cat)
  on conflict do nothing;   -- 같은 이벤트(같은 사용자 + 같은 중복 키)는 두 번 만들지 않습니다
end $function$;
