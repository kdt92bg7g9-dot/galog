-- =====================================================================
-- DATASMITH 945 — 통합 알림 레이어 + 자산 「구매 일자 모름」 (v2.13.0)
-- 사전 조건: 000-master-all-in-one.sql 적용된 프로젝트.
-- 멱등 — 여러 번 실행해도 안전합니다.
-- 기존 테이블·RLS·데이터를 삭제·초기화하지 않습니다 (추가와 치환(create or replace)만).
-- 같은 내용이 000-master-all-in-one.sql 말미에도 통합되어 있습니다.
-- =====================================================================

-- 1) DATASMITH Asset 알림 → DATASMITH 통합 알림 거울(mirror) 트리거 ---------------
-- 토론장 새 글 알림(livfolio.notifications)과 댓글 알림(livfolio.comment_notifications)이
-- 만들어질 때 같은 내용을 public.livera_notifications 에 한 부 더 기록해
-- DATASMITH 홈 · 공통 상단바 · DATASMITH Asset 알림 센터가 모두 같은 데이터를 보게 만듭니다.
create or replace function public.livera_mirror_lf_notif() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
  values (new.user_id, 'livfolio', coalesce(new.type, 'community_post'), new.title, coalesce(new.body, ''),
          '/datasmith-asset/community', false, case when new.read then now() else null end,
          'lf-notif:' || new.id)
  on conflict do nothing;   -- 같은 원본 알림은 두 번 거울에 담지 않습니다
  return new;
end $$;

drop trigger if exists trg_livera_mirror_lf_notif on livfolio.notifications;
create trigger trg_livera_mirror_lf_notif after insert on livfolio.notifications
  for each row execute function public.livera_mirror_lf_notif();

create or replace function public.livera_mirror_lf_comment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
  values (new.recipient_id, 'livfolio', 'comment', '자산 기록에 새 댓글이 달렸습니다.',
          coalesce(new.body_preview, ''), '/datasmith-asset/shared', false, new.read_at,
          'lf-comment:' || new.id)
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists trg_livera_mirror_lf_comment on livfolio.comment_notifications;
create trigger trg_livera_mirror_lf_comment after insert on livfolio.comment_notifications
  for each row execute function public.livera_mirror_lf_comment();

-- 2) 기존 알림 백필 — 이미 쌓인 DATASMITH Asset 알림도 통합 알림에 한 번 반영 ----
-- dedupe_key 조건으로 이미 반영된 행은 다시 만들지 않습니다 (재실행 안전).
insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
select n.user_id, 'livfolio', coalesce(n.type, 'community_post'), n.title, coalesce(n.body, ''),
       '/datasmith-asset/community', false, case when n.read then now() else null end, 'lf-notif:' || n.id
from livfolio.notifications n
where not exists (
  select 1 from public.livera_notifications m
  where m.user_id = n.user_id and m.dedupe_key = 'lf-notif:' || n.id
);

insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
select c.recipient_id, 'livfolio', 'comment', '자산 기록에 새 댓글이 달렸습니다.',
       coalesce(c.body_preview, ''), '/datasmith-asset/shared', false, c.read_at, 'lf-comment:' || c.id
from livfolio.comment_notifications c
where not exists (
  select 1 from public.livera_notifications m
  where m.user_id = c.recipient_id and m.dedupe_key = 'lf-comment:' || c.id
);

-- 3) 방어: 통합 알림 테이블에 「본인 추가」 정책이 없으면 보완 ------------
-- 서비스 알림 푸시 RPC(push_service_notification)가 RLS 아래에서도 동작하도록 합니다.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'livera_notifications' and policyname = 'notif_insert_own'
  ) then
    create policy notif_insert_own on public.livera_notifications
      for insert to authenticated with check (user_id = auth.uid());
  end if;
end $$;

-- 4) 자산 「구매 일자 모름」 상태 컬럼 ------------------------------------
-- 추가만 하는 ALTER — 기존 자산 데이터·쿼리·RLS에 영향이 없습니다.
-- purchase_date 는 그대로 null 로 두고, 상태만 명시합니다.
alter table livfolio.assets add column if not exists purchase_date_unknown boolean not null default false;
