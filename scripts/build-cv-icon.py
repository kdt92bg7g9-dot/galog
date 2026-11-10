#!/usr/bin/env python3
"""CV 앱 아이콘을 서비스 이니셜 규칙 「C/」 로 생성 (v3.3.55, 기존 「CV/」 → 「C/」).
 실행: python3 scripts/build-cv-icon.py   (datasmith-cv/assets/img 의 favicon·앱 아이콘을 다시 만듭니다)
 글자 모양은 기존 로고 글리프(C)와 '/' 를 그대로 쓰고, 배치는 Envelope 아이콘(build-envelope-logo.py)과 같은 규칙입니다. """
import os, urllib.parse
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = ('M14 0 H84 V16 H16 V84 H84 V86 L70 100 H0 V14 Z', 84)
SLASH = 'M28 0 H44 L16 100 H0 Z'

def icon_svg(bg, fg, accent, safe=1.0):
    sc = 2.6453 * safe
    wC, gap = C[1], 24
    tot = (wC + gap + 28 + 16) * sc
    x0 = (1024 - tot) / 2; y0 = 512 - 50 * sc
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="{bg}"/>'
            f'<path fill="{fg}" fill-rule="evenodd" transform="translate({x0:.2f} {y0:.2f}) scale({sc:.4f})" d="{C[0]}"/>'
            f'<path fill="{accent}" fill-rule="evenodd" transform="translate({x0 + (wC + gap) * sc:.2f} {y0:.2f}) scale({sc:.4f})" d="{SLASH}"/></svg>')

D = os.path.join(ROOT, 'datasmith-cv/assets/img')
dark = icon_svg('#0A0A0B', '#F4F3EF', '#C0CE7A'); light = icon_svg('#F4F3EF', '#0A0A0B', '#5F6E1E')
mask = icon_svg('#0A0A0B', '#F4F3EF', '#C0CE7A', 0.62)
open(os.path.join(D, 'favicon.svg'), 'w').write(dark); open(os.path.join(D, 'favicon-light.svg'), 'w').write(light)

def render(br, svg, size):
    pg = br.new_page(viewport={'width': size, 'height': size}, device_scale_factor=1)
    pg.set_content(f'<html><body style="margin:0"><img style="display:block;width:{size}px;height:{size}px" src="data:image/svg+xml;utf8,{urllib.parse.quote(svg)}"></body></html>')
    pg.wait_for_timeout(200); b = pg.screenshot(clip={'x': 0, 'y': 0, 'width': size, 'height': size}); pg.close(); return b

with sync_playwright() as p:
    exe = os.environ.get('CHROME')
    br = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
    for name, size, svg in [('icon-512.png', 512, dark), ('icon-192.png', 192, dark), ('apple-touch-icon.png', 180, dark), ('favicon-32.png', 32, dark), ('icon-maskable.png', 512, mask)]:
        open(os.path.join(D, name), 'wb').write(render(br, svg, size))
    br.close()
print('cv icons updated')
