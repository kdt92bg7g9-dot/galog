-- ============================================================
-- Pet 체험(데모) 가짜 데이터 — 정리(데모로 넣은 것만 삭제)
--   · 선행: demo/00-header.sql (임시 테이블 _demo_target)
--   · 삭제 대상: JSON 의 id 가 'demo-' 로 시작하는 반려동물/기록(user_state.payload),
--     그리고 pet.sql 이 만든 고정 id 의 moapet.pets(자식 기록은 CASCADE) 3건.
--   · 사용자의 실제 반려동물·기록·설정은 건드리지 않습니다. 여러 번 실행해도 안전합니다.
-- ============================================================
do $demo_pet_clean$
declare
  v_uid uuid := (select id from _demo_target);
  v_keys text[] := array['logs','walks','acts','poops','pees','utests','vax','weights','posts','members','checks','care','scans','visits','waters','behaviors'];
  v_dkeys text[] := array['demo-p1','demo-p2','demo-p3'];
  v_pids uuid[];
  v_p jsonb; v_pets jsonb; v_store jsonb; v_first jsonb; v_fid text; v_k text; v_b jsonb;
begin
  if v_uid is null then raise exception '대상 계정이 없습니다. 먼저 00-header.sql 을 실행하세요.'; end if;
  v_pids := array(select md5('demo-pet:' || v_uid::text || ':' || k)::uuid from unnest(v_dkeys) k);

  -- (1) 데모 행이 남아 있는 동안 INSERT 때 생긴 자동 알림 제거
  begin
    delete from public.livera_notifications n
     where n.user_id = v_uid and n.event_id like 'moapet:%' and right(n.event_id, 36) ~ '^[0-9a-f-]{36}$'
       and right(n.event_id, 36)::uuid in (
         select id from moapet.pets where id = any(v_pids)
         union all select id from moapet.walks where pet_id = any(v_pids)
         union all select id from moapet.feed_logs where pet_id = any(v_pids)
         union all select id from moapet.weights where pet_id = any(v_pids)
         union all select id from moapet.vaccinations where pet_id = any(v_pids));
  exception when others then null;
  end;

  -- (2) 화면 데이터(user_state.payload)에서 demo- 항목만 제거
  select payload into v_p from moapet.user_state where user_id = v_uid;
  if v_p is not null and jsonb_typeof(v_p) = 'object' then
    v_pets  := case when jsonb_typeof(v_p->'pets')  = 'array'  then v_p->'pets'  else '[]'::jsonb end;
    v_store := case when jsonb_typeof(v_p->'store') = 'object' then v_p->'store' else '{}'::jsonb end;
    v_pets  := coalesce((select jsonb_agg(pe) from jsonb_array_elements(v_pets) pe where coalesce(pe->>'id', '') not like 'demo-%'), '[]'::jsonb);
    v_store := coalesce((select jsonb_object_agg(key, value) from jsonb_each(v_store) where key not like 'demo-%'), '{}'::jsonb);
    v_p := jsonb_set(jsonb_set(v_p, '{pets}', v_pets), '{store}', v_store);
    if jsonb_typeof(v_p->'tomb') = 'object' then
      v_p := jsonb_set(v_p, '{tomb}', coalesce((select jsonb_object_agg(key, value) from jsonb_each(v_p->'tomb')
                where key !~ '^[a-z]+:demo-' and key !~ '^petk:\[데모\]'), '{}'::jsonb));
    end if;
    -- 현재 프로필이 데모 동물이었다면 남은 첫 동물(없으면 빈 상태)로 되돌림
    if coalesce(v_p->>'activePetId', '') like 'demo-%' then
      if jsonb_array_length(v_pets) > 0 then
        v_first := v_pets->0; v_fid := v_first->>'id';
        v_b := coalesce(v_store->v_fid, '{}'::jsonb);
        v_p := v_p || jsonb_build_object('activePetId', v_fid, 'pet', v_first);
        foreach v_k in array v_keys loop
          v_p := jsonb_set(v_p, array[v_k], coalesce(v_b->v_k, case when v_k in ('care','checks') then '{}'::jsonb else '[]'::jsonb end));
        end loop;
      else
        v_p := v_p || jsonb_build_object('activePetId', null, 'onboarded', false,
                 'pet', jsonb_build_object('name', '', 'species', 'dog', 'breed', '', 'birth', '', 'weight', null, 'targetWeight', null,
                                           'allergies', '[]'::jsonb, 'custom', '[]'::jsonb, 'conditions', '[]'::jsonb, 'careOff', '[]'::jsonb, 'walkSpeed', 4.2));
        foreach v_k in array v_keys loop
          v_p := jsonb_set(v_p, array[v_k], case when v_k in ('care','checks') then '{}'::jsonb else '[]'::jsonb end);
        end loop;
      end if;
    end if;
    update moapet.user_state set payload = v_p, updated_at = now() where user_id = v_uid;
  end if;

  -- (3) 관계 테이블: 고정 id 의 데모 반려동물만 삭제(자식 기록은 ON DELETE CASCADE)
  delete from moapet.pets where owner_id = v_uid and id = any(v_pids);

  -- (4) 삭제로 생긴 자동 알림 제거
  begin
    delete from public.livera_notifications n
     where n.user_id = v_uid and n.event_id like 'moapet:%' and right(n.event_id, 36) ~ '^[0-9a-f-]{36}$'
       and right(n.event_id, 36)::uuid = any(v_pids);
  exception when others then null;
  end;
  raise notice '[Pet 데모] 데모 반려동물과 기록을 정리했습니다.';
end
$demo_pet_clean$;
