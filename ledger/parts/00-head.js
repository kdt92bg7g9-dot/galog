/* 묶은 가계부(만들 때 이름 「셈터」) — 가계부 · 경조사 · 계획서 · 매출·손익 · 캘린더를 한 화면에서(2026-11-19 대표 지시: 가록 안에서 하나로, 회원에게 엶).
   새 서버 표를 만들지 않고, 지금 있는 기록을 그대로 읽고 씁니다.
   · 나: 가계부(datasmith_asset.account_sync_state 의 book) — 새 줄은 가계부 앱과 같은 자동 저장 함수로 더함
   · 우리 가족: 가계부 「함께 보기」로 가족이 보여 준 가계부(보기만) · 함께 쓰기로 연결된 사람
   · 내 가게: 매출·손익(biz_profiles · biz_categories · biz_entries · biz_members)
   · 주고받은 돈: 경조사 장부(envelope_entries) — 빌린 돈 · 빌려준 돈 · 대신 낸 돈 · 용돈 · 선물은 「기타」 종류 이름으로
   · 계획: 계획서(ds_proj · ds_proj_items) · 캘린더(ds_calendar_items)
   이미 있는 기록은 바꾸거나 지우지 않습니다. 새 기록은 이용자가 「저장」을 눌렀을 때만, 할 일 체크는 이용자가 직접 눌렀을 때만 바꿉니다.
   공간 그림 · 색 · 계획의 공간은 이 기기에만 저장합니다(서버로 보내지 않음). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  /* 금액 표시: 기록은 원화(₩)로 저장 · 계산하고, 내 계정 「기본 통화」가 원화가 아니면 그 통화로 보여 줌(datasmith-fx.js, 2026-11-24) */
  var W = function (n) { if (window.DS_FX && DS_FX.on()) return DS_FX.fmt(n); n = Math.round(n || 0); return (n < 0 ? '−' : '') + '₩' + Math.abs(n).toLocaleString('ko-KR'); };
  var WK = function (n) { return window.DS_FX && DS_FX.on() ? '<span class="fxk">≈ ' + DS_FX.krw(n) + '</span>' : ''; };   /* 큰 숫자 아래 원화 환산 */
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PCT = function (a, b) { return b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0; };
  var pad = function (n) { return ('0' + n).slice(-2); };
  var dk = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var NOW = new Date(), TODAY = dk(NOW), YM = TODAY.slice(0, 7);
  var addDays = function (k, n) { var d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return dk(d); };
  var dayDiff = function (k) { return Math.round((new Date(k + 'T12:00:00') - new Date(TODAY + 'T12:00:00')) / 864e5); };
  var monthStart = function (ym, back) { var d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 - (back || 0), 1); return dk(d); };
  var monthEnd = function (ym) { var d = new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0); return dk(d); };
  var mLabel = function (ym) { return window.DS_LANG === 'en' ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.substr((+ym.slice(5, 7) - 1) * 3, 3) : (+ym.slice(5, 7)) + '월'; };   /* 영어판은 Nov 처럼(2026-11-25 — 숫자만 나와 「11 2026」으로 보였음) */
  var dLabel = function (k) { var d = new Date(k + 'T12:00:00'); return (d.getMonth() + 1) + '/' + d.getDate(); };
  var uuid = function () { return (crypto.randomUUID && crypto.randomUUID()) || ('x' + Date.now() + Math.random().toString(36).slice(2)); };
  var lsGet = function (k, f) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? f : v; } catch (e) { return f; } };
  var lsSet = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  var SP = {
    all: { name: '전체', c: 'var(--u-ink)', s: 'var(--u-soft)' },
    me: { name: '나', c: 'var(--s-me)', s: 'var(--s-me-soft)' },
    fam: { name: '우리 가족', c: 'var(--s-fam)', s: 'var(--s-fam-soft)' },
    store: { name: '내 사업', c: 'var(--s-store)', s: 'var(--s-store-soft)' }
  };
  /* 가계부 분류(가계부 앱 lib/book.ts 와 같은 값 — 저장 값이라 바꾸지 않음) */
  var EXP = [['food', '식비'], ['cafe', '카페·간식'], ['transport', '교통'], ['housing', '주거·관리'], ['living', '생활용품'], ['health', '의료·건강'], ['education', '교육'], ['leisure', '문화·여가'], ['beauty', '의류·미용'], ['event', '경조사'], ['baby', '육아'], ['pet', '반려동물'], ['saving', '저축'], ['bizexp', '사업 경비'], ['etc', '기타']];
  var INC = [['salary', '급여'], ['side', '부수입'], ['biz', '사업소득'], ['allowance', '용돈'], ['finance', '이자·배당'], ['support', '지원금·수당'], ['etc_in', '기타 수입']];
  /* 고르는 칸에서는 사업소득 · 이자·배당을 뺌(2026-11-28 대표 「사업소득 · 이자 배당 없애도 돼」) — 이미 그 분류로 적은 기록은 이름 그대로 보이고, 고칠 때는 그 분류도 남음 */
  function incPick(cur) { return INC.filter(function (c) { return (c[0] !== 'biz' && c[0] !== 'finance') || c[0] === cur; }); }
  /* 지원금 · 수당(2026-11-23 대표 지시): 부모급여 · 아동수당처럼 통장으로 들어오는 돈. 「○○로 샀음」(이용권 · 지원금으로 쓴 지출)은 수입으로 읽지 않습니다.
     한 줄 기록(datasmith-qa.js INC) · 가계부 앱(datasmith-asset-src/lib/bookBulk.ts GUESS)과 같은 낱말 — 한쪽을 고치면 다른 쪽도. 제도 이름은 docs/POLICY-WATCH.md 에서 지켜봅니다. */
  var SUP_RE = /(?:부모\s*급여|아동\s*(?:기본\s*)?수당|(?:가정\s*)?양육\s*수당|육아\s*휴직\s*급여|육휴\s*급여|출산\s*(?:전후\s*)?휴가\s*급여|출산\s*(?:축하|장려|지원)\s*금|아이\s*맞이\s*지원금|첫\s*만남\s*(?:이용권|바우처)|장려금|보조금|지원금)(?!\s*(?:으로|로)(?:\s|$|[^가-힣]))/;
  /* 지출 합계 · 예산에서 빼는 분류: 사업 경비(가게 돈) · 저축(2026-11-23 — 적금 · 저축 통장으로 옮긴 돈은 쓴 돈이 아님) */
  var NOSPEND = { bizexp: 1, saving: 1 };
  var CATN = { fixed: '고정비' }; EXP.concat(INC).forEach(function (c) { CATN[c[0]] = c[1]; });
  var CATC = ['var(--s-me)', 'var(--s-plan-2)', 'var(--s-plan)', 'var(--s-give)', 'var(--u-mid2)'];
  /* 경조사 종류(경조사 장부와 같은 값) */
  var EKIND = [['wedding', '결혼'], ['funeral', '장례'], ['baby', '돌잔치·출산'], ['birthday', '생신·환갑'], ['housewarm', '집들이·개업'], ['etc', '기타']];
  var GTYPES = ['경조사', '빌린 돈', '빌려준 돈', '대신 낸 돈', '용돈', '선물'];
  var GCOL = { '경조사': 'var(--s-give)', '빌린 돈': 'var(--u-err)', '빌려준 돈': 'var(--u-ok)', '대신 낸 돈': 'var(--u-ok)', '용돈': 'var(--s-me)', '선물': 'var(--s-plan)' };
  /* 방향 이름: 종류마다 「in · out」이 뜻하는 말 */
  var DIRN = { '경조사': ['받음', '보냄'], '빌린 돈': ['빌림', '갚음'], '빌려준 돈': ['돌려받음', '빌려줌'], '대신 낸 돈': ['돌려받음', '대신 냄'], '용돈': ['받음', '드림'], '선물': ['받음', '보냄'] };
  function gType(r) { if (r.kind === 'etc' && GTYPES.indexOf(r.kind_label) > 0) return r.kind_label; return '경조사'; }
  function eKindName(r) { if (r.kind === 'etc') return r.kind_label || '기타'; for (var i = 0; i < EKIND.length; i++) if (EKIND[i][0] === r.kind) return EKIND[i][1]; return '경조사'; }

