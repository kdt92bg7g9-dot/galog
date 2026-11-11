/* DATASMITH Lite Markdown (v2.16.0) — 공지용 경량 마크다운 렌더러
   · 안전: 원문 HTML을 먼저 전부 이스케이프한 뒤 마크다운만 태그로 변환하므로
     임의 HTML/스크립트 주입이 불가능합니다.
   · 지원: ## 제목 · **굵게** · *기울임* · `코드` · ``` 코드블록
     · [링크](URL) (http/https/mailto만 허용) · [문의하기](#chat=billing) 메신저 열기 버튼 · - 목록 / 1. 목록 · > 인용 · --- 구분선
   · 사용법: window.datasmithMd(문자열) → 안전한 HTML 반환 */
(function () {
  "use strict";
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function safeUrl(u) {
    u = String(u == null ? '' : u).trim();
    return /^(https:\/\/|http:\/\/|mailto:)/i.test(u) ? u : '';
  }
  /* t는 이미 이스케이프된 텍스트 */
  function inline(t) {
    var codes = [];
    t = t.replace(/`([^`]+)`/g, function (m, c) { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, label, url) {
      /* [문의하기](#chat=billing) → 메신저(실시간 문의)를 여는 버튼. 유형은 영문 소문자만 */
      var ch = /^#chat(?:=([a-z]{2,12}))?$/.exec(url);
      if (ch) return '<a href="/support.html#chat' + (ch[1] ? '=' + ch[1] : '') + '" class="md-btn" data-chat="' + (ch[1] || '') + '">' + label + '</a>';
      var u = safeUrl(url);
      return u ? '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + label + '</a>' : label;
    });
    t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    t = t.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    t = t.replace(/\u0000(\d+)\u0000/g, function (m, i) { return '<code>' + codes[+i] + '</code>'; });
    return t;
  }
  window.datasmithMd = function (src) {
    var lines = String(src == null ? '' : src).replace(/\r\n?/g, '\n').split('\n');
    var out = [], list = null, quote = null, para = [], inCode = false, code = [];
    function flushPara() { if (para.length) { out.push('<p>' + para.join('<br>') + '</p>'); para = []; } }
    function closeList() { if (list) { out.push('</' + list + '>'); list = null; } }
    function closeQuote() { if (quote) { out.push('<blockquote>' + quote.join('<br>') + '</blockquote>'); quote = null; } }
    function flushAll() { flushPara(); closeList(); closeQuote(); }
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      if (/^\s*```/.test(ln)) {
        if (inCode) { out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>'); code = []; inCode = false; }
        else { flushAll(); inCode = true; }
        continue;
      }
      if (inCode) { code.push(ln); continue; }
      if (!ln.trim()) { flushAll(); continue; }
      var m;
      if ((m = ln.match(/^#{1,3}\s+(.*)$/))) { flushAll(); out.push('<div class="md-h">' + inline(esc(m[1])) + '</div>'); continue; }
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(ln)) { flushAll(); out.push('<hr>'); continue; }
      if ((m = ln.match(/^>\s?(.*)$/))) {
        flushPara(); closeList();
        if (!quote) quote = [];
        quote.push(inline(esc(m[1])));
        continue;
      }
      if ((m = ln.match(/^\s*[-*+]\s+(.+)$/))) {
        flushPara(); closeQuote();
        if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; }
        out.push('<li>' + inline(esc(m[1])) + '</li>');
        continue;
      }
      if ((m = ln.match(/^\s*\d+[.)]\s+(.+)$/))) {
        flushPara(); closeQuote();
        if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; }
        out.push('<li>' + inline(esc(m[1])) + '</li>');
        continue;
      }
      closeList(); closeQuote();
      para.push(inline(esc(ln)));
    }
    if (inCode && code.length) out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>');
    flushAll();
    return out.join('');
  };
})();
