-- 1179 · 서버에서 보내는 글을 이용자 언어로 (2026-11-16, 영어판 준비)
-- 하는 일
--   ① 이용자가 고른 언어(kr/en)를 기억: datasmith_user_prefs.prefs->>'lang' (새 칸 없음, 기존 설정 JSON 에 한 줄)
--   ② 영어 이용자에게 가는 알림(datasmith_notifications)은 저장할 때 제목·본문을 영어로 바꿈
--      — 바꾸는 규칙은 표 ds_i18n_server 한 곳에. 규칙에 없는 한국어가 남으면 짧은 영어 기본 문구로 대신하고
--        ds_i18n_missing 에 남겨 규칙을 보탤 수 있게 함
--   ③ 한국어 이용자 알림은 지금과 똑같음(아무것도 바뀌지 않음)
-- 이용자 기록(데이터)은 바꾸거나 지우지 않습니다. 기존 알림도 그대로입니다(새로 생기는 알림만).
-- 되돌리기: sql/1179-server-lang-rollback.sql

create table if not exists public.ds_i18n_server (
  ord int primary key,
  pat text not null,
  en  text not null
);
alter table public.ds_i18n_server enable row level security;   -- 정책 없음: 아래 함수(security definer)만 읽음

create table if not exists public.ds_i18n_missing (
  ko text primary key,
  n int not null default 1,
  last_at timestamptz not null default now()
);
alter table public.ds_i18n_missing enable row level security;

create or replace function public.ds_user_lang(p_uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when (select prefs->>'lang' from public.datasmith_user_prefs where user_id = p_uid) = 'en' then 'en' else 'kr' end;
$$;
revoke all on function public.ds_user_lang(uuid) from public, anon;

-- 내 언어 저장(로그인한 본인만). 다른 설정은 그대로 두고 lang 한 줄만 바꿈.
create or replace function public.ds_set_lang(p_lang text)
returns text language plpgsql security definer set search_path = public as $$
declare v text := case when p_lang = 'en' then 'en' else 'kr' end;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  insert into public.datasmith_user_prefs (user_id, prefs, updated_at)
  values (auth.uid(), jsonb_build_object('lang', v), now())
  on conflict (user_id) do update set prefs = coalesce(public.datasmith_user_prefs.prefs, '{}'::jsonb) || jsonb_build_object('lang', v), updated_at = now();
  return v;
end $$;
revoke all on function public.ds_set_lang(text) from public, anon;
grant execute on function public.ds_set_lang(text) to authenticated;

-- 한국어 → 영어(규칙 순서대로).
create or replace function public.ds_t_en(p text)
returns text language plpgsql stable security definer set search_path = public as $$
declare r record; t text := p;
begin
  if t is null or t !~ '[가-힣]' then return t; end if;
  for r in select pat, en from public.ds_i18n_server order by ord loop
    t := regexp_replace(t, r.pat, r.en, 'g');
  end loop;
  -- 규칙이 하나도 맞지 않았으면 null(기본 영어 문구로). 규칙이 맞았는데 한글이 남은 것은 이용자가 직접 적은 이름·제목이므로 그대로 둠.
  if t = p then return null; end if;
  return t;
end $$;
revoke all on function public.ds_t_en(text) from public, anon, authenticated;

create or replace function public._ds_notif_lang()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text; b text;
begin
  if new.user_id is null or public.ds_user_lang(new.user_id) <> 'en' then return new; end if;
  if new.title ~ '[가-힣]' then
    t := public.ds_t_en(new.title);
    if t is null then
      insert into public.ds_i18n_missing (ko) values (left(new.title, 300)) on conflict (ko) do update set n = ds_i18n_missing.n + 1, last_at = now();
      t := 'New notification';
    end if;
    new.title := t;
  end if;
  if new.body ~ '[가-힣]' then
    b := public.ds_t_en(new.body);
    if b is null then
      insert into public.ds_i18n_missing (ko) values (left(new.body, 300)) on conflict (ko) do update set n = ds_i18n_missing.n + 1, last_at = now();
      b := 'Open DATASMITH to see the details.';
    end if;
    new.body := b;
  end if;
  return new;
end $$;

drop trigger if exists ds_notif_lang on public.datasmith_notifications;
create trigger ds_notif_lang before insert on public.datasmith_notifications
  for each row execute function public._ds_notif_lang();

-- 규칙(알림 문장 → 영어). 새 알림 문장을 만들면 여기에도 한 줄.
insert into public.ds_i18n_server (ord, pat, en) values
  (10, 'DATASMITH에 오신 것을 환영합니다\.', 'Welcome to DATASMITH.'),
  (20, '홈 화면에서 쓸 수 있는 서비스를 확인해 보시길 바랍니다\.', 'Check the services available to you on Home.'),
  (30, '7일 무료 체험이 시작됐습니다\.', 'Your 7-day free trial has started.'),
  (40, '운영자가 이용 권한을 추가했습니다\.', 'An administrator added access to your account.'),
  (50, '이용 권한이 활성화됐습니다\.', 'Your access is now active.'),
  (60, '(.+?) 이용 권한이 추가됐습니다\.', 'Access to \1 has been added.'),
  (70, ' · 만료: ', ' · Expires: '),
  (80, '플랜 등급이 ', 'Your plan is now '),
  (90, '\) 상태로 바뀌었습니다\.', ').'),
  (100, '계정 페이지에서 자세한 내용을 확인할 수 있습니다\.', 'See your Account page for details.'),
  (110, '(.+?) ?님이 함께 쓰기를 요청했습니다\. 수락하면 서로 선택한 서비스만 함께 쓸 수 있습니다\.', '\1 sent you a sharing request. If you accept, you can share only the services you each choose.'),
  (120, '함께 쓰기 요청이 왔습니다', 'New sharing request'),
  (130, '(.+?) ?님이 요청을 수락했습니다\. 내 계정에서 함께 쓸 서비스를 골라 보시길 바랍니다\.', '\1 accepted your request. Choose the services to share in your Account.'),
  (140, '함께 쓰기가 연결됐습니다', 'Sharing connected'),
  (150, '(.+?) 님이 (.+?) 공유를 요청했습니다', '\1 asked to see your \2 records'),
  (160, '수락하면 회원님의 (.+?) 기록이 이분에게 공유됩니다\. 눌러서 수락하거나 거절하실 수 있습니다\.', 'If you accept, your \1 records will be shared with this person. Tap to accept or decline.'),
  (170, '(.+?) 님이 (.+?) 공유 요청을 수락했습니다', '\1 accepted your \2 sharing request'),
  (180, '(.+?) 님이 (.+?) 공유 요청을 거절했습니다', '\1 declined your \2 sharing request'),
  (190, '이제 이분의 (.+?) 기록이 함께 보입니다\.', 'You can now see their \1 records.'),
  (200, '하루 뒤에 다시 요청할 수 있습니다\.', 'You can send another request in a day.'),
  (210, '내일 일정: ', 'Tomorrow: '),
  (220, '오늘 일정: ', 'Today: '),
  (230, '하루 종일', 'All day'),
  (240, ' 님이 일정에서 회원님을 불렀습니다', ' mentioned you in an event'),
  (250, ' 님이 공동 일정을 넣었습니다', ' added a shared event'),
  (260, '메모지: ', 'Sticky note: '),
  (270, '(\d{1,2})월 (\d{1,2})일 (\d{2}):(\d{2})에 알려 달라고 하신 메모지입니다\.', 'The sticky note you asked to be reminded of on \1/\2 at \3:\4.'),
  (280, '마지막 (.+?) 후 (\d+)일이 지났습니다\(정해 둔 주기 (\d+)일\)\. 했다면 Pet의 「그루밍」에 기록해 주시길 바랍니다\.', 'It has been \2 days since the last \1 (your interval is \3 days). If it''s done, record it in Pet > Grooming.'),
  (290, '(.+?) (목욕|양치|빗질|발톱 정리) 할 때가 되었습니다', '\1: time for \2'),
  (300, '(.+?) 투약: ', '\1 medication: '),
  (310, '먹였으면 Pet에서 「먹였습니다」를 눌러 주시길 바랍니다\.', 'Once given, tap “Given” in Pet.'),
  (320, '오늘 모두의 온기로 별빛 무지개가 떴습니다', 'Everyone''s warmth made a starlit rainbow today'),
  (330, '(\d+)명의 보호자가 함께 모은 온기입니다\. 오늘 하루 들판 하늘에서 볼 수 있습니다\.', 'Warmth gathered by \1 owners. You can see it in the sky over the field today.'),
  (340, '오랜만에 (.+?) 곁을 걸어 보시길 바랍니다\. 그동안 다른 보호자들이 띄운 마음 등불도 하늘에 떠 있습니다\.', 'It''s been a while. Take a walk beside \1. Lanterns sent up by other owners are floating in the sky.'),
  (350, '(.+?)의 무지개 들판', '\1''s rainbow field'),
  (360, '우리 아이', 'your pet'),
  (370, '무지개 산책', 'Rainbow walk'),
  (380, '(.+?) 보고서가 팩스로 도착했습니다', 'Your \1 report arrived by fax'),
  (390, '(.+?) 기록을 모아 봤습니다\. 공방의 팩스에서 볼 수 있습니다\.', 'We''ve gathered your \1 records. See them on the fax in your Workshop.'),
  (400, '분석 보고서', 'insights'),
  (410, '추천 보상 크레딧 5,000을 받았습니다', 'You received 5,000 referral credits'),
  (420, '추천 코드로 가입한 분이 첫 기록을 남겼습니다\. 공방 상점에서 쓸 수 있습니다\.', 'Someone who signed up with your referral code added their first record. You can spend the credits in the Workshop shop.'),
  (430, '추천한 분이 첫 기록을 남김', 'Your referral added a first record'),
  (440, '계정 및 멤버십', 'Account & plan'),
  (450, '이용 코드가 준비됐습니다', 'Your redeem code is ready'),
  (460, '(.+?) 이용 코드가 이 계정에 발급됐습니다\. 화면을 새로 열면 바로 시작할 수 있습니다\.', 'A \1 redeem code has been issued to this account. Reopen the page to start right away.'),
  (470, '이용 코드 요청 결과', 'Redeem code request result'),
  (480, '확인한 결과 이번에는 이용 코드를 발급해 드리기 어렵습니다\. 궁금한 점은 메신저로 문의해 주시길 바랍니다\.', 'After review, we''re unable to issue a redeem code this time. If you have questions, contact us through chat.'),
  (490, '(.+?) ?님이 「(.+?)」에 초대했습니다\. Workout 에서 참여할 수 있습니다\.', '\1 invited you to “\2”. You can join in Workout.'),
  (500, '함께 운동 초대가 왔습니다', 'New Work out together invitation'),
  (510, '(.+?) ?님이 계획에 함께하자고 합니다', '\1 invited you to a plan'),
  (520, '「(.+?)」 계획입니다\. 「함께하기」를 눌러야 들어갑니다\.', 'Plan: “\1”. Tap “Join” to take part.'),
  (530, '휴면이 해제되었습니다', 'Your account is active again'),
  (540, '이메일 본인 확인이 완료되어 모든 서비스를 다시 이용할 수 있습니다\.', 'Your email has been verified, and you can use all services again.'),
  (550, '\[보안\] 새 기기에서 로그인했습니다', '[Security] New device sign-in'),
  (560, '처음 보는 기기에서 로그인했습니다\.', 'Your account was signed in from a new device.'),
  (570, '본인이 아니라면 「내 계정」에서 「다른 모든 기기에서 로그아웃」을 누르고 비밀번호를 바꿔 주시길 바랍니다\.', 'If this wasn''t you, go to Account, select “Log out of all other devices,” and change your password.'),
  (580, ' \(한국 시간\)', ' (Korea time)'),
  (590, '기기: ', 'Device: '),
  (600, '시각: ', 'Time: '),
  (610, '알 수 없는 기기', 'Unknown device'),
  (620, '자산 기록에 새 댓글이 달렸습니다\.', 'There''s a new comment on an asset record.'),
  (630, 'DATASMITH 공지 — ', 'DATASMITH notice — '),
  (640, 'DATASMITH팀 공지', 'Notice from the DATASMITH team'),
  (650, '첫 기록, 가볍게 남겨 보시겠습니까', 'Add your first record'),
  (660, 'Pet에서 밥이나 산책을 딱 한 번만 기록해 보시길 바랍니다\. 기록이 쌓일수록 알러지·물·산책 분석이 정확해집니다\.', 'Try recording one meal or walk in Pet. The more you record, the more accurate allergy, water and walk insights become.'),
  (670, '오늘 기록하면 챌린지가 이어집니다', 'Record today to keep your challenge going'),
  (680, '어제 기록을 이어 가 보시겠습니까\?', 'Keep yesterday''s streak going?'),
  (690, '오늘 한 줄만 더 남기면 이틀 연속입니다\. 홈의 「한 줄로 바로 적기」에 적으면 됩니다\.', 'One more line today makes two days in a row. Just write it in the one-line record on Home.'),
  (700, '천천히 다시 시작해 보시겠습니까\? 오늘은 한 줄만 남겨도 괜찮습니다\.', 'Ready to pick it back up? Just one line today is enough.'),
  (710, '(.+?) 일정이 있습니다', '\1 coming up'),
  (720, '함께 쓰기', 'Sharing'),
  (730, '함께 운동', 'Work out together'),
  (740, '캘린더', 'Calendar'),
  (750, '건강 및 생활', 'Health & daily life'),
  (760, '반려동물', 'Pets'),
  (770, '목표·리마인드', 'Goals & reminders'),
  (780, '실시간 문의', 'Live chat'),
  (790, '오류 보고', 'Error report'),
  (800, '공방', 'Workshop'),
  (810, '보안', 'Security'),
  (820, '모든 서비스', 'All services'),
  (830, '경조사 일정', 'Life event'),
  (840, '경조사', 'Life events'),
  (850, '답례', 'Return gift'),
  (860, '결혼식', 'wedding'),
  (870, '장례식', 'funeral'),
  (880, '돌잔치·출산', 'first birthday or birth'),
  (890, '생신·환갑', 'birthday'),
  (900, '집들이·개업', 'housewarming or opening'),
  (910, '목욕', 'bath'),
  (920, '양치', 'teeth brushing'),
  (930, '빗질', 'brushing'),
  (940, '발톱 정리', 'nail trim'),
  (950, '일간', 'Daily'),
  (960, '주간', 'Weekly'),
  (970, '월간', 'Monthly'),
  (980, '분기', 'Quarterly'),
  (990, '연간', 'Annual'),
  (1000, '입문', 'Starter'),
  (1010, '견습', 'Apprentice'),
  (1020, '숙련', 'Artisan'),
  (1030, '달인', 'Expert'),
  (1040, '명장', 'Master'),
  (1050, '장인', 'Craftsman'),
  (1060, '권한 회수', 'access revoked'),
  (1070, '기존 이용자', 'existing member'),
  (1080, '활성', 'active'),
  (1090, '해지', 'canceled'),
  (1100, '(\d+) 크레딧', '\1 credits'),
  (1110, '크레딧', 'credits'),
  (1120, '오전 (\d{1,2})시', '\1 AM'),
  (1130, '오후 (\d{1,2})시', '\1 PM'),
  (1140, '(\d{1,2})월 (\d{1,2})일', '\1/\2'),
  (1150, '\(월\)', '(Mon)'),
  (1160, '\(화\)', '(Tue)'),
  (1170, '\(수\)', '(Wed)'),
  (1180, '\(목\)', '(Thu)'),
  (1190, '\(금\)', '(Fri)'),
  (1200, '\(토\)', '(Sat)'),
  (1210, '\(일\)', '(Sun)')
on conflict (ord) do update set pat = excluded.pat, en = excluded.en;
