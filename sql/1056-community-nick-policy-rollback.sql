-- 1056 되돌리기: 1054·1018의 원래 닉네임 검사로 복구
begin;
create or replace function public.community_profile_save(p_nick text, p_bio text, p_avatar_path text, p_consent_ver text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := public.community_hub_uid(false);
  old public.community_profiles;
  nk text; bi text; av text;
  cv text := nullif(btrim(coalesce(p_consent_ver, '')), '');
begin
  select * into old from public.community_profiles where user_id = me;
  if old.user_id is null and cv is null then raise exception 'CONSENT_REQUIRED'; end if;

  -- 닉네임
  nk := btrim(coalesce(p_nick, old.nickname, ''));
  if nk !~ '^[가-힣A-Za-z0-9_]{2,12}$' then raise exception 'NICK_INVALID'; end if;
  if old.user_id is null or nk is distinct from old.nickname then
    if lower(nk) ~ '(admin|datasmith|관리자|관리팀|운영자|운영진|공식)' or public.cm_bad(nk) then raise exception 'NICK_INVALID'; end if;
    if public.community_hub_nick_taken(nk, me) then raise exception 'NICK_TAKEN'; end if;
  end if;

  -- 소개
  if p_bio is null then bi := old.bio; else bi := nullif(btrim(p_bio), ''); end if;
  if bi is not null and char_length(bi) > 120 then raise exception 'BAD_BODY'; end if;
  if bi is not null and bi is distinct from old.bio then bi := public.community_hub_clean(bi, 120); end if;

  -- 사진 경로: 반드시 <내 uid>/파일명
  if p_avatar_path is null then av := old.avatar_path;
  elsif btrim(p_avatar_path) = '' then av := null;
  else
    av := btrim(p_avatar_path);
    if char_length(av) > 200 or av !~ ('^' || me::text || '/[^/]+$') or av like '%..%' then raise exception 'NO_PERMISSION'; end if;
  end if;

  begin
    if old.user_id is null then
      insert into public.community_profiles (user_id, nickname, bio, avatar_path, consent_ver) values (me, nk, bi, av, cv);
    else
      update public.community_profiles set nickname = nk, bio = bi, avatar_path = av, updated_at = now(),
        consent_ver = coalesce(cv, consent_ver),
        consent_at = case when cv is not null and cv is distinct from consent_ver then now() else consent_at end
      where user_id = me;
    end if;
  exception when unique_violation then raise exception 'NICK_TAKEN';
  end;
  return public.community_my_profile();
end $$;

do $wkdo$ begin
  if to_regclass('public.wk_community') is null then return; end if;
  execute $wk$
create or replace function public.wk_community_set(p_enabled boolean, p_nick text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nk text := nullif(btrim(coalesce(p_nick,'')), '');
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if nk is not null then
    if nk !~ '^[가-힣A-Za-z0-9_]{2,12}$' then raise exception 'NICK_INVALID'; end if;
    if lower(nk) ~ '(admin|datasmith|관리자|관리팀|운영자|운영진|공식)' then raise exception 'NICK_RESERVED'; end if;
    if exists (select 1 from public.wk_community c where lower(c.nickname) = lower(nk) and c.user_id <> me) then raise exception 'NICK_TAKEN'; end if;
  end if;
  if p_enabled and nk is null and not exists (select 1 from public.wk_community where user_id = me and nickname is not null) then raise exception 'NICK_REQUIRED'; end if;
  insert into public.wk_community(user_id, enabled, nickname) values (me, p_enabled, nk)
  on conflict (user_id) do update set enabled = excluded.enabled, nickname = coalesce(excluded.nickname, public.wk_community.nickname), updated_at = now();
  if not p_enabled then update public.wk_sessions set is_public = false where user_id = me and is_public; end if;
  return (select to_jsonb(c) - 'user_id' from public.wk_community c where c.user_id = me);
end $$;
  $wk$;
end $wkdo$;
drop function if exists public.community_nick_violation(text, uuid);
commit;
