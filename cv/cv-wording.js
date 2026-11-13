/* CV — 이력서 표현 점검 (v3.15.7, 2026-11-13 대표 지시)
   소개·설명·주요 성과를 적는 칸 아래에, 적은 글을 그대로 비춰 보여 주며
   · 바꾸면 좋은 표현 → 빨간색 + 바꿀 말 추천
   · 좋은 표현(숫자로 적은 성과, 행동을 밝힌 동사) → CV 색
   으로 표시합니다.
   기준: 채용 안내서·이력서 작성 가이드에서 널리 권하는 원칙(구체적 행동 + 숫자 결과, 모호한 말·상투어·구어체 피하기)을
   규칙으로 옮긴 것입니다. 합격자 자료를 통계 낸 것이 아니며 합격을 보장하지 않습니다(참고용).
   AI 모델을 쓰지 않고 이 기기에서만 계산합니다. 적은 글은 어디로도 보내지 않습니다. 글은 이용자가 「바꾸기」를 누를 때만 바뀝니다. */
(function () {
  'use strict';
  var IDS = { 'pf-summary': 1, 'it-desc': 1, 'it-hl': 1 };

  /* 바꾸면 좋은 표현: [정규식, 이유, 추천, (선택) 바로 바꿀 말] */
  var BAD = [
    [/열심히|최선을 다(?:해|하여|했|하였|하겠)\S*|노력(?:했|하였|하겠|해 왔|하고 있)\S*|성실(?:히|하게)/g, '얼마나 했는지 알 수 없는 말입니다', '한 일과 결과를 숫자로 적어 보시길 바랍니다. 예: 「주 3회 고객 응대, 재문의율 15% 감소」'],
    [/다양한|여러 ?가지|많은|다수의|수많은|각종/g, '몇 개인지 알 수 없습니다', '실제 개수로 바꿔 보시길 바랍니다. 예: 「다양한 프로젝트」 → 「프로젝트 5건」'],
    [/등등|기타 등등|이것저것/g, '끝을 흐리는 말입니다', '중요한 것만 골라 이름을 적어 주시길 바랍니다'],
    [/(?:업무를? )?(?:도왔|도와|보조했|보조하였|보조 업무|서포트했|서포트하였)\S*/g, '내 몫이 작아 보입니다', '직접 맡은 부분을 밝혀 보시길 바랍니다. 예: 「자료 조사와 초안 작성을 담당」'],
    [/참여(?:했|하였|함)\S*/g, '무엇을 했는지 드러나지 않습니다', '맡은 역할을 적어 보시길 바랍니다. 예: 「참여했습니다」 → 「결제 화면 설계를 담당했습니다」'],
    [/(?:인|한|할|된|은|는) ?것 같(?:습니다|아요|음|다)|(?:라고|다고) 생각(?:합니다|해요|함)|(?:한|하는) 편입니다/g, '자신 없어 보이는 말투입니다', '단정해서 적어 보시길 바랍니다. 예: 「향상된 것 같습니다」 → 「향상했습니다」'],
    [/나름(?:대로)?|어느 ?정도|약간|조금|그럭저럭|웬만큼/g, '성과를 스스로 낮추는 말입니다', '빼거나 숫자로 바꿔 보시길 바랍니다'],
    [/책임감이? ?(?:강|있)\S*|성실한|열정적\S*|열정을? ?(?:가지|갖)\S*|꼼꼼한|긍정적인|적극적인|도전적인|소통 ?능력이? ?(?:뛰어|좋)\S*|친화력이? ?(?:좋|뛰어)\S*/g, '누구나 쓰는 말이라 눈에 남지 않습니다', '그 성격이 드러난 일을 하나 적어 보시길 바랍니다. 예: 「책임감이 강함」 → 「마감 12건을 모두 기한 안에 납품」'],
    [/배우고 싶\S*|배우겠습니다|성장하고 싶\S*|성장하겠습니다|경험을? 쌓고 싶\S*/g, '받고 싶은 것만 적혀 있습니다', '회사에 보탤 수 있는 것을 적어 보시길 바랍니다. 예: 「○○ 경험으로 △△ 업무에 바로 기여」'],
    [/잘 ?(?:합니다|해요|함|다룹니다|다룸|씁니다)|능숙(?:합니다|함)|자신 ?있습니다/g, '수준을 알 수 없습니다', '써 본 기간이나 만든 결과로 적어 보시길 바랍니다. 예: 「엑셀을 잘합니다」 → 「엑셀 피벗·함수로 월간 보고서 자동화」'],
    [/부족하지만|부족한 점이? 많\S*|미숙하지만|경험은? 없지만|잘은? 모르지만|서툴지만/g, '약점을 먼저 꺼내는 말입니다', '빼고, 할 수 있는 것부터 적어 보시길 바랍니다'],
    [/최고의|완벽(?:한|하게)|누구보다|무엇이든|뭐든지?/g, '근거 없이 큰 말입니다', '근거가 되는 결과로 바꿔 보시길 바랍니다'],
    [/했어요|했구요|했고요|했음|했었음|하였음|있음\b|ㅎㅎ|ㅋㅋ|ㅠㅠ|\^\^/g, '이력서에는 가벼운 말투입니다', '「~했습니다」나 명사로 끝맺어 보시길 바랍니다. 예: 「매출 20% 향상」'],
    [/진짜|엄청|되게|완전|너무|굉장히|매우 많이/g, '말할 때 쓰는 강조어입니다', '빼고 숫자로 보여 주시길 바랍니다'],
    [/알바/g, '줄임말입니다', '「아르바이트」로 적어 주시길 바랍니다', '아르바이트'],
    [/스펙/g, '속어에 가깝습니다', '「경력」 「자격」처럼 풀어 적어 주시길 바랍니다'],
    [/(?:^|[\s,.])(?:저는|제가|저의)(?=\s)/g, '이력서에서는 주어를 보통 뺍니다', '「저는 ~를 했습니다」 → 「~를 했습니다」'],
    [/\b(?:responsible for|helped(?: with| to)?|worked on|assisted(?: with| in)?|participated in|various|many|a lot of|hard[- ]?working|team player|detail[- ]oriented)\b/gi, '뜻이 약하거나 흔한 표현입니다', 'Led · Built · Delivered · Reduced 처럼 한 일을 밝히는 동사와 숫자로 바꿔 보시길 바랍니다']
  ];
  /* 좋은 표현: [정규식, 칭찬] */
  var GOOD = [
    [/\d[\d,.]*\s?(?:%p|%|퍼센트|배|건|명|개월|개사|개국|개|회|위|억 ?원?|천만 ?원?|만 ?원|원|시간|분|일|주|년|점)(?:\s?(?:→|->|에서)\s?\d[\d,.]*\s?(?:%|배|건|명|개|회|위|억 ?원?|만 ?원|원|시간|분|일|개월|년|점)?)?/g, '숫자로 보여 준 결과입니다'],
    [/주도(?:했|하였|하여|해|적으로)?|총괄(?:했|하였)?|리드(?:했|하였)?|개선(?:했|하였)?|달성(?:했|하였)?|초과 달성|구축(?:했|하였)?|설계(?:했|하였)?|기획(?:했|하였)?|개발(?:했|하였)?|도입(?:했|하였)?|출시(?:했|하였)?|런칭(?:했|하였)?|자동화(?:했|하였)?|최적화(?:했|하였)?|절감(?:했|하였)?|단축(?:했|하였)?|향상(?:시켰|했|하였)?|증대(?:했|하였)?|확대(?:했|하였)?|수주(?:했|하였)?|유치(?:했|하였)?|수상(?:했|하였)?|표준화(?:했|하였)?|체계화(?:했|하였)?|분석(?:해|하여)|검증(?:했|하였)?|해결(?:했|하였)?/g, '한 일이 분명히 드러나는 동사입니다'],
    [/\b(?:Led|Built|Launched|Designed|Developed|Delivered|Increased|Reduced|Improved|Automated|Optimized|Achieved|Managed|Created|Drove|Shipped|Won|Saved)\b/g, '한 일이 분명히 드러나는 동사입니다']
  ];

  /* 「이런 문구는 어떨까요?」 — 걸린 말에 맞춰 바꿔 쓸 문구를 추천합니다(2026-11-13 대표 지시).
     [걸린 말 검사, 추천 문구들, 누르면 그 자리에 넣을지]. ○ 는 이용자가 실제 내용으로 채우는 자리입니다(없는 숫자를 지어내지 않게).
     문장 전체를 다시 써야 하는 경우는 넣지 않고 보기로만 보여 줍니다. */
  var SUG = [
    [/^(열심히|성실히|성실하게)$/, ['○개월 동안 꾸준히', '주 ○회 이상', '기한 안에 빠짐없이'], 1],
    [/최선을 다/, ['○건을 기한 안에 마쳤습니다', '목표 대비 ○%를 달성했습니다'], 1],
    [/노력/, ['○를 ○%까지 끌어올렸습니다', '○건을 직접 개선했습니다'], 1],
    [/^(다양한|여러 ?가지|많은|다수의|수많은|각종)$/, ['○건의', '○개 분야의', '○명 규모의'], 1],
    [/도왔|도와|보조|서포트/, ['담당했습니다', '○ 부분을 맡았습니다', '지원해 ○를 ○% 줄였습니다'], 1],
    [/참여/, ['담당했습니다', '설계했습니다', '○ 역할을 수행했습니다'], 1],
    [/것 같|생각|편입니다/, ['「향상된 것 같습니다」 → 「○% 향상되었습니다」', '「잘 맞는다고 생각합니다」 → 「○ 경험이 이 직무와 맞습니다」'], 0],
    [/책임감|성실한|열정|꼼꼼한|긍정적인|적극적인|도전적인|소통|친화력/, ['마감을 ○회 연속 지켰습니다', '오류 ○건을 미리 찾아 고쳤습니다', '○개 부서와 협업해 일정을 ○일 줄였습니다'], 0],
    [/배우|성장|경험을? 쌓/, ['○ 경험을 살려 ○에 기여하겠습니다', '○를 익혀 ○ 업무에 바로 쓰겠습니다'], 1],
    [/^잘|능숙|자신 ?있/, ['○년간 사용했습니다', '○로 ○를 만들었습니다', '○ 자격을 갖고 있습니다'], 1],
    [/최고의|완벽|누구보다|무엇이든|뭐든/, ['「최고의 성과」 → 「목표 대비 ○% 달성」', '「누구보다 빠르게」 → 「평균보다 ○일 빠르게」'], 0],
    [/했어요|했구요|했고요|했음|했었음|하였음/, ['했습니다'], 1],
    [/^스펙$/, ['경력', '자격', '역량'], 1],
    [/^(responsible for|worked on)$/i, ['Led', 'Built', 'Delivered'], 1],
    [/^(helped( with| to)?|assisted( with| in)?|participated in)$/i, ['Supported', 'Contributed to', 'Drove'], 1]
  ];
  /* 빨간 말을 누르면 고를 수 있는 「대신 쓸 표현」(2026-11-13 대표 지시) — BAD 순서와 같은 번호. '' 는 「빼기」(그 말을 지움).
     ○ 는 이용자가 실제 내용으로 채우는 자리입니다. 문장 전체를 다시 써야 하는 규칙은 비워 두고 안내만 보여 줍니다. */
  var REPL = {
    0: ['꾸준히', '○개월 동안 꾸준히', ''], 1: ['○건의', '○개 분야의', ''], 2: [''], 3: ['담당했습니다', '○ 부분을 맡았습니다'],
    4: ['담당했습니다', '수행했습니다', '설계했습니다'], 6: [''], 9: ['○년간 사용했습니다', '○로 ○를 만들었습니다'], 10: [''],
    11: ['', '목표 대비 ○%'], 12: ['했습니다'], 13: ['', '크게', '눈에 띄게', '○%'], 14: ['아르바이트'], 15: ['경력', '자격', '역량'], 16: [''],
    17: ['Led', 'Built', 'Delivered']
  };
  function choicesFor(h) {
    var c = (REPL[h.rule] || []).slice(), sg = sugFor(h.word);
    if (sg && sg[2]) sg[1].forEach(function (t) { if (c.indexOf(t) < 0) c.push(t); });
    return c.slice(0, 6);
  }
  function sugFor(word) { for (var i = 0; i < SUG.length; i++) if (SUG[i][0].test(word)) return SUG[i]; return null; }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function scan(text) {
    var hits = [], taken = [];
    function free(a, b) { for (var i = 0; i < taken.length; i++) if (a < taken[i][1] && b > taken[i][0]) return false; return true; }
    function run(list, kind) {
      list.forEach(function (r, ri) {
        var re = new RegExp(r[0].source, r[0].flags), m;
        while ((m = re.exec(text))) {
          if (!m[0]) { re.lastIndex++; continue; }
          var raw = m[0], lead = raw.match(/^[\s,.]+/), tail = raw.match(/[\s,.!?)]+$/), a = m.index + (lead ? lead[0].length : 0), b = m.index + raw.length - (tail ? tail[0].length : 0);
          if (b > a && free(a, b)) { taken.push([a, b]); hits.push({ a: a, b: b, kind: kind, why: r[1], alt: r[2] || '', to: r[3] || '', rule: ri, word: text.slice(a, b) }); }
        }
      });
    }
    run(BAD, 'b'); run(GOOD, 'g');
    /* 좋은 표현 바로 뒤에 바꾸면 좋은 말이 붙어 있으면(예: 「향상된 것 같습니다」) 칭찬하지 않습니다 */
    hits = hits.filter(function (g) { return g.kind !== 'g' || !hits.some(function (x) { return x.kind === 'b' && x.a >= g.b && x.a <= g.b + 1; }); });
    hits.sort(function (x, y) { return x.a - y.a; });
    return hits;
  }
  function mirror(text, hits) {
    var out = '', at = 0;
    hits.forEach(function (h, i) {
      out += esc(text.slice(at, h.a)) + (h.kind === 'b'
        ? '<mark class="cvw-b" role="button" tabindex="0" title="누르면 대신 쓸 표현을 고를 수 있습니다" data-cvw-a="' + h.a + '" data-cvw-b="' + h.b + '" data-cvw-r="' + h.rule + '">' + esc(text.slice(h.a, h.b)) + '</mark>'
        : '<mark class="cvw-g" title="' + esc(h.why) + '">' + esc(text.slice(h.a, h.b)) + '</mark>');
      at = h.b;
    });
    return out + esc(text.slice(at));
  }
  function panelFor(ta) {
    var p = ta.nextElementSibling;
    if (p && p.classList && p.classList.contains('cvw')) return p;
    p = document.createElement('div'); p.className = 'cvw'; p.setAttribute('data-ds-new', '2026-11-13'); p.setAttribute('aria-live', 'polite');
    ta.parentNode.insertBefore(p, ta.nextSibling);
    return p;
  }
  function render(ta) {
    var text = ta.value || '', p = panelFor(ta);
    if (text.trim().length < 2) { p.innerHTML = ''; p.hidden = true; return; }
    var hits = scan(text), bad = hits.filter(function (h) { return h.kind === 'b'; }), good = hits.filter(function (h) { return h.kind === 'g'; });
    var hasNum = /\d/.test(text), h = '';
    p.hidden = false;
    h += '<div class="cvw-h"><b>표현 점검</b><span class="cvw-tag">참고용</span><span class="cvw-sum">' +
      (bad.length ? '<i class="cvw-dot b"></i>바꾸면 좋은 표현 ' + bad.length + '곳' : '') + (bad.length && good.length ? ' · ' : '') +
      (good.length ? '<i class="cvw-dot g"></i>좋은 표현 ' + good.length + '곳' : '') + (!bad.length && !good.length ? '표시할 표현이 없습니다' : '') + '</span></div>';
    if (hits.length) h += '<div class="cvw-m">' + mirror(text, hits) + '</div>';
    if (bad.length) {
      var seen = {}, rows = '', anySug = false;
      bad.forEach(function (x) {
        var k = x.rule + '|' + x.word; if (seen[k]) return; seen[k] = 1;
        rows += '<li><span class="cvw-w b" role="button" tabindex="0" title="누르면 대신 쓸 표현을 고를 수 있습니다" data-cvw-a="' + x.a + '" data-cvw-b="' + x.b + '" data-cvw-r="' + x.rule + '">' + esc(x.word) + '</span> <span class="cvw-why">표현 변경을 추천합니다 — ' + esc(x.why) + '.</span><div class="cvw-alt">' + esc(x.alt) + (/[」.]$/.test(x.alt) ? '' : '.') +
          (x.to ? ' <button type="button" class="cvw-btn" data-cvw-from="' + esc(x.word) + '" data-cvw-to="' + esc(x.to) + '">「' + esc(x.to) + '」로 바꾸기</button>' : '') + '</div>';
        var sg = x.to ? null : sugFor(x.word);
        if (sg) {
          anySug = anySug || /○/.test(sg[1].join(''));
          rows += '<div class="cvw-sg"><span class="cvw-q">이런 문구는 어떨까요?</span>' + sg[1].map(function (t) {
            return sg[2] ? '<button type="button" class="cvw-btn cvw-chip" data-cvw-from="' + esc(x.word) + '" data-cvw-to="' + esc(t) + '" title="누르면 「' + esc(x.word) + '」 자리에 넣습니다">' + esc(t) + '</button>' : '<span class="cvw-ex">' + esc(t) + '</span>';
          }).join('') + '</div>';
        }
        rows += '</li>';
      });
      h += '<p class="cvw-tip cvw-how" data-ds-new="2026-11-13">빨간 말을 누르면 대신 쓸 표현을 고를 수 있습니다. 고르면 글에서 그 자리만 바뀝니다.</p>';
      h += '<ul class="cvw-l">' + rows + '</ul>';
      if (anySug) h += '<p class="cvw-tip">추천 문구를 누르면 그 자리에 들어갑니다. ○ 자리는 실제 숫자와 내용으로 채워 주시길 바랍니다. 없는 내용을 지어내지는 마시길 바랍니다.</p>';
    }
    if (good.length) {
      var gs = {}, gw = [];
      good.forEach(function (x) { if (!gs[x.word] && gw.length < 6) { gs[x.word] = 1; gw.push('<span class="cvw-w g">' + esc(x.word) + '</span>'); } });
      h += '<p class="cvw-ok">훌륭한 표현입니다 — ' + gw.join(' ') + '</p>';
    }
    if (!hasNum && text.trim().length >= 30) h += '<p class="cvw-tip">숫자가 하나도 없습니다. 기간·건수·비율 같은 숫자를 하나만 넣어도 훨씬 잘 읽힙니다. 없는 숫자를 지어내지는 마시길 바랍니다.</p>';
    h += '<p class="cvw-f">이력서 작성 안내에서 널리 권하는 원칙으로 점검한 참고 정보입니다. 합격을 보장하지 않으며, 글은 직접 「바꾸기」를 누를 때만 바뀝니다.</p>';
    p.innerHTML = h;
  }
  var timer = 0;
  function later(ta) { clearTimeout(timer); timer = setTimeout(function () { render(ta); }, 180); }
  function isTarget(el) { return el && el.tagName === 'TEXTAREA' && IDS[el.id]; }

  document.addEventListener('input', function (e) { if (isTarget(e.target)) later(e.target); }, true);
  document.addEventListener('focusin', function (e) { if (isTarget(e.target)) render(e.target); }, true);
  /* 빨간 말 누르기 → 그 말 바로 아래에 고르기 칸 */
  function openPick(w) {
    var p = w.closest('.cvw'), ta = p && p.previousElementSibling; if (!isTarget(ta)) return;
    var old = p.querySelector('.cvw-pick'); var same = old && old.getAttribute('data-for') === w.getAttribute('data-cvw-a'); if (old) old.remove(); if (same) return;
    var a = +w.getAttribute('data-cvw-a'), b = +w.getAttribute('data-cvw-b'), word = ta.value.slice(a, b) || w.textContent;
    var h = { rule: +w.getAttribute('data-cvw-r'), word: word }, ch = choicesFor(h), why = (BAD[h.rule] || [])[1] || '', alt = (BAD[h.rule] || [])[2] || '';
    var box = document.createElement('div'); box.className = 'cvw-pick'; box.setAttribute('data-for', String(a)); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '「' + word + '」 대신 쓸 표현 고르기');
    box.innerHTML = '<b>「' + esc(word) + '」 대신</b><span class="cvw-pw">' + esc(why) + '.</span>'
      + (ch.length ? '<div class="cvw-pc">' + ch.map(function (t) { return '<button type="button" class="cvw-pb" data-a="' + a + '" data-b="' + b + '" data-w="' + esc(word) + '" data-to="' + esc(t) + '">' + (t === '' ? '빼기' : esc(t)) + '</button>'; }).join('') + '</div>'
        + (ch.some(function (t) { return /○/.test(t); }) ? '<span class="cvw-pw">○ 자리는 실제 숫자와 내용으로 채워 주시길 바랍니다.</span>' : '')
        : '<span class="cvw-pw">이 말은 문장을 직접 고쳐야 합니다. ' + esc(alt) + '</span>')
      + '<button type="button" class="cvw-px">닫기</button>';
    var row = w.closest('li') || w.closest('.cvw-m'); row.parentNode.insertBefore(box, row.nextSibling);
    var f = box.querySelector('.cvw-pb,.cvw-px'); if (f) try { f.focus({ preventScroll: true }); } catch (x) {}
  }
  function applyPick(btn) {
    var p = btn.closest('.cvw'), ta = p && p.previousElementSibling; if (!isTarget(ta)) return;
    var a = +btn.getAttribute('data-a'), b = +btn.getAttribute('data-b'), w = btn.getAttribute('data-w'), to = btn.getAttribute('data-to'), v = ta.value;
    if (v.slice(a, b) !== w) { a = v.indexOf(w); if (a < 0) return; b = a + w.length; }
    if (to === '') { if (v.charAt(b) === ' ' ) b++; else if (a > 0 && v.charAt(a - 1) === ' ') a--; }
    ta.value = v.slice(0, a) + to + v.slice(b);
    try { ta.dispatchEvent(new Event('input', { bubbles: true })); } catch (er) {}
    render(ta);
    try { ta.focus({ preventScroll: true }); ta.setSelectionRange(a + to.length, a + to.length); } catch (er) {}
  }
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('.cvw [data-cvw-a]')) { e.preventDefault(); openPick(e.target); } });
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null; if (!t) return;
    var w = t.closest('.cvw [data-cvw-a]'); if (w) { e.preventDefault(); openPick(w); return; }
    var pb = t.closest('.cvw-pb'); if (pb) { e.preventDefault(); applyPick(pb); return; }
    var px = t.closest('.cvw-px'); if (px) { var bx = px.closest('.cvw-pick'); if (bx) bx.remove(); return; }
    var b = t.closest('.cvw-btn'); if (!b) return;
    var p = b.closest('.cvw'), ta = p && p.previousElementSibling; if (!isTarget(ta)) return;
    var from = b.getAttribute('data-cvw-from'), to = b.getAttribute('data-cvw-to'), i = ta.value.indexOf(from); if (i < 0) return;
    ta.value = ta.value.slice(0, i) + to + ta.value.slice(i + from.length);
    try { ta.dispatchEvent(new Event('input', { bubbles: true })); } catch (er) {}
    render(ta);
  });
  /* 창이 열릴 때 이미 글이 있으면 바로 점검해 보여 줍니다 */
  try {
    new MutationObserver(function () {
      Object.keys(IDS).forEach(function (id) { var ta = document.getElementById(id); if (ta && !ta.getAttribute('data-cvw')) { ta.setAttribute('data-cvw', '1'); if ((ta.value || '').trim()) render(ta); } });
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}

  var css = '.cvw{margin-top:8px;border:1px solid var(--line,#d9dee8);border-radius:10px;padding:12px 14px;background:var(--surface,#fff);font-size:13px;line-height:1.7;color:var(--ink,#222)}' +
    '.cvw[hidden]{display:none}.cvw-h{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}.cvw-h b{font-size:13px}' +
    '.cvw-tag{font-size:11px;border:1px solid var(--line,#d9dee8);border-radius:999px;padding:0 8px;color:var(--muted,#667)}' +
    '.cvw-sum{margin-left:auto;font-size:12px;color:var(--muted,#667)}.cvw-dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px;vertical-align:1px}' +
    '.cvw-dot.b{background:#C62828}.cvw-dot.g{background:var(--navy,#5F6E1E)}' +
    '.cvw-m{margin-top:8px;padding:10px 12px;border-radius:8px;background:var(--paper-2,rgba(127,127,127,.07));white-space:pre-wrap;word-break:break-word;max-height:220px;overflow:auto}' +
    '.cvw mark{border-radius:4px;padding:1px 3px;color:inherit}' +
    '.cvw mark.cvw-b,.cvw-w.b{background:rgba(198,40,40,.14);box-shadow:inset 0 -2px 0 #C62828;color:#A31515}' +
    '.cvw mark.cvw-g,.cvw-w.g{background:color-mix(in srgb,var(--navy,#5F6E1E) 16%,transparent);box-shadow:inset 0 -2px 0 var(--navy,#5F6E1E);color:var(--navy,#5F6E1E);font-weight:600}' +
    '.cvw-w{border-radius:4px;padding:1px 5px;font-weight:600}' +
    '.cvw-l{list-style:none;margin:10px 0 0;padding:0}.cvw-l li{padding:8px 0;border-top:1px solid var(--line,#e3e7ee)}' +
    '.cvw-why{color:#A31515}.cvw-alt{margin-top:2px;color:var(--muted,#556);font-size:12.5px}' +
    '.cvw-btn{margin-left:4px;border:1px solid var(--navy,#5F6E1E);background:transparent;color:var(--navy,#5F6E1E);border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;cursor:pointer;min-height:28px}' +
    '.cvw-sg{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px}.cvw-q{font-size:12px;font-weight:700;color:var(--navy,#5F6E1E)}.cvw-chip{margin-left:0}' +
    '.cvw-ex{font-size:12px;border:1px dashed var(--line,#c9cfda);border-radius:8px;padding:2px 8px;color:var(--ink,#333)}' +
    '.cvw-ok{margin:10px 0 0;padding-top:8px;border-top:1px solid var(--line,#e3e7ee);color:var(--navy,#5F6E1E);font-weight:600}' +
    '.cvw-tip{margin:8px 0 0;font-size:12.5px;color:var(--muted,#556)}.cvw-f{margin:8px 0 0;font-size:11.5px;color:var(--muted,#778)}' +
    '.cvw [data-cvw-a]{cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}.cvw [data-cvw-a]:focus-visible{outline:2px solid #C62828;outline-offset:1px}' +
    '.cvw-pick{margin:8px 0 2px;padding:12px;border:1.5px solid #C62828;border-radius:12px;background:var(--surface,#fff);display:flex;flex-direction:column;gap:8px}' +
    '.cvw-pick b{font-size:14px}.cvw-pw{font-size:12.5px;color:var(--muted,#556)}.cvw-pc{display:flex;flex-wrap:wrap;gap:8px}' +
    '.cvw-pb{min-height:44px;padding:0 16px;border-radius:999px;border:1.5px solid var(--navy,#5F6E1E);background:transparent;color:var(--navy,#5F6E1E);font:inherit;font-size:14px;font-weight:700;cursor:pointer}' +
    '.cvw-px{align-self:flex-end;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line,#d9dee8);background:none;color:inherit;font:inherit;font-size:12.5px;cursor:pointer}' +
    'html[data-ds-theme="dark"] .cvw mark.cvw-b,html[data-ds-theme="dark"] .cvw-w.b,html[data-ds-theme="dark"] .cvw-why{color:#FF9B93}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  window.DS_CV_WORDING = { _scan: scan };
})();
