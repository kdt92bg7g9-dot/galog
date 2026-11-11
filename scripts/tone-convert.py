#!/usr/bin/env python3
"""해요체 → 합니다체 변환기 (v3.13.2, 대표 지시 2026-11-12: 문장 끝은 「니다」로 간결하게).
사용: python3 scripts/tone-convert.py [--write] 파일...   (--write 없으면 바뀔 곳만 출력)
요청(~세요)·질문(~까요?·~나요?)은 그대로 두고, 평서문 끝만 바꿉니다. 규칙에 없는 말은 건드리지 않습니다."""
import re, sys
def dec(ch):
    c = ord(ch) - 0xAC00
    return (c // 588, (c % 588) // 28, c % 28) if 0 <= c < 11172 else None
def com(i, m, f): return chr(0xAC00 + i * 588 + m * 28 + f)
def is_h(ch): return dec(ch) is not None
def withB(ch):
    i, m, f = dec(ch); return com(i, m, 17)          # ㅂ 받침
def setV(ch, v):
    i, m, f = dec(ch); return com(i, v, f)
A, EO, AE, YEO, WA, WAE, WEO, I, O, U, EU = 0, 4, 1, 6, 9, 10, 14, 20, 8, 13, 18
BIRR = ('쉬워', '어려워', '가벼워', '무거워', '가까워', '고마워', '반가워', '아쉬워', '즐거워', '안타까워', '부드러워', '더워', '추워', '귀여워', '어두워', '두꺼워', '스러워', '로워', '까워', '거워', '려워', '벼워', '다워')
EXC = {'도와': '돕습', '그래': '그렇습', '이어': '잇습', '지어': '짓습', '저어': '젓습', '부어': '붓습', '그어': '긋습', '물어': '묻습', '실어': '싣습', '깨달아': '깨닫습',
       '써': '씁', '커': '큽', '꺼': '끕', '떠': '뜹', '아파': '아픕', '고파': '고픕', '바빠': '바쁩', '나빠': '나쁩', '기뻐': '기쁩', '예뻐': '예쁩', '슬퍼': '슬픕', '따라': '따릅', '모아': '모읍', '잠가': '잠급', '담가': '담급',
       '놀라': '놀랍', '들러': '들릅', '치러': '치릅', '아니에': '아닙', '놔': '놓습', '건너': '건넙', '거예': '것입', '게 아니에': '것이 아닙'}
NA_OK = ('끝나', '나타나', '일어나', '빛나', '만나', '떠나', '지나', '늘어나', '벗어나', '생겨나', '드러나', '태어나', '살아나', '깨어나', '어긋나', '뛰어나', '자라나', '피어나', '일나', '혼나', '화나', '신나', '티나', '소리나', '생각나', '기억나', ' 나')
QKEEP = set('까나가죠지')
def conv(stem, q):
    """stem: 「요」 앞 한글 덩어리. 바꾼 문자열(「니다」 포함) 또는 None."""
    end = '니까' if q else '니다'
    for k in sorted(EXC, key=len, reverse=True):
        if stem.endswith(k):
            if k in ('써', '커', '꺼', '떠') and len(stem) > 1 and is_h(stem[-2]) and stem[-2] not in '안못잘더덜다': 
                if k == '떠' or k == '써' or k == '커' or k == '꺼': pass
            return stem[:-len(k)] + EXC[k] + end
    x = stem[-1]; d = dec(x)
    if not d: return None
    i, m, f = d; p = stem[-2] if len(stem) > 1 else ''; pd = dec(p) if p else None
    if x in '세셔' and m in (5, YEO) and x == '세': return None                      # ~세요 (요청)
    if x in QKEEP: 
        if x in '까죠지': return None
        if q: return None
    if stem.endswith('이에'): return stem[:-2] + '입' + end
    if x == '예' and pd: return stem[:-1] + '입' + end
    if x == '에': return None
    if x in '어아' and pd:
        if pd[2]:                                                                       # 받침 + 어/아
            if pd[2] == 8:                                                              # ㄹ 받침: ㄹ 탈락 + ㅂ니다
                return stem[:-2] + com(pd[0], pd[1], 17) + end
            return stem[:-1] + '습' + end
        if x == '어': return stem[:-2] + withB(p) + end                                # 바뀌어 → 바뀝
        return None
    if f: return None
    if x == '게' and p == '을' and len(stem) > 2: return stem[:-2] + '겠습' + end
    if x == '게' and pd and pd[2] == 8: return stem[:-2] + com(pd[0], pd[1], 0) + '겠습' + end
    if x in '라러' and pd and pd[2] == 8 and len(stem) >= 2: return stem[:-2] + com(pd[0], pd[1], 0) + '릅' + end   # 르 불규칙
    if x == '워':
        if any(stem.endswith(k) for k in BIRR): return stem[:-2] + withB(p) + '습' + end
        if pd and not pd[2]: return stem[:-1] + '웁' + end
        return None
    if x == '해': return stem[:-1] + '합' + end
    if x == '돼': return stem[:-1] + '됩' + end
    if x in '내빼깨' or stem.endswith('없애'): return stem[:-1] + withB(x) + end
    if x in '봐와': return stem[:-1] + withB(setV(x, O)) + end
    if x in '줘둬꿔춰눠궈뤄': return stem[:-1] + withB(setV(x, U)) + end
    if m == YEO and x not in '며여' or x == '여':
        if x in '켜펴' and not (p and is_h(p)): return stem[:-1] + withB(x) + end
        if x == '여' and not pd: return None
        return stem[:-1] + withB(setV(x, I)) + end
    if x in '가나사자타차라' and pd is not None or x in '가사자타차' :
        if x == '나' and not stem.endswith(NA_OK): return None                          # ~있나요/되나요 는 질문
        if x in '가나' and p in '는은인던건': return None                              # ~는가요/~ㄴ가요
        return stem[:-1] + withB(x) + end
    return None
NOUN = ('필요', '중요', '주요', '개요', '소요', '수요', '강요', '동요', '불필요')
PAT = re.compile(r'([가-힣]+)요(?=([.?!,\'"<)\]」』”’…~\s\\`]|$))')
PAT2 = re.compile(r'(?<=[0-9A-Za-z%)>}\]])(이에요|예요)(?=([.?!,\'"<)\]」』”’…~\s\\`]|$))')   # 숫자·기호 뒤 「예요」
def convert(text):
    def rep(m):
        w = m.group(1); nxt = m.group(2) or ''
        if (w + '요').endswith(NOUN): return m.group(0)
        r = conv(w, nxt == '?')
        return r if r else m.group(0)
    return PAT2.sub(lambda m: '입니까' if m.group(2) == '?' else '입니다', PAT.sub(rep, text))
if __name__ == '__main__':
    args = sys.argv[1:]; write = '--write' in args; files = [a for a in args if not a.startswith('--')]
    for f in files:
        s = open(f, encoding='utf-8').read(); t = convert(s)
        if s == t: continue
        if write: open(f, 'w', encoding='utf-8').write(t)
        else:
            for a, b in zip(s.split('\n'), t.split('\n')):
                if a != b:
                    for x, y in zip(PAT.finditer(a), []): pass
        print(f, sum(1 for a, b in zip(s.split('\n'), t.split('\n')) if a != b), '줄')
