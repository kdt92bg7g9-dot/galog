# 기록 분석 예시 결과 뽑기(2026-11-29 대표 「예시 결과 먼저」): 꾸며 낸 예시 기록(sig-examples.html)으로 가계부 · 태아 · 영유아 · 반려동물 신호 · 조합 · 지병 흐름을 모두 모아 /tmp/sig-examples.json 에 남깁니다. 실제 회원 기록은 쓰지 않습니다.
import run as R, json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=R.CHROME); c=b.new_context(); c.route('**/*',R.handler)
    pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
    pg.goto('https://galog.kr/scripts/qa-crud/sig-examples.html'); pg.wait_for_timeout(1500)
    out=pg.evaluate("""() => { var pick = function (s) { return { svc: s.svc, who: s.who, kind: s.kind, level: s.level, pri: s.pri || 0, title: s.title, body: s.body, ev: s.ev || [], act: (s.act || []).map(function (a) { return a.label; }) }; };
      var R = {};
      R.ledger = DS_SIGNALS.collect('ledger').map(pick);
      CUR = PREG; R.preg = DS_SIGNALS.collect('baby').map(pick);
      CUR = KID; R.baby = DS_SIGNALS.collect('baby').map(pick);
      R.pet = DS_SIGNALS.collect('pet').map(pick);
      try { R.petCond = PetCond.res(); R.babyCond = DS_BABY_COND.res(); } catch (e) { R.err = String(e); }
      try { var B = PetInsight.build(); R.petRows = (DSInsight.analyze(B.days, B.meta, { outcomes: PetInsight.OUT }).rows || []).slice(0, 8).map(function (r) { return { lv: r.level, s: DSInsight.sentence(r) }; }); } catch (e) { R.err2 = String(e); }
      return R; }""")
    json.dump(out, open('/tmp/sig-examples.json','w'), ensure_ascii=False, indent=1)
    print({k:(len(v) if isinstance(v,list) else type(v).__name__) for k,v in out.items()}); print(errs[:5]); b.close()
