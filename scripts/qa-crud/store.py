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
SHOTS = [  # (파일, 서비스, 탭, 제목, 작은 글) — 2026-11-29 1.2 기준(가계부 · 다이어리) · 탭: glance · dash · L:<아래 메뉴 글자> · S:<누를 단추>
    ('01', 'ledger', 'glance', '오늘 할 일을 한눈에', '해야 할 일 · 건강 수첩 · 지출 · 다가오는 일'),
    ('02', 'pet', 'dash', '반려동물 하루를 단추 하나로', '밥 · 산책 · 배변 · 접종을 한곳에'),
    ('03', 'pet', 'L:통계', '기록이 쌓이면 흐름이 보입니다', '산책 · 급여 · 건강 기록을 칸별로 정리'),
    ('04', 'baby', 'dash', '수유 · 기저귀 · 수면을 한곳에', '태아 · 영유아 기록장을 이어 씁니다'),
    ('05', 'baby', 'L:통계', '하루 · 일주일 기록을 그래프로', '수유 · 수면 · 기저귀 흐름을 봅니다'),
    ('06', 'ledger', 'dash', '이번 달 지출을 한눈에', '분류 막대 · 오늘 · 수입 · 남은 돈'),
    ('07', 'ledger', 'L:통계', '어디에 썼는지 한눈에', '달마다 흐름과 쓴 곳을 그래프로 봅니다'),
    ('08', 'ledger', 'P:나|L:기록', '기록은 날짜별로 정리됩니다', '누르면 바로 고칠 수 있습니다'),
    ('09', 'ledger', 'L:대시보드|S:[data-cal="1"]', '일정과 기록을 캘린더에', '접종 · 검진 · 납부일을 한곳에'),
]
URL = {'ledger': 'https://galog.kr/ledger/', 'pet': 'https://galog.kr/pet/?preview=1', 'baby': 'https://galog.kr/baby/'}
HIDE = ['누구를 돌보시나요', '돌볼 가족을 추가해', '즐겨찾기를 새로 추가', '대시보드를 원하는 대로 구성', '홈 화면에 추가', '처음이시면']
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
        c.add_init_script(R.INIT + '\ntry { localStorage.setItem("ds-a2hs-re:galog.kr", "1"); localStorage.removeItem("ds.qa.show"); localStorage.setItem("ds.help.intro", "1"); var T = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), dd = {}; dd[T] = { w: 32, n: 5, f: 6, sl: 9 }; localStorage.setItem("ds.cross.v1", JSON.stringify({ pet: { p1: { name: "(예시) 몽치", at: Date.now(), days: dd } }, baby: { k1: { name: "(예시) 봄이", kind: "baby", at: Date.now(), days: dd } } })); ["ledger","pet","baby"].forEach(function (k) { localStorage.setItem("ds.dashedit.intro." + k, "1"); }); } catch (e) {}' + ('\ntry { localStorage.setItem("pet.v1.u-demo", ' + json.dumps(json.dumps(SEED, ensure_ascii=False)) + '); } catch (e) {}' if svc == 'pet' else ''))
        c.route('**/*', R.handler); pg = c.new_page()
        pg.goto(URL[svc], wait_until='commit'); pg.wait_for_timeout(4500); tidy(pg)
        if svc == 'baby' and pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
            pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 봄이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
        for f, s2, t, *_ in SHOTS:
            if s2 != svc: continue
            while '|' in t:
                st0, t = t.split('|', 1)
                if st0.startswith('L:'): pg.evaluate("l => { var b = [].slice.call(document.querySelectorAll('#tabs > button, #ds-tabs > button')).filter(function (x) { return (x.textContent || '').trim() === l; })[0]; b && b.click(); }", st0[2:]); pg.wait_for_timeout(1200); continue
                nm = st0[2:]
                pg.evaluate("n => { var b = [].slice.call(document.querySelectorAll('.gpc-bar button, .spmode button')).filter(function (x) { return (x.textContent || '').replace(/\\s/g, '').slice(-n.length) === n && (x.textContent || '').replace(/\\s/g, '').length <= n.length * 2; })[0]; b && b.click(); }", nm); pg.wait_for_timeout(1500)
            if t.startswith('L:'): pg.evaluate("l => { var b = [].slice.call(document.querySelectorAll('#tabs > button, #ds-tabs > button')).filter(function (x) { return (x.textContent || '').trim() === l; })[0]; b && b.click(); }", t[2:])
            elif t.startswith('S:'): pg.evaluate("q => { var b = document.querySelector(q); b && b.click(); }", t[2:])
            elif svc == 'ledger' and t == 'glance': pg.evaluate("() => { var b = document.getElementById('svBtn'); b && b.click(); }")
            elif svc == 'ledger': pg.evaluate("t => { var b = document.querySelector('#tabs [data-tab=\"' + t + '\"]'); b && b.click(); }", t)
            elif svc == 'pet' and t == 'dash': pg.evaluate("() => { var b = document.querySelector('#ds-tabs [data-t=\"dash\"]'); b && b.click(); }")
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
