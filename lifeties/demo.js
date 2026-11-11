/* Lifeties 둘러보기 — 코드를 입력하면 로그인 없이 샘플 기록으로 화면을 둘러봅니다.
   · 서버에는 아무것도 보내지 않고, 기록은 이 화면을 닫으면 사라져요(메모리에만 있습니다).
   · 코드는 해시로만 들어 있습니다. 샘플 데이터라서 코드가 알려져도 개인 정보는 없습니다.
   · 코드를 바꾸려면 CODE_HASH 를 새 코드의 SHA-256 으로 바꿉니다. */
(function () {
  var CODE_HASH = 'e9fcc34d4cd9e9029fc45fc7a28c578bfc4cce91a57c73531e9f3f943b702df7';
  function sha(t) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); }
  function pad(n) { return ('0' + n).slice(-2); }
  function ds(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function off(n) { var d = new Date(); d.setDate(d.getDate() + n); return ds(d); }
  var NAMES = ['김민준', '이서연', '박지호', '최수아', '정도윤', '강하은', '조예준', '윤서윤', '장시우', '임지안', '한유진', '오태민', '서나연', '신재원', '권소율', '황지훈', '안채원', '송현우', '류하린', '문건우', '배수빈', '백지유', '홍석진', '남다은', '양준서'];
  var KINDS = ['wedding', 'funeral', 'baby', 'birthday', 'housewarm', 'etc'], RELS = ['friend', 'school', 'work', 'family', 'relative', 'acquaint', 'etc'], GIFTS = ['cash', 'cash', 'cash', 'gift', 'wreath', 'etc'];
  var AMTS = [30000, 50000, 50000, 100000, 100000, 200000, 300000, 70000, 150000, 500000], LABELS = ['입학식', '퇴임식', '전시 개막', '승진 축하'], BANKS = ['[은행A]', '[은행B]', '[은행C]'];
  var uid = 0; function nid() { uid++; return 'demo-' + uid; }
  function seed() {
    var rows = [], first = new Date(); first.setDate(1);
    for (var i = 1; i <= 100; i++) {
      var dir = i % 5 === 0 ? 'in' : (i % 5 === 1 || i % 5 === 2) ? 'out' : (i % 2 === 0 ? 'in' : 'out'), ev;
      if (i <= 6) ev = off([3, 5, 9, 14, 21, 28][i - 1]); else if (i <= 14) { var d = new Date(first); d.setDate(1 + (i - 7)); ev = d <= new Date() ? ds(d) : off(-(i)); } else if (i <= 18) ev = '1990-01-01'; else ev = off(-((i * 37) % 1000 + 5));
      if (ev > ds(new Date())) dir = 'out';
      var g = GIFTS[(i * 11) % 6], a = AMTS[(i * 13) % 10], k = KINDS[i % 6];
      rows.push({ id: nid(), user_id: 'demo', direction: dir, kind: k, event_date: ev, person: NAMES[(i * 3 + Math.floor(i / 4)) % 25], relation: RELS[(i * 5) % 7], amount: g === 'gift' ? a / 2 : a, gift: g, attended: !(i % 9 === 0 && ev <= ds(new Date())), invited: i % 11 !== 0,
        memo: '[데모] 둘러보기 ' + i + (i % 13 === 0 ? ' · 모바일 청첩장 받음' : i % 17 === 0 ? ' · 답례 필요' : ''), kind_label: k === 'etc' ? LABELS[i % 4] : null, created_at: new Date(Date.now() - i * 3600e3).toISOString(), updated_at: new Date().toISOString() });
    }
    [['wedding', 12, '청첩장 · 신랑 김민준·신부 이서연 · 오후 2시 · 서울 [예식장 이름] · https://example.com/invite/1'], ['wedding', 26, '청첩장 · 오전 11시 30분 · 부산 [예식장 이름] · https://example.com/invite/2'], ['funeral', 4, '부고 · 빈소: [장례식장 이름] 3호실 · https://example.com/notice/1']].forEach(function (x, n) {
      rows.push({ id: nid(), user_id: 'demo', direction: 'out', kind: x[0], event_date: off(x[1]), person: NAMES[n + 20], relation: RELS[n + 1], amount: 0, gift: 'cash', attended: true, invited: true, memo: '[데모] ' + x[2], kind_label: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    });
    var seen = {}, contacts = []; rows.forEach(function (r, n) { if (seen[r.person]) return; seen[r.person] = 1; contacts.push({ id: nid(), user_id: 'demo', name: r.person, phone: '010-0000-' + ('000' + (n + 1)).slice(-4), relation: r.relation, bank: BANKS[n % 3], account_no: '000-0000-' + ('00000' + n * 137).slice(-6), holder: r.person, memo: '[데모] 시험용 연락처', created_at: r.created_at, updated_at: r.created_at }); });
    return { lifeties_entries: rows, lifeties_contacts: contacts };
  }
  function client() {
    var store = seed();
    function Q(name) {
      var st = { op: 'select', f: [], o: [], a: null, b: null, one: false, v: null }, q = {};
      ['select', 'order', 'range', 'limit', 'eq', 'in', 'single', 'insert', 'update', 'delete'].forEach(function (m) {
        q[m] = function (x, y) {
          if (m === 'select') { if (st.op === 'select') st.op = 'select'; }
          else if (m === 'order') st.o.push([x, !(y && y.ascending === false)]);
          else if (m === 'range') { st.a = x; st.b = y; }
          else if (m === 'limit') st.b = x - 1, st.a = 0;
          else if (m === 'eq') st.f.push(function (r) { return r[x] === y; });
          else if (m === 'in') st.f.push(function (r) { return y.indexOf(r[x]) >= 0; });
          else if (m === 'single') st.one = true;
          else { st.op = m; st.v = x; }
          return q;
        };
      });
      q.then = function (ok, bad) {
        var T = store[name] || (store[name] = []), res;
        var hit = T.filter(function (r) { return st.f.every(function (f) { return f(r); }); });
        if (st.op === 'insert') { var arr = Array.isArray(st.v) ? st.v : [st.v]; res = arr.map(function (x) { var r = Object.assign({ id: nid(), user_id: 'demo', created_at: new Date().toISOString() }, x, { updated_at: new Date().toISOString() }); T.push(r); return r; }); }
        else if (st.op === 'update') { hit.forEach(function (r) { Object.assign(r, st.v, { updated_at: new Date().toISOString() }); }); res = hit; }
        else if (st.op === 'delete') { store[name] = T.filter(function (r) { return hit.indexOf(r) < 0; }); res = []; }
        else { res = hit.slice(); st.o.slice().reverse().forEach(function (o) { res.sort(function (x, y) { return (x[o[0]] < y[o[0]] ? -1 : x[o[0]] > y[o[0]] ? 1 : 0) * (o[1] ? 1 : -1); }); }); if (st.a != null) res = res.slice(st.a, st.b + 1); }
        res = res.map(function (r) { return Object.assign({}, r); });
        return Promise.resolve({ data: st.one ? (res[0] || null) : res, error: null }).then(ok, bad);
      };
      return q;
    }
    return { from: Q, rpc: function (n) { return Promise.resolve({ data: n === 'lifeties_has_access' ? true : { entries: 0, contacts: 0 }, error: null }); }, auth: { getSession: function () { return Promise.resolve({ data: { session: { user: { id: 'demo' } } } }); } } };
  }
  window.LIFETIES_DEMO = {
    on: function () { try { return sessionStorage.getItem('lt-demo') === '1'; } catch (e) { return false; } },
    enter: function (code) { return sha(String(code || '').trim().toUpperCase()).then(function (h) { var ok = h === CODE_HASH; if (ok) { try { sessionStorage.setItem('lt-demo', '1'); } catch (e) {} } return ok; }); },
    exit: function () { try { sessionStorage.removeItem('lt-demo'); } catch (e) {} },
    client: client
  };
})();
