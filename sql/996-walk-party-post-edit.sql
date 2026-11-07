-- ============================================================
-- DATASMITH Pet · 산책 파티 게시글/산책 기록 수정  (선택 실행)
-- 선행: sql/993-walk-parties.sql, sql/994-walk-party-pets-photos.sql 을 먼저 실행
-- 하는 일: 내가 올린 파티 게시글·산책 기록을 내가 수정할 수 있는 함수 1개 추가
--   · 기존 테이블·데이터·권한은 바꾸지 않습니다(함수 추가만).
--   · 작성자 본인만 수정 가능(파티장도 남의 글은 수정 불가, 삭제만 가능).
--   · 여러 번 실행해도 안전합니다.
-- 이 파일을 실행하지 않으면: 앱의 「수정」 버튼이 "서버 설정 후 사용 가능" 안내만 보여주고 다른 기능은 그대로입니다.
-- ============================================================
create or replace function moapet.walk_party_post_edit(_post_id bigint, _body text, _data jsonb default null)
returns void language plpgsql security definer set search_path = moapet as $$
declare po moapet.walk_party_posts; b text := left(trim(coalesce(_body, '')), 500); ph jsonb; x jsonb; nd jsonb;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into po from moapet.walk_party_posts where id = _post_id;
  if not found then raise exception 'not_found'; end if;
  if po.author <> auth.uid() then raise exception 'not_author'; end if;
  if not moapet._wp_is_member(po.party_id, auth.uid()) then raise exception 'not_member'; end if;
  if _data is not null and jsonb_typeof(_data) <> 'object' then raise exception 'bad_body'; end if;
  nd := _data;
  if nd is not null and not (nd ? 'ph') and po.data ? 'ph' then nd := nd || jsonb_build_object('ph', po.data->'ph'); end if;  -- 사진 항목을 안 보내면 기존 사진 유지
  ph := nd->'ph';
  if ph is not null then
    if jsonb_typeof(ph) <> 'array' or jsonb_array_length(ph) > 2 then raise exception 'bad_photo'; end if;
    for x in select * from jsonb_array_elements(ph) loop
      if jsonb_typeof(x) <> 'string' or char_length(x #>> '{}') > 45000 or (x #>> '{}') not like 'data:image/%' then raise exception 'bad_photo'; end if;
    end loop;
  end if;
  if po.kind = 'post' and char_length(b) = 0 and coalesce(jsonb_array_length(ph), 0) = 0 then raise exception 'bad_body'; end if;
  if po.kind = 'walk' and nd is null then raise exception 'bad_body'; end if;
  if nd is not null and length((nd - 'ph')::text) > 1500 then raise exception 'bad_body'; end if;
  update moapet.walk_party_posts set body = nullif(b, ''), data = case when po.kind = 'walk' or nd is not null then nd else data end where id = _post_id;
end $$;
revoke all on function moapet.walk_party_post_edit(bigint, text, jsonb) from public, anon;
grant execute on function moapet.walk_party_post_edit(bigint, text, jsonb) to authenticated;

notify pgrst, 'reload schema';

-- ============================================================
-- [ROLLBACK] 필요할 때만 실행(주석 해제). 수정 기능만 꺼지고, 이미 수정된 글 내용은 그대로 남습니다.
--   drop function if exists moapet.walk_party_post_edit(bigint, text, jsonb);
-- ============================================================
