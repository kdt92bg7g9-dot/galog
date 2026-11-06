/* LIVERA 버전 표기 — 모든 LIVERA 페이지 하단에 현재 버전을 표시합니다.
   버전을 올릴 때는 VERSION 파일과 이 파일의 VERSION 값을 함께 갱신하고
   CHANGELOG.md 에 변경 내용을 기록합니다. */
(function () {
  var VERSION = '1.5.1';
  var BUILD_DATE = '2026-11-06';
  function mount() {
    if (document.getElementById('livera-ver')) return;
    var d = document.createElement('div');
    d.id = 'livera-ver';
    d.setAttribute('role', 'note');
    d.setAttribute('style', "text-align:center;padding:18px 12px;font-size:10.5px;letter-spacing:.08em;color:#8E8D8A;font-family:'IBM Plex Sans KR','Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif");
    d.textContent = 'LIVERA v' + VERSION + ' \u00b7 ' + BUILD_DATE;
    document.body.appendChild(d);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
