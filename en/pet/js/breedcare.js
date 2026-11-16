/**/
window.DS_PET_BREED = (function () {
  'use strict';
  var DAY = 864e5, REVIEWED = '2026년 11월';
  /**/
  var T = {
    knee: ['슬개골 탈구', '뒷다리를 들고 걷거나 깡충거리듯 걷는지', '체중을 알맞게 유지하고, 미끄러운 바닥에는 매트를 깔고, 소파·침대에는 발판을 두어 뛰어내리지 않게 하면 무릎 부담이 줄어듭니다.'],
    airway: ['기관 허탈', '흥분하거나 목이 눌릴 때 거위 울음 같은 마른기침을 하는지', '목줄 대신 가슴줄(하네스)을 쓰고, 체중을 관리하고, 덥고 습한 날의 격한 운동과 담배 연기 같은 자극을 피하는 것이 도움이 됩니다.'],
    boas: ['단두종 호흡기 증후군', '숨소리가 크거나 코를 심하게 골고, 조금만 움직여도 헐떡이는지', '더운 시간대 산책을 피하고, 체중을 관리하고, 가슴줄을 쓰는 것이 도움이 됩니다. 더운 날 헐떡임이 멈추지 않으면 바로 시원한 곳으로 옮기고 병원에 연락하시길 바랍니다.'],
    teeth: ['치주 질환', '입 냄새가 심해지거나 잇몸이 붉어지고, 딱딱한 것을 씹기 싫어하는지', '양치를 자주(가능하면 매일) 하고, 병원에서 정기적으로 치아를 확인받는 것이 가장 도움이 됩니다.'],
    heart: ['심장 판막 질환(이첨판 폐쇄 부전)', '밤이나 누워 있을 때 기침하거나, 쉽게 지치고 숨이 가빠지는지', '나이가 들수록 정기 검진에서 심장 소리를 확인받고, 체중과 염분이 많은 간식을 관리하는 것이 도움이 됩니다.'],
    spine: ['추간판(디스크) 질환', '안기거나 등을 만질 때 아파하고, 계단·점프를 꺼리거나 뒷다리에 힘이 없는지', '체중을 알맞게 유지하고, 높은 곳에서 뛰어내리지 않게 발판을 두고, 안을 때 엉덩이와 가슴을 함께 받쳐 주면 허리 부담이 줄어듭니다. 갑자기 못 걷거나 다리를 끌면 바로 병원에 가시길 바랍니다.'],
    hip: ['고관절·팔꿈치 관절 이형성', '일어날 때 힘들어하거나 뒷다리를 토끼뜀하듯 쓰고, 운동 뒤 절뚝거리는지', '체중을 알맞게 유지하는 것이 가장 중요하고, 미끄럽지 않은 바닥과 무리 없는 꾸준한 운동이 도움이 됩니다.'],
    skin: ['알러지성 피부염', '발·귀·겨드랑이·배를 자주 긁거나 핥고, 피부가 붉어지는지', '긁거나 핥는 부위와 먹은 것을 함께 기록해 두면 원인을 좁히는 데 도움이 됩니다. 목욕 뒤에는 잘 말려 주시길 바랍니다.'],
    ear: ['외이염', '귀를 자주 긁거나 머리를 흔들고, 귀에서 냄새가 나는지', '목욕·물놀이 뒤 귀 안쪽을 잘 말리고, 귀 상태를 주기적으로 살펴보시길 바랍니다. 귀 세정제는 수의사가 권한 것만 쓰는 것이 안전합니다.'],
    eye: ['눈 질환(각막 상처·건성 각결막염·백내장 등)', '눈을 비비거나 자주 깜빡이고, 눈곱·충혈·뿌연 눈동자가 보이는지', '눈 주변 털이 눈을 찌르지 않게 정리하고, 눈을 비비기 시작하면 빨리 확인받는 것이 좋습니다. 눈 상처는 하루 사이에 나빠질 수 있습니다.'],
    stone: ['요로 결석', '소변을 자주 조금씩 보거나 힘을 주고, 소변에 피가 섞이는지', '물을 충분히 마시게 하고 소변을 오래 참지 않게 해 주시길 바랍니다. 식단은 결석 종류에 따라 달라 수의사와 상의가 필요합니다.'],
    pancreas: ['췌장염·고지혈증', '기름진 것을 먹은 뒤 토하거나 배를 아파하고 밥을 거부하는지', '기름진 사람 음식과 지방이 많은 간식을 피하는 것이 가장 도움이 됩니다.'],
    cancer: ['종양(다른 품종보다 발생이 많은 편)', '몸에 새 혹이 만져지거나, 이유 없이 기운·식욕·체중이 줄어드는지', '쓰다듬으면서 혹이 있는지 자주 만져 보고, 중년 이후에는 정기 검진을 꾸준히 받는 것이 도움이 됩니다.'],
    obesity: ['비만이 되기 쉬움', '갈비뼈가 잘 만져지지 않거나 허리선이 사라지는지', '간식은 하루 열량의 10% 안쪽으로 하고, 급여량을 재서 주고, 체중을 정기적으로 기록하시길 바랍니다.'],
    coat: ['탈모증(알로페시아 X)', '몸통 털이 좌우 대칭으로 빠지고 피부색이 짙어지는지', '가려움 없이 털만 빠지면 사진으로 기록해 두고 병원에서 호르몬 문제를 함께 확인받으시길 바랍니다.'],
    pkd: ['다낭성 신장 질환(PKD)', '물을 많이 마시고 소변이 늘거나, 식욕과 체중이 줄어드는지', '음수량과 체중을 꾸준히 기록하고, 정기 검진에서 신장 수치와 초음파를 확인받는 것이 도움이 됩니다.'],
    hcm: ['비대성 심근증(HCM)', '입을 벌리고 숨 쉬거나 쉴 때 숨이 빨라지고, 갑자기 뒷다리를 못 쓰는지', '겉으로는 증상이 없는 경우가 많아 정기적인 심장 검진(초음파)이 가장 도움이 됩니다. 입 벌리고 숨 쉬면 바로 병원에 가시길 바랍니다.'],
    joint: ['골연골 이형성증(관절·꼬리 통증)', '점프를 꺼리고 걸음이 뻣뻣하거나, 꼬리·발목을 만지면 아파하는지', '높은 곳을 오르내리기 쉽게 발판을 두고, 체중을 관리하고, 통증이 보이면 진통 관리를 수의사와 상의하시길 바랍니다.']
  };
  /**/
  var B = [
    ['dog', ['포메', 'pomeranian'], '포메라니안', ['knee', 'airway', 'teeth', 'coat']],
    ['dog', ['말티', '몰티', 'maltese'], '말티즈', ['knee', 'teeth', 'heart', 'eye']],
    ['dog', ['푸들', 'poodle'], '푸들', ['knee', 'teeth', 'ear', 'airway']],
    ['dog', ['시츄', '시추', 'shih'], '시츄', ['boas', 'eye', 'ear', 'skin', 'teeth']],
    ['dog', ['비숑', 'bichon'], '비숑 프리제', ['skin', 'stone', 'knee', 'teeth']],
    ['dog', ['치와와', 'chihuahua'], '치와와', ['knee', 'teeth', 'airway', 'heart']],
    ['dog', ['요크', 'yorkshire', 'yorkie'], '요크셔테리어', ['teeth', 'airway', 'knee']],
    ['dog', ['닥스', 'dachshund'], '닥스훈트', ['spine', 'obesity', 'teeth']],
    ['dog', ['코기', 'corgi'], '웰시코기', ['spine', 'hip', 'obesity']],
    ['dog', ['골든', 'golden'], '골든 리트리버', ['hip', 'skin', 'ear', 'cancer']],
    ['dog', ['래브라도', '라브라도', 'labrador'], '래브라도 리트리버', ['hip', 'obesity', 'ear']],
    ['dog', ['프렌치', '불독', '불도그', 'bulldog'], '불도그 계열', ['boas', 'skin', 'spine']],
    ['dog', ['퍼그', 'pug'], '퍼그', ['boas', 'eye', 'obesity', 'skin']],
    ['dog', ['시바', 'shiba'], '시바견', ['skin', 'knee', 'eye']],
    ['dog', ['슈나우저', 'schnauzer'], '미니어처 슈나우저', ['pancreas', 'stone', 'teeth']],
    ['dog', ['카발리에', '킹 찰스', 'cavalier'], '카발리에 킹 찰스 스패니얼', ['heart', 'ear', 'eye']],
    ['dog', ['코커', 'cocker'], '코커 스패니얼', ['ear', 'eye', 'skin']],
    ['dog', ['비글', 'beagle'], '비글', ['obesity', 'ear', 'spine']],
    ['cat', ['페르시안', '페르시아', 'persian', '엑조틱', 'exotic', '히말라얀'], '페르시안 계열', ['pkd', 'boas', 'eye', 'hcm']],
    ['cat', ['스코티시', '스코티쉬', 'scottish'], '스코티시 폴드', ['joint', 'pkd', 'hcm']],
    ['cat', ['메인쿤', '메인 쿤', 'maine'], '메인쿤', ['hcm', 'hip']],
    ['cat', ['랙돌', '래그돌', 'ragdoll'], '랙돌', ['hcm', 'obesity']],
    ['cat', ['브리티시', '브리티쉬', 'british'], '브리티시 숏헤어', ['hcm', 'pkd', 'obesity']],
    ['cat', ['스핑크스', 'sphynx'], '스핑크스', ['hcm', 'skin']],
    ['cat', ['벵갈', 'bengal'], '벵갈', ['hcm', 'eye']],
    ['cat', ['먼치킨', 'munchkin'], '먼치킨', ['joint', 'obesity']]
  ];
  /**/
  var KW = {
    airway: /\uae30\uce68|\ucf01\ucf01|\ucee5\ucee5|\uac70\uc704|\uce91\uce91/, boas: /\ud5d0\ub5a1|\ud5e5\ud5e5|\ucf54\uace8|\uc228\uc18c\ub9ac|\ud638\ud761|\uc228\uc774? ?\uac00/, heart: /\uae30\uce68|\uc27d\uac8c \uc9c0|\uc228\uc774? ?\uac00|\uc2e4\uc2e0|\uae30\uc808|\uc4f0\ub7ec/,
    knee: /\uc808\ub69d|\uc808\ub8e9|\ub2e4\ub9ac\ub97c? ?\ub4e4|\uae7d\uae7d|\uae61\ucda9|\ub4b7\ub2e4\ub9ac/, spine: /\ud5c8\ub9ac|\ub4f1\uc744? ?(\uc544\ud30c|\ub9cc\uc9c0)|\uacc4\ub2e8|\ubabb ?\uac77|\ub2e4\ub9ac\ub97c? ?\ub04c|\ub4b7\ub2e4\ub9ac|\ub5a8/, hip: /\uc808\ub69d|\uc808\ub8e9|\uc77c\uc5b4\ub098\uae30|\ub4b7\ub2e4\ub9ac|\ud1a0\ub07c\ub700/, joint: /\uc808\ub69d|\uc808\ub8e9|\uc810\ud504|\ubee3\ubee3|\uaf2c\ub9ac/,
    teeth: /\uc785 ?\ub0c4\uc0c8|\uad6c\ucde8|\uce58\uc11d|\uc787\ubab8|\uc774\ube68|\uce58\uc544/, skin: /\uac00\ub824|\uae01|\ud565|\ubc1c\uc9c4|\ubd89|\uac01\uc9c8|\ud53c\ubd80/, ear: /\uadc0/, eye: /\ub208\uacf1|\ub208\ubb3c|\ucda9\ud608|\ub208\uc744? ?\ube44\ube44|\uae5c\ube61|\ubfcc\uc607/,
    stone: /\ud608\ub1e8|\uc18c\ubcc0\uc744? ?\uc790\uc8fc|\ucc14\ub054|\ud798\uc744? ?\uc8fc/, pancreas: /\uad6c\ud1a0|\ud1a0\ud568|\ud1a0\ud588|\uae30\ub984|\uc0bc\uacb9|\ud280\uae40/, cancer: /\ud639|\uba4d\uc6b8|\ub369\uc5b4\ub9ac/, pkd: /\ubb3c\uc744? ?\ub9ce\uc774|\uc18c\ubcc0\uc774? ?\ub298|\ub2e4\ub1e8/, hcm: /\uc785\uc744? ?\ubc8c\ub9ac\uace0|\uac1c\uad6c ?\ud638\ud761|\uc228\uc774? ?\uac00|\ud5d0\ub5a1/, obesity: /\uc0b4\uc774? ?\uca98|\ub6b1\ub6b1|\ube44\ub9cc/, coat: /\ud0c8\ubaa8|\ud138\uc774? ?\ube60/
  };
  function arr(k) { try { return Array.isArray(S[k]) ? S[k] : []; } catch (e) { return []; } }
  function ms(v) { var t = v ? new Date(String(v).length <= 10 ? v + 'T00:00:00' : v).getTime() : NaN; return isFinite(t) ? t : NaN; }
  function find() {
    try {
      var br = String((S.pet && S.pet.breed) || '').toLowerCase().replace(/\s+/g, ' ').trim(), sp = String((S.pet && S.pet.species) || 'dog');
      if (!br) return null;
      for (var i = 0; i < B.length; i++) { if (B[i][0] !== sp && !(sp !== 'cat' && B[i][0] === 'dog')) continue; for (var j = 0; j < B[i][1].length; j++) if (br.indexOf(B[i][1][j]) >= 0) return { name: B[i][2], tags: B[i][3] }; }
    } catch (e) {}
    return null;
  }
  /**/
  function signals(tags) {
    var now = Date.now(), from = now - 14 * DAY, out = {}, texts = [];
    arr('behaviors').forEach(function (b) { var t = ms(b && b.ts); if (t >= from) texts.push([b.kind || '', (b.parts || []).join(' '), b.note || b.memo || ''].join(' ')); });
    arr('logs').forEach(function (l) { var t = ms(l && l.ts); if (t >= from && (l.note || l.memo)) texts.push(String(l.note || l.memo)); });
    arr('visits').forEach(function (v) { var t = ms(v && v.date); if (t >= from) texts.push([v.reason || '', v.memo || v.note || '', v.diagnosis || ''].join(' ')); });
    arr('poops').concat(arr('pees')).forEach(function (p) { var t = ms(p && p.ts); if (t >= from && (p.note || p.memo)) texts.push(String(p.note || p.memo)); });
    tags.forEach(function (tg) {
      var re = KW[tg], n = 0, ex = '';
      if (re) texts.forEach(function (x) { var m = x.match(re); if (m) { n++; if (!ex) ex = m[0]; } });
      if (n) out[tg] = { n: n, why: '최근 2주 기록에 「' + ex + '」 관련 내용이 ' + n + '번 있습니다' };
    });
    /**/
    if (tags.indexOf('skin') >= 0) { var sc = arr('behaviors').filter(function (b) { return ms(b && b.ts) >= from && /\uae01|\ud565/.test(String(b.kind || '')); }).length; if (sc >= 3) out.skin = { n: sc, why: '최근 2주 동안 긁기·핥기 기록이 ' + sc + '번 있습니다' }; }
    /**/
    var ws = arr('weights').filter(function (w) { return w && Number(w.kg) > 0 && isFinite(ms(w.date)); }).sort(function (a, b) { return ms(a.date) - ms(b.date); });
    if (ws.length >= 2) {
      var a = ws[ws.length - 2], b2 = ws[ws.length - 1], up = (b2.kg - a.kg) / a.kg;
      if (up >= 0.05 && now - ms(b2.date) <= 120 * DAY) ['knee', 'spine', 'hip', 'airway', 'boas', 'obesity', 'joint'].forEach(function (tg) { if (tags.indexOf(tg) >= 0 && !out[tg]) out[tg] = { n: 1, why: '체중이 ' + a.kg + 'kg에서 ' + b2.kg + 'kg으로 ' + Math.round(up * 100) + '% 늘었습니다' }; });
    }
    /**/
    if (tags.indexOf('teeth') >= 0 && !out.teeth) {
      var th = arr('grooms').filter(function (g) { return g && g.kind === 'teeth' && isFinite(ms(g.ts)); }).map(function (g) { return ms(g.ts); }).sort(function (x, y) { return y - x; });
      if (!th.length) out.teeth = { n: 1, why: '양치 기록이 아직 없습니다' };
      else if (now - th[0] > 7 * DAY) out.teeth = { n: 1, why: '마지막 양치 기록이 ' + Math.floor((now - th[0]) / DAY) + '일 전입니다' };
    }
    /**/
    if ((tags.indexOf('pkd') >= 0 || tags.indexOf('stone') >= 0)) {
      var byDay = {}; arr('waters').forEach(function (w) { var t = ms(w && w.ts); if (!isFinite(t)) return; var d = new Date(t); d.setHours(0, 0, 0, 0); byDay[d.getTime()] = (byDay[d.getTime()] || 0) + (Number(w.ml) || 0); });
      var rec = [], old = []; Object.keys(byDay).forEach(function (k) { var age = (now - Number(k)) / DAY; if (age < 3) rec.push(byDay[k]); else if (age < 17) old.push(byDay[k]); });
      var av = function (x) { return x.reduce(function (p, q) { return p + q; }, 0) / x.length; };
      if (rec.length >= 2 && old.length >= 5 && av(rec) > av(old) * 1.5 && tags.indexOf('pkd') >= 0 && !out.pkd) out.pkd = { n: 1, why: '최근 3일 음수량이 그 전 평균보다 ' + Math.round(av(rec) / av(old) * 100 - 100) + '% 많습니다' };
    }
    /**/
    if (tags.indexOf('boas') >= 0 && !out.boas) { var mo = new Date().getMonth() + 1; if (mo >= 6 && mo <= 9) { var lw = arr('walks').filter(function (w) { return ms(w && w.start) >= now - 7 * DAY && Number(w.durationMin) >= 30; }).length; if (lw) out.boas = { n: lw, why: '더운 달에 30분 넘는 산책 기록이 최근 7일 동안 ' + lw + '번 있습니다' }; } }
    return out;
  }
  function compute() {
    var f = find(); if (!f) return null;
    var sg = signals(f.tags);
    return { name: f.name, items: f.tags.map(function (tg) { return { tag: tg, name: T[tg][0], watch: T[tg][1], care: T[tg][2], sig: sg[tg] || null }; }) };
  }
  function card() {
    try {
      var C = compute(); if (!C) return '';
      var hot = C.items.filter(function (x) { return x.sig; });
      var h = '<section class="ptl pbc" data-ds-new="2026-11-13" aria-label="품종 건강 참고"><div class="ptl-h"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.4-7 10-7 10z"/></svg></i>' + esc(C.name) + ' 건강 참고<span>참고용</span></div>'
        + '<p class="pbc-warn"><b>수의사의 소견이 아닙니다.</b> 품종에 흔히 알려진 경향을 모은 단순 참고 정보이며, 수의사의 검토를 거치지 않았습니다. 이 아이가 아래 병에 걸렸다는 뜻이 아니고, 아래에 없다고 해서 괜찮다는 뜻도 아닙니다. 걱정되는 증상이 있으면 이 내용으로 판단하지 말고 수의사에게 진료를 받아 주시길 바랍니다.</p>'
        + '<div class="pbc-c">' + C.items.map(function (x) { return '<em class="' + (x.sig ? 'on' : '') + '">' + esc(x.name) + '</em>'; }).join('') + '</div>';
      if (hot.length) {
        h += '<ul class="ptl-l">' + hot.slice(0, 3).map(function (x) {
          return '<li><b>' + esc(x.sig.why) + '.</b> ' + esc(C.name) + '에게 흔히 알려진 「' + esc(x.name) + '」과 관련이 있을 수도, 없을 수도 있습니다. 기록만으로는 알 수 없으니 계속되면 수의사에게 확인받으시길 바랍니다. 일반적으로 안내되는 관리: ' + esc(x.care) + '</li>';
        }).join('') + '</ul>';
      } else {
        h += '<p class="pbc-ok">최근 기록에서는 위 항목과 관련된 신호가 보이지 않습니다. 기록이 쌓이면 관련된 내용이 있을 때 여기에 알려 드립니다.</p>';
      }
      h += '<details><summary>이 품종에서 살펴볼 점과 도움이 되는 관리</summary>' + C.items.map(function (x) {
        return '<div class="pbc-d"><b>' + esc(x.name) + '</b><p>살펴볼 점: ' + esc(x.watch) + '</p><p>도움이 되는 관리: ' + esc(x.care) + '</p></div>';
      }).join('')
        + '<p style="margin:8px 0 0">진단·처방이 아닌 단순 참고 정보입니다. 수의사의 검토를 거치지 않았고, 내용이 틀리거나 이 아이에게 맞지 않을 수 있습니다. 약·영양제·처방식·운동 제한은 반드시 수의사와 상의해 주시길 바랍니다. 공개된 수의학 안내를 바탕으로 ' + REVIEWED + '에 정리했고 계속 고쳐 나갑니다.</p></details></section>';
      return h;
    } catch (e) { return ''; }
  }
  return { card: card, _compute: compute, _find: find };
})();
