-- ============================================================
-- [DEMO] CV(이력서·포트폴리오) 체험용 가짜 데이터 — 삽입 블록
-- 전제: demo/00-header.sql 이 먼저 실행되어 _demo_target(id, email) 에 대상 계정 1건이 들어 있어야 합니다.
-- · 추가만 합니다. 기존 데이터는 지우지도 덮어쓰지도 않습니다. 두 번 실행해도 중복되지 않습니다(멱등).
-- · 표식: 섹션·항목·열람코드·정보요청의 id 가 'de30de30' 으로 시작(계정별로 달라지는 결정적 UUID),
--         열람코드 'DEMO-…', 열람기록 user_agent='DEMO-DATA', 프로필 이메일 'hong.demo@example.com'.
--   → demo/cv-cleanup.sql 이 이 표식만 골라 지웁니다.
-- · 인물·회사·연락처는 모두 가짜입니다(example.com, 010-0000-0000).
-- ============================================================
do $demo_cv$
declare
  u   uuid := (select id from _demo_target);
  base_pos int;
  n_sec int; n_item int;
begin
  if u is null then raise exception '_demo_target 이 비어 있습니다. demo/00-header.sql 을 먼저 실행하세요.'; end if;
  if to_regclass('resume_archive.profile') is null then raise exception 'resume_archive 스키마(CV)가 없습니다.'; end if;

  -- 1) 프로필: 없으면 앱(ensure_profile)과 같은 방식으로 생성. 이미 내용이 있으면 건드리지 않음(비어 있을 때만 채움)
  insert into resume_archive.profile (owner_id, full_name) values (u, '') on conflict (owner_id) do nothing;
  update resume_archive.profile set
    full_name = '홍길동',
    role      = '백엔드·데이터 엔지니어 (체험용 가짜 프로필)',
    summary   = '7년차 백엔드·데이터 엔지니어 홍길동입니다. 결제·물류 도메인에서 일일 1,200만 건 규모의 이벤트 파이프라인을 설계·운영했고, 조회 지연을 평균 38% 줄였습니다. 작게 쪼개 빠르게 배포하고, 숫자로 검증하는 방식을 좋아합니다.' || E'\n' || '※ 이 화면의 모든 내용은 체험용 가짜 데이터입니다.',
    email     = 'hong.demo@example.com',
    phone     = '010-0000-0000',
    location  = '서울 (체험용)',
    links     = '[{"label":"GitHub","url":"https://example.com/hong-gildong"},{"label":"기술 블로그","url":"https://example.com/blog/hong"},{"label":"LinkedIn","url":"https://example.com/in/hong-gildong"}]'::jsonb,
    en        = '{"role":"Backend & Data Engineer (demo profile)","summary":"Backend and data engineer with 7 years of experience. Designed and operated an event pipeline handling 12M events/day in payments and logistics, cutting average query latency by 38%. I ship in small increments and validate with numbers. All content here is fake demo data.","location":"Seoul (demo)","full_name":"Gildong Hong"}'::jsonb
  where owner_id = u and coalesce(full_name,'') = '' and coalesce(role,'') = '' and coalesce(summary,'') = '';
  if not found then raise notice '프로필에 이미 내용이 있어 그대로 둡니다(섹션·항목만 추가).'; end if;

  select coalesce(max(position) + 1, 0) into base_pos from resume_archive.sections where owner_id = u;

  -- 2) 섹션 (id = de30de30 + md5(계정+키) → 결정적·계정별 유일)
  insert into resume_archive.sections (id, owner_id, title, kind, description, position, visible, en)
  select ('de30de30' || substr(md5(u::text || 'sec:' || k), 9, 24))::uuid, u, t, kd, ds, base_pos + p, true, e::jsonb
  from (values
    ('career','경력', 'timeline', '최근 경력부터 표시합니다.', 0, '{"title":"Experience","description":"Most recent first."}'),
    ('proj',  '프로젝트', 'grid', '성과 수치가 있는 대표 프로젝트입니다.', 1, '{"title":"Projects","description":"Selected projects with measurable results."}'),
    ('edu',   '학력', 'timeline', '', 2, '{"title":"Education"}'),
    ('cert',  '자격증', 'timeline', '', 3, '{"title":"Certifications"}'),
    ('award', '수상', 'timeline', '', 4, '{"title":"Awards"}'),
    ('skill', '기술 스택', 'grid', '', 5, '{"title":"Skills"}'),
    ('act',   '대외 활동', 'timeline', '', 6, '{"title":"Activities"}')
  ) as s(k, t, kd, ds, p, e)
  on conflict (id) do nothing;
  get diagnostics n_sec = row_count;

  -- 3) 항목
  with d(sk, ik, pos, title, org, role, period, descr, tags, link, link_label, hl, rel, en) as (values
    -- 경력
    ('career','c1',0,'시니어 백엔드 엔지니어','가나다페이 (가상)','결제플랫폼팀 리드','2023.03 ~ 현재',
     '결제 승인·정산 플랫폼을 리드하며 이벤트 기반 구조로 전환했습니다.',
     '{Kotlin,Kafka,PostgreSQL,AWS}','https://example.com/company/ganadapay','회사 소개',
     '{"일일 결제 이벤트 1,200만 건 처리 파이프라인 설계·운영","정산 배치 소요 시간 4시간 → 55분 (-77%)","팀 6명 리드, 온콜 인수인계 문서화로 야간 호출 월 9건 → 3건"}','{p1,p2}',
     '{"title":"Senior Backend Engineer","org":"GanadaPay (fictional)","role":"Payments Platform Lead","description":"Led the payment authorization and settlement platform, migrating it to an event-driven architecture.","link_label":"Company","highlights":["Designed and operated a pipeline for 12M payment events/day","Cut settlement batch time from 4h to 55min (-77%)","Led a team of 6; reduced night-time pages from 9 to 3 per month"]}'),
    ('career','c2',1,'백엔드 엔지니어','라마물류 (가상)','주문·배송 도메인','2020.07 ~ 2023.02',
     '주문·배송 추적 API와 재고 동기화 서비스를 개발했습니다.',
     '{Java,Spring,Redis,MySQL}','','',
     '{"배송 조회 API p95 응답 820ms → 210ms (-74%)","재고 불일치 건수 월 340건 → 12건","MSA 전환 시 무중단 이관 3회 수행"}','{p3}',
     '{"title":"Backend Engineer","org":"RamaLogistics (fictional)","role":"Order & Delivery domain","description":"Built order/delivery tracking APIs and an inventory sync service.","highlights":["Delivery tracking API p95 latency 820ms -> 210ms (-74%)","Inventory mismatches 340 -> 12 per month","Performed 3 zero-downtime migrations during microservice split"]}'),
    ('career','c3',2,'주니어 개발자','바사소프트 (가상)','SI 사업부','2018.09 ~ 2020.06',
     '공공·금융 SI 프로젝트에서 업무 시스템 화면과 API를 개발했습니다.',
     '{Java,Oracle,JSP}','','',
     '{"고객사 3곳 시스템 구축 참여, 무사고 오픈","월말 정산 쿼리 튜닝으로 실행 시간 18분 → 2분"}','{}',
     '{"title":"Junior Developer","org":"BasaSoft (fictional)","role":"SI Division","description":"Developed business system screens and APIs for public-sector and finance SI projects.","highlights":["Joined 3 client system builds, all launched incident-free","Tuned month-end settlement query from 18min to 2min"]}'),
    ('career','c4',3,'개발 인턴','사아테크 (가상)','플랫폼팀','2018.01 ~ 2018.06',
     '사내 관리자 도구의 통계 화면을 개발했습니다.','{JavaScript,Node.js}','','',
     '{"통계 대시보드 6종 구현, 운영팀 주간 리포트 작업 시간 -60%"}','{}',
     '{"title":"Development Intern","org":"SaaTech (fictional)","role":"Platform team","description":"Built statistics screens for an internal admin tool.","highlights":["Delivered 6 dashboards; cut ops weekly report effort by 60%"]}'),
    ('career','c5',4,'프리랜서 개발 (사이드)','개인 사업 (가상)','1인 개발','2021.01 ~ 2022.12',
     '소상공인 예약·재고 관리 웹앱을 퇴근 후 개발·운영했습니다.','{React,Supabase}','https://example.com/sideproject','데모 보기',
     '{"유료 매장 14곳 확보, 월 반복 매출 98만 원","이탈률 월 6.2% → 3.1%"}','{}',
     '{"title":"Freelance (side)","org":"Personal business (fictional)","role":"Solo developer","description":"Built and ran a reservation/inventory web app for small shops after work.","link_label":"View demo","highlights":["14 paying shops, MRR KRW 980K","Monthly churn 6.2% -> 3.1%"]}'),
    -- 프로젝트
    ('proj','p1',0,'실시간 결제 이벤트 파이프라인','가나다페이 (가상)','설계·구현','2023.05 ~ 2024.02',
     'Kafka 기반 이벤트 소싱 구조로 결제 상태 변화를 실시간 집계하고, 장애 시 재처리를 자동화했습니다.',
     '{Kafka,Kotlin,Flink}','https://example.com/projects/pipeline','사례 읽기',
     '{"처리량 일 1,200만 건, 지연 p99 1.8초","재처리 자동화로 수동 복구 월 14시간 → 0"}','{c1}',
     '{"title":"Real-time Payment Event Pipeline","org":"GanadaPay (fictional)","role":"Design & implementation","description":"Aggregated payment state changes in real time with Kafka-based event sourcing and automated reprocessing on failure.","link_label":"Read case","highlights":["12M events/day, p99 latency 1.8s","Manual recovery 14h/month -> 0 via automated reprocessing"]}'),
    ('proj','p2',1,'정산 배치 고도화','가나다페이 (가상)','리드','2024.03 ~ 2024.08',
     '단일 배치를 파티션 병렬 구조로 바꿔 정산 시간을 대폭 줄였습니다.','{Spring Batch,PostgreSQL}','','',
     '{"소요 시간 4시간 → 55분","정산 오류 건수 -92%"}','{c1}',
     '{"title":"Settlement Batch Overhaul","org":"GanadaPay (fictional)","role":"Lead","description":"Replaced a monolithic batch with a partitioned parallel design, drastically reducing run time.","highlights":["Run time 4h -> 55min","Settlement errors -92%"]}'),
    ('proj','p3',2,'배송 추적 API 재설계','라마물류 (가상)','백엔드 담당','2021.06 ~ 2021.11',
     '캐시 계층과 읽기 전용 모델을 도입해 조회 성능을 개선했습니다.','{Java,Redis,Elasticsearch}','','',
     '{"p95 820ms → 210ms","피크 시간 서버 비용 -31%"}','{c2}',
     '{"title":"Delivery Tracking API Redesign","org":"RamaLogistics (fictional)","role":"Backend","description":"Improved read performance with a cache layer and read-only models.","highlights":["p95 820ms -> 210ms","Peak-hour server cost -31%"]}'),
    ('proj','p4',3,'소상공인 예약·재고 앱','개인 사업 (가상)','기획·개발·운영','2021.01 ~ 2022.12',
     '예약 캘린더, 재고 알림, 월간 매출 리포트를 제공하는 웹앱입니다.','{React,Supabase,Stripe}','https://example.com/sideproject','서비스 보기',
     '{"유료 매장 14곳","주간 활성 사용자 210명"}','{c5}',
     '{"title":"Reservation & Inventory App for Small Shops","org":"Personal business (fictional)","role":"Planning, development, operations","description":"A web app offering a booking calendar, stock alerts, and monthly sales reports.","link_label":"View service","highlights":["14 paying shops","210 weekly active users"]}'),
    ('proj','p5',4,'사내 데이터 카탈로그','가나다페이 (가상)','공동 개발','2024.09 ~ 2025.03',
     '테이블·컬럼 설명과 소유자를 검색할 수 있는 카탈로그를 만들었습니다.','{Python,OpenSearch,dbt}','','',
     '{"데이터 문의 슬랙 건수 주 60건 → 22건","핵심 테이블 설명 커버리지 31% → 88%"}','{}',
     '{"title":"Internal Data Catalog","org":"GanadaPay (fictional)","role":"Co-developer","description":"Built a searchable catalog of tables, columns, and owners.","highlights":["Data questions in Slack 60 -> 22 per week","Core table documentation coverage 31% -> 88%"]}'),
    ('proj','p6',5,'오픈소스 CSV 검증 도구','개인 (가상)','메인테이너','2022.04 ~ 현재',
     '대용량 CSV를 스키마 규칙으로 검증하는 CLI 도구입니다.','{Go,CLI,OSS}','https://example.com/hong-gildong/csvcheck','저장소',
     '{"GitHub 스타 1,400개(가상)","1GB 파일 검증 9초"}','{}',
     '{"title":"Open-source CSV Validator","org":"Personal (fictional)","role":"Maintainer","description":"A CLI that validates large CSV files against schema rules.","link_label":"Repository","highlights":["1,400 GitHub stars (fictional)","Validates a 1GB file in 9s"]}'),
    -- 학력
    ('edu','e1',0,'컴퓨터공학 전공','가상대학교','학사 · 졸업','2012.03 ~ 2018.02',
     '컴퓨터공학 전공. 학점 3.8 / 4.5. 데이터베이스 연구실 학부 연구생.','{컴퓨터공학,데이터베이스}','','',
     '{"졸업 프로젝트 최우수상","학부 연구생 2년(DB 인덱스 연구)"}','{}',
     '{"title":"B.S. in Computer Science","org":"Gasang University (fictional)","role":"Bachelor''s · Graduated","description":"Computer Science. GPA 3.8 / 4.5. Undergraduate researcher in a database lab.","highlights":["Best capstone project award","2 years as undergraduate researcher (DB indexing)"]}'),
    ('edu','e2',1,'데이터 엔지니어링 부트캠프','가상 아카데미','수료','2018.03 ~ 2018.08',
     '데이터 파이프라인·SQL 집중 과정 (총 480시간).','{SQL,Airflow,Spark}','','',
     '{"최종 프로젝트 팀 1위 / 18팀"}','{}',
     '{"title":"Data Engineering Bootcamp","org":"Gasang Academy (fictional)","role":"Completed","description":"Intensive data pipeline and SQL course (480 hours total).","highlights":["1st place in final project among 18 teams"]}'),
    -- 자격증
    ('cert','q1',0,'정보처리기사','한국산업인력공단 (가상 표기)','','2017.11',
     '국가기술자격 (체험용 가짜 표기).','{국가기술자격}','','','{}','{}',
     '{"title":"Engineer Information Processing","org":"HRD Korea (fictional)","description":"National technical qualification (fake demo entry)."}'),
    ('cert','q2',1,'AWS Certified Solutions Architect – Associate','Amazon Web Services (가상 표기)','','2022.05',
     '클라우드 아키텍처 설계 자격 (체험용 가짜 표기).','{AWS,Cloud}','https://example.com/cert/aws','인증 확인',
     '{}','{}',
     '{"title":"AWS Certified Solutions Architect – Associate","org":"Amazon Web Services (fictional entry)","description":"Cloud architecture certification (fake demo entry).","link_label":"Verify"}'),
    ('cert','q3',2,'SQLD (SQL 개발자)','한국데이터산업진흥원 (가상 표기)','','2018.06',
     '데이터 모델링·SQL 활용 자격 (체험용 가짜 표기).','{SQL}','','','{}','{}',
     '{"title":"SQL Developer (SQLD)","org":"KDATA (fictional entry)","description":"Data modeling and SQL qualification (fake demo entry)."}'),
    ('cert','q4',3,'OPIc IH · TOEIC 930','가상평가원','','2019.10',
     '영어 회화 IH, 토익 930점 (체험용 가짜 점수).','{English}','','','{}','{}',
     '{"title":"OPIc IH · TOEIC 930","org":"Gasang Testing Org (fictional)","description":"English speaking IH and TOEIC 930 (fake demo scores)."}'),
    -- 수상
    ('award','a1',0,'사내 올해의 엔지니어','가나다페이 (가상)','대상','2024.12',
     '결제 파이프라인 안정화 기여로 전사 1명 선정.','{수상}','','',
     '{"전사 인원 320명 중 1명"}','{c1,p1}',
     '{"title":"Engineer of the Year","org":"GanadaPay (fictional)","role":"Grand prize","description":"Selected as 1 of the company for stabilizing the payment pipeline.","highlights":["1 out of 320 employees"]}'),
    ('award','a2',1,'가상 해커톤 데이터 부문 최우수상','가상 개발자협회','최우수상','2021.10',
     '48시간 해커톤에서 물류 경로 최적화 서비스로 수상.','{해커톤,최적화}','','',
     '{"참가 64팀 중 1위","상금 300만 원(가상)"}','{}',
     '{"title":"Fictional Hackathon – Data Track Grand Prize","org":"Gasang Developers Association","role":"Grand prize","description":"Won with a delivery route optimization service in a 48-hour hackathon.","highlights":["1st among 64 teams","Prize KRW 3M (fictional)"]}'),
    ('award','a3',2,'졸업 프로젝트 최우수상','가상대학교','최우수상','2017.12',
     '학과 졸업 프로젝트 발표 최우수상.','{수상}','','','{}','{}',
     '{"title":"Best Capstone Project","org":"Gasang University (fictional)","role":"Best award","description":"Top award at the department capstone showcase."}'),
    -- 기술 스택 (grid)
    ('skill','s1',0,'언어','','주력','',
     'Kotlin · Java · Go · SQL · Python','{Kotlin,Java,Go,SQL,Python}','','','{"Kotlin·Java 6년차","Go는 CLI·도구 위주"}','{}',
     '{"title":"Languages","role":"Primary","description":"Kotlin, Java, Go, SQL, Python","highlights":["6 years of Kotlin/Java","Go mainly for CLI and tooling"]}'),
    ('skill','s2',1,'데이터 · 메시징','','주력','',
     'PostgreSQL · MySQL · Kafka · Redis · OpenSearch','{PostgreSQL,Kafka,Redis,OpenSearch}','','','{"일 1,200만 건 이벤트 운영 경험"}','{p1}',
     '{"title":"Data & Messaging","role":"Primary","description":"PostgreSQL, MySQL, Kafka, Redis, OpenSearch","highlights":["Operated 12M events/day"]}'),
    ('skill','s3',2,'클라우드 · 인프라','','실무','',
     'AWS (ECS, RDS, MSK) · Terraform · GitHub Actions','{AWS,Terraform,CI/CD}','','','{"배포 소요 40분 → 9분"}','{}',
     '{"title":"Cloud & Infrastructure","role":"Working","description":"AWS (ECS, RDS, MSK), Terraform, GitHub Actions","highlights":["Deploy time 40min -> 9min"]}'),
    ('skill','s4',3,'프론트엔드','','보조','',
     'React · TypeScript · 간단한 대시보드 제작','{React,TypeScript}','','','{}','{}',
     '{"title":"Frontend","role":"Supporting","description":"React, TypeScript, building simple dashboards"}'),
    -- 대외 활동
    ('act','x1',0,'데이터 엔지니어링 밋업 발표','가상 개발자 커뮤니티','발표자','2024.06',
     '"이벤트 재처리 설계" 주제로 발표 (참석 180명, 만족도 4.7/5).','{발표,Kafka}','https://example.com/talk/reprocessing','발표 자료',
     '{"참석 180명","만족도 4.7 / 5"}','{p1}',
     '{"title":"Data Engineering Meetup Talk","org":"Gasang Dev Community","role":"Speaker","description":"Talked about event reprocessing design (180 attendees, 4.7/5 satisfaction).","link_label":"Slides","highlights":["180 attendees","Satisfaction 4.7 / 5"]}'),
    ('act','x2',1,'신입 개발자 멘토링','가나다페이 (가상)','멘토','2023.04 ~ 현재',
     '신입 4명 온보딩 멘토링, 코드리뷰 가이드 문서 작성.','{멘토링,코드리뷰}','','',
     '{"멘티 4명 전원 3개월 내 단독 배포"}','{c1}',
     '{"title":"Junior Developer Mentoring","org":"GanadaPay (fictional)","role":"Mentor","description":"Mentored 4 new hires and wrote a code review guide.","highlights":["All 4 mentees shipped independently within 3 months"]}'),
    ('act','x3',2,'기술 블로그 운영','개인 (가상)','운영자','2019.03 ~ 현재',
     '데이터·백엔드 글 64편 게시, 누적 조회 18만 회(가상).','{블로그,글쓰기}','https://example.com/blog/hong','블로그 가기',
     '{"게시글 64편","누적 조회 18만 회(가상)"}','{}',
     '{"title":"Tech Blog","org":"Personal (fictional)","role":"Author","description":"64 posts on data and backend topics; 180K total views (fictional).","link_label":"Visit blog","highlights":["64 posts","180K views (fictional)"]}')
  )
  insert into resume_archive.items
    (id, owner_id, section_id, title, org, role, period, description, tags, link, link_label, highlights, related, en, position)
  select ('de30de30' || substr(md5(u::text || 'item:' || d.ik), 9, 24))::uuid, u,
         ('de30de30' || substr(md5(u::text || 'sec:' || d.sk), 9, 24))::uuid,
         d.title, d.org, d.role, d.period, d.descr, d.tags::text[], d.link, d.link_label, d.hl::text[],
         coalesce((select array_agg(('de30de30' || substr(md5(u::text || 'item:' || r), 9, 24))::uuid::text)
                     from unnest(d.rel::text[]) r), '{}'),
         d.en::jsonb, d.pos
  from d
  where exists (select 1 from resume_archive.sections s
                 where s.id = ('de30de30' || substr(md5(u::text || 'sec:' || d.sk), 9, 24))::uuid and s.owner_id = u)
  on conflict (id) do nothing;
  get diagnostics n_item = row_count;

  -- 4) 열람 코드 2개 (코드는 전역 유일 → 계정별 접미사)
  insert into resume_archive.access_codes (id, owner_id, code, label, expires_at, revoked, uses, last_used_at, created_at)
  select ('de30de30' || substr(md5(u::text || 'code:' || k), 9, 24))::uuid, u,
         'DEMO-' || upper(substr(md5(u::text), 1, 4)) || '-' || k, l, ex, rv, us, lu, now() - ago
  from (values
    ('A1', '체험 · 채용 담당자용 (30일)', now() + interval '30 days', false, 4, now() - interval '1 day',  interval '6 days'),
    ('B2', '체험 · 지난 헤드헌터용 (만료)', now() - interval '3 days',  false, 2, now() - interval '9 days', interval '20 days')
  ) as c(k, l, ex, rv, us, lu, ago)
  on conflict do nothing;

  -- 5) 열람 기록 (표식: user_agent = 'DEMO-DATA'; 이미 있으면 추가하지 않음)
  if not exists (select 1 from resume_archive.access_logs where owner_id = u and user_agent = 'DEMO-DATA')
     and exists (select 1 from resume_archive.access_codes where id = ('de30de30' || substr(md5(u::text || 'code:A1'), 9, 24))::uuid) then
    insert into resume_archive.access_logs (code, owner_id, user_agent, created_at)
    select 'DEMO-' || upper(substr(md5(u::text), 1, 4)) || '-' || k, u, 'DEMO-DATA', now() - ago
    from (values ('A1', interval '1 day'), ('A1', interval '2 days 3 hours'), ('A1', interval '4 days'), ('A1', interval '5 days 6 hours'),
                 ('B2', interval '9 days'), ('B2', interval '12 days 2 hours')) as l(k, ago);
  end if;

  -- 6) 추가 정보 요청 (대기 2 · 처리 1)
  insert into resume_archive.info_requests (id, owner_id, access_code, item_id, item_title, requester_email, message, status, created_at, resolved_at)
  select ('de30de30' || substr(md5(u::text || 'req:' || k), 9, 24))::uuid, u,
         'DEMO-' || upper(substr(md5(u::text), 1, 4)) || '-' || cd,
         ('de30de30' || substr(md5(u::text || 'item:' || ik), 9, 24))::uuid,
         it, em, msg, st, now() - ago, case when st = 'resolved' then now() - ago + interval '5 hours' end
  from (values
    ('r1', 'A1', 'p1', '실시간 결제 이벤트 파이프라인', 'recruiter.demo@example.com', '파이프라인에서 본인이 직접 담당한 범위와 팀 규모를 더 알고 싶습니다.', 'pending',  interval '1 day'),
    ('r2', 'A1', 'c2', '백엔드 엔지니어', 'hr.demo@example.com', '라마물류 재직 기간 중 재고 동기화 개선의 구체적 지표가 궁금합니다.', 'pending', interval '3 days'),
    ('r3', 'B2', 'a2', '가상 해커톤 데이터 부문 최우수상', 'headhunter.demo@example.com', '수상 당시 팀 구성과 사용 기술을 알려주실 수 있을까요?', 'resolved', interval '10 days')
  ) as q(k, cd, ik, it, em, msg, st, ago)
  on conflict (id) do nothing;

  raise notice '[DEMO CV] 새로 넣은 섹션 % · 항목 % (이미 있던 것은 건너뜀)', n_sec, n_item;
end
$demo_cv$;
