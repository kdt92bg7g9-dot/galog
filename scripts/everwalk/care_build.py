"""돌봄 기록 (everwalk.app/care) 만들기 — tools/build.py 가 부릅니다.

DATASMITH Pet 의 영어 화면을 그대로 복사해 Everwalk 이름·색으로 보여 줍니다(2026-11-16 대표 지시: 옮기기가 아니라 복사).
 · 넣지 않는 것: 커뮤니티·산책 파티·산책 친구·가계부 연결·DATASMITH 공통 메뉴·설치 안내·방문 집계·화면 모드.
 · 들어올 때 tools/care/boot.js 가 로그인과 오픈 베타 이용 권한(everwalk_care_join, sql/1188)을 확인한 뒤 화면을 시작합니다.
"""
import json, pathlib, re, shutil, subprocess, time
V = time.strftime('%m%d%H%M')   # 새로 올릴 때마다 바뀌는 표시 — 브라우저가 옛 파일을 붙들지 않게
TEXT = {'.html', '.js', '.webmanifest', '.json', '.css', '.txt'}
ROOT = ['datasmith-saveguard.js', 'datasmith-unify.css', 'datasmith-unify.js', 'datasmith-tokens.css', 'datasmith-shell.css', 'datasmith-insight.js', 'datasmith-wake.js', 'datasmith-viz.js']   # 함께 쓰는 공통 파일(→ /care/s/)
DROP = ['service-gate.js', 'datasmith-community-consent.js', 'walkfriends.js', 'walkparty.js', 'crossrec.js', 'global-nav.js', 'ds-traffic.js', 'install-prompt.js', 'datasmith-theme.js', 'datasmith-guard.js', 'everwalk-move.js']
WORDS = [("Manage your pet's records, allergies and community in one place.", "Keep your pet's records and allergies in one place."), ('DATASMITH<span>PET</span>', 'EVERWALK<span> CARE</span>'), ('DATASMITH PET', 'EVERWALK CARE'), ('DATASMITH Pet', 'Everwalk'), ('a DATASMITH account', 'an Everwalk account'),
         ('DATASMITH Account &gt; Sharing', 'your Everwalk account'), ('//DATASMITH//Pet//KO', '//Everwalk//Care//EN'), ("app: 'Pet'", "app: 'Everwalk Care'")]
LANG = 'en'   # build.py 가 정해 줌('kr' = 한국어판)
# 한국어판(2026-11-17 대표 지시): 항목 · 문구는 DATASMITH Pet 과 똑같이, 해외용이라 뺐던 커뮤니티 · 산책 파티 · 산책 친구 · 함께 관리도 다시 넣음.
# 가계부 연결(crossrec)만 계속 뺌 — everwalk.app 에는 가계부 화면이 없음. DATASMITH 를 가리키는 문장(내 계정 · 약관)은 이름을 바꾸지 않고 datasmith.co.kr 로 이어 줌(같은 계정).
KR_BACK = ['datasmith-community-consent.js', 'walkfriends.js', 'walkparty.js']
def drop(): return [n for n in DROP if not (LANG == 'kr' and n in KR_BACK)]
DS = 'https://datasmith.co.kr'
WORDS_KR = [('DATASMITH<span>PET</span>', 'EVERWALK<span> CARE</span>'), ('DATASMITH PET', 'EVERWALK CARE'), ('가록<span>PET</span>', 'EVERWALK<span> CARE</span>'), ('가록 PET', 'EVERWALK CARE'), ("app: 'Pet'", "app: 'Everwalk Care'")]   # 글 속의 「DATASMITH Pet」은 그대로 둠(같은 기록)
Q = r'''(["'`(=])'''

def text(s, name):
    if name.endswith(('.js', '.css')): s = re.sub(r'/\*.*?\*/', lambda m: '' if re.search('DATASMITH' if LANG == 'kr' else '[가-힣]|DATASMITH', m.group(0)) else m.group(0), s, flags=re.S)
    for a, b in (WORDS_KR if LANG == 'kr' else WORDS): s = s.replace(a, b)
    if LANG != 'kr': s = re.sub(r'DATASMITH(?![_A-Za-z])', 'Everwalk', s)                       # 화면 글의 이름(코드 이름 DATASMITH_CONFIG 등은 그대로)
    s = s.replace('%2Fpet%2F', '%2Fcare%2F').replace('next=/pet/', 'next=/care/')
    s = re.sub(Q + r'/(?:en/|kr/)?pet/', lambda m: m.group(1) + '/care/', s)
    s = re.sub(Q + r'/(?:en/|kr/)?(datasmith-[a-z-]+\.(?:js|css))', lambda m: m.group(1) + '/care/s/' + m.group(2), s)
    if LANG == 'kr':
        s = re.sub(Q + r'/(?:en/|kr/)?policies/((?:privacy|terms|community)\.html)', lambda m: m.group(1) + DS + '/policies/' + m.group(2), s)
        s = re.sub(Q + r'/(?:en/|kr/)?(account\.html)', lambda m: m.group(1) + DS + '/' + m.group(2), s)
    s = re.sub(Q + r'/(?:en/|kr/)?policies/privacy\.html', lambda m: m.group(1) + '/privacy-policy.html', s)
    s = re.sub(Q + r'/(?:en/|kr/)?policies/(?:terms|community)\.html', lambda m: m.group(1) + '/terms.html', s)
    s = re.sub(Q + r'''/(?:en/|kr/)?(?:account|brand|version)\.html[^"'`)]*''', lambda m: m.group(1) + '/care/', s)
    s = re.sub(Q + r'/(?:en/|kr/)?login\.html', lambda m: m.group(1) + '/login.html', s)
    s = re.sub(Q + r'/(?:en|kr)/(?=["\'`)])', lambda m: m.group(1) + '/', s)
    return s

OWN = re.compile(r'^/(?:care/|login\.html|delete\.html|terms\.html|privacy-policy\.html|$|\?|#)|^/(?:rest|auth|functions|storage)/v1')
def leftovers(s):
    return [m for m in re.findall(r'''(?:href|src|action)\s*=\s*\\?["'](/[^"'\\ <>]*)|location\.(?:href|replace|assign)\s*[=(]\s*["'`](/[^"'`]*)''', s) for m in m if m and not OWN.search(m)]

def index(s, srcs_out):
    def cut(pat, n=1):
        nonlocal s
        s, c = re.subn(pat, '', s, flags=re.S); assert c >= n, ('care index: 찾지 못함', pat[:60])
    cut(r'<meta property="og:[^>]*>', 3); cut(r'<meta name="twitter:[^>]*>', 0); cut(r'<link rel="alternate" hreflang[^>]*>', 0); cut(r'<link rel="canonical"[^>]*>', 0)
    cut(r'<script type="application/ld\+json">.*?</script>', 0)
    cut(r'<link rel="icon" href="[^"]*favicon\.ico[^"]*"[^>]*>', 0)
    cut(r'<link rel="preconnect"[^>]*>', 0); cut(r'<link rel="stylesheet" href="[^"]*/fonts/[^"]*">', 1)
    cut(r'<div id="ds-tr-note".*?</div>\s*<script>.*?</script>', 0)
    for n in drop(): cut(r'<script src="[^"]*' + re.escape(n) + r'[^"]*"[^>]*></script>', 0)
    assert not any(n in s for n in drop()), [n for n in drop() if n in s]
    cut(r'<script>window\.DS_NAV_DRAWER = 1;[^<]*</script>')
    s, c = re.subn(r'<div data-ds-links.*?</div>\s*<div class="ds-biz".*?</div>(?=\s*</div>\s*</aside>)',
        '<div class="ew-beta"><a href="/">Everwalk</a> · <a href="/terms.html">Terms</a> · <a href="/privacy-policy.html">Privacy</a> · <a href="/delete.html">Delete account</a><br>Contact: <a href="mailto:admin@datasmith.co.kr?subject=%5BEverwalk%5D">admin@datasmith.co.kr</a><br>Everwalk is in open beta. Care records are free during the open beta, and this may change. The Terms apply.</div>', s, flags=re.S)
    assert c == 1, 'care index: 왼쪽 메뉴 아래 안내를 찾지 못함'
    s = s.replace('window.DS_NAV_LOGOUT = function () { try { return window.Auth.signOut(); } catch (e) {} };', '')
    s = re.sub(r'<title>[^<]*</title>', '<title>Care records · Everwalk</title><meta name="robots" content="noindex">', s, 1)
    s = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="Walks, meals, vaccines, weight and medication for the pet beside you, in one place.">', s, 1)
    s = re.sub(r'<meta name="theme-color" content="[^"]*">', '<meta name="theme-color" content="#3C54A8">', s, 1)
    s = re.sub(r'<html lang="[^"]*"', '<html lang="en" data-ds-theme="light" data-ds-mode="light"', s, 1)
    head, body = s.split('<body>', 1)
    head = re.sub(r'<script src="[^"]*datasmith-unify\.js[^"]*"[^>]*></script>', '', head)   # 탭 줄은 화면을 시작한 뒤에 부름
    srcs = re.findall(r'<script src="((?!https:)[^"]+)"[^>]*></script>', body)   # 화면을 시작하는 스크립트는 이용 권한을 확인한 뒤 boot.js 가 차례로 부름
    body = re.sub(r'<script src="(?!https:)[^"]+"[^>]*></script>\n?', '', body)
    srcs = [x if x.startswith('/') else '/care/' + x for x in srcs] + ['/care/s/datasmith-unify.js'] + ([] if LANG == 'kr' else ['/care/units.js?v=' + V]) + ['/care/look.js?v=' + V]   # 단위(lb · mi) 바꾸기는 영어판에만
    assert len(srcs) > 20 and any('/care/js/app.js' in x for x in srcs), srcs[:5]
    srcs_out.extend(srcs)
    head = head.replace('</head>', '<link rel="stylesheet" href="/care/care.css?v=' + V + '"></head>')
    bar = '\n<div id="ew-bar"><button type="button" id="cb-menu" aria-label="Menu">&#9776;</button><a class="ew-brand" href="/care/">Everwalk<span>Care</span></a><span class="ew-sp"></span><a href="/">Meadow</a>' + ('<a id="ew-ds" href="https://datasmith.co.kr/pet/">DATASMITH</a>' if LANG == 'kr' else '') + '<button type="button" id="ew-out">Sign out</button></div>\n'
    body = bar + body.replace('</body>', '<script>window.EW_CARE = 1; ' + ('' if LANG == 'kr' else 'window.EW_CARE_LITE = 1; ') + 'window.EW_CARE_SCRIPTS = ' + json.dumps(srcs) + ';</script>\n<script src="/care/boot.js?v=' + V + '"></script>\n</body>')
    s = head + '<body>' + body
    if LANG == 'en': assert not re.search('[가-힣]', re.sub(r'<!--.*?-->|/\*.*?\*/', '', s, flags=re.S)), re.findall('[가-힣]+', s)[:8]
    return s

def build(site, HERE, sburl, sbkey, TOOLS):
    en, out, T = site / LANG, HERE / 'care', TOOLS / 'care'
    from ko import ko, left as ko_left
    (out / 's').mkdir(parents=True)
    todo = [(f, f.relative_to(en / 'pet')) for f in (en / 'pet').rglob('*') if f.is_file() and 'everwalk' not in f.relative_to(en / 'pet').parts and f.name not in drop()]
    todo += [(en / n, pathlib.Path('s') / n) for n in ROOT + (['datasmith-community-consent.js'] if LANG == 'kr' else [])]
    srcs = []
    for f, rel in todo:
        dst = out / rel; dst.parent.mkdir(parents=True, exist_ok=True)
        if f.suffix not in TEXT or 'vendor' in rel.parts: shutil.copy(f, dst); continue
        s = text(f.read_text(), f.name)
        if rel.parts[0] == 's': s = s.replace('location.pathname', "location.pathname.replace(/^\\/care(?=\\/|$)/, '/pet')")   # 공통 파일은 주소가 /pet 일 때처럼 움직이게
        if LANG == 'en' and rel.name == 'app.js' and rel.parts[0] == 'js':   # 금액 단위: 가입할 때 고른 나라의 통화 표시(숫자는 바꾸지 않음)
            n0 = s.count('USD')
            s = s.replace('<small> USD</small>', "<small> ${window.EW_CUR || 'USD'}</small>").replace("' USD'", "(' ' + (window.EW_CUR || 'USD'))").replace('(USD)', "(${window.EW_CUR || 'USD'})")
            assert n0 and s.count("EW_CUR || 'USD'") == n0, ('app.js 통화 표시 자리를 찾지 못했습니다', n0, s.count("EW_CUR || 'USD'"))
        if rel.name == 'manifest.webmanifest':
            j = json.loads(s); j.update(name='Everwalk Care', short_name='Everwalk', start_url='/care/', scope='/care/', background_color='#F5F1FA', theme_color='#3C54A8'); j.pop('description', None)
            s = json.dumps(j, ensure_ascii=False, indent=1)
        if rel.name == 'index.html':
            s = index(s, srcs)
            if LANG == 'kr':
                s = ko(s).replace('<br>Contact: <a', '<br>문의: <a').replace('Everwalk is in open beta. Care records are free during the open beta, and this may change. The Terms apply.', 'Everwalk Care 는 BETA 기간 동안 무료이며, 바뀔 수 있습니다. 이용약관이 적용됩니다.').replace('aria-label="Menu"', 'aria-label="메뉴"').replace('<html lang="en"', '<html lang="ko"')
        code = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
        if LANG != 'kr': assert not re.search(r'DATASMITH(?![_A-Za-z])|Datasmith', code), (str(rel), re.findall(r'.{30}DATASMITH(?![_A-Za-z]).{20}', code)[:3])
        bad = leftovers(s); assert not bad, (str(rel), bad[:6])
        dst.write_text(s)
    kk = (lambda x: ko(x)) if LANG == 'kr' else (lambda x: x)
    (out / 'boot.js').write_text(((T / 'link.kr.js').read_text() + '\n' if LANG == 'kr' else '') + kk((T / 'boot.js').read_text().replace('__SBURL__', sburl).replace('__SBKEY__', sbkey).replace('__V__', V))); shutil.copy(T / 'care.css', out / 'care.css'); (out / 'units.js').write_text(kk((T / 'units.js').read_text())); shutil.copy(T / 'look.js', out / 'look.js')
    # 아이콘 · 파비콘은 Everwalk 것으로(홈 화면에 추가했을 때 DATASMITH Pet 그림이 나오지 않게)
    ic = HERE / 'icons'; img = out / 'assets' / 'img'
    for a, b in [('icon-192.png', 'icon-192.png'), ('icon-512.png', 'icon-512.png'), ('icon-maskable.png', 'icon-maskable.png'), ('apple-touch-icon.png', 'apple-touch-icon.png'), ('favicon-32.png', 'favicon-32.png'), ('icon.svg', 'favicon.svg'), ('icon.svg', 'favicon-light.svg')]:
        assert (ic / a).exists() and (img / b).exists(), ('아이콘 자리를 찾지 못했습니다', a, b); shutil.copy(ic / a, img / b)
    for x in srcs: assert (HERE / x.split('?')[0].lstrip('/')).exists(), ('care: 없는 파일', x)
    for f in out.rglob('*.js'):
        if 'vendor' not in f.parts: subprocess.run(['node', '--check', str(f)], check=True)
