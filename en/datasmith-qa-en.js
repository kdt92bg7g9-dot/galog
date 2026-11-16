/**/
(function () {
  'use strict';
  if (window.DS_QA_EN) return;
  var K = function (s) { return s; };   

  /**/
  var LEX = [
    
    [/^(undo|delete|remove|cancel)\s+(the\s+)?(last|previous)(\s+(record|entry|one|note|event))?$/i, K('\ubc29\uae08 \uae30\ub85d \uc9c0\uc6cc')],
    [/^undo$/i, K('\ubc29\uae08 \uae30\ub85d \uc9c0\uc6cc')],
    [/^(edit|change|fix)\s+(the\s+)?(last|previous)(\s+(record|entry|one|note|event))?$/i, K('\ubc29\uae08 \uae30\ub85d \uc218\uc815')],
    
    [/^(diary|journal)\s*[:\-]\s*/i, K('\uc77c\uae30: ')],
    
    [/\b(start(ing)?\s+(a\s+)?walk|walk\s+start(ed)?|going\s+(out\s+)?for\s+a\s+walk|heading\s+out\s+for\s+a\s+walk)\b/i, K(' \uc0b0\ucc45 \uc2dc\uc791 ')],
    [/\b(walk(ed|s|ing)?)\b/i, K(' \uc0b0\ucc45 ')],
    [/\b(poop(ed|s)?|pooped|bowel movement|bm|diarrh(o)?ea|constipat\w*)\b/i, K(' \ub300\ubcc0 ')],
    [/\b(pee(d|s)?|urinat\w*)\b/i, K(' \uc18c\ubcc0 ')],
    [/\b(heartworm\w*)\b/i, K(' \uc0ac\uc0c1\ucda9 ')],
    [/\b(dewormer|deworm\w*)\b/i, K(' \uad6c\ucda9 ')],
    [/\b(rabies)\b/i, K(' \uad11\uacac\ubcd1 ')],
    [/\b(vaccin\w*|booster|shots?)\b/i, K(' \uc811\uc885 ')],
    [/\b(meds|medicine|medication|pills?|supplements?)\b/i, K(' \uc57d ')],
    [/\b(kibble|dog\s*food|cat\s*food|pet\s*food)\b/i, K(' \uc0ac\ub8cc ')],
    [/\b(treats?)\b/i, K(' \uac04\uc2dd ')],
    [/\b(fed|feeding|ate|breakfast\s+for)\b/i, K(' \uba39\uc5c8\uc74c ')],
    [/\b(drank|water)\b/i, K(' \ubb3c ')],
    [/\b(weigh(s|ed)?|weight)\b/i, K(' \uccb4\uc911 ')],
    [/\b(bath(ed)?)\b/i, K(' \ubaa9\uc695 ')],
    [/\b(brush(ed)?\s+(his|her|their)?\s*teeth|teeth\s+brush\w*|tooth\s*brush\w*)\b/i, K(' \uc591\uce58 ')],
    [/\b(brush(ed|ing)?)\b/i, K(' \ube57\uc9c8 ')],
    [/\b(nails?\s*(trim\w*|clip\w*)?|trim(med)?\s+nails?)\b/i, K(' \ubc1c\ud1b1 ')],
    [/\b(ear\s+clean\w*|clean(ed)?\s+(his|her|their)?\s*ears?)\b/i, K(' \uadc0 \uccad\uc18c ')],
    [/\b(groom(er|ing|ed)?)\b/i, K(' \ubbf8\uc6a9 ')],
    [/\b(vet(erinarian)?|animal\s+hospital)\b/i, K(' \ub3d9\ubb3c\ubcd1\uc6d0 ')],
    [/\b(scratch(ed|es|ing)?)\b/i, K(' \uae01\uc74c ')],
    [/\b(lick(ed|s|ing)?)\b/i, K(' \ud565\uc74c ')],
    [/\b(chew(ed|s|ing)?|bit(e|es|ing)?\s+(at)?)\b/i, K(' \uae68\ubb3c\uae30 ')],
    [/\b(rub(bed|s|bing)?)\b/i, K(' \ubb38\uc9c0\ub984 ')],
    [/\b(vomit(ed|ing)?|threw\s+up|throw(ing)?\s+up)\b/i, K(' \uad6c\ud1a0 ')],
    [/\b(sneez\w*|cough\w*)\b/i, K(' \uc7ac\ucc44\uae30 ')],
    [/\b(face)\b/i, K(' \uc5bc\uad74 ')], [/\b(eyes?)\b/i, K(' \ub208\uac00 ')], [/\b(ears?)\b/i, K(' \uadc0 ')], [/\b(paws?|front\s+legs?)\b/i, K(' \uc55e\ubc1c ')],
    [/\b(hind\s+legs?|back\s+paws?)\b/i, K(' \ub4b7\ubc1c ')], [/\b(tail)\b/i, K(' \uaf2c\ub9ac ')], [/\b(belly|tummy)\b/i, K(' \ubc30 ')],
    [/\b(dog|puppy|pup)\b/i, K(' \uac15\uc544\uc9c0 ')], [/\b(cat|kitten|kitty)\b/i, K(' \uace0\uc591\uc774 ')],
    
    [/\b(leg\s+day|legs?\s+(workout|day)|lower\s+body)\b/i, K(' \ud558\uccb4 \uc6b4\ub3d9 ')],
    [/\b(back\s+(day|workout))\b/i, K(' \ub4f1 \uc6b4\ub3d9 ')],
    [/\b(chest\s+(day|workout)|chest)\b/i, K(' \uac00\uc2b4 ')],
    [/\b(shoulders?)\b/i, K(' \uc5b4\uae68 ')], [/\b(biceps?)\b/i, K(' \uc774\ub450 ')], [/\b(triceps?)\b/i, K(' \uc0bc\ub450 ')],
    [/\b(abs|core)\b/i, K(' \ubcf5\uadfc ')], [/\b(arms?\s+(day|workout)|arms)\b/i, K(' \ud314 ')],
    [/\b(bench(\s+press)?)\b/i, K(' \ubca4\uce58 ')], [/\b(squats?)\b/i, K(' \uc2a4\ucffc\ud2b8 ')], [/\b(deadlifts?)\b/i, K(' \ub370\ub4dc ')],
    [/\b(pull-?ups?|chin-?ups?)\b/i, K(' \ud480\uc5c5 ')], [/\b(push-?ups?)\b/i, K(' \ud478\uc2dc\uc5c5 ')], [/\b(lunges?)\b/i, K(' \ub7f0\uc9c0 ')], [/\b(planks?)\b/i, K(' \ud50c\ub7ad\ud06c ')],
    [/\b(golf(ing)?|round\s+of\s+golf)\b/i, K(' \uace8\ud504 ')], [/\b(tennis)\b/i, K(' \ud14c\ub2c8\uc2a4 ')], [/\b(soccer|futsal)\b/i, K(' \ucd95\uad6c ')], [/\b(baseball|batting)\b/i, K(' \uc57c\uad6c ')],
    [/\b(run(ning)?|ran|jog(ging)?|jogged|marathon)\b/i, K(' \ub7ec\ub2dd ')], [/\b(swim(ming)?|swam)\b/i, K(' \uc218\uc601 ')], [/\b(hik(e|ed|ing))\b/i, K(' \ub4f1\uc0b0 ')],
    [/\b(bik(e|ed|ing)|cycl(e|ed|ing))\b/i, K(' \uc790\uc804\uac70 ')], [/\b(yoga)\b/i, K(' \uc694\uac00 ')], [/\b(pilates)\b/i, K(' \ud544\ub77c\ud14c\uc2a4 ')], [/\b(badminton)\b/i, K(' \ubc30\ub4dc\ubbfc\ud134 ')], [/\b(climb(ing)?)\b/i, K(' \ud074\ub77c\uc774\ubc0d ')],
    [/\b(body\s*fat)\b/i, K(' \uccb4\uc9c0\ubc29 ')], [/\b(muscle\s*mass|skeletal\s*muscle)\b/i, K(' \uace8\uaca9\uadfc ')], [/\b(waist)\b/i, K(' \ud5c8\ub9ac \ub458\ub808 ')], [/\b(body\s+composition)\b/i, K(' \uccb4\uc131\ubd84 ')],
    [/\b(meal\s*plan|diet|protein|calories|kcal|macros?)\b/i, K(' \uc2dd\ub2e8 ')],
    [/\b(work(ing)?\s*out|workout|exercis(e|ed|ing)|gym|routine|lift(ed|ing)?)\b/i, K(' \uc6b4\ub3d9 ')],
    [/\b(\d+)\s*sets?\b/i, '$1' + K('\uc138\ud2b8')], [/\b(\d+)\s*reps?\b/i, '$1' + K('\ud68c')],
    
    [/\b(wedding\s+gift|wedding\s+money)\b/i, K(' \ucd95\uc758\uae08 ')], [/\b(funeral\s+gift|condolence\s+money|condolences?)\b/i, K(' \ubd80\uc758\uae08 ')],
    [/\b(wedding)\b/i, K(' \uacb0\ud63c\uc2dd ')], [/\b(funeral|memorial)\b/i, K(' \uc7a5\ub840\uc2dd ')], [/\b(first\s+birthday|baby'?s?\s+1st\s+birthday)\b/i, K(' \ub3cc\uc794\uce58 ')],
    [/\b(gift\s+money)\b/i, K(' \uacbd\uc870\uc0ac ')], [/\b(received|got)\b/i, K(' \ubc1b\uc558\uc74c ')],
    
    [/\b(sales|revenue|sold|turnover)\b/i, K(' \ub9e4\ucd9c ')], [/\b(customers?)\b/i, K(' \uc190\ub2d8 ')], [/\b(clients?|suppliers?|vendors?)\b/i, K(' \uac70\ub798\ucc98 ')],
    [/\b(inventory|stock)\b/i, K(' \uc7ac\uace0 ')], [/\b(cost\s+of\s+goods|cogs|ingredients|supplies)\b/i, K(' \uc7ac\ub8cc\ube44 ')], [/\b(receivables?|unpaid\s+invoice)\b/i, K(' \ubbf8\uc218\uae08 ')],
    
    [/\b(r[ée]sum[ée]|cv)\b/i, K(' \uc774\ub825\uc11c ')], [/\b(certificat(e|ion)s?|license)\b/i, K(' \uc790\uaca9\uc99d ')], [/\b(portfolio)\b/i, K(' \ud3ec\ud2b8\ud3f4\ub9ac\uc624 ')],
    [/\b(award(ed)?)\b/i, K(' \uc218\uc0c1 ')], [/\b(got\s+hired|new\s+job|joined)\b/i, K(' \uc785\uc0ac ')], [/\b(quit|resigned|left\s+(my\s+)?job)\b/i, K(' \ud1f4\uc0ac ')], [/\b(work\s+experience|job\s+experience)\b/i, K(' \uacbd\ub825 ')],
    
    [/\b(remind\s+me(\s+to)?|reminder|don'?t\s+forget(\s+to)?)\b/i, K(' \uc54c\ub9bc ')], [/\b(appointment|reservation|booking)\b/i, K(' \uc608\uc57d ')], [/\b(meeting)\b/i, K(' \ubbf8\ud305 ')], [/\b(due|deadline)\b/i, K(' \uae4c\uc9c0 ')],
    
    [/\b(salary|paycheck|payday|wages?)\b/i, K(' \uc6d4\uae09 ')], [/\b(allowance|pocket\s+money)\b/i, K(' \uc6a9\ub3c8 ')], [/\b(interest|dividends?)\b/i, K(' \uc774\uc790 ')],
    [/\b(side\s+income|freelance|got\s+paid|deposit(ed)?|income)\b/i, K(' \ubd80\uc218\uc785 ')],
    
    [/\b(coffee|latte|espresso|cafe|caf[ée]|bakery|dessert|cake|ice\s*cream|drinks?)\b/i, K(' \ucee4\ud53c ')],
    [/\b(lunch)\b/i, K(' \uc810\uc2ec ')], [/\b(dinner|supper)\b/i, K(' \uc800\ub141 ')], [/\b(breakfast|brunch)\b/i, K(' \uc544\uce68 ')],
    [/\b(groceries|grocery|supermarket)\b/i, K(' \uc7a5\ubcf4\uae30 ')], [/\b(take-?out|delivery|food\s+delivery)\b/i, K(' \ubc30\ub2ec ')], [/\b(restaurant|eating\s+out|dine(d)?\s+out|meal)\b/i, K(' \uc678\uc2dd ')],
    [/\b(beer|wine|bar|alcohol)\b/i, K(' \ub9e5\uc8fc ')], [/\b(pizza)\b/i, K(' \ud53c\uc790 ')], [/\b(snacks?|convenience\s+store)\b/i, K(' \ud3b8\uc758\uc810 ')],
    [/\b(taxi|cab|ride\s*share|rideshare)\b/i, K(' \ud0dd\uc2dc ')], [/\b(bus)\b/i, K(' \ubc84\uc2a4 ')], [/\b(subway|metro|train|transit)\b/i, K(' \uc9c0\ud558\ucca0 ')],
    [/\b(gas|fuel|petrol)\b/i, K(' \uc8fc\uc720 ')], [/\b(parking)\b/i, K(' \uc8fc\ucc28 ')], [/\b(tolls?)\b/i, K(' \ud1a8\uac8c\uc774\ud2b8 ')],
    [/\b(pharmacy|drugstore)\b/i, K(' \uc57d\uad6d ')], [/\b(dentist|dental)\b/i, K(' \uce58\uacfc ')], [/\b(doctor|clinic|hospital|checkup)\b/i, K(' \ubcd1\uc6d0 ')],
    [/\b(movies?|cinema|concert|show|trip|travel|vacation|hotel|game|subscription|streaming|camping)\b/i, K(' \uc5ec\ud589 ')],
    [/\b(clothes|clothing|shoes|bag|cosmetics|makeup|haircut|hair\s*salon|nails\s+done|manicure)\b/i, K(' \uc637 ')],
    [/\b(rent|utilities|electric(ity)?|water\s+bill|gas\s+bill|internet|phone\s+bill|cell\s+phone|insurance)\b/i, K(' \uad00\ub9ac\ube44 ')],
    [/\b(household|toilet\s+paper|detergent|laundry|repair|cleaning)\b/i, K(' \uc0dd\ud544\ud488 ')],
    [/\b(tuition|course|class|lessons?|books?|textbook)\b/i, K(' \uac15\uc758 ')],
    [/\b(gift|present)\b/i, K(' \uc120\ubb3c ')],
    
    [/\b(bought|purchased)\s+(a|an|new)\b/i, K(' \uad6c\ub9e4 ')],
    
    [/\b(didn'?t|did\s+not|skipped|missed|no)\b/i, K(' ')]
  ];
  var NEG = /\b(didn'?t|did\s+not|skipped|missed|forgot\s+to|no)\b/i;
  var WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], WD_K = '\uc77c\uc6d4\ud654\uc218\ubaa9\uae08\ud1a0';
  var MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

  /**/
  var MONEY = /(?:\$|usd\s?|us\$)\s?(\d[\d,]*(?:\.\d{1,2})?)\s*(k|m)?\b|\b(\d[\d,]*(?:\.\d{1,2})?)\s*(k|m)?\s*(?:dollars?|bucks|usd)\b/gi;
  function mark(i) { return 1000000 * (i + 1) + 7; }

  /**/
  function timeFix(s) {
    var o = s;
    o = o.replace(/\bday\s+after\s+tomorrow\b/gi, K(' \ubaa8\ub808 '));
    o = o.replace(/\btomorrow\b/gi, K(' \ub0b4\uc77c ')).replace(/\btoday\b|\btonight\b/gi, K(' \uc624\ub298 '));
    o = o.replace(/\byesterday\b/gi, K(' \uc5b4\uc81c ')).replace(/\b(the\s+)?day\s+before\s+yesterday\b/gi, K(' \uadf8\uc81c '));
    o = o.replace(/\bin\s+(\d+)\s*(min(ute)?s?|mins?)\b/gi, function (a, n) { return ' ' + n + K('\ubd84 \ub4a4') + ' '; });
    o = o.replace(/\bin\s+(an?|\d+)\s*(hours?|hrs?)\b/gi, function (a, n) { return ' ' + (/^a/i.test(n) ? 1 : n) + K('\uc2dc\uac04 \ub4a4') + ' '; });
    o = o.replace(/\bin\s+(\d+)\s*days?\b/gi, function (a, n) { return ' ' + n + K('\uc77c \ub4a4') + ' '; });
    o = o.replace(/\b(\d+)\s*days?\s+ago\b/gi, function (a, n) { return ' ' + n + K('\uc77c \uc804') + ' '; });
    o = o.replace(/\b(\d+)\s*(min(ute)?s?|mins?)\s+ago\b/gi, function (a, n) { return ' ' + n + K('\ubd84 \uc804') + ' '; });
    o = o.replace(/\b(\d+)\s*(hours?|hrs?)\s+ago\b/gi, function (a, n) { return ' ' + n + K('\uc2dc\uac04 \uc804') + ' '; });
    
    o = o.replace(/\b(every\s*day|daily)\b/gi, K(' \ub9e4\uc77c '));
    o = o.replace(/\b(?:every\s+month|monthly)(?:\s+on\s+the)?\s+(\d{1,2})(?:st|nd|rd|th)\b/gi, function (a, n) { return ' ' + K('\ub9e4\ub2ec') + ' ' + n + K('\uc77c') + ' '; });
    o = o.replace(/\b(every\s+month|monthly)\b/gi, K(' \ub9e4\ub2ec '));
    o = o.replace(/\b(every\s+year|yearly|annually)\b/gi, K(' \ub9e4\ub144 '));
    o = o.replace(/\bevery\s+(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)\b/gi, function (a, d) { return ' ' + K('\ub9e4\uc8fc') + ' ' + WD_K[WD.findIndex(function (w) { return w.indexOf(d.toLowerCase().slice(0, 3)) === 0; })] + K('\uc694\uc77c') + ' '; });
    o = o.replace(/\b(every\s+week|weekly)\b/gi, K(' \ub9e4\uc8fc '));
    o = o.replace(/\bon\s+the\s+(\d{1,2})(?:st|nd|rd|th)\s+(?:of\s+)?every\s+month\b/gi, function (a, n) { return ' ' + K('\ub9e4\ub2ec') + ' ' + n + K('\uc77c') + ' '; });
    
    o = o.replace(/\b(next|this|last)?\s*(?:on\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)\b/gi, function (a, w, d) {
      var i = WD.findIndex(function (x) { return x.indexOf(d.toLowerCase().slice(0, 3)) === 0; }); if (i < 0) return a;
      var pre = !w ? '' : /next/i.test(w) ? K('\ub2e4\uc74c \uc8fc ') : /last/i.test(w) ? K('\uc9c0\ub09c ') : K('\uc774\ubc88 \uc8fc ');
      return ' ' + pre + WD_K[i] + K('\uc694\uc77c') + ' ';
    });
    
    o = o.replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/gi, function (a, m, d) { return ' ' + (MON.indexOf(m.toLowerCase().slice(0, 3)) + 1) + K('\uc6d4 ') + d + K('\uc77c') + ' '; });
    o = o.replace(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/gi, function (a, d, m) { return ' ' + (MON.indexOf(m.toLowerCase().slice(0, 3)) + 1) + K('\uc6d4 ') + d + K('\uc77c') + ' '; });
    
    o = o.replace(/\bnoon\b/gi, K(' \ub0ae 12\uc2dc ')).replace(/\bmidnight\b/gi, K(' \uc0c8\ubcbd 12\uc2dc '));
    o = o.replace(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?=\s|$|[,.])/gi, function (a, h, mi, ap) {
      return ' ' + (/p/i.test(ap) ? K('\uc624\ud6c4 ') : K('\uc624\uc804 ')) + h + K('\uc2dc') + (mi && mi !== '00' ? ' ' + (+mi) + K('\ubd84') : '') + ' ';
    });
    o = o.replace(/\bat\s+(\d{1,2}):(\d{2})\b/gi, ' $1:$2 ');
    o = o.replace(/\b(\d{1,2})\s*(?:o'?clock)\b/gi, function (a, h) { return ' ' + h + K('\uc2dc') + ' '; });
    o = o.replace(/\b(\d+)\s*(min(ute)?s?|mins?)\b/gi, function (a, n) { return n + K('\ubd84'); });
    o = o.replace(/\b(\d+)\s*(hours?|hrs?)\b/gi, function (a, n) { return n + K('\uc2dc\uac04'); });
    return o;
  }
  /**/
  function unitFix(s) {
    return s.replace(/\b(\d+(?:\.\d+)?)\s*(lbs?|pounds?)\b/gi, function (a, n) { return (Math.round(parseFloat(n) * 0.45359237 * 10) / 10) + 'kg'; })
      .replace(/\b(\d+(?:\.\d+)?)\s*(oz|ounces?)\b/gi, function (a, n) { return Math.round(parseFloat(n) * 28.3495) + 'g'; })
      .replace(/\b(\d+(?:\.\d+)?)\s*(miles?|mi)\b/gi, function (a, n) { return (Math.round(parseFloat(n) * 1.609344 * 100) / 100) + 'km'; })
      .replace(/\b(\d+(?:\.\d+)?)\s*(ml|milliliters?)\b/gi, '$1ml')
      .replace(/\b(\d+(?:\.\d+)?)\s*(cups?)\b/gi, function (a, n) { return Math.round(parseFloat(n) * 240) + 'ml'; });
  }
  var NAVW = [[/budget|assets?|money|finances?/i, K('\uac00\uacc4\ubd80')], [/pets?/i, K('\ubc18\ub824\ub3d9\ubb3c')], [/r[ée]sum[ée]|cv/i, K('\uc774\ub825\uc11c')], [/workouts?|exercise|gym/i, K('\uc6b4\ub3d9')],
    [/life\s*events?|gift\s*ledger|envelope/i, K('\uacbd\uc870\uc0ac')], [/business|sales|p\s*&\s*l/i, K('\uc0ac\uc5c5')], [/diary|journal/i, K('\ub2e4\uc774\uc5b4\ub9ac')], [/sticky\s*notes?|note\s*board|notes/i, K('\uba54\ubaa8\ud310')],
    [/workshop/i, K('\uacf5\ubc29')], [/community/i, K('\ucee4\ubba4\ub2c8\ud2f0')], [/notification\s*settings/i, K('\uc54c\ub9bc \uc124\uc815')], [/plans?|billing|subscription/i, K('\ud50c\ub79c')], [/account|settings/i, K('\ub0b4 \uacc4\uc815')]];

  function toEngine(raw) {
    var s = ' ' + String(raw || '') + ' ', amts = [];
    
    var nv = /^\s*(open|go\s+to|show(\s+me)?|view)\s+(my\s+|the\s+)?(.{1,24}?)\s*$/i.exec(raw || '');
    if (nv) { var hit = NAVW.filter(function (x) { return x[0].test(nv[4]); })[0]; if (hit) return { s: hit[1] + K(' \uc5f4\uae30'), amts: [] }; }
    s = s.replace(MONEY, function (a, n1, k1, n2, k2) {
      var v = parseFloat(String(n1 || n2).replace(/,/g, '')), k = (k1 || k2 || '').toLowerCase();
      if (k === 'k') v *= 1000; if (k === 'm') v *= 1e6;
      amts.push(Math.round(v * 100) / 100);
      return ' ' + mark(amts.length - 1) + K('\uc6d0') + ' ';
    });
    var neg = NEG.test(s);
    s = unitFix(s);
    s = timeFix(s);
    s = s.replace(/\s+/g, ' ').trim();
    LEX.forEach(function (x) { s = s.replace(new RegExp(x[0].source, x[0].flags.indexOf('g') >= 0 ? x[0].flags : x[0].flags + 'g'), x[1]); });
    s = s.replace(/\s+/g, ' ').trim();
    if (neg) s += K(' \uc548 \ud568');
    return { s: s, amts: amts };
  }

  /**/
  function money(v) {
    try { if (window.DS_fmtMoney) return window.DS_fmtMoney(v); } catch (e) {}
    return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }
  var DROP = /\b(remind\s+me(\s+to)?|reminder|don'?t\s+forget(\s+to)?|tomorrow|today|tonight|yesterday|day\s+after\s+tomorrow|next|this|last|at|on|in|every|daily|weekly|monthly|yearly|annually)\b/gi;
  function cleanText(raw) {
    var t = String(raw || '').replace(MONEY, ' ');
    t = t.replace(/\b(\d{1,2})(:\d{2})?\s*(a\.?m\.?|p\.?m\.?)/gi, ' ').replace(/\b\d{1,2}:\d{2}\b/g, ' ')
      .replace(/\b(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)[a-z]*\b/gi, ' ')
      .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(st|nd|rd|th)?\b/gi, ' ')
      .replace(/\bin\s+\d+\s*(min(ute)?s?|hours?|hrs?|days?)\b/gi, ' ').replace(/\b\d+\s*(days?|hours?|min(ute)?s?)\s+ago\b/gi, ' ')
      .replace(DROP, ' ').replace(/^(diary|journal)\s*[:\-]\s*/i, '');
    return t.replace(/\s+/g, ' ').replace(/^[\s,.\-:]+|[\s,.\-:]+$/g, '').trim();
  }
  var ACT_EN = { 'walk-start': 'Start walk timer', walk: 'Walk record', water: 'Water intake', meds: 'Medication', food: 'Food & treats', weight: 'Weight', poop: 'Bowel movement', pee: 'Urination',
    vax: 'Vaccination', groom: 'Grooming', visit: 'Vet visit', outing: 'Outing', menu: 'Choose record type', behavior: 'Behavior record' };
  var CAT_EN = { pet: 'Pets', cafe: 'Coffee & snacks', food: 'Food', transport: 'Transport', health: 'Health', leisure: 'Leisure', beauty: 'Clothing & beauty', housing: 'Housing & bills', living: 'Household', education: 'Education', event: 'Gifts', etc: 'Other',
    salary: 'Salary', allowance: 'Allowance', finance: 'Interest & dividends', side: 'Other income' };
  var EX_EN = {}; [['\ubca4\uce58', 'Bench press'], ['\uc2a4\ucffc\ud2b8', 'Squat'], ['\ub370\ub4dc', 'Deadlift'], ['\ud480\uc5c5', 'Pull-up'], ['\ud478\uc2dc\uc5c5', 'Push-up'], ['\ub7f0\uc9c0', 'Lunge'], ['\ud50c\ub7ad\ud06c', 'Plank']].forEach(function (x) { EX_EN[K(x[0])] = x[1]; });
  var KIND_EN = {}; [['\ub208 \ube44\ube44\uae30', 'Eye rubbing'], ['\uadc0 \ud138\uae30', 'Ear shaking'], ['\uae01\uae30', 'Scratching'], ['\ud565\uae30', 'Licking'], ['\uae68\ubb3c\uae30', 'Chewing'], ['\ubb38\uc9c0\ub974\uae30', 'Rubbing'], ['\uad6c\ud1a0', 'Vomiting'], ['\uc7ac\ucc44\uae30·\uae30\uce68', 'Sneezing or coughing']].forEach(function (x) { KIND_EN[K(x[0])] = x[1]; });
  var PART_EN = {}; [['\uc5bc\uad74·\ub208', 'face & eyes'], ['\uadc0', 'ears'], ['\uc785·\ud131', 'mouth & chin'], ['\ubaa9', 'neck'], ['\uac00\uc2b4·\ubc30', 'chest & belly'], ['\uc606\uad6c\ub9ac', 'sides'], ['\ub4f1', 'back'], ['\uc55e\ubc1c', 'front paws'], ['\ub4b7\ubc1c', 'hind paws'], ['\uaca8\ub4dc\ub791\uc774', 'armpits'], ['\uc0ac\ud0c0\uad6c\ub2c8', 'groin'], ['\uaf2c\ub9ac', 'tail'], ['\uc5c9\ub369\uc774', 'rear']].forEach(function (x) { PART_EN[K(x[0])] = x[1]; });
  var SPORT_EN = { golf: 'Golf', baseball: 'Baseball', soccer: 'Soccer', tennis: 'Tennis', running: 'Running', etc: 'Workout' };
  function dayEn(day, time) {
    if (!day) return time ? 'Today ' + time : 'Today';
    var d = new Date(day + 'T00:00:00'), now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((d - t0) / 864e5);
    var s = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (time) { var h = +time.slice(0, 2), m = time.slice(3, 5); s += ' ' + ((h % 12) || 12) + (m !== '00' ? ':' + m : '') + (h < 12 ? ' AM' : ' PM'); }
    return s;
  }
  function labelEn(o, raw, txt) {
    var amt = o.amt ? money(o.amt) : '';
    switch (o.svc) {
      case 'undo': return o.act === 'edit' ? 'Edit the last record' : 'Undo the last record';
      case 'nav': return 'Open screen';
      case 'diary': return 'Diary · today\'s page';
      case 'cal': if (o.act === 'repeat' || o.rep || o.rp) return '\u201c' + String(o.title || txt || '').slice(0, 20) + '\u201d · repeating event';
        return dayEn(o.day, o.at_time) + (o.at_time ? '' : ' (all day)') + ' · “' + String(o.title || '').slice(0, 20) + '” event';
      case 'memo': return (o.act === 'remind' || o.at ? 'Sticky note with reminder' : 'Add as sticky note') + (o.day ? ' · ' + dayEn(o.day, o.at ? new Date(o.at).toTimeString().slice(0, 5) : null) : '');
      case 'asset':
        if (o.act === 'item') return 'Budget · add an item (asset)';
        return (o.act === 'income' ? 'Income ' : 'Expense ') + amt + ' — ' + (CAT_EN[o.cat] || 'Other') + (o.rep ? ' · repeats monthly' : '');
      case 'envelope': return (o.act === 'recin' ? 'Gift received' : 'Gift given') + (o.who ? ' · ' + o.who : '') + (amt ? ' ' + amt : '');
      case 'business': return o.act === 'fix' ? 'Business fixed cost' : 'Business · ' + (amt ? amt + ' ' : '') + (o.act === 'cost' ? 'expense' : 'sales');
      case 'cv': return 'Add to résumé';
      case 'pet':
        if (o.act === 'behavior') return (o.pet ? o.pet + ' · ' : '') + 'Behavior — ' + (KIND_EN[o.kind] || 'other') + (o.parts && o.parts.length ? ' · ' + o.parts.map(function (p) { return PART_EN[p] || ''; }).filter(Boolean).join(', ') : '') + (o.mins ? ' · ' + (o.mins >= 60 && o.mins % 60 === 0 ? o.mins / 60 + 'h' : o.mins + ' min') + ' ago' : '');
        return (o.pet ? o.pet + ' · ' : 'Pets · ') + (ACT_EN[o.act] || 'Pet record') + (o.num ? ' ' + o.num + (o.unit || '') : '');
      case 'workout':
        if (o.act === 'gymset') { var lb = /(\d+(?:\.\d+)?)\s*(lbs?|pounds?)\b/i.exec(raw); return (EX_EN[o.ex] || 'Exercise') + (lb ? ' ' + lb[1] + ' lb' : o.w ? ' ' + o.w + 'kg' : '') + (o.reps ? ' × ' + o.reps : '') + (o.sets ? ' · ' + o.sets + ' sets' : '') + (o.start ? ' — start now' : ' — save for later'); }
        if (/^sport/.test(o.act)) return (SPORT_EN[o.sport] || 'Workout') + (o.act === 'sport-start' ? ' — start now' : ' record');
        if (o.act === 'gym') return o.start ? 'Start today\'s workout' : 'Workout record';
        if (o.act === 'diet') return 'Meal record';
        if (o.act === 'body') return 'Body stats (weight, composition)';
        return 'Workout';
    }
    return o.label;
  }
  function back(res, raw, amts) {
    if (!res) return res;
    var txt = cleanText(raw);
    var fixAmt = function (v) { if (!v) return v; for (var i = 0; i < amts.length; i++) if (v === mark(i)) return amts[i]; return v; };
    (res.list && res.list.length ? res.list : []).concat(res.top ? [res.top] : []).forEach(function (o) {
      if (!o || o.__en) return; o.__en = 1;
      if (o.amt) o.amt = fixAmt(o.amt);
      o.t = raw;
      if ('memo' in o) o.memo = txt.slice(0, 60);
      if ('body' in o) o.body = raw;
      if ('title' in o) o.title = (txt || raw).slice(0, 80);
      if ('line' in o) o.line = String(raw).replace(/^(diary|journal)\s*[:\-]\s*/i, '');
      if (o.svc === 'envelope') o.who = txt.replace(/\b(wedding|funeral|gift|money|gave|sent|received|got|to|from|for|the|a|an)\b/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
      o.label = labelEn(o, raw, txt) + (o.svc === 'memo' && NEG.test(raw) ? ' — read as something not done' : '');
    });
    res.fixed = [];
    if (res.q) res.q = 'Read from photo';
    return res;
  }
  window.DS_QA_EN = {
    toEngine: toEngine,
    wrap: function (core) {
      return function (raw, o) {
        if (/[\u3131-\u318e\uac00-\ud7a3]/.test(String(raw || ''))) return core(raw, o);   
        var e = toEngine(raw);
        return back(core(e.s, o), raw, e.amts);
      };
    }
  };
})();
