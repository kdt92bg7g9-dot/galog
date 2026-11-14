-- [1158] 되돌리기 — 값표에서 fx_*·th_ds_* 를 빼고, ds_ws_save 의 추구미 조건을 1154 모양으로. 이미 저장한 공방 배치는 그대로 둡니다
--   (배치에 남은 fx_* 는 값표에 없어서 다음 저장 때 막히므로, 되돌리기 전에 화면 코드도 v3.27.0 으로 돌려야 합니다).
do $$
begin
  execute format('create or replace function public._ds_ws_cat() returns jsonb language sql immutable set search_path = public, pg_temp as $c$ select %L::jsonb $c$',
    (public._ds_ws_cat() - 'fx_pc' - 'fx_cal' - 'fx_community' - 'th_ds_0' - 'th_ds_1' - 'th_ds_2' - 'th_ds_3' - 'th_ds_4' - 'th_ds_5')::text);
end $$;
do $$
declare d text := pg_get_functiondef('public.ds_ws_save(jsonb,jsonb,jsonb)'::regprocedure);
begin
  execute replace(d, $x$ and not (th = 'ds' and adm) then th := null;$x$, $x$ then th := null;$x$);
end $$;
notify pgrst, 'reload schema';
select '1158 rollback ok' as ok;
