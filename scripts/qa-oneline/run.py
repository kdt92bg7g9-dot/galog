"""한 줄 기록 「낱말 → 바로 그 기능」 시뮬레이션(2026-11-29 대표 「특정 키워드는 무조건 바로 그 기능을 쓸 수 있는 페이지로 · 정기 점검」).
  python3 scripts/qa-oneline/run.py            전체
  python3 scripts/qa-oneline/run.py pet        그 화면에서 시작하는 것만(ledger · pet)
가짜 서버(qa-crud)로 화면을 실제로 열고, 「+ → 직접 기록」 창에 낱말을 넣어 어디에 닿는지 본다. 기대와 다르면 실패(끝 코드 1).
새 기능 · 새 화면 · 새 낱말을 만들면 아래 CASES 에 한 줄을 더한다. 기대값: url(주소) · dlg(창 제목) · route(반려동물 화면 이름) · walk(산책 중) · pick(고르기 창) 의 정규식."""
import sys, json, re
sys.path.insert(0, 'scripts/qa-crud')
import run as R
from playwright.sync_api import sync_playwright
URL = {'ledger': 'https://galog.kr/ledger/', 'pet': 'https://galog.kr/pet/?preview=1'}
# (시작 화면, 넣는 글, 기대)  — @ 는 그 화면의 반려동물 이름
CASES = [
 ('pet', '산책', {'dlg': r'산책 위치|산책 중'}), ('pet', '@ 산책', {'dlg': r'산책 위치|산책 중'}), ('pet', '산책 시작', {'dlg': r'산책 위치|산책 중'}),
 ('pet', '산책 30분', {'dlg': '산책'}), ('pet', '산책 기록', {'dlg': '산책'}), ('pet', '산책 내역', {'route': 'activity'}),
 ('pet', '밥', {'dlg': '.'}), ('pet', '사료 40g', {'dlg': '.'}), ('pet', '간식', {'dlg': '.'}), ('pet', '대변', {'dlg': '.'}), ('pet', '소변', {'dlg': '.'}),
 ('pet', '몸무게', {'dlg': '.'}), ('pet', '접종', {'dlg': '.'}), ('pet', '병원', {'route': 'visits'}), ('pet', '약', {'route': 'meds'}), ('pet', '투약', {'route': 'meds'}),
 ('pet', '미용', {'route': 'groom'}), ('pet', '양치', {'route': 'groom'}), ('pet', '훈련', {'dlg': '.'}), ('pet', '행동', {'route': 'behavior'}),
 ('pet', '통계', {'route': 'report'}), ('pet', '프로필', {'route': 'profile'}), ('pet', '대시보드', {'route': 'today'}), ('pet', '함께 관리', {'route': 'share'}),
 ('pet', '가계부', {'url': r'/ledger/'}), ('pet', '지출', {'url': r'/ledger/', 'dlg': '지출'}), ('pet', '수입', {'url': r'/ledger/', 'dlg': '수입'}), ('pet', '점심 9,000원', {'url': r'/ledger/', 'dlg': '.'}),
 ('ledger', '댓글', {'pin': True}), ('ledger', '지출', {'dlg': '지출'}), ('ledger', '수입', {'dlg': '수입'}), ('ledger', '지출 기록', {'dlg': '지출'}), ('ledger', '점심 9,000원', {'dlg': '.'}),
 ('ledger', '예산', {'dlg': '예산'}), ('ledger', '고정비', {'view': 'manage'}), ('ledger', '통계', {'view': 'report'}), ('ledger', '설정', {'view': 'settings'}),
 ('ledger', '캘린더', {'view': 'cal'}), ('ledger', '일정', {'view': 'cal'}), ('ledger', '주고받은 돈', {'view': 'give'}), ('ledger', '경조사', {'view': 'give'}),
 ('ledger', '대시보드', {'view': 'dash'}), ('ledger', '홈', {'view': 'glance'}), ('ledger', '기록', {'view': 'manage'}),
 ('ledger', '산책', {'url': r'/pet/'}), ('ledger', '@ 산책', {'url': r'/pet/'}), ('ledger', '사료 40g', {'url': r'/pet/'}), ('ledger', '수유', {'url': r'/baby/'}), ('ledger', '기저귀', {'url': r'/baby/'}),
]
STATE = r"""() => { var S0 = null; try { S0 = S; } catch (e) {}
  var d = [].filter.call(document.querySelectorAll('#sheetWrap:not([hidden]) .sheet, .modal-backdrop .modal, .sheet-backdrop .sheet, .modal, .sheet'), function (e) { var r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 200 && r.height > 120 && c.display !== 'none' && c.visibility !== 'hidden'; })[0];
  var live = document.querySelector('[data-act="walk-stop"], .walk-live, #walkLive') ? '산책 중 ' : '';
  return { pin: !!document.getElementById('pinBar'),  url: location.pathname, dlg: live + (d ? d.innerText.replace(/\s+/g, ' ').slice(0, 60) : ''), route: S0 && S0.route || '', view: document.body.getAttribute('data-lview') || '',
    walk: !!(S0 && (S0.walk || S0.activeWalk || (S0.live && S0.live.walk))) || !!document.querySelector('.walk-live, #walkLive, .wl-bar, [data-act="walk-stop"]'),
    pick: !!document.getElementById('ds-qa-pick'), heard: (document.querySelector('.dsv-heard') || {}).innerText || '', msg: ((document.getElementById('ds-qa-msg') || {}).innerText || '').slice(0, 60) }; }"""
only = sys.argv[1] if len(sys.argv) > 1 else ''
bad = 0; n = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=R.CHROME, args=['--no-sandbox'])
    for start in URL:
        if only and only != start: continue
        c = b.new_context(viewport={'width': 402, 'height': 874})
        c.add_init_script(R.INIT + '\ntry { localStorage.setItem("ds.help.intro", "1"); if (!localStorage.getItem("pet.v1.qa1")) localStorage.setItem("pet.v1.qa1", JSON.stringify({ pets: [{ id: "q1", name: "콩이" }] })); } catch (e) {}')
        c.route('**/*', R.handler); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:100]))
        for st, text, exp in CASES:
            if st != start: continue
            n += 1; del errs[:]
            pg.goto(URL[start], wait_until='commit'); pg.wait_for_timeout(2600); R.clean(pg)
            name = pg.evaluate("() => { try { return S.pet && S.pet.name || '' } catch (e) { return '' } }") or '콩이'
            t = text.replace('@', name)
            if not pg.evaluate("() => !!document.querySelector('.gr-plus')"): print('  ✗', start, t, '→ + 단추 없음'); bad += 1; continue
            pg.click('.gr-plus'); pg.wait_for_timeout(250); pg.click('#gr-pick [data-k=type]'); pg.wait_for_timeout(250)
            pg.fill('#gr-type-in', t); pg.press('#gr-type-in', 'Enter'); pg.wait_for_timeout(2800)
            try: s = pg.evaluate(STATE)
            except Exception: pg.wait_for_timeout(1500); s = pg.evaluate(STATE)
            why = []
            for k, v in exp.items():
                if v is True:
                    if not s.get(k): why.append(k + ' 아님')
                elif not re.search(v, str(s.get(k) or '')): why.append(k + '=' + str(s.get(k)))
            if s.get('pick') and 'pick' not in exp: why.append('고르기 창이 뜸')
            if errs: why.append('오류 ' + errs[0])
            if why: bad += 1; print('  ✗', start, '「' + t + '」→', ', '.join(why), '|', json.dumps({k: s[k] for k in ('url', 'dlg', 'route', 'view', 'walk', 'msg')}, ensure_ascii=False))
        c.close()
print(('✗ ' if bad else '✓ ') + '한 줄 기록 낱말 → 기능: %d개 중 실패 %d' % (n, bad)); sys.exit(1 if bad else 0)
