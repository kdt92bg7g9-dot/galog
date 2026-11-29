-- [1271 되돌리기] 일정 보기 범위를 걷어 냄. 기록은 그대로, 저장된 cal 설정 값은 남지만 쓰이지 않음.
begin;
-- 기록 하나하나 가리기 걷어 냄: 가려 둔 설정 줄(biz_entry_hide)이 사라져 모두에게 다시 보임. 기록 자체는 그대로.
drop policy if exists biz_entries_sel on public.biz_entries;
create policy biz_entries_sel on public.biz_entries for select to authenticated
  using (public.biz_can(profile_id, 'entry', 'view') or public.biz_can(profile_id, 'report', 'view'));
drop policy if exists biz_entries_upd on public.biz_entries;
create policy biz_entries_upd on public.biz_entries for update to authenticated
  using (public.biz_can(profile_id, 'entry', 'update') and public.biz_can(profile_id, 'entry', 'view'))
  with check (public.biz_can(profile_id, 'entry', 'update') and (user_id = public.biz_owner_of(profile_id))
    and exists (select 1 from public.biz_categories c where c.id = biz_entries.category_id and c.profile_id = biz_entries.profile_id));
drop policy if exists biz_entries_del on public.biz_entries;
create policy biz_entries_del on public.biz_entries for delete to authenticated using (public.biz_can(profile_id, 'entry', 'delete'));
drop function if exists public.biz_entry_hide_get(uuid);
drop function if exists public.biz_entry_hide_set(uuid, uuid[]);
drop function if exists public.biz_entry_hide_mine(uuid);
drop function if exists public._biz_entry_hidden(uuid);
drop table if exists public.biz_entry_hide;
drop policy if exists ds_space_share_sel on public.ds_space_share;
create policy ds_space_share_sel on public.ds_space_share for select to authenticated
  using (owner_id = auth.uid() or public.biz_can(profile_id, '*', 'view'));
drop function if exists public._biz_cal_off(uuid);
create or replace function public.biz_clean_perms(p jsonb) returns jsonb
language plpgsql immutable set search_path to 'public', 'pg_temp' as $function$
declare k text; out jsonb := '{}'::jsonb;
begin
  foreach k in array array['report','entry','inv','fix','asset','tax','cats','ar','goal'] loop
    if p ? k and (p->>k) in ('view','edit') then out := out || jsonb_build_object(k, p->>k); end if;
  end loop;
  foreach k in array array['entry_add','entry_edit','entry_del'] loop
    if (p->>k) = 'no' then out := out || jsonb_build_object(k, 'no'); end if;
  end loop;
  return out;
end $function$;
commit;
notify pgrst, 'reload schema';
