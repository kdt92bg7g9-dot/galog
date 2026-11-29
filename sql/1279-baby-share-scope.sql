-- 1279 · 태아 · 영유아 함께 쓰기에서 「보여 줄 기록 종류 · 기록장」 고르기 (2026-11-29 대표 「다 마무리해놔」 — 12월 20일 함께 쓰기 시작 전에)
-- 바뀌는 것(이용자 기록 · 표는 바꾸지 않음 — 함수 2개의 조건만):
--   ds_link_shares.scope(이미 있는 칸)에 hide(가릴 기록 종류) · hk(가릴 기록장 번호)를 함께 적으면
--   ① ds_baby_partner_states: 그 종류의 기록 · 그 기록장을 빼고 내려 줌(서버가 내주지 않음)
--   ② ds_baby_shared_photos: 가린 기록장 · 가린 종류에 딸린 사진도 내주지 않음
-- 적지 않으면 지금과 같음. 이미 상대 기기에 받아 둔 기록은 지우지 않음. 되돌리기: 1279-rollback.sql
begin;

create or replace function public._ds_baby_scope_arr(p_link uuid, p_owner uuid, p_key text) returns jsonb language sql stable security definer set search_path to 'public' as $fn$
  select coalesce((select case when jsonb_typeof(s.scope->p_key) = 'array' then s.scope->p_key end from public.ds_link_shares s
                    where s.link_id = p_link and s.owner_id = p_owner and s.service_key = 'baby' and s.enabled), '[]'::jsonb);
$fn$;
revoke all on function public._ds_baby_scope_arr(uuid, uuid, text) from public, anon, authenticated;

do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('public.ds_baby_partner_states()'::regprocedure);
  n := replace(d, $a$where (x.their_mode in ('view', 'edit') and coalesce(k->>'own', '') in ('', x.oid::text))$a$,
                  $b$where (x.their_mode in ('view', 'edit') and coalesce(k->>'own', '') in ('', x.oid::text) and not (public._ds_baby_scope_arr(x.link_id, x.oid, 'hk') ? coalesce(k->>'id', '')))$b$);
  n := replace(n, $a$where exists (select 1 from jsonb_array_elements(y.kids) k where k->'id' = e->'kid')), '[]'::jsonb),$a$,
                  $b$where exists (select 1 from jsonb_array_elements(y.kids) k where k->'id' = e->'kid'
                                               and (coalesce(k->>'own', '') = me::text or not (public._ds_baby_scope_arr(y.link_id, y.oid, 'hide') ? coalesce(e->>'type', ''))))), '[]'::jsonb),$b$);
  if n = d or position('''hk''' in n) = 0 or position('''hide''' in n) = 0 then raise exception '1279: ds_baby_partner_states 에서 고칠 자리를 찾지 못했습니다'; end if;
  execute n;

  d := pg_get_functiondef('public.ds_baby_shared_photos(uuid,text[])'::regprocedure);
  n := replace(d, $a$and ((coalesce(their, '') in ('view', 'edit') and coalesce(k->>'own', '') in ('', p_owner::text)) or coalesce(k->>'own', '') = me::text);$a$,
                  $b$and ((coalesce(their, '') in ('view', 'edit') and coalesce(k->>'own', '') in ('', p_owner::text) and not (public._ds_baby_scope_arr(lk, p_owner, 'hk') ? coalesce(k->>'id', ''))) or coalesce(k->>'own', '') = me::text);$b$);
  n := replace(n, $a$and kids ? p.kid_id;$a$,
                  $b$and kids ? p.kid_id
     and not exists (select 1 from public.ds_baby_state b2, jsonb_array_elements(coalesce(b2.payload->'ev', '[]'::jsonb)) e
                      where b2.user_id = p_owner and e->>'id' = p.photo_id and public._ds_baby_scope_arr(lk, p_owner, 'hide') ? coalesce(e->>'type', '')
                        and not exists (select 1 from jsonb_array_elements(coalesce(b2.payload->'kids', '[]'::jsonb)) k2 where k2->'id' = e->'kid' and coalesce(k2->>'own', '') = me::text));$b$);
  if n = d or position('''hk''' in n) = 0 or position('''hide''' in n) = 0 then raise exception '1279: ds_baby_shared_photos 에서 고칠 자리를 찾지 못했습니다'; end if;
  execute n;
end $do$;

commit;
notify pgrst, 'reload schema';
