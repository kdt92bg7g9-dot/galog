/* Everwalk 데이터 — 반려동물 종류·품종 기본값·무늬·대화 문장
   품종 한 줄 = 「이름|설정」. 설정 키: s 크기 · l 다리 · b 몸 길이 · w 통통함 · h 머리 · m 주둥이 · k 주둥이 폭 · E 귀 · z 귀 크기
   T 꼬리 · f 털 풍성함(0~1) · C 색(기본,밝은 부분,무늬) · e 눈 색 · n 코(부리) 색 · c4 볼 색 · P 무늬 · W 밝은 부분(c 가슴 b 배 p 발 P 긴 양말 m 주둥이 z 이마 줄 t 꼬리 끝)
   q 무늬 크기 · y 눈 크기 · L 다리 굵기 · x 특징(beard 수염, brows 눈썹, topknot 정수리 털, mane 갈기, bighead 둥근 머리털, snout 돼지코, crest 볏, hook 굽은 부리, wen 혹, longfin 긴 지느러미, spines 가시, spikes 돌기) */
(function () {
  'use strict';
  var SPECIES = {
    dog: { n: '강아지', word: '강아지', b: 'quad', base: 's=.85 l=.33 b=1 w=1 h=1 m=.13 k=1 E=fold z=1 T=straight f=.3 C=c7a27c,f4e6d4,5a3a22 e=3b2416 n=2b2220 P=solid q=1 y=1 L=1', speed: 1 },
    cat: { n: '고양이', word: '고양이', b: 'quad', base: 's=.55 l=.27 b=1 w=.88 h=1.12 m=0 k=1 E=cat z=1 T=cat f=.3 C=f0b26a,fbe9cf,d9822e e=c9a83a n=e89aa0 P=tabby q=1 y=1.3 L=.8', speed: .9 },
    rabbit: { n: '토끼', word: '토끼', b: 'rabbit', base: 's=.55 w=1 h=1 E=up z=1 f=.4 C=9a8a7a,f2ece4,5a4a3e e=2a1a14 n=e8a0a8 P=solid W=t q=1 y=1', speed: .8 },
    hamster: { n: '햄스터', word: '햄스터', b: 'rodent', base: 's=.3 b=1 w=1 h=1 E=round z=1 T=none f=.4 C=d9a35a,ffffff,6a4a3a e=111111 n=e8a0a8 W=cbm q=1 y=1', speed: .55 },
    guinea: { n: '기니피그', word: '기니피그', b: 'rodent', base: 's=.42 b=1.35 w=1 h=1 E=petal z=1 T=none f=.3 C=c8743a,ffffff,2a2a2a P=patches e=111111 n=e8a0a8 q=1 y=1', speed: .55 },
    chinchilla: { n: '친칠라', word: '친칠라', b: 'rodent', base: 's=.42 b=1 w=1 h=1 E=biground z=1.6 T=bushy f=.6 C=9aa0a8,f2f2f2,6a6e74 W=cb e=111111 n=e8a0a8 q=1 y=1.15', speed: .65 },
    hedgehog: { n: '고슴도치', word: '고슴도치', b: 'rodent', base: 's=.38 b=1.1 w=1 h=1 E=round z=.8 T=none f=0 C=6a5a4a,f2e6d6,3a2e24 W=cbm e=111111 n=2b2220 x=spines q=1 y=1', speed: .5 },
    ferret: { n: '페럿', word: '페럿', b: 'quad', base: 's=.6 l=.12 b=1.7 w=.72 h=.88 m=.08 k=.9 E=round z=.9 T=ferret f=.35 C=d9c8b0,f4ecdd,6a4a3a P=points e=1a1010 n=e8a0a8 q=1 y=1 L=.8', speed: .8 },
    pig: { n: '미니피그', word: '미니피그', b: 'quad', base: 's=.62 l=.16 b=1.1 w=1.3 h=1.05 m=.1 k=1.6 E=flop z=.8 T=pig f=0 C=f2c0b8,f6d6d0,3a3a3a e=2a1a14 n=e89a90 x=snout q=1 y=1 L=1.1', speed: .7 },
    bird: { n: '새', word: '새', b: 'bird', base: 's=.5 w=1 h=1 C=7ec850,f4e04a,2a2a2a e=111111 n=d9b08a P=solid q=1 y=1', speed: 1 },
    turtle: { n: '거북이', word: '거북이', b: 'turtle', base: 's=.6 w=1 h=1 C=5a7a3a,9aaa60,2a3a1a e=111111 n=3a3a2a P=solid q=1 y=1', speed: .3 },
    lizard: { n: '도마뱀', word: '도마뱀', b: 'lizard', base: 's=.6 b=1 w=1 h=1 C=f0c84a,f6e8c8,3a2a1a e=2a2a2a n=3a3a2a P=spots q=1 y=1', speed: .45 },
    fish: { n: '물고기', word: '물고기', b: 'fish', base: 's=.4 w=1 h=1 C=f07a2a,fbe0c0,ffffff e=111111 n=f07a2a P=solid q=1 y=1', speed: .6 }
  };
  var ORDER = ['dog', 'cat', 'rabbit', 'hamster', 'guinea', 'chinchilla', 'hedgehog', 'ferret', 'pig', 'bird', 'turtle', 'lizard', 'fish'];

  var BREEDS = {};
  BREEDS.dog = `
믹스견 (소형)|s=.55 l=.26 h=1.1 m=.1 E=flop f=.5 C=e8d5b5,fbf3e6,b38552
믹스견 (중형)|s=.85
믹스견 (대형)|s=1.12 l=.4 m=.16 E=flop C=d9b07a,f4e6d4,8a6a4a
백구|s=.9 l=.38 m=.14 E=prick T=curl f=.35 C=f6f0e4,ffffff,e8dcc8
황구|s=.9 l=.38 m=.14 E=prick T=curl f=.35 C=d9a35a,f3e2c2,b07a3a W=cbm
흑구|s=.9 l=.38 m=.14 E=prick T=curl f=.3 C=2a2a2a,3a3a3a,2a2a2a
바둑이|s=.8 l=.33 m=.13 E=flop T=straight f=.2 C=ffffff,ffffff,2a2a2a P=patches q=1.2
진돗개|s=.9 l=.38 m=.14 E=prick T=curl f=.35 C=efe4cf,ffffff,e2d4bc
진돗개 (황구)|s=.9 l=.38 m=.14 E=prick T=curl f=.35 C=d9a35a,f3e2c2,b07a3a W=cbm
진돗개 (재구)|s=.9 l=.38 m=.14 E=prick T=curl f=.35 C=b0a08a,e8dcc8,4a3a2a P=ticked W=cbm
풍산개|s=1 l=.4 m=.15 E=prick T=curl f=.5 C=f6f2ea,ffffff,e8e0d0
삽살개|s=.9 l=.38 m=.12 E=flop T=curl f=1 C=9a8a7a,c8b8a8,4a3a2a x=topknot,beard
동경이|s=.8 l=.35 m=.13 E=prick T=stub f=.3 C=d9a35a,f3e2c2,b07a3a W=cbm
제주개|s=.85 l=.37 m=.14 E=prick T=curl f=.3 C=c98a45,f3e2c2,8a5a2a W=cm
말티즈|s=.52 l=.24 b=.9 h=1.2 m=.07 E=flop T=plume f=.9 C=fbf8f2,ffffff,f0e6d6 x=topknot
토이 푸들|s=.48 l=.3 b=.85 h=1.1 m=.12 k=.8 E=flop T=pom f=.75 C=c98a55,d9a06c,9a6236 x=topknot
미니어처 푸들|s=.6 l=.32 b=.88 h=1.08 m=.13 k=.8 E=flop T=pom f=.75 C=2a2a2a,3a3a3a,2a2a2a x=topknot
스탠다드 푸들|s=.95 l=.45 b=.95 h=1 m=.17 k=.8 E=flop T=pom f=.75 C=fbf6ee,ffffff,eadfcf x=topknot
포메라니안|s=.45 l=.2 b=.8 h=1.1 m=.06 E=prick z=.7 T=bushy f=1 C=f2a24e,f8c98a,d9822e x=mane
비숑 프리제|s=.55 l=.28 b=.9 h=1.15 m=.07 E=flop T=plume f=1 C=ffffff,ffffff,f3eadc x=bighead
시츄|s=.55 l=.2 b=.95 h=1.15 m=.03 E=flop z=1.2 T=plume f=.9 C=f4eee3,ffffff,a8743f P=patches W=mz x=topknot
치와와|s=.4 l=.28 b=.85 h=1.35 m=.06 E=bigprick z=1.2 T=sickle f=.1 y=1.3 C=e6c49c,f6e6d2,c79a6a
롱코트 치와와|s=.42 l=.28 b=.85 h=1.3 m=.06 E=bigprick z=1.2 T=plume f=.7 y=1.3 C=2a2420,f6e6d2,c79a6a P=tanpoints
요크셔테리어|s=.45 l=.22 h=1.05 m=.09 E=prick z=.9 T=straight f=.85 C=3c4250,d9a86a,d9a86a P=tanpoints x=topknot
페키니즈|s=.5 l=.16 b=1 h=1.15 m=.02 E=flop T=bushy f=1 C=d9a56b,f1d3a6,3a2a22 P=mask
퍼그|s=.62 l=.25 b=.95 w=1.15 h=1.1 m=.02 E=rose T=curl f=.05 C=e2c9a0,e2c9a0,2b2220 P=mask
프렌치 불도그|s=.65 l=.24 b=.9 w=1.2 h=1.15 m=.03 k=1.3 E=bigprick z=1.1 T=stub f=.05 C=e9dcc6,ffffff,2b2220 P=mask
잉글리시 불도그|s=.8 l=.24 b=.95 w=1.35 h=1.2 m=.03 k=1.4 E=rose T=stub f=.05 C=f2e8da,ffffff,b9814f P=patches W=cm
보스턴 테리어|s=.62 l=.3 w=1.05 h=1.1 m=.04 E=bigprick T=stub f=.05 C=2b2b2b,ffffff,2b2b2b W=cmzp
카발리에 킹 찰스 스패니얼|s=.62 l=.28 h=1.05 m=.09 E=longflop z=1.1 T=plume f=.75 C=ffffff,ffffff,b65a26 P=patches q=1.1
킹 찰스 스패니얼|s=.58 l=.26 h=1.1 m=.03 E=longflop z=1.1 T=plume f=.75 C=2a2420,2a2420,b5652d P=tanpoints
파피용|s=.45 l=.26 h=1.05 m=.09 E=bigprick z=1.3 T=plume f=.75 C=ffffff,ffffff,7a3c1c P=patches
미니어처 핀셔|s=.45 l=.32 b=.9 m=.12 E=prick z=1.1 T=stub f=0 C=2b2220,2b2220,b5652d P=tanpoints
이탈리안 그레이하운드|s=.6 l=.45 b=.95 w=.75 h=.85 m=.17 k=.75 E=rose T=whip f=0 C=9a9aa3,ffffff,9a9aa3 W=c
재패니즈 친|s=.45 l=.24 h=1.15 m=.02 E=flop T=curl f=.8 C=ffffff,ffffff,1f1f1f P=patches
하바니즈|s=.5 l=.26 h=1.05 m=.08 E=flop T=curl f=.9 C=f1e3c9,ffffff,b38552
볼로네즈|s=.5 l=.26 h=1.1 m=.07 E=flop T=curl f=.9 C=ffffff,ffffff,f3eadc
코통 드 튈레아|s=.52 l=.26 h=1.1 m=.07 E=flop T=curl f=.95 C=ffffff,ffffff,f0e4d0
로첸|s=.55 l=.3 h=1.05 m=.08 E=flop T=pom f=.8 C=e8d2b0,f4e6d0,c8a07a
아펜핀셔|s=.45 l=.26 h=1.1 m=.04 E=prick T=stub f=.7 C=2a2a2a,2a2a2a,2a2a2a x=beard
브뤼셀 그리펀|s=.42 l=.24 h=1.2 m=.02 E=bigprick T=stub f=.5 C=a8582a,a8582a,3a2a22 x=beard
차이니즈 크레스티드|s=.5 l=.36 w=.8 m=.13 E=bigprick T=whip f=.1 C=e9c7b4,ffffff,8a7f7a P=spots q=.5 x=topknot
라사 압소|s=.55 l=.2 b=1.05 h=1.05 m=.06 E=flop T=curl f=1 C=e8cf9e,f5e6c8,8a6a3e x=beard
티베탄 스패니얼|s=.5 l=.24 h=1.05 m=.05 E=flop T=curl f=.7 C=d9a56b,f1d3a6,8a6a3e
티베탄 테리어|s=.65 l=.33 m=.09 E=flop T=curl f=.95 C=f2ead8,ffffff,c8b89a
실키 테리어|s=.45 l=.24 m=.1 E=prick T=straight f=.8 C=4a5568,d1a06c,c8955a P=tanpoints
노리치 테리어|s=.45 l=.22 m=.09 E=prick z=.8 T=straight f=.5 C=c88a4a,d9a56b,8a5a2a
노퍽 테리어|s=.45 l=.22 m=.09 E=button T=straight f=.5 C=c88a4a,d9a56b,8a5a2a
케언 테리어|s=.5 l=.26 m=.09 E=prick z=.8 T=straight f=.6 C=c9a27c,e0c8a8,8a6a4a
웨스트 하이랜드 화이트 테리어|s=.52 l=.25 h=1.1 m=.08 E=prick z=.8 T=straight f=.6 C=ffffff,ffffff,f4ecdd x=beard
스코티시 테리어|s=.55 l=.2 b=1.1 h=1.1 m=.15 E=prick z=.9 T=straight f=.6 C=252525,252525,252525 x=beard,brows
스카이 테리어|s=.55 l=.18 b=1.3 m=.12 E=prick T=plume f=1 C=b5b0a8,d9d4cc,6a6660
댄디 딘몬트 테리어|s=.55 l=.2 b=1.35 m=.1 E=flop T=straight f=.6 C=a8a29a,e8e2d8,6a6660 x=topknot
잭 러셀 테리어|s=.55 l=.3 m=.12 E=button T=straight f=.15 C=ffffff,ffffff,a8693a P=patches q=1.2
파슨 러셀 테리어|s=.6 l=.36 m=.13 E=button T=straight f=.2 C=ffffff,ffffff,a8693a P=patches q=1.2
와이어 폭스 테리어|s=.65 l=.38 m=.17 E=button T=straight f=.45 C=ffffff,ffffff,2b2b2b P=saddle x=beard
스무스 폭스 테리어|s=.65 l=.38 m=.17 E=button T=straight f=.1 C=ffffff,ffffff,2b2b2b P=saddle
보더 테리어|s=.6 l=.33 m=.1 E=button T=straight f=.45 C=b38552,d3b48a,3a3a3a
에어데일 테리어|s=.95 l=.45 m=.2 E=button T=straight f=.45 C=b5763a,b5763a,2a2a2a P=saddle x=beard
웰시 테리어|s=.7 l=.36 m=.16 E=button T=straight f=.45 C=b5763a,b5763a,2a2a2a P=saddle x=beard
레이크랜드 테리어|s=.65 l=.34 m=.15 E=button T=straight f=.5 C=c8955a,d9b07a,3a3a3a x=beard
베들링턴 테리어|s=.75 l=.45 w=.8 m=.15 E=longflop T=whip f=.6 C=e8e2d6,f4f0e8,c8c0b0 x=topknot
불 테리어|s=.8 l=.34 w=1.15 h=1.1 m=.16 k=1.2 E=prick T=straight f=.05 C=ffffff,ffffff,b5763a
미니어처 불 테리어|s=.6 l=.3 w=1.15 h=1.1 m=.15 k=1.2 E=prick T=straight f=.05 C=ffffff,ffffff,b5763a
스태퍼드셔 불 테리어|s=.7 l=.3 w=1.2 h=1.15 m=.1 k=1.3 E=rose T=straight f=.05 C=6b4a3a,ffffff,2b2220 P=brindle W=c
아메리칸 스태퍼드셔 테리어|s=.85 l=.36 w=1.2 h=1.15 m=.11 k=1.3 E=rose T=straight f=.05 C=8a8a92,ffffff,5a5a62 W=cp
아메리칸 핏불 테리어|s=.85 l=.38 w=1.15 h=1.1 m=.12 k=1.25 E=rose T=straight f=.05 C=9a8b7e,ffffff,5a4a3e W=c
아메리칸 불리|s=.85 l=.26 w=1.4 h=1.25 m=.08 k=1.4 E=rose T=straight f=0 C=8a8a92,ffffff,5a5a62 W=cp
소프트코티드 휘튼 테리어|s=.8 l=.38 m=.13 E=button T=straight f=.8 C=efd7a8,f4e4c4,c8a87a x=beard
케리 블루 테리어|s=.85 l=.4 m=.16 E=button T=straight f=.7 C=6b7a8a,8a96a4,4a5664 x=beard
오스트레일리안 테리어|s=.5 l=.24 m=.1 E=prick T=straight f=.5 C=4a5568,c8955a,c8955a P=tanpoints
맨체스터 테리어|s=.6 l=.36 m=.15 E=prick T=whip f=0 C=222222,222222,b5652d P=tanpoints
래트 테리어|s=.55 l=.32 m=.12 E=prick T=straight f=0 C=ffffff,ffffff,2b2b2b P=patches
아메리칸 헤어리스 테리어|s=.55 l=.32 m=.12 E=prick T=whip f=0 C=e8c5b0,ffffff,8a6a5a P=spots
저먼 핀셔|s=.7 l=.4 m=.16 E=prick T=stub f=0 C=2b2220,2b2220,b5652d P=tanpoints
미니어처 슈나우저|s=.6 l=.33 h=1.05 m=.15 E=fold T=stub f=.4 C=8a8a8a,d9d9d9,d9d9d9 W=mp x=beard,brows
스탠다드 슈나우저|s=.8 l=.4 m=.17 E=fold T=stub f=.4 C=6a6a6a,c8c8c8,c8c8c8 W=mp x=beard,brows
자이언트 슈나우저|s=1.1 l=.45 m=.19 E=fold T=stub f=.4 C=2a2a2a,2a2a2a,2a2a2a x=beard,brows
블랙 러시안 테리어|s=1.15 l=.45 m=.17 E=flop T=stub f=.7 C=222222,2a2a2a,222222 x=beard,brows
시바견|s=.75 l=.32 m=.12 E=prick T=curl f=.35 C=d98a3d,fbf1e2,d98a3d W=cbmp
블랙탄 시바견|s=.75 l=.32 m=.12 E=prick T=curl f=.35 C=2a2420,fbf1e2,c8843a P=tanpoints W=cbm
재패니즈 스피츠|s=.6 l=.28 m=.11 E=prick T=bushy f=1 C=ffffff,ffffff,f4ecdd x=mane
저먼 스피츠|s=.55 l=.26 m=.09 E=prick T=bushy f=1 C=f2a24e,f8c98a,d9822e x=mane
키스혼드|s=.85 l=.36 m=.12 E=prick T=bushy f=.9 C=a8a29a,d9d4cc,2b2b2b P=mask x=mane
사모예드|s=1 l=.38 h=1.05 m=.12 E=prick T=bushy f=1 C=ffffff,ffffff,f4ecdd x=mane
아메리칸 에스키모 독|s=.75 l=.33 m=.11 E=prick T=bushy f=.95 C=ffffff,ffffff,f4ecdd x=mane
볼피노 이탈리아노|s=.5 l=.25 m=.09 E=prick T=bushy f=.9 C=ffffff,ffffff,f4ecdd x=mane
유라시어|s=.9 l=.38 m=.12 E=prick T=bushy f=.8 C=c8955a,d9b07a,2b2b2b P=mask
시베리안 허스키|s=1 l=.4 m=.15 E=prick T=bushy f=.55 C=6f7783,ffffff,6f7783 W=cbmpz e=7fb8e6
아구티 허스키|s=1 l=.4 m=.15 E=prick T=bushy f=.55 C=8a7a6a,e8dcc8,2a2620 P=mask W=cbp e=c9a050
알래스칸 말라뮤트|s=1.15 l=.4 h=1.05 m=.15 E=prick z=.85 T=bushy f=.7 C=5d6470,ffffff,5d6470 W=cbmpz
아키타|s=1.15 l=.42 h=1.1 m=.13 E=prick z=.8 T=curl f=.4 C=d98a3d,ffffff,d98a3d W=cbmp
아메리칸 아키타|s=1.2 l=.42 h=1.15 m=.13 k=1.2 E=prick z=.8 T=curl f=.4 C=c8a07a,ffffff,2b2b2b P=mask
홋카이도견|s=.85 l=.36 m=.13 E=prick T=curl f=.4 C=d9b47a,f4e6d0,b08a5a
기슈견|s=.85 l=.37 m=.14 E=prick T=curl f=.3 C=ffffff,ffffff,f4ecdd
시코쿠견|s=.85 l=.37 m=.14 E=prick T=curl f=.3 C=9b6a3a,e8d8c0,3a2a1a P=ticked W=cm
카이견|s=.8 l=.36 m=.14 E=prick T=curl f=.3 C=3a2a22,3a2a22,6a4a32 P=brindle
차우차우|s=1 l=.33 w=1.2 h=1.2 m=.08 E=prick z=.6 T=bushy f=1 C=c8743a,d9935a,a85a2a x=mane
샤페이|s=.9 l=.38 w=1.15 h=1.2 m=.1 k=1.4 E=rose z=.6 T=curl f=0 C=c88a5a,d9a57a,a86a3a
바센지|s=.7 l=.4 w=.85 m=.14 E=prick T=curl f=0 C=b5652d,ffffff,b5652d W=cbp
핀란드 스피츠|s=.8 l=.36 m=.13 E=prick T=bushy f=.6 C=c8622a,e8a070,a84a1a
노르웨이 엘크하운드|s=.95 l=.38 m=.14 E=prick T=curl f=.55 C=9a9a92,d9d4cc,3a3a3a P=saddle
카렐리안 베어 독|s=.9 l=.38 m=.14 E=prick T=curl f=.4 C=222222,ffffff,222222 W=cbp
체코슬로바키안 울프독|s=1.1 l=.45 m=.18 E=prick T=bushy f=.45 C=8a8378,d9d0c0,4a443c W=m
사를로스 울프독|s=1.15 l=.46 m=.18 E=prick T=bushy f=.45 C=7a7368,d0c6b6,3a342c W=m
스웨디시 발훈트|s=.6 l=.2 b=1.2 m=.13 E=prick T=curl f=.4 C=8a8378,d9d0c0,3a342c W=m
노르웨이 룬트훈트|s=.6 l=.28 m=.12 E=prick T=curl f=.3 C=c8955a,f4e6d0,4a3a2a W=cb
핀니시 라프훈트|s=.8 l=.34 m=.12 E=prick T=bushy f=.8 C=3a2a22,d9a56b,d9a56b P=tanpoints
아이슬란딕 쉽독|s=.75 l=.33 m=.12 E=prick T=curl f=.7 C=d9a56b,ffffff,d9a56b W=cbmp
웰시코기 펨브로크|s=.75 l=.15 b=1.2 w=1.1 m=.13 E=bigprick z=.9 T=stub f=.4 C=df8a3e,ffffff,df8a3e W=cbmpz
트라이 웰시코기|s=.75 l=.15 b=1.2 w=1.1 m=.13 E=bigprick z=.9 T=stub f=.4 C=c8843a,ffffff,2a2620 P=saddle W=cbmpz
웰시코기 카디건|s=.78 l=.16 b=1.3 w=1.1 m=.13 E=bigprick z=1 T=plume f=.4 C=9aa0a8,ffffff,2a2a2a P=merle W=cmp
닥스훈트|s=.65 l=.14 b=1.7 w=.85 m=.2 E=longflop T=straight f=.05 C=8a4220,9a5a32,8a4220
블랙탄 닥스훈트|s=.65 l=.14 b=1.7 w=.85 m=.2 E=longflop T=straight f=.05 C=2b2220,2b2220,b5652d P=tanpoints
롱헤어 닥스훈트|s=.65 l=.14 b=1.7 w=.85 m=.2 E=longflop T=plume f=.7 C=8a4220,9a5a32,8a4220
와이어헤어드 닥스훈트|s=.65 l=.14 b=1.7 w=.85 m=.2 E=longflop T=straight f=.45 C=8a7a6a,a89888,4a3a2a x=beard,brows
미니어처 닥스훈트|s=.5 l=.13 b=1.65 w=.85 m=.18 E=longflop T=straight f=.1 C=a8582a,b5703a,a8582a
비글|s=.72 l=.32 m=.15 E=longflop T=straight f=.05 C=b06a35,ffffff,2b2220 P=saddle W=cbmpzt
바셋 하운드|s=.75 l=.17 b=1.4 w=1.15 h=1.1 m=.2 E=longflop z=1.6 T=straight f=.05 C=b06a35,ffffff,2b2220 P=saddle W=cbmpzt
블러드하운드|s=1.15 l=.42 m=.25 E=longflop z=1.6 T=straight f=.05 C=9a4a24,9a4a24,2b2220 P=saddle
해리어|s=.85 l=.38 m=.17 E=longflop T=straight f=.05 C=b06a35,ffffff,2b2220 P=saddle W=cbmpzt
잉글리시 폭스하운드|s=1 l=.44 m=.18 E=longflop T=straight f=.05 C=b06a35,ffffff,2b2220 P=saddle W=cbmpzt
아메리칸 폭스하운드|s=1 l=.46 m=.18 E=longflop T=straight f=.05 C=b06a35,ffffff,2b2220 P=saddle W=cbmpzt
프티 바셋 그리폰 방댕|s=.6 l=.2 b=1.25 m=.12 E=longflop T=straight f=.6 C=ffffff,ffffff,b06a35 P=patches x=beard
바셋 포브 드 브르타뉴|s=.6 l=.2 b=1.25 m=.13 E=longflop T=straight f=.5 C=c8743a,d9935a,a85a2a
로디지안 리지백|s=1.1 l=.45 m=.18 E=flop T=straight f=0 C=c8803a,d9a060,a8602a
달마시안|s=1 l=.45 m=.17 E=flop T=straight f=0 C=ffffff,ffffff,1f1f1f P=spots q=1.1
그레이하운드|s=1.05 l=.55 b=1.05 w=.75 h=.85 m=.22 k=.75 E=rose T=whip f=0 C=8a8a92,ffffff,8a8a92 W=c
휘핏|s=.8 l=.5 w=.75 h=.85 m=.2 k=.75 E=rose T=whip f=0 C=c8a07a,ffffff,c8a07a W=cp
살루키|s=1 l=.55 w=.75 m=.22 k=.75 E=longflop T=whip f=.3 C=e2c9a0,f4e6d0,c8a87a
아프간 하운드|s=1.05 l=.52 w=.8 h=.9 m=.22 k=.75 E=longflop z=1.4 T=curl f=1 C=e8cf9e,e8cf9e,3a2a22 P=mask x=topknot
보르조이|s=1.15 l=.55 w=.75 h=.85 m=.25 k=.7 E=rose T=whip f=.65 C=ffffff,ffffff,d9a56b P=patches
아이리시 울프하운드|s=1.3 l=.55 m=.22 E=rose T=whip f=.55 C=9a9289,b8b0a6,6a645c x=beard
스코티시 디어하운드|s=1.25 l=.55 m=.22 E=rose T=whip f=.55 C=7a7f88,9aa0a8,4a4e56 x=beard
슬루기|s=1 l=.55 w=.72 m=.22 k=.72 E=flop T=whip f=0 C=d9b07a,f4e6d0,2b2b2b P=mask
아자와크|s=1 l=.6 w=.68 m=.22 k=.72 E=flop T=whip f=0 C=c8803a,ffffff,c8803a W=p
이비전 하운드|s=1.05 l=.55 w=.72 m=.24 k=.7 E=bigprick T=whip f=.05 C=ffffff,ffffff,b55a2a P=patches
파라오 하운드|s=1 l=.52 w=.75 m=.22 k=.75 E=bigprick T=whip f=0 C=c8743a,e8a070,c8743a n=c88070
시르네코 델에트나|s=.75 l=.42 w=.78 m=.18 E=bigprick T=whip f=0 C=c8955a,e8c09a,c8955a n=c88070
골든 리트리버|s=1.08 l=.4 b=1.1 w=1.05 m=.16 E=flop T=plume f=.7 C=e2ad62,efc788,c8904a
래브라도 리트리버|s=1.08 l=.4 w=1.1 m=.16 E=flop z=.85 T=otter f=.1 C=ecd2a2,f4e2c2,d9b880
블랙 래브라도 리트리버|s=1.08 l=.4 w=1.1 m=.16 E=flop z=.85 T=otter f=.1 C=222222,2a2a2a,222222
초콜릿 래브라도 리트리버|s=1.08 l=.4 w=1.1 m=.16 E=flop z=.85 T=otter f=.1 C=5a3422,6a4432,5a3422 n=6a4432
플랫코티드 리트리버|s=1.05 l=.42 m=.18 E=flop T=plume f=.6 C=1f1f1f,2a2a2a,1f1f1f
체서피크 베이 리트리버|s=1.05 l=.42 m=.16 E=flop T=otter f=.3 C=8a6a4a,9a7a5a,6a4a2a
노바스코샤 덕 톨링 리트리버|s=.8 l=.36 m=.14 E=flop T=plume f=.5 C=d06a2e,ffffff,d06a2e W=cpzt
컬리코티드 리트리버|s=1.05 l=.44 m=.17 E=flop T=straight f=.5 C=222222,2a2a2a,222222
잉글리시 코커 스패니얼|s=.68 l=.3 m=.13 E=longflop z=1.3 T=stub f=.7 C=c8743a,d9935a,a85a2a
아메리칸 코커 스패니얼|s=.62 l=.3 h=1.1 m=.09 E=longflop z=1.3 T=stub f=.85 C=e2c08a,f0d8a8,c8a06a
잉글리시 스프링어 스패니얼|s=.85 l=.38 m=.15 E=longflop z=1.2 T=stub f=.55 C=ffffff,ffffff,5a3422 P=patches q=1.3
웰시 스프링어 스패니얼|s=.82 l=.37 m=.15 E=longflop z=1.1 T=stub f=.5 C=ffffff,ffffff,b5521f P=patches q=1.3
브리타니|s=.8 l=.4 m=.15 E=flop T=stub f=.4 C=ffffff,ffffff,c8622a P=patches
클럼버 스패니얼|s=.85 l=.28 w=1.2 m=.15 E=longflop T=straight f=.5 C=ffffff,ffffff,d9a56b P=patches
필드 스패니얼|s=.8 l=.3 b=1.15 m=.15 E=longflop T=stub f=.5 C=4a2a1a,5a3a2a,4a2a1a
서식스 스패니얼|s=.75 l=.24 b=1.2 m=.15 E=longflop T=straight f=.55 C=a8642a,b8743a,8a4a1a
아이리시 워터 스패니얼|s=.95 l=.42 m=.17 E=longflop T=whip f=.85 C=6a3a22,7a4a32,4a2a12 x=topknot
포르투갈 워터 독|s=.85 l=.38 m=.15 E=flop T=plume f=.8 C=222222,ffffff,222222 W=cp
라고토 로마뇰로|s=.7 l=.35 m=.13 E=flop T=straight f=.85 C=e8dcc8,e8dcc8,a8743f P=patches
바이마라너|s=1.05 l=.45 m=.2 E=flop T=stub f=0 C=a8a39b,b8b3ab,8a857d e=c9b97a n=8a7a7a
비즐라|s=1 l=.45 m=.19 E=flop T=straight f=0 C=c8743a,d9935a,a85a2a e=b07a3a n=a0553a
저먼 쇼트헤어드 포인터|s=1 l=.45 m=.2 E=flop T=stub f=0 C=ffffff,ffffff,5a3422 P=ticked q=.8
저먼 와이어헤어드 포인터|s=1 l=.45 m=.2 E=flop T=stub f=.4 C=ffffff,ffffff,5a3422 P=ticked x=beard,brows
잉글리시 포인터|s=1 l=.48 m=.2 E=flop T=whip f=0 C=ffffff,ffffff,c8803a P=patches
잉글리시 세터|s=1 l=.45 m=.19 E=longflop T=plume f=.6 C=ffffff,ffffff,3a3a3a P=ticked
아이리시 세터|s=1 l=.45 m=.19 E=longflop T=plume f=.65 C=a8421c,b8522c,8a320c
고든 세터|s=1.05 l=.45 m=.19 E=longflop T=plume f=.6 C=1f1f1f,1f1f1f,b5652d P=tanpoints
브라코 이탈리아노|s=1.05 l=.46 m=.22 E=longflop T=stub f=0 C=ffffff,ffffff,c8803a P=patches
스피노네 이탈리아노|s=1.05 l=.45 m=.19 E=flop T=stub f=.5 C=f2ead8,ffffff,c8803a P=ticked x=beard,brows
쿠이커혼제|s=.65 l=.33 m=.13 E=flop T=plume f=.5 C=ffffff,ffffff,c8622a P=patches
보더콜리|s=.92 l=.4 m=.15 E=fold T=plume f=.55 C=2a2a2a,ffffff,2a2a2a W=cbmpzt
레드 보더콜리|s=.92 l=.4 m=.15 E=fold T=plume f=.55 C=9a4a2a,ffffff,9a4a2a W=cbmpzt
블루멀 보더콜리|s=.92 l=.4 m=.15 E=fold T=plume f=.55 C=9aa0a8,ffffff,2a2a2a P=merle W=cmpzt e=8fc0e8
러프 콜리|s=1 l=.4 h=.9 m=.22 k=.8 E=fold T=plume f=.9 C=c8843a,ffffff,c8843a W=cbmpzt x=mane
스무스 콜리|s=1 l=.42 h=.9 m=.22 k=.8 E=fold T=plume f=.1 C=c8843a,ffffff,c8843a W=cbmpzt
셰틀랜드 쉽독|s=.65 l=.33 h=.9 m=.18 E=fold T=plume f=.9 C=c8843a,ffffff,c8843a W=cbmpzt x=mane
오스트레일리안 셰퍼드|s=.92 l=.38 m=.15 E=fold T=stub f=.55 C=9aa0a8,ffffff,2a2a2a P=merle W=cmpz e=8fc0e8
레드멀 오스트레일리안 셰퍼드|s=.92 l=.38 m=.15 E=fold T=stub f=.55 C=d9a080,ffffff,8a4a2a P=merle W=cmpz e=c9a050
미니어처 아메리칸 셰퍼드|s=.65 l=.3 m=.13 E=fold T=stub f=.5 C=9aa0a8,ffffff,2a2a2a P=merle W=cmpz
저먼 셰퍼드|s=1.1 l=.45 b=1.1 m=.2 E=bigprick z=.9 T=plume f=.4 C=c8843a,d9a56b,1f1f1f P=saddle
롱코트 저먼 셰퍼드|s=1.1 l=.45 b=1.1 m=.2 E=bigprick z=.9 T=plume f=.75 C=c8843a,d9a56b,1f1f1f P=saddle
화이트 셰퍼드|s=1.1 l=.45 b=1.1 m=.2 E=bigprick z=.9 T=plume f=.5 C=ffffff,ffffff,f4ecdd
벨지안 말리노이즈|s=1.05 l=.45 m=.19 E=bigprick T=plume f=.2 C=c8843a,c8843a,1f1f1f P=mask
벨지안 그로넨달|s=1.05 l=.45 m=.19 E=bigprick T=plume f=.7 C=1f1f1f,1f1f1f,1f1f1f
벨지안 테뷰런|s=1.05 l=.45 m=.19 E=bigprick T=plume f=.7 C=b5763a,c8955a,1f1f1f P=mask
더치 셰퍼드|s=1.05 l=.45 m=.19 E=bigprick T=plume f=.2 C=b5904a,b5904a,3a3020 P=brindle
오스트레일리안 캐틀 독|s=.85 l=.36 m=.15 E=prick T=plume f=.15 C=6f7c8c,ffffff,2a2a2a P=ticked
올드 잉글리시 쉽독|s=1 l=.38 m=.12 E=flop T=stub f=1 C=ffffff,ffffff,8a909a P=saddle x=topknot
비어디드 콜리|s=.95 l=.38 m=.14 E=flop T=plume f=.9 C=8a8a8a,ffffff,8a8a8a W=cmpz x=beard
풀리|s=.85 l=.36 m=.1 E=flop T=curl f=1 C=1f1f1f,2a2a2a,1f1f1f x=topknot
코몬도르|s=1.2 l=.42 m=.12 E=flop T=straight f=1 C=f4ecdd,f8f2e6,e8dcc8 x=topknot
부비에 데 플랑드르|s=1.1 l=.42 m=.15 E=prick T=stub f=.6 C=3a3a3a,4a4a4a,3a3a3a x=beard,brows
브리아드|s=1.1 l=.44 m=.14 E=flop T=plume f=.95 C=c8a06a,d9b88a,a8804a x=beard
피레니안 셰퍼드|s=.65 l=.32 m=.12 E=fold T=plume f=.7 C=c8a06a,d9b88a,a8804a
버니즈 마운틴 독|s=1.15 l=.42 w=1.15 m=.15 E=flop T=plume f=.65 C=1f1f1f,ffffff,b5652d P=tanpoints W=cmpzt
그레이트 스위스 마운틴 독|s=1.25 l=.44 w=1.2 m=.16 E=flop T=straight f=.1 C=1f1f1f,ffffff,b5652d P=tanpoints W=cmpzt
엔틀레부허 마운틴 독|s=.7 l=.3 m=.14 E=flop T=stub f=.1 C=1f1f1f,ffffff,b5652d P=tanpoints W=cmpz
아펜젤러 마운틴 독|s=.85 l=.38 m=.15 E=flop T=curl f=.1 C=1f1f1f,ffffff,b5652d P=tanpoints W=cmpzt
세인트 버나드|s=1.4 l=.42 w=1.25 h=1.2 m=.15 k=1.3 E=flop T=plume f=.5 C=ffffff,ffffff,b5652d P=patches W=cmpz
뉴펀들랜드|s=1.35 l=.42 w=1.25 h=1.15 m=.14 k=1.2 E=flop T=plume f=.8 C=1f1f1f,2a2a2a,1f1f1f
그레이트 피레니즈|s=1.3 l=.44 w=1.15 m=.15 E=flop T=plume f=.8 C=ffffff,ffffff,f4ecdd
그레이트 데인|s=1.45 l=.6 b=1.05 h=1.05 m=.22 k=1.2 E=flop z=.8 T=whip f=0 C=d9a35a,d9a35a,1f1f1f P=mask
할리퀸 그레이트 데인|s=1.45 l=.6 b=1.05 h=1.05 m=.22 k=1.2 E=flop z=.8 T=whip f=0 C=ffffff,ffffff,1f1f1f P=patches q=1.5
도베르만 핀셔|s=1.15 l=.55 w=.9 m=.22 E=bigprick z=1.1 T=stub f=0 C=1f1f1f,1f1f1f,b5652d P=tanpoints
로트와일러|s=1.15 l=.42 w=1.2 h=1.15 m=.14 k=1.2 E=rose T=stub f=.1 C=1f1f1f,1f1f1f,a8582a P=tanpoints
복서|s=1.05 l=.45 w=1.05 h=1.05 m=.06 k=1.4 E=rose T=stub f=0 C=c8803a,ffffff,1f1f1f P=mask W=cp
불마스티프|s=1.3 l=.42 w=1.3 h=1.25 m=.07 k=1.4 E=rose T=straight f=0 C=c8955a,c8955a,1f1f1f P=mask
마스티프|s=1.45 l=.44 w=1.35 h=1.3 m=.07 k=1.45 E=rose T=straight f=0 C=d9b07a,d9b07a,1f1f1f P=mask
나폴리탄 마스티프|s=1.4 l=.42 w=1.35 h=1.35 m=.07 k=1.5 E=rose T=straight f=0 C=6a6a70,7a7a80,4a4a50
티베탄 마스티프|s=1.35 l=.42 w=1.25 h=1.2 m=.1 E=flop T=bushy f=.95 C=4a2a1a,4a2a1a,b5652d P=tanpoints x=mane
케인 코르소|s=1.2 l=.45 w=1.15 m=.08 k=1.3 E=rose T=straight f=0 C=3a3a3a,4a4a4a,2a2a2a
도고 아르헨티노|s=1.2 l=.45 w=1.15 m=.12 k=1.2 E=rose T=straight f=0 C=ffffff,ffffff,f4ecdd
레온베르거|s=1.3 l=.44 w=1.2 m=.15 E=flop T=plume f=.75 C=c8843a,c8843a,1f1f1f P=mask x=mane
아나톨리안 셰퍼드|s=1.3 l=.48 m=.17 E=flop T=curl f=.2 C=e2c9a0,e2c9a0,2b2b2b P=mask
코카시안 오브차카|s=1.35 l=.44 w=1.25 m=.13 E=flop z=.7 T=bushy f=.85 C=c8a87a,d9c09a,8a6a4a x=mane
쿠바스|s=1.25 l=.46 m=.17 E=flop T=plume f=.5 C=ffffff,ffffff,f4ecdd
말티푸|s=.5 l=.27 h=1.1 m=.08 E=flop T=plume f=.8 C=f3e3c3,fbf3e6,d9c09a x=topknot
포메푸|s=.5 l=.26 h=1.1 m=.08 E=flop T=bushy f=.85 C=e8b07a,f4d4a8,c88a4a
코카푸|s=.62 l=.32 m=.11 E=longflop T=plume f=.8 C=c8955a,d9b07a,a8743a
골든두들|s=1 l=.42 m=.15 E=flop T=plume f=.85 C=e2c08a,f0d8a8,c8a06a
래브라두들|s=1 l=.42 m=.15 E=flop T=plume f=.85 C=ecd2a2,f4e2c2,d9b880
멕시칸 헤어리스 독|s=.85 l=.42 w=.85 m=.17 E=bigprick T=whip f=0 C=4a4a4e,5a5a5e,3a3a3e
페루비안 헤어리스 독|s=.8 l=.42 w=.8 m=.17 E=bigprick T=whip f=0 C=6a5a50,8a7a70,4a3a30 P=patches
스키퍼키|s=.55 l=.26 m=.12 E=prick T=none f=.5 C=1f1f1f,2a2a2a,1f1f1f x=mane
`;
  BREEDS.cat = `
코리안 숏헤어 (치즈)|C=f0b26a,fbe9cf,d9822e P=tabby W=cb
코리안 숏헤어 (고등어)|C=9a9288,e8e0d4,3a332c P=tabby
코리안 숏헤어 (삼색이)|C=d9822e,ffffff,2a2622 P=calico
코리안 숏헤어 (턱시도)|C=1f1f1f,ffffff,1f1f1f P=solid W=cbpm
코리안 숏헤어 (젖소)|C=ffffff,ffffff,1f1f1f P=patches q=1.2
코리안 숏헤어 (카오스)|C=2a2622,ffffff,b5652d P=tortie
코리안 숏헤어 (올블랙)|C=1c1c1e,2a2a2c,1c1c1e P=solid e=e0b030 n=3a3a3a
코리안 숏헤어 (흰둥이)|C=ffffff,ffffff,f4ecdd P=solid e=8fc0e8
코리안 숏헤어 (치즈 턱시도)|C=f0b26a,ffffff,d9822e P=tabby W=cbpm
러시안 블루|C=8a95a5,9aa4b2,7a8494 P=solid e=7fbf6a n=7a7f8a f=.35
브리티시 숏헤어|w=1.15 h=1.2 E=cat z=.8 f=.45 C=8a95a5,9aa4b2,7a8494 P=solid e=e09a30 n=7a7f8a
브리티시 숏헤어 (골드)|w=1.15 h=1.2 E=cat z=.8 f=.45 C=e8c890,f6e6c8,c8a060 P=ticked e=6aba5a
아메리칸 숏헤어|C=c8c8c8,ffffff,2a2a2a P=tabby q=1.1
스코티시 폴드|h=1.2 E=catfold C=d9d4cc,ffffff,8a8a8a P=tabby
스코티시 스트레이트|h=1.2 C=d9d4cc,ffffff,8a8a8a P=tabby
먼치킨|l=.13 C=f0b26a,fbe9cf,d9822e P=tabby
페르시안|h=1.2 w=1.1 f=1 E=cat z=.7 T=catfluffy C=ffffff,ffffff,f4ecdd P=solid e=4a9ad8 x=mane
엑조틱 숏헤어|h=1.25 w=1.1 f=.45 E=cat z=.7 C=e8b07a,f4d4a8,c88a4a P=tabby
히말라얀|h=1.2 w=1.1 f=1 E=cat z=.7 T=catfluffy C=f4e6d0,ffffff,6a4a3a P=points e=5aa0e0 x=mane
샴|w=.8 h=.95 l=.3 E=cat z=1.25 f=.05 C=f2e6d6,ffffff,5a3e30 P=points e=4a90e0
발리니즈|w=.8 h=.95 l=.3 E=cat z=1.25 T=catfluffy f=.6 C=f2e6d6,ffffff,5a3e30 P=points e=4a90e0
랙돌|s=.68 f=.85 T=catfluffy C=f2ece2,ffffff,7a6a5e P=points W=cp e=4a90e0 x=mane
버만|s=.62 f=.8 T=catfluffy C=f2e6d6,ffffff,5a3e30 P=points W=p e=4a90e0
메인쿤|s=.75 l=.3 h=1.1 f=.85 E=cat z=1.2 T=catfluffy C=8a6a4a,e8dcc8,2a2622 P=tabby x=mane
노르웨이 숲|s=.7 f=.9 T=catfluffy C=a8a29a,ffffff,3a3632 P=tabby W=cbm x=mane
시베리안|s=.65 f=.85 T=catfluffy C=b0906a,e8dcc8,3a2a1a P=tabby x=mane
터키시 앙고라|f=.65 T=catfluffy C=ffffff,ffffff,f4ecdd e=5aa0e0
터키시 반|f=.4 C=ffffff,ffffff,c8743a P=patches
아비시니안|w=.85 E=cat z=1.25 C=c07a45,e8c09a,6a3a20 P=ticked q=.7
소말리|w=.85 E=cat z=1.25 f=.6 T=catfluffy C=c07a45,e8c09a,6a3a20 P=ticked q=.7
벵갈|C=e2b46a,fbe9cf,3a2a1a P=spots q=.9 e=6aba5a
이집션 마우|C=c8c8c0,ffffff,3a3a3a P=spots e=9ac85a
오시캣|C=d9c09a,f4ecdd,6a4a2a P=spots
사바나|s=.75 l=.38 E=cat z=1.5 C=d9b47a,f4ecdd,2a2018 P=spots
스핑크스|f=0 E=cat z=1.5 C=e8c2b0,f2d8cc,b08a7a P=patches q=.6
데본 렉스|E=cat z=1.6 h=1.1 f=.1 C=9a8a7a,c8b8a8,6a5a4a
코니시 렉스|l=.32 w=.8 E=cat z=1.4 f=.1 C=d9d4cc,ffffff,8a8a8a
셀커크 렉스|f=.6 w=1.1 C=d9d4cc,ffffff,8a8a8a
라팜|f=.45 C=c8a07a,e8d8c0,6a4a2a P=tabby
아메리칸 컬|E=catcurl C=d9b47a,f4ecdd,8a6a3a P=tabby
재패니즈 밥테일|T=bob C=ffffff,ffffff,d9822e P=calico
맹크스|T=none w=1.1 C=8a8a8a,d9d9d9,3a3a3a P=tabby
픽시밥|s=.7 T=bob C=a8885a,e8dcc8,3a2a1a P=spots
봄베이|f=.05 C=1a1a1c,2a2a2c,1a1a1c e=e0a020 n=3a3a3a
버미즈|f=.05 C=5a3e2e,6a4e3e,4a2e1e e=e0b030
통키니즈|C=a07a5a,c8a888,4a3022 P=points e=6ab0b0
싱가퓨라|s=.45 C=c8a888,e8d8c0,6a4a2a P=ticked
네벨룽|f=.65 T=catfluffy C=8a95a5,9aa4b2,7a8494 e=7fbf6a
샤르트뢰|w=1.1 C=8a95a5,9aa4b2,7a8494 e=e09a30
코랏|C=8a95a5,9aa4b2,7a8494 e=7fbf6a
오리엔탈 숏헤어|w=.75 E=cat z=1.6 f=.05 C=2a2a2a,3a3a3a,2a2a2a e=6aba5a
하바나 브라운|C=6a3e2a,7a4e3a,5a2e1a e=7fbf6a n=8a5a4a
라가머핀|f=.85 T=catfluffy C=ffffff,ffffff,8a8a8a P=patches
토이거|C=d9822e,f4e0c0,2a1a10 P=tabby q=1.3
피터볼드|f=0 E=cat z=1.6 C=c8a8a0,e0c8c0,8a6a60
돈스코이|f=0 E=cat z=1.4 C=d0b0a8,e8d0c8,8a6a60
믹스 고양이|C=c8a07a,f4e6d0,6a4a2a P=tabby
`;
  BREEDS.rabbit = `
네덜란드 드워프|s=.38 z=.6 C=8a7a6a,e8dcd0,4a3a2a
미니렉스|s=.45 f=.1 C=6a5a4e,c8b8a8,4a3a2e
렉스|s=.55 f=.1 C=5a4a3e,b8a898,3a2a1e
홀랜드 롭|s=.45 E=lop C=d9b48a,ffffff,a8845a W=mbt
미니 롭|s=.5 E=lop C=9a8a7a,e8dcd0,5a4a3e W=t
프렌치 롭|s=.7 E=lop C=b5a08a,e8dcd0,7a6a5a W=t
라이언헤드|s=.45 f=.8 C=e2c08a,f4e2c2,b8945a x=mane
앙고라|s=.55 f=1 C=ffffff,ffffff,f4ecdd
더치|s=.5 C=3a3a3a,ffffff,3a3a3a P=dutch
할리퀸|s=.55 C=d9822e,ffffff,2a2a2a P=patches q=1.4
히말라얀 토끼|s=.5 C=ffffff,ffffff,2a2a2a P=points e=d05050
뉴질랜드 화이트|s=.65 C=ffffff,ffffff,f4ecdd e=e06070
친칠라 토끼|s=.55 C=9aa0a8,e8e8e8,4a4e54 P=ticked
잉글리시 스팟|s=.55 C=ffffff,ffffff,2a2a2a P=spots
저지 울리|s=.42 f=.9 C=d9cfc4,f4ecdd,8a7a6a
믹스 토끼|s=.5 C=b8a088,f2ece4,6a5a4a W=t
`;
  BREEDS.hamster = `
골든 햄스터|s=.32 C=d9a35a,ffffff,b07a3a W=cbm
정글리안 햄스터|s=.24 C=9aa0a8,ffffff,4a4a4a P=stripe W=cbm
펄 정글리안|s=.24 C=e8e8ec,ffffff,9aa0a8 P=stripe W=cbm
푸딩 햄스터|s=.24 C=f0c27a,fbe9cf,c8945a W=cbm
캠벨 햄스터|s=.25 C=c8a888,ffffff,6a5a4a P=stripe W=cbm
로보로브스키|s=.2 C=e2c08a,ffffff,c8a06a W=cbm
`;
  BREEDS.guinea = `
기니피그 (아메리칸)|C=c8743a,ffffff,2a2a2a P=patches
아비시니안 기니피그|f=.6 C=b5652d,e8c09a,2a2a2a P=patches
페루비안 기니피그|f=1 C=e8d8c0,ffffff,a8743a P=patches
테디 기니피그|f=.5 C=c8955a,e8c8a0,8a5a2a
스키니 기니피그|f=0 C=d9b0a0,e8c8c0,8a6a60
`;
  BREEDS.chinchilla = `
스탠다드 그레이 친칠라|C=9aa0a8,f2f2f2,6a6e74 W=cb
블랙벨벳 친칠라|C=4a4e54,f2f2f2,2a2e34 W=cb
베이지 친칠라|C=d9c8b0,f4ecdd,b8a088 W=cb e=d05050
화이트 친칠라|C=f4f4f4,ffffff,d9d9d9
`;
  BREEDS.hedgehog = `
고슴도치 (솔트앤페퍼)|C=6a5a4a,f2e6d6,3a2e24
고슴도치 (시나몬)|C=b8845a,f4e6d0,8a5a3a
고슴도치 (화이트)|C=f4ecdd,ffffff,d9cfc0 e=d05050 n=e8a0a8
고슴도치 (초콜릿)|C=5a3e2e,f2e6d6,3a2a1e
`;
  BREEDS.ferret = `
페럿 (세이블)|C=e8d8c0,ffffff,5a3e30 P=points
페럿 (실버)|C=c8c8c8,ffffff,6a6a6a P=points
페럿 (알비노)|C=fbf4e6,ffffff,f4ecdd P=solid e=d05050
페럿 (블랙 셀프)|C=3a3030,4a4040,2a2020 P=solid
`;
  BREEDS.pig = `
미니피그 (핑크)|C=f2c0b8,f6d6d0,d9a098
미니피그 (블랙)|C=2a2a2a,3a3a3a,2a2a2a n=4a4a4a
미니피그 (점박이)|C=f2c0b8,f6d6d0,3a3a3a P=patches
쿠네쿠네|C=d9a35a,e8c08a,8a5a2a f=.3
`;
  BREEDS.bird = `
사랑앵무 (그린)|C=7ec850,f4e04a,2a2a2a P=barred n=d9b08a
사랑앵무 (블루)|C=6aaee0,ffffff,2a2a2a P=barred n=d9b08a
사랑앵무 (옐로)|C=f4e04a,f8ec8a,f4e04a n=d9b08a
왕관앵무 (코카티엘)|C=9a9a9a,f4e04a,ffffff c4=f08a3a n=9a8a8a x=crest
루티노 왕관앵무|C=fbf4d8,f4e04a,f7eecf c4=f08a3a n=e8c8a8 x=crest
모란앵무|C=6ac050,f0906a,5aa848 n=e05040 x=hook
회색앵무|s=.75 C=9aa0a8,c8ccd2,7a8088 n=2a2a2a x=hook
썬코뉴어|s=.6 C=f8b830,f87a30,5ab048 n=2a2a2a x=hook
문조|C=9aa0a8,2a2a2a,9aa0a8 c4=ffffff n=e85a6a
카나리아|C=f8dc4a,f8dc4a,f0c830 n=e8b090
십자매|C=e8dcc8,8a6a4a,8a6a4a n=9a9a9a
금화조|C=9aa0a8,9aa0a8,9aa0a8 c4=f08a3a n=e85a3a
`;
  BREEDS.turtle = `
붉은귀거북|C=5a7a3a,9aaa60,2a3a1a c4=e04030
남생이|C=5a4a3a,7a6a5a,2a2a2a
러시안 육지거북|C=b09a6a,c8b080,5a4a2a
설카타 육지거북|s=.9 C=c8a870,d9c8a0,8a6a3a
`;
  BREEDS.lizard = `
레오파드 게코|C=f0c84a,f6e8c8,3a2a1a P=spots
크레스티드 게코|C=c8843a,e8c08a,8a5020 P=tortie
비어디드 드래곤|s=.7 C=d9b07a,e8d0a8,a8783a x=spikes
`;
  BREEDS.fish = `
금붕어 (오란다)|C=f07a2a,fbe0c0,ffffff x=wen
금붕어 (코메트)|C=f05a20,f8a070,ffffff
베타|C=3a5ad0,6a8af0,c03050 x=longfin
구피|s=.32 C=a8b0b8,f08a3a,3a7ad0 x=longfin
비단잉어|C=ffffff,ffffff,f05a20 P=patches
`;

  var PATS = [['solid', '단색'], ['spots', '점박이'], ['patches', '얼룩'], ['saddle', '등 무늬'], ['points', '포인트'], ['tanpoints', '탄 포인트'], ['merle', '멀'], ['brindle', '호랑이 줄'], ['tabby', '태비 줄무늬'], ['calico', '삼색'], ['mask', '얼굴 마스크'], ['ticked', '작은 반점'], ['tortie', '카오스'], ['dutch', '더치'], ['stripe', '등줄'], ['barred', '물결 줄']];
  var WHITES = [['c', '가슴'], ['b', '배'], ['p', '발'], ['P', '긴 양말'], ['m', '주둥이'], ['z', '이마 줄'], ['t', '꼬리 끝']];
  var EARS = { quad: [['prick', '쫑긋'], ['bigprick', '큰 쫑긋'], ['fold', '반접힘'], ['button', '단추'], ['rose', '장미'], ['flop', '늘어짐'], ['longflop', '긴 늘어짐'], ['cat', '고양이'], ['catfold', '폴드'], ['catcurl', '컬'], ['round', '동글']],
    rabbit: [['up', '쫑긋'], ['half', '한쪽 접힘'], ['lop', '늘어짐']], rodent: [['round', '동글'], ['petal', '꽃잎'], ['biground', '큰 동글']] };
  var TAILS = [['straight', '곧은'], ['plume', '깃털'], ['otter', '굵은'], ['curl', '말린'], ['bushy', '풍성한 말린'], ['sickle', '낫 모양'], ['whip', '가는'], ['pom', '방울'], ['stub', '짧은'], ['cat', '고양이'], ['catfluffy', '풍성한 고양이'], ['bob', '짧은 꼬리'], ['ferret', '긴'], ['pig', '돼지 꼬리'], ['none', '없음']];
  var EXTRAS = [['beard', '수염'], ['brows', '눈썹 털'], ['topknot', '정수리 털'], ['mane', '목 갈기'], ['bighead', '둥근 머리털']];
  var ACCS = [['none', '없음'], ['ribbon', '리본'], ['flower', '꽃 한 송이'], ['crown', '꽃화관'], ['halo', '천사링'], ['beanie', '털모자'], ['cap', '야구 모자'],
    /* (v3.18.19) 별조각으로 사는 머리 장식 — 셋째 값이 별조각 수 */
    ['leaf', '나뭇잎', 40], ['starpin', '별 머리핀', 60], ['partyhat', '고깔모자', 80], ['strawhat', '밀짚모자', 120], ['tiara', '왕관', 200],
    /* (v3.18.21) */
    ['clover', '네잎클로버', 50], ['sunflower', '해바라기', 70], ['butterfly', '나비 머리핀', 70], ['beret', '베레모', 90], ['pomhat', '방울모자', 100], ['bunnyband', '토끼 머리띠', 110], ['rainbowband', '무지개 머리띠', 150], ['cloud', '꼬마 구름', 180]];
  /* 별조각 가게: [종류, 이름, [[열쇠, 이름, 별조각, 색]]] — 상표·실제 이름 금지 */
  var SHOP = [
    ['acc', '머리 장식', ACCS.filter(function (a) { return a[2]; })],
    ['ball', '공', [['ball_pink', '분홍 공', 30, '#ff9fc0'], ['ball_sky', '하늘 공', 30, '#8fd2ff'], ['ball_mint', '민트 공', 30, '#9fe6c0'], ['ball_orange', '주황 공', 30, '#ffab5e'], ['ball_red', '빨강 공', 30, '#f06a6a'], ['ball_violet', '보라 공', 40, '#c9b6ff'], ['ball_blue', '파랑 공', 40, '#5a8fe6'], ['ball_white', '흰 공', 40, '#ffffff'], ['ball_gold', '금빛 공', 120, '#f2c94c'], ['ball_rainbow', '무지개 공', 220, 'rb'], ['ball_star', '별빛 공', 0, '#fff3b0', 'g_game10']]],
    ['trail', '발자취', [['trail_heart', '하트', 80, '#ff9aa8'], ['trail_paw', '발바닥', 90, '#c9a07a'], ['trail_drop', '물방울', 90, '#8fd2ff'], ['trail_petal', '꽃잎', 100, '#ffc2d6'], ['trail_clover', '클로버', 100, '#8fd67a'], ['trail_snow', '눈꽃', 110, '#ffffff'], ['trail_star', '별', 120, '#ffd24a'], ['trail_note', '음표', 120, '#8fb8ff'], ['trail_bfly', '나비', 130, '#c9b6ff'], ['trail_moon', '달', 130, '#ffe9a6'], ['trail_spark', '반짝이', 150, '#fff2a8'], ['trail_rainbow', '무지개 하트', 300, ''], ['trail_duo', '함께 별', 0, '#ffb3c8', 'g_with3'], ['trail_leaf', '나뭇잎', 0, '#7cc060', 'g_map5'], ['trail_bone', '뼈다귀', 0, '#f4ead8', 'g_hunt5']]],
    ['lan', '등불', [['lan_pink', '분홍 등불', 60, '#ffb3c8'], ['lan_sky', '하늘 등불', 60, '#a8dcff'], ['lan_green', '연두 등불', 60, '#c8f0a0'], ['lan_orange', '주황 등불', 60, '#ffc08a'], ['lan_white', '흰 등불', 60, '#ffffff'], ['lan_violet', '보라 등불', 90, '#d6c2ff'], ['lan_gold', '금빛 등불', 120, '#ffd97a'], ['lan_rainbow', '무지개 등불', 250, 'rb'], ['lan_star', '별빛 등불', 0, '#fff6c8', 'g_lan5'], ['lan_dawn', '새벽 등불', 0, '#bfd0ff', 'g_day3']]],
    ['tag', '이름표', [['tag_gold', '금빛 이름표', 50, '#a8780a'], ['tag_pink', '분홍 이름표', 50, '#d9668c'], ['tag_sky', '하늘 이름표', 50, '#3f86c4'], ['tag_violet', '보라 이름표', 50, '#7a62c9'], ['tag_mint', '민트 이름표', 50, '#2f9a7a'], ['tag_orange', '주황 이름표', 50, '#d9782a'], ['tag_red', '빨강 이름표', 50, '#cf4f4f'], ['tag_navy', '남색 이름표', 50, '#34466e'], ['tag_rainbow', '무지개 이름표', 180, 'rb'], ['tag_aurora', '오로라 이름표', 0, '#1c7a7a', 'g_map10']]],
    ['glow', '발밑 빛', [['glow_gold', '금빛', 100, '#ffd97a'], ['glow_pink', '분홍빛', 100, '#ff9fc0'], ['glow_sky', '하늘빛', 100, '#8fd2ff'], ['glow_mint', '민트빛', 100, '#9fe6c0'], ['glow_violet', '보랏빛', 100, '#c9b6ff'], ['glow_rainbow', '무지갯빛', 280, 'rb'], ['glow_heart', '포근한 빛', 0, '#ffc2d6', 'g_pet30'], ['glow_warm', '온기빛', 0, '#ffb07a', 'g_warm100'], ['glow_sun', '햇살빛', 0, '#fff0a0', 'g_warm500']]]
  ];
  /* (v3.19.5) 목표를 이루면 받는 꾸미기: 가게 항목의 다섯째 값 → [목표 글, 세는 것, 채울 수] */
  var GOALS = {
    g_game10: ['미니게임을 10번 하기', 'games', 10], g_with3: ['다른 분과 함께 놀이를 3번 하기', 'with', 3], g_map5: ['다섯 곳을 다녀오기', 'maps', 5], g_map10: ['열 곳을 모두 다녀오기', 'maps', 10],
    g_hunt5: ['간식 찾기를 5번 마치기', 'hunt', 5], g_lan5: ['마음 등불을 5번 띄우기', 'lan', 5], g_day3: ['사흘 찾아오기', 'days', 3], g_pet30: ['30번 쓰다듬기', 'pet', 30],
    g_warm100: ['온기를 100까지 채우기', 'warm', 100], g_warm500: ['온기를 500까지 채우기', 'warm', 500]
  };
  var NECKS = [['collar', '목걸이'], ['bell', '방울 목걸이'], ['bandana', '반다나'], ['scarf', '목도리'], ['bowtie', '나비넥타이'], ['none', '없음']];
  var CLOTHES = [['none', '없음'], ['tee', '티셔츠'], ['hoodie', '후드티'], ['sweater', '줄무늬 스웨터'], ['raincoat', '비옷'], ['harness', '하네스']];
  var CALLS = ['엄마', '아빠', '언니', '누나', '형', '오빠', '할머니', '할아버지', '이모', '삼촌', '고모', '보호자'];

  function parse(str) {
    var o = {};
    String(str || '').trim().split(/\s+/).forEach(function (tok) {
      var i = tok.indexOf('='); if (i < 1) return;
      var k = tok.slice(0, i), v = tok.slice(i + 1);
      if (k === 'C') { var c = v.split(','); if (c[0]) o.c1 = '#' + c[0]; if (c[1]) o.c2 = '#' + c[1]; if (c[2]) o.c3 = '#' + c[2]; }
      else if (k === 'e' || k === 'n' || k === 'c4') o[k] = '#' + v;
      else if (k === 'x') o.x = v.split(',').filter(Boolean);
      else if (k === 'E' || k === 'T' || k === 'P' || k === 'W') o[k] = v;
      else o[k] = parseFloat(v);
    });
    return o;
  }
  var LIST = {};
  ORDER.forEach(function (sp) {
    LIST[sp] = String(BREEDS[sp] || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
      var i = l.indexOf('|'); return { name: i < 0 ? l : l.slice(0, i), spec: i < 0 ? '' : l.slice(i + 1) };
    });
  });
  /* 이름이 목록에 없을 때(다른 언어판에서 저장한 품종 이름 등): 저장된 생김새(raw)와 가장 닮은 품종을 고릅니다. 생김새 값 자체는 저장된 것을 그대로 씁니다. */
  function nearest(sp, raw) {
    var S = SPECIES[sp] || SPECIES.dog, best = null, bd = Infinity;
    (LIST[sp] || []).forEach(function (x) {
      var o = Object.assign({}, parse(S.base), parse(x.spec)), d = 0, n = 0;
      ['s', 'l', 'b', 'w', 'h', 'm', 'f', 'k', 'z'].forEach(function (k) { if (isFinite(+raw[k]) && isFinite(+o[k])) { d += Math.abs(+raw[k] - +o[k]) / (Math.abs(+o[k]) + .2); n++; } });
      ['E', 'T', 'P', 'c1', 'c2'].forEach(function (k) { if (raw[k] != null && o[k] != null) { d += String(raw[k]).toLowerCase() === String(o[k]).toLowerCase() ? 0 : .6; n++; } });
      if (n >= 4 && d / n < bd) { bd = d / n; best = x; }
    });
    return best;
  }
  function resolve(sp, breedName, raw) {
    var S = SPECIES[sp] || SPECIES.dog;
    var b = (LIST[sp] || []).find(function (x) { return x.name === breedName; }) || (breedName && raw && typeof raw === 'object' ? nearest(sp, raw) : null) || (LIST[sp] || [])[0];
    var o = Object.assign({ W: '', P: 'solid', x: [], c4: null }, parse(S.base), parse(b ? b.spec : ''));
    o.sp = sp; o.br = b ? b.name : S.n;
    return o;
  }

  /* ---------- 대화 ----------
     {me} 호칭 · {me가} {me는} {me를} {me랑} 처럼 조사를 붙이면 받침에 맞게 바뀝니다 · {name} 아이 이름 · {snack} 간식 · {play} 놀이 · {word} 종류 */
  var TALK = [
    { re: /미안|죄책|내 ?탓|내가 더|못 ?해 ?줘|못해줬|지켜 ?주지|용서|후회/, en: /\b(sorry|apologi[sz]e|my fault|guilt|forgive|regret|should(n't| not)? have|could(n't| not)? save|wish i (had|did|could)|let you down|blame myself)/i, a: [
      '미안해하지 마. {me}랑 산 날들이 내 평생 제일 행복했어.',
      '{me} 탓 아니야. 정말 하나도 아니야. {me가} 얼마나 애썼는지 나는 다 알아.',
      '나는 {me}한테 서운한 거 하나도 없어. 고마운 것만 가득해.',
      '그 마음 다 알아. 그러니까 이제 {me}도 {me}를 용서해 줘.'] },
    { re: /마지막|곁에 ?없|혼자 ?(보내|가게|갔)|무서웠|아팠지/, en: /\b(last (day|moment|night|time|breath)|wasn't (there|with you)|was not (there|with you)|alone at the end|were you (scared|afraid)|did it hurt)/i, a: [
      '마지막에 하나도 안 무서웠어. {me가} 준 사랑이 다 같이 있었거든.',
      '나 혼자 아니었어. {me} 냄새랑 목소리가 계속 옆에 있었어.'] },
    { re: /^나는? ?(잘 ?지내|괜찮)|나는? ?잘 ?있어|나 ?잘 ?살/, en: /\b(i'?m (ok|okay|fine|good|alright|doing (ok|okay|well|fine|better|good))|i am (ok|okay|fine|good|alright)|doing better)\b/i, a: [
      '다행이다. {me가} 잘 지내는 게 내 제일 큰 소원이야.',
      '그 말 들으니까 마음이 놓여. 오늘도 잘 먹고 잘 자.'] },
    { re: /아프|아팠|아파|괜찮아\??$|괜찮니|안 ?아파/, en: /\b(hurt|hurts|hurting|pain|painful|sick|ill|suffer\w*|are you (ok|okay|alright|all right|well)|you (ok|okay|alright)\b|feel(ing)? better)/i, a: [
      '이제 하나도 안 아파. 여기선 마음껏 뛰어다녀.',
      '봐봐, 다리도 튼튼하고 숨도 하나도 안 차. 걱정하지 마.',
      '여긴 아픈 게 없는 곳이야. 그러니까 {me}도 마음 놓아.'] },
    { re: /보고 ?싶|그리워|그리웠|생각나/, en: /\b(miss(ed|ing)? (you|u|me)|missing you|think(ing)? (of|about) you|on my mind|long for you)/i, a: [
      '나도 {me} 매일매일 보고 싶었어. 그래도 나는 늘 {me} 곁에 있었어.',
      '{me가} 나 생각할 때마다, 나 여기서 꼬리 흔들고 있어.',
      '보고 싶을 땐 하늘 한 번 봐 줘. 나도 거기서 {me} 보고 있을게.'] },
    { re: /사랑/, en: /\b(love (you|u)|loved you|luv (you|u)|adore you|i love)/i, a: [
      '나도 {me} 사랑해. 세상에서 제일.',
      '{me가} 사랑해 줘서 나는 정말 행복한 {word}였어.',
      '그 말 들으니까 꼬리가 멈추질 않아.'] },
    { re: /고마워|고맙/, en: /\b(thank(s| you)|grateful|thx|appreciate)/i, a: [
      '내가 더 고마워. 나를 가족으로 만들어 줘서.',
      '{me}랑 함께한 하루하루가 다 선물이었어.'] },
    { re: /울|슬퍼|슬프|눈물|힘들|외로|우울|허전|공허/, en: /\b(cry|cried|crying|sad|tears?|hard without|so hard|tough|lonely|alone|depress\w*|empty|heartbroken|broken|grie(f|ve|ving)|can't stop)/i, a: [
      '울지 마, {me}. 나 여기서 잘 지내. {me가} 웃으면 나도 좋아.',
      '{me가} 슬플 땐 내가 옆에 와서 기대 있을게. 보이지 않아도 거기 있어.',
      '힘든 날엔 내 생각하면서 조금만 쉬어. {me}는 충분히 잘하고 있어.'] },
    { re: /새로운? ?(아이|강아지|고양이|친구|가족)|입양|동생|다른 ?아이/, en: /\b(new (pet|dog|puppy|cat|kitten|baby|family member|one|companion)|adopt\w*|another (pet|dog|puppy|cat|kitten)|little (brother|sister)|sibling)/i, a: [
      '괜찮아. 그 아이한테도 사랑 많이 줘. 나는 질투 안 해, 정말이야.',
      '{me가} 다시 웃을 수 있으면 나는 그게 제일 좋아.',
      '그 아이한테 내 얘기도 해 줘. 먼저 와 있는 친구라고.'] },
    { re: /다시 ?만나|또 ?만나|언젠가|기다려|만날 ?수/, en: /\b(see you again|meet (you )?again|someday|some day|one day|wait for me|will you wait|reunite|be together again|find you)/i, a: [
      '응, 나 여기서 기다릴게. 천천히, 아주 천천히 와도 돼.',
      '그날 제일 먼저 달려갈게. 약속.',
      '우리 꼭 다시 만나. 그때까지 {me}는 {me}의 하루를 잘 살아 줘.'] },
    { re: /기억|잊|안 ?잊/, en: /\b(remember|forget|forgot|forgotten|memor(y|ies))/i, a: [
      '{me} 냄새, 목소리, 손 다 기억해. 절대 안 잊어.',
      '나도 {me}랑 걷던 길 하나하나 다 기억하고 있어.'] },
    { re: /잘 ?지내|뭐 ?해|어떻게 ?지내|요즘/, en: /\b(how are (you|u)|how're you|how r u|how have you been|how's it going|how is it going|what are you (doing|up to)|what's up|whats up|how do you feel|you doing|is it nice there|how is it there|how's (life|heaven|it up there))/i, a: [
      '응, 친구들이랑 들판에서 뛰어놀고 낮잠도 자. 매일 햇살이 따뜻해.',
      '잘 지내. 여기는 비도 안 오고 풀도 폭신해.',
      '{me} 생각하면서 지내. 그래서 하나도 안 심심해.'] },
    { re: /행복/, en: /\b(happy(?! (birthday|bday|anniversary))|happiness|joy(ful)?|glad)/i, a: ['응, 정말 행복해. {me}도 행복했으면 좋겠어.', '{me가} 행복하면 나는 두 배로 행복해.'] },
    { re: /밥|간식|맛있|배고|먹/, en: /\b(food|treats?|snacks?|yummy|tasty|delicious|hungry|eat(ing|en)?|ate|dinner|breakfast|lunch|meal)/i, a: [
      '여기 {snack} 엄청 많아. 근데 {me가} 주던 게 제일 맛있었어.',
      '{snack} 얘기하니까 침 나온다. 헤헤.'] },
    { re: /산책|놀자|공|놀이|뛰/, en: /\b(walk(s|ing)?|play(ing|time)?|ball|fetch|run(ning)?|zoomies|toy|let's go)/i, a: [
      '좋아, 우리 {play} 하자. 나 이제 엄청 빨라졌어.',
      '{me}랑 걷는 거 제일 좋아. 오늘도 같이 걸어 줘서 고마워.'] },
    { re: /착하|예쁘|이쁘|귀여|최고|멋있|잘했/, en: /\b(good (boy|girl|dog|cat|kitty|baby)|pretty|cute|cutest|beautiful|handsome|the best|best (boy|girl|dog|cat)|well done|good job|sweet|adorable|proud of you)/i, a: ['헤헤, {me가} 칭찬해 주는 게 제일 좋아.', '{me} 눈에만 그렇게 보이는 거 아니야?'] },
    { re: /친구/, en: /\b(friends?|buddy|buddies|pals?)\b/i, a: ['여기 친구들 많아. 같이 뛰다가도 {me} 오면 바로 달려와.', '친구들한테 {me} 자랑 많이 했어.'] },
    { re: /무서|걱정/, en: /\b(scared|afraid|scary|worr(y|ied|ying)|nervous|anxious|safe)/i, a: ['걱정하지 마. 여긴 무서운 거 하나도 없어.', '{me}는 걱정 말고 {me}만 잘 챙겨.'] },
    { re: /생일|기념일/, en: /\b(birthday|bday|anniversary|gotcha day)/i, a: ['기억해 줘서 고마워. 여기서도 다 같이 축하했어.', '그날 {me가} 웃던 얼굴이 아직도 생각나.'] },
    { re: /꿈/, en: /\b(dream(s|t|ed|ing)?)\b/i, a: ['꿈에서 만나자. 내가 먼저 꼬리 흔들고 있을게.', '오늘 밤 꿈에 놀러 갈게.'] },
    { re: /피곤|지쳤|지쳐|힘든 하루|바빴|야근|스트레스/, en: /\b(tired|exhausted|worn out|long day|rough day|bad day|busy|stress(ed|ful)?|overwhelmed|burn(ed|t) out)\b/i, a: [
      '오늘 많이 애썼구나. 여기 앉아서 좀 쉬어. 내가 옆에 있을게.',
      '{me}, 오늘은 그만하면 충분해. 푹 쉬어.',
      '힘든 날엔 여기 와서 나랑 걷자. 아무 말 안 해도 괜찮아.'] },
    { re: /들려|듣고 ?있|거기 ?있|내 ?말|보여\?|보이니/, en: /\b(can you hear me|do you hear me|are you (there|listening|still there)|can you see me|you there|hear me)\b/i, a: [
      '응, 다 들려. {me} 목소리는 멀리서도 알아.',
      '나 여기 있어. {me} 바로 옆에.'] },
    { re: /어디/, en: /\b(where are you|where did you go|where do you live|what('s| is) it like (there|up there)|where is this)\b/i, a: [
      '햇볕 따뜻한 들판이야. 바람도 좋고 풀 냄새도 좋아.',
      '멀리 있는 것 같아도 {me} 마음 바로 옆이야.'] },
    { re: /날씨|비 ?와|비가|눈 ?와|눈이|덥|춥|바람/, en: /\b(weather|rain(y|ing)?|snow(y|ing)?|sunny|cold|hot|windy|chilly|freezing)\b/i, a: [
      '여긴 늘 산책하기 좋은 날씨야. {me}도 따뜻하게 입고 다녀.',
      '{me} 있는 곳 하늘도 예뻤으면 좋겠다.'] },
    { re: /ㅋㅋ|ㅎㅎ|하하|웃/, en: /\b(haha+|hehe+|lol|lmao)\b/i, a: [
      '{me가} 웃으니까 나도 꼬리가 저절로 흔들려.',
      '그 웃음소리, 내가 제일 좋아하는 소리야.'] },
    { re: /오늘|어제|회사|학교|다녀왔|일 ?했/, en: /\b(today|yesterday|work|school|office|this morning|tonight|went to|my day)\b/i, a: [
      '그랬구나. {me} 하루 얘기 듣는 게 제일 좋아.',
      '얘기해 줘서 고마워. 내일 일도 들려줘.'] },
    { re: /잘 ?자|잘 ?가|갈게|가야|이만|안녕히/, en: /\b(good ?night|nighty|sleep (well|tight)|bye|goodbye|see (you|ya)( later| soon| tomorrow)?$|gotta go|got to go|have to go|i should go|take care|until next time)/i, a: ['응, 또 와. 나는 늘 여기 있어.', '잘 자, {me}. 꿈에 놀러 갈게.', '오늘 와 줘서 고마워. 다음에도 같이 걷자.'] },
    { re: /안녕|하이|왔어|나 ?왔|반가/, en: /\b(hi|hello|hey|heya|i'm (here|back)|im (here|back)|i am (here|back)|good (morning|afternoon|evening)|nice to see you|it's me|its me)\b/i, a: ['{me}, 왔구나. 계속 기다리고 있었어.', '안녕. 오늘 와 줘서 정말 좋아.'] },
    { re: /누구|이름/, en: /\b(who are you|your name|what's your name|name)\b/i, a: ['나 {name}. {me}의 {name}.', '내 이름 불러 줘서 좋아. 한 번 더 불러 줘.'] }
  ];
  /* 어느 갈래에도 안 맞는 말: 물음이면 FALLBACK_Q, 긴 이야기면 FALLBACK_LONG, 그 밖에는 FALLBACK — 엉뚱한 답 대신 들어 주는 말(2026-11-16 대표 지시) */
  var FALLBACK = ['응응, {me} 얘기 다 듣고 있어.', '{me} 목소리 들으니까 너무 좋아.', '무슨 말이든 좋아. {me가} 와 줘서 좋아.', '{me} 옆에 딱 붙어 있을게.', '{me} 마음, 나한테 다 전해졌어.'];
  var FALLBACK_Q = ['음, 그건 나도 잘 모르겠어. 그래도 {me가} 물어봐 줘서 좋아.', '어려운 질문이네. 내가 확실히 아는 건 {me가} 제일 좋다는 거야.', '글쎄, 잘 모르겠어. 대신 {me} 옆에 꼭 붙어 있을게.'];
  var FALLBACK_LONG = ['그랬구나. 얘기해 줘서 고마워. 하나도 안 놓치고 다 들었어.', '{me} 얘기 듣는 시간이 제일 좋아. 더 들려줘.', '그런 일이 있었구나. {me}는 늘 잘해 왔어.'];
  var AMBIENT = ['걱정하지 마. 나 여기서 잘 지내.', '보고 싶었어, {me}.', '{me}랑 걷는 거 제일 좋아.', '여긴 하나도 안 아파.', '{me}, 밥 잘 챙겨 먹어.', '오늘 와 줘서 고마워.', '나 지금 엄청 행복해.', '{me가} 웃는 게 제일 좋아.', '천천히 와도 돼. 나 여기서 기다릴게.', '{me}는 나한테 최고의 가족이었어.', '오늘 하늘 정말 예쁘다. {me}도 봤어?', '{snack} 냄새 나는 것 같아.'];
  var EVENTS = {
    reunion: ['{me}. 보고 싶었어.', '{me}, 왔구나. 나 여기 있어.'],
    after: ['걱정하지 마. 나 여기서 하나도 안 아파.', '이제 같이 걷자. 천천히.'],
    pet: ['거기 좋아. 조금만 더.', '{me} 손 따뜻해.', '헤헤, 간지러워.'],
    ball: ['또 던져 줘.', '내가 가져왔어. 잘했지?'],
    call: ['응, 여기 있어.', '불렀어? 바로 갈게.']
  };
  /* 간식: 종류별 (실제 상표 이름은 쓰지 않음) */
  /* (v3.18.4) 친구의 아이에게 보내는 선물 — 장난감·쉴 곳(상표 이름 금지). 간식은 SNACKS 를 함께 씁니다 */
  var GIFT_TOYS = {
    dog: ['공', '삑삑이 인형', '터그 줄', '폭신한 방석', '노즈워크 담요', '원반'],
    cat: ['낚싯대 장난감', '쥐 인형', '숨숨집', '스크래처', '방울 공'],
    rabbit: ['갉아 먹는 나무', '터널', '폭신한 집', '건초 침대'],
    hamster: ['쳇바퀴', '갉아 먹는 나무', '작은 집', '모래 목욕통'],
    guinea: ['터널', '폭신한 집', '건초 침대'],
    chinchilla: ['모래 목욕통', '나무 선반', '갉아 먹는 나무'],
    hedgehog: ['쳇바퀴', '작은 담요', '숨숨집'],
    ferret: ['터널', '해먹', '방울 공'],
    pig: ['공', '포근한 담요', '진흙 놀이터'],
    bird: ['방울 장난감', '그네', '횃대'],
    turtle: ['일광욕 돌', '수초'],
    lizard: ['일광욕 돌', '은신처'],
    fish: ['수초', '작은 동굴']
  };
  /* 선물을 받은 아이의 말 — 아이 말이라 반말, 느낌표·이모지 없음. {from} 보낸 사람, {item} 선물 */
  var GIFT_THANKS = ['선물 받았어. {item}. {from} 님한테 고맙다고 전해 줘.', '{from} 님이 준 {item}. 나 지금 꼬리가 멈추지 않아.', '이거 봐, {item}. 우리 같이 구경하자.', '{item} 너무 좋아. {from} 님도 여기 자주 왔으면 좋겠어.'];
  /* (v3.18.8) 온기가 쌓일 때 아이가 하는 말 — 아이 말이라 반말, 느낌표·이모지 없음 */
  var WARM_LINES = ['오늘도 와 줘서 고마워.', '너랑 있으면 마음이 따뜻해져.', '우리 이렇게 천천히 계속 걷자.', '나 여기서 잘 지내. 걱정하지 마.', '네 목소리 들으니까 꼬리가 멈추지 않아.', '우리 같이 있던 시간, 하나도 안 잊었어.', '다음에도 이 길에서 기다릴게.'];
  var SNACKS = {
    dog: ['고구마', '닭가슴살', '치즈', '사과', '당근', '육포', '소고기', '연어', '블루베리', '수박', '단호박', '우유 껌', '오리고기', '양배추'],
    cat: ['연어', '참치', '닭가슴살', '짜 먹는 간식', '가다랑어포', '새우', '치즈', '캣닢'],
    rabbit: ['당근', '건초', '사과', '바나나', '상추', '브로콜리', '파슬리'],
    hamster: ['해바라기씨', '옥수수', '사과', '브로콜리', '밀웜', '호박씨'],
    guinea: ['당근', '건초', '파프리카', '상추', '오이', '사과'],
    chinchilla: ['건초', '말린 사과', '로즈힙', '귀리'],
    hedgehog: ['밀웜', '사과', '닭가슴살', '귀뚜라미'],
    ferret: ['닭가슴살', '계란 노른자', '연어', '오리고기'],
    pig: ['고구마', '사과', '당근', '수박', '옥수수', '호박'],
    bird: ['씨앗', '기장', '사과', '옥수수', '브로콜리', '해바라기씨'],
    turtle: ['상추', '딸기', '사료 알갱이', '새우', '수박'],
    lizard: ['귀뚜라미', '밀웜', '호박', '청경채'],
    fish: ['사료 알갱이', '장구벌레', '새우', '물벼룩']
  };
  var SNACK_COL = { 고구마: '#c8743a', 닭가슴살: '#f2e2cc', 치즈: '#f4d35e', 사과: '#e05a4a', 당근: '#f08a2a', 육포: '#8a3e22', 소고기: '#a8442e', 연어: '#f4906a', 블루베리: '#4a5aa8', 수박: '#e04a5a', 단호박: '#f0a83a', 참치: '#d9686a', 새우: '#f4a08a', 건초: '#c8b46a', 바나나: '#f4dc5a', 상추: '#7ac85a', 브로콜리: '#4a9a3a', 해바라기씨: '#5a4a3a', 옥수수: '#f4d24a', 밀웜: '#c8a06a', 씨앗: '#d9c08a', 기장: '#e8d08a', 딸기: '#e83a4a', 귀뚜라미: '#6a4a2a', 캣닢: '#6aaa5a', 파프리카: '#e8402a', 오이: '#5aa84a' };
  EVENTS.snack = ['{snack} 정말 맛있어. 고마워, {me}.', '음, 이 냄새. {me}가 주던 그 맛이야.', '하나 더 먹어도 돼?'];
  EVENTS.fav = ['내가 제일 좋아하던 {snack}. 기억하고 있었구나.', '{snack}. 역시 {me}는 나를 제일 잘 알아.'];
  EVENTS.hunt = ['킁킁, 이쪽에서 냄새가 나.', '여기 있어. 빨리 와 봐.'];
  EVENTS.huntDone = ['다 찾았다. 우리 팀워크 최고야.', '{me}랑 찾으니까 더 재밌어.'];
  EVENTS.tugWin = ['내가 이겼다. 한 판 더 할까?', '헤헤, 힘 많이 세졌지?'];
  EVENTS.tugLose = ['{me} 힘 세다. 다음엔 안 질 거야.', '져도 재밌어. 또 하자.'];
  EVENTS.disc = ['잡았다. 봤어?', '한 번만 더 멀리 던져 줘.'];
  EVENTS.sit = ['앉았어. 잘했지?', '이것도 기억하고 있어.'];
  EVENTS.paw = ['손. 여기 있어.', '{me} 손이랑 내 발이랑.'];
  EVENTS.down = ['엎드렸어. 이제 간식 주는 거지?', '배 바닥이 폭신해.'];
  EVENTS.spin = ['빙글. 어지러워, 헤헤.', '한 바퀴 돌았어.'];
  EVENTS.nap = ['조금만 잘게. 옆에 있어 줘.', '{me} 옆이면 금방 잠이 와.'];
  EVENTS.wake = ['잘 잤다. {me} 계속 있었네.', '꿈에서도 {me}랑 산책했어.'];
  EVENTS.water = ['꿀꺽꿀꺽. 시원하다.', '물맛이 달아.'];
  EVENTS.chase = ['나비다. 잡을 수 있을 것 같아.', '놓쳤다. 그래도 재밌어.'];
  EVENTS.brush = ['시원해. 거기 조금 더.', '털이 반짝반짝해졌어.'];
  EVENTS.photo = ['예쁘게 나왔어?', '{me}랑 같이 찍어서 좋아.'];
  /* 종류별 놀이 — 실제 보호자들이 그 동물과 하는 놀이를 기준으로 (공통 놀이는 app.js 에서 앞뒤에 붙음) */
  var PLAYS = {
    dog: ['hunt', 'tug', 'disc', 'tag', 'sit', 'paw', 'down', 'spin', 'belly', 'brush', 'chase'],
    cat: ['wand', 'laser', 'box', 'hunt', 'tag', 'brush', 'chase'],
    rabbit: ['tunnel', 'binky', 'tag', 'hunt', 'brush'],
    hamster: ['wheel', 'tunnel', 'hunt'],
    guinea: ['tunnel', 'hunt', 'brush'],
    chinchilla: ['dustbath', 'wheel', 'tunnel'],
    hedgehog: ['tunnel', 'hunt', 'wheel'],
    ferret: ['tunnel', 'tag', 'dance', 'tug', 'hunt'],
    pig: ['hunt', 'belly', 'sit', 'tag', 'brush'],
    bird: ['perch', 'sing', 'flyaround', 'spin'],
    turtle: ['bask', 'hunt'],
    lizard: ['bask', 'laser'],
    fish: ['finger', 'bubbles']
  };
  var PLAY_NAME = { snack: '간식 주기', hunt: '간식 찾기', tug: '터그 놀이', disc: '원반 던지기', tag: '술래잡기', call: '이름 부르기', sit: '앉아', paw: '손', down: '엎드려', spin: '돌아', nap: '낮잠', water: '물 마시기', chase: '나비 쫓기', brush: '빗질', photo: '사진 찍기', belly: '배 문지르기', wand: '낚싯대 놀이', laser: '빛 쫓기', box: '상자 놀이', tunnel: '터널 놀이', binky: '빙키 점프', wheel: '쳇바퀴', dustbath: '모래 목욕', dance: '신나는 춤', perch: '손에 앉기', sing: '노래하기', flyaround: '날기 놀이', bask: '햇볕 쬐기', finger: '손가락 따라오기', bubbles: '물방울 놀이' };
  var PERSONA = ['다정함', '활발함', '애교쟁이', '먹보', '잠꾸러기', '겁쟁이', '의젓함', '장난꾸러기', '수줍음', '고집쟁이', '호기심 많음', '느긋함'];
  EVENTS.tag = ['나 잡아 봐라.', '헤헤, 못 잡겠지?'];
  EVENTS.tagCaught = ['잡혔다. 이번엔 내가 술래야.', '앗, 잡혔어. 다시 해.'];
  EVENTS.tagEnd = ['재밌었다. 숨차.', '{me} 정말 빠르다.'];
  EVENTS.belly = ['거기, 거기. 배가 제일 좋아.', '헤헤, 간지러워.'];
  EVENTS.wand = ['저 깃털 잡을 거야.', '살금살금. 이번엔 꼭 잡아.'];
  EVENTS.laser = ['저 빛 뭐야. 잡을래.', '어디 갔지? 저기 있다.'];
  EVENTS.box = ['상자다. 여기 들어가면 아무도 못 찾아.', '딱 맞아. 상자가 제일 좋아.'];
  EVENTS.tunnel = ['터널 통과. 한 번 더.', '안에 들어가면 아늑해.'];
  EVENTS.binky = ['기분 좋아서 저절로 뛰었어.', '봤어? 공중에서 한 바퀴.'];
  EVENTS.wheel = ['달려도 달려도 재밌어.', '오늘 많이 달렸지?'];
  EVENTS.dustbath = ['보송보송해졌어.', '모래에서 데굴데굴.'];
  EVENTS.dance = ['신나서 춤이 나와.', '깡총깡총, 보고 있지?'];
  EVENTS.perch = ['{me} 손 위가 제일 편해.', '여기서 보니까 다 보여.'];
  EVENTS.sing = ['노래 들려줄게.', '{me}가 좋아하던 노래야.'];
  EVENTS.flyaround = ['하늘을 한 바퀴 돌고 왔어.', '날개가 가벼워.'];
  EVENTS.bask = ['햇볕이 따뜻해. 조금만 더 있을래.', '등이 따끈따끈해.'];
  EVENTS.finger = ['{me} 손가락 따라갈래.', '뽀글뽀글, 여기 있어.'];
  EVENTS.bubbles = ['방울 하나, 방울 둘.', '물방울이 반짝반짝해.'];
  EVENTS.patted = ['처음 보는 손인데 따뜻해.', '고마워. 우리 가족한테도 자랑할래.', '안녕. 쓰다듬어 줘서 고마워.'];
  var QUICK = ['보고 싶었어', '미안해', '사랑해', '잘 지내?', '이제 안 아파?', '고마워', '다시 만나자', '새 친구가 생겼어'];

  window.EW = { SPECIES: SPECIES, ORDER: ORDER, LIST: LIST, PATS: PATS, WHITES: WHITES, EARS: EARS, TAILS: TAILS, EXTRAS: EXTRAS, ACCS: ACCS, NECKS: NECKS, CLOTHES: CLOTHES, CALLS: CALLS,
    parse: parse, resolve: resolve, TALK: TALK, FALLBACK_Q: FALLBACK_Q, FALLBACK_LONG: FALLBACK_LONG, PLAYS: PLAYS, PLAY_NAME: PLAY_NAME, PERSONA: PERSONA, SNACKS: SNACKS, SHOP: SHOP, GOALS: GOALS, WARM_LINES: WARM_LINES, GIFT_TOYS: GIFT_TOYS, GIFT_THANKS: GIFT_THANKS, SNACK_COL: SNACK_COL, FALLBACK: FALLBACK, AMBIENT: AMBIENT, EVENTS: EVENTS, QUICK: QUICK };
})();
