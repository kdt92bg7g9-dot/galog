/* 기본 통화 · 원화 환산(2026-11-24 대표 지시 「원화뿐 아니라 다른 통화도 — 사용자가 고른 통화를 기본으로, 아래에 원화 환산 금액도」)
   · 기록은 지금처럼 원화(₩)로 저장한다. 기본 통화를 바꾸면 화면에 보이는 금액 · 입력 칸만 그 통화가 된다(이미 적은 기록은 바꾸지 않음).
     입력한 금액은 그날 환율로 원화로 바꿔 저장 → 다시 볼 때는 오늘 환율로 그 통화로 보여 준다(환율이 바뀌면 끝자리가 조금 달라질 수 있음).
   · 환율: 서버 함수 fx-rate(Frankfurter · 유럽중앙은행 기준 환율, 하루 한 번 바뀜 — 실시간 시세 아님). 이 기기에 6시간 보관.
   · 설정: 내 계정 「기본 통화」 — 계정 설정값(datasmith_user_prefs.prefs.currency, 본인만)과 이 기기(ds.fx.v1)에 저장. */
(function () {
  'use strict';
  if (window.DS_FX) return;
  var URL_ = 'https://rnyfvhttbqkuaixotloc.supabase.co/functions/v1/fx-rate';
  var K = 'ds.fx.v1', RK = 'ds.fx.rates.v1';
  var LIST = [['KRW', '대한민국 원'], ['USD', '미국 달러'], ['EUR', '유로'], ['JPY', '일본 엔'], ['CNY', '중국 위안'], ['GBP', '영국 파운드'], ['CHF', '스위스 프랑'], ['CAD', '캐나다 달러'], ['AUD', '호주 달러'], ['NZD', '뉴질랜드 달러'], ['SGD', '싱가포르 달러'], ['HKD', '홍콩 달러'], ['THB', '태국 바트'], ['PHP', '필리핀 페소'], ['IDR', '인도네시아 루피아'], ['MYR', '말레이시아 링깃'], ['INR', '인도 루피'], ['SEK', '스웨덴 크로나'], ['NOK', '노르웨이 크로네'], ['DKK', '덴마크 크로네'], ['PLN', '폴란드 즈워티'], ['CZK', '체코 코루나'], ['HUF', '헝가리 포린트'], ['TRY', '튀르키예 리라'], ['MXN', '멕시코 페소'], ['BRL', '브라질 헤알'], ['ZAR', '남아공 랜드'], ['ILS', '이스라엘 셰켈']];
  var ZERO = { KRW: 1, JPY: 1, IDR: 1, HUF: 1 };
  function get(k, f) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? f : v; } catch (e) { return f; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var st = get(K, {}) || {}, rates = get(RK, null);
  function cur() { var c = String(st.cur || 'KRW').toUpperCase(); return LIST.some(function (x) { return x[0] === c; }) ? c : 'KRW'; }
  /* 1 통화 = 원화 얼마. 환율이 없으면 0(그때는 원화로 보여 줌) */
  function rate(c) { c = c || cur(); if (c === 'KRW') return 1; var r = rates && rates.krw && +rates.krw[c]; return r > 0 ? r : 0; }
  function on() { return cur() !== 'KRW' && rate() > 0; }
  function dec(c) { return ZERO[c || cur()] ? 0 : 2; }
  function sym(c) { c = c || cur(); try { var p = new Intl.NumberFormat('ko-KR', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol' }).formatToParts(1).filter(function (x) { return x.type === 'currency'; })[0]; return p ? p.value : c; } catch (e) { return c; } }
  function krwStr(n) { n = Math.round(n || 0); return (n < 0 ? '−' : '') + '₩' + Math.abs(n).toLocaleString('ko-KR'); }
  /* 원화 금액 → 기본 통화 글자(「CHF 12.50」) */
  function fmt(krw) {
    if (!on()) return krwStr(krw);
    var c = cur(), v = (+krw || 0) / rate(), d = Math.abs(v) >= 1000 ? 0 : dec(c);   /* 1,000 넘으면 소수점 없이(좁은 칸에서 잘리지 않게) */
    var s = Math.abs(v).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (v < 0 ? '−' : '') + c + ' ' + s;
  }
  function fromKrw(krw) { if (!on()) return Math.round(+krw || 0); var d = dec(), f = Math.pow(10, d); return Math.round((+krw || 0) / rate() * f) / f; }
  function toKrw(v) { if (!on()) return Math.round(+v || 0); return Math.round((+v || 0) * rate()); }
  function ymd() { var d = new Date(Date.now() + 9 * 3600e3); return d.toISOString().slice(0, 10); }
  var busy = null;
  function load(force) {
    if (!force && rates && rates.at && Date.now() - rates.at < 6 * 3600e3) return Promise.resolve(rates);
    if (busy) return busy;
    busy = fetch(URL_).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.krw) { var was = rate(); rates = { krw: j.krw, date: j.date || '', at: Date.now() }; put(RK, rates); if (was !== rate()) fire(); }
      return rates;
    }).catch(function () { return rates; }).then(function (x) { busy = null; return x; });
    return busy;
  }
  function fire() { try { window.dispatchEvent(new Event('ds-fx')); } catch (e) {} }
  function setLocal(c) { c = String(c || 'KRW').toUpperCase(); if (c === st.cur) return; st.cur = c; put(K, st); fire(); }
  /* 계정 설정값 읽기 · 쓰기(datasmith_user_prefs.prefs.currency — 다른 설정값은 그대로 둠) */
  async function pull(sb) {
    try {
      var s = await sb.auth.getSession(); var u = s && s.data && s.data.session && s.data.session.user; if (!u) return cur();
      var r = await sb.from('datasmith_user_prefs').select('prefs').eq('user_id', u.id).maybeSingle();
      var c = r && r.data && r.data.prefs && r.data.prefs.currency; if (c) { setLocal(c); st.chosen = 1; put(K, st); } else if (r && !r.error) { st.chosen = 0; put(K, st); }
    } catch (e) {}
    return cur();
  }
  async function save(sb, c) {
    var s = await sb.auth.getSession(); var u = s && s.data && s.data.session && s.data.session.user; if (!u) throw new Error('login');
    var r = await sb.from('datasmith_user_prefs').select('prefs').eq('user_id', u.id).maybeSingle();
    var p = Object.assign({}, (r && r.data && r.data.prefs) || {}); p.currency = c;
    var w = await sb.from('datasmith_user_prefs').upsert({ user_id: u.id, prefs: p, updated_at: new Date().toISOString() });
    if (w.error) throw w.error;
    st.chosen = 1; put(K, st); setLocal(c); if (c !== 'KRW') await load(true);
    return true;
  }
  window.DS_FX = { list: LIST, cur: cur, rate: rate, on: on, dec: dec, sym: sym, fmt: fmt, krw: krwStr, fromKrw: fromKrw, toKrw: toKrw, load: load, pull: pull, save: save, info: function () { return rates ? { date: rates.date } : null; },
    /* 처음 한 번 묻기: 계정에 고른 통화가 없고(chosen === 0), 이 기기에서 닫은 적도 없을 때 */
    needAsk: function () { return st.chosen === 0 && !st.skip; }, skip: function () { st.skip = 1; put(K, st); } };
  if (cur() !== 'KRW') load();
})();
