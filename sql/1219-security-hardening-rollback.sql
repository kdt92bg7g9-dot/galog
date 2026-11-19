-- [1219 되돌리기] 보안상 되돌리지 않는 것을 권장합니다.
do $$
begin
  if to_regclass('datasmith_pet.posts') is not null then alter policy posts_read on datasmith_pet.posts to public; end if;
  if to_regclass('datasmith_pet.post_answers') is not null then alter policy answers_read on datasmith_pet.post_answers to public; end if;
end $$;

do $$
declare r record;
begin
  if to_regclass('public._ds_sec_1219_revoked') is null then return; end if;
  for r in select sig from public._ds_sec_1219_revoked loop
    execute format('grant execute on function public.%s to public, anon, authenticated', r.sig);
  end loop;
  drop table public._ds_sec_1219_revoked;
end $$;

do $$
declare f text;
begin
  foreach f in array array['public._ds_share_label(text)', 'public._ew_today()', 'public._ew_wallet_json(public.everwalk_wallet)',
                           'public._ds_ws_avkey(text,text)', 'public._ds_rec_name(text)', 'public.ds_fax_due(date,date)'] loop
    if to_regprocedure(f) is not null then execute format('alter function %s reset search_path', f); end if;
  end loop;
end $$;
