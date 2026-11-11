-- 1090 닮은 욕설·비하 표현 차단 보강 (서버 쪽 cm_bad 함수만 교체 — 데이터·표·권한 변경 없음)
-- · 「개쉐이」「개새키」「쌔끼」「씨팔」「쌍년」「호로새끼」「맘충」 등 변형을 닉네임·글·댓글 저장 직전에 막습니다.
-- · 「새끼」 홀로(고양이 새끼), 「쉐이크」, 「시팔월」, 「닥쳐올」 같은 일상어는 통과합니다.
-- · 화면(datasmith-guard.js)의 규칙과 같은 내용입니다. 이미 가입한 닉네임은 바뀌지 않습니다.
-- 되돌리기: sql/1090-profanity-variants-rollback.sql
create or replace function public.cm_bad(t text)
returns boolean language plpgsql immutable set search_path = public as $$
declare x text; s text;
begin
  if t is null or t = '' then return false; end if;
  x := lower(regexp_replace(t, 'shit\s?tzu', '', 'gi'));
  if x ~ '(^|[^가-힣])[시씨쓰]+\s?[발빨]+(놈|년|새끼)?(아|들|이야|이다|임|인)?($|[^가-힣])'
     or x ~ 'ㅅ\s*ㅂ|ㅆ\s*ㅂ|ㅂ\s*ㅅ|ㅈ\s*ㄹ|ㄲ\s*ㅈ|ㅄ'
     or x ~ '(^|[^가-힣])(병\s*신|븅\s*신)|개병신'
     or x ~ '지\s*랄|염\s*병|옘\s*병|미친\s*(놈|년|새끼|개)|또\s*라이'
     or x ~ '개\s*새\s*끼|개\s*새\s*키|개\s*(년|놈)|씹\s*(새|년|놈|할|창|쌔)|좆|존\s*나|졸\s*라|느\s*금\s*마|니\s*(애미|미|엄마)|애미\s*뒤|엿\s*(먹|이나)'
     or x ~ '(죽어|뒤져|뒈져|꺼져)\s*(버려|라|야지|줘)|죽여\s*버|죽여\s*주|죽일\s*(거|꺼|게)|패\s*죽|자살\s*(해|하라|이나)'
     or x ~ '(^|[^a-z])(fuck[a-z]*|f\*+ck|motherfuck[a-z]*|bitch[a-z]*|asshole|bastard|dickhead|shit)($|[^a-z])'
     -- [1090] 닮은 표현
     or x ~ '개\s*(쉐|섀|쌔|쉑|색)\s*(이($|[^크])|끼|키|기|히|퀴)|개\s*세\s*끼|개\s*새\s*(키|퀴|뀌)|개\s*(자식|같은\s*(놈|년|새|것))|개\s*(소리|지랄|좆)'
     or x ~ '(^|[^가-힣])([쌔쉐섀][끼키퀴]|새\s?[키퀴]|색\s?[끼히]|[씨시쓰쉬][팔벌]|[씨시]\s?[빨뻘]|씨\s?바|쌍\s?(년|놈|욕)|썅|호로\s?(새|자식|놈)[가-힣]{0,2}|후레\s?(자식|새|놈)[가-힣]{0,2}|[빙뱅]\s?신|병\s?쉰|지럴[가-힣]{0,3}|돌\s?아\s?이|도\s?라\s?이|찐\s?따|븅|닥\s?쳐|닥\s?치\s?고)(아|들|이야|이다|임|인|새끼|같[^[:space:]]*)?($|[^가-힣])'
     or x ~ '미친\s*(새\s*[키퀴]|쉐\s*이)|ㅅ\s*ㄲ|ㄱ\s*ㅅ\s*ㄲ|ㄷ\s*ㅊ'
     or x ~ '맘충|한남충|김치녀|된장녀|틀딱|짱깨|쪽바리|쪽발이|똥남아|일베충|메갈'
     or x ~ '(^|[^a-z])(cunt|slut|whore|nigg(er|a)s?|retard(ed)?|dumbass|jackass|stfu|piece of shit)($|[^a-z])'
  then return true; end if;
  s := regexp_replace(x, '[[:space:]\.\-_\*~!@#\$%\^&\(\)\+=,;:''"`/\\|\?<>\[\]\{\}]+', '', 'g');
  return s like '%씨발%' or s like '%시발놈%' or s like '%시발년%' or s like '%개새끼%' or s like '%좆같%' or s like '%느금마%' or s like '%지랄하%' or s like '%병신새끼%'
      or s like '%개쉑%' or s like '%개새키%' or s like '%개세끼%' or s like '%개쌔끼%' or s like '%개섀끼%' or s like '%개쉐끼%' or s like '%개쉐키%'
      or s like '%씨팔%' or s like '%씨빨%' or s like '%씨벌%' or s like '%씨부랄%' or s like '%씨바%';
end $$;
select '완료: cm_bad 보강' as result;
