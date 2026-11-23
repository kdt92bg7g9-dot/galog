/* CV · 기록 조합 분석(2026-11-16 대표 지시) — 공통 엔진 /datasmith-insight.js 를 씁니다.
   초대 코드 발급·메일 보내기·항목/섹션 추가·소개 고침·요일을 하루 단위로 묶어, 하나·둘·셋 조합과
   결과(이력서 열람 · 추가 정보 요청)를 비교합니다. 코드를 처음 만든 날부터 오늘까지 열람이 없던 날도 함께 셉니다.
   FIELDS: 서버 표의 칸마다 어디에 쓰는지('-' 로 시작하면 쓰지 않는 이유). */
(function () {
  var FIELDS = {
    access_codes: { id: '-', code: '-:코드 값', label: '이름표를 붙인 코드', expires_at: '-:만료일(화면 알림용)', revoked: '-:끈 코드', uses: '-:사용 횟수(열람 기록으로 셈)', last_used_at: '-:마지막 사용(열람 기록으로 셈)', created_at: '코드를 만든 날', owner_id: '-' },
    access_logs: { id: '-', code: '-:코드', owner_id: '-', user_agent: '휴대폰으로 열람(결과)', created_at: '열람한 날(결과)' },
    info_requests: { id: '-', owner_id: '-', access_code: '-', item_id: '-', item_title: '-:항목 제목', requester_email: '-:요청한 분 연락처(분석에 쓰지 않음)', message: '-:요청 내용', status: '-:처리 상태', created_at: '정보 요청이 온 날(결과)', resolved_at: '요청에 답한 날' },
    items: { id: '-', section_id: '섹션 종류', title: '-:제목', org: '-:기관', period: '-:기간', description: '-:설명', tags: '태그를 단 항목', link: '링크를 단 항목', position: '-:순서', created_at: '항목을 추가한 날', image_url: '그림을 단 항목', role: '-:역할', link_label: '-', highlights: '-:핵심 성과 글', related: '-', en: '영어로 옮긴 항목', photos: '-:본문 사진 — 크기가 커서 읽지 않음(그림 단 항목은 image_url 로 셈)', owner_id: '-' },
    sections: { id: '-', title: '-:제목', kind: '섹션 종류', description: '-', position: '-', visible: '-:보이기', created_at: '섹션을 추가한 날', en: '-', owner_id: '-' },
    mail_log: { id: '-', owner_id: '-', n_to: '메일로 보낸 사람 수', with_pdf: 'PDF를 붙여 보낸 날', code: '-', created_at: '메일로 보낸 날' },
    profile: { id: '-', full_name: '-:개인 정보', role: '-:개인 정보', summary: '-:소개 글', email: '-:개인 정보', phone: '-:개인 정보', location: '-:개인 정보', photo_url: '-:사진', links: '-', updated_at: '소개를 고친 날', en: '-', lang: '-', base_lang: '-', owner_id: '-' },
    signup_requests: { '*': '-:가입 요청(관리자 기능)' }, mail_credit_ok: { '*': '-' }
  };
  var WD = '일월화수목금토', DAY = 864e5;
  function all(q) { return Promise.resolve(q).then(function (r) { return (r && r.data) || []; }).catch(function () { return []; }); }
  function load() {
    var c0 = window.__dsGateSb, I = window.DSInsight; if (!c0 || !I || !c0.schema) return null;
    var c = c0.schema('datasmith_cv');
    return Promise.resolve(c0.auth.getUser()).then(function (u) {
      var uid = u && u.data && u.data.user && u.data.user.id; if (!uid) return null;
      return Promise.all([
        all(c.from('access_codes').select('label,created_at').eq('owner_id', uid).limit(2000)),
        all(c.from('access_logs').select('user_agent,created_at').eq('owner_id', uid).order('created_at', { ascending: false }).limit(5000)),
        all(c.from('info_requests').select('created_at,resolved_at').eq('owner_id', uid).limit(2000)),
        all(c.from('items').select('section_id,created_at,tags,link,image_url,en').eq('owner_id', uid).limit(3000)),
        all(c.from('sections').select('id,kind,created_at').eq('owner_id', uid).limit(500)),
        all(c.from('mail_log').select('n_to,with_pdf,created_at').eq('owner_id', uid).limit(2000)),
        all(c.from('profile').select('updated_at').eq('owner_id', uid).limit(1))
      ]).then(function (R) {
        var codes = R[0]; if (!codes.length) return { days: {}, meta: {}, outcomes: {}, empty: '초대 코드를 만들어 이력서를 보여 주기 시작하면, 어떤 날에 열람과 요청이 많았는지 비교해 보여 드립니다.' };
        var first = codes.reduce(function (m, x) { return Math.min(m, new Date(x.created_at).getTime()); }, Date.now()), days = {};
        for (var t = Math.max(first, Date.now() - 365 * DAY); t <= Date.now(); t += DAY) days[I.dk(t)] = { f: {}, o: {} };
        function D(x) { return days[I.dk(new Date(x).getTime())]; }
        var sk = {}; R[4].forEach(function (s) { sk[s.id] = s.kind || 'etc'; var d = D(s.created_at); if (d) d.f.secNew = true; });
        var meta = { codeNew: { label: '초대 코드를 만든 날' }, codeLabel: { label: '이름표를 붙인 코드를 만든 날' }, mail: { label: '메일로 이력서를 보낸 날' }, mailPdf: { label: 'PDF를 붙여 보낸 날' }, mailN: { label: '메일 받는 사람 수', kind: 'num', unit: '명' },
          itemNew: { label: '항목을 추가한 날', streak: true }, secNew: { label: '섹션을 추가한 날' }, rich: { label: '링크·그림·태그를 단 항목을 추가한 날' }, en: { label: '영어로 옮긴 항목을 추가한 날' }, prof: { label: '소개를 고친 날' }, replied: { label: '정보 요청에 답한 날' }, wkend: { label: '주말' } };
        codes.forEach(function (x) { var d = D(x.created_at); if (!d) return; d.f.codeNew = true; if (x.label) d.f.codeLabel = true; });
        R[5].forEach(function (m) { var d = D(m.created_at); if (!d) return; d.f.mail = true; if (m.with_pdf) d.f.mailPdf = true; d.f.mailN = (d.f.mailN || 0) + (+m.n_to || 1); });
        R[3].forEach(function (it) { var d = D(it.created_at); if (!d) return; d.f.itemNew = true; var k = 'sk:' + (sk[it.section_id] || 'etc'); meta[k] = meta[k] || { label: '「' + (sk[it.section_id] || '기타') + '」 섹션에 항목을 추가한 날' }; d.f[k] = true; if (it.link || it.image_url || (it.tags && it.tags.length)) d.f.rich = true; if (it.en && Object.keys(it.en).length) d.f.en = true; });
        R[6].forEach(function (p) { var d = p.updated_at && D(p.updated_at); if (d) d.f.prof = true; });
        R[2].forEach(function (q) { var d = D(q.created_at); if (d) d.o.req = true; var d2 = q.resolved_at && D(q.resolved_at); if (d2) d2.f.replied = true; });
        R[1].forEach(function (l) { var d = D(l.created_at); if (!d) return; d.o.view = true; if (/iphone|android|mobile/i.test(l.user_agent || '')) d.o.mobile = true; });
        Object.keys(days).forEach(function (k) { var dt = new Date(k + 'T12:00:00'), w = 'w:' + WD[dt.getDay()]; meta[w] = meta[w] || { label: WD[dt.getDay()] + '요일' }; days[k].f[w] = true; if (dt.getDay() === 0 || dt.getDay() === 6) days[k].f.wkend = true; });
        return { days: days, meta: meta, outcomes: { view: { label: '이력서 열람', lag: 2 }, req: { label: '추가 정보 요청', lag: 3 }, mobile: { label: '휴대폰 열람', lag: 2 } },
          empty: '코드와 열람 기록이 더 쌓이면, 어떤 날에 열람과 요청이 많았는지 비교해 보여 드립니다.', note: '참고용 비교입니다. 열람한 분이 누구인지는 쓰지 않고 날짜만 셉니다.' };
      });
    });
  }
  window.DSInsightSvc = window.DSInsightSvc || {};
  window.DSInsightSvc.cv = { load: load, FIELDS: FIELDS };
})();
