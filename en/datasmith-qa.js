/**/
(function () {
  'use strict';
  if (window.DS_QA) return;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /**/
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  function jamo(w) { var o = ''; for (var i = 0; i < w.length; i++) { var c = w.charCodeAt(i) - 0xAC00; if (c < 0 || c > 11171) { o += w[i]; continue; } o += CHO[Math.floor(c / 588)] + JUNG[Math.floor((c % 588) / 28)] + (c % 28 ? JONG[c % 28] : ''); } return o; }
  function lev(a, b) { if (Math.abs(a.length - b.length) > 1) return 9; var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { var q = [i]; for (j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }
  var DICT = ['긁음', '긁기', '긁어', '긁었음', '긁적', '핥음', '핥기', '핥아', '핥았음', '깨묾', '깨물기', '깨물어', '문지름', '문지르기', '문질러', '비빔', '비비기', '구토', '토했음', '재채기', '기침', '귀털기',
    '산책', '사료', '간식', '츄르', '대변', '소변', '오줌', '응가', '배변', '접종', '백신', '체중', '몸무게', '목욕', '양치', '빗질', '발톱', '그루밍', '구충', '사상충', '영양제', '동물병원', '병원', '미용',
    '얼굴', '엉덩이', '꼬리', '옆구리', '겨드랑이', '사타구니', '앞발', '뒷발', '가슴', '어깨', '복근', '하체',
    'Workouts', '헬스', '루틴', '러닝', '달리기', '조깅', '수영', '등산', '자전거', '요가', '필라테스', '스쿼트', '시작',
    'Sales', '판매', '비용', '지출', '재고', '원가', '매입', '축의금', '부의금', '조의금', '결혼식', '장례식', '돌잔치', 'Life events',
    'Résumé', '경력', '자격증', '포트폴리오', '어제', '그제', '세트', '벤치', '스쿼트', '데드', '매달', '매주', '매일', '매년', '월세', '관리비', '지워', '취소', '수정', '메모지', '메모판', 'Notifications', '내일', '모레', '오늘', '오전', '오후', '점심', '저녁', '아침'];
  var DJ = DICT.map(jamo);
  var STEMS = ['긁', '핥'];
  function stemFix(t, notes) {   /**/
    return t.replace(/[\uac00-\ud7a3]/g, function (ch, i) {
      if (STEMS.indexOf(ch) >= 0) return ch; var j = jamo(ch);
      for (var k = 0; k < STEMS.length; k++) { var sj = jamo(STEMS[k]); if (j.length === sj.length && j[0] === sj[0] && j[2] === sj[2] && j[1] !== sj[1] && /[\uc74c\uc5c8\uc5b4\uae30\ub294\uace0]/.test(t.charAt(i + 1) || '')) { notes.push(ch + ' → ' + STEMS[k]); return STEMS[k]; } }
      return ch;
    });
  }
  /**/
  var ONE = ['똥', '밥', '물', '약'], ONE_KEEP = '또똑더좀잘안못다왜뭐꼭막딱쭉늘줄번개통알밤낮날집차길돈등배팔발눈코귀입목털옷봄몸맘말맛멍뭄묵문'.split('');
  var KEY = { 'ㅂ': [0, 0], 'ㅃ': [0, 0], 'ㅈ': [1, 0], 'ㅉ': [1, 0], 'ㄷ': [2, 0], 'ㄸ': [2, 0], 'ㄱ': [3, 0], 'ㄲ': [3, 0], 'ㅅ': [4, 0], 'ㅆ': [4, 0], 'ㅛ': [5, 0], 'ㅕ': [6, 0], 'ㅑ': [7, 0], 'ㅐ': [8, 0], 'ㅒ': [8, 0], 'ㅔ': [9, 0], 'ㅖ': [9, 0],
    'ㅁ': [0.3, 1], 'ㄴ': [1.3, 1], 'ㅇ': [2.3, 1], 'ㄹ': [3.3, 1], 'ㅎ': [4.3, 1], 'ㅗ': [5.3, 1], 'ㅓ': [6.3, 1], 'ㅏ': [7.3, 1], 'ㅣ': [8.3, 1],
    'ㅋ': [0.8, 2], 'ㅌ': [1.8, 2], 'ㅊ': [2.8, 2], 'ㅍ': [3.8, 2], 'ㅠ': [4.8, 2], 'ㅜ': [5.8, 2], 'ㅡ': [6.8, 2] };
  function near(a, b) { var x = KEY[a], y = KEY[b]; return !!(x && y) && Math.abs(x[0] - y[0]) <= 1.3 && Math.abs(x[1] - y[1]) <= 1; }
  function oneFix(ch) {
    if (ONE.indexOf(ch) >= 0 || ONE_KEEP.indexOf(ch) >= 0) return null;
    var j = jamo(ch), hit = null, n = 0;
    ONE.forEach(function (w) { var k = jamo(w); if (k.length !== j.length) return; var diff = [];
      for (var i = 0; i < k.length; i++) if (k[i] !== j[i]) diff.push(i);
      if (diff.length === 1 && near(j[diff[0]], k[diff[0]])) { hit = w; n++; } });
    return n === 1 ? hit : null;
  }
  /**/
  /**/
  var KEEP = ['배달', '배송', '택배', '발달', '매장', '매일', '피곤', '배당', '계단', '개발', '대출', 'Sales', '택시', '배터리', '배추', '배우', '배구', '개업', '계약', '세탁', '미팅', '회의', '회식', 'Schedule', '이번', '내일', '모레', '주말', '청소', '장보기', '편의점', '관리비', '보험료', '수리', '안경', '우유', '라면', '김밥', '사기', '사러', '사옴', '샀음', '가기', '하기', '보기', '먹기', '찾기', '넣기', '빼기', '쓰기', '읽기', '두부'];
  var KNOWN = null;
  function known() {
    if (KNOWN) return KNOWN; KNOWN = {};
    var src = [];
    try { [CAT, INC, PET_ACTS, KINDS, W_SPORT].forEach(function (L) { L.forEach(function (x) { x.forEach(function (y) { if (y instanceof RegExp) src.push(y.source); }); }); }); [ENV, BIZ, CV, W_GYM, W_DIET, W_BODY, REMIND, PET_STRONG].forEach(function (r) { src.push(r.source); }); } catch (e) {}
    src.join('|').replace(/[\uac00-\ud7a3]{2,4}/g, function (w) { KNOWN[w] = 1; return w; });
    return KNOWN;
  }
  var KL = null, KJ = null;
  function knownList() { if (!KL) KL = Object.keys(known()).filter(function (w) { return w.length >= 2 && DICT.indexOf(w) < 0; }); return KL; }
  function knownJ() { if (!KJ) KJ = knownList().map(jamo); return KJ; }
  function fix(t, keep) {
    var notes = [];
    if ((keep || []).some(function (n) { return n && t.indexOf(n) >= 0; })) {
      t = t.split(/(\s+)/).map(function (tok) {
        var m = /^([\uac00-\ud7a3])(\uc744|\uc774|\uac00|\ub3c4|\ub9cc|\uc740|\ub294|\uc880)?$/.exec(tok); if (!m) return tok;
        var w = oneFix(m[1]); if (!w) return tok; notes.push(m[1] + ' → ' + w); return w + (m[2] || '');
      }).join('');
    }
    var out = t.split(/(\s+)/).map(function (tok) {
      if (!/^[\uac00-\ud7a3]{2,4}$/.test(tok) || DICT.indexOf(tok) >= 0 || KEEP.indexOf(tok) >= 0 || known()[tok] || (keep || []).some(function (n) { return tok.indexOf(n) === 0; })) return tok;
      var j = jamo(tok), best = null, bn = 0;
      var WL = DICT.concat(knownList()), WJ = DJ.concat(knownJ());
      for (var i = 0; i < WJ.length; i++) { if (WL[i].length !== tok.length) continue; if (WJ[i][0] !== j[0]) continue;   /**/ var d = lev(j, WJ[i]); if (d <= 1) { if (!best || d < best.d) { best = { w: WL[i], d: d }; bn = 1; } else if (d === best.d && best.w !== WL[i]) bn++; } }
      if (best && bn === 1 && best.d === 1) { notes.push(tok + ' → ' + best.w); return best.w; }
      return tok;
    }).join('');
    out = stemFix(out, notes);
    return { t: out, notes: notes };
  }


  /**/
  var SINO = { 영: 0, 공: 0, 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 }, MID = { 십: 10, 백: 100, 천: 1000 }, BIG = { 만: 1e4, 억: 1e8 };
  function sinoVal(w) {
    var tot = 0, grp = 0, cur = -1, i, c;
    for (i = 0; i < w.length; i++) {
      c = w[i];
      if (/\d/.test(c)) { var m = /^\d+(?:\.\d+)?/.exec(w.slice(i)); cur = parseFloat(m[0]); i += m[0].length - 1; continue; }
      if (c in SINO) { cur = SINO[c]; continue; }
      if (c in MID) { grp += (cur < 0 ? 1 : cur) * MID[c]; cur = -1; continue; }
      if (c in BIG) { grp += cur < 0 ? 0 : cur; tot += (grp || 1) * BIG[c]; grp = 0; cur = -1; continue; }
      return null;
    }
    return tot + grp + (cur < 0 ? 0 : cur);
  }
  var NATIVE = [['열두', 12], ['열한', 11], ['스무', 20], ['다섯', 5], ['여섯', 6], ['일곱', 7], ['여덟', 8], ['아홉', 9], ['한', 1], ['두', 2], ['세', 3], ['네', 4], ['열', 10]];
  function normNum(t) {
    var s = String(t || '');
    /**/
    s = s.replace(/(^|[^\uac00-\ud7a3])([\d.]*[\uc601\uacf5\uc77c\uc774\uc0bc\uc0ac\uc624\uc721\uce60\ud314\uad6c\uc2ed\ubc31\ucc9c\ub9cc\uc5b5][\d\uc601\uacf5\uc77c\uc774\uc0bc\uc0ac\uc624\uc721\uce60\ud314\uad6c\uc2ed\ubc31\ucc9c\ub9cc\uc5b5]*)(?=\s?(\uc6d0|\ub9cc\s?\uc6d0|\uadf8\ub7a8|g\b|\ud0a4\ub85c|\ud0ac\ub85c|kg|km|\ubbf8\ub9ac|ml|\ubd84|\uc2dc\uac04|\uc138\ud2b8|\ud37c\uc13c\ud2b8|%|\uc0b4))/gi, function (all, pre, w, unit) {
      if (/^\d+$/.test(w)) return all;
      var hasK = /[\uc601\uacf5\uc77c\uc774\uc0bc\uc0ac\uc624\uc721\uce60\ud314\uad6c\uc2ed\ubc31\ucc9c\ub9cc\uc5b5]/.test(w);
      if (!hasK) return all;
      if (w.length < 2 && !/^[\ub9cc\ucc9c\ubc31\uc2ed]$/.test(w) && !/\uc6d0|\uc138\ud2b8|\uadf8\ub7a8|\ud0a4\ub85c|\ud0ac\ub85c/.test(unit)) return all;   /**/
      if (/^[\uc774\uc77c]$/.test(w) && /\ubd84|\uc2dc\uac04/.test(unit)) return all;
      var v = sinoVal(w.replace(/\s/g, '')); if (v == null || !isFinite(v)) return all;
      return pre + String(Math.round(v * 100) / 100);
    });
    /**/
    NATIVE.forEach(function (n) {
      s = s.replace(new RegExp('(^|[^가-힣])' + n[0] + '\\s?시(?=$|\\s|반|에|쯤|까지|부터|\\d)', 'g'), function (a, pre) { return pre + n[1] + '시'; });
      s = s.replace(new RegExp('(^|[^가-힣])' + n[0] + '\\s?(개|번|회|잔|그릇|세트|마리|봉지|캔|알|포)(?![가-힣]{2})', 'g'), function (a, pre, u) { return pre + n[1] + u; });
    });
    return s;
  }

  /**/
  function moneyM(t) {
    var m = /(\d+(?:\.\d+)?)\s*\uc5b5(?:\s*(\d+)\s*\ub9cc)?\s*\uc6d0?/.exec(t); if (m) return { v: Math.round(parseFloat(m[1]) * 1e8) + (m[2] ? parseInt(m[2], 10) * 1e4 : 0), raw: m[0] };
    m = /(\d+(?:\.\d+)?)\s*\ub9cc(?:\s*(\d+)\s*\ucc9c)?\s*\uc6d0?/.exec(t); if (m) return { v: Math.round(parseFloat(m[1]) * 10000) + (m[2] ? parseInt(m[2], 10) * 1000 : 0), raw: m[0] };
    m = /(\d+)\s*\ucc9c\s*\uc6d0?/.exec(t); if (m) return { v: parseInt(m[1], 10) * 1000, raw: m[0] };
    m = /(\d{1,3}(?:,\d{3})+|\d{3,})(?![\d,])\s*\uc6d0?(?!\s*(?:ml|g|kg|km|m\b|\ubd84|\ucd08|\ud68c|\uac1c|\uc138\ud2b8|\ubcf4|\uce7c\ub85c\ub9ac|kcal))/i.exec(t); if (m) return { v: parseInt(m[1].replace(/,/g, ''), 10), raw: m[0] };
    m = /(\d+)\s*\uc6d0/.exec(t); if (m) return { v: parseInt(m[1], 10), raw: m[0] };
    return { v: 0, raw: '' };
  }
  function strip(t, raw) { return (raw ? t.replace(raw, ' ') : t).replace(/\s+/g, ' ').trim(); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var WD = '일월화수목금토';
  function when(t) {
    var now = new Date(), d = new Date(now), dayHit = false, clock = false, rel = false, raw = [], m;
    if ((m = /(\d+)\s*(\ubd84|\uc2dc\uac04)\s*(\ub4a4|\ud6c4|\uc788\ub2e4\uac00)/.exec(t))) { d = new Date(now.getTime() + parseInt(m[1], 10) * (m[2] === '분' ? 60000 : 3600000)); rel = true; raw.push(m[0]); return { at: d, day: ymd(d), rel: true, future: true, raw: raw }; }
    if ((m = /(\uc624\ub298|\ub0b4\uc77c|\ubaa8\ub808|\uae00\ud53c)/.exec(t))) { d.setDate(d.getDate() + { 오늘: 0, 내일: 1, 모레: 2, 글피: 3 }[m[1]]); dayHit = m[1] !== '오늘'; raw.push(m[0]); }
    else if ((m = /(\d+)\s*\uc77c\s*(\ub4a4|\ud6c4)/.exec(t))) { d.setDate(d.getDate() + parseInt(m[1], 10)); dayHit = true; raw.push(m[0]); }
    else if ((m = /(\d{1,2})\s*\uc6d4\s*(\d{1,2})\s*\uc77c/.exec(t)) || (m = /(?:^|\s)(\d{1,2})\/(\d{1,2})(?:\s|$)/.exec(t))) { d = new Date(now.getFullYear(), parseInt(m[1], 10) - 1, parseInt(m[2], 10)); if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(d.getFullYear() + 1); dayHit = true; raw.push(m[0]); }
    else if ((m = /(\ub2e4\uc74c\s*\uc8fc|\ub2f4\uc8fc|\uc774\ubc88\s*\uc8fc)?\s*([\uc77c\uc6d4\ud654\uc218\ubaa9\uae08\ud1a0])\uc694\uc77c/.exec(t))) {
      var w = WD.indexOf(m[2]), add;
      if (m[1] && /\ub2e4\uc74c|\ub2f4/.test(m[1])) add = ((8 - now.getDay()) % 7 || 7) + (w + 6) % 7;   /**/
      else add = (w - now.getDay() + 7) % 7;
      d.setDate(d.getDate() + add); dayHit = add > 0; raw.push(m[0]);
    }
    var h = null, mi = 0;
    if ((m = /(\uc624\uc804|\uc624\ud6c4|\uc544\uce68|\ub0ae|\uc800\ub141|\ubc24|\uc0c8\ubcbd)?\s*(\d{1,2})\s*\uc2dc\s*(?:(\d{1,2})\s*\ubd84|(\ubc18))?/.exec(t))) { h = parseInt(m[2], 10); mi = m[3] ? parseInt(m[3], 10) : (m[4] ? 30 : 0); var ap = m[1] || ''; if (/\uc624\ud6c4|\uc800\ub141|\ubc24|\ub0ae/.test(ap) && h < 12) h += 12; if (/\uc0c8\ubcbd|\uc624\uc804|\uc544\uce68/.test(ap) && h === 12) h = 0; if (!ap && h >= 1 && h <= 6) h += 12; raw.push(m[0]); clock = true; }
    else if ((m = /(?:^|\s)(\d{1,2}):(\d{2})(?:\s|$)/.exec(t))) { h = parseInt(m[1], 10); mi = parseInt(m[2], 10); raw.push(m[0]); clock = true; }
    if (!dayHit && !clock) return null;
    if (clock) { if (h > 23 || mi > 59) return null; d.setHours(h, mi, 0, 0); if (!dayHit && d <= now) d.setDate(d.getDate() + 1); }
    else d.setHours(9, 0, 0, 0);
    return { at: d, day: ymd(d), clock: clock, dayHit: dayHit, future: d > now, raw: raw };
  }
  function whenLabel(w) { var d = w.at, now = new Date(), diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); var dl = diff === 0 ? '오늘' : diff === 1 ? '내일' : diff === 2 ? '모레' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + WD[d.getDay()] + ')'; return dl + (w.clock || w.rel ? ' ' + (d.getHours() < 12 ? '오전 ' : '오후 ') + ((d.getHours() % 12) || 12) + '시' + (d.getMinutes() ? ' ' + d.getMinutes() + '분' : '') : ''); }

  /**/
  function petNames() {
    var out = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (!/^pet\.v1\./.test(k)) continue; var s = JSON.parse(localStorage.getItem(k) || 'null'); if (!s) continue; (s.pets || []).concat(s.pet ? [s.pet] : []).forEach(function (p) { var n = p && String(p.name || '').trim(); if (n && n.length <= 12 && out.indexOf(n) < 0) out.push(n); }); } } catch (e) {}
    return out;
  }
  var KINDS = [['눈 비비기', /\ub208\s*(?:\uc744\s*)?(?:\ube44\ube44|\ube44\ube54|\ube44\ubcbc)/], ['귀 털기', /\uadc0\s*(?:\ub97c\s*)?\ud138|\uadc0\ud138/], ['긁기', /\uae01/], ['핥기', /\ud565/], ['깨물기', /\uae68\ubb3c|\uae68\ubb3e|\ubb3c\uc5b4\s*\ub72f/], ['문지르기', /\ubb38\uc9c0\ub974|\ubb38\uc9c0\ub984|\ubb38\uc9c8|\ubb38\ub300|\ube44\ube44|\ube44\ube54|\ube44\ubcbc|\ube44\ubcd0/], ['구토', /\uad6c\ud1a0|\ud1a0\ud588|\ud1a0\ud568|\ud1a0\ub97c|\uac8c\uc6e0|\uac8c\uc6cc/], ['재채기·기침', /\uc7ac\ucc44\uae30|\uae30\uce68|\ucf01\ucf01/]];
  var PARTS = [['얼굴·눈', /\uc5bc\uad74|\ub208\uac00|\ub208(?!\s*(?:\uc744\s*)?\ube44)|\ucf54|\ubcfc/], ['귀', /\uadc0(?!\s*(?:\ub97c\s*)?\ud138|\ud138)/], ['입·턱', /\uc785|\ud131|\uc8fc\ub465\uc774/], ['목', /\ubaa9(?!\uc695)/], ['가슴·배', /\uac00\uc2b4|\ubc30(?!\ubcc0|\ub1e8|\ub2ec|\uc1a1|\uae09)/], ['옆구리', /\uc606\uad6c\ub9ac/], ['등', /\ub4f1(?!\uc0b0|\ub85d)/], ['앞발', /\uc55e\ubc1c|\uc55e\ub2e4\ub9ac/], ['뒷발', /\ub4b7\ubc1c|\ub4b7\ub2e4\ub9ac/], ['겨드랑이', /\uaca8\ub4dc\ub791/], ['사타구니', /\uc0ac\ud0c0\uad6c\ub2c8/], ['생식기', /\uc0dd\uc2dd\uae30/], ['엉덩이', /\uc5c9\ub369\uc774|\ub625\uaf2c|\ud56d\ubb38/], ['꼬리 뿌리', /\uaf2c\ub9ac/]];
  var PET_STRONG = /\uac15\uc544\uc9c0|\uace0\uc591\uc774|\ubc18\ub824|\uba4d\uba4d|\ub315\ub315|\ub0e5\uc774|\uc0b0\ucc45|\uc0ac\ub8cc|\uac04\uc2dd|\uce04\ub974|\ub3d9\ubb3c\ubcd1\uc6d0|\uc811\uc885|\ubc31\uc2e0|\uc608\ubc29\uc8fc\uc0ac|\ub300\ubcc0|\uc18c\ubcc0|\ubc30\ubcc0|\uc624\uc90c|\uc751\uac00|\uc26c\uc57c|\uadf8\ub8e8\ubc0d|\ube57\uc9c8|\ubc1c\ud1b1|\uad6c\ucda9|\uc0ac\uc0c1\ucda9|\uc560\uacac|\ud3ab/;
  var PET_ACTS = [
    ['walk-start', /\uc0b0\ucc45.*(\uc2dc\uc791|\ucd9c\ubc1c|\ub098\uac00|\ub098\uac10|\uac00\uc790|\uac11\ub2c8\ub2e4|start)|\uc0b0\ucc45\s*$/, '산책 타이머 시작'],
    ['walk', /\uc0b0\ucc45/, '산책 기록 화면'],
    ['water', /(^|\s)\ubb3c(\s|$|\d|\uc744|\ub9cc|\uc880|\ub9c8\uc2ec|\ub9c8\uc168)|\uc74c\uc218/, '물 기록'],
    ['meds', /\uc57d(?!\uad6d|\uc18d|\uac04)|\uad6c\ucda9|\uc0ac\uc0c1\ucda9|\ud22c\uc57d|\uc601\uc591\uc81c/, '약 기록'],
    ['food', /\uc0ac\ub8cc|\uac04\uc2dd|\uce04\ub974|\ubc25|\uae09\uc5ec|\uba39(\uc5c8|\uc74c|\uc784|\uc5ec|\uc774)|\uce94|\uc0ac\uacfc|\ubc14\ub098\ub098|\uace0\uad6c\ub9c8|\ub2f9\uadfc|\ub2ed\uac00\uc2b4\uc0b4|\ubd81\uc5b4|\uc5f0\uc5b4|\uacc4\ub780|\ub2ec\uac40|\ud669\ud0dc|\uc624\uc774|\uc218\ubc15|\ube14\ub8e8\ubca0\ub9ac|\ube0c\ub85c\ucf5c\ub9ac|\uce58\uc988|\uc6b0\uc720|\ub3d9\uacb0\uac74\uc870|\uc838\ud0a4|\uc721\ud3ec|\d\s*(g|\uadf8\ub7a8)\b/i, '밥·간식 기록'],
    ['weight', /\uccb4\uc911|\ubab8\ubb34\uac8c|\d\s*(kg|\ud0ac\ub85c)/i, '몸무게 기록'],
    ['poop', /\ub300\ubcc0|\ub625|\uc751\uac00|\ubc30\ubcc0|\uc124\uc0ac|\ubcc0\ube44|\ubb34\ub978\s*\ubcc0|\ubb3d\uc740\s*\ubcc0/, '대변 기록'],
    ['pee', /\uc18c\ubcc0|\uc624\uc90c|\uc26c\ud588|\uc26c\uc57c/, '소변 기록'],
    ['vax', /\uc811\uc885|\ubc31\uc2e0|\uc608\ubc29\uc8fc\uc0ac/, '접종 기록'],
    ['groom', /\ubaa9\uc695|\uc591\uce58|\ube57\uc9c8|\ubc1c\ud1b1|\uadf8\ub8e8\ubc0d|\uadc0\s*\uccad\uc18c|\ud138\s*\uae4e|\ud138\s*\ubc00/, '그루밍 기록'],
    ['visit', /\ub3d9\ubb3c\ubcd1\uc6d0|\ubcd1\uc6d0|\uc9c4\ub8cc|\uac80\uc9c4|\uc218\uc220|\uc785\uc6d0/, '병원 기록'],
    ['outing', /\ubbf8\uc6a9\uc2e4|\uc560\uacac\s*\ubbf8\uc6a9|\ubbf8\uc6a9|\ub180\uc774\ud130|\ud638\ud154|\uc720\uce58\uc6d0|\uc560\uacac\s*\uce74\ud398/, '외부 활동 기록']
  ];
  var W_PART = /(\uac00\uc2b4|\ub4f1|\uc5b4\uae68|\ud314|\uc774\ub450|\uc0bc\ub450|\ubcf5\uadfc|\ud558\uccb4|\ub2e4\ub9ac|\ucf54\uc5b4)\s*(?:\uc6b4\ub3d9|\ub8e8\ud2f4|\ub370\uc774|\ub0a0)?/;
  var W_SPORT = [[/\uace8\ud504|\ub77c\uc6b4\ub529|\uc2a4\ud06c\ub9b0\s*\uace8\ud504/, 'golf', '골프'], [/\uc57c\uad6c|\ubc30\ud305/, 'baseball', '야구'], [/\ucd95\uad6c|\ud48b\uc0b4/, 'soccer', '축구'], [/\ud14c\ub2c8\uc2a4/, 'tennis', '테니스'], [/\ub7ec\ub2dd|\ub2ec\ub9ac\uae30|\uc870\uae45|\ub9c8\ub77c\ud1a4|\d+\s*km/i, 'running', '러닝'], [/\uc694\uac00|\ud544\ub77c\ud14c\uc2a4|\uc218\uc601|\ub4f1\uc0b0|\uc790\uc804\uac70|\ubc30\ub4dc\ubbfc\ud134|\ud0c1\uad6c|\ud074\ub77c\uc774\ubc0d|\uc904\ub118\uae30|\uac77\uae30/, 'etc', 'Workouts']];
  var W_GYM = /\uc6b4\ub3d9|\ud5ec\uc2a4|\uc6e8\uc774\ud2b8|\uc2a4\ucffc\ud2b8|\ubca4\uce58|\ub370\ub4dc|\ub7f0\uc9c0|\ud480\uc5c5|\ud131\uac78\uc774|\ud478\uc2dc\uc5c5|\ud314\uad7d\ud600|PT|\ub8e8\ud2f4/i;
  var W_DIET = /\uc2dd\ub2e8|\ub2e8\ubc31\uc9c8|\uce7c\ub85c\ub9ac|kcal|\ub2ed\uac00\uc2b4\uc0b4|\ud504\ub85c\ud2f4|\ud0c4\uc218\ud654\ubb3c/i;
  var W_BODY = /\uccb4\uc9c0\ubc29|\uace8\uaca9\uadfc|\uadfc\uc721\ub7c9|\ud5c8\ub9ac\s*\ub458\ub808|\uccb4\uc131\ubd84/;
  var ENV = /\ucd95\uc758\uae08|\ubd80\uc758\uae08|\uc870\uc758\uae08|\uacb0\ud63c\uc2dd|\uc7a5\ub840|\uc870\ubb38|\ub3cc\uc794\uce58|\uacbd\uc870\uc0ac|\uccad\ucca9\uc7a5|\ubd80\uc870/;
  var BIZ = /\ub9e4\ucd9c|\ud310\ub9e4|\ud314\uc558|\ud314\ub9bc|\uc190\ub2d8|\uac00\uac8c|\ub9e4\uc785|\uc6d0\uac00|\uc7ac\ub8cc\ube44|\uc7ac\uace0|\uc785\uace0|\ucd9c\uace0|\uc601\uc5c5|\uc678\uc0c1|\ubbf8\uc218\uae08|\uac70\ub798\ucc98|\uc0ac\uc5c5/;
  var CV = /\uacbd\ub825|\uc774\ub825\uc11c|\uc790\uaca9\uc99d|\ud3ec\ud2b8\ud3f4\ub9ac\uc624|\uc218\uc0c1|\uc785\uc0ac|\ud1f4\uc0ac/;
  var NEG = /(\uc548|\ubabb)\s*(\ud588|\ud568|\ud558\uace0|\uac14|\uac10|\ub098\uac10|\ub098\uac14|\uba39|\uc92c|\uc90c|\uc500|\uc37c|\uc0c0)|\uc54a\uc558|\ud558\uc9c0\s*\uc54a|\uac74\ub108\ub700|\ube7c\uba39|\uac78\ub800|\uac70\ub984|\uc26c\uc5c8|\ubabb\s*\ud568|\uc548\s*\ud568/;
  var REMIND = /\uc54c\ub9bc|\uc54c\ub824|\uc608\uc57d|\uc57d\uc18d|\uc77c\uc815|\ubbf8\ud305|\ud68c\uc758|\uae4c\uc9c0|\ucc59\uae30|\uc78a\uc9c0/;
  var INC = [['salary', /\uc6d4\uae09|\uae09\uc5ec/], ['allowance', /\uc6a9\ub3c8/], ['finance', /\uc774\uc790|\ubc30\ub2f9/], ['side', /\ubd80\uc218\uc785|\uc54c\ubc14|\uc785\uae08|\ubc1b\uc74c|\ub4e4\uc5b4\uc634/]];
  var CAT = [['pet', /\ub3d9\ubb3c\ubcd1\uc6d0|\uc560\uacac|\ubc18\ub824|\uc0ac\ub8cc|\ud3ab\s*(\uc6a9\ud488|\uc0f5)|\uac15\uc544\uc9c0\s*(\uc637|\uac04\uc2dd|\ubbf8\uc6a9)|\uace0\uc591\uc774\s*(\ubaa8\ub798|\uac04\uc2dd)/], ['cafe', /\ucee4\ud53c|\uce74\ud398|\ub77c\ub5bc|\uc544\uba54\ub9ac\uce74\ub178|\ube75|\ub514\uc800\ud2b8|\uac04\uc2dd|\uc74c\ub8cc|\ucf00\uc774\ud06c|\uc544\uc774\uc2a4\ud06c\ub9bc/], ['food', /\uc810\uc2ec|\uc800\ub141|\uc544\uce68|\uc2dd\uc0ac|\ubc25|\ubc30\ub2ec|\ub9c8\ud2b8|\uc7a5\ubcf4\uae30|\uc678\uc2dd|\uce58\ud0a8|\ud53c\uc790|\ud3b8\uc758\uc810|\ubd84\uc2dd|\uae40\ubc25|\ub77c\uba74|\ub3c4\uc2dc\ub77d|\uc2dd\ub2f9|\ud68c\uc2dd|\uc220|\ub9e5\uc8fc|\ubc18\ucc2c|\uacfc\uc77c|\uace0\uae30|\uc2dd\ube44/], ['transport', /\ud0dd\uc2dc|\ubc84\uc2a4|\uc9c0\ud558\ucca0|\uae30\ucc28|\uc8fc\uc720|\uc8fc\ucc28|\uad50\ud1b5|\ud1a8\uac8c\uc774\ud2b8|\uae30\ub984|\uace0\uc18d\ub3c4\ub85c|\ub300\ub9ac\s*\uc6b4\uc804|\ud0a5\ubcf4\ub4dc/], ['health', /\ubcd1\uc6d0|\uc57d\uad6d|\uc57d\uac12|\uce58\uacfc|\ud55c\uc758\uc6d0|\uc9c4\ub8cc|\uac80\uc9c4|\uc548\uacfc|\ud53c\ubd80\uacfc|\uc601\uc591\uc81c/],
    ['leisure', /\uc601\ud654|\uacf5\uc5f0|\uc5ec\ud589|\uac8c\uc784|\uc219\uc18c|\ud638\ud154|\ub178\ub798\ubc29|\uc804\uc2dc|\ucea0\ud551|\uad6c\ub3c5|\ud5ec\uc2a4\uc7a5|\uc6b4\ub3d9\s*\ub4f1\ub85d|PT\s*\ub4f1\ub85d/i], ['beauty', /\uc637|\ubbf8\uc6a9|\ud654\uc7a5\ud488|\ud5e4\uc5b4|\ub124\uc77c|\uc2e0\ubc1c|\uac00\ubc29/], ['housing', /\uad00\ub9ac\ube44|\uc6d4\uc138|\uc804\uae30|\uac00\uc2a4|\uc218\ub3c4|\ud1b5\uc2e0|\ud734\ub300\ud3f0|\ud578\ub4dc\ud3f0|\uc778\ud130\ub137|\uc694\uae08|\ubcf4\ud5d8\ub8cc/], ['living', /\uc0dd\ud65c|\ud734\uc9c0|\uc138\uc81c|\uc0dd\ud544\ud488|\uc138\ud0c1|\uc218\ub9ac|\uccad\uc18c/], ['education', /\ud559\uc6d0|\uac15\uc758|\ucc45|\uad50\uc7ac|\uc218\uac15/], ['event', /\ucd95\uc758|\ubd80\uc758|\uc870\uc758|\uc120\ubb3c/]];
  var SVC_KO = { undo: '방금 기록', cal: '캘린더', diary: '다이어리', nav: '화면', asset: 'Budget', pet: 'Pets', cv: 'Résumé', workout: 'Workouts', envelope: 'Life events', business: '사업', memo: '메모지' };

  function hhmm(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function calCand(W, title, raw, notes, conf) {
    var tm = W.clock || W.rel ? hhmm(W.at) : null;
    return { svc: 'cal', act: 'event', day: W.day, at_time: tm, title: String(title).slice(0, 80), conf: conf, t: raw, fixed: notes, label: whenLabel(W) + (tm ? '' : ' (하루 종일)') + ' · 「' + String(title).slice(0, 20) + '」 일정' };
  }
  /**/
  /**/
  function pastDay(t) {
    var now = new Date(), d = new Date(now.getFullYear(), now.getMonth(), now.getDate()), m;
    if ((m = /(\uadf8\uc800\uaed8|\uadf8\uc81c)/.exec(t))) { d.setDate(d.getDate() - 2); return { day: ymd(d), raw: m[0], n: 2 }; }
    if ((m = /\uc5b4\uc81c/.exec(t))) { d.setDate(d.getDate() - 1); return { day: ymd(d), raw: m[0], n: 1 }; }
    if ((m = /(\d+)\s*\uc77c\s*\uc804/.exec(t))) { var n = Math.min(365, +m[1]); d.setDate(d.getDate() - n); return { day: ymd(d), raw: m[0], n: n }; }
    if ((m = /\uc9c0\ub09c\s*\uc8fc?\s*([\uc77c\uc6d4\ud654\uc218\ubaa9\uae08\ud1a0])\uc694\uc77c/.exec(t))) { var w = WD.indexOf(m[1]), back = (now.getDay() - w + 7) % 7 || 7; if (/\uc9c0\ub09c\s*\uc8fc/.test(m[0])) back = back < 7 ? back + (back <= now.getDay() ? 7 : 0) : back; d.setDate(d.getDate() - back); return { day: ymd(d), raw: m[0], n: back }; }
    return null;
  }
  function dayLabel(p) { return p.n === 1 ? '어제' : p.n === 2 ? '그제' : (+p.day.slice(5, 7)) + '월 ' + (+p.day.slice(8, 10)) + '일'; }
  /**/
  function recur(t) {
    var m;
    if (/\ub9e4\uc77c|\ub0a0\ub9c8\ub2e4/.test(t)) return { rp: 'd', n: 14, label: '매일 · 2주 동안' };
    if ((m = /(\ub9e4\uc8fc|\uc8fc\ub9c8\ub2e4)\s*([\uc77c\uc6d4\ud654\uc218\ubaa9\uae08\ud1a0])?/.exec(t))) return { rp: 'w', n: 12, dow: m[2] ? WD.indexOf(m[2]) : null, label: '매주' + (m[2] ? ' ' + m[2] + '요일' : '') + ' · 12번' };
    if ((m = /(\ub9e4\ub2ec|\ub9e4\uc6d4|\ub2ec\ub9c8\ub2e4)\s*(\d{1,2})?\s*\uc77c?/.exec(t))) return { rp: 'm', n: 12, dom: m[2] ? +m[2] : null, label: '매달' + (m[2] ? ' ' + m[2] + '일' : '') + ' · 12번' };
    if (/\ub9e4\ub144|\ud574\ub9c8\ub2e4/.test(t)) return { rp: 'y', n: 5, label: '매년 · 5번' };
    return null;
  }
  function recurStart(R) {
    var now = new Date(), d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (R.rp === 'w' && R.dow !== null) d.setDate(d.getDate() + ((R.dow - d.getDay() + 7) % 7));
    if (R.rp === 'm' && R.dom) { var x = new Date(d.getFullYear(), d.getMonth(), Math.min(R.dom, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); if (x < d) x = new Date(d.getFullYear(), d.getMonth() + 1, Math.min(R.dom, new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate())); d = x; }
    return d;
  }
  var VAX = [[/\uc885\ud569|DHPP|\ub514\uc5d0\uc774\uce58|5\uc885|6\uc885/i, 'dhpp'], [/\uad11\uacac\ubcd1/, 'rabies'], [/\ucf04\ub12c|\uae30\uad00\uc9c0/, 'kennel'], [/\ub819\ud1a0/, 'lepto'], [/\ucf54\ub85c\ub098/, 'corona'], [/\uc778\ud50c\ub8e8\uc5d4\uc790|\ub3c5\uac10/, 'flu'], [/\uc2ec\uc7a5\s*\uc0ac\uc0c1\ucda9|\uc0ac\uc0c1\ucda9/, 'heartworm']];
  var GYM_EX = /\ubca4\uce58|\uc2a4\ucffc\ud2b8|\ub370\ub4dc|\ub7ab\s*\ud480|\ud480\s*\uc5c5|\ud131\uac78\uc774|\uc204\ub354|\ub808\uadf8|\ub7f0\uc9c0|\uceec|\ud504\ub808\uc2a4|\ub85c\uc6b0|\ub525\uc2a4|\ud50c\ub7ad\ud06c|\ud478\uc2dc\s*\uc5c5|\ud314\uad7d\ud600|\ud06c\ub7f0\uce58|\uc2ef\s*\uc5c5|\uc717\ubab8|\ud799\s*\uc4f0\ub7ec\uc2a4\ud2b8|\uba38\uc2e0|\ub364\ubca8|\ubc14\ubca8|\ucf00\ud2c0\ubca8/i;
  var UNDO = /^(\ubc29\uae08|\uc544\uae4c|\ub9c8\uc9c0\ub9c9|\uc9c1\uc804)\s*(\uc801\uc740|\ub0a8\uae34|\uae30\ub85d\ud55c|\ud55c)?\s*(\uae30\ub85d|\uac70|\uac83|\uba54\ubaa8\uc9c0?|\uc77c\uc815)?\s*(\uc744|\ub97c|\uc740|\ub294)?\s*(\uc9c0\uc6cc|\uc9c0\uc6b0\uae30|\uc0ad\uc81c|\ucde8\uc18c|\ub418\ub3cc\ub824|\uc5c6\uc560|\ube7c)/;
  var EDIT = /^(\ubc29\uae08|\uc544\uae4c|\ub9c8\uc9c0\ub9c9|\uc9c1\uc804)\s*(\uc801\uc740|\ub0a8\uae34|\uae30\ub85d\ud55c|\ud55c)?\s*(\uae30\ub85d|\uac70|\uac83|\uba54\ubaa8\uc9c0?|\uc77c\uc815)?\s*(\uc744|\ub97c|\uc740|\ub294)?\s*(\uace0\uccd0|\uc218\uc815|\ubc14\uafd4|\ubc14\uafb8\uae30|\uace0\uce58\uae30)/;
  function lastRec() { try { var o = JSON.parse(ls('ds.qa.last') || 'null'); return o && Date.now() - (+o.at || 0) < 864e5 ? o : null; } catch (e) { return null; } }
  function cardSms(t) {
    var out = [], re = /([\uac00-\ud7a3A-Za-z]{1,10})\s*\d{0,4}\s*\uc2b9\uc778(?!\s*\ucde8\uc18c)[^\d]{0,20}?(\d{1,3}(?:,\d{3})+|\d{3,})\s*\uc6d0\s*(\uc77c\uc2dc\ubd88|\d{1,2}\s*\uac1c\uc6d4)?\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*(?:\d{1,2}:\d{2})?\s*(.+?)(?=\s*\ub204\uc801|\s*$|\n|\s+[\uac00-\ud7a3A-Za-z]{1,10}\s*\d{0,4}\s*\uc2b9\uc778)/g, m, now = new Date();
    t = String(t || '').replace(/\[Web\ubc1c\uc2e0\]/g, ' ');
    while ((m = re.exec(t))) {
      var amt = +m[2].replace(/,/g, ''), mo = +m[4], d = +m[5]; if (!amt || mo < 1 || mo > 12 || d < 1 || d > 31) continue;
      var y = now.getFullYear(); if (mo > now.getMonth() + 1) y--;
      var shop = m[6].replace(/^(\uc8fc\uc2dd\ud68c\uc0ac|\(\uc8fc\)|㈜)\s*/, '').replace(/\s*(\uc8fc\uc2dd\ud68c\uc0ac|\(\uc8fc\)|㈜)$/, '').trim().slice(0, 30) || '카드 결제';
      var inst = m[3] && m[3] !== '일시불' ? (+m[3].replace(/\D/g, '')) + '개월' : '';
      out.push({ amt: amt, inst: inst, shop: shop, md: mo + '/' + d, date: y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d });
    }
    return out;
  }
  function classify(raw, o) {
    var names = (o && o.fresh) ? [] : petNames(),  /**/ f = fix(normNum(String(raw || '').trim()), names), t = f.t, mm = moneyM(t), amt = mm.v, W = when(t), out = [];
    /**/
    if (UNDO.test(t) || EDIT.test(t)) {
      var L0 = lastRec(), ed = EDIT.test(t) && !UNDO.test(t);
      var u = { svc: 'undo', act: ed ? 'edit' : 'undo', last: L0, conf: 2, t: raw, fixed: f.notes, label: L0 ? (ed ? '방금 기록 고치러 가기 — ' : '방금 기록 지우기 — ') + L0.label : '최근 하루 안에 이 화면에서 남긴 기록이 없습니다' };
      return { top: u, list: [u], ambiguous: false, fixed: f.notes };
    }
    /**/
    var CS = cardSms(String(raw || ''));
    if (CS.length) {
      var cl = CS.map(function (c) {
        var cat = ((CAT.filter(function (x) { return x[1].test(c.shop); })[0]) || ['etc'])[0];
        return { svc: 'asset', act: 'expense', amt: c.amt, cat: cat, memo: (c.shop + (c.inst ? ' · ' + c.inst + ' 할부' : '') + ' · 카드').slice(0, 60), date: c.date, conf: CS.length === 1 ? 2 : 1, t: raw, fixed: [],
          label: '지출 ' + c.amt.toLocaleString('ko-KR') + '원 · ' + c.md + ' ' + c.shop + (c.inst ? ' (' + c.inst + ' 할부)' : '') + ' — 카드 문자에서 읽음' };
      });
      return { top: cl[0], list: cl, ambiguous: cl.length > 1, fixed: [] };
    }
    var P = pastDay(t); if (P) W = null;
    var R = recur(t);

    var pet = names.filter(function (n) { return t.indexOf(n) >= 0; })[0] || '';
    var body = pet ? t.replace(pet, ' ') : t;
    function add(o) { o.t = raw; o.fixed = f.notes; out.push(o); }
    /**/
    var kind = KINDS.filter(function (k) { return k[1].test(body); })[0];
    var petCtx = !!pet || PET_STRONG.test(body) || !!kind;
    if (kind) {
      var parts = /^(\uae01\uae30|\ud565\uae30|\uae68\ubb3c\uae30|\ubb38\uc9c0\ub974\uae30)$/.test(kind[0]) ? PARTS.filter(function (p) { return p[1].test(body); }).map(function (p) { return p[0]; }) : [];
      var lv = /\uc2ec\ud558\uac8c|\uc2ec\ud568|\uc2ec\ud574|\ub9ce\uc774|\uacc4\uc18d|\uc790\uc8fc|\ud53c\s*\ub0a0/.test(body) ? '심함' : /\uc0b4\uc9dd|\uc870\uae08|\uc57d\uac04|\uac00\ubccd|\uac00\ub054/.test(body) ? '가벼움' : '';
      var ago = /(\d+)\s*\ubd84\s*\uc804/.exec(body), agoH = /(\d+)\s*\uc2dc\uac04\s*\uc804/.exec(body), mins = ago ? +ago[1] : agoH ? +agoH[1] * 60 : (/\uc544\uae4c/.test(body) ? 30 : 0);
      add({ svc: 'pet', act: 'behavior', pet: pet, kind: kind[0], parts: parts, level: lv, mins: mins, conf: (pet || names.length <= 1 || PET_STRONG.test(body)) ? 2 : 1,
        label: (pet ? pet + ' · ' : '') + '행동 기록 — ' + kind[0] + (parts.length ? ' · ' + parts.join(', ') : '') + (lv ? ' · ' + lv : '') + (mins ? ' · ' + (mins >= 60 && mins % 60 === 0 ? mins / 60 + '시간' : mins + '분') + ' 전' : '') });
    }
    /**/
    var NAV = [[/\uac00\uacc4\ubd80|\uc790\uc0b0/, '/asset/', 'Budget'], [/\ubc18\ub824\ub3d9\ubb3c|\ud3ab/, '/pet/', 'Pets'], [/Résumé/, '/cv/', 'Résumé'], [/Workouts/, '/workout/', 'Workouts'], [/Life events/, '/envelope/', 'Life events'], [/\uc0ac\uc5c5|\ub9e4\ucd9c\s*\uc7a5\ubd80|\uc190\uc775/, '/business/', '사업'],
      [/\ub2e4\uc774\uc5b4\ub9ac|\uc77c\uae30\uc7a5/, '/diary/', '다이어리'], [/\uba54\ubaa8\uc9c0|\uba54\ubaa8\ud310|\ud3ec\uc2a4\ud2b8\uc787/, '/diary/?tab=memo', '메모판'], [/\uacf5\ubc29/, '/workshop/', '내 공방'], [/Community/, '/community/', 'Community'], [/\uc54c\ub9bc\s*\uc124\uc815/, '/account.html#notif', 'Notification settings'], [/\ud50c\ub79c|\uad6c\ub3c5|\uc694\uae08/, '/account.html#plans', '플랜'], [/\ub0b4\s*\uacc4\uc815|\uc124\uc815/, '/account.html', 'Account']];
    if (/(\uc5f4\uae30|\uc5f4\uc5b4|\uc5f4\uc5b4\s*\uc918|\uac00\uae30|\uac00\uc790|\ubcf4\uae30|\ubcf4\uc5ec\s*\uc918|\ub4e4\uc5b4\uac00|\ucf1c\s*\uc918|\uc774\ub3d9)\s*$/.test(t) && t.replace(/(\uc5f4\uae30|\uc5f4\uc5b4|\uc5f4\uc5b4\s*\uc918|\uac00\uae30|\uac00\uc790|\ubcf4\uae30|\ubcf4\uc5ec\s*\uc918|\ub4e4\uc5b4\uac00|\ucf1c\s*\uc918|\uc774\ub3d9)\s*$/, '').trim().length <= 12) {
      var nv = NAV.filter(function (x) { return x[0].test(t); })[0];
      if (nv) return { top: { svc: 'nav', href: nv[1], conf: 2, t: raw, label: nv[2] + ' 화면 열기', fixed: f.notes }, list: [], ambiguous: false, fixed: f.notes };
    }
    /**/
    if (/\uc77c\uae30|\ub2e4\uc774\uc5b4\ub9ac|\uc624\ub298\s*\ud558\ub8e8|\uc624\ub298\s*\uae30\ubd84|\uae30\ubd84\s*(\uc88b|\ub098\uc058|\ucd5c\uace0|\ubcc4\ub85c|\uadf8\uc800|\uc6b0\uc6b8|\ud798\ub4e4)/.test(t)) {
      var md = /\uc544\uc8fc\s*\uc88b|\ucd5c\uace0|\ud589\ubcf5|\uc2e0\ub098/.test(t) ? 5 : /\uc88b|\uc990\uac70|\uae30\ubee4|\ubfcc\ub4ef/.test(t) ? 4 : /\ud798\ub4e4|\uc6b0\uc6b8|\uc2ac\ud504|\ucd5c\uc545/.test(t) ? 1 : /\uc9c0\uce68|\ud53c\uace4|\uc9c0\ucce4|\ubcc4\ub85c/.test(t) ? 2 : /\ubcf4\ud1b5|\uadf8\uc800/.test(t) ? 3 : 0;
      add({ svc: 'diary', act: 'line', line: t.replace(/^(\uc77c\uae30|\ub2e4\uc774\uc5b4\ub9ac)\s*[:：]?\s*/, ''), mood: md, conf: 2, label: '다이어리 · 오늘의 한 장' + (md ? '(기분 ' + ['', '힘듦', '지침', '보통', '좋음', '아주 좋음'][md] + ')' : '') });
    }
    /**/
    if (/\uc790\uc0b0\s*(\ub4f1\ub85d|\ucd94\uac00)|\ubb3c\uac74\s*(\ub4f1\ub85d|\ucd94\uac00)/.test(t)) add({ svc: 'asset', act: 'item', conf: 2, label: '가계부 · 물건(자산) 등록' });
    /**/
    var who = '';
    if (ENV.test(t)) { var wt = strip(t, mm.raw); if (P) wt = wt.replace(P.raw, ' '); wt = wt.replace(/\ucd95\uc758\uae08|\ubd80\uc758\uae08|\uc870\uc758\uae08|\uacb0\ud63c\uc2dd|\uc7a5\ub840\uc2dd?|\uc870\ubb38|\ub3cc\uc794\uce58|\uacbd\uc870\uc0ac|\uccad\ucca9\uc7a5|\ubd80\uc870|\ubcf4\ub0c4|\ubcf4\ub0c8\uc74c|\ubcf4\ub0c8\ub2e4|\ub0c8\uc74c|\ub0c8\ub2e4|\uc92c\uc74c|\uc92c\ub2e4|\ubc1b\uc558\uc74c|\ubc1b\uc558\ub2e4|\ubc1b\uc74c|\ubc1b\uc740|\ubcf4\ub0b8|\uc5d0\uac8c|\ud55c\ud14c|\ub2d8|\uc528|\d+|\ub9cc\uc6d0|\uc6d0/g, ' ').replace(/\s+/g, ' ').trim(); if (/^[\uac00-\ud7a3○△]{2,4}$/.test(wt)) who = wt; }
    if (ENV.test(t)) add({ svc: 'envelope', act: /\ubc1b\uc558|\ubc1b\uc740|\ubc1b\uc74c|\ub4e4\uc5b4\uc628/.test(t) ? 'recin' : 'recout', amt: amt, who: who, conf: 2, label: (/\ubc1b\uc558|\ubc1b\uc740|\ubc1b\uc74c|\ub4e4\uc5b4\uc628/.test(t) ? '받은' : '보낸') + ' 경조사비' + (who ? ' · ' + who : '') + (amt ? ' ' + amt.toLocaleString('ko-KR') + '원' : '') + (who ? '' : ' — 이름은 직접 적습니다') });
    /**/
    if (BIZ.test(t)) {
      var bk = /\uc7ac\uace0|\uc785\uace0|\ucd9c\uace0/.test(t) ? 'inv' : /\uc678\uc0c1|\ubbf8\uc218|\ubc1b\uc744\s*\ub3c8|\uc904\s*\ub3c8|\ubbf8\uc9c0\uae09/.test(t) ? 'ar' : /\uc6d0\uac00|\uc7ac\ub8cc|\ub9e4\uc785/.test(t) ? 'cogs' : /\ube44\uc6a9|\uc9c0\ucd9c|\uc784\ub300\ub8cc|\uc778\uac74\ube44|\uc6d4\uc138|\uacf5\uacfc\uae08/.test(t) ? 'expense' : /\ub9e4\ucd9c|\ud310\ub9e4|\ud314\uc558|\ud314\ub9bc|\uc190\ub2d8/.test(t) ? 'revenue' : '';
      var bkKo = { revenue: 'Sales', cogs: '원가', expense: '비용', inv: '재고', ar: '받을 돈·줄 돈' }[bk] || '사업 기록';
      add({ svc: 'business', act: bk || 'entry', amt: amt, memo: strip(t, mm.raw).replace(/\ub9e4\ucd9c|\ud310\ub9e4|\ube44\uc6a9|\uc9c0\ucd9c|\uc6d0\uac00|\ub9e4\uc785/g, '').trim().slice(0, 200), auto: !!(amt && /^(revenue|cogs|expense)$/.test(bk)),
        conf: bk ? 2 : 1, label: bkKo + (amt ? ' ' + amt.toLocaleString('ko-KR') + '원' : '') + (amt && /^(revenue|cogs|expense)$/.test(bk) ? ' — 바로 저장합니다' : '') });
    }
    /**/
    if (!kind) {
      var pa = PET_ACTS.filter(function (x) { return x[1].test(body); })[0];
      if (pa && (petCtx || pa[0] === 'walk-start' || pa[0] === 'walk')) {
        var num = /(\d+(?:\.\d+)?)\s*(g|\uadf8\ub7a8|ml|\uac1c|\uc2a4\ud47c|\ucea1\uc290|\ucef5|kg|\ud0ac\ub85c)?(?!\s*\uc6d0|\d)/i.exec(body.replace(mm.raw || '\u0000', ' '));
        var vk = pa[0] === 'vax' ? (VAX.filter(function (v) { return v[0].test(body); })[0] || [])[1] || '' : '';
        add({ svc: 'pet', act: pa[0], pet: pet, num: num ? num[1] : '', unit: num ? (num[2] || '') : '', vax: vk, conf: (petCtx || /^walk/.test(pa[0])) ? 2 : 1, label: (pet ? pet + ' · ' : '') + pa[2] + (num && /water|food|weight/.test(pa[0]) ? ' ' + num[1] + (num[2] || (pa[0] === 'water' ? 'ml' : pa[0] === 'weight' ? 'kg' : 'g')) : '') });
      } else if (pa) add({ svc: 'pet', act: pa[0], pet: '', conf: 1, label: '반려동물 · ' + pa[2] });
      else if (pet) add({ svc: 'pet', act: 'menu', pet: pet, conf: 1, label: pet + ' · 기록 종류 고르기' });
    }
    /**/
    var start = /\uc2dc\uc791|start|\u3131\u3131|\uace0\uace0|\ud558\ub7ec|\uac11\ub2c8\ub2e4|\uac04\ub2e4/.test(t);
    var wp = W_PART.exec(body), sp = W_SPORT.filter(function (x) { return x[0].test(t); })[0];
    var kg = /(\d+(?:\.\d+)?)\s*(kg|\ud0ac\ub85c|\ud0a4\ub85c)/i.exec(t), rp = /(\d+)\s*(\ud68c|\uac1c|reps?|\ubc88)(?!\s*\uc138\ud2b8)/i.exec(t), st = /(\d+)\s*(\uc138\ud2b8|set)/i.exec(t);
    if (!kind && !petCtx && (GYM_EX.test(t) || (W_GYM.test(t) && (rp || st))) && (kg || rp || st)) {
      var exn = t.replace(/(\d+(?:\.\d+)?)\s*(kg|\ud0ac\ub85c|\ud0a4\ub85c|\ud68c|\uac1c|reps?|\ubc88|\uc138\ud2b8|set)/gi, ' ').replace(/\uc2dc\uc791|start|\uc6b4\ub3d9|\ud5ec\uc2a4|\ud588\uc74c|\ud588\ub2e4|\ud568|\ud558\uae30|\uc624\ub298|\uc5b4\uc81c/gi, ' ').replace(/\s+/g, ' ').trim();
      add({ svc: 'workout', act: 'gymset', ex: exn, w: kg ? kg[1] : '', reps: rp ? rp[1] : '', sets: st ? st[1] : '', start: start, conf: 2, label: exn + (kg ? ' ' + kg[1] + 'kg' : '') + (rp ? ' ' + rp[1] + '회' : '') + (st ? ' ' + st[1] + '세트' : '') + (start ? ' — 바로 시작' : ' — 담아 두기') });
    }
    else     if (sp && !(kind)) add({ svc: 'workout', act: start ? 'sport-start' : 'sport', sport: sp[1], conf: 2, label: sp[2] + (start ? ' 바로 시작' : ' 기록') });
    else if (wp && (W_GYM.test(t) || start) && !kind) add({ svc: 'workout', act: 'gym', part: wp[1] === '하체' ? '다리' : wp[1] === '이두' || wp[1] === '삼두' ? '팔' : wp[1] === '코어' ? '복근' : wp[1], start: start, conf: 2, label: wp[1] + ' 운동 — ' + (start ? '저장해 둔 루틴으로 바로 시작' : '루틴 불러오기') });
    else if (W_GYM.test(t) && !kind && !petCtx) add({ svc: 'workout', act: 'gym', part: '', start: start, conf: 2, label: start ? '오늘 운동 바로 시작' : '운동 기록' });
    if (W_DIET.test(t)) add({ svc: 'workout', act: 'diet', conf: 2, label: '식사 기록' });
    if (W_BODY.test(t) || (/\uccb4\uc911|\ubab8\ubb34\uac8c/.test(t) && !petCtx)) add({ svc: 'workout', act: 'body', num: (/(\d+(?:\.\d+)?)/.exec(t) || [])[1] || '', conf: W_BODY.test(t) ? 2 : 1, label: '내 몸 상태 기록(체중·체성분)' });
    /**/
    if (CV.test(t)) add({ svc: 'cv', act: 'sections', conf: 2, label: '이력서 항목 적기' });
    /**/
    if (W && W.future && (W.dayHit || W.rel || REMIND.test(t))) {
      var b = t; (W.raw || []).forEach(function (r) { b = b.replace(r, ' '); }); b = b.replace(/\uc54c\ub9bc|\uc54c\ub824\s*\uc918|\uc54c\ub824\s*\uc8fc\uc138\uc694|\uc5d0\s*$/g, ' ').replace(/\s+/g, ' ').trim() || t;
      out.unshift({ svc: 'memo', act: 'remind', at: W.at.toISOString(), day: W.day, body: b, conf: 2, t: raw, fixed: f.notes, label: whenLabel(Object.assign({}, W, { clock: true })) + '에 알림이 오는 메모지 — 「' + b.slice(0, 20) + '」' });
      /**/
      out.unshift(calCand(W, b, raw, f.notes, 2));
    }
    else if (W && (W.clock || W.dayHit)) {
      var b2 = t; (W.raw || []).forEach(function (r) { b2 = b2.replace(r, ' '); }); b2 = b2.replace(/\s+/g, ' ').trim() || t;
      out.push(calCand(W, b2, raw, f.notes, 1));
    }
    /**/
    if (amt && !out.some(function (o) { return o.svc === 'envelope' || o.svc === 'business'; })) {
      var inc = INC.filter(function (x) { return x[1].test(t); })[0], cat = inc ? inc[0] : ((CAT.filter(function (x) { return x[1].test(t); })[0] || ['etc'])[0]);
      add({ svc: 'asset', act: inc ? 'income' : 'expense', amt: amt, cat: cat, memo: strip(t, mm.raw).slice(0, 60), conf: out.length ? 1 : 2, label: (inc ? '수입 ' : '지출 ') + amt.toLocaleString('ko-KR') + '원 — 가계부 칸을 채웁니다' });
    }
    /**/
    if (!out.some(function (o) { return o.svc === 'memo'; })) add({ svc: 'memo', act: 'memo', conf: 0, body: t, at: W && W.clock ? W.at.toISOString() : null, day: W ? W.day : null, label: (W && W.clock ? whenLabel(W) + ' 알림 ' : (W ? whenLabel(W) + ' ' : '오늘 ')) + '메모지로 붙이기' });
    /**/
    if (R) {
      var rt = t.replace(/(\ub9e4\uc77c|\ub0a0\ub9c8\ub2e4|\ub9e4\uc8fc|\uc8fc\ub9c8\ub2e4|\ub9e4\ub2ec|\ub9e4\uc6d4|\ub2ec\ub9c8\ub2e4|\ub9e4\ub144|\ud574\ub9c8\ub2e4)\s*([\uc77c\uc6d4\ud654\uc218\ubaa9\uae08\ud1a0]\uc694\uc77c|\d{1,2}\s*\uc77c)?/, ' '); (W && W.raw || []).forEach(function (r) { rt = rt.replace(r, ' '); }); rt = strip(rt, mm.raw).replace(/\s+/g, ' ').trim() || t;
      var sd = recurStart(R), tm = W && W.clock ? hhmm(W.at) : null;
      out = out.filter(function (o) { return o.svc !== 'cal' && !(o.svc === 'memo' && o.act === 'remind'); });
      out.unshift({ svc: 'cal', act: 'repeat', rp: R.rp, n: R.n, day: ymd(sd), at_time: tm, title: rt.slice(0, 80), conf: 2, t: raw, fixed: f.notes, label: R.label + ' 캘린더 일정 — 「' + rt.slice(0, 20) + '」 ' + ((sd.getMonth() + 1) + '월 ' + sd.getDate() + '일부터') });
      if (amt && R.rp === 'm') out.forEach(function (o) { if (o.svc === 'asset') { o.rep = 12; o.date = ymd(sd); o.label = o.label.replace(' — 가계부 칸을 채웁니다', ' — 매달 12번, 가계부 칸을 채웁니다'); o.conf = 2; } });
      out.forEach(function (o) { if (o.svc === 'business') { o.act = 'fix'; o.auto = false; o.label = '사업 고정비 등록 화면'; } });
    }
    /**/
    if (P) out.forEach(function (o) {
      if (/^(asset|business|envelope)$/.test(o.svc) && o.act !== 'fix' && o.act !== 'item') { o.date = P.day; o.label += ' · ' + dayLabel(P); if (o.memo) o.memo = o.memo.replace(P.raw, '').replace(/\s+/g, ' ').trim(); }
      if (o.svc === 'pet' && o.act === 'behavior') { o.mins = (o.mins || 0) + P.n * 1440; o.label += ' · ' + dayLabel(P); }
    });
    /**/
    var p0 = out.filter(function (o) { return o.svc === 'pet' && !o.pet; })[0];
    if (p0 && names.length > 1) {
      var at = out.indexOf(p0), per = names.slice(0, 6).map(function (n) { return Object.assign({}, p0, { pet: n, conf: 1, label: n + ' · ' + p0.label.replace(/^\ubc18\ub824\ub3d9\ubb3c · /, '') }); });
      out.splice.apply(out, [at, 1].concat(per));
    }
    /**/
    /**/
    if (amt >= 100 && /^(food|visit|outing|groom|meds|menu)$/.test((out.filter(function (o) { return o.svc === 'pet'; })[0] || {}).act || '') && !out.some(function (o) { return o.svc === 'envelope' || o.svc === 'business'; })) {
      var ac = out.filter(function (o) { return o.svc === 'asset'; })[0];
      if (ac) { ac.conf = 2; ac.cat = 'pet'; out.splice(out.indexOf(ac), 1); out.unshift(ac); out.forEach(function (o) { if (o.svc === 'pet') o.conf = 1; }); }
    }
    /**/
    var MULTI = []; strip(t, '').replace(/([\uac00-\ud7a3A-Za-z][\uac00-\ud7a3A-Za-z\s]{0,12}?)\s*(\d{1,3}(?:,\d{3})+|\d{3,})\s*\uc6d0/g, function (a, w, n) { MULTI.push({ w: w.trim(), v: parseInt(n.replace(/,/g, ''), 10) }); return a; });
    if (MULTI.length >= 2 && !R && !out.some(function (o) { return o.svc === 'envelope' || o.svc === 'business'; })) {
      out = out.filter(function (o) { return o.svc !== 'asset'; });
      MULTI.slice(0, 6).reverse().forEach(function (x, i) {
        var inc2 = INC.filter(function (y) { return y[1].test(x.w); })[0], c2 = inc2 ? inc2[0] : ((CAT.filter(function (y) { return y[1].test(x.w); })[0]) || ['etc'])[0];
        out.unshift({ svc: 'asset', act: inc2 ? 'income' : 'expense', amt: x.v, cat: c2, memo: x.w.slice(0, 60), date: P ? P.day : undefined, conf: 1, t: raw, fixed: f.notes, label: (inc2 ? '수입 ' : '지출 ') + x.v.toLocaleString('ko-KR') + '원 · ' + x.w + ' — ' + (MULTI.length - i) + '/' + MULTI.length + '번째, 하나씩 가계부 칸을 채웁니다' });
      });
      out[0].conf = 2; return { top: out[0], list: out, ambiguous: true, fixed: f.notes };
    }
    /**/
    if (!amt && NEG.test(t)) {
      var mo = out.filter(function (o) { return o.svc === 'memo' || o.svc === 'diary'; })[0];
      out.forEach(function (o) { if (o.svc !== 'memo' && o.svc !== 'diary' && o.svc !== 'cal') o.conf = Math.min(o.conf, 1); });
      if (mo) { mo.conf = 2; out.splice(out.indexOf(mo), 1); out.unshift(mo); mo.label = mo.label + ' — 하지 않은 일로 읽었습니다'; return { top: mo, list: out, ambiguous: out.length > 1, fixed: f.notes }; }
    }
    /**/
    if (!amt && !out.some(function (o) { return o.conf === 2; }) && /(\ud53c\uace4|\ud798\ub4e4|\ud589\ubcf5|\uc990\uac70|\uc6b0\uc6b8|\uc9dc\uc99d|\ubfcc\ub4ef|\uc2ac\ud504|\uc2ac\ud390|\uae30\ubee4|\uae30\uc058|\uc124\ub808|\uc18d\uc0c1|\uc678\ub85c|\uc9c0\ucce4|\uc9c0\uce5c|\uc2e0\ub0ac|\uc88b\uc558|\ucd5c\uace0\uc600|\ucd5c\uc545)/.test(t)) {
      var md2 = /\ud589\ubcf5|\uc990\uac70|\ubfcc\ub4ef|\uae30\ubee4|\uae30\uc058|\uc124\ub808|\uc2e0\ub0ac|\uc88b\uc558|\ucd5c\uace0\uc600/.test(t) ? 4 : /\ud798\ub4e4|\uc6b0\uc6b8|\uc2ac\ud504|\uc2ac\ud390|\ucd5c\uc545|\uc18d\uc0c1|\uc678\ub85c/.test(t) ? 1 : 2;
      out.unshift({ svc: 'diary', act: 'line', line: t, mood: md2, conf: 2, t: raw, fixed: f.notes, label: '다이어리 · 오늘의 한 장(기분 ' + ['', '힘듦', '지침', '보통', '좋음', '아주 좋음'][md2] + ')' });
      return { top: out[0], list: out, ambiguous: false, fixed: f.notes };
    }
    /**/
    if (!out.some(function (o) { return o.conf === 2; })) {
      var m0 = out.filter(function (o) { return o.svc === 'memo'; })[0];
      if (m0) { out.splice(out.indexOf(m0), 1); out.unshift(m0); }
    }
    /**/
    var sure = out.filter(function (o) { return o.conf === 2; }), svcs = {};
    sure.forEach(function (o) { svcs[o.svc] = 1; });
    var top = sure[0] || out[0];
    var ambiguous = !sure.length || Object.keys(svcs).length > 1;
    if (sure.length && sure[0].svc === 'memo' && sure[0].act === 'remind' && Object.keys(svcs).length > 1) ambiguous = true;
    if (top.svc === 'pet' && top.act === 'behavior' && top.conf === 2 && !out.some(function (o) { return o.conf === 2 && o.svc !== 'pet'; })) ambiguous = false;
    if (top.svc === 'diary') ambiguous = false;
    if (out.some(function (o) { return o.svc === 'cal' && o.conf === 2; })) ambiguous = true;
    if (R && out.filter(function (o) { return o.conf === 2; }).length === 1) ambiguous = false;   /**/   /**/
    return { top: top, list: out, ambiguous: ambiguous, fixed: f.notes };
  }


  /**/
  var MEMK = 'ds.qa.mem';
  function sig(t) {
    var x = String(t || ''); petNames().forEach(function (n) { if (n) x = x.split(n).join(' '); });
    x = x.replace(/[\d,.]+/g, ' ').replace(/[^\uac00-\ud7a3a-zA-Z]+/g, ' ').trim();
    var b = {}, one = []; x.split(' ').forEach(function (w) { if (w.length === 1) one.push(w); for (var i = 0; i < w.length - 1; i++) b[w.substr(i, 2)] = 1; });
    if (!Object.keys(b).length) one.forEach(function (w) { b[w] = 1; });   /**/
    return Object.keys(b);
  }
  function jac(a, b) { if (!a.length || !b.length) return 0; var A = {}, n = 0; a.forEach(function (x) { A[x] = 1; }); b.forEach(function (x) { if (A[x]) n++; }); return n / (a.length + b.length - n); }
  function memAll() { try { var a = JSON.parse(ls(MEMK) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function memPut(t, o) {
    if (!o || /^(cal|undo|nav)$/.test(o.svc) || (o.svc === 'memo' && o.act === 'remind') || o.act === 'open') return;
    var g = sig(t); if (g.length < 1) return;
    var a = memAll().filter(function (x) { return jac(x.g, g) < 0.95; });
    a.unshift({ g: g, svc: o.svc, act: o.act || '', cat: o.cat || '' }); ls(MEMK, JSON.stringify(a.slice(0, 150)));
  }
  function memApply(raw, res) {
    if (!res.ambiguous || !res.list.length) return res;
    if (res.list.some(function (o) { return o.svc === 'cal' && o.conf === 2; })) return res;
    var g = sig(raw); if (!g.length) return res;
    var best = null, bs = 0; memAll().forEach(function (x) { var j = jac(x.g, g); if (j > bs) { bs = j; best = x; } });
    if (!best || bs < 0.7) return res;
    var hit = res.list.filter(function (o) { return o.svc === best.svc && (!best.act || o.act === best.act || o.svc === 'asset'); })[0];
    if (!hit || (hit.svc === 'memo' && hit.act === 'remind')) return res;
    if (hit.svc === 'asset' && best.cat && hit.act === 'expense') hit.cat = best.cat;
    hit.conf = 2; hit.label += ' · 지난번에 고른 곳';
    return { top: hit, list: res.list, ambiguous: false, fixed: res.fixed };
  }

  /**/
  var busy = false;
  function H() { return window.DS_HOME || {}; }
  function say(html) { var m = document.getElementById('ds-qa-msg'); if (m) m.innerHTML = html; }
  function setBusy(on) {
    busy = on; var b = document.querySelector('#ds-qa button[type=submit]'); if (b) { b.disabled = on; b.textContent = on ? '처리 중' : '적기'; }
    if (on) say('<span class="ds-qa-spin" aria-hidden="true"></span>처리 중입니다');
  }
  function insertMemo(o) {
    var h = H(); if (!h.sb || !h.uid) { location.href = '/diary/?tab=memo'; return; }
    setBusy(true);
    var row = { user_id: h.uid, day: o.day || ymd(new Date()), kind: 'memo', title: '', body: String(o.body || o.t || '').slice(0, 1000), color: o.at ? 'p' : 'y' };
    if (o.at) row.remind_at = o.at;
    var slow = setTimeout(function () { say('<span class="ds-qa-spin" aria-hidden="true"></span>처리 중입니다. 인터넷이 느리면 조금 더 걸립니다.'); }, 2500);
    h.sb.from('ds_calendar_items').insert(row).select('id').single().then(function (r) {
      clearTimeout(slow); setBusy(false);
      if (r.error && o.at && /remind_at|42703|schema/i.test(String(r.error.message || ''))) { delete row.remind_at; return h.sb.from('ds_calendar_items').insert(row).then(function (r2) { say(r2.error ? '붙이지 못했습니다. 다시 해 주시길 바랍니다.' : '메모지로 붙였습니다(알림 시각은 메모판에서 정해 주시길 바랍니다). <a href="/diary/?tab=memo">메모판 보기</a>'); }); }
      if (r.error) { say('붙이지 못했습니다. 다시 해 주시길 바랍니다.'); return; }
      var id = r.data && r.data.id, q = document.getElementById('ds-qa-in'); if (q) q.value = '';
      if (id) remember({ kind: 'memo', ids: [id], label: '메모지 「' + String(row.body).slice(0, 20) + '」' });
      say((o.at ? esc(whenLabel({ at: new Date(o.at), clock: true })) + '에 알림이 오는 메모지를 붙였습니다. ' : '메모지로 붙였습니다. ') + '<a href="/diary/?tab=memo">메모판 보기</a>' + (id ? ' · <button type="button" class="ds-qa-undo" data-id="' + esc(id) + '">되돌리기</button>' : ''));
    }, function () { clearTimeout(slow); setBusy(false); say('붙이지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다.'); });
  }
  function insertEvent(o) {
    var h = H(); if (!h.sb || !h.uid) { location.href = '/?cal=1'; return; }
    setBusy(true);
    var slow = setTimeout(function () { say('<span class="ds-qa-spin" aria-hidden="true"></span>처리 중입니다. 인터넷이 느리면 조금 더 걸립니다.'); }, 2500);
    var base = { user_id: h.uid, day: o.day, kind: 'event', title: o.title || o.t, body: '', at_time: o.at_time || null }, rows = [base];
    if (o.act === 'repeat') { rows = []; var b0 = new Date(o.day + 'T00:00:00'); for (var i = 0; i < (o.n || 12); i++) { var dd = new Date(b0); if (o.rp === 'd') dd.setDate(b0.getDate() + i); else if (o.rp === 'w') dd.setDate(b0.getDate() + i * 7); else { var y = b0.getFullYear() + (o.rp === 'y' ? i : 0), mo = b0.getMonth() + (o.rp === 'm' ? i : 0); dd = new Date(y, mo, Math.min(b0.getDate(), new Date(y, mo + 1, 0).getDate())); } rows.push(Object.assign({}, base, { day: ymd(dd) })); } }
    h.sb.from('ds_calendar_items').insert(rows).select('id').then(function (r) {
      if (r && !r.error) r = { data: (r.data || [])[0], all: (r.data || []).map(function (x) { return x.id; }) };
      clearTimeout(slow); setBusy(false);
      if (r.error) { say('캘린더에 넣지 못했습니다. 다시 해 주시길 바랍니다.'); return; }
      var q = document.getElementById('ds-qa-in'); if (q) q.value = '';
      remember({ kind: 'event', ids: r.all || [], label: (o.act === 'repeat' ? '반복 일정 ' + (r.all || []).length + '개 ' : '일정 ') + '「' + String(o.title).slice(0, 20) + '」' });
      say('캘린더에 「' + esc(o.title) + '」 ' + (o.act === 'repeat' ? '반복 일정 ' + (r.all || []).length + '개를' : '일정을') + ' 넣었습니다. <a href="/?cal=1">캘린더 보기</a>' + ((r.all || []).length ? ' · <button type="button" class="ds-qa-undo" data-ids="' + esc((r.all || []).join(',')) + '">되돌리기</button>' : ''));
    }, function () { clearTimeout(slow); setBusy(false); say('캘린더에 넣지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다.'); });
  }
  function remember(x) { x.at = Date.now(); ls('ds.qa.last', JSON.stringify(x)); }
  function undoLast(o) {
    var L = o.last;
    if (!L) { say('최근 하루 안에 이 화면에서 남긴 기록이 없습니다. 각 서비스의 기록 목록에서 고치거나 지울 수 있습니다.'); return; }
    if (L.kind === 'memo' || L.kind === 'event') {
      if (o.act === 'edit') { location.href = L.kind === 'memo' ? '/diary/?tab=memo' : '/?cal=1'; return; }
      if (!window.confirm(L.label + '을(를) 지우시겠습니까?\n지우면 되돌릴 수 없습니다.')) return;
      var h = H(); if (!h.sb) return; setBusy(true);
      h.sb.from('ds_calendar_items').delete().in('id', L.ids || []).then(function (r) { setBusy(false); say(r.error ? '지우지 못했습니다. 다시 해 주시길 바랍니다.' : L.label + '을(를) 지웠습니다.'); if (!r.error) { ls('ds.qa.last', null); var q = document.getElementById('ds-qa-in'); if (q) q.value = ''; } });
      return;
    }
    /**/
    ls('ds.qa', JSON.stringify({ svc: L.svc, act: 'review', t: o.t, at: Date.now(), v: 2 }));
    location.href = L.svc === 'asset' ? '/asset/book/' : L.svc === 'diary' ? '/diary/' : ((H().urls && H().urls[L.svc]) || ('/' + L.svc + '/'));
  }

  /**/
  var NEED = {};
  function needOf(o) {
    var h = H(); if (!h.sb || !h.uid) return Promise.resolve(null);
    var k = o.svc === 'pet' ? 'pet' : o.svc === 'business' ? 'business' : (o.svc === 'workout' && (o.act === 'body' || o.act === 'diet')) ? 'wbody' : '';
    if (!k) return Promise.resolve(null);
    if (NEED[k] === false) return Promise.resolve(null);
    var q;
    if (k === 'pet') q = Promise.resolve(h.sb.schema ? h.sb.schema('datasmith_pet').from('user_state').select('onb:payload->onboarded,n:payload->pets->0->>name').eq('user_id', h.uid).maybeSingle() : null).then(function (r) {
      if (!r || r.error) return null; var d = r.data; if (d && (d.onb === true || (d.n && String(d.n).trim()))) return false;
      if (petNames().length) return false;   /**/
      return Promise.resolve(h.sb.rpc('ds_link_list')).then(function (lr) { if (!lr || lr.error) return null; return (lr.data || []).some(function (x) { return x && x.status === 'accepted' && x.their && x.their.pet; }) ? false : 'none'; }, function () { return null; });
    }).then(function (v) {
      if (v !== 'none') return v;
      return { msg: '반려동물 프로필이 아직 없습니다. 이름과 종류만 정하면 바로 기록할 수 있습니다.', go: '/pet/', btn: '프로필 만들러 가기' };
    });
    else if (k === 'business') q = Promise.resolve(h.sb.from('biz_profiles').select('id').limit(1)).then(function (r) {
      if (!r || r.error) return null; if ((r.data || []).length) return false;
      return { msg: '사업장이 아직 없습니다. 업종을 고르면 항목이 채워진 사업장이 만들어지고, 그다음 매출·비용을 기록할 수 있습니다.', go: '/business/', btn: '사업장 만들러 가기' };
    });
    else q = Promise.resolve(h.sb.from('wk_profile').select('height_cm,sex').maybeSingle()).then(function (r) {
      if (!r || r.error) return null; var d = r.data; if (d && +d.height_cm > 0 && d.sex) return false;
      return { msg: '체질량지수(BMI)와 하루 필요 열량을 계산하려면 키·성별·출생연도 입력이 필요합니다. 한 번만 적으면 됩니다.', act: 'body', btn: '정보 입력하러 가기' };
    });
    return Promise.race([q.catch(function () { return null; }), new Promise(function (ok) { setTimeout(function () { ok(null); }, 2500); })]).then(function (v) { if (v === false) NEED[k] = false; return v || null; });
  }
  function ask(o, n) {
    setBusy(false);
    say(esc(n.msg) + ' <button type="button" class="ds-qa-how" data-need-go="1">' + esc(n.btn) + '</button>');
    var m = document.getElementById('ds-qa-msg'); if (!m) return;
    var b = m.querySelector('[data-need-go]'); if (!b) return;
    b.addEventListener('click', function () {
      if (n.act) { NEED.wbody = false; run(Object.assign({}, o, { act: n.act })); return; }
      try { navigator.clipboard && navigator.clipboard.writeText(o.t); } catch (e) {}
      location.href = n.go;
    });
  }
  function run(o) {
    if (busy) return;
    if (o.svc === 'pet' || o.svc === 'business' || o.svc === 'workout') {
      if (!o._chk) { setBusy(true); return needOf(o).then(function (n) { setBusy(false); if (n) return ask(o, n); run(Object.assign({}, o, { _chk: 1 })); }); }
    }
    if (o.svc === 'undo') return undoLast(o);
    if (o.svc !== 'memo' && o.svc !== 'cal' && o.svc !== 'nav') remember({ kind: 'svc', svc: o.svc, label: (SVC_KO[o.svc] || '') + ' · ' + String(o.label || o.t).slice(0, 30) });
    if (o.svc === 'memo') return insertMemo(o);
    if (o.svc === 'cal') return insertEvent(o);
    setBusy(true);
    try { navigator.clipboard && navigator.clipboard.writeText(o.t); } catch (e) {}
    if (o.svc === 'nav') { location.href = o.href; return; }
    if (o.svc === 'asset' && o.act === 'item') { location.href = '/asset/assets/new/'; return; }
    if (o.svc === 'asset' && !o.amt) { location.href = '/asset/book/?add=1'; return; }
    if (o.svc === 'asset') { location.href = '/asset/book/?add=1&qa=1&amt=' + o.amt + '&kind=' + o.act + '&cat=' + o.cat + '&memo=' + encodeURIComponent(o.memo || '') + (o.date ? '&date=' + o.date : '') + (o.rep ? '&rep=' + o.rep : ''); return; }
    ls('ds.qa', JSON.stringify(Object.assign({}, o, { at: Date.now(), memo: o.memo || strip(o.t, moneyM(o.t).raw).slice(0, 200), amt: o.amt || moneyM(o.t).v, v: 2 })));
    var u = o.svc === 'diary' ? '/diary/' : ((H().urls && H().urls[o.svc]) || ('/' + o.svc + '/'));
    setTimeout(function () { location.href = u; }, 60);
    setTimeout(function () { if (busy) say('<span class="ds-qa-spin" aria-hidden="true"></span>처리 중입니다. 화면을 여는 데 조금 더 걸립니다.'); }, 3000);
  }

  /**/
  function choose(res) {
    close();
    var ov = document.createElement('div'); ov.id = 'ds-qa-pick'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'ds-qa-pt');
    var top = res.top, others = res.list.filter(function (o) { return o !== top || !top.conf; });   /**/
    var head = res.list.some(function (o) { return o.svc === 'cal' && o.conf === 2; }) ? '어떻게 기록하시겠습니까?' : '어디에 기록하시겠습니까?';
    function bt(o) { return o.svc === 'cal' ? (o.act === 'repeat' ? '캘린더에 반복 일정으로 넣기' : '캘린더에 일정으로 넣기') : o.svc === 'memo' ? (o.at ? '알림 메모지로 붙이기' : '메모지에 붙이기') : SVC_KO[o.svc] + '에 기록하기'; }
    var h = '<div class="c"><button type="button" class="x" aria-label="닫기">×</button><h3 id="ds-qa-pt">' + head + '</h3><p class="q">' + esc(res.q || top.t) + '</p>';
    if (res.fixed.length) h += '<p class="fx">' + esc(res.fixed.join(', ')) + '(으)로 읽었습니다.</p>';
    h += '<div class="r">';
    if (top.conf) h += '<button type="button" class="pri" data-i="-1"><b>' + esc(bt(top)) + '</b><small>' + esc(top.label) + '</small></button>';
    others.forEach(function (o, i) { h += '<button type="button" data-i="' + i + '"' + (!top.conf && o.svc === 'memo' ? ' class="pri"' : '') + '><b>' + esc(bt(o)) + '</b><small>' + esc(o.label) + '</small></button>'; });
    h += '</div><details class="more"><summary>다른 서비스에서 직접 적기</summary><div class="g">' + ['asset', 'pet', 'cv', 'workout', 'envelope', 'business'].map(function (s) { return '<button type="button" data-s="' + s + '">' + SVC_KO[s] + '</button>'; }).join('') + '</div></details>'
      /**/
      + '<div class="sg" data-ds-new="2026-11-16"><button type="button" class="sgb" data-sg="1" aria-expanded="false"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/></svg>서비스 제안하기</button>'
      + '<form class="sgf" hidden><label for="ds-qa-sg">어떤 기록이나 기능이 있으면 좋겠습니까?</label><textarea id="ds-qa-sg" maxlength="1000" rows="3">' + esc(top.t) + '</textarea><div class="sgr"><span class="sgm" role="status"></span><button type="submit">보내기</button></div></form></div></div>';
    ov.innerHTML = h; document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov || (e.target.closest && e.target.closest('.x'))) return close();
      var b = e.target.closest && e.target.closest('button[data-i]'); if (b) { var i = +b.getAttribute('data-i'), pk = i < 0 ? top : others[i]; close(); if (!res.q) memPut(top.t, pk); run(pk); return; }
      var s = e.target.closest && e.target.closest('button[data-s]'); if (s) { close(); run({ svc: s.getAttribute('data-s'), act: 'open', t: top.t, conf: 2, label: '' }); return; }
      var sg = e.target.closest && e.target.closest('[data-sg]'); if (sg) { var f = ov.querySelector('.sgf'); f.hidden = !f.hidden; sg.setAttribute('aria-expanded', String(!f.hidden)); if (!f.hidden) { var ta = f.querySelector('textarea'); try { ta.focus(); ta.select(); } catch (x) {} } }
    });
    ov.addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, ta = f.querySelector('textarea'), m = f.querySelector('.sgm'), b = f.querySelector('button[type=submit]'), v = String(ta.value || '').trim();
      if (v.length < 2) { m.textContent = '제안 내용을 적어 주시길 바랍니다.'; return; }
      var hh = H(); if (!hh.sb) { m.textContent = '로그인한 뒤 보낼 수 있습니다.'; return; }
      b.disabled = true; m.textContent = '보내는 중입니다.';
      Promise.resolve(hh.sb.rpc('ds_chat_start', { p_topic: 'idea', p_body: '[서비스 제안 · 한 줄로 바로 적기]\n' + v, p_service: null, p_page: '/' })).then(function (r) {
        if (r && r.error) throw r.error;
        f.innerHTML = '<p class="sgok">제안을 보냈습니다. 감사합니다. 답변은 오른쪽 아래 상담 창에서 볼 수 있습니다.</p>';
      }).catch(function (er) { b.disabled = false; m.textContent = /RATE_LIMIT/.test(String(er && er.message)) ? '오늘은 더 보낼 수 없습니다. 내일 다시 보내 주시길 바랍니다.' : '보내지 못했습니다. 잠시 후 다시 눌러 주시길 바랍니다.'; });
    });
    setTimeout(function () { var p = ov.querySelector('.pri'); if (p) try { p.focus(); } catch (e) {} }, 30);
  }
  function close() { var o = document.getElementById('ds-qa-pick'); if (o) o.remove(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  function go(raw) {
    raw = String(raw || '').trim(); if (!raw || busy) return;
    var res = memApply(raw, classify(raw));
    if (res.ambiguous) return choose(res);
    run(res.top);
  }

  /**/
  var EX = [['보리 얼굴 긁음', '반려동물 · 행동 기록(긁기 · 얼굴)'], ['산책 시작', '반려동물 · 산책 타이머 바로 시작'], ['등 운동 시작', '운동 · 저장해 둔 등 루틴으로 시작'], ['매출 100만원', '사업 · 매출로 바로 저장'],
    ['점심 9000원', '가계부 · 지출 칸 채우기'], ['내일 3시 치과', '메모지 · 내일 오후 3시 알림'], ['축의금 10만원', '경조사 · 보낸 경조사비'], ['오늘 기분 좋음 산책 즐거웠다', '다이어리 · 오늘의 한 장'], ['우유 사기', '메모지 · 오늘 메모']];
  function preview(v) {
    v = String(v || '').trim(); if (!v) return say(base());
    var r = memApply(v, classify(v)), t = r.top;
    say((r.fixed.length ? '<span class="fx">' + esc(r.fixed.join(', ')) + '</span> ' : '') + (r.ambiguous ? '적기를 누르면 어디에 기록할지 고릅니다' : '→ <b>' + esc(t.svc === 'memo' ? '메모지' : SVC_KO[t.svc]) + '</b> · ' + esc(t.label)));
  }
  function base() { return '한 줄로 적으면 알맞은 곳에 바로 기록합니다. <button type="button" class="ds-qa-how">사용법 보기</button>'; }
  var demoT = 0, pt = 0;
  function demo(open) {
    var box = document.getElementById('ds-qa-demo'); if (!box) return;
    if (open === false || (open === undefined && !box.hidden)) { box.hidden = true; clearTimeout(demoT); return; }
    box.hidden = false; ls('ds.qa.tut', '1');
    var rm = false; try { rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    var ty = box.querySelector('.ty'), to = box.querySelector('.to'), k = 0;
    box.querySelector('.ls').innerHTML = EX.map(function (x) { return '<button type="button" data-ex="' + esc(x[0]) + '"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></button>'; }).join('');
    if (rm) { ty.textContent = EX[0][0]; to.textContent = EX[0][1]; to.classList.add('on'); return; }
    (function next() {
      if (box.hidden) return; var ex = EX[k % EX.length], i = 0; to.classList.remove('on'); ty.textContent = '';
      (function type() { if (box.hidden) return; ty.textContent = ex[0].slice(0, ++i); if (i < ex[0].length) demoT = setTimeout(type, 110); else demoT = setTimeout(function () { to.textContent = ex[1]; to.classList.add('on'); demoT = setTimeout(function () { k++; next(); }, 1900); }, 350); })();
    })();
  }

  /**/
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null, rec = null;
  function md2(d) { return (+d.slice(5, 7)) + '월 ' + (+d.slice(8, 10)) + '일'; }
  function aheadDate(s) {   /**/
    var now = new Date(), y = now.getFullYear(), m, mo, d, yy = null;
    if ((m = s.match(/(20\d{2})\s*[.\-\/\ub144]\s*(\d{1,2})\s*[.\-\/\uc6d4]\s*(\d{1,2})/))) { yy = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = s.match(/(\d{1,2})\s*\uc6d4\s*(\d{1,2})\s*\uc77c/))) { mo = +m[1]; d = +m[2]; }
    else return null;
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var dt = new Date(yy || y, mo - 1, d);
    if (!yy && dt < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7)) dt = new Date(y + 1, mo - 1, d);
    var tm = null, t1 = s.match(/(\uc624\uc804|\uc624\ud6c4|\ub0ae|\uc800\ub141)?\s*(\d{1,2})\s*\uc2dc\s*(?:(\d{1,2})\s*\ubd84|(\ubc18))?/), t2 = s.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (t1) { var h = +t1[2]; if (/\uc624\ud6c4|\uc800\ub141/.test(t1[1] || '') && h < 12) h += 12; if (!t1[1] && h >= 1 && h <= 7) h += 12; if (h <= 23) tm = String(h).padStart(2, '0') + ':' + String(t1[4] ? 30 : +(t1[3] || 0)).padStart(2, '0'); }
    else if (t2) tm = t2[1].padStart(2, '0') + ':' + t2[2];
    return { day: ymd(dt), time: tm };
  }
  function fromPhoto(text) {
    var O = window.DS_OCR, s = String(text || '').replace(/\s+/g, ' '), L = [];
    if (!O || s.replace(/\s/g, '').length < 4) return null;
    /**/
    var tj = String(text || '').replace(/([\uac00-\ud7a3*])[ \t]+(?=[\uac00-\ud7a3*])/g, '$1').replace(/([\uac00-\ud7a3])[ \t]+(?=[\uac00-\ud7a3])/g, '$1');
    var cs = cardSms(tj);
    if (cs.length) { var rc = classify(tj); if (rc && rc.list.length) { rc.q = '사진에서 읽은 카드 승인 ' + cs.length + '건' + (cs.length > 1 ? ' — 하나씩 고르면 가계부 칸을 채웁니다' : ''); rc.ambiguous = true; return rc; } }
    var env = /\uccad\ucca9|\uacb0\ud63c\uc2dd|\uc608\uc2dd|\uc2e0\ub791|\uc2e0\ubd80|\ubd80\uace0|\ubc1c\uc778|\ube48\uc18c|\uc7a5\ub840|\ub3cc\uc794\uce58|\uace0\ud76c|\uce60\uc21c|\ud314\uc21c/.test(s);
    var pf = O.petFood(text) || {}, food = !env && /\uc0ac\ub8cc|\uae09\uc5ec\ub7c9|\uc870\ub2e8\ubc31|\uc870\uc9c0\ubc29|kcal/i.test(s) && (/\uc0ac\ub8cc|\uae09\uc5ec/.test(s) || pf.totalKcal);
    var amt = O.money(text), dt = O.date(text), vd = String(O.vendor(text) || "").replace(/([\uac00-\ud7a3])\s+(?=[\uac00-\ud7a3])/g, "$1") || null;
    if (env) {
      var k = /\ubd80\uace0|\ubc1c\uc778|\ube48\uc18c|\uc7a5\ub840/.test(s) ? '장례식' : /\ub3cc\uc794\uce58/.test(s) ? '돌잔치' : /\uace0\ud76c|\uce60\uc21c|\ud314\uc21c/.test(s) ? '생신 잔치' : '결혼식', fd = aheadDate(s);
      if (fd) L.push({ svc: 'cal', act: 'event', day: fd.day, at_time: fd.time, title: k, t: k, conf: 2, label: md2(fd.day) + (fd.time ? ' ' + fd.time : '') + ' 「' + k + '」 일정 — 사진에서 읽음' });
      L.push({ svc: 'envelope', act: 'recout', amt: 0, who: '', date: fd ? fd.day : null, t: k, conf: fd ? 1 : 2, label: '보낸 경조사비 적기 — ' + k + (fd ? ' · ' + md2(fd.day) : '') + ' · 이름과 금액은 직접 적습니다' });
    }
    if (food) {
      var fnm = String(pf.name || '').slice(0, 30);
      L.push({ svc: 'pet', act: 'food', pet: '', num: '', unit: '', t: (fnm ? fnm + ' ' : '') + '사료', conf: 2, label: '반려동물 · 급여 기록' + (fnm ? ' — ' + fnm : '') });
    }
    if (amt && !food && !env) {
      var cat = /\ub3d9\ubb3c\ubcd1\uc6d0|\uc560\uacac|\ud3ab|\uc0ac\ub8cc|\ubc18\ub824/.test(s) ? 'pet' : ((CAT.filter(function (x) { return x[1].test(s); })[0]) || ['etc'])[0];
      var mm = (vd || '영수증').slice(0, 40);
      L.push({ svc: 'asset', act: 'expense', amt: amt, cat: cat, memo: mm, date: dt, t: mm + ' ' + amt + '원', conf: 2, label: '지출 ' + amt.toLocaleString('ko-KR') + '원' + (vd ? ' · ' + vd : '') + (dt ? ' · ' + md2(dt) : '') + ' — 가계부 칸을 채웁니다' });
      var ac = H().access || {};
      if (ac.business === true) L.push({ svc: 'business', act: 'expense', amt: amt, memo: mm, date: dt, auto: false, t: mm + ' 비용 ' + amt + '원', conf: 1, label: '사업 비용 ' + amt.toLocaleString('ko-KR') + '원' + (vd ? ' · ' + vd : '') + ' — 매출·손익 칸을 채웁니다' });
    }
    if (!L.length) return null;
    var sum = L[0].label.replace(/ — .*$/, '');
    L.push({ svc: 'memo', act: 'memo', conf: 0, body: s.slice(0, 300), t: s.slice(0, 300), label: '읽은 글자를 오늘 메모지로 붙이기' });
    return { top: L[0], list: L, ambiguous: true, fixed: [], q: '사진에서 읽은 내용: ' + sum };
  }
  function ocrLib() {
    if (window.DS_OCR) return Promise.resolve(window.DS_OCR);
    return new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = '/en/datasmith-ocr.js?v=3.49.0'; sc.onload = function () { window.DS_OCR ? ok(window.DS_OCR) : no(); }; sc.onerror = no; document.head.appendChild(sc); });
  }
  function photo() {
    if (busy) return;
    ocrLib().then(function (O) {
      O.pick(function (t) {
        var r = fromPhoto(t);
        if (!r) { say('사진에서 기록할 내용을 찾지 못했습니다. 글자가 잘 보이게 다시 찍거나 한 줄로 적어 주시길 바랍니다.'); return; }
        say(base()); choose(r);
      }, function (st, p) {
        if (st === 'reading') say('<span class="ds-qa-spin" aria-hidden="true"></span>사진 속 글자를 이 기기에서 읽는 중입니다' + (p ? ' ' + Math.round(p * 100) + '%' : ''));
        else if (st === 'fail') say('사진을 읽지 못했습니다. 다른 사진으로 다시 해 주시길 바랍니다.');
      });
    }, function () { say('사진 읽기를 준비하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다.'); });
  }
  function micStop() { try { if (rec) rec.stop(); } catch (e) {} }
  function mic(btn, inp) {
    if (rec) return micStop();
    if (!ls('ds.qa.mic')) { say('말로 적기는 이 브라우저의 음성 인식 기능으로 말을 글자로 바꿉니다. DATASMITH는 말소리를 받거나 저장하지 않으며, 음성 인식은 브라우저 제공자의 방식에 따라 처리됩니다. <button type="button" class="ds-qa-how" data-mic-ok="1">알겠습니다, 시작하기</button>'); return; }
    try { rec = new SR(); } catch (e) { rec = null; say('이 브라우저에서는 말로 적기를 쓸 수 없습니다.'); return; }
    rec.lang = 'ko-KR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    var got = '';
    rec.onresult = function (e) { var t = ''; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; got = t.trim(); inp.value = got.slice(0, 400); };
    rec.onerror = function (e) { var c = e && e.error; say(c === 'not-allowed' || c === 'service-not-allowed' ? '마이크를 쓸 수 없습니다. 브라우저 설정에서 이 사이트의 마이크를 허용해 주시길 바랍니다.' : c === 'no-speech' ? '말소리가 들리지 않았습니다. 다시 눌러 말씀해 주시길 바랍니다.' : '말을 알아듣지 못했습니다. 다시 해 주시길 바랍니다.'); };
    rec.onend = function () { rec = null; btn.setAttribute('aria-pressed', 'false'); btn.classList.remove('on'); if (got) { preview(inp.value); try { inp.focus(); } catch (x) {} } };
    try { rec.start(); btn.setAttribute('aria-pressed', 'true'); btn.classList.add('on'); say('듣고 있습니다. 말을 마치면 저절로 멈추고, 입력칸을 확인한 뒤 「적기」를 누르시길 바랍니다.'); }
    catch (e) { rec = null; say('말로 적기를 시작하지 못했습니다. 다시 눌러 주시길 바랍니다.'); }
  }
  var IC_MIC = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  var IC_CAM = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

  /**/
  var FIRST_EX = { asset: '점심 9000원', pet: '산책 30분', cv: '자격증 추가', workout: '러닝 30분', envelope: '축의금 5만원', business: '오늘 매출 10만원' };
  function evt(n) { try { window.dispatchEvent(new CustomEvent('ds:evt', { detail: { name: n } })); } catch (e) {} }
  function firstRun(tries) {
    tries = tries || 0;
    var st = ls('ds.qa.first'); if (st === 'done') return;
    var h = H(); if (!h.sb || !h.uid) { if (tries < 20) setTimeout(function () { firstRun(tries + 1); }, 500); return; }
    Promise.resolve(h.sb.from('ds_engage_days').select('day').limit(1)).then(function (r) {
      if (!r || r.error) return;
      var has = (r.data || []).length > 0;
      if (!has) return firstCard();
      if (st === 'shown') return celebrate();   /**/
      ls('ds.qa.first', 'done');                /**/
    }).catch(function () {});
  }
  function slot(id) {
    var o = document.getElementById(id); if (o) return o;
    var m = document.getElementById('ds-qa-msg'); if (!m) return null;
    o = document.createElement('div'); o.id = id; o.setAttribute('data-ds-new', '2026-11-16'); m.parentNode.insertBefore(o, m.nextSibling); return o;
  }
  function firstCard() {
    var el = slot('ds-qa-first'); if (!el) return; ls('ds.qa.first', 'shown');
    var ints = []; try { ints = JSON.parse(localStorage.getItem('ds.interests') || '[]') || []; } catch (e) {}
    var keys = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business'].filter(function (k) { return !ints.length || ints.indexOf(k) >= 0; }).slice(0, 4);
    el.className = 'ds-qa-fc';
    el.innerHTML = '<b>첫 기록을 하나 남겨 보시길 바랍니다</b><span>아래 예시를 누르면 입력칸에 넣어 드립니다. 내 기록에 맞게 고친 뒤 「적기」를 누르시면 됩니다.</span><div>'
      + keys.map(function (k) { return '<button type="button" data-ex="' + FIRST_EX[k] + '">' + FIRST_EX[k] + '</button>'; }).join('') + '</div>';
  }
  function celebrate() {
    var el = slot('ds-qa-first'); if (!el) return; ls('ds.qa.first', 'done'); evt('first_record');
    var ios = /iPhone|iPad|iPod/.test(navigator.userAgent || ''), sa = false; try { sa = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) {}
    el.className = 'ds-qa-fc';
    el.innerHTML = '<b>첫 기록을 남겼습니다</b><span>내일 한 줄만 더 남기면 이틀 연속입니다. 「첫 7일 도전」을 시작하면 7일 동안 날을 세어 드리고, 완주하면 보상을 받을 수 있습니다(기준은 이용약관을 따릅니다).'
      + (ios && !sa ? ' 아이폰은 사파리의 공유 단추에서 「홈 화면에 추가」를 하면 알림을 받을 수 있습니다.' : '') + '</span>'
      + '<div><button type="button" class="pri" data-c7="1">첫 7일 도전 시작</button><button type="button" data-fc-x="1">나중에</button></div>';
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var c7 = e.target.closest('#ds-qa-first [data-c7]');
    if (c7) {
      c7.disabled = true;
      Promise.resolve(H().sb.rpc('ds_chal_join', { p_key: 'any7' })).then(function (r) {
        var d = r && r.data, el = document.getElementById('ds-qa-first');
        if (d && (d.ok || d.why === 'on')) { evt('chal7_start'); if (el) el.innerHTML = '<b>첫 7일 도전을 시작했습니다</b><span>오늘부터 날을 셉니다. 진행은 아래 「기록 챌린지」에서 볼 수 있습니다.</span>'; setTimeout(function () { if (el) el.remove(); }, 6000); }
        else { c7.disabled = false; say('도전을 시작하지 못했습니다. 아래 「기록 챌린지」에서 다시 시도해 주시길 바랍니다.'); }
      }).catch(function () { c7.disabled = false; });
      return;
    }
    if (e.target.closest('#ds-qa-first [data-fc-x]')) { var el2 = document.getElementById('ds-qa-first'); if (el2) el2.remove(); return; }
    var ex = e.target.closest('#ds-qa-first [data-ex]');
    if (ex) { var inp = document.getElementById('ds-qa-in'); if (inp) { inp.value = ex.getAttribute('data-ex'); preview(inp.value); try { inp.focus(); inp.setSelectionRange(0, inp.value.length); } catch (x) {} } }
  });

  /**/
  var MAPK = [['asset', 'Budget', 'asset'], ['pet', 'Pets', 'pet'], ['cv', 'Résumé', 'cv'], ['workout', 'Workouts', 'workout'], ['envelope', 'Life events', 'cnc'], ['business', 'Sales & P&L', 'business']];
  function todayMap() {
    var h = H(); if (!h.sb || !h.uid) return;
    var d = new Date(), td = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    Promise.all([h.sb.from('ds_engage_days').select('service').eq('day', td), h.sb.from('ds_engage_days').select('day').limit(1)]).then(function (a) {
      if (!a[0] || a[0].error || !a[1] || a[1].error || !(a[1].data || []).length) return;
      var on = {}; (a[0].data || []).forEach(function (x) { on[x.service] = 1; });
      var acc = h.access || {}, L = MAPK.filter(function (k) { return acc[k[0]] === true; }); if (L.length < 2) return;
      var n = L.filter(function (k) { return on[k[2]]; }).length, urls = h.urls || {};
      var el = document.getElementById('ds-qa-map');
      if (!el) { var m = document.getElementById('ds-qa-first') || document.getElementById('ds-qa-msg'); if (!m) return; el = document.createElement('nav'); el.id = 'ds-qa-map'; el.setAttribute('aria-label', '오늘의 기록 지도'); el.setAttribute('data-ds-new', '2026-11-16'); m.parentNode.insertBefore(el, m.nextSibling); }
      el.innerHTML = '<span class="t">오늘 ' + (n ? n + '곳에 기록했습니다' : '아직 기록이 없습니다') + '</span>' + L.map(function (k) {
        var u = urls[k[0]] || ('/' + k[0] + '/');
        return on[k[2]] ? '<span class="c on" style="--c:var(--ds-c-' + k[0] + ')" aria-label="' + k[1] + ' 오늘 기록함"><i aria-hidden="true"></i>' + k[1] + '</span>'
          : '<a class="c" href="' + u + '" style="--c:var(--ds-c-' + k[0] + ')" aria-label="' + k[1] + ' 열기 — 오늘 아직 기록 안 함"><i aria-hidden="true"></i>' + k[1] + '</a>';
      }).join('');
    }).catch(function () {});
  }
  window.addEventListener('ds:write', function () { setTimeout(todayMap, 1200); });

  function mount() {
    var lede = document.getElementById('os-lede'); if (!lede) return false;
    var old = document.getElementById('ds-qa'), oldMsg = document.getElementById('ds-qa-msg');
    if (old && old.getAttribute('data-v') === '2') return true;
    if (!document.getElementById('ds-qa2-css')) {
      var st = document.createElement('style'); st.id = 'ds-qa2-css';
      st.textContent = '.os-hero-l{min-width:0}#ds-qa{display:flex;align-items:center;gap:4px;width:100%;box-sizing:border-box;max-width:min(560px,calc(100vw - 32px));margin:16px 0 4px;padding:6px;border-radius:20px;border:2px solid var(--u-acc,var(--gold,#C3B4F2));background:var(--u-surf,var(--coal,#141416));box-shadow:0 0 0 6px var(--u-soft,rgba(195,180,242,.14));transition:box-shadow .2s}#ds-qa:focus-within{box-shadow:0 0 0 8px var(--u-soft2,var(--u-soft,rgba(195,180,242,.22)))}#ds-qa input{flex:1;min-width:0;min-height:52px;padding:0 10px 0 12px;border:0;border-radius:14px;background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;font-size:17px;font-weight:600}#ds-qa input::placeholder{color:var(--u-mid,var(--mid,#8E8D8A));font-weight:500}#ds-qa input:focus{outline:none}#ds-qa input:focus-visible{outline:none}#ds-qa button{flex:none;min-width:76px;min-height:52px;padding:0 18px;border-radius:15px;border:0;background:var(--u-acc,var(--gold,#C3B4F2));color:var(--u-on,var(--goldink,#141416));font:inherit;font-size:16px;font-weight:800;cursor:pointer}#ds-qa button:focus-visible{outline:2px solid var(--u-ink,var(--white,#F3F1EC));outline-offset:2px}#ds-qa button:disabled{opacity:.7;cursor:progress}#ds-qa button.ic{min-width:44px;width:44px;min-height:44px;padding:0;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:12px;background:transparent;color:var(--u-ink2,var(--u-ink,var(--white,#F3F1EC)))}#ds-qa button.ic:hover{background:var(--u-soft,rgba(195,180,242,.14))}#ds-qa button.ic.on{background:var(--u-acc,var(--gold,#C3B4F2));color:var(--u-on,var(--goldink,#141416));animation:dsQaPulse 1.2s ease-in-out infinite}@keyframes dsQaPulse{50%{opacity:.65}}'
        + '.ds-qa-fc{max-width:min(520px,calc(100vw - 32px));margin:4px 0 10px;padding:14px 16px;border-radius:16px;border:1px dashed var(--u-acc,var(--os-accent,var(--gold,#C3B4F2)));display:flex;flex-direction:column;gap:6px}.ds-qa-fc b{font-size:15px}.ds-qa-fc span{font-size:12.5px;line-height:1.6;color:var(--u-mid,var(--mid,#8E8D8A))}.ds-qa-fc div{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}.ds-qa-fc button{min-height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;font-size:13px;cursor:pointer}.ds-qa-fc button.pri{background:var(--u-acc,var(--os-accent,#C3B4F2));border-color:transparent;color:var(--u-on,var(--goldink,#141416));font-weight:700}'
        + ':root{--ds-c-asset:#8FBFE3;--ds-c-pet:#7FD1B9;--ds-c-cv:#C0CE7A;--ds-c-workout:#F0A58F;--ds-c-envelope:#D79AAE;--ds-c-business:#E8B04B}html[data-ds-theme="light"]{--ds-c-asset:#2F6E9E;--ds-c-pet:#23806A;--ds-c-cv:#66731F;--ds-c-workout:#B4553A;--ds-c-envelope:#94506A;--ds-c-business:#8A6413}'
        + '#ds-qa-map{display:flex;flex-wrap:wrap;align-items:center;gap:6px;max-width:min(520px,calc(100vw - 32px));margin:2px 0 10px}#ds-qa-map .t{font-size:12px;color:var(--u-mid,var(--mid,#8E8D8A));margin-right:4px}#ds-qa-map .c{display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:0 10px;border-radius:999px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));font-size:12px;color:var(--u-mid,var(--mid,#8E8D8A));text-decoration:none}#ds-qa-map .c i{width:8px;height:8px;border-radius:50%;border:1.5px solid var(--c)}#ds-qa-map .c.on{color:var(--u-ink,var(--white,#F3F1EC));border-color:var(--c)}#ds-qa-map .c.on i{background:var(--c)}'
        + '#ds-qa [data-ds-new-on="1"]::before{right:50%;transform:translateX(50%);top:-12px}#ds-qa-map[data-ds-new-on="1"]::before{position:static;order:9;transform:none;box-shadow:none}@media (max-width:380px){#ds-qa{gap:2px;padding:5px}#ds-qa input{font-size:16px;padding:0 6px 0 8px}#ds-qa button[type=submit]{min-width:60px;padding:0 12px}#ds-qa button.ic{min-width:40px;width:40px}}'
        + '#ds-qa-msg{font-size:13px;line-height:1.5;color:var(--u-mid,var(--mid,#8E8D8A));margin:6px 2px 0;min-height:1.5em;max-width:520px}#ds-qa-msg a{color:inherit}#ds-qa-msg b{color:var(--u-ink,var(--white,#F3F1EC))}#ds-qa-msg .fx,#ds-qa-pick .fx{color:var(--u-acc,var(--gold,#C3B4F2))}'
        + '.ds-qa-how,.ds-qa-undo{border:0;background:none;padding:6px 2px;margin:-6px 0;font:inherit;font-weight:700;color:var(--u-ink,var(--white,#F3F1EC));text-decoration:underline;text-underline-offset:3px;cursor:pointer}'
        + '.ds-qa-spin{display:inline-block;width:12px;height:12px;margin-right:6px;vertical-align:-1px;border-radius:50%;border:2px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));border-top-color:var(--u-acc,var(--gold,#C3B4F2));animation:dsQaSpin .8s linear infinite}@keyframes dsQaSpin{to{transform:rotate(360deg)}}'
        + '#ds-qa-demo{max-width:520px;margin:8px 0 2px;padding:14px;border-radius:16px;border:1.5px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));background:var(--u-surf,var(--coal,#141416))}#ds-qa-demo[hidden]{display:none}'
        + '#ds-qa-demo .mk{display:flex;align-items:center;gap:8px;min-height:42px;padding:0 12px;border-radius:12px;border:1.5px solid var(--u-acc,var(--gold,#C3B4F2));font-size:15px;color:var(--u-ink,var(--white,#F3F1EC))}#ds-qa-demo .mk .ty::after{content:"";display:inline-block;width:2px;height:1.1em;margin-left:2px;vertical-align:-3px;background:var(--u-acc,var(--gold,#C3B4F2));animation:dsQaBlink 1s steps(1) infinite}@keyframes dsQaBlink{50%{opacity:0}}'
        + '#ds-qa-demo .to{display:block;margin:8px 2px 0;font-size:14px;font-weight:700;color:var(--u-acc,var(--gold,#C3B4F2));opacity:0;transform:translateY(-4px);transition:opacity .25s,transform .25s;min-height:1.4em}#ds-qa-demo .to::before{content:"→ "}#ds-qa-demo .to.on{opacity:1;transform:none}'
        + '#ds-qa-demo p{margin:10px 2px 6px;font-size:12.5px;color:var(--u-mid,var(--mid,#8E8D8A))}#ds-qa-demo .ls{display:grid;grid-template-columns:1fr 1fr;gap:6px}#ds-qa-demo .ls button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:48px;padding:8px 10px;border-radius:12px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;text-align:left;cursor:pointer}#ds-qa-demo .ls b{font-size:13.5px}#ds-qa-demo .ls span{font-size:11.5px;color:var(--u-mid,var(--mid,#8E8D8A));line-height:1.35}'
        + '#ds-qa-demo .hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:13px;font-weight:800;color:var(--u-ink,var(--white,#F3F1EC))}#ds-qa-demo .hd button{min-width:44px;min-height:36px;border:0;background:none;color:var(--u-mid,var(--mid,#8E8D8A));font-size:20px;cursor:pointer}'
        + '#ds-qa-pick{position:fixed;inset:0;z-index:2147482600;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.45)}#ds-qa-pick .c{position:relative;width:100%;max-width:480px;max-height:86vh;overflow:auto;padding:22px 18px calc(18px + env(safe-area-inset-bottom));border-radius:20px 20px 0 0;background:var(--u-surf,var(--coal,#141416));color:var(--u-ink,var(--white,#F3F1EC))}'
        + '@media (min-width:620px){#ds-qa-pick{align-items:center}#ds-qa-pick .c{border-radius:20px}}#ds-qa-pick h3{margin:0 36px 6px 0;font-size:17px;line-height:1.4}#ds-qa-pick .q{margin:0 0 4px;font-size:13.5px;color:var(--u-mid,var(--mid,#8E8D8A))}#ds-qa-pick .fx{margin:0 0 4px;font-size:12.5px}'
        + '#ds-qa-pick .x{position:absolute;top:10px;right:10px;width:44px;height:44px;border:0;background:none;color:var(--u-mid,var(--mid,#8E8D8A));font-size:24px;cursor:pointer}#ds-qa-pick .r{display:flex;flex-direction:column;gap:8px;margin-top:12px}'
        + '#ds-qa-pick .r button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:56px;padding:10px 14px;border-radius:14px;border:1.5px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;text-align:left;cursor:pointer}#ds-qa-pick .r button b{font-size:15px}#ds-qa-pick .r button small{font-size:12.5px;color:var(--u-mid,var(--mid,#8E8D8A));line-height:1.4}'
        + '#ds-qa-pick .r button.pri{border-color:var(--u-acc,var(--gold,#C3B4F2));background:var(--u-acc,var(--gold,#C3B4F2));color:var(--u-on,var(--goldink,#141416))}#ds-qa-pick .r button.pri small{color:inherit;opacity:.8}'
        + '#ds-qa-pick .more{margin-top:12px}#ds-qa-pick .more summary{min-height:40px;display:flex;align-items:center;font-size:13.5px;font-weight:700;color:var(--u-mid,var(--mid,#8E8D8A));cursor:pointer}#ds-qa-pick .g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px}#ds-qa-pick .g button{min-height:44px;border-radius:12px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.3)));background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;font-weight:700;cursor:pointer}#ds-qa-pick .sg{margin-top:14px;padding-top:12px;border-top:1px solid var(--u-hair,var(--hair,rgba(127,127,127,.2)))}#ds-qa-pick .sgb{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:999px;border:1px dashed var(--u-hair2,var(--hair2,rgba(127,127,127,.4)));background:none;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;font-weight:700;cursor:pointer}'
        + '#ds-qa-pick .sgf{margin-top:10px;display:grid;gap:8px}#ds-qa-pick .sgf label{font-size:13px;color:var(--u-mid,var(--mid,#8E8D8A))}#ds-qa-pick .sgf textarea{width:100%;box-sizing:border-box;min-height:84px;padding:10px 12px;border-radius:12px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.4)));background:transparent;color:var(--u-ink,var(--white,#F3F1EC));font:inherit;font-size:15px;resize:vertical}#ds-qa-pick .sgr{display:flex;align-items:center;gap:8px}#ds-qa-pick .sgm{flex:1;font-size:12.5px;color:var(--u-mid,var(--mid,#8E8D8A))}#ds-qa-pick .sgr button{min-height:44px;padding:0 18px;border-radius:12px;border:0;background:var(--u-acc,var(--os-accent,#C3B4F2));color:var(--u-on,#141416);font:inherit;font-weight:800;cursor:pointer}#ds-qa-pick .sgok{margin:0;font-size:14px;line-height:1.6}'
        + '@media (prefers-reduced-motion:reduce){#ds-qa button.ic.on,.ds-qa-spin,#ds-qa-demo .mk .ty::after{animation:none}#ds-qa-demo .to{transition:none}}';
      document.head.appendChild(st);
    }
    if (old) old.remove(); if (oldMsg) oldMsg.remove();
    var f = document.createElement('form'); f.id = 'ds-qa'; f.setAttribute('data-v', '2'); f.setAttribute('role', 'search'); f.setAttribute('aria-label', '한 줄로 바로 적기');
    f.innerHTML = '<input id="ds-qa-in" type="text" maxlength="400" autocomplete="off" enterkeyhint="done" placeholder="예: 점심 9000원" aria-label="한 줄로 바로 적기" aria-describedby="ds-qa-msg">'
      + (SR ? '<button type="button" class="ic" data-qa-mic="1" aria-pressed="false" aria-label="말로 적기" title="말로 적기">' + IC_MIC + '</button>' : '')
      + '<button type="button" class="ic" data-qa-cam="1" aria-label="사진 한 장으로 적기" title="사진 한 장으로 적기" data-ds-new="2026-11-16">' + IC_CAM + '</button><button type="submit">적기</button>';
    var msg = document.createElement('p'); msg.id = 'ds-qa-msg'; msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite'); msg.innerHTML = base();
    var dm = document.createElement('section'); dm.id = 'ds-qa-demo'; dm.hidden = true; dm.setAttribute('data-ds-new', '2026-11-15'); dm.setAttribute('aria-label', '한 줄로 바로 적기 사용법');
    dm.innerHTML = '<div class="hd"><span>이렇게 적어 보시길 바랍니다</span><button type="button" class="cl" aria-label="사용법 닫기">×</button></div><div class="mk" aria-hidden="true"><span class="ty"></span></div><span class="to" aria-hidden="true"></span><p>누르면 입력칸에 넣어 드립니다. 애매하면 어디에 기록할지 묻고, 고른 곳은 이 기기에 기억해 다음에는 바로 보냅니다.</p><div class="ls"></div><p class="mf"><button type="button" class="ds-qa-how" data-mem-clear="1">고른 곳 기억 지우기</button></p>';
    lede.parentNode.insertBefore(dm, lede.nextSibling); lede.parentNode.insertBefore(msg, lede.nextSibling); lede.parentNode.insertBefore(f, lede.nextSibling);
    var inp = f.querySelector('input');
    f.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(pt); go(inp.value); });
    inp.addEventListener('input', function () { clearTimeout(pt); pt = setTimeout(function () { if (!busy) preview(inp.value); }, 180); });
    inp.addEventListener('focus', function () { if (!ls('ds.qa.tut')) demo(true); });
    f.addEventListener('click', function (e) {
      var mb = e.target.closest('[data-qa-mic]'); if (mb) { mic(mb, inp); return; }
      if (e.target.closest('[data-qa-cam]')) { micStop(); photo(); }
    });
    msg.addEventListener('click', function (e) {
      if (e.target.closest('[data-mic-ok]')) { ls('ds.qa.mic', '1'); var mb2 = f.querySelector('[data-qa-mic]'); if (mb2) mic(mb2, inp); return; }
      if (e.target.closest('.ds-qa-how')) { demo(); return; }
      var u = e.target.closest('.ds-qa-undo'); if (u && H().sb) { u.disabled = true; var ids = String(u.getAttribute('data-ids') || '').split(',').filter(Boolean); H().sb.from('ds_calendar_items').delete().in('id', ids).then(function (r) { say(r.error ? '되돌리지 못했습니다. 메모판이나 캘린더에서 지워 주시길 바랍니다.' : '방금 넣은 것을 지웠습니다.'); if (!r.error) ls('ds.qa.last', null); }); }
    });
    dm.addEventListener('click', function (e) {
      if (e.target.closest('.cl')) { demo(false); return; }
      if (e.target.closest('[data-mem-clear]')) { var n0 = memAll().length; ls(MEMK, null); e.target.closest('[data-mem-clear]').textContent = n0 ? '기억 ' + n0 + '개를 지웠습니다' : '지울 기억이 없습니다'; return; }
      var b = e.target.closest('[data-ex]'); if (b) { inp.value = b.getAttribute('data-ex'); preview(inp.value); demo(false); try { inp.focus(); } catch (x) {} }
    });
    window.addEventListener('pageshow', function () { setBusy(false); say(base()); });
    setTimeout(firstRun, 600); setTimeout(todayMap, 900);
    return true;
  }
  /**/
  var CORE = classify;
  function useEn() { if (window.DS_QA_EN) { classify = window.DS_QA_EN.wrap(CORE); if (window.DS_QA) window.DS_QA.classify = classify; } }
  if (/^\/en(\/|$)/.test(location.pathname)) {
    if (window.DS_QA_EN) useEn();
    else { try { var qe = document.createElement('script'); qe.src = '/en/datasmith-qa-en.js'; qe.onload = useEn; document.head.appendChild(qe); } catch (e) {} }
  }
  window.DS_QA = { classify: classify, _core: function (r, o) { return CORE(r, o); }, _useEn: useEn, go: go, mount: mount, _fix: fix, _when: when, _norm: normNum, _mem: { put: memPut, apply: memApply }, _photo: fromPhoto };
  function boot() { var n = 0; (function t() { if (!mount() && ++n < 60) setTimeout(t, 250); })(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('ds:home-ready', function () { setTimeout(mount, 50); });
})();
