-- 1279 되돌리기: 함께 쓰기의 종류 · 기록장 가리기를 끔(scope 에 적어 둔 hide · hk 는 남지만 쓰이지 않음 — 모두 예전처럼 함께 보임). 이용자 기록은 바꾸지 않음.
begin;
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('public.ds_baby_partner_states()'::regprocedure);
  n := replace(d, $a$ and not (public._ds_baby_scope_arr(x.link_id, x.oid, 'hk') ? coalesce(k->>'id', '')))$a$, $b$)$b$);
  n := replace(n, $a$
                                               and (coalesce(k->>'own', '') = me::text or not (public._ds_baby_scope_arr(y.link_id, y.oid, 'hide') ? coalesce(e->>'type', ''))))), '[]'::jsonb),$a$, $b$)), '[]'::jsonb),$b$);
  execute n;
  d := pg_get_functiondef('public.ds_baby_shared_photos(uuid,text[])'::regprocedure);
  n := replace(d, $a$ and not (public._ds_baby_scope_arr(lk, p_owner, 'hk') ? coalesce(k->>'id', '')))$a$, $b$)$b$);
  n := regexp_replace(n, 'and kids \? p\.kid_id\s+and not exists \(select 1 from public\.ds_baby_state b2.*?= me::text\)\);', 'and kids ? p.kid_id;', 's');
  execute n;
end $do$;
drop function if exists public._ds_baby_scope_arr(uuid, uuid, text);
commit;
notify pgrst, 'reload schema';
