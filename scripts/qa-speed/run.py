#!/usr/bin/env python3
"""화면 속도 재기 (2026-11-29 대표 「평소 속도 대비 느려지면 그 즉시 최적화」)
qa-crud 와 같은 가짜 서버 시험 화면으로 저장소 파일을 열어 잰다 — 실제 서버 · 이용자 기록은 쓰지 않는다.
  python3 scripts/qa-speed/run.py                 재서 JSON 으로 찍음(화면마다 3번, 가운데 값)
  python3 scripts/qa-speed/run.py --write         docs/SPEED-BASELINE.json 을 새로 씀(처음 만들 때 · 더 빨라졌을 때만)
  python3 scripts/qa-speed/run.py --compare       기준과 견줘 「느려짐」을 찍음(있으면 종료 코드 1)
  python3 scripts/qa-speed/run.py --n 6 ledger    횟수 · 화면 고르기
재는 것: fcp(처음 그려짐) · ready(누를 수 있게 됨 = DOM 준비와 마지막 긴 작업 끝 가운데 늦은 쪽) · long(50ms 넘는 긴 작업 합)
 · files/bytes(스크립트 · 스타일 · 그림 따로) · 가계부 탭 바꾸기 · 지출 저장 뒤 목록에 보일 때까지.
느려짐 기준: 시간 30% 이상 + 150ms 이상 / 파일 크기 15% 이상 / 긴 작업 200ms 이상."""
import sys, json, pathlib, statistics, datetime, subprocess
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / 'scripts' / 'qa-crud'))
import importlib.util
spec = importlib.util.spec_from_file_location('qacrud', ROOT / 'scripts' / 'qa-crud' / 'run.py'); Q = importlib.util.module_from_spec(spec); spec.loader.exec_module(Q)
from playwright.sync_api import sync_playwright
BASE = ROOT / 'docs' / 'SPEED-BASELINE.json'
PAGES = [('welcome', '/welcome.html'), ('login', '/login.html'), ('ledger', '/ledger/'), ('pet', '/pet/'), ('baby', '/baby/'), ('account', '/account.html')]
PERF = """window.__LT = []; try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { window.__LT.push([e.startTime, e.duration]); }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}"""
KIND = {'.js': 'script', '.css': 'style', '.png': 'image', '.svg': 'image', '.jpg': 'image', '.webp': 'image', '.woff2': 'font', '.html': 'doc'}
ACC = {}
G = "getSession:function(){return Promise.resolve({data:{session:{user:user,access_token:'x'}},error:null})}"
assert G in Q.MOCK
MOCK_OUT = Q.MOCK.replace(G, "getSession:function(){return Promise.resolve({data:{session:window.__NOAUTH?null:{user:user,access_token:'x'}},error:null})}")   # 로그인 전 화면용 — 가짜 서버가 「로그인 안 함」으로 답함
def handler(route):
    u = route.request.url
    if 'supabase' in u and u.split('?')[0].endswith('.js'): return route.fulfill(body=MOCK_OUT, content_type='application/javascript')
    if u.startswith('https://galog.kr/'):
        import re
        p = re.sub(r'[?#].*$', '', u[len('https://galog.kr/'):]) or 'index.html'; f = ROOT / p
        if f.is_dir(): f = f / 'index.html'
        if f.is_file():
            k = KIND.get(f.suffix, 'other'); a = ACC.setdefault(k, [0, 0]); a[0] += 1; a[1] += f.stat().st_size
    return Q.handler(route)

def one(b, name, path):
    ACC.clear()
    c = b.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR', service_workers='block')
    c.add_init_script(Q.INIT + Q.GS_OFF + '\n' + PERF + ("\nwindow.__NOAUTH = 1; try { localStorage.removeItem('sb-rnyfvhttbqkuaixotloc-auth-token'); } catch (e) {}" if name in ('welcome', 'login') else '')); c.route('**/*', handler)   # 소개 · 로그인은 로그인 전 화면으로 잰다
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
    pg.goto('https://galog.kr' + path, wait_until='commit'); pg.wait_for_timeout(4500)
    m = pg.evaluate("""() => { var n = performance.getEntriesByType('navigation')[0] || {}; var p = performance.getEntriesByName('first-contentful-paint')[0];
      var lt = (window.__LT || []).filter(function (x) { return x[0] < 4000; }); var long = lt.reduce(function (s, x) { return s + x[1]; }, 0); var last = lt.reduce(function (s, x) { return Math.max(s, x[0] + x[1]); }, 0);
      return { fcp: p ? p.startTime : 0, ready: Math.max(n.domContentLoadedEventEnd || 0, last), long: long, path: location.pathname }; }""")
    if m['path'].rstrip('/') != path.rstrip('/'): print('  (주소 바뀜 ' + path + ' → ' + m['path'] + ')', file=sys.stderr)
    r = {'fcp': round(m['fcp']), 'ready': round(m['ready']), 'long': round(m['long']), 'errors': len(errs)}
    files = {k: {'n': v[0], 'bytes': v[1]} for k, v in sorted(ACC.items())}
    if name == 'ledger':
        Q.clean(pg)
        pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=\"me\"]');b&&b.click();return 1})()"); pg.wait_for_timeout(700)
        if Q.click_text(pg, 'button', '지출 기록'):
            pg.wait_for_timeout(700); pg.fill('#fAmt', '12345'); pg.fill('#fMemo', '(시험) 속도')
            ms = pg.evaluate("""() => new Promise(function (res) { var t0 = performance.now(); document.querySelector('[data-save="book"]').click();
              (function w() { var k = Object.keys(window.__ENT || {}).filter(function (k) { var e = window.__ENT[k]; return e.value && e.value.memo === '(시험) 속도'; })[0];
                if (k && document.querySelector('[data-ebook="' + k.split('/')[1] + '"]')) return res(performance.now() - t0); if (performance.now() - t0 > 5000) return res(-1); requestAnimationFrame(w); })(); })""")
            r['save'] = round(ms)
        else: r['save'] = -1
        pg.wait_for_timeout(900)
        for t in ('manage', 'report', 'settings', 'dash'):
            ms = pg.evaluate("""t => new Promise(function (res) { var b = document.querySelector('#tabs [data-tab="' + t + '"]'); if (!b) return res(-1); var t0 = performance.now(); b.click(); requestAnimationFrame(function () { requestAnimationFrame(function () { res(performance.now() - t0); }); }); })""", t)
            r['tab_' + t] = round(ms); pg.wait_for_timeout(500)
    c.close(); return r, files, m['path']

def measure(n, only):
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=Q.CHROME, args=['--no-sandbox'])
        for name, path in PAGES:
            if only and name not in only: continue
            runs = []; files = None
            one(b, name, path)                      # 첫 번은 버림(브라우저 준비)
            for _ in range(n):
                r, files, _p = one(b, name, path); runs.append(r)
            med = {k: int(statistics.median([x[k] for x in runs])) for k in runs[0]}
            med['errors'] = max(x['errors'] for x in runs)
            out[name] = {'path': path, 'time': med, 'files': files, 'bytes': sum(v['bytes'] for v in files.values())}
            print('  ' + name + ' ' + json.dumps(med, ensure_ascii=False), file=sys.stderr, flush=True)
        b.close()
    return out

def slow(base, cur):
    bad = []
    for name, c in cur.items():
        b = base.get('pages', {}).get(name)
        if not b: continue
        for k, v in c['time'].items():
            o = b['time'].get(k)
            if o is None or k == 'errors' or v < 0 or o < 0: continue
            if k == 'long':
                if v - o >= 200: bad.append((name, k, o, v))
            elif v >= o * 1.3 and v - o >= 150: bad.append((name, k, o, v))
        if c['bytes'] >= b['bytes'] * 1.15: bad.append((name, 'bytes', b['bytes'], c['bytes']))
    return bad

if __name__ == '__main__':
    a = sys.argv[1:]; n = 3
    if '--n' in a: i = a.index('--n'); n = int(a[i + 1]); del a[i:i + 2]
    only = [x for x in a if not x.startswith('--')]
    cur = measure(n, only)
    if '--write' in a:
        old = json.loads(BASE.read_text()) if BASE.exists() else {}
        pages = old.get('pages', {}); pages.update(cur)
        ver = (ROOT / 'VERSION').read_text().strip(); sha = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        BASE.write_text(json.dumps({'measured': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'version': ver, 'commit': sha, 'how': 'python3 scripts/qa-speed/run.py (시험 화면 · 가짜 서버 · 폭 390 · 화면마다 3번 가운데 값, 시간은 ms)', 'note': old.get('note', []), 'pages': pages}, ensure_ascii=False, indent=1) + '\n')
        print('기준 파일 씀: ' + str(BASE))
    elif '--compare' in a:
        bad = slow(json.loads(BASE.read_text()), cur)
        for x in bad: print('느려짐 %s · %s: %s → %s' % x)
        print('느려진 곳 %d' % len(bad)); sys.exit(1 if bad else 0)
    else: print(json.dumps(cur, ensure_ascii=False, indent=1))
