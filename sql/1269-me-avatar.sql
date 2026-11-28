-- 1269 내 프로필 사진을 연결한 가족에게도 보이기 (2026-11-29 대표 「프사는 가족 구성원들도 다 볼 수 있게」)
-- 새로 저장하는 것: 이용자가 「가족에게도 보이게 하기」를 켜고 올린 프로필 사진 1장(320px 로 줄인 JPEG, 60KB 이하) · 동의 시각.
-- 보는 사람: 본인 + 내 계정 「함께 쓰기」에서 연결이 수락된 사람만(ds_links status = 'accepted'). 운영자 예외 없음(sql/1264 원칙).
-- 여는 날: 처리방침 12월 16일판 보완 공지 30일 뒤 2026-12-29 — 그 전에는 시험 계정만(_ds_is_tester). 끄거나 탈퇴하면 삭제(계정 삭제 때 함께 삭제 — on delete cascade).
create table if not exists public.ds_me_avatar (
  user_id uuid primary key references auth.users(id) on delete cascade,
  img text not null check (img like 'data:image/jpeg;base64,%' and length(img) <= 90000),
  consent_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ds_me_avatar enable row level security;
revoke all on public.ds_me_avatar from anon, authenticated;   -- 표를 직접 읽지 않음: 아래 함수로만

create or replace function public._ds_me_avatar_open() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select now() >= '2026-12-29 00:00:00+09'::timestamptz or public._ds_is_tester(auth.uid())
$$;

create or replace function public.ds_me_avatars() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'auth' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public._ds_me_avatar_open() then return jsonb_build_object('open', false, 'list', '[]'::jsonb); end if;
  return jsonb_build_object('open', true, 'list', coalesce((
    select jsonb_agg(jsonb_build_object('id', a.user_id, 'img', a.img))
    from public.ds_me_avatar a
    where a.user_id = me
       or exists (select 1 from public.ds_links l where l.status = 'accepted'
                  and ((l.user_a = me and l.user_b = a.user_id) or (l.user_b = me and l.user_a = a.user_id)))
  ), '[]'::jsonb));
end $$;

create or replace function public.ds_me_avatar_set(p_img text) returns boolean
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public._ds_me_avatar_open() then raise exception 'NOT_YET'; end if;
  if p_img is null or p_img not like 'data:image/jpeg;base64,%' or length(p_img) > 90000 then raise exception 'BAD_IMAGE'; end if;
  insert into public.ds_me_avatar (user_id, img) values (me, p_img)
  on conflict (user_id) do update set img = excluded.img, updated_at = now();
  return true;
end $$;

create or replace function public.ds_me_avatar_del() returns boolean
language plpgsql security definer set search_path to 'public', 'auth' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  delete from public.ds_me_avatar where user_id = me;
  return true;
end $$;

revoke all on function public._ds_me_avatar_open() from public, anon, authenticated;
revoke all on function public.ds_me_avatars() from public, anon;
revoke all on function public.ds_me_avatar_set(text) from public, anon;
revoke all on function public.ds_me_avatar_del() from public, anon;
grant execute on function public.ds_me_avatars() to authenticated;
grant execute on function public.ds_me_avatar_set(text) to authenticated;
grant execute on function public.ds_me_avatar_del() to authenticated;
