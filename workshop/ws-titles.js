/* DATASMITH 기록 칭호 100가지 (v3.22.0, 2026-11-14 대표 지시 — Workout 타이틀을 참고해 여섯 서비스 전체로)
   · [키, 이름, 통계, 목표, 묶음] — 어려움(1~5)은 목표의 단계로 정합니다. 얻는 판정은 서버(ds_titles_sync, sql/1153)가 합니다.
   · 통계: svc_<서비스>(그 서비스 기록 수), total(모든 기록 수), svc10/svc100/svc1(기록 10·100·1개를 넘긴 서비스 수), rec_days(기록한 날),
     rec_streak(연속 기록 일수), combo_days(하루 세 곳 기록한 날), all6(하루 여섯 곳), att_days·att_streak(공방 출석), owned(꾸밈 수),
     hearts(받은 하트), visits(받은 방문), followers(나를 이웃으로 맺은 사람), guest(받은 방명록), hearts_given, neighbors_given, visited(들른 공방 수),
     ws_open(공방을 연 적), status(한마디를 올린 적).
   · 이름은 모두 새로 지은 일반 낱말입니다(다른 게임·작품의 이름을 쓰지 않음). 플랜 이름(입문·견습·숙련·달인·명장·장인)과 겹치지 않게 했습니다. */
(function (root) {
  'use strict';
  var SV = [
    ['asset', '가계부', ['첫 장부', '동전 모으는 손', '알뜰 살림꾼', '꼼꼼한 장부지기', '백 줄 장부', '살림의 고수', '천 줄의 금고지기']],
    ['pet', '반려동물', ['첫 발자국', '산책 친구', '든든한 보호자', '반려 일지 작가', '백 번의 돌봄', '꼬리 박사', '천 번의 동행']],
    ['cv', '이력서', ['첫 이력 한 줄', '경력 정리꾼', '이력의 조각가', '커리어 기록가', '백 줄 이력', '경력의 연대기', '천 줄의 자서전']],
    ['workout', '운동', ['첫 땀방울', '열 번의 숨', '근육 일지', '땀의 기록가', '백 번의 운동', '강철 일지', '천 번의 단련']],
    ['envelope', '경조사', ['첫 마음 기록', '정 많은 사람', '경조사 수첩', '마음 장부 작가', '백 번의 마음', '인연의 기록가', '천 개의 인연']],
    ['business', '매출·손익', ['첫 매출 기록', '장사 열 줄', '가게 일지', '손익 계산꾼', '백 줄 매출부', '사장님의 장부', '천 줄의 경영 일지']],
    ['project', '계획서', ['첫 계획 한 줄', '준비 열 줄', '차근차근 준비꾼', '계획 정리가', '백 줄 계획서', '큰일 해결사', '천 줄의 계획서']]   /* 2026-11-16, sql/1182 */
  ];
  if (typeof location !== 'undefined' && /^\/en(\/|$)/.test(location.pathname)) SV = SV.filter(function (x) { return x[0] !== 'project'; });   /* 영어판에는 계획서가 없음 */
  var STEPS = [1, 10, 30, 50, 100, 300, 1000], TIER = [1, 1, 2, 2, 3, 4, 5];
  var L = [];
  SV.forEach(function (s) { STEPS.forEach(function (n, i) { L.push(['s_' + s[0] + '_' + n, s[2][i], 'svc_' + s[0], n, s[1], TIER[i]]); }); });
  function add(k, n, st, t, g, tier) { L.push([k, n, st, t, g, tier]); }
  [[50, '기록 습관', 1], [100, '백 개의 기록', 2], [300, '기록 수집가', 3], [500, '오백 번의 기록', 3], [1000, '천 개의 기록', 4], [3000, '기록의 거장', 5]].forEach(function (x) { add('t_total_' + x[0], x[1], 'total', x[0], '모든 기록', x[2]); });
  add('t_svc1_6', '모든 서비스 첫걸음', 'svc1', 6, '고루 기록', 2);
  [[2, '두 갈래 기록', 1], [3, '세 갈래 기록', 2], [4, '네 갈래 기록', 3], [5, '다섯 갈래 기록', 4], [6, '여섯 갈래의 거장', 5]].forEach(function (x) { add('t_svc10_' + x[0], x[1], 'svc10', x[0], '고루 기록', x[2]); });
  add('t_svc100_3', '세 분야 백 줄', 'svc100', 3, '고루 기록', 4); add('t_svc100_6', '여섯 분야 백 줄', 'svc100', 6, '고루 기록', 5);
  [[7, '일주일 기록', 1], [30, '한 달 기록', 2], [100, '백일 기록', 4], [365, '일 년 기록', 5]].forEach(function (x) { add('t_days_' + x[0], x[1], 'rec_days', x[0], '꾸준함', x[2]); });
  [[3, '사흘 연속 기록', 1], [7, '일주일 연속 기록', 2], [30, '한 달 연속 기록', 4], [100, '백일 연속 기록', 5]].forEach(function (x) { add('t_streak_' + x[0], x[1], 'rec_streak', x[0], '꾸준함', x[2]); });
  [[1, '하루 세 갈래', 1], [10, '열 번의 세 갈래', 2], [30, '세 갈래 습관', 3], [100, '세 갈래 백 번', 5]].forEach(function (x) { add('t_combo_' + x[0], x[1], 'combo_days', x[0], '꾸준함', x[2]); });
  add('t_all6_1', '하루 여섯 갈래', 'all6', 1, '꾸준함', 4);
  [[7, '공방 단골', 1], [30, '공방 지킴이', 2], [100, '공방 백일', 4], [365, '공방 일 년', 5]].forEach(function (x) { add('t_att_' + x[0], x[1], 'att_days', x[0], '공방', x[2]); });
  [[7, '칠일 출석', 2], [30, '한 달 출석', 3], [100, '백일 출석', 5]].forEach(function (x) { add('t_atts_' + x[0], x[1], 'att_streak', x[0], '공방', x[2]); });
  [[10, '꾸밈 첫 수집', 1], [50, '꾸밈 수집가', 2], [100, '백 가지 꾸밈', 3], [200, '이백 가지 꾸밈', 4], [300, '꾸밈 도감의 주인', 5]].forEach(function (x) { add('t_own_' + x[0], x[1], 'owned', x[0], '공방', x[2]); });
  add('t_open_1', '공방 문을 연 날', 'ws_open', 1, '공방', 1); add('t_status_1', '첫 한마디', 'status', 1, '공방', 1);
  [[1, '첫 하트', 1], [10, '하트 열 개', 2], [50, '사랑받는 공방', 4], [100, '하트 백 개', 5]].forEach(function (x) { add('t_heart_' + x[0], x[1], 'hearts', x[0], '이웃', x[2]); });
  [[10, '손님 열 명', 1], [100, '손님 백 명', 3], [1000, '동네 명소', 5]].forEach(function (x) { add('t_visit_' + x[0], x[1], 'visits', x[0], '이웃', x[2]); });
  [[5, '이웃 다섯', 2], [30, '이웃 서른', 4]].forEach(function (x) { add('t_fol_' + x[0], x[1], 'followers', x[0], '이웃', x[2]); });
  [[10, '방명록 열 장', 2], [50, '방명록 쉰 장', 4]].forEach(function (x) { add('t_guest_' + x[0], x[1], 'guest', x[0], '이웃', x[2]); });
  [[10, '하트 나눔', 1], [50, '하트 부자', 3]].forEach(function (x) { add('t_hgive_' + x[0], x[1], 'hearts_given', x[0], '이웃', x[2]); });
  add('t_nbgive_1', '첫 이웃 맺기', 'neighbors_given', 1, '이웃', 1);
  /* 기록 챌린지 완주(v3.45.0, sql/1173): 서버가 완주할 때 직접 줍니다 */
  [['any7', '일주일 도전 완주', 2], ['pet7', '이레 돌봄 완주', 2], ['workout14', '두 주 단련 완주', 2], ['asset30', '한 달 장부 완주', 4], ['business30', '한 달 장사 일지 완주', 4], ['any30', '한 달 도전 완주', 4]].forEach(function (x) { add('t_chal_' + x[0], x[1], 'chal_' + x[0], 1, '도전', x[2]); });
  [[10, '동네 산책', 1], [50, '마실 고수', 3], [100, '온 동네 손님', 4]].forEach(function (x) { add('t_visited_' + x[0], x[1], 'visited', x[0], '이웃', x[2]); });
  var BY = {}; L.forEach(function (t) { BY[t[0]] = { k: t[0], n: t[1], st: t[2], t: t[3], g: t[4], tier: t[5] }; });
  var GROUPS = ['가계부', '반려동물', '이력서', '운동', '경조사', '매출·손익'].concat(SV.some(function (x) { return x[0] === 'project'; }) ? ['계획서'] : []).concat(['모든 기록', '고루 기록', '꾸준함', '공방', '이웃']);
  root.WS_TITLES = { LIST: L.map(function (t) { return BY[t[0]]; }), BY: BY, GROUPS: GROUPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.WS_TITLES;
})(typeof window !== 'undefined' ? window : this);
