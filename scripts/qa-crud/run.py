#!/usr/bin/env python3
"""저장 · 수정 · 삭제 자동 시험 (2026-11-23 대표 「기능마다 저장 · 수정 · 삭제까지 자동으로 눌러 보는 시험」)
실제 서버 · 이용자 기록은 쓰지 않는다 — 꾸민 예시 기록이 든 시험 화면(이 폴더의 mock-crud.js: 쓴 내용을 기억하는 가짜 서버).
  python3 scripts/qa-crud/run.py            가계부 · 반려동물 · 육아 모두
  python3 scripts/qa-crud/run.py ledger     하나만
결과: 단계마다 통과/실패, 화면 스크립트 오류. 실패가 있으면 종료 코드 1.
필요한 것: playwright(파이썬) · 크롬. 화면 흐름이 바뀌면 이 파일의 단계도 같은 판에서 고친다."""
import sys, re, json, pathlib, os
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[1]
MOCK = (HERE / 'mock-crud.js').read_text()
SRC = pathlib.Path(__file__).read_text()
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
CT = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json', '.woff2': 'font/woff2'}
IGN = ('ResizeObserver', 'Failed to fetch', 'NetworkError', 'Load failed', 'net::', 'favicon')

def handler(route):
    u = route.request.url
    if 'supabase' in u and u.split('?')[0].endswith('.js'): return route.fulfill(body=MOCK, content_type='application/javascript')
    if '.supabase.co' in u: return route.fulfill(status=200, body='[]', content_type='application/json', headers={'access-control-allow-origin': '*'})
    if u.startswith('https://galog.kr/'):
        p = re.sub(r'[?#].*$', '', u[len('https://galog.kr/'):]) or 'index.html'
        f = ROOT / p
        if f.is_dir(): f = f / 'index.html'
        if f.is_file(): return route.fulfill(path=str(f), content_type=CT.get(f.suffix, 'application/octet-stream'))
        return route.fulfill(status=404, body='')
    return route.abort()

INIT = """try { localStorage.setItem('ds.qa.show', '1'); if (!sessionStorage.getItem('qa.onb')) localStorage.setItem('ds.onb.skip', '1'); if (!sessionStorage.getItem('qa.todopop')) localStorage.setItem('ds.todo.pop.skip', '1'); } catch (e) {}
try { if (!sessionStorage.getItem('ds.glance.keep')) sessionStorage.setItem('ds.glance.s', '1'); } catch (e) {}
try { (function () { var d = new Date(); localStorage.setItem('ds.baby.bknote', d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); })(); if (!localStorage.getItem('ds.fx.v1')) localStorage.setItem('ds.fx.v1', JSON.stringify({ skip: 1 })); localStorage.setItem('ds.help.intro','1'); localStorage.setItem('ds-lang-pick','kr'); localStorage.setItem('ds.qa.first','done'); ['asset','semteo','pet','ledger','care'].forEach(function(k){localStorage.setItem('ds-a2hs2:'+k,JSON.stringify({never:1,n:9,t:Date.now()}))}); localStorage.setItem('ds-a2hs','never'); localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify({user:{id:'u-demo'}})); } catch(e){}
document.addEventListener('DOMContentLoaded',function(){var s=document.createElement('style');s.textContent='#ds-chat-btn,#ds-chat,#ds-cs,#previewBar,#ds-beta-pill,#ds-beta-bub,.ds-beta-note,#ds-ia,[id^=ds-a2hs],.ds-a2hs,#ds-sigw,#ds-hi,#ds-help-intro{display:none!important}';document.head.appendChild(s);});"""

R = []
def ok(svc, step, cond, why=''):
    R.append((svc, step, bool(cond), why)); print(('  통과 ' if cond else '  실패 ') + svc + ' · ' + step + ('' if cond else ' — ' + why), flush=True)

def clean(pg):
    pg.evaluate("(function(){['ds-hi','ds-sigw','ds-gd','ds-help-intro'].forEach(function(i){var x=document.getElementById(i);x&&x.remove()});return 1})()")

def fam_open(pg):
    # 서비스 화면의 가족 · 프로필 칸은 접혀 있음(2026-12-02 덜어내기) — 「바꾸기」로 펼침
    pg.evaluate("() => { var b = document.querySelector('.fam-min:not(.fam-open) [data-fam-sw]'); b && b.click(); }"); pg.wait_for_timeout(350)

def click_text(pg, sel, txt):
    return pg.evaluate("a => { var b = [].filter.call(document.querySelectorAll(a[0]), function (x) { return x.offsetParent !== null && (x.textContent || '').indexOf(a[1]) >= 0; })[0]; if (b) { b.scrollIntoView({block:'center'}); b.click(); } return !!b; }", [sel, txt])

def ledger(pg):
    S = 'ledger'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=\"me\"]');b&&b.click();return 1})()"); pg.wait_for_timeout(700)
    live = lambda: pg.evaluate("() => Object.keys(window.__ENT).filter(function(k){return k.indexOf('book/')===0 && !window.__ENT[k].deleted}).length")
    n0 = live()
    # 1. 저장
    ok(S, '지출 창 열기', click_text(pg, 'button', '지출 기록')); pg.wait_for_timeout(700)
    pg.fill('#fAmt', '12345'); pg.fill('#fMemo', '(시험) 저장 확인')
    pg.click('[data-save="book"]'); pg.wait_for_timeout(1500)
    nid = pg.evaluate("() => { var k = Object.keys(window.__ENT).filter(function(k){ var e = window.__ENT[k]; return e.value && e.value.memo === '(시험) 저장 확인'; })[0]; return k ? k.split('/')[1] : ''; }")
    ok(S, '지출 저장 → 서버에 1건', live() == n0 + 1 and nid, 'live %s→%s' % (n0, live()))
    ok(S, '저장 뒤 목록에 그 줄', pg.evaluate("id => !!document.querySelector('[data-ebook=\"' + id + '\"]')", nid))
    # 2. 수정
    pg.evaluate("id => { var b = document.querySelector('[data-ebook=\"' + id + '\"]'); b && b.click(); }", nid); pg.wait_for_timeout(700)
    ok(S, '수정 창 열기', pg.evaluate("() => !!document.querySelector('[data-upd=\"book\"]')"))
    pg.fill('#fAmt', '23456'); pg.click('[data-upd="book"]'); pg.wait_for_timeout(1300)
    ok(S, '수정 → 금액 바뀜', pg.evaluate("id => { var e = window.__ENT['book/' + id]; return e && e.value && e.value.amount === 23456; }", nid))
    # 3. 삭제(두 번 누름)
    pg.evaluate("id => { var b = document.querySelector('[data-ebook=\"' + id + '\"]'); b && b.click(); }", nid); pg.wait_for_timeout(700)
    d1 = pg.evaluate("() => { var b = document.querySelector('[data-del=\"book\"]'); if (!b) return false; b.click(); return true; }"); pg.wait_for_timeout(300)
    gone1 = pg.evaluate("id => !!(window.__ENT['book/' + id] && window.__ENT['book/' + id].deleted)", nid)
    ok(S, '삭제는 한 번 눌러서는 안 지움', d1 and not gone1)
    pg.evaluate("() => { var b = document.querySelector('[data-del=\"book\"]'); b && b.click(); }"); pg.wait_for_timeout(1300)
    ok(S, '두 번 누르면 삭제', pg.evaluate("id => !!(window.__ENT['book/' + id] && window.__ENT['book/' + id].deleted)", nid))
    # 4. 수입 저장(화면의 「data-form=book:income」 단추와 같은 값으로 엶)
    def form(kind):
        pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w) w.hidden = true; }")
        pg.evaluate("k => { var b = document.createElement('button'); b.setAttribute('data-form', 'book:' + k); document.getElementById('app').appendChild(b); b.click(); b.remove(); }", kind); pg.wait_for_timeout(700)
        return pg.evaluate("k => !!document.querySelector('[data-save=\"book\"][data-kind=\"' + k + '\"]')", kind)
    ok(S, '수입 창 열기', form('income'))
    pg.fill('#fAmt', '1000'); pg.fill('#fMemo', '(시험) 수입'); pg.click('[data-save="book"]'); pg.wait_for_timeout(1300)
    ok(S, '수입 저장', pg.evaluate("() => Object.keys(window.__ENT).some(function(k){ var v = window.__ENT[k].value; return v && v.memo === '(시험) 수입' && v.kind === 'income'; })"))
    # 4-1. 지원금 · 수당(2026-11-23): 분류를 고르면 이용권 안내가 보이고, 그 분류로 저장됨
    form('income')
    ok(S, '수입 분류에 「지원금·수당」', pg.evaluate("() => !!document.querySelector('#fCat option[value=\"support\"]')"))
    ok(S, '다른 분류에서는 이용권 안내를 감춤', pg.evaluate("() => { var n = document.getElementById('supNote_bk'); return !!n && n.style.display === 'none'; }"))
    pg.evaluate("() => { var b = document.querySelector('.segx [data-v=\"support\"]'); if (b) b.click(); else { var s = document.getElementById('fCat'); s.value = 'support'; s.dispatchEvent(new Event('change', { bubbles: true })); } }"); pg.wait_for_timeout(200)
    ok(S, '「지원금·수당」을 고르면 이용권 안내가 보임', pg.evaluate("() => { var n = document.getElementById('supNote_bk'); return !!n && n.style.display !== 'none'; }"))
    pg.fill('#fAmt', '1000000'); pg.fill('#fMemo', '(시험) 부모급여'); pg.click('[data-save="book"]'); pg.wait_for_timeout(1300)
    ok(S, '지원금 · 수당 저장(분류 support)', pg.evaluate("() => Object.keys(window.__ENT).some(function(k){ var v = window.__ENT[k].value; return v && v.memo === '(시험) 부모급여' && v.kind === 'income' && v.category === 'support'; })"))
    # 4-2. 고정 수입: 지원금 · 수당은 이름 없이 저장 안 됨 · 이름이 있으면 저장
    pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w) w.hidden = true; var b = document.createElement('button'); b.setAttribute('data-fixinc', ''); document.getElementById('app').appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(600)
    ok(S, '고정 수입 창 열기', pg.evaluate("() => !!document.querySelector('[data-fik=\"support\"]')"))
    pg.click('[data-fik="support"]'); pg.wait_for_timeout(150)
    ok(S, '고정 수입 · 지원금 안내가 보임', pg.evaluate("() => { var n = document.getElementById('supNote_fi'); return !!n && n.style.display !== 'none'; }"))
    fi0 = pg.evaluate("() => (function(){ var e = window.__ENT['prefs/ledger-fixinc']; return (e && e.value && e.value.list) || []; })().length")
    pg.fill('#fiAmt', '100000'); pg.fill('#fiDay', '25'); pg.click('[data-fisave]'); pg.wait_for_timeout(800)
    ok(S, '고정 수입 · 지원금은 이름 없이 저장 안 됨', pg.evaluate("() => (function(){ var e = window.__ENT['prefs/ledger-fixinc']; return (e && e.value && e.value.list) || []; })().length") == fi0)
    pg.fill('#fiName', '(시험) 아동수당'); pg.click('[data-fisave]'); pg.wait_for_timeout(1200)
    ok(S, '고정 수입 · 이름을 넣으면 저장', pg.evaluate("() => (function(){ var e = window.__ENT['prefs/ledger-fixinc']; return (e && e.value && e.value.list) || []; })().some(function (f) { return f.name === '(시험) 아동수당' && f.cat === 'support'; })"))
    # 5. 기록할 가계부: 아무것도 안 고르면 막힘 · 공간만 고르면 그 공간에만
    form('expense')
    has = pg.evaluate("() => !!document.querySelector('[data-bkto=\"me\"]')")
    ok(S, '사업 공간만 있으면 「기록할 살림」 줄이 보이지 않음(사업 정리 2026-11-28)', not has)
    if has:
        if pg.evaluate("() => document.querySelector('[data-bkto=\"me\"]').getAttribute('aria-pressed') === 'true'"): pg.click('[data-bkto="me"]')
        pg.evaluate("() => [].forEach.call(document.querySelectorAll('[data-bkto][aria-pressed=\"true\"]'), function (b) { b.click(); })")
        pg.fill('#fAmt', '777'); pg.fill('#fMemo', '(시험) 막힘'); pg.click('[data-save="book"]'); pg.wait_for_timeout(900)
        ok(S, '기록할 가계부를 안 고르면 저장 안 됨', not pg.evaluate("() => Object.keys(window.__ENT).some(function(k){ var v = window.__ENT[k].value; return v && v.memo === '(시험) 막힘'; })"))
        pg.click('[data-bkto="me"]'); pg.wait_for_timeout(200)
        pg.click('[data-save="book"]'); pg.wait_for_timeout(1300)
        ok(S, '내 가계부를 고르면 저장됨', pg.evaluate("() => Object.keys(window.__ENT).some(function(k){ var v = window.__ENT[k].value; return v && v.memo === '(시험) 막힘' && !window.__ENT[k].deleted; })"))

def pet(pg):
    S = 'pet'
    pg.goto('https://galog.kr/pet/?preview=1', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    n = lambda: pg.evaluate("() => S.logs.length")
    n0 = n()
    pg.evaluate("() => { logSheet({}); }"); pg.wait_for_timeout(600)
    ok(S, '밥 기록 창 열기', pg.evaluate("() => !!document.getElementById('ql-name')"))
    pg.fill('#ql-name', '(시험) 사료'); pg.fill('#ql-amt', '40')
    pg.click('[data-act="save-log"]'); pg.wait_for_timeout(900)
    lid = pg.evaluate("() => { var l = S.logs.filter(function(x){return x.name==='(시험) 사료'})[0]; return l ? l.id : ''; }")
    ok(S, '밥 기록 저장', n() == n0 + 1 and lid, '%s→%s' % (n0, n()))
    pg.evaluate("id => { var l = S.logs.find(function(x){return x.id===id}); logSheet({ edit: l }); }", lid); pg.wait_for_timeout(600)
    pg.fill('#ql-amt', '55'); pg.click('[data-act="save-log"]'); pg.wait_for_timeout(900)
    ok(S, '밥 기록 수정', pg.evaluate("id => { var l = S.logs.find(function(x){return x.id===id}); return !!l && Number(l.amount) === 55; }", lid) and n() == n0 + 1)
    pg.once('dialog', lambda d: d.accept())
    pg.evaluate("id => { var b = document.createElement('button'); b.setAttribute('data-act','del-log'); b.setAttribute('data-id', id); document.body.appendChild(b); b.click(); b.remove(); }", lid); pg.wait_for_timeout(900)
    ok(S, '밥 기록 삭제(확인 뒤)', n() == n0 and not pg.evaluate("id => S.logs.some(function(x){return x.id===id})", lid))
    pg.once('dialog', lambda d: d.dismiss())
    lid2 = pg.evaluate("() => S.logs[0] && S.logs[0].id")
    if lid2:
        pg.evaluate("id => { var b = document.createElement('button'); b.setAttribute('data-act','del-log'); b.setAttribute('data-id', id); document.body.appendChild(b); b.click(); b.remove(); }", lid2); pg.wait_for_timeout(500)
        ok(S, '삭제 확인에서 「취소」면 안 지움', pg.evaluate("id => S.logs.some(function(x){return x.id===id})", lid2))

    # AI 명령어로 사료 · 간식 등록(2026-11-24 — 급여 기록이 아니라 사료 정보): 봉투 정보 → 사료 정보 등록 + 창에 채움 → 양을 넣고 「기록하기」
    pg.evaluate("() => { try { closeSheet(); } catch (e) {} logSheet({}); }"); pg.wait_for_timeout(600)
    pg.evaluate("() => { var d = document.getElementById('ql-ai'); if (d) d.style.display = 'block'; }")
    pg.fill('#ql-ai-paste', '[{"이름":"(시험) 새 사료","종류":"건식","제조사":"(시험) 회사","원재료":"닭고기, 현미, 닭지방","총중량":2000,"칼로리":3600}]')
    pg.click('[data-act="feed-ai-read"]'); pg.wait_for_timeout(500)
    ok(S, 'AI 결과 읽기 · 등록 전 미리 보기', pg.evaluate("() => !!document.querySelector('#ql-ai-prev [data-fa]:checked')"))
    nf0 = pg.evaluate("() => (S.foods || []).length"); nl0 = n()
    pg.click('[data-act="feed-ai-save"]'); pg.wait_for_timeout(900)
    ok(S, 'AI 결과 등록 · 사료 정보 1개(1g당 3.6kcal) · 급여 기록은 저절로 안 만듦 · 창에 채움', pg.evaluate("a => { var f = (S.foods || []).filter(function (x) { return x.name === '(시험) 새 사료'; })[0]; return (S.foods || []).length === a[0] + 1 && f && f.perG === 3.6 && f.totalKcal === 7200 && S.logs.length === a[1] && document.getElementById('ql-name').value === '(시험) 새 사료' && /닭고기/.test(document.getElementById('ql-ing').value); }", [nf0, nl0]))
    pg.fill('#ql-amt', '30'); pg.evaluate("() => { var u = document.getElementById('ql-unit'); if (u) u.value = 'g'; }"); pg.click('[data-act="save-log"]'); pg.wait_for_timeout(900)
    ok(S, '채운 창으로 기록 · 원재료 · 제조사가 남고 칼로리 계산', pg.evaluate("() => { var f = (S.foods || []).filter(function (x) { return x.name === '(시험) 새 사료'; })[0]; var l = S.logs.filter(function (x) { return x.name === '(시험) 새 사료'; })[0]; return !!(f && l && /닭고기/.test(l.ingredients || '') && l.brand === '(시험) 회사' && l.foodId === f.id && Math.round(l.kcal) === 108); }"))

    pg.evaluate("() => { try { closeSheet(); } catch (e) {} logSheet({}); }"); pg.wait_for_timeout(600)
    pg.fill('#ql-name', '(시험) 새 사료'); pg.fill('#ql-amt', '20'); pg.click('[data-act="save-log"]'); pg.wait_for_timeout(900)
    ok(S, '같은 사료를 이름만으로 다시 기록 · 원재료를 다시 넣지 않아도 남음', pg.evaluate("() => S.logs.filter(function (l) { return l.name === '(시험) 새 사료' && /닭고기/.test(l.ingredients || ''); }).length === 2"))

    # 성분 분석: 저장한 사료를 누르면 그 사료 기준으로 분석하고 결과 위에 사료 이름(2026-11-26)
    pg.evaluate("() => { try { closeSheet(); closeModal(); } catch (e) {} S.route = 'scan'; render(); paintScan(); }"); pg.wait_for_timeout(500)
    pg.evaluate("() => { var f = (S.foods || []).filter(function (x) { return x.name === '(시험) 새 사료'; })[0]; var b = f && document.querySelector('.scf-c[data-v=\"' + f.id + '\"]'); if (b) b.click(); }"); pg.wait_for_timeout(500)
    ok(S, '성분 분석 · 저장한 사료를 누르면 그 사료 기준', pg.evaluate("() => { var e = document.querySelector('.scan-src'); return !!e && /[(]시험[)] 새 사료/.test(e.innerText) && /닭고기/.test((document.getElementById('ingText') || {}).value || '') && !!document.querySelector('.scf-c.on'); }"), pg.evaluate("() => ((document.querySelector('.scan-src') || {}).innerText || 'none')"))
    ok(S, '내 사료 목록에 사료마다 위험도 % · 막대', pg.evaluate("() => { var b = document.querySelector('.scf-c:not(.no)'); return !!b && /\\d+%/.test(b.textContent) && !!b.querySelector('.scf-bar i'); }"))
    # 새 성분표 분석 → 분석 뒤 「사료로 등록하기」 → 원재료를 채운 사료 등록 창(2026-11-26)
    pg.evaluate("() => { var t = document.getElementById('ingText'); t.value = '오리고기, 고구마, 연어오일'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-act=analyze]').click(); }"); pg.wait_for_timeout(500)
    ok(S, '새 성분표 분석 뒤 「사료로 등록하기」', pg.evaluate("() => !!document.querySelector('[data-act=scan-newfood]') && /직접 넣은 성분표/.test((document.querySelector('.scan-src') || {}).innerText || '')"))
    pg.evaluate("() => document.querySelector('[data-act=scan-newfood]').click()"); pg.wait_for_timeout(500)
    ok(S, '사료 등록 창에 원재료가 채워짐', pg.evaluate("() => /오리고기, 고구마/.test((document.getElementById('if-ing') || {}).value || '') && !!document.getElementById('if-name')"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} var b = document.querySelector('[data-iact=close]'); b && b.click(); }"); pg.wait_for_timeout(300)
    pg.evaluate("() => { var f = (S.foods || []).filter(function (x) { return x.name === '(시험) 새 사료'; })[0]; var b = f && document.querySelector('.scf-c[data-v=\"' + f.id + '\"]'); if (b) b.click(); }"); pg.wait_for_timeout(500)
    pg.evaluate("() => { window.scrollTo(0, 0); var e = document.querySelector('.scan-foods'); e && e.scrollIntoView({ block: 'start' }); }"); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/scanfood.png')
    pg.evaluate("() => { var e = document.querySelector('.scan-src'); e && e.scrollIntoView({ block: 'start' }); }"); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/scanfood2.png')
    pg.evaluate("() => { S.route = 'home'; render(); }"); pg.wait_for_timeout(300)

    # 먼저 남긴 급여 기록을 「사료로 등록」(이름의 1.3kg → 총중량 1,300g, 같은 이름 기록 칼로리 계산)(2026-11-23)
    pg.evaluate("() => { try { closeSheet(); } catch (e) {} logSheet({}); }"); pg.wait_for_timeout(600)
    pg.fill('#ql-name', '(시험) 봉투 사료 1.3kg'); pg.fill('#ql-amt', '30'); pg.evaluate("() => { var u = document.getElementById('ql-unit'); if (u) u.value = 'g'; }"); pg.click('[data-act="save-log"]'); pg.wait_for_timeout(900)
    fl = pg.evaluate("() => { var l = S.logs.filter(function (x) { return x.name === '(시험) 봉투 사료 1.3kg'; })[0]; return l ? l.id : ''; }")
    pg.evaluate("id => { var b = document.createElement('button'); b.setAttribute('data-iact','f-fromlog'); b.setAttribute('data-v', id); document.body.appendChild(b); b.click(); b.remove(); }", fl); pg.wait_for_timeout(700)
    ok(S, '「사료로 등록」 창 · 이름 · 총중량 채움', pg.evaluate("() => { var n = document.getElementById('if-name'), g = document.getElementById('if-g'); return !!n && n.value === '(시험) 봉투 사료 1.3kg' && String(g.value).replace(/,/g, '') === '1300' && !!document.getElementById('if-link'); }"))
    pg.evaluate("() => { var k = document.getElementById('if-k'); k.value = '3,600'; k.dispatchEvent(new Event('input', { bubbles: true })); }")
    pg.evaluate("() => { var b = document.querySelector('[data-iact=\"f-save\"]'); b && b.click(); }"); pg.wait_for_timeout(900)
    ok(S, '「사료로 등록」 저장 · 같은 이름 기록 칼로리 계산', pg.evaluate("() => { var f = (S.foods || []).filter(function (x) { return x.name === '(시험) 봉투 사료 1.3kg'; })[0]; var l = S.logs.filter(function (x) { return x.name === '(시험) 봉투 사료 1.3kg'; })[0]; return !!f && f.totalG === 1300 && f.perG === 3.6 && l && l.foodId === f.id && Math.round(l.kcal) === 108; }"))

    # 사료 등록 전에 남긴 같은 이름 기록 → 「한 번에 연결」 한 줄(줄마다 띄우지 않음)(2026-11-23)
    pg.evaluate("() => { try { closeSheet(); } catch (e) {} logSheet({}); }"); pg.wait_for_timeout(600)
    pg.fill('#ql-name', '(시험) 먼저 쓴 사료'); pg.fill('#ql-amt', '20'); pg.evaluate("() => { var u = document.getElementById('ql-unit'); if (u) u.value = 'g'; }"); pg.click('[data-act="save-log"]'); pg.wait_for_timeout(800)
    pg.evaluate("() => { S.foods = S.foods || []; S.foods.push({ id: 'f-test-old', name: '(시험) 먼저 쓴 사료', type: '건식', totalG: 1000, totalKcal: 4000, perG: 4 }); S.route = 'food'; render(); }"); pg.wait_for_timeout(900)
    ok(S, '등록한 사료와 같은 이름 기록은 「한 번에 연결」 한 줄', pg.evaluate("() => !!document.querySelector('[data-iact=l-linkall]') && ![].some.call(document.querySelectorAll('.mi-list .act-row'), function (r) { return r.textContent.indexOf('먼저 쓴 사료') >= 0 && r.querySelector('[data-iact=l-attach]'); })"))
    pg.evaluate("() => { var b = document.querySelector('[data-iact=l-linkall]'); b && b.click(); }"); pg.wait_for_timeout(800)
    ok(S, '「한 번에 연결」 누르면 칼로리 계산', pg.evaluate("() => S.logs.some(function (l) { return l.name === '(시험) 먼저 쓴 사료' && l.foodId === 'f-test-old' && Math.round(l.kcal) === 80; })"))
    pg.evaluate("() => { S.route = 'today'; render(); }"); pg.wait_for_timeout(500)

    # 대시보드 최근 기록: 수정 · 삭제는 줄을 눌렀을 때만 · 분석은 「더 보기」에 접힘 · 배변 기록은 「기록 › 배변 기록」(2026-11-23 UX 점검)
    pg.evaluate("() => { var t = new Date().toISOString(); S.poops = (S.poops || []).concat([{ id: 'qa-poop-x', ts: t, shape: 4, color: '갈색(정상)' }]); save(); render(); }"); pg.wait_for_timeout(600)
    ok(S, '대시보드 위젯 칸(오늘 기록 · 할 일 · 최근 기록 · 분석) — 처음엔 접힘', pg.evaluate("() => !!document.querySelector('.ds-wg [data-wg=today]') && !!document.querySelector('.ds-wg [data-wg=recent]') && !!document.querySelector('.ds-wg [data-wg=more]') && !document.querySelector('.ds-wo')"))
    pg.evaluate("() => { var b = document.querySelector('[data-wg=today]'); b && b.click(); }"); pg.wait_for_timeout(500)
    ok(S, '「오늘 기록」 칸 → 바로 아래에 그 칸의 내용(오늘 요약)', pg.evaluate("() => { var o = document.querySelector('.ds-wo'); return !!o && o.getAttribute('data-for') === 'today' && !!o.querySelector('.sf-sum') && !o.querySelector('.sf-todo'); }"))
    pg.evaluate("() => { var b = document.querySelector('[data-wg=recent]'); b && b.click(); }"); pg.wait_for_timeout(500)
    ok(S, '최근 기록 줄의 수정 · 삭제는 처음엔 감춤', pg.evaluate("() => { var r = document.querySelector('.sf-rc'); return !!r && r.querySelector('.sf-ra').hidden === true; }"))
    pg.evaluate("() => { var b = document.querySelector('.sf-rc [data-rc]'); b && b.click(); }"); pg.wait_for_timeout(200)
    ok(S, '최근 기록 줄을 누르면 수정 · 삭제가 나옴', pg.evaluate("() => { var a = document.querySelector('.sf-rc .sf-ra'); return !!a && !a.hidden && a.offsetParent !== null; }"))
    pg.evaluate("() => { var b = document.querySelector('[data-wg=more]'); b && b.click(); }"); pg.wait_for_timeout(500)
    ok(S, '분석 칸을 누르면 그 아래에 펼침 · 다른 칸은 접힘', pg.evaluate("() => { var o = document.querySelector('.ds-wo'); return !!o && o.getAttribute('data-for') === 'more' && !document.querySelector('.ds-wo .sf-rc'); }"))
    pg.evaluate("() => { var b = document.querySelector('[data-wg=more]'); b && b.click(); }"); pg.wait_for_timeout(400)
    pg.evaluate("() => { S.route = 'excreta'; render(); }"); pg.wait_for_timeout(500)
    ok(S, '「배변 기록」 목록에 대변 기록', pg.evaluate("() => !!document.querySelector('#view [data-act=h-poop-del][data-v=qa-poop-x]')"))
    pg.evaluate("() => { window.__cf = window.confirm; window.confirm = function () { return true; }; var b = document.querySelector('#view [data-act=h-poop-del][data-v=qa-poop-x]'); b && b.click(); window.confirm = window.__cf; }"); pg.wait_for_timeout(500)
    ok(S, '「배변 기록」에서 삭제', pg.evaluate("() => !(S.poops || []).some(function (p) { return p.id === 'qa-poop-x'; })"))
    pg.evaluate("() => { S.route = 'report'; render(); }"); pg.wait_for_timeout(500)
    ok(S, '통계(건강 보고서)에는 수정 · 삭제 목록 없음', pg.evaluate("() => !document.querySelector('#view [data-act=h-poop-del],#view [data-act=h-pee-del],#view .h-sel')"))
    pg.evaluate("() => { S.route = 'today'; render(); }"); pg.wait_for_timeout(500)

    # 자주 찾는 단추마다: 창 열기 → 칸 채우기 → 저장 → 기록 수가 늘었는지(타이머 단추는 뺌)
    tot = lambda: pg.evaluate("() => ['logs','walks','acts','poops','pees','utests','waters','weights','behaviors','grooms','meds','medLogs','vax','visits'].reduce(function (s, k) { return s + ((S[k] || []).length || 0); }, 0)")
    labels = pg.evaluate("() => [].map.call(document.querySelectorAll('.sf-do .sf-big'), function (b) { return (b.textContent || '').trim().split(/\\s+/).slice(0, 3).join(' '); })")
    for lb in labels:
        if '시작' in lb or '재기' in lb or '특이사항' in lb or '알러지' in lb or 'AI' in lb: continue   # 특이사항: 고르고 나서 저장하는 두 단계 창 · 알러지 검사 결과 · AI: 기록 창이 아님
        pg.evaluate("() => { try { closeSheet(); } catch (e) {} }"); pg.wait_for_timeout(250)
        t0 = tot()
        opened = pg.evaluate("l => { var b = [].filter.call(document.querySelectorAll('.sf-do .sf-big'), function (x) { return (x.textContent || '').trim().indexOf(l) === 0; })[0]; if (!b) return false; b.click(); return true; }", lb); pg.wait_for_timeout(700)
        pg.evaluate("""() => { var sh = document.querySelector('.sheet.on, .modal.on') || document; [].forEach.call(sh.querySelectorAll('input'), function (i) { if (i.offsetParent === null || i.value) return; if (i.type === 'number' || i.inputMode === 'numeric' || i.inputMode === 'decimal') i.value = '3'; else if (i.type === 'text' || !i.type) i.value = '(시험)'; i.dispatchEvent(new Event('input', { bubbles: true })); }); }""")
        saved = pg.evaluate("""() => { var sh = document.querySelector('.sheet.on, .modal.on'); if (!sh) return 'no-sheet'; var b = [].filter.call(sh.querySelectorAll('button'), function (x) { return x.offsetParent !== null && /(기록하기|저장|기록$|추가)/.test((x.textContent || '').trim()) && !/취소|삭제/.test(x.textContent); }).pop(); if (!b) return 'no-btn'; b.click(); return 'ok'; }""")
        pg.wait_for_timeout(900)
        if saved == 'no-sheet' and tot() > t0: ok(S, '「' + lb + '」 바로 저장(누르면 바로 기록하는 단추)', True); continue
        if saved == 'no-sheet': ok(S, '「' + lb + '」 화면 열림', pg.evaluate("() => !!document.querySelector('#view') && document.querySelector('#view').children.length > 0")); pg.evaluate("() => { S.route = 'today'; render(); }"); pg.wait_for_timeout(500); continue
        ok(S, '「' + lb + '」 저장', opened and saved == 'ok' and tot() > t0, '%s · %s→%s' % (saved, t0, tot()))

def baby(pg):
    S = 'baby'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    if pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
        pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
    ok(S, '기록장 만들기', pg.evaluate("() => DS_BABY.has()"))
    rows = lambda: pg.evaluate("() => document.querySelectorAll('[data-ev]').length")
    # 체온 기록(창 → 저장)
    ok(S, '체온 창 열기', click_text(pg, 'button', '체온')); pg.wait_for_timeout(700)
    tin = pg.evaluate("() => { var i = document.querySelector('#fC,#fTemp,input[inputmode=decimal]'); return i ? '#' + i.id : ''; }")
    if tin: pg.fill(tin, '36.8')
    pg.click('[data-save="1"]'); pg.wait_for_timeout(1000)
    pg.evaluate("() => { var t = document.querySelector('#tabs [data-tab=\"manage\"]'); t && t.click(); }"); pg.wait_for_timeout(900)
    r1 = rows(); ok(S, '체온 저장 → 기록 목록에 보임', r1 >= 1, 'rows %s' % r1)
    pg.evaluate("() => { var b = document.querySelector('[data-ev]'); b && b.click(); }"); pg.wait_for_timeout(700)
    ok(S, '기록 열면 수정 창', pg.evaluate("() => !!document.querySelector('[data-del=\"1\"]')"))
    if tin: pg.fill(tin, '37.1')
    pg.click('[data-save="1"]'); pg.wait_for_timeout(900)
    ok(S, '수정 뒤에도 기록 수 그대로', rows() == r1, '%s→%s' % (r1, rows()))
    pg.evaluate("() => { var b = document.querySelector('[data-ev]'); b && b.click(); }"); pg.wait_for_timeout(700)
    pg.click('[data-del="1"]'); pg.wait_for_timeout(300)
    ok(S, '삭제는 한 번 눌러서는 안 지움', pg.evaluate("() => !!document.querySelector('[data-del=\"1\"][data-armed=\"1\"]')"))
    pg.click('[data-del="1"]'); pg.wait_for_timeout(900)
    ok(S, '두 번 누르면 삭제', rows() == r1 - 1, '%s→%s' % (r1, rows()))
    # 휴지통(2026-11-26): 설정 탭 카드 → 복원 → 목록에 다시
    pg.evaluate("() => { var t = document.querySelector('#tabs [data-tab=\"set\"]'); t && t.click(); }"); pg.wait_for_timeout(800)
    ok(S, '휴지통 카드(지운 기록 1건)', pg.evaluate("() => /지운 기록 1건/.test((document.querySelector('[data-btrash=open]') || {}).textContent || '')"))
    pg.evaluate("() => document.querySelector('[data-btrash=open]').click()"); pg.wait_for_timeout(500)
    pg.evaluate("() => document.querySelector('[data-btrash=back]').click()"); pg.wait_for_timeout(900)
    pg.evaluate("() => { var x = document.querySelector('#sheetWrap [data-x], #sheetWrap .x, #sheetWrap [aria-label=\"닫기\"]'); x && x.click(); var t = document.querySelector('#tabs [data-tab=\"manage\"]'); t && t.click(); }"); pg.wait_for_timeout(900)
    ok(S, '복원 → 목록에 다시 보임', rows() == r1, '%s→%s' % (r1, rows()))
    pg.evaluate("() => { var b = document.querySelector('[data-ev]'); b && b.click(); }"); pg.wait_for_timeout(700)
    pg.click('[data-del="1"]'); pg.wait_for_timeout(300); pg.click('[data-del="1"]'); pg.wait_for_timeout(900)

    # 자주 찾는 단추마다(잠 단추는 누르면 바로 저장이라 뺌): 저장 → 목록 +1 → 두 번 눌러 삭제 → 원래대로
    labels = pg.evaluate("() => { var t = document.querySelector('#tabs [data-tab=\"dash\"]'); t && t.click(); return 1; }"); pg.wait_for_timeout(700)
    labels = pg.evaluate("() => [].map.call(document.querySelectorAll('.bb-quick button'), function (b) { return (b.textContent || '').trim(); })")
    for lb in labels:
        if '잠' in lb or '타임라인' in lb or 'AI' in lb or '검진' in lb or '내려받기' in lb or '할 일' in lb or '기록장' in lb: continue   # 잠: 누르면 바로 저장 · 타임라인 · AI · 검진 · 내려받기 · 할 일 · 기록장 추가: 기록 창이 아님
        pg.evaluate("() => { var t = document.querySelector('#tabs [data-tab=\"dash\"]'); t && t.click(); }"); pg.wait_for_timeout(600)
        pg.evaluate("() => { var t = document.querySelector('#tabs [data-tab=\"manage\"]'); t && t.click(); }"); pg.wait_for_timeout(600); r0 = rows()
        pg.evaluate("() => { var t = document.querySelector('#tabs [data-tab=\"dash\"]'); t && t.click(); }"); pg.wait_for_timeout(600)
        pg.evaluate("l => { var b = [].filter.call(document.querySelectorAll('.bb-quick button'), function (x) { return (x.textContent || '').trim() === l; })[0]; b && b.click(); }", lb); pg.wait_for_timeout(700)
        pg.evaluate("""() => { var sh = document.getElementById('sheetWrap') || document; [].forEach.call(sh.querySelectorAll('input'), function (i) { if (i.offsetParent === null || i.value) return; if (i.type === 'number' || i.inputMode === 'numeric' || i.inputMode === 'decimal') i.value = /^fC$|temp/i.test(i.id) ? '36.6' : '3'; else if (i.type === 'text' || !i.type) i.value = '(시험)'; i.dispatchEvent(new Event('input', { bubbles: true })); }); }""")
        sv = pg.evaluate("() => { var b = [].filter.call(document.querySelectorAll('[data-save=\"1\"]'), function (x) { return x.offsetParent !== null; })[0]; if (!b) return false; b.click(); return true; }"); pg.wait_for_timeout(900)
        pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w && !w.hidden) { var x = w.querySelector('[data-x],.x,[aria-label=\"닫기\"]'); x && x.click(); } }"); pg.wait_for_timeout(300)
        pg.evaluate("() => { var t = document.querySelector('#tabs [data-tab=\"manage\"]'); t && t.click(); }"); pg.wait_for_timeout(700)
        r1 = rows()
        ok(S, '「' + lb + '」 저장', sv and r1 == r0 + 1, '%s→%s' % (r0, r1))
        if r1 == r0 + 1:
            pg.evaluate("() => { var b = document.querySelector('[data-ev]'); b && b.click(); }"); pg.wait_for_timeout(600)
            pg.evaluate("() => { var b = document.querySelector('[data-del=\"1\"]'); b && b.click(); }"); pg.wait_for_timeout(250)
            pg.evaluate("() => { var b = document.querySelector('[data-del=\"1\"]'); b && b.click(); }"); pg.wait_for_timeout(800)
            ok(S, '「' + lb + '」 삭제', rows() == r0, '%s→%s' % (r1, rows()))


PET_SEED = {"pet": {"id": "p1", "name": "(예시) 콩이", "species": "dog", "breed": "믹스", "birth": "2023-04-01", "weight": 5.4, "allergies": [], "custom": [], "conditions": [], "careOff": [], "walkSpeed": 4.2},
  "activePetId": "p1", "onboarded": True, "user": {"name": "나"}, "logs": [], "walks": [], "weights": [], "vax": [], "visits": [], "meds": [], "medLogs": [], "grooms": [], "behaviors": []}
PET_SEED["pets"] = [PET_SEED["pet"]]

def pet_live(pg):
    """저장되는 화면(미리보기 아님)에서: 기록을 바꾼 뒤 이 기기 저장소(pet.v1.u-demo)에 실제로 남는지까지 봅니다."""
    S = 'pet-저장'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); render(); }"); pg.wait_for_timeout(1200); clean(pg)
    ok(S, '저장되는 화면으로 시작', pg.evaluate("() => S.accountId === 'u-demo' && !PREVIEW && S.onboarded"))
    st = lambda k: pg.evaluate("k => { var s = JSON.parse(localStorage.getItem('pet.v1.u-demo') || '{}'); var b = (s.store && s.store[s.activePetId]) || {}; return (s[k] || b[k] || []).map(function (x) { return x.id; }); }", k)
    act = lambda a, **kw: pg.evaluate("o => { var b = document.createElement('button'); Object.keys(o).forEach(function (k) { b.setAttribute(k, o[k]); }); document.body.appendChild(b); b.click(); b.remove(); }", dict({'data-act': a}, **{('data-' + k): v for k, v in kw.items()}))
    pg.on('dialog', lambda d: d.accept())
    # 접종
    n0 = len(st('vax')); act('add-vax'); pg.wait_for_timeout(500)
    pg.evaluate("() => { const k = document.getElementById('vaxKey'); if (k) { k.value = 'custom'; k.dispatchEvent(new Event('change', { bubbles: true })); } }"); pg.wait_for_timeout(150); pg.fill('#vaxName', '(시험) 종합백신'); act('save-vax'); pg.wait_for_timeout(700); pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
    ids = st('vax'); ok(S, '접종 저장 → 기기에 남음', len(ids) == n0 + 1, '%s→%s' % (n0, len(ids)))
    ok(S, '접종 이력: 「보호자 기록 · 참고용」 안내 · 「유효」 대신 「주기 안」', pg.evaluate("() => { var h = healthVax(); return /보호자가 기록한 내용 기준/.test(h) && !/>유효</.test(h) && /다음 접종\\(참고\\)/.test(h); }"))
    if ids: act('del-vax', id=ids[-1]); pg.wait_for_timeout(600); ok(S, '접종 삭제 → 기기에서도 빠짐', len(st('vax')) == n0)
    # 병원
    n0 = len(st('visits')); act('add-visit'); pg.wait_for_timeout(500)
    pg.fill('#viReason', '(시험) 정기 검진'); pg.fill('#viHospital', '○○동물병원'); act('save-visit'); pg.wait_for_timeout(700); pg.evaluate("() => { try { closeModal(); closeSheet(); } catch (e) {} }")
    ids = st('visits'); ok(S, '병원 기록 저장 → 기기에 남음', len(ids) == n0 + 1, '%s→%s' % (n0, len(ids)))
    if ids: act('visit-del', v=ids[-1]); pg.wait_for_timeout(600); ok(S, '병원 기록 삭제 → 기기에서도 빠짐', len(st('visits')) == n0)
    # 몸무게
    n0 = len(st('weights')); act('add-weight'); pg.wait_for_timeout(500)
    pg.fill('#wtKg', '5.2'); act('save-weight'); pg.wait_for_timeout(700)
    ids = st('weights'); ok(S, '몸무게 저장 → 기기에 남음', len(ids) == n0 + 1, '%s→%s' % (n0, len(ids)))
    if ids: act('del-weight', id=ids[-1]); pg.wait_for_timeout(600); ok(S, '몸무게 삭제 → 기기에서도 빠짐', len(st('weights')) == n0)
    # 약
    n0 = len(st('meds')); act('med-add'); pg.wait_for_timeout(500)
    pg.fill('#mdName', '(시험) 약'); pg.evaluate("() => { var t = document.querySelector('#mdTimes .md-time'); if (t && !t.value) t.value = '09:00'; }")
    act('med-save'); pg.wait_for_timeout(700); pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
    ids = st('meds'); ok(S, '약 등록 → 기기에 남음', len(ids) == n0 + 1, '%s→%s' % (n0, len(ids)))
    if ids: act('med-del', v=ids[-1]); pg.wait_for_timeout(600); ok(S, '약 삭제 → 기기에서도 빠짐', len(st('meds')) == n0)
    # 그루밍(목욕)
    n0 = len(st('grooms'))
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-gact', 'new'); b.setAttribute('data-v', 'bath'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(500)
    pg.evaluate("() => { var p = [].filter.call(document.querySelectorAll('[data-gact=\"pick\"][data-n=\"how\"]'), function (x) { return x.offsetParent !== null; })[0]; p && p.click(); }"); pg.wait_for_timeout(200)
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-gact', 'save'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(700)
    ids = st('grooms'); ok(S, '그루밍 저장 → 기기에 남음', len(ids) == n0 + 1, '%s→%s' % (n0, len(ids)))
    if ids:
        pg.evaluate("v => { var b = document.createElement('button'); b.setAttribute('data-gact', 'del'); b.setAttribute('data-v', v); document.body.appendChild(b); b.click(); b.remove(); }", ids[-1]); pg.wait_for_timeout(600)
        ok(S, '그루밍 삭제 → 기기에서도 빠짐', len(st('grooms')) == n0)
    # 행동(긁기 등 — 부위를 고르지 않는 종류 하나)
    n0 = len(st('behaviors'))
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-bh', 'open'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(500)
    pg.evaluate("() => { var k = document.querySelector('[data-bh=\"kind\"]'); k && k.click(); }"); pg.wait_for_timeout(500)
    pg.evaluate("() => { var d = document.querySelector('[data-bh=\"done\"]'); d && d.click(); }"); pg.wait_for_timeout(600)
    ids = st('behaviors'); ok(S, '행동 기록 저장 → 기기에 남음', len(ids) == n0 + 1, '%s→%s' % (n0, len(ids)))
    if ids:
        pg.evaluate("v => { var b = document.createElement('button'); b.setAttribute('data-bh', 'del'); b.setAttribute('data-id', v); document.body.appendChild(b); b.click(); b.remove(); }", ids[-1]); pg.wait_for_timeout(600)
        ok(S, '행동 기록 삭제 → 기기에서도 빠짐', len(st('behaviors')) == n0)
    # 산책 직접 입력
    n0 = len(st('walks')); act('add-walk'); pg.wait_for_timeout(500)
    pg.evaluate("() => { var m = document.getElementById('wkMin'); if (m) m.value = '30'; }"); act('save-walk'); pg.wait_for_timeout(700); pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
    ids = st('walks'); ok(S, '산책 직접 입력 → 기기에 남음', len(ids) == n0 + 1, '%s→%s' % (n0, len(ids)))
    if ids: act('walk-del', v=ids[-1]); pg.wait_for_timeout(600); ok(S, '산책 삭제 → 기기에서도 빠짐', len(st('walks')) == n0)
    # 경련·쓰러짐: 기록 → 이어진 시간 고르기 → 완료 → 주기 화면(간격 · 요약 복사)(2026-11-26)
    fireb = "a => { var b = document.createElement('button'); for (var k in a) b.setAttribute(k, a[k]); document.body.appendChild(b); b.click(); b.remove(); }"
    b0 = len(st('behaviors'))
    for i in range(2):
        pg.evaluate(fireb, {'data-bh': 'kind', 'data-k': '경련·쓰러짐'}); pg.wait_for_timeout(400)
        if i == 0: ok(S, '경련·쓰러짐 → 이어진 시간 고르기 창', pg.evaluate("() => document.querySelectorAll('[data-bh=\"dur\"]').length === 5"))
        pg.evaluate(fireb, {'data-bh': 'dur', 'data-v': '1~3분'}); pg.wait_for_timeout(200)
        pg.evaluate(fireb, {'data-bh': 'done'}); pg.wait_for_timeout(400)
    ok(S, '경련·쓰러짐 2건 기기에 남음', len(st('behaviors')) == b0 + 2)
    pg.evaluate(fireb, {'data-bh': 'cycle'}); pg.wait_for_timeout(500)
    ok(S, '주기 화면: 횟수 · 간격 · 요약 단추', pg.evaluate("() => { var t = document.body.innerText; return /경련·쓰러짐 주기/.test(t) && /최근 30일/.test(t) && /평균 간격/.test(t) && /1~3분/.test(t) && !!document.querySelector('[data-bh=\"cyclecopy\"]'); }"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
    pg.evaluate("() => { S.behaviors = (S.behaviors || []).filter(function (b) { return b.kind !== '경련·쓰러짐'; }); try { save(); } catch (e) {} }")
    # 반려동물 오늘 할 일 → 가계부 홈 「해야 할 일」에 종류별 개수로(2026-11-26)
    ok(S, '오늘 할 일 남은 개수를 이 기기 요약에 남김(약 이름 없이)', pg.evaluate("() => { var o = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}').pet || {}; return Object.keys(o).some(function (k) { var t = o[k].todo; return t && t.left && Object.keys(t.left).every(function (x) { return /^[a-z]+$/.test(x) && typeof t.left[x] === 'number'; }); }); }"))
    # 앱(네이티브) 산책 시작 한 번에 「산책 중」으로 — 콜백 방식 함수가 번호를 바로 돌려줘도 멈추지 않게(2026-11-25)
    pg.evaluate("""() => { window.__bgw = 0; window.Capacitor = { isNativePlatform: () => true, Plugins: { BackgroundGeolocation: { addWatcher: (o, cb) => { window.__bgw++; return 'cb-1'; }, removeWatcher: () => Promise.resolve() } } };
      window.__earlyBk = window.DS_EARLY; window.DS_EARLY = { on: () => true, check: () => Promise.resolve(true) };
      try { localStorage.setItem('ds.walkgps.pref', 'on'); } catch (e) {} }""")
    # 12월 16일 전: 일반 회원은 뒤에서 이어 기록하기가 꺼져 있고 날짜 안내가 나옴(2026-11-26) — 시험 계정은 먼저
    ok(S, '뒤에서 이어 기록: 날짜 전 일반 회원은 꺼짐 · 시험 계정은 켜짐', pg.evaluate("() => { var t = window.DS_WALK_BG(); window.DS_EARLY = { on: () => false, check: () => Promise.resolve(false) }; var n = window.DS_WALK_BG(), soon = window.DS_WALK_BG_SOON(); window.DS_EARLY = { on: () => true, check: () => Promise.resolve(true) }; var past = Date.now() >= Date.parse('2026-12-16T00:00:00+09:00'); return t === true && (past ? n === true : (n === false && soon === true)); }"))
    has_ws = pg.evaluate("() => !!(window.WalkGps && window.WalkGps.getPref && window.WalkGps.getPref())")
    if has_ws:
        act('walk-start'); pg.wait_for_timeout(600)
        ok(S, '앱 산책 시작 한 번에 「산책 중」(콜백 번호 방식)', pg.evaluate("() => !!document.querySelector('[data-act=\"walk-stop\"]') && window.__bgw === 1"), pg.evaluate("() => String(window.__bgw)"))
        pg.evaluate("() => { if (!window.confirm.__qa) { window.confirm = () => true; } }"); act('walk-cancel'); pg.wait_for_timeout(400)
    pg.evaluate("() => { delete window.Capacitor; window.DS_EARLY = window.__earlyBk; }")
    # 산책 종료 창 → 목욕 기록 → 저장하면 산책 종료 창으로 돌아옴(2026-11-25)
    n0 = len(st('walks')); act('add-walk'); pg.wait_for_timeout(500)
    pg.evaluate("() => { var m = document.getElementById('wkMin'); if (m) m.value = '20'; }"); act('save-walk'); pg.wait_for_timeout(700); pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
    wids = st('walks')
    if len(wids) == n0 + 1:
        g0 = len(st('grooms')); pg.evaluate("v => DS_PET_HEALTH.walkEndModal(v)", wids[-1]); pg.wait_for_timeout(500)
        ok(S, '산책 종료 창에 목욕 · 그루밍 단추', pg.evaluate("() => !!document.querySelector('[data-act=\"h-end-groom\"][data-k=\"bath\"]')"))
        pg.evaluate("() => document.querySelector('[data-act=\"h-end-groom\"][data-k=\"bath\"]').click()"); pg.wait_for_timeout(500)
        pg.evaluate("() => { var p = [].filter.call(document.querySelectorAll('[data-gact=\"pick\"][data-n=\"how\"]'), function (x) { return x.offsetParent !== null; })[0]; p && p.click(); }"); pg.wait_for_timeout(200)
        pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-gact', 'save'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(800)
        gids = st('grooms'); ok(S, '산책 뒤 목욕 저장 → 기기에 남음', len(gids) == g0 + 1, '%s→%s' % (g0, len(gids)))
        ok(S, '저장 뒤 산책 종료 창으로 돌아옴 · 「이번 산책에 기록」', pg.evaluate("() => !!document.getElementById('hwKg') && /이번 산책에 기록했습니다/.test(document.body.innerText)"))
        pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
        if gids: pg.evaluate("v => { var b = document.createElement('button'); b.setAttribute('data-gact', 'del'); b.setAttribute('data-v', v); document.body.appendChild(b); b.click(); b.remove(); }", gids[-1]); pg.wait_for_timeout(500)
        act('walk-del', v=wids[-1]); pg.wait_for_timeout(500)


def ledger_more(pg):
    """가계부 고정비 · 자산 · 주고받은 돈 · 계획(+계획 지출): 저장 → 수정 → 삭제를 가짜 서버(__ENT · __T)에서 확인"""
    S = 'ledger-2'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=\"me\"]');b&&b.click();return 1})()"); pg.wait_for_timeout(700)
    tap = lambda attr, v='1': pg.evaluate("a => { var w = document.getElementById('sheetWrap'); var b = document.createElement('button'); b.setAttribute(a[0], a[1]); document.getElementById('app').appendChild(b); b.click(); b.remove(); }", [attr, v])
    has = lambda sel: pg.evaluate("s => !!document.querySelector(s)", sel)
    ent = lambda col, name: pg.evaluate("a => { var k = Object.keys(window.__ENT).filter(function (k) { var e = window.__ENT[k]; return k.indexOf(a[0] + '/') === 0 && e.value && e.value.name === a[1]; })[0]; return k ? { id: k.split('/')[1], v: window.__ENT[k].value, del: !!window.__ENT[k].deleted } : null; }", [col, name])
    row = lambda tb, key, val: pg.evaluate("a => (window.__T[a[0]] || []).filter(function (r) { return r[a[1]] === a[2]; })[0] || null", [tb, key, val])
    def del2(kind):
        pg.evaluate("k => { var b = document.querySelector('[data-del=\"' + k + '\"]'); b && b.click(); }", kind); pg.wait_for_timeout(250)
        pg.evaluate("k => { var b = document.querySelector('[data-del=\"' + k + '\"]'); b && b.click(); }", kind); pg.wait_for_timeout(1200)
    # 고정비
    tap('data-newfixed', 'fixedcost'); pg.wait_for_timeout(600)
    ok(S, '고정비 창 열기', has('[data-upd="fixed"]'))
    pg.fill('#fName', '(시험) 구독'); pg.fill('#fAmt', '9900')
    if has('#fDay'): pg.fill('#fDay', '5')
    pg.click('[data-upd="fixed"]'); pg.wait_for_timeout(1200)
    e = ent('assets', '(시험) 구독'); ok(S, '고정비 저장', e and e['v'].get('category') == 'fixedcost', str(e)[:120])
    if e:
        tap('data-efixed', e['id']); pg.wait_for_timeout(600); pg.fill('#fAmt', '12000'); pg.click('[data-upd="fixed"]'); pg.wait_for_timeout(1200)
        ok(S, '고정비 수정', (ent('assets', '(시험) 구독') or {}).get('v', {}).get('purchasePrice') == 12000)
        tap('data-efixed', e['id']); pg.wait_for_timeout(600)
        if has('[data-del="fixed"]'): del2('fixed'); ok(S, '고정비 삭제(두 번)', pg.evaluate("id => !!(window.__ENT['assets/' + id] && window.__ENT['assets/' + id].deleted)", e['id']))
        else: ok(S, '고정비 창에 「종료」 또는 삭제가 있음', has('[data-endfixed]') or has('[data-del]'))
        pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w) w.hidden = true; }")
    # 자산 — 걷어냄(2026-11-28 대표 「내 자산 · 할부 · 함께 모으기 · 목표 걷어내」): 입구가 없고 눌러도 창이 열리지 않음
    tap('data-newasset'); pg.wait_for_timeout(500)
    ok(S, '자산 등록 입구 닫힘', not has('[data-upd="asset"]') and not pg.evaluate("() => !!document.querySelector('#view [data-newasset], #view [data-mgo=\"asset\"], #view [data-goalnew], #view [data-poolnew], #ipBox')"))
    pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w) w.hidden = true; }")
    # 주고받은 돈
    tap('data-form', 'give'); pg.wait_for_timeout(700)
    ok(S, '주고받은 돈 창 열기', has('[data-save="give"]'))
    pg.fill('#fPerson', '(시험) 상대'); pg.fill('#fAmt', '50000'); pg.click('[data-save="give"]'); pg.wait_for_timeout(1300)
    g = row('envelope_entries', 'person', '(시험) 상대'); ok(S, '주고받은 돈 저장', g)
    if g:
        tap('data-egive', g['id']); pg.wait_for_timeout(600)
        ok(S, '주고받은 돈 수정 창', has('[data-upd="give"]'))
        pg.fill('#fAmt', '70000'); pg.click('[data-upd="give"]'); pg.wait_for_timeout(1200)
        ok(S, '주고받은 돈 수정', (row('envelope_entries', 'person', '(시험) 상대') or {}).get('amount') == 70000)
        tap('data-egive', g['id']); pg.wait_for_timeout(600); del2('give')
        ok(S, '주고받은 돈 삭제(두 번)', not row('envelope_entries', 'person', '(시험) 상대'))
        pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w) w.hidden = true; }")
    # 계획
    tap('data-newplan'); pg.wait_for_timeout(700)
    ok(S, '새 계획 창 열기', has('[data-save="plan"]'))
    pg.fill('#fTitle', '(시험) 여행'); pg.click('[data-save="plan"]'); pg.wait_for_timeout(1500)
    pj = row('ds_proj', 'title', '(시험) 여행'); ok(S, '계획 만들기', pj)
    if pj:
        tap('data-form', 'plancost'); pg.wait_for_timeout(700)
        pg.evaluate("id => { var s = document.getElementById('fPlan'); if (s) { s.value = id; s.dispatchEvent(new Event('change', { bubbles: true })); } }", pj['id'])
        ok(S, '계획 지출 창에서 새 계획 선택', pg.evaluate("id => { var s = document.getElementById('fPlan'); return !!s && s.value === id; }", pj['id']))
        pg.fill('#fTitle', '(시험) 숙소'); pg.fill('#fAmt', '120000')
        pg.evaluate("() => { var c = document.getElementById('fBook'); if (c) c.checked = false; }")
        pg.click('[data-save="plancost"]'); pg.wait_for_timeout(1300)
        ok(S, '계획 지출 저장', row('ds_proj_items', 'title', '(시험) 숙소'))
        tap('data-eplan', pj['id']); pg.wait_for_timeout(700)
        ok(S, '계획 수정 창', has('[data-upd="plan"]'))
        pg.fill('#fTitle', '(시험) 가족 여행'); pg.click('[data-upd="plan"]'); pg.wait_for_timeout(1200)
        ok(S, '계획 이름 수정', row('ds_proj', 'title', '(시험) 가족 여행'))
        tap('data-eplan', pj['id']); pg.wait_for_timeout(700); del2('plan')
        ok(S, '계획 삭제(두 번)', not row('ds_proj', 'id', pj['id']))
    # 경조사 계획 ↔ 주고받은 돈(2026-11-25): 계획에서 받은 마음 기록 → 주고받은 돈에 저장 + 계획에 이음 → 불러오기 → 기록 창에서 연결 끊기
    pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w) w.hidden = true; }")
    tap('data-newplan'); pg.wait_for_timeout(700)
    pg.fill('#fTitle', '(시험) 봄이 돌잔치'); pg.click('[data-save="plan"]'); pg.wait_for_timeout(1500)
    ev = row('ds_proj', 'title', '(시험) 봄이 돌잔치'); ok(S, '새 목록 창 — 장보기 · 할 일만(새 계획 감춤 2026-11-28)', ev)
    if False and ev:   # 경조사 계획은 「새 계획」 감춤(2026-11-28)으로 만들 수 없음 — 다시 열면 이 줄을 if ev: 로
        tap('data-plan', ev['id']); pg.wait_for_timeout(900)
        ok(S, '경조사 계획에 「주고받은 마음」 카드', has('[data-pgiveadd]') and has('[data-pgiveimp]'))
        tap('data-pgiveadd', ev['id']); pg.wait_for_timeout(700)
        ok(S, '받은 마음 창: 경조사 · 받음 · 계획 선택됨 · 종류 돌잔치', pg.evaluate("id => { var s = document.getElementById('fGPlan'), k = document.getElementById('fKind'); return !!s && s.value === id && document.getElementById('fDir').value === 'in' && !!k && k.value === 'baby'; }", ev['id']))
        pg.fill('#fPerson', '(시험) 이모'); pg.fill('#fAmt', '100000'); pg.click('[data-save="give"]'); pg.wait_for_timeout(1500)
        g1 = row('envelope_entries', 'person', '(시험) 이모'); ok(S, '받은 마음이 주고받은 돈에 저장', g1 and g1.get('direction') == 'in')
        lk = lambda gid: pg.evaluate("a => (window.__T['ds_proj_items'] || []).filter(function (r) { return r.proj_id === a[0] && r.link_svc === 'envelope' && r.note === 'give:' + a[1]; }).length", [ev['id'], gid])
        ok(S, '받은 마음이 계획에 이어짐', g1 and lk(g1['id']) == 1)
        ok(S, '계획 카드에 받은 마음 1명 · 금액', pg.evaluate("() => { var c = document.querySelector('[data-pgiveadd]'); c = c && c.closest('.card'); return !!c && /받은 마음 · 1명/.test(c.innerText) && /100,000/.test(c.innerText); }"))
        tap('data-form', 'give'); pg.wait_for_timeout(700)
        ok(S, '그냥 연 주고받은 돈 창은 계획을 고르지 않음', pg.evaluate("() => { var s = document.getElementById('fGPlan'); return !s || s.value === ''; }"))
        pg.fill('#fPerson', '(시험) 친구'); pg.fill('#fAmt', '50000'); pg.click('[data-save="give"]'); pg.wait_for_timeout(1300)
        g2 = row('envelope_entries', 'person', '(시험) 친구'); ok(S, '연결 없이 저장', g2 and lk(g2['id']) == 0)
        if g2:
            tap('data-plan', ev['id']); pg.wait_for_timeout(800); tap('data-pgiveimp', ev['id']); pg.wait_for_timeout(700)
            pg.evaluate("id => { var b = document.querySelector('[data-pgpick=\"' + id + '\"]'); b && b.click(); }", g2['id']); pg.wait_for_timeout(300)
            pg.evaluate("() => { var b = document.querySelector('[data-pggo]'); b && b.click(); }"); pg.wait_for_timeout(1300)
            ok(S, '주고받은 돈에서 불러와 잇기', lk(g2['id']) == 1)
            tap('data-egive', g2['id']); pg.wait_for_timeout(700)
            ok(S, '수정 창에 이어진 계획 표시', pg.evaluate("id => { var s = document.getElementById('fGPlan'); return !!s && s.value === id; }", ev['id']))
            pg.evaluate("() => { var s = document.getElementById('fGPlan'); s.value = ''; }"); pg.click('[data-upd="give"]'); pg.wait_for_timeout(1300)
            ok(S, '수정 창에서 연결 끊기(기록은 그대로)', lk(g2['id']) == 0 and row('envelope_entries', 'person', '(시험) 친구'))
        pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w) w.hidden = true; }")
    # 남은 돈 정리 · 모아 둔 현금에서 빼기(2026-11-24): 설정에서 정리 → 「모아 둔 현금」 자산 생김 → 지출 저장 때 묻기 → 「다음부터 묻지 않기」 기억 → 지출 삭제 때 되돌림
    cashv = lambda: pg.evaluate("() => { var k = Object.keys(window.__ENT).filter(function (k) { var e = window.__ENT[k]; return k.indexOf('assets/') === 0 && !e.deleted && e.value && e.value.name === '모아 둔 현금'; })[0]; return k ? window.__ENT[k].value.purchasePrice : null; }")
    surp = lambda: pg.evaluate("() => { var e = window.__ENT['prefs/ledger-surplus']; return e && e.value ? e.value : null; }")
    pg.evaluate("() => { var b = [...document.querySelectorAll('button')].filter(function (x) { return x.offsetParent && x.innerText.trim() === '설정'; })[0]; b && b.click(); }"); pg.wait_for_timeout(800)
    ok(S, '살림 정리(2026-11-28): 설정에 남은 돈 정리 카드 없음', not has('.card [data-sur]'))
    if False:   # 남은 돈 정리는 살림 정리(SLIM)로 뺌 — 다시 열면 아래 시험을 되살림
        ok(S, '설정에 남은 돈 정리 카드', has('[data-cashmode]') and has('.card [data-sur]'))
        pg.evaluate("() => document.querySelector('.card [data-sur]').click()"); pg.wait_for_timeout(600)
        ok(S, '남은 돈 정리 창(현금 · 투자 · 저축 · 그대로)', pg.evaluate("() => document.querySelectorAll('[data-surto]').length === 4"))
        pg.fill('#fAmt', '300000'); pg.click('[data-sursave]'); pg.wait_for_timeout(1300)
        ok(S, '남은 돈을 현금으로 저장(자산 생김)', cashv() == 300000 and (surp() or {}).get('cash'))
        def exp(v):
            pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-form', 'book:expense'); document.getElementById('app').appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(700)
            pg.fill('#fAmt', v); pg.fill('#fMemo', '(시험) 현금 지출 ' + v); pg.click('[data-save="book"]'); pg.wait_for_timeout(900)
        exp('12000')
        ok(S, '지출 저장 때 현금에서 뺄지 묻기', has('#cashAsk'))
        pg.check('#cashRem'); pg.click('[data-cashpick="1"]'); pg.wait_for_timeout(1500)
        ok(S, '「빼기」 → 현금 잔액 줄어듦 · 다음부터 묻지 않기 기억', cashv() == 288000 and (surp() or {}).get('deduct') == 'always')
        exp('5000')
        ok(S, '다음 지출은 묻지 않고 뺌', not has('#cashAsk') and cashv() == 283000)
        bid = pg.evaluate("() => { var k = Object.keys(window.__ENT).filter(function (k) { var e = window.__ENT[k]; return k.indexOf('book/') === 0 && !e.deleted && e.value && e.value.memo === '(시험) 현금 지출 5000'; })[0]; return k ? k.slice(5) : null; }")
        if bid:
            pg.evaluate("id => { var b = document.createElement('button'); b.setAttribute('data-ebook', id); document.getElementById('app').appendChild(b); b.click(); b.remove(); }", bid); pg.wait_for_timeout(700)
            pg.evaluate("() => { var b = document.querySelector('[data-del]'); b && b.click(); }"); pg.wait_for_timeout(400)
            pg.evaluate("() => { var b = document.querySelector('[data-del]'); b && b.click(); }"); pg.wait_for_timeout(1300)
        ok(S, '현금에서 뺀 지출을 지우면 되돌림', cashv() == 288000)
        pg.evaluate("() => { var b = [...document.querySelectorAll('button')].filter(function (x) { return x.offsetParent && x.innerText.trim() === '설정'; })[0]; b && b.click(); }"); pg.wait_for_timeout(700)
        pg.evaluate("() => { var b = document.querySelector('[data-cashmode=\"ask\"]'); b && b.click(); }"); pg.wait_for_timeout(1000)
        ok(S, '설정에서 「매번 묻기」로 되돌림', (surp() or {}).get('deduct') == 'ask')

def ledger_draw(pg):
    """사업 생활비 인출 함께 보기(2026-11-25, sql/1251): 켜고 저장 → 사본 올라감 · 함께 쓰는 사람 인출이 보임 → 끄고 저장 → 사본 지움 → 삭제"""
    S = 'ledger-draw'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=\"store\"]');b&&b.click();return 1})()"); pg.wait_for_timeout(900)
    has = lambda sel: pg.evaluate("s => !!document.querySelector(s)", sel)
    mine = lambda: pg.evaluate("() => (window.__T.ds_space_share || []).filter(function (r) { return r.kind === 'draw' && r.owner_id !== 'u-biz'; })")
    ok(S, '살림 정리(2026-11-28): 맨 위에 「사업」 없음', not has('.spmode [data-sp="store"]'))
    return
    ok(S, '함께 쓰는 사람의 인출이 보임', pg.evaluate("() => { var t = (document.getElementById('view') || document.body).textContent; return t.indexOf('함께 쓰는 사람의 인출') >= 0 && t.indexOf('(예시) 동업자') >= 0; }"), pg.evaluate("() => (document.getElementById('view') || document.body).textContent.slice(0, 300)"))
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-draw', '1'); document.getElementById('app').appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(700)
    ok(S, '인출 창에 함께 보기 칸', has('#fDrawSh'))
    pg.fill('#fAmt', '500000'); pg.check('#fDrawSh'); pg.click('[data-upd="draw"]'); pg.wait_for_timeout(1500)
    m = mine(); ok(S, '함께 보기 켜고 저장 → 날짜 · 금액 사본', len(m) == 1 and m[0]['data']['a'] == 500000, str(m)[:120])
    bid = m[0]['ref_id'] if m else None
    if bid:
        pg.evaluate("id => { var b = document.createElement('button'); b.setAttribute('data-drawed', id); document.getElementById('app').appendChild(b); b.click(); b.remove(); }", bid); pg.wait_for_timeout(700)
        ok(S, '고칠 때 함께 보기가 켜져 있음', pg.evaluate("() => { var c = document.getElementById('fDrawSh'); return !!(c && c.checked); }"))
        pg.uncheck('#fDrawSh'); pg.click('[data-upd="draw"]'); pg.wait_for_timeout(1500)
        ok(S, '함께 보기 끄고 저장 → 사본 지움(원본은 그대로)', len(mine()) == 0 and pg.evaluate("id => !!(window.__ENT['book/' + id] && !window.__ENT['book/' + id].deleted)", bid))
        pg.evaluate("id => { var b = document.createElement('button'); b.setAttribute('data-drawed', id); document.getElementById('app').appendChild(b); b.click(); b.remove(); }", bid); pg.wait_for_timeout(700)
        pg.check('#fDrawSh'); pg.click('[data-upd="draw"]'); pg.wait_for_timeout(1500)
        pg.evaluate("id => { var b = document.createElement('button'); b.setAttribute('data-drawed', id); document.getElementById('app').appendChild(b); b.click(); b.remove(); }", bid); pg.wait_for_timeout(700)
        pg.evaluate("() => { var b = document.querySelector('[data-drawdel]'); b && b.click(); }"); pg.wait_for_timeout(300)
        pg.evaluate("() => { var b = document.querySelector('[data-drawdel]'); b && b.click(); }"); pg.wait_for_timeout(1500)
        ok(S, '인출 삭제(두 번) → 사본도 지움', len(mine()) == 0 and pg.evaluate("id => !!(window.__ENT['book/' + id] && window.__ENT['book/' + id].deleted)", bid))

def ledger_cmd(pg):
    """한 줄 기록으로 그 기록 바로 다루기(2026-11-24 대표 「이어폰 환불 · 삭제」)"""
    S = 'ledger_cmd'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=\"me\"]');b&&b.click();return 1})()"); pg.wait_for_timeout(700)
    def add(amt, memo):
        pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w) w.hidden = true; var b = document.createElement('button'); b.setAttribute('data-form', 'book:expense'); document.getElementById('app').appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(700)
        pg.fill('#fAmt', amt); pg.fill('#fMemo', memo); pg.click('[data-save="book"]'); pg.wait_for_timeout(1300)
        return pg.evaluate("m => { var k = Object.keys(window.__ENT).filter(function(k){ var e = window.__ENT[k]; return !e.deleted && e.value && e.value.memo === m; })[0]; return k ? k.split('/')[1] : null; }", memo)
    def cmd(t):
        pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w) w.hidden = true; }")
        return pg.evaluate("t => window.DS_LOCAL_CMD(t, false)", t)
    a = add('50000', '이어폰'); pg.wait_for_timeout(300)
    lab = cmd('이어폰 환불 2만원'); pg.wait_for_timeout(600)
    ok(S, '「이어폰 환불 2만원」 → 그 기록 수정 창 · 금액 30,000', bool(lab) and pg.evaluate("() => { var i = document.getElementById('fAmt'); return !!i && i.value.replace(/,/g, '') === '30000' && !!document.querySelector('[data-upd=\"book\"]'); }"), str(lab))
    pg.click('[data-upd="book"]'); pg.wait_for_timeout(1300)
    ok(S, '저장을 누르면 30,000 으로', pg.evaluate("id => window.__ENT['book/' + id].value.amount === 30000", a))
    lab = cmd('이어폰 삭제'); pg.wait_for_timeout(700)
    ok(S, '「이어폰 삭제」 → 그 기록 창 · 삭제가 한 번 눌려 있음(아직 안 지움)', bool(lab) and pg.evaluate("id => { var d = document.querySelector('#sheet [data-del]'); return !!d && d.getAttribute('data-sure') === '1' && !window.__ENT['book/' + id].deleted; }", a), str(lab))
    pg.evaluate("() => document.querySelector('#sheet [data-del]').click()"); pg.wait_for_timeout(1300)
    ok(S, '한 번 더 누르면 삭제', pg.evaluate("id => !!window.__ENT['book/' + id].deleted", a))
    b = add('40000', '이어폰2호')
    lab = cmd('이어폰2호 환불'); pg.wait_for_timeout(700)
    ok(S, '「○○ 환불」(금액 없음) → 전액 환불 · 삭제 한 번 눌려 있음', bool(lab) and '전액' in str(lab) and pg.evaluate("() => { var d = document.querySelector('#sheet [data-del]'); return !!d && d.getAttribute('data-sure') === '1'; }"), str(lab))
    pg.evaluate("() => { var w = document.getElementById('sheetWrap'); if (w) w.hidden = true; }")
    pg.evaluate("() => window.DS_LOCAL_CMD('대시보드', false)"); pg.wait_for_timeout(700)
    pg.fill('#ds-qa-in', ''); pg.type('#ds-qa-in', '지출', delay=30); pg.wait_for_timeout(500)
    ok(S, '자동 완성 · 「지출」 → 지출 기록 · 지출 내역 추천', pg.evaluate("() => { var t = [...document.querySelectorAll('#ds-qa-sug button')].map(function (b) { return b.getAttribute('data-sug'); }); return t.indexOf('지출 기록') >= 0 && t.indexOf('지출 내역') >= 0; }"))
    pg.click('#ds-qa-sug [data-sug="지출 기록"]'); pg.wait_for_timeout(800)
    ok(S, '추천을 누르면 지출 기록 창이 열림(저장은 안 됨)', pg.evaluate("() => !document.getElementById('sheetWrap').hidden && !!document.querySelector('[data-save=\"book\"][data-kind=\"expense\"]')"))

    # 결제 · 입금 알림 붙여넣기(2026-11-25): 여러 건 → 고르는 창 → 고른 건으로 칸을 채운 지출 창(저장은 이용자)
    try: pg.evaluate("() => { try { closeSheet(); } catch (e) {} }")
    except Exception: pass
    ok(S, '붙여넣기 단추 보임', pg.evaluate("() => !!document.querySelector('[data-qa-paste]')"))
    n0 = pg.evaluate("() => Object.keys(window.__ENT).filter(function(k){return k.indexOf('book/')===0 && !window.__ENT[k].deleted}).length")
    pg.evaluate("() => window.DS_LEDGER_PASTE('가나카드 승인 홍*동 120,000원 03개월 11/22 15:00 다다전자\\n가나카드 승인 홍*동 4,500원 일시불 11/22 16:10 골목카페')"); pg.wait_for_timeout(700)
    ok(S, '알림 2건 → 고르는 창', pg.evaluate("() => document.querySelectorAll('[data-pst]').length === 2"))
    pg.evaluate("() => { var b = document.querySelector('[data-pst=\"1\"]'); b && b.click(); }"); pg.wait_for_timeout(800)
    ok(S, '고른 건으로 금액 · 내용 · 날짜 채움(저장 안 됨)', pg.evaluate("n => { var a = document.getElementById('fAmt'), m = document.getElementById('fMemo'), d = document.getElementById('fDate'); return a && a.value === '4,500' && m && m.value === '골목카페' && d && /-11-22$/.test(d.value) && Object.keys(window.__ENT).filter(function(k){return k.indexOf('book/')===0 && !window.__ENT[k].deleted}).length === n; }", n0))
    pg.evaluate("() => { try { closeSheet(); } catch (e) {} }")

def ledger_fx(pg):
    """기본 통화(2026-11-24): 스위스 프랑으로 고르면 입력은 프랑, 저장은 원화, 보이는 금액은 프랑 + 원화 환산"""
    S = 'ledger_fx'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=\"me\"]');b&&b.click();return 1})()"); pg.wait_for_timeout(700)
    ok(S, '기본 통화 프랑으로 켜짐', pg.evaluate("() => !!(window.DS_FX && DS_FX.on() && DS_FX.cur() === 'CHF')"))
    ok(S, '큰 숫자가 프랑 · 아래 원화 환산', pg.evaluate("() => { var b = document.querySelector('.hero .big'); return !!b && /^−?CHF /.test(b.textContent) && !!document.querySelector('.hero .fxk'); }"))
    ok(S, '지출 창 열기', click_text(pg, 'button', '지출 기록')); pg.wait_for_timeout(700)
    ok(S, '금액 칸이 프랑 칸(아래 원화 환산 줄)', pg.evaluate("() => { var i = document.getElementById('fAmt'); return !!i && i.dataset.fx === '1' && !!document.querySelector('.fxk-in'); }"))
    pg.fill('#fAmt', '12.5'); pg.dispatch_event('#fAmt', 'input'); pg.fill('#fMemo', '(시험) 프랑 지출')
    ok(S, '입력하면 원화 환산이 보임(12.5 × 1600 = ₩20,000)', pg.evaluate("() => /₩20,000/.test(document.querySelector('.fxk-in').textContent)"))
    pg.click('[data-save="book"]'); pg.wait_for_timeout(1500)
    nid = pg.evaluate("() => { var k = Object.keys(window.__ENT).filter(function(k){ var e = window.__ENT[k]; return e.value && e.value.memo === '(시험) 프랑 지출'; })[0]; return k ? k.split('/')[1] : null; }")
    ok(S, '저장은 원화(₩20,000)', bool(nid) and pg.evaluate("id => window.__ENT['book/' + id].value.amount === 20000", nid))
    pg.evaluate("id => { var b = document.querySelector('[data-ebook=\"' + id + '\"]'); b && b.click(); }", nid); pg.wait_for_timeout(700)
    ok(S, '수정 창에는 프랑으로(12.5)', pg.evaluate("() => { var i = document.getElementById('fAmt'); return !!i && parseFloat(i.value.replace(/,/g, '')) === 12.5; }"))
    pg.fill('#fAmt', '20'); pg.click('[data-upd="book"]'); pg.wait_for_timeout(1300)
    ok(S, '프랑으로 고치면 원화로 저장(₩32,000)', pg.evaluate("id => window.__ENT['book/' + id].value.amount === 32000", nid))
    pg.evaluate("() => { localStorage.setItem('ds.fx.v1', JSON.stringify({ cur: 'KRW' })); }")

def ledger_fxask(pg):
    """기본 통화 처음 한 번 묻기(2026-11-24)"""
    S = 'ledger_fxask'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(6500); clean(pg)
    ok(S, '처음 들어오면 기본 통화 창', pg.evaluate("() => !!document.getElementById('fxFirst') && !document.getElementById('sheetWrap').hidden"))
    pg.select_option('#fxFirst', 'CHF'); pg.click('[data-fxfirst]'); pg.wait_for_timeout(1500)
    ok(S, '저장하면 계정 설정에 CHF', pg.evaluate("() => ((window.__T.datasmith_user_prefs || [])[0] || {}).prefs && window.__T.datasmith_user_prefs.slice(-1)[0].prefs.currency === 'CHF'"))
    ok(S, '창이 닫히고 「내 계정에서 바꿀 수 있다」 알림', pg.evaluate("() => document.getElementById('sheetWrap').hidden && /내 계정 › 기본 통화/.test(document.getElementById('toast').textContent) && document.getElementById('toast').classList.contains('on')"))
    pg.wait_for_timeout(3300)
    ok(S, '알림은 3초 뒤 사라짐', pg.evaluate("() => !document.getElementById('toast').classList.contains('on')"))
    pg.reload(wait_until='commit'); pg.wait_for_timeout(6000)
    ok(S, '다시 열어도 또 묻지 않음', pg.evaluate("() => !document.getElementById('fxFirst')"))

def links(pg):
    # 첫 화면은 한눈에 보기(2026-11-25): 이번 창에서 처음 연 가계부 → 한눈에 보기, 그 뒤로는 대시보드
    S0 = 'first'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { sessionStorage.setItem('ds.glance.keep', '1'); sessionStorage.removeItem('ds.glance.s'); }")
    pg.evaluate("""() => { var d = new Date(), k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), o = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}');
      o.pet = o.pet || {}; o.pet.qa = { name: '보리', at: Date.now(), days: {}, todo: { d: k, left: { pill: 2, drop: 1 }, at: Date.now() } }; localStorage.setItem('ds.cross.v1', JSON.stringify(o)); }""")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200)
    glw(pg, 'todo')
    ok(S0, '홈 해야 할 일에 반려동물 투약 · 할 일 개수', pg.evaluate("() => { var t = (document.querySelector('.gl-hero') || document.querySelector('.gl-todo') || {}).innerText || ''; return /보리 오늘 할 일 3개/.test(t) && /투약 2/.test(t); }"), pg.evaluate("() => ((document.querySelector('.gl-hero') || document.querySelector('.gl-todo') || {}).innerText || '').slice(0, 200)"))
    pg.evaluate("() => { var o = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}'); if (o.pet) delete o.pet.qa; localStorage.setItem('ds.cross.v1', JSON.stringify(o)); }")
    ok(S0, '처음 연 가계부는 홈(한눈에 보기)', pg.evaluate("() => document.getElementById('view').getAttribute('data-ldv') === 'glance' && !document.querySelector('.gl-svc')"))
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200)
    ok(S0, '같은 창에서 다시 열면 대시보드', pg.evaluate("() => document.getElementById('view').getAttribute('data-ldv') !== 'glance'"))
    pg.evaluate("() => { sessionStorage.removeItem('ds.glance.keep'); sessionStorage.setItem('ds.glance.s', '1'); }")
    """홈 화면 위젯 · 바로가기가 여는 주소(2026-11-25): 창만 열리고 저절로 저장되지 않는지"""
    S = 'links'
    pg.goto('https://galog.kr/ledger/?add=income', wait_until='commit'); pg.wait_for_timeout(4200)
    ok(S, '가계부 ?add=income → 수입 기록 창', pg.evaluate("() => !!document.querySelector('[data-save=\"book\"][data-kind=\"income\"]')"))
    pg.goto('https://galog.kr/ledger/?go=give', wait_until='commit'); pg.wait_for_timeout(4200)
    ok(S, '가계부 ?go=give → 주고받은 돈', pg.evaluate("() => /주고받은 돈/.test((document.getElementById('view') || document.body).innerText.slice(0, 600))"))
    for a, chk in (('food', "() => /급여 기록/.test((document.querySelector('.sheet.on') || {}).innerText || '')"), ('poop', "() => !!document.getElementById('hpTs')")):
        pg.goto('https://galog.kr/pet/?add=' + a, wait_until='commit'); pg.wait_for_timeout(3500)
        n0 = pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); return (S.logs || []).length + (S.poops || []).length; }"); pg.wait_for_timeout(1200)
        ok(S, '반려동물 ?add=' + a + ' → 기록 창 · 저절로 저장 안 함', pg.evaluate(chk) and pg.evaluate("() => (S.logs || []).length + (S.poops || []).length") == n0)
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    if pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
        pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
    for a, t in (('feed', '수유'), ('diaper', '기저귀'), ('sleep', '수면')):
        pg.goto('https://galog.kr/baby/?add=' + a, wait_until='commit'); pg.wait_for_timeout(4200)
        ok(S, '육아 ?add=' + a + ' → ' + t + ' 창 · 잠 타이머 안 켬', pg.evaluate("t => { var w = document.getElementById('sheetWrap'); return !!(w && !w.hidden && document.getElementById('sheet').innerText.indexOf(t) >= 0); }", t) and pg.evaluate("() => !/잠 종료/.test(document.body.innerText)"))


WIDGET_INIT = "\nwindow.Capacitor = { isNativePlatform: function () { return true; }, getPlatform: function () { return 'ios'; }, Plugins: { GalogWidget: { save: function (o) { (window.__w = window.__w || []).push(o); return Promise.resolve(); } } } };"


DEVCAL_INIT = """
(function () { var L = window.__cal = { cals: [], ev: {}, n: 0, calls: [] };
  L.defaultCal = null;
  window.Capacitor = { isNativePlatform: function () { return true; }, getPlatform: function () { return 'ios'; }, Plugins: { CapacitorCalendar: {
    requestFullCalendarAccess: function () { L.calls.push('perm'); return Promise.resolve({ result: 'granted' }); },
    listCalendars: function () { return Promise.resolve({ result: L.cals.slice() }); },
    getDefaultCalendar: function () { L.calls.push('default'); return Promise.resolve({ result: L.defaultCal }); },
    createCalendar: function (o) { if (!o.accountName || !o.ownerAccount) return Promise.reject(new Error('Account name missing')); var id = 'c' + (++L.n); L.cals.push({ id: id, title: o.title }); L.calls.push('cal'); return Promise.resolve({ id: id }); },
    deleteCalendar: function (o) { L.cals = L.cals.filter(function (c) { return c.id !== o.id; }); L.ev = {}; L.calls.push('delcal'); return Promise.resolve(); },
    createEvent: function (o) { var id = 'e' + (++L.n); L.ev[id] = o; return Promise.resolve({ id: id, ics: null }); },
    modifyEvent: function (o) { if (!L.ev[o.id]) return Promise.reject(new Error('gone')); L.ev[o.id] = Object.assign(L.ev[o.id], o); return Promise.resolve(); },
    deleteEvent: function (o) { delete L.ev[o.id]; return Promise.resolve(); }
  } } };
})();"""


def tour1(pg):
    """1분 둘러보기(2026-11-29): 예시 화면으로 고르기 → 해야 할 일 → 기록 → 이어지는 기록 → 통계 → 알림 → 시작. 실제 기록 · 저장 칸은 건드리지 않음"""
    S = 'tour1'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    ok(S, '가입한 지 오래된 계정에는 저절로 뜨지 않음', pg.evaluate("() => !document.getElementById('ds-t1')"))
    snap = "() => { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf('ds.tour1.') !== 0 && !/^ds\\.(err|perf|traffic|rpt)/.test(k)) o[k] = (localStorage.getItem(k) || '').length; } return JSON.stringify(o); }"
    before = pg.evaluate(snap)
    ok(S, '새 계정처럼 열면 고르기 화면', pg.evaluate("() => { DS_TOUR1.sample(); var r = document.getElementById('ds-t1'); return !!r && r.querySelectorAll('[data-t1=pick]').length === 4 && !!r.querySelector('[data-t1=skip]'); }"))
    for kind in ['pet', 'baby', 'preg', 'ledger']:
        pg.evaluate("(k) => document.querySelector('#ds-t1 [data-k=' + k + ']').click()", kind); pg.wait_for_timeout(150)
        pg.evaluate("() => document.querySelector('#ds-t1 [data-t1=start]').click()"); pg.wait_for_timeout(250)
        r = pg.evaluate("() => { var t = document.querySelector('#ds-t1 [data-t1=check]'), g = document.querySelector('#ds-t1 .t1-rg').getBoundingClientRect(), a = t.getBoundingClientRect(), c = document.querySelector('#ds-t1 .t1-co').getBoundingClientRect(); return { ring: Math.abs(g.top - a.top) < 8 && Math.abs(g.left - a.left) < 8, co: c.top >= 44 && c.bottom <= innerHeight && c.left >= 0 && c.right <= innerWidth, band: !!document.querySelector('#ds-t1 .t1-bd .t1-tg'), ov: document.documentElement.scrollWidth <= innerWidth }; }")
        ok(S, kind + ' · 1단계 밝게 띄운 자리 · 말풍선이 화면 안 · 「예시 화면」 띠', r['ring'] and r['co'] and r['band'] and r['ov'], str(r))
        pg.evaluate("() => document.querySelector('#ds-t1 [data-t1=check]').click()"); pg.wait_for_timeout(950)
        ok(S, kind + ' · 체크하면 해야 할 일 2/3 · 2단계로', pg.evaluate("() => /^2/.test(document.querySelector('#ds-t1 .t1-td .t1-hd b').textContent) && !!document.querySelector('#ds-t1 [data-t1=rec]')"))
        pg.evaluate("() => document.querySelector('#ds-t1 [data-t1=rec]').click()"); pg.wait_for_timeout(250)
        ok(S, kind + ' · 큰 단추를 누르면 오늘 기록에 한 줄 · ＋ 를 눌러 보게 함', pg.evaluate("() => !!document.querySelector('#ds-t1 .t1-lg.t1-nw') && !!document.querySelector('#ds-t1 [data-t1=plus]')"))
        pg.evaluate("() => document.querySelector('#ds-t1 [data-t1=plus]').click()"); pg.wait_for_timeout(250)
        ok(S, kind + ' · ＋ → 직접 기록 · 말로 기록 두 단추 + 예시 한 줄(화면 안)', pg.evaluate("() => { var m = document.querySelector('#ds-t1 .t1-pm'), b = document.querySelectorAll('#ds-t1 [data-t1=pm]'); if (!m || b.length !== 2) return false; var r = m.getBoundingClientRect(); return /직접 기록/.test(m.innerText) && /말로 기록/.test(m.innerText) && /「.+」/.test(m.innerText) && r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight; }"))
        if kind == 'pet': pg.screenshot(path='/tmp/t1-plus.png')
        pg.evaluate("() => document.querySelector('#ds-t1 [data-t1=pm]').click()"); pg.wait_for_timeout(250)
        ok(S, kind + ' · 고르면 이어지는 기록 단계로', pg.evaluate("() => !!document.querySelector('#ds-t1 [data-t1=link]')"))
        pg.evaluate("() => document.querySelector('#ds-t1 [data-t1=link]').click()"); pg.wait_for_timeout(200)
        ok(S, kind + ' · 이어 기록 결과 줄', pg.evaluate("() => !!document.querySelector('#ds-t1 .t1-ok')"))
        for st in ['통계', '알림']:
            pg.evaluate("() => document.querySelector('#ds-t1 [data-t1=next]').click()"); pg.wait_for_timeout(250)
            r = pg.evaluate("() => { var c = document.querySelector('#ds-t1 .t1-co').getBoundingClientRect(); return !!document.querySelector('#ds-t1 [data-t1-at]') && c.top >= 44 && c.bottom <= innerHeight; }")
            ok(S, kind + ' · ' + st + ' 단계 말풍선이 화면 안', r)
        pg.evaluate("() => document.querySelector('#ds-t1 [data-t1=next]').click()"); pg.wait_for_timeout(250)
        ok(S, kind + ' · 끝 화면(시작 단추 · 다른 것도 둘러보기)', pg.evaluate("() => !!document.querySelector('#ds-t1 [data-t1=go]') && !!document.querySelector('#ds-t1 [data-t1=again]')"))
        pg.evaluate("() => document.querySelector('#ds-t1 [data-t1=again]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("() => document.querySelector('#ds-t1 [data-t1=skip]').click()"); pg.wait_for_timeout(200)
    ok(S, '건너뛰면 닫히고 다시 저절로 뜨지 않음', pg.evaluate("() => !document.getElementById('ds-t1') && DS_TOUR1.auto(true) === false"))
    ok(S, '기기에 있던 저장 칸은 그대로(예시는 저장하지 않음)', pg.evaluate(snap) == before)
    pg.evaluate("() => window.DS_ACCOUNT_SHEET && DS_ACCOUNT_SHEET()"); pg.wait_for_timeout(500)
    pg.evaluate("() => { var a = document.querySelector('#ds-acsh [data-t1-open]'); a && a.click(); }"); pg.wait_for_timeout(300)
    ok(S, '내 계정 창 「1분 둘러보기」는 실제 화면 둘러보기로 열림', pg.evaluate("() => !!document.getElementById('ds-rt') && !document.getElementById('ds-t1') && !document.getElementById('ds-acsh')"))
    pg.evaluate("() => { document.querySelector('#ds-rt [data-rt=x]').click(); }"); pg.wait_for_timeout(300)
    ok(S, '「그만 보기」로 닫힘', pg.evaluate("() => !document.getElementById('ds-rt')"))


def glplan(pg):
    """「오늘」 계획 칸(2026-11-29 대표 「대시보드에 계획도」): 줄 → 펼침(단계) → 계획 열기 · 새 계획 창"""
    S = 'glplan'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var w = document.getElementById('fam-sh'); if (w) w.remove(); var h = document.querySelector('.fam-where [data-fam-home]'); if (h) h.click(); }"); pg.wait_for_timeout(900)
    r = pg.evaluate("() => { var h = document.querySelector('.gl-hero'); return { row: !!document.querySelector('.gl-prow'), hero: h ? h.textContent : '', btn: !!document.querySelector('.gl-hero [data-glw=todo]') }; }")
    ok(S, '계획 줄은 따로 없음 · 「해야 할 일」에 계획의 다음 할 일(2026-12-03 대표 「계획을 오늘 해야 할 일이랑 합치자」)', (not r['row']) and r['btn'] and '해야 할 일' in r['hero'], str(r))
    for w in (320, 402, 1280):
        pg.set_viewport_size({'width': w, 'height': 800}); pg.wait_for_timeout(250)
        ok(S, '폭 %d: 가로 넘침 없음' % w, pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1 && (function () { var b = document.querySelector('.gl-hero').getBoundingClientRect(); return b.right <= innerWidth + 1 && b.left >= 0; })()"))
    pg.set_viewport_size({'width': 402, 'height': 800})
    pg.evaluate("() => document.querySelector('.gl-hero [data-glw=todo]').click()"); pg.wait_for_timeout(600)
    r = pg.evaluate("() => { var w = document.querySelector('.gl-wopen[data-for=todo]'), o = w && w.querySelector('.gl-planbox'); return o ? { t: o.textContent, st: o.querySelectorAll('.st').length, dn: o.querySelectorAll('.st.done').length, nw: !!o.querySelector('[data-newplan]'), td: [].some.call(w.querySelectorAll('.gl-todo .gl-tr[data-plan]'), function (b) { return /렌터카/.test(b.textContent) && /계획 · /.test(b.textContent); }) } : null; }")
    ok(S, '「해야 할 일」 창: 목록에 계획의 다음 할 일 · 아래 계획 묶음(마친 일 1 + 다음 2 · 새 계획)', bool(r) and r['st'] == 3 and r['dn'] == 1 and r['nw'] and r['td'] and 'D-40' in r['t'], str(r))
    pg.evaluate("() => document.querySelector('.gl-wopen [data-newplan]').click()"); pg.wait_for_timeout(700)
    ok(S, '새 계획 창이 열림(계획 형식)', pg.evaluate("() => !!document.querySelector('#sheet [data-save=\"plan\"]') && /새 계획/.test(document.getElementById('sheet').textContent)"))
    pg.evaluate("() => { var x = document.querySelector('#sheet [data-close], #sheet .xb'); if (x) x.click(); }"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('.gl-plan').click()"); pg.wait_for_timeout(900)
    ok(S, '계획 카드를 누르면 그 계획 화면', pg.evaluate("() => /가족 여행/.test(document.getElementById('view').textContent) && !document.querySelector('.gl-prow')"))


def pinnote(pg):
    """화면에 댓글 남기기(2026-11-29 대표 「+ 단추에 · 어디든 눌러서 태그 · 멘션」): + → 댓글 남기기 → 칸 누르기 → 댓글 창 → 칸에 딱지"""
    S = 'pinnote'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var w = document.getElementById('fam-sh'); if (w) w.remove(); }")
    ok(S, '+ 단추가 보임(가계부 대시보드)', pg.evaluate("() => { var f = document.getElementById('fab'); return !!f && !f.hidden; }"))
    pg.evaluate("() => document.getElementById('fab').click()"); pg.wait_for_timeout(500)
    ok(S, '+ 창에 「댓글 남기기」', pg.evaluate("() => /댓글 남기기/.test((document.querySelector('#sheet [data-pinnote]') || {}).textContent || '')"))
    pg.evaluate("() => document.querySelector('#sheet [data-pinnote]').click()"); pg.wait_for_timeout(500)
    ok(S, '고르기 안내 줄 · 창 닫힘', pg.evaluate("() => !!document.getElementById('pinBar') && document.body.getAttribute('data-pinmode') === '1' && document.getElementById('sheetWrap').hidden"))
    for w in (320, 1280, 402):
        pg.set_viewport_size({'width': w, 'height': 800}); pg.wait_for_timeout(200)
        ok(S, '폭 %d: 안내 줄이 화면 안' % w, pg.evaluate("() => { var r = document.getElementById('pinBar').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }"))
    if os.environ.get('QA_SHOT'): pg.screenshot(path=os.environ['QA_SHOT'] + '1.png')
    lab = pg.evaluate("() => { var v = document.body.getAttribute('data-lview'); var el = [].filter.call(document.querySelectorAll('#view [data-fold-label]'), function (x) { return x.offsetParent && x.getBoundingClientRect().height > 30; })[0]; window.__pv = v; el.scrollIntoView({ block: 'center' }); var k = el.firstElementChild || el; k.click(); return el.getAttribute('data-fold-label'); }")
    pg.wait_for_timeout(1200)
    ok(S, '칸을 누르면 그 칸의 댓글 창 · 화면은 그대로', pg.evaluate("() => !document.getElementById('pinBar') && !!document.querySelector('.nbar #nNew') && document.body.getAttribute('data-lview') === window.__pv"), str(lab))
    pg.fill('#nNew', '(예시) 확인 부탁드립니다 #병원비'); pg.press('#nNew', 'Enter'); pg.wait_for_timeout(1600)
    ok(S, '보낸 글 · #태그 딱지', pg.evaluate("() => { var b = document.querySelector('.nbub.me'); return !!b && /확인 부탁/.test(b.textContent) && !!b.querySelector('.ntag') && b.querySelector('.ntag').textContent === '#병원비'; }"))
    pg.evaluate("() => { var x = document.querySelector('#sheet .xb, #sheet [data-close]'); if (x) x.click(); }"); pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
    r = pg.evaluate("() => { var b = document.querySelector('#pinLay .pinb'); if (!b) return null; var r = b.getBoundingClientRect(); return { n: b.textContent, lab: b.getAttribute('data-nlabel'), inx: r.left >= 0 && r.right <= innerWidth + 1, open: b.classList.contains('open') }; }")
    if os.environ.get('QA_SHOT'): pg.evaluate("() => document.querySelector('#pinLay .pinb').scrollIntoView({block:'center'})"); pg.wait_for_timeout(300); pg.screenshot(path=os.environ['QA_SHOT'] + '2.png')
    ok(S, '칸 모서리에 댓글 수 딱지', bool(r) and r['n'] == '1' and r['lab'] == lab and r['inx'] and r['open'], str(r))
    pg.evaluate("() => document.querySelector('#pinLay .pinb').click()"); pg.wait_for_timeout(900)
    ok(S, '딱지를 누르면 그 댓글 창', pg.evaluate("() => /확인 부탁/.test((document.getElementById('nChat') || {}).textContent || '')"))
    pg.keyboard.press('Escape'); pg.evaluate("() => { var x = document.querySelector('#sheet .xb, #sheet [data-close]'); if (x) x.click(); }"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.getElementById('fab').click()"); pg.wait_for_timeout(400); pg.evaluate("() => document.querySelector('#sheet [data-pinnote]').click()"); pg.wait_for_timeout(300); pg.evaluate("() => document.querySelector('#pinBar [data-pinx]').click()"); pg.wait_for_timeout(200)
    ok(S, '「취소」로 고르기 끝', pg.evaluate("() => !document.getElementById('pinBar') && !document.body.hasAttribute('data-pinmode')"))


def famx(pg):
    """가족 이야기 「다른 가족에도」(2026-11-29 대표 「다른 가족에도 올리기도 넣어주라」): 내 글 → 다른 가족 고르기 → 그 가족에 새 글"""
    S = 'famx'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(800)
    pg.evaluate("() => { localStorage.setItem('qa.fam', '1'); }")
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(5500); clean(pg)
    pg.evaluate("""() => { var F = window.__FAM, me = { id: 'u-demo', name: '(예시) 나', role: 'owner', status: 'active', me: true };
      F.FR.push({ id: 'rA', name: '(예시) 우리 집', st: 'active', mem: [me] }); F.FR.push({ id: 'rB', name: '(예시) 외가', st: 'active', mem: [me] });
      DS_FAMHALL.open(); }"""); pg.wait_for_timeout(1500)
    pg.evaluate("() => document.querySelector('#fh .fh-sbox').click()"); pg.wait_for_timeout(300)
    pg.fill('#fhBody', '(예시) 오늘 저녁은 집에서 먹습니다'); pg.evaluate("() => document.querySelector('[data-fh-post]').click()"); pg.wait_for_timeout(1500)
    n0 = pg.evaluate("() => window.__FAM.FP().length")
    ok(S, '내 글에 「다른 가족에도」 단추', n0 == 1 and pg.evaluate("() => /다른 가족에도/.test((document.querySelector('#fh [data-fh-xmenu]') || {}).textContent || '')"), str(n0))
    pg.evaluate("() => document.querySelector('#fh [data-fh-xmenu]').click()"); pg.wait_for_timeout(300)
    r = pg.evaluate("() => { var m = document.querySelector('#fh .fh-xm'); if (!m) return null; var b = m.querySelectorAll('[data-fh-xpost]'); var q = m.getBoundingClientRect(); return { n: b.length, t: b[0] ? b[0].textContent : '', inx: q.left >= 0 && q.right <= innerWidth + 1, ck: !!m.querySelector('#fhXok') }; }")
    ok(S, '고르는 칸: 지금 가족을 뺀 다른 가족만 · 글만이면 확인 칸 없음', bool(r) and r['n'] == 1 and '외가' in r['t'] and r['inx'] and not r['ck'], str(r))
    pg.evaluate("() => document.querySelector('#fh [data-fh-xpost]').click()"); pg.wait_for_timeout(1300)
    r = pg.evaluate("() => { var P = window.__FAM.FP(); return { n: P.length, rooms: P.map(function (p) { return p.room; }).sort().join(','), same: P.length === 2 && P[0].body === P[1].body, open: !!document.querySelector('#fh .fh-xm') }; }")
    ok(S, '그 가족에 같은 글이 새 글로 · 원래 글은 그대로 · 칸 닫힘', r['n'] == 2 and r['same'] and len(set(r['rooms'].split(','))) == 2 and not r['open'], str(r))
    pg.evaluate("() => document.querySelector('#fh [data-fh-xmenu]').click()"); pg.wait_for_timeout(300)
    ok(S, '이미 올린 가족은 「올림」으로 잠김', pg.evaluate("() => { var b = document.querySelector('#fh [data-fh-xpost]'); return !!b && b.disabled && /올림/.test(b.textContent); }"))
    for w in (320, 1280):
        pg.set_viewport_size({'width': w, 'height': 800}); pg.wait_for_timeout(250)
        ok(S, '폭 %d: 넘침 없음' % w, pg.evaluate("() => { var a = document.querySelector('#fh .fh-acts'); var r = a.getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth + 1 && r.right <= innerWidth + 1 && [].every.call(a.children, function (c) { var q = c.getBoundingClientRect(); return q.right <= r.right + 1 && q.left >= r.left - 1; }); }"))
    pg.set_viewport_size({'width': 402, 'height': 800}); pg.evaluate("() => document.querySelector('#fh [data-fh-xmenu]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("() => document.querySelector('#fh .fh-foot .fh-fab, #fh .fh-sbox').click()"); pg.wait_for_timeout(400)
    ok(S, '글쓰기: 「올릴 가족」 — 지금 가족은 켜져 잠김 · 다른 가족은 고름', pg.evaluate("() => { var a = document.querySelector('#fh .fh-also'); return !!a && a.children.length === 2 && a.children[0].disabled && a.children[1].getAttribute('aria-pressed') === 'false'; }"))
    pg.fill('#fhBody', '(예시) 주말에 모입니다'); pg.evaluate("() => document.querySelector('#fh [data-fh-also]').click()"); pg.wait_for_timeout(300)
    ok(S, '고른 뒤에도 글 남음 · 켜짐', pg.evaluate("() => document.getElementById('fhBody').value.indexOf('주말') >= 0 && document.querySelector('#fh [data-fh-also]').classList.contains('on')"))
    for w in (320, 402):
        pg.set_viewport_size({'width': w, 'height': 800}); pg.wait_for_timeout(200)
        ok(S, '글쓰기 폭 %d: 넘침 없음' % w, pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('#fh .fh-also').getBoundingClientRect().right <= innerWidth + 1"))
    if os.environ.get('QA_SHOT'): pg.screenshot(path=os.environ['QA_SHOT'])
    pg.evaluate("() => document.querySelector('[data-fh-post]').click()"); pg.wait_for_timeout(1600)
    r = pg.evaluate("() => { var P = window.__FAM.FP().filter(function (p) { return /주말/.test(p.body); }); return { n: P.length, rooms: P.map(function (p) { return p.room; }).sort().join(',') }; }")
    ok(S, '한 번 올리면 두 가족에 각각 새 글', r['n'] == 2 and r['rooms'] == 'rA,rB', str(r))


def tour_real(pg):
    """실제 화면 둘러보기(2026-11-29 대표 「예시 화면이 서비스와 안 맞아 — 실제 화면 토대로 · 저절로 갱신」): 도움말 자리를 탭마다 차례로, 기록은 건드리지 않음"""
    S = 'tour_real'
    for url in ('https://galog.kr/ledger/', 'https://galog.kr/pet/', 'https://galog.kr/baby/'):
        nm = url.split('/')[-2]
        pg.goto(url, wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
        if nm == 'baby' and pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
            pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(1200)
        if nm == 'pet': pg.evaluate("() => { try { startSession({ id: 'u-demo', email: 'demo@example.com' }); } catch (e) {} }"); pg.wait_for_timeout(2500)
        pg.evaluate("() => { var w = document.getElementById('fam-sh'); if (w) w.remove(); document.querySelectorAll('#ds-cp').forEach(function (x) { x.remove(); }); }"); pg.wait_for_timeout(1200)
        snap = "() => { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf('ds.tour1.') !== 0 && k.indexOf('ds.surface') !== 0 && k.indexOf('ds.fam.firstask') !== 0 && k.indexOf('ds.salim.used') !== 0 && k.indexOf('pet.v1') !== 0 && !/^ds.(err|perf|traffic|rpt|cross|gs|dash)/.test(k) && !/quick|tab|view|route/.test(k)) o[k] = (localStorage.getItem(k) || '').length; } return JSON.stringify(o); }"
        cnt = "() => { try { return JSON.stringify([(S.logs || []).length, (S.walks || []).length, (S.pets || []).length]); } catch (e) { return ''; } }"
        before = pg.evaluate(snap); c0 = pg.evaluate(cnt)
        ok(S, nm + ' · 실제 화면 위에서 열림(예시 화면 아님)', pg.evaluate("() => DS_TOUR1.open() === true && !!document.getElementById('ds-rt') && !document.getElementById('ds-t1')"))
        seen = []; tabs = set(); bad = ''
        if os.environ.get('QA_SHOT') and nm == 'ledger': pg.wait_for_timeout(500); pg.screenshot(path=os.environ['QA_SHOT'])
        for i in range(16):
            pg.wait_for_timeout(450)
            st = pg.evaluate("() => { var s = DS_TOUR1.realState(); if (!s) return null; var h = document.querySelector('#ds-rt .rt-h').getBoundingClientRect(), b = document.querySelector('#ds-rt .rt-b').getBoundingClientRect(); return { k: s.k, t: s.t, tab: s.tab, in: b.left >= 0 && b.right <= innerWidth + 1 && b.top >= 0 && b.bottom <= innerHeight + 1, hv: h.width > 20 && h.bottom > 0 && h.top < innerHeight, txt: document.querySelector('#ds-rt .rt-b b').textContent, end: /둘러보기 끝/.test(document.querySelector('#ds-rt .rt-b').textContent), ov: document.documentElement.scrollWidth <= innerWidth + 1 }; }")
            if not st or st['end']: break
            if st['k']:
                seen.append(st['k']); tabs.add(st['tab'])
                if not (st['in'] and st['hv'] and st['ov'] and st['txt']): bad = bad or str(st)
            pg.evaluate("() => { var n = document.querySelector('#ds-rt [data-rt=n]'); if (n) n.click(); }")
            if st['k'] is None: pg.wait_for_timeout(900)
        pg.wait_for_timeout(1100)
        ok(S, nm + ' · 기능 4가지 이상 · 탭 2곳 이상 · 겹치지 않음', len(seen) >= 4 and len(set(seen)) == len(seen) and len(tabs) >= 2, str(seen) + ' ' + str(sorted(tabs)))
        ok(S, nm + ' · 말풍선 · 밝게 띄운 자리가 늘 화면 안', not bad, bad)
        pg.evaluate("() => { var x = document.querySelector('#ds-rt [data-rt=x]'); if (x) x.click(); }"); pg.wait_for_timeout(900)
        after = pg.evaluate(snap); df = [k for k in set(list(json.loads(before).keys()) + list(json.loads(after).keys())) if json.loads(before).get(k) != json.loads(after).get(k)]
        ok(S, nm + ' · 끝내면 닫히고 기록 · 설정은 그대로', pg.evaluate("() => !document.getElementById('ds-rt')") and not df and pg.evaluate(cnt) == c0, str(df)[:300])


def pullref(pg):
    """맨 위에서 당겨 새로 고침(2026-11-29 대표): 맨 위에서 당겼다 놓으면 다시 불러옴 · 조금만 당기면 아님 · 창이 떠 있으면 아님"""
    S = 'pullref'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var w = document.getElementById('fam-sh'); if (w) w.remove(); document.querySelectorAll('#ds-cp').forEach(function (x) { x.remove(); }); window.__mark = 1; }")
    drag = """(dy) => { var t = document.querySelector('#view') || document.body, mk = function (y) { return new Touch({ identifier: 1, target: t, clientX: 200, clientY: y }); }, ev = function (n, y, end) { t.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, touches: end ? [] : [mk(y)], changedTouches: [mk(y)] })); };
      window.scrollTo(0, 0); ev('touchstart', 120); for (var y = 130; y <= 120 + dy; y += 10) ev('touchmove', y); var txt = (document.getElementById('ds-pull') || {}).textContent || ''; ev('touchend', 120 + dy, true); return txt; }"""
    if not pg.evaluate("() => !!(window.DS_PULL && DS_PULL.on)"):
        ok(S, '터치 기기에서 켜짐', False, '시험 브라우저가 터치로 열리지 않음'); return
    t = pg.evaluate(drag, 50); pg.wait_for_timeout(700)
    ok(S, '조금만 당기면 새로 고치지 않음', pg.evaluate("() => window.__mark === 1") and '놓으면' not in t, t)
    pg.evaluate("() => document.getElementById('fab').click()"); pg.wait_for_timeout(400)
    pg.evaluate(drag, 160); pg.wait_for_timeout(900)
    ok(S, '창이 떠 있으면 새로 고치지 않음', pg.evaluate("() => window.__mark === 1"))
    pg.evaluate("() => { var x = document.querySelector('#sheet [data-close]'); if (x) x.click(); }"); pg.wait_for_timeout(500)
    pg.evaluate("() => { var d = document.createElement('div'); d.style.height = '1200px'; document.body.appendChild(d); window.scrollTo(0, 300); }"); pg.wait_for_timeout(200)   # 대시보드는 한 화면이라 내려갈 자리가 없음 — 시험용으로 길이를 늘림
    r = pg.evaluate("""() => { var t = document.querySelector('#view'), mk = function (y) { return new Touch({ identifier: 1, target: t, clientX: 200, clientY: y }); }; t.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [mk(120)], changedTouches: [mk(120)] })); for (var y = 130; y < 300; y += 10) t.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, touches: [mk(y)], changedTouches: [mk(y)] })); t.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [mk(300)] })); return window.scrollY; }"""); pg.wait_for_timeout(800)
    ok(S, '화면을 내려 둔 상태에서는 새로 고치지 않음', pg.evaluate("() => window.__mark === 1"), str(r))
    t = pg.evaluate(drag, 160); pg.wait_for_timeout(2500)
    ok(S, '맨 위에서 충분히 당겼다 놓으면 「놓으면 새로 고칩니다」 → 다시 불러옴', '놓으면' in t and pg.evaluate("() => window.__mark !== 1"), t)


def surface(pg):
    """기능이 놀지 않게(2026-11-29 대표 「단 하나라도 놀게 하면 안 돼 · 최종 반영」): 세 서비스 대시보드 — 챙길 일 카드 · 살펴볼 내용 카드 · 안 열어 본 기능 권함 · 전체 기능 보기(묶음 · 찾기 · 열기)"""
    S = 'surface'
    for url in ('https://galog.kr/ledger/', 'https://galog.kr/pet/', 'https://galog.kr/baby/'):
        nm = url.split('/')[-2]
        pg.goto(url, wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
        if nm == 'baby' and pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
            pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(1200)
        if nm == 'pet': pg.evaluate("() => { try { startSession({ id: 'u-demo', email: 'demo@example.com' }); } catch (e) {} }"); pg.wait_for_timeout(2500)
        pg.evaluate("() => { var w = document.getElementById('fam-sh'); if (w) w.remove(); document.querySelectorAll('#ds-cp').forEach(function (x) { x.remove(); }); localStorage.removeItem('ds.surface.v1'); DS_SIGNALS.inbox = function () { return window.__sg || []; }; DS_SIGNALS.read = function (id) { (window.__sg || []).forEach(function (n) { if (n.id === id) n.read_at = 'x'; }); }; DS_SURFACE.paint(); }"); pg.wait_for_timeout(500)
        ok(S, nm + ' · 대시보드 아래 「전체 기능 보기」 · 권함 카드 없음', pg.evaluate("() => !!document.querySelector('#ds-sf-bot .ds-sf-more') && !document.querySelector('#ds-sf-bot .hint')"), pg.evaluate("() => (document.getElementById('ds-sf-bot') || {}).outerHTML || 'none'")[:200])
        # 챙길 일(이 기기 하루 요약) → 큰 카드
        pg.evaluate("""(nm) => { var d = new Date(), k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), o = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}');
          if (nm === 'pet') o.pet = { q1: { name: '(예시) 보리', at: Date.now(), todo: { d: k, left: { pill: 1, walk: 1 } } } };
          if (nm === 'baby') o.baby = { k1: { name: '(예시) 하늘', at: Date.now(), hb: [{ d: k, k: 'vax', t: '(예시) 병원 일정' }] } };
          localStorage.setItem('ds.cross.v1', JSON.stringify(o)); if (nm === 'ledger') window.DS_LEDGER_DUE = function () { return [{ t: '(예시) 통신비', sub: '고정비', attrs: 'data-calday="' + k + '"' }]; }; DS_SURFACE.paint(); }""", nm); pg.wait_for_timeout(400)
        r = pg.evaluate("() => { var c = document.querySelector('#ds-sf-top .due'); if (!c) return null; var q = c.getBoundingClientRect(); return { t: c.textContent, first: document.getElementById('view').firstElementChild.id, inx: q.left >= 0 && q.right <= innerWidth + 1, why: !!c.querySelector('.why') }; }")
        ok(S, nm + ' · 챙길 일이 있으면 맨 위 큰 카드 + 이유 딱지', bool(r) and r['first'] == 'ds-sf-top' and r['inx'] and r['why'] and '예시' in r['t'], str(r)[:200])
        # 챙길 일이 없고 살펴볼 내용이 있으면 그 카드
        pg.evaluate("""(nm) => { var o = JSON.parse(localStorage.getItem('ds.cross.v1') || '{}'); delete o[nm]; localStorage.setItem('ds.cross.v1', JSON.stringify(o)); window.DS_LEDGER_DUE = function () { return []; };
          window.__sg = [{ id: 's1', svc: nm, title: '(예시) 평소와 다른 흐름이 보입니다', body: '최근 30일 기록입니다.', href: location.pathname, read_at: null }]; DS_SURFACE.paint(); }""", nm); pg.wait_for_timeout(400)
        ok(S, nm + ' · 살펴볼 내용 카드(판단 아님 안내 · 확인했습니다)', pg.evaluate("() => { var c = document.querySelector('#ds-sf-top .sig'); return !!c && /진단 · 판단이 아닙니다/.test(c.textContent) && !!c.querySelector('[data-sf=sigok]'); }"))
        tabsel = "() => [].filter.call(document.querySelectorAll('#tabs [data-tab], #ds-tabs [role=tab]'), function (b) { return b.offsetParent !== null && !b.disabled; })[1]"
        if pg.evaluate(tabsel + " ? true : false".replace('() =>', '') if False else "() => !!(" + tabsel[6:] + ")"):
            pg.evaluate("() => (" + tabsel[6:] + ").click()"); pg.wait_for_timeout(1000)
            ok(S, nm + ' · 기록 탭 맨 위에는 한 줄만', pg.evaluate("() => { var t = document.querySelector('#ds-sf-top'); return !!t && !!t.querySelector('.slim') && !t.querySelector('.due,.sig') && !document.querySelector('#ds-sf-bot'); }"), pg.evaluate("() => (document.querySelector('#ds-sf-top') || {}).outerHTML || 'none'")[:160])
            pg.evaluate("() => { var b = document.querySelector('#tabs [data-tab=dash], #ds-tabs [role=tab][data-t=dash]'); if (b) b.click(); }"); pg.wait_for_timeout(1000)
            if nm == 'ledger':
                ok(S, 'ledger · 가족 홈에는 큰 카드 없이 아래 권함 · 전체 기능만', pg.evaluate("() => document.body.getAttribute('data-lview') === 'glance' && !document.querySelector('#ds-sf-top') && !!document.querySelector('#ds-sf-bot .ds-sf-more')"))
                pg.evaluate("() => { var b = document.querySelector('[data-godash]'); if (b) b.click(); }"); pg.wait_for_timeout(1000)
        pg.evaluate("() => { var b = document.querySelector('#ds-sf-top [data-sf=sigok]'); if (b) b.click(); }"); pg.wait_for_timeout(400)
        ok(S, nm + ' · 「확인했습니다」 → 그 카드 내려감', pg.evaluate("() => !document.querySelector('#ds-sf-top .sig')"))
        # 안 열어 본 기능 권함(하루 뒤부터) · 나중에
        pg.evaluate("() => { var o = JSON.parse(localStorage.getItem('ds.surface.v1') || '{}'); o.t0 = Date.now() - 3 * 864e5; o.day = {}; localStorage.setItem('ds.surface.v1', JSON.stringify(o)); DS_SURFACE.paint(); }"); pg.wait_for_timeout(400)
        # 덜어내기(2026-12-02): 권함 카드는 대시보드에 두지 않고 「전체 기능 보기」 창 맨 위 한 줄로
        ok(S, nm + ' · 대시보드에는 권함 카드가 없음(전체 기능 보기 한 줄만)', pg.evaluate("() => !document.querySelector('#ds-sf-bot .hint') && document.querySelectorAll('#ds-sf-bot .ds-sf-more').length === 1"))
        pg.evaluate("() => document.querySelector('#ds-sf-bot [data-sf=all]').click()"); pg.wait_for_timeout(400)
        r = pg.evaluate("() => { var c = document.querySelector('#ds-sf-all .pinbtn.rec'); if (!c) return null; var w = DS_SURFACE.wayOf(c.getAttribute('data-sf-rec')); return { id: c.getAttribute('data-sf-rec'), w: w && w.w, t: c.textContent, ov: document.documentElement.scrollWidth <= innerWidth + 1 }; }")
        ok(S, nm + ' · 전체 기능 창 맨 위에 안 연 기능 하나(늘 보이는 기능 · 닫은 기능은 권하지 않음)', bool(r) and r['w'] in ('after', 'stale', 'find') and '열어 보지 않은' in r['t'] and r['ov'], str(r))
        pg.evaluate("() => { var x = document.querySelector('#ds-sf-all [data-sf=x]'); x && x.click(); }"); pg.wait_for_timeout(300)
        # 전체 기능 보기: 열려 있는 기능이 모두 · 묶음 · 찾기 · 누르면 열림
        pg.evaluate("() => document.querySelector('#ds-sf-bot .ds-sf-more').click()"); pg.wait_for_timeout(400)
        r = pg.evaluate("() => { var a = document.getElementById('ds-sf-all'); if (!a) return null; var bs = a.querySelectorAll('[data-sf-open]'), ids = DS_SURFACE.ids(); var b = a.querySelector('.bx').getBoundingClientRect(); return { n: bs.length, ids: ids.length, g: a.querySelectorAll('.g').length, closed: [].some.call(bs, function (x) { var w = DS_SURFACE.wayOf(x.getAttribute('data-sf-open')); return !w || w.w === 'closed'; }), inx: b.left >= 0 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1, x: !!a.querySelector('[data-sf=x]') }; }")
        ok(S, nm + ' · 전체 기능: 열려 있는 기능 전부 · 묶음 3개 이상 · 닫은 기능 없음 · 닫기 단추', bool(r) and r['n'] == r['ids'] and r['n'] >= 20 and r['g'] >= 3 and not r['closed'] and r['inx'] and r['x'], str(r))
        if os.environ.get('QA_SHOT'): pg.screenshot(path=os.environ['QA_SHOT'] + nm + '-all.png')
        q = {'ledger': '고정', 'pet': '그루밍', 'baby': '접종'}[nm]
        pg.fill('#dsSfQ', q); pg.wait_for_timeout(250)
        r = pg.evaluate("(q) => { var v = [].filter.call(document.querySelectorAll('#ds-sf-all [data-sf-open]'), function (b) { return !b.hidden; }); return { n: v.length, all: v.every(function (b) { return b.getAttribute('data-sfq').indexOf(q) >= 0; }), g: [].filter.call(document.querySelectorAll('#ds-sf-all .g'), function (g) { return !g.hidden; }).length }; }", q)
        ok(S, nm + ' · 이름으로 찾기', r['n'] >= 1 and r['all'] and r['g'] >= 1, str(r))
        fid = pg.evaluate("() => { var b = [].filter.call(document.querySelectorAll('#ds-sf-all [data-sf-open]'), function (x) { return !x.hidden; })[0]; var id = b.getAttribute('data-sf-open'); b.click(); return id; }"); pg.wait_for_timeout(1500)
        ok(S, nm + ' · 누르면 창이 닫히고 그 기능을 엶 · 「열어 봄」으로 기억', pg.evaluate("(id) => !document.getElementById('ds-sf-all') && !!((DS_SURFACE.state().used || {})[DS_HELP_CTX.svc] || {})[id]", fid), str(fid))
        if nm == 'ledger':   # 길 — 전체 기능 「오늘」: 가계부 대시보드에서 눌러도 가족 홈으로(꺼 둔 새 틀 단추를 찾다 「찾지 못했습니다」가 뜨던 것, v3.54.93)
            pg.evaluate("() => { var x = document.querySelector('#sheet [data-close]'); if (x) x.click(); var b = document.querySelector('[data-godash]'); if (b) b.click(); }"); pg.wait_for_timeout(900)
            pg.evaluate("() => { window.__tl = []; new MutationObserver(function (l) { l.forEach(function (m) { [].forEach.call(m.addedNodes || [], function (x) { if (x.nodeType === 1) window.__tl.push(x.textContent || ''); }); }); }).observe(document.body, { childList: true }); DS_SURFACE.sheet ? DS_SURFACE.sheet() : document.querySelector('#ds-sf-bot .ds-sf-more').click(); }"); pg.wait_for_timeout(400)
            v0 = pg.evaluate("() => document.body.getAttribute('data-lview')")
            pg.evaluate("() => document.querySelector('#ds-sf-all [data-sf-open=glance]').click()"); pg.wait_for_timeout(1500)
            r = pg.evaluate("() => ({ v: document.body.getAttribute('data-lview'), miss: (window.__tl || []).some(function (t) { return t.indexOf('찾지 못했습니다') >= 0; }) })")
            ok(S, 'ledger · 전체 기능 「오늘」 → 가계부 대시보드에서도 가족 홈으로(못 찾음 안내 없음)', v0 != 'glance' and r['v'] == 'glance' and not r['miss'], str(v0) + ' ' + str(r))
            # 언어 저장 함수가 서버에 없으면(PGRST202) 화면을 열 때마다 다시 부르지 않음
            n = pg.evaluate("""() => new Promise(function (res) { var n = 0, real = window.__dsGateSb; localStorage.removeItem('ds-lang-nofn'); Object.keys(localStorage).forEach(function (k) { if (k.indexOf('ds-lang-synced:') === 0) localStorage.removeItem(k); });
              window.__dsGateSb = { auth: { getSession: function () { return Promise.resolve({ data: { session: { user: { id: 'u-lang', user_metadata: { lang: window.DS_LANG || 'kr' } } } } }); }, updateUser: function () { return Promise.resolve({}); } }, rpc: function (f) { if (f === 'ds_set_lang') n++; return Promise.resolve({ data: null, error: { code: 'PGRST202' }, status: 404 }); } };
              var i = 0; (function again() { if (i++ >= 3) { window.__dsGateSb = real; return res(n); } window.DS_LANG_READY = 0; var s = document.createElement('script'); s.src = '/datasmith-lang.js?t=' + i; s.onload = function () { setTimeout(again, 350); }; s.onerror = function () { res(-1); }; document.head.appendChild(s); })(); })""")
            ok(S, 'ledger · 언어 저장 함수가 서버에 없을 때 한 번만 부르고 다시 부르지 않음', n == 1, str(n))
        for w in (320, 1280):
            pg.set_viewport_size({'width': w, 'height': 800}); pg.wait_for_timeout(250)
            ok(S, nm + ' · 폭 %d 넘침 없음' % w, pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
        pg.set_viewport_size({'width': 390, 'height': 844})


def pinpet(pg):
    """반려동물 화면의 칸에 댓글 남기기(2026-11-29 대표 「반려동물 · 영유아 화면까지」): 전체 기능 보기 → 화면에 댓글 남기기 → 칸 → 말풍선 창 → 칸에 딱지"""
    S = 'pinpet'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { try { startSession({ id: 'u-demo', email: 'demo@example.com' }); } catch (e) {} }"); pg.wait_for_timeout(3200)
    pg.evaluate("() => { document.querySelectorAll('#ds-cp').forEach(function (x) { x.remove(); }); DS_SURFACE.pinCan(); DS_SURFACE.paint(); }"); pg.wait_for_timeout(1200)
    if not pg.evaluate("() => !!document.querySelector('#ds-sf-bot .ds-sf-more')"):
        ok(S, '대시보드에 「전체 기능 보기」', False, pg.evaluate("() => (document.getElementById('view') || {}).textContent.slice(0, 120)")); return
    pg.evaluate("() => document.querySelector('#ds-sf-bot .ds-sf-more').click()"); pg.wait_for_timeout(400)
    ok(S, '전체 기능 창에 「화면에 댓글 남기기」', pg.evaluate("() => !!document.querySelector('#ds-sf-all [data-sf=pin]')"), str(pg.evaluate("() => DS_SURFACE.pinCan()")))
    pg.evaluate("() => document.querySelector('#ds-sf-all [data-sf=pin]').click()"); pg.wait_for_timeout(400)
    r = pg.evaluate("() => { var b = document.getElementById('ds-pin'); if (!b) return null; var q = b.getBoundingClientRect(); return { inx: q.left >= 0 && q.right <= innerWidth + 1, closed: !document.getElementById('ds-sf-all'), on: document.body.getAttribute('data-sfpin') === '1' }; }")
    ok(S, '고르기 안내 줄 · 창 닫힘', bool(r) and r['inx'] and r['closed'] and r['on'], str(r))
    lab = pg.evaluate("() => { var el = [].filter.call(document.querySelectorAll('#view [data-fold-label], #view .card, #view .sf-card'), function (x) { return x.offsetParent && x.getBoundingClientRect().height > 30 && (x.getAttribute('data-fold-label') || x.querySelector('h2, h3, .row > b, b')); })[0]; if (!el) return ''; el.scrollIntoView({ block: 'center' }); (el.firstElementChild || el).click(); return 'ok'; }")
    pg.wait_for_timeout(1200)
    ok(S, '칸을 누르면 말풍선 창', lab == 'ok' and pg.evaluate("() => !!document.querySelector('#cn-sh #cnIn') && !document.getElementById('ds-pin')"), str(lab))
    pg.fill('#cnIn', '(예시) 여기 확인 부탁드립니다'); pg.evaluate("() => document.querySelector('#cn-sh [data-cnsend]').click()"); pg.wait_for_timeout(1500)
    pg.evaluate("() => document.querySelector('#cn-sh [data-cnx]').click()"); pg.wait_for_timeout(1800)
    r = pg.evaluate("() => { var b = document.querySelector('#ds-pinlay .ds-pinb'); if (!b) return null; var q = b.getBoundingClientRect(); return { n: b.textContent, inx: q.left >= 0 && q.right <= innerWidth + 1, cn: /\\|pin:/.test(b.getAttribute('data-cn')) }; }")
    ok(S, '칸 모서리에 댓글 수 딱지', bool(r) and r['n'] == '1' and r['inx'] and r['cn'], str(r))
    pg.evaluate("() => document.querySelector('#ds-pinlay .ds-pinb').click()"); pg.wait_for_timeout(900)
    ok(S, '딱지를 누르면 그 말풍선 창', pg.evaluate("() => /확인 부탁/.test((document.getElementById('cn-sh') || {}).textContent || '')"))


def flow_home(pg):
    """지금 위치 한 줄 · 「대시보드」 = 가족 홈(2026-11-29 대표 「어떻게 하면 이 화면이고 저 화면인지 · 어떻게 돌아가는지」)"""
    S = 'flow_home'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    q = "() => ({ w: [].map.call(document.querySelectorAll('.fam-where'), function (x) { return (x.id ? 'fx' : 'flow') + (x.hidden ? '-' : '+') + ':' + x.textContent; }).join('|'), tab: (document.querySelector('#tabs button.on') || {}).getAttribute ? document.querySelector('#tabs button.on').getAttribute('data-tab') : '', back: !!document.querySelector('.fam-where [data-fam-home]') })"
    r = pg.evaluate(q)
    ok(S, '가계부 대시보드: 「‹ ○○ 홈 · 가계부」 + 돌아가기 단추', r['back'] and '홈' in r['w'] and '가계부' in r['w'], str(r))
    pg.evaluate("() => document.querySelector('#tabs [data-tab=manage]').click()"); pg.wait_for_timeout(700)
    r = pg.evaluate(q); ok(S, '기록 탭: 「‹ ○○ 홈 · 기록」', r['back'] and '기록' in r['w'] and r['tab'] == 'manage', str(r))
    pg.evaluate("() => document.querySelector('.fam-where [data-fam-home]').click()"); pg.wait_for_timeout(900)
    r = pg.evaluate(q); ok(S, '‹ 를 누르면 가족 홈 · 「대시보드」 켜짐 · 돌아가기 단추 없음', not r['back'] and '홈' in r['w'] and r['tab'] == 'dash' and pg.evaluate("() => document.getElementById('view').getAttribute('data-ldv') === 'glance'"), str(r))
    pg.evaluate("() => { var w = document.getElementById('fam-sh'); if (w) w.remove(); }")   # 돌볼 가족이 없으면 저절로 뜨는 추가 창 — 창이 열린 동안에는 한 줄을 숨기는 것이 맞음
    pg.evaluate("() => window.scrollTo(0, 900)"); pg.wait_for_timeout(1100)
    pg.evaluate("() => { var w = document.getElementById('fam-sh'); if (w) w.remove(); window.scrollBy(0, 1); }"); pg.wait_for_timeout(900)   # 기기가 바쁠 때 늦게 뜬 추가 창도 닫음
    r = pg.evaluate("() => { var f = document.getElementById('fam-where-fx'), h = document.querySelector('header.top'); if (!f || f.hidden) { var src = document.querySelector('.fam-where[data-fam-where]'); return { ok: document.documentElement.scrollHeight - innerHeight < 300 || (!!src && src.getBoundingClientRect().bottom >= h.getBoundingClientRect().bottom), short: 1 }; }   /* 한 화면에 들어와 그 줄이 머리줄 아래로 넘어가지 않는 화면(2026-12-02 한 화면 대시보드)은 떠 있는 줄이 필요 없음 */ var a = f.getBoundingClientRect(), b = h.getBoundingClientRect(); return { ok: Math.abs(a.top - b.bottom) < 3 && a.right <= innerWidth + 1 && /홈/.test(f.textContent) }; }")
    ok(S, '아래로 내리면 머리줄 바로 아래에 같은 한 줄이 남음', r['ok'], str(r))
    pg.evaluate("() => document.querySelector('#tabs [data-tab=dash]').click()"); pg.wait_for_timeout(900)
    ok(S, '가족 홈에서 「대시보드」 → 맨 위로(다른 화면으로 가지 않음)', pg.evaluate("() => document.getElementById('view').getAttribute('data-ldv') === 'glance' && window.scrollY < 40"))
    pg.evaluate("() => { var b = document.querySelector('.gl-stats [data-godash]'); b && b.click(); }"); pg.wait_for_timeout(800)
    r = pg.evaluate(q); ok(S, '「가계부」 칸 한 번 → 가계부 대시보드(돌아가기 단추 있음 · 2026-11-29 한 번에)', r['back'] and '가계부' in r['w'] and pg.evaluate("() => document.getElementById('view').getAttribute('data-ldv') !== 'glance'"), str(r))
    pg.evaluate("() => document.querySelector('#tabs [data-tab=dash]').click()"); pg.wait_for_timeout(800)
    ok(S, '가계부 대시보드에서 「대시보드」 → 가족 홈', pg.evaluate("() => document.getElementById('view').getAttribute('data-ldv') === 'glance'"))
    ok(S, '가로 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))


def newvis(pg):
    """새 기록을 저장하기 전에 볼 사람 고르기(2026-11-29, sql/1277): 가족 기록 창에 「이 기록을 볼 수 있는 사람」 → 켜고 한 명 고름 → 저장이 한 번에(biz_entry_add_vis) / 끄면 예전처럼"""
    S = 'newvis'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { localStorage.setItem('qa.famled', 'own'); localStorage.setItem('qa.newvis', '1'); }")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-sp=fam]'); b && b.click(); }"); pg.wait_for_timeout(1800)
    pg.evaluate("() => { var b = document.querySelector('[data-godash]'); b && b.click(); }"); pg.wait_for_timeout(1500)
    pg.evaluate("() => { var b = document.querySelector('[data-famrec=expense]'); b && b.click(); }"); pg.wait_for_timeout(800)
    ok(S, '기록 창에 「고른 사람만 보기」(처음엔 꺼짐 · 사람 줄 없음)', pg.evaluate("() => { var b = document.querySelector('#nvBox [data-nvk=\"*\"]'); return !!b && b.getAttribute('aria-checked') === 'false' && document.querySelectorAll('#nvBox [data-nvk]').length === 1; }"))
    pg.evaluate("() => { var i = document.getElementById('fAmt'); i.value = '12,000'; i.dispatchEvent(new Event('input', { bubbles: true })); }")
    pg.evaluate("() => document.querySelector('#nvBox [data-nvk=\"*\"]').click()"); pg.wait_for_timeout(250)
    r = pg.evaluate("() => ({ n: document.querySelectorAll('#nvBox [data-nvk]').length, amt: document.getElementById('fAmt').value, tx: document.getElementById('nvBox').textContent })")
    ok(S, '켜면 구성원 줄이 펼쳐지고 적던 금액은 그대로', r['n'] == 2 and r['amt'].replace(',', '') == '12000' and '동생' in r['tx'], str(r)[:260])
    pg.evaluate("() => document.querySelector('#nvBox [data-nvk=u-fam]').click()"); pg.wait_for_timeout(250)
    pg.screenshot(path='/tmp/newvis-1.png')
    ok(S, '가로 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
    pg.evaluate("() => document.querySelector('#sheet [data-famsave]').click()"); pg.wait_for_timeout(1500)
    r = pg.evaluate("() => ({ nv: (window.__NV || [])[0] || null, open: !document.getElementById('sheetWrap').hidden })")
    ok(S, '저장: 넣기와 볼 사람이 한 번에(고른 1명) · 창 닫힘', bool(r['nv']) and r['nv'].get('p_users') == ['u-fam'] and r['nv'].get('p_amount') == 12000 and not r['open'], str(r)[:300])
    pg.evaluate("() => { var b = document.querySelector('[data-famrec=expense]'); b && b.click(); }"); pg.wait_for_timeout(800)
    pg.evaluate("() => { var i = document.getElementById('fAmt'); i.value = '3,000'; i.dispatchEvent(new Event('input', { bubbles: true })); }")
    pg.evaluate("() => document.querySelector('#sheet [data-famsave]').click()"); pg.wait_for_timeout(1500)
    ok(S, '켜지 않으면 예전처럼 저장(새 함수 안 부름)', pg.evaluate("() => (window.__NV || []).length === 1"))
    pg.evaluate("() => { localStorage.removeItem('qa.famled'); localStorage.removeItem('qa.newvis'); }")


def famwhosh(pg):
    """가족 프로필 목록을 구성원에게도(2026-11-29, sql/1277): 만든 사람이 올린 목록 → 참여한 쪽에서 같은 이름의 내 기기 프로필만 그 가족에 보임(없는 아이는 안 보임)"""
    S = 'famwhosh'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { localStorage.setItem('qa.famled', 'nov'); localStorage.setItem('qa.famwhosh', '1'); localStorage.setItem('ds.cross.v1', JSON.stringify({ pet: { p1: { name: '(예시) 콩이', at: Date.now(), days: {} }, p2: { name: '(예시) 보리', at: Date.now(), days: {} } } })); }")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(5000); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-sp=fam]'); b && b.click(); }"); pg.wait_for_timeout(2200)
    r = pg.evaluate("() => { var L = ((JSON.parse(localStorage.getItem('ds.salim.sp') || 'null') || {}).list || []).filter(function (x) { return x.kind === 'fam'; }); var M = window.DS_FAMILY && DS_FAMILY.members ? DS_FAMILY.members().filter(function (m) { return m.svc === 'pet'; }).map(function (m) { return m.key + '=' + m.name; }) : []; return { who: L.map(function (x) { return x.who || null; }), pets: M } }")
    ok(S, '참여한 쪽: 만든 사람이 고른 목록에서 내 기기에 있는 아이만(이름으로 맞춤)', len(r['who']) >= 1 and isinstance(r['who'][0], list) and len(r['who'][0]) == 1 and any(p.startswith(r['who'][0][0] + '=') and '콩이' in p for p in r['pets']), str(r)[:300])
    fam_open(pg)
    t = pg.evaluate("() => document.body.innerText")
    ok(S, '참여한 쪽: 만든 사람의 표시 이름 · 그 가족에 넣어 둔 사람도 같은 칸에 보임', '(예시) 만든이' in t and '(예시) 할머니' in t, t[:200].replace('\n', ' '))
    ok(S, '받아 오지 못한 아이는 이름을 보이지 않음', '없는 아이' not in t)
    pg.evaluate("() => { localStorage.removeItem('qa.famled'); localStorage.removeItem('qa.famwhosh'); }")


def toastui(pg):
    """알림 글 다듬기(2026-11-29): 성공 글 앞 초록 체크 · 「되돌리기」는 오른쪽 한 줄 · 하단바 위 / 저장 실패 안내는 한 번 끊긴 것으로는 안 뜨고 두 번 이어질 때만 · 영어 원문 없음"""
    S = '알림 글'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); S.route = 'today'; render(); lastSavedId = 'x1'; toastUndo('기록했습니다 · (예시) 모노프로틴 올브리드 토끼 사료 20g'); }"); pg.wait_for_timeout(700)
    r = pg.evaluate("() => { var t = document.getElementById('toast'), b = t.querySelector('.tu'), m = t.querySelector('.tm'), tr = t.getBoundingClientRect(), br = b.getBoundingClientRect(), mr = m.getBoundingClientRect(), nav = document.querySelector('.mobile-bar, #ds-tabs, nav.tabbar'); var nr = nav ? nav.getBoundingClientRect() : { top: innerHeight }; return { tk: t.getAttribute('data-ds-tk'), side: br.left >= mr.right - 1 && Math.abs((br.top + br.bottom) / 2 - (tr.top + tr.bottom) / 2) < 6, inside: tr.left >= 0 && tr.right <= innerWidth, above: tr.bottom <= nr.top + 2, h: Math.round(tr.height), before: getComputedStyle(t, '::before').width } }")
    ok(S, '성공 글: 체크 표시 · 되돌리기는 글 오른쪽 가운데 · 화면 안', r['tk'] == 'ok' and r['side'] and r['inside'] and r['before'] == '18px', str(r))
    pg.screenshot(path='/tmp/toastui-1.png')
    pg.evaluate("() => { toast('저장하지 못했습니다'); }"); pg.wait_for_timeout(500)
    ok(S, '실패 글: 느낌표 표시', pg.evaluate("() => document.getElementById('toast').getAttribute('data-ds-tk') === 'bad'"))
    pg.evaluate("() => { syncFailBanner('Load failed'); }"); pg.wait_for_timeout(300)
    ok(S, '한 번 끊긴 것으로는 저장 실패 안내가 뜨지 않음', pg.evaluate("() => !document.querySelector('#syncFail.on')"))
    pg.evaluate("() => { _syncFailAt = Date.now() - 9000; syncFailBanner('Load failed'); }"); pg.wait_for_timeout(500)
    r = pg.evaluate("() => { var e = document.querySelector('#syncFail.on'); if (!e) return {}; var r = e.getBoundingClientRect(), bs = [].map.call(e.querySelectorAll('.sf-btn'), function (b) { var q = b.getBoundingClientRect(); return [Math.round(q.top), Math.round(q.width)]; }); return { tx: e.textContent, inside: r.left >= 0 && r.right <= innerWidth, mid: Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 2, bs: bs } }")
    ok(S, '두 번 이어지면 안내: 가운데 · 화면 안 · 단추 두 개 나란히 같은 폭 · 영어 원문 없음', bool(r) and r['inside'] and r['mid'] and len(r['bs']) == 2 and r['bs'][0] == r['bs'][1] and 'Load failed' not in r['tx'], str(r)[:300])
    pg.screenshot(path='/tmp/toastui-2.png')
    pg.evaluate("() => document.querySelector('[data-act=sync-fail-x]').click()"); pg.wait_for_timeout(300)
    ok(S, '닫기 한 번에 사라짐', pg.evaluate("() => !document.querySelector('#syncFail.on')"))
    pg.set_viewport_size({'width': 320, 'height': 640}); pg.evaluate("() => { lastSavedId = 'x1'; toastUndo('기록했습니다 · (예시) 모노프로틴 올브리드 토끼 사료 20g'); _syncFailN = 5; syncFailBanner('x'); }"); pg.wait_for_timeout(500)
    ok(S, '폭 320: 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth && [].every.call(document.querySelectorAll('#toast, #syncFail'), function (e) { var r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })"))
    pg.screenshot(path='/tmp/toastui-3.png'); pg.set_viewport_size({'width': 390, 'height': 844})
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var t = document.getElementById('toast'); t.textContent = '저장했습니다'; t.classList.add('on'); }"); pg.wait_for_timeout(600)
    ok(S, '가계부 알림 글에도 체크 표시', pg.evaluate("() => document.getElementById('toast').getAttribute('data-ds-tk') === 'ok' && getComputedStyle(document.getElementById('toast'), '::before').width === '18px'"))
    pg.screenshot(path='/tmp/toastui-4.png')


def calmulti(pg):
    """일정 하나를 여러 공간에(2026-11-29): 일정 추가에서 공간을 두 곳 고름 → 저장 → 일정 창에 두 곳 켜짐 → 하나 빼기 · 마지막 하나는 못 뺌"""
    S = 'calmulti'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => localStorage.setItem('qa.famled', 'own')")
    pg.goto('https://galog.kr/ledger/?go=cal', wait_until='commit'); pg.wait_for_timeout(5000); clean(pg)
    pg.evaluate("() => document.querySelector('[data-newcal]').click()"); pg.wait_for_timeout(700)
    n = pg.evaluate("() => document.querySelectorAll('#sheet [data-newcalsp]').length")
    ok(S, '일정 추가 창에 공간 칩이 둘 이상', n >= 2, str(n))
    pg.evaluate("() => { [].forEach.call(document.querySelectorAll('#sheet [data-newcalsp]'), function (b) { if (!b.classList.contains('on')) b.click(); }); }"); pg.wait_for_timeout(300)
    r = pg.evaluate("() => ({ on: document.querySelectorAll('#sheet [data-newcalsp].on').length, v: document.getElementById('fCalSp').value })")
    ok(S, '여러 곳을 함께 고를 수 있음', r['on'] == n and len(r['v'].split(',')) == n, str(r))
    pg.screenshot(path='/tmp/calmulti-1.png')
    pg.evaluate("() => { var i = document.getElementById('fTitle'); i.value = '(예시) 가족 모임'; i.dispatchEvent(new Event('input', { bubbles: true })); }")
    pg.evaluate("() => { var b = [].filter.call(document.querySelectorAll('#sheet button'), function (x) { return /^(추가|저장)$/.test(x.textContent.trim()); }).pop(); b && b.click(); }"); pg.wait_for_timeout(2200)
    pg.evaluate("() => { var b = [].filter.call(document.querySelectorAll('[data-viewcal],[data-calview],button'), function (x) { return /\\(예시\\) 가족 모임/.test(x.textContent) && !x.closest('#sheet'); })[0]; b && b.click(); }"); pg.wait_for_timeout(800)
    r = pg.evaluate("() => ({ open: !document.getElementById('sheetWrap').hidden, on: document.querySelectorAll('#sheet [data-calsp].on').length })")
    ok(S, '저장한 일정 창: 고른 공간이 모두 켜져 있음', r['open'] and r['on'] == n, str(r))
    pg.evaluate("() => document.querySelector('#sheet [data-calsp].on').click()"); pg.wait_for_timeout(1500)
    ok(S, '한 곳을 누르면 그 공간에서만 빠지고 창은 그대로', pg.evaluate("(n) => !document.getElementById('sheetWrap').hidden && document.querySelectorAll('#sheet [data-calsp].on').length === n - 1", n))
    for _ in range(n):
        pg.evaluate("() => { var b = document.querySelector('#sheet [data-calsp].on'); b && b.click(); }"); pg.wait_for_timeout(1300)
    ok(S, '마지막 한 곳은 빠지지 않음', pg.evaluate("() => document.querySelectorAll('#sheet [data-calsp].on').length === 1"))
    ok(S, '가로 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
    pg.evaluate("() => localStorage.removeItem('qa.famled')")


def walk_go(pg):
    """띠 「돌아가기」(2026-11-29): /pet/?walk=go → 진행 중인 산책 화면이 바로 열리고 산책은 끝나지 않음"""
    S = 'walk_go'
    sd = dict(PET_SEED); sd['walkActive'] = {"start": "2026-11-29T10:00:00.000Z"}
    pg.add_init_script('try { localStorage.setItem("pet.v1.u-demo", ' + json.dumps(json.dumps(sd, ensure_ascii=False)) + '.replace("2026-11-29T10:00:00.000Z", new Date(Date.now() - 120000).toISOString())); } catch (e) {}')
    pg.goto('https://galog.kr/pet/?walk=go', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); }"); pg.wait_for_timeout(1800)
    r = pg.evaluate("() => ({ route: S.route, stop: !!document.querySelector('[data-act=\"walk-stop\"]'), on: !!(S.walkActive && S.walkActive.start), q: location.search })")
    ok(S, '산책 화면이 바로 열림(종료 단추 보임)', r['route'] == 'activity' and r['stop'], str(r))
    ok(S, '산책은 끝나지 않음 · 주소의 표시는 지움', r['on'] and r['q'] == '', str(r))


def appfix(pg):
    """안드로이드 앱 안에서만(2026-11-29): 보내기는 앱의 보내기 기능으로 · 파일 내려받기 · 인쇄는 안내 한 줄 · 뒤로 단추 / 브라우저에서는 아무것도 안 함"""
    S = 'appfix'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    ok(S, '브라우저에서는 손대지 않음', pg.evaluate("() => !document.getElementById('ds-appfix-t') && String(window.print).indexOf('native code') >= 0"))
    pg.add_init_script("try { Object.defineProperty(navigator, 'userAgent', { get: function () { return 'Mozilla/5.0 (Linux; Android 15) GalogApp/1'; } }); try { delete Navigator.prototype.share; delete Navigator.prototype.canShare; } catch (e) {} window.__sh = []; window.__bk = null; window.Capacitor = { isNativePlatform: function () { return true; }, Plugins: { Share: { share: function (o) { window.__sh.push(o); return Promise.resolve(); } }, App: { addListener: function (n, f) { if (n === 'backButton') window.__bk = f; }, minimizeApp: function () { window.__min = 1; } } } }; } catch (e) {}")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(5000); clean(pg)
    r = pg.evaluate("async () => { await navigator.share({ title: '가', text: '나', url: 'https://galog.kr/kr/login.html?fam=x' }); var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['x'])); a.download = 'a.json'; a.click(); var t1 = (document.getElementById('ds-appfix-t') || {}).textContent || ''; window.print(); var t2 = (document.getElementById('ds-appfix-t') || {}).textContent || ''; window.__bk({ canGoBack: false }); var el = document.getElementById('ds-appfix-t').getBoundingClientRect(); return { sh: window.__sh.length, url: (window.__sh[0] || {}).url, t1: t1, t2: t2, min: window.__min, inside: el.left >= 0 && el.right <= innerWidth && el.bottom <= innerHeight }; }")
    ok(S, '보내기 → 앱의 보내기 기능', r['sh'] == 1 and 'fam=x' in (r['url'] or ''), str(r))
    ok(S, '파일 내려받기 → 안내 한 줄(화면 안)', '내려받기' in r['t1'] and r['inside'], str(r))
    ok(S, '인쇄 → 안내 한 줄', '인쇄' in r['t2'], str(r))
    ok(S, '뒤로 단추: 돌아갈 화면이 없으면 앱을 내려 둠', r['min'] == 1, str(r))


def app_and(pg):
    """안드로이드 앱인 척 주요 화면 훑기(2026-11-29 대표 「구글 앱 버전 전수조사」): 가계부 · 반려동물 · 태아 영유아 · 내 계정 · 로그인을 열어 스크립트 오류 · 가로 넘침 · 말로 기록 단추를 봄"""
    S = 'app_and'
    pg.add_init_script("try { Object.defineProperty(navigator, 'userAgent', { get: function () { return 'Mozilla/5.0 (Linux; Android 15; SM-S938N) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36 GalogApp/1'; } }); try { delete Navigator.prototype.share; delete Navigator.prototype.canShare; } catch (e) {} var np = function () { return Promise.resolve({}); }; var PL = function () { return new Proxy({}, { get: function (t, k) { if (k === 'addListener') return function () { return Promise.resolve({ remove: function () {} }); }; if (k === 'then') return undefined; return np; } }); }; window.Capacitor = { isNativePlatform: function () { return true; }, getPlatform: function () { return 'android'; }, Plugins: { Share: PL(), App: PL(), Browser: PL(), GalogSpeech: PL(), GalogWidget: PL(), PushNotifications: PL(), LocalNotifications: PL(), Haptics: PL(), StatusBar: PL(), SplashScreen: PL(), Preferences: PL(), Camera: PL() } }; } catch (e) {}")
    for path, pre in [('/ledger/', None), ('/pet/', "() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); }"), ('/baby/', None), ('/account.html', None), ('/login.html', None)]:
        pg.goto('https://galog.kr' + path, wait_until='commit'); pg.wait_for_timeout(4500)
        if pre:
            pg.evaluate(pre); pg.wait_for_timeout(2500)
        clean(pg)
        r = pg.evaluate("() => ({ over: document.documentElement.scrollWidth - innerWidth, txt: (document.body.innerText || '').length, mic: !!document.querySelector('[data-qa-mic], .qa-mic, [aria-label*=\"말로\"], [data-voice]') })")
        ok(S, path + ' 열림 · 가로 넘침 없음', r['txt'] > 40 and r['over'] <= 0, str(r))
        if path in ('/ledger/', '/pet/'):
            ok(S, path + ' 말로 기록 단추 보임(앱 음성 기능이 있을 때)', r['mic'], str(r))


def walk_still(pg):
    """한자리에 1분쯤 머물면 「산책을 마치셨습니까?」(2026-11-29): 계속하기 → 다시 움직였다 멈출 때까지 안 물음 / 산책 종료 → 종료. 저절로 끝내지 않음"""
    S = 'walk_still'
    pg.on('dialog', lambda d: d.accept())
    sd = dict(PET_SEED); sd['walkActive'] = {"start": "2026-11-29T10:00:00.000Z", "gps": True}
    pg.add_init_script('try { localStorage.setItem("ds.walkgps.pref", "on"); localStorage.setItem("pet.v1.u-demo", ' + json.dumps(json.dumps(sd, ensure_ascii=False)) + '.replace("2026-11-29T10:00:00.000Z", new Date(Date.now() - 180000).toISOString())); } catch (e) {}'
                       + ' window.__geo = { lat: 37.5, lng: 127.0 }; try { var G = { watchPosition: function (ok) { return setInterval(function () { ok({ coords: { latitude: window.__geo.lat, longitude: window.__geo.lng, accuracy: 10 }, timestamp: Date.now() }); }, 500); }, clearWatch: function (i) { clearInterval(i); }, getCurrentPosition: function (ok) { ok({ coords: { latitude: window.__geo.lat, longitude: window.__geo.lng, accuracy: 10 }, timestamp: Date.now() }); } }; Object.defineProperty(navigator, "geolocation", { value: G, configurable: true }); } catch (e) {}')
    pg.goto('https://galog.kr/pet/?walk=go', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); }"); pg.wait_for_timeout(3000)
    ok(S, '처음에는 묻지 않음(머문 지 1분 전)', pg.evaluate("() => !document.getElementById('walkStill') && !!S.walkActive"))
    pg.evaluate("() => WalkGps._still(61000)"); pg.wait_for_timeout(300)
    r = pg.evaluate("() => { var e = document.getElementById('walkStill'); if (!e) return null; var b = e.getBoundingClientRect(); return { t: e.innerText, go: !!e.querySelector('[data-wstill=\"go\"]'), end: !!e.querySelector('[data-wstill=\"end\"]'), in: b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, on: !!S.walkActive }; }")
    ok(S, '1분쯤 머물면 「산책을 마치셨습니까?」 · 계속하기 · 산책 종료 · 화면 안 · 저절로 끝내지 않음', bool(r) and '산책을 마치셨습니까' in r['t'] and r['go'] and r['end'] and r['in'] and r['on'], str(r))
    pg.click('[data-wstill="go"]'); pg.wait_for_timeout(300)
    pg.evaluate("() => WalkGps._still(61000)"); pg.wait_for_timeout(300)
    ok(S, '「계속하기」 → 닫히고 산책 이어짐 · 같은 자리에서는 바로 다시 묻지 않음', pg.evaluate("() => !document.getElementById('walkStill') && !!S.walkActive"))
    pg.evaluate("() => { window.__geo.lat += 0.0005; }"); pg.wait_for_timeout(1500)
    pg.evaluate("() => WalkGps._still(61000)"); pg.wait_for_timeout(300)
    ok(S, '움직였다가 다시 1분쯤 머물면 다시 물음', pg.evaluate("() => !!document.getElementById('walkStill')"))
    pg.click('[data-wstill="end"]'); pg.wait_for_timeout(2500)
    ok(S, '「산책 종료」 → 산책이 끝남', pg.evaluate("() => !S.walkActive && !document.getElementById('walkStill')"), str(pg.evaluate("() => JSON.stringify(S.walkActive)")))


def pet_back(pg):
    """지운 뒤 되살린 프로필(2026-11-29 리즈): ① 가족에 넣어 둔 옛 번호가 되살린 새 번호로 이어짐(한 번 저장) ② 옛 삭제 표시가 그 뒤에 되살린 프로필을 다시 지우지 않음"""
    S = 'pet-되살림'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("""() => { var T = Date.now() - 60000; localStorage.setItem('qa.famled', 'own');
      localStorage.setItem('pet.v1.u-demo', JSON.stringify({ pets: [{ id: 'pa', name: '(예시) 보리', species: 'dog', _u: 5 }, { id: 'pnew', name: '(예시) 콩이', species: 'dog', _u: T + 5000 }], activePetId: 'pa', store: { pa: {}, pnew: {} }, tomb: { 'pets:p1': T } }));
      localStorage.setItem('ds.cross.v1', JSON.stringify({ pet: { pa: { name: '(예시) 보리', at: Date.now(), days: {} }, pnew: { name: '(예시) 콩이', at: Date.now(), days: {} } } })); }""")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(5000); clean(pg)
    fid = pg.evaluate("() => { var L = ((JSON.parse(localStorage.getItem('ds.salim.sp') || 'null') || {}).list || []).filter(function (x) { return x.kind === 'fam'; }); return L[0] ? L[0].id : '' }")
    if not fid:
        ok(S, '시험용 가족 공간', False, ''); return
    pg.evaluate("(fid) => { var m = { zz: ['pet:pa'] }; m[fid] = ['pet:p1']; localStorage.setItem('qa.ent', JSON.stringify({ 'prefs/ledger-famwho': { map: m } })); }", fid)
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(7000); clean(pg)
    r = pg.evaluate("(fid) => { var L = ((JSON.parse(localStorage.getItem('ds.salim.sp') || 'null') || {}).list || []).filter(function (x) { return x.id === fid; }); var e = (window.__ENT || {})['prefs/ledger-famwho']; return { who: L[0] && L[0].who, saved: e && e.value && e.value.map, ops: (window.__OPS || []).filter(function (o) { return o.id === 'ledger-famwho'; }).length } }", fid)
    ok(S, '가족 칸: 옛 번호(p1) 자리에 되살린 아이(pnew)가 보임', r['who'] == ['pet:pnew'], str(r)[:300])
    ok(S, '설정에 한 번 저장 · 다른 가족의 고르기는 그대로', bool(r['saved']) and r['saved'].get(fid) == ['pet:pnew'] and r['saved'].get('zz') == ['pet:pa'] and r['ops'] == 1, str(r)[:300])
    pg.evaluate("() => { localStorage.removeItem('qa.ent'); localStorage.removeItem('qa.famled'); }")
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    r = pg.evaluate("""() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); var T = Date.now() - 60000;
      S.tomb = S.tomb || {}; S.tomb['petk:(예시) 솜이|dog'] = T; S.tomb['petk:(예시) 밤이|dog'] = T;
      hhMerge({ pets: [{ id: 'pb1', name: '(예시) 솜이', species: 'dog', _u: T + 5000 }, { id: 'pb2', name: '(예시) 밤이', species: 'dog', _u: T - 5000 }], store: { pb1: { walks: [{ id: 'w1', _u: T + 5000, min: 10 }] }, pb2: {} }, tomb: {} }, null, {}, true);
      return { back: S.pets.some(function (p) { return p.id === 'pb1'; }), walks: ((S.store.pb1 || {}).walks || []).length, old: S.pets.some(function (p) { return p.id === 'pb2'; }), tomb: !!S.tomb['petk:(예시) 솜이|dog'] } }""")
    ok(S, '삭제 표시 뒤에 되살린 프로필은 기록과 함께 들어옴 · 삭제 표시는 걷힘', r['back'] and r['walks'] == 1 and not r['tomb'], str(r))
    ok(S, '삭제 표시보다 오래된 프로필은 그대로 안 들어옴(지운 것은 지운 채)', not r['old'], str(r))


def pet_pdo(pg):
    """홈 가족 칸 「수정」 창 → 반려동물 내 화면에서 숨기기 · 프로필 삭제(2026-11-29): /pet/?pet=번호&pdo=off|del"""
    S = 'pet-숨기기·삭제'
    pg.on('dialog', lambda d: d.accept())
    seed2 = dict(PET_SEED); p2 = {"id": "p2", "name": "(예시) 보리", "species": "dog"}; seed2['pets'] = [dict(PET_SEED['pet']), p2]; seed2['activePetId'] = 'p1'; seed2['store'] = {"p1": {}, "p2": {}}
    pg.add_init_script('try { if (!sessionStorage.getItem("qa.pdo")) { localStorage.setItem("pet.v1.u-demo", ' + json.dumps(json.dumps(seed2, ensure_ascii=False)) + '); } } catch (e) {}')
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    ids = pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); return (S.pets || []).map(function (p) { return p.id; }); }")
    if len(ids) < 2:
        ok(S, '시험용 반려동물 2마리', False, str(ids)); return
    from urllib.parse import quote
    PN = '&pn=' + quote('(예시) 보리')
    pg.goto('https://galog.kr/pet/?pet=' + ids[1] + '&pn=' + quote('(예시) 다른 이름') + '&pdo=del', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); }"); pg.wait_for_timeout(2600)
    ok(S, '이름이 다르면 삭제하지 않음(번호만 같은 다른 프로필 보호)', pg.evaluate("(id) => S.pets.some(function (p) { return p.id === id; })", ids[1]))
    pg.goto('https://galog.kr/pet/?pet=' + ids[1] + '&pdo=del', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); }"); pg.wait_for_timeout(2600)
    ok(S, '이름 없이 번호만 오면 삭제하지 않음', pg.evaluate("(id) => S.pets.some(function (p) { return p.id === id; })", ids[1]))
    r = pg.evaluate("() => { var n = S.pets.length; S.tomb = {}; hhMerge({ pets: [], tomb: { 'pets:p1': Date.now(), 'petk:x|dog': Date.now(), 'logs:zz1': Date.now() } }, null, {}); return { n: S.pets.length === n, t: Object.keys(S.tomb).join(',') }; }")
    ok(S, '다른 보호자의 프로필 삭제 표시는 받지 않음(기록 삭제 표시는 받음)', r['n'] and r['t'] == 'logs:zz1', str(r))
    pg.goto('https://galog.kr/pet/?pet=' + ids[1] + PN + '&pdo=off', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); }"); pg.wait_for_timeout(2600)
    ok(S, 'pdo=off: 그 프로필만 꺼짐 · 기록은 그대로', pg.evaluate("(id) => !!(S.petOff && S.petOff[id]) && S.pets.some(function (p) { return p.id === id; })", ids[1]), str(pg.evaluate("() => JSON.stringify(S.petOff || {})")))
    pg.evaluate("(id) => { delete S.petOff[id]; save(); }", ids[1])
    pg.goto('https://galog.kr/pet/?pet=' + ids[1] + PN + '&pdo=del', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); }"); pg.wait_for_timeout(2600)
    ok(S, 'pdo=del: 두 번 확인 뒤 그 프로필 삭제', pg.evaluate("(id) => !S.pets.some(function (p) { return p.id === id; }) && S.pets.length >= 1", ids[1]))


def pet_dups(pg):
    """돌봄 · 중복으로 보이는 기록(2026-11-29): 다른 보호자가 10분 안에 남긴 같은 종류 기록 → 창 → 하나만 남기기(두 번 · 내 기록부터 · 휴지통) / 시각이 먼 기록은 묻지 않음"""
    S = 'pet-중복'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); Object.keys(localStorage).filter(function (k) { return /^pet\\.dup/.test(k); }).forEach(function (k) { localStorage.removeItem(k); }); var n = Date.now(), iso = function (m) { return new Date(n - m * 60000).toISOString(); }; S.poops = [{ id: 'pp1', ts: iso(60) }, { id: 'pp2', ts: iso(56), _by: 'u-other' }, { id: 'pp3', ts: iso(300), _by: 'u-other' }]; S.route = 'home'; render(); }"); pg.wait_for_timeout(600)
    r = pg.evaluate("() => PetDups.pairs().map(function (p) { return p.key + '>' + p.b.id; }).join(',')")
    ok(S, '10분 안의 두 줄만 짝 · 빼는 쪽은 내 기록', r == 'poops:pp1|pp2>pp1', r)
    pg.wait_for_timeout(3600)
    r = pg.evaluate("() => ({ on: !!document.getElementById('pduBox') && document.getElementById('modal').classList.contains('on'), rows: document.querySelectorAll('[data-pdurow]').length, tx: (document.getElementById('pduBox') || {}).textContent || '' })")
    ok(S, '창이 저절로 한 번 뜸: 내 기록 · 다른 보호자 기록', r['on'] and r['rows'] == 1 and '내 기록' in r['tx'] and '다른 보호자 기록' in r['tx'], str(r)[:260])
    pg.screenshot(path='/tmp/petdups-1.png')
    ok(S, '가로 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
    pg.evaluate("() => document.querySelector('[data-pdu=one]').click()"); pg.wait_for_timeout(250)
    ok(S, '한 번 누르면 아직 그대로', pg.evaluate("() => S.poops.length === 3"))
    pg.evaluate("() => document.querySelector('[data-pdu=one]').click()"); pg.wait_for_timeout(900)
    ok(S, '두 번 누르면 하나만 남음 · 휴지통 1건 · 창 닫힘', pg.evaluate("() => S.poops.length === 2 && !S.poops.some(function (x) { return x.id === 'pp1'; }) && PetTrash.count() >= 1 && !document.getElementById('modal').classList.contains('on')"))
    pg.evaluate("() => { var n = Date.now(); S.poops.push({ id: 'pp4', ts: new Date(n - 57 * 60000).toISOString(), _by: 'u-third' }); render(); PetDups.open(); }"); pg.wait_for_timeout(500)
    pg.evaluate("() => document.querySelector('[data-pdu=keep]').click()"); pg.wait_for_timeout(500)
    ok(S, '그대로 두기: 기록은 그대로 · 다시 짝으로 잡지 않음', pg.evaluate("() => S.poops.length === 3 && PetDups.pairs().length === 0"))


def bbscope(pg):
    """태아 · 영유아 함께 쓰기에서 보여 줄 기록 고르기(2026-11-29, sql/1279): 설정 → 함께 쓰는 사람 아래 「보여 줄 기록 고르기」 → 기저귀를 끄면 scope.hide 로 보냄 · 방식(보기만/함께 기록)을 바꿔도 가린 것은 그대로"""
    S = 'bbscope'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { localStorage.setItem('qa.bbscope', '1'); localStorage.setItem('ds.early.v1', '1'); }")
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    if pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
        pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
    pg.evaluate("() => { var t = document.querySelector('#tabs [data-tab=\"set\"]'); t && t.click(); }"); pg.wait_for_timeout(900)
    pg.evaluate("() => { window.__T.ds_baby_state = [{ payload: { v: 1, kids: [], ev: [] } }]; }")
    pg.evaluate("() => { var b = document.querySelector('[data-syncon]'); if (b) { if (window.DS_TABTILES) DS_TABTILES.reveal(b); b.click(); } }"); pg.wait_for_timeout(700)
    pg.evaluate("() => { ['fC1','fC2','fC3'].forEach(function (i) { var c = document.getElementById(i); if (c) c.checked = true; }); var g = document.querySelector('[data-syncgo]'); g && g.click(); }"); pg.wait_for_timeout(2200)
    pg.evaluate("() => { var t = document.querySelector('#tabs [data-tab=\"set\"]'); t && t.click(); }"); pg.wait_for_timeout(1500)
    pg.evaluate("() => { var b = document.querySelector('[data-bbscopen]'); if (b && window.DS_TABTILES) DS_TABTILES.reveal(b); }"); pg.wait_for_timeout(400)
    ok(S, '함께 쓰는 사람 아래 「보여 줄 기록 고르기」', pg.evaluate("() => !!document.querySelector('[data-bbscopen=\"lk1\"]')"))
    pg.evaluate("() => document.querySelector('[data-bbscopen]').click()"); pg.wait_for_timeout(900)
    r = pg.evaluate("() => ({ n: document.querySelectorAll('[data-bbsc=\"t\"]').length, on: [].every.call(document.querySelectorAll('[data-bbsc=\"t\"]'), function (x) { return x.getAttribute('aria-checked') === 'true'; }) })")
    ok(S, '기록 종류 12칸 · 처음엔 모두 켜짐', r['n'] == 12 and r['on'], str(r))
    pg.evaluate("() => document.querySelector('[data-bbsc=\"t\"][data-key=\"diaper\"]').click()"); pg.wait_for_timeout(1200)
    r = pg.evaluate("() => (window.__BBCALL || []).slice(-1)[0] || {}")
    sc = r.get('p_scope') or {}
    ok(S, '기저귀를 끄면 가릴 종류로 보냄(방식은 그대로)', r.get('p_enabled') is True and sc.get('mode') == 'view' and sc.get('hide') == ['diaper'], str(r))
    ok(S, '다시 그려도 기저귀만 꺼져 있고 「1개 가림」', pg.evaluate("() => { var d = document.querySelector('[data-bbsc=\"t\"][data-key=\"diaper\"]'), o = document.querySelector('[data-bbscopen]'); return !!d && d.getAttribute('aria-checked') === 'false' && /1개 가림/.test(o.textContent); }"))
    pg.evaluate("() => { var o = document.querySelector('[data-bbscopen]'); o && o.scrollIntoView({ block: 'center' }); }"); pg.wait_for_timeout(2600)
    pg.screenshot(path='/tmp/bbscope-1.png', full_page=False)
    ok(S, '가로 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
    pg.evaluate("() => document.querySelector('[data-shmode=\"edit\"]').click()"); pg.wait_for_timeout(1200)
    r = pg.evaluate("() => (window.__BBCALL || []).slice(-1)[0] || {}")
    sc = r.get('p_scope') or {}
    ok(S, '「함께 기록」으로 바꿔도 가린 종류는 그대로', sc.get('mode') == 'edit' and sc.get('hide') == ['diaper'], str(r))
    pg.evaluate("() => { localStorage.removeItem('qa.bbscope'); localStorage.removeItem('ds.early.v1'); }")


def petpets(pg):
    """반려동물마다 가리기 · 건강 수첩 기록 한 번에(2026-11-29, sql/1278): 권한 창 「반려동물마다 · 보기」 → 한 아이를 끄고 저장 → 그 번호를 가리라고 보냄 / 「건강 수첩 기록」은 병원 · 접종 · 약을 함께 끔"""
    S = 'petpets'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { localStorage.setItem('qa.famled', 'own'); localStorage.setItem('qa.petpets', '1'); localStorage.setItem('ds.cross.v1', JSON.stringify({ pet: { p1: { name: '(예시) 콩이', at: Date.now(), days: {} }, p2: { name: '(예시) 보리', at: Date.now(), days: {} } } })); }")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-sp=fam]'); b && b.click(); }"); pg.wait_for_timeout(1800)
    pg.evaluate("() => { var b = document.querySelector('#tabs [data-tab=settings]'); b && b.click(); }"); pg.wait_for_timeout(1200)
    pg.evaluate("() => { var w = document.querySelector('#set-people [data-famwho], #view [data-famwho]'); if (w) { if (window.DS_TABTILES) DS_TABTILES.reveal(w); w.click(); } }"); pg.wait_for_timeout(700); pg.evaluate("() => { var b = document.querySelector('#sheet [data-famperm], #sheet [data-memperm]'); if (b) b.click(); }"); pg.wait_for_timeout(1200)
    r = pg.evaluate("() => ({ n: document.querySelectorAll('[data-fpk^=\"pp:\"]').length, h: !!document.querySelector('[data-fpk=\"petg:health\"]') })")
    ok(S, '권한 창에 아이 2칸 · 건강 수첩 기록 칸', r['n'] == 2 and r['h'], str(r))
    pg.evaluate("() => document.querySelector('[data-fpk=\"petg:health\"]').click()"); pg.wait_for_timeout(300)
    ok(S, '건강 수첩 기록을 끄면 병원 · 접종 · 약이 함께 꺼짐', pg.evaluate("() => ['visits','vax','meds'].every(function (k) { return document.querySelector('[data-fpk=\"pet:' + k + '\"]').getAttribute('aria-checked') === 'false'; }) && document.querySelector('[data-fpk=\"pet:walks\"]').getAttribute('aria-checked') === 'true'"))
    pg.evaluate("() => document.querySelector('[data-fpk=\"pp:p2\"]').click()"); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/petpets-1.png', full_page=False)
    ok(S, '가로 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
    pg.evaluate("() => document.querySelector('[data-fpermsave]').click()"); pg.wait_for_timeout(1200)
    r = pg.evaluate("() => ({ p: (window.__PPCALL || []).slice(-1)[0] || {}, k: (window.__PKCALL || []).slice(-1)[0] || {} })")
    ok(S, '저장: 끈 아이 번호를 보냄', r['p'].get('p_member') == 'u-fam' and r['p'].get('p_pets') == ['p2'], str(r['p']))
    ok(S, '저장: 병원 · 검진 · 접종 · 약을 가리라고 보냄', sorted(r['k'].get('p_hide') or []) == ['checkups', 'medLogs', 'meds', 'vax', 'visits'], str(r['k']))
    pg.evaluate("() => { var w = document.querySelector('#set-people [data-famwho], #view [data-famwho]'); if (w) { if (window.DS_TABTILES) DS_TABTILES.reveal(w); w.click(); } }"); pg.wait_for_timeout(700); pg.evaluate("() => { var b = document.querySelector('#sheet [data-famperm], #sheet [data-memperm]'); if (b) b.click(); }"); pg.wait_for_timeout(1200)
    ok(S, '다시 열면 그 아이만 꺼져 있음', pg.evaluate("() => document.querySelector('[data-fpk=\"pp:p2\"]').getAttribute('aria-checked') === 'false' && document.querySelector('[data-fpk=\"pp:p1\"]').getAttribute('aria-checked') === 'true'"))
    pg.evaluate("() => { localStorage.removeItem('qa.famled'); localStorage.removeItem('qa.petpets'); localStorage.removeItem('ds.cross.v1'); }")


def petkinds(pg):
    """반려동물 기록을 종류마다 가리기(2026-11-29, sql/1274): 권한 창 「반려동물 기록 · 보기」 14칸 → 산책을 끄고 저장 → walks · signs 를 가리라고 보냄 / 바꾸지 않으면 보내지 않음"""
    S = 'petkinds'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { localStorage.setItem('qa.famled', 'own'); localStorage.setItem('qa.petkinds', '1'); }")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-sp=fam]'); b && b.click(); }"); pg.wait_for_timeout(1800)
    pg.evaluate("() => { var b = document.querySelector('#tabs [data-tab=settings]'); b && b.click(); }"); pg.wait_for_timeout(1200)
    pg.evaluate("() => { var w = document.querySelector('#set-people [data-famwho], #view [data-famwho]'); if (w) { if (window.DS_TABTILES) DS_TABTILES.reveal(w); w.click(); } }"); pg.wait_for_timeout(700); pg.evaluate("() => { var b = document.querySelector('#sheet [data-famperm], #sheet [data-memperm]'); if (b) b.click(); }"); pg.wait_for_timeout(1200)
    r = pg.evaluate("() => ({ n: document.querySelectorAll('[data-fpk^=\"pet:\"]').length, on: [].every.call(document.querySelectorAll('[data-fpk^=\"pet:\"]'), function (x) { return x.getAttribute('aria-checked') === 'true'; }) })")
    ok(S, '권한 창에 반려동물 기록 14칸 · 처음엔 모두 켜짐', r['n'] == 14 and r['on'], str(r))
    pg.evaluate("() => document.querySelector('[data-fpermsave]').click()"); pg.wait_for_timeout(1200)
    ok(S, '바꾸지 않고 저장하면 종류 설정은 보내지 않음', pg.evaluate("() => !(window.__PKCALL || []).length"))
    pg.evaluate("() => { var w = document.querySelector('#set-people [data-famwho], #view [data-famwho]'); if (w) { if (window.DS_TABTILES) DS_TABTILES.reveal(w); w.click(); } }"); pg.wait_for_timeout(700); pg.evaluate("() => { var b = document.querySelector('#sheet [data-famperm], #sheet [data-memperm]'); if (b) b.click(); }"); pg.wait_for_timeout(1200)
    pg.evaluate("() => document.querySelector('[data-fpk=\"pet:walks\"]').click()"); pg.wait_for_timeout(300)
    ok(S, '산책을 누르면 꺼짐', pg.evaluate("() => document.querySelector('[data-fpk=\"pet:walks\"]').getAttribute('aria-checked') === 'false'"))
    pg.screenshot(path='/tmp/petkinds-1.png', full_page=False)
    ok(S, '가로 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
    pg.evaluate("() => document.querySelector('[data-fpermsave]').click()"); pg.wait_for_timeout(1200)
    r = pg.evaluate("() => (window.__PKCALL || []).slice(-1)[0] || {}")
    ok(S, '저장: 산책 · 산책 중 특이사항을 가리라고 보냄', r.get('p_member') == 'u-fam' and sorted(r.get('p_hide') or []) == ['signs', 'walks'], str(r))
    pg.evaluate("() => { var w = document.querySelector('#set-people [data-famwho], #view [data-famwho]'); if (w) { if (window.DS_TABTILES) DS_TABTILES.reveal(w); w.click(); } }"); pg.wait_for_timeout(700); pg.evaluate("() => { var b = document.querySelector('#sheet [data-famperm], #sheet [data-memperm]'); if (b) b.click(); }"); pg.wait_for_timeout(1200)
    ok(S, '다시 열면 산책만 꺼져 있음', pg.evaluate("() => document.querySelector('[data-fpk=\"pet:walks\"]').getAttribute('aria-checked') === 'false' && document.querySelector('[data-fpk=\"pet:poops\"]').getAttribute('aria-checked') === 'true'"))
    pg.evaluate("() => { localStorage.removeItem('qa.famled'); localStorage.removeItem('qa.petkinds'); }")


def dups(pg):
    """중복으로 보이는 기록(2026-11-29): 가족 가계부에 같은 날 · 같은 금액 · 같은 분류가 두 번 → 창이 한 번 뜸 → 그대로 두기(다시 안 물음) / 하나만 남기기(두 번 눌러야 · 내 기록부터 뺌)"""
    S = 'dups'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { localStorage.setItem('qa.famled', 'own'); localStorage.setItem('qa.dup', '1'); }")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-sp=fam]'); b && b.click(); }"); pg.wait_for_timeout(1800)
    pg.evaluate("() => { var b = document.querySelector('[data-godash]'); b && b.click(); }"); pg.wait_for_timeout(4200)
    r = pg.evaluate("() => ({ sheet: !!document.getElementById('dupSheet') && !document.getElementById('sheetWrap').hidden, rows: document.querySelectorAll('#sheet [data-dupsrow]').length, tx: (document.getElementById('sheet') || {}).textContent || '' })")
    ok(S, '창이 뜸: 중복으로 보이는 기록 1건 · 누구 기록인지', r['sheet'] and r['rows'] == 1 and '내 기록' in r['tx'] and '님 기록' in r['tx'], str(r)[:300])
    pg.screenshot(path='/tmp/dups-1.png')
    ok(S, '가로 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
    pg.evaluate("() => document.querySelector('#sheet [data-dupsone]').click()"); pg.wait_for_timeout(300)
    ok(S, '한 번 누르면 아직 빼지 않음', pg.evaluate("() => /한 번 더/.test(document.querySelector('#sheet [data-dupsone]').textContent)"))
    pg.evaluate("() => document.querySelector('#sheet [data-dupsone]').click()"); pg.wait_for_timeout(1600)
    r = pg.evaluate("() => ({ open: !document.getElementById('sheetWrap').hidden && !!document.getElementById('dupSheet'), keys: [].map.call(document.querySelectorAll('[data-dupsrow]'), function (x) { return x.getAttribute('data-dupsrow'); }).join(','), card: [].filter.call(document.querySelectorAll('[data-dupsrow]'), function (x) { return !x.closest('#sheet'); }).length, trash: localStorage.getItem('semteo.trash.u-demo') || Object.keys(localStorage).filter(function (k) { return /trash/.test(k); }).map(function (k) { return localStorage.getItem(k); }).join('') })")
    ok(S, '두 번 누르면 하나만 남음: 창 닫힘 · 내 기록(dp1)이 휴지통으로', (not r['open']) and r['card'] == 0 and 'dp1' in r['trash'] and '"dp2"' not in r['trash'], str(r)[:300])
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { localStorage.removeItem(Object.keys(localStorage).filter(function (k) { return /dupask/.test(k); })[0]); }")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-sp=fam]'); b && b.click(); }"); pg.wait_for_timeout(1800)
    pg.evaluate("() => { var b = document.querySelector('[data-godash]'); b && b.click(); }"); pg.wait_for_timeout(4200)
    if pg.evaluate("() => !!document.querySelector('#sheet [data-dupskeep]')"):
        pg.evaluate("() => document.querySelector('#sheet [data-dupskeep]').click()"); pg.wait_for_timeout(900)
        ok(S, '그대로 두기: 창 · 칸에서 사라지고 다시 묻지 않음', pg.evaluate("() => [].filter.call(document.querySelectorAll('[data-dupsrow]'), function (x) { return !x.closest('#sheet'); }).length === 0 && /dp1\\|dp2|dp2\\|dp1|dp1.dp2/.test(Object.keys(localStorage).filter(function (k) { return /dupign/.test(k); }).map(function (k) { return localStorage.getItem(k); }).join(''))"))
    else:
        ok(S, '다시 열면(가짜 서버는 처음 값으로) 창이 다시 뜸', False, '창 없음')
    pg.evaluate("() => { localStorage.removeItem('qa.famled'); localStorage.removeItem('qa.dup'); }")


def famalso(pg):
    """초대할 때 함께 쓰는 것 고르기(2026-11-29, sql/1272): 구성원 초대하기 → 가계부(늘) · 반려동물 기록(고름) → 초대 링크 만들기 → 링크 창에 「함께 쓰는 것」 · 바꾸기"""
    S = 'famalso'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { localStorage.setItem('qa.famalso', '1'); localStorage.setItem('qa.fampkh', '1'); localStorage.setItem('qa.linklist', '1'); }")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("async () => { await window.DS_LEDGER_FAMNEW('(예시) 리즈네'); }"); pg.wait_for_timeout(1500)   # 가족이 없을 때는 「가족 만들기」(2026-12-03) — 여기서는 만드는 함수로 바로
    pg.evaluate("() => { var b = document.querySelector('.h5-edit[data-famwho], .h4-lnk[data-famwho]'); b && b.click(); }"); pg.wait_for_timeout(700)
    pg.evaluate("() => document.querySelector('#sheet [data-faminvite]').click()"); pg.wait_for_timeout(900)
    r = pg.evaluate("() => ({ pet: (document.querySelector('[data-fampk=pet]') || { getAttribute: function () {} }).getAttribute('aria-checked'), mk: !!document.querySelector('[data-fammk]'), link: !!document.getElementById('famLinkBox'), made: (window.__fjl || []).length })")
    ok(S, '먼저 고르는 창: 반려동물 기록 켜짐 · 아직 링크를 만들지 않음', r['pet'] == 'true' and r['mk'] and not r['link'] and r['made'] == 0, str(r))
    pg.evaluate("() => document.querySelector('[data-fampk=pet]').click()"); pg.wait_for_timeout(250)
    ok(S, '누르면 꺼짐', pg.evaluate("() => document.querySelector('[data-fampk=pet]').getAttribute('aria-checked') === 'false'"))
    pg.evaluate("() => document.querySelector('[data-fampk=pet]').click()"); pg.wait_for_timeout(250)
    # 덜어내기(2026-12-02): 먼저 세 가지 중 하나 — 처음 값 「보기만」, 세부 권한은 「자세히 정하기」 안에
    r = pg.evaluate("() => ({ n: document.querySelectorAll('[data-fampre]').length, on: (document.querySelector('[data-fampre][aria-checked=true]') || { getAttribute: function () {} }).getAttribute('data-fampre'), det: document.querySelectorAll('[data-fampx=led]').length })")
    ok(S, '세 가지 고르기(보기만 · 함께 기록 · 모두) · 처음 값 「보기만」 · 세부 권한은 접혀 있음', r['n'] == 3 and r['on'] == 'view' and r['det'] == 0, str(r))
    pg.evaluate("() => document.querySelector('[data-fampre=write]').click()"); pg.wait_for_timeout(250)
    ok(S, '「함께 기록」을 누르면 그것만 켜짐', pg.evaluate("() => { var L = [].filter.call(document.querySelectorAll('[data-fampre]'), function (x) { return x.getAttribute('aria-checked') === 'true'; }); return L.length === 1 && L[0].getAttribute('data-fampre') === 'write'; }"))
    pg.evaluate("() => document.querySelector('[data-fampre=all]').click()"); pg.wait_for_timeout(250)
    pg.evaluate("() => document.querySelector('[data-fampmore]').click()"); pg.wait_for_timeout(250)
    pg.evaluate("() => document.querySelector('[data-fampx=led]').click()"); pg.wait_for_timeout(250)
    ok(S, '가계부 줄을 누르면 세부 권한이 펼쳐짐(보기 · 입력 · 수정 · 삭제 · 일정)', pg.evaluate("() => document.querySelectorAll('[data-fampd^=\"led:\"]').length === 5"))
    pg.evaluate("() => document.querySelector('[data-fampd=\"led:del\"]').click()"); pg.wait_for_timeout(250)
    ok(S, '삭제를 끄면 줄에 「일부 허용」', pg.evaluate("() => /일부 허용/.test(document.querySelector('[data-fampx=led]').textContent)"))
    ok(S, '세부를 바꾸면 세 가지 중 어느 것도 켜지지 않음', pg.evaluate("() => !document.querySelector('[data-fampre][aria-checked=true]')"))
    pg.evaluate("() => document.querySelector('[data-fampx=pet]').click()"); pg.wait_for_timeout(250)
    pg.evaluate("() => document.querySelector('[data-fampd=\"pet:walks\"]').click()"); pg.wait_for_timeout(250)
    ok(S, '반려동물 종류 14칸 · 산책을 끄면 「1종류 가림」', pg.evaluate("() => document.querySelectorAll('[data-fampd^=\"pet:\"]').length === 14 && /1종류 가림/.test(document.querySelector('[data-fampk=pet]').textContent)"))
    pg.screenshot(path='/tmp/famalso-1.png')
    ok(S, '펼친 창 가로 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
    pg.evaluate("() => document.querySelector('[data-fammk]').click()"); pg.wait_for_timeout(1800)
    r = pg.evaluate("() => (window.__fjl || [])[0] || {}")
    ok(S, '링크에 세부 권한이 담김: 삭제 막음 · 산책 가림', (r.get('p_perms') or {}).get('entry_del') == 'no' and (r.get('p_perms') or {}).get('entry') == 'edit' and sorted((r.get('p_also') or {}).get('pet_hide') or []) == ['signs', 'walks'], str(r)[:300])
    r = pg.evaluate("() => { var a = (window.__fjl || [])[0] || {}; return { also: a.p_also, url: (document.getElementById('famLinkBox') || {}).textContent || '', tags: [].map.call(document.querySelectorAll('#sheet .tag'), function (x) { return x.textContent; }).join(','), back: !!document.querySelector('[data-fampkback]') }; }")
    ok(S, '링크 만듦: 반려동물 기록 함께(p_also.pet) · 링크 창에 「함께 쓰는 것」 · 바꾸기', bool(r['also']) and r['also'].get('pet') is True and '/login.html?fam=qa' in r['url'] and '가계부' in r['tags'] and '반려동물 기록' in r['tags'] and r['back'], str(r))
    pg.screenshot(path='/tmp/famalso-2.png')
    ok(S, '가로 넘침 없음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth"))
    # 보낸 초대 링크(sql/1281): 가족 수정 창 → 목록 → 끊기(두 번)
    pg.evaluate("() => { var x = document.querySelector('#sheet [data-close]'); if (x) x.click(); }"); pg.wait_for_timeout(400)
    pg.evaluate("() => { var b = document.querySelector('.h4-lnk[data-famwho]'); b && b.click(); }"); pg.wait_for_timeout(700)
    ok(S, '가족 수정 창에 「보낸 초대 링크 보기」', pg.evaluate("() => !!document.querySelector('#sheet [data-famlinks]')"))
    pg.evaluate("() => document.querySelector('#sheet [data-famlinks]').click()"); pg.wait_for_timeout(900)
    r = pg.evaluate("() => { var s = document.getElementById('sheet'); return { t: s.textContent, x: s.querySelectorAll('[data-famlinkx]').length, back: !!s.querySelector('.sh-h [data-famwho]'), w: document.documentElement.scrollWidth <= innerWidth + 1 }; }")
    ok(S, '목록: 열려 있는 링크 · 참여 횟수 · 권한 · 돌아가기 · 넘침 없음', r['x'] == 1 and '1번 참여' in r['t'] and '가계부' in r['t'] and '끝난 링크' in r['t'] and r['back'] and r['w'], str(r)[:300])
    pg.evaluate("() => document.querySelector('[data-famlinkx]').click()"); pg.wait_for_timeout(200)
    ok(S, '끊기는 두 번 눌러야', pg.evaluate("() => !window.__fjx && /한 번 더/.test(document.querySelector('[data-famlinkx]').textContent)"))
    pg.evaluate("() => document.querySelector('[data-famlinkx]').click()"); pg.wait_for_timeout(900)
    ok(S, '끊은 뒤 목록에서 「끊음」', pg.evaluate("() => window.__fjx === 'L1' && !document.querySelector('[data-famlinkx]') && /끊음/.test(document.getElementById('sheet').textContent)"))
    pg.evaluate("() => { localStorage.removeItem('qa.famalso'); localStorage.removeItem('qa.fampkh'); localStorage.removeItem('qa.linklist'); }")


def famlink(pg):
    """가족 초대 링크(2026-11-29, sql/1268): 가족 수정 → 구성원 초대하기 → 링크(여러 사람 · 7일) → 복사 · 끄기 / 받은 사람: 로그인 화면이 남긴 표 → 가계부에 들어오면 바로 참여 — 예전 설명: 누를 때만 참여"""
    S = 'famlink'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-spnew=fam]'); b && b.click(); }"); pg.wait_for_timeout(700)
    pg.evaluate("() => { var i = document.querySelector('#sheet input[type=text], #sheet input:not([type])'); if (i) { i.value = '(예시) 리즈네'; i.dispatchEvent(new Event('input', { bubbles: true })); } }")
    pg.evaluate("() => { var b = [].filter.call(document.querySelectorAll('#sheet button'), function (x) { return /저장|만들기|추가/.test(x.textContent) && !/취소/.test(x.textContent); }).pop(); b && b.click(); }"); pg.wait_for_timeout(1500)
    pg.evaluate("() => { var b = document.querySelector('.h4-lnk[data-famwho]'); b && b.click(); }"); pg.wait_for_timeout(700)
    has = pg.evaluate("() => !!document.querySelector('#sheet [data-faminvite]')")
    if not has:
        ok(S, '꺼 둔 동안(sql/1268 실행 전)에는 「구성원 초대하기」가 보이지 않음', pg.evaluate("() => !document.querySelector('[data-faminvite]')"))
        return
    ok(S, '가족 수정 창에 「구성원 초대하기」', has)
    pg.evaluate("() => document.querySelector('#sheet [data-faminvite]').click()"); pg.wait_for_timeout(900)
    pg.evaluate("() => { var b = document.querySelector('[data-fammk]'); b && b.click(); }"); pg.wait_for_timeout(1800)   # 2026-11-29: 먼저 함께 쓸 것을 고르는 창
    r = pg.evaluate("() => { var i = document.getElementById('famLinkBox'); return { url: i ? i.textContent : '', args: (window.__fjl || [])[0] || null, share: !!document.querySelector('[data-famshare]'), copy: !!document.querySelector('[data-famcopy]'), x: !!document.querySelector('#sheet [data-x], #sheet .x, #sheet [aria-label=\"닫기\"]') }; }")
    ok(S, '링크 창: /login.html?fam=… · 보내기 · 복사 · 닫기', '/login.html?fam=qa' in r['url'] and r['share'] and r['copy'] and r['x'], str(r))
    ok(S, '처음 값 「보기만」으로 만듦(모든 칸 보기만) · 이 가족 가계부 번호로', bool(r['args']) and set((r['args'].get('p_perms') or {}).values()) == {'view'} and bool(r['args'].get('p_profile')), str(r['args']))
    pg.evaluate("() => document.querySelector('[data-famrevoke]').click()"); pg.wait_for_timeout(200)
    ok(S, '끄기는 한 번 더 눌러야', pg.evaluate("() => !window.__fjr"))
    pg.evaluate("() => document.querySelector('[data-famrevoke]').click()"); pg.wait_for_timeout(600)
    ok(S, '두 번 누르면 모두 끄고 창 닫힘', pg.evaluate("() => window.__fjr === 1 && document.getElementById('sheetWrap').hidden"))
    # 받은 사람
    pg.goto('https://galog.kr/login.html?fam=qa0123456789abcdef0123456789abcdef', wait_until='commit'); pg.wait_for_timeout(8000)
    ok(S, '이미 로그인한 사람: 링크 → 가계부로 넘어가 묻지 않고 바로 참여 · 표 지움', pg.evaluate("() => /\\/ledger\\//.test(location.pathname) && window.__fja === 1 && !localStorage.getItem('ds.faminv') && !document.querySelector('[data-famjoin]')"), pg.evaluate("() => location.pathname + ' fja=' + window.__fja + ' tok=' + localStorage.getItem('ds.faminv')"))
    pg.evaluate("() => localStorage.setItem('ds.faminv', 'zz0123456789abcdef0123456789abcdef')")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(5000)
    ok(S, '틀린 링크는 안내만 하고 표 지움', pg.evaluate("() => !localStorage.getItem('ds.faminv') && !/참여하시겠습니까/.test((document.getElementById('sheet') || {}).textContent || '')"))


def fam_scope(pg):
    """구성원별 보는 범위(2026-11-29): 만든 사람 — 권한 창에서 가계부 「보기」를 끄면 입력 · 수정 · 삭제도 꺼지고 entry · report 없이 저장.
    보기가 꺼진 구성원 — 가계부 금액 · 「기록」 · 「통계」 탭 · ＋ 단추가 아예 없음"""
    S = 'fam_scope'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => localStorage.setItem('qa.famled', 'own')")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-sp=fam]'); b && b.click(); }"); pg.wait_for_timeout(1800)
    ok(S, '가족 칸에 가계부 구성원(초대 링크로 들어온 사람)도 보임', pg.evaluate("() => !!document.querySelector('.h4-hu[data-uid=\"u-fam\"]') && /동생/.test(document.querySelector('.h4-hu[data-uid=\"u-fam\"]').textContent)"), pg.evaluate("() => [].map.call(document.querySelectorAll('.h4-hu'), function (x) { return x.textContent; }).join('|')"))
    pg.evaluate("() => { var b = document.querySelector('#tabs [data-tab=settings]'); b && b.click(); }"); pg.wait_for_timeout(1200)
    pg.evaluate("() => { var w = document.querySelector('#set-people [data-famwho], #view [data-famwho]'); if (w) { if (window.DS_TABTILES) DS_TABTILES.reveal(w); w.click(); } }"); pg.wait_for_timeout(700); pg.evaluate("() => { var b = document.querySelector('#sheet [data-famperm], #sheet [data-memperm]'); if (b) b.click(); }"); pg.wait_for_timeout(900)
    ok(S, '권한 창: 가계부 「보기」를 끌 수 있음', pg.evaluate("() => { var b = document.querySelector('[data-fpk=\"led:view\"]'); return !!b && !b.disabled && b.getAttribute('aria-checked') === 'true'; }"))
    pg.evaluate("() => document.querySelector('[data-fpk=\"led:view\"]').click()"); pg.wait_for_timeout(300)
    ok(S, '보기를 끄면 입력 · 수정 · 삭제도 꺼짐', pg.evaluate("() => ['add', 'edit', 'del'].every(function (k) { return document.querySelector('[data-fpk=\"led:' + k + '\"]').getAttribute('aria-checked') === 'false'; }) && !!document.querySelector('[data-fpk=\"led:cal\"]')"))
    pg.evaluate("() => document.querySelector('[data-fpermsave]').click()"); pg.wait_for_timeout(1200)
    ok(S, '저장: entry · report 없이 보냄', pg.evaluate("() => { var a = (window.__PERMS || []).slice(-1)[0]; return !!a && a.p_member === 'm2' && !a.p_perms.entry && !a.p_perms.report; }"))
    pg.evaluate("() => localStorage.setItem('qa.famled', 'nov')")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-sp=fam]'); b && b.click(); }"); pg.wait_for_timeout(1800)
    r = pg.evaluate("() => ({ nov: document.body.getAttribute('data-lnov'), tabs: [].filter.call(document.querySelectorAll('#tabs [data-tab]'), function (b) { return b.offsetParent; }).map(function (b) { return b.getAttribute('data-tab'); }).join(','), fab: document.getElementById('fab').hidden, won: /₩/.test(document.getElementById('view').innerText) })")
    ok(S, '보기 꺼진 구성원: 금액 없음 · 기록/통계 탭 없음 · ＋ 없음', r['nov'] == '1' and r['tabs'] == 'dash,settings' and r['fab'] and not r['won'], str(r))
    pg.evaluate("() => localStorage.removeItem('qa.famled')")


def devcal(pg):
    """휴대폰 캘린더에 넣기(2026-11-28): 앱(가짜 캘린더 기능)에서 설정 카드 → 켜기 → 「가록」 캘린더 · 앞으로의 일정만 · 금액 없이, 끄기 → 지우기"""
    S = 'devcal'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-sp=me]'); b && b.click(); }"); pg.wait_for_timeout(600)
    pg.evaluate("() => { var b = document.querySelector('#tabs [data-tab=settings]'); b && b.click(); }"); pg.wait_for_timeout(900)
    pg.evaluate("() => { var w = document.querySelector('#ds-devcal'); var g = w && w.closest('.ds-tgo[hidden]'); if (g && window.DS_TABTILES) DS_TABTILES.reveal(w); }"); pg.wait_for_timeout(300)
    ok(S, '앱에서는 설정에 「휴대폰 캘린더에 넣기」 카드', pg.evaluate("() => !!document.querySelector('#ds-devcal [data-devcal=on]')"))
    pg.evaluate("() => document.querySelector('#ds-devcal [data-devcal=on]').click()"); pg.wait_for_timeout(5500)
    r = pg.evaluate("() => { var L = window.__cal, E = Object.keys(L.ev).map(function (k) { return L.ev[k]; }), t = new Date(); t.setHours(0, 0, 0, 0); return { perm: L.calls.indexOf('perm') >= 0, cals: L.cals.map(function (c) { return c.title; }), n: E.length, past: E.filter(function (e) { return e.startDate < t.getTime(); }).length, won: E.filter(function (e) { return /₩|[0-9],[0-9]{3}원/.test(e.title); }).length, extra: E.filter(function (e) { return e.description || e.location; }).length }; }")
    ok(S, '권한을 묻고 「가록」 캘린더 하나', r['perm'] and r['cals'] == ['가록'], str(r))
    ok(S, '오늘 이후 일정만 · 제목에 금액 없음 · 메모/장소 없음', r['n'] >= 1 and r['past'] == 0 and r['won'] == 0 and r['extra'] == 0, str(r))
    n0 = r['n']
    pg.evaluate("() => { var b = document.querySelector('#tabs [data-tab=dash]'); b && b.click(); }"); pg.wait_for_timeout(2500)
    ok(S, '다시 그려도 같은 일정을 또 넣지 않음', pg.evaluate("() => Object.keys(window.__cal.ev).length") == n0)
    pg.evaluate("() => { var b = document.querySelector('#tabs [data-tab=settings]'); b && b.click(); }"); pg.wait_for_timeout(900)
    pg.evaluate("() => { var w = document.querySelector('#ds-devcal'); if (w && window.DS_TABTILES) DS_TABTILES.reveal(w); }"); pg.wait_for_timeout(300)
    pg.evaluate("() => document.querySelector('#ds-devcal [data-devcal=off]').click()"); pg.wait_for_timeout(300)
    pg.evaluate("() => document.querySelector('#ds-devcal [data-devcal=rm]').click()"); pg.wait_for_timeout(900)
    ok(S, '끄면서 「가록」 캘린더 지우기 · 다시 켜기 단추', pg.evaluate("() => window.__cal.cals.length === 0 && !!document.querySelector('#ds-devcal [data-devcal=on]')"))
    # 전용 캘린더 생성 실패 시 기본 캘린더를 쓰고, 가록이 만든 일정만 지우는지 확인
    pg.evaluate("() => { var P = Capacitor.Plugins.CapacitorCalendar, L = window.__cal; P.__cc = P.createCalendar; P.createCalendar = function () { return Promise.reject(new Error('calendar create failed')); }; L.cals = [{ id: 'd1', title: '개인' }]; L.defaultCal = { id: 'd1', title: '개인' }; L.ev = { user1: { id: 'user1', title: '내 기존 일정', calendarId: 'd1' } }; document.querySelector('#ds-devcal [data-devcal=on]').click(); }"); pg.wait_for_timeout(5200)
    r = pg.evaluate("() => ({ s: JSON.parse(localStorage.getItem('ds.devcal.v1') || '{}'), line: (document.querySelector('#ds-devcal [data-dc-line]') || {}).textContent, note: document.querySelector('#ds-devcal p.note') && document.querySelector('#ds-devcal p.note').textContent, n: Object.keys(window.__cal.ev).length })")
    ok(S, '전용 캘린더 실패 → 기본 캘린더 자동 사용', r['s'].get('fallback') and r['s'].get('owned') is False and '기본 캘린더 사용 중' in (r['line'] or '') and r['n'] >= 2, str(r))
    ok(S, '기존 일정은 건드리지 않는다고 안내', '기존 일정' in (r['note'] or ''))
    pg.evaluate("() => { document.querySelector('#ds-devcal [data-devcal=off]').click(); document.querySelector('#ds-devcal [data-devcal=rm]').click(); }"); pg.wait_for_timeout(900)
    r = pg.evaluate("() => ({ cals: window.__cal.cals.map(function (x) { return x.id; }), user: !!window.__cal.ev.user1, app: Object.keys(window.__cal.ev).filter(function (k) { return k !== 'user1'; }).length, on: JSON.parse(localStorage.getItem('ds.devcal.v1') || '{}').on })")
    ok(S, '기본 캘린더 지우기 선택은 가록 일정만 삭제', 'd1' in r['cals'] and r['user'] and r['app'] == 0 and r['on'] is False, str(r))
    # 기본 캘린더도 없을 때만 사용 가능한 캘린더 없음 오류 표시
    pg.evaluate("() => { var P = Capacitor.Plugins.CapacitorCalendar, L = window.__cal; L.defaultCal = null; document.querySelector('#ds-devcal [data-devcal=on]').click(); }"); pg.wait_for_timeout(5200)
    r = pg.evaluate("() => ({ line: (document.querySelector('#ds-devcal [data-dc-line]') || {}).textContent, retry: !!document.querySelector('#ds-devcal [data-devcal=retry]'), stg: JSON.parse(localStorage.getItem('ds.devcal.v1') || '{}').stg })")
    ok(S, '대체 캘린더도 없으면 다시 시도 안내', r['stg'] == 'cal' and '사용할 캘린더를 찾지 못했습니다' in (r['line'] or '') and r['retry'], str(r))
    # 일정 넣기 실패 → 다시 시도로 성공
    pg.evaluate("() => { var P = Capacitor.Plugins.CapacitorCalendar; P.createCalendar = P.__cc; P.__ce = P.createEvent; P.createEvent = function () { return Promise.reject(new Error('save failed')); }; document.querySelector('#ds-devcal [data-devcal=retry]').click(); }"); pg.wait_for_timeout(3600)
    r = pg.evaluate("() => ({ line: (document.querySelector('#ds-devcal [data-dc-line]') || {}).textContent, stg: JSON.parse(localStorage.getItem('ds.devcal.v1') || '{}').stg, w: document.documentElement.scrollWidth <= innerWidth + 1 })")
    ok(S, '일정 넣기 실패: 일정을 넣지 못했습니다 · 넘침 없음', r['stg'] == 'ev' and '일정을 넣지 못했습니다' in (r['line'] or '') and r['w'], str(r))
    pg.evaluate("() => { var P = Capacitor.Plugins.CapacitorCalendar; P.createEvent = P.__ce; document.querySelector('#ds-devcal [data-devcal=retry]').click(); }"); pg.wait_for_timeout(3600)
    r = pg.evaluate("() => ({ s: JSON.parse(localStorage.getItem('ds.devcal.v1') || '{}'), n: Object.keys(window.__cal.ev).filter(function (k) { return k !== 'user1'; }).length, retry: !!document.querySelector('#ds-devcal [data-devcal=retry]') })")
    ok(S, '다시 시도로 성공: 실패 표시 사라짐 · 일정 들어감', not r['s'].get('err') and not r['s'].get('stg') and r['n'] >= 1 and not r['retry'], str(r)[:200])


def widget(pg):
    """홈 화면 위젯 요약(2026-11-25): 앱 안에서 가계부 · 반려동물 · 육아가 숫자 · 날짜만 넘기는지(가짜 앱 기능으로)"""
    S = 'widget'
    got = lambda svc: pg.evaluate("s => { var a = (window.__w || []).filter(function (o) { return o.svc === s; }); return a.length ? JSON.parse(a[a.length - 1].json) : null; }", svc)
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(5200)
    L = got('ledger')
    ok(S, '가계부 → 이번 달 지출 · 전월 · 7일 막대', bool(L) and isinstance(L.get('spend'), (int, float)) and len(L.get('days') or []) == 7 and 'up' in L)
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); }"); pg.wait_for_timeout(2600)
    P = got('pet')
    ok(S, '반려동물 → 오늘 밥 · 산책 · 대변 횟수', bool(P) and all(k in P for k in ('meal', 'walk', 'poop', 'up')))
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    if pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
        pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(2600)
    B = got('baby')
    ok(S, '육아 → 마지막 수유 · 기저귀 · 검진 기간', bool(B) and 'diaper' in B and 'lastFeed' in B and any('검진' in (u.get('t') or '') for u in (B.get('up') or [])))
    # 부모님(2026-11-27 대표 「부모님 위젯」): 오늘 복약 체크 수 · 최근 혈압 · 병원 일정 날짜만(병원 · 약 이름 없음)
    pg.goto('https://galog.kr/senior/', wait_until='commit'); pg.wait_for_timeout(800)
    pg.evaluate("""() => new Promise(function (ok) { var D = 864e5, n = Date.now(), d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      var ev = [{ id: 'b1', p: 'p1', type: 'bp', t: n - 3600e3, sys: 128, dia: 82 }, { id: 'm1', p: 'p1', type: 'med', t: n - 1800e3, medId: 'md1', name: '아침 약', slot: '08:00' }, { id: 'c1', p: 'p1', type: 'clinic', t: n + 3 * D, place: '(예시) 동네 내과', dept: '정기 진료' }];
      var st = { ppl: [{ id: 'p1', name: '(예시) 어머니', meds: [{ id: 'md1', name: '아침 약', times: ['08:00', '20:00'] }] }], cur: 'p1', ev: ev };
      var r = indexedDB.open('galog-senior', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { var tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(st, 'state:u-demo'); tx.oncomplete = function () { ok(); }; }; })""")
    pg.goto('https://galog.kr/senior/?add=bp', wait_until='commit'); pg.wait_for_timeout(5000)
    N = got('senior')
    ok(S, '어르신 화면은 닫힘(2026-11-28 종료 → 가계부로)', '/senior/' not in pg.url, pg.url)
    ok(S, '보내는 내용에 메모 · 증상 · 약 이름 칸 없음', not any(k in (L or {}) or k in (P or {}) or k in (B or {}) or k in (N or {}) for k in ('memo', 'note', 'symptom', 'med', 'drug')))


def ledger_pm(pg):
    # 결제 수단 걷어냄(2026-11-28): 지출 창에 결제 수단 칸 · 카드 등록 단추가 없고, 숨은 칸만 있음(예전 값 지킴)
    S = 'ledger'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=me]');b&&b.click();return 1})()"); pg.wait_for_timeout(600)
    ok(S, '지출 창 열기', click_text(pg, 'button', '지출 기록')); pg.wait_for_timeout(700)
    ok(S, '결제 수단 칸 · 카드 등록 단추 없음 · 숨은 칸만', pg.evaluate("() => !document.querySelector('#sheetWrap [data-pay], #sheetWrap .pm-addlink, #sheetWrap [data-pmpick]') && !!document.getElementById('fPay') && document.getElementById('fPay').type === 'hidden' && document.getElementById('fPay').value === ''"))
    ok(S, '설정에 「내 결제 수단」 없음', pg.evaluate("() => !/내 결제 수단/.test(document.body.textContent)"))

def ledger_ppl(pg):
    # 계획 「함께할 사람」: 참여 중 · 아직 참여 안 함 두 묶음, 권한은 두 칸 단추, 「+ 추가」 → 권한 고르기(2026-11-26)
    S = 'ledger'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    fire = "a => { var b = document.createElement('button'); b.setAttribute(a[0], a[1]); document.body.appendChild(b); b.click(); b.remove(); }"
    pg.evaluate(fire, ['data-plan', 'pj1']); pg.wait_for_timeout(1200)
    pg.evaluate(fire, ['data-ppeople', 'pj1']); pg.wait_for_timeout(1500)
    ok(S, '함께할 사람 창: 참여 중 · 아직 참여 안 함', pg.evaluate("() => { var t = (document.getElementById('sheet') || {}).innerText || ''; return /참여 중/.test(t) && /아직 참여 안 함/.test(t) && /동생/.test(t); }"))
    ok(S, '지금 권한이 켜진 칸으로 보임', pg.evaluate("() => !!document.querySelector('.ppl-seg .pill.on')"))
    pg.evaluate("() => { var t = document.querySelector('[data-paddask]'); t && t.click(); }"); pg.wait_for_timeout(300)
    ok(S, '「+ 추가」 → 보기만 · 함께 수정 고르기', pg.evaluate("() => document.querySelectorAll('.ppl-add [data-padd]').length === 2"))
    pg.screenshot(path='/tmp/ppl.png')
    # 홈(한눈에 보기)에는 탭 줄이 없음, 가계부로 가면 다시 보임(2026-11-26)
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    ok(S, '홈에도 하단바 「대시보드 · 기록 · 통계 · 설정」(2026-11-28 대표 — 모든 화면 같은 자리)', pg.evaluate("() => { var t = document.getElementById('tabs'); return !t.hidden && /대시보드/.test(t.innerText) && /설정/.test(t.innerText) && document.getElementById('view').getAttribute('data-ldv') === 'glance'; }"))
    ok(S, '홈 로고는 「家 | LOG」 글씨', pg.evaluate("() => { var g = document.querySelector('#svBtn .glogo'); return !!g && getComputedStyle(g).display !== 'none' && g.querySelector('.gl-nm').textContent === 'LOG'; }"))
    pg.screenshot(path='/tmp/homelogo.png', clip={'x': 0, 'y': 0, 'width': 390, 'height': 90})
    pg.evaluate(fire, ['data-sp', 'me']); pg.wait_for_timeout(800)
    ok(S, '가계부로 가면 탭 줄 보임', pg.evaluate("() => document.getElementById('tabs').hidden === false"))

def pet_chain(pg):
    # 한 번에 등록(2026-11-26): 진료 기록 창의 「함께 처리하기」 → 가계부 · 캘린더 · 투약 · 몸무게 · 계획에 함께, 되돌리기, 기억, 미용 · 육아
    S = 'pet-한번에'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { localStorage.removeItem('ds.chain.v1'); startSession({ id: 'u-demo', email: 'demo@example.com' }); render(); }"); pg.wait_for_timeout(1200); clean(pg)
    act = lambda a, **kw: pg.evaluate("o => { var b = document.createElement('button'); Object.keys(o).forEach(function (k) { b.setAttribute(k, o[k]); }); document.body.appendChild(b); b.click(); b.remove(); }", dict({'data-act': a}, **{('data-' + k): v for k, v in kw.items()}))
    pg.on('dialog', lambda d: d.accept())
    act('add-visit'); pg.wait_for_timeout(500)
    ok(S, '새 진료 창에 함께 처리하기', pg.evaluate("() => !!document.querySelector('.dsc[data-dsc-flow=\"pet.visit\"]')"))
    ok(S, '진료비가 없으면 가계부 줄 안 보임', pg.evaluate("() => !document.querySelector('[data-dsc-row=ledger]')"))
    import datetime as _dt
    _d0 = _dt.date.today() - _dt.timedelta(days=6); D0 = _d0.isoformat(); D1 = (_d0 + _dt.timedelta(days=7)).isoformat(); DP = (_d0 + _dt.timedelta(days=6)).isoformat()
    pg.fill('#viDate', D0); pg.fill('#viReason', '(시험) 피부 진료'); pg.fill('#viHospital', '○○동물병원'); pg.fill('#viCost', '85000'); pg.wait_for_timeout(400)
    ok(S, '진료비를 적으면 가계부 줄이 켜진 채로', pg.evaluate("() => { var r = document.querySelector('[data-dsc-row=ledger]'); return !!r && r.classList.contains('on') && /85,000원/.test(r.textContent); }"))
    for k in ['cal', 'med', 'kg', 'plan']:
        pg.evaluate("k => document.querySelector('[data-dsc=' + k + ']').click()", k); pg.wait_for_timeout(150)
    ok(S, '고른 줄이 펼쳐짐', pg.evaluate("() => !!document.querySelector('[data-dsc-row=med] [data-dsc-v=name]') && !!document.querySelector('[data-dsc-row=kg] [data-dsc-v=kg]')"))
    act('save-visit'); pg.wait_for_timeout(500)
    ok(S, '약 이름이 비면 저장 막음', pg.evaluate("() => (S.visits || []).every(function (v) { return v.reason !== '(시험) 피부 진료'; }) && !!document.querySelector('.dsc')"))
    pg.fill('[data-dsc-row=med] [data-dsc-v=name]', '(시험) 연고')
    pg.fill('[data-dsc-row=kg] [data-dsc-v=kg]', '4.2')
    pg.evaluate("() => document.querySelector('[data-dsc-set=\"med:n:2\"]').click()"); pg.wait_for_timeout(150)
    act('save-visit'); pg.wait_for_timeout(1800)
    ok(S, '진료 기록 저장', pg.evaluate("() => (S.visits || []).some(function (v) { return v.reason === '(시험) 피부 진료'; })"))
    bk = pg.evaluate("() => (window.__OPS || []).filter(function (o) { return o.collection === 'book' && o.value && o.value.amount === 85000; }).map(function (o) { return o.value; })")
    ok(S, '가계부에 지출 85,000원 · 반려동물 · 진료 내용 없음', len(bk) == 1 and bk[0]['category'] == 'pet' and bk[0]['date'] == D0 and '피부' not in bk[0].get('memo', ''), str(bk))
    cal = pg.evaluate("() => ((window.__T || {}).ds_calendar_items || []).filter(function (c) { return /병원 예약/.test(c.title); })")
    ok(S, '캘린더 1주 뒤 「병원 예약」', len(cal) == 1 and cal[0]['day'] == D1, str(cal))
    ok(S, '투약 알림 하루 2번', pg.evaluate("() => (S.meds || []).some(function (m) { return m.name === '(시험) 연고' && m.times.length === 2; })"))
    ok(S, '몸무게 4.2kg', pg.evaluate("d => (S.weights || []).some(function (w) { return w.kg === 4.2 && w.date === d; })", D0))
    ok(S, '계획 할 일 「다음 진료 준비」', pg.evaluate("d => ((window.__T || {}).ds_proj_items || []).some(function (i) { return /다음 진료 준비/.test(i.title) && i.due_on === d; })", DP))
    ok(S, '결과 카드 5곳', pg.evaluate("() => { var r = document.getElementById('dsc-res'); return !!r && r.querySelectorAll('.dsc-rr').length === 5 && /5곳/.test(r.textContent); }"))
    pg.screenshot(path='/tmp/chain_res.png')
    pg.evaluate("() => { var b = document.querySelector('#dsc-res [data-r=undo][data-i=\"0\"]'); b && b.click(); }"); pg.wait_for_timeout(600)
    ok(S, '가계부 되돌리기 → 삭제 요청', pg.evaluate("() => (window.__OPS || []).some(function (o) { return o.collection === 'book' && o.deleted; })"))
    pg.evaluate("() => { var b = document.querySelector('#dsc-res [data-r=undo][data-i=\"2\"]'); b && b.click(); }"); pg.wait_for_timeout(500)
    ok(S, '투약 되돌리기 → 약 빠짐', pg.evaluate("() => !(S.meds || []).some(function (m) { return m.name === '(시험) 연고'; })"))
    pg.evaluate("() => { var b = document.querySelector('#dsc-res [data-r=close]'); b && b.click(); }")
    act('add-visit'); pg.wait_for_timeout(500)
    ok(S, '다음에는 지난번 고른 대로(빈칸을 채우는 줄은 꺼진 채로)', pg.evaluate("() => { var c = document.querySelector('[data-dsc-row=cal]'), m = document.querySelector('[data-dsc-row=med]'); return !!c && c.classList.contains('on') && !!m && !m.classList.contains('on'); }"))
    pg.fill('#viCost', '85000'); pg.wait_for_timeout(300)
    pg.evaluate("() => { var d = document.querySelector('.dsc'); var w = document.createElement('div'); w.id = 'dscShot'; w.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:var(--u-surf,#fff);padding:16px;overflow:auto'; w.appendChild(d.cloneNode(true)); document.body.appendChild(w); }")
    pg.screenshot(path='/tmp/chain_form.png'); pg.evaluate("() => document.getElementById('dscShot').remove()")
    pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
    # 수정 창에는 없음
    vid = pg.evaluate("() => ((S.visits || [])[0] || {}).id")
    act('edit-visit', v=vid); pg.wait_for_timeout(400)
    ok(S, '수정 창에는 함께 처리하기 없음', pg.evaluate("() => !document.querySelector('.dsc')"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
    # 검토(2026-11-26): 지난 날짜로 캘린더에 넣으려 하면 막음 · 같은 기록 덮어쓰기면 가계부에 두 번 남지 않음
    _old = (_dt.date.today() - _dt.timedelta(days=60)).isoformat()
    act('add-visit'); pg.wait_for_timeout(500)
    pg.fill('#viDate', _old); pg.fill('#viReason', '(시험) 지난 진료'); pg.wait_for_timeout(300)
    pg.evaluate("() => { var r = document.querySelector('[data-dsc-row=cal]'); if (r && !r.classList.contains('on')) document.querySelector('[data-dsc=cal]').click(); }"); pg.wait_for_timeout(200)
    ok(S, '지난 날짜면 캘린더 줄에 「지난 날짜」', pg.evaluate("() => /지난 날짜/.test((document.querySelector('[data-dsc-row=cal]') || {}).textContent || '')"))
    act('save-visit'); pg.wait_for_timeout(500)
    ok(S, '지난 날짜 캘린더면 저장 막음', pg.evaluate("() => !(S.visits || []).some(function (v) { return v.reason === '(시험) 지난 진료'; }) && !!document.querySelector('.dsc')"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
    n85 = pg.evaluate("() => (window.__OPS || []).filter(function (o) { return o.collection === 'book' && o.value && o.value.amount === 85000; }).length")
    act('add-visit'); pg.wait_for_timeout(500)
    pg.fill('#viDate', D0); pg.fill('#viReason', '(시험) 피부 진료'); pg.fill('#viHospital', '○○동물병원'); pg.fill('#viCost', '85000'); pg.wait_for_timeout(400)
    pg.evaluate("() => { ['cal', 'med', 'kg', 'plan'].forEach(function (k) { var r = document.querySelector('[data-dsc-row=' + k + ']'); if (r && r.classList.contains('on')) document.querySelector('[data-dsc=' + k + ']').click(); }); var l = document.querySelector('[data-dsc-row=ledger]'); if (l && !l.classList.contains('on')) document.querySelector('[data-dsc=ledger]').click(); }"); pg.wait_for_timeout(200)
    act('save-visit'); pg.wait_for_timeout(1200)
    ok(S, '같은 기록 덮어쓰기 → 가계부에 다시 남기지 않음', pg.evaluate("n => (window.__OPS || []).filter(function (o) { return o.collection === 'book' && o.value && o.value.amount === 85000; }).length === n", n85) and pg.evaluate("() => (S.visits || []).filter(function (v) { return v.reason === '(시험) 피부 진료'; }).length === 1"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} var r = document.getElementById('dsc-res'); r && r.remove(); }")
    # 못 남긴 곳이 있으면 결과 카드가 저절로 닫히지 않음
    ok(S, '못 남긴 곳이 있으면 결과 카드 유지(다시 남기기)', pg.evaluate("async () => { await DS_CHAIN.run([{ label: '시험', go: function () { return Promise.reject(new Error('시험 실패')); } }], {}); var r = document.getElementById('dsc-res'); var ok = !!r && !!r.querySelector('[data-r=retry]'); r && r.remove(); return ok; }"))
    # 사료 등록 → 가계부 구입비 · 다시 살 날
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-iact', 'f-add'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(500)
    ok(S, '사료 등록 창에 함께 처리하기', pg.evaluate("() => !!document.querySelector('.dsc[data-dsc-flow=\"pet.food\"]')"))
    pg.fill('#if-name', '(시험) 사료'); pg.fill('#if-g', '2000'); pg.fill('#if-k', '7000')
    pg.evaluate("() => { document.querySelector('[data-dsc=ledger]').click(); }"); pg.wait_for_timeout(150)
    pg.evaluate("() => { document.querySelector('[data-dsc=cal]').click(); }"); pg.wait_for_timeout(150)
    pg.fill('[data-dsc-row=ledger] [data-dsc-v=amt]', '32000')
    pg.evaluate("() => { var b = document.querySelector('[data-iact=f-save]'); b && b.click(); }"); pg.wait_for_timeout(1300)
    ok(S, '사료 저장 + 가계부 구입비 32,000원', pg.evaluate("() => (S.foods || []).some(function (f) { return f.name === '(시험) 사료'; }) && (window.__OPS || []).some(function (o) { return o.collection === 'book' && o.value && o.value.amount === 32000 && /사료 구입/.test(o.value.memo); })"))
    ok(S, '캘린더 「사료 구매」', pg.evaluate("() => ((window.__T || {}).ds_calendar_items || []).some(function (c) { return /사료 구매/.test(c.title); })"))
    pg.evaluate("() => { var r = document.getElementById('dsc-res'); r && r.remove(); }")
    # 가계부에서 넘어온 진료비면 가계부 줄 감춤
    pg.evaluate("() => localStorage.setItem('ds.chain.skip', JSON.stringify({ k: 'ledger', amt: 6080, at: Date.now() }))")
    act('add-visit'); pg.wait_for_timeout(500); pg.fill('#viCost', '6080'); pg.wait_for_timeout(400)
    ok(S, '가계부에서 넘어온 진료비 → 가계부 줄 감춤', pg.evaluate("() => !!document.querySelector('.dsc') && !document.querySelector('[data-dsc-row=ledger]')"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} localStorage.removeItem('ds.chain.skip'); }")
    # 설정: 처음 고를 때
    pg.evaluate("() => { var b = document.createElement('div'); b.innerHTML = DS_CHAIN.settingsHtml(); document.body.appendChild(b); b.querySelector('[data-dsc-mode=none]').click(); }"); pg.wait_for_timeout(200)
    act('add-visit'); pg.wait_for_timeout(500); pg.fill('#viCost', '1000'); pg.wait_for_timeout(400)
    ok(S, '설정 「아무것도 고르지 않기」 → 모두 꺼진 채로', pg.evaluate("() => !!document.querySelector('.dsc') && !document.querySelector('.dsc-row.on')"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} var c = document.querySelector('[data-dsc-mode=last]'); c && c.click(); }")
    # 미용
    pg.evaluate("() => DS_PET_GROOM.open('cut')"); pg.wait_for_timeout(500)
    pg.fill('#gr-cost', '30000'); pg.wait_for_timeout(400)
    ok(S, '미용비 → 가계부 줄', pg.evaluate("() => { var r = document.querySelector('[data-dsc-row=ledger]'); return !!r && /30,000원/.test(r.textContent); }"))
    pg.evaluate("() => { var b = document.querySelector('[data-gact=save]'); b && b.click(); }"); pg.wait_for_timeout(1200)
    ok(S, '미용비 가계부에', pg.evaluate("() => (window.__OPS || []).some(function (o) { return o.collection === 'book' && o.value && o.value.amount === 30000 && o.value.category === 'pet'; })"))
    # 접종
    act('add-vax'); pg.wait_for_timeout(500)
    pg.evaluate("() => { const k = document.getElementById('vaxKey'); if (k) { k.value = 'custom'; k.dispatchEvent(new Event('change', { bubbles: true })); } }"); pg.wait_for_timeout(150); pg.fill('#vaxName', '(시험) 종합백신'); pg.wait_for_timeout(200)
    ok(S, '접종: 다음 접종일 캘린더 줄 켜짐', pg.evaluate("() => { var r = document.querySelector('[data-dsc-row=cal]'); return !!r && r.classList.contains('on'); }"))
    nxt = pg.evaluate("() => document.getElementById('vaxNext').value")
    act('save-vax'); pg.wait_for_timeout(1200); pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
    ok(S, '접종 → 캘린더 「예방접종」', pg.evaluate("d => ((window.__T || {}).ds_calendar_items || []).some(function (c) { return /예방접종/.test(c.title) && c.day === d; })", nxt))

def baby_chain(pg):
    S = 'baby-한번에'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("() => localStorage.removeItem('ds.chain.v1')")
    if pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
        pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
    ok(S, '병원 창 열기', pg.evaluate("() => { var b = document.querySelector('[data-q=clinic]'); if (!b) { b = document.createElement('button'); b.setAttribute('data-q', 'clinic'); document.getElementById('view').appendChild(b); } b.click(); return true; }")); pg.wait_for_timeout(700)
    ok(S, '함께 처리하기 보임', pg.evaluate("() => !!document.querySelector('.dsc[data-dsc-flow=\"baby.clinic\"]')"))
    pg.evaluate("() => { document.querySelector('[data-dsc=ledger]').click(); }"); pg.wait_for_timeout(100); pg.evaluate("() => { document.querySelector('[data-dsc=cal]').click(); }"); pg.wait_for_timeout(200)
    pg.click('[data-save="1"]'); pg.wait_for_timeout(500)
    ok(S, '금액이 비면 막음', pg.evaluate("() => !!document.querySelector('.dsc')"))
    pg.fill('[data-dsc-row=ledger] [data-dsc-v=amt]', '15000'); pg.fill('#fMemo', '(시험) 감기')
    pg.click('[data-save="1"]'); pg.wait_for_timeout(1500)
    bk = pg.evaluate("() => (window.__OPS || []).filter(function (o) { return o.collection === 'book' && o.value && o.value.amount === 15000; }).map(function (o) { return o.value; })")
    ok(S, '가계부 의료·건강 15,000원 · 진료 내용 없음', len(bk) == 1 and bk[0]['category'] == 'health' and '감기' not in bk[0].get('memo', ''), str(bk))
    ok(S, '캘린더 「아기 병원 일정」', pg.evaluate("() => ((window.__T || {}).ds_calendar_items || []).some(function (c) { return c.title === '아기 병원 일정'; })"))
    pg.evaluate("() => { var r = document.getElementById('dsc-res'); r && r.remove(); var b = document.createElement('button'); b.setAttribute('data-q', 'vax'); document.getElementById('view').appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(700)
    ok(S, '접종: 다음 날짜가 없으면 캘린더 줄 숨김 · 옛 체크칸 없음', pg.evaluate("() => !document.querySelector('[data-dsc-row=cal]') && !document.getElementById('fCal')"))
    pg.fill('#fName', '(시험) 접종'); pg.fill('#fNext', '2027-01-15'); pg.wait_for_timeout(400)
    ok(S, '접종: 다음 날짜를 적으면 캘린더 줄', pg.evaluate("() => { var r = document.querySelector('[data-dsc-row=cal]'); return !!r && r.classList.contains('on'); }"))
    pg.click('[data-save="1"]'); pg.wait_for_timeout(1400)
    ok(S, '접종 → 캘린더 2027-01-15', pg.evaluate("() => ((window.__T || {}).ds_calendar_items || []).some(function (c) { return c.title === '아기 병원 일정' && c.day === '2027-01-15'; })"))
    pg.evaluate("() => { var r = document.getElementById('dsc-res'); r && r.remove(); var b = document.createElement('button'); b.setAttribute('data-chkdone', '2차'); document.getElementById('view').appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(700)
    ok(S, '검진 「받았습니다」 → 병원 창 · 검진 이름 · 함께 처리하기', pg.evaluate("() => /영유아 건강검진 2차/.test((document.getElementById('fMemo') || {}).value || '') && !!document.querySelector('.dsc[data-dsc-flow=\"baby.clinic\"]')"))

def pet_allergy(pg):
    # 알러지 쉽게 관리(2026-11-26): 0% 는 분석에서 뺌 · 성분을 눌러 추가/수정 · 한 창에서 찾기·추가·민감도·빼기
    S = 'pet-알러지'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); S.pet.allergies = ['소고기', '닭고기', '계란']; S.pet.custom = ['당근']; S.pet.allergyPct = { '소고기': 100, '닭고기': 30, '계란': 15, '당근': 0 }; save(); render(); }"); pg.wait_for_timeout(1000); clean(pg)
    pg.evaluate("() => { S.route = 'scan'; scanText = '소고기, 당근, 완두전분, 계란분말'; scanState = null; render(); paintScan(); }"); pg.wait_for_timeout(600)
    ok(S, '0%(검사 음성) 당근은 분석에서 뺌', pg.evaluate("() => !!document.querySelector('.ing.safe[data-v=\"당근\"]') && !document.querySelector('.ing.hit[data-v=\"당근\"]')"))
    ok(S, '요약 문장이 일치 성분과 맞음', pg.evaluate("() => /같은 성분이 2개/.test(document.getElementById('scanResult').textContent)"), pg.evaluate("() => document.getElementById('scanResult').textContent.slice(0, 300)"))
    ok(S, '분석 기준: 반응 있음 · 음성 제외', pg.evaluate("() => /반응 있음 3개 · 음성 1개 제외/.test(document.body.textContent)"))
    pg.evaluate("() => document.querySelector('.ing.safe[data-v=\"완두전분\"]').click()"); pg.wait_for_timeout(500)
    ok(S, '성분을 누르면 그 이름으로 추가 창', pg.evaluate("() => !!document.querySelector('#aeQ') && document.getElementById('aeQ').value === '완두전분' && !!document.querySelector('[data-ae=add][data-v=\"완두전분\"]')"))
    pg.evaluate("() => { var d = document.getElementById('modalIn'); var w = document.createElement('div'); w.id = 'aeShot'; w.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:var(--card,#fff);overflow:auto'; w.appendChild(d.cloneNode(true)); document.body.appendChild(w); }"); pg.screenshot(path='/tmp/ae_add.png'); pg.evaluate("() => document.getElementById('aeShot').remove()")
    pg.evaluate("() => document.querySelector('.ae-addb').click()"); pg.wait_for_timeout(500)
    ok(S, '추가 → 100% · 분석 다시 계산', pg.evaluate("() => (S.pet.custom || []).indexOf('완두전분') >= 0 && allergyPct('완두전분') === 100 && !!document.querySelector('.ing.hit[data-v=\"완두전분\"]')"))
    pg.evaluate("() => { var b = document.querySelector('[data-ae=pct][data-v=\"소고기\"][data-p=\"0\"]'); if (!b) { document.querySelector('[data-ae=toggle][data-v=\"소고기\"]').click(); } }"); pg.wait_for_timeout(200)
    pg.evaluate("() => document.querySelector('[data-ae=pct][data-v=\"소고기\"][data-p=\"0\"]').click()"); pg.wait_for_timeout(500)
    ok(S, '민감도 0% → 분석에서 빠짐 · 음성 묶음으로', pg.evaluate("() => allergyPct('소고기') === 0 && !document.querySelector('.ing.hit[data-p], .ing.hit[data-v=\"소고기\"]') && document.getElementById('aeBody').textContent.indexOf('검사 음성(0%) 2개') >= 0"))
    pg.evaluate("() => { var d = document.getElementById('modalIn'); var w = document.createElement('div'); w.id = 'aeShot'; w.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:var(--card,#fff);overflow:auto'; w.appendChild(d.cloneNode(true)); document.body.appendChild(w); }"); pg.screenshot(path='/tmp/ae_list.png'); pg.evaluate("() => document.getElementById('aeShot').remove()")
    pg.evaluate("() => { document.querySelector('[data-ae=toggle][data-v=\"닭고기\"]').click(); }"); pg.wait_for_timeout(200)
    pg.evaluate("() => document.querySelector('[data-ae=del][data-v=\"닭고기\"]').click()"); pg.wait_for_timeout(400)
    ok(S, '목록에서 빼기', pg.evaluate("() => petAllergens().indexOf('닭고기') < 0"))
    pg.evaluate("() => { var i = document.getElementById('aeQ'); i.value = '오리'; i.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(200)
    ok(S, '찾기: 목록에 있는 이름 제안', pg.evaluate("() => !!document.querySelector('.ae-sug [data-ae=add]') || !!document.querySelector('.ae-addb')"))
    # 사료 목록의 원재료가 모든 급여 기록의 기준
    pg.evaluate("() => { try { closeModal(true); } catch (e) {} S.pet.allergyPct['계란'] = 100; S.logs = S.logs || []; S.logs.push({ id: 'lgT', ts: new Date().toISOString(), type: '사료', name: '(시험) 사료A', amount: 10, unit: 'g', ingredients: '', reaction: [], note: '', risk: 0 }); save(); }")
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-iact', 'f-add'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(400)
    ok(S, '사료 등록 창에 원재료 칸', pg.evaluate("() => !!document.getElementById('if-ing')"))
    pg.fill('#if-name', '(시험) 사료A'); pg.fill('#if-g', '1000'); pg.fill('#if-k', '3500'); pg.fill('#if-ing', '계란, 쌀'); pg.wait_for_timeout(300)
    ok(S, '원재료를 넣으면 알러지 겹침 미리 보기', pg.evaluate("() => /계란/.test(document.getElementById('if-ing-hit').textContent)"))
    pg.evaluate("() => document.querySelector('[data-iact=f-save]').click()"); pg.wait_for_timeout(500)
    ok(S, '성분 없는 급여 기록도 사료 원재료로 분석', pg.evaluate("() => logRisk(S.logs.find(function (l) { return l.id === 'lgT'; })) >= 40"))
    pg.evaluate("() => { var f = S.foods.find(function (x) { return x.name === '(시험) 사료A'; }); var b = document.createElement('button'); b.setAttribute('data-iact', 'f-edit'); b.setAttribute('data-v', f.id); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(400)
    pg.fill('#if-ing', '쌀, 감자'); pg.evaluate("() => document.querySelector('[data-iact=f-save]').click()"); pg.wait_for_timeout(500)
    ok(S, '사료 원재료를 고치면 지난 기록 분석도 따라감(기록은 그대로)', pg.evaluate("() => { var l = S.logs.find(function (x) { return x.id === 'lgT'; }); return logRisk(l) < 40 && l.ingredients === '' && l.risk === 0; }"))
    pg.evaluate("() => { try { closeModal(true); } catch (e) {} S.route = 'profile'; render(); }"); pg.wait_for_timeout(500)
    ok(S, '설정: 알러지 추가 · 수정 단추 · 전체 목록은 접힘', pg.evaluate("() => !!document.querySelector('#view [data-ae=open]') && !!document.querySelector('details.allerg-all:not([open])')"))

def home_ql(pg):
    # 홈 한 줄 기록(2026-11-26): 가계부 「홈」의 입력 칸 → 가계부는 그 자리 · 육아는 육아 화면의 칸 채운 창(저장은 이용자)
    S = 'home-한줄'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(3500); clean(pg)
    if pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
        pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    ok(S, '홈에 한 줄 기록 칸 · 섞인 예시', pg.evaluate("() => { var s = document.querySelector('#ds-qa-slot[data-ex=mix]'); return !!s && !!s.querySelector('#ds-qa-in') && !!s.querySelector('[data-qa-ex=\"분유 120\"]'); }"))
    r = pg.evaluate("() => { var r = DS_QA.classify('분유 120'); return r.top.svc + '/' + r.ambiguous; }")
    ok(S, '「분유 120」 → 육아', r == 'baby/false', r)
    r = pg.evaluate("() => { var r = DS_QA.classify('분유 25,000원'); return r.top.svc + '/' + r.top.amt; }")
    ok(S, '「분유 25,000원」 → 가계부 지출', r == 'asset/25000', r)
    n0 = pg.evaluate("() => (window.__OPS || []).length")
    pg.fill('#ds-qa-in', '분유 120'); pg.press('#ds-qa-in', 'Enter')
    pg.wait_for_url('**/baby/**', timeout=8000); pg.wait_for_timeout(3500)
    ok(S, '육아 화면에서 수유 창 · 120 채움', pg.evaluate("() => { var m = document.getElementById('fMl'); return !!m && m.value === '120'; }"))
    ok(S, '넘긴 글은 한 번만(지움)', pg.evaluate("() => !localStorage.getItem('ds.baby.ql')"))
    ok(S, '저절로 저장하지 않음', pg.evaluate("() => !!document.querySelector('#sheet [data-save]')"))

def pet_checkup(pg):
    # 종합검진 결과 붙여 넣기(2026-11-26): 결과지 범위로 높음 · 낮음 · 기록과 함께 본 점 · 목표 · 수정 · 삭제(두 번)
    S = 'pet-검진'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); var d = Date.now(), D = 864e5; S.weights = [{ id: 'w1', date: new Date(d - 100 * D).toISOString().slice(0, 10), kg: 5.6 }, { id: 'w2', date: new Date(d - 20 * D).toISOString().slice(0, 10), kg: 6.0 }]; S.walks = []; for (var i = 0; i < 28; i++) S.walks.push({ id: 'k' + i, start: new Date(d - i * D).toISOString(), durationMin: 20 }); S.checkups = []; S.pet.name = '(예시) 콩이'; S.pet.species = 'dog'; S.onboarded = true; save(); S.route = 'report'; render(); }"); pg.wait_for_timeout(800); clean(pg)
    ok(S, '건강 보고서에 「결과 넣기」', pg.evaluate("() => !!document.querySelector('#view [data-ck=add]')"))
    pg.evaluate("() => document.querySelector('#view [data-ck=add]').click()"); pg.wait_for_timeout(500)
    txt = "검사일 | 2026-11-20\n몸무게 | 6.12 | kg\nBCS | 7 | /9\nALT | 85 | U/L | 10-125 |\nBUN | 31 | mg/dL | 7-27 | H\nCHOL | 390 | mg/dL | 110-320\nHb | 12.7 | g/dL | 13.1-20.5\nWBC\t10x9/L\t6\t12\t13.4\tHigh\nSDMA 12 ug/dL 0-14\n흉부 X-ray | 정상\n귀 | 귀지 많음\n이상한항목 | 3.2 | x"
    pg.fill('#ck-txt', txt); pg.wait_for_timeout(500)
    ok(S, '미리 보기 — 읽은 개수 · 높음 · 낮음', pg.evaluate("() => { var t = document.getElementById('ck-prev').textContent; return /11개 읽음/.test(t) && /높음 4/.test(t) && /낮음 1/.test(t) && /소견 1/.test(t); }"), pg.evaluate("() => document.getElementById('ck-prev').textContent.slice(0, 160)"))
    ok(S, '검사일을 글에서 읽음', pg.evaluate("() => document.getElementById('ck-date').value === '2026-11-20'"))
    ok(S, '저장 전에는 기록 없음', pg.evaluate("() => (S.checkups || []).length === 0"))
    pg.evaluate("() => document.querySelector('[data-ck=save]').click()"); pg.wait_for_timeout(900)
    ok(S, '검진 저장이 기기에도 남음', pg.evaluate("() => /\"checkups\":\\[\\{/.test(localStorage.getItem('pet.v1.u-demo') || '')"))
    ok(S, '저장 → 1건 · 몸무게 기록도(검사일)', pg.evaluate("() => S.checkups.length === 1 && S.weights.some(function (w) { return w.date === '2026-11-20' && w.kg === 6.12 && w.bcs === 7; })"))
    ok(S, '카드: 살펴볼 항목 수 · 묶음 칸', pg.evaluate("() => { var c = document.querySelector('.ck-card'); return !!c && /살펴볼 항목/.test(c.textContent) && c.querySelectorAll('.ck-g').length >= 5; }"))
    ok(S, '함께 본 점 — 활동량(BCS 7 · 지질)', pg.evaluate("() => /활동량/.test(document.querySelector('.ck-tips').textContent) && /20분/.test(document.querySelector('.ck-tips').textContent)"))
    pg.fill('#ck-walkGoal', '40'); pg.evaluate("() => document.querySelector('[data-ck=goal][data-v=walkGoal]').click()"); pg.wait_for_timeout(600)
    ok(S, '수의사와 정한 목표 40분 → 하루 20분 더', pg.evaluate("() => S.pet.walkGoal === 40 && /하루 20분 더/.test(document.querySelector('.ck-tips').textContent)"))
    pg.evaluate("() => document.querySelector('.ck-foot [data-ck=edit]').click()"); pg.wait_for_timeout(600)
    pg.evaluate("() => document.querySelector('[data-ck=del]').click()"); pg.wait_for_timeout(200)
    ok(S, '삭제 한 번 → 아직 안 지움', pg.evaluate("() => S.checkups.length === 1"))
    pg.evaluate("() => document.querySelector('[data-ck=del]').click()"); pg.wait_for_timeout(700)
    ok(S, '두 번 → 삭제', pg.evaluate("() => S.checkups.length === 0"))

def pet_vaxprev(pg):
    # 예방약 주기 고르기(2026-11-26): 이름에 심장사상충 → 매월로 짐작 · 단추로 바꿈 · 저장된 기록은 짐작으로 안 바꿈
    S = 'pet-예방약주기'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); render(); }"); pg.wait_for_timeout(800); clean(pg)
    pg.evaluate("() => vaxModal({ key: 'custom' })"); pg.wait_for_timeout(400)
    ok(S, '처음엔 숨김', pg.evaluate("() => document.getElementById('vaxPrev').hidden"))
    pg.evaluate("() => { const k = document.getElementById('vaxKey'); if (k) { k.value = 'custom'; k.dispatchEvent(new Event('change', { bubbles: true })); } }"); pg.wait_for_timeout(150); pg.fill('#vaxName', '심장사상충 예방'); pg.wait_for_timeout(300)
    ok(S, '이름 입력 → 단추 · 매월로 짐작', pg.evaluate("() => !document.getElementById('vaxPrev').hidden && document.getElementById('vaxMonths').value === '1' && document.querySelector('[data-vaxm=\"1\"]').classList.contains('on')"))
    ok(S, '다음 예정일 한 달 뒤', pg.evaluate("() => { var d = new Date(document.getElementById('vaxDate').value), n = new Date(document.getElementById('vaxNext').value); return (n - d) / 864e5 >= 28 && (n - d) / 864e5 <= 31; }"))
    pg.evaluate("() => document.querySelector('[data-vaxm=\"3\"]').click()"); pg.wait_for_timeout(200)
    ok(S, '3개월 고르면 바뀜', pg.evaluate("() => document.getElementById('vaxMonths').value === '3'"))
    pg.evaluate("() => closeModal()"); pg.wait_for_timeout(200)
    pg.evaluate("() => vaxModal({ id: 'old1', key: 'custom', name: '심장사상충예방', date: '2026-09-25', months: 12, nextDue: '2027-09-25' })"); pg.wait_for_timeout(400)
    ok(S, '저장된 기록은 짐작으로 안 바꿈(1년 그대로 · 단추는 보임)', pg.evaluate("() => document.getElementById('vaxMonths').value === '12' && document.getElementById('vaxNext').value === '2027-09-25' && !document.getElementById('vaxPrev').hidden"))
    pg.evaluate("() => closeModal()")

def pet_medx(pg):
    # 추가 투약(2026-11-26): 정해 둔 칸과 따로 · 투약률에 안 넣음 · 보고서 「추가 투약 n번」 · 취소
    S = 'pet-추가투약'
    pg.on('dialog', lambda d: d.accept())
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); var t = new Date(); var k = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); S.meds = [{ id: 'm1', name: '(예시) 피부약', dose: '1정', times: ['00:00', '23:59'], start: k }, { id: 'm2', name: '(예시) 눈약', dose: '1방울', times: ['00:01'], start: k }]; S.medLogs = []; save(); S.route = 'meds'; render(); }"); pg.wait_for_timeout(900); clean(pg)
    left0 = pg.evaluate("() => DS_PET_MEDS.today().filter(function (x) { return !x.done; }).length")
    ok(S, '「추가 투약 기록」 단추', pg.evaluate("() => !!document.querySelector('[data-act=med-extra]')"))
    pg.evaluate("() => document.querySelector('[data-act=med-extra]').click()"); pg.wait_for_timeout(500)
    ok(S, '창 · 약 두 개 중 첫 번째 골라 둠', pg.evaluate("() => document.querySelectorAll('#mdxMed .chip').length === 2 && document.querySelector('#mdxMed .chip.on').getAttribute('data-mdx') === 'm1'"))
    pg.evaluate("() => document.querySelector('[data-mdx=m2]').click()"); pg.evaluate("() => document.querySelector('[data-mdxw=\"수의사 지시\"]').click()")
    pg.fill('#mdxTime', '00:05'); pg.fill('#mdxMemo', '반 방울 더')
    ok(S, '저장 전 기록 없음', pg.evaluate("() => S.medLogs.length === 0"))
    pg.evaluate("() => document.querySelector('[data-act=med-extra-save]').click()"); pg.wait_for_timeout(700)
    ok(S, '저장 → 추가 투약 1건(눈약 · 이유)', pg.evaluate("() => S.medLogs.length === 1 && S.medLogs[0].extra && S.medLogs[0].medId === 'm2' && /수의사 지시 · 반 방울 더/.test(S.medLogs[0].why)"))
    ok(S, '정해 둔 칸은 그대로(남은 횟수 같음)', pg.evaluate("() => DS_PET_MEDS.today().filter(function (x) { return !x.done; }).length") == left0)
    ok(S, '오늘 목록에 「추가 투약」 줄', pg.evaluate("() => !!document.querySelector('.md-row.md-x') && /눈약/.test(document.querySelector('.md-row.md-x').textContent)"))
    ok(S, '투약률에 넣지 않음', pg.evaluate("() => DS_PET_MEDS.adherence(1).given === 0"))
    ok(S, '보고서에 「추가 투약 1번」', pg.evaluate("() => /추가 투약 1번/.test(DS_PET_MEDS.reportHtml(30))"))
    pg.evaluate("() => document.querySelector('.md-row.md-x [data-act=med-undo]').click()"); pg.wait_for_timeout(600)
    ok(S, '취소 → 지움', pg.evaluate("() => S.medLogs.length === 0"))

def pet_quickmenu(pg):
    # 기록 유형 선택(2026-11-27 대표 「기록 탭처럼」): 묶음 3개 · 색 동그라미 알약 12개 · 누르면 그 창/화면 · 화면만 옮기면 창 닫힘
    S = 'pet-기록유형'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); S.route = 'home'; render(); }"); pg.wait_for_timeout(1200); clean(pg)
    pg.evaluate("() => { S.pet = Object.assign(S.pet || {}, { name: '보리', species: 'dog' }); var o = document.getElementById('onb'); if (o) o.className = 'onb'; quickMenu(); }"); pg.wait_for_timeout(500)
    ok(S, '묶음 3개 · 알약 12개 · 색 아이콘', pg.evaluate("() => document.querySelectorAll('#sheet .ds-ipg').length === 3 && document.querySelectorAll('#sheet .qm-b').length === 12 && document.querySelectorAll('#sheet .qm-b .ds-ipi svg').length === 12"))
    pg.wait_for_timeout(400); pg.locator('#sheet').screenshot(path='/tmp/qm.png')
    pg.evaluate("() => [].filter.call(document.querySelectorAll('#sheet .qm-b'), function (b) { return /성분 분석/.test(b.textContent); })[0].click()"); pg.wait_for_timeout(400)
    ok(S, '화면만 옮기는 단추 → 창 닫힘 · 성분 분석', pg.evaluate("() => S.route === 'scan' && !document.getElementById('sheet').classList.contains('on')"))
    pg.evaluate("() => { S.route = 'home'; render(); quickMenu(); }"); pg.wait_for_timeout(300)
    pg.evaluate("() => [].filter.call(document.querySelectorAll('#sheet .qm-b'), function (b) { return /체중/.test(b.textContent); })[0].click()"); pg.wait_for_timeout(400)
    ok(S, '창을 여는 단추 → 체중 기록 창', pg.evaluate("() => document.getElementById('modal').classList.contains('on')"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} }")

def pet_train(pg):
    # 훈련 기록(2026-11-26): 고르기 · 결과 · 시간 → 저장(기기에도) · 훈련별 카드 · 줄 누르면 수정 · 직접 입력 · 삭제 두 번
    S = 'pet-훈련'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); S.trains = []; save(); S.route = 'train'; render(); }"); pg.wait_for_timeout(900); clean(pg)
    ok(S, '빈 화면 안내 · 기록 단추', pg.evaluate("() => !!document.querySelector('#view .tr-empty') && !!document.querySelector('#view [data-tr=add]')"))
    pg.evaluate("() => document.querySelector('#view [data-tr=add]').click()"); pg.wait_for_timeout(500)
    pg.evaluate("() => document.querySelector('[data-tr=save]').click()"); pg.wait_for_timeout(300)
    ok(S, '아무것도 안 고르면 저장 안 함', pg.evaluate("() => S.trains.length === 0"))
    pg.evaluate("() => { document.querySelector('[data-trk=sit]').click(); document.querySelector('[data-trr=good]').click(); document.querySelector('[data-trm=\"10\"]').click(); }")
    pg.evaluate("() => { document.querySelector('.tr-more').open = true; document.querySelector('[data-trw=간식]').click(); }"); pg.fill('#trReps', '12'); pg.fill('#trMemo', '손 신호로는 잘함')
    pg.evaluate("() => document.querySelector('[data-tr=save]').click()"); pg.wait_for_timeout(700)
    ok(S, '저장 → 앉아 · 잘함 · 10분 · 간식 · 12번', pg.evaluate("() => S.trains.length === 1 && S.trains[0].skill === 'sit' && S.trains[0].result === 'good' && S.trains[0].mins === 10 && S.trains[0].rew[0] === '간식' && S.trains[0].reps === 12"))
    ok(S, '기기에 저장됨', pg.evaluate("() => /\"trains\":\\[\\{/.test(localStorage.getItem('pet.v1.u-demo') || '')"))
    ok(S, '이번 주 1번 · 훈련별 카드 100%', pg.evaluate("() => /1번/.test(document.querySelector('.tr-kpi').textContent) && /100/.test(document.querySelector('.tr-skc .tr-pct').textContent)"))
    pg.evaluate("() => document.querySelector('#view [data-tr=add]').click()"); pg.wait_for_timeout(400)
    pg.fill('#trName', '(예시) 빵 하면 눕기'); pg.evaluate("() => document.querySelector('[data-trr=try]').click()"); pg.fill('#trMinIn', '7')
    pg.evaluate("() => document.querySelector('[data-tr=save]').click()"); pg.wait_for_timeout(700)
    ok(S, '직접 입력 → 따로 묶임 · 7분 · 다시', pg.evaluate("() => S.trains.length === 2 && S.trains.some(function (r) { return !r.skill && r.skillName === '(예시) 빵 하면 눕기' && r.mins === 7 && r.result === 'try'; }) && document.querySelectorAll('.tr-skc').length === 2"))
    # 여러 개 고르기(2026-11-27): 기다려 + 엎드려 + 직접 입력 → 세 줄 · 같은 묶음 · 이번 주 횟수는 한 번
    pg.evaluate("() => document.querySelector('#view [data-tr=add]').click()"); pg.wait_for_timeout(400)
    pg.evaluate("() => { document.querySelector('[data-trk=stay]').click(); document.querySelector('[data-trk=down]').click(); }"); pg.fill('#trName', '(예시) 하이파이브'); pg.evaluate("() => { document.querySelector('[data-trr=good]').click(); document.querySelector('[data-trm=\"15\"]').click(); }")
    ok(S, '여러 개 고르기 — 둘 다 켜진 채', pg.evaluate("() => document.querySelectorAll('#trSk .tr-pk.on').length === 2"))
    pg.evaluate("() => document.querySelector('[data-tr=save]').click()"); pg.wait_for_timeout(700)
    ok(S, '여러 개 → 훈련마다 한 줄 · 같은 묶음', pg.evaluate("() => { var g = S.trains.filter(function (r) { return r.grp; }); return S.trains.length === 5 && g.length === 3 && g.every(function (r) { return r.grp === g[0].grp && r.mins === 15 && r.result === 'good'; }) && g.some(function (r) { return r.skillName === '(예시) 하이파이브'; }); }"))
    ok(S, '이번 주 횟수 · 시간은 한 번으로(3번 · 32분)', pg.evaluate("() => { var t = PetTrain.stats(); return t.week === 3 && t.min === 32; }"), pg.evaluate("() => JSON.stringify([PetTrain.stats().week, PetTrain.stats().min])"))
    pg.evaluate("() => { S.trains = S.trains.filter(function (r) { return !r.grp; }); save(); render(); }"); pg.wait_for_timeout(300)
    pg.evaluate("() => document.querySelector('.tr-row').click()"); pg.wait_for_timeout(400)
    ok(S, '줄 누르면 수정 창', pg.evaluate("() => /수정/.test(document.querySelector('.m-head h3').textContent) && !!document.querySelector('[data-tr=del]')"))
    pg.evaluate("() => document.querySelector('[data-tr=del]').click()"); pg.wait_for_timeout(200)
    ok(S, '삭제 한 번 → 아직 안 지움', pg.evaluate("() => S.trains.length === 2"))
    pg.evaluate("() => document.querySelector('[data-tr=del]').click()"); pg.wait_for_timeout(500)
    ok(S, '두 번 → 삭제', pg.evaluate("() => S.trains.length === 1"))
    # 내 훈련 메뉴 등록(2026-11-27 대표 「메뉴 등록 가능하게」) · 한 줄 기록 「훈련 앉아 10분」
    pg.evaluate("() => document.querySelector('#view [data-tr=add]').click()"); pg.wait_for_timeout(400)
    pg.fill('#trName', '(예시) 빵 하면 눕기2'); pg.evaluate("() => document.querySelector('[data-trn]').click()"); pg.wait_for_timeout(200)
    ok(S, '「메뉴에 등록」 → 단추가 생기고 골라짐', pg.evaluate("() => { var b = document.querySelector('#trSk .tr-pc.on[data-trc=\"(예시) 빵 하면 눕기2\"]'); return !!b && (S.pet.trainSk || []).indexOf('(예시) 빵 하면 눕기2') >= 0 && !document.getElementById('trName').value; }"))
    pg.evaluate("() => { document.querySelector('[data-trr=ok]').click(); document.querySelector('[data-tr=save]').click(); }"); pg.wait_for_timeout(600)
    ok(S, '등록한 훈련으로 저장', pg.evaluate("() => S.trains.some(function (r) { return r.skillName === '(예시) 빵 하면 눕기2' && r.result === 'ok'; })"))
    pg.evaluate("() => document.querySelector('#view [data-tr=add]').click()"); pg.wait_for_timeout(400)
    ok(S, '다음에 열어도 내 훈련 단추가 그대로', pg.evaluate("() => !!document.querySelector('#trSk [data-trc=\"(예시) 빵 하면 눕기2\"]')"))
    pg.evaluate("() => document.querySelector('#trSk [data-trx=\"(예시) 빵 하면 눕기2\"]').click()"); pg.wait_for_timeout(200)
    ok(S, '× → 메뉴에서만 빠지고 기록은 그대로', pg.evaluate("() => !document.querySelector('#trSk [data-trc=\"(예시) 빵 하면 눕기2\"]') && (S.pet.trainSk || []).indexOf('(예시) 빵 하면 눕기2') < 0 && S.trains.some(function (r) { return r.skillName === '(예시) 빵 하면 눕기2'; })"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} }"); pg.wait_for_timeout(200)
    pg.evaluate("() => window.DS_LOCAL_CMD('훈련 앉아 10분')"); pg.wait_for_timeout(500)
    ok(S, '한 줄 「훈련 앉아 10분」 → 훈련 창 · 앉아 · 10분', pg.evaluate("() => !!document.querySelector('#trSk [data-trk=sit].on') && (document.getElementById('trMinIn') || {}).value === '10'"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} }")
    ok(S, '조합 분석 FIELDS 에 훈련', pg.evaluate("() => { var B = PetInsight.build(); return !!B && Object.keys(B.days).some(function (k) { return B.days[k].f.train; }); }"))

def pet_trash(pg):
    # 휴지통(2026-11-26): 어느 화면에서 지워도 휴지통으로 · 설정에 카드 · 복원 · 30일 지난 것 저절로 지움 · 비우기 두 번
    S = 'pet-휴지통'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); localStorage.removeItem('pet.trash.' + S.accountId); S.trains = [{ id: 'trx1', ts: new Date().toISOString(), skill: 'sit', result: 'good', mins: 5 }]; save(); S.route = 'train'; render(); }"); pg.wait_for_timeout(900); clean(pg)
    pg.evaluate("() => document.querySelector('.tr-row').click()"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('[data-tr=del]').click()"); pg.evaluate("() => document.querySelector('[data-tr=del]').click()"); pg.wait_for_timeout(600)
    ok(S, '훈련 기록 삭제 → 휴지통 1건', pg.evaluate("() => S.trains.length === 0 && PetTrash.count() === 1"))
    pg.evaluate("() => { S.route = 'profile'; render(); }"); pg.wait_for_timeout(600)
    ok(S, '설정에 휴지통 카드', pg.evaluate("() => /지운 기록 1건/.test((document.querySelector('[data-ptr=open]') || {}).textContent || '')"))
    pg.evaluate("() => document.querySelector('[data-ptr=open]').click()"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('[data-ptr=back]').click()"); pg.wait_for_timeout(700)
    ok(S, '복원 → 기록에 다시 · 휴지통 0건', pg.evaluate("() => S.trains.length === 1 && S.trains[0].id === 'trx1' && PetTrash.count() === 0"))
    ok(S, '복원한 기록은 지운 표시가 걷힘', pg.evaluate("() => !(S.tomb || {})['trains:trx1']"))
    pg.evaluate("() => { var k = 'pet.trash.' + S.accountId; localStorage.setItem(k, JSON.stringify([{ k: 'trains', pid: S.activePetId, v: { id: 'old1' }, at: Date.now() - 31 * 864e5 }])); }")
    ok(S, '30일 지난 사본은 저절로 지움', pg.evaluate("() => PetTrash.count() === 0 && (localStorage.getItem('pet.trash.' + S.accountId) || '') === '[]'"))
    pg.evaluate("() => { S.trains = []; save(); }")
    ok(S, '다른 길로 지워도 휴지통으로', pg.evaluate("() => PetTrash.count() === 1"))
    pg.evaluate("() => { try { closeModal(); } catch (e) {} S.route = 'profile'; render(); document.querySelector('[data-ptr=open]').click(); }"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('[data-ptr=clear]').click()"); pg.wait_for_timeout(200)
    ok(S, '비우기 한 번 → 아직 그대로', pg.evaluate("() => PetTrash.count() === 1"))
    pg.evaluate("() => document.querySelector('[data-ptr=clear]').click()"); pg.wait_for_timeout(400)
    ok(S, '두 번 → 비움', pg.evaluate("() => PetTrash.count() === 0"))

def ledger_lock(pg):
    # 잠금 화면 달력 · 「오늘」 결산 카드는 2026-11-28 대표 「지우자」로 화면에서 뺌(SLIM — 코드 · 이 기기 설정은 그대로)
    S = '가계부-잠금화면'
    pg.goto('https://galog.kr/ledger/?go=cal', wait_until='commit'); pg.wait_for_timeout(5000); clean(pg)
    ok(S, '캘린더에 「잠금 화면 달력 만들기」 없음 · 「+ 일정 추가」는 그대로', pg.evaluate("() => !document.querySelector('[data-lockcal]') && !!document.querySelector('[data-newcal]')"))
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    ok(S, '「오늘」에 결산 카드 없음', pg.evaluate("() => !document.querySelector('.gl-year')"))

def pet_vaxlist(pg):
    # 백신별 이력(2026-11-27): 목록엔 이름만 → 누르면 상세 창 · 「보호자가 직접 기록한 정보입니다」 늘 보임 · 회차 날짜 · 기록 줄 누르면 그 기록
    S = 'pet-백신목록'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); S.vax = [{ id: 'v1', key: 'dhpp', name: '종합백신', date: '2026-01-10', dose: 1 }, { id: 'v2', key: 'dhpp', name: '종합백신', date: '2026-02-10', dose: 2, hospital: '○○동물병원' }, { id: 'v3', key: 'rabies', name: '광견병', date: '2026-03-18', dose: 1 }]; save(); S.route = 'health'; render(); }"); pg.wait_for_timeout(900); clean(pg)
    ok(S, '목록은 이름 줄 2개 · 회차 칸 없음', pg.evaluate("() => document.querySelectorAll('#view .vx-row').length === 2 && !document.querySelector('#view .vx-list .vax-steps')"))
    pg.evaluate("() => document.querySelector('#view .vx-row[data-v=dhpp]').click()"); pg.wait_for_timeout(500)
    ok(S, '상세 창 · 직접 기록 안내', pg.evaluate("() => /보호자가 직접 기록한 정보입니다/.test(document.querySelector('.vx-own').textContent)"))
    ok(S, '회차 날짜가 비지 않음 · 기록 2줄', pg.evaluate("() => document.querySelectorAll('.vx-rec').length === 2 && /26\\.01\\.10/.test(document.querySelector('.vax-steps').textContent)"))
    pg.evaluate("() => document.querySelector('.vx-rec').click()"); pg.wait_for_timeout(500)
    ok(S, '기록 줄 → 그 기록 창', pg.evaluate("() => !!document.querySelector('#modal.on') && !document.querySelector('.vx-own')"))
    pg.screenshot(path='/tmp/vx2.png')

def pet_gpsask(pg):
    # 애플 5.1.1(iv)(2026-11-27): 산책 위치 안내 창은 「다음」 하나 · 건너뛰기/닫기 없음 · 바깥 누름 · Esc 로 안 닫힘 · 「다음」 → 산책 시작(위치 요청)
    S = 'pet-위치안내'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); try { localStorage.removeItem('ds.walkgps.pref'); } catch (e) {} window.__go = null; WalkGps.ask(function (g) { window.__go = g === true ? 'gps' : 'nogps'; }); }"); pg.wait_for_timeout(600)
    ok(S, '단추는 「다음」 하나', pg.evaluate("() => { var b = document.querySelectorAll('#modal.on .m-foot button'); return b.length === 1 && b[0].textContent.trim() === '다음'; }"))
    ok(S, '닫기 · 위치 없이 시작 없음', pg.evaluate("() => !document.querySelector('#modal.on .icon-btn.x') && !/위치 없이 시작|허용하고 시작/.test(document.querySelector('#modal').textContent)"))
    pg.evaluate("() => { document.getElementById('overlay').click(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }"); pg.wait_for_timeout(300)
    ok(S, '바깥 누름 · Esc 로 안 닫힘', pg.evaluate("() => !!document.querySelector('#modal.on [data-wg=yes]')"))
    pg.screenshot(path='/tmp/gpsask.png')
    pg.evaluate("() => document.querySelector('#modal.on [data-wg=yes]').click()"); pg.wait_for_timeout(300)
    ok(S, '「다음」 → 위치로 시작', pg.evaluate("() => window.__go === 'gps' && !document.querySelector('#modal.on [data-wg=yes]')"))

def ledger_recall(pg):
    # 지난 기록 떠올리기(2026-11-27 대표 「AI 없이 편의를 촘촘하게」): 같은 메모 2번 → 「자주 쓰는 기록」 칩 · 메모만 써도 금액 · 분류 채움 · 한 줄 기록도 내 분류 · 지난 두 달 같은 돈이면 고정비 권함(창만 엶)
    S = '가계부-지난기록'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=\"me\"]');b&&b.click();return 1})()"); pg.wait_for_timeout(700)
    def ym(n):
        import datetime
        d = datetime.date.today().replace(day=15)
        m = d.month - n; y = d.year
        while m < 1: m += 12; y -= 1
        return '%04d-%02d-15' % (y, m)
    def open_exp():
        pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-form', 'book:expense'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(700)
    def save(memo, amt, date, cat):
        open_exp(); pg.fill('#fAmt', amt); pg.fill('#fMemo', memo); pg.fill('#fDate', date); pg.evaluate("(c) => { var e = document.querySelector('#fCat'); e.value = c; e.dispatchEvent(new Event('change', { bubbles: true })); }", cat)
        pg.evaluate("() => { var c = document.querySelector('[data-pay=\"cash\"]'); c && c.click(); }")
        pg.click('[data-save="book"]'); pg.wait_for_timeout(1800); clean(pg)
    save('(시험) 동네 헬스장', '55000', ym(2), 'leisure'); save('(시험) 동네 헬스장', '55000', ym(1), 'leisure')
    open_exp()
    ok(S, '같은 메모 2번 → 「자주 쓰는 기록」 칩', pg.evaluate("() => !!document.querySelector('#rclRow [data-rcl]') && /동네 헬스장/.test(document.querySelector('#rclRow').textContent)"))
    pg.evaluate("() => document.querySelector('#rclRow [data-rcl]').click()"); pg.wait_for_timeout(300)
    ok(S, '칩 → 메모 · 금액 · 분류 채움 · 결제 수단은 걷어내 비움(저장은 안 함)', pg.evaluate("() => document.querySelector('#fMemo').value === '(시험) 동네 헬스장' && /55,000/.test(document.querySelector('#fAmt').value) && document.querySelector('#fCat').value === 'leisure' && document.querySelector('#fPay').value === '' && /채웠습니다/.test((document.querySelector('#rclHint')||{}).textContent||'') && !!document.querySelector('#sheetWrap:not([hidden])')"))
    pg.evaluate("() => { var x = document.querySelector('[data-x]') || document.querySelector('.sh-h button'); x && x.click(); }"); pg.wait_for_timeout(400)
    open_exp(); pg.fill('#fMemo', '(시험) 동네 헬스장'); pg.evaluate("() => document.querySelector('#fMemo').dispatchEvent(new Event('change', { bubbles: true }))"); pg.wait_for_timeout(300)
    ok(S, '메모만 써도 비어 있는 금액 · 분류를 지난번 값으로', pg.evaluate("() => /55,000/.test(document.querySelector('#fAmt').value) && document.querySelector('#fCat').value === 'leisure'"))
    pg.evaluate("() => { var x = document.querySelector('[data-x]') || document.querySelector('.sh-h button'); x && x.click(); }"); pg.wait_for_timeout(400)
    pg.evaluate("() => window.DS_LEDGER_QA({ svc: 'asset', act: 'expense', memo: '(시험) 동네 헬스장', cat: 'food', t: '(시험) 동네 헬스장' })"); pg.wait_for_timeout(500)
    ok(S, '한 줄 기록: 늘 남긴 분류 · 지난 금액이 먼저', pg.evaluate("() => document.querySelector('#fCat').value === 'leisure' && /55,000/.test(document.querySelector('#fAmt').value)"))
    pg.evaluate("() => document.querySelector('#fDate').value = '" + ym(0) + "'")
    pg.click('[data-save="book"]'); pg.wait_for_timeout(2600)
    ok(S, '지난 두 달 같은 돈 → 고정비 권함', pg.evaluate("() => !!document.querySelector('#dsc-res') && /고정비/.test(document.querySelector('#dsc-res').textContent)"))
    pg.screenshot(path='/tmp/fixoffer.png')
    pg.evaluate("() => document.querySelector('#dsc-res [data-o=yes]').click()"); pg.wait_for_timeout(900)
    ok(S, '「고정비로 등록」 → 이름 · 금액 · 결제일 채운 창만(저장 안 함)', pg.evaluate("() => document.querySelector('#fName') && document.querySelector('#fName').value === '(시험) 동네 헬스장' && /55,000/.test(document.querySelector('#fAmt').value) && document.querySelector('#fDay').value === '15' && !Object.keys(window.__ENT).some(function(k){ var e = window.__ENT[k]; return k.indexOf('assets/')===0 && e.value && e.value.name === '(시험) 동네 헬스장'; })"))

def care_next(pg):
    # 이어서 기록 · 지금 자주(2026-11-27): 저장 알림 뒤 이어 할 기록 단추(누르면 그 창만) · 시간대에 자주 누른 단추 줄 · 그만 보기
    S = '돌봄-이어서'
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(3500)
    pg.evaluate("() => { startSession({ id: 'u-demo', email: 'demo@example.com' }); var tb = {}; tb[DS_QUICK.bucket()] = { 'data-act=\"route\" data-v=\"groom\"': 5 }; localStorage.setItem('care.quick.use.tb', JSON.stringify(tb)); S.route = 'today'; render(); }"); pg.wait_for_timeout(900); clean(pg)
    ok(S, '영어판을 닫은 동안 머리줄 EN 단추 안 보임', pg.evaluate("() => ![].some.call(document.querySelectorAll('[data-ds-lang-flip]'), function (b) { return b.offsetParent !== null; })"))
    ok(S, '「지금 자주」 줄(대표 4개 밖 · 그루밍)', pg.evaluate("() => !!document.querySelector('.gq-now [data-nxq]') && /그루밍/.test(document.querySelector('.gq-now').textContent)"))
    pg.evaluate("() => document.querySelector('[data-qu*=\"quick-add\"]').click()"); pg.wait_for_timeout(600)
    pg.evaluate("() => { var x = document.querySelector('[data-act=\"close-sheet\"]'); x && x.click(); toast('기록했습니다 · (예시) 사료 40g'); }"); pg.wait_for_timeout(1400)
    ok(S, '저장 뒤 「이어서 기록」(물 · 대변)', pg.evaluate("() => { var n = document.querySelector('#gq-next'); return !!n && /물 기록/.test(n.textContent) && /대변 기록/.test(n.textContent); }"))
    pg.screenshot(path='/tmp/next.png')
    n0 = pg.evaluate("() => S.poops.length")
    pg.evaluate("() => { var b = [].filter.call(document.querySelectorAll('#gq-next [data-nxq]'), function (x) { return /대변/.test(x.textContent); })[0]; b.click(); }"); pg.wait_for_timeout(700)
    ok(S, '단추 → 대변 기록 창만(저장 안 함)', pg.evaluate("() => !document.querySelector('#gq-next') && (!!document.querySelector('#sheet.on') || !!document.querySelector('#modal.on'))") and pg.evaluate("() => S.poops.length") == n0)
    ok(S, '이어서 누른 것을 기억(물림 짝)', pg.evaluate("() => { var N = JSON.parse(localStorage.getItem('care.quick.use.nx') || '{}'); return Object.keys(N).length > 0; }"))
    pg.evaluate("() => { var x = document.querySelector('[data-act=\"close-sheet\"],[data-act=\"close-modal\"]'); x && x.click(); localStorage.setItem('ds.quick.last', JSON.stringify({ store: 'care.quick.use', key: 'data-act=\"quick-add\"', t: Date.now() })); toast('기록했습니다'); }"); pg.wait_for_timeout(1400)
    pg.evaluate("() => document.querySelector('#gq-next [data-nxoff]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("() => { localStorage.setItem('ds.quick.last', JSON.stringify({ store: 'care.quick.use', key: 'data-act=\"quick-add\"', t: Date.now() })); toast('저장했습니다'); }"); pg.wait_for_timeout(1400)
    ok(S, '「그만 보기」 뒤에는 안 보임', pg.evaluate("() => !document.querySelector('#gq-next')"))

def baby_last(pg):
    # 지난번 양(2026-11-27): 분유를 120ml 로 기록하면 다음 수유 창(분유)에 120 이 채워지고 안내 한 줄 · 고치면 안내 사라짐 · 모유로 바꾸면 그대로
    S = '육아-지난양'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    if pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
        pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
    def feed():
        pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-q', 'feed'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(600)
    feed(); pg.evaluate("() => document.querySelector('[data-seg=fk] [data-v=bottle]').click()"); pg.wait_for_timeout(200)
    ok(S, '처음엔 비어 있음', pg.evaluate("() => document.querySelector('#fMl').value === ''"))
    pg.fill('#fMl', '120'); pg.evaluate("() => [].filter.call(document.querySelectorAll('#sheet [data-save=\"1\"]'), function (b) { return b.offsetParent; })[0].click()"); pg.wait_for_timeout(1000); clean(pg)
    feed()
    ok(S, '다음 수유 창: 분유 · 120 · 안내', pg.evaluate("() => document.querySelector('[data-seg=fk] .on').getAttribute('data-v') === 'bottle' && document.querySelector('#fMl').value === '120' && !document.querySelector('#fMlHint').hidden"))
    pg.fill('#fMl', '90'); pg.wait_for_timeout(100)
    ok(S, '고치면 안내 사라짐', pg.evaluate("() => document.querySelector('#fMlHint').hidden && document.querySelector('#fMl').value === '90'"))
    pg.evaluate("() => document.querySelector('[data-seg=fk] [data-v=solid]').click()"); pg.wait_for_timeout(100)
    ok(S, '직접 고친 양은 종류를 바꿔도 그대로', pg.evaluate("() => document.querySelector('#fMl').value === '90'"))

def ledger_thing(pg):
    # 산 물건으로도 남기기 — 내 자산을 걷어내며 함께 닫음(2026-11-28 대표): 지출 창에 체크 칸 · 할부 칸이 없음
    S = '가계부-물건으로도'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-form', 'book:expense'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(700)
    ok(S, '지출 창에 「산 물건으로도 남기기」 · 할부 없음', pg.evaluate("() => !!document.querySelector('[data-save=\"book\"]') && !document.querySelector('#fThing') && !document.querySelector('#ipBox')"))

def senior(pg):
    """시니어(2026-11-27): 모실 분 등록 → 복용 약 → 복약 체크 → 혈압 저장 · 수정 · 삭제 두 번 → 새로 열어도 남음"""
    S = 'senior'
    pg.goto('https://galog.kr/senior/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    q = lambda js: pg.evaluate(js)
    if q("!!document.querySelector('#view [data-newp]')"):
        pg.click('#view [data-newp]'); pg.wait_for_timeout(300); pg.fill('#pName', '(예시) 어머니'); pg.click('[data-psave]'); pg.wait_for_timeout(800)
    ok(S, '모실 분 등록', q("() => DS_SENIOR.has()"))
    q("() => document.querySelector('#tabs [data-tab=\"set\"]').click()"); pg.wait_for_timeout(500)
    pg.click('.sn-tile[data-medset]'); pg.wait_for_timeout(300); pg.fill('#mName', '아침 약'); pg.fill('#mTimes', '8, 20'); pg.click('[data-madd]'); pg.wait_for_timeout(500)
    ok(S, '복용 약 추가(시각 08:00 · 20:00)', q("() => /08:00 · 20:00/.test(document.querySelector('#sheet').textContent)"))
    pg.click('#sheet [data-close]'); q("() => document.querySelector('#tabs [data-tab=\"dash\"]').click()"); pg.wait_for_timeout(500)
    ok(S, '대시보드 위젯 칸 · 오늘 복약 0/2', q("() => /0\\/2/.test((document.querySelector('[data-wg=\"med\"]') || {}).textContent || '')"))
    q("() => { var b = document.querySelector('[data-wg=\"med\"]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); }"); pg.wait_for_timeout(500)
    ok(S, '오늘 복약 줄 2개', q("() => document.querySelectorAll('.sn-med').length") == 2)
    pg.click('.sn-med'); pg.wait_for_timeout(500)
    ok(S, '복약 체크', q("() => document.querySelectorAll('.sn-med.on').length") == 1)
    rows = lambda: q("() => document.querySelectorAll('#view [data-ev]').length")
    q("() => document.querySelector('#tabs [data-tab=\"manage\"]').click()"); pg.wait_for_timeout(400); r0 = rows()
    q("() => document.querySelector('#tabs [data-tab=\"dash\"]').click()"); pg.wait_for_timeout(400)
    pg.click('.sn-quick [data-q="bp"]'); pg.wait_for_timeout(300); pg.fill('#fSys', '128'); pg.fill('#fDia', '82'); pg.click('#sheet [data-save]'); pg.wait_for_timeout(600)
    q("() => document.querySelector('#tabs [data-tab=\"manage\"]').click()"); pg.wait_for_timeout(400)
    ok(S, '혈압 저장 → 기록 목록에 보임', rows() == r0 + 1, '%s→%s' % (r0, rows()))
    q("() => [...document.querySelectorAll('#view [data-ev]')].find(b => /혈압/.test(b.textContent)).click()"); pg.wait_for_timeout(400)
    pg.fill('#fSys', '130'); pg.click('#sheet [data-save]'); pg.wait_for_timeout(500)
    ok(S, '수정 뒤 값 바뀜 · 수 그대로', rows() == r0 + 1 and q("() => /130\\/82/.test(document.querySelector('#view').textContent)"))
    pg.goto('https://galog.kr/senior/', wait_until='commit'); pg.wait_for_timeout(3500); clean(pg)
    q("() => document.querySelector('#tabs [data-tab=\"manage\"]').click()"); pg.wait_for_timeout(400)
    ok(S, '새로 열어도 기록 남음(이 기기 저장)', rows() == r0 + 1, 'rows %s' % rows())
    q("() => [...document.querySelectorAll('#view [data-ev]')].find(b => /혈압/.test(b.textContent)).click()"); pg.wait_for_timeout(400)
    pg.click('#sheet [data-del]'); pg.wait_for_timeout(300)
    ok(S, '삭제는 한 번 눌러서는 안 지움', rows() == r0 + 1)
    pg.click('#sheet [data-del]'); pg.wait_for_timeout(600)
    ok(S, '두 번 누르면 삭제', rows() == r0, '%s→%s' % (r0, rows()))
    q("() => document.querySelector('#tabs [data-tab=\"report\"]').click()"); pg.wait_for_timeout(500)
    ok(S, '통계 그림(원형 · 달력)', q("() => !!document.querySelector('.gr-rings') && !!document.querySelector('#view').textContent.match(/기록 달력/)"))
    # 한 줄 기록(2026-11-27): 칸 채운 창만 열고 저장은 이용자
    q("() => document.querySelector('#tabs [data-tab=\"dash\"]').click()"); pg.wait_for_timeout(400)
    ok(S, '한 줄 기록 칸', q("() => !!document.getElementById('ds-qa-in')"))
    def ql(t):
        pg.fill('#ds-qa-in', t); q("() => document.querySelector('#ds-qa button[type=submit]').click()"); pg.wait_for_timeout(400)
    ql('혈압 132/84 맥박 70')
    ok(S, '한 줄 · 혈압 → 칸 채움(저장 전)', q("() => document.getElementById('fSys').value === '132' && document.getElementById('fDia').value === '84' && document.getElementById('fPulse').value === '70'"))
    pg.click('#sheet [data-save]'); pg.wait_for_timeout(500)
    ql('공복 혈당 110'); ok(S, '한 줄 · 혈당 + 공복', q("() => document.getElementById('fMg').value === '110' && document.querySelector('[data-seg=when] .on').dataset.v === '공복'")); pg.click('#sheet [data-close]')
    ql('아침 약 드심'); ok(S, '한 줄 · 등록한 약 고름', q("() => document.getElementById('fMed') && document.getElementById('fMed').selectedOptions[0].textContent === '아침 약'")); pg.click('#sheet [data-close]')
    ql('점심 절반 드심'); ok(S, '한 줄 · 식사 끼니 · 양', q("() => document.querySelector('[data-seg=when] .on').dataset.v === '점심' && document.querySelector('[data-seg=amt] .on').dataset.v === '절반'")); pg.click('#sheet [data-close]')
    ql('내일 오후 2시 내과 진료'); ok(S, '한 줄 · 병원 일정 내일 14:00', q("() => { var d = new Date(); d.setDate(d.getDate() + 1); var k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); return document.getElementById('fD').value === k && document.getElementById('fT').value === '14:00' && /내과/.test(document.getElementById('fDept').value); }")); pg.click('#sheet [data-close]')
    ql('정형외과 진료비 15,000원'); ok(S, '한 줄 · 진료비 → 금액 · 마침', q("() => document.getElementById('fCost').value === '15,000' && document.getElementById('fDone').checked")); pg.click('#sheet [data-close]')
    ql('요양보호사 3시간 방문 목욕'); ok(S, '한 줄 · 방문 사람 · 분 · 한 일', q("() => document.getElementById('fWho').value === '요양보호사' && document.getElementById('fMins').value === '180' && !!document.querySelector('[data-multi=acts] .on')")); pg.click('#sheet [data-close]')
    ql('7시간 주무심 자주 깸'); ok(S, '한 줄 · 수면', q("() => document.getElementById('fH').value === '7' && document.querySelector('[data-seg=q] .on').dataset.v === '자주 깸'")); pg.click('#sheet [data-close]')
    # AI로 한 번에 입력
    q("() => document.querySelector('#tabs [data-tab=\"set\"]').click()"); pg.wait_for_timeout(400)
    ok(S, '설정 · 복약 알림 카드', q("() => !!document.querySelector('.sn-rem')"))
    q("() => document.querySelector('[data-bulk]').click()"); pg.wait_for_timeout(300)
    pg.fill('#snBulk', '```json\n{"혈압 기록":[{"시각":"2026-11-01 08:10","수축기":132,"이완기":84},{"시각":"2026-11-01 08:10","수축기":132,"이완기":84}],"혈당 기록":[{"시각":"2026-11-02 07:00","혈당":105,"측정 때":"공복"}],"병원 일정":[{"날짜":"2026-11-03 10:00","병원":"(예시) 동네 내과","진료비":12000}],"방문 기록":[{"시각":"2026-11-04 14:00","다녀가신 분":"큰딸","한 일":"말벗, 병원 동행"}],"하루 메모":[{"날짜":"2026-11-05"}]}\n```')
    q("() => document.querySelector('[data-bulkcheck]').click()"); pg.wait_for_timeout(300)
    ok(S, '한 번에 · 4건(같은 기록 1 · 필수 빠짐 1 제외)', q("() => /넣을 기록 4건/.test(document.getElementById('snBulkSum').textContent) && /이미 있어 뺀 기록 1건/.test(document.getElementById('snBulkSum').textContent) && /필수 칸이 없어 뺀 기록 1건/.test(document.getElementById('snBulkSum').textContent)"))
    q("() => document.querySelector('#tabs [data-tab=\"manage\"]').click()"); r1 = rows()
    q("() => document.querySelector('#tabs [data-tab=\"set\"]').click()"); pg.wait_for_timeout(300); q("() => document.querySelector('[data-bulk]').click()"); pg.wait_for_timeout(300)
    pg.fill('#snBulk', '{"혈압 기록":[{"시각":"2026-11-01 08:10","수축기":132,"이완기":84}],"혈당 기록":[{"시각":"2026-11-02 07:00","혈당":105}]}')
    q("() => document.querySelector('[data-bulkcheck]').click()"); pg.wait_for_timeout(300); q("() => document.querySelector('[data-bulkput]').click()"); pg.wait_for_timeout(600)
    ok(S, '한 번에 · 넣기 누르면 저장', q("() => { var st = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /^ds\\.senior\\.sum\\./.test(k))) || '{}'); return !!st.ppl; }"))
    ok(S, '휴대폰 알림용 목록(복약 시각)', q("() => { var k = Object.keys(localStorage).find(k => /^ds\\.senior\\.remind\\./.test(k)); var r = k && JSON.parse(localStorage.getItem(k)); return !!r && r.meds.length === 2 && r.meds[0].t === '08:00'; }"))


def baby_std(pg):
    # 또래 기준과 견주기(WHO 성장 기준 · 이 기기에서만) — 2026-11-27
    S = 'baby_std'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(1200)
    pg.evaluate("""() => new Promise(function (ok) { var t = new Date(); t.setHours(12, 0, 0, 0); var b = new Date(t.getTime() - 183 * 864e5), bk = b.getFullYear() + '-' + ('0' + (b.getMonth() + 1)).slice(-2) + '-' + ('0' + b.getDate()).slice(-2);
      var st = { kids: [{ id: 'k1', kind: 'baby', name: '(예시) 봄이', birth: bk, who: 'mom' }], cur: 'k1', ev: [{ id: 'g1', kid: 'k1', type: 'grow', t: t.getTime(), cm: 67.6, kg: 7.9 }] };
      var r = indexedDB.open('galog-baby', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { var tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(st, 'state:u-demo'); tx.oncomplete = function () { r.result.close(); ok(1); }; }; })""")
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-tab=report]'); b && b.click(); }"); pg.wait_for_timeout(700)
    ok(S, '성별 고르기 먼저', pg.evaluate("() => !!document.querySelector('[data-gsex=m]')"))
    pg.evaluate("() => document.querySelector('[data-gsex=m]').click()"); pg.wait_for_timeout(600)
    ok(S, '6개월 남아 키 67.6 · 몸무게 7.9 → 50번째쯤', pg.evaluate("() => { var t = [].map.call(document.querySelectorAll('.gr-ring svg text'), function (x) { return x.textContent; }).filter(function (x) { return /^\\d+$/.test(x); }).map(Number); return t.length === 2 && t.every(function (v) { return v >= 47 && v <= 53; }); }"))
    ok(S, '성별은 이 기기에만(기록장에 넣지 않음)', pg.evaluate("() => JSON.parse(localStorage.getItem('ds.baby.sex') || '{}').k1 === 'm'"))

def glw(pg, key):
    # 「오늘」 위젯(2026-11-28): 칸을 눌러 그 카드를 펼침(이미 펼쳐져 있으면 그대로)
    pg.evaluate("(k) => { var b = document.querySelector('[data-glw=\"' + k + '\"]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); }", key); pg.wait_for_timeout(400)

def notes(pg):
    # 말풍선 메신저(2026-11-28): 알림 주소로 열기 → 입력 줄 하나 · 엔터로 보내기 → 내 말풍선(오른쪽) → 이어 쓰면 같은 대화의 답글 → 해결로 표시
    S = 'notes'
    pg.goto('https://galog.kr/ledger/?note=' + 'book%7Cu-demo%7C%7Crec-qa', wait_until='commit'); pg.wait_for_timeout(5000); clean(pg)
    ok(S, '메신저 창 · 입력 줄 하나', pg.evaluate("() => !!document.querySelector('.nbar #nNew') && !!document.querySelector('.nbar [data-nsend]')"))
    pg.fill('#nNew', '(예시) 이 지출 확인 부탁드립니다'); pg.press('#nNew', 'Enter'); pg.wait_for_timeout(1500)
    ok(S, '엔터로 보내기 → 내 말풍선', pg.evaluate("() => { var b = document.querySelectorAll('.nbub.me'); return b.length === 1 && /확인 부탁/.test(b[0].textContent); }"))
    ok(S, '열린 대화 → 보내기는 답글로', pg.evaluate("() => { var s = document.querySelector('.nbar [data-nsend]'); return !!s && s.getAttribute('data-nsend') !== 'new' && !!document.querySelector('[data-nres][data-ndone=\"1\"]'); }"))
    pg.fill('#nNew', '(예시) 하나 더'); pg.click('.nbar [data-nsend]'); pg.wait_for_timeout(1500)
    ok(S, '두 번째 글도 같은 대화', pg.evaluate("() => document.querySelectorAll('.nbub.me').length === 2"))

def family(pg):
    # 건강 수첩 · 조부모 보기 · 올해 결산 · 장보기 목록 · 또래 기준(2026-11-27 대표 지시)
    S = 'family'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1200)
    pg.evaluate("""() => { var d = new Date(Date.now() + 3 * 864e5), k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      localStorage.setItem('ds.cross.v1', JSON.stringify({ baby: { k1: { name: '(예시) 봄이', kind: 'baby', at: Date.now(), days: {}, hb: [{ d: k, k: 'vax', t: '(예시) 접종' }] } } })); localStorage.removeItem('ds.hb.adult.u-demo'); localStorage.removeItem('ds.easy'); }""")
    pg.goto('https://galog.kr/ledger/?go=health', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    ok(S, '홈에 건강 수첩 · 육아 예정 접종', pg.evaluate("() => /예시. 접종/.test((document.getElementById('fam-health') || {}).innerText || '')"))
    pg.evaluate("() => document.querySelector('#fam-health [data-fam-add]').click()"); pg.wait_for_timeout(400)
    ok(S, '「+ 일정 추가」 → 등록한 프로필만(이름을 새로 적는 칸 없음)', pg.evaluate("() => { var g = [].map.call(document.querySelectorAll('#fam-sh [data-fam-go]'), function (x) { return x.getAttribute('data-fam-go'); }); return g.length === 1 && /^\\/baby\\/\\?kid=k1&add=clinic$/.test(g[0]) && !document.getElementById('famWho'); }"))
    pg.evaluate("() => document.querySelector('#fam-sh [data-fam-x]').click()")
    # 예전에 적어 둔 어른 일정은 그대로 보이고 고치기 · 지우기 가능
    pg.evaluate("() => { localStorage.setItem('ds.hb.adult.u-demo', JSON.stringify([{ id: 'a1', who: '나', k: 'check', d: '2030-01-05', at: Date.now() }])); }")
    pg.goto('https://galog.kr/ledger/?go=health', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    ok(S, '예전 어른 일정 → 이 기기에만 그대로', pg.evaluate("() => JSON.parse(localStorage.getItem('ds.hb.adult.u-demo') || '[]').length === 1"))
    pg.evaluate("() => { var b = document.querySelector('[data-fam-all]'); if (b) b.click(); else { var r = [].filter.call(document.querySelectorAll('#fam-health [data-fam-ed]'), function (x) { return 1; })[0]; r && r.click(); } }"); pg.wait_for_timeout(400)
    pg.evaluate("() => { var r = document.querySelector('#fam-sh [data-fam-ed]') || document.querySelector('#fam-health [data-fam-ed]'); r && r.click(); }"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('#fam-sh [data-fam-del]').click()"); pg.wait_for_timeout(200)
    ok(S, '삭제 한 번 → 아직 그대로', pg.evaluate("() => JSON.parse(localStorage.getItem('ds.hb.adult.u-demo') || '[]').length === 1"))
    pg.evaluate("() => document.querySelector('#fam-sh [data-fam-del]').click()"); pg.wait_for_timeout(500)
    ok(S, '두 번 → 삭제', pg.evaluate("() => JSON.parse(localStorage.getItem('ds.hb.adult.u-demo') || '[]').length === 0"))
    pg.evaluate("() => { localStorage.setItem('ds.easy', '1'); }"); pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    ok(S, '조부모 보기 → 가족 소식 먼저 · 나머지 접힘', pg.evaluate("() => !!document.querySelector('.fam-news') && !!document.querySelector('[data-easyall]') && !document.querySelector('.gl-todo')"))
    pg.evaluate("() => document.querySelector('[data-easyall]').click()"); pg.wait_for_timeout(500)
    glw(pg, 'todo')
    ok(S, '「전체 홈 보기」 → 나머지 펼침', pg.evaluate("() => !!document.querySelector('.gl-hero, .gl-todo')"))
    pg.evaluate("() => localStorage.removeItem('ds.easy')")
    pg.goto('https://galog.kr/ledger/?go=year', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    ok(S, '?go=year → 올해 결산 걷어냄(2026-11-28 대표) — 결산 화면으로 가지 않음', pg.evaluate("() => !document.querySelector('.yr-hero')"))
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=\"me\"]');b&&b.click();return 1})()"); pg.wait_for_timeout(600)
    pg.evaluate("() => document.querySelector('[data-newplan=shop]').click()"); pg.wait_for_timeout(500)
    pg.click('#sheet [data-save="plan"]'); pg.wait_for_timeout(1200)
    ok(S, '장보기 목록 만들기 → 목록 화면', pg.evaluate("() => !!document.getElementById('fQuick')"))
    pg.fill('#fQuick', '(시험) 우유, (시험) 계란'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1000)
    ok(S, '쉼표로 두 개 추가', pg.evaluate("() => document.querySelectorAll('[data-task]').length === 2"))
    pg.evaluate("() => document.querySelectorAll('[data-task]')[0].click()"); pg.wait_for_timeout(800)
    ok(S, '체크 → 산 것 1개', pg.evaluate("() => /산 것 1개/.test(document.getElementById('view').innerText)"))

def parent(pg):
    # 「오늘」 부모님 칸 · 건강 수첩 · 우리 가족 · 돌볼 가족 추가(2026-11-27 — 부모님 기록은 /senior/ 하나로)
    S = 'parent'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1200)
    pg.evaluate("() => { localStorage.removeItem('ds.senior.sum.u-demo'); localStorage.removeItem('ds.easy'); localStorage.setItem('ds.cross.v1', '{}'); }")
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    glw(pg, 'fam')
    ok(S, '「오늘」 우리 가족 카드 · 연결한 가족', pg.evaluate("() => /예시. 가족/.test((document.getElementById('fam-people') || {}).innerText || '')"))
    ok(S, '돌볼 가족이 없으면 반려동물 · 아이 · 부모님 단추', pg.evaluate("() => !!document.querySelector('.fam-empty [data-href=\"/senior/\"]')"))
    pg.evaluate("() => document.querySelector('#fam-people [data-fam-inv]').click()"); pg.wait_for_timeout(800)
    ok(S, '가족 초대 → 초대 링크', pg.evaluate("() => /login.html.mode=up&link=tok-demo/.test((document.getElementById('fam-invout') || {}).innerText || '')"))
    pg.evaluate("""() => { var d = new Date(Date.now() + 3 * 864e5), k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      localStorage.setItem('ds.senior.sum.u-demo', JSON.stringify({ at: Date.now(), ppl: [{ id: 'sp1', name: '(예시) 어머니', visit: '', bp: '128/82', wk: 3, next: [{ id: 'c1', d: k, t: '(예시) 동네 내과' }] }] })); }""")
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('.fam-prof [data-fam-pick=\"parent:sp1\"]'); b && b.click(); }"); pg.wait_for_timeout(600)
    ok(S, '「오늘」 프로필 칸에서 부모님을 고르면 그 분 한 줄 · 「열기」 → 그 분 화면', pg.evaluate("() => { var c = document.querySelector('.fam-prof .gpc'); var b = document.querySelector('.fam-prof [data-href=\"/senior/?p=sp1\"]'); return !!c && !!b && /128.82/.test(c.innerText) && /열기/.test(b.textContent); }"))
    glw(pg, 'health')
    ok(S, '건강 수첩에 부모님 병원 일정', pg.evaluate("() => /예시. 어머니 · .예시. 동네 내과/.test((document.getElementById('fam-health') || {}).innerText || '')"))
    pg.evaluate("() => document.querySelector('.fam-prof [data-fam-who]').click()"); pg.wait_for_timeout(300)
    ok(S, '「추가」 → 반려동물 · 아이 · 어르신 고르기', pg.evaluate("() => [].map.call(document.querySelectorAll('#fam-sh .pr-who b'), function (b) { return b.textContent; }).join(',') === '반려동물,아이,어르신'"))
    pg.goto('https://galog.kr/ledger/?go=parent', wait_until='commit'); pg.wait_for_timeout(3000)
    ok(S, '?go=parent → 부모님 화면', '/senior/' in pg.url, pg.url)

def parent_sync(pg):
    # 부모님 화면(/senior/) 계정 저장(시험 계정 · 날짜 전) — 동의 3개 뒤에만 서버, 끄면 서버 사본만 지움 · 「오늘」 요약 · ?p=
    S = 'parent-sync'
    pg.goto('https://galog.kr/senior/', wait_until='commit'); pg.wait_for_timeout(1000)
    pg.evaluate("""() => new Promise(function (ok) { localStorage.setItem('qa.early', '1'); localStorage.setItem('ds.early.v1', '1');
      var st = { ppl: [{ id: 'sp1', name: '(예시) 어머니', meds: [] }, { id: 'sp2', name: '(예시) 아버지', meds: [] }], cur: 'sp1', ev: [{ id: 'se1', p: 'sp2', t: Date.now() - 3600e3, type: 'bp', sys: 131, dia: 84 }] };
      var r = indexedDB.open('galog-senior', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { var tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(st, 'state:u-demo'); tx.oncomplete = function () { r.result.close(); ok(1); }; }; })""")
    pg.goto('https://galog.kr/senior/?p=sp2', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    ok(S, '?p=sp2 → 그 분 화면 · 주소 정리', pg.evaluate("() => /아버지/.test(document.getElementById('view').innerText + (document.querySelector('#kidbar, .gpc-tx') || {}).innerText) && !/p=/.test(location.search)"))
    ok(S, '「오늘」용 요약을 이 기기에', pg.evaluate("() => { var o = JSON.parse(localStorage.getItem('ds.senior.sum.u-demo') || '{}'); return (o.ppl || []).length === 2 && o.ppl[1].bp === '131/84'; }"))
    pg.evaluate("() => document.querySelector('#tabs [data-tab=\"set\"]').click()"); pg.wait_for_timeout(500)
    ok(S, '시험 계정 → 설정에 계정 저장 카드', pg.evaluate("() => !!document.querySelector('[data-snsync=on]')"))
    pg.evaluate("() => document.querySelector('[data-snsync=on]').click()"); pg.wait_for_timeout(400)
    pg.check('#snC1'); pg.check('#snC2'); pg.click('#sheet [data-snsync=go]'); pg.wait_for_timeout(500)
    ok(S, '동의 하나 빠지면 안 켜짐', pg.evaluate("() => !(window.__T.ds_parent_state || []).length"))
    pg.check('#snC3'); pg.click('#sheet [data-snsync=go]'); pg.wait_for_timeout(1800)
    ok(S, '동의 3개 → 계정에 저장', pg.evaluate("() => { var r = (window.__T.ds_parent_state || [])[0]; return !!r && r.payload.ps.length === 2 && r.payload.ev.length === 1 && !!r.consent_notice_at; }"))
    pg.evaluate("() => document.querySelector('#tabs [data-tab=\"dash\"]').click()"); pg.wait_for_timeout(400)
    pg.click('.sn-quick [data-q="bp"]'); pg.wait_for_timeout(300); pg.fill('#fSys', '128'); pg.fill('#fDia', '82'); pg.click('#sheet [data-save]'); pg.wait_for_timeout(3500)
    ok(S, '새 기록 → 계정에도', pg.evaluate("() => window.__T.ds_parent_state[0].payload.ev.length === 2"))
    pg.evaluate("() => document.querySelector('#tabs [data-tab=\"set\"]').click()"); pg.wait_for_timeout(500)
    pg.evaluate("() => document.querySelector('[data-snsync=off]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("() => document.querySelector('[data-snsync=off]').click()"); pg.wait_for_timeout(1500)
    ok(S, '끄기 → 계정 사본 지움 · 기기 기록 그대로', pg.evaluate("() => !window.__T.ds_parent_state.length && DS_SENIOR_HOOK.D().ev.length === 2"))
    pg.evaluate("() => { localStorage.removeItem('qa.early'); localStorage.removeItem('ds.early.v1'); }")

def care_center(pg):
    # 케어센터 전용관(준비 중) — 권한 없으면 문의 안내만, 권한이 있으면 종류 · 권한대로(2026-11-27)
    S = 'care-center'
    pg.goto('https://galog.kr/care/center/', wait_until='commit'); pg.wait_for_timeout(1000)
    pg.evaluate("() => localStorage.removeItem('qa.care')")
    pg.goto('https://galog.kr/care/center/', wait_until='commit'); pg.wait_for_timeout(3500); clean(pg)
    ok(S, '권한 없음 → 준비 중 · 접근 권한 없음 · 문의 단추', pg.evaluate("() => /접근 권한이 없습니다/.test(document.body.innerText) && !!document.querySelector('a[href*=\"open.kakao.com\"]') && !!document.querySelector('[data-cc-chat]')"))
    ok(S, '아이 · 반려동물 · 부모님 세 종류', pg.evaluate("() => document.querySelectorAll('.cc-kinds span').length === 3"))
    pg.evaluate("() => localStorage.setItem('qa.care', '1')")
    pg.goto('https://galog.kr/care/center/', wait_until='commit'); pg.wait_for_timeout(3500); clean(pg)
    ok(S, '권한 있음 → 센터 이름 · 아이 · 부모님 탭만', pg.evaluate("() => /하늘 돌봄센터/.test(document.body.innerText) && document.querySelectorAll('.cc-tabs button').length === 2"))
    ok(S, '아이: 등록 O · 수정 X', pg.evaluate("() => !!document.querySelector('[data-cc-la]') && !document.querySelector('[data-cc-pe]') && document.querySelector('.cc-l').disabled"))
    pg.evaluate("() => document.querySelector('[data-cc-la]').click()"); pg.wait_for_timeout(300)
    pg.fill('#ccB', '(예시) 낮잠 1시간'); pg.click('#cc-sh [data-cc-save]'); pg.wait_for_timeout(800)
    ok(S, '기록 저장 → 창 닫힘', pg.evaluate("() => !document.getElementById('cc-sh')"))
    pg.evaluate("() => document.querySelector('[data-cc-k=parent]').click()"); pg.wait_for_timeout(800)
    ok(S, '부모님: 보기만 → 단추 없음', pg.evaluate("() => !document.querySelector('[data-cc-la]') && !document.querySelector('[data-cc-pa]')"))
    pg.evaluate("() => localStorage.removeItem('qa.care')")

def care_pick(pg):
    # 반려동물 · 육아 고르기 줄 서로 보임 · ?kid= 로 그 아이 바로 · 약값 살림 연결(2026-11-27)
    S = 'care-pick'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(1200)
    pg.evaluate("""() => new Promise(function (ok) { localStorage.setItem('ds.cross.v1', JSON.stringify({ pet: { p9: { name: '(예시) 콩이', at: Date.now(), days: {} } } }));
      var st = { kids: [{ id: 'k1', kind: 'baby', name: '(예시) 봄이', birth: '2026-05-01', who: 'mom' }, { id: 'k2', kind: 'baby', name: '(예시) 여름이', birth: '2026-06-01', who: 'mom' }], cur: 'k1', ev: [] };
      var r = indexedDB.open('galog-baby', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { var tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(st, 'state:u-demo'); tx.oncomplete = function () { r.result.close(); ok(1); }; }; })""")
    pg.goto('https://galog.kr/baby/?kid=k2', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    ok(S, '?kid=k2 → 그 아이 기록장', pg.evaluate("() => /여름이/.test((document.querySelector('#kidbar .gpc-tx b') || {}).textContent || '') && !/kid=/.test(location.search)"), pg.evaluate("() => location.search + ' / ' + ((document.getElementById('kidbar') || {}).innerHTML || 'none').slice(0, 600)"))
    ok(S, '육아 고르기 줄에 반려동물도', pg.evaluate("() => !!document.querySelector('#kidbar [data-care-go=\"/pet/?pet=p9\"], #kidbar [data-fam-nav=\"/pet/?pet=p9\"]')"))
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-q', 'med'); b.hidden = true; document.body.appendChild(b); b.click(); }"); pg.wait_for_timeout(600)
    ok(S, '투약 기록 창에 「가계부 · 지출」 함께 처리', pg.evaluate("() => /가계부 · 지출/.test((document.querySelector('.sheet.on, #sheet') || document.body).innerText)"))

def care_first(pg):
    # 돌봄 위주 「오늘」 · 살림 이름 · 서로 보이는 고르기 줄 · 사업 공간 숨김(2026-11-27 대표 결정)
    S = 'care-first'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1200)
    pg.evaluate("""() => { localStorage.setItem('ds.cross.v1', JSON.stringify({ baby: { k1: { name: '(예시) 봄이', kind: 'baby', at: Date.now(), days: {} } }, pet: { p9: { name: '(예시) 콩이', at: Date.now(), days: {} } } })); localStorage.removeItem('qa.nobiz'); }""")
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    ok(S, '「오늘」 맨 위는 다른 화면과 같은 프로필 칸 · 고르기 줄 두 명 + 더하기', pg.evaluate("() => !!document.querySelector('.fam-prof .gpc') && document.querySelectorAll('.fam-prof [data-fam-pick^=\"baby:\"], .fam-prof [data-fam-pick^=\"pet:\"]').length === 2 && !!document.querySelector('.fam-prof [data-fam-who]')"))
    ok(S, '처음엔 「전체」(가족 기준 — 2026-12-03 「나」 없이 가족이 기본)', pg.evaluate("() => !!document.querySelector('.fam-prof .h5-all.on') || !document.querySelector('.fam-prof .h4-p.on:not(.h5-all)')"))
    pg.evaluate("() => document.querySelector('.fam-prof [data-fam-pick=\"baby:k1\"]').click()"); pg.wait_for_timeout(600)
    ok(S, '프로필을 고르면 「○○ 화면 ›」 → 그 아이 주소', pg.evaluate("() => !!document.querySelector('.fam-prof [data-href=\"/baby/?kid=k1\"]') && !!document.querySelector('.fam-where .fam-wgo') && document.querySelector('.fam-where .fam-wgo').getClientRects().length > 0"))
    pg.evaluate("() => document.querySelector('.fam-prof [data-fam-pick=\"pet:p9\"]').click()"); pg.wait_for_timeout(600)
    ok(S, '다른 가족을 고르면 그 가족으로 · 열기 주소도 바뀜', pg.evaluate("() => !!document.querySelector('.fam-prof [data-href=\"/pet/?pet=p9\"]') && /콩이/.test(document.querySelector('.fam-prof .gpc-tx b').textContent)"))
    ok(S, '홈에 서비스 네 칸 없음(2026-11-28 대표 「저 메뉴 지우자」)', pg.evaluate("() => !document.querySelector('.gl-svc')"))
    ok(S, '가계부 칸: 이번 달 지출 · 한 번 눌러 가계부로(2026-11-29 「한 번에」로 바뀐 뒤의 모양 — 예전 지출 카드 .gl-cost 는 없음)', pg.evaluate("() => { var b = document.querySelector('.gl-st[data-godash]'); return !!b && /가계부/.test(b.textContent) && /이번 달 지출/.test(b.textContent); }"))
    ok(S, '화면 글에 「살림」 서비스 이름 없음(2026-11-28 다시 「가계부」)', pg.evaluate("() => !/살림(?!살이)/.test(document.getElementById('view').innerText)"))
    pg.evaluate("() => { var b = document.getElementById('svBtn') || document.querySelector('.logo'); b && b.click(); }"); pg.wait_for_timeout(500)
    pg.wait_for_timeout(2500)
    ok(S, '로고를 누르면 「오늘」로(서비스 바꾸기 창 없음 — 2026-11-29)', pg.evaluate("() => (typeof S === 'undefined' || S.view === 'glance') && /\\/ledger\\//.test(location.pathname) && !document.querySelector('#sheet .gsw-glance')"))
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { try { closeSheet(); } catch (e) {} }")
    pg.evaluate("() => localStorage.setItem('qa.nobiz', '1')")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-spmanage', '1'); b.hidden = true; document.getElementById('view').appendChild(b); b.click(); }"); pg.wait_for_timeout(500)
    ok(S, '공간 관리 창이 열림', pg.evaluate("() => !!document.querySelector('#sheet [data-spnew=\"fam\"]')"))
    ok(S, '사업 없는 새 회원 → 「+ 사업」 없음', pg.evaluate("() => !document.querySelector('[data-spnew=\"store\"]') && !/사업 공간은/.test(document.body.innerText)"))
    pg.evaluate("() => localStorage.removeItem('qa.nobiz')")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-spmanage', '1'); b.hidden = true; document.getElementById('view').appendChild(b); b.click(); }"); pg.wait_for_timeout(500)
    ok(S, '사업을 쓰던 회원도 「+ 사업」 · 사업 줄 없음(2026-11-28 살림 정리)', pg.evaluate("() => !document.querySelector('#sheet [data-spnew=\"store\"]') && ![].some.call(document.querySelectorAll('#sheet .sprow'), function (r) { return !r.hidden && /사업/.test(r.innerText); })"))

def pickbar(pg):
    # 고르기 줄: 다른 서비스 대상 종류 이름이 다음 이름과 겹치지 않게(2026-11-27 대표 화면 지적)
    S = 'pickbar'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(1200)
    pg.evaluate("""() => new Promise(function (ok) { localStorage.setItem('ds.cross.v1', JSON.stringify({ pet: { p1: { name: '리즈', lab: '강아지', at: Date.now(), days: {} }, p2: { name: '탄', lab: '고양이', at: Date.now(), days: {} }, p3: { name: '비키', at: Date.now(), days: {} } } }));
      var st = { kids: [{ id: 'k1', kind: 'preg', name: '보리', due: '2027-01-20', who: 'dad' }], cur: 'k1', ev: [] };
      var r = indexedDB.open('galog-baby', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { var tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(st, 'state:u-demo'); tx.oncomplete = function () { ok(); }; }; })""")
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.screenshot(path='/tmp/pickbar.png')
    ov = pg.evaluate("""() => { var b = [].slice.call(document.querySelectorAll('.gpc-bar button')); if (b.length < 4) return 'few ' + b.length; for (var i = 1; i < b.length; i++) { var a = b[i - 1].getBoundingClientRect(), c = b[i].getBoundingClientRect(); if (a.right > c.left + 1 && a.top === c.top) return 'overlap ' + i; var sm = b[i - 1].querySelector('small'); if (sm && sm.getBoundingClientRect().right > a.right + 1) return 'label out ' + i; } return ''; }""")
    ok(S, '이름 · 종류가 겹치지 않음', not ov, ov)
    ok(S, '고르기 줄은 이름만 — 종류 딱지 없음(2026-11-28 대표)', pg.evaluate("() => /리즈/.test(document.querySelector('.gpc-bar').textContent) && !document.querySelector('.gpc-bar .gpb-lab')"))

def homeprof(pg):
    # 우리 가족 구성 → 「오늘」 구성(2026-11-27 대표 「처음 1회 물어 홈 구성 다르게 · 강강약약 · 나중에 변경 · 홈도 직접 편집」)
    S = 'homeprof'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(800)
    pg.evaluate("() => { localStorage.removeItem('ds.home.prof'); localStorage.removeItem('ds.dashedit.home'); localStorage.removeItem('ds.easy'); }")
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(5500); clean(pg)
    ok(S, '처음 「오늘」에 가족 구성 질문이 저절로 뜨지 않음(2026-11-28 대표)', pg.evaluate("() => !document.querySelector('#gde-ed.hp-ed')"))
    pg.evaluate("() => DS_HOMEPROF.ask(false)"); pg.wait_for_timeout(500)
    ok(S, '내 계정에서 열면 누구를 돌보시나요?', pg.evaluate("() => !!document.querySelector('#gde-ed.hp-ed') && document.querySelectorAll('.hp-op').length === 4"))
    pg.evaluate("() => { document.querySelector('[data-hp-r=couple]').click(); document.querySelector('[data-hp-r=pet]').click(); }"); pg.wait_for_timeout(200)
    pg.evaluate("() => document.querySelector('[data-hp-save]').click()"); pg.wait_for_timeout(1500)
    ok(S, '신혼부부 + 반려동물 → 서비스 네 칸은 그대로', pg.evaluate("() => !document.querySelector('.gl-svc') && !document.querySelector('.gl-svc-lo')"))
    # 대시보드 편집 걷어냄(2026-11-28 대표 「우리 가족 구성, 대시보드 편집은 지워 놔」): 단추 · 안내 없음, 숨겼던 카드도 다시 보임
    ok(S, '맨 아래 「우리 가족 구성」 · 「홈 편집」 없음 · 안내 없음', pg.evaluate("() => !document.getElementById('gde-foot') && !document.getElementById('gde-intro') && !document.querySelector('[data-hp-open],[data-gde-open]')"))
    ok(S, '숨김 없이 모든 칸이 보임', pg.evaluate("() => !document.querySelector('[data-gde-hidden]') && !!document.querySelector('[data-fold-label=\"건강 수첩\"]') && (!!document.querySelector('[data-fold-label=\"우리 가족\"]') || !!document.querySelector('.gl-frow, #fh-line'))"))
    ok(S, '「오늘」에 올해 결산 입구 없음(2026-11-28 대표)', pg.evaluate("() => !document.querySelector('[data-goyear]')"))
    pg.screenshot(path='/tmp/hp_parent.png', full_page=True)

def langfl(pg):
    # 머리줄 없는 화면(로그인)에도 맨 위 한국어 · English(2026-11-27 대표 「인스타로 들어가면 영어 — 상단에서 바꿀 수 있게」) — 로그인 안 한 새 창
    S = 'langfl'
    c2 = pg.context.browser.new_context(viewport={'width': 390, 'height': 844}, locale='en-US', service_workers='block'); c2.route('**/*', handler)
    p2 = c2.new_page(); p2.add_init_script("try { localStorage.setItem('ds-lang-pick', 'kr'); } catch (e) {}")
    p2.goto('https://galog.kr/login.html', wait_until='commit'); p2.wait_for_timeout(3500)
    p2.screenshot(path='/tmp/langfl.png')
    ok(S, '영어판 닫힘(2026-11-27 대표 「영어 일단 닫아 놔 — 전체에」) — 한국어 · English 단추 · 언어 고르기 창 없음', p2.evaluate("() => !document.getElementById('ds-langfl') && !document.getElementById('ds-langask') && ![].some.call(document.querySelectorAll('[data-ds-lang-flip],[data-ds-lang-to]'), e => e.offsetParent !== null)"))
    c2.close()

def stores(pg):
    # 앱 장터 단추(2026-11-27 출시 · 2026-11-28 새 소개 화면): App Store 단추 두 곳(첫 화면 · 맨 아래) — Google Play 는 공개 글에 쓰지 않음
    S = 'stores'
    pg.goto('https://galog.kr/welcome.html', wait_until='commit'); pg.wait_for_timeout(2500)
    ok(S, 'App Store 단추 두 곳 · 실제 주소 · Google Play 없음', pg.evaluate("() => { var a = [...document.querySelectorAll('[data-store]')]; return a.length === 2 && a.every(x => x.getAttribute('data-store') === 'ios' && /^https:\\/\\/apps\\.apple\\.com\\//.test(x.getAttribute('href'))) && !/Google Play/.test(document.body.textContent); }"))
    pg.evaluate("() => { GALOG_STORE.ios = 'https://apps.apple.com/kr/app/id000'; GALOG_STORE_PAINT(); }")
    pg.wait_for_timeout(300)
    ok(S, '주소를 바꾸면 두 단추 모두 바뀜', pg.evaluate("() => [...document.querySelectorAll('[data-store=ios]')].every(a => a.getAttribute('href') === 'https://apps.apple.com/kr/app/id000')"))

def famhall(pg):
    # 가족관(2026-11-27 대표): 만들기(동의) → 초대 → 글 · 사진 · 분류 → 말풍선 → 수정 → 지우기 두 번
    S = 'famhall'
    csp = open(str(ROOT / 'ledger' / 'index.html'), encoding='utf-8').read()
    ok(S, '가계부 화면이 서버에 올린 사진 주소(supabase.co)를 막지 않음(img-src)', bool(re.search(r"img-src[^;]*https://\*\.supabase\.co", csp)))
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(800)
    pg.evaluate("""() => { localStorage.setItem('qa.fam', '1'); localStorage.setItem('ds.home.prof', JSON.stringify({ roles: ['couple', 'kid', 'pet', 'parent'], at: 1 }));
      var d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), o = {};
      o.pet = { p1: { name: '(예시) 콩이', at: Date.now(), days: { [k]: { w: 35, wn: 2, n: 4 } } } };
      o.baby = { k1: { name: '(예시) 하늘', kind: 'baby', at: Date.now(), days: { [k]: { f: 6, sl: 11, n: 9 } }, hb: [{ d: k, k: 'vax', t: '(예시) 접종' }] } };
      o.ledger = { me: { name: '', at: Date.now(), days: { [k]: { s: 50000, p: 32000, b: 18000, h: 0 } } } };
      localStorage.setItem('ds.cross.v1', JSON.stringify(o));
      localStorage.setItem('ds.senior.sum.u-demo', JSON.stringify({ at: Date.now(), ppl: [{ id: 's1', name: '(예시) 어머니', visit: k, bp: '128/82', wk: 5, next: [] }] })); }""")
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(5500); clean(pg)
    glw(pg, 'fam')
    ok(S, '「오늘」에 가족관 카드 · 만들기', pg.evaluate("() => !!document.querySelector('#fam-hall [data-fh-new]')"))
    pg.evaluate("() => document.querySelector('#fam-hall [data-fh-new]').click()"); pg.wait_for_timeout(300)
    pg.evaluate("() => document.querySelector('[data-fh-ok]').click()"); pg.wait_for_timeout(300)
    ok(S, '동의 없이 못 만듦', pg.evaluate("() => !window.__FAM.FR.length"))
    pg.fill('#fhNew', '(예시) 우리 집'); pg.evaluate("() => { document.querySelectorAll('[data-fh-c]').forEach(x => x.checked = true); document.querySelector('[data-fh-ok]').click(); }"); pg.wait_for_timeout(1200)
    ok(S, '만들고 설정 화면 · 연결한 가족 초대 목록', pg.evaluate("() => window.__FAM.FR.length === 1 && document.querySelectorAll('[data-fh-invite]').length === 2"))
    pg.evaluate("() => document.querySelector('[data-fh-invite]').click()"); pg.wait_for_timeout(800)
    ok(S, '초대 → 동의 기다림', pg.evaluate("() => /동의 기다림/.test(document.getElementById('fh').textContent)"))
    pg.evaluate("() => document.querySelector('[data-fh-back]').click()"); pg.wait_for_timeout(500)
    ok(S, '피드 위 큰 글쓰기 상자 · 아래 「글 쓰기」 단추', pg.evaluate("() => !!document.querySelector('#fh .fh-sbox') && !!document.querySelector('#fh .fh-foot .fh-fab') && document.querySelectorAll('#fh .fh-sact button').length === 3"))
    ok(S, '「바로 나누기」 · 종류 칩 없음(2026-12-03 대표 「저거 삭제」)', pg.evaluate("() => !document.querySelector('#fh [data-fh-sug], #fh .fh-flt [data-fh-f]')"))
    pg.evaluate("() => document.querySelector('#fh .fh-sbox').click()"); pg.wait_for_timeout(300)
    ok(S, '글쓰기 화면 · 아래 큰 「올리기」', pg.evaluate("() => !!document.querySelector('#fh .fh-foot [data-fh-post]') && !!document.getElementById('fhBody')"))
    r = pg.evaluate("() => { var w = document.getElementById('fh'), b = w.getBoundingClientRect(); return { half: w.classList.contains('fh-half'), top: Math.round(b.top), h: innerHeight, post: w.querySelector('[data-fh-post]').getBoundingClientRect().bottom <= innerHeight + 1 }; }")
    ok(S, '글쓰기는 아래 절반쯤만 올라오는 창 — 뒤 화면이 보임(2026-12-03 대표)', r['half'] and r['top'] > r['h'] * 0.25 and r['post'], str(r))
    if os.environ.get('QA_SHOT'): pg.screenshot(path=os.environ['QA_SHOT'] + '3.png')
    pg.fill('#fhBody', '(예시) 오늘 콩이 산책 다녀왔습니다')
    pg.evaluate("() => document.querySelector('[data-fh-svc=pet]').click()"); pg.wait_for_timeout(200)
    ok(S, '분류 고른 뒤에도 글 남음', pg.evaluate("() => document.getElementById('fhBody').value.indexOf('산책') >= 0"))
    pg.set_input_files('#fhFile', files=[{'name': 'a.png', 'mimeType': 'image/png', 'buffer': bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082')}]); pg.wait_for_timeout(500)
    ok(S, '사진 미리 보기 1장', pg.evaluate("() => document.querySelectorAll('.fh-thumbs img').length === 1"))
    pg.evaluate("() => document.querySelector('[data-fh-post]').click()"); pg.wait_for_timeout(600)
    ok(S, '사진 확인 체크 없이는 안 올림', pg.evaluate("() => window.__FAM.FP().length === 0 && !!document.querySelector('[data-fh-k=photo]')"))
    pg.evaluate("() => document.querySelector('[data-fh-k=photo]').click()"); pg.wait_for_timeout(100)
    pg.evaluate("() => document.querySelector('[data-fh-post]').click()"); pg.wait_for_timeout(1500)
    ok(S, '올리기 → 글 · 사진(내 칸 경로) · 반려동물 딱지', pg.evaluate("() => { var p = window.__FAM.FP()[0]; return !!p && p.svc === 'pet' && p.photos.length === 1 && /^r[a-z0-9]+\\/u-demo\\/[a-z0-9]+\\.jpg$/.test(p.photos[0]) && !!document.querySelector('.fh-post .fh-grid img'); }"), pg.evaluate("() => JSON.stringify(window.__FAM.FP()[0] || null)"))
    pg.evaluate("() => document.querySelector('[data-fh-cm]').click()"); pg.wait_for_timeout(400)
    pg.fill('.fh-cin input', '(예시) 잘했네요'); pg.evaluate("() => document.querySelector('.fh-cin button').click()"); pg.wait_for_timeout(800)
    ok(S, '말풍선 남김 · 개수 1', pg.evaluate("() => document.querySelectorAll('.fh-bub').length === 1 && /말풍선 1/.test(document.querySelector('[data-fh-cm]').textContent)"))
    pg.screenshot(path='/tmp/famhall.png')
    pg.evaluate("() => document.querySelector('[data-fh-edit]').click()"); pg.wait_for_timeout(200)
    pg.fill('.fh-ed textarea', '(예시) 오늘 콩이 산책 40분'); pg.evaluate("() => document.querySelector('.fh-ed button').click()"); pg.wait_for_timeout(700)
    ok(S, '수정', pg.evaluate("() => /40분/.test(document.querySelector('.fh-txt').textContent)"))
    pg.evaluate("() => document.querySelector('[data-fh-pdel]').click()"); pg.wait_for_timeout(300)
    ok(S, '한 번 눌러서는 안 지움', pg.evaluate("() => window.__FAM.FP().length === 1"))
    pg.evaluate("() => document.querySelector('[data-fh-pdel]').click()"); pg.wait_for_timeout(900)
    ok(S, '두 번 → 글 지움 · 사진 저장소에서도 지움', pg.evaluate("() => window.__FAM.FP().length === 0 && (function (R) { var f = R.filter(function (x) { return !/\\.t\\.jpg$/.test(x); }); return f.length === 1 && R.length <= 2 && R.every(function (x) { return x === f[0] || x === f[0].replace(/\\.jpg$/, '.t.jpg'); }); })(window.__RM || [])"))   # 사진 + 작은 사진(2026-11-29 속도)
    # 기록 불러오기: 반려동물 오늘 기록 → 카드
    pg.evaluate("() => document.querySelector('[data-fh-write=pick]').click()"); pg.wait_for_timeout(300)
    ok(S, '기록 불러오기 · 반려동물 · 아이 · 가계부(어르신 없음 — 2026-11-28 종료)', pg.evaluate("() => { var t = document.getElementById('fh').textContent; return /\\(예시\\) 콩이/.test(t) && /\\(예시\\) 하늘/.test(t) && !/\\(예시\\) 어머니/.test(t) && /지출/.test(t); }"), pg.evaluate("() => document.getElementById('fh').textContent.slice(0, 300)"))
    pg.screenshot(path='/tmp/famhall_pick.png')
    pg.evaluate("() => document.querySelector('[data-fh-take=\"0:0\"]').click()"); pg.wait_for_timeout(300)
    ok(S, '고른 기록이 글쓰기에 카드로 · 분류 자동', pg.evaluate("() => !!document.querySelector('#fh .fh-att .fh-rc') && document.querySelector('[data-fh-svc=pet]').classList.contains('on')"))
    pg.evaluate("() => document.querySelector('[data-fh-post]').click()"); pg.wait_for_timeout(1200)
    ok(S, '반려동물 기록 카드 올림(건강 동의 필요 없음)', pg.evaluate("() => { var p = window.__FAM.FP()[0]; return !!p && p.card && p.card.svc === 'pet' && /산책/.test(JSON.stringify(p.card.nums)) && !!document.querySelector('.fh-post .fh-rc'); }"), pg.evaluate("() => JSON.stringify(window.__FAM.FP()[0] || null)"))
    # 아이 기록 → 민감정보 동의 · 보호자 확인
    pg.evaluate("() => document.querySelector('[data-fh-write=pick]').click()"); pg.wait_for_timeout(300)
    pg.evaluate("() => [].filter.call(document.querySelectorAll('[data-fh-take]'), b => /수유/.test(b.textContent))[0].click()"); pg.wait_for_timeout(300)
    ok(S, '아이 기록 → 보호자 확인 · 건강 동의 안내', pg.evaluate("() => !!document.querySelector('[data-fh-k=child]') && !!document.querySelector('#fh .fh-warn')"))
    pg.screenshot(path='/tmp/famhall_write.png')
    pg.evaluate("() => document.querySelector('[data-fh-k=child]').click()"); pg.evaluate("() => document.querySelector('[data-fh-post]').click()"); pg.wait_for_timeout(500)
    ok(S, '동의 전 올리면 민감정보 동의 화면', pg.evaluate("() => !!document.getElementById('fhSensCk') && window.__FAM.FP().length === 1"))
    pg.evaluate("() => document.querySelector('[data-fh-sensok]').click()"); pg.wait_for_timeout(300)
    ok(S, '체크 없이 동의 안 됨', pg.evaluate("() => !window.__FAM.sens()"))
    pg.evaluate("() => { document.getElementById('fhSensCk').checked = true; document.querySelector('[data-fh-sensok]').click(); }"); pg.wait_for_timeout(600)
    ok(S, '동의 뒤 글쓰기로 돌아옴 · 카드 그대로', pg.evaluate("() => window.__FAM.sens() && !!document.querySelector('#fh .fh-att .fh-rc') && !document.querySelector('#fh .fh-warn')"))
    pg.evaluate("() => document.querySelector('[data-fh-post]').click()"); pg.wait_for_timeout(1200)
    ok(S, '아이 기록 올림(child_ok)', pg.evaluate("() => { var p = window.__FAM.FP()[1]; return !!p && p.card.svc === 'baby' && p.flags.indexOf('child_ok') >= 0; }"))
    # 다른 가족 글 가리기
    pg.evaluate("() => { window.__FAM.add({ id: 'px', room: window.__FAM.FR[0].id, svc: 'all', body: '(예시) 가족 글', photos: [], at: new Date().toISOString(), author: '(예시) 가족', mine: false, can_del: true }); window.DS_FAMHALL && DS_FAMHALL.reload && DS_FAMHALL.reload(); }"); pg.wait_for_timeout(700)
    pg.evaluate("() => document.querySelector('[data-fh-hmenu=px]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("() => document.querySelector('[data-fh-hide=px][data-r=me]').click()"); pg.wait_for_timeout(700)
    ok(S, '가리기 → 가려진 글 표시 · 다시 보이기', pg.evaluate("() => !!document.querySelector('.fh-post.is-hid [data-fh-unhide]')"))
    pg.screenshot(path='/tmp/famhall2.png', full_page=False)
    pg.evaluate("() => document.querySelector('[data-fh-close]').click()"); pg.wait_for_timeout(500)
    ok(S, '닫으면 「오늘」 카드에 가족관 이름', pg.evaluate("() => /우리 집/.test(document.getElementById('fam-hall').textContent)"))
    pg.evaluate("() => localStorage.removeItem('qa.fam')")

def conds(pg):
    # 지병과 기록(2026-11-27 대표 「부모님 지병 · 반려동물 · 육아도 같은 로직」)
    S = 'conds'
    # 어르신(부모님) 부분은 2026-11-28 종료로 뺌
    # 반려동물
    pg.goto('https://galog.kr/pet/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    r = pg.evaluate("""() => { try { var D = 864e5, n = Date.now(); S.pet.conditions = ['만성 신장병']; S.waters = []; for (var i = 8; i < 37; i++) S.waters.push({ id: 'w' + i, ts: new Date(n - i * D).toISOString(), ml: 200 }); for (var j = 0; j < 7; j++) S.waters.push({ id: 'x' + j, ts: new Date(n - j * D - 3600e3).toISOString(), ml: 320 });
      var r = PetCond.res(); return r && r.card.length === 1 && r.card[0].obs.some(o => /마신 물/.test(o)) ? 'ok' : JSON.stringify(r); } catch (e) { return String(e); } }""")
    ok(S, '반려동물 · 만성 신장병 → 마신 물 흐름 참고', r == 'ok', r)
    ok(S, '반려동물 프로필에 지병 고르기 단추', pg.evaluate("() => { try { S.route = 'profile'; render(); } catch (e) {} return !!document.querySelector('[data-pet-cond]'); }"))
    # 육아
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(1000)
    pg.evaluate("""() => new Promise(function (ok) { var n = Date.now(), D = 864e5; var st = { kids: [{ id: 'k1', kind: 'baby', name: '(예시) 봄이', birth: '2025-06-01', who: 'mom', conds: ['열성 경련(이력)'] }], cur: 'k1', ev: [{ id: 't1', kid: 'k1', type: 'temp', t: n - D, c: 38.4 }, { id: 't2', kid: 'k1', type: 'temp', t: n - 2 * D, c: 38.6 }] };
      var r = indexedDB.open('galog-baby', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { var tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(st, 'state:u-demo'); tx.oncomplete = function () { ok(); }; }; })""")
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("() => { var b = document.querySelector('[data-tab=report]'); b && b.click(); }"); pg.wait_for_timeout(700)
    ok(S, '육아 · 열성 경련(이력) → 38℃ 이상 기록 참고', pg.evaluate("() => { var c = document.querySelector('.dc-rep'); return !!c && /38℃ 이상 체온/.test(c.textContent); }"), pg.evaluate("() => (document.querySelector('.dc-rep') || {}).textContent || 'none'"))

def shots(pg):
    # 화면 그림 모으기(디자인 점검용 — 시험 아님)
    S = 'shots'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(1000)
    pg.evaluate("""() => new Promise(function (ok) { var n = Date.now(), D = 864e5, H = 36e5, ev = [];
      for (var i = 0; i < 14; i++) { for (var j = 0; j < 6; j++) ev.push({ id: 'f' + i + j, kid: 'k1', type: 'bottle', t: n - i * D - j * 3 * H, ml: 120 + (j % 3) * 20 }); ev.push({ id: 'd' + i, kid: 'k1', type: 'diaper', t: n - i * D - 2 * H, kindD: 'pee' }); ev.push({ id: 's' + i, kid: 'k1', type: 'sleep', t: n - i * D - 10 * H, end: n - i * D - 4 * H, run: false }); }
      ev.push({ id: 'g1', kid: 'k1', type: 'grow', t: n - 20 * D, cm: 62, kg: 6.4 }); ev.push({ id: 'g2', kid: 'k1', type: 'grow', t: n - 2 * D, cm: 64, kg: 6.9 });
      var st = { kids: [{ id: 'k1', kind: 'baby', name: '(예시) 봄이', birth: new Date(n - 128 * D).toISOString().slice(0, 10), who: 'mom', sex: 'f' }], cur: 'k1', ev: ev };
      var r = indexedDB.open('galog-baby', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { var tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(st, 'state:u-demo'); tx.oncomplete = function () { ok(); }; }; })""")
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    for t in ['report', 'set', 'manage']:
        pg.evaluate("t => { var b = document.querySelector('[data-tab=' + t + ']'); b && b.click(); }", t); pg.wait_for_timeout(800)
        pg.screenshot(path='/tmp/shot_baby_%s.png' % t, full_page=True)
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    for t in ['report', 'settings']:
        pg.evaluate("t => { var b = document.querySelector('#tabs [data-tab=' + t + ']'); b && b.click(); }", t); pg.wait_for_timeout(1000)
        pg.screenshot(path='/tmp/shot_ledger_%s.png' % t, full_page=True)
    pg.evaluate("() => { var b = document.getElementById('acBtn') || document.querySelector('.ac-btn,[data-account]'); b && b.click(); }"); pg.wait_for_timeout(800)
    pg.screenshot(path='/tmp/shot_account.png')
    pg.evaluate("() => { document.querySelectorAll('[data-close],.x').forEach(x => { try { x.click(); } catch (e) {} }); var b = document.getElementById('bellBtn') || document.querySelector('[data-bell],#cb-bell'); b && b.click(); }"); pg.wait_for_timeout(1000)
    pg.screenshot(path='/tmp/shot_notif.png')
    pg.goto('https://galog.kr/senior/', wait_until='commit'); pg.wait_for_timeout(1000)
    pg.evaluate("""() => new Promise(function (ok) { var D = 864e5, n = Date.now(), ev = [];
      for (var i = 0; i < 20; i++) { ev.push({ id: 'b' + i, p: 'p1', type: 'bp', t: n - i * D, sys: 120 + (i % 5) * 3, dia: 78 }); ev.push({ id: 'm' + i, p: 'p1', type: 'meal', t: n - i * D, when: '점심', amt: i % 4 ? '다 드심' : '절반' }); if (i % 2) ev.push({ id: 'k' + i, p: 'p1', type: 'med', t: n - i * D, medId: 'md1', name: '아침 약', slot: '08:00' }); }
      ev.push({ id: 'v1', p: 'p1', type: 'visit', t: n - 3600e3, who: '큰딸', mins: 60, acts: ['말벗'] }); ev.push({ id: 'c1', p: 'p1', type: 'clinic', t: n + 3 * D, place: '(예시) 동네 내과', dept: '정기 진료' });
      var st = { ppl: [{ id: 'p1', name: '(예시) 어머니', rel: '어머니', birth: '1952-01-01', meds: [{ id: 'md1', name: '아침 약', times: ['08:00', '20:00'] }], conds: ['고혈압'] }], cur: 'p1', ev: ev };
      var r = indexedDB.open('galog-senior', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { var tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(st, 'state:u-demo'); tx.oncomplete = function () { ok(); }; }; })""")
    pg.goto('https://galog.kr/senior/', wait_until='commit'); pg.wait_for_timeout(4000); clean(pg)
    pg.screenshot(path='/tmp/shot_senior_dash.png', full_page=True)
    for t in ['manage', 'report', 'set']:
        pg.evaluate("t => { var b = document.querySelector('#tabs [data-tab=' + t + ']'); b && b.click(); }", t); pg.wait_for_timeout(700)
        pg.screenshot(path='/tmp/shot_senior_%s.png' % t, full_page=True)

def voice(pg):
    # 말로 명령하기(2026-11-27 대표): 들은 글 → 한 줄 기록 → 채운 창 → 「다음과 같이 읽었습니다」 확인 → 등록 · 취소 · 삭제
    S = 'voice'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(600)
    pg.evaluate("() => { localStorage.setItem('ds.home.prof', JSON.stringify({ roles: ['pet','couple'], at: 1 })); localStorage.setItem('ds.voice.ok', '1'); }")
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => { var w = document.getElementById('fam-sh'); if (w) w.remove(); }"); pg.wait_for_timeout(900)   # 돌볼 가족이 없으면 저절로 뜨는 추가 창을 닫고 봄(2026-11-28 — 창이 열린 동안 마이크는 숨김)
    ok(S, '마이크 단추(검색창 안 또는 오른쪽 가운데)', pg.evaluate("() => { var m = document.querySelector('#ds-qa-slot [data-qa-mic]'); if (m && m.offsetParent) return true; var b = document.getElementById('ds-vfab'); if (!b) return !window.DS_VOICE || !window.DS_VOICE.can(); var r = b.getBoundingClientRect(); return r.right >= innerWidth - 1 && r.top > innerHeight * 0.2 && r.bottom < innerHeight * 0.85; }"))
    n0 = pg.evaluate("() => Object.keys(window.__ENT || {}).length")
    pg.evaluate("() => DS_VOICE.run('쿠팡에서 화장실 용품 30,000원 카드로 샀어')"); pg.wait_for_timeout(2600)
    ok(S, '확인 창 · 읽은 칸(금액 · 메모 · 분류)', pg.evaluate("() => { var o = document.querySelector('.dsv-ov'); return !!o && /다음과 같이 읽었습니다/.test(o.textContent) && /30,000/.test(o.textContent) && /화장실 용품/.test(o.textContent) && /생활용품/.test(o.textContent) && /등록하시겠습니까/.test(o.textContent); }"))
    pg.screenshot(path='/tmp/voice_confirm.png')
    pg.evaluate("() => document.querySelector('.dsv-ov [data-v=no]').click()"); pg.wait_for_timeout(700)
    ok(S, '취소 → 창 닫힘 · 저장 안 됨', pg.evaluate("n => !document.querySelector('.dsv-ov') && document.getElementById('sheetWrap').hidden && Object.keys(window.__ENT || {}).length === n", n0))
    pg.evaluate("() => DS_VOICE.run('커피 4500원')"); pg.wait_for_timeout(2600)
    pg.evaluate("() => document.querySelector('.dsv-ov [data-v=yes]').click()"); pg.wait_for_timeout(1500)
    ok(S, '등록 → 저장됨', pg.evaluate("() => /저장/.test((document.getElementById('toast') || {}).textContent || '') && document.getElementById('sheetWrap').hidden"))
    pg.evaluate("() => DS_VOICE.run('커피 지워줘')"); pg.wait_for_timeout(2600)
    ok(S, '삭제 명령 → 「삭제하시겠습니까」', pg.evaluate("() => { var o = document.querySelector('.dsv-ov'); return !!o && /삭제하시겠습니까/.test(o.textContent); }"))
    pg.evaluate("() => document.querySelector('.dsv-ov [data-v=no]').click()"); pg.wait_for_timeout(500)
    pg.goto('https://galog.kr/pet/?preview=1', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    nm = pg.evaluate("() => (S.pets && S.pets[0] && S.pets[0].name) || ''")
    pg.evaluate("t => { var i = document.getElementById('ds-qa-in'); if (i) { i.value = t; document.getElementById('ds-qa').requestSubmit(); } else DS_LOCAL_CMD(t, false); }", nm + ' 간식'); pg.wait_for_timeout(1500)
    ok(S, '「이름 간식」 → 간식 칸 · 최근에 준 간식 바로', pg.evaluate("() => { var v = document.getElementById('ql-type-val'), r = document.getElementById('ql-recent'); return !!v && v.value === '간식' && !!r && /간식/.test(r.textContent); }"))
    pg.evaluate("() => { try { closeSheet && closeSheet(); } catch (e) {} try { closeModal && closeModal(true); } catch (e) {} }"); pg.wait_for_timeout(400)
    # 2026-11-27 대표 「리즈 밥인데 왜 간식이 선택되는지」: 「이름 밥」 → 사료 칸 · 지난번 사료 이름이 채워짐 · 최근에 준 사료가 바로 보임(한 번 더 누르지 않아도)
    pg.evaluate("() => { S.logs = (S.logs || []).concat([{ id: 'qa-f1', type: '사료', name: '(예시) 연어 사료', amount: 45, unit: 'g', ts: new Date(Date.now() - 60000).toISOString() }]); }")   # 미리 보기 예시 기록이 오늘 늦은 시각이라 가장 최근이 되게
    pg.evaluate("t => { var i = document.getElementById('ds-qa-in'); if (i) { i.value = t; document.getElementById('ds-qa').requestSubmit(); } else DS_LOCAL_CMD(t, false); }", nm + ' 밥'); pg.wait_for_timeout(1500)
    ok(S, '「이름 밥」 → 사료 칸 · 지난번 사료 이름 · 최근에 준 사료', pg.evaluate("() => { var v = document.getElementById('ql-type-val'), r = document.getElementById('ql-recent'), n = document.getElementById('ql-name'); return !!v && v.value === '사료' && !!r && /연어 사료/.test(r.textContent) && !!n && n.value === '(예시) 연어 사료'; }"))
    pg.evaluate("() => { try { closeSheet && closeSheet(); } catch (e) {} try { closeModal && closeModal(true); } catch (e) {} }"); pg.wait_for_timeout(400)
    for t in [nm + ' 산책 30분 기록해줘', nm + ' 대변 기록해줘', nm + ' 사료 40g']:
        pg.evaluate("t => DS_VOICE.run(t)", t); pg.wait_for_timeout(5000)
        print('   ', t, '→', pg.evaluate("() => { var o = document.querySelector('.dsv-ov'); var r = o ? o.textContent.replace(/\\s+/g, ' ').slice(0, 220) : ('창 없음 · ' + ((document.getElementById('ds-qa-msg') || {}).textContent || '') + ' / ' + ((document.getElementById('toast') || {}).textContent || '')); if (o) document.querySelector('.dsv-ov [data-v=no]').click(); return r; }"))
        pg.wait_for_timeout(600)
    pg.goto('https://galog.kr/senior/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    if pg.evaluate("!!document.querySelector('#view [data-newp]')"):
        pg.click('#view [data-newp]'); pg.wait_for_timeout(300); pg.fill('#pName', '(예시) 어머니'); pg.click('[data-psave]'); pg.wait_for_timeout(800)
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    if pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
        pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
    for url, t in [('https://galog.kr/baby/', '분유 120 먹였어'), ('https://galog.kr/baby/', '기저귀 대변')]:
        pg.goto(url, wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
        pg.evaluate("t => DS_VOICE.run(t)", t); pg.wait_for_timeout(5000)
        r = pg.evaluate("() => { var o = document.querySelector('.dsv-ov'); var r = o ? o.textContent.replace(/\\s+/g, ' ').slice(0, 200) : ('창 없음 · ' + ((document.getElementById('ds-qa-msg') || {}).textContent || '')); return r; }")
        print('   ', t, '→', r)
        ok(S, '「' + t + '」 확인 창', '다음과 같이 읽었습니다' in r)

def lastval(pg):
    # 새 기록 창을 최근 입력 값으로(2026-11-27 대표): 저장 → 새 창 다시 열면 이름 · 양 · 고른 단추가 채워짐, 금액 · 날짜 · 메모는 비움, 건강 수치는 흐린 힌트
    S = 'lastval'
    fire = "a => { var b = document.createElement('button'); b.setAttribute(a[0], a[1]); (document.getElementById('app') || document.body).appendChild(b); b.click(); b.remove(); }"
    pg.goto('https://galog.kr/pet/?preview=1', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("() => logSheet({})"); pg.wait_for_timeout(900)
    pg.evaluate("() => { var b = document.querySelector('#ql-seg [data-v=\"간식\"]'); if (b) b.click(); }"); pg.wait_for_timeout(200)
    pg.fill('#ql-name', '(시험) 간식 A'); pg.fill('#ql-amt', '30'); pg.click('[data-act="save-log"]'); pg.wait_for_timeout(900)
    pg.evaluate("() => logSheet({})"); pg.wait_for_timeout(1200)
    r = pg.evaluate("() => ({ name: document.getElementById('ql-name').value, amt: document.getElementById('ql-amt').value, type: document.getElementById('ql-type-val').value, bar: !!document.querySelector('.ds-lastbar') })")
    la = pg.evaluate("() => { var l = S.logs.filter(function (x) { return x.type === '간식' && x.amount != null; }).sort(function (a, b) { return new Date(b.ts) - new Date(a.ts); })[0]; return l ? String(l.amount) : ''; }")   # 양은 같은 종류의 가장 최근 기록(미리 보기 예시가 오늘 늦은 시각일 수 있음 — 2026-11-28)
    ok(S, '반려동물 밥 창: 이름 · 간식 채움 · 양은 같은 종류의 지난번 양 + 알림 줄', r['name'] == '(시험) 간식 A' and r['amt'] == la and r['type'] == '간식' and r['bar'], str(r) + ' 기대 양 ' + la)
    pg.evaluate("() => document.querySelector('.ds-lastbar button').click()"); pg.wait_for_timeout(200)
    ok(S, '「비우기」 → 이름 칸 비움', pg.evaluate("() => !document.getElementById('ql-name').value"))
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate(fire, ['data-form', 'book:expense']); pg.wait_for_timeout(800)
    cat0 = pg.evaluate("() => { var s = document.getElementById('fCat'); var o = [...s.options].map(x => x.value).filter(v => v && v !== s.value)[1]; s.value = o; s.dispatchEvent(new Event('change', {bubbles:true})); return o; }")
    pg.fill('#fAmt', '7777'); pg.fill('#fMemo', '(시험) 최근 값'); pg.click('[data-save="book"]'); pg.wait_for_timeout(1500)
    pg.evaluate(fire, ['data-form', 'book:expense']); pg.wait_for_timeout(1300)
    r = pg.evaluate("() => ({ cat: document.getElementById('fCat').value, amt: document.getElementById('fAmt').value, memo: document.getElementById('fMemo').value })")
    ok(S, '살림 지출 창: 분류 그림 단추도 같은 것으로', pg.evaluate("c => { var s = document.getElementById('fCat'); var t = s.options[s.selectedIndex].textContent.trim(); var on = [...document.querySelectorAll('#sheet .on, #sheet [aria-pressed=true]')].map(x => x.textContent.trim()); return on.some(x => x.indexOf(t) >= 0) || !document.querySelector('#sheet .fld select + *'); }", cat0))
    ok(S, '살림 지출 창: 분류는 최근 값 · 금액 · 메모는 비움', r['cat'] == cat0 and not r['amt'] and not r['memo'], str(r) + ' / ' + str(cat0))
    # 어르신(부모님) 혈압 부분은 2026-11-28 종료로 뺌

def qacard(pg):
    # 한 줄 기록 카드 안에 엉뚱한 단추가 없는지(2026-11-27 대표 지적 — 입력 칸 옆 빈 「?」 단추)
    S = 'qacard'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(600)
    pg.evaluate("() => localStorage.setItem('ds.home.prof', JSON.stringify({ roles: ['pet','couple'], at: 1 }))")
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(5000); clean(pg)
    pg.evaluate("() => { var w = document.getElementById('fam-sh'); if (w) w.remove(); }"); pg.wait_for_timeout(900)   # 돌볼 가족이 없으면 저절로 뜨는 추가 창을 닫고 봄(2026-11-28 — 창이 열린 동안 마이크는 숨김)
    ok(S, '입력 칸 줄에는 입력 칸과 「기록」 단추만', pg.evaluate("() => { var f = document.getElementById('ds-qa'); if (!f) return false; var bad = [...f.querySelectorAll('button, details, summary')].filter(b => b.offsetParent && !/기록|사진|말|마이크/.test((b.textContent || '') + (b.getAttribute('aria-label') || ''))); return bad.length === 0; }"))
    pg.evaluate("() => { var s = document.getElementById('ds-qa-slot'); var r = s.getBoundingClientRect(); window.scrollBy(0, r.top + r.height / 2 - innerHeight / 2); }"); pg.wait_for_timeout(1500)
    ok(S, '마이크 단추가 「기록」 단추를 가리지 않음', pg.evaluate("() => { var b = document.getElementById('ds-vfab'); if (!b || b.hidden) return true; var r = b.getBoundingClientRect(); return ![...document.querySelectorAll('#ds-qa button, #ds-qa input')].some(x => { var q = x.getBoundingClientRect(); return q.width && !(q.right <= r.left || q.left >= r.right || q.bottom <= r.top || q.top >= r.bottom); }); }"))
    pg.screenshot(path='/tmp/qacard.png')

def livebar(pg):
    # 산책 중 다른 화면 아래 띠(2026-11-27 대표 「돌아가기 · 종료하기 둘 다」): 살림 화면에서 띠 · 두 단추 · 종료 주소
    S = 'livebar'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(600)
    pg.evaluate("() => { localStorage.setItem('ds.home.prof', JSON.stringify({ roles: ['pet'], at: 1 })); localStorage.setItem('ds-live-pet', JSON.stringify({ start: new Date(Date.now() - 125000).toISOString(), gps: true, bg: false })); }")
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    ok(S, '살림 화면에 산책 띠', pg.evaluate("() => !!document.querySelector('#ds-live .lv')"))
    ok(S, '돌아가기 · 산책 종료 두 단추', pg.evaluate("() => { var a = document.querySelectorAll('#ds-live .bt a'); return a.length === 2 && /돌아가기/.test(a[0].textContent) && /\\/pet\\/\\?walk=go$/.test(a[0].getAttribute('href')) && /산책 종료/.test(a[1].textContent) && /walk=end/.test(a[1].getAttribute('href')); }"))
    pg.evaluate("() => document.querySelectorAll('body *').forEach(d => { if (!d.closest('#ds-live') && getComputedStyle(d).zIndex === '2147483000') d.style.display = 'none'; })"); pg.wait_for_timeout(300); pg.locator('#ds-live').screenshot(path='/tmp/livebar.png')
    ok(S, '「돌아가기」는 고르는 창을 거치지 않고 바로 반려동물 화면으로', pg.evaluate("() => document.querySelector('#ds-live .bt a.go').hasAttribute('data-care-direct')"))
    pg.evaluate("() => { var d = document.createElement('div'); d.id = 'ds-cp'; document.body.appendChild(d); }"); pg.wait_for_timeout(200)
    ok(S, '「누구를 돌보시나요?」 창이 떠 있으면 띠는 숨음', pg.evaluate("() => getComputedStyle(document.getElementById('ds-live')).display === 'none'"))
    pg.evaluate("() => document.getElementById('ds-cp').remove()"); pg.wait_for_timeout(200)
    pg.evaluate("() => document.querySelector('#ds-live [data-fold]').click()"); pg.wait_for_timeout(400)
    ok(S, '「접기」를 누르면 작은 알약으로 줄어듦(단추 두 개는 숨김)', pg.evaluate("() => !!document.querySelector('#ds-live .pill') && !document.querySelector('#ds-live .bt') && /산책 진행 중/.test(document.querySelector('#ds-live .pill').textContent)"))
    pg.locator('#ds-live').screenshot(path='/tmp/livebar-fold.png')
    ok(S, '알약 높이 44 이상 · 화면 안', pg.evaluate("() => { var r = document.querySelector('#ds-live .pill').getBoundingClientRect(); return r.height >= 44 && r.right <= innerWidth && r.left >= 0; }"))
    pg.reload(wait_until='commit'); pg.wait_for_timeout(3500)
    ok(S, '새로 열어도 접힌 채', pg.evaluate("() => !!document.querySelector('#ds-live .pill')"))
    pg.evaluate("() => document.querySelector('#ds-live .pill').click()"); pg.wait_for_timeout(400)
    ok(S, '알약을 누르면 다시 펼쳐짐', pg.evaluate("() => document.querySelectorAll('#ds-live .bt a').length === 2"))
    pg.evaluate("() => { localStorage.removeItem('ds-live-pet'); localStorage.removeItem('ds.live.fold'); }")

def who(pg):
    # 누구를 위한 지출(2026-11-28 — /datasmith-who.js): 시험 계정만(12/16 전) · 메모 이름으로 짐작 · 저장 때만 이 기기에 · 대상별 합계 · 수정 · 돌봄 화면 카드 · 메뉴 정리
    S = '살림-누구를 위한'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(800)
    pg.evaluate("() => { localStorage.setItem('ds.early.v1', '1'); localStorage.removeItem('ds.who.u-demo'); localStorage.removeItem('ds.salim.used.u-demo'); }")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    pg.evaluate("() => { window.DS_EARLY = { on: () => true, check: () => Promise.resolve(true) }; }")
    ok(S, '살림 화면에 DS_WHO', pg.evaluate("() => !!window.DS_WHO"))
    pg.evaluate("() => { DS_CROSS.put('pet', 'qp1', { name: '(시험)콩이', days: {} }); localStorage.setItem('ds.senior.sum.u-demo', JSON.stringify({ at: Date.now(), ppl: [{ id: 'sp1', name: '(시험)어머니' }] })); }")
    pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=\"me\"]');b&&b.click();return 1})()"); pg.wait_for_timeout(700)
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-form', 'book:expense'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(700)
    ok(S, '지출 창 맨 위에 대상 고르기(반려동물만 · 어르신 없음(2026-11-28 종료), 「우리 집」 없음 · 「기록할 가계부」 없음)', pg.evaluate("() => { var b = document.getElementById('fWhoBox'); return !!b && b.getAttribute('data-need') === '1' && !!b.querySelector('[data-whopk=\"pet:qp1\"]') && !b.querySelector('[data-whopk=\"parent:sp1\"]') && !b.querySelector('[data-whopk=\"home\"]') && !document.querySelector('[data-bkto]'); }"))
    pg.fill('#fAmt', '1000'); pg.click('[data-save="book"]'); pg.wait_for_timeout(500)
    ok(S, '대상을 고르지 않으면 저장하지 않고 알림(필수)', pg.evaluate("() => !document.getElementById('sheetWrap').hidden && document.getElementById('fWhoBox').classList.contains('dsw-miss')"))
    pg.fill('#fAmt', '30000'); pg.fill('#fMemo', '(시험)콩이 사료'); pg.wait_for_timeout(200)
    ok(S, '메모의 이름으로 미리 고름(저장 전)', pg.evaluate("() => document.getElementById('fWho').value === 'pet:qp1' && !(JSON.parse(localStorage.getItem('ds.who.u-demo') || '{}').m)"))
    pg.click('[data-save="book"]'); pg.wait_for_timeout(1800)
    bid = pg.evaluate("() => { var k = Object.keys(window.__ENT).filter(function(k){ var e = window.__ENT[k]; return k.indexOf('book/')===0 && e.value && e.value.memo === '(시험)콩이 사료'; })[0]; return k ? k.split('/')[1] : ''; }")
    ok(S, '저장하면 이 기기에만 대상 표시(서버 기록에는 없음)', bool(bid) and pg.evaluate("(id) => { var m = (JSON.parse(localStorage.getItem('ds.who.u-demo') || '{}').m || {}); var v = window.__ENT['book/' + id].value; return m[id] === 'pet:qp1' && !('who' in v); }", bid))
    ok(S, '대시보드에서 기록하면 대시보드에 그대로(2026-12-02 — 기록 탭으로 넘기지 않음)', pg.evaluate("() => document.body.getAttribute('data-lview') === 'dash'"))
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-sp', 'me'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(700)   # 「나」 대시보드(대상별 지출 칸이 있는 곳) — 예전에는 저장 뒤 저절로 「나」 기록 탭으로 갔음
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-godash', '1'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(600)   # 가계부 대시보드는 홈 「지출」 칸의 「가계부 열기」(v3.54.40)
    ok(S, '대시보드 「지출 · 대상별」에 콩이 30,000', pg.evaluate("() => { var b = document.querySelector('[data-whosh=\"pet:qp1\"]'); return !!b && /30,000/.test(b.textContent); }"))
    ok(S, '대상별 합계를 이 기기에(돌봄 화면 카드용)', pg.evaluate("() => { var o = JSON.parse(localStorage.getItem('ds.who.sum.u-demo') || '{}'); return o.by && o.by['pet:qp1'] === 30000 && (window.DS_MONEY_OFF ? DS_WHO.costCard('pet:qp1') === '' : /30,000/.test(DS_WHO.costCard('pet:qp1'))); }"))
    pg.evaluate("() => document.querySelector('[data-whosh=\"pet:qp1\"]').click()"); pg.wait_for_timeout(600)
    ok(S, '누르면 그 대상의 이번 달 목록', pg.evaluate("(id) => /콩이/.test(document.querySelector('#sheet').textContent) && !!document.querySelector('#sheet [data-ebook=\"' + id + '\"]')", bid))
    pg.evaluate("(id) => document.querySelector('#sheet [data-ebook=\"' + id + '\"]').click()", bid); pg.wait_for_timeout(600)
    ok(S, '수정 창에 고른 대상이 켜져 있음', pg.evaluate("() => !!document.querySelector('#fWhoBox [data-whopk=\"pet:qp1\"].on')"))
    pg.evaluate("() => { var x = document.querySelector('#fWhoBox [data-whopk]:not([data-whopk=\"pet:qp1\"])') || document.querySelector('#fWhoBox [data-whopk=\"pet:qp1\"]'); x.click(); }"); pg.click('[data-upd="book"]'); pg.wait_for_timeout(1500)
    ok(S, '대상을 바꿔 저장(어르신은 고를 수 없음)', pg.evaluate("(id) => (JSON.parse(localStorage.getItem('ds.who.u-demo') || '{}').m || {})[id] !== 'parent:sp1'", bid))
    ok(S, '살림 기록이 많은 회원은 그대로(이 기기에 표시) · 적으면 서비스 바꾸기에서 살림 줄을 뺌', pg.evaluate("() => { var u0 = DS_WHO.salimUsed(); DS_WHO.salimUsed(false); var a = DS_WHO.salimHidden(); DS_WHO.salimUsed(true); var b = DS_WHO.salimHidden(); return u0 === true && a === true && b === false; }"))
    pg.evaluate("() => { localStorage.removeItem('ds.early.v1'); window.DS_EARLY = { on: () => false, check: () => Promise.resolve(false) }; var b = document.createElement('button'); b.setAttribute('data-form', 'book:expense'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(600)
    ok(S, '12월 16일 전 일반 회원에게는 안 보임', pg.evaluate("() => { var past = Date.now() >= Date.parse('2026-12-16T00:00:00+09:00'); var has = !!document.getElementById('fWhoBox'); return past ? has : !has && DS_WHO.costCard('home') === '' && DS_WHO.salimHidden() === false; }"))

# ---------- 새 틀(galog-shell.js, 2026-11-28 최종 반영): 하단바 · 「오늘」 대상 칸 · 가운데 + · 기록 · 일정 · 가족 · 대상 화면 ----------
GS_SEED_BS = None
def gs_seed(pg):
    global GS_SEED_BS
    if GS_SEED_BS is None:
        i = SRC.index('def shots(pg):'); j = SRC.index('def voice(pg):'); evs = re.findall(r'pg\.evaluate\("""(.*?)"""\)', SRC[i:j], re.S)
        GS_SEED_BS = 'async () => { await (' + evs[0].strip() + ')(); await (' + evs[1].strip() + ')(); }'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(800); pg.evaluate(GS_SEED_BS)
    for u, w in (('/pet/?preview=1', 5000), ('/baby/', 3500), ('/senior/', 3500)):
        pg.goto('https://galog.kr' + u, wait_until='commit'); pg.wait_for_timeout(w)
def gs_main(pg):  # noqa
    S = 'gs'
    gs_seed(pg)
    ok(S, '대상 화면 머리줄(‹ 오늘 · 이름 · 수정)', pg.evaluate("() => !!document.querySelector('#gs-top .gs-back') && !!document.querySelector('#gs-top [data-gs-ttab=set]')"))
    ok(S, '대상 화면 큰 단추 4', pg.evaluate("() => document.querySelectorAll('#gs-list .gs-four > button').length === 4"))
    ok(S, '대상 화면 기록 목록', pg.evaluate("() => document.querySelectorAll('#gs-list .gs-li').length > 0"))
    ok(S, '하단바 다섯 칸', pg.evaluate("() => document.querySelectorAll('#gs-bar > a, #gs-bar > button').length === 5"))
    ok(S, '예전 탭 줄 숨김', pg.evaluate("() => { var t = document.querySelector('nav#tabs'); return !t || getComputedStyle(t).display === 'none'; }"))
    pg.evaluate("() => document.querySelector('[data-gs-ttab=report]').click()"); pg.wait_for_timeout(900)
    ok(S, '통계로 가면 머리줄은 ‹ 이름', pg.evaluate("() => !!document.querySelector('#gs-top [data-gs-thome]') && !document.getElementById('gs-list')"))
    pg.evaluate("() => document.querySelector('[data-gs-thome]').click()"); pg.wait_for_timeout(900)
    ok(S, '‹ 누르면 대상 첫 화면', pg.evaluate("() => !!document.getElementById('gs-list')"))
    pg.evaluate("() => document.querySelector('[data-gs-plus]').click()"); pg.wait_for_timeout(500)
    ok(S, '대상 화면 + → 한 줄 기록 창 바로', pg.evaluate("() => document.getElementById('gs-sh').classList.contains('on') && !!document.querySelector('#gs-sh #ds-qa-in')"))
    pg.evaluate("() => document.querySelector('#gs-sh [data-gs-close]').click()"); pg.wait_for_timeout(400)
    ok(S, '창 닫으면 한 줄 기록 칸 제자리', pg.evaluate("() => !document.querySelector('#gs-sh #ds-qa-in') && !!document.getElementById('ds-qa-in')"))
    # 오늘
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(5000); clean(pg)
    ok(S, '「오늘」 대상 칸 3', pg.evaluate("() => document.querySelectorAll('.gs-blk').length === 3"))
    ok(S, '로딩 스켈레톤 걷힘', pg.evaluate("() => !document.documentElement.classList.contains('gs-wait')"))
    pg.evaluate("() => document.querySelector('[data-gs-mode=grid]').click()"); pg.wait_for_timeout(400)
    ok(S, '격자로 바꾸기', pg.evaluate("() => document.querySelectorAll('.gs-card').length === 3"))
    pg.evaluate("() => document.querySelector('[data-gs-mode=open]').click()"); pg.wait_for_timeout(400)
    ok(S, '펼침으로 돌아오기', pg.evaluate("() => document.querySelectorAll('.gs-blk').length === 3 && localStorage.getItem('ds.gs.mode') === 'open'"))
    pg.evaluate("() => document.querySelector('[data-gs-open]:not([aria-expanded=true])').click()"); pg.wait_for_timeout(400)
    ok(S, '접힌 칸 펼치기', pg.evaluate("() => document.querySelectorAll('.gs-blk .gs-tiles').length >= 2"))
    pg.evaluate("() => document.querySelector('[data-gs-plus]').click()"); pg.wait_for_timeout(400)
    ok(S, '「오늘」 + → 두 갈래', pg.evaluate("() => document.getElementById('gs-two').classList.contains('on')"))
    pg.evaluate("() => document.querySelector('[data-gs-pick]').click()"); pg.wait_for_timeout(400)
    ok(S, '골라서 기록 → 대상 목록', pg.evaluate("() => document.querySelectorAll('#gs-sh [data-gs-tgt]').length === 3"))
    pg.evaluate("() => document.querySelector('#gs-sh [data-gs-tgt]').click()"); pg.wait_for_timeout(300)
    ok(S, '대상 고르면 종류 단추', pg.evaluate("() => document.querySelectorAll('#gs-tfour .gs-four > button').length >= 1"))
    pg.evaluate("() => document.querySelector('[data-gs-close]').click()"); pg.wait_for_timeout(300)
    # 숫자 칸 → 그 기록 창(어르신 혈압)
    for _ in range(3):
        pg.evaluate("() => { var o = document.querySelector('[data-gs-open][aria-expanded=false]'); if (o) o.click(); }"); pg.wait_for_timeout(300)
    ok(S, '어르신 칸 혈압 숫자 칸', pg.evaluate("() => [].some.call(document.querySelectorAll('.gs-tile'), function (x) { return /혈압/.test(x.textContent) && x.hasAttribute('data-gs-go'); })"))
    pg.evaluate("() => { var b = [].filter.call(document.querySelectorAll('.gs-tile'), function (x) { return /혈압/.test(x.textContent) && x.hasAttribute('data-gs-go'); })[0]; if (b) b.click(); }"); pg.wait_for_timeout(4500)
    ok(S, '숫자 칸 → 대상 화면에서 그 기록 창', pg.evaluate("() => /\\/senior\\//.test(location.pathname) && !!document.querySelector('#sheetWrap:not([hidden])')"))
    pg.evaluate("() => { var x = document.querySelector('#sheetWrap [data-close], #sheetWrap .x, #sheet [data-close]'); if (x) x.click(); }"); pg.wait_for_timeout(2500)
    ok(S, '창 닫으면 「오늘」로', pg.evaluate("() => /\\/ledger\\//.test(location.pathname)"))
    # 기록 탭
    pg.goto('https://galog.kr/ledger/#rec', wait_until='commit'); pg.wait_for_timeout(5000); clean(pg)
    ok(S, '기록 탭 목록', pg.evaluate("() => document.querySelectorAll('#gs-view .gs-li').length > 0"))
    pg.evaluate("() => document.querySelector('[data-gs-rseg=stat]').click()"); pg.wait_for_timeout(400)
    ok(S, '기록 탭 통계(대상별 숫자 칸 또는 최근 7일)', pg.evaluate("() => !!document.querySelector('#gs-view .gs-met') || /최근 7일/.test(document.getElementById('gs-view').textContent)"))
    # 지출 잠시 감춤(2026-11-28 대표): 「돈」 칸 · 「우리 집 돈」 · 「이번 달 쓴 돈」이 보이지 않음
    ok(S, '지출 감춤 — 기록 탭 「돈」 없음', pg.evaluate("() => window.DS_MONEY_OFF === true && !document.querySelector('[data-gs-rseg=money]')"))
    pg.evaluate("() => { var b = document.querySelector('[data-gs-plus]'); b && b.click(); }"); pg.wait_for_timeout(500)
    ok(S, '지출 감춤 — + 창에 「우리 집 돈」 없음', pg.evaluate("() => !document.querySelector('[data-gs-money]') && !/우리 집 돈/.test(document.body.innerText)"))
    pg.evaluate("() => GS.closeAll()"); pg.wait_for_timeout(300)
    # 일정 · 가족 · 대상 관리
    pg.evaluate("() => { location.hash = '#cal'; }"); pg.wait_for_timeout(1500)
    ok(S, '일정 = 캘린더 + 다가오는 일', pg.evaluate("() => DS_LEDGER.view() === 'cal' && !!document.getElementById('gs-up')"))
    pg.evaluate("() => { location.hash = '#fam'; }"); pg.wait_for_timeout(900)
    ok(S, '가족 탭', pg.evaluate("() => /함께 쓰기/.test(document.getElementById('gs-view').textContent)"))
    pg.evaluate("() => { location.hash = '#manage-targets'; }"); pg.wait_for_timeout(900)
    pg.evaluate("() => document.querySelector('[data-gs-arch]').click()"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('[data-gs-archok]').click()"); pg.wait_for_timeout(600)
    ok(S, '보관 → 보관함에', pg.evaluate("() => !!document.querySelector('[data-gs-unarch]')"))
    pg.evaluate("() => { location.hash = ''; }"); pg.wait_for_timeout(900)
    ok(S, '보관한 대상은 「오늘」에서 빠짐', pg.evaluate("() => document.querySelectorAll('.gs-blk').length === 2"))
    pg.evaluate("() => { location.hash = '#manage-targets'; }"); pg.wait_for_timeout(900)
    pg.evaluate("() => document.querySelector('[data-gs-unarch]').click()"); pg.wait_for_timeout(600)
    ok(S, '다시 꺼내기', pg.evaluate("() => !document.querySelector('[data-gs-unarch]')"))
def gs_first(pg):
    S = 'gs_first'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(5000); clean(pg)
    ok(S, '대상 0명 → 누구를 돌보시나요?', pg.evaluate("() => document.querySelectorAll('[data-gs-fsel]').length === 4"))
    pg.evaluate("() => { document.querySelector('[data-gs-fsel=senior]').click(); }"); pg.wait_for_timeout(300)
    pg.evaluate("() => { document.querySelector('[data-gs-fsel=pet]').click(); }"); pg.wait_for_timeout(300)
    ok(S, '여러 명 고르기', pg.evaluate("() => (JSON.parse(localStorage.getItem('ds.gs.onbsel')) || []).length === 2"))
    pg.evaluate("() => document.querySelector('[data-gs-fgo]').click()"); pg.wait_for_timeout(4000)
    ok(S, '다음 → 첫 대상 등록 화면', pg.evaluate("() => /\\/senior\\//.test(location.pathname)"))

def senior_sc(pg):
    """특별한 돌봄 · 어르신 — 2026-11-29 꺼짐(어르신 화면도 제공 일시 중단): 부품이 꺼져 있는지만"""
    S = 'senior_sc'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(3000)
    ok(S, '특별한 돌봄 부품 꺼짐', pg.evaluate("() => !!(window.DS_SC && DS_SC.OFF && !DS_SC.on({on:true}) && DS_SC.profHTML({on:true}) === '' && !DS_SC.open())"))

def baby_sc(pg):
    """특별한 돌봄 · 육아 — 2026-11-29 대표 「특별한 돌봄 빼줘」: 입구가 닫혔는지(칸 · 단추 · 계정 사본)"""
    S = 'baby_sc'
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    q = lambda js: pg.evaluate(js)
    ok(S, '꺼짐 표시', q("() => !!(window.DS_SC && DS_SC.OFF)"))
    if q("!!document.querySelector('[data-newkid=baby]')"):
        pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
    q("() => { var b = document.querySelector('[data-editkid]'); if (b) b.click(); }"); pg.wait_for_timeout(500)
    ok(S, '기록장 정보 창에 특별한 돌봄 칸 없음', q("() => !document.getElementById('scOn')"))
    q("() => { var c = document.querySelector('#sheet [data-close], #sheet .icon-btn'); c && c.click(); }"); pg.wait_for_timeout(300)
    ok(S, '기록 단추에 특별한 돌봄 없음', q("() => !document.querySelector('[data-q^=\"sc:\"]')"))
    ok(S, '서버로 보낼 사본에서 빠짐', q("() => { var p = DS_BABY.payload(); return !p.kids.some(k => k.sc) && !p.ev.some(e => e.type === 'sc') && !p.scc; }"))

def senior_split(pg):
    """진료비 함께 나누기(2026-11-28): 병원 일정 진료비 → 가족과 나누기(똑같이 · 낸 몫) → 목록 · 통계 카드 → 합계 다르면 막음 → 서버 사본에서 빠짐"""
    S = 'senior_split'
    pg.goto('https://galog.kr/senior/', wait_until='commit'); pg.wait_for_timeout(4200); clean(pg)
    q = lambda js: pg.evaluate(js)
    if q("!!document.querySelector('#view [data-newp]')"):
        pg.click('#view [data-newp]'); pg.wait_for_timeout(300); pg.fill('#pName', '(예시) 어머니'); pg.click('[data-psave]'); pg.wait_for_timeout(800)
    q("() => { var b = document.querySelector('[data-q=\"clinic\"]'); b && b.click(); }"); pg.wait_for_timeout(400)
    ok(S, '병원 일정 창에 「가족과 나누기」', q("() => !!document.getElementById('spOn') && document.getElementById('spMore').hidden"))
    pg.fill('#fPlace', '(예시) 동네 내과'); pg.fill('#fCost', '420000')
    q("() => { var c = document.getElementById('spOn'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); }"); pg.wait_for_timeout(200)
    q("() => document.querySelector('[data-sp-add]').click()"); pg.wait_for_timeout(100)
    q("() => { var n = document.querySelectorAll('#spRows .ds-sp-n'); n[1].value = '(예시) 동생'; n[2].value = '(예시) 언니'; }")
    q("() => document.querySelector('[data-sp-even]').click()"); pg.wait_for_timeout(100)
    ok(S, '똑같이 나누기 → 140,000 × 3', q("() => [...document.querySelectorAll('#spRows .ds-sp-a')].map(i => i.value).join('|') === '140,000|140,000|140,000'"))
    q("() => { var a = document.querySelectorAll('#spRows .ds-sp-a'); a[2].value = '100,000'; }")
    q("() => document.querySelector('#sheet [data-save]').click()"); pg.wait_for_timeout(400)
    ok(S, '합계가 진료비와 다르면 저장 안 함', q("() => !!document.getElementById('spOn')"))
    q("() => document.querySelector('[data-sp-even]').click()"); q("() => { var c = document.querySelectorAll('#spRows .ds-sp-p input'); c[1].checked = true; }")
    q("() => document.querySelector('#sheet [data-save]').click()"); pg.wait_for_timeout(700)
    ok(S, '저장 → 나눈 몫 남음', q("() => DS_SENIOR_HOOK.D().ev.some(e => e.type === 'clinic' && e.split && e.split.ppl.length === 3 && e.split.ppl.filter(p => p.paid).length === 2)"))
    q("() => document.querySelector('#tabs [data-tab=\"report\"]').click()"); pg.wait_for_timeout(600)
    ok(S, '통계 「진료비 · 3명이 나눔」 카드', q("() => { var c = document.querySelector('.ds-spc'); return !!c && /₩420,000/.test(c.textContent) && /남은 몫 ₩140,000/.test(c.textContent) && /최근 3개월/.test(c.textContent); }"))
    q("() => document.querySelector('#tabs [data-tab=\"manage\"]').click()"); pg.wait_for_timeout(400)
    ok(S, '목록 줄에 「3명이 나눔」', q("() => [...document.querySelectorAll('#view [data-ev]')].some(b => /3명이 나눔/.test(b.textContent))"))
    q("() => [...document.querySelectorAll('#view [data-ev]')].find(b => /3명이 나눔/.test(b.textContent)).click()"); pg.wait_for_timeout(400)
    ok(S, '다시 열면 몫 그대로', q("() => document.getElementById('spOn').checked && document.querySelectorAll('#spRows .ds-sp-r').length === 3"))
    q("() => { var c = document.querySelectorAll('#spRows .ds-sp-p input'); c[2].checked = true; }"); q("() => document.querySelector('#sheet [data-save]').click()"); pg.wait_for_timeout(600)
    ok(S, '모두 냄으로 수정', q("() => DS_SENIOR_HOOK.D().ev.some(e => e.split && e.split.ppl.every(p => p.paid))"))
    ok(S, '서버 사본에서 빠짐(시행일 전)', q("() => !DS_SPLIT.strip(DS_SENIOR_HOOK.D().ev, false).some(e => e.split)"))

def lost(pg):
    # 길 잃음 안내(2026-11-29 대표): 기록 없이 서로 다른 단추를 오가면 「혹시 찾으시는 기능이 있나요?」 + 검색 → 결과를 누르면 그 기능 도움말. 저장 · 기록을 누르면 처음부터 다시 셈. 기기 안에서만.
    S = 'lost'
    p2 = pg.context.new_page(); p2.add_init_script("window.DS_LOST_TEST = 1; try { localStorage.removeItem('ds.lost.snooze'); localStorage.removeItem('ds.lost.off'); } catch (e) {}")
    tap = "(L) => { L.forEach(function (t) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; document.body.appendChild(b); b.click(); b.remove(); }); }"
    p2.goto('https://galog.kr/ledger/', wait_until='commit'); p2.wait_for_timeout(16000); clean(p2)
    p2.evaluate("() => document.querySelectorAll('.lvi-wrap').forEach(function (x) { x.remove(); })")   # 즐겨찾기 안내가 떠 있으면 길 잃음 안내는 기다리므로 닫고 시험
    p2.evaluate(tap, ['메뉴1', '메뉴2', '메뉴3', '저장', '메뉴4', '메뉴5', '메뉴1', '메뉴2']); p2.wait_for_timeout(1500)
    ok(S, '중간에 저장을 누르면 안 뜸', p2.evaluate("() => !document.getElementById('ds-lost')"))
    p2.evaluate(tap, ['메뉴1', '메뉴2', '메뉴3', '메뉴4', '메뉴5', '메뉴1', '메뉴2', '메뉴3', '메뉴4']); p2.wait_for_timeout(1500)
    ok(S, '기록 없이 여러 단추를 오가면 「혹시 찾으시는 기능이 있나요?」', p2.evaluate("() => !!document.querySelector('#ds-lost input') && /찾으시는 기능/.test(document.getElementById('ds-lost').textContent)"))
    p2.fill('#ds-lost input', '돈'); p2.wait_for_timeout(900)
    ok(S, '「돈」 → 지출 기록(같은 뜻 다른 말)', p2.evaluate("() => /지출 기록/.test((document.querySelector('#ds-lost li b') || {}).textContent || '')"))
    p2.fill('#ds-lost input', '자산'); p2.wait_for_timeout(900)
    ok(S, '걷어낸 기능은 찾기에 없음', p2.evaluate("() => ![].some.call(document.querySelectorAll('#ds-lost li b'), function (b) { return /물건으로 남기기|24시간 띠/.test(b.textContent); })"))
    p2.fill('#ds-lost input', '고정비'); p2.wait_for_timeout(900)
    p2.evaluate("() => document.querySelector('#ds-lost li button').click()"); p2.wait_for_timeout(1500)
    ok(S, '결과를 누르면 그 기능 도움말', p2.evaluate("() => !!document.getElementById('ds-hp') && !document.getElementById('ds-lost')"))
    p2.reload(wait_until='commit'); p2.wait_for_timeout(4000)
    ok(S, '「괜찮습니다」 → 3일 동안 묻지 않음(이 기기)', p2.evaluate("() => { DS_LOST.show(); document.querySelector('[data-lost=snooze]').click(); return !document.getElementById('ds-lost') && +localStorage.getItem('ds.lost.snooze') > Date.now() + 2 * 864e5; }"))
    p2.close()

def freeze(pg):
    # 먹통 대비 · 정기 점검 안내(2026-11-29 대표): 홀수 날 03:40~06:00 안내 한 번 · 짝수 날 없음 · 그리기 되풀이면 「다시 불러오기」
    S = 'freeze'
    p2 = pg.context.new_page(); p2.add_init_script("window.DS_FREEZE_TEST = { now: Date.UTC(2026, 11, 1, 4, 0) }; try { if (!sessionStorage.getItem('qa.mnt')) { sessionStorage.setItem('qa.mnt', '1'); localStorage.removeItem('ds.mnt.seen'); } } catch (e) {}")
    p2.goto('https://galog.kr/ledger/', wait_until='commit'); p2.wait_for_timeout(5000)
    ok(S, '점검 시간 · 정기 점검 안내', p2.evaluate("() => !!document.getElementById('ds-mnt') && /정기 점검/.test(document.getElementById('ds-mnt').textContent)"))
    p2.evaluate("() => document.querySelector('#ds-mnt button').click()"); p2.reload(wait_until='commit'); p2.wait_for_timeout(4000)
    ok(S, '「확인」 뒤 그날은 다시 안 뜸', p2.evaluate("() => !document.getElementById('ds-mnt')"))
    p2.evaluate("() => { var t = Date.now(); var h = setInterval(function () { for (var i = 0; i < 300; i++) { var d = document.createElement('i'); document.body.appendChild(d); d.remove(); } if (Date.now() - t > 4500) clearInterval(h); }, 50); }"); p2.wait_for_timeout(5300)
    ok(S, '그리기 되풀이 → 「다시 불러오기」 안내', p2.evaluate("() => !!document.getElementById('ds-freeze') && /다시 불러오기/.test(document.getElementById('ds-freeze').textContent)"))
    p2.close()
    p3 = pg.context.new_page(); p3.add_init_script("window.DS_FREEZE_TEST = { now: Date.UTC(2026, 11, 2, 4, 0) }; try { localStorage.removeItem('ds.mnt.seen'); } catch (e) {}")
    p3.goto('https://galog.kr/ledger/', wait_until='commit'); p3.wait_for_timeout(4000)
    ok(S, '짝수 날은 점검 안내 없음', p3.evaluate("() => !document.getElementById('ds-mnt')"))
    p3.close()


def fam_at(pg):
    # 가족 이야기 @부르기(2026-11-29 대표 「@ 이렇게 멘션 · 상대방한테 알림」): @ → 들어온 가족 목록 → 고르면 「@이름 」 → 올리면 부른 사람만 서버로(알림은 sql/1267) · 말풍선도 · 새 함수가 없는 서버면 예전 함수로
    S = 'fam_at'
    def setup(nofn):
        pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(800)
        pg.evaluate("(n) => { localStorage.setItem('qa.fam', '1'); if (n) localStorage.setItem('qa.fam.nofn', '1'); else localStorage.removeItem('qa.fam.nofn'); }", nofn)
        pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(5500); clean(pg)
        glw(pg, 'fam')
        pg.evaluate("() => document.querySelector('#fam-hall [data-fh-new]').click()"); pg.wait_for_timeout(300)
        pg.fill('#fhNew', '(예시) 우리 집'); pg.evaluate("() => { document.querySelectorAll('[data-fh-c]').forEach(x => x.checked = true); document.querySelector('[data-fh-ok]').click(); }"); pg.wait_for_timeout(1200)
        pg.evaluate("() => document.querySelector('[data-fh-invite]').click()"); pg.wait_for_timeout(800)
        pg.evaluate("() => { var m = window.__FAM.FR[0].mem[1]; m.status = 'active'; m.name = '(예시) 엄마'; m.id = 'u-mom'; }")
        pg.evaluate("() => document.querySelector('[data-fh-back]').click()"); pg.wait_for_timeout(300)
        pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-fh-open', '1'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(1500)
        pg.evaluate("() => document.querySelector('#fh .fh-sbox').click()"); pg.wait_for_timeout(400)
    setup(False)
    ok(S, '글쓰기에 「@ 가족 부르기」 단추', pg.evaluate("() => !!document.querySelector('#fh [data-fh-at]')"))
    pg.fill('#fhBody', '(예시) 오늘 산책 다녀왔습니다 '); pg.evaluate("() => document.querySelector('#fh [data-fh-at]').click()"); pg.wait_for_timeout(300)
    ok(S, '@ → 들어온 가족 목록(나는 빠짐)', pg.evaluate("() => { var b = document.querySelectorAll('#fh-atp [data-fh-atp]'); return b.length === 1 && /엄마/.test(b[0].textContent); }"))
    pg.screenshot(path='/tmp/fam_at.png')
    pg.dispatch_event('#fh-atp [data-fh-atp]', 'pointerdown'); pg.wait_for_timeout(300)
    ok(S, '고르면 「@이름 」이 들어가고 목록 닫힘', pg.evaluate("() => /@\\(예시\\) 엄마 $/.test(document.getElementById('fhBody').value) && !document.getElementById('fh-atp')"))
    pg.type('#fhBody', '같이 가요'); pg.wait_for_timeout(200)
    pg.evaluate("() => document.querySelector('#fh .fh-foot [data-fh-post]').click()"); pg.wait_for_timeout(1500)
    ok(S, '올리면 부른 사람만 서버로', pg.evaluate("() => JSON.stringify(window.__MEN || []) === JSON.stringify([['post', ['u-mom']]])"), pg.evaluate("() => JSON.stringify(window.__MEN || null)"))
    ok(S, '글 속 @이름 강조', pg.evaluate("() => { var b = document.querySelector('.fh-txt .fh-at'); return !!b && /엄마/.test(b.textContent); }"))
    pg.evaluate("() => document.querySelector('[data-fh-cm]').click()"); pg.wait_for_timeout(600)
    ok(S, '말풍선 칸 안내 「@로 가족 부르기」', pg.evaluate("() => /@로 가족 부르기/.test(document.querySelector('[data-fh-cform] input').placeholder)"))
    pg.type('[data-fh-cform] input', '@'); pg.wait_for_timeout(300)
    ok(S, '말풍선에서도 @ → 목록', pg.evaluate("() => document.querySelectorAll('#fh-atp [data-fh-atp]').length === 1"))
    pg.dispatch_event('#fh-atp [data-fh-atp]', 'pointerdown'); pg.wait_for_timeout(200)
    pg.type('[data-fh-cform] input', '확인 부탁드립니다'); pg.press('[data-fh-cform] input', 'Enter'); pg.wait_for_timeout(1500)
    ok(S, '말풍선 부르기도 서버로 · 강조', pg.evaluate("() => (window.__MEN || []).some(function (x) { return x[0] === 'cmt' && x[1][0] === 'u-mom'; }) && !!document.querySelector('.fh-bub .fh-at')"), pg.evaluate("() => JSON.stringify(window.__MEN || null)"))
    pg.evaluate("() => { document.querySelector('#fh .fh-sbox') && document.querySelector('#fh .fh-sbox').click(); }"); pg.wait_for_timeout(300)
    pg.fill('#fhBody', '@없는사람 안녕하세요'); pg.wait_for_timeout(300)
    ok(S, '없는 이름엔 목록 안 뜸', pg.evaluate("() => !document.getElementById('fh-atp')"))
    # 새 함수가 아직 없는 서버(운영 SQL 실행 전) → 예전 함수로 그대로 올라감
    setup(True)
    pg.fill('#fhBody', '@(예시) 엄마 예전 서버에서도 올라갑니다'); pg.wait_for_timeout(200)
    pg.evaluate("() => document.querySelector('#fh .fh-foot [data-fh-post]').click()"); pg.wait_for_timeout(1500)
    ok(S, '새 함수 없으면 예전 함수로 올림(오류 없음)', pg.evaluate("() => window.__FAM.FP().length === 1 && !(window.__MEN || []).length"))
    pg.evaluate("() => localStorage.removeItem('qa.fam.nofn')")

def fam_one(pg):
    # 가족 이야기(2026-11-29 대표 「가족당 하나인데 저거는 뭐야? · 모든 기록, 단건도 불러올 수 있게」): 가족을 고른 화면엔 다른 가족 이야기 칩 없음 · 기록 하나씩 고르기(반려동물 · 아이 · 가계부)
    S = 'fam_one'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(800)
    pg.evaluate("""() => { localStorage.setItem('qa.fam', '1'); localStorage.removeItem('qa.fam.nofn');
      var d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), now = Date.now();
      localStorage.setItem('ds.cross.v1', JSON.stringify({ pet: { p1: { name: '(예시) 콩이', at: now, days: { [k]: { w: 35, wn: 1, n: 2 } } } }, baby: { k1: { name: '(예시) 하늘', kind: 'baby', at: now, days: { [k]: { f: 1, n: 1 } } } } }));
      localStorage.setItem('pet.v1.u-demo', JSON.stringify({ pets: [{ id: 'p1', name: '(예시) 콩이' }], activePetId: 'p1', walks: [{ id: 'w1', start: new Date(now - 36e5).toISOString(), durationMin: 35, distanceKm: 2.1 }], weights: [{ id: 'g1', date: k, kg: 6.2, memo: '(예시) 비밀 메모' }], visits: [{ id: 'v1', date: k, hospital: '(예시) 동네 동물병원', diagnosis: '(예시) 진단 글' }], store: {} }));
      return new Promise(function (ok) { var r = indexedDB.open('galog-baby', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { var tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put({ kids: [{ id: 'k1', name: '(예시) 하늘', kind: 'baby' }], cur: 'k1', ev: [{ id: 'e1', kid: 'k1', type: 'bottle', t: now - 6e5, ml: 120 }, { id: 'e2', kid: 'k1', type: 'med', t: now - 9e5, name: '(예시) 약 이름' }] }, 'state:u-demo'); tx.oncomplete = function () { r.result.close(); ok(1); }; }; }); }""")
    pg.goto('https://galog.kr/ledger/?go=glance', wait_until='commit'); pg.wait_for_timeout(5500); clean(pg)
    glw(pg, 'fam')
    pg.evaluate("() => document.querySelector('#fam-hall [data-fh-new]').click()"); pg.wait_for_timeout(300)
    pg.fill('#fhNew', '(예시) 우리 집'); pg.evaluate("() => { document.querySelectorAll('[data-fh-c]').forEach(x => x.checked = true); document.querySelector('[data-fh-ok]').click(); }"); pg.wait_for_timeout(1200)
    pg.evaluate("() => { window.__FAM.FR.push({ id: 'r-other', name: '(예시) 다른 가족', st: 'active', mem: [{ id: 'u-demo', name: '(예시) 나', role: 'member', status: 'active', me: true }] }); window.DS_FAMHALL.sp({ id: 'sp-qa', name: '(예시) 우리 집' }); }")
    pg.evaluate("() => { var b = document.createElement('button'); b.setAttribute('data-fh-open', '1'); document.body.appendChild(b); b.click(); b.remove(); }"); pg.wait_for_timeout(1800)
    ok(S, '가족을 고른 화면엔 다른 가족 이야기 칩 없음', pg.evaluate("() => !!document.querySelector('#fh .fh-sbox') && !document.querySelector('#fh .fh-rooms')"), pg.evaluate("() => (document.querySelector('#fh .fh-top b') || {}).textContent"))
    ok(S, '제목은 「○○ 가족 이야기」', pg.evaluate("() => / 가족 이야기$/.test(document.querySelector('#fh .fh-top b').textContent)"))
    pg.evaluate("() => document.querySelector('#fh [data-fh-write=pick]').click()"); pg.wait_for_timeout(400)
    ok(S, '대상마다 「기록 하나씩 고르기」', pg.evaluate("() => document.querySelectorAll('#fh [data-fh-onego]').length >= 2"))
    pg.evaluate("() => [].filter.call(document.querySelectorAll('#fh [data-fh-onego]'), b => /콩이/.test(b.textContent))[0].click()"); pg.wait_for_timeout(800)
    ok(S, '반려동물 낱개 기록 · 종류 칩', pg.evaluate("() => { var t = document.getElementById('fh').textContent; return document.querySelectorAll('#fh [data-fh-one]').length === 3 && /산책/.test(t) && /몸무게/.test(t) && /병원/.test(t) && !!document.querySelector('#fh [data-fh-onef]'); }"), pg.evaluate("() => document.getElementById('fh').textContent.slice(0, 300)"))
    ok(S, '메모 · 병원 이름 · 진단 글은 안 보임', pg.evaluate("() => !/비밀 메모|동네 동물병원|진단 글/.test(document.getElementById('fh').textContent)"))
    pg.screenshot(path='/tmp/fam_one.png')
    pg.evaluate("() => [].filter.call(document.querySelectorAll('#fh [data-fh-one]'), b => /산책/.test(b.textContent))[0].click()"); pg.wait_for_timeout(400)
    ok(S, '고르면 글쓰기에 카드(산책 35분)', pg.evaluate("() => { var c = document.querySelector('#fh .fh-att .fh-rc'); return !!c && /35분/.test(c.textContent) && /산책/.test(c.textContent); }"))
    pg.evaluate("() => document.querySelector('[data-fh-post]').click()"); pg.wait_for_timeout(1200)
    ok(S, '올린 카드에 숫자 · 날짜만', pg.evaluate("() => { var p = window.__FAM.FP()[0]; return !!p && p.card.k === 'one' && p.card.svc === 'pet' && !/메모|병원|진단/.test(JSON.stringify(p.card)); }"), pg.evaluate("() => JSON.stringify((window.__FAM.FP()[0] || {}).card || null)"))
    pg.evaluate("() => document.querySelector('#fh [data-fh-write=pick]').click()"); pg.wait_for_timeout(400)
    pg.evaluate("() => [].filter.call(document.querySelectorAll('#fh [data-fh-onego]'), b => /하늘/.test(b.textContent))[0].click()"); pg.wait_for_timeout(1000)
    ok(S, '아이 낱개 기록(이 기기) · 약 이름 없음', pg.evaluate("() => { var t = document.getElementById('fh').textContent; return /분유/.test(t) && /120ml/.test(t) && /투약/.test(t) && !/\\(예시\\) 약 이름/.test(t); }"), pg.evaluate("() => document.getElementById('fh').textContent.slice(0, 300)"))
    pg.evaluate("() => [].filter.call(document.querySelectorAll('#fh [data-fh-one]'), b => /분유/.test(b.textContent))[0].click()"); pg.wait_for_timeout(400)
    ok(S, '아이 기록 카드 → 보호자 확인 · 건강 동의 안내', pg.evaluate("() => !!document.querySelector('#fh .fh-att .fh-rc') && !!document.querySelector('[data-fh-k=child]')"))
    pg.evaluate("() => { localStorage.removeItem('pet.v1.u-demo'); indexedDB.deleteDatabase('galog-baby'); }")

def me_prof(pg):
    """가족 칸 맨 앞 「나」 — 이름 · 사진 설정(2026-11-29 대표 「맨 앞에 나도 표시 · 이름 설정」)"""
    S = 'me_prof'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    r = pg.evaluate("() => { var m = document.querySelector('.fam-min'), g = m && m.querySelector('.gpc'), b = document.querySelector('[data-fam-sw]'); return { min: !!m, hid: !!g && g.offsetParent === null, sw: !!b && b.offsetParent !== null && b.getAttribute('aria-expanded') === 'false' }; }")
    ok(S, '가계부 화면: 가족 · 프로필 칸은 접혀 있고 「바꾸기」가 보임', r['min'] and r['hid'] and r['sw'], str(r))
    fam_open(pg)
    r = pg.evaluate("() => { var g = document.querySelector('.fam-min .gpc'), b = document.querySelector('[data-fam-sw]'); return { open: !!g && g.offsetParent !== null, ex: b.getAttribute('aria-expanded'), w: document.documentElement.scrollWidth <= innerWidth + 1 }; }")
    ok(S, '「바꾸기」 → 펼쳐짐 · 넘침 없음', r['open'] and r['ex'] == 'true' and r['w'], str(r))
    ok(S, '프로필 줄에 내 칸 없음 · 내 계정 창에 「내 프로필」 줄(2026-12-03 대표 「나는 상단 오른쪽 프로필로」)', pg.evaluate("() => !document.querySelector('.h4-me')"))
    pg.click('#acBtn'); pg.wait_for_timeout(400); pg.click('[data-me-open]'); pg.wait_for_timeout(400)
    ok(S, '「내 프로필」 창 — 이름 칸 · 사진 고르기 · 닫기', pg.evaluate("() => !!document.querySelector('#fam-sh #fam-me-nm') && !!document.querySelector('#fam-sh [data-fam-mein]') && !!document.querySelector('#fam-sh [data-fam-x]')"))
    pg.fill('#fam-me-nm', ''); pg.click('[data-fam-mesave]'); pg.wait_for_timeout(300)
    ok(S, '이름이 비면 저장하지 않음', pg.evaluate("() => !!document.getElementById('fam-sh')"))
    pg.fill('#fam-me-nm', '(예시) 엄마'); pg.click('[data-fam-mesave]'); pg.wait_for_timeout(1500)
    ok(S, '저장 뒤 내 계정 창에 새 이름', (pg.click('#acBtn'), pg.wait_for_timeout(400), pg.evaluate("() => { var w = document.querySelector('#ds-acsh .who'), ok = !document.getElementById('fam-sh') && !!w && w.innerText.indexOf('(예시) 엄마') >= 0; var x = document.querySelector('#ds-acsh [data-x]'); if (x) x.click(); return ok; }"))[2])

def me_share(pg):
    """내 프로필 사진을 가족에게도(2026-11-29 대표 「프사는 가족 구성원들도 다 볼 수 있게」 — 켠 경우에만 계정에 저장, 끄면 삭제)"""
    S = 'me_share'
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => localStorage.setItem('qa.meav', '1')")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg); fam_open(pg)
    pg.click('#acBtn'); pg.wait_for_timeout(400); pg.click('[data-me-open]'); pg.wait_for_timeout(400)
    ok(S, '열려 있으면 「가족에게도 보이게 하기」 선택 칸(처음엔 꺼짐)', pg.evaluate("() => { var c = document.getElementById('fam-me-sh'); return !!c && !c.checked; }"))
    import base64
    png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
    pg.set_input_files('[data-fam-mein]', files=[{'name': 'a.png', 'mimeType': 'image/png', 'buffer': png}]); pg.wait_for_timeout(700)
    ok(S, '사진을 고르면 「내 사진 맞추기」 — 둥근 칸 · 크기 막대 · 다시 고르기 · 이대로 저장', pg.evaluate("() => { var c = document.querySelector('#fam-sh .fam-crop.fam-crop-rd'); return !!c && getComputedStyle(c).borderRadius.indexOf('50%') === 0 && !!document.querySelector('#fam-sh [data-fam-cz]') && !!document.querySelector('#fam-sh [data-fam-mein]') && !!document.querySelector('#fam-sh [data-fam-crsave]') && document.querySelector('#fam-sh').innerText.indexOf('내 사진 맞추기') >= 0; }"))
    pg.evaluate("() => { var r = document.querySelector('[data-fam-cz]'); r.value = 2; r.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(150)
    ok(S, '막대를 올리면 사진이 커짐', pg.evaluate("() => { var c = document.getElementById('fam-crop'), i = c.querySelector('img'); return i.getBoundingClientRect().width > c.getBoundingClientRect().width * 1.8; }"))
    pg.click('[data-fam-crsave]'); pg.wait_for_timeout(400)
    ok(S, '「이대로 저장」 뒤 내 프로필 창에 미리 보기 · 사진 지우기 단추', pg.evaluate("() => !!document.querySelector('#fam-me-av img') && !!document.querySelector('[data-fam-mephdel]')"))
    pg.fill('#fam-me-nm', '(예시) 엄마'); pg.click('[data-fam-mesave]'); pg.wait_for_timeout(1500)
    ok(S, '켜지 않고 저장 → 계정에는 올라가지 않음(기기에만)', pg.evaluate("() => Object.keys(window.__MAV || {}).length === 0 && !!document.querySelector('#acBtn img.me-ph')"))
    pg.click('#acBtn'); pg.wait_for_timeout(400); pg.click('[data-me-open]'); pg.wait_for_timeout(400); pg.check('#fam-me-sh'); pg.click('[data-fam-mesave]'); pg.wait_for_timeout(1500)
    ok(S, '켜고 저장 → 계정에 사진 1장', pg.evaluate("() => { var m = window.__MAV || {}, k = Object.keys(m); return k.length === 1 && m[k[0]].indexOf('data:image/jpeg;base64,') === 0 && m[k[0]].length < 90000; }"))
    pg.click('#acBtn'); pg.wait_for_timeout(400); pg.click('[data-me-open]'); pg.wait_for_timeout(400)
    ok(S, '다시 열면 켜져 있음', pg.evaluate("() => document.getElementById('fam-me-sh').checked"))
    pg.uncheck('#fam-me-sh'); pg.click('[data-fam-mesave]'); pg.wait_for_timeout(1500)
    ok(S, '끄고 저장 → 계정 사본 삭제 · 기기 사진은 그대로', pg.evaluate("() => Object.keys(window.__MAV || {}).length === 0 && !!document.querySelector('#acBtn img.me-ph')"))

def onboard(pg):
    # 가족 만들기(2026-12-03): 가족 공간이 없는 계정 → 4단계 → 첫 가족이 기본 · 「나」 칸 없음 · 가족은 한 장씩
    S_ = 'onboard'
    pg.set_viewport_size({'width': 375, 'height': 667})
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(1500)
    pg.evaluate("() => { sessionStorage.setItem('qa.onb', '1'); localStorage.removeItem('ds.onb.skip'); localStorage.removeItem('ds.onb.st'); }")
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(6500)
    ok(S_, '가족이 없으면 가족 만들기가 열림(1/4 · 이름 · 추천)', pg.evaluate("() => { var o = document.getElementById('ds-onb'); return !!o && !!o.querySelector('#onbName') && o.querySelectorAll('.chip').length >= 2 && o.querySelectorAll('.dots i.on').length === 1; }"))
    ok(S_, '강조 단추는 하나', pg.evaluate("() => document.querySelectorAll('#ds-onb .go').length === 1"))
    pg.fill('#onbName', '(예시) 우리 집'); pg.click('#ds-onb .go'); pg.wait_for_timeout(300)
    ok(S_, '2/4 나는 누구 · 6칸', pg.evaluate("() => document.querySelectorAll('#ds-onb .rl').length === 6 && /나는 누구/.test(document.querySelector('#ds-onb h1').textContent)"))
    pg.click('#ds-onb .rl >> nth=0'); pg.click('#ds-onb .go'); pg.wait_for_timeout(300)
    ok(S_, '3/4 프로필 고르기 · 건너뛰기 · 어르신 없음', pg.evaluate("() => document.querySelectorAll('#ds-onb .cr').length === 2 && !!document.querySelector('#ds-onb [data-onb=\"skip\"]') && !/부모님|어르신|시니어/.test(document.getElementById('ds-onb').textContent)"))
    pg.click('#ds-onb [data-onb-care="pet"]'); pg.wait_for_timeout(150)
    pg.evaluate("() => { var b = document.querySelector('#ds-onb [data-onb=\"back\"]'); b.click(); }"); pg.wait_for_timeout(250)
    ok(S_, '이전으로 가도 고른 것이 남음', pg.evaluate("() => document.querySelector('#ds-onb .rl.on') && document.querySelector('#ds-onb .rl.on').textContent === '엄마'"))
    pg.click('#ds-onb .go'); pg.wait_for_timeout(250); pg.click('#ds-onb .go'); pg.wait_for_timeout(1800)
    ok(S_, '4/4 완료 · 초대 링크 · 고른 프로필 만들기', pg.evaluate("() => { var o = document.getElementById('ds-onb'); return !!o && /만들었습니다/.test(o.textContent) && !!o.querySelector('[data-onb=\"invite\"]') && !!o.querySelector('[data-onb-go=\"/pet/\"]') && !o.querySelector('[data-onb-go=\"/baby/\"]'); }"), pg.evaluate("() => (document.getElementById('ds-onb') || {}).textContent"))
    pg.click('#ds-onb .go'); pg.wait_for_timeout(900)
    r = pg.evaluate("""() => { var f = document.querySelector('.h5-sl .h5-f.on'), w = document.querySelector('#view .fam-where, .fam-where');
      return { gone: !document.getElementById('ds-onb'), fam: f ? f.textContent : '', n: document.querySelectorAll('.h5-sl .h5-f').length, where: w ? w.textContent : '', me: (document.querySelector('.h4-me') || {}).textContent || '', na: [].some.call(document.querySelectorAll('.h5-sl .h5-f b'), function (b) { return b.textContent.trim() === '나'; }), who: localStorage.getItem('ds.today.who') }; }""")
    ok(S_, '닫히고 · 새 가족이 고른 가족 · 지금 위치 「○○ 홈」', r['gone'] and '(예시) 우리 집' in r['fam'] and '(예시) 우리 집 홈' in r['where'], str(r))
    ok(S_, '「나」 카드 없음 · 가족 + 가족 추가 두 장', (not r['na']) and r['n'] == 2, str(r))
    pg.click('#acBtn'); pg.wait_for_timeout(400)
    r2 = pg.evaluate("() => { var w = document.querySelector('#ds-acsh .who'), t = w ? w.innerText : ''; var x = document.querySelector('#ds-acsh [data-x]'); if (x) x.click(); return { t: t, me: !!document.querySelector('.h4-me') }; }"); pg.wait_for_timeout(200)
    ok(S_, '프로필 줄에 내 칸 없음 · 내 계정 창 이름 옆에 고른 호칭', '엄마' in r2['t'] and not r2['me'], str(r2))
    r3 = pg.evaluate("""() => { var w = document.querySelector('.h5-sw'), b = w && w.querySelectorAll('.h5-nav'), el = w && w.querySelector('.h5-sl'); return { n: b ? b.length : 0, vis: b && b[1] ? getComputedStyle(b[1]).display : '', pv: b && b[0] ? b[0].disabled : null, x0: el ? el.scrollLeft : -1 }; }""")
    pg.evaluate("() => { var b = document.querySelector('.h5-nav.nx'); b.click(); }"); pg.wait_for_timeout(900)
    r4 = pg.evaluate("() => { var w = document.querySelector('.h5-sw'), el = w.querySelector('.h5-sl'); return { x: el.scrollLeft, nx: w.querySelector('.h5-nav.nx').disabled, pv: w.querySelector('.h5-nav.pv').disabled }; }")
    pg.evaluate("() => { document.querySelector('.h5-nav.pv').click(); }"); pg.wait_for_timeout(900)
    r5 = pg.evaluate("() => document.querySelector('.h5-sl').scrollLeft")
    ok(S_, 'PC: 양옆 화살표를 누르면 다음 · 이전 가족 장으로(끝에서는 꺼짐)', r3['n'] == 2 and r3['pv'] is True and r4['x'] > r3['x0'] + 50 and r4['nx'] is True and r4['pv'] is False and r5 < 5, str([r3, r4, r5]))
    pg.evaluate("() => { localStorage.setItem('ds.today.who', 'ledger:me'); localStorage.setItem('ds.h4.fam', 'ledger:me'); window.DS_LEDGER_HOME(); }"); pg.wait_for_timeout(900)
    r = pg.evaluate("""() => { var f = document.querySelector('.h5-sl .h5-f.on'), w = document.querySelector('.fam-where'); return { onb: !!document.getElementById('ds-onb'), fam: f ? f.textContent : '', where: w ? w.textContent : '', lv: document.body.getAttribute('data-lview') }; }""")
    ok(S_, '예전에 「나」를 골라 둔 기기도 첫 가족 홈으로', (not r['onb']) and '(예시) 우리 집' in r['fam'] and '(예시) 우리 집 홈' in r['where'] and r['lv'] == 'glance', str(r))
    r = pg.evaluate("""() => { var el = document.querySelector('.h5-sl'); return { sw: el.scrollWidth, cw: el.clientWidth, one: Math.abs(el.querySelector('.h5-f').getBoundingClientRect().width - el.clientWidth) < 2, ns: document.documentElement.scrollHeight <= innerHeight + 1, w: document.documentElement.scrollWidth <= innerWidth + 1 }; }""")
    ok(S_, '가족은 한 장만 보이고 옆으로 밀 수 있음 · 화면이 넘치지 않음', r['one'] and r['sw'] > r['cw'] + 50 and r['w'], str(r))
    pg.evaluate("() => { sessionStorage.removeItem('qa.onb'); localStorage.setItem('ds.onb.skip', '1'); }")

def home_feed(pg):
    """가족 홈 「전체」 = 소식 남기기 + 글만 · 맨 아래 한 줄 · 해야 할 일 팝업 · 글쓰기 절반 창(2026-12-03 대표)"""
    S = 'home_feed'
    pg.set_viewport_size({'width': 375, 'height': 667})
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    pg.evaluate("async () => { await window.DS_LEDGER_FAMNEW('(예시) 우리 집'); }"); pg.wait_for_timeout(1500)
    pg.evaluate("() => { var b = document.querySelector('.fam-wb[data-fam-home]'); b && b.click(); }"); pg.wait_for_timeout(1500); clean(pg)
    pg.evaluate("() => { var x = document.querySelector('#fam-sh [data-fam-x]'); x && x.click(); var a = document.querySelector('.h5-all'); if (a && !a.classList.contains('on')) a.click(); scrollTo(0, 0); }"); pg.wait_for_timeout(900)
    pg.evaluate("() => { document.documentElement.removeAttribute('data-qa-show'); if (window.DS_ONE) DS_ONE.sync(); }"); pg.wait_for_timeout(300)
    r = pg.evaluate("""() => { var vis = function (q) { var e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, f = document.querySelector('.gl-foot'), bar = document.querySelector('#tabs:not([hidden])');
      return { feed: !!document.getElementById('gl-feedonly'), hero: vis('#view > .gl-hero'), st: vis('#view > .gl-stats'), cal: vis('#view > .gl-calc'), wh: vis('#view > .fam-where'), prow: vis('.gl-prow'), sug: vis('[data-fh-sug]'), flt: vis('.fh-flt'), box: vis('#fh-line .fh-sbox') || vis('#fh-line'),
        foot: f ? [].map.call(f.querySelectorAll('button'), function (b) { return b.textContent.trim(); }) : [], fb: f ? Math.round(f.getBoundingClientRect().bottom) : 0, fr: f ? Math.round(f.getBoundingClientRect().right) : 0, bt: bar ? Math.round(bar.getBoundingClientRect().top) : 0,
        sh: document.documentElement.scrollHeight, ih: innerHeight, sw: document.documentElement.scrollWidth, iw: innerWidth, me: !!document.querySelector('.h4-me') }; }""")
    if os.environ.get('QA_DBG'): print(pg.evaluate("() => [].map.call(document.getElementById('view').children, c => (c.id||c.className).slice(0,30)+' '+Math.round(c.getBoundingClientRect().top)+'-'+Math.round(c.getBoundingClientRect().bottom)).join('\\n') + '\\nbodyPB ' + getComputedStyle(document.body).paddingBottom + ' viewH ' + document.getElementById('view').getBoundingClientRect().bottom + ' who=' + localStorage.getItem('ds.today.who')"))
    ok(S, '「전체」: 요약 칸 · 일정 줄 · 계획 줄 · 「○○ 홈」 · 바로 나누기 · 종류 칩이 보이지 않음', r['feed'] and not (r['hero'] or r['st'] or r['cal'] or r['wh'] or r['prow'] or r['sug'] or r['flt'] or r['me']), str(r))
    ok(S, '맨 아래 한 줄: 해야 할 일 · 가계부 · 캘린더 · 전체 기능 보기 — 하단바 위 · 넘침 없음 · 화면이 내려가지 않음', len(r['foot']) == 4 and r['foot'][0].startswith('해야 할 일') and '전체 기능 보기' in r['foot'][3] and r['fb'] <= r['bt'] + 1 and r['fr'] <= r['iw'] and r['sh'] <= r['ih'] + 1 and r['sw'] <= r['iw'] + 1, str(r))
    if os.environ.get('QA_SHOT'): pg.screenshot(path=os.environ['QA_SHOT'] + '1.png')
    pg.set_viewport_size({'width': 320, 'height': 568}); pg.wait_for_timeout(500)
    ok(S, '폭 320: 맨 아래 한 줄이 넘치지 않음', pg.evaluate("() => { var f = document.querySelector('.gl-foot'), l = f.lastElementChild.getBoundingClientRect(); return l.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }"))
    pg.set_viewport_size({'width': 375, 'height': 667}); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('.gl-foot [data-glw=todo]').click()"); pg.wait_for_timeout(600)
    r = pg.evaluate("() => { var o = document.querySelector('.gl-wopen[data-for=todo]'); return o ? { fx: getComputedStyle(o).position, td: !!o.querySelector('.gl-todo'), pl: !!o.querySelector('.gl-planbox'), x: !!o.querySelector('.gl-tdx [data-glw=todo]'), off: !!o.querySelector('[data-todo-off]') } : null; }")
    ok(S, '「해야 할 일」 → 아래에서 올라오는 창(할 일 · 계획 · 닫기 · 오늘은 그만 보기)', bool(r) and r['fx'] == 'fixed' and r['td'] and r['pl'] and r['x'] and r['off'], str(r))
    if os.environ.get('QA_SHOT'): pg.screenshot(path=os.environ['QA_SHOT'] + '2.png')
    pg.evaluate("() => document.querySelector('.gl-wopen .gl-tdx [data-glw=todo]').click()"); pg.wait_for_timeout(500)
    ok(S, '닫기', pg.evaluate("() => !document.querySelector('.gl-wopen')"))
    # 저절로 뜨기: 30분 안에는 다시 뜨지 않고, 지나면 다시 · 「오늘은 그만 보기」면 안 뜸
    pg.evaluate("() => { sessionStorage.setItem('qa.todopop', '1'); localStorage.removeItem('ds.todo.pop.skip'); localStorage.setItem('ds.todo.pop.at', String(Date.now())); }")
    pg.evaluate("() => window.DS_LEDGER_TODOPOP && window.DS_LEDGER_TODOPOP(true)"); pg.wait_for_timeout(400)
    a = pg.evaluate("() => !!document.querySelector('.gl-wopen[data-for=todo]')")
    pg.evaluate("() => { localStorage.setItem('ds.todo.pop.at', String(Date.now() - 31 * 60000)); window.DS_LEDGER_TODOPOP(true); }"); pg.wait_for_timeout(500)
    b = pg.evaluate("() => !!document.querySelector('.gl-wopen[data-for=todo]')")
    ok(S, '팝업: 30분 안에는 다시 뜨지 않음 · 지나면 다시 뜸', (not a) and b, str([a, b]))
    pg.evaluate("() => document.querySelector('[data-todo-off]').click()"); pg.wait_for_timeout(500)
    pg.evaluate("() => { localStorage.setItem('ds.todo.pop.at', '0'); window.DS_LEDGER_TODOPOP(true); }"); pg.wait_for_timeout(400)
    ok(S, '「오늘은 그만 보기」 → 그날은 다시 뜨지 않음', pg.evaluate("() => !document.querySelector('.gl-wopen[data-for=todo]')"))
    pg.evaluate("() => localStorage.setItem('ds.todo.pop.skip', '1')")
    r = pg.evaluate("() => { var b = document.querySelector('#fh-line [data-fh-write=text]'); if (!b) return null; b.click(); return 1; }"); pg.wait_for_timeout(700)
    if r:
        r = pg.evaluate("() => { var w = document.getElementById('fh'); if (!w) return null; var b = w.getBoundingClientRect(); return { half: w.classList.contains('fh-half'), top: Math.round(b.top), h: innerHeight, ta: !!document.getElementById('fhBody'), post: !!w.querySelector('[data-fh-post]') }; }")
        ok(S, '소식 남기기 → 아래 절반쯤만 올라오는 창(뒤 화면이 보임) · 글 칸 · 올리기', bool(r) and r['half'] and r['top'] > r['h'] * 0.25 and r['ta'] and r['post'], str(r))
        if os.environ.get('QA_SHOT'): pg.screenshot(path=os.environ['QA_SHOT'] + '3.png')
    else:
        ok(S, '소식 남기기 상자(가족 이야기를 시작한 가족에서만) — 이 시험 자료에는 없음', True)
    for (vw, vh, nm) in ((1280, 800, 'pc'), (820, 1180, 'pad')):
        pg.set_viewport_size({'width': vw, 'height': vh}); pg.wait_for_timeout(900)
        pg.evaluate("() => { var x = document.querySelector('#fh [data-fh-back], #fh [data-fh-close]'); if (x) x.click(); scrollTo(0, 0); if (window.DS_ONE) DS_ONE.sync(); }"); pg.wait_for_timeout(700)
        r = pg.evaluate("() => { var f = document.querySelector('.gl-foot'), bar = document.querySelector('#tabs:not([hidden])'); return { one: document.body.getAttribute('data-one'), ns: document.documentElement.scrollHeight <= innerHeight + 1, w: document.documentElement.scrollWidth <= innerWidth + 1, foot: !!f && !!bar && f.getBoundingClientRect().bottom <= bar.getBoundingClientRect().top + 1, vw: Math.round(document.getElementById('view').getBoundingClientRect().width) }; }")
        ok(S, '%s(%d×%d): 모바일과 같은 한 화면 배치 · 화면이 내려가지 않음 · 넘침 없음(2026-12-03 대표 「PC · 패드도 동일하게」)' % (nm, vw, vh), r['one'] == 'home' and r['ns'] and r['w'] and r['foot'], str(r))
        if os.environ.get('QA_SHOT'): pg.screenshot(path=os.environ['QA_SHOT'] + nm + '.png')

def onescreen(pg):
    """한 화면 대시보드(2026-12-02 대표 「스크롤 없이 한 화면 · 자주 쓰는 기능은 아래쪽 · 터치 3번 안에 기록」): 375×667 에서
    가계부 · 반려동물 · 영유아 대시보드와 가족 홈의 기능이 하단바 위에 모두 들어오는지, 기록 단추가 아래쪽에 보이는지, 칸 → 창 → 닫기, 기록 뒤 그 화면에 머무는지"""
    S_ = 'onescreen'
    pg.set_viewport_size({'width': 375, 'height': 667})
    FIT = """() => { var v = document.getElementById('view'), bar = document.querySelector('#tabs:not([hidden]),#ds-tabs:not([hidden])'), lim = bar.getBoundingClientRect().top, bot = 0;
      [].forEach.call(v.querySelectorAll('*'), function (e) { if (e.closest('#one-bg,.ds-wo,.ds-tgo,.gl-wopen')) return; var c = getComputedStyle(e); if (!e.getClientRects().length || c.visibility === 'hidden' || c.position === 'fixed') return; var b = e.getBoundingClientRect().bottom + scrollY; if (b > bot) bot = b; });
      return { one: document.body.getAttribute('data-one'), bot: Math.round(bot), lim: Math.round(lim), ok: bot <= lim + 1, w: document.documentElement.scrollWidth <= innerWidth + 1, ns: document.documentElement.scrollHeight <= innerHeight + 1, sh: document.documentElement.scrollHeight }; }"""
    POS = "s => { var e = [].filter.call(document.querySelectorAll(s), function (x) { return x.getClientRects().length; })[0]; if (!e) return null; var r = e.getBoundingClientRect(), bar = document.querySelector('#tabs:not([hidden]),#ds-tabs:not([hidden])'); return { y: Math.round(r.top), low: r.top >= innerHeight * 0.45, vis: r.bottom <= bar.getBoundingClientRect().top + 1 }; }"
    # 반려동물
    pg.goto('https://galog.kr/pet/?preview=1', wait_until='commit'); pg.wait_for_timeout(1200)
    pg.evaluate("s => { localStorage.setItem('pet.v1.u-demo', s); }", json.dumps(PET_SEED, ensure_ascii=False))
    pg.goto('https://galog.kr/pet/?preview=1', wait_until='commit'); pg.wait_for_timeout(4800); clean(pg); pg.evaluate("scrollTo(0, 0)"); pg.wait_for_timeout(1800)
    HIDEQA = "() => { document.documentElement.removeAttribute('data-qa-show'); if (window.DS_ONE) DS_ONE.sync(); }"   # 이용자 화면에는 한 줄 기록 칸이 없음(＋ 안에) — 시험용 표시를 떼고 잼
    pg.evaluate(HIDEQA); pg.wait_for_timeout(300)
    r = pg.evaluate(FIT); ok(S_, 'pet · 대시보드 기능이 하단바 위 한 화면에 · 가로 넘침 없음 · 아래로 더 내려가지 않음', r['one'] == 'pet' and r['ok'] and r['w'] and r['ns'], str(r))
    q = pg.evaluate(POS, '#view .gq4 [data-act="quick-add"]'); ok(S_, 'pet · 기록 단추가 화면 아래쪽(엄지 자리)에 스크롤 없이 보임', bool(q) and q['low'] and q['vis'], str(q))
    q = pg.evaluate("() => [].filter.call(document.querySelectorAll('#view .gq-hide > button'), function (b) { return b.getClientRects().length; }).length"); ok(S_, 'pet · 자주 누른 다른 기록 넷이 아래 줄에', q == 4, str(q))
    n = pg.evaluate("S.logs.length"); pg.click('#view .gq4 [data-act="quick-add"]'); pg.wait_for_timeout(700)
    ok(S_, 'pet · 밥 기록 창: 마지막에 준 사료가 미리 채워짐(반응은 비움)', pg.evaluate("() => !!(document.getElementById('ql-name') || {}).value"))
    pg.click('[data-act="save-log"]'); pg.wait_for_timeout(900)
    r = pg.evaluate("n => [S.logs.length - n, S.route, (document.querySelector('#toast') || {}).textContent]", n); ok(S_, 'pet · 터치 2번(밥 → 기록하기)으로 저장 · 알림 글 · 대시보드에 그대로', r[0] == 1 and r[1] == 'today' and '기록했습니다' in (r[2] or ''), str(r))
    n = pg.evaluate("(S.waters || []).length"); pg.click('#view .gq-hide [data-iact="w-quick"]'); pg.wait_for_timeout(700)
    ok(S_, 'pet · 물 기록은 아래 줄에서 터치 1번', pg.evaluate("n => (S.waters || []).length - n === 1 && S.route === 'today'", n))
    pg.evaluate("() => { var x = document.getElementById('dsq-nx') || document.querySelector('[data-qnx-x]'); x && x.click(); }")
    pg.click('.ds-wg .ds-w[data-wg="todo"]'); pg.wait_for_timeout(500)
    r = pg.evaluate("() => { var o = document.querySelector('.ds-wg > .ds-wo'), b = document.getElementById('one-bg'); if (!o) return null; var q = o.getBoundingClientRect(); return { fixed: getComputedStyle(o).position === 'fixed', bottom: Math.round(q.bottom) === innerHeight, head: !!o.querySelector('.one-sh .one-shx'), bg: !!b, y0: scrollY }; }")
    ok(S_, 'pet · 칸을 누르면 아래에서 올라오는 창(닫기 단추 · 어두운 바탕) · 화면은 안 움직임', bool(r) and r['fixed'] and r['bottom'] and r['head'] and r['bg'] and r['y0'] == 0, str(r))
    pg.click('.one-shx'); pg.wait_for_timeout(400)
    ok(S_, 'pet · 닫기 → 창 · 바탕 사라짐', pg.evaluate("() => !document.querySelector('.ds-wg > .ds-wo') && !document.getElementById('one-bg')"))
    pg.click('#view .gq4 [data-act="route"][data-v="meds"]'); pg.wait_for_timeout(600)
    ok(S_, 'pet · 「약 기록」은 화면을 옮기지 않고 창으로', pg.evaluate("() => !!document.getElementById('one-route') && S.route === 'today'"))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    ok(S_, 'pet · Esc 로 닫힘', pg.evaluate("() => !document.getElementById('one-route')"))
    pg.click('#one-note'); pg.wait_for_timeout(400)
    ok(S_, 'pet · 화면 아래 안내 글은 「안내」 → 창에 그대로(진단을 대신하지 않음 · 저작권)', pg.evaluate("() => { var w = document.getElementById('one-more'); return !!w && /대신하지 않습니다/.test(w.textContent) && /저작권/.test(w.textContent); }"))
    pg.click('#one-more .one-shx'); pg.wait_for_timeout(300)
    pg.evaluate("() => { var b = document.querySelector('#ds-tabs [data-t=\"manage\"]'); b && b.click(); }"); pg.wait_for_timeout(900)
    ok(S_, 'pet · 기록 탭은 예전 배치 그대로(한 화면 표시 없음)', pg.evaluate("() => !document.body.hasAttribute('data-one')"))
    # 가계부 · 가족 홈
    pg.goto('https://galog.kr/ledger/', wait_until='commit'); pg.wait_for_timeout(4800); clean(pg); pg.evaluate("scrollTo(0, 0)"); pg.wait_for_timeout(1500)
    pg.evaluate("() => { [].forEach.call(document.querySelectorAll('.lvi-wrap'), function (x) { x.remove(); }); }")   # 설치 안내 카드는 이 단계의 대상이 아님
    pg.evaluate(HIDEQA); pg.wait_for_timeout(300)
    r = pg.evaluate(FIT); ok(S_, 'ledger · 대시보드 기능이 한 화면에 · 가로 넘침 없음 · 아래로 더 내려가지 않음', r['one'] == 'ledger' and r['ok'] and r['w'] and r['ns'], str(r))
    q = pg.evaluate(POS, '#view [data-form="book:expense"]'); ok(S_, 'ledger · 지출 기록 단추가 아래쪽에 보임', bool(q) and q['low'] and q['vis'], str(q))
    n0 = pg.evaluate("() => (window.__OPS || []).length"); pg.click('#view [data-form="book:expense"]'); pg.wait_for_timeout(700); pg.fill('#fAmt', '9000')
    pg.evaluate("() => { var b = [].filter.call(document.querySelectorAll('#sheet button'), function (x) { return x.textContent.trim() === '저장'; })[0]; b && b.click(); }"); pg.wait_for_timeout(1300)
    r = pg.evaluate("n => [(window.__OPS || []).length - n, document.getElementById('sheetWrap').hidden, (document.getElementById('toast') || {}).textContent, document.body.getAttribute('data-lview')]", n0)
    ok(S_, 'ledger · 터치 3번(지출 → 금액 → 저장) · 알림 글 · 대시보드에 머묾', r[0] >= 1 and r[1] and '저장' in (r[2] or '') and r[3] == 'dash', str(r))
    pg.click('.ds-tt .ds-w[data-tt="최근 기록"]'); pg.wait_for_timeout(500)
    ok(S_, 'ledger · 최근 기록 칸 → 창', pg.evaluate("() => { var o = document.querySelector('.ds-tt > .ds-tgo:not([hidden])'); return !!o && getComputedStyle(o).position === 'fixed' && !!o.querySelector('.one-sh'); }"))
    pg.click('.one-shx'); pg.wait_for_timeout(400)
    ok(S_, 'ledger · 닫기', pg.evaluate("() => !document.querySelector('.ds-tt > .ds-tgo:not([hidden])') && !document.getElementById('one-bg')"))
    pg.evaluate("() => { var b = document.querySelector('.fam-wb[data-fam-home]'); b && b.click(); }"); pg.wait_for_timeout(1500); clean(pg)
    pg.evaluate("() => { var x = document.querySelector('#fam-sh [data-fam-x]'); x && x.click(); scrollTo(0, 0); }"); pg.wait_for_timeout(600)
    pg.evaluate(HIDEQA); pg.wait_for_timeout(300)
    r = pg.evaluate(FIT); ok(S_, 'home · 가족 홈이 한 화면에 · 가로 넘침 없음 · 아래로 더 내려가지 않음', r['one'] == 'home' and r['ok'] and r['w'] and r['ns'], str(r))
    # 영유아
    pg.goto('https://galog.kr/baby/', wait_until='commit'); pg.wait_for_timeout(4500); clean(pg)
    if pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
        pg.evaluate("() => document.querySelector('[data-newkid=baby]').click()"); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 봄이'); pg.fill('#fBirth', '2026-08-01'); pg.evaluate("() => document.querySelector('[data-savekid]').click()"); pg.wait_for_timeout(1800); clean(pg)
    pg.evaluate("scrollTo(0, 0)"); pg.wait_for_timeout(2800)
    pg.evaluate(HIDEQA); pg.wait_for_timeout(300)
    r = pg.evaluate(FIT); ok(S_, 'baby · 대시보드 기능이 한 화면에 · 가로 넘침 없음 · 아래로 더 내려가지 않음', r['one'] == 'baby' and r['ok'] and r['w'] and r['ns'], str(r))
    q = pg.evaluate(POS, '#view [data-q="feed"]'); ok(S_, 'baby · 수유 단추가 아래쪽에 보임', bool(q) and q['low'] and q['vis'], str(q))
    pg.click('#view [data-q="feed"]'); pg.wait_for_timeout(600); pg.evaluate("() => { var b = [].filter.call(document.querySelectorAll('#sheet button'), function (x) { return x.textContent.trim() === '지금 기록'; })[0]; b && b.click(); }"); pg.wait_for_timeout(900)
    ok(S_, 'baby · 터치 2번(수유 → 지금 기록) · 대시보드에 머묾', pg.evaluate("() => document.getElementById('sheetWrap').hidden && document.body.getAttribute('data-one') === 'baby'"))
    # 작은 화면 · 넓은 화면
    pg.set_viewport_size({'width': 320, 'height': 568}); pg.wait_for_timeout(700)
    ok(S_, '폭 320: 가로 넘침 없음 · 아래로 더 내려가지 않음', pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
    pg.set_viewport_size({'width': 1280, 'height': 800}); pg.wait_for_timeout(700)
    ok(S_, '폭 1280: 모바일과 같은 한 화면 배치(2026-12-03 대표 「PC · 패드도 동일하게」) · 넘침 없음', pg.evaluate("() => document.body.hasAttribute('data-one') && document.documentElement.scrollWidth <= innerWidth + 1"))
    pg.set_viewport_size({'width': 390, 'height': 844})


RUN = {'home_feed': home_feed, 'onboard': onboard, 'onescreen': onescreen, 'pinpet': pinpet, 'surface': surface, 'pet_back': pet_back, 'pullref': pullref, 'tour_real': tour_real, 'famx': famx, 'pinnote': pinnote, 'glplan': glplan, 'walk_go': walk_go, 'app_and': app_and, 'appfix': appfix, 'walk_still': walk_still, 'bbscope': bbscope, 'petpets': petpets, 'newvis': newvis, 'famwhosh': famwhosh, 'toastui': toastui, 'calmulti': calmulti, 'pet_pdo': pet_pdo, 'petkinds': petkinds, 'pet_dups': pet_dups, 'dups': dups, 'famalso': famalso, 'fam_scope': fam_scope, 'me_share': me_share, 'famlink': famlink, 'me_prof': me_prof, 'flow_home': flow_home, 'fam_at': fam_at, 'fam_one': fam_one, 'lost': lost, 'freeze': freeze, 'tour1': tour1, 'gs_main': gs_main, 'gs_first': gs_first, 'notes': notes, 'who': who, 'qacard': qacard, 'lastval': lastval, 'voice': voice, 'shots': shots, 'conds': conds, 'famhall': famhall, 'stores': stores, 'langfl': langfl, 'homeprof': homeprof, 'pickbar': pickbar, 'ledger': ledger, 'senior': senior, 'senior_sc': senior_sc, 'baby_sc': baby_sc, 'senior_split': senior_split, 'ledger_more': ledger_more, 'ledger_draw': ledger_draw, 'ledger_pm': ledger_pm, 'ledger_ppl': ledger_ppl, 'ledger_cmd': ledger_cmd, 'ledger_fx': ledger_fx, 'ledger_fxask': ledger_fxask, 'ledger_lock': ledger_lock, 'ledger_thing': ledger_thing, 'ledger_recall': ledger_recall, 'care_next': care_next, 'baby_last': baby_last, 'pet': pet, 'pet_live': pet_live, 'pet_chain': pet_chain, 'pet_allergy': pet_allergy, 'pet_checkup': pet_checkup, 'pet_medx': pet_medx, 'pet_vaxprev': pet_vaxprev, 'pet_quickmenu': pet_quickmenu, 'pet_train': pet_train, 'pet_trash': pet_trash, 'pet_vaxlist': pet_vaxlist, 'pet_gpsask': pet_gpsask, 'baby_chain': baby_chain, 'home_ql': home_ql, 'baby': baby, 'links': links, 'widget': widget, 'devcal': devcal, 'family': family, 'baby_std': baby_std, 'care_first': care_first, 'care_pick': care_pick, 'parent': parent, 'parent_sync': parent_sync, 'care_center': care_center, 'livebar': livebar}

GS_OFF = "\ntry { localStorage.setItem('ds.gs.off', '1'); } catch (e) {}"   # 예전 단계는 새 틀(galog-shell.js)을 끄고 기능 · 저장만 봄 — 새 틀은 gs_* 단계가 봄
FX_INIT = "\ntry { localStorage.setItem('ds.fx.v1', JSON.stringify({ cur: 'CHF', skip: 1 })); localStorage.setItem('ds.fx.rates.v1', JSON.stringify({ krw: { CHF: 1600 }, date: '2026-11-24', at: Date.now() })); } catch (e) {}"
if __name__ == '__main__':
    which = sys.argv[1:] or list(RUN)
    if not sys.argv[1:] and 'window.DS_GS_OFF = true' in (ROOT / 'galog-shell.js').read_text():
        which = [k for k in which if not k.startswith('gs')]
    if not sys.argv[1:]:
        which = [k for k in which if k not in ('senior', 'senior_split', 'parent', 'parent_sync')]   # 어르신(부모님) 돌봄은 2026-11-28 종료(DS_SENIOR_OFF) — 닫힌 화면 시험은 이름을 적을 때만   # 「오늘」 새 틀이 꺼져 있으면(2026-11-28 밤 대표) gs_* 는 기본 실행에서 뺌 — 이름을 적으면 그대로 돎
        print('(새 틀 꺼짐 — gs_main · gs_first 건너뜀)', flush=True)
    errs_all = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        for svc in which:
            print(svc, flush=True)
            c = b.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR', service_workers='block', has_touch=(svc == 'pullref')); c.add_init_script(("try { if (!localStorage.getItem('ds.fx.v1')) localStorage.setItem('ds.fx.v1', JSON.stringify({ chosen: 0 })); } catch (e) {}\n" if svc == 'ledger_fxask' else '') + INIT + ('' if svc.startswith('gs') else GS_OFF) + (FX_INIT if svc == 'ledger_fx' else '') + ('\ntry { localStorage.setItem("pet.v1.u-demo", ' + json.dumps(json.dumps(PET_SEED, ensure_ascii=False)) + '); } catch (e) {}' if svc in ('toastui', 'pet_pdo', 'pet_dups', 'pet_live', 'links', 'widget', 'pet_checkup', 'pet_medx', 'pet_train', 'pet_trash', 'pet_vaxlist', 'pet_gpsask', 'care_next') else '') + (WIDGET_INIT if svc == 'widget' else '') + (DEVCAL_INIT if svc == 'devcal' else '')); c.route('**/*', handler)
            pg = c.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            try: RUN[svc](pg)
            except Exception as e: ok(svc, '시험 진행', False, str(e)[:200])
            bad = [e for e in errs if not any(i in e for i in IGN)]
            ok(svc, '화면 스크립트 오류 0건', not bad, ' | '.join(bad[:3]))
            c.close()
        b.close()
    f = [r for r in R if not r[2]]
    print('\n결과: 통과 %d · 실패 %d' % (len(R) - len(f), len(f)))
    sys.exit(1 if f else 0)
