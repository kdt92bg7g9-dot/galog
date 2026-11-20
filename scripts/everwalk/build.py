#!/usr/bin/env python3
"""everwalk.app 사이트 만들기.

Everwalk 의 원본은 DATASMITH 저장소(pet/everwalk)에 하나만 둡니다. 이 스크립트가 그 원본으로
everwalk.app 에서 바로 열리는 사이트(영어만, 맨 위)를 이 저장소에 만들어 넣습니다.

    python3 tools/build.py /path/to/datasmith

하는 일
 1) DATASMITH 의 한국어판·영어판 만들기(scripts/build-locales.js)를 Everwalk 파일에만 돌립니다.
 2) 주소를 고칩니다(2026-11-16 대표 지시: everwalk.app 은 해외 전용 — 한국어 없음): /en/pet/everwalk/ → / , 옛 /en/ 주소는 / 로 넘김, 그 밖의 DATASMITH 화면(내 계정·약관)은 datasmith.co.kr 로.
 3) 로그인·가입·비밀번호 찾기 화면(tools/login.tpl.html, 영어)을 만들어 넣습니다. 가입은 SIGNUP_OPEN 이 True 일 때만 보입니다.
이 저장소의 tools/ · CNAME · README.md 는 그대로 두고 나머지 화면 파일만 새로 씁니다.
"""
import json, pathlib, re, shutil, subprocess, sys, tempfile, os
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import care_build
TOOLS = pathlib.Path(__file__).resolve().parent            # 만드는 도구(비공개 DATASMITH 저장소의 scripts/everwalk — 2026-11-17 대표 결정: 공개 저장소에는 완성된 파일만)
SRC = TOOLS.parent.parent                                   # DATASMITH 저장소
assert len(sys.argv) > 1, '쓰는 법: python3 scripts/everwalk/build.py <everwalk 저장소 경로>'
HERE = pathlib.Path(sys.argv[1]).resolve(); assert (HERE / 'CNAME').exists(), 'everwalk 저장소 경로가 아닙니다(CNAME 없음)'
DS = 'https://galog.kr'
TEXT = {'.html', '.js', '.webmanifest', '.json', '.css', '.txt'}
LANG = 'kr'   # 2026-11-17 대표 결정: everwalk.app 은 국내용 · 한국어만(반려동물 전용). 영어판은 숨겨 둠 — 'en' 으로 돌리면 예전 영어판이 다시 만들어짐
CARE = False   # Everwalk Care(/care/) 를 만들지 않음 — 2026-11-20 대표 지시 「에버워크 케어는 지워 주고 Tailstar · 무지개 들판만 남겨」(지금 서비스하지 않고 나중에 꺼내 볼 보관용). 기록은 가록 돌봄과 같은 계정 기록이라 그대로 남음. 다시 열 때 True + branch.html · about.kr.html 의 돌봄 카드 되살리기
CARE_LINK = True   # 첫 화면 두 갈래(돌봄 기록으로 가는 길). sql/1188 을 운영에 넣고 관리 화면에서 「돌봄 기록 열기」를 켠 뒤 True 로 — 그 전에는 열리지 않는 길을 보이지 않게 함
KEEP = {'.git', '.gitignore', 'CNAME', 'README.md', '.nojekyll', 'lab'}   # lab = 그래픽 시험 화면(everwalk.app/lab/, 검색 제외) — 만들기에서 지우지 않음

def sh(*a, **k): subprocess.run(a, check=True, **k)

def build_locales():
    tmp = pathlib.Path(tempfile.mkdtemp(prefix='ewsite-'))
    (tmp / 'pet').mkdir()
    shutil.copytree(SRC / 'pet' / 'everwalk', tmp / 'pet' / 'everwalk')
    shutil.copytree(SRC / 'pet', tmp / 'pet', dirs_exist_ok=True)   # 돌봄 기록(/care/)의 원본 — Pet 화면 전체
    for f in ['datasmith-guard.js', 'datasmith-webpush.js', 'sw.js'] + care_build.ROOT + ['datasmith-theme.js', 'datasmith-community-consent.js']: shutil.copy(SRC / f, tmp / f)
    for f in ['index.html', '404.html']: (tmp / f).write_text('<!doctype html><title>x</title>')
    (tmp / 'asset').mkdir()   # 한국어판·영어판 만들기가 이 폴더가 있다고 보고 훑으므로 빈 폴더를 둠
    (tmp / 'asset' / '.keep').write_text('')
    if not pathlib.Path('/tmp/i18n/node_modules/acorn').exists():
        sh('npm', 'i', '--no-save', '--no-audit', '--no-fund', '--prefix', '/tmp/i18n', 'acorn@8', 'acorn-walk@8', 'parse5@7', stdout=subprocess.DEVNULL)
    sh('node', str(SRC / 'scripts' / 'build-locales.js'), str(tmp), '--loose', cwd=SRC, stdout=subprocess.DEVNULL, env=dict(os.environ, DS_KEEP_EN='1'))   # 영어판이 닫혀 있어도 영어 묶음은 남기게 함
    return tmp

def rewrite(s, lang, base):
    Q = r'''(["'`(=])'''
    KR, EN = '\x00KR\x00', '\x00EN\x00'; CUR = EN                                      # 내 사이트 주소는 잠시 표시해 두었다가 맨 끝에 채움
    if lang == 'kr':   # 한국어판(2026-11-17): 내 사이트 = 한국어 원본. 반대로 두면 들판 스크립트를 datasmith.co.kr 에서 부르게 되어 화면 보안 설정에 막힘
        s = s.replace(DS + '/kr/pet/everwalk/', 'https://everwalk.app/').replace('/kr/pet/everwalk/', '/')
    s = s.replace(DS + '/kr/pet/everwalk/', '\x00KRFULL\x00').replace(DS + '/en/pet/everwalk/', 'https://everwalk.app/')   # 언어별 대표 주소
    s = s.replace('/kr/pet/everwalk/', KR).replace('/en/pet/everwalk/', EN)
    s = re.sub(Q + r'/pet/everwalk/', lambda m: m.group(1) + CUR, s)                                      # 언어 표시 없이 적힌 옛 주소
    for f in ['login.html', 'datasmith-guard.js', 'datasmith-webpush.js']:
        s = s.replace(f'/{lang}/{f}', CUR + f)
    s = re.sub(Q + r'/login\.html', lambda m: m.group(1) + CUR + 'login.html', s)
    s = re.sub(Q + r'/(kr|en)/', lambda m: m.group(1) + DS + '/' + m.group(2) + '/', s)                     # 그 밖의 DATASMITH 화면(홈 등)
    s = re.sub(Q + r'/(account\.html|policies/|fonts/)', lambda m: m.group(1) + DS + ('/' if m.group(2) == 'fonts/' else '/' + lang + '/') + m.group(2), s)
    s = s.replace("style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", f"style-src 'self' 'unsafe-inline' {DS} https://fonts.googleapis.com")
    s = s.replace("font-src 'self' data: https://fonts.gstatic.com", f"font-src 'self' data: {DS} https://fonts.gstatic.com")
    return s.replace('\x00KRFULL\x00', DS + '/kr/pet/everwalk/').replace(KR, DS + '/kr/pet/everwalk/').replace(EN, '/')

OWN = re.compile(r'''^/(?:en/)?(?:$|\?|#|login\.html|delete\.html|privacy\.html|privacy-policy\.html|terms\.html|icons/|app\.js|move\.js|games\.js|pets\.js|avatar\.js|data\.js|manifest\.webmanifest|datasmith-guard\.js|datasmith-webpush\.js)|^/sw\.js|^/i\]''')
def leftovers(s):
    return [m for m in re.findall(r'''["'`(=](/[a-zA-Z?#][^"'`) <>]*|/)(?=["'`) <>])''', s) if not OWN.search(m)]

# ── 언어 고르기 (everwalk.app 에만 있음) ─────────────────────────────────────────
# 맨 위(/)에 처음 들어오면 언어부터 고르게 합니다. 고른 언어는 이 기기에 기억하고(ew-lang), 다음부터는 묻지 않습니다.
#  · 영어를 고른 사람이 / 로 들어오면 화면을 그리기 전에 /en/ 으로 보냅니다.
#  · /en/ 으로 바로 들어온 사람은 스스로 고른 것으로 보고 묻지 않습니다.
#  · 촬영용(?rec=1)·로그인에서 돌아온 주소(?load=1·?save=1)에서는 묻지 않습니다.
#  · 첫 화면 아래 글자 링크로 언제든 바꿀 수 있습니다. 영어판(/en)에는 한글을 한 글자도 넣지 않습니다.
LANG_HEAD_KR = """<script>(function(){try{var q=location.search,l=localStorage.getItem('ew-lang');if(l==='en'){location.replace('/en/'+q+location.hash);return}if(!l&&!/[?&](rec|load|save)=/.test(q))document.documentElement.classList.add('ew-pick')}catch(e){}})();</script>
<style>#ewPick{display:none}html.ew-pick #ewPick{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:24px;background:linear-gradient(#3c54a8,#6c7ecf 42%,#b7a9dc 68%,#eec4d2 84%,#fde6c4);font-family:"Pretendard Variable",Pretendard,system-ui,-apple-system,sans-serif}
#ewPick .bx{width:min(360px,100%);display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;color:#fff}
#ewPick img{width:84px;height:84px;border-radius:22px;box-shadow:0 10px 28px rgba(30,36,90,.35)}
#ewPick b{font-size:22px;font-weight:300;letter-spacing:.3em;margin-right:-.3em}
#ewPick p{margin:6px 0 4px;font-size:16px;line-height:1.7;text-shadow:0 2px 10px rgba(30,36,90,.55)}
#ewPick button{width:100%;min-height:56px;border-radius:999px;border:1.5px solid rgba(255,255,255,.75);background:rgba(255,255,255,.16);color:#fff;font:inherit;font-size:17px;font-weight:600;cursor:pointer}
#ewPick button.on{background:#fff;color:#3c54a8;border-color:#fff}
#ewPick button:focus-visible{outline:3px solid #fff3c4;outline-offset:3px}</style>"""
LANG_BODY_KR = """<div id="ewPick" role="dialog" aria-modal="true" aria-label="언어 고르기 · Choose your language"><div class="bx"><img src="/icons/icon-192.png" alt=""><b>EVERWALK</b><p>언어를 골라 주시길 바랍니다<br><span lang="en">Choose your language</span></p><button type="button" data-l="kr">한국어</button><button type="button" data-l="en" lang="en">English</button></div></div>
<script>(function(){var b=document.getElementById('ewPick');if(!b)return;var en=!/^ko\\b/i.test((navigator.languages&&navigator.languages[0])||navigator.language||'ko');
var bs=b.querySelectorAll('button');bs[en?1:0].className='on';
if(document.documentElement.classList.contains('ew-pick'))setTimeout(function(){try{bs[en?1:0].focus()}catch(e){}},50);
for(var i=0;i<bs.length;i++)bs[i].onclick=function(){var l=this.getAttribute('data-l');try{localStorage.setItem('ew-lang',l)}catch(e){}if(l==='en'){location.replace('/en/'+location.search+location.hash)}else{document.documentElement.classList.remove('ew-pick')}};
var a=document.getElementById('ewLang');if(a)a.onclick=function(){try{localStorage.setItem('ew-lang','en')}catch(e){}};})();</script>"""
LANG_HEAD_EN = """<script>try{if(!localStorage.getItem('ew-lang'))localStorage.setItem('ew-lang','en')}catch(e){}</script>"""
LANG_BODY_EN = """<script>(function(){var a=document.getElementById('ewLang');if(a)a.onclick=function(){try{localStorage.setItem('ew-lang','kr')}catch(e){}};})();</script>"""
def add_lang(html, lang):
    head, body, link = (LANG_HEAD_KR, LANG_BODY_KR, ' · <a href="/en/" id="ewLang" lang="en">English</a>') if lang == 'kr' else (LANG_HEAD_EN, LANG_BODY_EN, ' · <a href="/" id="ewLang">Korean</a>')
    i = html.index('<head>') + len('<head>'); html = html[:i] + head + html[i:]
    html, n = re.subn(r'(<a href="#" id="a2Intro">[^<]*</a>)', lambda m: m.group(1) + link, html, count=1); assert n == 1, '첫 화면 글자 링크 자리를 찾지 못했습니다'
    j = html.rindex('</body>'); return html[:j] + body + '\n' + html[j:]

# ── 한국어판(LANG = 'kr')에서 이 저장소에만 있는 영어 화면을 한국어로 ──
from ko import ko, left as ko_left
def ko_report(name, s):
    l = ko_left(s)
    if l: print('  [한국어판] 영어가 남음 ·', name, '·', l[:6])
def branch_html():
    s = (TOOLS / 'branch.html').read_text()
    if LANG != 'kr': return s
    a = "ttl.textContent = 'How would you like to spend time together?';"; assert s.count(a) == 1   # 2026-11-17: 한국어 Tailstar 를 다시 엶 — 들판 / Tailstar 고르기
    s = s.replace(a, "ttl.textContent = '어떻게 함께 시간을 보내시겠습니까?';")
    b = 'A quiet meadow to walk side by side again, and a run across Tailstar.'; assert s.count(b) == 1
    s = ko(s.replace(b, 'A quiet meadow to walk side by side again.')).replace('>A quiet meadow to walk side by side again.<', '>조용한 들판을 다시 나란히 걷거나, 별을 모으며 함께 달립니다.<').replace('<html lang="en"', '<html lang="ko"')
    assert s.count('<b>Tailstar</b>') == 1; s = s.replace('<b>Tailstar</b>', '<b>추억의 별 모으며 달리기</b>')   # 첫 화면 카드 제목은 한국어(2026-11-17 대표 지시)
    # 공식 이름(2026-11-17 대표: Everwalk Care · Rainbow Meadow by Everwalk · Tailstar by Everwalk)
    s = s.replace('>Care records are free during the open beta, and this may change. <', '>Everwalk Care 는 BETA 기간 동안 무료이며, 바뀔 수 있습니다. <')
    ko_report('branch', s); return s
def ko_login(p):
    m = re.search(r"var CONSENT_VER='([^']+)'", (SRC / 'login.html').read_text()); assert m, 'DATASMITH 동의 버전을 찾지 못했습니다'
    def sub(a, b):
        nonlocal p
        assert p.count(a) == 1, ('login', a[:60], p.count(a)); p = p.replace(a, b)
    sub('<label>Where do you live?<select id="u-region" required><option value="">Choose…</option></select></label>', '<select id="u-region" hidden><option value="KR" selected>KR</option></select>')
    sub('<label>Year of birth<select', '<label>태어난 해<select')
    sub('<span>I agree to the <a href="/terms.html" target="_blank" rel="noopener">Terms of Service</a> and <a href="/privacy-policy.html" target="_blank" rel="noopener">Privacy Policy</a>.</span>',
        '<span>만 14세 이상이며, <a href="' + DS + '/policies/terms.html" target="_blank" rel="noopener">이용약관</a>과 <a href="' + DS + '/policies/privacy.html" target="_blank" rel="noopener">개인정보 처리방침</a>에 동의합니다.</span>')
    sub("var r = $('u-region').value, y = +$('u-year').value;", "var r = 'KR', y = +$('u-year').value;")
    sub("if (new Date().getFullYear() - y <= 18)", "if (new Date().getFullYear() - y <= 14)")
    sub("consent_everwalk: { ver: VER, age18: true, terms_at: t, privacy_at: t } };", "consent_everwalk: { ver: VER, age14: true, terms_at: t, privacy_at: t }, consent: { ver: '" + m.group(1) + "', age14: true, age14_at: t, terms_at: t, privacy_at: t, marketing: false, marketing_at: t } };")
    p = ko(p).replace('<html lang="en"', '<html lang="ko"').replace('>or<', '>또는<'); ko_report('login', p); return p
def ko_delete(p):
    def sub(a, b):
        nonlocal p
        assert p.count(a) == 1, ('delete', a[:60], p.count(a)); p = p.replace(a, b)
    sub("<p><b>What gets deleted:</b> your account, your companion and meadow items, friends and gifts, and all care records. This is permanent and can't be undone.</p>", '<p><b>지워지는 것:</b> 계정, 아이와 들판 아이템, 친구와 선물, 모든 돌봄 기록. 지운 뒤에는 되돌릴 수 없습니다.</p>')
    sub('<label>Type DELETE to confirm<input', '<label>확인을 위해 「탈퇴」라고 입력해 주시길 바랍니다<input'); sub('placeholder="DELETE"', 'placeholder="탈퇴"')
    sub("!== 'DELETE') { say('Type DELETE to confirm.');", "!== '탈퇴') { say('「탈퇴」라고 입력해 주시길 바랍니다.');")
    sub("<p>This account wasn't created on Everwalk, so it can't be deleted from this page. Email <a", '<p>이 계정은 Everwalk 에서 만든 계정이 아니어서 이 화면에서 지울 수 없습니다. 계정 이메일로 <a')
    sub("</a> from the account's email address and we'll delete it for you.</p>", '</a> 에 메일을 보내 주시면 지워 드립니다.</p>')
    sub("'Signed in as ' + (ses.user.email || 'your account') + '.'", "(ses.user.email || '내 계정') + ' 계정으로 로그인해 있습니다.'")
    p = ko(p).replace('<html lang="en"', '<html lang="ko"'); ko_report('delete', p); return p

# ── Everwalk 는 DATASMITH 와 별개(2026-11-16 대표 지시): everwalk.app 화면에서 DATASMITH 이름·링크를 걷어냅니다 ──
# 원본(pet/everwalk)의 글이 바뀌어 아래 자리를 못 찾으면 만들기가 멈춥니다 — 그때 이 목록을 원본에 맞춰 고칩니다.
def debrand(s, name):
    if LANG == 'kr': return s   # 국내용은 같은 회사 · 같은 약관이라 이름을 걷어내지 않음
    def sub(pat, rep, n=1, flags=0):
        nonlocal s
        s, c = re.subn(pat, rep, s, flags=flags); assert c == n, (name, pat[:50], c)
    if name == 'app.js':
        sub(r'your DATASMITH account', 'your Everwalk account', 3)
        sub(r'the DATASMITH sign-in screen', 'the sign-in screen', 2)
        sub(r'<p style="margin:0">Family members who cared[^<]*</p>', '')
        sub(r", \['Link a co-caregiver', 'cg', true\]", '')
        sub(r'<p class="gnote">Link with family who cared[^<]*</p>', '')
        sub(r"\s*\+ '<a class=\"btn mini\"[^>]*account\.html#share\">[^<]*</a></div>'", " + '</div>'")
        sub(r"if \(v === 'cg'\) location\.href = '[^']*';", '')
    if name == 'index.html':
        sub(r'<a href="https://datasmith\.co\.kr/en/">DATASMITH Home</a> · ', '<a href="/terms.html">Terms</a> · <a href="/privacy-policy.html">Privacy</a> · ')
        sub(r'<a class="icon" href="https://datasmith\.co\.kr/en/"[\s\S]*?</a>', '')
    if name == 'privacy.html':
        sub(r'Everwalk is a walking space inside DATASMITH Pet\. ', '')
        sub(r'Your DATASMITH account', 'Your Everwalk account')
        sub(r'Everything else follows the DATASMITH <a href="[^"]*">Privacy Policy</a>', 'Everything else follows the Everwalk <a href="/privacy-policy.html">Privacy Policy</a>')
    if name in ('app.js', 'index.html', 'privacy.html', 'games.js', 'data.js'):
        vis = re.sub(r'https://datasmith\.co\.kr/fonts/[^"\')]*|datasmith-(guard|webpush)\.js|data-ds-[a-z-]+|ds-[a-z-]+', '', s)
        left = re.findall(r'.{30}(?:DATASMITH|datasmith\.co\.kr).{30}', re.sub(r'/\*[\s\S]*?\*/|//[^\n]*', '', vis))
        assert not left, (name, left[:4])
    return s

def md2html(md, title):
    out, i, L = [], 0, md.strip().split('\n')
    def inl(x):
        x = x.replace('&', '&amp;').replace('<', '&lt;')
        x = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', x); x = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'<a href="\2">\1</a>', x)
        return re.sub(r'(?<![\w.])([\w.]+@[\w.]+\.\w+)', r'<a href="mailto:\1">\1</a>', x)
    while i < len(L):
        l = L[i]
        if not l.strip(): i += 1
        elif l.startswith('# '): out.append('<h1>%s</h1>' % inl(l[2:])); i += 1
        elif l.startswith('## '): out.append('<h2>%s</h2>' % inl(l[3:])); i += 1
        elif l.startswith('- '):
            out.append('<ul>')
            while i < len(L) and L[i].startswith('- '): out.append('<li>%s</li>' % inl(L[i][2:])); i += 1
            out.append('</ul>')
        elif l.startswith('|'):
            rows = []
            while i < len(L) and L[i].startswith('|'): rows.append([c.strip() for c in L[i].strip().strip('|').split('|')]); i += 1
            out.append('<div class="tw"><table><tr>' + ''.join('<th>%s</th>' % inl(c) for c in rows[0]) + '</tr>' + ''.join('<tr>' + ''.join('<td>%s</td>' % inl(c) for c in r) + '</tr>' for r in rows[2:]) + '</table></div>')
        else: out.append('<p>%s</p>' % inl(l)); i += 1
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + '</title><link rel="icon" href="/icons/icon.svg" type="image/svg+xml">'
      '<style>body{margin:0;background:#f7f8fc;color:#26303a;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.75;font-size:15.5px}main{max-width:720px;margin:0 auto;padding:28px 18px 72px}'
      '.top{display:flex;align-items:center;gap:10px;text-decoration:none;color:inherit;letter-spacing:.14em;font-size:15px;margin-bottom:22px}.top img{width:36px;height:36px;border-radius:10px}'
      'h1{font-size:24px;margin:0 0 6px;text-wrap:balance}h2{font-size:17px;margin:30px 0 8px}a{color:#4a60b4}ul{padding-left:20px}li{margin:4px 0}.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px;min-width:520px}'
      'th,td{border-top:1px solid rgba(38,48,58,.14);padding:9px 8px;text-align:left;vertical-align:top}th{color:#5a6470;font-weight:600}.foot{margin-top:36px;font-size:13.5px;color:#5a6470}</style></head><body><main>'
      '<a class="top" href="/"><img src="/icons/icon-192.png" alt="">EVERWALK</a>' + '\n'.join(out) + '<p class="foot"><a href="/terms.html">Terms of Service</a> · <a href="/privacy-policy.html">Privacy Policy</a> · <a href="/delete.html">Delete account</a> · <a href="/">Back to Everwalk</a></p></main></body></html>\n')


# 가입 열기: 대표가 열라고 한 뒤에만 True 로 바꿉니다(약관·처리방침 화면 /terms.html · /privacy-policy.html 을 먼저 올린 뒤). 닫혀 있으면 가입 단추가 보이지 않습니다.
SIGNUP_OPEN = True   # 2026-11-16 대표 지시로 엶
TERMS_VER = '2026-11-17'

def track_tag(html):   # 트래픽 집계 스크립트(2026-11-17 대표 지시, sql/1195) — 화면마다 </body> 앞에 한 번
    assert html.count('</body>') == 1 and 'ew-traffic.js' not in html
    return html.replace('</body>', '<script src="/ew-traffic.js?v=' + TRACK_V + '" defer></script>\n</body>')
def engage_tag(html):   # 홈 화면 추가 · 즐겨찾기 안내와 서비스 평가(2026-11-17 대표 지시) — 들판 · 돌봄 기록 · Tailstar
    assert html.count('</body>') == 1 and 'ew-engage.js' not in html
    return html.replace('</body>', '<script src="/ew-engage.js?v=' + ENGAGE_V + '" defer></script>\n</body>')
TRACK_V = ''; ENGAGE_V = ''

NOTICE = '© 2026 DATASMITH · everwalk.app · All rights reserved. Unauthorized copying, redistribution or hosting of these files is prohibited.'
def lock(rel):
    """주소 잠금(2026-11-18 대표 지시): everwalk.app 이 아닌 곳에 그대로 올리면 진짜 주소로 보냄. 파일마다 한 줄씩 들어가 한 군데만 지워서는 풀리지 않음.
    시험용 주소(.test · localhost)는 남에게 보일 수 없는 주소라 그대로 둠. 파일 이름으로 변수 이름을 정해 만들 때마다 같은 결과가 나오게 함."""
    import hashlib
    h = hashlib.sha1(str(rel).encode()).hexdigest(); a, b, c = '_' + h[:5], '_' + h[5:10], '_' + h[10:15]
    codes = ','.join(str(ord(ch)) for ch in 'everwalk.app')
    return ('(function(){try{var %s=location.hostname,%s=String.fromCharCode(%s),%s=/(\\.test|^localhost|^127\\.0\\.0\\.1)$/;'
            'if(%s!==%s&&%s!=="www."+%s&&!%s.test(%s)){location.replace("https://"+%s+location.pathname+location.search)}}catch(e){}})();\n') % (a, b, codes, c, a, b, a, b, c, a, b)

def tidy(root):
    """내보낸 파일에서 작업 메모(주석)를 빼고 코드를 줄임 — 공개 저장소에 내부 메모가 남지 않게(2026-11-17 대표 결정). EW_NOMIN=1 이면 건너뜀(시험용)."""
    if os.environ.get('EW_NOMIN') == '1': print('  [줄이기] 건너뜀(EW_NOMIN=1)'); return
    terser = TOOLS / 'node_modules' / '.bin' / 'terser'; assert terser.exists(), '먼저 scripts/everwalk 에서 npm install 을 돌려 주시길 바랍니다(terser)'
    def js(code, module=False):
        r = subprocess.run([str(terser), '--compress', 'passes=1', '--mangle', '--comments', 'false'] + (['--module'] if module else []), input=code, capture_output=True, text=True)
        assert r.returncode == 0, ('줄이기 실패', r.stderr[:400]); return r.stdout
    n = 0
    for f in sorted(root.rglob('*')):
        rel = f.relative_to(root); top = rel.parts[0]
        if not f.is_file() or top in ('.git', 'lab') or 'vendor' in rel.parts or f.name.endswith('.min.js'): continue
        if f.suffix == '.js':
            src = f.read_text(); src = re.sub(r'<!--(?!\[if).*?-->', '', src, flags=re.S); mod = bool(re.search(r'^\s*(import\s|export\s)', src, re.M))   # 글 틀 안에 남은 HTML 주석도 뺌
            out = js(src, module=mod); guard = '' if f.name == 'sw.js' else js(lock(rel)).strip() + '\n'   # 서비스 워커에는 넣지 않음(화면이 아님)
            f.write_text('/*! ' + NOTICE + ' */\n' + guard + out); n += 1
        elif f.suffix == '.css':
            f.write_text('/*! ' + NOTICE + ' */\n' + re.sub(r'/\*.*?\*/', '', f.read_text(), flags=re.S)); n += 1
        elif f.suffix == '.html':
            s = f.read_text(); first = [True]
            def sc(m):
                attrs, body = m.group(1), m.group(2)
                if 'src=' in attrs or not body.strip() or re.search(r'type="(?!module|text/javascript)', attrs): return m.group(0)
                g = js(lock(rel)).strip() if first[0] else ''; first[0] = False   # 화면마다 첫 스크립트 앞에 주소 잠금
                return '<script' + attrs + '>' + g + js(body, module='type="module"' in attrs).strip() + '</script>'
            s = re.sub(r'<script([^>]*)>(.*?)</script>', sc, s, flags=re.S)
            s = re.sub(r'<style([^>]*)>(.*?)</style>', lambda m: '<style' + m.group(1) + '>' + re.sub(r'/\*.*?\*/', '', m.group(2), flags=re.S) + '</style>', s, flags=re.S)
            s = re.sub(r'<!--(?!\[if).*?-->', '', s, flags=re.S); s = re.sub(r'(?i)(<!doctype html>)', lambda m: m.group(1) + '\n<!-- ' + NOTICE + ' -->', s, count=1); f.write_text(s); n += 1
    (root / 'LICENSE.txt').write_text(NOTICE + '\n\nThis repository contains the built files of https://everwalk.app. No license is granted to copy, modify, redistribute or host them elsewhere.\n이 저장소는 https://everwalk.app 의 완성된 파일입니다. 복사 · 수정 · 다시 배포하거나 다른 곳에 올리는 것을 허락하지 않습니다.\n')
    print('  [줄이기] 파일', n, '개에서 주석을 빼고 코드를 줄였습니다 · 주소 잠금과 저작권 표시를 넣었습니다')

def main():
    site = build_locales()
    app = (SRC / 'pet' / 'everwalk' / 'app.js').read_text()
    m = re.search(r"const SB_URL = '([^']+)', SB_KEY = '([^']+)'", app); assert m, 'Supabase 설정을 찾지 못했습니다'
    sburl, sbkey = m.group(1), m.group(2)
    global TRACK_V, ENGAGE_V
    ejs = (TOOLS / 'ew-engage.js').read_text().replace('__SBURL__', sburl).replace('__SBKEY__', sbkey); assert '__SB' not in ejs
    import hashlib as _h; ENGAGE_V = _h.sha1(ejs.encode()).hexdigest()[:10]
    tjs = (TOOLS / 'ew-traffic.js').read_text().replace('__SBURL__', sburl).replace('__SBKEY__', sbkey); assert '__SB' not in tjs
    import hashlib; TRACK_V = hashlib.sha1(tjs.encode()).hexdigest()[:10]
    for p in HERE.iterdir():
        if p.name in KEEP: continue
        shutil.rmtree(p) if p.is_dir() else p.unlink()
    tpl = (TOOLS / 'login.tpl.html').read_text()
    for lang, base in [(LANG, '')]:
        out = HERE / base.strip('/') if base else HERE
        out.mkdir(parents=True, exist_ok=True)
        srcdir = site / lang / 'pet' / 'everwalk'
        files = [(f, f.relative_to(srcdir)) for f in srcdir.rglob('*') if f.is_file()] + [(site / lang / n, pathlib.Path(n)) for n in ['datasmith-guard.js', 'datasmith-webpush.js']]
        for f, rel in files:
            dst = out / rel; dst.parent.mkdir(parents=True, exist_ok=True)
            if f.suffix in TEXT:
                s = rewrite(f.read_text(), lang, base)
                s = debrand(s, str(rel))
                if rel.suffix == '.html':   # 「영어로 옮기는 중」 안내 띠는 everwalk.app 에 넣지 않음(2026-11-16 대표 지시)
                    s, c = re.subn(r'<div id="ds-tr-note"[\s\S]*?</div>\s*<script>[\s\S]*?</script>', '', s); assert 'ds-tr-note' not in s, str(rel)
                left = leftovers(s)
                assert not left, (str(rel), left[:5])
                s = re.sub(r'<link rel="alternate" hreflang="[^"]*" href="[^"]*">', '', s)   # 다른 언어판 안내는 넣지 않음(별개 서비스)
                if LANG == 'en' and rel.suffix == '.html': assert not re.search('[가-힣]', re.sub(r'<!--.*?-->|/\*.*?\*/|//[^\n]*', '', s, flags=re.S)), (str(rel), re.findall('[가-힣]+', s)[:8])
                if str(rel) == 'index.html':   # 들판 첫 화면 아래 링크 (탈퇴 링크는 2026-11-17 대표 지시로 여기서 뺌 — 약관·처리방침 아래와 돌봄 기록 메뉴 아래에 둠)
                    assert s.count('<title>Rainbow Meadow by Everwalk</title>') == 1; s = s.replace('<title>Rainbow Meadow by Everwalk</title>', '<title>Everwalk</title>')   # 첫 화면은 세 서비스로 가는 문 — 제목은 Everwalk
                    if CARE_LINK and LANG == 'kr':
                        s, c = re.subn(r'<a href="[^"]*">DATASMITH 홈</a>', '<a href="/" data-ew-branch>처음 화면으로</a>', s, 1); assert c == 1, '첫 화면 홈 링크를 찾지 못했습니다'
                    elif CARE_LINK:   # 두 갈래 화면으로 돌아가는 길
                        s, c = re.subn(r'(<a href="/terms\.html"[^>]*>Terms</a>)', r'<a href="/" data-ew-branch>Back to Everwalk</a> · \1', s, 1); assert c == 1, '첫 화면 Terms 링크를 찾지 못했습니다'
                if CARE_LINK and str(rel) == 'index.html':   # 첫 화면 두 갈래(2026-11-16 대표 지시): 「별이 된 아이와 걷기」/「곁에 있는 아이 돌보기」
                    assert s.count('</body>') == 1; s = s.replace('</body>', branch_html() + '</body>')
                if str(rel) == 'index.html': s = engage_tag(track_tag(s))
                dst.write_text(s)
            else: shutil.copy(f, dst)
        page = tpl.replace('__SIGNUP_OPEN__', 'true' if SIGNUP_OPEN else 'false').replace('__TERMS_VER__', TERMS_VER).replace('__SBURL__', sburl).replace('__SBKEY__', sbkey)
        assert '__' not in re.sub(r'__(?:proto|dirname)__', '', page), re.findall(r'__\w+__', page)
        page = re.sub(r'\s*/\*[^*]*[가-힣][^*]*\*/', '', page); assert not re.search('[가-힣]', page), 'login.html 에 한글이 남았습니다'
        assert 'DATASMITH' not in page
        if LANG == 'kr': page = ko_login(page)
        (out / 'login.html').write_text(track_tag(page))
        dpage = (TOOLS / 'delete.tpl.html').read_text().replace('__SBURL__', sburl).replace('__SBKEY__', sbkey)   # 탈퇴 화면(2026-11-17 대표 지시: 탈퇴도 수월하게)
        assert not re.search('[가-힣]', dpage) and 'DATASMITH' not in dpage and '__SB' not in dpage
        if LANG == 'kr': dpage = ko_delete(dpage)
        (out / 'delete.html').write_text(track_tag(dpage))
        tpage = (TOOLS / 'tailstar.tpl.html').read_text()   # 2D 게임 Tailstar(2026-11-17 대표 지시) — 영어 한 화면, 들판에서 만든 아이 정보를 기기에서 읽어 주인공으로
        assert not re.search('[가-힣]', tpage) and 'DATASMITH' not in tpage
        if LANG == 'kr':   # 한국어 Tailstar(2026-11-17): 한국어 글 · 하는 법 그림 · 종별 그림 — tools/tailstar.kr.html
            tpage = (TOOLS / 'tailstar.kr.html').read_text().replace('__SBURL__', sburl).replace('__SBKEY__', sbkey); assert '__SB' not in tpage and 'DATASMITH' not in tpage
            tpage = engage_tag(track_tag(tpage))
        (out / 'tailstar').mkdir(exist_ok=True); (out / 'tailstar' / 'index.html').write_text(tpage)
    for n, ttl in [('terms', 'Terms of Service · Everwalk'), ('privacy-policy', 'Privacy Policy · Everwalk')]:
        if LANG == 'kr':   # 국내용은 DATASMITH 약관 · 처리방침을 그대로 씀(대표 결정) — 옛 주소는 그쪽으로 보냄
            to = DS + '/policies/' + ('terms' if n == 'terms' else 'privacy') + '.html'
            (HERE / (n + '.html')).write_text('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>Everwalk</title><meta http-equiv="refresh" content="0;url=' + to + '"><script>location.replace("' + to + '");</script></head><body><a href="' + to + '">' + ('이용약관' if n == 'terms' else '개인정보 처리방침') + '</a></body></html>')
            continue
        (HERE / (n + '.html')).write_text(md2html((TOOLS / (n + '.md')).read_text(), ttl))
    if LANG == 'kr': (HERE / 'about.html').write_text(track_tag((TOOLS / 'about.kr.html').read_text()))
    mf = HERE / 'manifest.webmanifest'; mj = json.loads(mf.read_text()); assert mj.get('start_url') == '/', mj.get('start_url')
    mj.update(name='Everwalk', short_name='Everwalk', description='별이 된 아이와 다시 걷는 곳'); mf.write_text(json.dumps(mj, ensure_ascii=False, indent=2) + '\n')   # 홈 화면에 추가하면 첫 화면이 열림 — 이름은 Everwalk   # Everwalk 소개(2026-11-17 대표 지시: 로고의 틈에 담은 뜻 · 브랜드 철학)
    if CARE:
        care_build.LANG = LANG
        care_build.build(site, HERE, sburl, sbkey, TOOLS)   # 돌봄 기록(/care/)
    shutil.copy(site / 'sw.js', HERE / 'sw.js')
    (HERE / 'ew-traffic.js').write_text(tjs); (HERE / 'ew-engage.js').write_text(ejs)
    if CARE: cp = HERE / 'care' / 'index.html'; cp.write_text(engage_tag(track_tag(cp.read_text())))
    (HERE / '.nojekyll').write_text('')
    (HERE / 'robots.txt').write_text('User-agent: *\nAllow: /\n')
    # 없는 주소(옛 주소·알림 링크 등)는 들판으로 보냅니다.
    red = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Everwalk</title><script>location.replace("/" + location.search + location.hash);</script><meta http-equiv="refresh" content="0;url=/"></head><body><a href="/">Everwalk</a></body></html>\n'
    (HERE / '404.html').write_text(red)
    (HERE / 'en').mkdir(exist_ok=True); (HERE / 'en' / 'index.html').write_text(red)   # 옛 /en/ 주소
    tidy(HERE)
    if not os.environ.get('EW_KEEP_TMP'): shutil.rmtree(site, ignore_errors=True)
    else: print('tmp', site)
    print('built from DATASMITH', (SRC / 'VERSION').read_text().strip())

if __name__ == '__main__': main()
