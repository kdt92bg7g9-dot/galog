/* 돌봄 · 종합검진 결과(2026-11-26 대표 지시 「종합검진 결과를 붙여 넣으면 자동 분석 · 모든 기록과 함께 결과와 추천」)
   · 결과지의 숫자 · 소견을 붙여 넣으면(AI 도구로 옮긴 표 또는 그대로) 항목마다 「결과지에 적힌 참고 범위」로 높음 · 낮음 · 범위 안을 보여 줍니다.
     범위를 우리가 정하지 않습니다(결과지마다 기계 · 검사실 기준이 다름). 범위가 없는 항목은 값만 보여 줍니다.
   · 지난 검진과 같은 항목을 견주고, 몸무게 · 산책 · 급여 · 물 · 배변 기록과 함께 보아 「함께 볼 점」을 보여 줍니다.
   · 진단하지 않습니다. 「얼마나 더 걸을지 · 몇 kg까지 뺄지」는 수의사와 정한 목표를 넣었을 때만 그 목표 기준으로 차이를 셉니다(임의 숫자를 권하지 않음).
   · 체형 점수(BCS 9단계)의 이상적 범위 — 개 4~5 · 고양이 5(WSAVA 체형 점수표 · MSD 수의학 매뉴얼, docs/POLICY-WATCH.md). 5단계 점수는 9단계로 바꿔 봅니다(3/5 → 5/9).
   · 기록은 반려동물마다 S.checkups(기존 동기화 · 함께 쓰기 · 백업에 그대로 포함). 목표는 프로필 S.pet.walkGoal · S.pet.weightGoal.
   · 저장 · 삭제는 이용자가 창에서 직접 누를 때만(삭제는 두 번). */
window.PetCheckup = (function () {
  'use strict';
  /* ---------- 항목 사전: [키, 화면 이름, 묶음, 알아보는 이름(정규식)] — 결과지에 흔히 나오는 이름 ---------- */
  var G = {
    vital: ['몸 상태 · 활력', '#3C5A73', 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'],
    exam: ['신체검사', '#5F6E1E', 'M9 3h6v4H9zM6 5h12v16H6zM9 12h6M9 16h4'],
    blood: ['혈구', '#A8432F', 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z'],
    liver: ['간 · 담도', '#8A5A3C', 'M4 9c3-4 13-5 16-1 1 3-2 8-7 9-5 1-10-3-9-8z'],
    kidney: ['신장', '#7A5BA8', 'M9 4c-3 0-5 3-5 7s2 9 5 9 3-3 3-6-2-3-2-5 2-5-1-5zM15 4c3 0 5 3 5 7s-2 9-5 9'],
    sugar: ['혈당 · 대사', '#B7862C', 'M12 3l7 4v10l-7 4-7-4V7z'],
    lipid: ['지질', '#C2600F', 'M6 14a6 6 0 0 0 12 0c0-4-6-11-6-11S6 10 6 14z'],
    protein: ['단백 · 영양', '#4F7A6A', 'M5 12h14M12 5v14'],
    elec: ['전해질 · 미네랄', '#2F6F8F', 'M13 2L5 14h6l-1 8 8-12h-6z'],
    pancreas: ['췌장 · 근육', '#8C4A5E', 'M4 13c2-4 6-6 10-5s6 4 6 6-4 3-8 2-8-1-8-3z'],
    inflam: ['염증 표지', '#B5473A', 'M12 2c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 3 3 3 3s0-4 0-7z'],
    hormone: ['호르몬', '#6E5BA8', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3'],
    heart: ['심장', '#B5473A', 'M3 12h4l2-5 3 10 2-5h7'],
    infect: ['감염 · 기생충', '#5F6E1E', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v4M12 18v4M2 12h4M18 12h4'],
    urine: ['소변검사', '#B7862C', 'M8 3h8l-1 6a5 5 0 1 1-6 0z'],
    eye: ['눈 · 귀 · 입', '#2F6F8F', 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
    image: ['영상 검사', '#6E655B', 'M4 5h16v14H4zM8 9h8M8 13h5'],
    etc: ['기타', '#6E655B', 'M5 12h.01M12 12h.01M19 12h.01']
  };
  var ITEMS = [
    /* 몸 상태 · 활력 */
    ['wt', '몸무게', 'vital', /^(체중|몸무게|body\s*weight|bw|weight)$/i],
    ['temp', '체온', 'vital', /^(체온|temp(erature)?|bt)$/i],
    ['hr', '심박수', 'vital', /^(심박수?|맥박|heart\s*rate|hr|pulse)$/i],
    ['rr', '호흡수', 'vital', /^(호흡수?|respiratory\s*rate|rr|resp)$/i],
    ['bcs', '체형 점수(BCS)', 'vital', /^(bcs|체형\s*점수|body\s*condition\s*score)$/i],
    ['mcs', '근육 점수(MCS)', 'vital', /^(mcs|근육\s*점수|muscle\s*condition\s*score)$/i],
    ['sbp', '혈압(수축기)', 'vital', /^(혈압|수축기\s*혈압|sbp|systolic(\s*bp)?|bp)$/i],
    ['crt', '모세혈관 재충만 시간(CRT)', 'vital', /^(crt|모세혈관\s*재충만)/i],
    ['hyd', '탈수 정도', 'vital', /^(탈수|hydration|dehydration)/i],
    /* 신체검사(소견) */
    ['ex_gen', '전신 상태', 'exam', /^(전신(상태)?|general(\s*appearance)?)$/i],
    ['ex_skin', '피부 · 털', 'exam', /^(피부|피모|피부\s*[\/·]\s*피모|skin|coat|integument)/i],
    ['ex_eye', '눈', 'exam', /^(눈|안과|eyes?)$/i],
    ['ex_ear', '귀', 'exam', /^(귀|ears?)$/i],
    ['ex_mouth', '입 · 치아', 'exam', /^(구강|입|치아|oral(\s*cavity)?|dental|teeth)/i],
    ['ex_nose', '코 · 목', 'exam', /^(비강|인후|코|목|nose|throat|비강\s*[\/·])/i],
    ['ex_lymph', '림프절', 'exam', /^(림프절|lymph\s*nodes?)$/i],
    ['ex_msk', '근골격', 'exam', /^(근골격(계)?|musculoskeletal|관절)/i],
    ['ex_heart', '심장 청진', 'exam', /^(심장|심음|cardiac|cardiovascular|heart)$/i],
    ['ex_lung', '호흡기', 'exam', /^(호흡기|폐|respiratory|lungs?)$/i],
    ['ex_gi', '소화기 · 복부', 'exam', /^(소화기(계)?|복부\s*촉진|abdomen|gastrointestinal|gi)$/i],
    ['ex_uro', '비뇨 · 생식기', 'exam', /^(비뇨(생식기)?(계)?|생식기|urogenital|genitourinary)/i],
    ['ex_neuro', '신경 · 행동', 'exam', /^(신경(계)?|행동|neuro(logic(al)?)?|behavior)/i],
    /* 혈구(CBC) */
    ['wbc', '백혈구(WBC)', 'blood', /^(wbc|백혈구)(\s*수)?$/i],
    ['neu', '호중구', 'blood', /^(neu|neut|neutrophils?|호중구|gran|granulocytes?|wbc-?gran)(\s*\(#\)|#)?$/i],
    ['neup', '호중구 비율', 'blood', /^(neu|neut|neutrophils?|호중구|gran|wbc-?gran)\s*(\(%\)|%)$/i],
    ['lym', '림프구', 'blood', /^(lym|lymph|lymphocytes?|림프구|wbc-?lymph)(\s*\(#\)|#)?$/i],
    ['lymp', '림프구 비율', 'blood', /^(lym|lymph|lymphocytes?|림프구|wbc-?lymph)\s*(\(%\)|%)$/i],
    ['mono', '단핵구', 'blood', /^(mono|monocytes?|단핵구|wbc-?mono)(\s*\(#\)|#)?$/i],
    ['monop', '단핵구 비율', 'blood', /^(mono|monocytes?|단핵구|wbc-?mono)\s*(\(%\)|%)$/i],
    ['eos', '호산구', 'blood', /^(eos|eosinophils?|호산구|wbc-?eos)(\s*\(#\)|#)?$/i],
    ['eosp', '호산구 비율', 'blood', /^(eos|eosinophils?|호산구|wbc-?eos)\s*(\(%\)|%)$/i],
    ['baso', '호염기구', 'blood', /^(baso|basophils?|호염기구)(\s*\(#\)|#|\s*\(%\)|%)?$/i],
    ['rbc', '적혈구(RBC)', 'blood', /^(rbc|적혈구)(\s*수)?$/i],
    ['hgb', '혈색소(Hb)', 'blood', /^(hgb|hb|hemoglobin|haemoglobin|혈색소|헤모글로빈)(\s*\[hb\])?$/i],
    ['hct', '적혈구 용적(HCT)', 'blood', /^(hct|pcv|hematocrit|적혈구\s*용적(률)?)(\s*\[hct\])?$/i],
    ['mcv', '평균 적혈구 크기(MCV)', 'blood', /^mcv$/i],
    ['mch', '평균 혈색소량(MCH)', 'blood', /^mch$/i],
    ['mchc', '평균 혈색소 농도(MCHC)', 'blood', /^mchc$/i],
    ['rdw', '적혈구 크기 분포(RDW)', 'blood', /^rdw(-?(cv|sd))?$/i],
    ['retic', '망상적혈구', 'blood', /^(retic(ulocytes?)?|ret|ret#|망상\s*적혈구)$/i],
    ['retp', '망상적혈구 비율', 'blood', /^(ret%|retic\s*%|망상\s*적혈구\s*%)$/i],
    ['plt', '혈소판(PLT)', 'blood', /^(plt|platelets?|혈소판)$/i],
    ['mpv', '평균 혈소판 크기(MPV)', 'blood', /^mpv$/i],
    ['pct', '혈소판 용적(PCT)', 'blood', /^pct$/i],
    /* 간 · 담도 */
    ['alt', 'ALT(GPT)', 'liver', /^(alt|gpt|alt\s*\(gpt\)|sgpt)$/i],
    ['ast', 'AST(GOT)', 'liver', /^(ast|got|ast\s*\(got\)|sgot)$/i],
    ['alp', 'ALP', 'liver', /^(alp|alkp|alkaline\s*phosphatase)$/i],
    ['ggt', 'GGT', 'liver', /^(ggt|γ-?gt|gamma\s*gt)$/i],
    ['tbil', '총 빌리루빈', 'liver', /^(tbil|t-?bil|total\s*bilirubin|총\s*빌리루빈|빌리루빈)$/i],
    ['tba', '담즙산', 'liver', /^(tba|bile\s*acids?|담즙산)(\s*(pre|post|식전|식후))?$/i],
    ['nh3', '암모니아', 'liver', /^(nh3|ammonia|암모니아)$/i],
    /* 신장 */
    ['bun', 'BUN(요소질소)', 'kidney', /^(bun|urea|요소\s*질소)$/i],
    ['crea', '크레아티닌', 'kidney', /^(crea|cre|creat|creatinine|크레아티닌)$/i],
    ['bcr', 'BUN/크레아티닌 비', 'kidney', /^(bun\s*\/\s*crea|bun\s*\/\s*cre|b\/c(\s*ratio)?)$/i],
    ['sdma', 'SDMA', 'kidney', /^sdma$/i],
    ['phos', '인(P)', 'kidney', /^(phos|ip|p|phosphorus|인)$/i],
    /* 혈당 · 대사 */
    ['glu', '혈당', 'sugar', /^(glu|glucose|혈당|포도당)$/i],
    ['fru', '프럭토사민', 'sugar', /^(fru|fructosamine|프럭토사민)$/i],
    ['hba1c', '당화혈색소', 'sugar', /^(hba1c|a1c|당화\s*혈색소)$/i],
    /* 지질 */
    ['chol', '콜레스테롤', 'lipid', /^(chol|t-?chol|cholesterol|콜레스테롤|총\s*콜레스테롤)$/i],
    ['tg', '중성지방', 'lipid', /^(tg|trig|triglycerides?|중성\s*지방)$/i],
    /* 단백 · 영양 */
    ['tp', '총단백', 'protein', /^(tp|t-?pro|total\s*protein|총\s*단백)$/i],
    ['alb', '알부민', 'protein', /^(alb|albumin|알부민)$/i],
    ['glob', '글로불린', 'protein', /^(glob|globulin|글로불린)$/i],
    ['ag', '알부민/글로불린 비', 'protein', /^(a\/g(\s*ratio)?|alb\s*\/\s*glob)$/i],
    ['fe', '철', 'protein', /^(fe|iron|철)$/i],
    /* 전해질 · 미네랄 */
    ['na', '나트륨(Na)', 'elec', /^(na|na\+|sodium|나트륨)$/i],
    ['k', '칼륨(K)', 'elec', /^(k|k\+|potassium|칼륨)$/i],
    ['cl', '염소(Cl)', 'elec', /^(cl|cl-|chloride|염소)$/i],
    ['nak', 'Na/K 비', 'elec', /^(na\s*\/\s*k(\s*ratio)?)$/i],
    ['ca', '칼슘(Ca)', 'elec', /^(ca|calcium|칼슘)$/i],
    ['ica', '이온화 칼슘', 'elec', /^(ica|ionized\s*calcium|이온화\s*칼슘)$/i],
    ['mg', '마그네슘(Mg)', 'elec', /^(mg|magnesium|마그네슘)$/i],
    ['tco2', '총 이산화탄소(tCO2)', 'elec', /^(tco2|t-?co2|hco3|bicarbonate)$/i],
    /* 췌장 · 근육 */
    ['amyl', '아밀레이스', 'pancreas', /^(amyl|amy|amylase|아밀라아제|아밀레이스)$/i],
    ['lipa', '리페이스', 'pancreas', /^(lipa|lip|lipase|리파아제|리페이스)$/i],
    ['cpl', '췌장 특이 리페이스(cPL · fPL)', 'pancreas', /^(spec\s*)?(cpl|fpl|cpli|fpli|snap\s*cpl)$/i],
    ['ck', 'CK(근육 효소)', 'pancreas', /^(ck|cpk|creatine\s*kinase)$/i],
    ['ldh', 'LDH', 'pancreas', /^(ldh|ld)$/i],
    /* 염증 표지 */
    ['crp', 'CRP', 'inflam', /^(crp|c-?반응성\s*단백|c-?reactive\s*protein)$/i],
    ['saa', 'SAA', 'inflam', /^(saa|serum\s*amyloid\s*a)$/i],
    ['tk1', 'TK1', 'inflam', /^tk-?1$/i],
    ['hp', '합토글로빈', 'inflam', /^(hp|haptoglobin|합토글로빈)$/i],
    /* 호르몬 */
    ['t4', 'T4(갑상선)', 'hormone', /^(t4|tt4|total\s*t4|갑상선)$/i],
    ['ft4', 'fT4', 'hormone', /^(ft4|free\s*t4)$/i],
    ['tsh', 'TSH', 'hormone', /^(tsh|ctsh)$/i],
    ['cort', '코르티솔', 'hormone', /^(cortisol|코르티솔)(\s*(pre|post|전|후))?$/i],
    ['acth', 'ACTH 자극 검사', 'hormone', /^(acth(\s*자극)?(\s*검사)?)$/i],
    /* 심장 */
    ['bnp', 'NT-proBNP', 'heart', /^(nt-?)?pro-?bnp$/i],
    ['ctni', '트로포닌 I', 'heart', /^(ctni|tni|troponin(\s*i)?|트로포닌)$/i],
    ['vhs', '심장 크기 지수(VHS)', 'heart', /^vhs$/i],
    ['ecg', '심전도', 'heart', /^(ecg|ekg|심전도)$/i],
    /* 감염 · 기생충 */
    ['hw', '심장사상충', 'infect', /^(심장\s*사상충|heartworm|hw|di)(\s*항원)?$/i],
    ['tick', '진드기 매개 감염(4Dx 등)', 'infect', /^(4dx|3dx|라임|lyme|에를리키아|ehrlichia|아나플라즈마|anaplasma)/i],
    ['felv', '고양이 백혈병 · 면역결핍(FeLV · FIV)', 'infect', /^(felv|fiv|felv\s*\/\s*fiv)/i],
    ['fecal', '분변 검사', 'infect', /^(분변(\s*검사)?|fecal|대변\s*검사)/i],
    /* 소변검사 */
    ['usg', '요비중', 'urine', /^(usg|요\s*비중|sg|specific\s*gravity)$/i],
    ['uph', '소변 pH', 'urine', /^(u-?ph|요\s*ph|ph)$/i],
    ['upro', '요단백', 'urine', /^(u-?pro|pro|protein\s*\(u\)|요\s*단백)$/i],
    ['upc', '요단백/크레아티닌 비(UPC)', 'urine', /^(upc|upcr|u-?p\/c)$/i],
    ['uglu', '요당', 'urine', /^(u-?glu|요\s*당)$/i],
    ['uket', '요케톤', 'urine', /^(ket|u-?ket|ketones?|요\s*케톤)$/i],
    ['ubld', '잠혈', 'urine', /^(bld|u-?bld|blood\s*\(u\)|잠혈)$/i],
    ['ubil', '요 빌리루빈', 'urine', /^(u-?bil|요\s*빌리루빈)$/i],
    ['used', '요침사', 'urine', /^(요\s*침사|sediment|urine\s*sediment)/i],
    /* 눈 · 귀 · 입 */
    ['stt', '눈물량(STT)', 'eye', /^(stt|schirmer|눈물\s*량)(\s*\(?(od|os|좌|우|l|r)\)?)?$/i],
    ['iop', '안압(IOP)', 'eye', /^(iop|안압)(\s*\(?(od|os|좌|우|l|r)\)?)?$/i],
    ['flu', '형광 염색', 'eye', /^(형광\s*염색|fluorescein|flu)/i],
    ['oto', '검이경(귀 속)', 'eye', /^(검이경|otoscop)/i],
    ['dent', '구강 · 치석', 'eye', /^(치석|치주|dental\s*grade|구강\s*검사)/i],
    /* 영상 */
    ['xr_ch', '흉부 X-ray', 'image', /^(흉부\s*(x-?ray|방사선|엑스레이)|thoracic\s*(x-?ray|radiograph))/i],
    ['xr_ab', '복부 X-ray', 'image', /^(복부\s*(x-?ray|방사선|엑스레이)|abdominal\s*(x-?ray|radiograph))/i],
    ['xr_jt', '관절 X-ray', 'image', /^((앞|뒷)?다리|관절)\s*(x-?ray|방사선|엑스레이)/i],
    ['us_ab', '복부 초음파', 'image', /^(복부\s*초음파|abdominal\s*(us|ultrasound))/i],
    ['us_ht', '심장 초음파', 'image', /^(심장\s*초음파|echo(cardiography)?)/i],
    ['bt', '혈액형', 'etc', /^(혈액형|blood\s*type)/i]
  ];
  var BY = {}; ITEMS.forEach(function (x) { BY[x[0]] = x; });
  var GROUP_ORDER = ['vital', 'exam', 'blood', 'liver', 'kidney', 'sugar', 'lipid', 'protein', 'elec', 'pancreas', 'inflam', 'hormone', 'heart', 'infect', 'urine', 'eye', 'image', 'etc'];

  /* ---------- 읽기 ---------- */
  var NUM = '[<>≤≥]?\\s*-?\\d+(?:[.,]\\d+)?';
  function num(s) { var m = String(s == null ? '' : s).replace(/,/g, '.').match(/-?\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; }
  function keyOf(name) {
    var n = String(name || '').replace(/\s+/g, ' ').trim().replace(/[:：]$/, '');
    for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i][3].test(n)) return ITEMS[i][0];
    return '';
  }
  var NORMAL = /^(정상|normal|norm|wnl|음성|negative|neg|-|없음|이상\s*없음|양호|nad)$/i;
  var POS = /^(양성|positive|pos|\+{1,4}|소견\s*있음|이상|abnormal|있음)$/i;
  function flagOf(s) { var t = String(s || '').trim(); if (/^(h|high|↑|높음|상승|\+h)$/i.test(t)) return 'hi'; if (/^(l|low|↓|낮음|저하)$/i.test(t)) return 'lo'; if (NORMAL.test(t)) return 'ok'; return ''; }
  function rangeOf(s) {
    var t = String(s || '').replace(/,/g, '.').trim(); if (!t || t === '-') return null;
    var m = t.match(/(-?\d+(?:\.\d+)?)\s*[-~–—]\s*(-?\d+(?:\.\d+)?)/); if (m) return { lo: +m[1], hi: +m[2] };
    m = t.match(/^[<≤]\s*(-?\d+(?:\.\d+)?)/); if (m) return { lo: null, hi: +m[1] };
    m = t.match(/^[>≥]\s*(-?\d+(?:\.\d+)?)/); if (m) return { lo: +m[1], hi: null };
    return null;
  }
  /* 한 줄: 「항목 | 결과 | 단위 | 참고 범위 | 판정 | 메모」(AI 문구 형식) 또는 표를 그대로 복사한 칸(탭) · 띄어 쓴 줄 */
  function parseLine(line) {
    var raw = String(line || '').trim(); if (!raw || /^(항목|test|name)\b/i.test(raw) || /^[-=|\s]+$/.test(raw) || /^(검사일|검사\s*날짜|date)\s*[|:：\t]/i.test(raw)) return null;
    var cells = raw.indexOf('|') >= 0 ? raw.split('|') : raw.indexOf('\t') >= 0 ? raw.split('\t') : /\S\s{2,}\S/.test(raw) ? raw.split(/\s{2,}/) : null;
    var it = { name: '', key: '', v: null, txt: '', unit: '', lo: null, hi: null, flag: '', memo: '' };
    if (cells) {
      cells = cells.map(function (c) { return c.trim(); });
      if (cells[0] === '') cells.shift(); if (cells.length && cells[cells.length - 1] === '') cells.pop();
      it.name = cells[0] || '';
      var rest = cells.slice(1), resIdx = -1, isN = function (c) { return new RegExp('^' + NUM + '$').test(String(c).replace(/,/g, '.')); };
      var numsI = []; rest.forEach(function (c, j) { if (isN(c)) numsI.push(j); });
      if (numsI.length >= 3 && !rest.some(function (c) { return /\d\s*[-~–]\s*\d/.test(c); })) {   /* 「단위 | 최소 | 최대 | 결과 | 판정」 표 */
        it.lo = num(rest[numsI[0]]); it.hi = num(rest[numsI[1]]); it.v = num(rest[numsI[2]]);
        rest.forEach(function (c, j) { if (numsI.indexOf(j) >= 0 || !c) return; var f = flagOf(c); if (f && !it.flag) it.flag = f; else if (!it.unit && c.length <= 14) it.unit = c; else it.memo = (it.memo ? it.memo + ' ' : '') + c; });
        resIdx = -2;
      }
      if (resIdx !== -2) for (var i = 0; i < rest.length; i++) { if (new RegExp('^' + NUM + '$').test(rest[i].replace(/,/g, '.')) || NORMAL.test(rest[i]) || POS.test(rest[i])) { resIdx = i; break; } }
      if (resIdx === -2) { /* 위에서 읽음 */ }
      else if (resIdx < 0) { it.txt = rest.join(' ').trim(); }
      else {
        var r0 = rest[resIdx]; if (new RegExp('^' + NUM + '$').test(r0.replace(/,/g, '.'))) it.v = num(r0); else it.txt = r0;
        rest.forEach(function (c, j) {
          if (j === resIdx || !c) return;
          var rg = rangeOf(c); if (rg && /[-~–—<>≤≥]/.test(c)) { it.lo = rg.lo; it.hi = rg.hi; return; }
          var f = flagOf(c); if (f && !it.flag) { it.flag = f; return; }
          if (new RegExp('^' + NUM + '$').test(c.replace(/,/g, '.')) && it.lo == null) { it.lo = num(c); return; }
          if (new RegExp('^' + NUM + '$').test(c.replace(/,/g, '.')) && it.hi == null) { it.hi = num(c); return; }
          if (!it.unit && c.length <= 14 && !/[가-힣]{3,}/.test(c)) { it.unit = c; return; }
          it.memo = (it.memo ? it.memo + ' ' : '') + c;
        });
        /* 「Min | Max | Result」 순서 표: 결과 앞에 숫자가 둘 있으면 그것이 범위 */
      }
    } else {
      var m = raw.match(new RegExp('^(.+?)\\s*[:=]?\\s+(' + NUM + ')\\s*([^\\s(]{0,16})?\\s*\\(?\\s*(' + NUM + '\\s*[-~–]\\s*' + NUM + '|[<>≤≥]\\s*' + NUM + ')?\\s*\\)?\\s*(h|l|high|low|norm|normal|\\uB192\\uC74C|\\uB0AE\\uC74C|↑|↓)?\\s*$', 'i'));
      if (m) { it.name = m[1]; it.v = num(m[2]); it.unit = (m[3] || '').trim(); if (/\d\s*[-~–]\s*\d/.test(it.unit) && !m[4]) { m[4] = it.unit; it.unit = ''; } var rg2 = rangeOf(m[4]); if (rg2) { it.lo = rg2.lo; it.hi = rg2.hi; } it.flag = flagOf(m[5]); }
      else {
        var t = raw.match(/^(.+?)\s*[:：]\s*(.+)$/) || raw.match(/^(\S+(?:\s\S+)?)\s+(정상|이상\s*없음|음성|양성|소견\s*있음.*|.+)$/);
        if (!t) return null; it.name = t[1]; it.txt = t[2].trim();
      }
    }
    it.name = it.name.replace(/\s+/g, ' ').trim(); if (!it.name || it.name.length > 40) return null;
    it.key = keyOf(it.name);
    if (it.v == null && !it.txt) return null;
    var gk = it.key && BY[it.key] ? BY[it.key][2] : '';
    if (it.txt && !it.flag) it.flag = NORMAL.test(it.txt) ? 'ok' : (POS.test(it.txt) || /소견|이상|의심|확장|비대|결석|종괴|mass|많음|염증|발적|치석|탈모|부종/i.test(it.txt) || /^(exam|image|eye|infect|urine)$/.test(gk)) ? 'note' : '';
    return it;
  }
  function parseText(txt) {
    var out = [], seen = {}, bcs = null;
    String(txt || '').split(/\r?\n/).forEach(function (ln) {
      var b = ln.match(/bcs\s*[:=(]?\s*(\d(?:\.\d)?)\s*(?:\/\s*(9|5))?/i); if (b && bcs == null) { var bv = +b[1]; if (b[2] === '5') bv = bv * 2 - 1; if (bv >= 1 && bv <= 9) bcs = bv; }
      var it = parseLine(ln); if (!it) return;
      var k = (it.key || it.name.toLowerCase()) + '|' + (it.unit || ''); if (seen[k]) return; seen[k] = 1; out.push(it);
    });
    if (bcs != null && !out.some(function (x) { return x.key === 'bcs'; })) out.push({ name: 'BCS', key: 'bcs', v: bcs, txt: '', unit: '/9', lo: null, hi: null, flag: '', memo: '' });
    out.forEach(function (x) { if (x.key === 'bcs' && x.v != null && x.unit !== '/9' && x.v <= 5 && /\/\s*5/.test(x.unit)) { x.v = x.v * 2 - 1; x.unit = '/9'; } });
    return out;
  }
  function isCat() { try { return (S.pet && S.pet.species) === 'cat'; } catch (e) { return false; } }
  /* 범위 판정: 결과지의 범위 → 결과지의 판정 글자 → BCS 는 WSAVA 9단계(4~5 이상적) */
  function statusOf(it) {
    if (it.v != null && (it.lo != null || it.hi != null)) { if (it.hi != null && it.v > it.hi) return 'hi'; if (it.lo != null && it.v < it.lo) return 'lo'; return 'ok'; }
    if (it.flag) return it.flag;
    if (it.key === 'bcs' && it.v != null) return it.v > 5 ? 'hi' : it.v < (isCat() ? 5 : 4) ? 'lo' : 'ok';
    return '';
  }

  /* ---------- 기록 ---------- */
  function arr(k) { return Array.isArray(S[k]) ? S[k] : (S[k] = []); }
  function list() { return arr('checkups').slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); }
  function grpOf(it) { return it.key && BY[it.key] ? BY[it.key][2] : (it.v != null ? 'etc' : 'exam'); }
  function label(it) { return it.key && BY[it.key] ? BY[it.key][1] : it.name; }
  function prevOf(c, key) { var ls = list().filter(function (x) { return x.date < c.date; }); for (var i = 0; i < ls.length; i++) { var f = (ls[i].items || []).filter(function (y) { return y.key === key && y.v != null; })[0]; if (f) return { c: ls[i], it: f }; } return null; }
  var MS = 864e5;
  function tms(x) { var t = new Date(x).getTime(); return isFinite(t) ? t : NaN; }
  function walkAvg(from, to) {   /* 그 기간 하루 평균 산책(분) — 산책 + 외부 활동 */
    var sum = 0; arr('walks').forEach(function (w) { var t = tms(w.start || w.ts); if (t >= from && t < to) sum += +w.durationMin || 0; });
    arr('acts').forEach(function (a) { var t = tms(a.ts); if (t >= from && t < to) sum += +a.durationMin || 0; });
    return Math.round(sum / Math.max(1, (to - from) / MS));
  }
  function anyIn(k, from, to, f) { return arr(k).some(function (r) { var t = tms(r.ts || r.start || r.date); return t >= from && t < to && (!f || f(r)); }); }
  function weightAt(t) { var ws = arr('weights').filter(function (w) { return w.kg > 0 && tms(w.date) <= t; }).sort(function (a, b) { return tms(b.date) - tms(a.date); }); return ws[0] || null; }

  /* ---------- 분석(기록과 함께) ---------- */
  function analyze(c) {
    var items = (c.items || []).map(function (it) { return Object.assign({}, it, { st: statusOf(it), g: grpOf(it) }); });
    var groups = {}; items.forEach(function (it) { var g = groups[it.g] || (groups[it.g] = { n: 0, hi: 0, lo: 0, note: 0, items: [] }); g.n++; g.items.push(it); if (it.st === 'hi') g.hi++; else if (it.st === 'lo') g.lo++; else if (it.st === 'note') g.note++; });
    var out = items.filter(function (it) { return it.st === 'hi' || it.st === 'lo' || it.st === 'note'; });
    items.forEach(function (it) { if (it.key && it.v != null) { var p = prevOf(c, it.key); if (p) { it.prev = p.it.v; it.prevDate = p.c.date; it.chg = p.it.v ? Math.round((it.v - p.it.v) / Math.abs(p.it.v) * 100) : null; } } });
    /* 기록과 함께 볼 점 */
    var now = Date.now(), t0 = tms(c.date) || now, tips = [], P = S.pet || {};
    var w4 = walkAvg(now - 28 * MS, now), w8 = walkAvg(now - 56 * MS, now - 28 * MS), walkN = arr('walks').length;
    var wNow = weightAt(now), wOld = weightAt(now - 90 * MS), wChg = wNow && wOld && wOld !== wNow ? Math.round((wNow.kg - wOld.kg) / wOld.kg * 1000) / 10 : null;
    var bcsIt = items.filter(function (x) { return x.key === 'bcs' && x.v != null; })[0], bcs = bcsIt ? bcsIt.v : (wNow && wNow.bcs ? +wNow.bcs : null);
    var ws = function (k) { return (groups[k] && (groups[k].hi + groups[k].lo)) || 0; };
    var heavy = (bcs != null && bcs > 5) || (wChg != null && wChg >= 5), light = (bcs != null && bcs < (isCat() ? 5 : 4)) || (wChg != null && wChg <= -5);
    /* 1) 활동량: 체형 · 몸무게 · 지질 · 혈당과 함께 */
    if (heavy || ws('lipid') || ws('sugar')) {
      var why = [bcs != null && bcs > 5 ? '체형 점수 ' + bcs + '/9' : '', wChg != null && wChg >= 5 ? '몸무게 3개월 +' + wChg + '%' : '', ws('lipid') ? '지질 수치 범위 밖' : '', ws('sugar') ? '혈당 수치 범위 밖' : ''].filter(Boolean).join(' · ');
      var goal = +P.walkGoal || 0, gap = goal ? Math.max(0, goal - w4) : null;
      tips.push({ k: 'walk', ic: 'M13 3.5a1.6 1.6 0 1 0 0 .01M10 21l2-6 3 3v3M8 11l4-3 3 3 3 1M12 8l-1 5', c: '#5F6E1E', t: '활동량', big: walkN ? w4 + '분' : '—', unit: walkN ? '하루 평균 · 최근 4주' : '산책 기록 없음',
        line: '함께 나타난 점 · ' + why + '.' + (walkN && w8 ? (w4 < w8 ? ' 산책이 그 전 4주(' + w8 + '분)보다 줄었습니다.' : w4 > w8 ? ' 산책이 그 전 4주(' + w8 + '분)보다 늘었습니다.' : '') : ''),
        rec: goal ? (gap > 0 ? '수의사와 정한 하루 ' + goal + '분까지 하루 ' + gap + '분 더 걸으면 됩니다. 한 번에 늘리기보다 나눠서 늘려 보시길 권합니다.' : '수의사와 정한 하루 ' + goal + '분을 채우고 있습니다.') : '산책 · 놀이 시간을 늘리는 것을 수의사와 상의해 보시길 권합니다. 정한 하루 목표를 넣으면 얼마나 더 걸으면 되는지 셉니다.',
        goal: 'walkGoal', goalV: goal, goalU: '분' });
    }
    /* 2) 몸무게 목표 */
    if (heavy || light || +P.weightGoal) {
      var wg = +P.weightGoal || 0, cur = wNow ? +wNow.kg : null;
      var pace = (function () { var a = weightAt(now - 28 * MS); return cur && a && a !== wNow ? Math.round((cur - a.kg) * 100) / 100 : null; })();
      tips.push({ k: 'weight', ic: 'M5 20h14M7 20l2-12h6l2 12M12 8V5', c: '#3C5A73', t: '몸무게', big: cur ? cur + 'kg' : '—', unit: wChg != null ? '3개월 ' + (wChg > 0 ? '+' : '') + wChg + '%' : '최근 기록',
        line: (bcs != null ? '체형 점수 ' + bcs + '/9 (' + (isCat() ? '5' : '4~5') + '가 이상적 · WSAVA · MSD 수의학 매뉴얼).' : '체형 점수가 결과지에 있으면 함께 보여 드립니다.') + (pace != null ? ' 최근 4주 ' + (pace > 0 ? '+' : '') + pace + 'kg.' : ''),
        rec: wg && cur ? (Math.abs(cur - wg) < 0.05 ? '수의사와 정한 ' + wg + 'kg에 도달했습니다.' : '수의사와 정한 ' + wg + 'kg까지 ' + Math.round(Math.abs(cur - wg) * 100) / 100 + 'kg ' + (cur > wg ? '남았습니다.' : '더 늘면 됩니다.') + (pace != null && ((cur > wg && pace < 0) || (cur < wg && pace > 0)) ? ' 지금 흐름이면 약 ' + Math.ceil(Math.abs(cur - wg) / Math.abs(pace)) + '개월이 걸립니다.' : '')) : '목표 몸무게를 수의사와 정해 넣으면 남은 양과 걸릴 기간을 셉니다.',
        goal: 'weightGoal', goalV: wg, goalU: 'kg' });
    }
    /* 3) 신장 · 혈당 범위 밖: 물 · 소변 기록 */
    if (ws('kidney') || ws('sugar') || (groups.urine && groups.urine.hi + groups.urine.lo + groups.urine.note)) {
      var wt = window.DS_PET_INTAKE && DS_PET_INTAKE.todaySummary ? DS_PET_INTAKE.todaySummary() : null;
      var w7 = 0, d7 = 0; for (var d = 0; d < 7; d++) { var a0 = new Date(); a0.setHours(0, 0, 0, 0); var s0 = a0.getTime() - d * MS, ml = 0, has = false; arr('waters').forEach(function (r) { var t = tms(r.ts); if (t >= s0 && t < s0 + MS) { ml += +r.ml || 0; has = true; } }); if (has) { w7 += ml; d7++; } }
      var pee7 = arr('pees').filter(function (r) { return tms(r.ts) >= now - 7 * MS; }).length;
      tips.push({ k: 'water', ic: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z', c: '#2F6F8F', t: '물 · 소변', big: d7 ? Math.round(w7 / d7) + 'ml' : '—', unit: d7 ? '하루 평균 · 최근 7일' + (wt && wt.goal ? ' · 목표 ' + wt.goal + 'ml' : '') : '물 기록 없음',
        line: [ws('kidney') ? '신장 수치' : '', ws('sugar') ? '혈당 수치' : '', groups.urine && (groups.urine.hi + groups.urine.lo + groups.urine.note) ? '소변검사' : ''].filter(Boolean).join(' · ') + ' 범위 밖 항목이 있습니다. 소변 기록 7일 ' + pee7 + '번.',
        rec: '마시는 양 · 소변 횟수 기록을 이어 가면 다음 진료 때 함께 보여 드릴 수 있습니다. 물을 제한하거나 억지로 먹이지 마시길 바랍니다.' });
    }
    /* 4) 간 · 췌장 · 소화: 급여 · 배변 */
    if (ws('liver') || ws('pancreas') || ws('lipid')) {
      var soft = arr('poops').filter(function (r) { return tms(r.ts) >= now - 14 * MS && (+r.shape >= 5 || r.diarrhea); }).length;
      var treats = arr('logs').filter(function (l) { return tms(l.ts) >= now - 14 * MS && /간식|수제/.test(l.type || ''); }).length;
      tips.push({ k: 'food', ic: 'M4 11h16a8 8 0 0 1-16 0zM9 7c0-1 1-2 2-2M13 7c0-1 1-2 2-2', c: '#B7862C', t: '급여 · 배변', big: treats + '번', unit: '간식 · 최근 14일',
        line: [ws('liver') ? '간 수치' : '', ws('pancreas') ? '췌장 · 근육 수치' : '', ws('lipid') ? '지질 수치' : ''].filter(Boolean).join(' · ') + ' 범위 밖 항목과 함께 봅니다. 무른 변 14일 ' + soft + '번.',
        rec: '간식 종류 · 양과 배변 기록을 이어 가 다음 진료 때 보여 드리시길 권합니다. 사료를 바꿀지는 수의사와 정하시길 바랍니다.' });
    }
    /* 5) 다시 볼 항목 */
    var recheck = out.filter(function (x) { return x.st === 'hi' || x.st === 'lo'; }).map(label);
    if (out.length) tips.push({ k: 'recheck', ic: 'M8 3v4M16 3v4M4 8h16v12H4zM8 13h3', c: '#8C4A5E', t: '다음 검진 때', big: out.length + '개', unit: '범위 밖 · 소견',
      line: (recheck.length ? recheck.slice(0, 6).join(' · ') + (recheck.length > 6 ? ' 외 ' + (recheck.length - 6) + '개' : '') : '') + (out.some(function (x) { return x.st === 'note'; }) ? (recheck.length ? ' · ' : '') + '소견 ' + out.filter(function (x) { return x.st === 'note'; }).length + '개' : ''),
      rec: '이 항목들을 다음 진료 때 수의사와 다시 살펴보시길 권합니다.', cal: 1 });
    return { items: items, groups: groups, out: out, tips: tips, bcs: bcs };
  }

  /* ---------- 화면 ---------- */
  var ST = { hi: ['높음', '#B5473A', '↑'], lo: ['낮음', '#2F6F8F', '↓'], note: ['소견', '#B7862C', '!'], ok: ['범위 안', '#5F6E1E', ''], '': ['값만', '#8A8076', ''] };
  var qh = function (h) { return '<details class="dsq"><summary aria-label="설명 보기">?</summary><div>' + h + '</div></details>'; };
  function svg(d, c, s) { return '<svg width="' + (s || 18) + '" height="' + (s || 18) + '" viewBox="0 0 24 24" fill="none" stroke="' + (c || 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"></path></svg>'; }
  function fmtV(it) { return it.v != null ? String(it.v).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (it.unit ? ' <small>' + esc(it.unit) + '</small>' : '') : esc(it.txt || ''); }
  function rangeTxt(it) { return it.lo != null && it.hi != null ? it.lo + '–' + it.hi : it.hi != null ? '≤' + it.hi : it.lo != null ? '≥' + it.lo : ''; }
  function bar(it) {   /* 범위 막대: 범위를 가운데 칸으로, 값 위치에 점 */
    if (it.v == null || it.lo == null || it.hi == null || it.hi <= it.lo) return '';
    var span = it.hi - it.lo, min = it.lo - span * 0.5, max = it.hi + span * 0.5, p = Math.max(2, Math.min(98, (it.v - min) / (max - min) * 100));
    return '<span class="ck-bar" aria-hidden="true"><i></i><b style="left:' + p.toFixed(1) + '%;background:' + ST[it.st || ''][1] + '"></b></span>';
  }
  function row(it) {
    var s = ST[it.st || ''];
    return '<div class="ck-row"><span class="ck-n">' + esc(label(it)) + (it.key && label(it) !== it.name ? '<small>' + esc(it.name) + '</small>' : '') + '</span>'
      + '<span class="ck-v" style="color:' + (it.st === 'hi' || it.st === 'lo' ? s[1] : 'inherit') + '">' + fmtV(it) + (s[2] ? ' ' + s[2] : '') + '</span>'
      + '<span class="ck-r">' + (rangeTxt(it) ? esc(rangeTxt(it)) : it.st ? '<em style="color:' + s[1] + '">' + s[0] + '</em>' : '') + (it.prev != null ? '<small>지난 ' + it.prev + (it.chg != null ? ' (' + (it.chg > 0 ? '+' : '') + it.chg + '%)' : '') + '</small>' : '') + '</span>'
      + bar(it) + (it.memo || (it.txt && it.v != null) ? '<span class="ck-m">' + esc(it.memo || it.txt) + '</span>' : '') + '</div>';
  }
  function card() {
    css();
    var ls = list(), c = ls[0];
    var head = '<div class="sec-head"><h2 data-fold-label="검진">종합검진</h2><span class="rule"></span><span class="side"><button class="btn btn-primary btn-sm" data-ck="add">＋ 결과 넣기</button></span></div>';
    if (!c) return head + '<button type="button" class="card ck-card ck-empty" data-ck="add" data-no-report><span class="ck-ei">' + svg(G.exam[2], '#fff', 24) + '</span><span class="ck-et"><b>결과지를 붙여 넣으면 정리해 드립니다</b><span>혈액 · 소변 · 신체 · 영상 검사</span></span><span class="ck-chev" aria-hidden="true">›</span></button>';
    var A = analyze(c), gs = GROUP_ORDER.filter(function (g) { return A.groups[g]; });
    var outN = A.out.length, okN = A.items.filter(function (x) { return x.st === 'ok'; }).length;
    var h = head + '<div class="card ck-card">'
      + '<div class="ck-top"><div><div class="ck-date">' + esc(String(c.date).replace(/-/g, '.')) + (c.hospital ? ' · ' + esc(c.hospital) : '') + '</div>'
      + '<div class="ck-big"><b>' + outN + '</b><span>살펴볼 항목 · 전체 ' + A.items.length + '개 중</span></div></div>'
      + '<div class="ck-ring" style="--p:' + (A.items.length ? Math.round(okN / A.items.length * 100) : 0) + '"><span>' + okN + '<small>범위 안</small></span></div></div>'
      + '<div class="ck-grid">' + gs.map(function (g) {
          var o = A.groups[g], bad = o.hi + o.lo + o.note, col = G[g][1];
          return '<button type="button" class="ck-g' + (bad ? ' bad' : '') + '" data-ck="grp" data-v="' + g + '" aria-label="' + esc(G[g][0]) + ' ' + o.n + '개' + (bad ? ', 살펴볼 것 ' + bad + '개' : '') + '"><span class="ck-gi" style="background:' + col + '">' + svg(G[g][2], '#fff', 18) + '</span><span class="ck-gl">' + esc(G[g][0]) + '</span><span class="ck-gc">' + (bad ? '<em>' + bad + '</em>/' : '') + o.n + '</span></button>';
        }).join('') + '</div>';
    if (A.out.length) h += '<div class="ck-sub">살펴볼 항목</div><div class="ck-list">' + A.out.map(row).join('') + '</div>';
    h += '<details class="ck-all"><summary>전체 결과 ' + A.items.length + '개 ›</summary>' + gs.map(function (g) { return '<div class="ck-gh" id="ck-g-' + g + '">' + esc(G[g][0]) + '</div>' + A.groups[g].items.map(row).join(''); }).join('') + '</details>';
    if (A.tips.length) h += '<div class="ck-sub">기록과 함께 본 점</div><div class="ck-tips">' + A.tips.map(function (t) {
      return '<div class="ck-tip"><div class="ck-th"><span class="ck-ti" style="background:' + t.c + '">' + svg(t.ic, '#fff', 16) + '</span><b>' + esc(t.t) + '</b><span class="ck-tb">' + esc(t.big) + '<small>' + esc(t.unit) + '</small></span></div>'
        + (t.line ? '<p>' + esc(t.line) + '</p>' : '') + '<p class="ck-rec">' + esc(t.rec) + '</p>'
        + (t.goal ? '<div class="ck-goal"><label for="ck-' + t.goal + '">수의사와 정한 ' + (t.goal === 'walkGoal' ? '하루 산책' : '목표 몸무게') + '</label><input id="ck-' + t.goal + '" type="number" inputmode="decimal" min="0" step="' + (t.goal === 'walkGoal' ? '1' : '0.1') + '" value="' + (t.goalV || '') + '" placeholder="' + (t.goal === 'walkGoal' ? '예: 40' : '예: 5.0') + '"><span>' + t.goalU + '</span><button type="button" class="btn btn-line btn-sm" data-ck="goal" data-v="' + t.goal + '">저장</button></div>' : '')
        + (t.cal ? '<button type="button" class="linkbtn" data-ck="cal">다음 진료 일정 넣기 ›</button>' : '') + '</div>';
    }).join('') + '</div>';
    h += '<div class="ck-foot"><span>참고용이며 진단이 아닙니다.</span>' + (ls.length > 1 ? '<button type="button" class="linkbtn" data-ck="hist">지난 검진 ' + (ls.length - 1) + '번 ›</button>' : '') + '<button type="button" class="linkbtn" data-ck="edit" data-v="' + c.id + '">수정 · 삭제</button></div></div>';
    return h;
  }

  /* ---------- 창: 넣기 · 수정 ---------- */
  var PROMPT = '첨부한 반려동물 건강검진 결과지에서 검사 항목을 빠짐없이 옮겨 주시길 바랍니다.\n'
    + '한 줄에 한 항목, 「항목 | 결과 | 단위 | 참고 범위 | 판정 | 메모」 형식으로만 답해 주시길 바랍니다.\n'
    + '- 결과지에 적힌 값과 범위만 옮기고, 없는 칸은 비워 둡니다(짐작해서 채우지 않습니다).\n'
    + '- 참고 범위는 「최소-최대」로 적습니다. 판정은 결과지에 H · L · 높음 · 낮음 · 정상 표시가 있을 때만 적습니다.\n'
    + '- 신체검사 · 영상 · 소변 침사처럼 숫자가 없는 항목은 결과 칸에 「정상」 또는 소견을 짧게 적습니다.\n'
    + '- 맨 위에 「검사일 | YYYY-MM-DD」, 체형 점수가 있으면 「BCS | 5 | /9」 줄을 넣습니다.\n'
    + '- 병원 이름 · 보호자 이름 · 전화번호 · 주소 · 차트 번호는 옮기지 않습니다.\n'
    + '예:\n검사일 | 2026-11-20\n몸무게 | 6.12 | kg\nBCS | 5 | /9\nALT | 85 | U/L | 10-125 |\nBUN | 31 | mg/dL | 7-27 | H\n흉부 X-ray | 정상';
  var DRAFT = null;
  function form(id) {
    css();
    var c = id ? arr('checkups').filter(function (x) { return x.id === id; })[0] : null;
    DRAFT = { id: c ? c.id : null, del: 0 };
    openModal('<div class="m-head"><div><h3>' + (c ? '종합검진 수정' : '종합검진 결과 넣기') + '</h3><div class="s">' + esc((S.pet && S.pet.name) || '') + '</div></div><button class="icon-btn x" data-act="close-modal" aria-label="닫기">✕</button></div>'
      + '<div class="m-body">'
      + '<div class="ck-2"><div class="field"><label for="ck-date">검사일</label><input class="input" id="ck-date" type="date" value="' + esc(c ? c.date : dkey()) + '"></div>'
      + '<div class="field"><label for="ck-hosp">병원 <span class="tiny muted">(선택)</span></label><input class="input" id="ck-hosp" maxlength="40" value="' + esc(c ? c.hospital || '' : '') + '" placeholder="예: ○○동물병원"></div></div>'
      + '<details class="scan-guide" style="margin-top:12px"><summary class="sg-h" style="cursor:pointer;list-style:none"><b>사진 · PDF로 옮기기 ›</b><span>3단계</span></summary>'
      + '<ol class="sg-steps"><li><i>1</i><span>결과지를 사진으로 찍거나 PDF를 준비합니다.</span></li><li><i>2</i><span>AI 도구에 올리고 <b>아래 문구</b>를 보냅니다.</span></li><li><i>3</i><span>답을 아래 칸에 붙여 넣습니다.</span></li></ol>'
      + '<div class="sg-prompt"><textarea id="ck-prompt" readonly rows="4">' + esc(PROMPT) + '</textarea><button class="btn btn-line btn-sm" data-ck="copy">문구 복사</button></div>'
      + '<div class="tiny muted" style="margin-top:6px">사진은 가록이 아니라 내가 고른 AI 서비스로 보내집니다. 그 서비스의 정책을 따릅니다.</div></details>'
      + '<div class="field" style="margin-top:12px"><label for="ck-txt">결과 붙여 넣기</label><textarea class="input" id="ck-txt" rows="8" style="font-family:var(--mono);font-size:12px" placeholder="ALT | 85 | U/L | 10-125&#10;BUN | 31 | mg/dL | 7-27 | H&#10;흉부 X-ray | 정상">' + esc(c ? c.raw || '' : '') + '</textarea></div>'
      + '<div id="ck-prev" class="ck-prev"></div>'
      + '<div class="field" style="margin-top:10px"><label for="ck-memo">수의사 소견 · 메모 <span class="tiny muted">(선택)</span></label><textarea class="input" id="ck-memo" rows="2" maxlength="600">' + esc(c ? c.memo || '' : '') + '</textarea></div>'
      + '</div><div class="m-foot">' + (c ? '<button class="btn btn-line" data-ck="del" style="color:#B5473A">삭제</button>' : '<button class="btn btn-line" data-act="close-modal">취소</button>')
      + '<button class="btn btn-primary" style="flex:1" data-ck="save">' + (c ? '수정 저장' : '저장') + '</button></div>', true);
    setTimeout(preview, 30);
  }
  function preview() {
    var box = document.getElementById('ck-prev'), ta = document.getElementById('ck-txt'); if (!box || !ta) return;
    var txt = ta.value, its = parseText(txt), dm = txt.match(/(?:검사일|검사\s*날짜|date)\s*[|:：]?\s*(\d{4})[-.\/](\d{1,2})[-.\/](\d{1,2})/i);
    if (dm) { var di = document.getElementById('ck-date'); if (di && !di._touched) di.value = dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2); }
    if (!txt.trim()) { box.innerHTML = ''; return; }
    if (!its.length) { box.innerHTML = '<div class="tiny" style="color:#B5473A">읽은 항목이 없습니다. 한 줄에 「항목 | 결과 | 단위 | 범위」로 넣어 주시길 바랍니다.</div>'; return; }
    var an = its.map(function (x) { return Object.assign({}, x, { st: statusOf(x) }); }), unk = an.filter(function (x) { return !x.key; }).length;
    var cnt = { hi: 0, lo: 0, note: 0 }; an.forEach(function (x) { if (cnt[x.st] != null) cnt[x.st]++; });
    box.innerHTML = '<div class="ck-pv-h"><b>' + an.length + '개 읽음</b>' + (cnt.hi ? '<em style="color:#B5473A">높음 ' + cnt.hi + '</em>' : '') + (cnt.lo ? '<em style="color:#2F6F8F">낮음 ' + cnt.lo + '</em>' : '') + (cnt.note ? '<em style="color:#B7862C">소견 ' + cnt.note + '</em>' : '') + (unk ? '<span>처음 보는 이름 ' + unk + '개 — 그대로 저장</span>' : '') + '</div>'
      + '<div class="ck-list">' + an.slice(0, 60).map(row).join('') + '</div>';
  }
  function save() {
    var ta = document.getElementById('ck-txt'), txt = ta ? ta.value : '', its = parseText(txt);
    var date = (document.getElementById('ck-date') || {}).value || dkey();
    if (!its.length) { toast('읽은 항목이 없습니다'); return; }
    var rec = { id: DRAFT && DRAFT.id ? DRAFT.id : 'ck' + uid(), date: date, hospital: ((document.getElementById('ck-hosp') || {}).value || '').trim().slice(0, 40), memo: ((document.getElementById('ck-memo') || {}).value || '').trim().slice(0, 600), raw: txt.slice(0, 20000), items: its.slice(0, 300), by: (S.user && S.user.name) || '', _u: Date.now() };
    var L = arr('checkups'), i = L.findIndex(function (x) { return x.id === rec.id; });
    if (i >= 0) L[i] = rec; else L.push(rec);
    /* 결과지의 몸무게는 이용자가 저장할 때 몸무게 기록에도(같은 날 기록이 없을 때만) */
    var wt = its.filter(function (x) { return x.key === 'wt' && x.v > 0 && x.v < 200; })[0], bcsI = its.filter(function (x) { return x.key === 'bcs' && x.v; })[0];
    if (wt && !arr('weights').some(function (w) { return w.date === date; })) arr('weights').push({ id: uid(), date: date, kg: wt.v, bcs: bcsI ? bcsI.v : undefined, memo: '종합검진', by: rec.by });
    closeModal(); save0(); render(); toast(i >= 0 ? '수정했습니다' : '검진 결과를 저장했습니다');
    try { if (S.route !== 'report') { S.route = 'report'; render(); } setTimeout(function () { var e = document.querySelector('.ck-card'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120); } catch (e) {}
  }
  function save0() { if (typeof window.save === 'function') window.save(); }
  function del() {
    if (!DRAFT || !DRAFT.id) return;
    var b = document.querySelector('[data-ck="del"]');
    if (!DRAFT.del) { DRAFT.del = 1; if (b) b.textContent = '한 번 더 누르면 삭제'; return; }
    S.checkups = arr('checkups').filter(function (x) { return x.id !== DRAFT.id; });
    closeModal(); save0(); render(); toast('삭제했습니다');
  }
  function hist() {
    var ls = list();
    openModal('<div class="m-head"><div><h3>지난 검진</h3><div class="s">' + ls.length + '번</div></div><button class="icon-btn x" data-act="close-modal" aria-label="닫기">✕</button></div><div class="m-body">'
      + ls.map(function (c) { var A = analyze(c); return '<button type="button" class="ck-h" data-ck="edit" data-v="' + c.id + '"><b>' + esc(String(c.date).replace(/-/g, '.')) + '</b><span>' + esc(c.hospital || '') + '</span><em>' + A.out.length + ' / ' + A.items.length + '</em>›</button>'; }).join('') + '</div>', true);
  }

  /* ---------- 누르기 ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ck]'); if (!b) return;
    var a = b.getAttribute('data-ck'), v = b.getAttribute('data-v');
    if (a === 'add') return form(null);
    if (a === 'edit') { closeModal(); return setTimeout(function () { form(v); }, 30); }
    if (a === 'save') return save();
    if (a === 'del') return del();
    if (a === 'hist') return hist();
    if (a === 'copy') { var t = document.getElementById('ck-prompt'); try { navigator.clipboard.writeText(PROMPT).then(function () { toast('문구를 복사했습니다'); }, function () { t.select(); document.execCommand('copy'); toast('문구를 복사했습니다'); }); } catch (er) { t.select(); try { document.execCommand('copy'); } catch (e2) {} toast('문구를 복사했습니다'); } return; }
    if (a === 'grp') { var all = document.querySelector('.ck-all'); if (all) all.open = true; var g = document.getElementById('ck-g-' + v); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (a === 'goal') { var inp = document.getElementById('ck-' + v), n = parseFloat(inp && inp.value); S.pet = S.pet || {}; if (n > 0) S.pet[v] = Math.round(n * 10) / 10; else delete S.pet[v]; try { S.pet._u = Date.now(); } catch (e3) {} save0(); render(); toast(n > 0 ? '목표를 저장했습니다' : '목표를 지웠습니다'); return; }
    if (a === 'cal') { location.href = '/ledger/?go=cal&day=' + dkey(new Date(Date.now() + 30 * MS)); return; }
  });
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'ck-txt') { clearTimeout(preview._t); preview._t = setTimeout(preview, 200); } if (e.target && e.target.id === 'ck-date') e.target._touched = true; });

  var CSS_ON = false;
  function css() {
    if (CSS_ON) return; CSS_ON = true;
    var s = document.createElement('style'); s.id = 'ck-css';
    s.textContent = '.ck-card{padding:16px 16px 12px}.ck-empty{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:14px;cursor:pointer;background:var(--u-surf,#fff);border:1px solid var(--u-hair,rgba(127,127,127,.18));border-radius:22px;padding:16px}.ck-empty:focus-visible{outline:2px solid var(--u-acc,#A8432F)}.ck-et{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.ck-et b{font-size:15px;line-height:1.4;word-break:keep-all}.ck-et span{font-size:12.5px;color:var(--u-mid,#6E655B)}.ck-chev{flex:none;font-size:22px;color:var(--u-mid,#6E655B)}.ck-2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.ck-2 .field{min-width:0}.ck-2 .input{width:100%;min-width:0;max-width:100%;box-sizing:border-box}.ck-2 label{display:flex;align-items:center;gap:4px;min-height:22px;margin-bottom:6px;line-height:1.2}.ck-2 label .tiny{font-size:12px}.ck-2 .input{height:52px;min-height:52px;padding-top:0;padding-bottom:0}.ck-2 input[type=date]{-webkit-appearance:none;appearance:none;text-align:left;display:flex;align-items:center}.ck-ei{width:46px;height:46px;border-radius:15px;background:#5F6E1E;display:flex;align-items:center;justify-content:center;flex:none}'
      + '.ck-top{display:flex;align-items:center;justify-content:space-between;gap:12px}.ck-date{font-size:12.5px;color:var(--u-mid,#6E655B)}.ck-big{display:flex;align-items:baseline;gap:8px;margin-top:2px}.ck-big b{font-size:38px;line-height:1.05;color:var(--u-acc,#A8432F)}.ck-big span{font-size:13px;color:var(--u-ink2,#4a433c)}'
      + '.ck-ring{--p:0;flex:none;width:76px;height:76px;border-radius:50%;background:conic-gradient(#5F6E1E calc(var(--p)*1%),var(--u-hair,rgba(127,127,127,.18)) 0);display:flex;align-items:center;justify-content:center}.ck-ring span{width:58px;height:58px;border-radius:50%;background:var(--u-surf,#fff);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:18px;font-weight:800;line-height:1.1}.ck-ring small{font-size:10.5px;font-weight:600;color:var(--u-mid,#6E655B)}'
      + '.ck-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:14px 0 4px}.ck-g{all:unset;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:5px;padding:9px 2px 8px;border-radius:14px;cursor:pointer;text-align:center}.ck-g:focus-visible{outline:2px solid var(--u-acc,#A8432F)}.ck-g.bad{background:var(--u-soft,rgba(168,67,47,.08))}'
      + '.ck-gi{width:40px;height:40px;border-radius:13px;display:flex;align-items:center;justify-content:center}.ck-gl{font-size:11.5px;font-weight:700;line-height:1.25;word-break:keep-all}.ck-gc{font-size:11.5px;color:var(--u-mid,#6E655B)}.ck-gc em{font-style:normal;font-weight:800;color:#B5473A}'
      + '.ck-sub{font-size:13px;font-weight:800;margin:14px 0 6px}.ck-list{display:flex;flex-direction:column}.ck-row{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr);align-items:center;column-gap:8px;padding:9px 0;border-top:1px solid var(--u-hair,rgba(127,127,127,.15));font-size:13.5px}'
      + '.ck-n{font-weight:700;min-width:0}.ck-n small,.ck-r small{display:block;font-size:11px;font-weight:500;color:var(--u-mid,#6E655B)}.ck-v{font-weight:800;text-align:right;font-variant-numeric:tabular-nums}.ck-v small{font-size:11px;font-weight:600;color:var(--u-mid,#6E655B)}.ck-r{text-align:right;font-size:12px;color:var(--u-mid,#6E655B)}.ck-r em{font-style:normal;font-weight:700}'
      + '.ck-bar{grid-column:1/-1;position:relative;height:6px;margin-top:6px;border-radius:3px;background:var(--u-hair,rgba(127,127,127,.15))}.ck-bar i{position:absolute;left:25%;right:25%;top:0;bottom:0;border-radius:3px;background:rgba(95,110,30,.28)}.ck-bar b{position:absolute;top:-3px;width:12px;height:12px;margin-left:-6px;border-radius:50%;border:2px solid var(--u-surf,#fff)}.ck-m{grid-column:1/-1;font-size:12px;color:var(--u-ink2,#4a433c);margin-top:3px}'
      + '.ck-all{margin-top:10px}.ck-all>summary{cursor:pointer;font-size:13.5px;font-weight:700;min-height:40px;display:flex;align-items:center;list-style:none}.ck-all>summary::-webkit-details-marker{display:none}.ck-gh{font-size:12px;font-weight:800;color:var(--u-mid,#6E655B);margin:12px 0 2px;scroll-margin-top:90px}'
      + '.ck-tips{display:flex;flex-direction:column;gap:8px}.ck-tip{border:1px solid var(--u-hair,rgba(127,127,127,.18));border-radius:16px;padding:12px 14px}.ck-th{display:flex;align-items:center;gap:8px}.ck-ti{width:28px;height:28px;border-radius:9px;display:flex;align-items:center;justify-content:center;flex:none}.ck-th b{flex:1;font-size:14px}.ck-tb{font-size:18px;font-weight:800;text-align:right;line-height:1.1}.ck-tb small{display:block;font-size:10.5px;font-weight:600;color:var(--u-mid,#6E655B)}'
      + '.ck-tip p{margin:8px 0 0;font-size:12.5px;line-height:1.55;color:var(--u-ink2,#4a433c)}.ck-tip p.ck-rec{color:var(--u-ink,#2B2622);font-weight:600}.ck-goal{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px;font-size:12.5px}.ck-goal label{flex:1 1 100%;color:var(--u-mid,#6E655B)}.ck-goal input{width:90px;min-height:40px;border-radius:10px;border:1px solid var(--u-hair2,rgba(127,127,127,.3));padding:0 10px;font:inherit;font-size:16px;background:var(--u-surf,#fff);color:var(--u-ink,#2B2622)}'
      + '.ck-foot{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:12px;font-size:12px;color:var(--u-mid,#6E655B)}.ck-foot span{flex:1}.ck-prev{margin-top:10px}.ck-pv-h{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline;font-size:13px;margin-bottom:4px}.ck-pv-h em{font-style:normal;font-weight:800}.ck-pv-h span{font-size:12px;color:var(--u-mid,#6E655B)}'
      + '.ck-h{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:8px 4px;border-bottom:1px solid var(--u-hair,rgba(127,127,127,.15));cursor:pointer}.ck-h span{flex:1;color:var(--u-mid,#6E655B);font-size:13px}.ck-h em{font-style:normal;font-size:12.5px;font-weight:700}';
    document.head.appendChild(s);
  }
  return { card: card, open: form, parse: parseText, analyze: analyze, status: statusOf, _items: ITEMS };
})();
