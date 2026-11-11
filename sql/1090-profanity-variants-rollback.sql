-- 1090 되돌리기 — cm_bad 를 1034 원래 정의로 복원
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
  then return true; end if;
  s := regexp_replace(x, '[[:space:]\.\-_\*~!@#\$%\^&\(\)\+=,;:''"`/\\|\?<>\[\]\{\}]+', '', 'g');
  return s like '%씨발%' or s like '%시발놈%' or s like '%시발년%' or s like '%개새끼%' or s like '%좆같%' or s like '%느금마%' or s like '%지랄하%' or s like '%병신새끼%';
end $$;
select '되돌리기 완료: cm_bad 원래대로' as result;
