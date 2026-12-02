window.DS_NUDGE = window.DS_NUDGE || (function () { var who = null; return { take: function (n) { if (!who) who = n; return who === n; }, who: function () { return who; } }; })();   /* 한 번 들어올 때 안내는 하나 — global-nav.js 와 같은 것(그 파일이 없는 화면용) */
/* 가록 「1분 둘러보기」 — 처음 가입한 분이 예시 기록으로 해야 할 일 → 기록 → 이어지는 기록 → 통계 → 알림을 직접 눌러 보는 체험
 *  (2026-11-29 대표 「사용자가 선택해서 최대한 빠르게 익히게」 · 「1분 둘러보기는 그대로 진행해」 — 시안 「1분 둘러보기 시안」 7장)
 *  - 화면 위에 따로 그리는 예시 화면입니다. 계정 · 서버 · 기기의 실제 기록을 읽거나 바꾸지 않습니다(저장하는 것은 「봤음」 표시 하나 — 이 기기에만).
 *  - 저절로 뜨는 것은 가입한 지 3일 안인 계정이 「오늘」(가계부 첫 화면)을 처음 열었을 때 한 번. 그 밖에는 내 계정 창 「1분 둘러보기」로 다시 봅니다.
 *  - 누르는 것은 언제나 이용자: 밝게 띄운 자리를 누르거나 말풍선의 「다음」. 언제든 「건너뛰기」.
 */
(function () {
  'use strict';
  if (window.DS_TOUR1) return;
  var ACC = '#A8432F', PET = '#43546E', BABY = '#8A5A7A', PREG = '#7A6A9E', BRN = '#8A6A2A', GRY = '#8A8175';
  var I = {
    bowl: 'M4 11h16a8 8 0 0 1-16 0zM8 7c0-1 1-2 1-3M12 7c0-1 1-2 1-3M16 7c0-1 1-2 1-3', walk: 'M13 4a2 2 0 1 0 0-.1M10 21l2-6 3 3v3M7 12l3-3 3 1 2 3',
    pill: 'M10.5 3.5l10 10a4 4 0 0 1-5.7 5.7l-10-10a4 4 0 0 1 5.7-5.7zM7.5 9.5l6 6', drop: 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z',
    bottle: 'M10 3h4M10.5 3v3L8 9v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9l-2.5-3V3M8 13h8', moon: 'M20 14a8 8 0 1 1-9-10 6 6 0 0 0 9 10z', temp: 'M12 4v10M12 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z', scale: 'M5 20h14M7 20V8h10v12M10 12h4', clinic: 'M4 7h16v13H4zM12 10v6M9 13h6', pen: 'M5 19l3-1 10-10-2-2L6 16zM14 6l2 2',
    out: 'M12 5v14M6 13l6 6 6-6', inn: 'M12 19V5M6 11l6-6 6 6', fix: 'M4 7h16M4 12h16M4 17h10', cal: 'M4 7h16v13H4zM8 3v4M16 3v4M4 11h16',
    home: 'M4 11l8-7 8 7v9H4z', list: 'M5 6h14M5 12h14M5 18h10', stat: 'M5 20V10M12 20V4M19 20v-7', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2', chk: 'M5 12l5 5 9-10'
  };
  var K = {
    pet: { c: PET, nm: '반려동물', sub: '산책 · 밥 · 약 · 건강', who: '(예시) 콩이', av: '콩', ws: '강아지 · 3살',
      todo: [['콩이 아침 밥', '08:00', 1], ['콩이 저녁 약', '19:00', 0], ['심장사상충 약', '25일', 0]], ti: 1,
      btn: [['밥', PET, 'bowl'], ['산책', ACC, 'walk'], ['약', BABY, 'pill'], ['배변', BRN, 'drop']], bi: 1, rec: ['산책', '30분', ACC],
      log: [['19:00', '약', '1회', BABY], ['08:10', '밥', '40g', PET]],
      link: { t: '병원 기록 · (예시) 동네 동물병원', a: '진료비 ₩45,000', b: '가계부 지출', go: '지출에도 함께 기록', done: '가계부 지출에 ₩45,000 을 기록했습니다', c2: '진료비는 고르실 때만 가계부 지출로 이어집니다.' },
      stat: { t: '최근 7일 산책', v: '270', u: '분', bars: [30, 42, 25, 48, 40, 55, 30], tiles: [['약 체크', '6 / 7', '최근 7일'], ['이번 달 지출', '₩128,000', '진료 · 사료 · 간식']] },
      sig: [[PET, '최근 3일 무른 변 3회 기록', '이어진다면 동물병원에 문의해 보시길 권합니다.'], [ACC, '심장사상충 약 · D-3', '25일에 예정되어 있습니다.'], [BABY, '지난주 기록 요약', '산책 270분 · 약 6일 · 병원 1회']],
      say: '콩이 산책 30분', end: ['반려동물 등록하기', '/pet/'] },
    baby: { c: BABY, nm: '영유아', sub: '수유 · 기저귀 · 수면 · 성장', who: '(예시) 봄이', av: '봄', ws: '생후 128일',
      todo: [['봄이 목욕', '09:00', 1], ['기저귀 주문', '오늘', 0], ['영유아 검진 예약', '12일', 0]], ti: 1,
      btn: [['수유', BABY, 'bottle'], ['기저귀', BRN, 'drop'], ['수면', PET, 'moon'], ['체온', ACC, 'temp']], bi: 0, rec: ['분유', '160ml', BABY],
      log: [['12:40', '기저귀', '소변', BRN], ['11:10', '수면', '1시간 30분', PET]],
      link: { t: '병원 기록 · (예시) 동네 소아과', a: '진료비 ₩12,000', b: '가계부 지출', go: '지출에도 함께 기록', done: '가계부 지출에 ₩12,000 을 기록했습니다', c2: '금액 · 날짜만 넘기며, 진료 내용은 넘기지 않습니다.' },
      stat: { t: '최근 7일 수유', v: '43', u: '회', bars: [34, 40, 36, 44, 38, 46, 40], tiles: [['수면', '11.5', '하루 평균 시간'], ['기저귀', '6.2', '하루 평균 회']] },
      sig: [[BABY, '영유아 검진 기간입니다', '정확한 일정은 공식 안내에서 확인하시길 바랍니다.'], [ACC, '영유아 검진 예약 · D-3', '12일에 예정되어 있습니다.'], [PET, '지난주 기록 요약', '수유 43회 · 수면 하루 11.5시간']],
      say: '봄이 분유 160', end: ['영유아 등록하기', '/baby/'] },
    preg: { c: PREG, nm: '태아', sub: '임신 주차 · 몸 상태 · 진료', who: '(예시) 봄이 · 태아', av: '봄', ws: '임신 24주차',
      todo: [['아침 산책', '08:00', 1], ['출산 준비물 확인', '오늘', 0], ['정기 진료', '14일', 0]], ti: 1,
      btn: [['몸 상태', PREG, 'heart'], ['몸무게', PET, 'scale'], ['진료', ACC, 'clinic'], ['일기', BRN, 'pen']], bi: 0, rec: ['몸 상태', '좋음', PREG],
      log: [['09:20', '몸무게', '58.4kg', PET], ['어제', '일기', '1건', BRN]],
      link: { t: '진료 일정 · (예시) 동네 산부인과', a: '정기 진료 · 14일', b: '캘린더 · 다가오는 일', go: '캘린더에도 함께 넣기', done: '캘린더에 「병원 예약」으로 넣었습니다', c2: '날짜와 「병원 예약」이라는 이름만 넘깁니다.' },
      stat: { t: '최근 7주 몸무게', v: '58.4', u: 'kg', bars: [40, 42, 43, 45, 46, 48, 50], tiles: [['몸 상태 기록', '6 / 7', '최근 7일'], ['다음 진료', 'D-5', '14일']] },
      sig: [[ACC, '정기 진료 · D-5', '14일에 예정되어 있습니다.'], [PREG, '임신 24주차가 되었습니다', '출산 예정일을 기준으로 계산한 주차입니다.'], [PET, '지난주 기록 요약', '몸 상태 6일 · 일기 2건']],
      say: '몸무게 58.4', end: ['태아 기록 시작하기', '/baby/'] },
    ledger: { c: ACC, nm: '가계부', sub: '지출 · 수입 · 고정비', who: '(예시) 우리 집 가계부', av: '家', ws: '이번 달 지출 ₩1,240,000',
      todo: [['장보기', '오전', 1], ['관리비 납부', '25일', 0], ['카드 대금 확인', '27일', 0]], ti: 1,
      btn: [['지출', ACC, 'out'], ['수입', PET, 'inn'], ['고정비', BRN, 'fix'], ['캘린더', BABY, 'cal']], bi: 0, rec: ['점심', '₩9,000', ACC],
      log: [['어제', '장보기', '₩42,000', ACC], ['25일', '월급', '₩2,800,000', PET]],
      link: { t: '매달 같은 지출 · 통신비', a: '통신비 ₩55,000', b: '고정비', go: '고정비로 등록', done: '고정비로 등록했습니다 · 다음 달부터 미리 채웁니다', c2: '반복되는 지출은 한 번만 등록하면 됩니다.' },
      stat: { t: '이번 달 분류별 지출', v: '124', u: '만 원', bars: [52, 30, 22, 18, 14, 10, 8], lab: ['식비', '주거', '교통', '생활', '의료', '여가', '기타'], tiles: [['예산 사용', '68%', '이번 달'], ['남은 예산', '₩580,000', '말일까지']] },
      sig: [[ACC, '식비가 예산의 80%를 넘었습니다', '이번 달 식비 기록을 살펴보시길 권합니다.'], [BRN, '관리비 납부 · D-3', '25일에 예정되어 있습니다.'], [PET, '지난주 기록 요약', '지출 12건 · 가장 많이 쓴 분류 식비']],
      say: '점심 9,000원', end: ['첫 지출 기록하기', '/ledger/'] }
  };
  var ORDER = ['pet', 'baby', 'preg', 'ledger'];
  var S = { kind: 'pet', step: 0, done: 1, walked: false, linked: false, plus: 0 }, root = null;

  function ul(w) { var c = w.charCodeAt(w.length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? '을' : '를'; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function svg(k, col, sz, w) { return '<svg width="' + (sz || 18) + '" height="' + (sz || 18) + '" viewBox="0 0 24 24" fill="none" stroke="' + (col || '#fff') + '" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + I[k] + '"/></svg>'; }
  function user() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) return u; } } } catch (e) {}
    return null;
  }
  function key() { var u = user(); return 'ds.tour1.' + (u ? u.id : 'x'); }
  function seen() { try { return localStorage.getItem(key()) === '1'; } catch (e) { return true; } }
  function mark() { try { localStorage.setItem(key(), '1'); } catch (e) {} }

  function css() {
    if (document.getElementById('ds-t1-css')) return;
    var st = document.createElement('style'); st.id = 'ds-t1-css';
    st.textContent = '#ds-t1{position:fixed;inset:0;z-index:2147483200;background:#F3EEE3;color:#1F1B16;display:flex;justify-content:center;font-family:\'Pretendard Variable\',Pretendard,\'Apple SD Gothic Neo\',\'Malgun Gothic\',system-ui,sans-serif;word-break:keep-all;-webkit-font-smoothing:antialiased;overscroll-behavior:contain}'
      + '#ds-t1{text-align:left;line-height:1.4;font-size:14px}#ds-t1 b{font-weight:800}#ds-t1 i,#ds-t1 u{font-style:normal;text-decoration:none}#ds-t1:focus{outline:none}#ds-t1 button:focus:not(:focus-visible){outline:none}#ds-t1 .t1-ck{height:22px;min-height:0;align-self:center}#ds-t1 .t1-br span{align-items:stretch}#ds-t1 .t1-br small{text-align:center}'
      + '#ds-t1 *{box-sizing:border-box}#ds-t1 button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;padding:0;-webkit-tap-highlight-color:transparent}'
      + '#ds-t1 .t1-w{position:relative;width:100%;max-width:430px;height:100%;display:flex;flex-direction:column;overflow:hidden}'
      + '#ds-t1 .t1-bd{height:calc(44px + env(safe-area-inset-top));padding:env(safe-area-inset-top) 6px 0 16px;background:#1F1B16;color:#fff;display:flex;align-items:center;gap:10px;font-size:12.5px;font-weight:700;flex:none;position:relative;z-index:6}'
      + '#ds-t1 .t1-bd .t1-tg{padding:3px 8px;border-radius:6px;background:rgba(255,255,255,.16)}#ds-t1 .t1-bd .t1-dt{display:flex;gap:4px;align-items:center}#ds-t1 .t1-bd .t1-dt i{width:6px;height:6px;border-radius:3px;background:rgba(255,255,255,.35);transition:width .2s}#ds-t1 .t1-bd .t1-dt i.t1-on{background:#fff}#ds-t1 .t1-bd .t1-dt i.t1-cur{width:18px}'
      + '#ds-t1 .t1-bd .t1-sk{margin-left:auto;min-height:44px;padding:0 12px;color:#fff;opacity:.85;font-weight:700;font-size:13px}'
      + '#ds-t1 .t1-sc{flex:1;min-height:0;overflow:auto;padding:12px 16px 16px;display:flex;flex-direction:column;gap:12px}'
      + '#ds-t1 .t1-nb{flex:none;height:calc(72px + env(safe-area-inset-bottom));padding:10px 6px env(safe-area-inset-bottom);background:#FBF8F2;border-top:1px solid rgba(31,27,22,.10);display:flex;align-items:flex-start}'
      + '#ds-t1 .t1-nb span{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11px;font-weight:600;color:#9A9187}#ds-t1 .t1-nb span.t1-on{color:#A8432F;font-weight:800}'
      + '#ds-t1 .t1-nb .t1-pl{flex:1;display:flex;justify-content:center}#ds-t1 .t1-nb .t1-pl i{width:50px;height:50px;margin-top:-16px;border-radius:50%;background:#A8432F;color:#fff;font-style:normal;font-size:28px;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(168,67,47,.32)}'
      + '#ds-t1 .t1-cd{background:#FBF8F2;border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:10px}'
      + '#ds-t1 .t1-pf{flex-direction:row;align-items:center;gap:12px}#ds-t1 .t1-av{width:44px;height:44px;border-radius:50%;color:#fff;font-weight:800;font-size:17px;display:flex;align-items:center;justify-content:center;flex:none}'
      + '#ds-t1 .t1-pf b{font-size:17px;display:block}#ds-t1 .t1-mu{font-size:12.5px;color:#6B6358}'
      + '#ds-t1 .t1-td{background:#A8432F;border-radius:22px;padding:16px;display:flex;flex-direction:column;gap:10px;color:#fff}#ds-t1 .t1-td .t1-hd{display:flex;align-items:baseline}#ds-t1 .t1-td .t1-hd span{font-size:13.5px;font-weight:700;opacity:.85;flex:1}#ds-t1 .t1-td .t1-hd b{font-size:28px;letter-spacing:-.03em;font-variant-numeric:tabular-nums}#ds-t1 .t1-td .t1-hd small{font-size:15px;opacity:.7}'
      + '#ds-t1 .t1-tr{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;background:rgba(255,255,255,.16);border-radius:14px;padding:12px;color:#fff;text-align:left}#ds-t1 .t1-tr.t1-d{background:rgba(255,255,255,.10);opacity:.62}#ds-t1 .t1-tr.t1-d .t1-tt{text-decoration:line-through}'
      + '#ds-t1 .t1-tr .t1-ck{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center}#ds-t1 .t1-tr.t1-d .t1-ck{background:#fff}#ds-t1 .t1-tr .t1-tt{font-size:14.5px;font-weight:700;flex:1}#ds-t1 .t1-tr .t1-wh{font-size:12px;opacity:.85}'
      + '#ds-t1 .t1-g4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}#ds-t1 .t1-bb{background:#FBF8F2;border-radius:18px;padding:12px 4px;min-height:84px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px}#ds-t1 .t1-bb i{width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center}#ds-t1 .t1-bb b{font-size:12px}'
      + '#ds-t1 .t1-g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}#ds-t1 .t1-tl{background:#FBF8F2;border-radius:18px;padding:12px 14px;display:flex;flex-direction:column;gap:2px;min-width:0}#ds-t1 .t1-tl b{font-size:20px;letter-spacing:-.03em;white-space:nowrap;font-variant-numeric:tabular-nums}'
      + '#ds-t1 .t1-lg{display:flex;gap:10px;align-items:center;padding:10px 0;border-top:1px solid rgba(31,27,22,.10)}#ds-t1 .t1-lg i{width:8px;height:8px;border-radius:50%;flex:none}#ds-t1 .t1-lg .t1-tm{font-size:12px;color:#6B6358;width:42px}#ds-t1 .t1-lg b{font-size:14px;flex:1}#ds-t1 .t1-lg.t1-nw{animation:dsT1In .35s ease-out}'
      + '#ds-t1 .t1-ch{display:inline-flex;align-items:center;height:34px;padding:0 12px;border-radius:999px;font-size:13px;font-weight:700}'
      + '#ds-t1 .t1-go{min-height:48px;width:100%;border-radius:14px;background:#A8432F;color:#fff;font-size:15px;font-weight:800;display:flex;align-items:center;justify-content:center}#ds-t1 .t1-ok{font-size:13.5px;font-weight:700;color:#3E5432;background:#E5ECDF;border-radius:12px;padding:12px;text-align:center}'
      + '#ds-t1 .t1-br{display:flex;gap:8px;align-items:flex-end;height:112px}#ds-t1 .t1-br span{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;height:100%;min-width:0}#ds-t1 .t1-br u{display:block;width:100%;border-radius:8px 8px 3px 3px;transform-origin:bottom;animation:dsT1Up .5s ease-out}#ds-t1 .t1-br small{font-size:11px;color:#6B6358;white-space:nowrap}'
      + '#ds-t1 .t1-sg{background:#FBF8F2;border-radius:18px;padding:14px 16px;display:flex;gap:12px}#ds-t1 .t1-sg i{width:10px;height:10px;border-radius:50%;margin-top:6px;flex:none}#ds-t1 .t1-sg b{font-size:14.5px;line-height:1.45;display:block}#ds-t1 .t1-sg span{font-size:12.5px;color:#6B6358;line-height:1.5}'
      + '#ds-t1 .t1-rg{position:absolute;border-radius:18px;box-shadow:0 0 0 4px rgba(168,67,47,.55),0 0 0 9999px rgba(31,27,22,.38);z-index:4;pointer-events:none;transition:all .2s}'
      + '#ds-t1 .t1-co{position:absolute;left:16px;right:16px;background:#1F1B16;color:#fff;border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:6px;box-shadow:0 12px 28px rgba(31,27,22,.28);z-index:5}#ds-t1 .t1-co:before{content:"";position:absolute;left:var(--ax,40px);width:14px;height:14px;background:#1F1B16;transform:rotate(45deg);top:-7px}#ds-t1 .t1-co.t1-up:before{top:auto;bottom:-7px}'
      + '#ds-t1 .t1-co b{font-size:15.5px;letter-spacing:-.02em}#ds-t1 .t1-co p{margin:0;font-size:13px;line-height:1.5;opacity:.82}#ds-t1 .t1-co .t1-nx{align-self:flex-end;min-height:40px;padding:0 16px;border-radius:999px;background:#fff;color:#1F1B16;font-size:13px;font-weight:800}#ds-t1 .t1-co .t1-nx.t1-gh{background:none;color:#fff;opacity:.8;text-decoration:underline}'
      + '#ds-t1 .t1-hit{position:relative;z-index:5}#ds-t1 .t1-plb{all:unset;cursor:pointer;display:flex;border-radius:50%;margin-top:-16px}#ds-t1 .t1-nb .t1-pl .t1-plb i{margin-top:0}#ds-t1 .t1-nb .t1-pl i{transition:transform .2s}.t1-pm{margin-top:auto;align-self:center;display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px 16px;border-radius:22px;background:#FBF8F2;border:1px solid rgba(31,27,22,.12);box-shadow:0 10px 28px rgba(31,27,22,.16)}.t1-say{font-size:14px;font-weight:700;color:#5E564C}.t1-pmr{display:flex;gap:10px}#ds-t1 .t1-pmr button{all:unset;cursor:pointer;display:flex;align-items:center;gap:8px;height:48px;padding:0 18px;border-radius:999px;background:#A8432F;color:#fff;font-size:15px;font-weight:700;box-sizing:border-box}'
      + '#ds-t1 .t1-pg{padding:calc(36px + env(safe-area-inset-top)) 16px calc(20px + env(safe-area-inset-bottom));gap:12px}#ds-t1 h1{margin:6px 0 0;font-size:28px;line-height:1.3;letter-spacing:-.04em;font-weight:800}#ds-t1 .t1-ld{margin:0 0 6px;font-size:15px;line-height:1.6;color:#6B6358}'
      + '#ds-t1 .t1-mk{width:44px;height:44px;border-radius:13px;background:#A8432F;color:#F3EEE3;display:flex;align-items:center;justify-content:center;font-family:\'Cormorant Garamond\',Georgia,serif;font-weight:700;font-size:25px}'
      + '#ds-t1 .t1-pk{background:#FBF8F2;border-radius:22px;padding:16px;display:flex;align-items:center;gap:14px;width:100%;text-align:left;border:2px solid transparent;min-height:84px}#ds-t1 .t1-pk[aria-checked=true]{border-color:var(--c)}#ds-t1 .t1-pk .t1-sw{width:48px;height:48px;border-radius:15px;background:var(--c);flex:none}#ds-t1 .t1-pk b{font-size:17px;display:block}'
      + '#ds-t1 .t1-pk .t1-rd{width:24px;height:24px;border-radius:50%;border:2px solid rgba(31,27,22,.15);display:flex;align-items:center;justify-content:center;flex:none}#ds-t1 .t1-pk[aria-checked=true] .t1-rd{background:var(--c);border-color:var(--c)}#ds-t1 .t1-pk .t1-rd svg{opacity:0}#ds-t1 .t1-pk[aria-checked=true] .t1-rd svg{opacity:1}'
      + '#ds-t1 .t1-pri{min-height:56px;width:100%;border-radius:999px;background:#1F1B16;color:#F3EEE3;font-size:16px;font-weight:800;display:flex;align-items:center;justify-content:center}#ds-t1 .t1-pri.t1-ac{background:#A8432F;color:#fff}#ds-t1 .t1-sec{min-height:52px;width:100%;border-radius:999px;border:1.5px solid #1F1B16;font-size:15px;font-weight:800;display:flex;align-items:center;justify-content:center}'
      + '#ds-t1 .t1-tx{min-height:44px;width:100%;font-size:14.5px;font-weight:700;color:#6B6358;text-decoration:underline}#ds-t1 .t1-big{align-self:center;width:84px;height:84px;border-radius:50%;background:#A8432F;display:flex;align-items:center;justify-content:center}'
      + '@keyframes dsT1In{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}@keyframes dsT1Up{from{transform:scaleY(.2)}to{transform:none}}'
      + '@media (prefers-reduced-motion:reduce){#ds-t1 *{animation:none !important;transition:none !important}}';
    document.head.appendChild(st);
  }

  function band() {
    var d = ''; for (var i = 1; i <= 5; i++) d += '<i class="' + (i <= S.step ? 't1-on' : '') + (i === S.step ? ' t1-cur' : '') + '"></i>';
    return '<div class="t1-bd"><span class="t1-tg">예시 화면</span><span class="t1-dt" role="img" aria-label="5단계 가운데 ' + S.step + '단계">' + d + '</span><button type="button" class="t1-sk" data-t1="skip">건너뛰기</button></div>';
  }
  /* plus: 1 = 가운데 ＋ 를 눌러 보게(밝게 띄움) · 2 = 눌러서 「직접 기록 · 말로 기록」이 펼쳐진 모습(2026-11-29 대표 「튜토리얼에 말로 기록 · 직접 기록 프로세스도」) */
  function nav(on, plus) {
    function it(k, n) { return '<span class="' + (on === n ? 't1-on' : '') + '" aria-hidden="true">' + svg(k, on === n ? ACC : '#9A9187', 22, 1.9) + n + '</span>'; }
    var pl = plus === 1 ? '<button type="button" class="t1-plb t1-hit" data-t1="plus" data-t1-at="1" aria-label="기록 더하기"><i>+</i></button>' : '<i' + (plus === 2 ? ' style="transform:rotate(45deg)"' : '') + ' aria-hidden="true">+</i>';
    return '<div class="t1-nb">' + it('home', '대시보드') + it('list', '기록') + '<span class="t1-pl">' + pl + '</span>' + it('stat', '통계') + it('gear', '설정') + '</div>';
  }
  var PENP = 'M5 19l3-1 10-10-2-2L6 16zM14 6l2 2', MICP = 'M12 4a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v3';
  function plusMenu(k) {
    var ic = function (d) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    return '<div class="t1-pm" data-t1-at="1"><span class="t1-say">「' + esc(k.say) + '」</span><div class="t1-pmr"><button type="button" data-t1="pm">' + ic(PENP) + '<span>직접 기록</span></button><button type="button" data-t1="pm">' + ic(MICP) + '<span>말로 기록</span></button></div></div>';
  }
  function prof(k) { return '<div class="t1-cd t1-pf"><span class="t1-av" style="background:' + k.c + '">' + esc(k.av) + '</span><div style="flex:1;min-width:0"><b>' + esc(k.who) + '</b><span class="t1-mu">' + esc(k.ws) + '</span></div></div>'; }
  function todo(k, hit) {
    var n = 0, r = k.todo.map(function (t, i) { var d = t[2] || (i === k.ti && S.done > 1); if (d) n++;
      return '<button type="button" class="t1-tr' + (d ? ' t1-d' : '') + (hit && i === k.ti ? ' t1-hit' : '') + '"' + (hit && i === k.ti ? ' data-t1="check" data-t1-at="1"' : ' tabindex="-1"') + '><span class="t1-ck">' + (d ? svg('chk', ACC, 12, 3.4) : '') + '</span><span class="t1-tt">' + esc(t[0]) + '</span><span class="t1-wh">' + esc(t[1]) + '</span></button>'; }).join('');
    return '<div class="t1-td"><div class="t1-hd"><span>해야 할 일</span><b>' + n + '<small> / ' + k.todo.length + '</small></b></div>' + r + '</div>';
  }
  function btns(k, hit) {
    return '<div class="t1-g4">' + k.btn.map(function (b, i) { var h = hit && i === k.bi;
      return '<button type="button" class="t1-bb' + (h ? ' t1-hit' : '') + '"' + (h ? ' data-t1="rec" data-t1-at="1"' : ' tabindex="-1"') + '><i style="background:' + b[1] + '">' + svg(b[2]) + '</i><b>' + esc(b[0]) + '</b></button>'; }).join('') + '</div>';
  }
  function lg(c, t, a, b, nw) { return '<div class="t1-lg' + (nw ? ' t1-nw' : '') + '"><i style="background:' + c + '"></i><span class="t1-tm">' + esc(t) + '</span><b>' + esc(a) + '</b><span class="t1-mu">' + esc(b) + '</span></div>'; }
  function logs(k) { return '<div class="t1-cd" style="gap:0;padding:8px 14px 4px"><b style="font-size:14px;padding:6px 0">오늘 기록</b>' + lg(k.rec[2], '방금', k.rec[0], k.rec[1], true) + k.log.map(function (l) { return lg(l[3], l[0], l[1], l[2]); }).join('') + '</div>'; }
  function coach(t, p, next) { return '<div class="t1-co" role="status"><b>' + esc(t) + '</b><p>' + esc(p) + '</p><button type="button" class="t1-nx' + (next === 2 ? '' : ' t1-gh') + '" data-t1="next">다음</button></div>'; }

  function view() {
    var k = K[S.kind], h = '';
    if (S.step === 0) {
      return '<div class="t1-w"><div class="t1-sc t1-pg"><span class="t1-mk" aria-hidden="true">家</span><h1 id="ds-t1-h">무엇부터<br>둘러보시겠습니까?</h1><p class="t1-ld">고르신 것만 예시 기록으로 1분 동안 보여 드립니다.</p><div role="radiogroup" aria-labelledby="ds-t1-h" style="display:flex;flex-direction:column;gap:12px">'
        + ORDER.map(function (id) { var o = K[id]; return '<button type="button" class="t1-pk" role="radio" aria-checked="' + (S.kind === id) + '" data-t1="pick" data-k="' + id + '" style="--c:' + o.c + '"><span class="t1-sw"></span><span style="flex:1;min-width:0"><b>' + esc(o.nm) + '</b><span class="t1-mu">' + esc(o.sub) + '</span></span><span class="t1-rd">' + svg('chk', '#fff', 12, 3.4) + '</span></button>'; }).join('')
        + '</div><span style="flex:1;min-height:6px"></span><button type="button" class="t1-pri" data-t1="start">1분 둘러보기</button><button type="button" class="t1-tx" data-t1="skip">둘러보지 않고 바로 시작하기</button></div></div>';
    }
    if (S.step === 6) {
      return '<div class="t1-w"><div class="t1-sc t1-pg" style="justify-content:center"><span class="t1-big">' + svg('chk', '#fff', 40, 2.6) + '</span><h1 style="text-align:center;margin-top:14px">이제 우리 가족의<br>기록을 시작합니다</h1><p class="t1-ld" style="text-align:center">예시 기록은 저장되지 않으며,<br>지금 화면에서 모두 사라집니다.</p><span style="height:16px"></span>'
        + '<button type="button" class="t1-pri t1-ac" data-t1="go">' + esc(k.end[0]) + '</button><button type="button" class="t1-sec" data-t1="again">다른 것도 둘러보기</button><p class="t1-mu" style="text-align:center;margin:6px 0 0">둘러보기는 내 계정 창에서 다시 볼 수 있습니다.</p></div></div>';
    }
    var on = '대시보드', c = '';
    if (S.step === 1) { h = prof(k) + todo(k, true) + btns(k); c = coach('챙길 일을 먼저 보여 드립니다', '「' + k.todo[k.ti][0] + '」' + ul(k.todo[k.ti][0]) + ' 눌러 체크해 보시길 바랍니다.'); }
    else if (S.step === 2 && S.plus === 1) { h = prof(k) + logs(k); c = coach('＋ 로도 기록합니다', '가운데 ＋ 를 눌러 보시길 바랍니다.'); }
    else if (S.step === 2 && S.plus === 2) { h = prof(k) + logs(k) + plusMenu(k); c = coach('말하거나 한 줄로 적으면 됩니다', '알맞은 기록 창이 열리고, 저장은 직접 누르실 때만 됩니다.', 2); }
    else if (S.step === 2) { h = prof(k) + todo(k) + btns(k, true); c = coach('기록은 큰 단추 하나로', '「' + k.btn[k.bi][0] + '」' + ul(k.btn[k.bi][0]) + ' 누르면 오늘 기록에 바로 남습니다.'); }
    else if (S.step === 3) { on = '기록';
      h = prof(k) + logs(k) + '<div class="t1-cd" style="padding:16px;gap:12px"><b style="font-size:14px">' + esc(k.link.t) + '</b><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span class="t1-ch" style="background:#E3E7EE;color:' + PET + '">' + esc(k.link.a) + '</span><span class="t1-mu" aria-hidden="true">→</span><span class="t1-ch" style="background:#F0E2DB;color:' + ACC + '">' + esc(k.link.b) + '</span></div>'
        + (S.linked ? '<div class="t1-ok" data-t1-at="1">' + esc(k.link.done) + '</div>' : '<button type="button" class="t1-go t1-hit" data-t1="link" data-t1-at="1">' + esc(k.link.go) + '</button>') + '</div>';
      c = S.linked ? coach('예시 기록에만 반영했습니다', k.link.c2, 2) : coach('한 번 쓴 기록은 다시 쓰지 않습니다', k.link.c2); }
    else if (S.step === 4) { on = '통계'; var st = k.stat, mx = Math.max.apply(null, st.bars), lab = st.lab || ['월', '화', '수', '목', '금', '토', '일'];
      h = prof(k) + '<div class="t1-cd" style="padding:16px" data-t1-at="1"><div style="display:flex;align-items:baseline"><b style="font-size:14px;flex:1">' + esc(st.t) + '</b><b style="font-size:26px;letter-spacing:-.03em;color:' + k.c + '">' + esc(st.v) + '<small style="font-size:13px"> ' + esc(st.u) + '</small></b></div><div class="t1-br">'
        + st.bars.map(function (v, i) { return '<span><u style="height:' + Math.round(v / mx * 84) + 'px;background:' + k.c + ';opacity:' + (i === st.bars.length - 1 || st.lab ? 1 : .32) + '"></u><small>' + esc(lab[i]) + '</small></span>'; }).join('') + '</div></div>'
        + '<div class="t1-g2">' + st.tiles.map(function (t) { return '<div class="t1-tl"><span class="t1-mu" style="font-weight:600">' + esc(t[0]) + '</span><b style="color:' + k.c + '">' + esc(t[1]) + '</b><span class="t1-mu">' + esc(t[2]) + '</span></div>'; }).join('') + '</div>';
      c = coach('쌓인 기록은 그래프로 정리합니다', '따로 계산하지 않으셔도 됩니다. 2주 치 예시 기록입니다.', 2); }
    else { h = prof(k) + '<b style="font-size:14px;padding:0 4px">알림</b>' + k.sig.map(function (s, i) { return '<div class="t1-sg"' + (i === 0 ? ' data-t1-at="1"' : '') + '><i style="background:' + s[0] + '"></i><div><b>' + esc(s[1]) + '</b><span>' + esc(s[2]) + '</span></div></div>'; }).join('');
      c = coach('살펴볼 기록과 일정을 알려 드립니다', '기록을 바탕으로 한 참고이며, 진단이나 판단은 하지 않습니다.', 2); }
    return '<div class="t1-w">' + band() + '<div class="t1-sc">' + h + '</div>' + nav(on, S.step === 2 ? S.plus : 0) + '<div class="t1-rg"></div>' + c + '</div>';
  }

  function place() {
    if (!root) return; var w = root.querySelector('.t1-w'), at = root.querySelector('[data-t1-at]'), rg = root.querySelector('.t1-rg'), co = root.querySelector('.t1-co');
    if (!w || !at || !rg || !co) return;
    var sc = root.querySelector('.t1-sc'); try { at.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    var W = w.getBoundingClientRect(), r = at.getBoundingClientRect(), pad = 4;
    rg.style.left = (r.left - W.left - pad) + 'px'; rg.style.top = (r.top - W.top - pad) + 'px'; rg.style.width = (r.width + pad * 2) + 'px'; rg.style.height = (r.height + pad * 2) + 'px';
    rg.style.borderRadius = (parseFloat(getComputedStyle(at).borderRadius) || 14) + pad + 'px';
    var ch = co.offsetHeight, below = r.bottom - W.top + 18, nbH = (root.querySelector('.t1-nb') || {}).offsetHeight || 0, up = below + ch > W.height - nbH - 6 && r.top - W.top - ch - 18 > 50;
    co.classList.toggle('t1-up', up); co.style.top = (up ? r.top - W.top - ch - 18 : Math.min(below, W.height - ch - 8)) + 'px';
    co.style.setProperty('--ax', Math.max(18, Math.min(W.width - 64, r.left - W.left + r.width / 2 - 23)) + 'px');
    if (sc) sc.style.overflow = 'hidden';
  }
  function draw() {
    if (!root) return; root.innerHTML = view(); place(); setTimeout(place, 60);
  }
  function go(n) { S.step = n; draw(); }
  function close(done) {
    if (done) mark();
    if (root) { root.remove(); root = null; }
    removeEventListener('resize', place); document.documentElement.style.removeProperty('overflow');
    try { document.dispatchEvent(new CustomEvent('ds:tour1:close')); } catch (e) {}
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-t1]'); if (!b || !root || !root.contains(b)) return;
    var a = b.getAttribute('data-t1'), k = K[S.kind];
    if (a === 'skip') return close(true);
    if (a === 'pick') { S.kind = b.getAttribute('data-k'); return draw(); }
    if (a === 'start') { S.done = 1; S.linked = false; S.plus = 0; return go(1); }
    if (a === 'check') { S.done = 2; draw(); return setTimeout(function () { if (root && S.step === 1) go(2); }, 650); }
    if (a === 'rec') { S.plus = 1; return draw(); }
    if (a === 'plus') { S.plus = 2; return draw(); }
    if (a === 'pm') { S.plus = 0; return go(3); }
    if (a === 'link') { S.linked = true; return draw(); }
    if (a === 'next') { if (S.step === 1) S.done = 2; if (S.step === 3) S.linked = true; if (S.step === 2 && S.plus < 2) { S.plus++; return draw(); } S.plus = 0; return go(S.step + 1); }
    if (a === 'again') { mark(); S.done = 1; S.linked = false; S.plus = 0; return go(0); }
    if (a === 'go') { var to = k.end[1], here = location.pathname.replace(/^\/(?:kr|en)(?=\/)/, ''); close(true);
      if (here.indexOf(to) !== 0 && !(to === '/ledger/' && /^\/home\//.test(here)) && !(/^\/care\//.test(here) && here.indexOf('/care' + to) === 0)) location.href = to; }
  }
  function open(kind) {
    if (root || window.top !== window) return false;
    css(); S = { kind: K[kind] ? kind : 'pet', step: 0, done: 1, linked: false };
    root = document.createElement('div'); root.id = 'ds-t1'; root.className = 'ds-tour'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '1분 둘러보기 — 예시 화면');
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(true); });
    root.tabIndex = -1; document.body.appendChild(root); document.documentElement.style.overflow = 'hidden'; try { root.focus({ preventScroll: true }); } catch (eF) {} addEventListener('resize', place); draw();
    return true;
  }
  /* 저절로: 가입한 지 3일 안 · 이 기기에서 아직 안 봄 · 다른 창이 떠 있지 않을 때 한 번 */
  function auto(force) {
    try {
      if (window.top !== window || seen() || root) return false;
      var u = user(); if (!u) return false;
      var born = u.created_at ? new Date(u.created_at).getTime() : 0;
      if (!force && !(born && Date.now() - born < 3 * 864e5)) return false;
      var bz = document.querySelectorAll('#sheetWrap:not([hidden]), .sheet-wrap.on, .modal.on, .sheet.on, #modal.on, #bookWrap, #ds-chat.on, #ds-cs, #ds-acsh, #ds-lock, #ds-langask, #ds-sigw, #ds-hp, #ds-loader, .ds-skel');
      for (var i = 0; i < bz.length; i++) { if (bz[i].offsetParent !== null || getComputedStyle(bz[i]).position === 'fixed') return false; }
      if (!force && window.DS_NUDGE && !window.DS_NUDGE.take('tour1')) return false;   /* 한 번 들어올 때 안내는 하나 */
      return open();
    } catch (e) { return false; }
  }
  /* 실제 화면 둘러보기(2026-11-29 대표 「예시 화면이 지금 서비스와 하나도 안 맞아 — 실제 화면 레이아웃 토대로 · 기능이 바뀔 때마다 저절로」):
     지금 화면에 달려 있는 기능 도움말 자리(help/ctx.js 가 붙인 data-chi-done = help/<서비스>.js 의 항목)를 탭마다 차례로 밝게 띄우고 이름 + 한 줄을 보여 줍니다.
     내용은 기능 도움말에서 그대로 읽으므로, 기능을 더하거나 바꿀 때 help 항목(at · t · d — check-help 가 빠진 것을 막음)만 고치면 둘러보기도 함께 바뀝니다.
     보기만 합니다: 탭을 옮겨 보여 줄 뿐 기록 · 저장 단추는 누르지 않습니다. 도움말 자리가 하나도 없는 화면에서는 예전 예시 화면으로 */
  var RT = null;
  function rtTabs() { var L = [].slice.call(document.querySelectorAll('#tabs [data-tab], #ds-tabs [role=tab], #ds-tabs [data-tab]')).filter(function (b) { return b.offsetParent !== null && !b.disabled; }); return L.length > 1 && L.length <= 5 ? L : []; }
  function rtNodes() { try { var C = window.DS_HELP_CTX, D = window.DS_HELP_DATA; return (C && D && D[C.svc] && D[C.svc].nodes) || null; } catch (e) { return null; } }
  function rtCollect(done) {
    var N = rtNodes() || {}, C = window.DS_HELP_CTX, out = [], used = [];
    var vis = function (el) { if (!el || el.offsetParent === null) return false; if (el.closest('#sheetWrap, #ds-acsh, .sheet, .modal, [hidden], #ds-rt, header, #tabs, #ds-tabs, .gr-bar, nav')) return false; var r = el.getBoundingClientRect(); return r.width >= 24 && r.height >= 16; };
    Object.keys(N).forEach(function (k) {
      var n = N[k]; if (!n || !n.t || !n.d || done[k]) return; if ([].concat(n.need || []).indexOf('slim') >= 0) return;   /* 닫은 기능은 짚지 않음 */
      try { var wy = window.DS_SURFACE && DS_SURFACE.wayOf(k); if (wy && wy.w === 'closed') return; } catch (eW) {}
      var el = null;
      [].concat(n.at || []).some(function (a) { if (typeof a === 'string') a = { s: a }; if (!a || !a.s) return false; try { el = [].filter.call(document.querySelectorAll(a.s), function (e) { return vis(e) && (!a.txt || (e.textContent || '').indexOf(a.txt) >= 0) && (!a.eq || (e.textContent || '').replace(/\s+/g, ' ').trim() === a.eq); })[0] || null; } catch (e1) { el = null; } return !!el; });
      if (!el) { try { var t0 = C && C.stepTarget ? C.stepTarget(n, 0, true) : null; if (vis(t0)) el = t0; } catch (e2) {} }
      if (!el) return;
      var box = el.closest('.card, [data-fold-label], .gl-hero, .gl-stats, .sf-card, section') || el, r = box.getBoundingClientRect();
      if (r.height > innerHeight * 0.7 || r.width < 40) box = el;
      if (used.indexOf(box) >= 0) return; used.push(box);
      done[k] = 1; out.push({ k: k, el: box, t: n.t, d: String(n.d || '').split(/(?<=[.다])\s/)[0].slice(0, 90) });
    });
    out.sort(function (a, b) { return a.el.getBoundingClientRect().top - b.el.getBoundingClientRect().top; });
    return out;
  }
  function rtCss() {
    if (document.getElementById('ds-rt-css')) return; var st = document.createElement('style'); st.id = 'ds-rt-css';
    st.textContent = '#ds-rt{position:fixed;inset:0;z-index:2147483100;font-family:inherit;word-break:keep-all}#ds-rt *{box-sizing:border-box}'
      + '#ds-rt .rt-h{position:fixed;border-radius:18px;box-shadow:0 0 0 9999px rgba(20,16,12,.55);outline:3px solid var(--u-acc,#A8432F);outline-offset:2px;pointer-events:none;transition:all .22s ease}'
      + '#ds-rt .rt-b{position:fixed;left:12px;right:12px;max-width:420px;margin:0 auto;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border-radius:20px;padding:14px 14px 12px;box-shadow:0 18px 40px -18px rgba(20,16,12,.7);display:flex;flex-direction:column;gap:6px}'
      + '#ds-rt .rt-b small{font-size:12px;font-weight:700;color:var(--u-acc,#A8432F)}#ds-rt .rt-b b{font-size:16px;line-height:1.3}#ds-rt .rt-b p{margin:0;font-size:13.5px;line-height:1.5;color:var(--u-mid,#685F56)}'
      + '#ds-rt .rt-a{display:flex;align-items:center;gap:8px;margin-top:6px}#ds-rt .rt-a button{font:inherit;cursor:pointer;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair,rgba(31,27,22,.16));background:none;color:inherit;font-size:13.5px;font-weight:700}'
      + '#ds-rt .rt-a .rt-n{margin-left:auto;background:var(--u-acc,#A8432F);border-color:transparent;color:var(--u-on,#fff);padding:0 20px}#ds-rt .rt-a .rt-x{border:0;color:var(--u-mid,#685F56);padding:0 8px}#ds-rt .rt-a button:focus-visible{outline:2px solid var(--u-ink,#1F1B16);outline-offset:2px}'
      + '@media (prefers-reduced-motion:reduce){#ds-rt .rt-h{transition:none}}';
    document.head.appendChild(st);
  }
  function rtEnd(markIt) { if (!RT) return; var TL0 = rtTabs(), tb = (TL0.length ? TL0 : RT.tabs)[RT.t0]; try { removeEventListener('resize', rtPlace); removeEventListener('scroll', rtPlace, true); if (RT.w) RT.w.remove(); } catch (e) {} var home = RT.ti > 0 && tb; RT = null; if (markIt) mark(); if (home) try { tb.click(); } catch (e2) {} }
  function rtPlace() {
    if (!RT || !RT.cur) return; var h = RT.w.querySelector('.rt-h'), b = RT.w.querySelector('.rt-b'), r = RT.cur.el.getBoundingClientRect(), pad = 6;
    var top = Math.max(4, r.top - pad), bot = Math.min(innerHeight - 4, r.bottom + pad);
    h.style.left = Math.max(4, r.left - pad) + 'px'; h.style.top = top + 'px'; h.style.width = Math.min(innerWidth - 8, r.width + pad * 2) + 'px'; h.style.height = Math.max(24, bot - top) + 'px';
    var bh = b.offsetHeight || 150, below = innerHeight - bot, above = top;
    b.style.top = (below >= bh + 20 ? bot + 12 : above >= bh + 20 ? top - bh - 12 : Math.max(8, innerHeight - bh - 12)) + 'px';
  }
  function rtShow() {
    if (!RT) return; var it = RT.list[RT.i]; RT.cur = it; if (!it) return;
    if (!document.body.contains(it.el)) { RT.list.splice(RT.i, 1); return rtStep(0); }
    try { it.el.scrollIntoView({ block: 'center', behavior: 'auto' }); } catch (e) {}
    var b = RT.w.querySelector('.rt-b'), tb1 = RT.tabs[(RT.t0 + RT.ti) % (RT.tabs.length || 1)], tn = tb1 ? (tb1.textContent || '').trim() : '';
    b.innerHTML = '<small>둘러보기' + (tn ? ' · ' + esc(tn) : '') + ' · ' + (RT.n + 1) + '번째</small><b>' + esc(it.t) + '</b><p>' + esc(it.d) + '</p><div class="rt-a"><button type="button" class="rt-x" data-rt="x">그만 보기</button>' + (RT.n > 0 ? '<button type="button" data-rt="p">이전</button>' : '') + '<button type="button" class="rt-n" data-rt="n">다음</button></div>';
    setTimeout(rtPlace, 30); setTimeout(rtPlace, 260); try { b.querySelector('.rt-n').focus({ preventScroll: true }); } catch (e2) {}
  }
  function rtFinish() {
    var w = RT.w, n = RT.n + 1; RT.cur = null; w.querySelector('.rt-h').style.cssText = 'left:50%;top:40%;width:0;height:0';
    var b = w.querySelector('.rt-b'); b.style.top = Math.max(8, innerHeight / 2 - 90) + 'px';
    b.innerHTML = '<small>둘러보기 끝</small><b>주요 기능 ' + n + '가지를 둘러보았습니다</b><p>기능 이름 옆의 ? 를 누르면 그 기능의 사용 순서를 화면에서 바로 짚어 드립니다.</p><div class="rt-a"><button type="button" class="rt-n" data-rt="x">시작하기</button></div>';
  }
  function rtStep(d) {
    if (!RT || RT.busy) return; RT.i += d; RT.n = Math.max(0, RT.n + d);
    if (RT.i < 0) { RT.i = 0; return rtShow(); }
    if (RT.i < RT.list.length) return rtShow();
    /* 이 탭을 다 봤으면 다음 탭으로(화면만 옮김) — 최대 14가지 */
    if (RT.n >= 14 || RT.ti >= RT.tabs.length - 1) return rtFinish();
    RT.ti++; try { var TL = rtTabs(); if (TL.length) RT.tabs = TL; RT.tabs[(RT.t0 + RT.ti) % RT.tabs.length].click(); } catch (e) {}
    RT.busy = true; RT.cur = null; setTimeout(function () { if (!RT) return; RT.busy = false; RT.list = rtCollect(RT.done).slice(0, 5); RT.i = 0; if (!RT.list.length) { RT.n = Math.max(0, RT.n - 1); RT.i = -1; return rtStep(1); } rtShow(); }, 900);
  }
  function real() {
    if (RT || root || window.top !== window) return false;
    var done = {}, first = rtCollect(done); if (!first.length) return false;
    rtCss(); var w = document.createElement('div'); w.id = 'ds-rt'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '둘러보기');
    w.innerHTML = '<div class="rt-h"></div><div class="rt-b" aria-live="polite"></div>'; document.body.appendChild(w);
    var tabs = rtTabs(), t0 = 0; tabs.forEach(function (t, i) { if (t.classList.contains('on') || t.getAttribute('aria-current') || t.getAttribute('aria-selected') === 'true') t0 = i; });
    RT = { w: w, list: first.slice(0, 6), i: 0, n: 0, done: done, tabs: tabs, t0: t0, ti: 0 };
    w.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-rt]'); if (!t) return; var k = t.getAttribute('data-rt'); if (k === 'x') return rtEnd(true); if (k === 'p') { if (RT.i > 0) rtStep(-1); return; } rtStep(1); });
    w.addEventListener('keydown', function (e) { if (e.key === 'Escape') rtEnd(true); });
    addEventListener('resize', rtPlace); addEventListener('scroll', rtPlace, true); rtShow(); return true;
  }
  var open0 = open; open = function (kind) { if (!kind) { try { if (real()) return true; } catch (eR) { RT = null; } } return open0(kind); };
  window.DS_TOUR1 = { open: open, auto: auto, close: function () { close(false); }, seen: seen, real: real, sample: function () { return open0(); }, realState: function () { return RT ? { n: RT.n, tab: RT.ti, tabs: RT.tabs.length, busy: !!RT.busy, k: RT.cur && RT.cur.k, t: RT.cur && RT.cur.t } : null; } };
  if (document.documentElement.hasAttribute('data-ds-tour1-auto')) {
    var tries = 0; (function tick() { if (seen() || root) return; if (!auto() && ++tries < 6) setTimeout(tick, 1500); })();
  }
})();
