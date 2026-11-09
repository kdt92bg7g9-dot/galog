-- 1034 되돌리기 — 트리거·함수·신고/제재/감사 표 삭제 (필요한 기록은 먼저 백업하세요)
do $$ declare t record; begin
  for t in select * from (values ('moapet.walk_messages','cm_walk_messages'),('moapet.walk_party_posts','cm_walk_party_posts'),('moapet.walk_parties','cm_walk_parties'),
    ('moapet.walk_party_requests','cm_walk_party_requests'),('moapet.walk_profiles','cm_walk_profiles'),('public.wk_advice','cm_wk_advice'),('public.wk_community','cm_wk_community')) as v(tbl,trg)
  loop if to_regclass(t.tbl) is not null then execute format('drop trigger if exists %I on %s', t.trg, t.tbl); end if; end loop;
end $$;
drop function if exists public.cm_trg_walk_messages(), public.cm_trg_walk_party_posts(), public.cm_trg_walk_parties(), public.cm_trg_walk_party_requests(),
  public.cm_trg_walk_profiles(), public.cm_trg_wk_advice(), public.cm_trg_wk_community();
drop function if exists moapet.community_report(text, text, text, text), moapet.community_my_status(), moapet.community_appeal(uuid, text);
drop function if exists public.community_admin_list(text), public.community_admin_act(text, text, int, text), public.community_admin_sanctions(),
  public.community_admin_lift(uuid, text), public.community_admin_appeal(uuid, boolean, text), public.community_admin_audit(int);
drop function if exists public.cm_screen(text, int), public.cm_mask(text), public.cm_bad(text), public.cm_restricted(uuid);
drop table if exists public.community_audit, public.community_sanctions, public.community_reports;
do $$ begin
  if to_regclass('moapet.walk_reports') is not null then
    execute 'alter table moapet.walk_reports drop column if exists status';
    execute 'alter table moapet.walk_reports drop column if exists handled_at';
  end if;
end $$;
