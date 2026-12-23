{
'use strict';
const E = Engine, { THEMES, svg } = Themes, $ = id => document.getElementById(id);
const clone = x => JSON.parse(JSON.stringify(x));
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ===== keadaan ===== */
const DEFAULTS = {
  mode: 'comp', base: 10, row: [], ans: 0, hist: [], forms: {}, store: {},
  vars: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0, M: 0 },
  set: { unit: 'D', fmt: 'norm', dg: 2, exact: true, polar: false, buzz: true, theme: 'boboi' },
};
// Nilai kompleks, matriks dan vektor disimpan sebagai objek bertanda.
const pack = v => v instanceof E.Cx ? { cx: [v.re, v.im] } : v instanceof E.Mat ? { mat: v.m } : v instanceof E.Vec ? { vec: v.v } : v instanceof E.Pair ? { pair: [v.names, v.vals] } : v;
const unpack = v => !v || typeof v !== 'object' ? v : v.cx ? new E.Cx(...v.cx) : v.mat ? new E.Mat(v.mat) : v.vec ? new E.Vec(v.vec) : v.pair ? new E.Pair(...v.pair) : v;
const mapVals = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
const KEY = 'kalkulator-colourful-1';
let S = clone(DEFAULTS);
try {
  const d = JSON.parse(localStorage.getItem(KEY));
  if (d) S = { ...S, ...d, set: { ...S.set, ...d.set }, vars: { ...S.vars, ...mapVals(d.vars || {}, unpack) }, ans: unpack(d.ans) ?? 0, store: mapVals(d.store || {}, unpack), hist: (d.hist || []).map(h => ({ ...h, val: unpack(h.val) })) };
} catch { /* storan tiada: guna nilai asal */ }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ ...S, vars: mapVals(S.vars, pack), ans: pack(S.ans), store: mapVals(S.store, pack), hist: S.hist.map(h => ({ ...h, val: pack(h.val) })) })); } catch { /* abaikan */ }
}

const MODES = {
  comp: ['Kiraan biasa', 'Pecahan, trigonometri, kalkulus'], cmplx: ['Nombor kompleks', 'a + bi dan r∠θ'], stat: ['Statistik', 'Min, sisihan piawai, regresi'],
  base: ['Asas nombor', 'Perduaan, perlapanan, heksadesimal'], eqn: ['Persamaan', 'Serentak, kuadratik, kubik'], mat: ['Matriks', 'Hingga 3 × 3'],
  table: ['Jadual fungsi', 'Nilai f(X) dan g(X)'], vec: ['Vektor', '2 atau 3 dimensi'], dist: ['Taburan', 'Normal dan binomial'],
};
let shift = false, alpha = false;
let view = 'calc';               // calc | form | list
let form = null, list = null;    // borang dan senarai keputusan semasa
let done = null, error = '', look = 'auto', engShift = 0, histAt = -1;
let ed = { root: S.row, row: S.row, i: S.row.length };
let undo = [];

const env = (o = {}) => ({ unit: S.set.unit, vars: S.vars, ans: S.ans, store: S.store, complex: S.mode === 'cmplx', round: roundTo, ...o });
function roundTo(x) { const f = S.set.fmt; return f === 'fix' ? Number(E.fixed(x, S.set.dg)) : f === 'sci' ? Number(x.toPrecision(S.set.dg || 10)) : Number(x.toPrecision(10)); }

/* ===== penyunting ungkapan ===== */
const isObj = t => typeof t === 'object';
function parentOf(root, row) {
  for (let i = 0; i < root.length; i++) if (isObj(root[i])) for (let s = 0; s < root[i].a.length; s++) {
    if (root[i].a[s] === row) return { row: root, i, item: root[i], slot: s };
    const p = parentOf(root[i].a[s], row); if (p) return p;
  }
  return null;
}
const target = row => { ed = { root: row, row, i: row.length }; undo = []; };
function snapshot() {
  const path = []; for (let r = ed.row; r !== ed.root;) { const p = parentOf(ed.root, r); path.unshift([p.i, p.slot]); r = p.row; }
  undo.push({ row: clone(ed.root), path, i: ed.i }); if (undo.length > 40) undo.shift();
}
function restore() {
  const u = undo.pop(); if (!u) return;
  done = null; error = '';
  ed.root.splice(0, ed.root.length, ...u.row); ed.row = ed.root; u.path.forEach(([i, s]) => { ed.row = ed.row[i].a[s]; }); ed.i = u.i;
}
const CONTINUES = ['+', '-', '×', '÷', 'P', 'nC', '∠', '•', '!', '%', 'and', 'or', 'xor', 'xnor'];
function begin(tok) { // selepas "=", mula ungkapan baharu atau sambung daripada Ans
  if (view === 'list') { view = form ? 'form' : 'calc'; list = null; }
  error = ''; histAt = -1;
  if (view === 'calc' && done) {
    const cont = isObj(tok) ? tok.t === 'pow' : CONTINUES.includes(tok) || tok.startsWith('cv');
    S.row = cont ? ['Ans'] : []; target(S.row); done = null;
  }
  snapshot();
}
function insert(tok) { begin(tok); ed.row.splice(ed.i++, 0, tok); }
function struct(t, a, at) { const it = { t, a }; begin(it); ed.row.splice(ed.i, 0, it); if (at === undefined) ed.i++; else { ed.row = it.a[at]; ed.i = ed.row.length; } }
function operand() { // sebutan sebelum kursor, untuk dijadikan pengangka
  let k = ed.i; const r = ed.row;
  while (k && isObj(r[k - 1]) && r[k - 1].t === 'pow') k--;
  if (!k) return ed.i;
  if (E.isDigit(r[k - 1])) { while (k && E.isDigit(r[k - 1])) k--; return k; }
  if (r[k - 1] === ')') { let d = 0; do { k--; if (r[k] === ')') d++; else if (typeof r[k] === 'string' && r[k].endsWith('(')) d--; } while (k > 0 && d); return d ? ed.i : k; }
  return isObj(r[k - 1]) || /^(v[A-Z]|π|e|i|Ans|k:\d+)$/.test(r[k - 1]) ? k - 1 : ed.i;
}
function fraction() {
  begin(done ? '+' : { t: 'frac' });
  const k = operand(), n = ed.row.splice(k, ed.i - k), it = { t: 'frac', a: [n, []] };
  ed.row.splice(k, 0, it); ed.row = it.a[n.length ? 1 : 0]; ed.i = 0;
}
function del() {
  if (view === 'list') return clear();
  if (done) { done = null; ed.row = ed.root; ed.i = ed.root.length; }
  error = ''; snapshot();
  if (ed.i) {
    const t = ed.row[ed.i - 1];
    if (isObj(t) && t.a.some(r => r.length)) { ed.row = t.a.findLast(r => r.length); ed.i = ed.row.length; return del(); }
    ed.row.splice(--ed.i, 1);
  } else {
    const p = parentOf(ed.root, ed.row); if (!p) return;
    const keep = p.item.a.flat(); ed.row = p.row; ed.i = p.i; ed.row.splice(p.i, 1, ...keep); // buka struktur, kekalkan isinya
  }
}
function clear() {
  if (view === 'list') { list = null; view = form ? 'form' : 'calc'; if (form) target(form.cells[form.at].row); return; }
  if (view === 'calc' && !ed.root.length && !error) S.hist = S.hist.slice(); // AC pada skrin kosong tidak memadam sejarah
  snapshot(); ed.root.length = 0; ed.row = ed.root; ed.i = 0; done = null; error = ''; histAt = -1;
}
const SLOTS = { int: [1, 2, 0], sum: [1, 2, 0], diff: [0, 1], default: [0, 1, 2] };
const orderOf = it => (SLOTS[it.t] || SLOTS.default).filter(s => s < it.a.length);
function move(dir) {
  if (view === 'list') return;
  if (done) { done = null; ed.row = ed.root; ed.i = dir > 0 ? 0 : ed.root.length; return; }
  error = '';
  const next = dir > 0 ? ed.row[ed.i] : ed.row[ed.i - 1];
  if (next === undefined) {
    const p = parentOf(ed.root, ed.row);
    if (!p) { if (view === 'form') cellMove(dir); return; }
    const o = orderOf(p.item), s = o[o.indexOf(p.slot) + dir];
    if (s === undefined) { ed.row = p.row; ed.i = p.i + (dir > 0 ? 1 : 0); } else { ed.row = p.item.a[s]; ed.i = dir > 0 ? 0 : ed.row.length; }
  } else if (isObj(next)) { const o = orderOf(next); ed.row = next.a[dir > 0 ? o[0] : o[o.length - 1]]; ed.i = dir > 0 ? 0 : ed.row.length; } else ed.i += dir;
}
const VERT = { frac: { d0: 1, u1: 0 }, mix: { d1: 2, u2: 1 }, int: { u1: 2, d2: 1 }, sum: { u1: 2, d2: 1 } };
function vertical(dir) { // 'u' atau 'd'
  if (view === 'list') { $('screen').scrollBy({ top: dir === 'u' ? -90 : 90, behavior: 'smooth' }); return; }
  if (!done) for (let r = ed.row, p; (p = parentOf(ed.root, r)); r = p.row) { const s = VERT[p.item.t]?.[dir + p.slot]; if (s !== undefined) { ed.row = p.item.a[s]; ed.i = Math.min(ed.i, ed.row.length); return; } }
  if (view === 'form') return cellMove(dir === 'u' ? -form.cols : form.cols);
  const n = histAt + (dir === 'u' ? 1 : -1), h = S.hist[S.hist.length - 1 - n];
  if (h) recall(h, n);
}
function recall(h, n = -1) {
  if (h.base) S.base = h.base;
  S.row = clone(h.row); target(S.row); done = { val: h.val, as: h.as }; look = 'auto'; engShift = 0; error = ''; histAt = n; view = 'calc';
}

/* ===== paparan matematik ===== */
const FAMILY = [[/^(a?(sin|cos|tan)h?\(|°)$/, 'trig'], [/^(log\(|ln\(|e|E10)$/, 'log'], [/^(v[A-Z]|Ans|Mat.*|Vct.*|k:\d+)$/, 'mem'], [/^(π|i|Pol\(|Rec\(|GCD\(|LCM\(|Int\(|Rnd\(|RanInt\(|Ran#|det\(|Trn\(|Conjg\(|arg\(|cv.*|Not\(|Neg\(|and|or|xor|xnor)$/, 'calc'], [/^[+×÷=•∠]$|^-$|^P$|^nC$|^!$|^%$/, 'op']];
const sym = s => { const [a, b] = s.split('_'); return b ? `<span class="row">${a}<sub class="p">${b}</sub></span>` : a; };
function face(t) {
  if (t === '-') return '−';
  if (t === 'nC') return 'C';
  if (t === 'E10') return '×10';
  if (/^a(sin|cos|tan)/.test(t)) return t.slice(1, -1) + '<sup class="p">−1</sup>(';
  if (/^v[A-Z]$|^h[A-F]$/.test(t)) return t[1];
  if (t.startsWith('k:')) return sym(E.CONST[+t.slice(2)][0]);
  if (t.startsWith('cv')) { const c = E.CONV[parseInt(t.slice(2), 10)], [a, b] = t.endsWith('r') ? [c[1], c[0]] : [c[0], c[1]]; return `<span class="unit">${a} ▸ ${b}</span>`; }
  return esc(t);
}
const surd = in_ => `<span class="rad"><svg viewBox="0 0 10 20" preserveAspectRatio="none"><path d="M0 12.5 2.5 11 6 19 10 .8" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><span class="in">${in_}</span></span>`;
const fracH = (a, b) => `<span class="frac"><span class="row">${a}</span><i></i><span class="row">${b}</span></span>`;
let spots = []; // kedudukan yang boleh diketik
function rowH(row, live) {
  const caret = i => live && ed.row === row && ed.i === i && !done ? '<span class="cur"></span>' : '';
  if (!row.length) { const n = live ? spots.push([row, 0]) - 1 : -1; return row === ed.root ? caret(0) : `${caret(0)}<span class="box"${live ? ` data-p="${n}"` : ''}></span>`; }
  let h = '', exp = 0; // exp: digit selepas ×10 dinaikkan sebagai kuasa
  row.forEach((t, i) => {
    h += caret(i);
    const n = live ? ` data-p="${spots.push([row, i]) - 1}"` : '';
    if (isObj(t)) { exp = 0; h += `<span class="row"${n}>${structH(t, r => rowH(r, live))}</span>`; return; }
    const up = exp && (E.isDigit(t) || exp === 1 && t === '-'); exp = t === 'E10' ? 1 : up ? 2 : 0;
    if (up) { h += `<sup class="p"${n}>${face(t)}</sup>`; return; }
    const f = FAMILY.find(([re]) => re.test(t))?.[1], bin = f === 'op' && !'!%'.includes(t) && !(t === '-' && (!i || /^[+×÷=,∠•-]$|\($/.test(row[i - 1]))) || /^(and|or|xor|xnor)$/.test(t);
    h += `<span class="t${f ? ' c-' + f : ''}${bin ? ' op' : ''}${/^v[A-Z]$/.test(t) ? ' v' : ''}"${n}>${face(t)}</span>`;
  });
  return h + caret(row.length);
}
function structH(s, R) {
  const [a, b, c] = s.a.map(r => `<span class="row">${R(r)}</span>`);
  switch (s.t) {
    case 'frac': return fracH(a, b);
    case 'mix': return a + fracH(b, c);
    case 'pow': return `<sup class="p">${a}</sup>`;
    case 'sqrt': return surd(a);
    case 'cbrt': return `<span class="rad"><span class="idx">3</span></span>${surd(a)}`;
    case 'root': return `<span class="rad"><span class="idx">${a}</span></span>${surd(b)}`;
    case 'logb': return `<span class="c-log">log</span><sub class="p">${a}</sub><span class="c-log">(</span>${b}<span class="c-log">)</span>`;
    case 'abs': return `<span class="bars">${a}</span>`;
    case 'int': return `<span class="big"><span class="glyph c-calc">∫</span><span class="lims">${c}${b}</span></span>${a}<span class="c-calc">&nbsp;dx</span>`;
    case 'diff': return `<span class="c-calc">${fracH('d', 'dx')}</span>(${a})<sub class="p">x=${b}</sub>`;
    case 'sum': return `<span class="sum">${c}<span class="glyph c-calc">Σ</span><span class="lo row">x=${b}</span></span>(${a})`;
  }
  return '';
}
const minus = s => String(s).replace('-', '−');
function numH(x, fmt = S.set) { const { m, e } = E.format(x, fmt); return minus(m) + (e === null ? '' : `<span class="t">×10</span><sup class="p">${minus(e)}</sup>`); }
function exactH(x, mixed) {
  const q = E.exact(x); if (!q) return null;
  const neg = '−', wrap = (n, d, s) => (s ? neg : '') + (d === 1 ? n : fracH(n, d));
  if (q.pi) return wrap((Math.abs(q.pi) === 1 ? '' : Math.abs(q.pi)) + 'π', q.d, q.pi < 0);
  if (!q.b) { const n = Math.abs(q.a), w = Math.floor(n / q.d); return mixed && w ? (q.a < 0 ? neg : '') + w + fracH(n % q.d, q.d) : wrap(n, q.d, q.a < 0); }
  const root = (Math.abs(q.b) === 1 ? '' : Math.abs(q.b)) + surd(q.c);
  return q.a ? wrap(`${minus(q.a)}<span class="t op">${q.b < 0 ? neg : '+'}</span>${root}`, q.d, false) : wrap(root, q.d, q.b < 0);
}
// how: auto | dec | exact | mixed | dms | eng | fact
function valueH(v, how = 'auto', as = '') {
  if (typeof v === 'number') {
    if (how === 'eng') { const { m, e } = E.engineering(v, engShift); return `${minus(m)}<span class="t">×10</span><sup class="p">${minus(e)}</sup>`; }
    if (how === 'fact') { const p = E.primes(v); if (p) return p.map(([b, k]) => b + (k > 1 ? `<sup class="p">${k}</sup>` : '')).join('<span class="t op">×</span>'); }
    if (how === 'dms' || how === 'auto' && as === 'dms') return minus(E.dms(v));
    if (how === 'exact' || how === 'mixed' || how === 'auto' && as !== 'dec' && S.set.exact && S.set.fmt.startsWith('norm')) return exactH(v, how === 'mixed') || numH(v);
    return numH(v);
  }
  if (v instanceof E.Cx) {
    if (S.set.polar) return valueH(E.abs(v), how) + '<span class="t op">∠</span>' + valueH(E.fromRad(Math.atan2(v.im, v.re), S.set.unit), how);
    const i = Math.abs(v.im); return (v.re ? valueH(v.re, how) + `<span class="t op">${v.im < 0 ? '−' : '+'}</span>` : v.im < 0 ? '−' : '') + (i === 1 ? '' : valueH(i, how)) + '<i>i</i>';
  }
  if (v instanceof E.Mat) return `<span class="mat" style="grid-template-columns:repeat(${v.m[0].length},auto)">${v.m.flat().map(x => `<span>${valueH(x, how)}</span>`).join('')}</span>`;
  if (v instanceof E.Vec) return `<span class="mat" style="grid-template-columns:auto">${v.v.map(x => `<span>${valueH(x, how)}</span>`).join('')}</span>`;
  if (v instanceof E.Pair) return v.names.map((n, i) => `<span class="unit">${n} =</span>&nbsp;${valueH(v.vals[i], how)}`).join('<span class="t">&ensp;</span>');
  return esc(v);
}
const baseH = v => E.baseStr(v, S.base);

/* ===== lukis skrin ===== */
const BASES = [[10, 'DEC'], [16, 'HEX'], [2, 'BIN'], [8, 'OCT']];
function draw() {
  spots = [];
  const st = S.set, scr = $('screen');
  $('modeName').textContent = MODES[S.mode][0];
  $('status').innerHTML = `${shift ? '<b>S</b>' : ''}${alpha ? '<b>A</b>' : ''}<span>${{ D: 'Darjah', R: 'Radian', G: 'Gradian' }[st.unit]}</span>${st.fmt === 'fix' ? `<span>Fix ${st.dg}</span>` : st.fmt === 'sci' ? `<span>Sci ${st.dg || 10}</span>` : ''}${S.vars.M ? '<span>M</span>' : ''}`;
  if (view === 'calc') {
    const old = S.hist.slice(-20 - (done && histAt < 0 ? 1 : 0), done && histAt < 0 ? -1 : undefined);
    let res = '';
    if (error) res = `<span class="res err">${esc(error)}</span>`;
    else if (done) res = `<span class="res">${S.mode === 'base' ? baseH(done.val) : valueH(done.val, look, done.as)}</span>`;
    const rest = S.mode === 'base' && done && !error ? `<dl class="items">${BASES.filter(b => b[0] !== S.base).map(([b, n]) => `<div><dt>${n}</dt><dd>${E.baseStr(done.val, b)}</dd></div>`).join('')}</dl>` : '';
    scr.innerHTML = old.map((h, i) => `<button type="button" class="tape" data-h="${S.hist.indexOf(h)}"><span class="expr">${rowH(h.row)}</span><span class="res">${h.base ? E.baseStr(h.val, h.base) : valueH(h.val, 'auto', h.as)}</span></button>`).join('')
      + `<div class="now"><div class="exprbox"><div class="expr main">${rowH(ed.root, true)}</div></div><div class="resbox">${res}</div>${rest}</div>`;
    fit(scr.querySelector('.now .res'));
    const now = scr.querySelector('.now'); scr.scrollTop += now.offsetHeight > scr.clientHeight ? now.getBoundingClientRect().top - scr.getBoundingClientRect().top : scr.scrollHeight;
  } else if (view === 'form') {
    const c = form.cols;
    scr.innerHTML = `<div class="title">${form.title}</div>${form.heads ? `<div class="heads" style="grid-template-columns:repeat(${c},1fr)">${form.heads.map(h => `<span>${h}</span>`).join('')}</div>` : ''}
      <div class="cells" style="grid-template-columns:repeat(${c},minmax(0,1fr))">${form.cells.map((x, i) => `<button type="button" class="cell${i === form.at ? ' on' : ''}" data-c="${i}">${x.lab ? `<span class="lab">${x.lab}</span>` : ''}<span class="expr">${x.row.length || i === form.at ? rowH(x.row, i === form.at) : `<span class="ph">${x.ph ?? '0'}</span>`}</span></button>`).join('')}</div>${error ? `<p class="res err">${esc(error)}</p>` : ''}`;
    scr.querySelector(error ? '.err' : '.on')?.scrollIntoView({ block: 'nearest' });
  } else {
    scr.innerHTML = `<div class="title">${list.title}</div>` + (list.table
      ? `<table class="tab"><thead><tr>${list.table.head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${list.table.rows.map(r => `<tr>${r.map(v => `<td>${typeof v === 'string' ? esc(v) : valueH(v, look)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
      : `<dl class="items">${list.items.map(([l, v]) => `<div><dt class="row">${l}</dt><dd><span class="row">${typeof v === 'string' ? v : valueH(v, look)}</span></dd></div>`).join('')}</dl>`);
  }
  scr.querySelector('.cur')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const chips = chipList();
  $('chips').innerHTML = chips.map((c, i) => `<button type="button" data-i="${i}"${c.sel ? ' class="sel"' : ''}>${c.l}</button>`).join('');
  $('chips').onclick = e => { const b = e.target.closest('button'); if (b) press(chips[b.dataset.i].f); };
  document.querySelectorAll('.k[data-k]').forEach(b => {
    const k = keyMap[b.dataset.k], cap = b.querySelector('.cap'), h = shift && k.s ? k.s[0] : alpha && k.a ? k.a[0] : baseKey(k)?.[0] || k.face;
    if (cap.dataset.h !== h) { cap.innerHTML = h; cap.dataset.h = h; cap.classList.toggle('sm', h.replace(/<[^>]+>/g, '').length > 3); }
    b.classList.toggle('lit', k.id === 'shift' && shift || k.id === 'alpha' && alpha);
    b.classList.toggle('off', S.mode === 'base' && view === 'calc' && !baseKey(k) && !BASE_OK.includes(k.id));
  });
}
function fit(el) { if (!el || el.classList.contains('err')) return; const w = el.parentNode.clientWidth; const f = Math.max(.5, Math.min(1, w / el.scrollWidth)); if (f < 1) el.style.fontSize = `calc(${getComputedStyle(el).fontSize} * ${f * .98})`; }
$('screen').addEventListener('click', e => {
  const h = e.target.closest('[data-h]'), c = e.target.closest('[data-c]'), p = e.target.closest('[data-p]');
  if (h) recall(S.hist[h.dataset.h]);
  else if (c && +c.dataset.c !== form.at) goCell(+c.dataset.c);
  else if (p || e.target.closest('.expr,.now')) {
    if (done) done = null;
    if (p) { const [row, i] = spots[p.dataset.p], b = p.getBoundingClientRect(); ed.row = row; ed.i = Math.min(row.length, i + (e.clientX > b.left + b.width / 2 ? 1 : 0)); }
    else if (view !== 'list') { ed.row = ed.root; ed.i = ed.root.length; }
  }
  draw();
});

/* ===== kira ===== */
const guard = f => { try { return f(); } catch (e) { if (!(e instanceof E.CalcError) && !(e instanceof RangeError)) throw e; error = e.kind || 'Ungkapan terlalu panjang'; return undefined; } };
const cellNum = (c, def = 0) => { if (!c.row.length) return def; const v = E.evaluate(c.row, env()); if (typeof v !== 'number') throw new E.CalcError('Masukkan nombor biasa'); return v; };
const usesDms = r => r.includes('°') && !r.some(t => /(sin|cos|tan)/.test(t));
function compute() { // nilaikan ungkapan semasa; pulangkan nilai atau undefined
  if (done) return done.val;
  if (!ed.root.length) return undefined;
  if (ed.root.includes('=')) return void (error = 'Ada tanda =. Guna SHIFT SOLVE untuk selesaikan X');
  return guard(() => {
    const val = S.mode === 'base' ? E.evalBase(ed.root, S.base, typeof S.ans === 'number' ? Math.trunc(S.ans) | 0 : 0) : E.evaluate(ed.root, env());
    finish(val); return val;
  });
}
function finish(val) {
  const has = f => ed.root.some(f), as = typeof val !== 'number' ? '' : usesDms(ed.root) ? 'dms' : has(t => t === '.' || t === 'E10' || !isObj(t) && /^cv/.test(t)) ? 'dec' : ''; // input perpuluhan, jawapan perpuluhan
  if (val instanceof E.Pair) { S.vars.X = val.vals[0]; S.vars.Y = val.vals[1]; S.ans = val.vals[0]; }
  else { S.ans = val; if (val instanceof E.Mat) S.store.MatAns = val; if (val instanceof E.Vec) S.store.VctAns = val; }
  S.hist.push({ row: clone(ed.root), val, ...(as && { as }), ...(S.mode === 'base' && { base: S.base }) }); if (S.hist.length > 60) S.hist.shift();
  done = { val, as }; look = 'auto'; engShift = 0; error = ''; histAt = -1;
  $('live').textContent = 'Jawapan ' + (S.mode === 'base' ? baseH(val) : typeof val === 'number' ? E.format(val, S.set).m + (E.format(val, S.set).e === null ? '' : ' kali 10 kuasa ' + E.format(val, S.set).e) : 'sedia');
}
function equals() {
  if (view === 'list') return clear();
  if (view === 'form') return cellNext();
  if (done) { if (ed.root.some(t => /^Ran/.test(t)) || ed.root.includes('Ans')) { done = null; } else return; }
  if (compute() !== undefined) burst();
}
function toggleSD() {
  if (view === 'list') { look = look === 'dec' ? 'exact' : 'dec'; return; }
  if (!done && compute() === undefined) return;
  const isDec = look === 'dec' || look === 'dms' || look === 'eng' || look === 'fact' || look === 'auto' && (done.as || !S.set.exact || !S.set.fmt.startsWith('norm'));
  look = isDec ? 'exact' : 'dec';
}
const showAs = h => () => { if (view === 'list') { look = h === look ? 'dec' : h; return; } if (!done && compute() === undefined) return; look = look === h ? 'dec' : h; };
const eng = d => () => { if (!done && compute() === undefined || typeof done.val !== 'number') return; if (look === 'eng') engShift += d; else { look = 'eng'; engShift = d > 0 ? 1 : 0; } };
const degreeKey = () => done && typeof done.val === 'number' ? showAs('dms')() : insert('°');
const primeKey = () => { if (!done && compute() === undefined) return; if (E.primes(done.val)) showAs('fact')(); else error = 'Hanya untuk nombor bulat positif'; };
const memory = s => () => { const v = compute(); if (typeof v !== 'number') { if (v !== undefined) error = 'M hanya simpan nombor biasa'; return; } S.vars.M = Number((S.vars.M + s * v).toPrecision(15)); };

/* ===== borang ===== */
function openForm(id, o) {
  const old = S.forms[id];
  form = { id, at: 0, cols: 1, ...o };
  if (old && !o.fresh) { if (o.grow) while (form.cells.length < old.length) form.cells.push(...o.grow()); form.cells.forEach((c, i) => { if (old[i]) c.row = clone(old[i]); }); }
  view = 'form'; error = ''; look = 'auto'; target(form.cells[0].row);
}
const cell = (lab, ph, row = []) => ({ lab, ph, row });
const keep = () => { if (form && !form.fresh) S.forms[form.id] = form.cells.map(c => c.row); };
function goCell(i) { form.at = i; target(form.cells[i].row); error = ''; }
function cellMove(d) { const i = form.at + d; if (i >= 0 && i < form.cells.length) goCell(i); else if (i >= form.cells.length && form.grow && form.cells.slice(-form.cols).some(c => c.row.length)) { form.cells.push(...form.grow()); goCell(Math.min(i, form.cells.length - 1)); } }
function cellNext() {
  keep();
  const c = form.cells[form.at];
  if (guard(() => { if (!c.text) cellNum(c); return true; }) !== true) return;
  if (form.at === form.cells.length - 1 && !form.grow || form.grow && form.at % form.cols === 0 && !c.row.length) return go();
  cellMove(1);
}
function go() { keep(); error = ''; const r = guard(form.go); if (r) { list = r; view = 'list'; look = ['stat', 'dist', 'table'].includes(S.mode) ? 'dec' : 'auto'; burst(); } }
const wipe = () => { form.cells = form.grow ? form.cells.slice(0, form.cols) : form.cells; form.cells.forEach(c => { c.row = []; }); keep(); goCell(0); };

function chipList() {
  const ins = (l, t = l) => ({ l, f: () => insert(t) }), m = S.mode;
  if (view === 'list') return [{ l: 'Kembali', f: clear }, { l: look === 'dec' ? 'Tunjuk pecahan' : 'Tunjuk perpuluhan', f: toggleSD }, ...(list.chips || [])];
  if (view === 'form') return [{ l: form.goLabel || 'Kira', f: go }, { l: 'Kosongkan', f: wipe }, ...(form.menu ? [{ l: 'Tukar jenis', f: form.menu }] : []), ...(form.cancel ? [{ l: 'Batal', f: form.cancel }] : []), ...(form.xChip ? [ins('X', 'vX')] : [])];
  if (m === 'cmplx') return [ins('i'), ins('∠'), ins('Conjg', 'Conjg('), ins('arg', 'arg('), { l: 'a+bi', sel: !S.set.polar, f: () => { S.set.polar = false; } }, { l: 'r∠θ', sel: S.set.polar, f: () => { S.set.polar = true; } }];
  if (m === 'base') return [...BASES.map(([b, l]) => ({ l, sel: S.base === b, f: () => setBase(b) })), ins('and'), ins('or'), ins('xor'), ins('xnor'), ins('Not', 'Not('), ins('Neg', 'Neg(')];
  if (m === 'mat') return [{ l: 'Isi matriks', f: matrixMenu }, ...['A', 'B', 'C'].map(x => ins('Mat ' + x, 'Mat' + x)), ins('det', 'det('), ins('Trn', 'Trn('), ins('MatAns')];
  if (m === 'vec') return [{ l: 'Isi vektor', f: vectorMenu }, ...['A', 'B', 'C'].map(x => ins('Vct ' + x, 'Vct' + x)), ins('•'), ins('× silang', '×'), ins('VctAns')];
  return [];
}
function setBase(b) { if (!done) { ed.root.length = 0; ed.row = ed.root; ed.i = 0; } S.base = b; error = ''; if (done) { done = { val: done.val }; histAt = 0; ed.root.length = 0; ed.row = ed.root; } }

const plain = l => l.replace(/<[^>]+>/g, '');
/* mod persamaan */
function eqnMenu() {
  const sim = n => () => {
    const v = ['x', 'y', 'z'].slice(0, n);
    openForm('sim' + n, { title: `${n} pemboleh ubah: ${['a', 'b', 'c'].slice(0, n).map((c, i) => c + v[i]).join(' + ')} = ${'cd'[n - 2]}`, cols: n + 1, heads: ['a', 'b', 'c', 'd'].slice(0, n + 1), menu: eqnMenu, cells: Array.from({ length: n * (n + 1) }, () => cell('')),
      go: () => { const c = form.cells.map(x => cellNum(x)); return { title: 'Penyelesaian', items: E.linear(Array.from({ length: n }, (_, i) => c.slice(i * (n + 1), (i + 1) * (n + 1)))).map((x, i) => [v[i], E.tidy(x, 1e-14)]) }; } });
  };
  const poly = (id, title, n) => () => openForm(id, { title, cols: 2, menu: eqnMenu, cells: ['a', 'b', 'c', 'd'].slice(0, n).map(l => cell(l + ' =')), go: () => {
    const k = form.cells.map(x => cellNum(x)); if (!k[0]) throw new E.CalcError('a tidak boleh 0');
    const r = n === 3 ? E.quadratic(...k) : E.cubic(...k), items = r.map((x, i) => [r.length > 1 ? `x<sub class="p">${i + 1}</sub>` : 'x', x]);
    if (n === 3) { const [a, b, c] = k, h = -b / (2 * a) + 0; items.push(['Pembeza layan b² − 4ac', b * b - 4 * a * c], [`${a > 0 ? 'Minimum' : 'Maksimum'} y`, E.tidy(c - b * b / (4 * a), 1e-14)], ['Berlaku pada x', h]); }
    return { title: r.length === 1 ? 'Punca sama' : r.some(x => x instanceof E.Cx) ? 'Ada punca kompleks' : 'Punca nyata', items };
  } });
  menu('Jenis persamaan', [['Serentak 2 pemboleh ubah', 'ax + by = c', sim(2)], ['Serentak 3 pemboleh ubah', 'ax + by + cz = d', sim(3)], ['Kuadratik', 'ax² + bx + c = 0', poly('quad', 'ax² + bx + c = 0', 3)], ['Kubik', 'ax³ + bx² + cx + d = 0', poly('cubic', 'ax³ + bx² + cx + d = 0', 4)]], 1);
}
/* mod statistik */
function statRows(cols) { const c = form.cells, out = []; for (let i = 0; i < c.length; i += cols) if (c[i].row.length) out.push(c.slice(i, i + cols)); if (!out.length) throw new E.CalcError('Masukkan data dahulu'); return out; }
function statMenu() {
  const one = () => openForm('stat1', { title: 'Data dan kekerapan', cols: 2, heads: ['x', 'Kekerapan'], menu: statMenu, grow: () => [cell(''), cell('', '1')], cells: [cell(''), cell('', '1')], go: () => {
    const r = statRows(2), s = E.stat1(r.map(c => cellNum(c[0])), r.map(c => cellNum(c[1], 1)));
    return { title: 'Statistik', items: [['Bilangan n', s.n], ['Min x̄', s.mean], ['Sisihan piawai σ', s.sd], ['Varians σ²', E.tidy(s.varp, 1e-14)], ['Sisihan piawai sampel s', s.s], ['Σx', s.sx], ['Σx²', s.sxx], ['Minimum', s.min], ['Kuartil pertama Q₁', s.q1], ['Median', s.med], ['Kuartil ketiga Q₃', s.q3], ['Maksimum', s.max]].filter(x => x[1] !== null && x[1] !== undefined) };
  } });
  const two = t => () => openForm('stat2', { title: `${E.REG[t].name}: ${E.REG[t].eq}`, cols: 2, heads: ['x', 'y'], menu: statMenu, grow: () => [cell(''), cell('')], cells: [cell(''), cell('')], go: () => {
    const r = statRows(2), xs = r.map(c => cellNum(c[0])), ys = r.map(c => cellNum(c[1])), g = E.regress(t, xs, ys), a = E.stat1(xs, xs.map(() => 1)), b = E.stat1(ys, ys.map(() => 1));
    const items = [...g.co.map((v, i) => ['ABC'[i], v])]; if (g.r !== undefined && g.r !== null) items.push(['Pekali korelasi r', g.r]);
    items.push(['n', a.n], ['x̄', a.mean], ['ȳ', b.mean], ['σx', a.sd], ['σy', b.sd], ['Σx', a.sx], ['Σy', b.sx], ['Σx²', a.sxx], ['Σy²', b.sxx], ['Σxy', xs.reduce((s, x, i) => s + x * ys[i], 0)]);
    const guess = (from, to, f) => ({ l: `Anggar ${to}`, f: () => openForm('guess', { fresh: true, title: `${E.REG[t].eq}. Masukkan ${from}`, cancel: two(t), cells: [cell(`${from} =`)], go: () => { const x = cellNum(form.cells[0]); return { title: 'Anggaran', items: [[from, x], ...[f(x)].flat().map(r => [to, r])] }; } }) });
    return { title: E.REG[t].eq, items, chips: [guess('x', 'y', g.y), guess('y', 'x', g.x)] };
  } });
  menu('Jenis statistik', [['Satu pemboleh ubah', 'Min, sisihan piawai, kuartil', one], ...Object.entries(E.REG).map(([k, r]) => ['Regresi ' + r.name.toLowerCase(), r.eq, two(k)])], 2);
}
/* mod taburan */
function distMenu() {
  menu('Jenis taburan', [
    ['Normal', 'X ~ N(μ, σ²)', () => openForm('norm', { title: 'X ~ N(μ, σ²). Biar a atau b kosong jika tiada had', cols: 2, menu: distMenu, cells: [cell('μ ='), cell('σ =', '1'), cell('a =', '−∞'), cell('b =', '∞')], go: () => {
      const [mu, sd] = [cellNum(form.cells[0]), cellNum(form.cells[1], 1)], a = cellNum(form.cells[2], null), b = cellNum(form.cells[3], null); if (!(sd > 0)) throw new E.CalcError('σ mesti lebih besar daripada 0');
      const items = [], z = x => (x - mu) / sd, Q = E.normUpper;
      if (a !== null && b !== null) { if (a > b) throw new E.CalcError('a mesti lebih kecil daripada b'); const p = z(a) > 0 ? Q(z(a)) - Q(z(b)) : Q(-z(b)) - Q(-z(a)); items.push(['P(a &lt; X &lt; b)', p]); }
      for (const [n, x] of [['a', a], ['b', b]]) if (x !== null) items.push([`z bagi ${n}`, z(x)], [`P(X &lt; ${n})`, Q(-z(x))], [`P(X &gt; ${n})`, Q(z(x))]);
      if (!items.length) throw new E.CalcError('Masukkan a atau b'); return { title: 'Taburan normal', items };
    } })],
    ['Binomial', 'X ~ B(n, p)', () => openForm('bin', { title: 'X ~ B(n, p)', cols: 3, menu: distMenu, cells: [cell('n ='), cell('p ='), cell('r =')], go: () => { const [n, p, r] = form.cells.map(c => cellNum(c)), b = E.binom(n, p, r); return { title: 'Taburan binomial', items: [[`P(X = ${r})`, b.eq], [`P(X ≤ ${r})`, b.le], [`P(X ≥ ${r})`, b.ge], ['Min np', E.tidy(b.mean, 1e-14)], ['Varians npq', E.tidy(b.var, 1e-14)], ['Sisihan piawai', b.sd]] }; } })],
  ], 1);
}
/* mod jadual */
function tableForm() {
  const fx = l => ({ ...cell(l, 'kosong'), text: true });
  openForm('table', { title: 'Guna X (kekunci ALPHA )) dalam fungsi', cols: 1, xChip: true, goLabel: 'Bina jadual', cells: [fx('f(X) ='), fx('g(X) ='), cell('Mula', '1', ['1']), cell('Akhir', '5', ['5']), cell('Langkah', '1', ['1'])], go: () => {
    const [f, g, a, b, s] = form.cells; if (!f.row.length) throw new E.CalcError('Masukkan f(X) dahulu');
    const lo = cellNum(a, 1), hi = cellNum(b, 5), st = cellNum(s, 1), n = Math.floor((hi - lo) / st + 1e-9) + 1;
    if (!st || !(n > 0)) throw new E.CalcError('Semak Mula, Akhir dan Langkah'); if (n > 100) throw new E.CalcError('Terlalu banyak baris. Had 100');
    const fs = [f, g].filter(x => x.row.length).map(x => E.parse(x.row));
    const at = (h, X) => { try { const v = h(env({ vars: { ...S.vars, X } })); return typeof v === 'number' && Number.isFinite(v) ? v : 'Ralat'; } catch { return 'Ralat'; } };
    return { title: 'Jadual fungsi', table: { head: ['X', 'f(X)', 'g(X)'].slice(0, fs.length + 1), rows: Array.from({ length: n }, (_, i) => { const x = Number((lo + i * st).toPrecision(13)); return [x, ...fs.map(h => at(h, x))]; }) } };
  } });
}
/* matriks dan vektor */
const toRow = x => [...String(Number(x.toPrecision(12)))].flatMap(c => c === 'e' ? ['E10'] : c === '+' ? [] : [c]);
const back = () => { form = null; view = 'calc'; target(S.row); };
function matrixMenu() {
  const edit = (n, r, c) => () => { const o = S.store['Mat' + n], old = o && o.m.length === r && o.m[0].length === c ? o.m.flat() : []; openForm('mat', { fresh: true, title: `Mat ${n} (${r} × ${c})`, cols: c, goLabel: 'Simpan', cancel: back, cells: Array.from({ length: r * c }, (_, i) => cell('', '0', old[i] ? toRow(old[i]) : [])), go: () => { const v = form.cells.map(x => cellNum(x)); S.store['Mat' + n] = new E.Mat(Array.from({ length: r }, (_, i) => v.slice(i * c, i * c + c))); back(); } }); };
  const size = n => () => menu(`Saiz Mat ${n}`, [1, 2, 3].flatMap(r => [1, 2, 3].map(c => [`${r} × ${c}`, S.store['Mat' + n]?.m.length === r && S.store['Mat' + n].m[0].length === c ? 'Saiz sekarang' : '', edit(n, r, c)])), 3);
  menu('Isi matriks', ['A', 'B', 'C'].map(n => { const m = S.store['Mat' + n]; return [`Mat ${n}`, m ? `${m.m.length} × ${m.m[0].length}` : 'Belum diisi', size(n)]; }), 3);
}
function vectorMenu() {
  const edit = (n, d) => () => { const o = S.store['Vct' + n], old = o && o.v.length === d ? o.v : []; openForm('vec', { fresh: true, title: `Vct ${n}`, cols: d, goLabel: 'Simpan', cancel: back, heads: ['i', 'j', 'k'].slice(0, d), cells: Array.from({ length: d }, (_, i) => cell('', '0', old[i] ? toRow(old[i]) : [])), go: () => { S.store['Vct' + n] = new E.Vec(form.cells.map(x => cellNum(x))); back(); } }); };
  menu('Isi vektor', ['A', 'B', 'C'].flatMap(n => [2, 3].map(d => [`Vct ${n}, ${d} dimensi`, S.store['Vct' + n]?.v.length === d ? 'Dimensi sekarang' : '', edit(n, d)])), 2);
}
/* CALC dan SOLVE */
function calcKey() {
  if (view !== 'calc' || S.mode === 'base') return;
  if (done) { done = null; ed.row = ed.root; ed.i = ed.root.length; }
  const vs = [...E.varsIn(S.row)]; if (!S.row.length) return void (error = 'Taip rumus dahulu, contoh 2A + B');
  if (S.row.includes('=')) return solveKey();
  if (!vs.length) return equals();
  ask('Nilai pemboleh ubah', vs, () => { back(); if (compute() !== undefined) burst(); });
}
function ask(title, vs, then) {
  openForm('ask', { fresh: true, title, cols: vs.length > 3 ? 2 : 1, cancel: back, cells: vs.map(v => cell(`${v} =`, '0', S.vars[v] && typeof S.vars[v] === 'number' ? toRow(S.vars[v]) : [])), go: () => { const n = form.cells.map(c => cellNum(c)); vs.forEach((v, i) => { S.vars[v] = n[i]; }); then(); } });
}
function solveKey() {
  if (view !== 'calc' || S.mode === 'base') return;
  if (done) { done = null; ed.row = ed.root; ed.i = ed.root.length; }
  const vs = E.varsIn(S.row); if (!vs.has('X')) return void (error = 'Taip persamaan dengan X, contoh X² = 2 (ALPHA CALC untuk =)');
  const others = [...vs].filter(v => v !== 'X');
  ask(others.length ? 'Nilai lain, dan tekaan awal untuk X' : 'Tekaan awal untuk X', [...others, 'X'], () => {
    back();
    guard(() => { const f = E.equation(S.row), F = X => f(env({ vars: { ...S.vars, X } })), x = E.solve(F, S.vars.X); S.vars.X = x; S.ans = x; const left = E.tidy(F(x)); S.hist.push({ row: clone(S.row), val: new E.Pair(['X'], [x]) }); done = { val: new E.Pair(['X', 'Kiri − Kanan'], [x, Math.abs(left) < 1e-12 ? 0 : left]) }; look = 'auto'; histAt = -1; burst(); });
  });
}
function setMode(m) {
  keep(); S.mode = m; form = null; list = null; view = 'calc'; done = null; error = ''; look = 'auto'; histAt = -1; S.row = []; target(S.row);
  ({ eqn: eqnMenu, stat: statMenu, dist: distMenu, table: tableForm }[m] || (() => {}))();
}

/* ===== menu ===== */
let menuItems = [], opener = null;
const keepOpen = Symbol('kekal terbuka');
function openSheet(title, html) { if ($('sheet').hidden) opener = document.activeElement; $('sheetTitle').textContent = title; $('sheetBody').innerHTML = html; $('sheetBody').scrollTop = 0; $('sheet').hidden = false; $('sheetClose').focus({ preventScroll: true }); }
function closeSheet() {
  $('sheet').hidden = true; opener?.focus?.({ preventScroll: true });
  if (['eqn', 'stat', 'dist'].includes(S.mode) && !form) S.mode = 'comp'; // tiada jenis dipilih
}
function menu(title, items, cols = 2) { // [label, nota, tindakan, dipilih] atau string sebagai tajuk
  menuItems = items;
  openSheet(title, `<div class="menu" style="--cols:${cols}">${items.map((m, i) => typeof m === 'string' ? `<h3>${m}</h3>` : `<button type="button" data-m="${i}"${m[3] ? ' class="sel"' : ''}>${m[0]}${m[1] ? `<small>${m[1]}</small>` : ''}</button>`).join('')}</div>`);
}
$('sheetBody').addEventListener('click', e => {
  const b = e.target.closest('[data-m]'), t = e.target.closest('[data-t]');
  if (t) { S.set.theme = t.dataset.t; applyTheme(); closeSheet(); }
  if (b) { const before = menuItems; if (menuItems[b.dataset.m][2]() !== keepOpen && menuItems === before) closeSheet(); }
  save(); draw();
});
$('sheetClose').addEventListener('click', () => { closeSheet(); save(); draw(); });

const modeMenu = () => menu('Pilih mod', Object.entries(MODES).map(([k, [n, d]]) => [n, d, () => setMode(k), S.mode === k]), 2);
function setup() {
  const s = S.set, o = (k, v, l) => [l, '', () => { s[k] = v; look = 'auto'; setup(); return keepOpen; }, s[k] === v], y = $('sheetBody').scrollTop;
  const digits = f => () => { menu(f === 'fix' ? 'Bilangan tempat perpuluhan' : 'Bilangan angka bererti', Array.from({ length: 10 }, (_, i) => { const n = f === 'sci' ? i + 1 : i; return [String(n), '', () => { s.fmt = f; s.dg = n; look = 'auto'; setup(); return keepOpen; }, s.fmt === f && s.dg === n]; }), 5); return keepOpen; };
  menu('Tetapan', ['Unit sudut', o('unit', 'D', 'Darjah'), o('unit', 'R', 'Radian'), o('unit', 'G', 'Gradian'),
    'Paparan nombor', o('fmt', 'norm', 'Biasa'), ['Tempat perpuluhan', s.fmt === 'fix' ? String(s.dg) : '', digits('fix'), s.fmt === 'fix'], ['Bentuk piawai', s.fmt === 'sci' ? s.dg + ' angka bererti' : '', digits('sci'), s.fmt === 'sci'],
    'Jawapan pertama', o('exact', true, 'Pecahan dan √'), o('exact', false, 'Perpuluhan'),
    'Getaran kekunci', o('buzz', true, 'Hidup'), o('buzz', false, 'Mati'),
    'Lain-lain', ['Tema', THEMES.find(t => t.id === s.theme).name, themeSheet], ['Pasang di telefon', '', installHelp], ['Padam semua', 'Ingatan dan sejarah', clearMenu]], 3);
  $('sheetBody').scrollTop = y;
}
const clearMenu = () => menu('Padam', [
  ['Padam ingatan', 'A hingga F, X, Y, M dan Ans', () => { S.vars = { ...DEFAULTS.vars }; S.ans = 0; }], ['Padam sejarah', 'Semua kiraan lama', () => { S.hist = []; }],
  ['Padam semua', 'Ingatan, sejarah, data dan tetapan. Tema dikekalkan', () => { const theme = S.set.theme; S = clone(DEFAULTS); S.set.theme = theme; form = null; setMode('comp'); }], ['Jangan padam', '', () => {}]], 1);
const varFace = k => typeof S.vars[k] === 'number' ? numH(S.vars[k]) : 'kompleks';
const recallMenu = () => menu('Ambil daripada ingatan', Object.keys(S.vars).map(k => [k, varFace(k), () => insert('v' + k)]), 3);
function storeMenu() {
  const v = compute(); if (v === undefined) { if (!error) error = 'Kira sesuatu dahulu, kemudian simpan'; return; }
  const val = v instanceof E.Pair ? v.vals[0] : v; if (typeof val !== 'number' && !(val instanceof E.Cx)) { error = 'Hanya nombor boleh disimpan di sini'; return; }
  menu('Simpan jawapan ke', Object.keys(S.vars).filter(k => k !== 'M' || typeof val === 'number').map(k => [k, `Sekarang ${varFace(k)}`, () => { S.vars[k] = val; $('live').textContent = 'Disimpan dalam ' + k; }]), 3);
}
const constMenu = () => menu('Pemalar saintifik', E.CONST.map(([s, n, v, u], i) => [sym(s), `${n}<br>${numH(v, { fmt: 'norm' })} ${u}`, () => insert('k:' + i)]), 2);
const convMenu = () => menu('Tukar unit', E.CONV.flatMap(([a, b], i) => [[`${a} ▸ ${b}`, '', () => insert('cv' + i)], [`${b} ▸ ${a}`, '', () => insert(`cv${i}r`)]]), 2);
const hypMenu = () => menu('Fungsi hiperbola', ['sinh', 'cosh', 'tanh'].flatMap(f => [[f, '', () => insert(f + '(')], [`${f}<sup class="p">−1</sup>`, '', () => insert(`a${f}(`)]]), 2);
const histMenu = () => S.hist.length ? menu('Sejarah', S.hist.slice().reverse().map(h => [`<span class="expr">${rowH(h.row)}</span>`, h.base ? E.baseStr(h.val, h.base) : valueH(h.val, 'auto', h.as), () => { if (h.base && S.mode !== 'base') setMode('base'); else if (!h.base && !['comp', 'cmplx', 'mat', 'vec'].includes(S.mode)) setMode('comp'); recall(h); }]), 1) : openSheet('Sejarah', '<p class="sheet-text">Belum ada kiraan. Jawapan yang anda kira akan muncul di sini.</p>');

let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('installBtn').hidden = false; });
addEventListener('appinstalled', () => { installEvt = null; $('installBtn').hidden = true; });
async function install() { if (!installEvt) return installHelp(); const e = installEvt; installEvt = null; $('installBtn').hidden = true; e.prompt(); }
$('installBtn').addEventListener('click', install);
function installHelp() {
  if (installEvt) { install(); return undefined; }
  openSheet('Pasang di telefon', matchMedia('(display-mode: standalone)').matches ? '<p class="sheet-text">Kalkulator sudah dipasang di telefon ini.</p>'
    : '<div class="sheet-text"><p><b>Android (Chrome)</b></p><ol><li>Tekan menu tiga titik di atas kanan.</li><li>Pilih “Tambah pada skrin utama” (Add to Home screen).</li><li>Tekan “Pasang”.</li></ol><p><b>iPhone (Safari)</b></p><ol><li>Tekan butang Kongsi.</li><li>Pilih “Tambah ke Skrin Utama”.</li></ol></div>');
  return keepOpen;
}

/* ===== tema ===== */
const theme = () => THEMES.find(t => t.id === S.set.theme) || THEMES[0];
const outlined = ([m, fill, line]) => svg(m, fill).replace('<svg', `<svg stroke="${line}" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke"`);
function applyTheme() {
  const t = theme(); Object.entries(Themes.vars(t)).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
  document.querySelector('meta[name=theme-color]').content = t.shell; $('sticker').innerHTML = outlined(t.sticker); $('themeIcon').innerHTML = svg(t.sticker[0], 'currentColor');
}
function themeSheet() {
  openSheet('Pilih tema', `<div class="themes" style="--page-ink:${theme().ink}">${THEMES.map(t => `<button type="button" class="th${t.id === S.set.theme ? ' sel' : ''}" data-t="${t.id}" style="${esc(Object.entries(Themes.vars(t)).map(([k, v]) => `${k}:${v}`).join(';'))}"><span class="mini"><span class="ml"><span>√2</span>${outlined(t.sticker)}</span>${['trig', 'pow', 'log', 'calc', 'num', 'num', 'num', 'op'].map(f => `<i style="background:var(--${f})"></i>`).join('')}</span><strong>${esc(t.name)}</strong></button>`).join('')}</div>`);
  return keepOpen;
}
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function burst() { // motif tema melompat keluar dari kekunci =
  if (calm.matches) return;
  const k = document.querySelector('[data-k=eq]').getBoundingClientRect(), t = theme(), cols = [t.sticker[1], t.keys[2], t.keys[3], t.lcd];
  for (let i = 0; i < 7; i++) {
    const p = document.createElement('div'); p.className = 'pop'; p.innerHTML = svg(t.m[i % 3], cols[i % 4]);
    p.style.left = k.left + k.width / 2 - 13 + 'px'; p.style.top = k.top + 'px'; document.body.append(p);
    const a = -Math.PI * (.45 + i * .075), d = 80 + (i * 37) % 70, x = Math.cos(a) * d, y = Math.sin(a) * d;
    p.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${x}px,${y}px) rotate(${i * 40 - 120}deg) scale(1.15)`, opacity: 1, offset: .55 }, { transform: `translate(${x * 1.15}px,${y + 60}px) rotate(${i * 60 - 160}deg) scale(.8)`, opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => p.remove();
  }
}

/* ===== kekunci: id, muka, keluarga, tindakan, SHIFT, ALPHA, nama untuk pembaca skrin ===== */
const B = '<span class="box"></span>', up = s => `<sup class="p">${s}</sup>`, dn = s => `<sub class="p">${s}</sub>`;
const power = r => () => struct('pow', [r], r.length ? undefined : 0);
const prefixPow = b => () => { b.forEach(insert); struct('pow', [[]], 0); };
const K = (id, face, fam, f, s, a, name) => ({ id, face, fam, f, s, a, name });
const v = x => [x, 'v' + x];
const KEYS = [
  K('shift', 'SHIFT', 'shiftk', () => { shift = !shift; alpha = false; }, null, null, 'Shift'), K('alpha', 'ALPHA', 'alphak', () => { alpha = !alpha; shift = false; }, null, null, 'Alpha'), 'dpad',
  K('mode', 'MOD', 'del', modeMenu, null, null, 'Pilih mod'), K('setup', 'SET', 'del', setup, null, null, 'Tetapan'),
  K('calc', 'CALC', 'calc', calcKey, ['SOLVE', solveKey], ['=', '='], 'CALC'), K('int', `∫${up(B)}`, 'calc', () => struct('int', [[], [], []], 1), ['d/dx', () => struct('diff', [[], []], 0)], null, 'Kamiran'),
  K('inv', `x${up('−1')}`, 'pow', power(['-', '1']), ['x!', '!'], null, 'Salingan'), K('logb', `log${dn(B)}${B}`, 'log', () => struct('logb', [[], []], 0), ['Σ', () => struct('sum', [[], [], []], 1)], null, 'Log asas sebarang'),
  K('frac', fracH(B, B), 'pow', fraction, [`a b/c`, () => struct('mix', [[], [], []], 0)], null, 'Pecahan'), K('sqrt', surd(B), 'pow', () => struct('sqrt', [[]], 0), ['³√', () => struct('cbrt', [[]], 0)], null, 'Punca kuasa dua'),
  K('sq', `x${up(2)}`, 'pow', power(['2']), ['x³', power(['3'])], null, 'Kuasa dua'), K('pow', `x${up(B)}`, 'pow', power([]), ['ˣ√', () => struct('root', [[], []], 0)], null, 'Kuasa'),
  K('log', 'log', 'log', 'log(', ['10ˣ', prefixPow(['1', '0'])], null, 'Log asas 10'), K('ln', 'ln', 'log', 'ln(', ['eˣ', prefixPow(['e'])], null, 'Log asli'),
  K('neg', '(−)', 'calc', '-', ['∠', '∠'], v('A'), 'Tanda negatif'), K('dms', '° ′ ″', 'trig', degreeKey, ['FAKT', primeKey], v('B'), 'Darjah minit saat'), K('hyp', 'hyp', 'trig', hypMenu, ['Abs', () => struct('abs', [[]], 0)], v('C'), 'Fungsi hiperbola'),
  K('sin', 'sin', 'trig', 'sin(', ['sin⁻¹', 'asin('], v('D'), 'sin'), K('cos', 'cos', 'trig', 'cos(', ['cos⁻¹', 'acos('], v('E'), 'kos'), K('tan', 'tan', 'trig', 'tan(', ['tan⁻¹', 'atan('], v('F'), 'tan'),
  K('rcl', 'RCL', 'mem', recallMenu, ['STO', storeMenu], null, 'Ambil ingatan'), K('eng', 'ENG', 'mem', () => S.mode === 'cmplx' ? insert('i') : eng(-1)(), ['←', eng(1)], ['i', 'i'], 'Tatatanda kejuruteraan'), K('lp', '(', 'calc', '(', ['%', '%'], null, 'Buka kurungan'), K('rp', ')', 'calc', ')', [',', ','], v('X'), 'Tutup kurungan'),
  K('sd', 'S⇔D', 'mem', toggleSD, ['a b/c', showAs('mixed')], v('Y'), 'Tukar pecahan dan perpuluhan'), K('mp', 'M+', 'mem', memory(1), ['M−', memory(-1)], v('M'), 'Tambah ke ingatan M'),
  ...[K('7', '7', 'num', '7', ['PEMALAR', constMenu]), K('8', '8', 'num', '8', ['UNIT', convMenu]), K('9', '9', 'num', '9', ['PADAM', clearMenu]), K('del', 'DEL', 'del', del, ['UNDO', restore], null, 'Padam satu'), K('ac', 'AC', 'del', clear, null, null, 'Kosongkan'),
    K('4', '4', 'num', '4', ['GCD', 'GCD(']), K('5', '5', 'num', '5', ['LCM', 'LCM(']), K('6', '6', 'num', '6', ['Int', 'Int(']), K('mul', '×', 'op', '×', ['nPr', 'P'], null, 'Darab'), K('div', '÷', 'op', '÷', ['nCr', 'nC'], null, 'Bahagi'),
    K('1', '1', 'num', '1', ['Rnd', 'Rnd(']), K('2', '2', 'num', '2', ['RanInt', 'RanInt(']), K('3', '3', 'num', '3', ['Ran#', 'Ran#']), K('add', '+', 'op', '+', ['Pol', 'Pol('], null, 'Tambah'), K('sub', '−', 'op', '-', ['Rec', 'Rec('], null, 'Tolak'),
    K('0', '0', 'num', '0'), K('dot', '.', 'num', '.', [',', ','], null, 'Titik perpuluhan'), K('exp', `×10${up('x')}`, 'num', 'E10', ['π', 'π'], ['e', 'e'], 'Darab 10 kuasa'), K('ans', 'Ans', 'num', 'Ans', ['SEJARAH', histMenu], null, 'Jawapan lepas'), K('eq', '=', 'op', equals, null, null, 'Sama dengan')].map(k => ({ ...k, wide: true })),
];
const keyMap = Object.fromEntries(KEYS.filter(isObj).map(k => [k.id, k]));
const HEX = { neg: 'A', dms: 'B', hyp: 'C', sin: 'D', cos: 'E', tan: 'F' };
const BASE_OK = ['shift', 'alpha', 'mode', 'setup', 'del', 'ac', 'lp', 'rp', 'mul', 'div', 'add', 'sub', 'ans', 'eq', ...'0123456789'];
const baseKey = k => S.mode === 'base' && HEX[k.id] ? [HEX[k.id], 'h' + HEX[k.id]] : null;

const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
$('pad').innerHTML = KEYS.map(k => k === 'dpad'
  ? `<div class="dpad"><button type="button" class="l" data-d="l" aria-label="Kiri">${arrow('M16 4v16L5 12z')}</button><button type="button" class="u" data-d="u" aria-label="Atas">${arrow('M4 16h16L12 5z')}</button><button type="button" class="d" data-d="d" aria-label="Bawah">${arrow('M4 8h16l-8 11z')}</button><button type="button" class="rr" data-d="r" aria-label="Kanan">${arrow('M8 4v16l11-8z')}</button></div>`
  : `<button type="button" class="k${k.wide ? ' w' : ''} ${k.fam.endsWith('k') ? k.fam : ''}" data-k="${k.id}" aria-label="${k.name || k.id}" style="--bg:var(--${k.fam});--fg:var(--on-${k.fam});--ed:var(--edge-${k.fam})"><span class="labs">${k.s ? `<span class="s">${k.s[0]}</span>` : ''}${k.a ? `<span class="a">${k.a[0]}</span>` : ''}</span><span class="cap"></span></button>`).join('');

function press(f) {
  if (S.set.buzz) try { navigator.vibrate?.(8); } catch { /* tidak disokong */ }
  if (typeof f === 'string') insert(f); else f();
  keep(); save(); draw();
}
function hit(k) {
  if (!['shift', 'alpha'].includes(k.id)) { const f = shift && k.s ? k.s[1] : alpha && k.a ? k.a[1] : baseKey(k)?.[1] || k.f; shift = alpha = false; press(f); } else press(k.f);
}
const DIR = { l: () => move(-1), r: () => move(1), u: () => vertical('u'), d: () => vertical('d') };
$('pad').addEventListener('click', e => { const b = e.target.closest('[data-k]'), d = e.target.closest('[data-d]'); if (b && !b.classList.contains('off')) hit(keyMap[b.dataset.k]); else if (d) press(DIR[d.dataset.d]); });
let hold = 0; // tahan DEL untuk padam berterusan
$('pad').addEventListener('pointerdown', e => { if (e.target.closest('[data-k=del]') && !shift) hold = setInterval(() => { if (!done && view !== 'list' && ed.root.length) press(del); }, 130); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(n => $('pad').addEventListener(n, () => clearInterval(hold)));
$('modeBtn').addEventListener('click', modeMenu);
$('themeBtn').addEventListener('click', themeSheet);

const TYPED = { '*': '×', '/': '÷', '+': '+', '-': '-', '(': '(', ')': ')', ',': ',', '.': '.', '!': '!', '%': '%', '=': '=', x: 'vX', y: 'vY', p: 'π', s: 'sin(', c: 'cos(', t: 'tan(', l: 'log(', n: 'ln(', e: 'e', i: 'i' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$('sheet').hidden) { if (e.key === 'Escape') { closeSheet(); draw(); } return; }
  const onButton = e.target.closest?.('button') && (e.key === 'Enter' || e.key === ' ');
  const act = onButton ? null : { Enter: equals, Backspace: del, Delete: clear, Escape: clear, ArrowLeft: DIR.l, ArrowRight: DIR.r, ArrowUp: DIR.u, ArrowDown: DIR.d, '^': power([]) }[e.key]
    || (S.mode === 'base' && /^[a-f]$/i.test(e.key) ? 'h' + e.key.toUpperCase() : /^\d$/.test(e.key) ? e.key : TYPED[e.key]);
  if (act) { e.preventDefault(); press(act); }
});

/* ===== mula ===== */
applyTheme();
addEventListener('resize', draw);
const startForm = { eqn: 1, stat: 1, dist: 1 }[S.mode] ? (S.mode = 'comp') : S.mode === 'table' && tableForm();
draw();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) addEventListener('load', () => { try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch { /* tidak dibenarkan di sini */ } });
}
