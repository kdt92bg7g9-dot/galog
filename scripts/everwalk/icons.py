#!/usr/bin/env python3
"""Everwalk 아이콘 · 파비콘 만들기 (선 — 틈 — 짧은 선 — 별).
쓰는 법: python3 scripts/everwalk/icons.py   → pet/everwalk/icons/ 에 씀 (돌봄 화면에는 만들기가 같은 파일을 덮어씀)"""
import math, pathlib
from PIL import Image, ImageDraw, ImageFilter
OUT = pathlib.Path(__file__).resolve().parent.parent.parent / 'pet' / 'everwalk' / 'icons'
STOPS = [(0, (60, 84, 168)), (.42, (108, 126, 207)), (.68, (183, 169, 220)), (.84, (238, 196, 210)), (1, (253, 230, 196))]
A, C, B = (182, 610), (450, 478), (745, 500)          # 길(1024 기준)
T1, T2, T3 = .745, .845, .97                          # 긴 선 끝 · 짧은 선 시작 · 끝
def q(t): return ((1 - t) ** 2 * A[0] + 2 * (1 - t) * t * C[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * (1 - t) * t * C[1] + t * t * B[1])

def render(S, zoom=1.0, extras=True, bold=1.0, gap=1.0):
    K = 4 if S <= 256 else 3; W = S * K; f = W / 1024
    def P(x, y): return (W / 2 + (x - 512) * zoom * f, W / 2 + (y - 512) * zoom * f)
    z = zoom * f
    col = Image.new('RGB', (1, W))
    for y in range(W):
        t = y / (W - 1)
        for (a, ca), (b, cb) in zip(STOPS, STOPS[1:]):
            if a <= t <= b:
                u = (t - a) / (b - a); col.putpixel((0, y), tuple(round(ca[i] + (cb[i] - ca[i]) * u) for i in range(3))); break
    im = col.resize((W, W)).convert('RGBA')
    g = Image.new('L', (W, W), 0); cx, cy = P(804, 497); r = 150 * z
    ImageDraw.Draw(g).ellipse((cx - r, cy - r, cx + r, cy + r), fill=105); g = g.filter(ImageFilter.GaussianBlur(42 * z))
    im = Image.composite(Image.new('RGBA', (W, W), (255, 240, 200, 255)), im, g)
    d = ImageDraw.Draw(im)
    def star(c, R, colr, rr):
        x0, y0 = c; pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5; qq = R if i % 2 == 0 else R * .52
            pts.append((x0 + qq * math.cos(a), y0 + qq * math.sin(a)))
        d.polygon(pts, fill=colr)
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            for i in range(81):
                x = ax + (bx - ax) * i / 80; y = ay + (by - ay) * i / 80; d.ellipse((x - rr, y - rr, x + rr, y + rr), fill=colr)
    if extras:
        for x, y, rr, a in [(192, 184, 10, 235), (420, 120, 6, 190), (660, 240, 8, 215), (860, 168, 6, 180), (300, 380, 6, 170), (900, 400, 8, 185), (140, 660, 6, 170), (500, 800, 6, 150)]:
            o = Image.new('RGBA', (W, W), (0, 0, 0, 0)); c = P(x, y); ImageDraw.Draw(o).ellipse((c[0] - rr * z, c[1] - rr * z, c[0] + rr * z, c[1] + rr * z), fill=(255, 255, 255, a)); im.alpha_composite(o)
        d = ImageDraw.Draw(im)
        star(P(236, 304), 27 * z, (233, 224, 198, 255), 7 * z); star(P(784, 784), 21 * z, (240, 226, 204, 255), 6 * z)
    def seg(t0, t1):
        rr = 15 * bold * z
        for i in range(801):
            c = P(*q(t0 + (t1 - t0) * i / 800)); d.ellipse((c[0] - rr, c[1] - rr, c[0] + rr, c[1] + rr), fill=(255, 255, 255, 255))
    mid = (T1 + T2) / 2; h = (T2 - T1) / 2 * gap
    seg(0, mid - h); seg(mid + h, T3)
    star(P(804, 503), 98 * z, (255, 241, 198, 255), 19 * z)
    return im.convert('RGB').resize((S, S), Image.LANCZOS)

def svg():
    def p(t): x, y = q(t); return '%.1f %.1f' % (x / 2, y / 2)
    def path(t0, t1): return 'M' + ' L'.join(p(t0 + (t1 - t0) * i / 24) for i in range(25))
    pts = ' '.join('%.1f,%.1f' % (402 + (49 if i % 2 == 0 else 25.5) * math.cos(-math.pi / 2 + i * math.pi / 5), 251.5 + (49 if i % 2 == 0 else 25.5) * math.sin(-math.pi / 2 + i * math.pi / 5)) for i in range(10))
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c54a8"/><stop offset=".42" stop-color="#6c7ecf"/><stop offset=".68" stop-color="#b7a9dc"/><stop offset=".84" stop-color="#eec4d2"/><stop offset="1" stop-color="#fde6c4"/></linearGradient><radialGradient id="gl"><stop offset="0" stop-color="#fff3c4" stop-opacity=".5"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient><clipPath id="c"><rect width="512" height="512" rx="112"/></clipPath></defs><g clip-path="url(#c)"><rect width="512" height="512" fill="url(#g)"/><circle cx="402" cy="250" r="120" fill="url(#gl)"/>'
            '<g fill="none" stroke="#fff" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"><path d="' + path(0, T1 - .02) + '"/><path d="' + path(T2 + .02, T3) + '"/></g>'
            '<polygon points="' + pts + '" fill="#fff1c6" stroke="#fff1c6" stroke-width="19" stroke-linejoin="round"/></g></svg>\n')

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    render(512).save(OUT / 'icon-512.png'); render(192).save(OUT / 'icon-192.png'); render(180).save(OUT / 'apple-touch-icon.png')
    render(512, zoom=.80).save(OUT / 'icon-maskable.png')                       # 둥글게 잘려도 그림이 다 보이게
    render(48, zoom=1.12, extras=False, bold=1.5, gap=1.5).save(OUT / 'favicon-48.png')   # 작을 때는 별 · 점을 빼고 굵게, 틈은 넓게
    render(32, zoom=1.12, extras=False, bold=1.5, gap=1.5).save(OUT / 'favicon-32.png')
    (OUT / 'icon.svg').write_text(svg()); print('아이콘 7개', OUT)
