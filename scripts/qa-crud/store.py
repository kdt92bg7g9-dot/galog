#!/usr/bin/env python3
"""App Store · 플레이 스크린샷 만들기(2026-11-26 대표 「스크린샷」) — qa-crud 와 같은 가짜 서버 · 꾸민 예시 기록으로 찍고 위에 한 줄 제목을 얹는다.
  python3 scripts/qa-crud/store.py [--out /tmp/store]
결과: 6.3형(1206×2622) · 6.9형(1320×2868) · 플레이(1080×1920) 세 묶음. 실제 서버 · 이용자 기록은 쓰지 않는다.
제목은 지금 화면에 실제로 있는 기능만 말한다(장터 글 다섯 가지 확인 — 베타/테스트 · 없는 기능 · 과장 · 다른 회사 이름 금지)."""
import sys, json, pathlib, copy, datetime
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import run as R
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = pathlib.Path(sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else '/tmp/store'); OUT.mkdir(parents=True, exist_ok=True)
VW, VH, DPR = 402, 874, 3
SHOTS = [  # (파일, 서비스, 탭, 제목, 작은 글)
    ('1', 'ledger', 'dash', '한 줄이면 기록 끝', '「점심 9,000」만 적으면 기록 창이 채워집니다'),
    ('2', 'ledger', 'report', '어디에 썼는지 한눈에', '달마다 흐름과 쓴 곳을 그래프로 봅니다'),
    ('3', 'pet', 'today', '반려동물 하루를 단추 하나로', '밥 · 산책 · 배변 · 접종을 한곳에'),
    ('4', 'baby', 'dash', '수유 · 기저귀 · 수면을 한곳에', '예비 엄마 · 아빠 기록장도 이어 씁니다'),
    ('5', 'ledger', 'manage', '가족과 함께 쓰는 장부', '나 · 가족 · 모임 · 사업 공간을 따로 씁니다'),
]
URL = {'ledger': 'https://galog.kr/ledger/', 'pet': 'https://galog.kr/pet/?preview=1', 'baby': 'https://galog.kr/baby/'}
HIDE = ['즐겨찾기를 새로 추가', '대시보드를 원하는 대로 구성', '홈 화면에 추가', '처음이시면']
def tidy(pg):
    R.clean(pg)
    pg.evaluate("""H => { document.querySelectorAll('body *').forEach(function (e) { if (!e.isConnected || e.children.length > 40) return;
      var t = e.textContent || ''; if (H.some(function (h) { return t.indexOf(h) >= 0; })) {
        var c = e.closest('.card,section,[role=dialog],.ds-tip,.toast,aside') || e; if (c !== document.body && c.textContent.length < 400) c.remove(); } }); window.scrollTo(0, 0); }""", HIDE)

def font(sz, bold=True):
    f = '/usr/share/fonts/opentype/noto/NotoSansCJK-%s.ttc' % ('Bold' if bold else 'Regular')
    return ImageFont.truetype(f, sz, index=1)   # KR

def compose(shot, title, sub, W, H, path):
    bg = Image.new('RGB', (W, H), (243, 238, 227)); d = ImageDraw.Draw(bg)
    s = W / 1206
    ft, fs = font(int(86 * s)), font(int(44 * s), False)
    y = int(170 * s)
    tw = d.textlength(title, font=ft); d.text(((W - tw) / 2, y), title, font=ft, fill=(31, 27, 22))
    y += int(130 * s)
    sw = d.textlength(sub, font=fs); d.text(((W - sw) / 2, y), sub, font=fs, fill=(110, 100, 90))
    top = y + int(120 * s)
    pw = int(W * 0.80); ph = int(pw * shot.height / shot.width)
    im = shot.resize((pw, ph), Image.LANCZOS)
    r = int(64 * s); x = (W - pw) // 2
    mask = Image.new('L', (pw, ph), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, pw, ph), r, fill=255)
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((x, top + int(16 * s), x + pw, top + ph + int(16 * s)), r, fill=(60, 40, 20, 60))
    sh = sh.filter(ImageFilter.GaussianBlur(int(30 * s)))
    bg = Image.alpha_composite(bg.convert('RGBA'), sh)
    frame = Image.new('RGBA', (pw + int(20 * s), ph + int(20 * s)), (0, 0, 0, 0))
    ImageDraw.Draw(frame).rounded_rectangle((0, 0, frame.width, frame.height), r + int(10 * s), fill=(31, 27, 22, 255))
    bg.alpha_composite(frame, (x - int(10 * s), top - int(10 * s)))
    bg.paste(im, (x, top), mask)
    bg.convert('RGB').save(path, quality=95)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=R.CHROME, args=['--no-sandbox'])
    raw = {}
    for svc in ['ledger', 'pet', 'baby']:
        c = b.new_context(viewport={'width': VW, 'height': VH}, device_scale_factor=DPR, locale='ko-KR', service_workers='block')
        SEED = copy.deepcopy(R.PET_SEED); now = datetime.datetime.now()
        iso = lambda h, m: now.replace(hour=h, minute=m, second=0, microsecond=0).isoformat()
        SEED['logs'] = [{'id': 'l1', 'ts': iso(8, 10), 'type': '사료', 'name': '(예시) 사료', 'amount': 60, 'unit': 'g', 'grams': 60}]
        SEED['walks'] = [{'id': 'w1', 'start': iso(7, 30), 'end': iso(8, 2), 'durationMin': 32, 'distanceKm': 1.6}]
        SEED['poops'] = [{'id': 'p1', 'ts': iso(7, 40), 'color': '갈색'}]
        c.add_init_script(R.INIT + '\ntry { localStorage.setItem("ds-a2hs-re:galog.kr", "1"); ["ledger","pet","baby"].forEach(function (k) { localStorage.setItem("ds.dashedit.intro." + k, "1"); }); } catch (e) {}' + ('\ntry { localStorage.setItem("pet.v1.u-demo", ' + json.dumps(json.dumps(SEED, ensure_ascii=False)) + '); } catch (e) {}' if svc == 'pet' else ''))
        c.route('**/*', R.handler); pg = c.new_page()
        pg.goto(URL[svc], wait_until='commit'); pg.wait_for_timeout(4500); tidy(pg)
        if svc == 'baby' and pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
            pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 봄이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
        for f, s2, t, *_ in SHOTS:
            if s2 != svc: continue
            if svc == 'ledger': pg.evaluate("t => { var b = document.querySelector('#tabs [data-tab=\"' + t + '\"]'); b && b.click(); }", t)
            elif svc == 'pet': pg.evaluate("() => { var b = document.querySelector('#ds-tabs [data-t=\"dash\"]'); b && b.click(); }")
            pg.wait_for_timeout(1200); tidy(pg); pg.wait_for_timeout(3200)
            pth = OUT / ('raw-%s.png' % f); pg.screenshot(path=str(pth)); raw[f] = pth
        c.close()
    b.close()
for f, svc, t, title, sub in SHOTS:
    shot = Image.open(raw[f]).convert('RGB')
    compose(shot, title, sub, 1206, 2622, OUT / ('ios63-%s.jpg' % f))
    compose(shot, title, sub, 1320, 2868, OUT / ('ios69-%s.jpg' % f))
    compose(shot, title, sub, 1080, 1920, OUT / ('play-%s.jpg' % f))
print('done', OUT)
