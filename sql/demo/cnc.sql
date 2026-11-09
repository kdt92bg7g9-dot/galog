-- ============================================================
-- DATASMITH 체험용 가짜 데이터(데모) — C/C(경조사 장부)
-- ⚠ 테스트(스테이징) 전용. 먼저 00-header.sql 이 _demo_target 에 대상 계정을 넣어야 합니다.
-- · 추가만 합니다(기존 기록은 지우거나 덮어쓰지 않음). 메모가 '[데모]' 로 시작하는 행이 데모 데이터입니다.
-- · 행 id 는 (계정, 번호)로 고정 계산 → 여러 번 실행해도 중복되지 않습니다.
-- · 지우기: cnc-cleanup.sql (메모가 '[데모]' 로 시작하는 행만 삭제)
-- · 경조사 81건(최근 약 3년), 주소록 15명. 이름·전화번호·계좌는 모두 가짜(010-0000-xxxx, 000-000-000000)입니다.
-- ============================================================
do $demo_cnc$
declare
  v_uid uuid := (select id from _demo_target);
  v_has_label boolean := exists (select 1 from information_schema.columns where table_schema='public' and table_name='cnc_entries' and column_name='kind_label');
  v_has_inv   boolean := exists (select 1 from information_schema.columns where table_schema='public' and table_name='cnc_entries' and column_name='invited');
  v_has_school boolean := exists (select 1 from pg_constraint where conrelid='public.cnc_entries'::regclass and contype='c' and pg_get_constraintdef(oid) like '%school%');
  v_n int := 0; v_c int := 0; r record;
begin
  if v_uid is null then raise exception '대상 계정이 없습니다. 00-header.sql 을 먼저 실행하세요.'; end if;
  if to_regclass('public.cnc_entries') is null or to_regclass('public.cnc_contacts') is null then
    raise exception 'C/C 표가 없습니다. 1036-cnc-service.sql / 1038-cnc-contacts.sql 을 먼저 실행하세요.'; end if;

  -- 경조사 기록 (n, 며칠 전, 방향, 종류, 직접입력 이름, 이름, 관계, 금액, 형태, 참석, 초대, 메모)
  for r in select * from (values
  (1,1010,'out','wedding',null,'김도윤','friend',100000,'cash',true,true,'[데모] 대학 시절 룸메이트'),
  (2,700,'in','baby',null,'김도윤','friend',50000,'cash',true,true,'[데모] 아들 돌잔치'),
  (3,380,'out','housewarm',null,'김도윤','friend',50000,'gift',true,true,'[데모] 집들이 선물 휴지 세트'),
  (4,120,'in','wedding',null,'김도윤','friend',100000,'cash',true,true,'[데모] 내 결혼식'),
  (5,940,'in','wedding',null,'이서준','work',100000,'cash',true,true,'[데모] 내 결혼식 팀장님'),
  (6,520,'out','funeral',null,'이서준','work',50000,'cash',false,false,'[데모] 모친상 소식 늦게 들음, 계좌 이체'),
  (7,260,'in','baby',null,'이서준','work',50000,'cash',true,true,'[데모] 첫째 돌잔치'),
  (8,40,'in','housewarm',null,'이서준','work',50000,'gift',false,true,'[데모] 집들이 선물 도착'),
  (9,1050,'in','wedding',null,'박지우','relative',300000,'cash',true,true,'[데모] 내 결혼식 외삼촌댁'),
  (10,600,'in','baby',null,'박지우','relative',100000,'cash',true,true,'[데모] 아들 돌잔치'),
  (11,330,'out','funeral',null,'박지우','relative',100000,'cash',true,true,'[데모] 조부상'),
  (12,90,'in','birthday',null,'박지우','relative',50000,'cash',true,true,'[데모] 어머니 환갑 때'),
  (13,980,'out','wedding',null,'최하은','family',500000,'cash',true,true,'[데모] 동생 결혼식'),
  (14,640,'out','baby',null,'최하은','family',200000,'cash',true,true,'[데모] 조카 돌잔치'),
  (15,300,'out','birthday',null,'최하은','family',200000,'cash',true,true,'[데모] 아버지 칠순 같이 준비'),
  (16,60,'in','birthday',null,'최하은','family',100000,'cash',true,true,'[데모] 내 생일 용돈'),
  (17,900,'out','wedding',null,'정민호','school',100000,'cash',true,true,'[데모] 동문 모임 친구'),
  (18,560,'out','funeral',null,'정민호','school',100000,'cash',true,true,'[데모] 부친상 동문 조문'),
  (19,210,'in','funeral',null,'정민호','school',100000,'cash',true,true,'[데모] 장인상 조의금'),
  (20,25,'out','baby',null,'정민호','school',50000,'cash',false,true,'[데모] 출장으로 불참 계좌 이체'),
  (21,820,'out','wedding',null,'강예린','friend',100000,'cash',true,true,'[데모] 고등학교 친구'),
  (22,450,'in','wedding',null,'강예린','friend',100000,'cash',true,true,'[데모] 내 신혼 집들이 겸'),
  (23,180,'out','baby',null,'강예린','friend',100000,'cash',true,true,'[데모] 딸 돌잔치'),
  (24,870,'out','wedding',null,'윤태양','work',50000,'cash',true,true,'[데모] 같은 팀 동료'),
  (25,480,'out','baby',null,'윤태양','work',50000,'cash',false,true,'[데모] 출산 축하'),
  (26,150,'out','funeral',null,'윤태양','work',50000,'cash',true,true,'[데모] 부친상'),
  (27,780,'in','wedding',null,'한소율','acquaint',50000,'cash',true,false,'[데모] 청첩장 안 보냈는데 와 주심'),
  (28,350,'out','funeral',null,'한소율','acquaint',50000,'cash',false,false,'[데모] 소식만 듣고 송금'),
  (29,110,'out','housewarm',null,'한소율','acquaint',30000,'gift',true,true,'[데모] 집들이 화분'),
  (30,1000,'out','wedding',null,'오세훈','relative',200000,'cash',true,true,'[데모] 사촌 형 결혼식'),
  (31,560,'out','funeral',null,'오세훈','relative',100000,'cash',true,true,'[데모] 큰아버지 상'),
  (32,240,'in','funeral',null,'오세훈','relative',100000,'cash',true,true,'[데모] 외할머니 장례'),
  (33,50,'in','baby',null,'오세훈','relative',100000,'cash',true,true,'[데모] 딸 백일'),
  (34,750,'in','wedding',null,'서지안','friend',200000,'cash',true,true,'[데모] 내 결혼식 절친'),
  (35,410,'in','baby',null,'서지안','friend',100000,'cash',true,true,'[데모] 아들 돌잔치'),
  (36,140,'out','wedding',null,'서지안','friend',100000,'cash',true,true,'[데모] 서지안 결혼식'),
  (37,690,'out','wedding',null,'임나연','work',100000,'cash',true,true,'[데모] 입사 동기'),
  (38,310,'out','birthday',null,'임나연','work',30000,'gift',true,true,'[데모] 팀 점심 후 케이크'),
  (39,35,'in','wedding',null,'임나연','work',100000,'cash',true,true,'[데모] 내 결혼식 하객'),
  (40,850,'out','funeral',null,'송진우','acquaint',50000,'cash',true,true,'[데모] 이웃 어르신 상'),
  (41,430,'in','housewarm',null,'송진우','acquaint',50000,'gift',true,true,'[데모] 집들이 이웃'),
  (42,75,'out','birthday',null,'송진우','acquaint',50000,'cash',true,true,'[데모] 아버님 팔순'),
  (43,920,'in','wedding',null,'배수아','family',500000,'cash',true,true,'[데모] 내 결혼식 이모'),
  (44,570,'out','birthday',null,'배수아','family',100000,'cash',true,true,'[데모] 이모 환갑'),
  (45,220,'out','funeral',null,'배수아','family',200000,'cash',true,true,'[데모] 외삼촌 상'),
  (46,15,'out','housewarm',null,'배수아','family',100000,'cash',true,true,'[데모] 이사 축하'),
  (47,790,'out','wedding',null,'문지호','school',50000,'cash',true,true,'[데모] 학과 동기'),
  (48,260,'out','baby',null,'문지호','school',50000,'cash',false,true,'[데모] 송금만'),
  (49,100,'in','funeral',null,'문지호','school',100000,'cash',true,true,'[데모] 조문 와 줌'),
  (50,1060,'out','wedding',null,'노은서','friend',100000,'cash',true,true,'[데모] 모임 친구'),
  (51,500,'out','baby',null,'노은서','friend',50000,'cash',true,true,'[데모] 아들 돌'),
  (52,200,'out','funeral',null,'노은서','friend',100000,'cash',true,true,'[데모] 아버님 상'),
  (53,670,'in','birthday',null,'장현우','relative',100000,'cash',true,true,'[데모] 어머니 칠순'),
  (54,280,'out','wedding',null,'장현우','relative',100000,'cash',true,true,'[데모] 사촌 결혼'),
  (55,55,'in','housewarm',null,'장현우','relative',100000,'cash',true,true,'[데모] 집들이 선물 현금'),
  (56,960,'out','wedding',null,'홍길동 부장','work',100000,'cash',true,true,'[데모] 거래처 부장'),
  (57,830,'out','funeral',null,'신영수','work',100000,'cash',true,true,'[데모] 거래처 대표 부친상'),
  (58,720,'out','wedding',null,'권나래','friend',50000,'cash',false,true,'[데모] 해외 출장 중 계좌 이체'),
  (59,590,'out','baby',null,'마재원','acquaint',30000,'gift',true,true,'[데모] 아기 옷'),
  (60,470,'out','housewarm',null,'도하준','friend',50000,'gift',true,true,'[데모] 공기청정기 공동 선물'),
  (61,390,'out','wedding',null,'조아라','work',100000,'wreath',false,true,'[데모] 화환만 보냄'),
  (62,340,'out','funeral',null,'류성민','work',100000,'wreath',false,true,'[데모] 근조화환'),
  (63,270,'out','birthday',null,'남궁혁','relative',100000,'cash',true,true,'[데모] 고모부 칠순'),
  (64,230,'out','housewarm',null,'탁재민','friend',30000,'gift',true,true,'[데모] 세제 세트'),
  (65,190,'in','wedding',null,'구예준','school',100000,'cash',true,true,'[데모] 동문 선배 와 줌'),
  (66,170,'in','funeral',null,'채수빈','friend',50000,'cash',true,true,'[데모] 조의금'),
  (67,130,'out','wedding',null,'엄지원','acquaint',50000,'cash',true,false,'[데모] 청첩장 없이 소식만 듣고 참석'),
  (68,95,'out','baby',null,'변도현','work',50000,'cash',true,true,'[데모] 돌잔치 참석'),
  (69,80,'out','etc','퇴임식','안유진','friend',50000,'cash',true,true,'[데모] 친구 퇴임 축하 모임'),
  (70,45,'out','etc','입학 축하','하준서','relative',100000,'cash',true,true,'[데모] 조카 입학 축하'),
  (71,30,'in','etc','상견례','국민재','family',200000,'cash',true,true,'[데모] 상견례 후 어른들이 챙겨 주심'),
  (72,20,'out','funeral',null,'방수현','school',50000,'cash',false,false,'[데모] 동창 모친상 부고 문자만'),
  (73,10,'out','wedding',null,'피선우','friend',100000,'cash',true,true,'[데모] 다음 달 결혼 예정 지인'),
  (74,5,'in','birthday',null,'제갈민','relative',50000,'gift',true,true,'[데모] 생신 선물 받음'),
  (75,690,'in','baby',null,'모하나','friend',50000,'cash',true,true,'[데모] 아기 백일'),
  (76,540,'in','wedding',null,'석도영','work',100000,'cash',true,true,'[데모] 내 결혼식 대표님'),
  (77,160,'out','funeral',null,'유하린','friend',100000,'cash',true,true,'[데모] 어머님 상 부의'),
  (78,65,'out','baby',null,'천지후','relative',100000,'cash',true,true,'[데모] 조카 돌잔치'),
  (79,1085,'out','birthday',null,'탁은서','family',100000,'cash',true,true,'[데모] 할머니 팔순'),
  (80,560,'in','baby',null,'도소연','friend',50000,'cash',true,true,'[데모] 딸 돌잔치 와 줌'),
  (81,100,'in','birthday',null,'황보람','acquaint',30000,'gift',false,true,'[데모] 생일 선물 택배')
  ) as t(n,ago,dir,kind,lbl,person,rel,amount,gift,att,inv,memo)
  loop
    if exists (select 1 from public.cnc_entries where id = md5('demo-cnc-entry-' || v_uid::text || '-' || r.n)::uuid) then continue; end if;
    insert into public.cnc_entries(id,user_id,direction,kind,event_date,person,relation,amount,gift,attended,memo)
    values (md5('demo-cnc-entry-' || v_uid::text || '-' || r.n)::uuid, v_uid, r.dir, r.kind, current_date - r.ago, r.person,
            case when r.rel = 'school' and not v_has_school then 'friend' else r.rel end, r.amount, r.gift, r.att, r.memo);
    if v_has_inv then update public.cnc_entries set invited = r.inv where id = md5('demo-cnc-entry-' || v_uid::text || '-' || r.n)::uuid; end if;
    if v_has_label and r.lbl is not null then update public.cnc_entries set kind_label = r.lbl where id = md5('demo-cnc-entry-' || v_uid::text || '-' || r.n)::uuid; end if;
    v_n := v_n + 1;
  end loop;

  -- 주소록 (n, 이름, 전화, 관계, 은행, 계좌, 예금주, 메모)
  for r in select * from (values
  (1,'김도윤','010-0000-1001','friend','국민','000-000-000000','김도윤','[데모] 체험용 가짜 연락처'),
  (2,'이서준','010-0000-1002','work','신한','000-000-000000','이서준','[데모] 체험용 가짜 연락처'),
  (3,'박지우','010-0000-1003','relative','농협','000-000-000000','박지우','[데모] 체험용 가짜 연락처'),
  (4,'최하은','010-0000-1004','family','우리','000-000-000000','최하은','[데모] 체험용 가짜 연락처'),
  (5,'정민호','010-0000-1005','school','하나','000-000-000000','정민호','[데모] 체험용 가짜 연락처'),
  (6,'강예린','010-0000-1006','friend','카카오뱅크','000-000-000000','강예린','[데모] 체험용 가짜 연락처'),
  (7,'윤태양','010-0000-1007','work',null,null,null,'[데모] 체험용 가짜 연락처'),
  (8,'한소율','010-0000-1008','acquaint',null,null,null,'[데모] 체험용 가짜 연락처'),
  (9,'오세훈','010-0000-1009','relative','농협','000-000-000000','오세훈','[데모] 체험용 가짜 연락처'),
  (10,'서지안','010-0000-1010','friend','토스뱅크','000-000-000000','서지안','[데모] 체험용 가짜 연락처'),
  (11,'임나연','010-0000-1011','work',null,null,null,'[데모] 체험용 가짜 연락처'),
  (12,'송진우','010-0000-1012','acquaint',null,null,null,'[데모] 체험용 가짜 연락처'),
  (13,'배수아','010-0000-1013','family','국민','000-000-000000','배수아','[데모] 체험용 가짜 연락처'),
  (14,'문지호','010-0000-1014','school',null,null,null,'[데모] 체험용 가짜 연락처'),
  (15,'장현우','010-0000-1015','relative','신한','000-000-000000','장현우','[데모] 체험용 가짜 연락처')
  ) as t(n,name,phone,rel,bank,acct,holder,memo)
  loop
    if exists (select 1 from public.cnc_contacts where id = md5('demo-cnc-contact-' || v_uid::text || '-' || r.n)::uuid) then continue; end if;
    insert into public.cnc_contacts(id,user_id,name,phone,relation,bank,account_no,holder,memo)
    values (md5('demo-cnc-contact-' || v_uid::text || '-' || r.n)::uuid, v_uid, r.name, r.phone,
            case when r.rel = 'school' and not v_has_school then 'friend' else r.rel end, r.bank, r.acct, r.holder, r.memo);
    v_c := v_c + 1;
  end loop;
  raise notice 'C/C 데모: 경조사 % 건, 주소록 % 명 추가(이미 있던 데모 행은 건너뜀)', v_n, v_c;
end
$demo_cnc$;
