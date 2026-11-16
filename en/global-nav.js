/**/
(function () { try { [localStorage, sessionStorage].forEach(function (st) { var ks = [], i, k; for (i = 0; i < st.length; i++) { k = st.key(i); if (/^(moapet|cnc)\./.test(k)) ks.push(k); } ks.forEach(function (o) { var n = o.replace(/^moapet\./, 'pet.').replace(/^cnc\./, 'envelope.'); if (st.getItem(n) === null) st.setItem(n, st.getItem(o)); st.removeItem(o); }); }); } catch (e) {} })();
/**/
window.DS_NUDGE = window.DS_NUDGE || (function () { var who = null; return { take: function (n) { if (!who) who = n; return who === n; }, who: function () { return who; } }; })();
/**/
(function () { try { if (window.top !== window.self) { void window.top.location.href; } } catch (e) { try { document.documentElement.style.display = 'none'; window.top.location = window.self.location; } catch (_) {} } })();
/**/
(function () { try {
  var m = /^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.exec(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')); if (!m) return;
  var r = document.documentElement; r.setAttribute('data-ds-brand', m[1]);
  /**/
  try { new MutationObserver(function () { if (r.getAttribute('data-ds-brand') !== m[1]) r.setAttribute('data-ds-brand', m[1]); }).observe(r, { attributes: true, attributeFilter: ['data-ds-brand'] }); } catch (e) {}
  if (document.querySelector('link[data-ds-brand-css]')) return;
  var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/en/datasmith-brand.css?v=e93487eb7e'; l.setAttribute('data-ds-brand-css', '1');
  (document.head || r).appendChild(l);
} catch (e) {} })();
/**/
(function () { try { if (document.getElementById('ds-motion-js')) return;
  var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/en/datasmith-motion.css?v=6b9428fbf0'; l.id = 'ds-motion-css'; (document.head || document.documentElement).appendChild(l);
  var t = document.createElement('script'); t.id = 'ds-motion-js'; t.src = '/en/datasmith-motion.js?v=6f2bfb2fe5'; t.defer = true; (document.head || document.documentElement).appendChild(t);
} catch (e) {} })();
/**/
window.DS_PEN = window.DS_PEN || function (h) {
  h = h || 34;
  return '<svg class="ds-pen" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="' + h + '" height="' + h + '" role="img" aria-label="DATASMITH" style="display:block;overflow:visible">'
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

/**/
(function () { try { if (document.getElementById('ds-fab-js') || !/^\/(pet|cv|workout|business|envelope|asset)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.id = 'ds-fab-js'; t.src = '/en/datasmith-fab.js?v=65283b49da'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
/**/
(function () { try { if (document.getElementById('ds-mi-js') || !/^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.id = 'ds-mi-js'; t.src = '/en/datasmith-menuicons.js?v=f1e9f77eaf'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
/**/
/**/
window.DS_SERVICES = [
  { key: 'home',  name: 'DATASMITH',       desc: 'Home',                url: '/',                    prefix: '/__home__',        light: '#101822', dark: '#F4F3EF' },
  { key: 'asset', svc: 'asset', cat: 'wealth', logo: 'asset', name: 'Asset', desc: 'Shared household budget', url: '/asset/',    prefix: '/asset', light: '#2B4C7E', dark: '#8FBFE3',
    overview: 'A budgeting service for recording daily income and spending, the things you own and your fixed costs in one place, and viewing them together with your family.',
    purpose: 'See how much came in and went out this month, and what the things you own are worth today, with the basis for each figure.',
    features: ['Income and expense records, monthly summary and category budgets (including fixed costs)', 'Shared budget view (only people you allow, view only)', 'Add and edit assets, attach photos and receipts (text recognition assist)', 'Automatic depreciation, daily cost of use and gain or loss on disposal', 'Reference links for resale prices, history of subscription and fixed-cost changes', 'Add and edit in bulk, export and restore data', 'Sharing with family and workspaces, shared assets, discussion board', 'One-line summary at the top of Home, category share chart (hover for values, tap for the list)'],
    access: ['Starter · 7-day trial', 'Apprentice', 'Artisan', 'Expert', 'Master'], accessNote: 'Starter is a 7-day free trial (all services except Business, once per account). Apprentice, Artisan and Expert let you choose a set number of services depending on the plan, and Master includes every service covered by plans.' },
  { key: 'pet',   svc: 'pet', cat: 'health',   logo: 'pet',   name: 'Pet',   desc: 'Pet life & care', url: '/pet/',      prefix: '/pet',   light: '#0F4A3F', dark: '#7FD1B9',
    overview: 'A pet care service for keeping your pet\'s profile, vaccinations, health, meals and walks in one place and managing them with your family.',
    purpose: 'Daily care records help you keep track of schedules and changes. This is reference information, not a diagnosis. Please consult a veterinarian about any health concerns.',
    features: ['Pet profiles, vaccination, weight and health records, medication records with reminders', 'Grooming records (bathing, teeth, brushing, nail care)', 'Activity records such as walks (distance and route), toileting and water intake', 'Allergy suspicion analysis by ingredient, food calorie records', 'Shared care (co-owners), walk parties and photo board', 'Statistics and reports', 'Quick add (food, water, toileting, walks) with automatic water estimates, allergy sensitivity chart', 'Everwalk walking space (draw a pet who has passed away and walk together again in the fields beyond the rainbow bridge)'],
    access: ['Starter · 7-day trial', 'Apprentice', 'Artisan', 'Expert', 'Master'], accessNote: 'Starter is a 7-day free trial (all services except Business, once per account). Apprentice, Artisan and Expert let you choose a set number of services depending on the plan, and Master includes every service covered by plans.' },
  { key: 'cv',    svc: 'cv', cat: 'social',   logo: 'cv',    name: 'CV',    desc: 'Résumé & portfolio',  url: '/cv/#/admin', prefix: '/cv',    light: '#5F6E1E', dark: '#C0CE7A',
    overview: 'A service for recording your experience, projects and skills by section, and turning them into résumé and portfolio documents you can export.',
    purpose: 'Manage your career history in one place and create a document tailored to each purpose whenever you need it.',
    features: ['Add and edit experience, activities and achievements', 'Save as PDF, print or send by email, automatic English translation (for reference)', 'Share each document with its own ID, issue, expire and revoke invite and view codes', 'View requests and notification emails', 'View history (who viewed and when) with a one-line summary'],
    access: ['Starter · 7-day trial', 'Apprentice', 'Artisan', 'Expert', 'Master'], accessNote: 'Starter is a 7-day free trial (all services except Business, once per account). Apprentice, Artisan and Expert let you choose a set number of services depending on the plan, and Master includes every service covered by plans.' },
  { key: 'workout', svc: 'workout', cat: 'health', name: 'Workout', desc: 'Workout tracking, analysis & community', url: '/workout/', prefix: '/workout', light: '#9A3D2B', dark: '#F0A58F',
    overview: 'A workout tracking service for timing any sport, from gym training to golf and running, with a stopwatch, designing your own recording format for each exercise, and reviewing it in reports. You can also share your formats and workouts with other users if you choose.',
    purpose: 'Record any kind of exercise your own way, from gym training to golf and running, and look back on your records through reports and statistics to build a steady habit. This is a tracking tool, not medical or health advice. Calories and analysis are estimates for reference only.',
    features: ['Find YouTube demonstration videos with the ▶ button for each exercise', 'Tap one large "Done" button per set to record it (no counting, rest reminders included)', 'Choose body parts on a body diagram, browse exercises or add your own', 'Weekly split routines, suggested target reps and rest times from your records, and recovery by body part (for reference)', 'Add your own exercises and design and preview a recording format for each (e.g. strokes, time and distance per hole for 18 holes of golf). Gym training is the default example, with a tutorial.', 'Monthly reports and report fields you define (average, minimum, maximum, total, formulas)', 'Estimated calories burned and body composition records with analysis for reference (optional, separate consent)', 'Share and import recording formats you\'ve made', 'Community (optional): share workouts, likes, advice from verified experts', 'Live rankings and titles (such as "Top of the day"), choose a featured title', 'Export backups and restore', 'One-line summary at the top of the dashboard, last 8 weeks and body part share charts'],
    access: ['Starter · 7-day trial', 'Apprentice', 'Artisan', 'Expert', 'Master'], accessNote: 'Choose the services you use based on your plan. Master includes every service.' },
  { key: 'envelope', svc: 'envelope', cat: 'social', logo: 'envelope', name: 'Envelope', desc: 'Gift ledger for life events', url: '/envelope/', prefix: '/envelope', light: '#94506A', dark: '#D79AAE',
    overview: 'A gift ledger for recording the gift money you\'ve given and received at life events such as weddings, funerals and first birthdays, seeing the history with each person, and using your own records as a reference for the next occasion.',
    purpose: 'Bring life-event records scattered across notebooks and spreadsheets into one place, so you remember who you exchanged gifts with and when, and can prepare for the next occasion with less stress. Typical ranges summarize common practice for reference and are not an official standard. If you wish, you can keep contacts and bank details needed for these occasions in Contacts. They are saved only to your account.',
    features: ['Contacts: keep phone numbers and bank details, add or update in bulk from phone contacts (.vcf) or CSV, delete in bulk with checkboxes', 'Two ledger views, list and two-column (with monthly totals for guests, attended and not attended), and a "Return gift" button to respond to gifts you\'ve received', 'Life-event records (weddings, funerals, first birthdays, birthdays, housewarmings and more): date, name, relationship, amount, form, attendance and note', 'Summary of gifts exchanged with each person and merging duplicate names, Insights tab (charts by month, type and relationship, attendance rate, gifts not yet returned)', 'Gift amount reference: shows your own records, gifts you\'ve received and commonly used ranges together', 'Import all at once by copying and pasting from a spreadsheet, from a CSV file, or with AI conversion (you paste the result yourself)', 'Edit and delete in bulk (undo right after deleting, CSV backup before deleting)', 'Download CSV for spreadsheets, JSON backup and restore', 'One-line summary at the top of Insights, reminders for gifts not yet returned'],
    access: ['Starter · 7-day trial', 'Apprentice', 'Artisan', 'Expert', 'Master'], accessNote: 'Choose the services you use based on your plan. Master includes every service.' },
  { key: 'business', svc: 'business', cat: 'wealth', logo: 'business', name: 'Business', desc: 'Sales, profit & loss by business type', url: '/business/', prefix: '/business', light: '#8A5F10', dark: '#E8B04B', tierOnly: 'business',
    overview: 'A management service for businesses that calculates cost of goods and profit and loss from the sales and costs you record, and shows them on a dashboard. You can add and edit items in templates for each business type.',
    purpose: 'Helps sole proprietors, freelancers and companies see sales and profit at a glance and plan what comes next. This is reference material, not tax or accounting advice. Available on the Business plan only.',
    features: ['Templates by business type (café, restaurant, freelancer, sole proprietor), add and edit your own items', 'Enter sales, cost of goods and operating expenses, with automatic operating profit (loss) and cost ratio', 'Dashboard with break-even point, monthly trends and income statement', 'Ranking of the largest expense items, share of fixed costs, items that increased from last month', 'Inventory: turnover rate, alerts for items near expiry and below safety stock', 'Add fixed costs, load them from the Add tab and record them monthly in one step, separate fixed and variable costs by item', 'Tap a word in an item name or note to see only matching entries (CSV export)', 'Automatic asset depreciation (based on useful life)', 'Tax calculator (Korea: 3.3% withholding, VAT, income tax, corporate tax) with source links and saved results', 'Monthly and annual reports (PDF, Excel, copy summary)', 'Clients, receivables and payables with due-date reminders, monthly sales and profit goals and spending limit progress', 'Member sharing and permissions: invite members with an invite code and set view or edit access for each menu', 'JSON backup and restore', 'One-line summary at the top of the dashboard, expense ranking share chart'],
    access: ['Business plan only'], accessNote: 'Not included in the 7-day free trial. Available once you start the Business plan with a redeem code.' }
];
/**/
window.DS_CATS = [
  { key: 'wealth', name: 'Wealth', ko: 'Wealth', desc: 'Assets, sales and profit records' },
  { key: 'health', name: 'Health', ko: 'Health', desc: 'Care records for yourself and your pets' },
  { key: 'social', name: 'Social', ko: 'Social life', desc: 'Life events and career records' }
];
window.DS_GROUPS = function (list) {
  list = (list || window.DS_SERVICES).filter(function (x) { return x.key !== 'home'; });
  var out = window.DS_CATS.map(function (c) { return { cat: c, items: list.filter(function (x) { return x.cat === c.key; }) }; }).filter(function (g) { return g.items.length; });
  var rest = list.filter(function (x) { return !x.cat; }); if (rest.length) out.push({ cat: null, items: rest });
  return out;
};
/**/
window.DS_LOGO = (function () {
  var R = { home: 8.92, asset: 14.88, pet: 12.8, cv: 11.8, business: 17.44, workout: 17.28, envelope: 18.16 };      
  var PNG = {};                                                    
  
  var LOGO_REV = '20261112a';
  function file(k, theme) { return '/brand/' + (k === 'home' ? 'datasmith' : k) + '-' + theme + (PNG[k] ? '.png' : '.svg') + '?v=' + LOGO_REV; }
  /**/
  /**/
  /*PIC-START*/var PIC = {"asset":["fM10 2 H90 Q98 2 98 10 V80 Q98 88 90 88 H10 Q2 88 2 80 V10 Q2 2 10 2 Z","fM14 88 H32 V100 H14 Z","fM68 88 H86 V100 H68 Z","cM15 15 H85 V75 H15 Z","fM22 22 H78 V68 H22 Z","cM41 45 a15 15 0 1 0 30 0 a15 15 0 1 0 -30 0 Z","fM50 45 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 Z","cM30 36 H37 V54 H30 Z"],"pet":["fM50 46 C67 46 82 61 82 76 C82 91 67 93 50 87 C33 93 18 91 18 76 C18 61 33 46 50 46 Z","fM9 36 a11 12 0 1 0 22 0 a11 12 0 1 0 -22 0 Z","fM27 15 a11.5 13 0 1 0 23 0 a11.5 13 0 1 0 -23 0 Z","fM50 15 a11.5 13 0 1 0 23 0 a11.5 13 0 1 0 -23 0 Z","fM69 36 a11 12 0 1 0 22 0 a11 12 0 1 0 -22 0 Z"],"cv":["fM8 0 H60 L90 30 V100 H8 Z","cM62 9 L81 28 H62 Z","cM25 40 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 Z","cM20 68 C20 53 48 53 48 68 V70 H20 Z","cM56 46 H78 V54 H56 Z","cM56 62 H78 V70 H56 Z","cM20 80 H78 V88 H20 Z"],"workout":["fM0 30 H13 V70 H0 Z","fM17 12 H36 V88 H17 Z","fM36 41 H64 V59 H36 Z","fM64 12 H83 V88 H64 Z","fM87 30 H100 V70 H87 Z"],"envelope":["fM0 36 L50 64 L100 36 V100 H0 Z","fM20 0 H80 V40 L50 57 L20 40 Z","cM40 22 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 Z"],"business":["fM12 0 H88 L100 30 A16.7 12 0 0 1 66.7 30 A16.7 12 0 0 1 33.3 30 A16.7 12 0 0 1 0 30 Z","fM10 47 H90 V100 H10 Z","cM20 57 H48 V80 H20 Z","cM58 57 H80 V100 H58 Z"]};/*PIC-END*/
  var GL = PIC, SLASH = 'M28 0 H44 L16 100 H0 Z', mid = 0;
  function pic(k, fill) {   /**/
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
    if (k === 'home') return '<img src="/en/brand/mark.svg?v=' + LOGO_REV + '" alt="DATASMITH" style="display:block;height:' + Math.round(h * 1.75) + 'px;width:' + Math.round(h * 1.75) + 'px">';
    if (!R[k] && !PNG[k]) return '<b style="font-size:' + Math.round(h * 0.8) + 'px;letter-spacing:.02em">' + nm + '</b>';
    var alt = k === 'home' ? 'DATASMITH' : nm;
    if (PNG[k]) return '<img src="' + file(k, theme) + '" alt="' + alt + '" style="display:block;height:' + h + 'px;width:auto">';
    return '<span style="display:inline-block;position:relative;overflow:hidden;vertical-align:middle;height:' + h + 'px;width:' + (h * R[k]).toFixed(1) + 'px">'
      + '<img src="' + file(k, theme) + '" alt="' + alt + '" style="position:absolute;max-width:none;display:block;height:' + (h * 2.2).toFixed(1) + 'px;width:auto;left:' + (-h * 0.6).toFixed(1) + 'px;top:' + (-h * 0.6).toFixed(1) + 'px"></span>';
  }
  /**/
  function bare(k, h) {
    if (k === 'home' || !PIC[k]) return '<i class="ds-slash" aria-hidden="true" style="height:' + h + 'px;width:' + (h / 2).toFixed(1) + 'px"></i>';
    var sv = (window.DS_SERVICES || []).filter(function (x) { return x.key === k; })[0] || {}, w = 154;
    return '<svg class="ds-bare" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' 100" height="' + h + '" width="' + (h * w / 100).toFixed(1) + '" role="img" aria-label="' + (sv.name || k) + '" style="display:block;overflow:visible"><path class="sl" fill="' + (sv.dark || '#C3B4F2') + '" d="' + SLASH + '"/><g transform="translate(54 0)">' + pic(k, 'currentColor') + '</g></svg>';
  }
  return { html: html, file: file, mark: mark, bare: bare };
})();
/**/
(function () { /**/
  window.DS_NAME_FIX = function (t) {
    if (t == null) return t;
    return String(t)
      .replace(/R[ÉE]SUM[ÉE]\s*ARCHIVE/gi, 'CV').replace(/LIVFOLIO/gi, 'Asset').replace(/MOAPET/gi, 'Pet')
      .replace(/LIVERA\s*OS/gi, 'DATASMITH').replace(/LIVERA/gi, 'DATASMITH')
      .replace(/(^|[^A-Za-z])business(?=\s*\uc774\uc6a9)/g, '$1Business')
      .replace(/(\ub4f1\uae09\uc774?\s*)(free|plus|premium|elite|master|business|super)(?![A-Za-z])/gi, function (m, a, t) { return a + t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(); })
      .replace(/(^|[^A-Za-z0-9_\/.@-])(free|plus|premium|elite|master|super)(?![A-Za-z0-9_\/@-])/g, function (m, a, t) { return a + t.charAt(0).toUpperCase() + t.slice(1); })
      .replace(/DATASMITH\s+DATASMITH/g, 'DATASMITH');
  };
})();
(function () { try { if (!sessionStorage.getItem('ds.sv')) { sessionStorage.setItem('ds.sv', '1'); var l = localStorage.getItem('ds.last'); if (l) localStorage.setItem('ds.prev', l); localStorage.setItem('ds.last', String(Date.now())); } } catch (e) {} })();
/**/
/**/
(function () { try { if (!document.getElementById('ds-beta-js')) { var bt = document.createElement('script'); bt.id = 'ds-beta-js'; bt.src = '/en/datasmith-beta.js?v=52a872afd0'; bt.defer = true; document.head.appendChild(bt); } } catch (e) {} })();
(function () { try { if (!/^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-chat-js')) { var ch = document.createElement('script'); ch.id = 'ds-chat-js'; ch.src = '/en/datasmith-chat.js?v=8cec527846'; ch.defer = true; document.head.appendChild(ch); } } catch (e) {} })();
/**/
(function () { try { if (!/^\/(admin-|policies\/|login)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-cs-js')) { var cs = document.createElement('script'); cs.id = 'ds-cs-js'; cs.src = '/en/datasmith-consent.js?v=eadaa29223'; cs.defer = true; document.head.appendChild(cs); } } catch (e) {} })();
/**/
/**/
(function () { try { if (!window.DS_ANIM && !document.getElementById('ds-an-js')) { var an = document.createElement('script'); an.id = 'ds-an-js'; an.src = '/en/datasmith-anim.js?v=d1957aa81d'; document.head.appendChild(an); } } catch (e) {} })();
/**/
(function () { try { if (!document.getElementById('ds-ia-js')) { var ia = document.createElement('script'); ia.id = 'ds-ia-js'; ia.src = '/en/datasmith-inapp.js?v=07f5b38c55'; document.head.appendChild(ia); } } catch (e) {} })();
/**/
/**/
(function () { try { if (/^\/(index\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-qa-js')) { var qj = document.createElement('script'); qj.id = 'ds-qa-js'; qj.src = '/en/datasmith-qa.js?v=83d085ae4f'; qj.defer = true; document.head.appendChild(qj); } } catch (e) {} })();
(function () { try { if (!document.getElementById('ds-nudge-js')) { var nd = document.createElement('script'); nd.id = 'ds-nudge-js'; nd.src = '/en/datasmith-nudge.js?v=b6895158b6'; nd.defer = true; document.head.appendChild(nd); } } catch (e) {} })();
/**/
(function () { try { if (!document.getElementById('ds-sync-js')) { var sy = document.createElement('script'); sy.id = 'ds-sync-js'; sy.src = '/en/datasmith-sync.js?v=e481975169'; sy.defer = true; document.head.appendChild(sy); } } catch (e) {} })();
(function () { try { if (!document.getElementById('ds-live-js')) { var lv = document.createElement('script'); lv.id = 'ds-live-js'; lv.src = '/en/datasmith-live.js?v=1137acf16d'; lv.defer = true; document.head.appendChild(lv); } } catch (e) {} })();
/**/
(function () { try { if (!document.getElementById('ds-datefmt-js') && !/^\/asset(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) { var df = document.createElement('script'); df.id = 'ds-datefmt-js'; df.src = '/en/datasmith-datefmt.js?v=3aa79eacac'; df.defer = true; document.head.appendChild(df); } } catch (e) {} })();   /**/
(function () { try { if (!document.getElementById('ds-new-js')) { var nw = document.createElement('script'); nw.id = 'ds-new-js'; nw.src = '/en/datasmith-new.js?v=f5f94d1547'; nw.defer = true; document.head.appendChild(nw); } } catch (e) {} })();   /**/
(function () { try { if (!document.getElementById('ds-hubfreq-js')) { var hf = document.createElement('script'); hf.id = 'ds-hubfreq-js'; hf.src = '/en/datasmith-hubfreq.js?v=289b7d2a49'; hf.defer = true; document.head.appendChild(hf); } } catch (e) {} })();
(function () { try { if (!document.getElementById('ds-sh-js')) { var sh = document.createElement('script'); sh.id = 'ds-sh-js'; sh.src = '/en/datasmith-shield.js?v=3faef03d23'; document.head.appendChild(sh); } } catch (e) {} })();
/**/
(function () { try { if (!/^\/(admin-|policies\/|login)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !window.DS_GUARD && !document.getElementById('ds-gd-js')) { var gd = document.createElement('script'); gd.id = 'ds-gd-js'; gd.src = '/en/datasmith-guard.js?v=3dad968d4d'; gd.defer = true; document.head.appendChild(gd); } } catch (e) {} })();
/**/
(function () { try { if (/^\/(datasmith-(asset|pet|cv|workout|business|envelope)(\/|$)|account\.html|welcome\.html|support\.html|index\.html$|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-hp-js')) { var hp = document.createElement('script'); hp.id = 'ds-hp-js'; hp.src = '/en/datasmith-help.js?v=97232db3f1'; hp.defer = true; document.head.appendChild(hp); } } catch (e) {} })();
/**/
(function () { try {
  var raf = 0;
  function calc() { raf = 0; var b = 0; var els = document.querySelectorAll('.ds-beta-note,#ds-adminlink'); for (var i = 0; i < els.length; i++) { var r = els[i].getBoundingClientRect(); if (r.height > 0 && r.bottom > b) b = r.bottom; } document.documentElement.style.setProperty('--ds-note-vis', Math.max(0, Math.round(b)) + 'px'); }
  function sched() { if (!raf) raf = requestAnimationFrame(calc); }
  window.addEventListener('scroll', sched, { passive: true }); window.addEventListener('resize', sched);
  function start() { try { new MutationObserver(sched).observe(document.body, { childList: true }); } catch (e) {} sched(); setTimeout(sched, 800); setTimeout(sched, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
} catch (e) {} })();
/**/
(function () { try { if (!/^\/(admin-|login|signup|policies\/|reset|auth|dormant)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-al-js')) { var al = document.createElement('script'); al.id = 'ds-al-js'; al.src = '/en/datasmith-adminlink.js?v=6d5261c068'; al.defer = true; document.head.appendChild(al); } } catch (e) {} })();
/**/
(function () { try { if (!/^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-rs-js')) { var rs = document.createElement('script'); rs.id = 'ds-rs-js'; rs.src = '/en/datasmith-restrict.js?v=5b75938704'; rs.defer = true; document.head.appendChild(rs); } } catch (e) {} })();
/**/
(function () { try { if (!/^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-te-js')) { var te = document.createElement('script'); te.id = 'ds-te-js'; te.src = '/en/datasmith-trial-end.js?v=bd65c26928'; te.defer = true; document.head.appendChild(te); } } catch (e) {} })();
/**/
(function () { try { if (/^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) && !document.getElementById('ds-fb-js')) { var fb = document.createElement('script'); fb.id = 'ds-fb-js'; fb.src = '/en/datasmith-feedback.js?v=e4c008ff3c'; fb.defer = true; document.head.appendChild(fb); } } catch (e) {} })();
(function () { try { if (!window.DS_RATELIMIT && !document.getElementById('ds-rl-js')) { var rl = document.createElement('script'); rl.id = 'ds-rl-js'; rl.src = '/en/datasmith-ratelimit.js?v=8882971905'; document.head.appendChild(rl); } } catch (e) {} })();
(function () { try { if (!window.DS_SAVEGUARD && !document.getElementById('ds-sg-js')) { var sg = document.createElement('script'); sg.id = 'ds-sg-js'; sg.src = '/en/datasmith-saveguard.js?v=470b257442'; document.head.appendChild(sg); } } catch (e) {} })();
(function () { try { if (!window.DS_LEGAL_LINKS && !document.getElementById('ds-links-js')) { var lk = document.createElement('script'); lk.id = 'ds-links-js'; lk.src = '/en/datasmith-links.js?v=2b2e6ff091'; document.head.appendChild(lk); } } catch (e) {} })();
(function () { try { if (!window.DS_LANG_READY && !document.getElementById('ds-lang-js')) { var lg = document.createElement('script'); lg.id = 'ds-lang-js'; lg.src = '/en/datasmith-lang.js?v=3d0419a71e'; document.head.appendChild(lg); } } catch (e) {} })();   /**/
(function () { try { if (!window.DS_THEME && !document.getElementById('ds-theme-js')) { var th = document.createElement('script'); th.id = 'ds-theme-js'; th.src = '/en/datasmith-theme.js?v=2e6dedc672'; document.head.appendChild(th); } } catch (e) {} })();
(function () { try { if (document.getElementById('ds-st-js') || window.DS_SVCTOUR) return; var t = document.createElement('script'); t.id = 'ds-st-js'; t.src = '/en/service-tour.js?v=30b0decadf'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (document.getElementById('ds-eng-js') || window.DS_ENGAGE) return; var t = document.createElement('script'); t.id = 'ds-eng-js'; t.src = '/en/datasmith-engage.js?v=8c6690ab34'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (document.getElementById('ds-intro-js')) return; var s = document.createElement('script'); s.id = 'ds-intro-js'; s.src = '/en/service-intro.js?v=db5c3a86ef'; s.defer = true; document.head.appendChild(s); } catch (e) {} })();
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
/**/
(function () {
  var SB_URL = 'https://ocxnznvfunoorxyrfjnl.supabase.co';
  var SB_KEY = 'sb_publishable_OEBxeOKQNSVPp-UZSnmEXQ_xT19C1-9';
  var FONT = "'Pretendard Variable',Pretendard,'Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif";

  /**/
  if (!document.getElementById('ds-tokens')) {
    var css = document.createElement('style');
    css.id = 'ds-tokens';
    css.textContent = [
      "@import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css');",
      "html{--ds-nav-font:" + FONT + ";--ds-gnav-h:0px}",
      "html,body,button,input,select,textarea{font-family:" + FONT + " !important}"
    ].join('\n');
    document.head.appendChild(css);
  }

  /**/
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

  /**/
  var bn = null, bnWanted = false, lastBnKey = undefined, bnRetry = 0;
  /**/
  var bnCollapsed, bnChip = null;
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function decideBn() {
    if (bnCollapsed !== undefined) return;
    var first = true;
    try { first = localStorage.getItem('ds.freebn.d') !== todayKey() && window.DS_NUDGE.take('plan'); if (first) localStorage.setItem('ds.freebn.d', todayKey()); } catch (e) {}
    bnCollapsed = !first;
  }
  /**/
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
      if (!t.classList.contains('ds-fb-fold')) { t.classList.add('ds-fb-fold'); t.setAttribute('role', 'button'); t.tabIndex = 0; t.setAttribute('aria-label', 'Show Starter plan details'); }
      return true;
    }
    var bar = document.getElementById('ds-cbar');
    if (bar) {
      if (!document.getElementById('ds-cb-tier')) {
        var b = document.createElement('button'); b.type = 'button'; b.id = 'ds-cb-tier'; b.setAttribute('aria-label', 'Show Starter plan details'); b.textContent = 'Starter';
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
    decideBn();
    bnWanted = true;
    if (bnCollapsed) {
      if (bn && bn.parentNode) bn.parentNode.removeChild(bn);
      document.body.classList.remove('ds-has-banner');
      document.documentElement.style.setProperty('--ds-banner-h', '0px');
      if (attachFold()) { if (bnChip && bnChip.parentNode) bnChip.parentNode.removeChild(bnChip); return; }
      if (!bnChip) {   
        bnChip = document.createElement('button');
        bnChip.id = 'ds-freebn-chip'; bnChip.type = 'button';
        bnChip.setAttribute('aria-label', 'Show Starter plan details');
        bnChip.innerHTML = 'Starter<span aria-hidden="true"> ▾</span>';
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
      bn.innerHTML = '<span class="fb-badge">Starter</span>'
        + '<div class="fb-txt"><b>You\'re on the Starter plan.</b>'
        + '<span class="fb-sub">Some services and features aren\'t available. Upgrade your plan to use every feature.</span></div>'
        + '<a class="fb-btn" href="/account.html#plans">Upgrade plan</a>'
        + '<button type="button" class="fb-x" aria-label="Collapse notice">Hide ▴</button>';
      bn.querySelector('.fb-x').addEventListener('click', function () { bnCollapsed = true; ensureBn(); });
    }
    if (!bn.parentNode) document.body.appendChild(bn);
    document.body.classList.add('ds-has-banner');
    layoutBn();
    setTimeout(layoutBn, 800); setTimeout(layoutBn, 2000);   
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
      /**/
      if (!rs[0] || rs[0].error) { if (++bnRetry <= 3) { lastBnKey = undefined; setTimeout(function () { evalBanner(curSess); }, 2500); } return; }
      bnRetry = 0;
      var m = rs[0].data;
      var paid = !!(m && m.tier && m.tier !== 'free' && (m.status === 'active' || m.status === 'grandfathered'));
      if (paid) { hideBn(); return; }
      /**/
      if (!m || !m.tier) {
        Promise.resolve(sb.rpc('biz_family_state')).then(function (f) { if (f && !f.error && f.data && f.data.member) hideBn(); else ensureBn(); }).catch(function () { ensureBn(); });
        return;
      }
      ensureBn();
    }).catch(function () { /**/ });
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
      "#ds-cb-tier{flex:0 0 auto;font:600 10px/1 " + FONT + ";letter-spacing:.1em;padding:3px 8px;background:none;border:1px solid #E3C98F;color:#E3C98F;cursor:pointer;white-space:nowrap}#ds-cb-tier:after{content:' ▾';font-size:9px}",
      "html[data-ds-themed=\"1\"][data-ds-theme=\"light\"] #ds-cb-tier{color:#8A5F10;border-color:#8A5F10}",
      "#ds-freebn .fb-x{flex:0 0 auto;font:inherit;font-size:11px;min-height:36px;min-width:44px;padding:0 8px;background:none;border:0;color:inherit;opacity:.7;cursor:pointer;white-space:nowrap}",
      "#ds-freebn-chip{position:fixed;right:10px;top:calc(var(--ds-chip-top,44px) + 6px);z-index:84;min-height:30px;padding:0 12px;border-radius:15px;border:1px solid rgba(227,201,143,.6);background:rgba(10,10,11,.88);color:#E3C98F;font:700 10.5px/1 " + FONT + ";letter-spacing:.14em;cursor:pointer}",
      "html[data-ds-themed=\"1\"][data-ds-theme=\"light\"] #ds-freebn-chip{background:rgba(255,255,255,.92);color:#8A5F10;border-color:rgba(138,95,16,.5)}",
      "@media (max-width:560px){#ds-freebn .fb-x{align-self:flex-end;min-height:32px}}",
      "@media (max-width:560px){#ds-freebn{flex-direction:column;align-items:stretch;gap:8px;padding:10px 14px calc(10px + env(safe-area-inset-bottom))}#ds-freebn .fb-btn{width:100%;min-height:42px}}"
    ].join('\n');
    document.head.appendChild(css);
  })();

  /**/
  var sb = null, last = undefined, curSess = null;
  function start() {
    try { sb = window.supabase.createClient(SB_URL, SB_KEY); } catch (e) { return; }
    sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); welcome(); }).catch(function () {});
    try { sb.auth.onAuthStateChange(function (_e, session) { sync(session); }); } catch (e) {}
    setInterval(function () {                       
      sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); }).catch(function () {});
    }, 8000);
    setInterval(function () {                       
      lastBnKey = undefined; evalBanner(curSess);
    }, 45000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        sb.auth.getSession().then(function (r) { sync(r && r.data && r.data.session); }).catch(function () {});
        lastBnKey = undefined; evalBanner(curSess);
      }
    });
  }
  /**/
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
        var ov = document.createElement('div'); ov.id = 'ds-mfa-gate'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Two-step verification');
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:#0A0A0B;color:#F4F3EF;display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit';
        ov.innerHTML = '<div style="width:100%;max-width:380px;border:1px solid rgba(244,243,239,.28);border-radius:18px;padding:26px 22px;background:#141417">'
          + '<h2 style="margin:0 0 6px;font-size:17px;font-weight:700">Two-step verification</h2>'
          + '<p style="margin:0 0 14px;font-size:13px;line-height:1.7;color:#A9A8A3">Two-step verification is on for this account. Enter the 6-digit code shown in your authenticator app.</p>'
          + '<input id="ds-mfa-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="6-digit verification code" style="width:100%;box-sizing:border-box;font:inherit;font-size:22px;letter-spacing:.4em;text-align:center;padding:12px;border-radius:12px;background:transparent;color:#F4F3EF;border:1px solid rgba(244,243,239,.3)">'
          + '<p id="ds-mfa-msg" role="alert" style="min-height:1.5em;margin:10px 0 0;font-size:12.5px;color:#FF9B8F"></p>'
          + '<div style="display:flex;gap:8px;margin-top:10px"><button type="button" id="ds-mfa-out" style="flex:1;font:inherit;font-size:13px;font-weight:600;min-height:46px;border-radius:12px;border:1px solid rgba(244,243,239,.3);background:transparent;color:#F4F3EF;cursor:pointer">Log out</button>'
          + '<button type="button" id="ds-mfa-ok" style="flex:1;font:inherit;font-size:13px;font-weight:700;min-height:46px;border-radius:12px;border:0;background:#F4F3EF;color:#0A0A0B;cursor:pointer">Verify</button></div></div>';
        (document.body || document.documentElement).appendChild(ov);
        var inp = ov.querySelector('#ds-mfa-code'), msg = ov.querySelector('#ds-mfa-msg'), busy = false;
        try { inp.focus(); } catch (e) {}
        function go() {
          var c = String(inp.value || '').replace(/\D/g, ''); if (busy) return;
          if (c.length !== 6) { msg.textContent = 'Enter the 6-digit code.'; return; }
          busy = true; msg.style.color = '#A9A8A3'; msg.textContent = 'Verifying…';
          sb.auth.mfa.listFactors().then(function (f) {
            var l = ((f && f.data && f.data.totp) || []).filter(function (x) { return x.status === 'verified'; });
            if (!l.length) throw new Error('nofactor');
            return sb.auth.mfa.challenge({ factorId: l[0].id }).then(function (ch) {
              if (ch.error) throw ch.error;
              return sb.auth.mfa.verify({ factorId: l[0].id, challengeId: ch.data.id, code: c });
            });
          }).then(function (v) {
            if (v && v.error) throw v.error;
            msg.style.color = '#8FE3B0'; msg.textContent = 'Verified'; setTimeout(function () { location.reload(); }, 300);
          }).catch(function (e) {
            busy = false; msg.style.color = '#FF9B8F'; inp.value = ''; try { inp.focus(); } catch (e2) {}
            msg.textContent = e && e.message === 'nofactor' ? 'We couldn\'t find a registered authenticator app. Log out and log in again.' : 'That code doesn\'t match. Try again.';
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
    /**/
    s.onerror = function () { var l = document.createElement('script'); l.src = '/en/vendor/supabase-js-2.119.0.js'; l.onload = start; document.head.appendChild(l); };
    document.head.appendChild(s);
  }

  /**/
  var TIER_KO = { free:'Starter', plus:'Apprentice', premium:'Artisan', elite:'Expert', master:'Master', business:'Business', super:'Craftsman' };
  var TIER_COL = { super:'#F2D98A', master:'#F2D98A', elite:'#E3C98F', premium:'#C9B8E8', plus:'#8FBFE3', free:'#8E8D8A', business:'#E8B04B' };
  var SVC_KO = { asset:'Budget (Asset)', pet:'Pets (Pet)', cv:'Résumé (CV)', workout:'Workouts (Workout)', business:'Sales & P&L (Business)', envelope:'Life events (Envelope)' };
  function showToast(html, ms) {
    try {
      var prev = document.getElementById('ds-navtoast');
      if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
      var t = document.createElement('div');
      t.id = 'ds-navtoast';
      t.setAttribute('style', 'position:fixed;top:calc(var(--ds-banner-h,0px) + var(--ds-cbar-h,44px) + env(safe-area-inset-top,0px) + 12px);left:50%;transform:translateX(-50%) translateY(-8px);z-index:1000;width:max-content;max-width:min(400px,calc(100vw - 32px));background:rgba(22,22,24,.97);color:#F4F3EF;border:1px solid rgba(244,243,239,.16);border-radius:14px;padding:12px 18px 12px 14px;font-family:' + FONT + ';font-size:13.5px;line-height:1.55;box-shadow:0 12px 32px rgba(0,0,0,.32);opacity:0;transition:opacity .3s ease,transform .3s ease;pointer-events:none;display:flex;align-items:center;gap:12px;text-align:left;white-space:normal;word-break:keep-all');
      t.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7FD1B9" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/></svg><div>' + html + '</div>';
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
    function basic() { showToast('<b style="font-weight:600">Logged in</b>', 4000); }
    try {
      
      Promise.all([sb.rpc('my_membership'), sb.rpc('my_service_access'), sb.rpc('my_entitlements')]).then(function (rs) {
        var m = (rs[0] && rs[0].data) || null;
        var acc = Array.isArray(rs[1] && rs[1].data) ? rs[1].data : [];
        var es = Array.isArray(rs[2] && rs[2].data) ? rs[2].data : [];
        /**/
        if ((rs[0] && rs[0].error) || (rs[1] && rs[1].error)) { basic(); return; }
        if (!m || !m.tier) {
          Promise.resolve(sb.rpc('biz_family_state')).then(function (f) {
            var fam = !!(f && !f.error && f.data && f.data.member);
            showToast('<b style="font-weight:600">Logged in</b><br><span style="color:rgba(244,243,239,.62);font-size:12px">' + (fam ? 'Business Family · using a workspace you were invited to' : 'No active plan') + '</span>', 4500);
          }).catch(basic);
          return;
        }
        var col = TIER_COL[m.tier] || '#F4F3EF';
        
        var stTxt = m.status === 'revoked' ? ' · access revoked' : m.status === 'canceled' ? ' · canceled' : '';
        var svc = acc.filter(function (r) { return r && r.allowed === true; });
        var expTxt = '';
        es.forEach(function (en) {
          if (!en || !en.expires_at) return;
          var on = acc.some(function (r) { return r && r.allowed === true && r.service_key === en.service_key; });
          if (on) { var d = Math.ceil((new Date(en.expires_at) - Date.now()) / 864e5); expTxt = 'Expires in about ' + d + ' days'; }
        });
        var sub = [svc.length ? ('Services in use: ' + svc.length + '') : 'No services in use'];
        if (expTxt) sub.push(expTxt);
        var html = '<span style="display:inline-block;border:1px solid ' + col + ';color:' + col + ';font-size:10px;font-weight:600;letter-spacing:.14em;padding:2px 8px;margin-right:8px;vertical-align:1px">' + (TIER_KO[m.tier] || m.tier) + '</span>'
          + '<b style="font-weight:600">Plan active' + stTxt + '</b>'
          + '<br><span style="color:rgba(244,243,239,.6);font-size:11.5px">' + sub.join(' · ') + '</span>';
        showToast(html, 5000);
      }).catch(basic);
    } catch (e) { basic(); }
  }
})();


/**/
/**/
(function () { try {
  var m = /^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.exec(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')), home = /^\/(index\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''));
  if ((!m && !home) || !window.DS_LOGO || !window.DS_LOGO.bare || window.top !== window.self) return;
  var k = m ? m[1] : 'home';
  /**/
  function from() {
    try { var r = document.referrer ? new URL(document.referrer) : null; if (!r || r.origin !== location.origin) return '';
      var mm = /^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.exec(r.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')); return mm ? mm[1] : (/^\/(index\.html)?$/.test(r.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) ? 'home' : 'other'); } catch (e) { return ''; }
  }
  var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {}, last = from();
  window.addEventListener('pageshow', function (e) { if (e.persisted) play(''); });      /**/
  if (nav.type === 'reload' || last === k || (home && (last === '' || last === 'other'))) return;
  if (last === 'other') last = '';
  play(last);
  function play(last) {
  if (document.getElementById('ds-splash')) return;
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);   /**/
  function logo(x) { return x === 'home' ? (window.DS_PEN ? window.DS_PEN(64) : '<i class="hs"></i>') : window.DS_LOGO.bare(x, 64); }   /**/
  var t0 = last ? .55 : 0;      /**/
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
    ['/community', 'Community'], ['/account.html', 'Account · Plan'], ['/admin-codes.html', 'Redeem codes'], ['/admin-credits.html', 'Credits'],
    ['/admin-members.html', 'Permissions'], ['/login.html', 'Log in'], ['/policies/', 'Policies']
  ];
  var base = 'DATASMITH';
  for (var i = 0; i < LOCS.length; i++) { if (path.indexOf(LOCS[i][0]) === 0) { base = LOCS[i][1]; break; } }
  var isLogin = path.indexOf('/login.html') === 0;
  /**/
  /**/
  var svcKey = 'home';
  for (var __i = 0; __i < window.DS_SERVICES.length; __i++) { var __x = window.DS_SERVICES[__i]; if (__x.key !== 'home' && path.indexOf(__x.prefix) === 0) svcKey = __x.key; }
  function __dsLogo(k, theme, h) { var b = window.DS_LOGO.bare ? window.DS_LOGO.bare(k, 28) : window.DS_LOGO.html(k, theme, h); return /class="ds-slash"/.test(b) && window.DS_PEN ? window.DS_PEN(34) : b; }
  var bar = document.createElement('div');
  bar.id = 'ds-cbar';
  bar.setAttribute('role', 'navigation');
  bar.innerHTML =
    (window.DS_NAV_DRAWER
      ? '<button type="button" class="cb-ic cb-menu" id="cb-menu" aria-label="Open menu"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg></button>'
      : '')
    + '<a class="cb-brand" href="/" aria-label="DATASMITH home">' + __dsLogo(svcKey, 'on-dark', 14) + '</a>'
    + '<span class="cb-loc" id="cb-loc"></span>'
    + '<span class="cb-sp"></span>'
    + '<span class="cb-lang" role="group" aria-label="Language"><a href="#" data-ds-lang-to="kr" lang="ko"><span>KR</span></a><a href="#" data-ds-lang-to="en" lang="en"><span>EN</span></a></span>'
    + (isLogin ? '' : '<a class="cb-ic" href="/?panel=search" id="cb-search" aria-label="Search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><circle cx="11" cy="11" r="7.5"/><path d="m20.5 20.5-4-4"/></svg></a>')
    + '<a class="cb-ic" href="/?panel=notif" id="cb-bell" aria-label="Go to notifications"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg><span class="cb-unread" id="cb-unread" hidden></span></a>'
    + '<a class="cb-ic" href="/account.html" aria-label="Account"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></a>'
    + (isLogin ? '' : '<button type="button" class="cb-ic" id="cb-out" aria-label="Log out"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg></button>');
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
    /**/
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
    /**/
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
    '#ds-cbar .cb-unread,html[data-ds-themed="1"][data-ds-theme="light"] #ds-cbar .cb-unread{top:3px;right:3px;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:#C3B4F2;color:#0A0A0B;font-size:9px;font-weight:700;line-height:16px;box-shadow:0 0 0 2px #12121A}',
    '#ds-cbar .cb-brand{min-width:46px!important;padding:0!important;margin-left:-2px}',
    '@media (max-width:560px){html{--ds-cbar-h:70px}#ds-cbar{padding-left:24px!important;padding-right:20px!important;gap:0}#ds-cbar .cb-ic{width:38px;height:38px}#ds-cbar::before{border-radius:16px;bottom:4px}}',
    /**/
    '@media (hover:none){#ds-cbar .cb-brand .ds-bare .sl{animation:none}}',
    '@media (prefers-reduced-motion:reduce){#ds-cbar .cb-brand:hover .ds-slash,#ds-cbar .cb-brand:hover .ds-bare .sl{animation:none}}'
  ].join('\n');
  document.head.appendChild(css);
  document.body.insertBefore(bar, document.body.firstChild);
  /**/
  var spacer = document.createElement('div');
  spacer.id = 'ds-cbar-sp';
  document.body.insertBefore(spacer, bar.nextSibling);
  /**/
  function __logoTheme() { return document.documentElement.getAttribute('data-ds-themed') === '1' && document.documentElement.getAttribute('data-ds-theme') === 'light' ? 'on-light' : 'on-dark'; }
  var __brand = bar.querySelector('.cb-brand');
  function __paintLogo() { if (__brand) __brand.innerHTML = __dsLogo(svcKey, __logoTheme(), 14); }
  __paintLogo(); document.addEventListener('ds:theme', __paintLogo);
  /**/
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
    /**/
    if (svcKey !== 'home' && t.indexOf(base) === 0) t = t.slice(base.length).replace(/^\s*—\s*/, '');
    locEl.textContent = t;
  }
  setLoc(base);
  window.DS_NAV = {
    setLoc: function (t) { setLoc(base + (t ? ' — ' + t : '')); },
    /**/
    enableDrawer: function () {
      if (bar.querySelector('#cb-menu') || !window.DS_NAV_DRAWER) return;
      var b = document.createElement('button');
      b.type = 'button'; b.id = 'cb-menu'; b.className = 'cb-ic cb-menu'; b.setAttribute('aria-label', 'Open menu');
      b.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg>';
      b.addEventListener('click', function () { document.dispatchEvent(new CustomEvent('datasmith:drawer-toggle')); });
      bar.insertBefore(b, bar.firstChild);
    },
    refresh: null
  };
  window.DS_NAV.enableDrawer();
  
  if (path.indexOf('/pet') === 0) {
    setInterval(function () {
      try {
        var on = document.querySelector('.nav-item.on');
        setLoc(base + (on ? ' — ' + (on.textContent || '').trim() : ''));
      } catch (e) {}
    }, 1200);
  } else if (path.indexOf('/cv') === 0) {
    var RMAP = { '#/admin': 'Admin', '#/share': 'View résumé' };
    function rsync() { var h = location.hash || ''; var hit = null; Object.keys(RMAP).forEach(function (k) { if (h.indexOf(k) === 0) hit = RMAP[k]; }); setLoc(base + (hit ? ' — ' + hit : '')); }
    rsync(); window.addEventListener('hashchange', rsync);
  }

  
  function bootSb() {
    if (!window.supabase || !window.supabase.createClient) return null;
    try { return window.supabase.createClient('https://ocxnznvfunoorxyrfjnl.supabase.co', 'sb_publishable_OEBxeOKQNSVPp-UZSnmEXQ_xT19C1-9'); } catch (e) { return null; }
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
      try { window.__dsA2hsUid = s.user && s.user.id; if (window.__dsA2hs) window.__dsA2hs(window.__dsA2hsUid); else if (!document.querySelector('script[src*="install-prompt"]')) { var ip = document.createElement('script'); ip.src = '/en/install-prompt.js?v=74a178088d'; ip.defer = true; document.head.appendChild(ip); } } catch (e) {}
      return sb2.rpc('my_unread_count').then(function (ru) {
        var n = (ru && ru.data) || 0;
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
  /**/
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

  /**/
  var pop = null, popOpen = false, popItems = null, popLoaded = false;
  function popSvc(s) { return ({ asset: 'Budget (Asset)', pet: 'Pets (Pet)', cv: 'Résumé (CV)', workout: 'Workouts (Workout)', business: 'Sales & P&L (Business)', envelope: 'Life events (Envelope)', os: 'DATASMITH' })[s] || 'DATASMITH'; }
  function popEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function popAgo(iso) {
    try {
      var d = new Date(iso), s = (Date.now() - d.getTime()) / 1000;
      if (!(s >= 0)) return '';
      if (s < 60) return 'Just now';
      if (s < 3600) return Math.floor(s / 60) + 'm ago';
      if (s < 86400) return Math.floor(s / 3600) + 'h ago';
      if (s < 86400 * 7) return Math.floor(s / 86400) + 'd ago';
      return d.toISOString().slice(0, 10);
    } catch (e) { return ''; }
  }
  function closePop() { popOpen = false; if (pop && pop.parentNode) pop.parentNode.removeChild(pop); var b = bar.querySelector('#cb-bell'); if (b) b.setAttribute('aria-expanded', 'false'); }
  /**/
  var popFilter = 'all', popOpenBody = {};
  var POP_KO = { os: 'General', asset: 'Budget', pet: 'Pets', cv: 'Résumé', workout: 'Workouts', envelope: 'Life events', business: 'Sales & P&L' };
  var POP_TRASH = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
  function popMark(k, size) {
    if (k !== 'os' && window.DS_LOGO && window.DS_LOGO.mark) { var m = window.DS_LOGO.mark(k, size); if (m) return m; }
    return '<img src="/en/brand/mark.svg" alt="" width="' + size + '" height="' + size + '" style="display:block;border-radius:' + Math.round(size / 3.5) + 'px">';
  }
  function popFirst(t) { t = String(t || '').replace(/\s+/g, ' ').trim(); var m = /^.{6,}?(?:[.!?。](?=\s|$))/.exec(t); var o = m ? m[0] : t; return o.length > 70 ? o.slice(0, 68).trim() + '…' : o; }
  function popWhen(iso) { try { var d = new Date(iso), z = function (n) { return (n < 10 ? '0' : '') + n; }; return (d.getMonth() + 1) + '.' + d.getDate() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); } catch (e) { return ''; } }
  function popMatch(n, k) { return k === 'all' || (n.svc || 'os') === k || (k === 'os' && !POP_KO[n.svc]); }
  function renderPop() {
    if (!pop) return;
    var box = pop.querySelector('.cnp-box'), fl = pop.querySelector('.cnp-filter'); if (!box) return;
    if (fl) fl.innerHTML = (popItems && popItems.length) ? ['all', 'os', 'asset', 'pet', 'cv', 'workout', 'envelope', 'business'].map(function (k) {
      var cnt = popItems.filter(function (n) { return !n.read_at && popMatch(n, k); }).length;
      return '<button type="button" class="cnp-f' + (popFilter === k ? ' on' : '') + '" data-pf="' + k + '"' + (k === 'all' ? '' : ' aria-label="' + POP_KO[k] + ' notifications" title="' + POP_KO[k] + '"') + '>' + (k === 'all' ? 'All' : popMark(k, 28)) + (cnt > 0 ? '<i>' + cnt + '</i>' : '') + '</button>';
    }).join('') : '';
    if (popItems === null) box.innerHTML = '<p class="cnp-empty">Loading notifications…</p>';
    else {
      var list = popItems.filter(function (n) { return popMatch(n, popFilter); });
      if (!list.length) { box.innerHTML = '<p class="cnp-empty">' + (popItems.length ? 'No notifications for this service.' : 'No notifications yet.') + '</p>'; return; }
      box.innerHTML = '<ul class="cnp-list">' + list.map(function (n) {
        var unread = !n.read_at, k = POP_KO[n.svc] ? n.svc : 'os', full = String(window.DS_NAME_FIX(n.body || '')), one = popFirst(full), more = one.length < full.trim().length, op = !!popOpenBody[n.id];
        return '<li class="cnp-li"><button type="button" class="cnp-item" data-nid="' + popEsc(n.id) + '" data-href="' + popEsc(n.href || '/') + '">'
          + '<span class="cnp-title' + (unread ? ' unread' : '') + '">' + popEsc(window.DS_NAME_FIX(n.title)) + '</span>'
          + (full ? '<span class="cnp-body">' + popEsc(op || !more ? full : one) + (more ? ' <span class="cnp-more" data-more="' + popEsc(n.id) + '">' + (op ? 'Hide' : 'Show more') + '</span>' : '') + '</span>' : '')
          + '<span class="cnp-meta"><span class="cnp-mk">' + popMark(k, 16) + '</span>' + POP_KO[k] + '<span class="cnp-time">' + popWhen(n.created_at) + ' · ' + popAgo(n.created_at) + '</span></span></button>'
          + '<button type="button" class="cnp-del" data-ndel="' + popEsc(n.id) + '" aria-label="Clear this notification" title="Clear">' + POP_TRASH + '</button></li>';
      }).join('') + '</ul>';
    }
  }
  function popLoad() {
    if (!sb2) { popItems = []; renderPop(); return; }
    sb2.auth.getSession().then(function (r) {
      var sess = r && r.data && r.data.session;
      if (!sess) { popItems = []; renderPop(); pop && (pop.querySelector('.cnp-box').innerHTML = '<p class="cnp-empty">Log in to see your notifications.</p>'); return; }
      return sb2.rpc('my_notifications').then(function (rr) { popItems = (rr && rr.data) || []; renderPop(); });
    }).catch(function () { popItems = []; renderPop(); });
  }
  function openPop() {
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'ds-cnpop';
      pop.innerHTML = '<div class="cnp-head"><b>Notifications</b>'
        + '<a class="cnp-all cnp-set" href="/account.html#notif" data-ds-new="2026-11-15" style="text-decoration:none">Notification settings</a>'
        + '<button type="button" class="cnp-all">Mark all as read</button>'
        + '<button type="button" class="cnp-x" aria-label="Close notifications"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
        + '<div class="cnp-filter" role="group" aria-label="Filter by service"></div>'
        + '<div class="cnp-box"><p class="cnp-empty">Loading notifications…</p></div>'
        + '<a class="cnp-foot" href="/?panel=notif">View all notifications</a>';
      document.body.appendChild(pop);
      pop.querySelector('.cnp-x').addEventListener('click', closePop);
      pop.querySelector('.cnp-all').addEventListener('click', function () {
        if (!sb2) return;
        sb2.rpc('mark_all_notifications_read').then(function (r) {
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
          if (sb2) sb2.rpc('delete_notification', { p_id: did }).then(function (r) { if (r && r.error) return; popItems = (popItems || []).filter(function (n) { return String(n.id) !== String(did); }); renderPop(); poll(); });
          return;
        }
        var it = e.target.closest('[data-nid]'); if (!it) return;
        /**/
        e.preventDefault(); e.stopPropagation();
        if (it.getAttribute('data-busy')) return; it.setAttribute('data-busy', '1');
        var nid = it.getAttribute('data-nid'), href = it.getAttribute('data-href') || '/';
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
    var t = e.target;
    if (t && typeof t.closest === 'function' && (t.closest('#ds-cnpop') || t.closest('#cb-bell'))) return;
    closePop();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && popOpen) closePop(); });
  window.addEventListener('datasmith:signedout', function () { closePop(); popLoaded = false; });
  var popCss = document.createElement('style');
  popCss.textContent = [
    '#ds-cnpop{display:none;position:fixed;z-index:1001;right:8px;top:calc(var(--ds-cbar-h,44px) + var(--ds-banner-h,0px) + env(safe-area-inset-top) + 8px);width:min(420px,calc(100vw - 16px));max-height:min(74dvh,620px);display:flex;flex-direction:column;background:#141417;color:#F4F3EF;border:1px solid rgba(244,243,239,.16);border-radius:22px;box-shadow:0 24px 60px -16px rgba(0,0,0,.7);overflow:hidden}',
    '#ds-cnpop .cnp-head{display:flex;align-items:center;gap:8px;padding:16px 16px 10px;flex:0 0 auto}',
    '#ds-cnpop .cnp-head b{flex:1 1 auto;font-size:17px;font-weight:700}',
    '#ds-cnpop .cnp-all{border:1px solid rgba(244,243,239,.22);background:none;color:#F4F3EF;font:inherit;font-size:12.5px;font-weight:600;min-height:36px;padding:0 14px;border-radius:999px;cursor:pointer}',
    '#ds-cnpop .cnp-x{display:grid;place-items:center;border:1px solid rgba(244,243,239,.22);background:none;color:#F4F3EF;width:36px;height:36px;border-radius:50%;cursor:pointer}',
    '#ds-cnpop .cnp-filter{display:flex;gap:6px;padding:4px 14px 10px;overflow-x:auto;flex:0 0 auto;scrollbar-width:none}#ds-cnpop .cnp-filter:empty{display:none}#ds-cnpop .cnp-filter::-webkit-scrollbar{display:none}',
    '#ds-cnpop .cnp-f{position:relative;flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:5px;border-radius:12px;border:1px solid transparent;background:none;color:#F4F3EF;font:inherit;font-size:12.5px;cursor:pointer}',
    '#ds-cnpop .cnp-f[data-pf="all"]{padding:0 14px;border-radius:999px;border-color:rgba(244,243,239,.22)}',
    '#ds-cnpop .cnp-f.on{border-color:#C3B4F2}#ds-cnpop .cnp-f svg,#ds-cnpop .cnp-f img{display:block;width:28px;height:28px;border-radius:8px}',
    '#ds-cnpop .cnp-f i{font-style:normal;font-size:10px;font-weight:700;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:#C3B4F2;color:#111;display:grid;place-items:center}',
    '#ds-cnpop .cnp-box{overflow-y:auto;flex:1 1 auto;-webkit-overflow-scrolling:touch;padding:0 14px}',
    '#ds-cnpop .cnp-empty{padding:30px 16px;text-align:center;font-size:12.5px;color:rgba(244,243,239,.6)}',
    '#ds-cnpop .cnp-list{list-style:none;margin:0;padding:0}',
    '#ds-cnpop .cnp-li{display:flex;align-items:flex-start;gap:8px;border-bottom:1px solid rgba(244,243,239,.1)}#ds-cnpop .cnp-li:last-child{border-bottom:0}',
    '#ds-cnpop .cnp-item{flex:1 1 auto;min-width:0;display:block;padding:13px 0;border:none;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}',
    '#ds-cnpop .cnp-title{display:block;font-size:14px;line-height:1.5;color:rgba(244,243,239,.8);word-break:keep-all}',
    '#ds-cnpop .cnp-title.unread{font-weight:700;color:#F4F3EF}#ds-cnpop .cnp-title.unread::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#C3B4F2;margin-right:7px;vertical-align:2px}',
    '#ds-cnpop .cnp-body{display:block;margin-top:3px;font-size:12.5px;line-height:1.65;color:rgba(244,243,239,.62);word-break:keep-all}',
    '#ds-cnpop .cnp-more{color:#C3B4F2;font-weight:700;white-space:nowrap}',
    '#ds-cnpop .cnp-meta{display:flex;align-items:center;gap:6px;margin-top:6px;font-size:11px;color:rgba(244,243,239,.6)}',
    '#ds-cnpop .cnp-mk{display:flex}#ds-cnpop .cnp-mk svg,#ds-cnpop .cnp-mk img{width:16px;height:16px;border-radius:5px;display:block}',
    '#ds-cnpop .cnp-time{margin-left:6px;color:rgba(244,243,239,.45)}',
    '#ds-cnpop .cnp-del{flex:0 0 auto;display:grid;place-items:center;width:32px;height:32px;margin-top:11px;border-radius:50%;border:0;background:rgba(244,243,239,.06);color:rgba(244,243,239,.55);cursor:pointer}',
    '#ds-cnpop .cnp-del:hover{background:rgba(229,138,123,.18);color:#E58A7B}',
    '#ds-cnpop .cnp-foot{flex:0 0 auto;display:flex;align-items:center;justify-content:center;min-height:42px;border-top:1px solid rgba(244,243,239,.14);color:#E3C98F;font-size:11.5px;font-weight:600;letter-spacing:.05em;text-decoration:none}',
    '@media (max-width:560px){#ds-cnpop{left:8px;right:8px;width:auto;top:calc(var(--ds-cbar-h,40px) + var(--ds-banner-h,0px) + env(safe-area-inset-top) + 6px);max-height:74dvh}}'
  ].join('\n');
  document.head.appendChild(popCss);
}
if (document.body) __dsMountCbar(); else document.addEventListener('DOMContentLoaded', __dsMountCbar);


/**/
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
  var RE = /([\uac00-\ud7a3][.!?])[ \t]+(?=[\uac00-\ud7a3A-Z0-9「‘“(])/g;
  function fix(el) {
    if (el.getAttribute('data-dsw')) return; el.setAttribute('data-dsw', '1');
    if (el.querySelector('textarea,input,[contenteditable]')) return;
    var nodes = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) nodes.push(n);
    nodes.forEach(function (t) {
      var v = t.nodeValue; if (!v || v.length < 12 || !RE.test(v)) { RE.lastIndex = 0; return; } RE.lastIndex = 0;
      if (t.parentNode && /^(CODE|PRE|TEXTAREA|SCRIPT|STYLE|BUTTON)$/.test(t.parentNode.nodeName)) return;
      var parts = v.split(/(?<=[\uac00-\ud7a3][.!?])[ \t]+(?=[\uac00-\ud7a3A-Z0-9「‘“(])/), frag = document.createDocumentFragment();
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

/**/
(function () {
  try {
    var NOTE = [
      ['/asset', 'Budget (Asset) is a tool for recording and calculating income, spending and asset information. It is not investment, tax or legal advice. For important decisions or exact details, please consult a professional.'],
      ['/pet', 'Pets (Pet) is a tool for managing your pet\'s records and does not replace veterinary diagnosis or treatment. If you notice unusual symptoms or need an accurate assessment, please consult a veterinarian.'],
      ['/cv', 'Résumé (CV) is a tool for organizing your history and experience. You are responsible for the accuracy of its contents and the decision to submit it. For legal, employment or other matters that need clear confirmation, please consult a professional.'],
      ['/envelope', 'Gift amount references and insights in Life events (Envelope) are reference information based on your own records, not fixed amounts. Contacts and life-event records include other people\'s information, so use them only for your own records and delete them if the other person asks.'],
      ['/workout', 'Calorie and body analysis in Workouts (Workout) is calculated from publicly available general standards for reference only and is not a medical diagnosis or prescription. If you have pain or health concerns, please consult a doctor or specialist.'],
      ['/business', 'Results calculated in Sales & P&L (Business) are for reference only and are not tax, accounting or legal advice. For filing, payments, contracts and other important matters, please consult a tax accountant, accountant or other professional.']
    ];
    var path = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''), hit = null;
    NOTE.forEach(function (n) { if (path === n[0] || path.indexOf(n[0] + '/') === 0) hit = n; });
    if (!hit) return;
    function put() {
      if (document.getElementById('ds-svc-note') || !document.body) return;
      var p = document.createElement('p'); p.id = 'ds-svc-note'; p.textContent = hit[1];
      p.style.cssText = 'max-width:880px;margin:0 auto;padding:16px 16px calc(28px + env(safe-area-inset-bottom));font-size:11px;line-height:1.7;color:#8E8D8A;word-break:keep-all;text-align:center';
      document.body.appendChild(p);
      /**/
      var raf = 0;
      function keep() { raf = 0; try { var b = document.body, last = b.lastElementChild; while (last && (last === p ? false : /^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/.test(last.tagName) || getComputedStyle(last).position === 'fixed')) last = last.previousElementSibling; if (last !== p) b.appendChild(p); } catch (e) {} }
      try { new MutationObserver(function () { if (!raf) raf = (window.requestAnimationFrame || setTimeout)(keep, 50); }).observe(document.body, { childList: true }); } catch (e) {}
    }
    if (document.readyState === 'complete') setTimeout(put, 600); else window.addEventListener('load', function () { setTimeout(put, 600); });
  } catch (e) {}
})();

/**/
(function () { try { if (!document.getElementById('ds-beta-js')) { var bt = document.createElement('script'); bt.id = 'ds-beta-js'; bt.src = '/en/datasmith-beta.js?v=52a872afd0'; bt.defer = true; document.head.appendChild(bt); } } catch (e) {} })();
/**/
(function () { try { if (window.DS_ERRLOG) return; var t = document.createElement('script'); t.src = '/en/ds-errlog.js?v=e5fe75b151'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (window.DS_TRAFFIC) return; var t = document.createElement('script'); t.src = '/en/ds-traffic.js?v=4394668340'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (window.DS_COVER || /^\/admin-/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.src = '/en/datasmith-cover.js?v=4f7813737c'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (window.DS_FOLD || !/^\/(pet|workout|business|envelope|cv|asset)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.src = '/en/datasmith-fold.js?v=9283fe3e87'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
/**/
(function () { try { if (window.DS_TOUCH || document.querySelector('script[src*="datasmith-touch"]')) return; var t = document.createElement('script'); t.src = '/en/datasmith-touch.js?v=7da3bdff25'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
/**/
(function () { try { if (window.DS_ME || document.querySelector('script[src*="datasmith-mecolor"]')) return; var t = document.createElement('script'); t.src = '/en/datasmith-mecolor.js?v=b9b178d6c7'; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (window.DS_CHIPS || !/^\/(pet|workout|business|envelope|cv)(\/|$)/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.src = '/en/datasmith-chips.js?v=9e0d409acd'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (window.DS_DOCK || !/^\/(pet|workout|business|envelope|cv|asset|community)(\/|$)|^\/(index\.html|account\.html|support\.html|login\.html|welcome\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''))) return; var t = document.createElement('script'); t.src = '/en/datasmith-dock.js?v=ecabd078f4'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();
(function () { try { if (document.getElementById('ds-back-js') || window.DS_BACK) return; var t = document.createElement('script'); t.id = 'ds-back-js'; t.src = '/en/datasmith-back.js?v=3177d0b7f2'; t.defer = true; document.head.appendChild(t); } catch (e) {} })();

/**/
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
