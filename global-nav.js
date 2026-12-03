/* 주소 옮기기(2026-11-19 datasmith.co.kr → galog.kr): 옛 주소의 이 기기 기록(로그인 · 화면 설정 등)이 주소 뒤 #ds-move= 로 넘어오면, 새 주소에 없는 것만 넣고 주소를 깨끗이 합니다. 이미 있는 값은 바꾸지 않습니다. */
(function(){try{var h=location.hash,m=/[#&]ds-move=([^&]*)/.exec(h);if(!m)return;var rest=h.replace(/[#&]ds-move=[^&]*/,'').replace(/^&/,'#');try{history.replaceState(null,'',location.pathname+location.search+(rest.length>1?rest:''))}catch(e1){}var b=decodeURIComponent(m[1]).replace(/-/g,'+').replace(/_/g,'/');var bin=atob(b),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);var d=JSON.parse(new TextDecoder().decode(u)),n=0;for(var k in d){if(Object.prototype.hasOwnProperty.call(d,k)&&localStorage.getItem(k)===null&&typeof d[k]==='string'){localStorage.setItem(k,d[k]);n++}}if(n)location.reload()}catch(e){}})();
/* 저장 키 이름 정리: 옛 이름(moapet.* · cnc.*)으로 저장된 내 기기 설정·로그인 유지값을 새 이름(pet.* · envelope.*)으로 옮깁니다(값은 그대로, 이미 새 이름이 있으면 건드리지 않음). */
(function () { try { [localStorage, sessionStorage].forEach(function (st) { var ks = [], i, k; for (i = 0; i < st.length; i++) { k = st.key(i); if (/^(moapet|cnc)\./.test(k)) ks.push(k); } ks.forEach(function (o) { var n = o.replace(/^moapet\./, 'pet.').replace(/^cnc\./, 'envelope.'); if (st.getItem(n) === null) st.setItem(n, st.getItem(o)); st.removeItem(o); }); }); } catch (e) {} })();
/* 안내 창은 한 번에 하나만(2026-11-13 대표 지시): 플랜 안내·홈 화면 추가·백업 안내·목표 정하기가 한 화면에 겹쳐 내용을 가리던 것을,
   화면을 열 때마다 먼저 나온 안내 하나만 보이게 합니다. 나머지는 다음에 열 때 차례가 옵니다. 되돌리기: 이 블록 삭제(없으면 모두 보임) */
window.DS_NUDGE = window.DS_NUDGE || (function () { var who = null; return { take: function (n) { if (!who) who = n; return who === n; }, who: function () { return who; } }; })();
/* v2.34.36 클릭재킹 방지: GitHub Pages 는 X-Frame-Options 헤더를 지정할 수 없어, 다른 사이트의 프레임 안에서 열리면 숨기고 최상위로 이동합니다.
   같은 사이트(가록 런처)의 프레임 안에서는 정상 동작합니다. */
(function () { try { if (window.top !== window.self) { void window.top.location.href; } } catch (e) { try { document.documentElement.style.display = 'none'; window.top.location = window.self.location; } catch (_) {} } })();
/* v2.74.0 BRAND: 서비스별 포인트 색 — <html data-ds-brand> 지정 + datasmith-brand.css 를 head 맨 끝에 연결(되돌리기: 이 블록 삭제) */
(function () { try {
  var m = /^\/(asset|pet|cv|workout|business|envelope|project)(\/|$)/.exec(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')); if (!m) return;
  var r = document.documentElement; r.setAttribute('data-ds-brand', m[1]);
  /* Asset(Next)은 화면을 다시 그릴 때 <html> 속성을 지워서 공통 모양이 풀립니다 → 지워지면 바로 다시 붙입니다 */
  try { new MutationObserver(function () { if (r.getAttribute('data-ds-brand') !== m[1]) r.setAttribute('data-ds-brand', m[1]); }).observe(r, { attributes: true, attributeFilter: ['data-ds-brand'] }); } catch (e) {}
  if (document.querySelector('link[data-ds-brand-css]')) return;
  var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/datasmith-brand.css?v=3f6ff5a7f7'; l.setAttribute('data-ds-brand-css', '1');
  (document.head || r).appendChild(l);
} catch (e) {} })();
/* 가록 색(2026-11-19): 모든 화면 맨 끝에 한지 · 먹 · 인주 빨강 색 한 벌을 붙입니다(되돌리기: 이 블록 삭제) */
(function () { try { if (document.getElementById('ds-copy-js')) return; var c = document.createElement('script'); c.src = '/datasmith-copyright.js?v=d52aafe0d4'; c.id = 'ds-copy-js'; c.defer = true; document.head.appendChild(c); } catch (e) {} })();   /* 저작권 · 무단 복제 금지 한 줄(2026-11-19) */
(function () { try { if (document.querySelector('link[data-garok-colors]')) return;
  var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/garok-colors.css?v=f03fceaf4f'; l.setAttribute('data-garok-colors', '1');
  var put = function () { (document.head || document.documentElement).appendChild(l); }; put();
  document.addEventListener('DOMContentLoaded', function () { if (l.nextElementSibling) put(); });
} catch (e) {} })();
/* v3.7.0 MOTION: 서비스 전반 부드러운 움직임 (본체 /datasmith-motion.css · /datasmith-motion.js · 되돌리기: 이 블록 삭제) */
(function () { try { if (document.getElementById('ds-motion-js')) return;
  var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/datasmith-motion.css?v=7fb4e97a29'; l.id = 'ds-motion-css'; (document.head || document.documentElement).appendChild(l);
  var t = document.createElement('script'); t.id = 'ds-motion-js'; t.src = '/datasmith-motion.js?v=02b585490b'; t.defer = true; (document.head || document.documentElement).appendChild(t);
} catch (e) {} })();
/* 펜으로 쓰는 「/」(v3.36.0, 2026-11-15 대표 지시): 홈 로고의 「/」를 펜처럼 기울여 「~」를 쓰고 돌아옵니다(예전 홀로그램 대신).
   위쪽 띠·BI 소개에서 함께 씁니다. 움직임 줄이기 설정이면 움직이지 않습니다. */
window.DS_PEN = window.DS_PEN || function (h) {
  h = h || 34;
  return '<svg class="ds-pen" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="' + h + '" height="' + h + '" role="img" aria-label="가록" style="display:block;overflow:visible">'
    + '<path class="ink" d="M20 54 q6 -6 12 0 t12 0" fill="none" stroke="#C3B4F2" stroke-width="2.8" stroke-linecap="round" pathLength="1"/>'
    + '<g class="pn"><polygon points="34,5 44,5 25,55 15,55" fill="#C3B4F2"/></g></svg>';
};
(function () { try {
  if (document.getElementById('ds-pen-css')) return;
  var st = document.createElement('style'); st.id = 'ds-pen-css';
  st.textContent = '.ds-pen .ink{stroke-dasharray:1;stroke-dashoffset:1;opacity:0}.ds-pen .pn{transform-box:fill-box;transform-origin:0% 100%}'
    + '.ds-pen.w .pn{animation:dsPenG 2.6s cubic-bezier(.45,.05,.35,1) both}.ds-pen.w .ink{animation:dsPenI 2.6s linear both}'
    + '@keyframes dsPenG{0%{transform:none}12%{transform:translate(0,-2px) rotate(-5deg)}22%{transform:translate(0,0) rotate(-5deg)}34%{transform:translate(6px,-3.5px) rotate(-3deg)}46%{transform:translate(12px,0) rotate(-5deg)}58%{transform:translate(18px,3.5px) rotate(-3deg)}70%{transform:translate(24px,0) rotate(-5deg)}80%{transform:translate(24px,-3px) rotate(0)}100%{transform:none}}'
    + '@keyframes dsPenI{0%,21%{stroke-dashoffset:1;opacity:1}70%{stroke-dashoffset:0;opacity:1}86%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}'
    + '@media (prefers-reduced-motion:reduce){.ds-pen.w .pn,.ds-pen.w .ink{animation:none}}';
  (document.head || document.documentElement).appendChild(st);
  window.DS_PEN_PLAY = function (el) { if (!el) return; el.classList.remove('w'); void el.getBoundingClientRect(); el.classList.add('w'); clearTimeout(el._pt); el._pt = setTimeout(function () { el.classList.remove('w'); }, 2700); };
} catch (e) {} })();

/* v2.74.1 FAB: Pet·CV·Workout·Business 기록 ＋ 버튼 (본체 /datasmith-fab.js · 되돌리기: 이 블록 삭제) */
(function () { try { if (document.getElementById('ds-fab-js') || !/^\/(pet|cv|workout|business|envelope|asset|project)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.id = 'ds-fab-js'; t.src = '/datasmith-fab.js?v=f428794766'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
/* v2.74.9 MENUICONS: 메뉴 카드·탭 앞 아이콘 (본체 /datasmith-menuicons.js · 되돌리기: 이 블록 삭제) */
(function () { try { if (document.getElementById('ds-mi-js') || !/^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.id = 'ds-mi-js'; t.src = '/datasmith-menuicons.js?v=c07ab6e52e'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
/* ===== v2.34.3: 서비스 전환 — 홈·Asset·Pet·CV 공통 목록 + Pet·CV Drawer 상단 주입 =====
   · window.DS_SERVICES 는 홈 Drawer(os-drawer.js)도 공유합니다. 현재 서비스는 강조되고, 누르면 Drawer 만 닫힙니다.
   · Pet·CV 는 Drawer(.rail / .admin .side) 맨 위에 #ds-svc 블록을 넣습니다 (재렌더로 지워지면 MutationObserver 가 복원). */
/* 서비스 레지스트리 — 서비스 추가·수정은 이 목록 한 곳에서 합니다. (docs/ADDING-A-SERVICE.md 참고)
   key: 화면용 별칭 · svc: DB 내부 키(권한·코드·차단 설정에 쓰임) · prefix: 주소 접두 · light/dark: 서비스 색(밝은/어두운 배경)
   overview·purpose: 서비스 설명(검색·안내에 씀. v3.33.0부터 진입 소개 박스는 없음) · logo: /brand/ 로고 파일 접두 · tierOnly: 전용 등급(있으면 해당 등급만 이용)
   features: 로그인 화면 「서비스 둘러보기」에 나오는 주요 기능 목록 — 기능이 추가·변경되면 여기도 함께 고칩니다(운영 원칙 10) · access/accessNote: 필요 플랜 안내 */
window.DS_SERVICES = [
  { key: 'home',  name: '가록',       desc: '통합 홈',                url: '/',                    prefix: '/__home__',        light: '#1F1B16', dark: '#F3EEE3' },
  { key: 'pet',   svc: 'pet', cat: 'health',   logo: 'pet',   name: '다이어리',   desc: '반려동물 라이프 · 케어', url: '/pet/',      prefix: '/pet',   light: '#A8432F', dark: '#D2694F',
    overview: '반려동물의 프로필, 접종·건강·식사·산책 기록을 남기고 가족과 함께 관리하는 반려동물 케어 서비스입니다.',
    purpose: '매일의 돌봄 기록을 쌓아 일정과 변화를 놓치지 않게 돕습니다. 진단이 아닌 참고 정보입니다. 건강 문제는 수의사와 상담해 주시길 바랍니다.',
    features: ['반려동물 등록, 예방접종·체중·건강 기록, 투약 기록과 시각 알림', '그루밍 기록(목욕·양치·빗질·발톱 정리)', '산책(거리·경로)·배변·음수량 등 활동 기록', '급여 성분 알러지 의심도 분석, 사료 칼로리 기록', '함께 쓰기(공동 보호자), 산책 파티와 사진 게시판', '통계·보고서', '빠른 등록(밥·물·배변·산책)과 물 자동 추정, 알러지 민감도 비중 그래프', '산책 공간 Everwalk(먼저 떠난 아이를 그려 무지개 다리 너머 들판에서 다시 걷기)'],
    access: ['입문 · 7일 체험', '견습', '숙련', '달인', '명장'], accessNote: '입문은 7일 무료 체험(Business 를 뺀 모든 서비스·계정당 1회), 견습 · 숙련 · 달인은 등급에 따라 정해진 개수만큼 서비스를 고르고, 명장은 플랜 대상 서비스를 모두 쓸 수 있습니다.' },
  { key: 'asset', svc: 'asset', cat: 'wealth', logo: 'asset', name: '가계부', desc: '함께 사용하는 가계부', url: '/ledger/',    prefix: '/asset', light: '#A8432F', dark: '#D2694F',
    overview: '날마다 쓰는 수입·지출과 보유 물건·고정비를 한곳에 적고, 가족과 함께 보는 가계부 서비스입니다.',
    purpose: '이번 달에 얼마가 들어오고 나갔는지, 보유 물건이 지금 얼마의 가치인지 근거와 함께 보여 줍니다.',
    features: ['수입·지출 기록(품목 이름으로 분류 짐작 · 무이자 할부 나눠 기록), 한 달 요약과 분류별 예산(고정비 함께 계산)', '가계부 함께 보기(내가 켠 사람만, 보기 전용)', '자산 등록·수정, 사진·영수증 첨부(글자 읽기 보조)', '감가상각·일일 사용 비용·처분 손익 자동 계산', '중고 시세 참고 링크, 구독·고정비 금액 변경 이력', '한꺼번에 등록·수정, 데이터 내보내기·복원', '가족·워크스페이스 함께 관리, 자산 공유, 토론장', '홈 위쪽 한 줄 요약, 카테고리 비중 그래프(올리면 수치·누르면 목록)'],
    access: ['입문 · 7일 체험', '견습', '숙련', '달인', '명장'], accessNote: '입문은 7일 무료 체험(Business 를 뺀 모든 서비스·계정당 1회), 견습 · 숙련 · 달인은 등급에 따라 정해진 개수만큼 서비스를 고르고, 명장은 플랜 대상 서비스를 모두 쓸 수 있습니다.' },
  { key: 'cv',    svc: 'cv', cat: 'social',   logo: 'cv',    name: '이력서',    desc: '이력서 · 포트폴리오',  url: '/cv/#/admin', prefix: '/cv',    light: '#5F6E1E', dark: '#C0CE7A',
    overview: '경력, 프로젝트, 기술을 섹션별로 기록하고 이력서·포트폴리오 문서로 만들어 내보내는 서비스입니다.',
    purpose: '쌓아 둔 경력 기록을 한곳에서 관리하고, 필요할 때 목적에 맞는 문서로 바로 만들 수 있게 돕습니다.',
    features: ['경력·경험·성과 문서 등록·수정', 'PDF 저장·인쇄·메일로 보내기, 영문 자동 번역(참고용)', '문서별 고유 ID 공유, 초대·보기 코드 발급·만료·회수', '보기 요청과 안내 메일', '조회 기록(누가 언제 봤는지)과 한 줄 요약'],
    access: ['입문 · 7일 체험', '견습', '숙련', '달인', '명장'], accessNote: '입문은 7일 무료 체험(Business 를 뺀 모든 서비스·계정당 1회), 견습 · 숙련 · 달인은 등급에 따라 정해진 개수만큼 서비스를 고르고, 명장은 플랜 대상 서비스를 모두 쓸 수 있습니다.' },
  { key: 'workout', svc: 'workout', cat: 'health', name: '스포츠', desc: '종합 운동 기록 · 분석', url: '/workout/', prefix: '/workout', light: '#9A3D2B', dark: '#F0A58F',
    overview: '헬스·골프·러닝 등 여러 운동을 스톱워치로 기록하고, 종목마다 기록 방식을 직접 만들어 보고서로 확인합니다. 종합 운동 기록 서비스입니다.',
    purpose: '헬스·골프·러닝 등 어떤 운동이든 나만의 방식으로 기록하고, 쌓인 기록을 보고서와 통계로 돌아보며 꾸준히 운동하는 습관을 만들도록 돕습니다. 의학·건강 상담이 아닌 기록 도구이며, 칼로리·분석은 참고용 추정값입니다.',
    features: ['운동별 ▶ 버튼으로 YouTube 동작 영상 찾아보기', '세트마다 큰 「완료」 버튼만 누르면 기록(횟수 세기 없음, 휴식 알려 줌)', '몸 그림으로 부위 선택, 종목 목록·직접 추가', '요일별 분할 루틴, 내 기록으로 목표 횟수·쉬는 시간 추천과 부위별 회복률(참고용)', '종목 직접 추가와 종목별 기록 방식 만들기·미리보기(예: 골프 18홀 홀별 타수·시간·거리) — 헬스가 기본 예시, 튜토리얼 제공', '월별 보고서와 내가 정하는 보고서 항목(평균·최소·최대·합계·수식)', '예상 소모 칼로리와 체성분 기록 쌓기·참고용 분석(선택, 별도 동의)', '백업 내보내기·복원', '대시보드 위쪽 한 줄 요약, 최근 8주·부위 비중 그래프'],
    access: ['입문 · 7일 체험', '견습', '숙련', '달인', '명장'], accessNote: '플랜 등급에 따라 쓸 서비스를 고릅니다. 명장은 모든 서비스를 쓸 수 있습니다.' },
  { key: 'envelope', svc: 'envelope', cat: 'social', logo: 'envelope', name: '주고받은 돈', desc: '경조사 장부 · 주고받은 경조사비', url: '/ledger/', prefix: '/envelope', light: '#94506A', dark: '#D79AAE',
    overview: '결혼·장례·돌 등 경조사에서 내가 보낸 경조사비와 받은 경조사비를 한 가계부에 기록하고, 사람별로 주고받은 내역을 보고, 다음 경조사비도 내 기록을 보고 참고할 수 있는 경조사 장부 서비스입니다.',
    purpose: '수기 장부·엑셀에 흩어진 경조사 기록을 한곳에 모아, 누구와 언제 어떤 마음을 주고받았는지 잊지 않고 다음 경조사를 부담 없이 준비하도록 돕습니다. 일반 범위는 많이 쓰이는 관행을 정리한 참고값이며 공식 기준이 아닙니다. 경조사에 필요한 지인의 연락처·계좌번호는 원하면 주소록에 보관할 수 있고, 내 계정에만 저장됩니다.',
    features: ['주소록: 연락처·계좌번호 보관, 휴대폰 연락처(.vcf)·CSV 일괄 추가·수정, 체크박스 일괄 삭제', '목록·양면 두 가지 가계부 보기(월별 총 인원·참석·불참 요약)와 받은 경조사비에 바로 답하는 「답례」 버튼', '주고받은 경조사비를 「가계부에도 남기기」로 가계부 지출·수입 칸에 채우기', '경조사(결혼·장례·돌·생신·집들이 등) 기록: 날짜·이름·관계·금액·형태·참석 여부·메모', '사람별 주고받음 요약과 이름 합치기, 분석 탭(월별·종류별·관계별 그래프, 참석률, 아직 돌려드리지 못한 경조사비)', '경조사비 참고: 내 기록·받은 경조사비·일반적으로 많이 쓰는 범위를 함께 보여 줍니다', '엑셀 복사·붙여넣기, CSV 파일, AI 변환(직접 붙여넣는 방식)으로 한 번에 불러오기', '한꺼번에 수정·삭제(삭제 직후 되돌리기, 삭제 전 CSV 백업)', '엑셀용 CSV 내려받기, JSON 백업·복원', '분석 위쪽 한 줄 요약, 아직 돌려드리지 못한 경조사비 안내'],
    access: ['입문 · 7일 체험', '견습', '숙련', '달인', '명장'], accessNote: '플랜 등급에 따라 쓸 서비스를 고릅니다. 명장은 모든 서비스를 쓸 수 있습니다.' },
  { key: 'business', svc: 'business', cat: 'wealth', logo: 'business', name: '내 사업', desc: '매출 · 손익 · 업종별 관리', url: '/ledger/', prefix: '/business', light: '#8A5F10', dark: '#E8B04B', tierOnly: 'business',
    overview: '매출과 비용을 기록하면 원가와 손익을 자동으로 계산해 대시보드로 보여 주는 사업자용 관리 서비스입니다. 업종별 템플릿에 항목을 직접 추가·수정할 수 있습니다.',
    purpose: '자영업자·프리랜서·기업이 매출과 손익을 한눈에 보고 다음 운영을 정하도록 돕습니다. 세무·회계 자문이 아닌 참고 자료입니다. Business 등급 전용 서비스입니다.',
    features: ['업종별 템플릿(카페·식당·프리랜서·1인 사업자)과 항목 직접 추가·수정', '매출·원가·운영비 입력, 영업이익(손실)·원가율 자동 계산', '손익분기점·월별 추이·손익 계산서 대시보드', '지출이 많은 항목 순위, 고정비 비중, 전월 대비 늘어난 항목 안내', '재고 관리: 재고 회전율, 유통기한 임박·안전재고 알림', '고정비 등록·입력 탭에서 불러오기·매달 한 번에 기록, 항목별 고정비·변동비 구분', '항목 이름이나 메모의 단어를 눌러 해당 내역만 모아보기(CSV 내보내기)', '자산 감가상각 자동 계산(내용연수 기준)', '세금 계산기(3.3% 원천징수·부가세·종합소득세·법인세) + 출처 링크·결과 저장', '월간·연간 보고서(PDF·엑셀·요약 복사)', '거래처·미수금/미지급금 관리(기한 알림), 월 매출·이익 목표와 지출 한도 달성률', '멤버 공유·권한: 초대 코드로 멤버를 초대하고 메뉴별 보기·편집 권한 설정', 'JSON 백업·복원', '대시보드 위쪽 한 줄 요약, 지출 순위 비중 그래프'],
    access: ['Business 등급 전용'], accessNote: '7일 무료 체험에는 포함되지 않습니다. 이용 코드로 Business 등급을 시작하면 쓸 수 있습니다.' },
  /* 계획(Project, 2026-11-16 대표 지시): 여섯 서비스를 잇는 큰 일. 지금은 한국어판에만(koOnly — 영어판 목록에서는 뺍니다). 모든 회원이 쓸 수 있습니다(플랜과 무관) */
  { key: 'project', svc: 'project', cat: 'plan', logo: 'project', name: '계획', desc: '계획서 · 여러 서비스를 하나로', url: '/ledger/', prefix: '/project', light: '#3B4699', dark: '#9AA6F2',
    overview: '여행·이사·출산 준비·이직 준비·결혼 준비처럼 오래 걸리는 계획을 하나로 묶어 할 일·예산·메모를 챙기는 서비스입니다.',
    purpose: '흩어진 준비를 한곳에 모으고, 가계부·캘린더·이력서·경조사·반려동물 같은 다른 서비스로 바로 이어 줍니다.',
    features: ['여행·이사·출산 준비·이직 준비·결혼 준비 계획 틀(많이 쓰는 할 일·예산 항목을 미리 채움)', '할 일 기한·진행 막대, 기한 지난 할 일 표시, 할 일마다 예산·메모 기록', '예산 대비 지출 비교, 「가계부에도 남기기」', '결혼 준비 계획에서 경조사 장부의 받은 축의금 합계 보기', '할 일 기한·목표일을 홈 캘린더에 자동으로 표시', '이력서·경조사·반려동물 등 이어지는 서비스 바로 열기', '연동한 가족·지인 계정과 함께 계획하기'],
    access: ['7일 무료 체험', '이용 중인 플랜'], accessNote: '계획서는 7일 무료 체험 기간과 플랜을 이용하는 동안 쓸 수 있습니다. 기준은 이용약관을 따르며 바뀔 수 있습니다.' }
];
/* 서비스 묶음: Wealth · Health · Social — 메뉴·둘러보기에서 같은 순서와 말로 보여 줍니다. 묶음을 바꾸려면 여기와 각 서비스의 cat 만 고칩니다. */
window.DS_CATS = [
  { key: 'wealth', name: 'Wealth', ko: '자산', desc: '자산과 매출·손익 기록' },
  { key: 'health', name: 'Health', ko: '건강', desc: '내 몸과 반려동물 돌봄 기록' },
  { key: 'social', name: 'Social', ko: '사회생활', desc: '경조사와 이력 기록' },
  { key: 'plan', name: 'Plan', ko: '계획', desc: '여러 서비스를 잇는 계획' }
];
/* 영어판(/en)에서는 아직 한국어판에만 있는 서비스(koOnly)를 목록에서 뺍니다 */
if (/^\/en(\/|$)/.test(location.pathname)) window.DS_SERVICES = window.DS_SERVICES.filter(function (x) { return !x.koOnly; });
window.DS_MERGED = { business: 1, project: 1, envelope: 1 };   /* 경조사도 가계부의 「주고받은 돈」으로(2026-11-19: 홈은 가계부 · 반려동물 · 이력서 · 운동 넷) */   /* 2026-11-19 대표 지시: 가계부 · 계획서 · 매출·손익 · 캘린더를 하나로 묶음 — 홈과 메뉴에는 가계부 하나만(묶은 화면 /ledger/). 계획서 · 매출·손익 화면은 지우지 않고 메뉴에서만 뺌 */
window.DS_GROUPS = function (list) {
  list = (list || window.DS_SERVICES).filter(function (x) { return x.key !== 'home' && !window.DS_MERGED[x.key]; });
  var out = window.DS_CATS.map(function (c) { return { cat: c, items: list.filter(function (x) { return x.cat === c.key; }) }; }).filter(function (g) { return g.items.length; });
  var rest = list.filter(function (x) { return !x.cat; }); if (rest.length) out.push({ cat: null, items: rest });
  return out;
};
/* 공식 로고 표시 — SVG 로고는 파일 안의 여백(60)만 CSS로 잘라 보여주고, PNG 로고(Business 임시본)는 여백 없이 그대로 보여줍니다. */
window.DS_LOGO = (function () {
  var R = { home: 8.92, asset: 14.88, pet: 12.8, cv: 11.8, business: 17.44, workout: 17.28, envelope: 18.16 };      // SVG 가로 로고의 글자 영역 가로/세로 비
  var PNG = {};                                                    // PNG 로고 없음 — 모든 서비스가 SVG 키트 사용
  // 로고 파일은 브라우저에 30일 캐시됩니다. 로고 색·모양을 바꾸면 LOGO_REV 를 올려 새 파일을 받게 합니다.
  var LOGO_REV = '20261126a';
  function file(k, theme) { return '/brand/' + (k === 'home' ? 'datasmith' : k) + '-' + theme + (PNG[k] ? '.png' : '.svg') + '?v=' + LOGO_REV; }
  /* 서비스 로고: 「가록 Pet」 가로 로고 대신 정사각형 마크(P/ 등) + 서비스 이름. 홈(home)만 가록 가로 로고를 씁니다 */
  /* 서비스 마크: 「/」(서비스 색) + 그림 기호(금고·발바닥·이력서·아령·봉투·가게). 2026-11-12 대표 결정 — 글자(A/ P/ …)는 알아보기 어렵다는 의견.
     그림은 scripts/marks-data.js 가 원본이고, `node scripts/build-marks.js` 가 아래 PIC 를 다시 써넣습니다. 각 층: 앞 글자 f = 칠하기, c = 파내기. */
  /*PIC-START*/var PIC = {"asset":["fM10 2 H90 Q98 2 98 10 V80 Q98 88 90 88 H10 Q2 88 2 80 V10 Q2 2 10 2 Z","fM14 88 H32 V100 H14 Z","fM68 88 H86 V100 H68 Z","cM15 15 H85 V75 H15 Z","fM22 22 H78 V68 H22 Z","cM41 45 a15 15 0 1 0 30 0 a15 15 0 1 0 -30 0 Z","fM50 45 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z","cM30 36 H37 V54 H30 Z"],"pet":["fM50 46 C67 46 82 61 82 76 C82 91 67 93 50 87 C33 93 18 91 18 76 C18 61 33 46 50 46 Z","fM9 36 a11 12 0 1 0 22 0 a11 12 0 1 0 -22 0 Z","fM27 15 a11.5 13 0 1 0 23 0 a11.5 13 0 1 0 -23 0 Z","fM50 15 a11.5 13 0 1 0 23 0 a11.5 13 0 1 0 -23 0 Z","fM69 36 a11 12 0 1 0 22 0 a11 12 0 1 0 -22 0 Z"],"cv":["fM8 0 H60 L90 30 V100 H8 Z","cM62 9 L81 28 H62 Z","cM25 40 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 Z","cM20 68 C20 53 48 53 48 68 V70 H20 Z","cM56 46 H78 V54 H56 Z","cM56 62 H78 V70 H56 Z","cM20 80 H78 V88 H20 Z"],"workout":["fM0 30 H13 V70 H0 Z","fM17 12 H36 V88 H17 Z","fM36 41 H64 V59 H36 Z","fM64 12 H83 V88 H64 Z","fM87 30 H100 V70 H87 Z"],"envelope":["fM0 36 L50 64 L100 36 V100 H0 Z","fM20 0 H80 V40 L50 57 L20 40 Z","cM40 22 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 Z"],"business":["fM12 0 H88 L100 30 A16.7 12 0 0 1 66.7 30 A16.7 12 0 0 1 33.3 30 A16.7 12 0 0 1 0 30 Z","fM10 47 H90 V100 H10 Z","cM20 57 H48 V80 H20 Z","cM58 57 H80 V100 H58 Z"],"project":["fM4 0 H18 V100 H4 Z","fM18 4 H98 L80 37 L98 70 H18 Z","cM31 37 L40 28 L50 38 L69 19 L78 28 L50 56 Z"]};/*PIC-END*/
  var GL = PIC, SLASH = 'M28 0 H44 L16 100 H0 Z', mid = 0;
  function pic(k, fill) {   /* 100×100 상자에 그림 기호를 그립니다(파낸 곳은 비쳐 보임) */
    var id = 'dsm' + (++mid) + k;
    return '<defs><mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#000"/>'
      + PIC[k].map(function (l) { return '<path d="' + l.slice(1) + '" fill="' + (l.charAt(0) === 'f' ? '#fff' : '#000') + '"/>'; }).join('')
      + '</mask></defs><rect width="100" height="100" fill="' + fill + '" mask="url(#' + id + ')"/>';
  }
  function mark(k, size) {
    if (!PIC[k]) return '';
    var sv = (window.DS_SERVICES || []).filter(function (x) { return (x.logo || x.key) === k || x.key === k; })[0] || {}, col = sv.dark || '#C3B4F2';
    var tw = 154, sc = 172 / tw, ox = (256 - tw * sc) / 2, oy = (256 - 100 * sc) / 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="' + size + '" height="' + size + '" aria-hidden="true" style="display:block;flex:none"><rect width="256" height="256" rx="58" fill="#0A0A0B"/><rect x="3" y="3" width="250" height="250" rx="55" fill="none" stroke="rgba(244,243,239,.22)" stroke-width="6"/>'
      + '<path fill="' + col + '" transform="translate(' + ox.toFixed(1) + ' ' + oy.toFixed(1) + ') scale(' + sc.toFixed(3) + ')" d="' + SLASH + '"/>'
      + '<g transform="translate(' + (ox + 54 * sc).toFixed(1) + ' ' + oy.toFixed(1) + ') scale(' + sc.toFixed(3) + ')">' + pic(k, '#F4F3EF') + '</g></svg>';
  }
  function html(k, theme, h) {
    var nm = k.charAt(0).toUpperCase() + k.slice(1); if (k === 'cv') nm = 'CV';
    if (k !== 'home' && PIC[k]) return '<span role="img" aria-label="' + nm + '" style="display:inline-flex;align-items:center;gap:' + Math.round(h * 0.6) + 'px;vertical-align:middle;line-height:1">' + mark(k, Math.round(h * 1.75)) + '<b style="font-size:' + Math.round(h * 1.15) + 'px;font-weight:700;letter-spacing:-.01em">' + nm + '</b></span>';
    if (k === 'home') return '<img src="/brand/mark.svg?v=' + LOGO_REV + '" alt="가록" style="display:block;height:' + Math.round(h * 1.75) + 'px;width:' + Math.round(h * 1.75) + 'px">';
    if (!R[k] && !PNG[k]) return '<b style="font-size:' + Math.round(h * 0.8) + 'px;letter-spacing:.02em">' + nm + '</b>';
    var alt = k === 'home' ? '가록' : nm;
    if (PNG[k]) return '<img src="' + file(k, theme) + '" alt="' + alt + '" style="display:block;height:' + h + 'px;width:auto">';
    return '<span style="display:inline-block;position:relative;overflow:hidden;vertical-align:middle;height:' + h + 'px;width:' + (h * R[k]).toFixed(1) + 'px">'
      + '<img src="' + file(k, theme) + '" alt="' + alt + '" style="position:absolute;max-width:none;display:block;height:' + (h * 2.2).toFixed(1) + 'px;width:auto;left:' + (-h * 0.6).toFixed(1) + 'px;top:' + (-h * 0.6).toFixed(1) + 'px"></span>';
  }
  /* 위쪽 띠용 「바탕 없는」 로고: 홈은 「/」 하나, 서비스는 서비스 색 사선 + 그림 기호. 네모 상자는 쓰지 않습니다 */
  function bare(k, h) {
    if (k === 'home' || !PIC[k]) return '<i class="ds-slash" aria-hidden="true" style="height:' + h + 'px;width:' + (h / 2).toFixed(1) + 'px"></i>';
    var sv = (window.DS_SERVICES || []).filter(function (x) { return x.key === k; })[0] || {}, w = 154;
    return '<svg class="ds-bare" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' 100" height="' + h + '" width="' + (h * w / 100).toFixed(1) + '" role="img" aria-label="' + (sv.name || k) + '" style="display:block;overflow:visible"><path class="sl" fill="' + (sv.dark || '#C3B4F2') + '" d="' + SLASH + '"/><g transform="translate(54 0)">' + pic(k, 'currentColor') + '</g></svg>';
  }
  return { html: html, file: file, mark: mark, bare: bare };
})();
/* 서비스 입장 확인(구독 중이 아니면 안내 창) 로더 */
(function () { /* 알림·안내 문구에 남은 과거 서비스 명칭을 현재 명칭으로 표시 — 저장된 데이터는 바꾸지 않고 화면 표시만 교정 */
  window.DS_NAME_FIX = function (t) {
    if (t == null) return t;
    return String(t)
      .replace(/R[ÉE]SUM[ÉE]\s*ARCHIVE/gi, 'CV').replace(/LIVFOLIO/gi, 'Asset').replace(/MOAPET/gi, 'Pet')
      .replace(/LIVERA\s*OS/gi, '가록').replace(/LIVERA/gi, '가록')
      .replace(/(^|[^A-Za-z])business(?=\s*이용)/g, '$1Business')
      .replace(/(등급이?\s*)(free|plus|premium|elite|master|business|super)(?![A-Za-z])/gi, function (m, a, t) { return a + t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(); })
      .replace(/(^|[^A-Za-z0-9_\/.@-])(free|plus|premium|elite|master|super)(?![A-Za-z0-9_\/@-])/g, function (m, a, t) { return a + t.charAt(0).toUpperCase() + t.slice(1); })
      .replace(/가록\s+가록/g, '가록')
      /* 2026-11-19 대표 지적(알림 「Asset 공유 요청을 수락했습니다」): 옛 영어 서비스 이름을 지금 이름으로 — 한국어 화면에서만 */
      .replace(/\[(?:Asset|Pet|CV|Workout|Business|Envelope)\]\s*/g, function (m) { return /^en/i.test(document.documentElement.lang || '') ? m : ''; })
      .replace(/Pet\s+Everwalk|(?<!\()\b(Asset|Pet|CV|Workout|Business|Envelope)\b/g, function (m, k) { if (/^en/i.test(document.documentElement.lang || '')) return m; return k ? ({ Asset: '가계부', Pet: '다이어리', CV: '이력서', Workout: '스포츠', Business: '사업', Envelope: '주고받은 돈' })[k] : 'Everwalk'; });
  };
})();
(function () { try { if (!sessionStorage.getItem('ds.sv')) { sessionStorage.setItem('ds.sv', '1'); var l = localStorage.getItem('ds.last'); if (l) localStorage.setItem('ds.prev', l); localStorage.setItem('ds.last', String(Date.now())); } } catch (e) {} })();
/* v3.03.0 CHAT: 실시간 채팅 문의 말풍선(SQL 1053 이 있을 때만 표시) — 되돌리기: 이 줄 삭제 */
/* BETA-REMOVABLE: 베타 테스트 표시 (정식 오픈 때 이 줄과 /datasmith-beta.js 삭제 — docs/BETA-REMOVAL.md) */
(function () { try { if (!document.getElementById('ds-beta-js')) { var bt = document.createElement('script'); bt.id = 'ds-beta-js'; bt.src = '/datasmith-beta.js?v=56875dcd64'; bt.defer = true; document.head.appendChild(bt); } } catch (e) {} })();
(function () { try { if (!/^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-chat-js')) { var ch = document.createElement('script'); ch.id = 'ds-chat-js'; ch.src = '/datasmith-chat.js?v=d9e1514530'; ch.defer = true; document.head.appendChild(ch); } } catch (e) {} })();
/* v3.12.17 CONSENT: 약관이 바뀌면 다음 로그인 때 다시 동의받기(2026-11-21 시행분) — 되돌리기: 아래 한 줄 삭제 */
(function () { try { if (!/^\/(admin-|policies\/|login)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-cs-js')) { var cs = document.createElement('script'); cs.id = 'ds-cs-js'; cs.src = '/datasmith-consent.js?v=b1951a491d'; cs.defer = true; document.head.appendChild(cs); } } catch (e) {} })();
/* v3.11.0 SHIELD: 클릭재킹(다른 사이트의 틀 안) 차단 · 복제 사이트 안내 · 콘솔 저작권/붙여넣기 사기 경고 — 되돌리기: 아래 한 줄 삭제 */
/* 움직이는 그림 모음(튜토리얼·안내에서 긴 글 대신 씀) */
(function () { try { if (!window.DS_ANIM && !document.getElementById('ds-an-js')) { var an = document.createElement('script'); an.id = 'ds-an-js'; an.src = '/datasmith-anim.js?v=a2b0da3f6b'; document.head.appendChild(an); } } catch (e) {} })();
/* 앱 안 브라우저(카카오톡 등) 안내 — 기본 브라우저로 열기 */
(function () { try { if (!document.getElementById('ds-ia-js')) { var ia = document.createElement('script'); ia.id = 'ds-ia-js'; ia.src = '/datasmith-inapp.js?v=f6f5ba6bac'; document.head.appendChild(ia); } } catch (e) {} })();
/* 이탈 줄이기(v3.16.13): 홈 「이어서 하기」 · 로그인 도움 · 플랜 화면 도움 — 되돌리기: 이 한 줄 삭제 */
/* v3.33.0 홈 「한 줄로 바로 적기」(본체 /datasmith-qa.js · 되돌리기: 이 줄 삭제) */
(function () { try { if (/^\/((index\.html)?|(pet|care)\/.*)$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-qa-js')) { var qj = document.createElement('script'); qj.id = 'ds-qa-js'; qj.src = '/datasmith-qa.js?v=bb91c5ce88'; qj.defer = true; document.head.appendChild(qj); } } catch (e) {} })();
(function () { try { if (!document.getElementById('ds-nudge-js')) { var nd = document.createElement('script'); nd.id = 'ds-nudge-js'; nd.src = '/datasmith-nudge.js?v=e7932cbbf6'; nd.defer = true; document.head.appendChild(nd); } } catch (e) {} })();
/* 공유 기록 실시간 반영(v3.16.12): 연결된 사람이 공유 기록을 바꾸면 새로고침 없이 반영 — 되돌리기: 이 한 줄 삭제 */
(function () { try { if (!document.getElementById('ds-sync-js')) { var sy = document.createElement('script'); sy.id = 'ds-sync-js'; sy.src = '/datasmith-sync.js?v=ac64b35e26'; sy.defer = true; document.head.appendChild(sy); } } catch (e) {} })();
(function () { try { if (!document.getElementById('ds-live-js')) { var lv = document.createElement('script'); lv.id = 'ds-live-js'; lv.src = '/datasmith-live.js?v=b5bb1eeeed'; lv.defer = true; document.head.appendChild(lv); } } catch (e) {} })();
/* v3.14.93 HUBFREQ: 「입력」·「관리」 목록 맨 위에 자주 찾는 항목(이 기기에만 기억) — 되돌리기: 아래 한 줄 삭제 */
(function () { try { if (!document.getElementById('ds-datefmt-js') && !/^\/asset(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) { var df = document.createElement('script'); df.id = 'ds-datefmt-js'; df.src = '/datasmith-datefmt.js?v=dc6bebbab7'; df.defer = true; document.head.appendChild(df); } } catch (e) {} })();   /* 날짜 칸 글자를 2026.11.13 으로 맞춤(v3.16.9) */
(function () { try { if (!document.getElementById('ds-new-js')) { var nw = document.createElement('script'); nw.id = 'ds-new-js'; nw.src = '/datasmith-new.js?v=0a09d260fc'; nw.defer = true; document.head.appendChild(nw); } } catch (e) {} })();   /* 새 기능 「New」 표시(7일 뒤 자동으로 사라짐) */
(function () { try { if (!document.getElementById('ds-hubfreq-js')) { var hf = document.createElement('script'); hf.id = 'ds-hubfreq-js'; hf.src = '/datasmith-hubfreq.js?v=98dbb9e725'; hf.defer = true; document.head.appendChild(hf); } } catch (e) {} })();
(function () { try { if (!document.getElementById('ds-sh-js')) { var sh = document.createElement('script'); sh.id = 'ds-sh-js'; sh.src = '/datasmith-shield.js?v=49caf59153'; document.head.appendChild(sh); } } catch (e) {} })();
/* v3.11.0 GUARD: 모든 서비스에서 공격용 코드(스크립트·SQL 공격·시스템 명령·자동화 요청)가 든 글은 저장 전에 막고 사유 안내, 경고 3번이면 자동 이용 제한(SQL 1087) — 되돌리기: 아래 한 줄 삭제 */
(function () { try { if (!/^\/(admin-|policies\/|login)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !window.DS_GUARD && !document.getElementById('ds-gd-js')) { var gd = document.createElement('script'); gd.id = 'ds-gd-js'; gd.src = '/datasmith-guard.js?v=bcbfb38136'; gd.defer = true; document.head.appendChild(gd); } } catch (e) {} })();
/* v3.10.0 HELP: 긴 설명은 첫 문장 + 「자세히」(같은 창 안에서 펼침), ①②③ 순서는 단계 그림, A→B→C 는 흐름도 (OPERATING_RULES 16) — 되돌리기: 아래 한 줄 삭제 */
(function () { try { if (/^\/(datasmith-(asset|pet|cv|workout|business|envelope)(\/|$)|account\.html|welcome\.html|support\.html|index\.html$|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-hp-js')) { var hp = document.createElement('script'); hp.id = 'ds-hp-js'; hp.src = '/datasmith-help.js?v=b34b965191'; hp.defer = true; document.head.appendChild(hp); } } catch (e) {} })();
/* v3.12.3 TOPNOTE: 맨 위 안내 띠(베타 안내·ADMIN CONSOLE 줄)에 상단 메뉴바가 가려지지 않게, 띠 아래 끝 위치(--ds-note-vis)를 재서 고정 상단 바가 그 밑에 놓이게 함 — 되돌리기: 아래 한 블록 삭제 */
(function () { try {
  var raf = 0;
  function calc() { raf = 0; var b = 0; var els = document.querySelectorAll('.ds-beta-note,#ds-adminlink'); for (var i = 0; i < els.length; i++) { var r = els[i].getBoundingClientRect(); if (r.height > 0 && r.bottom > b) b = r.bottom; } document.documentElement.style.setProperty('--ds-note-vis', Math.max(0, Math.round(b)) + 'px'); }
  function sched() { if (!raf) raf = requestAnimationFrame(calc); }
  window.addEventListener('scroll', sched, { passive: true }); window.addEventListener('resize', sched);
  function start() { try { new MutationObserver(sched).observe(document.body, { childList: true }); } catch (e) {} sched(); setTimeout(sched, 800); setTimeout(sched, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
} catch (e) {} })();
/* v3.12.1 ADMINLINK: 최고관리자에게만 맨 위 왼쪽에 「ADMIN CONSOLE」 바로가기 — 되돌리기: 아래 한 줄 삭제 */
(function () { try { if (!/^\/(admin-|login|signup|policies\/|reset|auth|dormant)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-al-js')) { var al = document.createElement('script'); al.id = 'ds-al-js'; al.src = '/datasmith-adminlink.js?v=e65d209c9b'; al.defer = true; document.head.appendChild(al); } } catch (e) {} })();
/* v3.9.1 RESTRICT: 부정 이용 감시로 제한된 계정은 관리자가 풀기 전까지 화면 이용 불가(SQL 1086 이 있을 때만 동작) — 되돌리기: 아래 한 줄 삭제 */
(function () { try { if (!/^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-rs-js')) { var rs = document.createElement('script'); rs.id = 'ds-rs-js'; rs.src = '/datasmith-restrict.js?v=f383970184'; rs.defer = true; document.head.appendChild(rs); } } catch (e) {} })();
/* v3.9.0 TRIAL-END: 7일 무료 체험 종료 → 설문 → 플랜 추천 → 이용 코드 자동 발급(SQL 1085 가 있을 때만 동작) — 되돌리기: 아래 한 줄 삭제 */
(function () { return; /* 닫음(2026-11-19 대표 결정: 플랜 · 7일 체험 · 이용 코드 종료 — 체험 종료 안내를 띄우지 않음) */ try { if (!/^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-te-js')) { var te = document.createElement('script'); te.id = 'ds-te-js'; te.src = '/datasmith-trial-end.js?v=2e128e5541'; te.defer = true; document.head.appendChild(te); } } catch (e) {} })();
/* v2.82.0 FEEDBACK: 서비스 평가 카드(SQL 1037 이 있을 때만 동작) — 되돌리기: 이 줄 삭제 */
(function () { try { if (/^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-fb-js')) { var fb = document.createElement('script'); fb.id = 'ds-fb-js'; fb.src = '/datasmith-feedback.js?v=c292d6c575'; fb.defer = true; document.head.appendChild(fb); } } catch (e) {} })();
(function () { try { if (!window.DS_RATELIMIT && !document.getElementById('ds-rl-js')) { var rl = document.createElement('script'); rl.id = 'ds-rl-js'; rl.src = '/datasmith-ratelimit.js?v=054122c7f2'; document.head.appendChild(rl); } } catch (e) {} })();
(function () { try { if (!window.DS_SAVEGUARD && !document.getElementById('ds-sg-js')) { var sg = document.createElement('script'); sg.id = 'ds-sg-js'; sg.src = '/datasmith-saveguard.js?v=4459a72935'; document.head.appendChild(sg); } } catch (e) {} })();
(function () { try { if (!window.DS_LEGAL_LINKS && !document.getElementById('ds-links-js')) { var lk = document.createElement('script'); lk.id = 'ds-links-js'; lk.src = '/datasmith-links.js?v=927a4d0321'; document.head.appendChild(lk); } } catch (e) {} })();
(function () { try { if (!window.DS_LANG_READY && !document.getElementById('ds-lang-js')) { var lg = document.createElement('script'); lg.id = 'ds-lang-js'; lg.src = '/datasmith-lang.js?v=2385a1635e'; document.head.appendChild(lg); } } catch (e) {} })();   /* KR / EN 전환 (2026-11-16) */
(function () { try { if (!window.DS_THEME && !document.getElementById('ds-theme-js')) { var th = document.createElement('script'); th.id = 'ds-theme-js'; th.src = '/datasmith-theme.js?v=6d2d8e60c3'; document.head.appendChild(th); } } catch (e) {} })();
(function () { try { return;   /* 2026-11-19 대표 지시: 튜토리얼을 없앰 — 서비스 안내(service-tour.js)를 불러오지 않습니다 */
  if (document.getElementById('ds-st-js') || window.DS_SVCTOUR) return; var t = document.createElement('script'); t.id = 'ds-st-js'; t.src = '/service-tour.js?v=61235566a0'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
/* 예전 참여 유도(datasmith-engage.js — 첫 5분 안내 · 목표 칩 · 칭호 · 크레딧 알림)는 걷어냄(2026-11-20 대표 지적: 첫 등록 · 프로필 위에 「오늘의 돌봄 한 줄로 시작합니다」가 겹침. 처음 안내는 datasmith-guide.js 가 맡음). 다시 쓰려면 아래 return 한 줄만 지웁니다. */
(function () { return; try { if (document.getElementById('ds-eng-js') || window.DS_ENGAGE) return; var t = document.createElement('script'); t.id = 'ds-eng-js'; t.src = '/datasmith-engage.js?v=881babde34'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (document.getElementById('ds-intro-js')) return; var s = document.createElement('script'); s.id = 'ds-intro-js'; s.src = '/service-intro.js?v=0d6a14a25a'; s.defer = true; document.head.appendChild(s); } catch (e) {} })();
function __dsMountSvc() {
  var path = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  if (path.indexOf('/pet') !== 0 && path.indexOf('/cv') !== 0) return;
  if (!document.getElementById('ds-svc-style')) {
    var st = document.createElement('style'); st.id = 'ds-svc-style';
    st.textContent = [
      '#ds-svc{flex:0 0 auto;margin:0 0 14px;padding:0 0 12px;border-bottom:1px solid rgba(15,23,42,.12)}',
      '#ds-svc .t{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#98A1B0;padding:0 6px 6px}',
      '#ds-svc a,#ds-svc button{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;min-height:48px;padding:0 10px;border:0;border-radius:8px;background:none;font:inherit;font-size:13.5px;color:#334155;text-align:left;text-decoration:none;cursor:pointer;transition:background .2s,color .2s}',
      '#ds-svc a:hover,#ds-svc button:hover{background:rgba(15,23,42,.05)}',
      '#ds-svc .on{background:rgba(15,23,42,.07);color:#0f172a;font-weight:700}',
      '#ds-svc i{width:8px;height:8px;border-radius:50%;flex:0 0 8px}',
      '#ds-svc .g{display:flex;align-items:baseline;gap:6px;font-size:11px;font-weight:700;letter-spacing:.04em;color:#475569;padding:10px 10px 4px}','#ds-svc .g em{font-style:normal;font-weight:500;letter-spacing:0;color:#98A1B0}',
      '#ds-svc small{display:none;font-size:11px;font-weight:400;color:#69737F;margin-top:1px}'
    ].join('');
    document.head.appendChild(st);
  }
  var targets = document.querySelectorAll('.rail, .admin .side');
  for (var i = 0; i < targets.length; i++) {
    var t = targets[i];
    if (t.querySelector(':scope > #ds-svc')) continue;
    var cur = path.indexOf('/pet') === 0 ? 'pet' : 'cv';
    var one = function (x) {
      var on = x.key === cur;
      var inner = '<i style="background:' + x.light + '"></i><span>' + x.name + '<small>' + x.desc + '</small></span>';
      return on ? '<button type="button" class="on" aria-current="page" data-ds-close="1">' + inner + '</button>'
                : '<a href="' + x.url + '">' + inner + '</a>';
    };
    var h = '<div class="t">Services</div>' + window.DS_SERVICES.filter(function (x) { return x.key === 'home'; }).map(one).join('')
      + window.DS_GROUPS().map(function (g) { return (g.cat ? '<div class="g">' + g.cat.name + '</div>' : '') + g.items.map(one).join(''); }).join('');
    var box = document.createElement('div'); box.id = 'ds-svc'; box.innerHTML = h;
    box.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-ds-close]')) document.dispatchEvent(new CustomEvent('datasmith:drawer-toggle'));
    });
    t.insertBefore(box, t.firstChild);
  }
}
/* 가록 공통 레이아웃 레이어 (v2.14.0)
   · v2.13.0: 알림 벨 클릭 시 통합 알림 팝오버(모든 서비스 공용, my_notifications 단일 소스) —
     항목 클릭 시 읽음 처리 후 해당 서비스로 이동. 모바일 터치 영역 확대.
   · v2.7.0: 모바일(767px 이하)에서 공통 상단 바를 compact 하게 — 높이 40px, 여백·간격 축소.
     로그인 환영 알림의 「이용 중인 서비스」 개수를 my_service_access(실제 접근 권한) 기준으로 계산해
     만료·회수된 권한은 개수에서 제외하고, 조회 전에는 잘못된 문구를 보여주지 않습니다.
   · v2.5.0: 공통 상단 바가 화면 전체 폭을 차지하도록 body 왼쪽 여백(--ds-body-pad)을 상쇄해 full-bleed 로 렌더하고,
     좌측 메뉴 드로어가 있는 서비스(window.DS_NAV_DRAWER=1)에는 모바일용 햄버거(#cb-menu)를 제공하며,
     알림 배지에 서비스 자체 알림 수 병합(window.__dsCbBadgeOverride)을 지원합니다.
   · 이 파일이 모든 페이지(계정·관리·로그인·정책·Asset·Pet·CV·향후 신규 포함)에
     공통 상단 바(#ds-cbar)를 자동 주입합니다. 가록 홈만 자체 #os-bar 가 공통 바 역할을 하며
     이중 주입하지 않습니다(window.__DS_NAV_NOBAR=1). 규격은 파일 말단 공통 상단 바 섹션 참고.
   · 이 파일이 모든 페이지에서 수행하는 공통 역할:
     1) 단일 폰트(Pretendard)·디자인 토큰 주입  2) 입문 등급 상시 안내 배너
     3) 로그인 직후 플랜 환영 알림  4) Asset 사이드바의 「가록으로 돌아가기」 유지
   · 기존 인증 시스템·로그아웃 로직은 변경하지 않습니다. */
(function () {
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co';
  var SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var FONT = "'Pretendard Variable',Pretendard,'Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif";

  /* 공통 디자인 토큰 — 폰트 통일 (테마 색상은 각 서비스가 자체 유지) */
  if (!document.getElementById('ds-tokens')) {
    var css = document.createElement('style');
    css.id = 'ds-tokens';
    css.textContent = [
      "@import url('/fonts/pretendard/pretendardvariable-dynamic-subset.min.css?v=61bd5f2d94');",
      "html{--ds-nav-font:" + FONT + ";--ds-gnav-h:0px}",
      "html,body,button,input,select,textarea{font-family:" + FONT + " !important}"
    ].join('\n');
    document.head.appendChild(css);
  }

  /* v2.3.0: 사이드바 「가록으로 돌아가기」 주입을 제거했습니다 — 가록 이동은 공통 상단 바의 로고가 담당합니다.
     Asset(Next.js)는 하이드레이션 때 body 를 다시 그리며 주입 노드를 지울 수 있어,
     공통 상단 바·배너가 사라지면 즉시 복원하는 감시를 돌립니다(구조적 복원 — z-index 회피책이 아님). */
  function ensureCommon() {
    try { __dsMountSvc(); } catch (e) {}
    if (window.__DS_NAV_NOBAR) return;
    if (document.body && !document.getElementById('ds-cbar') && typeof __dsMountCbar === 'function') __dsMountCbar();
    if (bnWanted && !document.getElementById('ds-freebn')) ensureBn();
  }
  var t0 = Date.now();
  (function chk() {
    ensureCommon();
    if (Date.now() - t0 < 30000) setTimeout(chk, 300);
  })();
  if (typeof MutationObserver !== 'undefined' && document.documentElement) {
    new MutationObserver(function () { ensureCommon(); })
      .observe(document.documentElement, { childList: true, subtree: true });
  }

  /* ===== 입문 등급 상시 안내 배너 (로그인 중 계속 표시 · 실제 플랜 데이터 기준) ===== */
  var bn = null, bnWanted = false, lastBnKey = undefined, bnRetry = 0;
  /* 모바일에서 배너가 화면을 많이 가려서: 그날 처음 열 때만 펼치고, 이후에는 작은 「입문」 칩으로 접어 둠(누르면 펼침 · 배너의 「접기」로 다시 접음) */
  var bnCollapsed, bnChip = null;
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function decideBn() {
    if (bnCollapsed !== undefined) return;
    var first = true;
    try { first = localStorage.getItem('ds.freebn.d') !== todayKey() && window.DS_NUDGE.take('plan'); if (first) localStorage.setItem('ds.freebn.d', todayKey()); } catch (e) {}
    bnCollapsed = !first;
  }
  /* 접힌 상태: 따로 떠 있는 칩 대신, 상단 바에 원래 있던 「입문」 등급 표시를 눌러 다시 펼침(바에 표시가 없는 서비스 화면에는 같은 모양의 작은 표시를 바 안에 넣음) */
  function expandFromBadge(e) {
    var t = e.target.closest && e.target.closest('.ds-fb-fold,#ds-cb-tier'); if (!t) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); bnCollapsed = false; ensureBn();
  }
  var foldBound = false;
  function attachFold() {
    if (!foldBound) { foldBound = true; document.addEventListener('click', expandFromBadge); document.addEventListener('keydown', expandFromBadge); }
    var t = document.getElementById('os-tierbadge');
    if (t) {
      if (!t.classList.contains('ds-fb-fold')) { t.classList.add('ds-fb-fold'); t.setAttribute('role', 'button'); t.tabIndex = 0; t.setAttribute('aria-label', '입문 플랜 안내 펼치기'); }
      return true;
    }
    var bar = document.getElementById('ds-cbar');
    if (bar) {
      if (!document.getElementById('ds-cb-tier')) {
        var b = document.createElement('button'); b.type = 'button'; b.id = 'ds-cb-tier'; b.setAttribute('aria-label', '입문 플랜 안내 펼치기'); b.textContent = '입문';
        var bell = document.getElementById('cb-bell'); if (bell) bar.insertBefore(b, bell); else bar.appendChild(b);
      }
      return true;
    }
    return false;
  }
  function detachFold() {
    var t = document.getElementById('os-tierbadge');
    if (t && t.classList.contains('ds-fb-fold')) { t.classList.remove('ds-fb-fold'); t.removeAttribute('role'); t.removeAttribute('tabindex'); t.removeAttribute('aria-label'); }
    var b = document.getElementById('ds-cb-tier'); if (b && b.parentNode) b.parentNode.removeChild(b);
  }
  function ensureBn() {
    /* 닫음(2026-11-19 대표 지시: 화면 위쪽을 가계부와 같은 모양으로): 플랜 안내 띠와 「입문」 표시를 보이지 않습니다. 플랜은 내 계정에서 봅니다. 다시 열 때 아래 한 줄만 지움 */
    if (!window.DS_PLAN_BANNER) { hideBn(); return; }
    decideBn();
    bnWanted = true;
    if (bnCollapsed) {
      if (bn && bn.parentNode) bn.parentNode.removeChild(bn);
      document.body.classList.remove('ds-has-banner');
      document.documentElement.style.setProperty('--ds-banner-h', '0px');
      if (attachFold()) { if (bnChip && bnChip.parentNode) bnChip.parentNode.removeChild(bnChip); return; }
      if (!bnChip) {   // 상단 바가 없는 화면(예: 내 계정)에서만 쓰는 대체 표시
        bnChip = document.createElement('button');
        bnChip.id = 'ds-freebn-chip'; bnChip.type = 'button';
        bnChip.setAttribute('aria-label', '입문 플랜 안내 펼치기');
        bnChip.innerHTML = '입문<span aria-hidden="true"> ▾</span>';
        bnChip.addEventListener('click', function () { bnCollapsed = false; if (bnChip && bnChip.parentNode) bnChip.parentNode.removeChild(bnChip); ensureBn(); });
      }
      if (!bnChip.parentNode) document.body.appendChild(bnChip);
      layoutBn();
      return;
    }
    detachFold();
    if (bnChip && bnChip.parentNode) bnChip.parentNode.removeChild(bnChip);
    if (!bn) {
      bn = document.createElement('div');
      bn.id = 'ds-freebn';
      bn.innerHTML = '<span class="fb-badge">입문</span>'
        + '<div class="fb-txt"><b>지금 입문 플랜을 쓰고 있습니다.</b>'
        + '<span class="fb-sub">일부 서비스와 기능은 쓸 수 없습니다. 모든 기능을 쓰려면 플랜을 업그레이드해 보시길 바랍니다.</span></div>'
        + '<a class="fb-btn" href="/account.html#plans">플랜 업그레이드</a>'
        + '<button type="button" class="fb-x" aria-label="안내 접기">접기 ▴</button>';
      bn.querySelector('.fb-x').addEventListener('click', function () { bnCollapsed = true; ensureBn(); });
    }
    if (!bn.parentNode) document.body.appendChild(bn);
    document.body.classList.add('ds-has-banner');
    layoutBn();
    setTimeout(layoutBn, 800); setTimeout(layoutBn, 2000);   // 웹폰트 적용 후 높이 재측정
  }
  function layoutBn() {
    if (bn && bn.parentNode) {
      document.documentElement.style.setProperty('--ds-banner-h', bn.offsetHeight + 'px');
    }
    if (bnChip && bnChip.parentNode) {
      var bar = document.getElementById('ds-cbar') || document.getElementById('os-bar');
      document.documentElement.style.setProperty('--ds-chip-top', (bar ? bar.getBoundingClientRect().bottom : 44) + 'px');
    }
  }
  function hideBn() {
    bnWanted = false;
    if (bn && bn.parentNode) bn.parentNode.removeChild(bn);
    if (bnChip && bnChip.parentNode) bnChip.parentNode.removeChild(bnChip);
    detachFold();
    document.body.classList.remove('ds-has-banner');
    document.documentElement.style.setProperty('--ds-banner-h', '0px');
  }
  function evalBanner(session) {
    var st = session && session.user ? 'u' : 'out';
    if (st === 'out') { hideBn(); return; }
    if (st === lastBnKey) return;
    lastBnKey = st;
    if (!sb) return;
    Promise.all([sb.rpc('my_membership'), sb.rpc('my_entitlements')]).then(function (rs) {
      /* 다른 앱에 다녀온 직후엔 로그인 토큰 갱신 전이라 조회가 오류로 돌아올 수 있음 —
         오류를 「입문」으로 오해해 배너를 띄우지 않고, 현재 화면을 유지한 채 잠시 뒤 다시 확인합니다 */
      if (!rs[0] || rs[0].error) { if (++bnRetry <= 3) { lastBnKey = undefined; setTimeout(function () { evalBanner(curSess); }, 2500); } return; }
      bnRetry = 0;
      var m = rs[0].data;
      var paid = !!(m && m.tier && m.tier !== 'free' && (m.status === 'active' || m.status === 'grandfathered'));
      if (paid) { hideBn(); return; }
      /* Business 패밀리(메일 초대로 시작, 일반 플랜 없음)에게는 입문 안내 띠를 띄우지 않습니다 */
      if (!m || !m.tier) {
        Promise.resolve(sb.rpc('biz_family_state')).then(function (f) { if (f && !f.error && f.data && f.data.member) hideBn(); else ensureBn(); }).catch(function () { ensureBn(); });
        return;
      }
      ensureBn();
    }).catch(function () { /* 판정 실패 시 기존 화면 유지 */ });
  }
  (function () {
    var css = document.createElement('style');
    css.textContent = [
      "#ds-freebn{position:fixed;left:0;right:0;width:100%;top:0;z-index:84;box-sizing:border-box;background:#0A0A0B;color:#F4F3EF;border-bottom:1px solid rgba(227,201,143,.45);font-family:" + FONT + ";display:flex;align-items:center;gap:14px;padding:9px 18px;flex-wrap:wrap}",
      "html[data-ds-themed=\"1\"][data-ds-theme=\"light\"] #ds-freebn{background:#FFFFFF;color:#1A1A1D;border-bottom-color:rgba(10,10,11,.14)}",
      "html[data-ds-themed=\"1\"][data-ds-theme=\"light\"] #ds-freebn .fb-txt,html[data-ds-themed=\"1\"][data-ds-theme=\"light\"] #ds-freebn .fb-txt b{color:#1A1A1D}",
      "html[data-ds-themed=\"1\"][data-ds-theme=\"light\"] #ds-freebn .fb-sub{color:#6B6B6E}",
      "html[data-ds-themed=\"1\"][data-ds-theme=\"light\"] #ds-freebn .fb-badge,html[data-ds-themed=\"1\"][data-ds-theme=\"light\"] #ds-freebn .fb-btn{background:#8A5F10;border-color:#8A5F10;color:#fff}",
      "body.ds-has-banner{padding-top:var(--ds-banner-h,0px)!important}",
      "#ds-freebn .fb-badge{flex:0 0 auto;background:#E3C98F;color:#0A0A0B;font-size:10px;font-weight:700;letter-spacing:.18em;padding:4px 10px;white-space:nowrap}",
      "#ds-freebn .fb-txt{flex:1 1 auto;min-width:0;font-size:12px;line-height:1.65;color:rgba(244,243,239,.92);word-break:keep-all}",
      "#ds-freebn .fb-txt b{font-weight:600;color:#F4F3EF}",
      "#ds-freebn .fb-sub{display:block;font-size:11px;color:rgba(244,243,239,.68);line-height:1.6}",
      "#ds-freebn .fb-btn{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;font:inherit;font-size:11.5px;font-weight:600;letter-spacing:.06em;min-height:36px;padding:8px 18px;background:#E3C98F;color:#0A0A0B;border:1px solid #E3C98F;cursor:pointer;text-decoration:none;white-space:nowrap;transition:background .2s,color .2s}",
      "#ds-freebn .fb-btn:hover{background:transparent;color:#E3C98F}",
      "#os-tierbadge.ds-fb-fold{cursor:pointer}#os-tierbadge.ds-fb-fold:after{content:' ▾';font-size:9px}",
      "#ds-cb-tier{position:relative;flex:0 0 auto;font:600 11px/1 " + FONT + ";letter-spacing:.08em;padding:5px 9px;background:none;border:1px solid #E3C98F;color:#E3C98F;cursor:pointer;white-space:nowrap}#ds-cb-tier::after{content:\"\";position:absolute;inset:-11px -4px}#ds-cb-tier:after{content:' ▾';font-size:9px}",
      "html[data-ds-themed=\"1\"][data-ds-theme=\"light\"] #ds-cb-tier{color:#8A5F10;border-color:#8A5F10}",
      "#ds-freebn .fb-x{flex:0 0 auto;font:inherit;font-size:11px;min-height:36px;min-width:44px;padding:0 8px;background:none;border:0;color:inherit;opacity:.7;cursor:pointer;white-space:nowrap}",
      "#ds-freebn-chip{position:fixed;right:10px;top:calc(var(--ds-chip-top,44px) + 6px);z-index:84;min-height:30px;padding:0 12px;border-radius:15px;border:1px solid rgba(227,201,143,.6);background:rgba(10,10,11,.88);color:#E3C98F;font:700 10.5px/1 " + FONT + ";letter-spacing:.14em;cursor:pointer}",
      "html[data-ds-themed=\"1\"][data-ds-theme=\"light\"] #ds-freebn-chip{background:rgba(255,255,255,.92);color:#8A5F10;border-color:rgba(138,95,16,.5)}",
      "@media (max-width:560px){#ds-freebn .fb-x{align-self:flex-end;min-height:32px}}",
      "@media (max-width:560px){#ds-freebn{flex-direction:column;align-items:stretch;gap:8px;padding:10px 14px calc(10px + env(safe-area-inset-bottom))}#ds-freebn .fb-btn{width:100%;min-height:42px}}"
    ].join('\n');
    document.head.appendChild(css);
  })();

  /* ===== 세션 동기화 — 배너 판정 및 로그인 직후 환영 알림 ===== */
  var sb = null, last = undefined, curSess = null;
  function start() {
    try { sb = window.supabase.createClient(SB_URL, SB_KEY); } catch (e) { return; }
    sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); welcome(); }).catch(function () {});
    try { sb.auth.onAuthStateChange(function (_e, session) { sync(session); }); } catch (e) {}
    setInterval(function () {                       // 서비스 내부 로그아웃 반영 (최대 8초 내)
      sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); }).catch(function () {});
    }, 8000);
    setInterval(function () {                       // 플랜 상태 재확인 — 관리자 변경 반영 (45초)
      lastBnKey = undefined; evalBanner(curSess);
    }, 45000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); }).catch(function () {});
        lastBnKey = undefined; evalBanner(curSess);
      }
    });
  }
  /* ===== 2단계 인증을 켠 계정: 로그인할 때마다 코드를 입력해야 화면을 쓸 수 있습니다 (2026-11-13 대표 지시) =====
     · 인증 앱을 등록한 계정인데 이번 로그인이 아직 코드 입력 전(aal1)이면, 화면을 가리고 6자리 코드를 받습니다. 맞으면 새로 고쳐 이어서 씁니다.
     · 닫기는 없고 「로그아웃」만 있습니다. 등록하지 않은 계정에는 아무것도 뜨지 않습니다. 최고관리자 기능은 서버에서도 따로 막고 있습니다. */
  var mfaSeen = '', mfaOpen = false;
  function mfaGate(session) {
    try {
      if (!session || !session.user || !sb || !sb.auth || !sb.auth.mfa || mfaOpen) return;
      if (/^\/login(\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
      var who = session.user.id + '|' + String(session.access_token || '').slice(-12);
      if (mfaSeen === who) return; mfaSeen = who;
      sb.auth.mfa.getAuthenticatorAssuranceLevel().then(function (r) {
        var d = r && r.data; if (!d || d.currentLevel === 'aal2' || d.nextLevel !== 'aal2') return;
        mfaOpen = true;
        var ov = document.createElement('div'); ov.id = 'ds-mfa-gate'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '2단계 인증');
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:#F4F3EF;color:#1A1A1D;display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit';
        ov.innerHTML = '<div style="width:100%;max-width:380px;border:1px solid rgba(10,10,11,.12);border-radius:18px;padding:26px 22px;background:#fff;box-shadow:0 18px 40px -22px rgba(10,10,11,.35)">'
          + '<h2 style="margin:0 0 6px;font-size:17px;font-weight:700">2단계 인증</h2>'
          + '<p style="margin:0 0 14px;font-size:13px;line-height:1.7;color:#6B6B6E">이 계정은 2단계 인증이 켜져 있습니다. 인증 앱에 표시된 6자리 숫자를 입력해 주시길 바랍니다.</p>'
          + '<input id="ds-mfa-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="인증 코드 6자리" style="width:100%;box-sizing:border-box;font:inherit;font-size:22px;letter-spacing:.4em;text-align:center;padding:12px;border-radius:12px;background:#fff;color:#1A1A1D;border:1.5px solid rgba(10,10,11,.18)">'
          + '<p id="ds-mfa-msg" role="alert" style="min-height:1.5em;margin:10px 0 0;font-size:12.5px;color:#B3261E"></p>'
          + '<div style="display:flex;gap:8px;margin-top:10px"><button type="button" id="ds-mfa-out" style="flex:1;font:inherit;font-size:13px;font-weight:600;min-height:46px;border-radius:12px;border:1.5px solid rgba(10,10,11,.18);background:#fff;color:#1A1A1D;cursor:pointer">로그아웃</button>'
          + '<button type="button" id="ds-mfa-ok" style="flex:1;font:inherit;font-size:13px;font-weight:700;min-height:46px;border-radius:12px;border:0;background:#1A1A1D;color:#fff;cursor:pointer">확인</button></div></div>';
        (document.body || document.documentElement).appendChild(ov);
        var inp = ov.querySelector('#ds-mfa-code'), msg = ov.querySelector('#ds-mfa-msg'), busy = false;
        try { inp.focus(); } catch (e) {}
        function go() {
          var c = String(inp.value || '').replace(/\D/g, ''); if (busy) return;
          if (c.length !== 6) { msg.textContent = '6자리 숫자를 입력해 주시길 바랍니다.'; return; }
          busy = true; msg.style.color = '#6B6B6E'; msg.textContent = '확인하는 중입니다';
          sb.auth.mfa.listFactors().then(function (f) {
            var l = ((f && f.data && f.data.totp) || []).filter(function (x) { return x.status === 'verified'; });
            if (!l.length) throw new Error('nofactor');
            return sb.auth.mfa.challenge({ factorId: l[0].id }).then(function (ch) {
              if (ch.error) throw ch.error;
              return sb.auth.mfa.verify({ factorId: l[0].id, challengeId: ch.data.id, code: c });
            });
          }).then(function (v) {
            if (v && v.error) throw v.error;
            msg.style.color = '#1F6B45'; msg.textContent = '확인했습니다'; setTimeout(function () { location.reload(); }, 300);
          }).catch(function (e) {
            busy = false; msg.style.color = '#B3261E'; inp.value = ''; try { inp.focus(); } catch (e2) {}
            msg.textContent = e && e.message === 'nofactor' ? '등록된 인증 앱을 찾지 못했습니다. 로그아웃한 뒤 다시 로그인해 주시길 바랍니다.' : '코드가 맞지 않습니다. 다시 입력해 주시길 바랍니다.';
          });
        }
        ov.querySelector('#ds-mfa-ok').onclick = go;
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
        ov.querySelector('#ds-mfa-out').onclick = function () { sb.auth.signOut().catch(function () {}).then(function () { location.replace('/login.html'); }); };
      }).catch(function () {});
    } catch (e) {}
  }
  function sync(session) {
    mfaGate(session);
    var st = session && session.user ? { email: session.user.email || '' } : null;
    var key = st ? (st.email || 'in') : 'out';
    curSess = session || null;
    if (key === last) return;
    last = key;
    lastBnKey = undefined; evalBanner(session);
  }
  document.addEventListener('datasmith:signedout', function () { last = undefined; lastBnKey = undefined; evalBanner(null); });

  if (window.supabase && window.supabase.createClient) start();
  else {
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js';
    s.onload = start;
    /* Asset 은 보안 설정(CSP)상 바깥 주소의 스크립트를 못 불러옵니다 → 같은 주소에 둔 같은 버전(2.119.0)으로 대신 부릅니다. 이게 없으면 권한 확인이 끝나지 않아 화면이 계속 가려집니다. */
    s.onerror = function () { var l = document.createElement('script'); l.src = '/vendor/supabase-js-2.119.0.js'; l.onload = start; document.head.appendChild(l); };
    document.head.appendChild(s);
  }

  /* ===== 로그인 직후 플랜 상태 알림 (실제 DB 기준 · 5초 후 자동 소멸) ===== */
  var TIER_KO = { free:'입문', plus:'견습', premium:'숙련', elite:'달인', master:'명장', business:'Business', super:'장인' };
  var TIER_COL = { super:'#F2D98A', master:'#F2D98A', elite:'#E3C98F', premium:'#C9B8E8', plus:'#8FBFE3', free:'#8E8D8A', business:'#E8B04B' };
  var SVC_KO = { asset:'가계부', pet:'다이어리', cv:'이력서', workout:'스포츠', business:'매출·손익 (Business)', envelope:'경조사 (Envelope)' };
  function showToast(html, ms) {
    try {
      var prev = document.getElementById('ds-navtoast');
      if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
      var t = document.createElement('div');
      t.id = 'ds-navtoast';
      t.setAttribute('style', 'position:fixed;top:calc(var(--ds-banner-h,0px) + var(--ds-cbar-h,44px) + env(safe-area-inset-top,0px) + 12px);left:50%;transform:translateX(-50%) translateY(-8px);z-index:1000;width:max-content;max-width:min(400px,calc(100vw - 32px));background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border:1px solid var(--u-hair2,rgba(31,27,22,.18));border-radius:999px;padding:11px 20px 11px 14px;font-family:' + FONT + ';font-size:13.5px;line-height:1.55;box-shadow:0 10px 28px rgba(31,27,22,.14);opacity:0;transition:opacity .3s ease,transform .3s ease;pointer-events:none;display:flex;align-items:center;gap:12px;text-align:left;white-space:normal;word-break:keep-all');
      t.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--u-acc,#A8432F)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/></svg><div>' + html + '</div>';
      document.body.appendChild(t);
      requestAnimationFrame(function () { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
      setTimeout(function () { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(-8px)'; }, ms - 400);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, ms);
    } catch (e) {}
  }
  function welcome() {
    var flag = null;
    try { flag = sessionStorage.getItem('datasmith.welcome'); sessionStorage.removeItem('datasmith.welcome'); } catch (e) {}
    if (flag !== '1' || !sb) return;
    function basic() { showToast('<b style="font-weight:600">로그인했습니다</b>', 4000); }
    /* 플랜 · 체험은 2026-11-19 에 끝났습니다 — 로그인 안내는 「로그인했습니다」 한 줄만(2026-11-20 대표 지적: 「입문 플랜 이용 중」이 뜸) */
    basic(); return;
    try {
      // v2.7.0: 개수는 my_service_access(실제 접근 권한) 기준 — 만료·회수된 권한은 allowed=false 라서 제외됩니다.
      Promise.all([sb.rpc('my_membership'), sb.rpc('my_service_access'), sb.rpc('my_entitlements')]).then(function (rs) {
        var m = (rs[0] && rs[0].data) || null;
        var acc = Array.isArray(rs[1] && rs[1].data) ? rs[1].data : [];
        var es = Array.isArray(rs[2] && rs[2].data) ? rs[2].data : [];
        /* 조회 실패·지연(로그인 직후 일시적 빈 응답)은 「플랜 없음」으로 단정하지 않고 기본 알림만 표시 */
        if ((rs[0] && rs[0].error) || (rs[1] && rs[1].error)) { basic(); return; }
        if (!m || !m.tier) {
          Promise.resolve(sb.rpc('biz_family_state')).then(function (f) {
            var fam = !!(f && !f.error && f.data && f.data.member);
            showToast('<b style="font-weight:600">로그인했습니다</b><br><span style="color:var(--u-mid,#6B6359);font-size:12px">' + (fam ? 'Business Family · 초대받은 사업장 이용' : '현재 이용 중인 플랜이 없습니다') + '</span>', 4500);
          }).catch(basic);
          return;
        }
        var col = TIER_COL[m.tier] || '#F4F3EF';
        // v2.34.35: 한 줄 + 보조 한 줄로 간결하게. 서비스 이름 나열·'기존 이용자' 같은 부연은 생략합니다.
        var stTxt = m.status === 'revoked' ? ' · 권한 회수됨' : m.status === 'canceled' ? ' · 해지됨' : '';
        var svc = acc.filter(function (r) { return r && r.allowed === true; });
        var expTxt = '';
        es.forEach(function (en) {
          if (!en || !en.expires_at) return;
          var on = acc.some(function (r) { return r && r.allowed === true && r.service_key === en.service_key; });
          if (on) { var d = Math.ceil((new Date(en.expires_at) - Date.now()) / 864e5); expTxt = '만료까지 약 ' + d + '일'; }
        });
        var sub = [svc.length ? ('이용 중인 서비스 ' + svc.length + '개') : '이용 중인 서비스 없음'];
        if (expTxt) sub.push(expTxt);
        var html = '<span style="display:inline-block;border:1px solid ' + col + ';color:' + col + ';font-size:10px;font-weight:600;letter-spacing:.14em;padding:2px 8px;margin-right:8px;vertical-align:1px">' + (TIER_KO[m.tier] || m.tier) + '</span>'
          + '<b style="font-weight:600">플랜 이용 중' + stTxt + '</b>'
          + '<br><span style="color:rgba(244,243,239,.6);font-size:11.5px">' + sub.join(' · ') + '</span>';
        showToast(html, 5000);
      }).catch(basic);
    } catch (e) { basic(); }
  }
})();


/* ============================================================
   가록 공통 상단 바 (v2.0.0) — OS 전체 페이지 공통 레이아웃 정책
   · 가록 홈(window.__DS_NAV_NOBAR=1)은 자체 #os-bar 가 공통 바 역할을 하므로 이중 주입하지 않습니다.
   · 그 외 모든 페이지(계정 · 관리 · 로그인 · 정책 · Asset · Pet · CV · 향후 신규 포함)에
     sticky 공통 바를 자동 주입합니다 — 페이지가 global-nav.js 만 넣으면 됩니다.
   · 로고=홈 이동 · 현재 위치 표시 · 알림(읽지 않은 수) · 계정 · 로그아웃.
     인증 확인 전에도 바는 즉시 렌더되고, 세션 확인 후 알림 수만 채웁니다(전체가 숨어지지 않음).
   · 현재 위치는 window.DS_NAV.setLoc('표시명') 으로 페이지가 직접 갱신할 수도 있습니다.
   ============================================================ */
/* 화면 전환 연출(v3.13.2 시안): 지금 있던 곳의 로고가 작아지며 사라지고(줌아웃), 가려는 곳의 로고가 커지며 나타나요(줌인).
   홈은 「/」, 서비스는 그 서비스 로고. 홈 ↔ 서비스, 서비스 ↔ 서비스로 옮길 때만(새로고침·같은 곳 안 이동은 생략), 약 1.7초.
   홈의 「/」는 전환 동안 펜처럼 물결을 씁니다(v3.42.0, 예전 홀로그램 대신). 움직임 줄이기 설정이면 생략.
   2026-11-19 대표 지시로 껐습니다(「들어갈 때 예전 애니메이션 효과 — 다 삭제」): 검은 바탕 · 예전 로고가 지금 화면(밝은 바탕 · 첫소리 로고)과 맞지 않음. 아래 return 한 줄만 지우면 다시 켜집니다. */
(function () { try {
  return;
  var m = /^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.exec(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')), home = /^\/(index\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''));
  if ((!m && !home) || !window.DS_LOGO || !window.DS_LOGO.bare || window.top !== window.self) return;
  var k = m ? m[1] : 'home';
  /* 어디서 왔는지는 직전 주소(referrer)로 판단합니다. 예전엔 탭에 적어 둔 값으로 판단해서, 「뒤로」로 돌아온 뒤에는 연출이 빠지곤 했어요(v3.14.10 수정). */
  function from() {
    try { var r = document.referrer ? new URL(document.referrer) : null; if (!r || r.origin !== location.origin) return '';
      var mm = /^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.exec(r.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')); return mm ? mm[1] : (/^\/(index\.html)?$/.test(r.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) ? 'home' : 'other'); } catch (e) { return ''; }
  }
  var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {}, last = from();
  window.addEventListener('pageshow', function (e) { if (e.persisted) play(''); });      /* 「뒤로」로 되살아난 화면에서도 한 번 보여 줍니다 */
  if (nav.type === 'reload' || last === k || (home && (last === '' || last === 'other'))) return;
  if (last === 'other') last = '';
  play(last);
  function play(last) {
  /* 2026-11-27 대표 「이상한 페이지 말고 우리 애니메이션으로」: 검은 바탕 옛 로고 화면 대신 가록 불러오기 그림(datasmith-loader.js). 그 파일이 없는 화면에서는 아무것도 띄우지 않음. 기록을 불러오는 중(html.ds-boot)이면 그쪽이 이미 보이므로 건드리지 않음. 옛 화면 코드는 아래에 남겨 둠(되돌리기: 이 세 줄 삭제) */
  if (document.documentElement.classList.contains('ds-boot')) return;
  if (window.DS_LOADER) { window.DS_LOADER.show(); window.DS_LOADER.hide(250); }   /* 스켈레톤(2026-11-28) — 화면이 이미 준비돼 있으면 짧게만 */
  return;
  if (document.getElementById('ds-splash')) return;
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);   /* 「동작 줄이기」를 켠 기기: 크게 움직이지 않고 부드럽게 바뀌기만 합니다 */
  function logo(x) { return x === 'home' ? (window.DS_PEN ? window.DS_PEN(64) : '<i class="hs"></i>') : window.DS_LOGO.bare(x, 64); }   /* v3.42.0: 홀로그램 대신 홈 로고의 펜 움직임 */
  var t0 = last ? .55 : 0;      /* 떠나는 로고가 있으면 그만큼 뒤에 도착 로고가 나옵니다 */
  var st = document.createElement('style');
  st.textContent = '#ds-splash{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;background:#0A0A0B;color:#F4F3EF;visibility:visible!important;animation:dsSpOut .4s ease ' + (t0 + .95) + 's forwards}'
    + '#ds-splash>*{grid-area:1/1;line-height:0}'
    + '#ds-splash .hs{display:block;width:32px;height:64px;clip-path:polygon(62% 0,100% 0,38% 100%,0 100%);background:#C3B4F2}#ds-splash .ds-pen.w .pn,#ds-splash .ds-pen.w .ink{animation-duration:1.15s}'
    + '#ds-splash .g{width:170px;height:170px;border-radius:50%;background:radial-gradient(circle,rgba(195,180,242,.32),rgba(195,180,242,.08) 45%,transparent 70%);filter:blur(6px);opacity:0;animation:dsSpGlow ' + (t0 + .9) + 's ease forwards}'
    + '#ds-splash .a{animation:dsSpZoomOut .6s cubic-bezier(.5,0,.8,.5) forwards}'
    + '#ds-splash .b{opacity:0;animation:dsSpZoomIn .75s cubic-bezier(.2,1.15,.3,1) ' + t0 + 's forwards}'
    + '@keyframes dsSpHolo{0%{background-position:0% 50%}100%{background-position:100% 50%}}'
    + '@keyframes dsSpHue{0%{filter:hue-rotate(0deg) saturate(1.8) brightness(1.15)}100%{filter:hue-rotate(360deg) saturate(1.8) brightness(1.15)}}'
    + '@keyframes dsSpZoomOut{0%{opacity:1;transform:scale(1.4)}100%{opacity:0;transform:scale(.2)}}'
    + '@keyframes dsSpZoomIn{0%{opacity:0;transform:scale(.2)}45%{opacity:1}100%{opacity:1;transform:scale(1.4)}}'
    + '@keyframes dsSpGlow{0%{opacity:0;transform:scale(.5)}55%{opacity:1;transform:scale(1.9)}100%{opacity:0;transform:scale(2.4)}}'
    + '@keyframes dsSpOut{to{opacity:0;visibility:hidden}}'
    + (calm ? '#ds-splash .hs,#ds-splash .ds-bare .sl,#ds-splash .g{animation:none}#ds-splash .g{display:none}@keyframes dsSpZoomOut{0%{opacity:1;transform:scale(1.2)}100%{opacity:0;transform:scale(1.1)}}@keyframes dsSpZoomIn{0%{opacity:0;transform:scale(1.1)}100%{opacity:1;transform:scale(1.2)}}' : '');
  document.head.appendChild(st);
  var d = document.createElement('div'); d.id = 'ds-splash'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = '<i class="g"></i>' + (last ? '<span class="a">' + logo(last) + '</span>' : '') + '<span class="b">' + logo(k) + '</span>';
  document.documentElement.appendChild(d);
  if (!calm && window.DS_PEN_PLAY) setTimeout(function () { window.DS_PEN_PLAY(d.querySelector('.b .ds-pen')); }, t0 * 1000 + 250);
  var end = (t0 + .95) * 1000;
  setTimeout(function () { d.style.pointerEvents = 'none'; }, end);
  setTimeout(function () { d.remove(); st.remove(); }, end + 500);
  }
} catch (e) {} })();

function __dsMountCbar() {
  if (window.__DS_NAV_NOBAR) return;
  if (document.getElementById('ds-cbar')) return;
  var FONT = "'Pretendard Variable',Pretendard,'Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif";
  var path = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  var LOCS = [
    ['/pet', 'Pet'], ['/cv', 'CV'], ['/asset', 'Asset'], ['/workout', 'Workout'], ['/envelope', 'Envelope'],
    ['/community', '커뮤니티'], ['/account.html', '내 계정 · 플랜'], ['/admin-codes.html', '이용 코드 관리'], ['/admin-credits.html', 'Credit 관리'],
    ['/admin-members.html', '권한 관리'], ['/login.html', '로그인'], ['/policies/', '정책·약관']
  ];
  var base = '가록';
  for (var i = 0; i < LOCS.length; i++) { if (path.indexOf(LOCS[i][0]) === 0) { base = LOCS[i][1]; break; } }
  var isLogin = path.indexOf('/login.html') === 0;
  /* v2.37.4: 공식 로고 — 서비스 안에서는 해당 서비스 로고(DATASM/TH | 서비스명), 그 외는 가록 대표 로고 */
  /* v2.37.4: 공식 로고 — 서비스 안에서는 해당 서비스 로고(DATASM/TH | 서비스명), 그 외는 가록 대표 로고 */
  var svcKey = 'home';
  for (var __i = 0; __i < window.DS_SERVICES.length; __i++) { var __x = window.DS_SERVICES[__i]; if (__x.key !== 'home' && path.indexOf(__x.prefix) === 0) svcKey = __x.key; }
  function __dsLogo(k, theme, h) { var b = window.DS_LOGO.bare ? window.DS_LOGO.bare(k, 28) : window.DS_LOGO.html(k, theme, h); return /class="ds-slash"/.test(b) && window.DS_PEN ? window.DS_PEN(34) : b; }
  var bar = document.createElement('div');
  bar.id = 'ds-cbar';
  bar.setAttribute('role', 'navigation');
  bar.innerHTML =
    (window.DS_NAV_DRAWER
      ? '<button type="button" class="cb-ic cb-menu" id="cb-menu" aria-label="메뉴 열기"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg></button>'
      : '')
    + '<a class="cb-brand" href="/" aria-label="가록 홈">' + __dsLogo(svcKey, 'on-dark', 14) + '</a>'
    + '<span class="cb-loc" id="cb-loc"></span>'
    + '<span class="cb-sp"></span>'
    + '<span class="cb-lang" role="group" aria-label="Language"><a href="#" data-ds-lang-to="kr" lang="ko"><span>KR</span></a><a href="#" data-ds-lang-to="en" lang="en"><span>EN</span></a></span>'
    + '<span id="cb-theme" data-ds-thbar></span>'
    + (isLogin ? '' : '<a class="cb-ic" href="/?panel=search" id="cb-search" aria-label="통합 검색"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><circle cx="11" cy="11" r="7.5"/><path d="m20.5 20.5-4-4"/></svg></a>')
    + (isLogin || window.DS_EN_OPEN !== true ? '' : '<a class="cb-ic cb-lflip" href="#" data-ds-lang-flip aria-label="언어 바꾸기 · Language"><span class="lf-en">EN</span><span class="lf-kr">KR</span></a>')
    + (isLogin ? '' : '<a class="cb-ic" href="https://www.instagram.com/galog.kr/" target="_blank" rel="noopener" id="cb-insta" aria-label="가록 인스타그램 열기"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none"/></svg></a>')
    + '<a class="cb-ic" href="/?panel=notif" id="cb-bell" aria-label="알림 센터로 이동"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg><span class="cb-unread" id="cb-unread" hidden></span></a>'
    + '<a class="cb-ic" id="cb-acc" href="/account.html" aria-label="내 계정"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></a>'
    + (isLogin ? '' : '<button type="button" class="cb-ic" id="cb-out" aria-label="로그아웃"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg></button>');
  var css = document.createElement('style');
  css.textContent = [
    'html{--ds-cbar-h:44px}',
    '#ds-cbar{position:fixed;top:max(var(--ds-note-vis,0px),0px);left:0;right:0;z-index:999;display:flex;align-items:center;gap:12px;height:calc(var(--ds-cbar-h,44px) + env(safe-area-inset-top));padding:env(safe-area-inset-top) 16px 0 16px;box-sizing:border-box;margin-left:0;width:auto;background:#0A0A0B;border-bottom:1px solid rgba(244,243,239,.14);color:#F4F3EF;font-family:' + FONT + '}',
    'html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar{background:#FFFFFF;border-bottom-color:rgba(10,10,11,.12);color:#1A1A1D}',
    'html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-brand,html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-loc{color:#1A1A1D}',
    'html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-ic{color:rgba(26,26,29,.78)}',
    'html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-ic:hover{color:#000}',
    'html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-unread{background:#8A5F10;color:#fff}',
    'body.ds-has-banner #ds-cbar{top:max(var(--ds-banner-h,0px),var(--ds-note-vis,0px))}',
    '#ds-cbar-sp{height:calc(var(--ds-cbar-h,44px) + env(safe-area-inset-top))}',
    '#ds-cbar .cb-brand{font-weight:700;font-size:12.5px;letter-spacing:.14em;color:#F4F3EF;text-decoration:none;white-space:nowrap}',
    '#ds-cbar .cb-brand b{color:#E3C98F}',
    '#ds-cbar .cb-loc{flex:0 1 auto;min-width:0;font-size:11px;color:rgba(244,243,239,.72);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;word-break:keep-all}',
    '#ds-cbar .cb-sp{flex:1 1 auto}',
    /* KR / EN 전환 (2026-11-16) — 같은 화면의 다른 언어판으로 */
    '#ds-cbar .cb-lang{display:inline-flex;align-items:center;height:24px;border:1px solid currentColor;border-radius:6px;overflow:hidden;opacity:.85;flex:0 0 auto}',
    '#ds-cbar .cb-lang a{display:inline-flex;align-items:center;justify-content:center;min-width:26px;height:100%;padding:0 5px;font-size:10.5px;font-weight:700;letter-spacing:.06em;color:inherit;text-decoration:none}',
    '#ds-cbar .cb-lang a.on{background:currentColor}',
    '#ds-cbar .cb-lang a.on span{color:#0A0A0B}',
    'html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-lang a.on span{color:#fff}',
    '@media (max-width:767px){#ds-cbar .cb-lang a{min-width:30px;height:100%}}',
    '#ds-cbar .cb-ic{position:relative;display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border:none;background:none;color:rgba(244,243,239,.85);cursor:pointer;text-decoration:none}',
    '#ds-cbar .cb-ic:hover{color:#fff}',
    '#ds-cbar .cb-unread{position:absolute;top:1px;right:0;min-width:14px;height:14px;padding:0 3px;box-sizing:border-box;border-radius:7px;background:#E3C98F;color:#0A0A0B;font-size:9px;font-weight:700;line-height:14px;text-align:center}',
    '#ds-cbar .cb-menu{display:none}',
    'html[data-ds-drawer="1"] #ds-cbar .cb-menu{display:inline-flex;margin-left:-6px}',
    '@media (max-width:767px){html{--ds-cbar-h:40px}#ds-cbar{gap:6px;padding-left:10px;padding-right:10px;width:auto;max-width:100vw}#ds-cbar .cb-brand{font-size:11.5px;letter-spacing:.1em}#ds-cbar .cb-ic{width:38px;height:38px}}',
    '@media (max-width:620px){#ds-cbar .cb-loc{display:none}}',
    /* 스테이징 시안: 홈과 같은 둥근 띠 — 글자 없이 마크와 아이콘만. 띠 자리(높이)는 그대로 두고 안쪽에 둥근 판을 그립니다 */
    'html{--ds-cbar-h:76px}',
    '#ds-cbar{background:none!important;border-bottom:0!important;padding-left:max(30px,calc(50% - 522px))!important;padding-right:max(24px,calc(50% - 528px))!important;gap:4px;color:#F4F3EF!important}',
    '#ds-cbar::before{content:"";position:absolute;z-index:-1;left:max(12px,calc(50% - 540px));right:max(12px,calc(50% - 540px));top:calc(env(safe-area-inset-top) + 10px);bottom:6px;border-radius:18px;background:#1A1A22;box-shadow:0 14px 30px -18px rgba(0,0,0,.9),inset 0 0 0 1px rgba(244,243,239,.08)}',
    'html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar::before{background:#12121A;box-shadow:0 14px 30px -18px rgba(10,10,20,.55)}',
    '#ds-cbar .cb-brand,html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-brand{color:#F4F3EF;display:flex;align-items:center;justify-content:center;min-width:46px;height:46px;padding:0 4px;border-radius:14px;margin-top:4px;transition:transform .2s cubic-bezier(.2,.8,.2,1),filter .25s ease}',
    '#ds-cbar .cb-brand .ds-slash{display:block;clip-path:polygon(62% 0,100% 0,38% 100%,0 100%);background:#C3B4F2;transition:transform .3s cubic-bezier(.2,1.3,.4,1)}',
    '#ds-cbar .cb-brand:hover,#ds-cbar .cb-brand:focus-visible{filter:drop-shadow(0 0 7px rgba(125,249,255,.55)) drop-shadow(0 0 14px rgba(255,138,216,.35))}',
    '#ds-cbar .cb-brand:hover .ds-bare{transform:scale(1.08)}#ds-cbar .cb-brand .ds-bare{transition:transform .3s cubic-bezier(.2,1.3,.4,1)}',
    '#ds-cbar .cb-brand .ds-bare .sl{transform-box:fill-box;transform-origin:0% 100%}#ds-cbar .cb-brand:hover .ds-bare .sl{animation:dsPenTilt 1.4s ease-in-out 1}@keyframes dsPenTilt{0%,100%{transform:none}30%{transform:rotate(-9deg)}55%{transform:translate(2px,0) rotate(-4deg)}75%{transform:translate(1px,0) rotate(-7deg)}}',
    '@keyframes dsHue{0%{filter:hue-rotate(0deg) saturate(1.6)}100%{filter:hue-rotate(360deg) saturate(1.6)}}',
    '#ds-cbar .cb-loc{display:none!important}',
    '#ds-cbar>*{margin-top:4px}',
    '#ds-cbar .cb-ic,html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-ic{width:42px;height:42px;border-radius:13px;color:rgba(244,243,239,.82);transition:background-color .2s ease,color .2s ease,transform .15s ease}',
    '#ds-cbar .cb-ic svg{width:19px!important;height:19px!important;min-width:19px;flex:none}',
    '#ds-cbar .cb-ic:hover,html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-ic:hover{background:rgba(244,243,239,.12);color:#fff}',
    '#ds-cbar .cb-ic:active{transform:scale(.92)}',
    '#ds-cbar .cb-unread,html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-unread{top:3px;right:3px;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:var(--u-ink,#1F1B16);color:var(--u-surf,#FBF8F2);font-size:10px;font-weight:700;line-height:16px;box-shadow:0 0 0 2px var(--u-surf,#FBF8F2)}',
    '#ds-cbar .cb-brand{min-width:46px!important;padding:0!important;margin-left:-2px}',
    '@media (max-width:560px){html{--ds-cbar-h:70px}#ds-cbar{padding-left:24px!important;padding-right:20px!important;gap:0}#ds-cbar .cb-ic{width:38px;height:38px}#ds-cbar::before{border-radius:16px;bottom:4px}}',
    /* 손가락으로 쓰는 기기: 펜 「/」는 12초마다 한 번 「~」를 씁니다(아래 스크립트) */
    '@media (hover:none){#ds-cbar .cb-brand .ds-bare .sl{animation:none}}',
    '@media (prefers-reduced-motion:reduce){#ds-cbar .cb-brand:hover .ds-slash,#ds-cbar .cb-brand:hover .ds-bare .sl{animation:none}}'
  ].join('\n');
  document.head.appendChild(css);
  document.body.insertBefore(bar, document.body.firstChild);
  try { if (window.DS_THEME && window.DS_THEME.bars) window.DS_THEME.bars(); } catch (e) {}   /* 화면 모드 단추(datasmith-theme.js) */
  /* fixed 전환 — 스크롤해도 상단바가 항상 화면 맨 위에 있습니다. 뒤 콘텐츠는 같은 높이의 스페이서가 밀어냅니다. */
  var spacer = document.createElement('div');
  spacer.id = 'ds-cbar-sp';
  document.body.insertBefore(spacer, bar.nextSibling);
  /* 화면 모드에 맞춰 로고(밝은 배경용/어두운 배경용) 교체 */
  function __logoTheme() { return document.documentElement.getAttribute('data-ds-themed') === '1' && document.documentElement.getAttribute('data-ds-theme') === 'light' ? 'on-light' : 'on-dark'; }
  var __brand = bar.querySelector('.cb-brand');
  function __paintLogo() { if (__brand) __brand.innerHTML = __dsLogo(svcKey, __logoTheme(), 14); }
  __paintLogo(); document.addEventListener('ds:theme', __paintLogo);
  /* 펜 「/」: 처음 한 번, 마우스를 올리거나 선택할 때, 손가락 기기는 12초마다 「~」를 씁니다 */
  (function () {
    if (!__brand) return;
    function play() { var p = __brand.querySelector('.ds-pen'); if (p && window.DS_PEN_PLAY) window.DS_PEN_PLAY(p); }
    setTimeout(play, 700);
    __brand.addEventListener('mouseenter', play); __brand.addEventListener('focus', play);
    try { if (matchMedia('(hover:none)').matches) setInterval(function () { if (!document.hidden) play(); }, 12000); } catch (e) {}
  })();
  var menuBtn = bar.querySelector('#cb-menu');
  if (menuBtn) menuBtn.addEventListener('click', function () { document.dispatchEvent(new CustomEvent('datasmith:drawer-toggle')); });

  var locEl = bar.querySelector('#cb-loc');
  function setLoc(t) {
    if (!locEl || !t) return;
    /* 서비스 안에서는 로고가 서비스명을 이미 보여 주므로 위치 표시는 「— 하위 메뉴」 부분만 씁니다. */
    if (svcKey !== 'home' && t.indexOf(base) === 0) t = t.slice(base.length).replace(/^\s*—\s*/, '');
    locEl.textContent = t;
  }
  setLoc(base);
  window.DS_NAV = {
    setLoc: function (t) { setLoc(base + (t ? ' — ' + t : '')); },
    /* 드로어 햄버거 — 플래그가 뒤늦게 설정된 경우를 위한 재주입 API */
    enableDrawer: function () {
      if (bar.querySelector('#cb-menu') || !window.DS_NAV_DRAWER) return;
      var b = document.createElement('button');
      b.type = 'button'; b.id = 'cb-menu'; b.className = 'cb-ic cb-menu'; b.setAttribute('aria-label', '메뉴 열기');
      b.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg>';
      b.addEventListener('click', function () { document.dispatchEvent(new CustomEvent('datasmith:drawer-toggle')); });
      bar.insertBefore(b, bar.firstChild);
    },
    refresh: null
  };
  window.DS_NAV.enableDrawer();
  // 현재 메뉴 추적 — Pet 좌측 메뉴 · 리쥬메 해시 · 그 외 페이지는 서비스명 유지
  if (path.indexOf('/pet') === 0) {
    setInterval(function () {
      try {
        var on = document.querySelector('.nav-item.on');
        setLoc(base + (on ? ' — ' + (on.textContent || '').trim() : ''));
      } catch (e) {}
    }, 1200);
  } else if (path.indexOf('/cv') === 0) {
    var RMAP = { '#/admin': '관리자', '#/share': '이력서 보기' };
    function rsync() { var h = location.hash || ''; var hit = null; Object.keys(RMAP).forEach(function (k) { if (h.indexOf(k) === 0) hit = RMAP[k]; }); setLoc(base + (hit ? ' — ' + hit : '')); }
    rsync(); window.addEventListener('hashchange', rsync);
  }

  // 알림 수 · 로그아웃 (기존 인증 로직을 바꾸지 않고 자체 클라이언트로만 조회)
  function bootSb() {
    if (!window.supabase || !window.supabase.createClient) return null;
    try { return window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-'); } catch (e) { return null; }
  }
  var sb2 = null;
  function poll() {
    if (!sb2) return;
    sb2.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      var out = bar.querySelector('#cb-out');
      if (out) out.hidden = !s;
      if (!s) { var u = bar.querySelector('#cb-unread'); if (u) u.hidden = true; window.__dsCommonUnread = 0; return; }
      try { if (window.DS_ME) window.DS_ME.fromUser(s.user); } catch (e) {}
      try { window.__dsA2hsUid = s.user && s.user.id; if (window.__dsA2hs) window.__dsA2hs(window.__dsA2hsUid); else if (!document.querySelector('script[src*="install-prompt"]')) { var ip = document.createElement('script'); ip.src = '/install-prompt.js?v=784d5546c1'; ip.defer = true; document.head.appendChild(ip); } } catch (e) {}
      return sb2.rpc('my_unread_count').then(function (ru) {
        var n = (ru && ru.data) || 0;
        /* 화면에서 감춘 옛 알림(플랜 · 체험 등)은 안 읽음 숫자에서도 뺍니다 */
        if (!n) return n;
        return sb2.rpc('my_notifications').then(function (rr) {
          var old = ((rr && rr.data) || []).filter(function (x) { return !x.read_at && (POP_OLD.test(String(x.title || '')) || /^\/(workshop|community)(\/|$)/.test(String(x.href || ''))); }).length;
          return Math.max(0, n - old);
        }, function () { return n; });
      }).then(function (n) {
        try { if (window.DS_SIGNALS) n += window.DS_SIGNALS.unread(); } catch (eL) {}   /* 이 기기 안 기록 신호(datasmith-signals.js)도 함께 셉니다 */
        window.__dsCommonUnread = n;
        var u = bar.querySelector('#cb-unread');
        if (u && !window.__dsCbBadgeOverride) { u.hidden = !n; u.textContent = n > 99 ? '99+' : n; }
      });
    }).catch(function () {});
  }
  function startBar() {
    sb2 = bootSb(); if (!sb2) { setTimeout(startBar, 600); return; }
    if (window.DS_NAV && !window.DS_NAV.refresh) window.DS_NAV.refresh = poll;
    poll(); setInterval(poll, 60000);
  }
  /* v2.13.0: 어떤 화면(홈·Asset 센터)에서 알림을 읽음 처리해도 상단바 배지가 즉시 다시 셉니다. */
  document.addEventListener('datasmith:notif-changed', function () { setTimeout(poll, 400); });
  startBar();
  var outBtn = bar.querySelector('#cb-out');
  if (outBtn) outBtn.addEventListener('click', function () {
    if (!sb2) { location.replace('/login.html'); return; }
    sb2.auth.signOut().then(function () {
      try { window.dispatchEvent(new CustomEvent('datasmith:signedout')); } catch (e) {}
      location.replace('/login.html');
    });
  });

  /* ===== v2.13.0: 통합 알림 팝오버 — 벨 클릭이 어느 화면에서나 같은 알림 목록을 엽니다 =====
     · 데이터는 my_notifications(RPC) 한 곳 — 가록 홈·Asset 알림 센터와 같은 저장소(public.datasmith_notifications)입니다.
     · 항목 클릭 → 읽음 처리 후 해당 서비스 화면(href)으로 이동. 「모두 읽음」 지원.
     · 벨은 원래 <a href="/?panel=notif"> (JS 미동작 시 폴백 링크로 남깁니다). */
  var pop = null, popOpen = false, popItems = null, popLoaded = false;
  function popSvc(s) { return ({ asset: '가계부', pet: '다이어리', cv: '이력서', workout: '스포츠', business: '매출·손익 (Business)', envelope: '경조사 (Envelope)', os: '가록' })[s] || '가록'; }
  function popEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function popAgo(iso) {
    try {
      var d = new Date(iso), s = (Date.now() - d.getTime()) / 1000;
      if (!(s >= 0)) return '';
      if (s < 60) return '방금';
      if (s < 3600) return Math.floor(s / 60) + '분 전';
      if (s < 86400) return Math.floor(s / 3600) + '시간 전';
      if (s < 86400 * 7) return Math.floor(s / 86400) + '일 전';
      return d.toISOString().slice(0, 10);
    } catch (e) { return ''; }
  }
  function closePop() { popOpen = false; if (pop && pop.parentNode) pop.parentNode.removeChild(pop); var b = bar.querySelector('#cb-bell'); if (b) b.setAttribute('aria-expanded', 'false'); }
  /* 서비스 화면의 알림창 = 홈 「알림 센터」와 같은 모양(2026-11-12 대표 지시): 서비스 마크로 고르기 · 첫 문장 + 더 보기 · 마크+한글 이름 · 지우기 */
  var popFilter = 'all', popOpenBody = {};
  /* 알림 묶음은 새 틀에 맞춰 「살펴볼 것 · 다가오는 일 · 가족 · 가록 소식」(2026-11-28 대표 「알림센터 이 명칭이 맞나」 — 예전 공통 · 가계부 · 다이어리). 저장된 알림은 그대로, 묶음만 글로 가름 */
  var POP_KO = { watch: '살펴볼 것', up: '다가오는 일', fam: '가족', os: '가록 소식' };
  var POP_C = { watch: '#B5652E', up: '#3C5A73', fam: '#5E7A4C', os: '#1F1B16' };
  /* 2026-11-19 대표 지적(알림 센터가 다른 화면과 다름): 밝은 바탕 · 서비스는 「이름 + 색 점」으로 고르기. 주고받은 돈 · 매출 · 계획 알림은 가계부로 묶어 보여 줍니다(저장된 알림은 그대로) */
  var POP_OLD = /칭호|크레딧|공방|챌린지|이용 권한이 추가됐습니다|무료 체험|체험이 (시작|끝)|DATASMITH에 오신 것을 환영|플랜/;   /* datasmith-os.js N_OLD 와 같게 */
  var POP_IN = { envelope: 'asset', business: 'asset', project: 'asset', ledger: 'asset', baby: 'pet' };   /* 2026-11-25: 기기 안 신호(가계부 · 육아)가 「공통」으로 묶이던 것 바로잡음 */
  function popKey(n) { var t = String(n.title || '') + ' ' + String(n.body || '');
    if (/가족|함께 쓰기|함께 기록|초대|연결|보호자|말풍선|댓글|답글/.test(t)) return 'fam';
    if (/일정|D-\d|D-DAY|예정|접종|검진|진료|복약|투약|결제일|상환일|마감/.test(t)) return 'up';
    if (n.local) return 'watch';
    return 'os'; }
  function popCol(k) { return POP_C[k] || '#1F1B16'; }
  var POP_TRASH = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
  function popMark(k) { return '<span class="cnp-dot" style="background:' + popCol(k) + '" aria-hidden="true"></span>'; }
  function popFirst(t) { t = String(t || '').replace(/\s+/g, ' ').trim(); var m = /^.{6,}?(?:[.!?。](?=\s|$))/.exec(t); var o = m ? m[0] : t; return o.length > 70 ? o.slice(0, 68).trim() + '…' : o; }
  function popWhen(iso) { try { var d = new Date(iso), z = function (n) { return (n < 10 ? '0' : '') + n; }; return (d.getMonth() + 1) + '.' + d.getDate() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); } catch (e) { return ''; } }
  function popShort(t) { return String(t || '').replace(/^(가계부|장부|살림|다이어리|돌봄|반려동물|펫케어|태아 · 영유아|육아)\s*·\s*/, '').replace(/\s*이 나갈 예정입니다\.?$/, ' 나갈 예정').replace(/\s*가 나갈 예정입니다\.?$/, ' 나갈 예정'); }
  function popMatch(n, k) { return k === 'all' || popKey(n) === k; }
  function renderPop() {
    if (!pop) return;
    var box = pop.querySelector('.cnp-box'), fl = pop.querySelector('.cnp-filter'); if (!box) return;
    if (fl) fl.innerHTML = (popItems && popItems.length) ? ['all', 'watch', 'up', 'fam', 'os'].filter(function (k) { return k === 'all' || popItems.some(function (n) { return popMatch(n, k); }); }).map(function (k) {
      var cnt = popItems.filter(function (n) { return !n.read_at && popMatch(n, k); }).length;
      return '<button type="button" class="cnp-f' + (popFilter === k ? ' on' : '') + '" data-pf="' + k + '"' + '>' + (k === 'all' ? '전체' : popMark(k) + POP_KO[k]) + (cnt > 0 ? '<i>' + cnt + '</i>' : '') + '</button>';
    }).join('') : '';
    if (popItems === null) box.innerHTML = '<p class="cnp-empty">알림을 불러오는 중입니다…</p>';
    else {
      var list = popItems.filter(function (n) { return popMatch(n, popFilter); });
      if (!list.length) { box.innerHTML = '<p class="cnp-empty">' + (popItems.length ? '이 서비스의 알림은 없습니다.' : '아직 알림이 없습니다.') + '</p>'; return; }
      /* 시안 「알림 센터」(2026-11-27): 오늘 · 어제 · 이번 주 · 이전으로 묶고, 줄마다 서비스 색 그림 칸 · 안 읽은 줄은 왼쪽 띠 */
      var POPIC = { card: 'M3 6h18v12H3zM3 10h18', paw: 'M7 9a2 2 0 1 0 0 .01M17 9a2 2 0 1 0 0 .01M10 5a1.7 1.7 0 1 0 0 .01M14 5a1.7 1.7 0 1 0 0 .01M8 16c0-2.5 1.8-4 4-4s4 1.5 4 4-1.8 3-4 3-4-.5-4-3z', pill: 'M5 15l10-10a3.5 3.5 0 0 1 5 5L10 20a3.5 3.5 0 0 1-5-5zM9 11l4 4', hosp: 'M4 5h16v15H4zM12 9v7M8.5 12.5h7', chat: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z' };
      var popIco = function (n, k) { var t = String(n.title || '') + ' ' + String(n.body || ''); var i = /가족 이야기|댓글|말풍선/.test(t) ? 'chat' : /복약|투약|약 시간/.test(t) ? 'pill' : /병원|진료|접종|검진/.test(t) ? 'hosp' : /요약|흐름|평균/.test(t) ? 'chart' : /부모님|어르신/.test(t) ? 'heart' : k === 'asset' ? 'card' : k === 'pet' ? 'paw' : 'bell';
        return '<span class="cnp-ic" style="--c:' + popCol(k) + '" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + POPIC[i] + '"/></svg></span>'; };
      var d0 = new Date(); d0.setHours(0, 0, 0, 0); var T0 = d0.getTime(), gLast = '';
      var popGrp = function (iso) { var t = new Date(iso).getTime(); return t >= T0 ? '오늘' : t >= T0 - 864e5 ? '어제' : t >= T0 - 6 * 864e5 ? '이번 주' : '이전'; };
      box.innerHTML = '<ul class="cnp-list">' + list.map(function (n) {
        var unread = !n.read_at, k = popKey(n), full = String(window.DS_NAME_FIX(n.body || '')), one = popFirst(full), more = one.length < full.trim().length, op = !!popOpenBody[n.id];
        var g = popGrp(n.created_at), gh = g !== gLast ? '<li class="cnp-gh">' + g + '</li>' : ''; gLast = g;
        return gh + '<li class="cnp-li' + (unread ? ' un' : '') + '" style="--c:' + popCol(k) + '">' + popIco(n, k) + '<button type="button" class="cnp-item" data-nid="' + popEsc(n.id) + '" data-href="' + popEsc(n.href || '/') + '">'
          /* 간소화(2026-12-03 대표 「알림 간소화 — 읽기 어려움」): 제목 한 줄(서비스 이름 머리말 뺌) + 지난 시간, 본문은 한 줄(누르면 펼침). 묶음 이름 · 날짜 시각은 줄마다 되풀이하지 않음(위 거르기 칩 · 「오늘 · 어제」 묶음에 이미 있음) */
          + '<span class="cnp-row"><span class="cnp-title' + (unread ? ' unread' : '') + (op ? ' op' : '') + '">' + popEsc(popShort(window.DS_NAME_FIX(n.title))) + '</span><span class="cnp-time" title="' + popEsc(popWhen(n.created_at)) + '">' + popAgo(n.created_at) + '</span></span>'
          + (full ? '<span class="cnp-body' + (op ? ' op' : '') + '"' + (more || full.length > 24 ? ' data-more="' + popEsc(n.id) + '"' : '') + '>' + popEsc(op ? full : one) + '</span>' : '') + '</button>'
          + '<button type="button" class="cnp-del" data-ndel="' + popEsc(n.id) + '" aria-label="이 알림 삭제" title="삭제">' + POP_TRASH + '</button></li>';
      }).join('') + '</ul>';
    }
  }
  function popLoad() {
    if (!sb2) { popItems = []; renderPop(); return; }
    sb2.auth.getSession().then(function (r) {
      var sess = r && r.data && r.data.session;
      if (!sess) { popItems = []; renderPop(); pop && (pop.querySelector('.cnp-box').innerHTML = '<p class="cnp-empty">로그인하면 볼 수 있습니다.</p>'); return; }
      return sb2.rpc('my_notifications').then(function (rr) { popItems = ((rr && rr.data) || []).filter(function (n) { return !POP_OLD.test(String(n.title || '')) && !/^\/(workshop|community)(\/|$)/.test(String(n.href || '')); }); try { if (window.DS_SIGNALS) popItems = window.DS_SIGNALS.inbox().concat(popItems).sort(function (x, y) { return String(y.created_at).localeCompare(String(x.created_at)); }); } catch (eL) {} renderPop(); });   /* 2026-11-19 대표 지시: 걷어낸 기능(칭호 · 크레딧 · 공방 · 챌린지 · 커뮤니티)의 옛 알림은 화면에서만 감춤 — 저장된 알림은 그대로 */
    }).catch(function () { popItems = []; renderPop(); });
  }
  function openPop() {
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'ds-cnpop';
      pop.innerHTML = '<div class="cnp-head"><b>알림 센터</b>'
        + '<a class="cnp-all cnp-set" href="/account.html#notif" data-ds-new="2026-11-15" style="text-decoration:none">알림 설정</a>'
        + '<button type="button" class="cnp-all">전체 읽음</button>'
        + '<button type="button" class="cnp-x" aria-label="알림 닫기"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
        + '<div class="cnp-filter" role="group" aria-label="서비스별로 보기"></div>'
        + '<div class="cnp-box"><p class="cnp-empty">알림을 불러오는 중입니다…</p></div>'
        + '<a class="cnp-foot" href="/?panel=notif">알림 전체 보기</a>';
      document.body.appendChild(pop);
      pop.querySelector('.cnp-x').addEventListener('click', closePop);
      /* 「전체 읽음」이 서비스 안에서 안 듣던 문제(2026-11-17 고침): 11-15 에 같은 모양의 「알림 설정」 링크가 앞에 생기면서, 누르기 처리가 그 링크에 붙어 있었습니다 → 단추만 고릅니다. 누르면 화면에서 먼저 읽음으로 바꾸고 서버에 반영 */
      pop.querySelector('button.cnp-all').addEventListener('click', function (e) {
        e.stopPropagation();
        if (!sb2) return;
        var nowIso = new Date().toISOString(); (popItems || []).forEach(function (n) { if (!n.read_at) n.read_at = nowIso; }); try { renderPop(); } catch (x) {}
        try { if (window.DS_SIGNALS) window.DS_SIGNALS.readAll(); } catch (x) {}
        sb2.rpc('mark_all_notifications_read').then(function (r) {
          try { document.dispatchEvent(new CustomEvent('datasmith:notif-changed')); } catch (x) {}
          if (r && r.error) return sb2.from('datasmith_notifications').update({ read_at: new Date().toISOString() }).is('read_at', null).then(function () { popItems = null; popLoad(); poll(); });
          popItems = null; popLoad(); poll();
        });
      });
      pop.addEventListener('click', function (e) {
        var pf = e.target.closest('[data-pf]'); if (pf) { e.stopPropagation(); popFilter = pf.getAttribute('data-pf'); renderPop(); return; }
        var mo = e.target.closest('[data-more]'); if (mo) { e.preventDefault(); e.stopPropagation(); var mid = mo.getAttribute('data-more'); popOpenBody[mid] = !popOpenBody[mid]; renderPop(); return; }
        var dl = e.target.closest('[data-ndel]');
        if (dl) {
          e.preventDefault(); e.stopPropagation(); var did = dl.getAttribute('data-ndel');
          if (did.indexOf('local:') === 0) { try { window.DS_SIGNALS.remove(did); } catch (x) {} popItems = (popItems || []).filter(function (n) { return String(n.id) !== String(did); }); renderPop(); poll(); return; }
          if (sb2) sb2.rpc('delete_notification', { p_id: did }).then(function (r) { if (r && r.error) return; popItems = (popItems || []).filter(function (n) { return String(n.id) !== String(did); }); renderPop(); poll(); });
          return;
        }
        var it = e.target.closest('[data-nid]'); if (!it) return;
        /* 알림 누르기(2026-11-13 고침): 한 번만 처리 · 읽음은 바로 표시 · 읽음 저장이 끝난 뒤(늦어도 0.7초) 이동.
           연결 요청(ds-link:)은 수락·거절 단추가 있는 홈 알림 센터로, 지금 화면과 같은 주소면 이동하지 않고 내용을 펼칩니다. */
        e.preventDefault(); e.stopPropagation();
        if (it.getAttribute('data-busy')) return; it.setAttribute('data-busy', '1');
        var nid = it.getAttribute('data-nid'), href = it.getAttribute('data-href') || '/';
        if (nid.indexOf('local:') === 0) { try { window.DS_SIGNALS.read(nid); } catch (x) {} closePop(); poll(); var lp = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''); if (href.replace(/[?#].*$/, '') === lp) { it.removeAttribute('data-busy'); return; } location.href = href; return; }
        if (href.indexOf('ds-link:') === 0) href = '/?panel=notif';
        (popItems || []).forEach(function (n) { if (String(n.id) === String(nid) && !n.read_at) n.read_at = new Date().toISOString(); });
        var here = false; try { var u = new URL(href, location.href); here = u.origin === location.origin && u.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '') === location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '') && u.search === location.search; } catch (x) {}
        if (here) { popOpenBody[nid] = true; renderPop(); }
        var rp = sb2 ? Promise.resolve(sb2.rpc('mark_notification_read', { p_id: nid })).catch(function () {}) : Promise.resolve();
        rp.then(function () { poll(); });
        if (here) return;
        var left = false, leave = function () { if (left) return; left = true; closePop(); location.href = href; };
        rp.then(leave); setTimeout(leave, 700);
      });
    }
    /* 2026-11-18 고침(대표: 「알림 버튼을 눌러도 안 켜짐」): 닫을 때 창을 화면에서 떼어 내는데 다시 열 때 붙이지 않아, 한 번 닫은 뒤로는 눌러도 보이지 않았습니다 → 열 때마다 화면에 붙어 있는지 확인 */
    if (!pop.isConnected) document.body.appendChild(pop);
    popOpen = true;
    var b = bar.querySelector('#cb-bell'); if (b) b.setAttribute('aria-expanded', 'true');
    popItems = null; renderPop(); popLoad(); poll();
    pop.style.display = 'block';
  }
  var bellBtn = bar.querySelector('#cb-bell');
  if (bellBtn) bellBtn.addEventListener('click', function (e) {
    e.preventDefault(); e.stopPropagation();
    if (popOpen) closePop(); else openPop();
  });
  document.addEventListener('click', function (e) {
    if (!popOpen) return;
    if (e.isTrusted === false) return;   /* 화면 안내 등이 대신 누른 누름으로는 알림 창을 닫지 않습니다(사람이 바깥을 눌렀을 때만) */
    var t = e.target;
    if (t && typeof t.closest === 'function' && (t.closest('#ds-cnpop') || t.closest('#cb-bell'))) return;
    closePop();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && popOpen) closePop(); });
  window.addEventListener('datasmith:signedout', function () { closePop(); popLoaded = false; });
  var popCss = document.createElement('style');
  popCss.textContent = [
    '#ds-cnpop{display:none;position:fixed;z-index:1001;right:8px;top:calc(var(--ds-cbar-h,44px) + var(--ds-banner-h,0px) + env(safe-area-inset-top) + 8px);width:min(420px,calc(100vw - 16px));max-height:min(74dvh,620px);display:flex;flex-direction:column;background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);border:1px solid var(--u-hair,rgba(10,10,11,.12));border-radius:22px;box-shadow:0 24px 60px -24px rgba(10,10,11,.35);overflow:hidden;font-family:inherit}',
    '#ds-cnpop .cnp-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:16px 16px 10px;flex:0 0 auto}',
    '#ds-cnpop .cnp-head b{flex:1 0 auto;font-size:17px;font-weight:800;white-space:nowrap}',   /* 영어판에서 제목이 한 글자씩 세로로 깨지던 것(2026-11-25) — 단추가 길면 다음 줄로 */
    '#ds-cnpop .cnp-all{display:inline-flex;align-items:center;border:1px solid var(--u-hair,rgba(10,10,11,.14));background:none;color:var(--u-ink,#1A1A1D);font:inherit;font-size:12.5px;font-weight:600;min-height:36px;padding:0 14px;border-radius:999px;cursor:pointer;white-space:nowrap}',
    '#ds-cnpop .cnp-x{display:grid;place-items:center;border:1px solid var(--u-hair,rgba(10,10,11,.14));background:none;color:var(--u-ink,#1A1A1D);width:36px;height:36px;border-radius:50%;cursor:pointer;flex:0 0 auto}',
    '#ds-cnpop .cnp-filter{display:flex;gap:6px;padding:4px 14px 10px;overflow-x:auto;flex:0 0 auto;scrollbar-width:none}#ds-cnpop .cnp-filter:empty{display:none}#ds-cnpop .cnp-filter::-webkit-scrollbar{display:none}',
    '#ds-cnpop .cnp-f{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair,rgba(10,10,11,.14));background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;white-space:nowrap}',
    '#ds-cnpop .cnp-f.on{border-color:var(--u-ink,#1A1A1D);box-shadow:inset 0 0 0 1px var(--u-ink,#1A1A1D);font-weight:800}',
    '#ds-cnpop .cnp-dot{display:inline-block;width:8px;height:8px;border-radius:50%;flex:0 0 auto}',
    '#ds-cnpop .cnp-f i{font-style:normal;font-size:10px;font-weight:700;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:var(--u-ink,#1A1A1D);color:var(--u-surf,#fff);display:grid;place-items:center}',
    '#ds-cnpop .cnp-box{overflow-y:auto;flex:1 1 auto;-webkit-overflow-scrolling:touch;padding:0 16px}',
    '#ds-cnpop .cnp-empty{padding:30px 16px;text-align:center;font-size:13px;color:var(--u-mid,#6B6B6E)}',
    '#ds-cnpop .cnp-list{list-style:none;margin:0;padding:0}',
    '#ds-cnpop .cnp-li{display:flex;align-items:flex-start;gap:8px;border-bottom:1px solid var(--u-hair,rgba(10,10,11,.1))}#ds-cnpop .cnp-li:last-child{border-bottom:0}',
    '#ds-cnpop .cnp-item{flex:1 1 auto;min-width:0;display:block;padding:13px 0;border:none;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}',
    '#ds-cnpop .cnp-title{display:block;font-size:14.5px;line-height:1.5;color:var(--u-ink2,#3A3A3E);word-break:keep-all}',
    '#ds-cnpop .cnp-title.unread{font-weight:800;color:var(--u-ink,#1A1A1D)}#ds-cnpop .cnp-title.unread::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#C8442B;margin-right:7px;vertical-align:2px}',
    '#ds-cnpop .cnp-body{display:block;margin-top:3px;font-size:13px;line-height:1.65;color:var(--u-mid,#6B6B6E);word-break:keep-all}',
    '#ds-cnpop .cnp-more{color:var(--u-ink,#1A1A1D);font-weight:700;text-decoration:underline;white-space:nowrap}',
    '#ds-cnpop .cnp-meta{display:flex;align-items:center;gap:6px;margin-top:6px;font-size:12px;color:var(--u-mid,#6B6B6E)}',
    '#ds-cnpop .cnp-time{margin-left:6px}',
    '#ds-cnpop .cnp-del{flex:0 0 auto;display:grid;place-items:center;width:36px;height:36px;margin-top:9px;border-radius:50%;border:0;background:rgba(127,127,127,.12);color:var(--u-mid,#6B6B6E);cursor:pointer}',
    '#ds-cnpop .cnp-del:hover{background:rgba(200,68,43,.14);color:#C8442B}',
    '#ds-cnpop .cnp-gh{font-size:12px;font-weight:700;color:var(--u-mid,#6B6B6E);padding:12px 2px 2px;border:0}',
    '#ds-cnpop .cnp-row{display:flex;align-items:baseline;gap:8px;min-width:0}#ds-cnpop .cnp-row .cnp-title{flex:1;min-width:0;font-size:14px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ds-cnpop .cnp-row .cnp-title.op{white-space:normal}#ds-cnpop .cnp-row .cnp-title.unread{font-weight:700}',
    '#ds-cnpop .cnp-row .cnp-time{flex:none;margin:0;font-size:12px;color:var(--u-mid,#6B6B6E)}',
    '#ds-cnpop .cnp-body{margin-top:1px;font-size:12.5px;line-height:1.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ds-cnpop .cnp-body.op{white-space:normal}',
    '#ds-cnpop .cnp-item{min-width:0;flex:1}#ds-cnpop .cnp-ic{transform:scale(.86);transform-origin:top left;margin-right:-4px}',
    '#ds-cnpop .cnp-del{width:32px;height:32px;margin-top:6px;background:transparent;opacity:.55}#ds-cnpop .cnp-del:hover,#ds-cnpop .cnp-del:focus-visible{opacity:1}',
    '#ds-cnpop .cnp-li{position:relative;gap:12px}#ds-cnpop .cnp-li.un::before{content:"";position:absolute;left:-16px;top:10px;bottom:10px;width:3px;border-radius:2px;background:var(--c)}',
    '#ds-cnpop .cnp-ic{flex:0 0 auto;width:38px;height:38px;margin-top:12px;border-radius:12px;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 12%,var(--u-surf,#fff))}',
    '#ds-cnpop .cnp-foot{flex:0 0 auto;display:flex;align-items:center;justify-content:center;min-height:46px;border-top:1px solid var(--u-hair,rgba(10,10,11,.12));color:var(--u-ink,#1A1A1D);font-size:13px;font-weight:700;text-decoration:none}',
    '@media (max-width:560px){#ds-cnpop{left:8px;right:8px;width:auto;top:calc(var(--ds-cbar-h,40px) + var(--ds-banner-h,0px) + env(safe-area-inset-top) + 6px);max-height:74dvh}}'
  ].join('\n');
  document.head.appendChild(popCss);
}
if (document.body) __dsMountCbar(); else document.addEventListener('DOMContentLoaded', __dsMountCbar);


/* ============================================================
   가록 공통 문장 줄바꿈 (v2.34.61) — Datasmith · Asset · Pet · CV 모두 적용
   · 한글 단어 중간에서 끊기지 않게(word-break: keep-all), 마지막 줄에 한두 글자만 남지 않게(text-wrap: pretty/balance).
   · 안내 문구(UI 설명)에 한해, 문장이 끝나는 자리(…다. …요. …!)에서 자연스럽게 줄을 바꿉니다(Shift+Enter 와 같은 효과).
     이용자가 쓴 글(메모·게시물·입력창)에는 적용하지 않습니다.
   ============================================================ */
(function () {
  if (window.__dsWrap) return; window.__dsWrap = 1;
  try {
    var st = document.createElement('style');
    st.textContent = [
      'html{word-break:keep-all;overflow-wrap:break-word;line-break:strict}',
      'p,li,dd,small,label,.tiny,.hint,.ph-sub,.panel__note,.s,.d{text-wrap:pretty}',
      'h1,h2,h3,h4,.eyebrow,.panel__title,.pagehead h1{text-wrap:balance}',
      'input,textarea,code,pre,.mono,.codecell{word-break:normal;overflow-wrap:anywhere}'
    ].join('\n');
    document.head.appendChild(st);
  } catch (e) {}
  var SEL = '.ph-sub,.panel__note,.pagehead p,.auth-lead,.alert>div,.empty p,.hero__sub,.vc-meta,[data-wrap]';
  var RE = /([가-힣][.!?])[ \t]+(?=[가-힣A-Z0-9「‘“(])/g;
  function fix(el) {
    if (el.getAttribute('data-dsw')) return; el.setAttribute('data-dsw', '1');
    if (el.querySelector('textarea,input,[contenteditable]')) return;
    var nodes = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) nodes.push(n);
    nodes.forEach(function (t) {
      var v = t.nodeValue; if (!v || v.length < 12 || !RE.test(v)) { RE.lastIndex = 0; return; } RE.lastIndex = 0;
      if (t.parentNode && /^(CODE|PRE|TEXTAREA|SCRIPT|STYLE|BUTTON)$/.test(t.parentNode.nodeName)) return;
      var parts = v.split(/(?<=[가-힣][.!?])[ \t]+(?=[가-힣A-Z0-9「‘“(])/), frag = document.createDocumentFragment();
      parts.forEach(function (p, i) { if (i) frag.appendChild(document.createElement('br')); frag.appendChild(document.createTextNode(p)); });
      t.parentNode.replaceChild(frag, t);
    });
  }
  var q = 0;
  function scan() { q = 0; try { document.querySelectorAll(SEL).forEach(fix); } catch (e) {} }
  function queue() { if (!q) q = (window.requestAnimationFrame || setTimeout)(scan, 30); }
  function start() { scan(); try { new MutationObserver(queue).observe(document.body, { childList: true, subtree: true }); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* 서비스별 전문가 상담 안내 — 모든 서비스 하단에 표시합니다. 새 서비스는 아래 표에 한 줄만 추가하시길 바랍니다. (v3.13.0: 6개 서비스 모두 표시 — 광고 유입 대비 보수적 안내) */
(function () {
  try {
    var NOTE = [
      ['/asset', '해당 서비스는 수입·지출과 자산 정보를 기록하고 계산해 보여 주는 도구이며 투자·세무·법률 자문이 아닙니다. 중요한 결정이나 정확한 내용은 반드시 전문가와 상담하시길 바랍니다.'],
      ['/pet', '해당 서비스는 반려동물의 기록을 관리하는 도구이며 수의학적 진단·치료를 대신하지 않습니다. 이상 증상이 있거나 정확한 판단이 필요하면 수의사와 상담하시길 바랍니다.'],
      ['/cv', '해당 서비스는 이력과 경력을 정리하는 도구입니다. 내용의 정확성과 제출 여부의 판단은 이용자에게 있으며, 법률·노무 등 명확한 확인이 필요한 사항은 전문가와 상담하시길 바랍니다.'],
      ['/envelope', '해당 서비스의 금액 참고와 분석은 내 기록을 바탕으로 한 참고 정보이며 정해진 금액이 아닙니다. 주소록·경조사 기록에는 다른 사람의 정보가 들어가므로 본인 관리용으로만 쓰고, 상대가 원하지 않으면 지워 주시길 바랍니다.'],
      ['/workout', '해당 서비스의 칼로리·신체 분석은 공개된 일반 기준으로 계산한 참고용이며 의학적 진단이나 처방이 아닙니다. 통증이나 건강 문제가 있으면 의사·전문가와 상담하시길 바랍니다.'],
      ['/business', '해당 서비스의 계산 결과는 참고용이며 세무·회계·법률 자문이 아닙니다. 신고·납부·계약 등 중요한 사항은 세무사·회계사 등 전문가와 상담하시길 바랍니다.']
    ];
    var path = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''), hit = null;
    NOTE.forEach(function (n) { if (path === n[0] || path.indexOf(n[0] + '/') === 0) hit = n; });
    if (!hit) return;
    function put() {
      if (document.getElementById('ds-svc-note') || !document.body) return;
      var p = document.createElement('p'); p.id = 'ds-svc-note'; p.textContent = hit[1];
      p.style.cssText = 'box-sizing:border-box;width:100%;max-width:880px;flex:0 0 100%;grid-column:1/-1;align-self:center;margin:0 auto;padding:16px 16px calc(28px + env(safe-area-inset-bottom));font-size:12px;line-height:1.7;color:inherit;opacity:.7;word-break:keep-all;text-align:center';
      document.body.appendChild(p);
      /* v2.74.1: Asset(Next) 는 화면이 다시 그려질 때 내용이 문구 뒤에 끼어들어 문구가 맨 위로 올라갈 수 있어, 항상 맨 아래로 되돌려 둡니다 */
      var raf = 0;
      function keep() { raf = 0; try { var b = document.body, last = b.lastElementChild; while (last && (last === p ? false : /^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/.test(last.tagName) || getComputedStyle(last).position === 'fixed')) last = last.previousElementSibling; if (last !== p) b.appendChild(p); } catch (e) {} }
      try { new MutationObserver(function () { if (!raf) raf = (window.requestAnimationFrame || setTimeout)(keep, 50); }).observe(document.body, { childList: true }); } catch (e) {}
    }
    if (document.readyState === 'complete') setTimeout(put, 600); else window.addEventListener('load', function () { setTimeout(put, 600); });
  } catch (e) {}
})();

/* BETA-REMOVABLE: 베타 테스트 표시 (정식 오픈 때 이 줄과 /datasmith-beta.js 삭제 — docs/BETA-REMOVAL.md) */
(function () { try { if (!document.getElementById('ds-beta-js')) { var bt = document.createElement('script'); bt.id = 'ds-beta-js'; bt.src = '/datasmith-beta.js?v=56875dcd64'; bt.defer = true; document.head.appendChild(bt); } } catch (e) {} })();
/* 뒤로가기 버튼 — 모든 화면(홈 제외) 왼쪽 아래 고정. 본체는 /datasmith-back.js (global-nav 가 없는 화면도 같은 파일을 직접 불러옵니다) */
(function () { try { if (window.DS_ERRLOG || document.querySelector('script[src^="/ds-errlog.js?v=9e4c8b3a93"]')) return; var t = document.createElement('script'); t.src = '/ds-errlog.js?v=9e4c8b3a93'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (window.DS_TRAFFIC || document.querySelector('script[src^="/ds-traffic.js?v=86543d5d8d"]')) return; var t = document.createElement('script'); t.src = '/ds-traffic.js?v=86543d5d8d'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (window.DS_COVER || /^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.src = '/datasmith-cover.js?v=826983973b'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (window.DS_FOLD || !/^\/(pet|workout|business|envelope|cv|asset)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.src = '/datasmith-fold.js?v=9eb7a054a5'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
/* v3.14.16 TOUCH: PC 의 마우스 올림 움직임을 손가락 기기에서도(되돌리기: 이 줄 삭제) */
(function () { try { if (window.DS_TOUCH || document.querySelector('script[src*="datasmith-touch"]')) return; var t = document.createElement('script'); t.src = '/datasmith-touch.js?v=76546ae155'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
/* v3.14.3 CHIPS: 고를 것이 적은 드롭다운을 버튼 줄로(되돌리기: 이 줄 삭제) */
(function () { try { if (window.DS_ME || document.querySelector('script[src*="datasmith-mecolor"]')) return; var t = document.createElement('script'); t.src = '/datasmith-mecolor.js?v=590d23199c'; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (window.DS_CHIPS || !/^\/(pet|workout|business|envelope|cv)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.src = '/datasmith-chips.js?v=71e19515ba'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (window.DS_DOCK || !/^\/(pet|workout|business|envelope|cv|asset|community)(\/|$)|^\/(index\.html|account\.html|support\.html|login\.html|welcome\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.src = '/datasmith-dock.js?v=24ec4e6399'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (document.getElementById('ds-back-js') || window.DS_BACK) return; var t = document.createElement('script'); t.id = 'ds-back-js'; t.src = '/datasmith-back.js?v=cd59e75193'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();

/* 한 줄 요약 속 강조 값(.glv[data-go]): 누르면 그 내용이 있는 곳으로 내려가 잠깐 표시합니다(전 서비스 공통). */
(function () {
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.glv[data-go]') : null; if (!b) return;
    var el = null; try { el = document.querySelector(b.getAttribute('data-go')); } catch (er) {}
    if (!el) return;
    if (el.tagName === 'DETAILS') el.open = true;
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (er) { el.scrollIntoView(); }
    el.classList.add('glv-flash'); setTimeout(function () { el.classList.remove('glv-flash'); }, 1600);
  });
})();

/* ---------- 서비스 화면 머리줄을 가계부 화면과 같은 모양으로 (2026-11-19 대표 지시 「가계부의 모든 디자인을 다른 서비스에도」) ----------
   · 펫케어 · 이력서 · 스포츠(와 예전 가계부 앱) 화면: 위쪽 띠를 「이름●」 로고 + 내 계정 동그라미만 남긴 머리줄로 바꿉니다.
   · 로고를 누르면 서비스 바꾸기 창(가계부 · 펫케어 · 이력서 · 스포츠). 색은 공통 토큰(--u-*)과 서비스 색만 씁니다.
   · 되돌리기: 이 묶음을 지우면 예전 띠가 그대로 나옵니다. */
(function () {
  try {
    var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''), m = /^\/(pet|cv|workout|asset)(\/|$)/.exec(P) || (/^\/account\.html$/.test(P) ? [0, 'account'] : null); if (!m || window.__dsSkin) return; window.__dsSkin = 1;
    var KEY = m[1], root = document.documentElement;
    var SV = [['pet', '다이어리 · 반려동물', '건강 · 산책 · 투약 기록', '/pet/'], ['baby', '다이어리 · 태아 · 영유아', '임신 주차 · 수유 · 성장 기록', '/baby/'], ['asset', '가계부', '돌봄 비용 · 수입 · 지출 · 일정', '/ledger/'], ['cv', '이력서', '경력 · 포트폴리오 기록', '/cv/#/admin'], ['workout', '스포츠', '운동 · 식사 · 몸 상태 기록', '/workout/']];
    var ME = SV.filter(function (x) { return x[0] === KEY; })[0] || ['account', '내 계정', '', '/account.html'];
    var JMT = { pet: '반려동물', baby: '태아 · 영유아', senior: '어르신' };   /* 2026-11-20 대표 지시: 돌봄 둘은 같은 「ㄷㅂ.」 + 작은 표시로 구분 */
    function jmTag(k) { return JMT[k] ? '<small class="lgt" style="display:inline-block;margin-left:4px;padding:1px 6px;border-radius:999px;background:var(--u-soft,rgba(168,67,47,.1));color:var(--u-acc,#A8432F);font-size:11px;font-weight:800;letter-spacing:0;line-height:1.5;vertical-align:middle">' + JMT[k] + '</small>' : ''; }
    var JM = { asset: 'ㄱㄱㅂ', pet: 'ㄷㅇㅇㄹ', baby: 'ㄷㅇㅇㄹ', senior: 'ㄷㅇㅇㄹ', cv: 'ㅇㄹㅅ', workout: 'ㅅㅍㅊ', account: 'ㄴ ㄱㅈ' };   /* 2026-11-19 대표 지시: 서비스 로고는 첫소리 글자 + 색 점 */
    function col(k) { var s = (window.DS_SERVICES || []).filter(function (x) { return x.key === k; })[0] || {}; return (root.getAttribute('data-ds-theme') === 'light' ? s.light : s.dark) || (root.getAttribute('data-ds-theme') === 'light' ? '#A8432F' : '#D2694F'); }
    var st = document.createElement('style'); st.id = 'ds-skin-css';
    st.textContent = [
      'html[data-ds-skin]{--sk-bg:var(--u-bg,#0A0A0B);--sk-ink:var(--u-ink,#F4F3EF);--sk-surf:var(--u-surf,#1A1A1E);--sk-hair:var(--u-hair,rgba(244,243,239,.14));--sk-mid:var(--u-mid,#9A9994)}',
      'html[data-ds-skin][data-ds-theme="light"]{--sk-bg:var(--u-bg,#F4F3EF);--sk-ink:var(--u-ink,#1A1A1D);--sk-surf:var(--u-surf,#FFFFFF);--sk-hair:var(--u-hair,rgba(10,10,11,.12));--sk-mid:var(--u-mid,#6B6B6E)}',
      'html[data-ds-skin]{--ds-cbar-h:58px!important}',
      /* 2026-11-19 대표 지시(본문도 가계부 모양으로): 서비스마다 다르던 바탕 물감을 걷고 가계부와 같은 바탕 하나로 */
      /* 2026-11-20 대표 「돌봄 반려동물은 왜 배경색이 달라」: 옛 고정값(#F4F3EF) 대신 가계부 · 육아와 같은 가록 바탕(--u-bg, garok-colors.css) */
      'html[data-ds-skin][data-ds-theme="light"]{--sk-bg:var(--u-bg,#F3EEE3)}html[data-ds-skin][data-ds-theme="light"] body{background:var(--u-bg,#F3EEE3)!important;background-image:none!important}',
      /* 2026-11-19 대표 지시(본문도 가계부 모양으로): 단추 · 입력칸 · 카드 · 아래쪽 떠 있는 단추를 가계부와 같은 모양으로 — 둥근 모서리 12 · 그림자 없음 · 가는 테두리 */
      'html[data-ds-skin] :is(#app,#view,main,.main,.app) :is(.btn,.btn-primary,.btn-line,.btn-ghost){border-radius:12px!important;box-shadow:none!important;background-image:none!important;letter-spacing:-.01em!important;text-transform:none!important}',
      'html[data-ds-skin] :is(#app,#view,main,.main,.app) :is(.btn-sm,.btn--sm,.btn.sm){border-radius:10px!important}',
      'html[data-ds-skin] :is(#app,#view,main,.main,.app) :is(input[type=text],input[type=number],input[type=email],input[type=date],input[type=time],input[type=tel],input[type=search],input[type=url],input:not([type]),select,textarea){border-radius:12px!important;border:1.5px solid var(--u-hair2,rgba(10,10,11,.22))!important;background-color:var(--u-surf,#fff)!important;box-shadow:none!important}',
      'html[data-ds-skin] :is(#app,#view,main,.main,.app) :is(input[type=text],input[type=number],input[type=email],input[type=date],input[type=time],input[type=tel],input[type=search],input[type=url],input:not([type]),select,textarea):focus{outline:2px solid var(--u-acc,var(--gold,#6E58B8))!important;outline-offset:1px!important}',
      'html[data-ds-skin] :is(#app,#view,main,.main,.app) :is(.card,.panel,.seccard){border-radius:18px!important;box-shadow:none!important;border:1px solid var(--u-hair,rgba(10,10,11,.12))!important}',
      'html[data-ds-skin] :is(#ds-back,#ds-reload){background:#fff!important;color:var(--u-ink,#1A1A1D)!important;border:1px solid var(--u-hair,rgba(10,10,11,.14))!important;box-shadow:0 6px 16px -10px rgba(10,10,11,.35)!important}',
      'html[data-ds-skin] #ds-beta-pill{--ds-beta-bg:#fff;--ds-beta-ink:#6B6B6E;--ds-beta-line:rgba(10,10,11,.14);box-shadow:none!important}',
      'html[data-ds-skin] .lvi-card{background:#fff!important;color:#1A1A1D!important;border-color:rgba(10,10,11,.12)!important;box-shadow:0 18px 40px -22px rgba(10,10,11,.35)!important}html[data-ds-skin] .lvi-card *{color:inherit}html[data-ds-skin] .lvi-card .lvi-btn{color:#6B6B6E!important}html[data-ds-skin] .lvi-card .lvi-btn.pri{background:#1A1A1D!important;color:#fff!important}',
      'html[data-ds-skin] #ds-cbar{left:0!important;right:0!important;width:auto!important;max-width:none!important;margin:0!important;transform:none!important;height:calc(58px + env(safe-area-inset-top))!important;padding:env(safe-area-inset-top) 12px 0 14px!important;gap:8px!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:var(--sk-bg)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;color:var(--sk-ink)!important}',
      'html[data-ds-skin] #ds-cbar::before,html[data-ds-skin] #ds-cbar::after{display:none!important;content:none!important}',
      'html[data-ds-skin] #ds-cbar :is(.cb-brand,.cb-loc,.cb-lang,#cb-theme,#cb-search,#cb-out,#cb-menu,.cb-sep){display:none!important}',
      'html[data-ds-skin] #ds-cbar .cb-lflip{display:grid!important;place-items:center;width:44px!important;height:44px!important;min-width:44px;border-radius:50%!important;border:1px solid var(--u-hair2,rgba(127,127,127,.35))!important;background:var(--sk-surf)!important;color:var(--sk-ink)!important;opacity:1!important;font-size:13px;font-weight:800;letter-spacing:.04em;text-decoration:none}',
      'html[data-ds-skin] #ds-cbar #cb-insta,html[data-ds-skin] #ds-cbar #cb-bell{position:relative;display:grid!important;place-items:center;width:44px!important;height:44px!important;min-width:44px;border-radius:50%!important;border:1px solid var(--u-hair2,rgba(127,127,127,.35))!important;background:var(--sk-surf)!important;color:var(--sk-ink)!important;opacity:1!important}html[data-ds-skin] #ds-cbar #cb-bell svg,html[data-ds-skin] #ds-cbar #cb-insta svg{width:20px;height:20px}',
      'html[data-ds-skin] #ds-cbar .cb-logo{display:inline-flex;align-items:baseline;gap:3px;border:0;background:none;padding:6px 2px;margin:0;font:inherit;font-size:30px;font-weight:900;letter-spacing:-.05em;line-height:1.1;color:var(--sk-ink);cursor:pointer;-webkit-tap-highlight-color:transparent}',
      'html[data-ds-skin] #ds-cbar .cb-logo i{display:inline-block;width:.3em;height:.3em;border-radius:50%;background:var(--sk-c)}html[data-ds-skin] #ds-cbar .cb-logo:active{opacity:.7}',
      'html[data-ds-skin] #ds-cbar a.cb-ic[href$="/account.html"]{display:grid!important;place-items:center;width:44px!important;height:44px!important;min-width:44px;border-radius:50%!important;background:var(--sk-ink)!important;color:var(--sk-bg)!important;opacity:1!important;border:0!important}',
      'html[data-ds-skin] #ds-cbar a.cb-ic[href$="/account.html"] svg{width:20px;height:20px}',
      /* 탭 줄(대시보드 · 관리 · 보고서 · 설정)을 가계부 화면의 탭 줄과 같은 모양으로(2026-11-19 대표 지적 「가계부 막상 양식 다름」): 글자만 있는 네 칸 + 고른 탭 아래 굵은 밑줄 */
      'html[data-ds-skin] :is(.ds-tabs,.tabs)[role=tablist]{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;grid-auto-flow:row!important;gap:0!important;padding:0!important;margin-top:4px!important;background:none!important;border:0!important;border-bottom:1px solid var(--u-hair,rgba(127,127,127,.28))!important;border-radius:0!important;box-shadow:none!important;position:static!important;overflow:visible!important}',
      'html[data-ds-skin] :is(.ds-tabs,.tabs)[role=tablist]>button:not(.tab-input):not([hidden]){display:block!important;min-width:0;min-height:44px!important;height:auto!important;padding:10px 0!important;margin:0 0 -1px!important;border:0!important;border-bottom:3px solid transparent!important;border-radius:0!important;background:none!important;color:var(--u-mid,#6B6B6E)!important;font-size:15px!important;font-weight:500!important;letter-spacing:-.01em!important;line-height:1.4!important;box-shadow:none!important;transform:none!important;text-align:center}',
      'html[data-ds-skin] :is(.ds-tabs,.tabs)[role=tablist]>button:not(.tab-input):not([hidden])>.ds-mi{display:none!important}',
      'html[data-ds-skin] :is(.ds-tabs,.tabs)[role=tablist]>button:not(.tab-input):not([hidden])[aria-selected=true]{color:var(--u-ink,#1A1A1D)!important;font-weight:800!important;border-bottom-color:var(--u-acc,var(--gold,#6E58B8))!important}',
      '#ds-skin-sh{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;background:rgba(10,10,11,.45)}',
      '#ds-skin-sh .sh{width:100%;max-width:480px;max-height:90vh;max-height:90dvh;overflow:auto;background:var(--sk-surf);color:var(--sk-ink);border-radius:24px 24px 0 0;padding:0 20px calc(26px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;animation:dsSkUp .25s ease-out both}',
      '@keyframes dsSkUp{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){#ds-skin-sh .sh{animation:none}}',
      '#ds-skin-sh .hd{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;min-height:44px;padding:16px 0 6px;background:var(--sk-surf)}#ds-skin-sh .hd b{font-size:20px;font-weight:800;letter-spacing:-.02em}',
      '#ds-skin-sh .endl{margin:8px 2px -2px;font-size:13px;font-weight:700;color:var(--sk-mid)}html[data-ds-skin] #ds-endnote{margin:10px 0 12px;padding:12px 14px;border-radius:14px;border:1px solid var(--u-hair,rgba(10,10,11,.14));background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);font-size:13.5px;line-height:1.65;word-break:keep-all}html[data-ds-skin] #ds-endnote b{display:block;font-size:14.5px;font-weight:800;margin-bottom:2px}html[data-ds-skin] #ds-endnote a{color:inherit;font-weight:700;text-decoration:underline;text-underline-offset:3px}',
      '#ds-skin-sh .x{width:44px;height:44px;border:0;background:none;color:inherit;display:grid;place-items:center;cursor:pointer}',
      '#ds-skin-sh .opt{display:flex;align-items:center;gap:12px;width:100%;min-height:68px;padding:14px;border:1px solid var(--sk-hair);border-radius:16px;background:var(--sk-surf);color:inherit;font:inherit;text-align:left;text-decoration:none;cursor:pointer;box-sizing:border-box}',
      '#ds-skin-sh .opt .lg{flex:none;display:inline-flex;align-items:baseline;gap:2px;font-style:normal;font-size:24px;font-weight:900;letter-spacing:-.05em;line-height:1}#ds-skin-sh .opt .lg i{display:inline-block;width:.3em;height:.3em;border-radius:50%;background:var(--c)}#ds-skin-sh .opt span{flex:1;display:flex;flex-direction:column}#ds-skin-sh .opt b{font-size:16.5px;font-weight:800}#ds-skin-sh .opt small{font-size:13px;color:var(--sk-mid)}'
    ].join('');
    (document.head || root).appendChild(st);
    root.setAttribute('data-ds-skin', KEY);
    /* 종료 예정 안내(2026-11-19 대표 결정: 이력서 · 스포츠는 30일 뒤 종료 — 「혹시 모르니 30일 노티」): 그 서비스 화면의 탭 줄 위에 늘 보이는 안내 한 칸 */
    if (KEY === 'cv' || KEY === 'workout') {
      var endNote = function () {
        var t = document.querySelector(':is(.ds-tabs,.tabs)[role=tablist]'); if (!t || !t.parentNode) return;
        var n = document.getElementById('ds-endnote');
        if (n && n.nextElementSibling === t) return;
        if (!n) { n = document.createElement('div'); n.id = 'ds-endnote'; n.setAttribute('role', 'note');
          n.innerHTML = '<b>' + ME[1] + '는 2026년 12월 19일에 종료합니다</b>그때까지 지금처럼 쓸 수 있습니다. 남기고 싶은 기록은 <a href="/account.html#backup-card">내 계정의 통합 백업</a>으로 내려받으시길 바랍니다. 종료한 뒤에도 30일 동안은 요청하시면 기록을 내려받을 수 있습니다.<span data-ds-bkwrap="1" style="display:block;margin-top:8px"><button type="button" data-ds-bkmail="1" data-ds-new="2026-11-20" style="font:inherit;font-size:13.5px;font-weight:700;min-height:40px;padding:0 14px;border-radius:12px;border:1px solid var(--u-hair2,currentColor);background:var(--u-surf,transparent);color:inherit;cursor:pointer">백업 파일을 메일로 받기</button><span data-ds-bkmsg="1" role="status" style="display:block;margin-top:6px;font-size:13px"></span></span>'; if (!document.getElementById('ds-bkmail-js')) { var bj = document.createElement('script'); bj.id = 'ds-bkmail-js'; bj.src = '/datasmith-backupmail.js?v=062985671c'; bj.defer = true; document.head.appendChild(bj); } }
        t.parentNode.insertBefore(n, t);
      };
      setInterval(endNote, 1500); setTimeout(endNote, 400);
    }
    function sheet() {
      if (document.getElementById('ds-skin-sh')) return;
      var w = document.createElement('div'); w.id = 'ds-skin-sh'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '서비스 바꾸기');
      w.innerHTML = '<div class="sh"><div class="hd"><b>어디로 가시겠습니까?</b><button type="button" class="x" data-x="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
        + (window.GR && GR.svc ? '<a class="opt gsw-glance" href="/ledger/?go=glance">' + GR.svc('glance', '오늘', '돌봄 소식 · 할 일 · 건강 수첩', false) + '</a>' : '') + SV.filter(function (x) { if (x[0] === 'asset' && x[0] !== KEY && window.DS_WHO && DS_WHO.salimHidden()) return false; return !((x[0] === 'cv' || x[0] === 'workout') && ((Date.now() >= Date.parse('2026-12-19T00:00:00+09:00')) || !(window.DS_ENDING && window.DS_ENDING.ok(x[0])))); }).map(function (x) { var lab = x[0] === 'cv' ? '<p class="endl">종료 예정 서비스 · 2026년 12월 19일</p>' : ''; var inner = window.GR && GR.svc ? GR.svc(x[0], { pet: '반려동물', baby: '태아 · 영유아', senior: '어르신' }[x[0]] || x[1], x[2], x[0] === KEY) : '<span><b>' + x[1] + '</b><small>' + (x[0] === KEY ? '지금 보고 있는 화면' : x[2]) + '</small></span>' + ({ asset: 1, pet: 1, baby: 1 }[x[0]] ? '<span class="glogo gl-s" aria-hidden="true" style="--gl-c:' + ({ pet: '#3C5A73', baby: '#8C4A5E' }[x[0]] || col(x[0])) + '">家<span class="gl-bar">|</span><span class="gl-nm">' + { asset: '가계부', pet: '반려동물', baby: '태아 · 영유아' }[x[0]] + '</span><span class="gl-dot">.</span></span>' : '<em class="lg" aria-hidden="true" style="--c:' + col(x[0]) + '">' + JM[x[0]] + '<i></i>' + jmTag(x[0]) + '</em>');   /* 2026-11-25 대표: 서비스 바꾸기 창도 「家 | 이름.」 로고 */
          return lab + (x[0] === KEY ? '<button type="button" class="opt" data-x="1" aria-current="page">' + inner + '</button>' : '<a class="opt" data-care-direct="1" href="' + x[3] + '">' + inner + '</a>'); }).join('') + '</div>';
      w.addEventListener('click', function (e) { if (e.target === w || (e.target.closest && e.target.closest('[data-x]'))) w.remove(); });
      document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { w.remove(); document.removeEventListener('keydown', esc); } });
      document.body.appendChild(w);
      var f = w.querySelector('.x'); if (f) f.focus();
    }
    var n = 0;
    (function mount() {
      var bar = document.getElementById('ds-cbar');
      if (!bar) { if (++n < 120) setTimeout(mount, 100); return; }
      if (bar.querySelector('.cb-logo')) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'cb-logo'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-label', ME[1] + ' — 다른 서비스로 바꾸기');
      b.style.setProperty('--sk-c', col(KEY)); var GLN = { asset: '가계부', pet: '반려동물', baby: '태아 · 영유아', senior: '어르신', account: '내 계정' }[KEY];
      /* 2026-11-25 리디자인: 가계부 · 다이어리 머리줄 로고는 「家 | 이름.」(점은 서비스 색) — 이력서 · 스포츠는 예전 그대로 */
      if (GLN) { b.classList.add('has-glogo'); b.innerHTML = '<span class="glogo" aria-hidden="true" style="--gl-c:' + col(KEY) + '">家<span class="gl-bar">|</span><span class="gl-nm">' + GLN + '</span><span class="gl-dot">.</span></span>'; } else b.innerHTML = '<span aria-hidden="true">' + (JM[KEY] || ME[1]) + '</span><i aria-hidden="true"></i>' + jmTag(KEY);   /* 2026-11-19 대표 지시: 머리줄 로고만 첫소리 글자로(ㄱㄱㅂ. ㅇㄹㅅ.) — 읽어 주는 이름(aria-label)과 다른 곳의 서비스 이름은 그대로 */
      /* 계정 화면(2026-11-28 대표 「이거 우리 없앴잖아」): 옛 서비스 바꾸기 창 대신 로고를 누르면 「오늘」로 — 이동은 하단바가 맡음 */
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); location.href = '/ledger/?go=glance'; });   /* 2026-11-29 대표 「서비스 바꾸기 창은 없애고 로고 누르면 홈(오늘)으로」 */
      if (KEY === 'account') b.setAttribute('aria-label', '가록 — 오늘로 가기'), b.removeAttribute('aria-haspopup');
      bar.insertBefore(b, bar.firstChild);
      try { new MutationObserver(function () { b.style.setProperty('--sk-c', col(KEY)); }).observe(root, { attributes: true, attributeFilter: ['data-ds-theme'] }); } catch (e) {}
    })();
  } catch (e) {}
})();

/* 내 계정 창(2026-11-19 대표 지시 「이런 식으로 하고 싶어」 — 가계부의 내 계정 창과 같은 모양을 모든 화면에):
   오른쪽 위 내 계정 동그라미를 누르면 이름 · 이메일 아래로 비밀번호 바꾸기 · 플랜 · 알림 설정 · 문의하기 · 약관 · 탈퇴가 한 줄씩 나옵니다.
   새 기능 · 저장 없음 — 각 줄은 내 계정 화면의 그 자리로 갑니다. 되돌리기: 이 묶음 삭제 */
(function () {
  'use strict';
  if (window.DS_ACCOUNT_SHEET) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function me() {
    var o = { name: '', email: '' };
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i); if (!/^sb-.*-auth-token$/.test(k)) continue;
        var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user));
        if (u) { o.email = u.email || ''; var m = u.user_metadata || {}; o.name = m.display_name || m.name || m.full_name || ''; break; }
      }
    } catch (e) {}
    return o;
  }
  function isSuper() { try { var v = JSON.parse(sessionStorage.getItem('ds-is-super') || 'null'); return !!(v && v.ok); } catch (e) { return false; } }
  function css() {
    if (document.getElementById('ds-acsh-css')) return;
    var st = document.createElement('style'); st.id = 'ds-acsh-css';
    st.textContent = '#ds-acsh{position:fixed;inset:0;z-index:2147483200;background:rgba(10,10,11,.45);display:flex;align-items:flex-end;justify-content:center}'
      + '#ds-acsh .sh{width:100%;max-width:480px;max-height:90vh;max-height:90dvh;overflow:auto;background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);border-radius:24px 24px 0 0;padding:0 20px calc(22px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;animation:dsAcUp .25s ease-out both}'
      + '@keyframes dsAcUp{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){#ds-acsh .sh{animation:none}}'
      + '#ds-acsh .hd{position:sticky;top:0;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:22px 0 16px;background:var(--u-surf,#fff)}'
      + '#ds-acsh .who{display:flex;gap:14px;align-items:center;min-width:0}#ds-acsh .av{flex:none;width:56px;height:56px;border-radius:50%;background:var(--u-ink,#1A1A1D);color:var(--u-surf,#fff);display:grid;place-items:center;font-size:22px;font-weight:800}'
      + '#ds-acsh .nm{display:flex;flex-direction:column;gap:3px;min-width:0}#ds-acsh .nm b{font-size:18px;font-weight:800}#ds-acsh .nm span{font-size:14px;color:var(--u-mid,#6B6B6E);overflow-wrap:anywhere}'
      + '#ds-acsh .tag{align-self:flex-start;font-size:12.5px;font-weight:700;border-radius:8px;padding:3px 9px;color:var(--u-acc,#A8432F)!important;background:var(--u-soft,#F3E6E1)}'
      + '#ds-acsh .x svg{width:20px!important;height:20px!important}#ds-acsh .x{flex:none;width:44px;height:44px;border:0;background:none;color:inherit;display:grid;place-items:center;cursor:pointer}'
      + '#ds-acsh .row{display:flex;align-items:center;gap:12px;min-height:56px;padding:12px 4px;border-top:1px solid var(--u-hair,rgba(10,10,11,.1));color:var(--u-ink,#1A1A1D);text-decoration:none;font-size:15.5px}'
      + '#ds-acsh .row .t{flex:1;display:flex;flex-direction:column;min-width:0}#ds-acsh .row b{font-weight:700}#ds-acsh .row small{font-size:13px;color:var(--u-mid,#6B6B6E)}'
      + '#ds-acsh .out{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;margin-top:14px;border-radius:12px;border:1.5px solid rgba(10,10,11,.22);background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);font:inherit;font-size:16px;font-weight:700;cursor:pointer}'
      + '#ds-acsh :is(a,button):focus-visible{outline:2px solid var(--u-ink,#1A1A1D);outline-offset:2px}'
      /* 시안 「내 계정 창」(2026-11-27): 제목 줄 · 프로필 칸 · 아이콘 칸 · 아래 손잡이 */
      + '#ds-acsh .grab{display:block;width:44px;height:5px;border-radius:3px;background:var(--u-hair2,rgba(10,10,11,.18));margin:10px auto 0}#ds-acsh .hd{align-items:center;padding:12px 0 12px}#ds-acsh .hd > b{font-size:19px;font-weight:800}'
      + '#ds-acsh .who{padding:14px;border-radius:18px;background:var(--u-bg,#F3EEE3);margin-bottom:8px}#ds-acsh .x{border:1px solid var(--u-hair2,rgba(10,10,11,.18));border-radius:50%}'
      + '#ds-acsh .row > svg{flex:none;box-sizing:content-box;padding:8px;border-radius:10px;background:var(--u-bg,#F3EEE3)}#ds-acsh .row:first-of-type{border-top:0}#ds-acsh .grp{font-size:12px;font-weight:800;color:var(--u-mid,#6B6B6E);margin:14px 4px 2px}'
      + '#ds-acsh{padding-top:env(safe-area-inset-top,0px)}#ds-acsh .info{margin-top:18px;padding:14px 4px 0;border-top:1px solid var(--u-hair,rgba(10,10,11,.1));font-size:12.5px;line-height:1.7;color:var(--u-mid,#6B6B6E);word-break:keep-all}#ds-acsh .info b{color:var(--u-ink2,#3A3632);font-weight:700}#ds-acsh .info p{margin:0 0 6px}';
    document.head.appendChild(st);
  }
  var IC = { phone: 'M7 2h10v20H7zM11 18h2', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', card: 'M3 6h18v12H3zM3 10h18', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0', help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01', doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10', share: 'M6 12a2.5 2.5 0 1 0 0 .01M18 6a2.5 2.5 0 1 0 0 .01M18 18a2.5 2.5 0 1 0 0 .01M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6', down: 'M12 4v11M7 10l5 5 5-5M5 20h14', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' };
  function ic(k) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[k] + '"/></svg>'; }
  function row(href, k, t, sub) { return '<a class="row" href="' + href + '">' + ic(k) + '<span class="t"><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span><span aria-hidden="true">›</span></a>'; }
  function close() { var w = document.getElementById('ds-acsh'); if (w) w.remove(); }
  function open() {
    if (document.getElementById('ds-acsh')) return;
    css();
    var u = me(), ini = (u.name || u.email || '나').trim().charAt(0).toUpperCase(), mph = '';
    try { var mi = window.DS_FAMILY && DS_FAMILY.meInfo && DS_FAMILY.meInfo(); if (mi) { mph = mi.ph || ''; if (mi.name && mi.name !== '나') u.name = mi.name; var rl = DS_FAMILY.meRole && DS_FAMILY.meRole(); if (rl) u.name = (u.name || '나') + ' · ' + rl; } } catch (eI) {}
    var w = document.createElement('div'); w.id = 'ds-acsh'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '내 계정');
    w.innerHTML = '<div class="sh"><span class="grab" aria-hidden="true"></span><div class="hd"><b>내 계정</b>'
      + '<button type="button" class="x" data-x="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
      + '<a class="who" href="/account.html" style="text-decoration:none;color:inherit"><span class="av" aria-hidden="true"' + (mph ? ' style="overflow:hidden;padding:0"' : '') + '>' + (mph ? '<img src="' + esc(mph) + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block">' : esc(ini)) + '</span><span class="nm"><b>' + esc(u.name || '이름 없음') + '</b><span>' + esc(u.email) + '</span>' + (isSuper() ? '<span class="tag">최고관리자</span>' : '') + '</span></a>'
      + (window.DS_FAMILY && DS_FAMILY.meSheet ? '<a class="row" href="#" data-me-open="1" data-ds-new="2026-12-03">' + ic('user') + '<span class="t"><b>내 프로필</b><small>이름 · 사진</small></span><span aria-hidden="true">›</span></a>' : '')   /* 2026-12-03 대표 「나는 상단 오른쪽 프로필로」 — 가족 칸의 내 칸을 여기로 */
      + row('/account.html', 'gear', '계정 설정', '이메일 · 글자 크기')
      + row('/account.html#share', 'share', '함께 쓰기', '연결한 가족 · 초대')
      + row('/account.html#backup-card', 'down', '통합 백업', '전체 기록 내려받기')
      + (window.DS_WHO && DS_WHO.salimHidden() ? row('/ledger/?go=salim', 'card', '가계부 전체 보기', '수입 · 지출 · 고정비 · 자산') : '')   /* 가계부를 서비스 바꾸기 창에서 뺀 회원(2026-11-28 — /datasmith-who.js) */
      + (false && window.DS_HOMEPROF ? '<a class="row" href="#" data-hp-open="1">' + ic('user') + '<span class="t"><b>우리 가족 구성</b><small>「오늘」에 크게 보일 서비스 고르기</small></span><span aria-hidden="true">›</span></a>' : '')
      + '<a class="row" href="#" data-rp-open="1" data-ds-new="2026-11-28">' + ic('help') + '<span class="t"><b>의견 · 오류 보내기</b><small>지금 보던 화면을 함께 보냄</small></span><span aria-hidden="true">›</span></a>'
      + (window.DS_TOUR1 ? '<a class="row" href="#" data-t1-open="1" data-ds-new="2026-11-29">' + ic('help') + '<span class="t"><b>1분 둘러보기</b><small>예시 기록으로 사용법 익히기</small></span><span aria-hidden="true">›</span></a>' : '')
      + (window.DS_GUIDE ? row('#ds-guide', 'help', '사용법', '처음 쓰는 법부터 단계별 안내') : '')
      /* Android 비공개 테스트 줄은 2026-11-23 대표 「이거 이제 없애야겠다」로 뺌 — 신청 화면(/closed-test/)과 받은 신청은 그대로 둠 */
      + row('/account.html#pw-card', 'user', '비밀번호 변경', '가록 로그인 비밀번호')
      + row('/account.html#notif', 'bell', '알림 설정', '받을 알림 선택')
      + (window.DS_EN_OPEN ? (function () { var en = window.DS_LANG === 'en'; return '<a class="row" href="#" data-ds-lang-to="' + (en ? 'kr' : 'en') + '" data-ds-new="2026-11-25">' + ic('gear') + '<span class="t"><b>Language \u00b7 \uc5b8\uc5b4</b><small>' + (en ? 'English \u2192 \ud55c\uad6d\uc5b4' : '\ud55c\uad6d\uc5b4 \u2192 English') + '</small></span><span aria-hidden="true">›</span></a>'; })() : '')   /* 2026-11-25 언어 바꾸기 */
      + row('/support.html', 'help', '문의하기', 'hello@galog.kr')
      + row('/policies/terms.html', 'doc', '이용약관')
      + row('/policies/privacy.html', 'doc', '개인정보 처리방침')
      + row('/account.html#wd-box', 'doc', '회원 탈퇴', '절차를 확인한 뒤 계정과 기록을 삭제합니다')
      + '<button type="button" class="out" data-out="1">' + ic('out') + '로그아웃</button>'
      /* 2026-11-23 대표 「개인이 출시한 앱이라 신뢰가 떨어질 수 있다」: 운영 정보 · 기록 보호 원칙을 계정 창 맨 아래에 늘 보이게(약관 · 처리방침과 같은 내용만) */
      + '<div class="info"><p><b>가록 운영 정보</b><br>대표자 현기범 · 문의 hello@galog.kr</p><p><b>기록 보호</b><br>기록은 암호화된 연결로 주고받으며, 내가 허락한 사람만 볼 수 있게 제한합니다. 가록은 이용자 기록을 AI 학습에 쓰지 않습니다. 언제든 기록을 파일로 내려받거나 회원 탈퇴로 삭제할 수 있습니다.</p></div></div>';
    w.addEventListener('click', function (e) {
      var t = e.target;
      if (t === w || (t.closest && t.closest('[data-x]'))) return close();
      if (t.closest && t.closest('[data-hp-open]')) { e.preventDefault(); close(); return; }
      if (t.closest && t.closest('[data-me-open]')) { e.preventDefault(); close(); try { window.DS_FAMILY.meSheet(); } catch (eM) {} return; }
      if (t.closest && t.closest('[data-t1-open]')) { e.preventDefault(); close(); try { window.DS_TOUR1.open(); } catch (eT) {} return; }
      if (t.closest && t.closest('[data-rp-open]')) { e.preventDefault(); close(); var go = function () { try { window.DS_REPORT.open(''); } catch (eR) {} }; if (window.DS_REPORT) go(); else { var sc = document.createElement('script'); sc.src = '/datasmith-report.js?v=44e113c976'; sc.onload = go; document.head.appendChild(sc); } return; }
      var a = t.closest && t.closest('a.row');
      if (a) {
        /* 지금 화면이 내 계정이면: 주소 뒤 자리 이름만 바꾸고 다시 읽어, 그 화면이 원래 하던 대로 그 자리를 엽니다 */
        var h = a.getAttribute('href'), hp = h.split('#');
        if (hp[1] && /\/account\.html$/.test(location.pathname) && /\/account\.html$/.test(hp[0])) { e.preventDefault(); close(); location.hash = '#' + hp[1]; location.reload(); return; }
        setTimeout(close, 0); return;
      }
      if (t.closest && t.closest('[data-out]')) {
        var b = document.getElementById('cb-out') || document.getElementById('os-logout');
        close(); if (b) b.click(); else if (window.DS_SIGNOUT) window.DS_SIGNOUT(); else location.href = '/account.html';
      }
    });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
    document.body.appendChild(w);
    var x = w.querySelector('.x'); if (x) try { x.focus(); } catch (e) {}
  }
  window.DS_ACCOUNT_SHEET = open;
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('#ds-cbar a.cb-ic[href$="/account.html"], #ds-pick a.me[href$="/account.html"]') : null;
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); e.stopPropagation(); open();
  }, true);
})();

/* 내 계정 동그라미에 이름 첫 글자(2026-11-20 — 가계부 · 육아와 같게). 이 기기의 로그인 정보에서 이름만 읽고, 못 읽으면 지금 그림 그대로 */
(function () {
  function ini() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (!/^sb-.*-auth-token$/.test(k)) continue; var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (!u) continue; var md = u.user_metadata || {}, n = String(md.display_name || md.full_name || md.name || (u.email || '').split('@')[0] || '').trim(); if (n) return n.charAt(0).toUpperCase(); } } catch (e) {}
    return '';
  }
  function fill() { var a = document.getElementById('cb-acc'), c = ini(); if (!a || !c || a.getAttribute('data-ini') === c) return; a.setAttribute('data-ini', c); a.innerHTML = '<span style="font-size:15px;font-weight:800;line-height:1">' + c.replace(/[<>&"]/g, '') + '</span>'; }
  var n = 0, t = setInterval(function () { fill(); if (++n > 20) clearInterval(t); }, 500);
})();
