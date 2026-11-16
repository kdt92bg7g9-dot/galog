/* DATASMITH 서비스 튜토리얼 — Asset · Pet · CV · Business · Workout 공통. 핵심 기능 위주의 짧은 안내.
   · 처음 들어왔을 때 1회 자동 표시(건너뛰기 가능), 이후에는 왼쪽 아래 「?」 버튼과 내 계정 > 튜토리얼에서 다시 볼 수 있습니다.
   · 마지막 장: Business 는 컨설팅 문의(/consulting.html), 그 외 서비스는 커뮤니티·메신저 문의로 안내합니다.
   · 봤는지 여부는 이 기기 브라우저(localStorage 'ds.tour.<서비스>.v1')에만 저장하며 서버로 보내지 않습니다. */
(function () {
  'use strict';
  if (window.DS_SVCTOUR) return;
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  var T = {
 "asset": {
  "name": "Asset",
  "steps": [
   {
    "t": "함께 사용하는 가계부",
    "d": "수입·지출을 적으면 이번 달에 남은 돈을 보여 드리고, 자산을 등록하면 지금 가치와 처분했을 때의 손익을 자동으로 계산해 드립니다. 안내가 실제 화면을 따라 움직이며 보여 드립니다.",
    "url": "/asset/",
    "s": [
     "#ds-tabs"
    ]
   },
   {
    "t": "자산 등록하기",
    "d": "이름·구입가·구입일 같은 정보를 입력하고, 사진이나 영수증도 붙일 수 있습니다. 영수증 글자 읽기는 보조 기능이라 입력된 값이 맞는지 꼭 확인해 주시길 바랍니다.",
    "url": "/asset/assets/new/",
    "s": [
     "main form",
     "main"
    ]
   },
   {
    "t": "가치와 비용 보기",
    "d": "감가상각, 하루 사용 비용, 처분 손익이 자동으로 계산됩니다. 중고 시세 참고 링크와 구독·고정비 금액이 바뀐 이력도 볼 수 있습니다.",
    "url": "/asset/metrics/",
    "s": [
     "main"
    ]
   },
   {
    "t": "많은 자료는 한 번에",
    "d": "자산이 많으면 한꺼번에 등록·수정할 수 있고, 데이터 내보내기로 백업해 둘 수 있습니다. 필요하면 백업 파일로 복원하시길 바랍니다.",
    "url": "/asset/assets/bulk/",
    "s": [
     "main"
    ]
   },
   {
    "t": "함께 쓰기",
    "d": "가족·워크스페이스와 함께 관리하고 자산을 공유할 수 있습니다. 공유 범위는 내가 정합니다.",
    "url": "/asset/settings/",
    "s": [
     "main section",
     "main"
    ]
   }
  ]
 },
 "pet": {
  "name": "Pet",
  "steps": [
   {
    "t": "반려동물의 하루를 기록합니다",
    "d": "접종·건강·식사·산책 기록을 쌓아 일정과 변화를 놓치지 않게 도와드립니다. 진단이 아닌 참고 정보이며, 건강 문제는 수의사와 상담해 주시길 바랍니다. 안내가 실제 화면을 따라 움직이며 보여 드립니다.",
    "click": [
     "#ds-tabs [data-t=\"dash\"]"
    ],
    "s": [
     "#ds-tabs"
    ]
   },
   {
    "t": "반려동물 등록하기",
    "d": "이름·종·성별·체중 같은 기본 정보를 등록하면 모든 기록이 그 아이 기준으로 모입니다.",
    "click": [
     "#ds-tabs [data-t=\"set\"]"
    ],
    "s": [
     "#view"
    ]
   },
   {
    "t": "건강·활동 기록",
    "d": "예방접종, 체중, 건강 기록과 산책(거리·시간), 배변·음수량을 남깁니다. 산책 위치(GPS)는 허용했을 때만 씁니다.",
    "click": [
     "#ds-tabs [data-t=\"input\"]",
     "#ds-hub .ds-hubc[data-i=\"2\"]"
    ],
    "s": [
     "#view"
    ]
   },
   {
    "t": "급여와 알러지 참고 분석",
    "d": "급여한 사료·간식의 성분과 행동 기록을 함께 보고 알러지 의심도를 참고용으로 알려 드립니다. 사료 칼로리도 기록할 수 있습니다.",
    "click": [
     "#ds-tabs [data-t=\"input\"]",
     "#ds-hub .ds-hubc[data-i=\"3\"]"
    ],
    "s": [
     "#view"
    ]
   },
   {
    "t": "함께 쓰기와 통계",
    "d": "공동 보호자와 함께 기록하고, 산책 파티·사진 게시판을 이용할 수 있습니다. 통계·보고서에서 변화를 한눈에 확인하시길 바랍니다.",
    "click": [
     "#ds-tabs [data-t=\"manage\"]"
    ],
    "s": [
     "#ds-hub"
    ]
   }
  ]
 },
 "cv": {
  "name": "CV",
  "steps": [
   {
    "t": "경력을 쌓아 두고 문서로 만듭니다",
    "d": "경력·경험·성과를 기록해 두었다가 필요할 때 목적에 맞는 이력서·포트폴리오 문서로 정리합니다. 안내가 실제 화면을 따라 움직이며 보여 드립니다.",
    "click": [
     "#ds-tabs [data-t=\"dash\"]"
    ],
    "s": [
     "#ds-tabs"
    ]
   },
   {
    "t": "문서 등록·수정",
    "d": "경력·프로젝트·기술 등을 섹션별로 입력하고 언제든 고칠 수 있습니다.",
    "click": [
     "#ds-tabs [data-t=\"input\"]",
     "#ds-hub .ds-hubc[data-i=\"0\"]"
    ],
    "s": [
     "main.main"
    ]
   },
   {
    "t": "PDF 저장·번역",
    "d": "PDF로 저장하거나 인쇄할 수 있고, 영문 자동 번역은 참고용입니다. 공유하기 전에 번역 내용을 직접 확인해 주시길 바랍니다.",
    "click": [
     "#ds-tabs [data-t=\"dash\"]"
    ],
    "s": [
     "main.main"
    ]
   },
   {
    "t": "공유와 보기 권한",
    "d": "문서마다 고유 ID로 공유하고, 초대·보기 코드를 발급하거나 만료·회수할 수 있습니다. 누가 볼 수 있는지는 내가 정합니다.",
    "click": [
     "#ds-tabs [data-t=\"manage\"]",
     "#ds-hub .ds-hubc[data-i=\"0\"]"
    ],
    "s": [
     "main.main"
    ]
   },
   {
    "t": "보기 요청",
    "d": "이력서를 보는 사람이 추가 정보를 요청하면 안내 메일로 알려 드립니다. 요청에 맞춰 내용을 보완해 보시길 바랍니다.",
    "click": [
     "#ds-tabs [data-t=\"manage\"]",
     "#ds-hub .ds-hubc[data-i=\"1\"]"
    ],
    "s": [
     "main.main"
    ]
   }
  ]
 },
 "business": {
  "name": "Business",
  "steps": [
   {
    "t": "매출과 비용을 기록하면 손익이 보입니다",
    "d": "원가와 영업이익을 자동으로 계산해 대시보드로 보여 드립니다. 지출이 많은 항목과 고정비 비중도 함께 보여 줍니다. 세무·회계 자문이 아닌 참고 자료입니다. 안내가 실제 화면을 따라 움직이며 보여 드립니다.",
    "click": [
     ".tabs [data-v=\"dash\"]"
    ],
    "s": [
     ".tabs"
    ]
   },
   {
    "t": "업종 고르고 항목 정하기",
    "d": "카페·식당·프리랜서·1인 사업자 템플릿으로 시작하고, 항목은 직접 추가·수정할 수 있습니다.",
    "click": [
     ".tabs [data-v=\"hub\"]",
     ".hubc[data-v=\"cats\"]"
    ],
    "s": [
     ".card",
     ".tabs"
    ]
   },
   {
    "t": "매출·원가·운영비 입력",
    "d": "날짜와 금액을 입력하면 영업이익(손실)과 원가율, 손익분기점, 월별 추이가 자동으로 계산됩니다. 매달 나가는 고정비는 불러와서 바로 기록하고, 항목이나 메모의 단어를 누르면 그 내역만 모아 볼 수 있습니다.",
    "click": [
     ".tabs [data-v=\"entry\"]"
    ],
    "s": [
     ".card"
    ]
   },
   {
    "t": "재고·고정비·감가상각",
    "d": "재고 회전율과 유통기한·안전재고 알림, 매달 나가는 고정비 한 번에 기록, 자산 감가상각 계산까지 해 줍니다.",
    "click": [
     ".tabs [data-v=\"hub\"]"
    ],
    "s": [
     ".hub"
    ]
   },
   {
    "t": "세금 계산기와 보고서",
    "d": "3.3%·부가세·종합소득세·법인세 계산에는 출처 링크가 함께 나와요(참고용입니다. 중요한 신고는 세무 전문가와 상담하시길 바랍니다). 월간·연간 보고서는 PDF·엑셀로 내보낼 수 있습니다.",
    "click": [
     ".tabs [data-v=\"hub\"]",
     ".hubc[data-v=\"tax\"]"
    ],
    "s": [
     ".card"
    ]
   },
   {
    "t": "거래처·목표·멤버 공유",
    "d": "미수금/미지급금과 기한 알림, 월 목표 달성률을 보고, 초대 코드로 멤버를 초대해 메뉴별 권한을 정할 수 있습니다.",
    "click": [
     ".tabs [data-v=\"hub\"]"
    ],
    "s": [
     ".hub"
    ]
   }
  ]
 },
 "workout": {
  "name": "Workout",
  "steps": [
   {
    "t": "종합 운동 기록 관리",
    "d": "헬스·골프·러닝 등 어떤 운동이든 기록하고, 보고서로 돌아볼 수 있습니다. 의학·건강 상담이 아닌 기록 도구입니다. 안내가 실제 화면을 따라 움직이며 보여 드립니다.",
    "click": [
     ".tabs [data-v=\"dash\"]"
    ],
    "s": [
     ".tabs"
    ]
   },
   {
    "t": "＋ 단추: 운동 기록하기",
    "d": "종목을 고르고 스톱워치를 켜 기록합니다. 헬스는 몸 그림에서 부위를 누르고 운동·무게·횟수를 정하면 세트·휴식을 알려 드립니다. ▶ 버튼을 누르면 YouTube에서 동작 영상을 바로 찾아볼 수 있습니다.",
    "click": [
     ".tabs [data-v=\"input\"]"
    ],
    "s": [
     ".card"
    ]
   },
   {
    "t": "관리 탭: 요일과 기록 방식",
    "d": "운동하는 요일을 고르고, 종목을 추가하시길 바랍니다. 골프 18홀처럼 내 종목의 기록 방식(구간·항목)을 직접 만들 수 있고, 튜토리얼과 미리보기로 먼저 체험합니다.",
    "click": [
     ".tabs [data-v=\"manage\"]"
    ],
    "s": [
     ".wkdays",
     ".sportbar",
     ".card"
    ]
   },
   {
    "t": "보고서 탭",
    "d": "월별 운동 시간·횟수와 종목별 평균·최소·최대를 보고, 「내 보고서 항목」으로 보고 싶은 값과 계산 방식을 직접 정합니다.",
    "click": [
     ".tabs [data-v=\"rep\"]"
    ],
    "s": [
     ".kpis",
     ".card"
    ]
   },
   {
    "t": "설정 탭: 몸 정보 (선택)",
    "d": "동의하고 키·몸무게를 입력하면 예상 소모 칼로리를, 체성분 JSON을 올리면 참고용 분석을 보여 드립니다. 언제든 삭제할 수 있습니다.",
    "click": [
     ".tabs [data-v=\"set\"]"
    ],
    "s": [
     "#bd-h",
     ".card"
    ]
   },
   {
    "t": "관리 → 커뮤니티 (선택)",
    "d": "「관리」 맨 위 「커뮤니티」를 켜면 공개로 정한 운동과 내가 만든 기록 방식을 나누고, 다른 사람의 방식도 불러올 수 있습니다. 기본은 꺼짐입니다.",
    "click": [
     ".tabs [data-v=\"manage\"]",
     ".hubc[data-v=\"com\"]"
    ],
    "s": [
     ".card"
    ]
   }
  ]
 },
 "envelope": {
  "name": "Envelope",
  "steps": [
   {
    "t": "대시보드: 경조사 장부",
    "d": "주고받은 경조사비를 한곳에 기록합니다. 월별로 묶여 보이고, 받은 것과 보낸 것은 색으로 구분됩니다. 입력한 내용은 내 계정에만 저장됩니다. 안내가 실제 화면을 따라 움직이며 보여 드립니다.",
    "click": [".tabs [data-v=\"book\"]"],
    "s": [".tabs"]
   },
   {
    "t": "＋ 단추: 입력 화면",
    "d": "보낸 경조사비·받은 경조사비를 입력합니다. 날짜가 기억나지 않으면 「날짜를 모릅니다」를 체크하시길 바랍니다. 오른쪽 아래 ＋ 버튼으로도 바로 입력할 수 있습니다.",
    "click": [".tabs [data-v=\"prep\"]"],
    "s": [".card"]
   },
   {
    "t": "보고서 탭",
    "d": "월별·관계별로 얼마나 주고받았는지 그래프로 보여 드립니다.",
    "click": [".tabs [data-v=\"dash\"]"],
    "s": [".card"]
   },
   {
    "t": "관리 → 주소록",
    "d": "「관리」에서 사람별 정리·주소록·한 번에 불러오기를 고릅니다. 주소록은 연락처에서 불러오거나 직접 추가해 이름·관계·계좌를 함께 관리합니다.",
    "click": [".tabs [data-v=\"hub\"]", ".hubc[data-v=\"ab\"]"],
    "s": [".card"]
   }
  ]
 },
 "project": {
  "name": "Project",
  "steps": [
   {
    "t": "대시보드: 진행 중인 계획",
    "d": "여행·이사·결혼 준비처럼 오래 걸리는 계획을 한곳에서 봅니다. 앞으로 2주 안에 할 일과 계획마다 진행 막대가 보입니다. 기록은 내 계정에만 저장됩니다.",
    "click": [".tabs [data-v=\"dash\"]"],
    "s": [".tabs"]
   },
   {
    "t": "＋ 단추: 새 계획 만들기",
    "d": "오른쪽 아래 ＋ 단추로 새 계획을 만듭니다. 종류를 고르면 많이 쓰는 할 일과 예산 항목을 미리 채워 드립니다. 필요 없는 것은 지우시면 됩니다.",
    "click": [".tabs [data-v=\"dash\"]"],
    "s": [".card"]
   },
   {
    "t": "관리 탭",
    "d": "진행 중·끝난 계획·보관함을 나눠 보고, 계획을 열거나 보관합니다.",
    "click": [".tabs [data-v=\"hub\"]"],
    "s": [".card"]
   },
   {
    "t": "보고서 탭",
    "d": "마친 할 일, 기한 안에 마친 비율, 쓴 돈과 예산을 모아 보여 드립니다.",
    "click": [".tabs [data-v=\"report\"]"],
    "s": [".card"]
   }
  ]
 }
};
  function svcKey() {
    var m = P.match(/^\/(asset|pet|cv|business|workout|envelope|project)(\/|$)/); return m ? m[1] : null;
  }
  function colors(key) {
    var a = window.DS_SERVICES || [], x = a.filter(function (s) { return s.key === key; })[0] || {}, dk = document.documentElement.getAttribute('data-ds-theme') !== 'light';
    return dk ? (x.dark || '#E3C98F') : (x.light || '#8A5F10');
  }
  /* 서비스 색 위의 글자색: 배경과 대비가 큰 쪽(흰/검)을 고르고, 카드 위 글자로 쓰는 색은 대비 3:1 이상이 되게 밝히거나 어둡힙니다 */
  function rgbOf(h) { h = String(h || '').trim(); var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(h); if (!m) return null; h = m[1]; if (h.length === 3) h = h.replace(/./g, '$&$&'); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  function lum(c) { var f = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function onAcc(hex) { var c = rgbOf(hex); if (!c) return '#111'; return ratio(c, [255, 255, 255]) >= ratio(c, [17, 17, 17]) ? '#fff' : '#111'; }
  function accText(hex, dk) {
    var c = rgbOf(hex); if (!c) return hex; var bg = dk ? [20, 20, 23] : [255, 255, 255], t = dk ? [255, 255, 255] : [0, 0, 0], k = 0, r = c;
    while (ratio(r, bg) < 3.2 && k < 20) { k++; r = c.map(function (v, i) { return Math.round(v + (t[i] - v) * k * 0.05); }); }
    return 'rgb(' + r.join(',') + ')';
  }
  function setAcc(el, k) { var a = colors(k), dk = document.documentElement.getAttribute('data-ds-theme') !== 'light'; el.style.setProperty('--a', a); el.style.setProperty('--ab', onAcc(a)); el.style.setProperty('--at', accText(a, dk)); }
  function css() {
    if (document.getElementById('ds-st-css')) return;
    var s = document.createElement('style'); s.id = 'ds-st-css';
    s.textContent = '#ds-st{position:fixed;inset:0;z-index:2147483600}'
      + '#ds-st .hole{position:fixed;border-radius:10px;box-shadow:0 0 0 9999px rgba(8,8,10,.72);border:1.5px solid var(--a,#E3C98F);transition:all .22s ease;pointer-events:none}#ds-st .hole.none{border-color:transparent;border-radius:0;width:0!important;height:0!important;box-shadow:0 0 0 9999px rgba(8,8,10,.72)}'
      + '#ds-st .c{position:fixed;width:min(360px,calc(100vw - 28px));box-sizing:border-box;background:#141417;color:#F4F3EF;border:1px solid rgba(244,243,239,.2);border-radius:16px;padding:20px 20px 16px;box-shadow:0 16px 48px rgba(0,0,0,.4);font-family:"Pretendard Variable",Pretendard,system-ui,sans-serif}'
      + 'html[data-ds-theme=light] #ds-st .c{background:#fff;color:#1A1A1D;border-color:rgba(10,10,11,.14)}'
      + '#ds-st .k{font-size:10.5px;letter-spacing:.14em;margin-bottom:10px;display:flex;justify-content:space-between;color:var(--at,var(--a))}'
      + '#ds-st .n{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;background:var(--a);color:var(--ab,#111);margin-bottom:10px}'
      + '#ds-st h3{margin:0 0 8px;font-size:17px;line-height:1.4;word-break:keep-all}'
      + '#ds-st .anim{margin:0 0 14px}#ds-st .anim .dsan{max-width:210px}#ds-st button.more{min-height:0;padding:0 2px;border:0;border-radius:0;text-decoration:underline;font-size:12.5px;color:var(--at,var(--a));opacity:1}'
      + '#ds-st p{margin:0;font-size:13.5px;line-height:1.8;opacity:.78;word-break:keep-all}'
      + '#ds-st .bar{display:flex;align-items:center;gap:8px;margin-top:18px}#ds-st .dots{display:flex;gap:5px;flex:1;flex-wrap:wrap}'
      + '#ds-st .dots i{width:6px;height:6px;border-radius:50%;background:rgba(127,127,127,.4)}#ds-st .dots i.on{background:var(--a);width:16px;border-radius:3px}'
      + '#ds-st button{font:inherit;font-size:13px;min-height:42px;padding:0 16px;border-radius:10px;cursor:pointer;border:1px solid rgba(127,127,127,.45);background:none;color:inherit}'
      + '#ds-st button.pri{background:var(--a);border-color:var(--a);color:var(--ab,#111);font-weight:700}#ds-st button.skip{border-color:transparent;opacity:.65;padding:0 8px}'
      + '#ds-st .cs{margin-top:14px;padding:12px;border:1px dashed var(--a);border-radius:12px;font-size:12.5px;line-height:1.7}'
      + '#ds-st .cs button{width:100%;margin-top:8px}'
      + '#ds-st button:focus-visible{outline:2px solid var(--a);outline-offset:2px}'
      + '#ds-help{position:fixed;left:66px!important;right:auto!important;bottom:calc(14px + env(safe-area-inset-bottom));width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;max-width:44px;aspect-ratio:1;box-sizing:border-box;padding:0!important;border-radius:50%!important;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;z-index:2147482000;font:700 16px/1 system-ui,sans-serif;background:#18181B;color:var(--at,var(--a,#E3C98F));border:1.5px solid var(--a,#E3C98F);box-shadow:0 2px 10px rgba(0,0,0,.18);-webkit-tap-highlight-color:transparent}'
      + ''
      + 'html[data-ds-theme=light] #ds-help{background:#fff}@media print{#ds-help{display:none}}';
    document.head.appendChild(s);
  }
  var st = null, RUN = 'ds.tour.run';
  function K(k) { return 'ds.tour.' + k + '.v1'; }
  function get(k) { try { return localStorage.getItem(K(k)); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(K(k), v); } catch (e) {} }
  function clearRun() { try { sessionStorage.removeItem(RUN); } catch (e) {} }
  function norm(p) { return String(p || '').replace(/^\/(?:kr|en)(?=\/|$)/, '').replace(/index\.html$/, '').replace(/\/+$/, '') || '/'; }
  function vis(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  }
  function firstVis(list) { for (var i = 0; list && i < list.length; i++) { var e = document.querySelector(list[i]); if (vis(e)) return e; } return null; }
  function waitVis(list, ms, cb) {
    var t0 = Date.now(), tk = st && st.tk;
    (function poll() {
      if (!st || st.tk !== tk) return;
      var e = firstVis(list); if (e || Date.now() - t0 > ms) return cb(e);
      setTimeout(poll, 120);
    })();
  }
  function end(why) {
    if (!st) return;
    document.removeEventListener('keydown', st.key, true); removeEventListener('resize', st.rs); removeEventListener('scroll', st.rs, true);
    set(st.k, why); clearRun(); st.root.remove(); var h = document.getElementById('ds-help'); st = null; if (h) h.focus();
  }
  function place() {
    if (!st) return;
    var hole = st.hole, card = st.card, vw = innerWidth, vh = innerHeight, M = 14, el = st.el;
    if (el && vis(el)) {
      var r = el.getBoundingClientRect(), p = 6, rh = Math.min(r.height, vh * 0.5);
      hole.className = 'hole';
      hole.style.cssText = 'left:' + (r.left - p) + 'px;top:' + (r.top - p) + 'px;width:' + (r.width + p * 2) + 'px;height:' + (rh + p * 2) + 'px';
      var ch = card.offsetHeight, cw = card.offsetWidth, top, below = vh - (r.top + rh) - p, above = r.top - p;
      if (below >= ch + M) top = r.top + rh + p + 12; else if (above >= ch + M) top = r.top - p - 12 - ch; else top = vh - ch - M;
      card.style.top = Math.max(M, Math.min(top, vh - ch - M)) + 'px';
      card.style.left = Math.min(Math.max(M, r.left + r.width / 2 - cw / 2), vw - cw - M) + 'px';
    } else {
      hole.className = 'hole none'; hole.style.cssText = 'left:50%;top:50%';
      card.style.left = Math.max(M, (vw - card.offsetWidth) / 2) + 'px'; card.style.top = Math.max(M, (vh - card.offsetHeight) / 2) + 'px';
    }
  }
  /* 단계마다 보여 줄 움직이는 그림(datasmith-anim.js) — 단계 순서와 같습니다 */
  var TKO = { asset: '가계부', pet: '반려동물', cv: '이력서', workout: '운동', envelope: '경조사', business: '매출·손익', project: '계획서' };   /* 안내 머리글은 한글 이름으로 */
  var ANIM = { asset: ['tabs', 'form', 'chart', 'list', 'share'], pet: ['tabs', 'form', 'route', 'donut', 'share'], cv: ['doc', 'form', 'pdf', 'lock', 'bell'],
    business: ['tabs', 'list', 'form', 'list', 'chart', 'share'], workout: ['tabs', 'plus', 'calendar', 'chart', 'form', 'share'], envelope: ['list', 'plus', 'chart', 'list'], project: ['tabs', 'plus', 'list', 'chart'] };
  function paint() {
    var t = T[st.k], n = t.steps.length + 1, i = st.i, last = i === n - 1, c = st.card, dots = '';
    for (var j = 0; j < n; j++) dots += '<i' + (j === i ? ' class="on"' : '') + '></i>';
    if (!last) {
      var s = t.steps[i];
      c.innerHTML = '<div class="k"><span>' + (TKO[st.k] || t.name) + '</span><span>' + (i + 1) + ' / ' + n + '</span></div><h3></h3><p></p><div class="bar"><div class="dots">' + dots + '</div><button type="button" class="skip" data-a="skip">건너뛰기</button>' + (i > 0 ? '<button type="button" data-a="prev">이전</button>' : '') + '<button type="button" class="pri" data-a="next">다음</button></div>';
      c.querySelector('h3').textContent = s.t;
      /* 긴 글 대신 움직이는 그림 + 첫 문장만. 나머지는 「자세히」를 누르면 펼쳐집니다(대표 지시 2026-11-12) */
      var pe = c.querySelector('p'), full = String(s.d || ''), cut = full.search(/[.。]\s/), head = cut > 0 && cut < full.length - 2 ? full.slice(0, cut + 1) : full, rest = head === full ? '' : full.slice(cut + 1).trim();
      pe.textContent = head;
      if (rest) { var mo = document.createElement('button'); mo.type = 'button'; mo.className = 'more'; mo.textContent = '자세히'; mo.onclick = function () { pe.textContent = full; mo.remove(); place(); }; pe.appendChild(document.createTextNode(' ')); pe.appendChild(mo); }
      try {
        var an = (ANIM[st.k] || [])[i], sv = (window.DS_SERVICES || []).filter(function (x) { return x.key === st.k; })[0];
        if (an && window.DS_ANIM) { var ad = document.createElement('div'); ad.className = 'anim'; ad.innerHTML = window.DS_ANIM(an, (sv && sv.dark) || '#C3B4F2'); c.insertBefore(ad, c.querySelector('h3')); }
      } catch (e) {}
    } else {
      c.innerHTML = '<div class="k"><span>' + (TKO[st.k] || t.name) + '</span><span>' + n + ' / ' + n + '</span></div><h3>이제 시작해 보시길 바랍니다</h3><p>핵심 기능을 둘러봤습니다. 언제든 왼쪽 아래 「?」 버튼이나 내 계정 &gt; 튜토리얼에서 다시 볼 수 있습니다.</p>'
        + (st.k === 'business'
          ? '<div class="cs"><b>어렵거나 잘 모르겠습니까?</b><br>전문 컨설턴트가 1:1로 도와드리는 컨설팅(맞춤형 시작·데이터 옮기기)이 있습니다. 현재는 Business 서비스에서 받을 수 있습니다. 편하게 문의해 주시길 바랍니다.<button type="button" class="pri" data-a="consult" style="margin-top:8px">컨설팅 문의하기</button></div>'
          : '<div class="cs"><b>사용하다 궁금한 점이 있습니까?</b><br>언제든 편하게 문의해 주시길 바랍니다. 커뮤니티에 질문을 남기거나, 메신저로 바로 문의하실 수 있습니다.<button type="button" class="pri" data-a="community" style="margin-top:8px">커뮤니티에 질문하기</button><button type="button" data-a="messenger">메신저로 문의하기</button></div>')
        + '<div class="bar"><div class="dots">' + dots + '</div><button type="button" data-a="prev">이전</button><button type="button" data-a="done">시작하기</button></div>';
    }
    var f = c.querySelector('[data-a=next],[data-a=done]'); if (f) f.focus({ preventScroll: true });
    place();
  }
  /* 한 단계로 이동: 필요하면 다른 화면(주소)으로 넘어가고, 탭·메뉴를 눌러 실제 화면을 보여 준 뒤 그 자리를 짚어 줍니다 */
  function show(i) {
    var t = T[st.k], x = t.steps[i]; st.i = i; st.tk = (st.tk || 0) + 1; st.el = null;
    if (!x) { st.card.style.visibility = 'visible'; paint(); return; }        // 마지막(컨설팅) 장
    if (x.url && norm(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) !== norm(x.url)) {
      try { sessionStorage.setItem(RUN, JSON.stringify({ k: st.k, i: i, t: Date.now() })); } catch (e) {}
      st.card.innerHTML = '<p style="text-align:center;margin:8px 0">화면을 옮기는 중…</p>'; st.hole.className = 'hole none'; place();
      location.href = x.url; return;
    }
    st.card.style.visibility = 'hidden';
    var tk = st.tk, clicks = (x.click || []).slice();
    (function step() {
      if (!st || st.tk !== tk) return;
      if (!clicks.length) return waitVis(x.s, 4000, function (el) {
        if (!st || st.tk !== tk) return;
        st.el = el; if (el) { try { el.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (e) { el.scrollIntoView(); } }
        st.card.style.visibility = 'visible'; paint();
      });
      var sel = clicks.shift();
      waitVis([sel], 3000, function (b) { if (b) { try { b.click(); } catch (e) {} } setTimeout(step, b ? 350 : 0); });
    })();
  }
  function start(k, auto, at) {
    k = k || svcKey(); if (!k || !T[k] || st) return; css();
    var root = document.createElement('div'); root.id = 'ds-st'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T[k].name + ' 튜토리얼');
    setAcc(root, k); root.innerHTML = '<div class="hole none"></div><div class="c"></div>'; document.body.appendChild(root);
    st = { k: k, i: 0, tk: 0, root: root, hole: root.firstChild, card: root.lastChild, el: null };
    if (auto) set(k, 'seen');   /* 자동 표시는 최초 1번 — 보여 주는 순간 기록(중간에 닫아도 다시 뜨지 않음). ? 버튼으로는 언제든 다시 봄 */
    st.rs = function () { place(); };
    st.key = function (e) { if (e.key === 'Escape') { e.stopPropagation(); end('skipped'); } };
    document.addEventListener('keydown', st.key, true); addEventListener('resize', st.rs); addEventListener('scroll', st.rs, true);
    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-a]'); if (!b) return; var a = b.getAttribute('data-a'), n = T[st.k].steps.length;
      if (a === 'next') show(Math.min(n, st.i + 1)); else if (a === 'prev') show(Math.max(0, st.i - 1));
      else if (a === 'skip') end('skipped'); else if (a === 'done') end('done'); else if (a === 'consult') { set(st.k, 'done'); clearRun(); location.href = '/consulting.html'; } else if (a === 'community') { set(st.k, 'done'); clearRun(); location.href = '/community/'; } else if (a === 'messenger') { set(st.k, 'done'); clearRun(); end('done'); setTimeout(function () { var m = document.getElementById('ds-chat-btn'); if (m) m.click(); else location.href = '/support.html'; }, 200); }
    });
    show(at || 0);
  }
  function loggedIn() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k) || k === 'pet.session.v2') return true; } } catch (e) {} return false; }
  function eligible(k) { if (!k || !T[k] || !loggedIn()) return false; if (k === 'cv' && !/^#\/admin/.test(location.hash)) return false; return true; }
  function blocked() {
    if (document.hidden) return true;
    var list = document.querySelectorAll('#ds-intro,#onb.on,.os-panel.show,.ov,[role=dialog]');
    for (var i = 0; i < list.length; i++) { if (list[i].id !== 'ds-st' && vis(list[i])) return true; }
    return false;
  }
  function init() {
    var k = svcKey(); if (!eligible(k)) return;
    css();
    if (!document.getElementById('ds-help')) {
      var b = document.createElement('button'); b.type = 'button'; b.id = 'ds-help'; b.setAttribute('aria-label', '사용법 튜토리얼 보기'); b.textContent = '?'; setAcc(b, k);
      b.addEventListener('click', function () { start(k); }); document.body.appendChild(b);
    }
    var run = null; try { run = JSON.parse(sessionStorage.getItem(RUN) || 'null'); } catch (e) {}
    if (run && run.k === k && Date.now() - run.t < 60000) { clearRun(); start(k, false, run.i); return; }   // 화면 이동 후 이어서 진행
    /* 처음 들어온 서비스면 자동 시작. 다른 화면(소개·프로필 만들기·동의·팝업)이 떠 있으면 닫힐 때까지 기다렸다가 시작(최대 20분) */
    if (!get(k)) {
      var tries = 0, tm = setInterval(function () {
        if (get(k) || st || ++tries > 800) { clearInterval(tm); return; }
        if (blocked()) return;
        clearInterval(tm); start(k, true);
      }, 1500);
    }
  }
  window.DS_SVCTOUR = { start: start, list: function () { return Object.keys(T).map(function (k) { return { key: k, name: T[k].name }; }); }, reset: function () { Object.keys(T).forEach(function (k) { try { localStorage.removeItem(K(k)); } catch (e) {} }); } };
  if (document.readyState === 'complete') setTimeout(init, 600); else window.addEventListener('load', function () { setTimeout(init, 600); });
})();
