/* 지병 목록 · 지병과 기록을 함께 본 참고 안내(2026-11-27 대표 「부모님에 지병을 지정 · 지병과 기록들 간의 분석으로 참고용 유의사항 · 반려동물도 같은 로직 · 공개 데이터에 있는 지병 모두」)
   · 사람: 한국표준질병사인분류(KCD-8)와 질병관리청 국가건강정보포털의 만성질환 분류를 따라 고를 수 있게 묶었습니다. 목록에 없으면 직접 적습니다.
   · 반려동물: 개 · 고양이에게 흔히 오래 관리하는 질환을 묶었습니다(공식 국가 목록이 없어 수의학 교과 분류 이름을 따름). 목록에 없으면 직접 적습니다.
   · 분석은 진단이 아닙니다. 고른 지병과 관련된 기록만 골라 그 사람(그 아이)의 평소와 견줘 달라진 흐름 · 기록 공백 · 복약 체크 빠짐을 「참고」로 알려 드립니다.
     정상 · 위험을 판정하지 않고, 약 · 양을 권하지 않으며, 의료진 · 동물병원과 상의하시길 권하는 말로 맺습니다(scripts/check-signals.js 가 말투를 점검).
   · 계산은 모두 이 기기 안에서 합니다. DS_COND.list(kind) · picker(kind, 고른 것, 끝나면) · analyze(kind, 지병, 기록, 이름) */
(function () {
  if (window.DS_COND) return;
  var DAY = 864e5;
  /* 묶음: [묶음 이름, 볼 기록(f), 기록 팁, [지병 이름…]] — f: bp 혈압 · sugar 혈당 · weight 체중 · med 복약 · meal 식사 · sleep 수면 · water 물 · urine 소변 · cough 기침 · itch 긁기 · vomit 구토 · seize 경련 · stool 무른 변 · walk 산책 */
  var HUMAN = [
    ['심장 · 혈관', 'bp weight med sleep', '혈압과 체중을 같은 시각에 기록해 두면 진료 때 흐름을 보여 드리기 좋습니다.', ['고혈압', '저혈압', '협심증', '심근경색(이력)', '심부전', '심방세동', '부정맥', '심장 판막 질환', '심근병증', '말초동맥 질환', '하지정맥류', '대동맥류', '폐동맥 고혈압', '심장 스텐트 · 우회술 이력', '기립성 저혈압']],
    ['뇌혈관 · 신경', 'bp sleep meal med weight', '식사 · 수면 기록과 하루 메모를 함께 남기면 평소와 달라진 날을 찾기 쉽습니다.', ['뇌경색', '뇌출혈', '일과성 허혈 발작', '뇌졸중 후유증', '알츠하이머 치매', '혈관성 치매', '기타 치매', '경도 인지장애', '파킨슨병', '뇌전증', '편두통', '말초 신경병증', '대상포진 후 신경통', '본태성 떨림', '다발성 경화증', '근위축성 측삭경화증(루게릭병)', '척수 손상 후유증', '수두증']],
    ['내분비 · 대사', 'sugar weight meal med', '혈당은 측정 때(공복 · 식후)를 함께 기록하면 흐름을 견주기 좋습니다.', ['2형 당뇨병', '1형 당뇨병', '당뇨병 전단계', '이상지질혈증(고지혈증)', '갑상선 기능 저하증', '갑상선 기능 항진증', '갑상선 결절', '비만', '통풍', '고요산혈증', '대사증후군', '부신 기능 저하증', '쿠싱 증후군', '골감소증']],
    ['호흡기', 'sleep weight med', '숨찬 정도 · 기침은 하루 메모로, 잠은 수면 기록으로 남기시길 권합니다.', ['만성 폐쇄성 폐질환(COPD)', '천식', '기관지 확장증', '간질성 폐질환(폐섬유증)', '폐결핵(이력)', '수면 무호흡증', '만성 기관지염', '알레르기 비염', '만성 부비동염']],
    ['콩팥 · 비뇨기', 'weight bp meal med sleep', '체중 · 혈압 기록과 식사량을 함께 남기면 진료 때 도움이 됩니다.', ['만성 콩팥병', '투석 중', '신장 이식(이력)', '전립선 비대증', '과민성 방광', '요실금', '신장 결석', '반복되는 요로 감염', '신증후군']],
    ['소화기 · 간', 'meal weight med', '식사량과 체중을 꾸준히 기록하면 평소와 달라진 흐름을 보기 쉽습니다.', ['위식도 역류 질환', '만성 위염', '소화성 궤양', '과민성 장 증후군', '크론병', '궤양성 대장염', '만성 변비', '지방간', '만성 B형 간염', '만성 C형 간염', '간경변', '담석증', '만성 췌장염', '위 절제(이력)']],
    ['근골격 · 관절', 'weight sleep med', '통증이 심한 날은 하루 메모로, 잠은 수면 기록으로 남기시길 권합니다.', ['무릎 골관절염', '고관절 골관절염', '손 관절염', '류마티스 관절염', '골다공증', '척추관 협착증', '허리 디스크(추간판 탈출증)', '목 디스크', '오십견(유착성 관절낭염)', '근감소증', '섬유근육통', '강직성 척추염', '골절(이력)', '인공 관절(이력)']],
    ['정신 · 정서', 'sleep meal med', '잠 · 식사 기록과 기분 메모를 함께 남기면 흐름을 살펴보기 좋습니다.', ['우울증', '불안 장애', '공황 장애', '불면증', '양극성 장애', '조현병', '알코올 사용 장애', '외상 후 스트레스 장애']],
    ['눈 · 귀 · 치아', 'med meal', '안약 · 보청기 관리는 복약 체크와 하루 메모로 남길 수 있습니다.', ['백내장', '녹내장', '황반변성', '당뇨 망막병증', '안구 건조증', '노인성 난청', '이명', '어지럼증(전정 기관)', '치주 질환', '틀니 사용']],
    ['피부', 'med sleep', '가려움으로 잠을 설친 날은 수면 기록에 함께 남기시길 권합니다.', ['아토피 피부염', '건선', '만성 두드러기', '욕창', '대상포진(이력)', '지루 피부염']],
    ['혈액 · 면역', 'med weight', '복약 체크와 병원 일정 기록을 꾸준히 남기시길 권합니다.', ['빈혈', '혈소판 감소증', '항응고제 복용 중', '루푸스', '쇼그렌 증후군', '혈관염', 'HIV 감염']],
    ['암(치료 중 · 치료 후)', 'weight meal sleep med', '체중 · 식사량 · 잠 기록이 진료 때 흐름을 보여 드리는 데 도움이 됩니다.', ['위암', '대장암', '폐암', '간암', '유방암', '전립선암', '갑상선암', '췌장암', '방광암', '자궁암 · 난소암', '혈액암(백혈병 · 림프종 · 골수종)', '기타 암']],
    ['생활 · 기능', 'meal weight sleep', '식사량 · 체중을 꾸준히 기록하시길 권합니다.', ['낙상(이력)', '삼킴 장애', '영양 부족', '거동 불편', '배뇨 · 배변 도움 필요', '시력 · 청력 저하로 생활 도움 필요']]
  ];
  var PET = [
    ['심장', 'weight cough walk med', '기침 · 산책 시간 · 체중을 꾸준히 기록하면 진료 때 흐름을 보여 드리기 좋습니다.', ['이첨판 폐쇄 부전증(MMVD)', '확장성 심근병증', '비대성 심근병증(고양이)', '심장사상충 감염(이력)', '부정맥', '선천성 심장 질환']],
    ['신장 · 비뇨', 'water urine weight vomit med', '마신 물 · 소변 횟수와 체중을 함께 기록하시길 권합니다.', ['만성 신장병', '방광 결석 · 요로 결석', '특발성 방광염(고양이)', '요실금', '반복되는 요로 감염', '단백뇨']],
    ['내분비', 'water urine weight med', '마신 물 · 소변 횟수 · 체중을 같은 때에 기록해 두시길 권합니다.', ['당뇨병', '쿠싱 증후군(부신피질 기능 항진증)', '애디슨병(부신피질 기능 저하증)', '갑상선 기능 저하증(개)', '갑상선 기능 항진증(고양이)']],
    ['관절 · 뼈 · 신경', 'walk weight med seize', '산책 시간 · 걷는 모습 메모와 체중을 함께 남기시길 권합니다.', ['슬개골 탈구', '고관절 이형성증', '퇴행성 관절염', '전십자인대 손상', '추간판 질환(디스크)', '뇌전증(경련)', '인지 기능 장애', '전정 질환', '레그-페르테스병']],
    ['피부 · 귀', 'itch med', '긁기 · 핥기 기록과 부위를 남기면 흐름을 보기 쉽습니다.', ['아토피 피부염', '식이 알레르기', '만성 외이염', '지루 피부염', '반복되는 농피증', '탈모증']],
    ['소화기 · 간', 'vomit stool weight med', '구토 · 변 상태와 체중을 함께 기록하시길 권합니다.', ['만성 췌장염', '염증성 장 질환', '만성 장염', '거대식도증', '간 질환(간 수치 상승)', '간문맥 단락', '식이 민감']],
    ['호흡기', 'cough walk weight med', '기침 · 재채기와 산책 중 숨찬 모습을 기록하시길 권합니다.', ['기관 허탈', '단두종 기도 증후군', '고양이 천식', '만성 기관지염', '만성 비염']],
    ['눈 · 치아', 'med itch', '안약 · 양치 같은 관리는 투약 체크와 메모로 남길 수 있습니다.', ['백내장', '녹내장', '안구 건조증(건성 각결막염)', '치주 질환', '체리아이(제3안검 탈출)']],
    ['혈액 · 면역 · 기타', 'weight vomit med', '체중과 투약 체크를 꾸준히 기록하시길 권합니다.', ['빈혈', '면역 매개성 질환', '고양이 면역 결핍(FIV)', '고양이 백혈병(FeLV)', '종양(치료 중 · 치료 후)', '비만']]
  ];
  var CHILD = [
    ['피부 · 알레르기', 'fever med sleep', '가려움으로 잠을 설친 날과 바른 약을 함께 기록하시길 권합니다.', ['아토피 피부염', '식품 알레르기', '알레르기 비염', '두드러기 반복', '접촉 피부염']],
    ['호흡기', 'fever med sleep', '열 · 기침이 있던 날과 먹인 약을 함께 기록하시길 권합니다.', ['천식', '모세기관지염 반복', '크룹 반복', '중이염 반복', '편도 · 아데노이드 비대']],
    ['심장 · 혈액', 'weight med', '체중(성장)과 투약 기록을 꾸준히 남기시길 권합니다.', ['선천성 심장 질환', '빈혈', '혈우병', '가와사키병(이력)']],
    ['신경 · 발달', 'fever med sleep weight', '열이 난 날 · 잠 · 투약을 함께 기록해 두면 진료 때 보여 드리기 좋습니다.', ['열성 경련(이력)', '뇌전증', '발달 지연', '자폐 스펙트럼', '주의력 결핍 과잉행동(ADHD)', '뇌성마비']],
    ['소화 · 성장', 'weight med', '수유 · 이유식 양과 체중(성장) 기록을 꾸준히 남기시길 권합니다.', ['위식도 역류', '만성 변비', '우유 단백 알레르기', '저체중 · 성장 지연', '이른둥이(미숙아)', '저체중 출생']],
    ['내분비 · 기타', 'weight med fever', '투약 체크와 체중(성장)을 꾸준히 기록하시길 권합니다.', ['1형 당뇨병', '갑상선 질환', '선천성 대사 이상', '반복되는 요로 감염', '청력 저하', '사시 · 약시', '다운 증후군']]
  ];
  var FN = { bp: '혈압', sugar: '혈당', weight: '체중', med: '복약', meal: '식사', sleep: '잠', water: '마신 물', urine: '소변', cough: '기침', itch: '긁기 · 핥기', vomit: '구토', seize: '경련', stool: '무른 변', walk: '산책', fever: '38℃ 이상 체온' };
  function groups(kind) { return kind === 'pet' ? PET : kind === 'child' ? CHILD : HUMAN; }
  function find(kind, name) { var G = groups(kind); for (var i = 0; i < G.length; i++) if (G[i][3].indexOf(name) >= 0) return { g: G[i][0], f: G[i][1].split(' '), tip: G[i][2] }; return null; }
  function list(kind) { var out = []; groups(kind).forEach(function (g) { g[3].forEach(function (n) { out.push({ n: n, g: g[0] }); }); }); return out; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- 고르기 창 ---------- */
  function picker(kind, cur, done) {
    var sel = {}; (cur || []).forEach(function (n) { sel[n] = 1; }); var q = '';
    var old = document.getElementById('dc-pick'); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'dc-pick'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '지병 고르기');
    function body() {
      var G = groups(kind), qq = q.replace(/\s/g, '');
      var known = {}; list(kind).forEach(function (x) { known[x.n] = 1; });
      var mine = Object.keys(sel).filter(function (n) { return !known[n]; });
      return G.map(function (g) { var L = g[3].filter(function (n) { return !qq || n.replace(/\s/g, '').indexOf(qq) >= 0; }); if (!L.length) return '';
        return '<div class="dc-g"><b>' + esc(g[0]) + '</b><div class="dc-cs">' + L.map(function (n) { return '<button type="button" data-dc="' + esc(n) + '"' + (sel[n] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(n) + '</button>'; }).join('') + '</div></div>'; }).join('')
        + (mine.length ? '<div class="dc-g"><b>직접 적은 것</b><div class="dc-cs">' + mine.map(function (n) { return '<button type="button" data-dc="' + esc(n) + '" class="on" aria-pressed="true">' + esc(n) + ' ×</button>'; }).join('') + '</div></div>' : '');
    }
    function draw() {
      var n = Object.keys(sel).length;
      w.innerHTML = '<div class="dc-bg" data-dc-x="1"></div><div class="dc-card"><div class="dc-h"><b>지병 고르기</b><button type="button" class="dc-x" data-dc-x="1" aria-label="닫기">✕</button></div>'
        + '<p class="dc-s">' + (kind === 'human' ? '오래 관리하고 계신 질환을 고르시길 바랍니다.' : '오래 관리하고 있는 질환을 고르시길 바랍니다.') + ' 고른 지병과 관련된 기록의 흐름을 참고로 보여 드리며, 진단하지 않습니다.</p>'
        + '<input id="dcQ" type="search" placeholder="찾기 · 목록에 없으면 적고 「추가」" value="' + esc(q) + '" autocomplete="off"><div class="dc-add"><button type="button" data-dc-add="1">「' + esc(q || '…') + '」 추가</button></div>'
        + '<div class="dc-list">' + body() + '</div>'
        + '<div class="dc-f"><span>' + n + '개 고름</span><button type="button" data-dc-save="1">저장</button></div></div>';
      var i = w.querySelector('#dcQ'); i.oninput = function () { q = i.value; var L = w.querySelector('.dc-list'); L.innerHTML = body(); w.querySelector('[data-dc-add]').textContent = '「' + (q || '…') + '」 추가'; };
    }
    w.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-dc],[data-dc-x],[data-dc-save],[data-dc-add]'); if (!t) return;
      if (t.hasAttribute('data-dc-x')) { w.remove(); return; }
      if (t.hasAttribute('data-dc-save')) { w.remove(); done(Object.keys(sel)); return; }
      if (t.hasAttribute('data-dc-add')) { var v = q.trim().slice(0, 30); if (!v) return; sel[v] = 1; q = ''; draw(); return; }
      var k = t.getAttribute('data-dc'); if (sel[k]) delete sel[k]; else sel[k] = 1; t.classList.toggle('on', !!sel[k]); t.setAttribute('aria-pressed', String(!!sel[k])); w.querySelector('.dc-f span').textContent = Object.keys(sel).length + '개 고름';
      if (!find(kind, k) && !sel[k]) t.remove();
    });
    draw(); document.body.appendChild(w);
  }

  /* ---------- 분석 ----------
     R: { bp:[{t,s,d}], sugar:[{t,v}], weight:[{t,v}], meal:[{t,low}], sleep:[{t,bad}], water:[{t,v}], urine:[t], cough:[t], itch:[t], vomit:[t], seize:[t], stool:[t], walk:[{t,v}], med: { plan: 하루 정한 횟수, days: { 'YYYY-M-D': 체크 수 } } } */
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function avg(a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }
  function win(arr, from, to) { var n = Date.now(); return (arr || []).filter(function (x) { var t = typeof x === 'number' ? x : x.t; return t >= n - from * DAY && t < n - to * DAY; }); }
  function perDay(arr, from, to) { var L = win(arr, from, to); return L.length / (from - to); }
  function analyze(kind, conds, R, who) {
    R = R || {}; var sig = [], card = [], seen = {}, isPet = kind === 'pet';
    var V = isPet ? '동물병원' : '의료진';
    (conds || []).forEach(function (cn) {
      var c = find(kind, cn), obs = [];
      var fs = c ? c.f : (isPet ? ['weight', 'med'] : ['weight', 'med', 'meal']);
      fs.forEach(function (f) {
        var key = f + ':' + cn, o = null;
        if ((f === 'weight' || f === 'bp' || f === 'sugar' || f === 'water' || f === 'walk') && (R[f] || []).length) {
          var val = function (x) { return f === 'bp' ? x.s : x.v; };
          var now = win(R[f], 7, 0).map(val), base = win(R[f], 37, 7).map(val);
          if (f === 'walk') { now = [win(R[f], 7, 0).reduce(function (s, x) { return s + (+x.v || 0); }, 0) / 7]; base = [win(R[f], 37, 7).reduce(function (s, x) { return s + (+x.v || 0); }, 0) / 30]; if (!win(R[f], 7, 0).length || win(R[f], 37, 7).length < 5) now = []; }
          if (f === 'water') {   /* 물은 기록한 날만으로 하루 평균(2026-11-29 — 기록하지 않은 날을 0ml로 세어 부풀리던 것 고침) */
            var dd = function (L) { var o = {}; L.forEach(function (x) { var k = new Date(x.t).toDateString(); o[k] = (o[k] || 0) + (+x.v || 0); }); return Object.keys(o).map(function (k) { return o[k]; }); };
            var nd = dd(win(R[f], 7, 0)), bdd = dd(win(R[f], 37, 7)); now = nd.length >= 3 ? [avg(nd)] : []; base = bdd.length >= 5 ? [avg(bdd)] : []; }
          if (now.length >= (f === 'water' || f === 'walk' ? 1 : 2) && base.length >= 1 && avg(base) > 0) {
            var a = avg(now), b = avg(base), d = a - b, pct = Math.round(d / b * 100);
            var TH = { weight: 3, bp: 0, sugar: 15, water: 25, walk: 30 }[f];
            var hit = f === 'bp' ? Math.abs(d) >= 10 : Math.abs(pct) >= TH && (f !== 'walk' || pct < 0);
            if (hit) {
              var unit = { weight: 'kg', bp: 'mmHg', sugar: 'mg/dL', water: 'ml', walk: '분' }[f];
              var txt = f === 'bp' ? '최근 7일 수축기 혈압 평균이 평소(그 전 30일)보다 ' + Math.round(Math.abs(d)) + 'mmHg ' + (d > 0 ? '높게' : '낮게') + ' 기록되었습니다'
                : '최근 7일 ' + FN[f] + (f === 'water' ? ' 하루 평균(기록한 날)' : f === 'walk' ? ' 하루 평균' : ' 평균') + '이 평소(그 전 30일)보다 ' + Math.abs(pct) + '% ' + (d > 0 ? '늘었습니다' : '줄었습니다') + ' (' + (Math.round(b * 10) / 10) + unit + ' → ' + (Math.round(a * 10) / 10) + unit + ')';
              o = { t: txt, lv: 'n' };
            }
          }
          if (!o && (f === 'bp' || f === 'sugar' || f === 'weight') && !win(R[f], 14, 0).length && win(R[f], 60, 14).length >= 3) o = { t: '최근 14일 동안 ' + FN[f] + ' 기록이 없습니다. 지병과 함께 보려면 꾸준히 남겨 두시길 권합니다', lv: 'g' };
        } else if (f === 'med' && R.med && R.med.plan > 0) {
          var miss = 0; for (var i = 1; i <= 7; i++) { var k = dk(Date.now() - i * DAY); if ((R.med.days[k] || 0) < R.med.plan) miss++; }
          if (miss >= 3) o = { t: '지난 7일 가운데 ' + miss + '일은 정해 둔 ' + (isPet ? '투약' : '복약') + ' 체크가 다 채워지지 않았습니다', lv: 'n' };
        } else if (f === 'meal' || f === 'sleep') {
          var bad = win(R[f], 7, 0).filter(function (x) { return f === 'meal' ? x.low : x.bad; }).length;
          if (bad >= 3) o = { t: '최근 7일 동안 ' + (f === 'meal' ? '식사를 조금 드시거나 거르신 기록이 ' : '자주 깨거나 뒤척인 잠 기록이 ') + bad + '번 있었습니다', lv: 'n' };
        } else if (['urine', 'cough', 'itch', 'vomit', 'seize', 'stool', 'fever'].indexOf(f) >= 0 && (R[f] || []).length) {
          var n7 = win(R[f], 7, 0).length, b7 = perDay(R[f], 37, 7) * 7;
          if ((f === 'seize' && n7 >= 1) || (f === 'fever' && n7 >= 2) || (n7 >= 3 && n7 >= b7 * 1.5 + 1)) o = { t: '최근 7일 ' + FN[f] + ' 기록이 ' + n7 + '번으로, 평소 7일 ' + (Math.round(b7 * 10) / 10) + '번보다 많았습니다', lv: f === 'seize' ? 'a' : 'n' };
        }
        if (o) {
          obs.push(o.t);
          if (!seen[f] && o.lv !== 'g') { seen[f] = 1; sig.push({ key: 'cond:' + f + ':' + dk(Date.now()), type: 'cond.' + f, kind: 'trend', level: o.lv === 'a' ? 'a' : 'n', notify: o.lv === 'a',
            title: o.t + '.', body: '지병(' + cn + ')과 관련해 살펴볼 만한 흐름입니다. 기록을 바탕으로 한 참고이며, 이어진다면 ' + V + '과 상의해 보시길 권합니다.', ev: [cn] }); }
        }
      });
      card.push({ n: cn, g: c ? c.g : '직접 적은 지병', tip: c ? c.tip : (isPet ? '관련된 증상은 행동 기록과 메모로, 투약은 투약 체크로 남기시길 권합니다.' : '관련된 증상은 하루 메모로, 복약은 복약 체크로 남기시길 권합니다.'), f: fs.map(function (x) { return FN[x]; }), obs: obs });
    });
    return { sig: sig, card: card };
  }
  /* 보고서 카드(서비스 공통 모양) */
  function cardHtml(res, kind) {
    if (!res || !res.card.length) return '';
    return '<div class="card dc-rep" data-fold-label="지병과 기록"><div class="row"><b style="font-size:15px">지병과 기록 · 참고</b><span class="sub">' + res.card.length + '개</span></div>'
      + res.card.map(function (c) { return '<div class="dc-it"><div class="dc-ih"><b>' + esc(c.n) + '</b><small>' + esc(c.g) + '</small></div><div class="dc-fs">' + c.f.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>'
        + (c.obs.length ? c.obs.map(function (o) { return '<p class="dc-ob">' + esc(o) + '</p>'; }).join('') : '<p class="dc-ok">관련 기록에서 평소와 크게 달라진 흐름은 보이지 않았습니다.</p>') + '<p class="dc-tip">' + esc(c.tip) + '</p></div>'; }).join('')
      + '<p class="dc-note">고른 지병과 관련된 기록을 그 ' + (kind === 'human' ? '분' : '아이') + '의 평소와 견준 참고이며 진단이 아닙니다. 기록이 늦거나 빠지면 결과가 달라질 수 있습니다. 건강 상태는 ' + (kind === 'pet' ? '동물병원' : '의료진') + '과 상의하시길 바랍니다.</p></div>';
  }
  var st = document.createElement('style');
  st.textContent = '#dc-pick{position:fixed;inset:0;z-index:2147482200;display:flex;align-items:flex-end;justify-content:center}#dc-pick .dc-bg{position:absolute;inset:0;background:rgba(31,27,22,.45)}#dc-pick .dc-card{position:relative;width:100%;max-width:560px;max-height:88vh;display:flex;flex-direction:column;gap:10px;background:var(--u-surf,#fff);color:var(--u-ink);border-radius:24px 24px 0 0;padding:18px 16px calc(14px + env(safe-area-inset-bottom))}'
    + '#dc-pick .dc-h{display:flex;justify-content:space-between;align-items:center}#dc-pick .dc-h b{font-size:18px}#dc-pick .dc-x{width:40px;height:40px;border-radius:50%;border:1px solid var(--u-hair2);background:transparent;color:var(--u-ink);cursor:pointer}#dc-pick .dc-s{margin:0;font-size:13px;color:var(--u-mid);line-height:1.55}'
    + '#dc-pick input{width:100%;box-sizing:border-box;min-height:44px;border:1.5px solid var(--u-hair2);border-radius:12px;padding:0 12px;font:inherit;font-size:15px;background:var(--u-surf);color:var(--u-ink)}#dc-pick .dc-add button{border:0;background:transparent;color:var(--u-acc);font:inherit;font-size:13px;font-weight:800;cursor:pointer;padding:0}'
    + '#dc-pick .dc-list{flex:1;overflow:auto;display:flex;flex-direction:column;gap:12px}#dc-pick .dc-g b{display:block;font-size:13px;color:var(--u-mid);margin-bottom:6px}#dc-pick .dc-cs{display:flex;flex-wrap:wrap;gap:6px}#dc-pick .dc-cs button{min-height:36px;padding:0 12px;border-radius:999px;border:1.5px solid var(--u-hair2);background:var(--u-surf);font:inherit;font-size:13.5px;color:var(--u-ink);cursor:pointer}#dc-pick .dc-cs button.on{background:var(--u-acc);border-color:var(--u-acc);color:var(--u-on,#fff);font-weight:700}'
    + '#dc-pick .dc-f{display:flex;align-items:center;gap:10px}#dc-pick .dc-f span{flex:1;font-size:13px;color:var(--u-mid)}#dc-pick .dc-f button{min-height:48px;padding:0 28px;border-radius:14px;border:0;background:var(--u-ink);color:var(--u-surf);font:inherit;font-weight:800;cursor:pointer}'
    + '.dc-rep{display:flex;flex-direction:column;gap:10px}.dc-it{display:flex;flex-direction:column;gap:6px;padding:10px 0;border-top:1px solid var(--u-hair)}.dc-ih{display:flex;align-items:baseline;gap:8px}.dc-ih b{font-size:15px}.dc-ih small{font-size:12px;color:var(--u-mid)}.dc-fs{display:flex;flex-wrap:wrap;gap:4px}.dc-fs span{font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:999px;background:var(--u-soft,#F0E2DB);color:var(--u-acc)}'
    + '.dc-ob{margin:0;font-size:13.5px;line-height:1.55;padding:8px 10px;border-radius:10px;background:color-mix(in srgb,var(--u-acc,#A8432F) 8%,transparent)}.dc-ok{margin:0;font-size:13px;color:var(--u-mid)}.dc-tip{margin:0;font-size:12.5px;color:var(--u-ink2);line-height:1.5}.dc-note{margin:0;font-size:11.5px;color:var(--u-mid);line-height:1.5}'
    + '.dc-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.dc-chips span{font-size:12.5px;font-weight:700;padding:5px 10px;border-radius:999px;background:var(--u-soft,#F0E2DB);color:var(--u-acc)}';
  (document.head || document.documentElement).appendChild(st);
  window.DS_COND = { list: list, find: find, picker: picker, analyze: analyze, cardHtml: cardHtml, FN: FN };
})();
