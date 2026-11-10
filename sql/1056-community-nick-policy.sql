-- 1056 커뮤니티 닉네임 정책 (2026-11-10)
-- · 욕설·성적 표현·비하 표현은 누구도 닉네임으로 쓸 수 없어요(밑줄·숫자를 끼워 넣어도 걸러요) → NICK_BAD
-- · DATASMITH·관리·운영·공식·admin 같은 공식 표현은 최고관리자(super_admin)만 쓸 수 있어요 → NICK_RESERVED
-- · 그 외 영문·한글·숫자·_ 2~12자는 그대로 허용
-- 대상: 커뮤니티 프로필(community_profile_save), Workout 커뮤니티(wk_community_set)
-- 필요: sql/1034(cm_bad), sql/1054(커뮤니티 허브), sql/1018(Workout 커뮤니티)
begin;

do $$ begin
  if to_regprocedure('public.cm_bad(text)') is null then raise exception '먼저 sql/1034(cm_bad)가 필요합니다.'; end if;
  if to_regclass('public.community_profiles') is null then raise exception '먼저 sql/1054(커뮤니티 허브)가 필요합니다.'; end if;
end $$;

-- 닉네임 검사: 문제가 없으면 null, 있으면 오류 코드를 돌려줘요
create or replace function public.community_nick_violation(p_nick text, p_uid uuid)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare n text := lower(btrim(coalesce(p_nick, ''))); z text;
begin
  if n = '' then return 'NICK_INVALID'; end if;
  z := regexp_replace(n, '[_0-9]', '', 'g');   -- f_u_c_k, 시1발 처럼 끼워 넣은 글자 제거
  -- 1) 욕설·성적·비하 표현 — 최고관리자도 예외 없음
  if public.cm_bad(n) or public.cm_bad(z)
     or z ~ '(fuck|fuk|shit|bitch|cunt|pussy|porn|sex|nigg|slut|whore|asshole|penis|vagina|rape|hitler|nazi)'
     or z ~ '(씨발|시발|씨빨|시빨|병신|븅신|개새|개색|좆|존나|졸라|느금|니미|니애미|애미|애비|지랄|염병|섹스|보지|자지|창녀|걸레|꼴리|야동|자위|성기|강간|일베|틀딱|한남|김치녀|장애새|찐따|등신|닥쳐|꺼져|죽어|뒤져)'
  then return 'NICK_BAD'; end if;
  -- 2) 공식 표현 — 최고관리자만 허용(역할만 확인, MFA 상태와 무관)
  if (n ~ '(datasmith|admin|official|staff|manager|moderator|operator|support)'
      or z ~ '(datasmith|admin|official|staff|manager|moderator|operator|support)'
      or n ~ '(데이터스미스|관리|운영|공식|고객센터|매니저|스태프)')
     and not exists (select 1 from public.user_roles r where r.user_id = p_uid and r.role = 'super_admin')
  then return 'NICK_RESERVED'; end if;
  return null;
end $$;
revoke all on function public.community_nick_violation(text, uuid) from public, anon, authenticated;

create or replace function public.community_profile_save(p_nick text, p_bio text, p_avatar_path text, p_consent_ver text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := public.community_hub_uid(false);
  old public.community_profiles;
  nk text; bi text; av text; v text;
  cv text := nullif(btrim(coalesce(p_consent_ver, '')), '');
begin
  select * into old from public.community_profiles where user_id = me;
  if old.user_id is null and cv is null then raise exception 'CONSENT_REQUIRED'; end if;

  -- 닉네임
  nk := btrim(coalesce(p_nick, old.nickname, ''));
  if nk !~ '^[가-힣A-Za-z0-9_]{2,12}$' then raise exception 'NICK_INVALID'; end if;
  if old.user_id is null or nk is distinct from old.nickname then
    v := public.community_nick_violation(nk, me);
    if v is not null then raise exception '%', v; end if;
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
declare me uuid := auth.uid(); nk text := nullif(btrim(coalesce(p_nick,'')), ''); v text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if nk is not null then
    if nk !~ '^[가-힣A-Za-z0-9_]{2,12}$' then raise exception 'NICK_INVALID'; end if;
    if nk is distinct from (select c.nickname from public.wk_community c where c.user_id = me) then
      v := public.community_nick_violation(nk, me);
      if v is not null then raise exception '%', v; end if;
    end if;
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

commit;
