#!/usr/bin/env python3
"""저장 · 수정 · 삭제 자동 시험 (2026-11-23 대표 「기능마다 저장 · 수정 · 삭제까지 자동으로 눌러 보는 시험」)
실제 서버 · 이용자 기록은 쓰지 않는다 — 꾸민 예시 기록이 든 시험 화면(이 폴더의 mock-crud.js: 쓴 내용을 기억하는 가짜 서버).
  python3 scripts/qa-crud/run.py            장부 · 반려동물 · 육아 모두
  python3 scripts/qa-crud/run.py ledger     하나만
결과: 단계마다 통과/실패, 화면 스크립트 오류. 실패가 있으면 종료 코드 1.
필요한 것: playwright(파이썬) · 크롬. 화면 흐름이 바뀌면 이 파일의 단계도 같은 판에서 고친다."""
import sys, re, json, pathlib, os
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[1]
MOCK = (HERE / 'mock-crud.js').read_text()
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
CT = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json', '.woff2': 'font/woff2'}
IGN = ('ResizeObserver', 'Failed to fetch', 'NetworkError', 'Load failed', 'net::', 'favicon')

def handler(route):
    u = route.request.url
    if 'supabase' in u and u.endswith('.js'): return route.fulfill(body=MOCK, content_type='application/javascript')
    if '.supabase.co' in u: return route.fulfill(status=200, body='[]', content_type='application/json', headers={'access-control-allow-origin': '*'})
    if u.startswith('https://galog.kr/'):
        p = re.sub(r'[?#].*$', '', u[len('https://galog.kr/'):]) or 'index.html'
        f = ROOT / p
        if f.is_dir(): f = f / 'index.html'
        if f.is_file(): return route.fulfill(path=str(f), content_type=CT.get(f.suffix, 'application/octet-stream'))
        return route.fulfill(status=404, body='')
    return route.abort()

INIT = """try { localStorage.setItem('ds.help.intro','1'); localStorage.setItem('ds.qa.first','done'); ['asset','semteo','pet','ledger','care'].forEach(function(k){localStorage.setItem('ds-a2hs2:'+k,JSON.stringify({never:1,n:9,t:Date.now()}))}); localStorage.setItem('ds-a2hs','never'); localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify({user:{id:'u-demo'}})); } catch(e){}
document.addEventListener('DOMContentLoaded',function(){var s=document.createElement('style');s.textContent='#ds-chat-btn,#ds-chat,#ds-cs,#previewBar,#ds-beta-pill,#ds-beta-bub,.ds-beta-note,#ds-ia,[id^=ds-a2hs],.ds-a2hs,#ds-sigw,#ds-hi,#ds-help-intro{display:none!important}';document.head.appendChild(s);});"""

R = []
def ok(svc, step, cond, why=''):
    R.append((svc, step, bool(cond), why)); print(('  통과 ' if cond else '  실패 ') + svc + ' · ' + step + ('' if cond else ' — ' + why), flush=True)

def clean(pg):
    pg.evaluate("(function(){['ds-hi','ds-sigw','ds-gd','ds-help-intro'].forEach(function(i){var x=document.getElementById(i);x&&x.remove()});return 1})()")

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
    # 5. 기록할 장부: 아무것도 안 고르면 막힘 · 공간만 고르면 그 공간에만
    form('expense')
    has = pg.evaluate("() => !!document.querySelector('[data-bkto=\"me\"]')")
    ok(S, '「기록할 장부」 줄이 보임(가족 · 사업 공간이 있을 때)', has)
    if has:
        if pg.evaluate("() => document.querySelector('[data-bkto=\"me\"]').getAttribute('aria-pressed') === 'true'"): pg.click('[data-bkto="me"]')
        pg.evaluate("() => [].forEach.call(document.querySelectorAll('[data-bkto][aria-pressed=\"true\"]'), function (b) { b.click(); })")
        pg.fill('#fAmt', '777'); pg.fill('#fMemo', '(시험) 막힘'); pg.click('[data-save="book"]'); pg.wait_for_timeout(900)
        ok(S, '기록할 장부를 안 고르면 저장 안 됨', not pg.evaluate("() => Object.keys(window.__ENT).some(function(k){ var v = window.__ENT[k].value; return v && v.memo === '(시험) 막힘'; })"))
        pg.click('[data-bkto="me"]'); pg.wait_for_timeout(200)
        pg.click('[data-save="book"]'); pg.wait_for_timeout(1300)
        ok(S, '내 장부를 고르면 저장됨', pg.evaluate("() => Object.keys(window.__ENT).some(function(k){ var v = window.__ENT[k].value; return v && v.memo === '(시험) 막힘' && !window.__ENT[k].deleted; })"))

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

    # 자주 찾는 단추마다: 창 열기 → 칸 채우기 → 저장 → 기록 수가 늘었는지(타이머 단추는 뺌)
    tot = lambda: pg.evaluate("() => ['logs','walks','acts','poops','pees','waters','weights','behaviors','grooms','meds','medLogs','vax','visits'].reduce(function (s, k) { return s + ((S[k] || []).length || 0); }, 0)")
    labels = pg.evaluate("() => [].map.call(document.querySelectorAll('.sf-do .sf-big'), function (b) { return (b.textContent || '').trim().split(/\\s+/).slice(0, 3).join(' '); })")
    for lb in labels:
        if '시작' in lb or '재기' in lb: continue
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

    # 자주 찾는 단추마다(잠 단추는 누르면 바로 저장이라 뺌): 저장 → 목록 +1 → 두 번 눌러 삭제 → 원래대로
    labels = pg.evaluate("() => { var t = document.querySelector('#tabs [data-tab=\"dash\"]'); t && t.click(); return 1; }"); pg.wait_for_timeout(700)
    labels = pg.evaluate("() => [].map.call(document.querySelectorAll('.bb-quick button'), function (b) { return (b.textContent || '').trim(); })")
    for lb in labels:
        if '잠' in lb or '타임라인' in lb or 'AI' in lb: continue   # 잠: 누르면 바로 저장 · 타임라인 · AI: 기록 창이 아님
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

RUN = {'ledger': ledger, 'pet': pet, 'baby': baby}
if __name__ == '__main__':
    which = sys.argv[1:] or list(RUN)
    errs_all = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        for svc in which:
            print(svc, flush=True)
            c = b.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR', service_workers='block'); c.add_init_script(INIT); c.route('**/*', handler)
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
