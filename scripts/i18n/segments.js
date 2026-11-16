/* DATASMITH 영어판(/en) 만들기 — 한글 조각 찾기 (2026-11-16)
 *
 * 파일 하나에서 한글이 들어 있는 조각(화면 글·문자열·속성·주석)을 위치와 함께 찾습니다.
 * extract.js(번역표에 빈 칸 만들기)와 build-locales.js(배포 때 영어로 바꾸기)가 같이 씁니다.
 *
 * 조각 종류
 *  - js-str  : '…' "…" 문자열 (따옴표 안쪽 그대로가 열쇠)
 *  - js-tpl  : `…` 템플릿 문자열 전체 (${…} 포함 — 영어에서 순서를 바꿀 수 있게 통째로)
 *  - js-re   : /…/ 정규식 (입력 분류용 낱말 목록 등)
 *  - comment : 주석 — 번역하지 않고 지웁니다
 *  - html-text / html-inner / html-attr : HTML 글자·안쪽 묶음·속성
 *  - css-str : CSS content:'…'
 */
'use strict';
const path = require('path');
const MOD = process.env.I18N_MODULES || '/tmp/i18n/node_modules';
const acorn = require(path.join(MOD, 'acorn'));
const walk = require(path.join(MOD, 'acorn-walk'));
const parse5 = require(path.join(MOD, 'parse5'));

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힣]/;
const hasKo = s => HANGUL.test(s);

/* ---------- JS ---------- */
function parseJs(src) {
  const comments = [];
  const opts = { ecmaVersion: 'latest', allowHashBang: true, allowReturnOutsideFunction: true,
    allowAwaitOutsideFunction: true, allowImportExportEverywhere: true, onComment: comments };
  let ast;
  try { ast = acorn.parse(src, Object.assign({}, opts, { sourceType: 'module' })); }
  catch (e1) {
    comments.length = 0;
    ast = acorn.parse(src, Object.assign({}, opts, { sourceType: 'script' }));
  }
  return { ast, comments };
}

function jsSegments(src, base) {
  base = base || 0;
  const out = [];
  const { ast, comments } = parseJs(src);
  for (const c of comments) {
    if (hasKo(c.value)) out.push({ kind: 'comment', start: base + c.start, end: base + c.end, block: c.type === 'Block' });
  }
  const taken = [];
  const inside = n => taken.some(t => n.start >= t[0] && n.end <= t[1]);
  // 큰 템플릿(300자 넘거나, ${…} 안에 한글 글이 또 있는 것)은 통째로 번역하기 어려워 ${…} 사이의 글 조각(js-q)으로 나눔.
  // 이미 통째 번역이 사전에 있으면(WHOLE) 예전처럼 통째로 씀.
  const bigTpl = n => {
    const raw = src.slice(n.start + 1, n.end - 1);
    if (WHOLE && WHOLE(raw)) return false;
    if (raw.length > 300) return true;
    return n.expressions.some(e => hasKo(src.slice(e.start, e.end)));
  };
  const tpls = [];
  walk.full(ast, node => { if (node.type === 'TemplateLiteral' && node.quasis.some(q => hasKo(q.value.raw))) tpls.push(node); });
  tpls.sort((x, y) => x.start - y.start || y.end - x.end);
  for (const node of tpls) {
    if (inside(node)) continue;
    if (bigTpl(node)) {
      // 조각 안에서도 태그·따옴표 사이의 한글 글만 떼어 냄(마크업은 그대로)
      for (const q of node.quasis) {
        const r = q.value.raw; if (!hasKo(r)) continue;
        const re = /[^<>"`]*[\uAC00-\uD7A3\u3131-\u318E][^<>"`]*/g; let m;
        while ((m = re.exec(r))) {
          let t = m[0], st = m.index;
          const lead = t.length - t.replace(/^(\s|\\n)+/, '').length; t = t.slice(lead); st += lead;
          const tail = t.length - t.replace(/(\s|\\n)+$/, '').length; if (tail) t = t.slice(0, t.length - tail);
          if (t) out.push({ kind: 'js-q', start: base + q.start + st, end: base + q.start + st + t.length, raw: t });
        }
      }
    } else {
      taken.push([node.start, node.end]);
      out.push({ kind: 'js-tpl', start: base + node.start + 1, end: base + node.end - 1, raw: src.slice(node.start + 1, node.end - 1) });
    }
  }
  // 한글 이름의 객체 키 { 오늘: 0 } — 화면 글이 아니라 코드가 쓰는 값: 배포 때 따옴표 키(\u)로 바꿈
  walk.full(ast, node => {
    if ((node.type === 'Property' || node.type === 'MethodDefinition') && !node.computed && node.key && node.key.type === 'Identifier' && hasKo(node.key.name) && !node.shorthand)
      out.push({ kind: 'js-key', start: base + node.key.start, end: base + node.key.end, raw: node.key.name });
  });
  // 한글 이름의 변수·함수(const 복사실패 = …) — 화면 글이 아님: 배포 때 \u 이스케이프(JS 식별자에서 허용)
  {
    const keyPos = new Set(out.filter(o => o.kind === 'js-key').map(o => o.start)), seen = new Set();
    walk.full(ast, node => {
      if (node.type !== 'Identifier' || !hasKo(node.name)) return;
      const st = base + node.start;
      if (keyPos.has(st) || seen.has(st)) return;
      seen.add(st);
      out.push({ kind: 'js-id', start: st, end: base + node.end, raw: node.name });
    });
  }
  // 비교에 쓰이는 문자열(=== '값', case '값':, .indexOf('값') 등)은 저장된 값과 맞춰 보는 코드일 수 있어 따로 표시
  const CMP = new Set();
  // 따옴표 객체 키 { "PDF로 저장": … } 도 찾아보기용 값이라 비교처럼 다룸(\u 로 그대로 둠)
  const KEYS = new Set();
  // (acorn-walk 는 계산하지 않는 키를 따로 방문하지 않으므로 여기서 직접 넣음)
  walk.full(ast, node => {
    const k = node.type === 'Property' && !node.computed && node.key;
    if (k && k.type === 'Literal' && typeof k.value === 'string' && hasKo(k.raw) && !inside(k))
      out.push({ key: true, kind: 'js-str', start: base + k.start + 1, end: base + k.end - 1, raw: src.slice(k.start + 1, k.end - 1), quote: src[k.start] });
  });
  walk.full(ast, node => {
    if (node.type === 'BinaryExpression' && /^[!=]==?$/.test(node.operator)) { CMP.add(node.left); CMP.add(node.right); }
    else if (node.type === 'SwitchCase' && node.test) CMP.add(node.test);
    else if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && !node.callee.computed && /^(indexOf|includes|startsWith|endsWith|has|lastIndexOf)$/.test(node.callee.property.name || '')) node.arguments.forEach(a => CMP.add(a));
  });
  walk.full(ast, node => {
    if (node.type !== 'Literal' || inside(node)) return;
    if (node.regex) {
      if (hasKo(node.regex.pattern)) {
        const s = node.start + 1, e = s + node.regex.pattern.length;
        out.push({ kind: 'js-re', start: base + s, end: base + e, raw: node.regex.pattern });
      }
    } else if (typeof node.value === 'string' && hasKo(node.raw)) {
      const raw = src.slice(node.start + 1, node.end - 1), q0 = src[node.start];
      // 아주 긴 문자열(Asset 화면 미리 그리기 자료 등)은 태그·따옴표·\ 사이의 한글 글 조각으로 나눔 — 조각은 다른 파일과 같은 번역을 다시 씀
      if (raw.length > 300 && !CMP.has(node) && !(WHOLE && WHOLE(raw))) {
        const sep = /\\(?:u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])|[<>"'`]/g; let m, from = 0;
        const piece = (a, b) => {
          let t = raw.slice(a, b); if (!hasKo(t)) return;
          let st = a; const lead = t.length - t.replace(/^\s+/, '').length; t = t.slice(lead); st += lead; t = t.replace(/\s+$/, '');
          if (t) out.push({ kind: 'js-q', start: base + node.start + 1 + st, end: base + node.start + 1 + st + t.length, raw: t, quote: q0 });
        };
        while ((m = sep.exec(raw))) { piece(from, m.index); from = m.index + m[0].length; }
        piece(from, raw.length);
        return;
      }
      out.push({ cmp: CMP.has(node), kind: 'js-str', start: base + node.start + 1, end: base + node.end - 1, raw, quote: q0 });
    }
  });
  return out;
}

/* ---------- CSS ---------- */
function cssSegments(src, base) {
  base = base || 0;
  const out = [];
  const re = /\/\*[\s\S]*?\*\/|(["'])((?:\\.|(?!\1)[^\\\n])*)\1/g;
  let m;
  while ((m = re.exec(src))) {
    if (m[0].startsWith('/*')) { if (hasKo(m[0])) out.push({ kind: 'comment', start: base + m.index, end: base + m.index + m[0].length, block: true }); }
    else if (hasKo(m[2])) out.push({ kind: 'css-str', start: base + m.index + 1, end: base + m.index + 1 + m[2].length, raw: m[2], quote: m[1] });
  }
  return out;
}

/* ---------- HTML ---------- */
const INLINE = new Set(['a', 'b', 'strong', 'em', 'i', 'u', 'span', 'br', 'small', 'code', 'mark', 'sup', 'sub', 'kbd', 'abbr', 'q', 's', 'del', 'ins', 'time', 'wbr', 'bdi']);
const RAWTEXT = new Set(['script', 'style', 'textarea', 'template', 'noscript']);

function isInlineTree(node) {
  if (node.nodeName === '#text') return true;
  if (node.nodeName === '#comment') return false;
  if (!INLINE.has(node.nodeName)) return false;
  return (node.childNodes || []).every(isInlineTree);
}
function textOf(node) {
  if (node.nodeName === '#text') return node.value;
  return (node.childNodes || []).map(textOf).join('');
}

function htmlSegments(src) {
  const out = [];
  const doc = parse5.parse(src, { sourceCodeLocationInfo: true });
  const visit = node => {
    const loc = node.sourceCodeLocation;
    if (node.nodeName === '#comment') {
      if (loc && hasKo(node.data)) out.push({ kind: 'comment', start: loc.startOffset, end: loc.endOffset, html: true });
      return;
    }
    if (node.nodeName === '#text') {
      if (loc && hasKo(node.value)) pushText(loc.startOffset, loc.endOffset);
      return;
    }
    // 속성
    if (node.attrs && loc && loc.attrs) {
      for (const a of node.attrs) {
        const al = loc.attrs[a.name];
        if (!al || !hasKo(a.value)) continue;
        const rawAttr = src.slice(al.startOffset, al.endOffset);
        const eq = rawAttr.indexOf('=');
        if (eq < 0) continue;
        let vs = al.startOffset + eq + 1, ve = al.endOffset;
        const q = src[vs];
        if (q === '"' || q === "'") { vs++; ve--; }
        if (/^on[a-z]+$/.test(a.name)) { try { out.push(...jsSegments(src.slice(vs, ve), vs)); } catch (e) { out.push({ kind: 'html-attr', start: vs, end: ve, raw: src.slice(vs, ve) }); } continue; }
        out.push({ kind: 'html-attr', start: vs, end: ve, raw: src.slice(vs, ve) });
      }
    }
    const tag = node.nodeName;
    if (tag === 'script' || tag === 'style') {
      const t = node.childNodes && node.childNodes[0];
      if (t && t.sourceCodeLocation && hasKo(t.value)) {
        const s = t.sourceCodeLocation.startOffset, e = t.sourceCodeLocation.endOffset;
        const body = src.slice(s, e);
        if (tag === 'style') out.push(...cssSegments(body, s));
        else {
          const type = (node.attrs.find(a => a.name === 'type') || {}).value || '';
          if (/json/i.test(type)) { const segs = jsSegments('(' + body + ')', s - 1); out.push(...segs); }
          else if (!type || /javascript|module/i.test(type)) out.push(...jsSegments(body, s));
        }
      }
      return;
    }
    if (tag === 'template') { if (node.content) node.content.childNodes.forEach(visit); return; }
    if (RAWTEXT.has(tag)) {
      const t = node.childNodes && node.childNodes[0];
      if (t && t.sourceCodeLocation && hasKo(t.value)) pushText(t.sourceCodeLocation.startOffset, t.sourceCodeLocation.endOffset);
      return;
    }
    const kids = node.childNodes || [];
    // 글자 + 굵게·링크 같은 안쪽 꾸밈만 있는 묶음은 통째로 한 조각
    if (kids.length > 1 && kids.some(k => k.nodeName !== '#text') && kids.every(isInlineTree) && hasKo(textOf(node))) {
      const first = kids[0].sourceCodeLocation, last = kids[kids.length - 1].sourceCodeLocation;
      if (first && last) { pushText(first.startOffset, last.endOffset, 'html-inner'); return; }
    }
    kids.forEach(visit);
  };
  function pushText(s, e, kind) {
    const raw = src.slice(s, e);
    const lead = raw.length - raw.replace(/^\s+/, '').length;
    const trail = raw.length - raw.replace(/\s+$/, '').length;
    out.push({ kind: kind || 'html-text', start: s + lead, end: e - trail, raw: raw.slice(lead, raw.length - trail) });
  }
  visit(doc);
  return out;
}

function segmentsFor(file, src) {
  const ext = path.extname(file).toLowerCase();
  let segs;
  if (ext === '.html' || ext === '.htm') segs = htmlSegments(src);
  else if (ext === '.js' || ext === '.mjs') segs = jsSegments(src);
  else if (ext === '.css') segs = cssSegments(src);
  else if (ext === '.json' || ext === '.webmanifest') segs = jsSegments('(' + src + ')', -1);
  else segs = [];
  segs.sort((a, b) => a.start - b.start);
  // 겹치는 조각 정리(바깥 조각 우선)
  const res = []; let lastEnd = -1;
  for (const s of segs) { if (s.start >= lastEnd) { res.push(s); lastEnd = s.end; } }
  return res;
}

let WHOLE = null;
function setWholeCheck(fn) { WHOLE = fn; }
module.exports = { segmentsFor, hasKo, HANGUL, parseJs, setWholeCheck };
