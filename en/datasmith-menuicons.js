/**/
(function () {
  'use strict';
  if (window.__DS_MI__) return; window.__DS_MI__ = true;
  if (!/^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return;
  var C = '<circle cx="__" cy="__" r="__"/>';
  var P = { /**/
    home: '<path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>',
    add: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    chart: '<path d="M5 20V11M12 20V4M19 20v-6M3 20h18"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1M16 4.6a3.5 3.5 0 0 1 0 6.8M21 20v-1a4 4 0 0 0-3-3.9"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>',
    heart: '<path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z"/><path d="M8 12h2l1.2-2 1.6 4 1.2-2h2"/>',
    hospital: '<path d="M4 21V6l8-3 8 3v15M3 21h18M12 8v6M9 11h6"/>',
    walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2-6 3 2v4M9 11l3-2 3 3 3 1M12 9l-2 5-4 1"/>',
    bowl: '<path d="M3 12h18a9 8 0 0 1-18 0zM8 8c0-1.5 1-2 1-3.5M13 8c0-1.5 1-2 1-3.5"/>',
    paw: '<circle cx="7" cy="9" r="1.8"/><circle cx="12" cy="6.5" r="1.8"/><circle cx="17" cy="9" r="1.8"/><path d="M12 12c-3 0-5 2.2-5 4.2 0 1.500 1.200 2.300 2.600 2.300 1 0 1.600-.500 2.400-.500s1.400.500 2.400.500c1.400 0 2.600-.800 2.600-2.300 0-2-2-4.200-5-4.200z"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    slicker: '<rect x="3" y="4" width="12.5" height="7" rx="2"/><path d="M5.5 11v2.6M8 11v2.6M10.5 11v2.6M13 11v2.6"/><path d="M14 10.5l5.5 9" stroke-width="2.6"/>',   /**/
    pill: '<rect x="2.5" y="8" width="19" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M9.2 9.2l5.6 5.6"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M8 14h8"/>',
    flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
    mail: '<path d="M4 5h16v14H4zM4 7l8 6 8-6"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    archive: '<path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    repeat: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8"/>',
    building: '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/>',
    calc: '<path d="M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    dumbbell: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
    food: '<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8M9 3v8M17 3c-2 2-3 5-3 8h3v10"/>',
    book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6"/>',
    contact: '<path d="M4 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4zM8 4v16M12 9.5a2 2 0 1 0 4 0 2 2 0 0 0-4 0M11 16c.4-1.6 1.6-2.4 3-2.4s2.6.8 3 2.4"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
    dot: '<circle cx="12" cy="12" r="3"/>',
    calendar: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',
    pie: '<path d="M12 3v9h9A9 9 0 1 1 12 3zM15 3.5A9 9 0 0 1 20.5 9H15z"/>',
    won: '<path d="M4 7l3 10 2.5-7 2.5 7 2.5-7L17 17l3-10M3 11h18M4 14h16"/>',
    bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4"/>',
    eye: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/>',
    image: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9.5h.01"/>',
    doc: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7"/>'
  };
  /**/
  var RULES = [
    [/^\ub300\uc2dc\ubcf4\ub4dc$/, 'home'], [/^\uc785\ub825$/, 'add'], [/^\uad00\ub9ac$/, 'sliders'], [/^\ubcf4\uace0\uc11c$/, 'chart'], [/^\ubd84\uc11d$/, 'chart'], [/^\uc124\uc815$/, 'gear'], [/^\uc7a5\ubd80$/, 'book'], [/^\uc0ac\ub78c$/, 'users'], [/^\uc8fc\uc18c\ub85d$/, 'contact'], [/^\uc900\ube44$/, 'calc'], [/^\uae30\ub85d\ud558\uae30$/, 'add'], [/^\uac00\uc838\uc624\uae30$/, 'download'], [/^\ucee4\ubba4\ub2c8\ud2f0$/, 'chat'],
    [/\uadf8\ub8e8\ubc0d|\ubaa9\uc695|\uc591\uce58|\ube57\uc9c8/, 'slicker'], [/^\ud589\ub3d9/, 'paw'], [/Health/, 'heart'], [/\ub0b4\uc6d0|\ubcd1\uc6d0/, 'hospital'], [/\uc0b0\ucc45 \ud30c\ud2f0|\ud30c\ud2f0/, 'flag'], [/\uc0b0\ucc45|\ud65c\ub3d9/, 'walk'], [/\uae09\uc5ec.*\uce7c\ub85c\ub9ac|\uce7c\ub85c\ub9ac/, 'flame'], [/\uae09\uc5ec|\ud589\ub3d9|\uc2dd\ub2e8/, 'bowl'], [/\uc74c\uc218/, 'drop'], [/\ud22c\uc57d/, 'pill'],
    [/\uc131\ubd84/, 'flask'], [/\uc77c\uad04/, 'layers'], [/\ud568\uaed8|\uacf5\uc720|\uba64\ubc84/, 'users'], [/Community/, 'chat'],
    [/\uc139\uc158|\ubaa9\ub85d/, 'list'], [/\uc5f4\ub78c \ucf54\ub4dc|\ucf54\ub4dc/, 'key'], [/\uc815\ubcf4 \uc694\uccad|\uc694\uccad/, 'mail'],
    [/\uc790\uc0b0 \ub4f1\ub85d|\ub4f1\ub85d/, 'plus'], [/\uac00\uce58|\ube44\uc6a9 \ubd84\uc11d|\ubd84\uc11d/, 'trend'], [/\ucc98\ubd84/, 'archive'],
    [/\uac70\ub798\ucc98|\ubbf8\uc218|\ubbf8\uc9c0\uae09/, 'receipt'], [/\ubaa9\ud45c/, 'target'], [/\uace0\uc815\ube44/, 'repeat'], [/\uc7ac\uace0|\uc720\ud1b5/, 'box'], [/\uc790\uc0b0|\uac10\uac00/, 'building'], [/\uc138\uae08|\uacc4\uc0b0/, 'calc'], [/\ud56d\ubaa9/, 'folder'],
    [/\uc6b4\ub3d9|\ub8e8\ud2f4|\uc885\ubaa9|\uae30\ub85d/, 'dumbbell']
  ];
  /**/
  var HRULES = [
    [/\uc54c\ub9bc|\uc548\ub0b4|\uc8fc\uc758|\uacbd\uace0|\uae09\uc99d|\ub298\uc5b4\ub09c|\ub3cc\ub824\ub4dc\ub9ac\uc9c0 \ubabb\ud55c/, 'bell'], [/\uc811\uc885|\uccb4\uc911|\uac74\uac15|\uc54c\ub7ec\uc9c0/, 'heart'], [/\uc190\uc775|\ub9e4\ucd9c|\uc774\uc775|\uc218\uc775|\uae08\uc561|\uacbd\uc870\uc0ac\ube44|\uc138\uae08/, 'won'],
    [/\ube44\uc911|\uadf8\ub798\ud504|\ubd84\ud3ec|\uc21c\uc704|\uc9c0\ucd9c/, 'pie'], [/8\uc8fc|\uc6d4\ubcc4|\uc8fc\ubcc4|\uc77c\uc815|\ucd94\uc774|\uae30\uac04|\ub2ec\ub825|\uc694\uc77c/, 'calendar'], [/\ubd80\uc704|\uc6b4\ub3d9|\uc138\ud2b8|\ub8e8\ud2f4|\uc885\ubaa9/, 'dumbbell'], [/\ucd5c\uadfc/, 'calendar'],
    [/\ucc38\uc11d|\uc0ac\ub78c|\uc9c0\uc778|\uac00\uc871|\uacf5\uc720|\ud568\uaed8|\uba64\ubc84/, 'users'], [/\uc870\ud68c|\ubcf4\uae30 \ucf54\ub4dc|\ucf54\ub4dc/, 'eye'], [/\uc0ac\uc9c4|\uc774\ubbf8\uc9c0|\ucf54\uc2a4|\uc601\uc0c1/, 'image'], [/\ubc31\uc5c5|\ub0b4\ubcf4\ub0b4\uae30|\ub0b4\ub824\ubc1b/, 'download'],
    [/\uc7ac\uace0|\uc720\ud1b5/, 'box'], [/\uace0\uc815\ube44/, 'repeat'], [/\ubaa9\ud45c/, 'target'], [/Settings/, 'gear'], [/\uc694\uc57d|\ud55c\ub208|\ub300\uc2dc\ubcf4\ub4dc/, 'home'], [/\uc0b0\ucc45|\ud65c\ub3d9/, 'walk'], [/\uae09\uc5ec|\uc2dd\ub2e8|\ubb3c|\uc74c\uc218/, 'bowl']
  ];
  function pickH(label) { label = String(label || '').replace(/\s+/g, ' ').trim(); for (var i = 0; i < HRULES.length; i++) if (HRULES[i][0].test(label)) return HRULES[i][1]; var m = pick(label); return m === 'dot' ? 'doc' : m; }
  function pick(label) { label = String(label || '').replace(/\s+/g, ' ').trim(); for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(label)) return RULES[i][1]; return 'dot'; }
  var cache = {};
  function uri(name) {
    if (cache[name]) return cache[name];
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + (P[name] || P.dot) + '</svg>';
    return (cache[name] = 'url("data:image/svg+xml,' + encodeURIComponent(svg).replace(/\(/g, '%28').replace(/\)/g, '%29') + '")');
  }
  function glyph(name) { var g = document.createElement('em'); g.className = 'ds-mi'; g.setAttribute('aria-hidden', 'true'); g.style.setProperty('--mi', uri(name)); return g; }

  function scan() {
    try {
      /**/
      document.querySelectorAll('.ds-hubc:not(.hasmi),.hubc:not(.hasmi)').forEach(function (c) {
        var b = c.querySelector('b'); if (!b) return;
        var t = document.createElement('em'); t.className = 'ds-mit'; t.setAttribute('aria-hidden', 'true'); t.appendChild(glyph(pick(b.textContent)));
        c.insertBefore(t, c.firstChild); c.classList.add('hasmi');
        var ds = c.querySelector('span'); if (ds && !c.title) c.title = (ds.textContent || '').trim();
      });
      /**/
      document.querySelectorAll('.card>h2:not(.hasmh),.card h3.dhd:not(.hasmh),.sec-head h2:not(.hasmh),.panel__title:not(.hasmh),h3.h-sec:not(.hasmh),.ds-fold-h:not(.hasmh)').forEach(function (h) {
        var label = (h.textContent || '').trim(); if (!label || h.querySelector('.ds-mi')) { h.classList.add('hasmh'); return; }
        var g = glyph(pickH(label)); g.className += ' hd'; h.insertBefore(g, h.firstChild); h.classList.add('hasmh');
      });
      /**/
      document.querySelectorAll('.tabs button:not(.hasmi),.ds-tabs button:not(.hasmi)').forEach(function (btn) {
        var label = (btn.textContent || '').trim(); if (!label || btn.querySelector('.ds-mi')) return;
        var g = glyph(pick(label)); g.className += ' tab'; btn.insertBefore(g, btn.firstChild); btn.classList.add('hasmi'); if (label === '입력') btn.classList.add('tab-input'); if (!btn.title) btn.title = label; if (!btn.getAttribute('aria-label')) btn.setAttribute('aria-label', label);
      });
    } catch (e) {}
  }
  var q = 0; function queue() { if (!q) q = (window.requestAnimationFrame || setTimeout)(function () { q = 0; scan(); }, 30); }
  function start() { scan(); try { new MutationObserver(queue).observe(document.body, { childList: true, subtree: true }); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
