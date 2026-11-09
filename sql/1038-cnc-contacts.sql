-- =====================================================================
-- DATASMITH v2.83.0 — 1038-cnc-contacts.sql  (C&C 주소록: 이름·연락처·계좌 — 선택, 주소록 기능에 필요)
-- ■ 하는 일
--   1) cnc_contacts 표: 지인 이름·전화번호·관계·은행·계좌번호·예금주·메모 (본인만 읽기·쓰기 RLS, 5,000명 한도, 입력 길이 제한)
--   2) 주민등록번호 형태(6자리-성별 1자리+6자리)는 어느 칸에도 저장되지 않도록 서버에서 거절(고유식별정보 보호)
--   3) 통합 백업 cnc_export / cnc_import 에 주소록(contacts)을 함께 담도록 교체(기존 entries 동작은 그대로, 옛 백업 파일도 그대로 복원됨)
-- ■ 건드리지 않는 것: 기존 경조사 기록·다른 서비스·권한. ■ 선행: 1036. ■ 재실행 안전. ■ 되돌리기: sql/1038-cnc-contacts-rollback.sql
-- ■ 개인정보: 이용자가 본인 계정 안에 보관하는 "제3자 연락처·계좌" 입니다. 다른 이용자에게 보이지 않고, 관리자 화면에도 노출되지 않으며,
--   서비스 안에서 문자·전화 발송 등 지인에게 연락하는 기능은 없습니다. 방침·약관에 반영되어 있습니다.
-- =====================================================================
do $$ begin
  if to_regclass('public.cnc_entries') is null then raise exception '먼저 1036-cnc-service.sql 을 실행해 주세요.'; end if;
end $$;

create table if not exists public.cnc_contacts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 30),
  phone       text check (phone is null or char_length(phone) <= 30),
  relation    text not null default 'etc' check (relation in ('family','relative','friend','work','acquaint','etc')),
  bank        text check (bank is null or char_length(bank) <= 20),
  account_no  text check (account_no is null or char_length(account_no) <= 40),
  holder      text check (holder is null or char_length(holder) <= 30),
  memo        text check (memo is null or char_length(memo) <= 200),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists cnc_contacts_user_name on public.cnc_contacts(user_id, name);

create or replace function public.cnc_contacts_guard() returns trigger language plpgsql security invoker set search_path = public as $$
declare t text;
begin
  new.name := btrim(new.name); new.updated_at := now();
  new.phone := nullif(btrim(coalesce(new.phone, '')), ''); new.bank := nullif(btrim(coalesce(new.bank, '')), '');
  new.account_no := nullif(btrim(coalesce(new.account_no, '')), ''); new.holder := nullif(btrim(coalesce(new.holder, '')), ''); new.memo := nullif(btrim(coalesce(new.memo, '')), '');
  t := concat_ws(' ', new.name, new.phone, new.bank, new.account_no, new.holder, new.memo);
  if t ~ '(^|[^0-9])[0-9]{6}[ -]?[1-8][0-9]{6}([^0-9]|$)' then raise exception 'cnc_rrn_blocked'; end if;
  if tg_op = 'INSERT' and (select count(*) from public.cnc_contacts where user_id = new.user_id) >= 5000 then raise exception 'cnc_contacts_limit'; end if;
  return new;
end $$;
drop trigger if exists cnc_contacts_guard on public.cnc_contacts;
create trigger cnc_contacts_guard before insert or update on public.cnc_contacts for each row execute function public.cnc_contacts_guard();

alter table public.cnc_contacts enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cnc_contacts' and policyname = 'cnc_contacts_own') then
    create policy cnc_contacts_own on public.cnc_contacts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;
revoke all on public.cnc_contacts from anon;
grant select, insert, update, delete on public.cnc_contacts to authenticated;

-- 백업(주소록 포함) -------------------------------------------------------
create or replace function public.cnc_export() returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object('app','datasmith-cnc','version',2,'exported_at',to_char(now(),'YYYY-MM-DD"T"HH24:MI:SS'),
    'entries',  (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.event_date, t.created_at), '[]'::jsonb) from public.cnc_entries t where t.user_id = me),
    'contacts', (select coalesce(jsonb_agg(to_jsonb(c) - 'user_id' order by c.name, c.created_at), '[]'::jsonb) from public.cnc_contacts c where c.user_id = me));
end $$;

create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; nc int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-cnc' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.cnc_entries(id,user_id,direction,kind,event_date,person,relation,amount,gift,attended,memo)
    values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), (r->>'event_date')::date, r->>'person',
            coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), r->>'memo')
    on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, event_date=excluded.event_date, person=excluded.person,
      relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, memo=excluded.memo
      where public.cnc_entries.user_id = me;
    n := n + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'contacts','[]'::jsonb)) loop
    insert into public.cnc_contacts(id,user_id,name,phone,relation,bank,account_no,holder,memo)
    values (coalesce((r->>'id')::uuid, gen_random_uuid()), me, r->>'name', r->>'phone', coalesce(r->>'relation','etc'), r->>'bank', r->>'account_no', r->>'holder', r->>'memo')
    on conflict (id) do update set name=excluded.name, phone=excluded.phone, relation=excluded.relation, bank=excluded.bank,
      account_no=excluded.account_no, holder=excluded.holder, memo=excluded.memo
      where public.cnc_contacts.user_id = me;
    nc := nc + 1;
  end loop;
  return jsonb_build_object('entries', n, 'contacts', nc);
end $$;
grant execute on function public.cnc_export() to authenticated;
grant execute on function public.cnc_import(jsonb) to authenticated;
notify pgrst, 'reload schema';
