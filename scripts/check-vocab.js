#!/usr/bin/env node
/* 어휘 통일 점검 (docs/VOCABULARY.md) — 화면에 보이는 글에서 「쓰지 않는 말」을 찾는다.
   주석은 보지 않고 따옴표 안 글자·HTML 글자만 본다. 실패하면 exit 1.
   사용: node scripts/check-vocab.js            (전체)
         node scripts/check-vocab.js --list     (어디에 있는지 모두 출력) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

/* [찾을 말, 바꿀 말, 예외(이 정규식이 같은 글에 있으면 통과)] */
const ACTIVE = /^(ledger\/|pet\/js\/|pet\/index\.html|account\.html|login\.html|global-nav\.js|datasmith-(?:qa|fab|os|calendar|back|nudge|consent|chat|reco|fax)\.js)/;
const BANNED = [
  [/리포트|레포트/, '보고서'],
  [/가져오기|가져올 |가져온 /, '불러오기', /「최근 사진 가져오기」/],   /* 예외: 아이폰 「단축어」 앱의 실제 동작 이름(잠금 화면 달력 안내, 2026-11-27) */
  [/저장 완료|저장되었습니다|성공적으로/, '저장했습니다 / 저장됨'],
  [/\bLoading\b|로딩 중/, '불러오는 중입니다'],
  [/오류가 발생했습니다/, '~하지 못했습니다 + 다음에 할 일'],
  [/계정 삭제|계정 탈퇴/, '회원 탈퇴'],
  [/알림함|알림센터/, '알림 센터'],
  [/포스트잇|Post-it/i, '메모지 · 메모판(다른 회사 상표 — 2026-11-15 대표 결정)', /^포스트잇$/],   /* 예외: 영수증 글자 읽기용 낱말(화면에 안 보임) */
  [/인바디|InBody/, '체성분 검사(회사·제품 이름은 쓰지 않음 — 2026-11-13 대표 결정)'],
  [/멤버십|멤버쉽|맴버십/, '플랜', /「멤버십」|계정 및 멤버십|^멤버십$/],   /* 2026-11-12 대표 지시: 「플랜」 하나로. 예외 = 바뀐 점 안내·저장된 알림 분류 값·영수증 낱말 */
  [/십시오/, '~시길 바랍니다(예: 확인해 주시길 바랍니다) — 2026-11-12 대표 지시'],
  [/체험판|무료 플랜/, '7일 무료 체험 · 입문'],
  [/C&C|C\/C\b/, 'Envelope (E/)'],
  [/®/, '(상표 등록 전 사용 금지)'],
  [/[가-힣]!(\s|$|<|['"`])/, '느낌표 없이'],
  [/일자/, '날짜', /시행일자|구매 일자/],
  /* 2026-11-11 대표 지시 — 맞춤법(돼요/되요)과 감사 인사 */
  [/[가-힣]?되요(?![가-힣])|안되요|되서(?=[ ,.]|$)/, '됩니다·돼서 (되어 → 돼)', /안돼요 있나요/],
  [/고마워요|고마웠어요|고맙습니다|감사해요/, '감사합니다'],
  /* 2026-11-12 대표 지시 — 문장 끝은 「니다」로 간결하게(해요체 금지). 요청(~세요)·질문(~까요?)은 그대로. 변환: python3 scripts/tone-convert.py --write 파일 */
  [/(?:했어요|해요|돼요|됐어요|있어요|없어요|이에요|예요|줘요|봐요|져요|워요)(?=[.<'"`,)」]|$)/, '합니다체(…합니다·…입니다) — scripts/tone-convert.py', /에서 확인할 수 있어요/],   // 예외: 약관·처리방침 머리말(다음 판에서 개정)
  /* v3.13.0 광고 유입 대비 — 단정·보장 표현 금지(OPERATING_RULES 17) */
  [/완벽(?:하게|한|해요|합니다)|무조건|100 ?% ?(?:안전|보장|정확)|절대 (?:유출|안전)|보장해요|보장합니다|확실하게 지켜|가장 믿을/, '보수적 표현(참고용·~하도록 노력합니다)'],
  [/먹이지 않는 게 좋아요|진단해 드려요|치료(?:해|할 수)|처방해/, '참고용 + 수의사·의사 상담 안내'],
  /* 2026-11-19 대표 지시 「서비스 용어 전수조사 · 너무 형식 없다」 — 지금 운영하는 화면(가계부 · 돌봄 · 공통)에만 적용(4번째 값 = 적용할 파일) */
  [/고치기|지우기|더하기|지웠습니다|고쳤습니다/, '수정 · 삭제 · 추가 · 삭제했습니다(docs/VOCABULARY.md 2-b)', null, ACTIVE],
  [/지금 가치|산 값|산 날|몇 년 쓸지|다 써도 남을|줄어든 값/, '현재 가치 · 구매 가격 · 구매일 · 내용연수 · 잔존가치 · 감가상각 누계(docs/VOCABULARY.md 2-b)', /^산 날$/, ACTIVE],
  /* 2026-11-23 대표 지시 「앱 출시 — 직관적이지 않은 말을 전문 용어로」(docs/VOCABULARY.md 2-c) */
  [/말풍선|함께하기<|함께하는 사람|보기만으로|부를 사람|부르기 취소|선택 끝|겹친 게 아님|물건으로 넘기기|지금 남는 돈|공제 문턱|되살리기|되살렸습니다|AI에 올리기|공유 · 내 가계부에도|이전 · 그 공간에만|함께 등록할 곳|깼어요|잠들었어요/, '댓글 · 참여 · 참여자 · 보기 전용 · 알릴 사람 · 초대 취소 · 선택 완료 · 중복 아님 · 자산으로 등록 · 현재 여유 자금 · 공제 기준선 · 복원 · AI 도구에 첨부 · 기록할 가계부 · 잠 시작/종료(docs/VOCABULARY.md 2-c)', null, ACTIVE],
  [/적어 주시길|적어 주시면|적으러 가기/, '입력해 주시길 바랍니다 · 입력하기(docs/VOCABULARY.md 2-b)', null, ACTIVE],
  /* 2026-11-25 대표 「유치하게 쓰지 마」(리디자인 — docs/VOCABULARY.md 2-c 돈의 흐름) */
  [/쓴 돈|들어온 돈|날마다 쓴|지난달보다|혼자 쓰는 공간/, '지출 · 수입 · 일별 지출 · 전월 대비 · 개인 공간(docs/VOCABULARY.md 2-c)', null, ACTIVE],
];

function walk(d, out) {
  for (const n of fs.readdirSync(d)) {
    if (/^(archive|attic|node_modules|\.git|out|\.next|vendor|tesseract|sql|docs|scripts|intro-media|netlify|_next|tests|brand|datasmith-asset|asset|_site)$/.test(n)) continue;
    const p = path.join(d, n), s = fs.statSync(p);
    if (s.isDirectory()) walk(p, out);
    else if (/\.(html|js|tsx|ts)$/.test(n) && !/\.min\.js$|\.d\.ts$|^admin-|results|check|e2e|diag|cloudcheck|delcheck|mcheck|pcheck|v13check|launch_check/.test(n)) out.push(p);
  }
  return out;
}
function strip(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'`\\])\/\/[^\n]*/gm, '$1').replace(/<!--[\s\S]*?-->/g, '');
}
/* AI 에게 주는 안내문(프롬프트)은 「~습니다/합니다」 등 다른 말투를 쓰므로 검사하지 않음 */
const PROMPT = /당신은|JSON|skipped|source:|estimated|```|function |=>|^\s*· 20\d\d년|“/;  /* 프롬프트·코드 조각·개정 이력(과거 기록)·「피하는 말」 예시는 제외 */
function strings(src) {
  const out = [], re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|>([^<>{}]+)</g;
  let m; while ((m = re.exec(src))) { const t = m[1] ?? m[2] ?? m[3] ?? m[4]; if (/[가-힣]/.test(t) && !PROMPT.test(t)) out.push([src.slice(0, m.index).split('\n').length, t]); }
  return out;
}
const list = process.argv.includes('--list');
const files = walk(ROOT, []);
let bad = 0; const per = {};
for (const f of files) {
  const rel = path.relative(ROOT, f);
  if (/^datasmith-asset-src\/(?!app|components|lib)/.test(rel)) continue;
  const src = strip(fs.readFileSync(f, 'utf8')), lines = src.split('\n');
  for (const [ln, t] of strings(src)) {
    if (/data-vocab-ex/.test(lines[ln - 1] || '')) continue;   /* 「쓰지 않는 말」을 보여 주는 예시 표 */
    for (const [re, good, ok, scope] of BANNED) {
      if (scope && !scope.test(rel)) continue;
      const mm = t.match(re); if (!mm || (ok && ok.test(t))) continue;
      /* 불러올 엑셀 머리글 별명(일자·비고 등)은 사용자가 쓴 표를 읽으려는 값이라 예외 */
      if (/^(일자|비고|노트|일시)$/.test(t.trim())) continue;
      bad++; per[good] = (per[good] || 0) + 1;
      if (list || bad <= 40) console.log(`✗ ${rel}:${ln}  「${mm[0].trim()}」 → ${good}  | ${t.replace(/\s+/g, ' ').trim().slice(0, 90)}`);
    }
  }
}
if (bad) { console.log(`\n어휘 점검: 고칠 곳 ${bad}개 — docs/VOCABULARY.md 기준`); Object.entries(per).forEach(([k, v]) => console.log(`  · ${k}: ${v}`)); process.exit(1); }
console.log(`✓ 어휘 점검 통과 (파일 ${files.length}개 · 금지어 ${BANNED.length}종)`);
