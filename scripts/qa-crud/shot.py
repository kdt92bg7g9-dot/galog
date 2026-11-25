#!/usr/bin/env python3
"""화면 그림 찍기(2026-11-25 리디자인 점검) — qa-crud 와 같은 가짜 서버로 장부 · 반려동물 · 육아 탭을 390px 로 찍는다.
  python3 scripts/qa-crud/shot.py [ledger|pet|baby ...] [--out /tmp/shots]
실제 서버 · 이용자 기록은 쓰지 않는다."""
import sys, json, pathlib, os
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import run as R
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else '/tmp/shots'); OUT.mkdir(parents=True, exist_ok=True)
W = int(sys.argv[sys.argv.index('--w') + 1]) if '--w' in sys.argv else 390
args = [a for a in sys.argv[1:] if not a.startswith('--') and a != str(OUT) and a != str(W)]
TABS = {'ledger': ('https://galog.kr/ledger/', "#tabs [data-tab='%s']", ['dash', 'manage', 'report', 'settings']),
        'pet': ('https://galog.kr/pet/?preview=1', None, ['today', 'manage', 'rep', 'set']),
        'baby': ('https://galog.kr/baby/', None, ['dash', 'manage', 'report', 'set'])}
def tab(pg, svc, t):
    if svc == 'ledger': pg.evaluate("t => { var b = document.querySelector('#tabs [data-tab=\"' + t + '\"]'); b && b.click(); }", t)
    elif svc == 'pet': pg.evaluate("t => { var b = document.querySelector('#ds-tabs [data-t=\"' + t + '\"]'); b && b.click(); }", 'dash' if t == 'today' else t)
    else: pg.evaluate("t => { var b = [].filter.call(document.querySelectorAll('[data-tab],[data-view],[data-route],.tabs button, nav button'), function (x) { return x.offsetParent && (x.getAttribute('data-tab') === t || x.getAttribute('data-view') === t || x.getAttribute('data-route') === t); })[0]; b && b.click(); }", t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=R.CHROME, args=['--no-sandbox'])
    for svc in (args or list(TABS)):
        url, _, tabs = TABS[svc]
        c = b.new_context(viewport={'width': W, 'height': 844 if W < 700 else 900}, locale='ko-KR', service_workers='block', device_scale_factor=1)
        import datetime, copy
        SEED = copy.deepcopy(R.PET_SEED); now = datetime.datetime.now()
        iso = lambda h, m: now.replace(hour=h, minute=m, second=0, microsecond=0).isoformat()
        SEED['logs'] = [{'id': 'l1', 'ts': iso(8, 10), 'type': '사료', 'name': '(예시) 사료', 'amount': 60, 'unit': 'g', 'grams': 60}, {'id': 'l2', 'ts': iso(12, 30), 'type': '간식', 'name': '(예시) 간식', 'amount': 1, 'unit': '개'}]
        SEED['walks'] = [{'id': 'w1', 'start': iso(18, 30), 'end': iso(19, 12), 'durationMin': 42, 'distanceKm': 1.8}]
        SEED['poops'] = [{'id': 'p1', 'ts': iso(7, 40), 'color': '갈색'}]
        c.add_init_script(R.INIT + ('\ntry { localStorage.setItem("pet.v1.u-demo", ' + json.dumps(json.dumps(SEED, ensure_ascii=False)) + '); } catch (e) {}' if svc == 'pet' else ''))
        c.route('**/*', R.handler); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.goto(url, wait_until='commit'); pg.wait_for_timeout(4500); R.clean(pg)
        if svc == 'baby' and pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
            pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 봄이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
            for lab in ['체온', '기저귀', '수면']:
                R.click_text(pg, 'button', lab); pg.wait_for_timeout(600)
                t = pg.evaluate("() => { var i = document.querySelector('#fC,#fTemp,input[inputmode=decimal]'); return i ? '#' + i.id : ''; }")
                if t and lab == '체온': pg.fill(t, '36.8')
                pg.evaluate("() => { var b = document.querySelector('[data-save=\"1\"]'); b && b.click(); }"); pg.wait_for_timeout(700)
                pg.evaluate("() => { try { var x = document.querySelector('.sheet-wrap:not([hidden]) [data-x], #sheetWrap [data-close]'); x && x.click(); } catch (e) {} }"); pg.wait_for_timeout(300)
        for t in tabs:
            tab(pg, svc, t); pg.wait_for_timeout(900); R.clean(pg)
            pg.screenshot(path=str(OUT / ('%s-%s.png' % (svc, t))), full_page=True)
            ov = pg.evaluate("() => { var W = document.documentElement.clientWidth, o = []; document.querySelectorAll('body *').forEach(function (e) { var r = e.getBoundingClientRect(); if (r.width && e.offsetParent !== null && r.right > W + 1 && getComputedStyle(e).position !== 'fixed') o.push((e.id || e.className || e.tagName).toString().slice(0, 40) + ':' + Math.round(r.right)); }); return o.slice(0, 6); }")
            print(svc, t, 'overflow:', ov or 0)
            for sub in ({'pet': {'rep': ['성분 분석', '급여·칼로리']}}.get(svc, {}).get(t, [])):
                R.click_text(pg, 'button', sub); pg.wait_for_timeout(900); R.clean(pg)
                pg.screenshot(path=str(OUT / ('%s-%s-%s.png' % (svc, t, sub.replace('·', '')))), full_page=True)
        bad = [e for e in errs if not any(i in e for i in R.IGN)]
        print(svc, 'errors:', bad[:3] or 0); c.close()
    b.close()
