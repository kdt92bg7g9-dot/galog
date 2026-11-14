-- ============================================================
-- [1158] 모든 공방의 내 컴퓨터·벽 달력·커뮤니티 게시판 + 슈퍼어드민 전용 추구미 「데이터스미스 장인」  (v3.28.0, 2026-11-14 대표 지시, 재실행 안전)
--   · 아이템 값표(_ds_ws_cat)에 fx_pc·fx_cal·fx_community(무료, 분류 fx)와 th_ds_0~5(슈퍼어드민 전용)를 더합니다.
--     전체 값표는 sql/1148-workshop-catalog.sql 과 같습니다(이 파일은 운영에 보낼 때 차이만 더함).
--   · ds_ws_save: 추구미 「ds」 는 슈퍼어드민만 저장할 수 있게(그 밖은 무시). 그 밖은 1154 그대로.
--   · 이용자 데이터를 바꾸거나 지우지 않습니다. 되돌리기: sql/1158-workshop-fixtures-rollback.sql
-- ============================================================
do $$
declare add jsonb := '{"fx_pc":[0,0,"fx","pc",0],"fx_cal":[0,0,"fx","cal",0],"fx_community":[0,0,"fx","community",0],"th_ds_0":[0,1,"theme",0,0],"th_ds_1":[0,1,"theme",0,0],"th_ds_2":[0,1,"theme",0,0],"th_ds_3":[0,1,"theme",0,0],"th_ds_4":[0,1,"theme",0,0],"th_ds_5":[0,1,"theme",0,0]}';
begin
  execute format('create or replace function public._ds_ws_cat() returns jsonb language sql immutable set search_path = public, pg_temp as $c$ select %L::jsonb $c$', (public._ds_ws_cat() || add)::text);
end $$;
revoke all on function public._ds_ws_cat() from public, anon, authenticated;

do $$
declare d text := pg_get_functiondef('public.ds_ws_save(jsonb,jsonb,jsonb)'::regprocedure);
  a text := $x$th := p_set->>'theme'; if th is not null and th not in ('glass','ceramic','wood','leather','smith','textile','bake','coffee','garden','perfume','paper','jewel') then th := null; end if;$x$;
  b text := $x$th := p_set->>'theme'; if th is not null and th not in ('glass','ceramic','wood','leather','smith','textile','bake','coffee','garden','perfume','paper','jewel') and not (th = 'ds' and adm) then th := null; end if;$x$;
begin
  if position(b in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'ds_ws_save 모양이 예상과 다릅니다'; end if;
  execute replace(d, a, b);
end $$;
notify pgrst, 'reload schema';
select '1158 ok' as ok, public._ds_ws_cat() ? 'fx_pc' as fx, public._ds_ws_cat() -> 'th_ds_0' as ds;
