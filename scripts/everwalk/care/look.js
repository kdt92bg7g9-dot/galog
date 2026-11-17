/* Everwalk care records — icons on the menu cards (Add / Manage). Screen-only; no data is read or changed. */
(function () {
  var P = {
    health: 'M3 10h3l2-4 3 8 2-4h4', visits: 'M4 4h12v12H4zM10 7v6M7 10h6', activity: 'M3 14l4-5 3 3 4-6 3 4',
    log: 'M3 10h14a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM7 6c0-1 1-1 1-2M12 6c0-1 1-1 1-2',
    behavior: 'M10 16.5c-3 0-5-1.7-5-3.8 0-2 2.2-3.7 5-3.7s5 1.7 5 3.7c0 2.1-2 3.8-5 3.800zM5.500 7.500a1.300 1.600 0 1 0 0-3.200 1.300 1.600 0 0 0 0 3.200zM14.500 7.500a1.300 1.600 0 1 0 0-3.200 1.300 1.600 0 0 0 0 3.200zM8.500 5a1.300 1.600 0 1 0 0-3.200A1.300 1.600 0 0 0 8.500 5zM11.500 5a1.300 1.600 0 1 0 0-3.200 1.300 1.600 0 0 0 0 3.200z',
    water: 'M10 3s5 5.500 5 9a5 5 0 0 1-10 0c0-3.500 5-9 5-9z', meds: 'M5.500 14.500l9-9a3 3 0 0 1 4.200 4.200l-9 9a3 3 0 0 1-4.200-4.200zM9.800 10.200l4.200 4.200',
    groom: 'M3 4h9a1.500 1.500 0 0 1 1.500 1.500v3A1.500 1.500 0 0 1 12 10H3a1.500 1.500 0 0 1-1.500-1.500v-3A1.500 1.500 0 0 1 3 4zM3.500 10v2M6 10v2M8.500 10v2M11 10v2M12.500 9l4.500 7.500',
    scan: 'M9 3a6 6 0 1 0 0 12A6 6 0 0 0 9 3zM13.500 13.500 17 17', food: 'M10 3c1 3 4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 1 1 2 2 2 0-2-1-3 0-6z',
    bulk: 'M10 3l7 3.500-7 3.500-7-3.500zM3 10l7 3.500 7-3.500M3 13.500 10 17l7-3.500', other: 'M10 16s-6-3.600-6-8a3.200 3.200 0 0 1 6-1.500A3.200 3.200 0 0 1 16 8c0 4.400-6 8-6 8z'
  };
  var RULES = [[/calor/i, 'food', 4], [/ingredient/i, 'scan', 3], [/bulk/i, 'bulk', 5], [/vet|visit/i, 'visits', 1], [/health|weight|vaccin/i, 'health', 0], [/walk|activit/i, 'activity', 2], [/water/i, 'water', 5],
    [/medic|meds/i, 'meds', 1], [/groom|bath/i, 'groom', 3], [/behav/i, 'behavior', 4], [/feed|food|treat/i, 'log', 2]];
  function pick(t) { for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(t)) return RULES[i]; return [0, 'other', 0]; }
  function run() {
    var cs = document.querySelectorAll('.ds-hubc:not([data-ewi])');
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i], b = c.querySelector('b'), r = pick(b ? b.textContent : '');
      c.setAttribute('data-ewi', String(r[2]));
      var s = document.createElement('span'); s.className = 'ew-ic'; s.setAttribute('aria-hidden', 'true');
      s.innerHTML = '<svg width="22" height="22" viewBox="0 0 20 20" fill="none"><path d="' + P[r[1]] + '" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      c.insertBefore(s, c.firstChild);
    }
  }
  var t = 0; run();
  try { new MutationObserver(function () { clearTimeout(t); t = setTimeout(run, 60); }).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
})();
