#!/usr/bin/env python3
"""? 안내 고치기 도우미: 항목 하나를 따라가며 단계마다 찾은 자리와, 그때 화면에 보이는 단추 · 칸 · 제목을 보여 줍니다.
  python3 scripts/qa-tour/explore.py ledger:bookList ..."""
import sys, re, pathlib
__file__2 = str(pathlib.Path(__file__).resolve().parent / 'run.py')
src = open(__file__2).read().split('def main():')[0]
_f = __file__; __file__ = __file__2; exec(src); __file__ = _f
from playwright.sync_api import sync_playwright
VIS = """() => { const sc = (window.DS_HELP_CTX && document.querySelector('#sheetWrap:not([hidden]) #sheet, .modal.on, .sheet.on')) || document;
  return [...sc.querySelectorAll('button,a[href],[role=tab],summary,label,input,select,textarea,b,h2,h3,.k')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && !e.closest('#ds-tr,.ds-chi'); })
   .map(e => (e.tagName[0] + ':' + ((e.innerText || e.placeholder || e.getAttribute('aria-label') || e.id || '').trim().replace(/\\s+/g, ' ').slice(0, 22)))).filter((x, i, a) => x.length > 2 && a.indexOf(x) === i).slice(0, 70).join(' | '); }"""
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR'); c.route('**/*', handler); c.add_init_script(INIT)
    c.add_init_script("try{localStorage.setItem('ds.help.intro','1');localStorage.setItem('ds-lang-pick','kr')}catch(e){}"); c.add_init_script(SEED)
    pg = c.new_page()
    for fid in sys.argv[1:]:
        svc = fid.split(':')[0]
        pg.goto(URL[svc], wait_until='commit'); pg.wait_for_timeout(3500)
        if svc == 'baby' and pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
            pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
            try: pg.fill('#ds-qa-in', '분유 120'); pg.keyboard.press('Enter'); pg.wait_for_timeout(900); pg.click('[data-save="1"]'); pg.wait_for_timeout(900)
            except Exception: pass
        pg.evaluate("(id) => window.DS_HELP_CTX.tour(id)", fid); pg.wait_for_timeout(600)
        for _ in range(20):
            st = pg.evaluate("() => window.DS_HELP_CTX.tourState()")
            if not st or not st['moving']: break
            pg.wait_for_timeout(300)
        pg.evaluate("() => window.DS_HELP_CTX.tourEnd()")
        how = pg.evaluate("(id) => (window.DS_HELP_CTX.node(id).how||[]).filter(Boolean)", fid)
        print('=====', fid)
        for k, s in enumerate(how):
            r = pg.evaluate(STEP, {'id': fid, 'k': k})
            print(' %d. %s\n    → %s' % (k + 1, s[:90], (r.get('tag', '') + ' ' + r.get('txt', '')) if r.get('found') else '못 찾음  화면: ' + pg.evaluate(VIS)[:900]))
            if r.get('found') and not r['input'] and not DANGER.search(r['txt']) and k < len(how) - 1:
                for _h in range(3):
                    fp0 = pg.evaluate(FP); pg.evaluate(CLICK, {'id': fid, 'k': k}); pg.wait_for_timeout(800)
                    r2 = pg.evaluate(STEP, {'id': fid, 'k': k})
                    if not r2.get('found') or r2['input'] or DANGER.search(r2['txt']) or (r2['tag'], r2['txt']) == (r['tag'], r['txt']):
                        if _h == 0 and r2.get('found') and (r2['tag'], r2['txt']) == (r['tag'], r['txt']) and not r2['input'] and (pg.evaluate(FP) == fp0 or r2.get('tab')): pg.wait_for_timeout(900); continue  # 화면이 아직 준비 중이라 안 넘어갔으면 한 번 더
                        break
                    print('      → 이어서 ' + r2['tag'] + ' ' + r2['txt']); r = r2
    b.close()
