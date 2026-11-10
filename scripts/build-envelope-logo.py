#!/usr/bin/env python3
"""Envelope(구 C/C) 로고·아이콘 생성 — 글자 모양은 기존 로고의 글리프를 그대로 쓰고(E·N·V·O·P 재사용), L 만 같은 규칙으로 추가.
 실행: python3 scripts/build-envelope-logo.py   (brand/cnc-on-*.svg · datasmith-envelope 아이콘 · 로고 키트 06_ENVELOPE 를 다시 만듭니다)
 파일 이름의 cnc 는 서비스 키라서 그대로 둡니다(주소·DB 키 변경 없음). """
import re, os, shutil, zipfile, io
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = {  # 글자 글리프: (path, 폭)
 'E': ('M14 0 H80 V16 H16 V42 H66 V58 H16 V84 H80 V86 L66 100 H0 V14 Z', 80),
 'N': ('M14 0 H84 V86 L70 100 H68 V16 H16 V100 H0 V14 Z', 84),
 'V': ('M14 0 H16 V56 L42 82 L68 56 V0 H84 V60 L48 100 H36 L0 64 V14 Z', 84),
 'L': ('M14 0 H16 V84 H84 V86 L70 100 H0 V14 Z', 84),
 'O': ('M14 0 H84 V86 L70 100 H0 V14 Z M16 16 H68 V84 H16 Z', 84),
 'P': ('M14 0 H84 V48 L70 62 H16 V100 H0 V14 Z M16 16 H68 V46 H16 Z', 84),
}
SLASH = 'M28 0 H44 L16 100 H0 Z'
def name_paths(text, fill, x0=1048.0):
    out, x = [], x0
    for ch in text:
        d, w = G[ch]
        out.append(f'<path fill="{fill}" fill-rule="evenodd" transform="translate({x:.2f} 60.00) scale(1.0000)" d="{d}"/>')
        x += w + 24
    return ''.join(out), x - 24   # 마지막 글자 오른쪽 끝
def build(theme_src):
    s = open(os.path.join(ROOT, 'brand', f'cnc-on-{theme_src}.svg'), encoding='utf-8').read()
    head = s[:s.index('<rect')]          # DATASM/TH 부분 그대로
    rect = re.search(r'<rect[^>]*/>', s).group(0)
    fill = re.search(r'<path fill="(#[0-9A-Fa-f]+)"', s[s.index('<rect'):]).group(1)
    names, end = name_paths('ENVELOPE', fill)
    W = int(round(end + 60))
    head = re.sub(r'width="\d+" height="220" viewBox="0 0 \d+ 220"', f'width="{W}" height="220" viewBox="0 0 {W} 220"', head)
    return head + rect + names + '</svg>', W
def recolor(svg, color):
    return re.sub(r'fill="#[0-9A-Fa-f]{6}"', f'fill="{color}"', svg)

def icon_svg(bg, fg, accent, safe=1.0):
    # E + / (서비스 이니셜 규칙: A/ P/ CV/ ...) — 1024 정사각, 글자 높이 약 26%
    sc = 2.6453 * safe
    wE, gap, wS = 80, 24, 44
    tot = (wE + gap + 28 + 16) * sc     # E 폭 + 간격 + 슬래시 폭
    x0 = (1024 - tot) / 2; y0 = 512 - 50 * sc
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="{bg}"/>'
            f'<path fill="{fg}" fill-rule="evenodd" transform="translate({x0:.2f} {y0:.2f}) scale({sc:.4f})" d="{G["E"][0]}"/>'
            f'<path fill="{accent}" fill-rule="evenodd" transform="translate({x0 + (wE + gap) * sc:.2f} {y0:.2f}) scale({sc:.4f})" d="{SLASH}"/></svg>')

dark, W = build('dark'); light, _ = build('light')
open(os.path.join(ROOT, 'brand/cnc-on-dark.svg'), 'w', encoding='utf-8').write(dark)
open(os.path.join(ROOT, 'brand/cnc-on-light.svg'), 'w', encoding='utf-8').write(light)
print('logo width', W, 'ratio R =', round((W - 120) / 100, 2))

ic_dark = icon_svg('#0A0A0B', '#F4F3EF', '#D79AAE'); ic_light = icon_svg('#F4F3EF', '#0A0A0B', '#94506A')
ic_mask = icon_svg('#0A0A0B', '#F4F3EF', '#D79AAE', 0.62)
D = os.path.join(ROOT, 'datasmith-envelope')
open(os.path.join(D, 'favicon.svg'), 'w').write(ic_dark); open(os.path.join(D, 'favicon-light.svg'), 'w').write(ic_light)

def render(p, svg, w, h, bg=True):
    html = f'<html><body style="margin:0;background:transparent">{svg}</body></html>'
    pg = p.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1)
    pg.set_content(f'<html><body style="margin:0;background:transparent"><img id=i style="display:block;width:{w}px;height:{h}px" src="data:image/svg+xml;utf8,{__import__("urllib.parse").parse.quote(svg)}"></body></html>')
    pg.wait_for_timeout(200)
    b = pg.screenshot(omit_background=True, clip={'x': 0, 'y': 0, 'width': w, 'height': h}); pg.close(); return b
with sync_playwright() as p:
    br = p.chromium.launch()
    for name, size, svg in [('icon-512.png', 512, ic_dark), ('icon-192.png', 192, ic_dark), ('apple-touch-icon.png', 180, ic_dark), ('favicon-48.png', 48, ic_dark), ('favicon-32.png', 32, ic_dark), ('icon-maskable.png', 512, ic_mask)]:
        open(os.path.join(D, name), 'wb').write(render(br, svg, size, size))
    Image.open(os.path.join(D, 'icon-512.png')).convert('RGB').resize((48, 48), Image.LANCZOS).save(os.path.join(D, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)])
    # 로고 키트
    KIT = '/tmp/envelope-kit'; shutil.rmtree(KIT, ignore_errors=True)
    base = os.path.join(KIT, '06_ENVELOPE'); os.makedirs(base + '/SVG'); os.makedirs(base + '/PNG')
    var = {'on-dark': dark, 'on-light': light, 'black': recolor(dark, '#0A0A0B'), 'white': recolor(dark, '#FFFFFF')}
    H = int(round(2400 * 220 / W))
    for k, svg in var.items():
        open(f'{base}/SVG/DATASMITH_Envelope_{k}.svg', 'w', encoding='utf-8').write(svg)
        open(f'{base}/PNG/DATASMITH_Envelope_{k}.png', 'wb').write(render(br, svg, 2400, H))
    for k, bgc, svg in [('on-dark_background', '#0A0A0B', dark), ('on-light_background', '#F4F3EF', light)]:
        bgsvg = svg.replace('>', f'><rect width="{W}" height="220" fill="{bgc}"/>', 1)
        open(f'{base}/PNG/DATASMITH_Envelope_{k}.png', 'wb').write(render(br, bgsvg, 2400, H))
    br.close()
# 기존 키트 zip 에서 06_CC 를 06_ENVELOPE 로 교체
zp = os.path.join(ROOT, 'brand/DATASMITH_Logo_Kit.zip')
zin = zipfile.ZipFile(zp); buf = io.BytesIO(); zout = zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED)
for it in zin.infolist():
    if '/06_CC' in it.filename: continue
    data = zin.read(it.filename)
    if it.filename.endswith('README.txt'):
        t = data.decode('utf-8').replace('C/C', 'Envelope'); data = t.encode('utf-8')
    zout.writestr(it, data)
for root, _, files in os.walk(base):
    for f in files:
        fp = os.path.join(root, f); arc = 'DATASMITH_Logo_Kit/' + os.path.relpath(fp, KIT)
        zout.write(fp, arc)
zout.close(); zin.close(); open(zp, 'wb').write(buf.getvalue())
print('kit updated')
