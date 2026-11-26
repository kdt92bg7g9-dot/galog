#!/usr/bin/env python3
"""아기 성장 기준표 만들기(2026-11-27) — baby/growstd.js 안의 표(T)를 만든다.
자료: WHO Child Growth Standards 월령별 LMS(0~60개월) 표. pygrowup 0.8.2 의 tables 폴더(WHO 원표를 옮긴 것)를 받아 0~35개월만 쓴다.
  python3 scripts/build-growstd.py <pygrowup/tables 폴더>   → /home/claude/work/grow.json 대신 표준 출력 아래 줄에 표를 적는다
WHO 표와 맞춰 본 값(2026-11-27): 남아 출생 몸무게 L 0.3487 · M 3.3464 · S 0.14602, 여아 L 0.3809 · M 3.2322 · S 0.14171,
남아 1개월 3 · 50 · 97백분위 3.4 · 4.5 · 5.7kg, 29개월 10.5 · 13.1 · 16.4kg(WHO simplified field tables).
표를 바꾸면 growstd.js 의 T 를 이 출력으로 바꾸고 docs/POLICY-WATCH.md 의 확인한 날을 고친다."""
import json, sys
T = sys.argv[1]
def tab(name):
    d = json.load(open(f'{T}/{name}'))
    out = {}
    for r in d:
        m = int(float(r['Month']))
        if m > 35: continue
        out.setdefault(m, []).append((float(r['L']), float(r['M']), float(r['S'])))
    return out
res = {}
for sex, s in (('m', 'boys'), ('f', 'girls')):
    w = tab(f'wfa_{s}_0_5_zscores.json'); h = tab(f'hcfa_{s}_0_5_zscores.json'); l = tab(f'lhfa_{s}_0_5_zscores.json')
    # 길이(누워서) 0~23, 키(서서) 24~35 — 24개월 줄이 둘이면 뒤의 것(서서)
    res[sex] = {
        'kg': [list(w[m][0]) for m in range(36)],
        'cm': [list(l[m][-1] if m >= 24 else l[m][0]) for m in range(36)],
        'head': [list(h[m][0]) for m in range(36)],
    }
    print(sex, 'lh24', l[24])
print(json.dumps(res, separators=(',', ':')))
