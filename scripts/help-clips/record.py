#!/usr/bin/env python3
"""기능 가이드(ⓘ) 움직이는 그림 만들기 (2026-11-23 대표 「존재하는 모든 기능 + 앞으로 생길 모든 기능에」)
꾸민 예시 기록이 든 시험 화면(이 폴더의 mock.js · rest.py — 실제 서버 · 이용자 기록은 쓰지 않음)에서
help/<서비스>.js 항목마다 「이 기능 사용하기」(go)를 실제로 눌러 그 모습을 짧게 녹화합니다.
  python3 scripts/help-clips/record.py               모든 기능
  python3 scripts/help-clips/record.py ledger:goal   고른 기능만(새 기능 · 바뀐 기능)
  python3 scripts/help-clips/record.py --missing     그림이 없는 기능만
결과: help/clips/<서비스>-<이름>.mp4 와 목록 help/clips/index.js. 필요한 것: playwright(파이썬) · 크롬 · ffmpeg."""
import sys, os, re, json, time, hashlib, pathlib, subprocess, shutil, tempfile
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[1]; OUT = ROOT / 'help' / 'clips'
MOCK = (HERE / 'mock.js').read_text()
sys.path.insert(0, str(HERE)); from rest import rest  # noqa
CT = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json', '.woff2': 'font/woff2', '.mp4': 'video/mp4'}
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
PAGE = {'ledger': '/ledger/', 'pet': '/pet/?preview=1', 'baby': '/baby/'}
W, H = 390, 780

def handler(route):
    u = route.request.url
    if '.supabase.co' in u and '/storage/' not in u: return rest(route)
    if 'supabase' in u and u.endswith('.js'): return route.fulfill(body=MOCK, content_type='application/javascript')
    if u.startswith('https://galog.kr/'):
        p = re.sub(r'[?#].*$', '', u[len('https://galog.kr/'):]) or 'index.html'
        f = ROOT / p
        if f.is_dir(): f = f / 'index.html'
        if f.is_file(): return route.fulfill(path=str(f), content_type=CT.get(f.suffix, 'application/octet-stream'))
        return route.fulfill(status=404, body='')
    return route.abort()

INIT = """window.__HELP_REC = 1; try { localStorage.setItem('ds.help.intro','1'); localStorage.setItem('ds.qa.first','done'); ['asset','semteo','pet','ledger','care'].forEach(function(k){localStorage.setItem('ds-a2hs2:'+k,JSON.stringify({never:1,n:9,t:Date.now()}))}); localStorage.setItem('ds-a2hs','never'); localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token', JSON.stringify({user:{id:'u-demo'}})); } catch(e){}
document.addEventListener('DOMContentLoaded',function(){var s=document.createElement('style');s.textContent='.lvi-wrap,#ds-hret,#ds-chat-btn,#ds-chat,#ds-cs,#previewBar,#ds-beta-pill,#ds-beta-bub,.ds-beta-note,#ds-ia,[id^=ds-a2hs],.ds-a2hs,#ds-sigw,#ds-hi,.ds-rep,[data-ds-new]::after{display:none!important}*{caret-color:transparent!important}';document.head.appendChild(s);});"""

def prep(pg, svc):
    pg.goto('https://galog.kr' + PAGE[svc], wait_until='commit'); pg.wait_for_timeout(4200)
    pg.evaluate("(function(){['ds-hi','ds-sigw','ds-gd'].forEach(function(i){var x=document.getElementById(i);x&&x.remove()});return 1})()")
    if svc == 'baby' and pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
        pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
    if svc == 'ledger':
        pg.evaluate("(function(){var b=document.querySelector('.spmode [data-sp=\"me\"]');b&&b.click();return 1})()"); pg.wait_for_timeout(600)
    pg.evaluate("window.scrollTo(0,0)")

def items(pg, svc):
    return pg.evaluate("""s => { var d = (window.DS_HELP_DATA||{})[s] || {}, N = d.nodes || {}, out = [];
      Object.keys(N).forEach(function (k) { var n = N[k]; var at = [].concat(n.at || []).filter(function (a) { return a && a.s && a.s.indexOf('#sheet') !== 0; })[0] || null;
        out.push({ id: k, go: !!(n.go && n.go.length), url: n.url || '', at: at, link: ((n.links || [])[0] || [])[0] || '' }); }); return out; }""", svc)

# 그 기능이 보이려면 다른 공간을 골라야 하는 항목(2026-11-23 — 겹친 기록 카드는 가족 · 사업 공간 대시보드에만)
PREP_SP = {'ledger:dupRec': 'store'}
HL = """a => { var L = [].slice.call(document.querySelectorAll(a.s)).filter(function (e) { return e.offsetParent !== null && (!a.txt || (e.textContent || '').indexOf(a.txt) >= 0); }); var e = L[a.eq || 0]; if (!e) return false; e.scrollIntoView({ block: 'center' }); e.style.outline = '3px solid rgba(170,60,40,.85)'; e.style.outlineOffset = '4px'; e.style.borderRadius = e.style.borderRadius || '10px'; return true; }"""

def record_one(b, svc, it, tmp):
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, locale='ko-KR', service_workers='block', record_video_dir=str(tmp), record_video_size={'width': W, 'height': H})
    ctx.add_init_script(INIT); pg = ctx.new_page(); pg.route('**/*', handler)
    t_start = time.time(); ok = True
    try:
        fid = svc + ':' + it['id']
        if it['link'] and not it['go'] and not it['url'] and not it['at']:   # 바로가기 없이 다른 기능으로 잇는 항목 — 이어지는 기능을 찍음
            lsvc = it['link'].split(':')[0] if ':' in it['link'] else svc; prep(pg, lsvc); fid = it['link'] if ':' in it['link'] else svc + ':' + it['link']
        else: prep(pg, svc)
        if fid in PREP_SP or (svc + ':' + it['id']) in PREP_SP:
            pg.evaluate("s => { var b = document.querySelector('.spmode [data-sp=\"' + s + '\"]'); b && b.click(); return 1; }", PREP_SP.get(svc + ':' + it['id'])); pg.wait_for_timeout(1800); pg.evaluate("window.scrollTo(0,0)")
        t0 = time.time() - t_start
        if it['url'] and not (it['go'] and svc == 'ledger' and it['url'].startswith('/ledger')):   # 다른 화면(내 계정 등)에 있는 기능 — 그 화면을 열고 자리를 보여 줌
            u = it['url']; anc = u.split('#', 1)[1] if '#' in u else ''
            pg.goto('https://galog.kr' + u, wait_until='commit'); pg.wait_for_timeout(3500); t0 = time.time() - t_start - 0.4
            found = pg.evaluate(HL, {'s': '#' + anc}) if anc else True
            if not found: ok = False
            pg.wait_for_timeout(2800)
        elif it['link'] and not it['go'] and not it['at']:
            msg = pg.evaluate("f => { var C = window.DS_HELP_CTX; if (!C) return 'no-ctx'; var n = C.node(f); if (!n) return 'no-node'; C.run(f); return ''; }", fid)
            if msg: ok = False
            pg.wait_for_timeout(1200 + 1300 * 3)
        elif it['go']:
            msg = pg.evaluate("f => { var C = window.DS_HELP_CTX; if (!C) return 'no-ctx'; var n = C.node(f); if (!n) return 'no-node'; C.run(f); return ''; }", svc + ':' + it['id'])
            if msg: ok = False
            pg.wait_for_timeout(1200 + 1300 * 3)
        elif it['at']:
            found = pg.evaluate(HL, it['at'])
            if not found: ok = False
            pg.wait_for_timeout(2800)
        else: ok = False
        # 아무 일도 안 일어났으면(조건이 맞지 않아 이동하지 않음) 버림
        t1 = time.time() - t_start
    except Exception as e:
        ok = False; t0 = t1 = 0
    vid = pg.video.path() if pg.video else None
    ctx.close()
    if not ok or not vid: return None
    name = '%s-%s.mp4' % (svc, re.sub(r'[^a-zA-Z0-9_-]', '_', it['id']))
    dst = OUT / name; tmpout = tmp / ('o-' + name)
    dur = max(2.5, min(9.0, t1 - t0))
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-ss', '%.2f' % max(0, t0 - 0.2), '-i', str(vid), '-t', '%.2f' % dur, '-vf', 'fps=15,scale=360:-2', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(tmpout)]
    r = subprocess.run(cmd)
    if r.returncode != 0 or not tmpout.exists() or tmpout.stat().st_size < 3000: return None
    shutil.move(str(tmpout), str(dst)); return name

def write_index():
    m = {}
    for f in sorted(OUT.glob('*.mp4')):
        svc, idd = f.stem.split('-', 1); h = hashlib.md5(f.read_bytes()).hexdigest()[:10]
        m[svc + ':' + idd] = f.name + '?v=' + h
    (OUT / 'index.js').write_text('/* 기능 가이드 움직이는 그림 목록 — scripts/help-clips/record.py 가 만듭니다(손으로 고치지 않음) */\nwindow.DS_HELP_CLIPS = ' + json.dumps(m, ensure_ascii=False, indent=0) + ';\n')
    return m

def main():
    args = sys.argv[1:]; only = [a for a in args if ':' in a]; missing = '--missing' in args
    OUT.mkdir(parents=True, exist_ok=True); have = write_index()
    tmp = pathlib.Path(tempfile.mkdtemp())
    done = fail = 0; failed = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME)
        for svc in ['ledger', 'pet', 'baby']:
            ctx = b.new_context(viewport={'width': W, 'height': H}); ctx.add_init_script(INIT); pg = ctx.new_page(); pg.route('**/*', handler); prep(pg, svc); L = items(pg, svc); ctx.close()
            for it in L:
                fid = svc + ':' + it['id']
                if only and fid not in only: continue
                if missing and fid in have: continue
                n = record_one(b, svc, it, tmp)
                if n: done += 1; print('✓', fid, n, flush=True)
                else: fail += 1; failed.append(fid); print('·', fid, '(그림 없음 — 시험 화면에 그 기록 · 조건이 없거나 바로가기가 없음)', flush=True)
        b.close()
    m = write_index(); shutil.rmtree(tmp, ignore_errors=True)
    print('[help-clips] 새로 찍음 %d · 못 찍음 %d · 전체 그림 %d' % (done, fail, len(m)))
    (OUT / 'missing.txt').write_text('\n'.join(failed) + '\n') if failed and not only else None

if __name__ == '__main__': main()
