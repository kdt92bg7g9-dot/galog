/* Envelope — 주소록 (연락처·계좌번호 보관) · .vcf/연락처 선택/CSV 불러오기 · CSV 일괄 추가·수정 · 체크박스 일괄 삭제
   · 이용자 본인 계정 안에만 저장(SQL 1038, RLS). 지인에게 연락하거나 정보를 보내는 기능은 없습니다.
   · 주민등록번호 형태는 저장하지 않습니다(화면 + 서버 이중 차단). 계좌번호는 목록에서 가려 보여 주고 눌러야 보입니다. */
(function () {
  'use strict';
  var C = window.ENVELOPE_CORE, D = window.ENVELOPE_DATA; if (!C || !D) return;
  var S = C.S, esc = C.esc, T = 'envelope_contacts';
  var A = { rows: [], loaded: false, loading: false, missing: false, q: '', selecting: false, sel: {}, limit: 150, reveal: {}, imp: null, undo: null };
  var RELS = [['family', '가족'], ['relative', '친척'], ['friend', '친구'], ['school', '학교'], ['work', '직장'], ['acquaint', '지인'], ['etc', '기타']];
  var RN = /(^|[^0-9])[0-9]{6}[ -]?[1-8][0-9]{6}([^0-9]|$)/;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- 정리·검증 ---------- */
  function cleanPhone(p) {
    p = String(p || '').trim(); if (!p) return '';
    var d = p.replace(/[^\d+]/g, '');
    if (/^\+82/.test(d)) d = '0' + d.slice(3).replace(/^0/, '');
    d = d.replace(/\D/g, '');
    if (/^10\d{8}$/.test(d)) d = '0' + d;                                   // 엑셀에서 앞의 0 이 빠진 경우
    if (/^01\d{9}$/.test(d)) return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
    if (/^01\d{8}$/.test(d)) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    if (/^02\d{7,8}$/.test(d)) return d.slice(0, 2) + '-' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
    if (/^0\d{9,10}$/.test(d)) return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4);
    return p.replace(/[^\d+\-() ]/g, '').slice(0, 30);
  }
  function build(o) {
    var r = { name: String(o.name || '').replace(/\s+/g, ' ').trim().slice(0, 30), phone: cleanPhone(o.phone), relation: o.relation && D.KO ? relOf(o.relation) : 'etc',
      bank: String(o.bank || '').trim().slice(0, 20), account_no: String(o.account_no || '').trim().slice(0, 40), holder: String(o.holder || '').trim().slice(0, 30), memo: String(o.memo || '').trim().slice(0, 200) };
    if (o.id) r.id = o.id; var err = '';
    if (!r.name) err = '이름이 비어 있습니다';
    else if (RN.test([r.name, r.phone, r.bank, r.account_no, r.holder, r.memo].join(' '))) err = '주민등록번호 형태는 저장할 수 없습니다';
    return { v: r, err: err };
  }
  function relOf(v) { var s = String(v || '').trim(); for (var i = 0; i < RELS.length; i++) if (RELS[i][0] === s || RELS[i][1] === s) return RELS[i][0]; return D.pRel ? D.pRel(s) : 'etc'; }
  function relKo(k) { for (var i = 0; i < RELS.length; i++) if (RELS[i][0] === k) return RELS[i][1]; return '기타'; }
  function mask(a) { a = String(a || ''); var d = a.replace(/\D/g, ''); return d.length > 4 ? '••••' + d.slice(-4) : '••••'; }
  function key(s) { return String(s || '').replace(/\s/g, '').toLowerCase(); }
  function dbf(r) { return { name: r.name, phone: r.phone || null, relation: r.relation, bank: r.bank || null, account_no: r.account_no || null, holder: r.holder || null, memo: r.memo || null }; }
  function errOf(e) {
    var m = String(e && (e.message || e) || ''); if (/envelope_rrn_blocked/.test(m)) return '주민등록번호 형태는 저장할 수 없습니다.'; if (/envelope_contacts_limit/.test(m)) return '주소록은 5,000명까지 저장할 수 있습니다.'; return C.errMsg(e);
  }

  /* ---------- 불러오기/저장 ---------- */
  function load() {
    if (A.loaded || A.loading) return; A.loading = true; var all = [], from = 0;
    (function page() {
      C.S.sb.from(T).select('*').order('name', { ascending: true }).range(from, from + 999).then(function (r) {
        if (r.error) throw r.error; all = all.concat(r.data || []);
        if ((r.data || []).length === 1000 && from < 5000) { from += 1000; return page(); }
        A.rows = all; A.loaded = true; A.loading = false; A.missing = false; try { C.render(); } catch (x) {}   /* 화면이 아직 없을 때(플랜 안내 화면 등) 그리기 실패를 「불러오지 못함」으로 알리지 않음 */
      }).catch(function (e) { A.loading = false; if (C.isMissing(e)) { A.missing = true; A.loaded = true; } else C.toast('주소록을 불러오지 못했습니다 — ' + errOf(e), true); try { C.render(); } catch (x) {} });
    })();
  }
  function sortRows() { A.rows.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; }); }
  function byId(id) { for (var i = 0; i < A.rows.length; i++) if (A.rows[i].id === id) return A.rows[i]; return null; }
  function selIds() { return Object.keys(A.sel).filter(function (k) { return A.sel[k]; }); }
  var EC = null;
  function entryCount(name) { if (!EC) { EC = {}; S.rows.forEach(function (r) { var k = key(r.person); EC[k] = (EC[k] || 0) + 1; }); } return EC[key(name)] || 0; }

  /* ---------- 화면 ---------- */
  function view() {
    if (!A.loaded) { load(); return '<div class="card empty">주소록을 불러오는 중…</div>'; }
    if (A.missing) return '<div class="card"><h2>주소록을 준비하고 있습니다</h2><p class="sub">주소록 저장소가 아직 준비되지 않았습니다. 준비가 끝나면 바로 쓸 수 있습니다.</p></div>';
    if (A.imp) return viewPreview();
    var h = '<div class="card"><h2>주소록</h2><p class="sub">경조사에 필요한 지인의 연락처·계좌번호를 모아 두시길 바랍니다. <b>내 계정에만 저장</b>되고 다른 사람에게 보이지 않습니다. 이 서비스가 지인에게 연락하거나 정보를 보내는 일도 없습니다.</p>'
      + '<div class="row" style="margin-top:10px"><button class="btn pri" data-act="abadd">+ 사람 추가</button><button class="btn" data-act="abimp">연락처 불러오기 · CSV</button><button class="btn" data-act="absel">' + (A.selecting ? '선택 끝' : '선택') + '</button></div>'
      + '<input class="in" id="ab-q" type="search" placeholder="이름·전화·은행 검색" value="' + esc(A.q) + '" style="margin-top:10px" autocomplete="off"></div><div id="ab-list"></div><div id="ab-bulk"></div>';
    return h;
  }
  function list() { var q = key(A.q); return A.rows.filter(function (r) { return !q || key([r.name, r.phone, r.bank, r.holder, r.memo].join(' ')).indexOf(q) >= 0 || (r.phone || '').replace(/\D/g, '').indexOf(q.replace(/\D/g, '') || '\u0000') >= 0; }); }
  function row(r) {
    var on = !!A.sel[r.id], n = entryCount(r.name), rev = !!A.reveal[r.id];
    return '<div class="abr' + (on ? ' on' : '') + '">' + (A.selecting ? '<button type="button" class="abck' + (on ? ' on' : '') + '" role="checkbox" aria-checked="' + on + '" aria-label="' + esc(r.name) + ' 선택" data-act="absel1" data-id="' + r.id + '">' + (on ? '✓' : '') + '</button>' : '')
      + '<div class="abm"' + (A.selecting ? '' : ' data-act="abedit" data-id="' + r.id + '" role="button" tabindex="0"') + '><div class="top"><b>' + esc(r.name) + '</b><span class="pill">' + esc(relKo(r.relation)) + '</span>' + (n ? '<span class="muted" style="margin-left:auto;font-size:12px">경조사 ' + n + '건</span>' : '') + '</div>'
      + (r.phone ? '<div class="ln"><span class="muted">전화</span> <span class="num">' + esc(r.phone) + '</span></div>' : '')
      + ((r.bank || r.account_no) ? '<div class="ln"><span class="muted">계좌</span> ' + esc(r.bank || '') + ' <span class="num">' + (rev ? esc(r.account_no || '') : mask(r.account_no)) + '</span>' + (r.holder ? ' · ' + esc(r.holder) : '') + '</div>' : '')
      + (r.memo ? '<div class="ln muted">' + esc(r.memo) + '</div>' : '') + '</div>'
      + (!A.selecting && r.account_no ? '<button type="button" class="btn sm" data-act="abrev" data-id="' + r.id + '">' + (rev ? '가리기' : '계좌 보기') + '</button>' : '') + '</div>';
  }
  function after() {
    if (S.tab !== 'ab' || !A.loaded || A.missing || A.imp) return;
    var el = $('ab-list'); if (!el) return; EC = null; var L = list();
    if (!A.rows.length) el.innerHTML = '<div class="card empty"><b>주소록이 비어 있습니다</b><p class="sub" style="margin:6px 0 14px">휴대폰 연락처를 불러오거나 CSV 로 한 번에 올려 보시길 바랍니다.</p><div class="row" style="justify-content:center"><button class="btn pri" data-act="abimp">연락처 불러오기 · CSV</button><button class="btn" data-act="abadd">직접 입력</button></div></div>';
    else if (!L.length) el.innerHTML = '<div class="card empty">검색 결과가 없습니다.</div>';
    else { el.innerHTML = '<div class="card abl">' + L.slice(0, A.limit).map(row).join('') + '</div>' + (L.length > A.limit ? '<button class="btn" data-act="abmore" style="width:100%;margin-top:10px">더 보기 (' + (L.length - A.limit) + '명 남음)</button>' : ''); }
    var b = $('ab-bulk'); if (b) { var n = selIds().length; b.innerHTML = A.selecting ? '<div class="bb"><span><b>' + n + '</b>명 선택</span><button class="btn sm" data-act="absall">현재 목록 전체 선택</button><button class="btn sm" data-act="absnone"' + (n ? '' : ' disabled') + '>해제</button><button class="btn sm dng" data-act="abdel"' + (n ? '' : ' disabled') + '>일괄 삭제</button></div>' : ''; }
  }
  function draw() { C.render(); }

  /* ---------- 추가·수정 ---------- */
  function form(r) {
    return '<h2>' + (r.id ? '주소록 수정' : '사람 추가') + '</h2><div class="fmsg warn" hidden></div>'
      + '<div class="fld"><label>이름</label><input class="in" data-f="name" maxlength="30" value="' + esc(r.name || '') + '" autocomplete="off"></div>'
      + '<div class="fld"><label>전화번호 (선택)</label><input class="in" data-f="phone" inputmode="tel" maxlength="30" value="' + esc(r.phone || '') + '" autocomplete="off"></div>'
      + '<div class="fld"><label>관계</label><select class="sel" data-f="relation">' + C.opts(RELS, r.relation || 'friend') + '</select></div>'
      + '<div class="fld"><label>은행 (선택)</label><input class="in" data-f="bank" maxlength="20" value="' + esc(r.bank || '') + '" placeholder="예: ○○은행" autocomplete="off"></div>'
      + '<div class="fld"><label>계좌번호 (선택)</label><input class="in" data-f="account_no" inputmode="numeric" maxlength="40" value="' + esc(r.account_no || '') + '" autocomplete="off"></div>'
      + '<div class="fld"><label>예금주 (선택)</label><input class="in" data-f="holder" maxlength="30" value="' + esc(r.holder || '') + '" autocomplete="off"></div>'
      + '<div class="fld"><label>메모 (선택)</label><textarea class="in" data-f="memo" maxlength="200" rows="2" style="height:auto;padding:10px 14px">' + esc(r.memo || '') + '</textarea></div>'
      + '<p class="sub" style="font-size:12px">주민등록번호는 저장되지 않습니다.</p>'
      + '<div class="row spread">' + (r.id ? '<button class="btn dng" data-m="del">삭제</button>' : '') + '<span class="grow"></span><button class="btn" data-m="cancel">취소</button><button class="btn pri" data-m="ok">저장</button></div>';
  }
  function openForm(r) {
    C.sheet(form(r), function (v) { var b = build(v); return b.err; }).then(function (v) {
      if (!v) return;
      if (v._m === 'del') return C.confirmDlg('삭제', '<b>' + esc(r.name) + '</b> 님을 주소록에서 삭제하시겠습니까? 경조사 기록은 그대로 남습니다.', '삭제', true).then(function (ok) { if (ok) removeRows([r]); });
      var b = build(v); if (b.err) return C.toast(b.err, true); var f = dbf(b.v);
      var p = r.id ? C.S.sb.from(T).update(f).eq('id', r.id).select().single() : C.S.sb.from(T).insert(f).select().single();
      p.then(function (x) { if (x.error) throw x.error; if (r.id) A.rows = A.rows.map(function (o) { return o.id === r.id ? x.data : o; }); else A.rows.push(x.data); sortRows(); draw(); C.toast('저장했습니다'); })
        .catch(function (e) { C.toast('저장하지 못했습니다 — ' + errOf(e), true); });
    });
  }
  function removeRows(L) {
    var ids = L.map(function (r) { return r.id; }), jobs = [];
    for (var i = 0; i < ids.length; i += 100) (function (part) { jobs.push(C.S.sb.from(T).delete().in('id', part).then(function (x) { if (x.error) throw x.error; })); })(ids.slice(i, i + 100));
    return Promise.all(jobs).then(function () { var set = {}; ids.forEach(function (id) { set[id] = 1; }); A.rows = A.rows.filter(function (r) { return !set[r.id]; }); A.sel = {}; A.undo = L.slice(); draw(); C.toast(L.length + '명을 삭제했습니다', false, ['abundo', '되돌리기']); })
      .catch(function (e) { C.toast('삭제하지 못했습니다 — ' + errOf(e), true); });
  }
  function undo() {
    var L = A.undo; if (!L || !L.length) return; A.undo = null; var jobs = [], rows = L.map(function (r) { var o = dbf(r); o.id = r.id; return o; });
    for (var i = 0; i < rows.length; i += 200) jobs.push(C.S.sb.from(T).insert(rows.slice(i, i + 200)).select().then(function (x) { if (x.error) throw x.error; A.rows = A.rows.concat(x.data || []); }));
    Promise.all(jobs).then(function () { sortRows(); draw(); C.toast('삭제를 되돌렸습니다'); }).catch(function (e) { C.toast('되돌리지 못했습니다 — ' + errOf(e), true); });
  }

  /* ---------- 불러오기 (연락처 앱 · .vcf · CSV) ---------- */
  function csvCell(v) { v = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
  var HDR = ['id', '이름', '전화번호', '관계', '은행', '계좌번호', '예금주', '메모'];
  function toCsv(L) { return '﻿' + [HDR.join(',')].concat(L.map(function (r) { return [r.id, r.name, r.phone, relKo(r.relation), r.bank, r.account_no, r.holder, r.memo].map(csvCell).join(','); })).join('\r\n'); }
  var HM = { id: ['id', '아이디'], name: ['이름', '성명', 'name', '성함', '표시이름'], phone: ['전화번호', '전화', '연락처', '휴대폰', '핸드폰', '휴대전화', 'phone', 'tel', 'mobile'], relation: ['관계', 'relation'], bank: ['은행', '은행명', 'bank'], account_no: ['계좌번호', '계좌', 'account', 'accountno'], holder: ['예금주', '계좌주', 'holder'], memo: ['메모', '비고', 'memo', 'note', '참고'] };
  function parseCsv(text) {
    var rows = D.splitRows(text); if (!rows.length) return { error: '내용이 비어 있습니다.' };
    var head = rows[0].map(function (h) { return key(h).replace(/[()]/g, ''); }), idx = {}, hasHead = false;
    Object.keys(HM).forEach(function (f) { HM[f].forEach(function (n) { var i = head.indexOf(key(n)); if (i >= 0 && idx[f] == null) { idx[f] = i; if (f === 'name') hasHead = true; } }); });
    if (!hasHead) { idx = { name: 0, phone: 1, relation: 2, bank: 3, account_no: 4, holder: 5, memo: 6 }; } else rows = rows.slice(1);
    if (rows.length > 5000) return { error: '한 번에 5,000명까지 불러올 수 있습니다.' };
    return { items: rows.map(function (r) { var g = function (f) { var v = idx[f] == null ? '' : String(r[idx[f]] || '').trim(); return v.replace(/^'(?=[=+\-@])/, ''); }; return { id: g('id'), name: g('name'), phone: g('phone'), relation: g('relation'), bank: g('bank'), account_no: g('account_no'), holder: g('holder'), memo: g('memo') }; }) };
  }
  function qp(s) { try { return decodeURIComponent(s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, '%$1')); } catch (e) { return s; } }
  function parseVcf(text) {
    var out = [], cards = String(text || '').replace(/\r\n?/g, '\n').split(/BEGIN:VCARD/i).slice(1);
    cards.forEach(function (c) {
      c = c.split(/END:VCARD/i)[0]; var lines = [], cur = ''; var raw = c.split('\n');
      for (var i = 0; i < raw.length; i++) { var ln = raw[i]; if (/^[ \t]/.test(ln)) { cur += ln.slice(1); continue; } if (/ENCODING=QUOTED-PRINTABLE/i.test(cur) && /=$/.test(cur)) { cur = cur.slice(0, -1) + ln; continue; } if (cur) lines.push(cur); cur = ln; }
      if (cur) lines.push(cur);
      var name = '', n = '', tels = [], org = '';
      lines.forEach(function (l) {
        if (/^PHOTO|^LOGO|^KEY|^SOUND/i.test(l)) return; var ix = l.indexOf(':'); if (ix < 0) return; var prop = l.slice(0, ix), val = l.slice(ix + 1), P = prop.split(';')[0].toUpperCase().replace(/^ITEM\d+\./, '');
        if (/ENCODING=QUOTED-PRINTABLE/i.test(prop)) val = qp(val); val = val.replace(/\\n/g, ' ').replace(/\\,/g, ',').replace(/\;/g, ';');
        if (P === 'FN') name = val.trim(); else if (P === 'N') { var p = val.split(';'); n = ((p[0] || '') + (p[1] || '')).trim(); if (!n) n = p.join(' ').trim(); } else if (P === 'TEL') tels.push({ t: /CELL|MOBILE/i.test(prop) ? 0 : 1, v: val.trim() }); else if (P === 'ORG') org = val.split(';').join(' ').trim();
      });
      tels.sort(function (a, b) { return a.t - b.t; });
      if (name || n || tels.length) out.push({ name: name || n, phone: tels[0] ? tels[0].v : '', memo: org });
    });
    return out;
  }
  function readFile(f) {
    if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) return C.toast('엑셀 파일은 CSV로 저장해서 올려 주시길 바랍니다.', true);
    if (f.size > 25 * 1024 * 1024) return C.toast('파일은 25MB 이하여야 해요(사진이 든 연락처 파일은 클 수 있습니다).', true);
    var rd = new FileReader(); rd.onload = function () {
      var buf = rd.result, text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { try { text = new TextDecoder('euc-kr').decode(buf); } catch (e2) { return C.toast('파일 글자 형식을 읽지 못했습니다. UTF-8로 저장해 주시길 바랍니다.', true); } }
      if (/BEGIN:VCARD/i.test(text)) return prepare({ items: parseVcf(text) }, 'vcf');
      prepare(parseCsv(text), 'csv');
    }; rd.readAsArrayBuffer(f);
  }
  function pick() {
    navigator.contacts.select(['name', 'tel'], { multiple: true }).then(function (res) {
      if (!res || !res.length) return;
      prepare({ items: res.map(function (c) { return { name: (c.name && c.name[0]) || '', phone: (c.tel && c.tel[0]) || '' }; }) }, 'pick');
    }).catch(function () { C.toast('연락처를 불러오지 못했습니다. 파일로 올려 보시길 바랍니다.', true); });
  }
  function prepare(res, src) {
    if (res.error) return C.toast(res.error, true); if (!res.items.length) return C.toast('불러올 연락처가 보이지 않습니다.', true);
    var byKey = {}, byId = {}, byNamePhone = {}; A.rows.forEach(function (r) { (byKey[key(r.name)] = byKey[key(r.name)] || []).push(r); byId[r.id] = r; byNamePhone[key(r.name) + '|' + (r.phone || '').replace(/\D/g, '')] = r; });
    var seen = {}, items = res.items.map(function (o, i) {
      var b = build(o), it = { line: i + 1, v: b.v, err: b.err, action: 'add', target: null };
      if (b.err) { it.action = 'err'; return it; }
      var tgt = null;
      if (o.id && byId[o.id]) tgt = byId[o.id];
      else { var np = key(b.v.name) + '|' + (b.v.phone || '').replace(/\D/g, ''); if (byNamePhone[np]) tgt = byNamePhone[np]; else if (src === 'csv' && byKey[key(b.v.name)] && byKey[key(b.v.name)].length === 1) tgt = byKey[key(b.v.name)][0]; }
      var sk = key(b.v.name) + '|' + (b.v.phone || '').replace(/\D/g, ''); if (!tgt && seen[sk]) { it.action = 'skip'; it.note = '파일 안에서 중복'; return it; } seen[sk] = 1;
      if (tgt) {
        var same = src !== 'csv' || ['name', 'phone', 'relation', 'bank', 'account_no', 'holder', 'memo'].every(function (f) { return (b.v[f] || '') === (tgt[f] || ''); });
        if (same) { it.action = 'skip'; it.note = '이미 있음'; return it; } it.action = 'upd'; it.target = tgt;
      }
      return it;
    });
    A.imp = { items: items, src: src, keepEmpty: false }; S.tab = 'ab'; draw();
  }
  function cnt(a) { return A.imp.items.filter(function (x) { return x.action === a; }).length; }
  function viewPreview() {
    var I = A.imp, add = cnt('add'), upd = cnt('upd'), skip = cnt('skip'), er = cnt('err');
    return '<div class="card"><h2>불러오기 미리보기</h2><div class="kpis"><div class="kpi"><div class="l">새로 추가</div><div class="v num">' + add + '</div></div><div class="kpi"><div class="l">수정</div><div class="v num">' + upd + '</div></div><div class="kpi"><div class="l">건너뜀</div><div class="v num">' + skip + '</div></div><div class="kpi"><div class="l">오류</div><div class="v num">' + er + '</div></div></div>'
      + (upd ? '<p class="sub" style="margin-top:8px">「수정」은 이미 있는 사람(같은 이름·전화번호 또는 파일의 id)에게 새 내용을 덮어씁니다. 되돌릴 수 없으니 필요하면 먼저 지금 주소록을 CSV로 내려받아 두시길 바랍니다.</p>' : '')
      + '<div class="row" style="margin-top:12px"><button class="btn" data-act="abimpcancel">취소</button><button class="btn pri" data-act="abimpgo"' + (add + upd ? '' : ' disabled') + '>' + (add + upd) + '명 반영하기</button></div>'
      + '</div><div class="card" style="overflow:auto"><table class="tbl pv"><thead><tr><th>줄</th><th>상태</th><th>이름</th><th>전화</th><th>메모</th></tr></thead><tbody>' + I.items.slice(0, 200).map(function (x) { return '<tr class="' + (x.action === 'err' ? 'bad' : x.action === 'skip' ? 'dup' : '') + '"><td>' + x.line + '</td><td>' + ({ add: '추가', upd: '수정', skip: '건너뜀', err: '오류' })[x.action] + '</td><td>' + esc(x.v.name) + '</td><td>' + esc(x.v.phone || '') + '</td><td>' + esc(x.err || x.note || '') + '</td></tr>'; }).join('') + '</tbody></table>'
      + (I.items.length > 200 ? '<p class="sub">미리보기는 200줄까지만 보여 드려요(전체 ' + I.items.length + '줄 처리).</p>' : '')
      + '</div>';
  }
  function go() {
    var I = A.imp; if (!I) return; var adds = [], upds = [];
    I.items.forEach(function (x) { if (x.action === 'add') adds.push(dbf(x.v)); else if (x.action === 'upd') { var f = dbf(x.v), t = x.target; upds.push({ id: t.id, f: f }); } });
    var done = 0, jobs = [];
    for (var i = 0; i < adds.length; i += 200) (function (part) { jobs.push(C.S.sb.from(T).insert(part).select().then(function (x) { if (x.error) throw x.error; A.rows = A.rows.concat(x.data || []); done += part.length; })); })(adds.slice(i, i + 200));
    upds.forEach(function (u) { jobs.push(C.S.sb.from(T).update(u.f).eq('id', u.id).select().single().then(function (x) { if (x.error) throw x.error; A.rows = A.rows.map(function (o) { return o.id === u.id ? x.data : o; }); done++; })); });
    C.toast('반영하는 중…');
    Promise.all(jobs).then(function () { A.imp = null; sortRows(); draw(); C.toast(done + '명을 반영했습니다'); }).catch(function (e) { C.toast('일부만 반영됐을 수 있습니다 — ' + errOf(e), true); A.loaded = false; A.imp = null; draw(); });
  }
  function importSheet() {
    var canPick = !!(navigator.contacts && navigator.contacts.select && window.ContactsManager);
    C.sheet('<h2>연락처 불러오기 · CSV</h2>'
      + (canPick ? '<div class="warn"><b>이 기기에서는 연락처 앱에서 바로 고를 수 있습니다.</b><br><button class="btn pri" data-m="pick" style="margin-top:8px">연락처에서 선택</button></div>' : '')
      + '<div class="warn"><b>① 휴대폰 연락처 파일(.vcf)</b><br><span class="sub">아이폰·갤럭시 모두 연락처 앱에서 <b>.vcf</b> 파일로 내보낼 수 있습니다. 아이폰은 웹에서 연락처를 바로 열 수 없어 이 방법을 씁니다.<br>· 갤럭시: 연락처 앱 → 메뉴(≡) → 연락처 관리 → 연락처 불러오기/내보내기 → 내보내기<br>· 아이폰: 연락처 앱에서 사람을 골라 「연락처 공유」(여러 명은 iCloud.com 의 주소록에서 선택 후 vCard 내보내기)<br>기종·버전에 따라 메뉴 이름이 조금 다를 수 있습니다.</span></div>'
      + '<div class="warn"><b>② CSV 파일로 한꺼번에 추가·수정</b><br><span class="sub">양식을 내려받아 엑셀에서 채운 뒤 올리시길 바랍니다. 「현재 주소록 CSV」를 내려받아 고쳐 올리면 <b>일괄 수정</b>이 됩니다(id 칸은 지우지 마시길 바랍니다). 엑셀에서 앞자리 0 이 사라져도 전화번호는 자동 보정됩니다.</span><div class="row" style="margin-top:8px"><button class="btn sm" data-m="tpl">양식 내려받기</button><button class="btn sm" data-m="cur">현재 주소록 CSV 내려받기</button></div></div>'
      + '<label class="btn pri" style="margin-top:10px">파일 선택 (.vcf · .csv)<input id="ab-file" type="file" accept=".vcf,.csv,.txt,text/vcard,text/csv" hidden></label>'
      + '<div class="row" style="margin-top:10px"><span class="grow"></span><button class="btn" data-m="cancel">닫기</button></div>').then(function (v) {
      if (!v) return;
      if (v._m === 'pick') return pick();
      if (v._m === 'tpl') return C.download('주소록_양식.csv', '﻿id,이름,전화번호,관계,은행,계좌번호,예금주,메모\r\n,김민준,010-1234-5678,친구,○○은행,000-00-000000,김민준,대학 동기\r\n', 'text/csv;charset=utf-8');
      if (v._m === 'cur') return C.download('주소록_' + D.today() + '.csv', toCsv(A.rows), 'text/csv;charset=utf-8');
    });
  }

  /* ---------- 연결 ---------- */
  C.ACT.abadd = function () { openForm({ relation: 'friend' }); };
  C.ACT.abedit = function (b) { var r = byId(b.getAttribute('data-id')); if (r) openForm(r); };
  C.ACT.abimp = importSheet;
  C.ACT.absel = function () { A.selecting = !A.selecting; A.sel = {}; draw(); };
  C.ACT.absel1 = function (b) { var id = b.getAttribute('data-id'); A.sel[id] = !A.sel[id]; after(); };
  C.ACT.absall = function () { list().forEach(function (r) { A.sel[r.id] = true; }); after(); };
  C.ACT.absnone = function () { A.sel = {}; after(); };
  C.ACT.abmore = function () { A.limit += 150; after(); };
  C.ACT.abrev = function (b) { var id = b.getAttribute('data-id'); A.reveal[id] = !A.reveal[id]; after(); };
  C.ACT.abundo = undo; C.ACT.abimpgo = go; C.ACT.abimpcancel = function () { A.imp = null; draw(); };
  C.ACT.abdel = function () {
    var ids = selIds(); if (!ids.length) return; var L = ids.map(byId).filter(Boolean);
    C.confirmDlg(ids.length + '명 삭제', '선택한 <b>' + ids.length + '명</b>을 주소록에서 삭제합니다. 경조사 기록은 그대로 남습니다. 바로 뒤에는 「되돌리기」를 누를 수 있지만, 화면을 나가면 복구할 수 없습니다.', '삭제', true,
      '<label class="chk"><input type="checkbox" data-f="bk" checked><span>삭제 전에 이 기기에 CSV 백업 저장<em>계좌번호가 들어 있으니 보관에 신경 써 주시길 바랍니다</em></span></label>').then(function (v) {
      if (!v) return; if (v.bk) C.download('주소록_삭제전_백업_' + D.today() + '.csv', toCsv(L), 'text/csv;charset=utf-8'); removeRows(L);
    });
  };
  document.addEventListener('change', function (e) { if (e.target.id === 'ab-file') { var ov = e.target.closest('.ov'); if (ov) { var cb = ov.querySelector('[data-m="cancel"]'); if (cb) cb.click(); } readFile(e.target.files && e.target.files[0]); e.target.value = ''; } });
  var tm; document.addEventListener('input', function (e) { if (e.target.id === 'ab-q') { A.q = e.target.value; clearTimeout(tm); tm = setTimeout(after, 150); } });
  /* ---------- 경조사 내역 ↔ 주소록 연결: 이름이 같은 사람의 연락처 카드(기록은 그대로, 화면에서 이름으로 찾아 보여 줍니다) ---------- */
  function cardHtml(name) {
    if (!name) return '';
    if (!A.loaded) { load(); return '<div class="abx muted">주소록을 불러오는 중입니다…</div>'; }
    if (A.missing) return '';
    var m = A.rows.filter(function (r) { return key(r.name) === key(name); });
    if (!m.length) return '<div class="abx muted">주소록에 없는 분입니다. <button type="button" class="btn sm" data-act="abxadd" data-name="' + esc(name) + '">주소록에 추가</button></div>';
    return m.map(function (r) {
      return '<div class="abx"><div class="top"><b>' + esc(r.name) + '</b> <span class="pill">' + esc(relKo(r.relation)) + '</span><span class="muted" style="margin-left:auto;font-size:11.5px">내 주소록</span></div>'
        + (r.phone ? '<div class="ln"><span class="muted">전화</span> <span class="num">' + esc(r.phone) + '</span></div>' : '')
        + ((r.bank || r.account_no) ? '<div class="ln"><span class="muted">계좌</span> ' + esc(r.bank || '') + ' <span class="num" data-abxn="' + r.id + '">' + mask(r.account_no) + '</span>' + (r.holder ? ' · ' + esc(r.holder) : '') + (r.account_no ? ' <button type="button" class="btn sm" data-act="abxrev" data-id="' + r.id + '">계좌 보기</button>' : '') + '</div>' : '')
        + (!r.phone && !r.bank && !r.account_no ? '<div class="ln muted">저장된 연락처·계좌가 없습니다</div>' : '')
        + (r.memo ? '<div class="ln muted">' + esc(r.memo) + '</div>' : '') + '</div>';
    }).join('');
  }
  C.ACT.abxrev = function (b) {
    var r = byId(b.getAttribute('data-id')); if (!r) return; var el = document.querySelector('[data-abxn="' + r.id + '"]'); if (!el) return;
    var on = b.getAttribute('data-on') === '1'; el.textContent = on ? mask(r.account_no) : (r.account_no || ''); b.setAttribute('data-on', on ? '0' : '1'); b.textContent = on ? '계좌 보기' : '가리기';
  };
  C.ACT.abxadd = function (b) { var nm = b.getAttribute('data-name') || ''; var ov = b.closest('.ov'); var cb = ov && ov.querySelector('[data-m="cancel"]'); if (cb) cb.click(); setTimeout(function () { openForm({ relation: 'friend', name: nm }); }, 60); };
  var pre = 0, piv = setInterval(function () { if (A.loaded || ++pre > 60) return clearInterval(piv); if (C.S && C.S.sb && !A.loading) load(); }, 700);   // 로그인 뒤 조용히 미리 불러옴
  C.ext = { view: view, after: after, cardHtml: cardHtml, reset: function () { A.loaded = false; A.rows = []; A.imp = null; A.sel = {}; A.selecting = false; }, count: function () { return A.rows.length; }, csv: function () { return toCsv(A.rows); } };
})();
