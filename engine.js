/* Enjin pengiraan. Tiada DOM di sini, jadi boleh diuji dengan Node.
   Ungkapan ialah "baris": tatasusunan token (string) dan struktur {t, a:[baris,…]}. */
(function (root) {
'use strict';

class CalcError extends Error { constructor(kind) { super(kind); this.kind = kind; } }
const fail = kind => { throw new CalcError(kind); };
const MATHS = 'Ralat matematik', SYNTAX = 'Ralat sintaks', DIM = 'Ralat dimensi', NOSOLVE = 'Tiada penyelesaian ditemui';

/* ---------- jenis nilai ---------- */
class Cx { constructor(re, im) { this.re = re; this.im = im; } }
class Mat { constructor(m) { this.m = m; } }
class Vec { constructor(v) { this.v = v; } }
class Pair { constructor(names, vals) { this.names = names; this.vals = vals; } }
const isN = x => typeof x === 'number';
const cx = (re, im) => im === 0 ? re : new Cx(re, im);
const re = x => x instanceof Cx ? x.re : x, im = x => x instanceof Cx ? x.im : 0;
const scalar = x => isN(x) || x instanceof Cx;
function check(x) {
  if (isN(x)) { if (!Number.isFinite(x) || Math.abs(x) >= 1e100) fail(MATHS); return Math.abs(x) < 1e-99 ? 0 : x; }
  if (x instanceof Cx) { check(x.re); check(x.im); }
  if (x instanceof Mat) x.m.forEach(r => r.forEach(check));
  if (x instanceof Vec) x.v.forEach(check);
  return x;
}
const real = x => isN(x) ? x : fail(MATHS);
const int = x => { x = real(x); const r = Math.round(x); return Math.abs(x - r) < 1e-10 ? r : fail(MATHS); };

/* ---------- aritmetik ---------- */
// Jumlah yang sepatutnya sifar tidak meninggalkan baki titik apung (1−0.9−0.1 = 0).
const plus = (a, b) => { const s = a + b; return Math.abs(s) < 1e-15 * 4 * Math.max(Math.abs(a), Math.abs(b)) ? 0 : s; };
const zip = (a, b, f) => a.length === b.length ? a.map((x, i) => f(x, b[i])) : fail(DIM);
function add(a, b) {
  if (isN(a) && isN(b)) return plus(a, b);
  if (scalar(a) && scalar(b)) return cx(plus(re(a), re(b)), plus(im(a), im(b)));
  if (a instanceof Mat && b instanceof Mat) return new Mat(zip(a.m, b.m, (r, s) => zip(r, s, plus)));
  if (a instanceof Vec && b instanceof Vec) return new Vec(zip(a.v, b.v, plus));
  return fail(MATHS);
}
const neg = a => isN(a) ? 0 - a : mul(-1, a);
const sub = (a, b) => add(a, neg(b));
function mul(a, b) {
  if (isN(a) && isN(b)) return a * b;
  if (scalar(a) && scalar(b)) return cx(plus(re(a) * re(b), -im(a) * im(b)), plus(re(a) * im(b), im(a) * re(b)));
  if (b instanceof Mat && isN(a)) return new Mat(b.m.map(r => r.map(x => a * x)));
  if (b instanceof Vec && isN(a)) return new Vec(b.v.map(x => a * x));
  if (isN(b) && !scalar(a)) return mul(b, a);
  if (a instanceof Mat && b instanceof Mat) {
    if (a.m[0].length !== b.m.length) fail(DIM);
    return new Mat(a.m.map(r => b.m[0].map((_, j) => r.reduce((s, x, k) => plus(s, x * b.m[k][j]), 0))));
  }
  if (a instanceof Vec && b instanceof Vec) { // hasil darab silang
    if (a.v.length !== b.v.length) fail(DIM);
    const [p, q, r = 0] = a.v, [s, t, u = 0] = b.v;
    return new Vec([plus(q * u, -r * t), plus(r * s, -p * u), plus(p * t, -q * s)]);
  }
  return fail(MATHS);
}
function div(a, b) {
  if (isN(b)) { if (b === 0) fail(MATHS); if (isN(a)) return a / b; if (a instanceof Cx) return cx(a.re / b, a.im / b); return mul(1 / b, a); }
  if (b instanceof Cx && scalar(a)) { const d = b.re * b.re + b.im * b.im, n = mul(a, new Cx(b.re, -b.im)); return cx(re(n) / d, im(n) / d); }
  return fail(MATHS);
}
const dot = (a, b) => a instanceof Vec && b instanceof Vec ? zip(a.v, b.v, (x, y) => x * y).reduce(plus, 0) : fail(MATHS);
function abs(a) {
  if (isN(a)) return Math.abs(a);
  if (a instanceof Cx) return Math.hypot(a.re, a.im);
  if (a instanceof Vec) return Math.sqrt(a.v.reduce((s, x) => s + x * x, 0));
  return new Mat(a.m.map(r => r.map(Math.abs)));
}
function det(M) {
  const m = M instanceof Mat ? M.m : fail(MATHS), n = m.length;
  if (n !== m[0].length) fail(DIM);
  if (n === 1) return m[0][0];
  if (n === 2) return plus(m[0][0] * m[1][1], -m[0][1] * m[1][0]);
  let s = 0;
  for (let j = 0; j < n; j++) s = plus(s, (j % 2 ? -1 : 1) * m[0][j] * det(new Mat(m.slice(1).map(r => r.filter((_, k) => k !== j)))));
  return s;
}
function inv(M) {
  const d = det(M), m = M.m, n = m.length;
  if (d === 0) fail(MATHS);
  if (n === 1) return new Mat([[1 / d]]);
  return new Mat(m.map((_, i) => m.map((_, j) => {
    const minor = m.filter((_, r) => r !== j).map(r => r.filter((_, c) => c !== i));
    return 0 + ((i + j) % 2 ? -1 : 1) * det(new Mat(minor)) / d;
  })));
}
const trn = M => M instanceof Mat ? new Mat(M.m[0].map((_, j) => M.m.map(r => r[j]))) : fail(MATHS);

/* ---------- nombor nisbah dan bentuk tepat ---------- */
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
function ratio(x, tol, maxD) { // pecahan berterusan
  const s = Math.sign(x), y = Math.abs(x);
  let [h0, h1, k0, k1, r] = [0, 1, 1, 0, y];
  for (let i = 0; i < 40; i++) {
    const a = Math.floor(r);
    [h0, h1] = [h1, a * h1 + h0]; [k0, k1] = [k1, a * k1 + k0];
    if (k1 > maxD) return null;
    if (Math.abs(y - h1 / k1) <= tol * y) return [s * h1, k1];
    r = 1 / (r - a);
    if (!Number.isFinite(r)) return null;
  }
  return null;
}
const near = x => { const r = Math.round(x); return Math.abs(x - r) < 4e-15 * Math.max(1, Math.abs(x)) * 4 ? r : x; };
function splitSquare(n) { let b = 1; for (let k = 2; k * k <= n; k++) while (n % (k * k) === 0) { n /= k * k; b *= k; } return [b, n]; }
/* (a + b√c)/d, atau nπ/d. null bermakna hanya bentuk perpuluhan. */
function exact(x) {
  if (!isN(x) || x === 0 || Number.isInteger(x)) return null;
  const y = Math.abs(x);
  if (y < 1e-7 || y > 1e9) return null;
  const f = ratio(x, 1e-14, 99999);
  if (f) return f[1] === 1 ? null : String(Math.abs(f[0])).length + String(f[1]).length <= 9 ? { a: f[0], b: 0, c: 1, d: f[1] } : null;
  const p = ratio(x / Math.PI, 1e-14, 360);
  if (p && Math.abs(p[0]) < 1e5) return { pi: p[0], d: p[1] };
  const q = ratio(x * x, 4e-14, 9999);
  if (q && q[0] * q[1] < 1e10) {
    const [b, c] = splitSquare(q[0] * q[1]), g = gcd(b, q[1]);
    if (c < 1000 && b / g < 1000) return { a: 0, b: Math.sign(x) * b / g, c, d: q[1] / g };
  }
  if (y < 200) for (let d = 1; d <= 12; d++) for (let a = -60; a <= 60; a++) {
    if (!a) continue;
    const t = x * d - a, n = Math.round(t * t);
    if (n < 2 || n > 5000 || Math.abs(t * t - n) > 2e-13 * (1 + Math.abs(t)) * (1 + Math.abs(a) / 10)) continue;
    const [b, c] = splitSquare(n);
    if (c === 1) continue;
    const g = gcd(gcd(a, b), d);
    return { a: a / g, b: Math.sign(t) * b / g, c, d: d / g };
  }
  return null;
}
// Untuk hasil berangka (kamiran, terbitan, SOLVE): bersihkan ralat kecil kaedah berangka.
function tidy(x, tol = 1e-11) {
  if (!isN(x) || x === 0) return x;
  const f = ratio(x, tol, 1000);
  return f && Math.abs(f[0]) < 1e7 ? f[0] / f[1] : x;
}

/* ---------- fungsi ---------- */
const D2R = Math.PI / 180;
const toDeg = (x, u) => u === 'D' ? x : u === 'G' ? x * 0.9 : (k => Math.abs(k - Math.round(k)) < 1e-12 * Math.max(1, Math.abs(k)) ? Math.round(k) * 15 : null)(x / (Math.PI / 12));
const fromRad = (x, u) => { if (u === 'R') return x; const y = x / D2R / (u === 'G' ? 0.9 : 1), r = Math.round(y); return Math.abs(y - r) < 1e-12 * Math.max(1, Math.abs(y)) ? r : y; };
const toRad = (x, u) => u === 'R' ? x : x * D2R * (u === 'G' ? 0.9 : 1);
const SIN = { 0: 0, 30: .5, 90: 1, 150: .5, 180: 0, 210: -.5, 270: -1, 330: -.5 };
const TAN = { 0: 0, 45: 1, 135: -1, 180: 0, 225: 1, 315: -1 };
const mod360 = d => { const r = near(((d % 360) + 360) % 360); return r === 360 ? 0 : r; };
function sin(x, u) { const d = toDeg(x, u); if (d === null) return Math.sin(x); const r = mod360(d); return r in SIN ? SIN[r] : Math.sin(r * D2R); }
function cos(x, u) { const d = toDeg(x, u); if (d === null) return Math.cos(x); const r = mod360(d + 90); return r in SIN ? SIN[r] : Math.cos(mod360(d) * D2R); }
function tan(x, u) { const d = toDeg(x, u); if (d === null) return Math.tan(x); const r = mod360(d); if (r === 90 || r === 270) fail(MATHS); return r in TAN ? TAN[r] : Math.tan(r * D2R); }

function fact(n) { n = int(n); if (n < 0 || n > 69) fail(MATHS); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }
function nPr(n, r) { n = int(n); r = int(r); if (r < 0 || n < r || n >= 1e10) fail(MATHS); let p = 1; for (let i = 0; i < r; i++) { p *= n - i; if (p >= 1e100) fail(MATHS); } return p; }
function nCr(n, r) { n = int(n); r = int(r); if (r < 0 || n < r || n >= 1e10) fail(MATHS); r = Math.min(r, n - r); let p = 1; for (let i = 1; i <= r; i++) { p = p * (n - r + i) / i; if (p < 9e15) p = Math.round(p); if (p >= 1e100) fail(MATHS); } return p; }

function sqrt(x, c) {
  if (isN(x)) { if (x >= 0) return Math.sqrt(x); return c ? new Cx(0, Math.sqrt(-x)) : fail(MATHS); }
  if (!(x instanceof Cx)) fail(MATHS);
  const r = abs(x), s = Math.sqrt((r + x.re) / 2);
  return cx(s, x.im < 0 ? -Math.sqrt((r - x.re) / 2) : Math.sqrt((r - x.re) / 2));
}
function realRoot(n, x) {
  if (n === 0) fail(MATHS);
  if (n === 3) return Math.cbrt(x);
  if (x === 0) return n > 0 ? 0 : fail(MATHS);
  if (x < 0 && !(Number.isInteger(n) && n % 2)) fail(MATHS);
  const r = Math.sign(x) * Math.pow(Math.abs(x), 1 / n), k = Math.round(r);
  return Math.pow(k, n) === x ? k : r;
}
function pow(a, b, c) {
  if (a instanceof Mat) {
    const n = int(b); if (n === -1) return inv(a); if (n < 1 || n > 9) fail(MATHS);
    if (a.m.length !== a.m[0].length) fail(DIM);
    let r = a; for (let i = 1; i < n; i++) r = mul(r, a); return r;
  }
  if (!scalar(a) || !scalar(b)) fail(MATHS);
  if (isN(a) && isN(b)) {
    if (a === 0 && b <= 0) fail(MATHS);
    if (a >= 0 || Number.isInteger(b)) return near(Math.pow(a, b));
    const f = ratio(b, 1e-14, 999);
    if (f && f[1] % 2) return Math.pow(realRoot(f[1], a), f[0]);
    if (!c) fail(MATHS);
  }
  if (isN(b) && Number.isInteger(b) && Math.abs(b) < 1000) {
    let r = 1; for (let i = 0; i < Math.abs(b); i++) r = mul(r, a);
    return b < 0 ? div(1, r) : r;
  }
  if (a === 0) fail(MATHS);
  const lr = Math.log(abs(a)), th = Math.atan2(im(a), re(a));
  const m = Math.exp(re(b) * lr - im(b) * th), g = im(b) * lr + re(b) * th;
  return cx(m * Math.cos(g), m * Math.sin(g));
}
const logOf = x => x > 0 ? x : fail(MATHS);
function logb(b, x) { b = logOf(real(b)); x = logOf(real(x)); if (b === 1) fail(MATHS); const y = Math.log(x) / Math.log(b), r = Math.round(y); return Math.pow(b, r) === x ? r : y; }

/* ---------- kalkulus ---------- */
const GKX = [0.991455371120812639206854697526329, 0.949107912342758524526189684047851, 0.864864423359769072789712788640926, 0.741531185599394439863864773280788, 0.586087235467691130294144691693013, 0.405845151377397166906606412076961, 0.207784955007898467600689403773245, 0];
const GKK = [0.022935322010529224963732008058970, 0.063092092629978553290700663189204, 0.104790010322250183839876322541518, 0.140653259715525918745189590510238, 0.169004726639267902826583426598550, 0.190350578064785409913256402421014, 0.204432940075298892414161999234649, 0.209482141084727828012999174891714];
const GKG = [0, 0.129484966168869693270611432679082, 0, 0.279705391489276667901467771423780, 0, 0.381830050505118944950369775488975, 0, 0.417959183673469387755102040816327];
function integrate(f, a, b) {
  if (a === b) return 0;
  let evals = 0, size = 0;
  const rule = (lo, hi) => {
    const c = (lo + hi) / 2, h = (hi - lo) / 2; let k = 0, g = 0, m = 0;
    GKX.forEach((x, i) => (x ? [-x, x] : [0]).forEach(s => { const y = real(f(c + h * s)); evals++; k += GKK[i] * y; g += GKG[i] * y; m += GKK[i] * Math.abs(y); }));
    return { lo, hi, v: k * h, e: Math.abs((k - g) * h), m: Math.abs(m * h) };
  };
  const n = 8, parts = Array.from({ length: n }, (_, i) => rule(a + (b - a) * i / n, a + (b - a) * (i + 1) / n));
  for (;;) {
    size = parts.reduce((s, p) => s + p.m, 0);
    const e = parts.reduce((s, p) => s + p.e, 0);
    if (e <= 1e-12 * size) break;
    if (evals > 30000) { if (e > 1e-6 * size) fail(MATHS); break; }
    let w = 0; parts.forEach((p, i) => { if (p.e > parts[w].e) w = i; });
    const p = parts[w], c = (p.lo + p.hi) / 2;
    if (c === p.lo || c === p.hi) fail(MATHS);
    parts.splice(w, 1, rule(p.lo, c), rule(c, p.hi));
  }
  const v = parts.map(p => p.v).sort((x, y) => Math.abs(x) - Math.abs(y)).reduce((s, x) => s + x, 0);
  return Math.abs(v) < 1e-13 * size ? 0 : tidy(v, 1e-13);
}
function derive(f, x) { // kaedah Ridders
  const y0 = real(f(x));
  let h = Math.max(Math.abs(x), 1) * 0.05, best = 0, err = Infinity, prev = [];
  for (let i = 0; i < 14; i++, h /= 1.6) {
    let row;
    try { row = [(real(f(x + h)) - real(f(x - h))) / (2 * h)]; } catch (e) { prev = []; continue; }
    let fac = 1;
    for (let j = 1; j <= prev.length; j++) {
      fac *= 2.56; row[j] = (row[j - 1] * fac - prev[j - 1]) / (fac - 1);
      const e = Math.max(Math.abs(row[j] - row[j - 1]), Math.abs(row[j] - prev[j - 1]));
      if (e <= err) { err = e; best = row[j]; }
    }
    prev = row;
  }
  if (!(err < 1e-4 * Math.max(1, Math.abs(best), Math.abs(y0)))) fail(MATHS);
  return Math.abs(best) < 1e-11 * Math.max(1, Math.abs(y0)) ? 0 : tidy(best, 1e-10);
}
function solve(f, guess) {
  const F = x => { try { const y = f(x); return isN(y) && Number.isFinite(y) ? y : NaN; } catch (e) { if (e.kind === SYNTAX) throw e; return NaN; } };
  const ok = (x, scale) => Math.abs(F(x)) <= 1e-9 * Math.max(1, scale);
  const finish = x => { for (const c of [tidy(x, 1e-9), Number(x.toPrecision(13))]) if (Math.abs(F(c)) <= Math.max(Math.abs(F(x)) * 2, 1e-13)) return c; return x; };
  const newton = x => {
    for (let i = 0; i < 80; i++) {
      const y = F(x); if (Number.isNaN(y)) return NaN; if (y === 0) return x;
      const h = Math.max(1e-6, Math.abs(x) * 1e-6), d = (F(x + h) - F(x - h)) / (2 * h);
      if (!d || Number.isNaN(d)) return NaN;
      const n = x - y / d;
      if (!Number.isFinite(n) || Math.abs(n) > 1e50) return NaN;
      if (Math.abs(n - x) <= 1e-15 * Math.max(1, Math.abs(n))) return n;
      x = n;
    }
    return x;
  };
  if (F(guess) === 0) return guess;
  const x = newton(guess);
  if (!Number.isNaN(x) && ok(x, Math.min(Math.abs(F(guess)) || 1, 1))) return finish(x);
  for (const R of [10, 100, 1e4, 1e6]) {
    let a = guess - R, fa = F(a), best = null;
    for (let i = 1; i <= 800; i++) {
      const b = guess - R + 2 * R * i / 800 + R * 1.234e-7, fb = F(b);
      if (fa === 0) best = pick(best, a, guess);
      else if (fa * fb < 0) {
        let lo = a, hi = b, fl = fa;
        for (let k = 0; k < 200 && hi - lo > 1e-15 * Math.max(1, Math.abs(lo)); k++) { const m = (lo + hi) / 2, fm = F(m); if (fm === 0) { lo = hi = m; break; } if (fl * fm < 0) hi = m; else { lo = m; fl = fm; } }
        const m = (lo + hi) / 2;
        if (Math.abs(F(m)) <= 1e-6 * Math.max(1, Math.min(Math.abs(fa), Math.abs(fb)))) best = pick(best, m, guess);
      }
      a = b; fa = fb;
    }
    if (best !== null) return finish(best);
  }
  return fail(NOSOLVE);
}
const pick = (best, x, g) => best === null || Math.abs(x - g) < Math.abs(best - g) ? x : best;

/* ---------- penukaran unit: [dari, ke, faktor] ---------- */
const CONV = [['in', 'cm', 2.54], ['ft', 'm', .3048], ['yd', 'm', .9144], ['batu', 'km', 1.609344], ['batu nautika', 'm', 1852], ['ekar', 'm²', 4046.8564224],
  ['gal (US)', 'L', 3.785411784], ['gal (UK)', 'L', 4.54609], ['pc', 'km', 3.0856775814913674e13], ['km/j', 'm/s', 1 / 3.6], ['oz', 'g', 28.349523125], ['lb', 'kg', .45359237],
  ['atm', 'Pa', 101325], ['mmHg', 'Pa', 133.322387415], ['hp', 'kW', .745699871582270], ['kgf/cm²', 'Pa', 98066.5], ['kgf·m', 'J', 9.80665], ['lbf/in²', 'kPa', 6.894757293168361], ['°F', '°C', 0], ['kal', 'J', 4.184]];
function convert(k, x) {
  const [i, back] = [parseInt(k, 10), k.endsWith('r')], f = CONV[i][2];
  x = real(x);
  if (!f) return back ? plus(x * 1.8, 32) : (x - 32) / 1.8;
  return i === 9 ? (back ? x * 3.6 : x / 3.6) : back ? x / f : x * f;
}

/* ---------- penghurai ---------- */
const VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'M'].map(v => 'v' + v);
const real1 = f => (x, e) => f(real(x), e);
const FN = {
  'sin(': real1((x, e) => sin(x, e.unit)), 'cos(': real1((x, e) => cos(x, e.unit)), 'tan(': real1((x, e) => tan(x, e.unit)),
  'asin(': real1((x, e) => Math.abs(x) > 1 ? fail(MATHS) : fromRad(Math.asin(x), e.unit)), 'acos(': real1((x, e) => Math.abs(x) > 1 ? fail(MATHS) : fromRad(Math.acos(x), e.unit)), 'atan(': real1((x, e) => fromRad(Math.atan(x), e.unit)),
  'sinh(': real1(Math.sinh), 'cosh(': real1(Math.cosh), 'tanh(': real1(Math.tanh),
  'asinh(': real1(Math.asinh), 'acosh(': real1(x => x < 1 ? fail(MATHS) : Math.acosh(x)), 'atanh(': real1(x => Math.abs(x) >= 1 ? fail(MATHS) : Math.atanh(x)),
  'log(': real1(x => Math.log10(logOf(x))), 'ln(': real1(x => Math.log(logOf(x))),
  '(': x => x, 'Rnd(': real1((x, e) => e.round ? e.round(x) : Number(x.toPrecision(10))), 'Int(': real1(Math.trunc), 'Intg(': real1(Math.floor),
  'det(': x => det(x), 'Trn(': x => trn(x), 'Conjg(': x => scalar(x) ? cx(re(x), -im(x)) : fail(MATHS),
  'arg(': (x, e) => scalar(x) && abs(x) ? fromRad(Math.atan2(im(x), re(x)), e.unit) : fail(MATHS),
};
const FN2 = {
  'Pol(': (x, y, e) => { x = real(x); y = real(y); if (!x && !y) fail(MATHS); return new Pair(['r', 'θ'], [Math.hypot(x, y), fromRad(Math.atan2(y, x), e.unit)]); },
  'Rec(': (r, t, e) => { r = real(r); t = real(t); return new Pair(['X', 'Y'], [r * cos(t, e.unit), r * sin(t, e.unit)]); },
  'GCD(': (a, b) => gcd(int(a), int(b)), 'LCM(': (a, b) => { a = int(a); b = int(b); return a && b ? Math.abs(a * b) / gcd(a, b) : 0; },
  'RanInt(': (a, b) => { a = int(a); b = int(b); return a > b ? fail(MATHS) : a + Math.floor(Math.random() * (b - a + 1)); },
};
const isDigit = t => typeof t === 'string' && t.length === 1 && (t >= '0' && t <= '9' || t === '.');

function parse(row) {
  let p = 0;
  const peek = () => row[p], eat = t => row[p] === t && ++p;
  const slot = r => r.length ? parse(r) : fail(SYNTAX);
  const withX = (e, x) => ({ ...e, vars: { ...e.vars, X: x } });

  function sum() {
    let l = product();
    for (;;) {
      if (eat('+')) { const a = l, b = product(); l = e => add(a(e), b(e)); }
      else if (eat('-')) { const a = l, b = product(); l = e => sub(a(e), b(e)); }
      else return l;
    }
  }
  function product() {
    let l = dots();
    for (;;) {
      if (eat('×')) { const a = l, b = dots(); l = e => mul(a(e), b(e)); }
      else if (eat('÷')) { const a = l, b = dots(); l = e => div(a(e), b(e)); }
      else return l;
    }
  }
  function dots() { let l = perm(); while (eat('•')) { const a = l, b = perm(); l = e => dot(a(e), b(e)); } return l; }
  function perm() {
    let l = implied();
    for (;;) {
      const op = peek();
      if (op !== 'P' && op !== 'nC' && op !== '∠') return l;
      p++; const a = l, b = implied();
      l = op === 'P' ? e => nPr(a(e), b(e)) : op === 'nC' ? e => nCr(a(e), b(e))
        : e => { const r = real(a(e)), t = real(b(e)); return cx(r * cos(t, e.unit), r * sin(t, e.unit)); };
    }
  }
  const starts = t => t !== undefined && (typeof t === 'object' ? t.t !== 'pow' : !['+', '-', '×', '÷', ')', ',', '=', 'P', 'nC', '∠', '•', '!', '%', '°', '.'].includes(t) && !t.startsWith('cv') && t !== 'E10' && !isDigit(t));
  function implied() { let l = unary(); while (starts(peek())) { const a = l, b = postfix(); l = e => mul(a(e), b(e)); } return l; }
  function unary() { if (eat('-')) { const a = unary(); return e => neg(a(e)); } if (eat('+')) return unary(); return postfix(); }
  function postfix() {
    let l = primary();
    for (;;) {
      const t = peek(), a = l;
      if (t && t.t === 'pow') { p++; const b = slot(t.a[0]); l = e => pow(a(e), b(e), e.complex); }
      else if (eat('!')) l = e => fact(a(e));
      else if (eat('%')) l = e => div(a(e), 100);
      else if (typeof t === 'string' && t.startsWith('cv')) { p++; l = e => convert(t.slice(2), a(e)); }
      else return l;
    }
  }
  function number() {
    let s = ''; while (isDigit(peek())) s += row[p++];
    if (peek() === 'E10') { p++; let x = ''; if (eat('-')) x = '-'; else eat('+'); while (isDigit(peek())) x += row[p++]; if (!s) s = '1'; if (!/^-?\d+$/.test(x)) fail(SYNTAX); s += 'e' + x; }
    if (!/^(\d+\.?\d*|\.\d+)(e-?\d+)?$/.test(s)) fail(SYNTAX);
    return Number(s);
  }
  function primary() {
    const t = peek();
    if (t === undefined) fail(SYNTAX);
    if (typeof t === 'object') { p++; return struct(t); }
    if (isDigit(t) || t === 'E10') {
      let v = number();
      if (eat('°')) { let k = 60; while (k <= 3600 && isDigit(peek())) { v += number() / k; k *= 60; if (!eat('°')) fail(SYNTAX); } }
      return () => v;
    }
    p++;
    if (t === 'π') return () => Math.PI;
    if (t === 'e') return () => Math.E;
    if (t === 'i') return e => e.complex ? new Cx(0, 1) : fail(MATHS);
    if (t === 'Ran#') return () => Math.floor(Math.random() * 1000) / 1000;
    if (t === 'Ans') return e => e.ans;
    if (VARS.includes(t)) return e => e.vars[t[1]] ?? 0;
    if (/^(Mat|Vct)/.test(t)) return e => e.store[t] || fail('Belum ditakrif: ' + t);
    if (t.startsWith('k:')) { const v = CONST[+t.slice(2)][2]; return () => v; }
    if (FN[t]) { const a = sum(); if (!eat(')') && p < row.length) fail(SYNTAX); const f = FN[t]; return e => f(a(e), e); }
    if (FN2[t]) { const a = sum(); if (!eat(',')) fail(SYNTAX); const b = sum(); if (!eat(')') && p < row.length) fail(SYNTAX); const f = FN2[t]; return e => f(a(e), b(e), e); }
    return fail(SYNTAX);
  }
  function struct(s) {
    const [a, b, c] = s.a.map(slot);
    switch (s.t) {
      case 'frac': return e => div(a(e), b(e));
      case 'mix': return e => { const w = real(a(e)), f = real(b(e)) / (real(c(e)) || fail(MATHS)); return w < 0 ? w - f : w + f; };
      case 'sqrt': return e => sqrt(a(e), e.complex);
      case 'cbrt': return e => Math.cbrt(real(a(e)));
      case 'root': return e => realRoot(real(a(e)), real(b(e)));
      case 'logb': return e => logb(a(e), b(e));
      case 'abs': return e => abs(a(e));
      case 'int': return e => integrate(x => a(withX(e, x)), real(b(e)), real(c(e)));
      case 'diff': return e => derive(x => a(withX(e, x)), real(b(e)));
      case 'sum': return e => { const lo = int(b(e)), hi = int(c(e)); if (lo > hi || hi - lo > 1e5) fail(MATHS); let r = 0; for (let x = lo; x <= hi; x++) r = add(r, a(withX(e, x))); return r; };
    }
    return fail(SYNTAX);
  }
  const f = sum();
  if (p < row.length) fail(SYNTAX);
  return f;
}
const evaluate = (row, env) => check(parse(row)(env));
function equation(row) { // f(X) = kiri − kanan
  const i = row.indexOf('=');
  if (i < 0) return parse(row);
  const l = parse(row.slice(0, i)), r = parse(row.slice(i + 1));
  return e => sub(l(e), r(e));
}
function varsIn(row, out = new Set(), bound = false) {
  for (const t of row) {
    if (typeof t === 'object') { const own = ['int', 'diff', 'sum'].includes(t.t); t.a.forEach((r, i) => varsIn(r, out, bound || own && i === 0)); }
    else if (VARS.includes(t) && !(bound && t === 'vX')) out.add(t[1]);
  }
  return out;
}

/* ---------- asas nombor, 32-bit bertanda ---------- */
function evalBase(row, base, ans) {
  let p = 0;
  const wrap = x => x > 2147483647 || x < -2147483648 ? fail(MATHS) : x;
  const eat = t => row[p] === t && ++p;
  const level = (next, ops) => () => { let l = next(); while (typeof row[p] === 'string' && Object.hasOwn(ops, row[p])) { const f = ops[row[p++]]; l = wrap(f(l, next())); } return l; };
  const atom = () => {
    if (eat('-')) return wrap(-atom());
    const t = row[p];
    if (t === 'Not(' || t === 'Neg(' || t === '(') { p++; const v = or(); if (!eat(')') && p < row.length) fail(SYNTAX); return t === '(' ? v : t === 'Not(' ? ~v : wrap(-v); }
    if (eat('Ans')) return ans;
    let s = ''; while (/^[0-9]$|^h[A-F]$/.test(row[p] || '')) s += row[p++].slice(-1);
    if (!s || [...s].some(c => parseInt(c, 16) >= base)) fail(SYNTAX);
    const v = parseInt(s, base);
    return base === 10 ? wrap(v) : v > 0xffffffff ? fail(MATHS) : v | 0;
  };
  const prod = level(atom, { '×': (a, b) => a * b, '÷': (a, b) => b ? Math.trunc(a / b) : fail(MATHS) });
  const sum = level(prod, { '+': (a, b) => a + b, '-': (a, b) => a - b });
  const and = level(sum, { and: (a, b) => a & b });
  const or = level(and, { or: (a, b) => a | b, xor: (a, b) => a ^ b, xnor: (a, b) => ~(a ^ b) });
  const v = or();
  return p < row.length ? fail(SYNTAX) : v;
}
const baseStr = (v, base) => base === 10 ? String(v) : (v >>> 0).toString(base).toUpperCase();

/* ---------- persamaan ---------- */
function linear(A) { // matriks imbuhan n×(n+1)
  const n = A.length, m = A.map(r => r.slice(0, n)), d = det(new Mat(m));
  if (d === 0) fail(Array.from({ length: n }, (_, j) => det(new Mat(m.map((r, i) => r.map((x, k) => k === j ? A[i][n] : x))))).some(x => x) ? 'Tiada penyelesaian' : 'Penyelesaian tak terhingga');
  return m.map((_, j) => det(new Mat(m.map((r, i) => r.map((x, k) => k === j ? A[i][n] : x)))) / d + 0);
}
function quadratic(a, b, c) {
  if (a === 0) fail(MATHS);
  const D = plus(b * b, -4 * a * c);
  if (D === 0) return [-b / (2 * a) + 0];
  if (D < 0) { const r = -b / (2 * a) + 0, i = Math.sqrt(-D) / Math.abs(2 * a); return [new Cx(r, i), new Cx(r, -i)]; }
  const q = -(b + (b < 0 ? -1 : 1) * Math.sqrt(D)) / 2;
  return [q / a, c / q].map(x => tidy(x, 1e-15) + 0).sort((x, y) => y - x);
}
function cubic(a, b, c, d) {
  if (a === 0) fail(MATHS);
  const f = x => ((a * x + b) * x + c) * x + d, mag = x => Math.abs(a * x ** 3) + Math.abs(b * x * x) + Math.abs(c * x) + Math.abs(d);
  const zero = x => Math.abs(f(x)) <= 1e-13 * mag(x);
  const crit = plus(4 * b * b, -12 * a * c) >= 0 ? quadratic(3 * a, 2 * b, c).slice().sort((x, y) => x - y) : [];
  for (const k of crit) if (zero(k) || k === 0 && d === 0) {
    const s = tidy(k, 1e-12), o = tidy(-b / a - 2 * s, 1e-12) + 0;
    return Math.abs(o - s) < 1e-7 * Math.max(1, Math.abs(s)) ? [s] : [o, s].sort((x, y) => y - x);
  }
  const R = 1 + Math.max(Math.abs(b), Math.abs(c), Math.abs(d)) / Math.abs(a);
  let [lo, hi] = [-R, R];
  if (crit.length === 2) { if (f(-R) * f(crit[0]) < 0) hi = crit[0]; else lo = crit[1]; }
  const sl = Math.sign(f(lo));
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (Math.sign(f(m)) === sl) lo = m; else hi = m; }
  let r = (lo + hi) / 2; const t = tidy(r, 1e-11); if (d === 0 && Math.abs(r) < 1e-14 * R) r = 0; else if (zero(t)) r = t;
  const q1 = plus(b, a * r), q0 = r ? -d / r : c;
  const rest = quadratic(a, q1, q0).map(x => isN(x) ? (zero(tidy(x, 1e-11)) ? tidy(x, 1e-11) : x) : x);
  return isN(rest[0]) ? [r, ...rest].sort((x, y) => y - x).map(x => x + 0) : [r, ...rest];
}

/* ---------- statistik ---------- */
function stat1(xs, fs) {
  const n = fs.reduce((a, b) => a + b, 0);
  if (!(n > 0) || fs.some(f => f < 0)) fail(MATHS);
  const S = g => xs.reduce((s, x, i) => s + fs[i] * g(x), 0);
  const sx = S(x => x), mean = sx / n, ss = S(x => (x - mean) ** 2);
  const o = { n, mean, sx, sxx: S(x => x * x), sd: Math.sqrt(ss / n), varp: ss / n, s: n > 1 ? Math.sqrt(ss / (n - 1)) : null };
  const used = xs.filter((_, i) => fs[i] > 0); o.min = Math.min(...used); o.max = Math.max(...used);
  if (fs.every(Number.isInteger) && n <= 1e5) {
    const all = xs.flatMap((x, i) => Array(fs[i]).fill(x)).sort((a, b) => a - b);
    const med = a => a.length ? (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2 : null, h = Math.floor(n / 2);
    o.med = med(all); o.q1 = n > 1 ? med(all.slice(0, h)) : o.med; o.q3 = n > 1 ? med(all.slice(n - h)) : o.med;
  }
  return o;
}
const pos = a => a.every(x => x > 0) ? a.map(Math.log) : fail(MATHS);
const REG = {
  lin: { name: 'Linear', eq: 'y = A + Bx' }, quad: { name: 'Kuadratik', eq: 'y = A + Bx + Cx²' }, ln: { name: 'Logaritma', eq: 'y = A + B ln x' }, exp: { name: 'Eksponen e', eq: 'y = Ae^(Bx)' },
  ab: { name: 'Eksponen ab', eq: 'y = AB^x' }, pow: { name: 'Kuasa', eq: 'y = Ax^B' }, inv: { name: 'Songsang', eq: 'y = A + B/x' },
};
function regress(type, xs, ys) {
  const n = xs.length; if (n < 2) fail('Perlu sekurang-kurangnya 2 titik');
  if (type === 'quad') {
    if (n < 3) fail('Perlu sekurang-kurangnya 3 titik');
    const m = xs.reduce((a, b) => a + b, 0) / n, u = xs.map(x => x - m), P = k => u.reduce((s, x) => s + x ** k, 0), Q = k => u.reduce((s, x, i) => s + x ** k * ys[i], 0);
    const [a, b, c] = linear([[n, P(1), P(2), Q(0)], [P(1), P(2), P(3), Q(1)], [P(2), P(3), P(4), Q(2)]]);
    const co = [a - b * m + c * m * m, b - 2 * c * m, c].map(x => Math.abs(x) < 1e-12 ? 0 : tidy(x, 1e-11));
    return { co, y: x => co[0] + co[1] * x + co[2] * x * x, x: y => quadratic(co[2], co[1], co[0] - y) };
  }
  const X = type === 'ln' || type === 'pow' ? pos(xs) : type === 'inv' ? xs.map(x => x ? 1 / x : fail(MATHS)) : xs, Y = ['exp', 'ab', 'pow'].includes(type) ? pos(ys) : ys;
  const mx = X.reduce((a, b) => a + b, 0) / n, my = Y.reduce((a, b) => a + b, 0) / n;
  let sxx = 0, sxy = 0, syy = 0; X.forEach((x, i) => { sxx += (x - mx) ** 2; sxy += (x - mx) * (Y[i] - my); syy += (Y[i] - my) ** 2; });
  if (!sxx) fail(MATHS);
  const B = sxy / sxx, A = my - B * mx, r = syy ? sxy / Math.sqrt(sxx * syy) : null, z = x => Math.abs(x) < 1e-13 ? 0 : tidy(x, 1e-12);
  const log = Y !== ys, co = [log ? Math.exp(A) : A, type === 'ab' ? Math.exp(B) : B].map(z), T = type === 'ln' || type === 'pow' ? Math.log : type === 'inv' ? x => 1 / x : x => x, U = type === 'ln' || type === 'pow' ? Math.exp : type === 'inv' ? x => 1 / x : x => x;
  return { co, r: r === null ? null : near(r), y: x => { const v = A + B * T(x); return tidy(check(log ? Math.exp(v) : v), 1e-13); }, x: y => [tidy(check(U(((log ? Math.log(y) : y) - A) / B)), 1e-13)] };
}
function erfc(x) { // siri Taylor untuk x kecil, pecahan berterusan untuk x besar
  if (x < 0) return 2 - erfc(-x);
  if (x < 2.5) { let s = x, t = x; for (let n = 1; n < 100; n++) { t *= -x * x / n; s += t / (2 * n + 1); if (Math.abs(t) < 1e-18) break; } return 1 - 2 / Math.sqrt(Math.PI) * s; }
  let f = 0; for (let k = 80; k > 0; k--) f = k / 2 / (x + f);
  return Math.exp(-x * x) / Math.sqrt(Math.PI) / (x + f);
}
const normUpper = z => erfc(z / Math.SQRT2) / 2;
function binom(n, p, r) {
  n = int(n); r = int(r); if (n < 0 || n > 5000 || p < 0 || p > 1 || r < 0 || r > n) fail(MATHS);
  const lf = [0]; for (let i = 1; i <= n; i++) lf[i] = lf[i - 1] + Math.log(i);
  const P = k => p === 0 ? +(k === 0) : p === 1 ? +(k === n) : n < 60 ? nCr(n, k) * p ** k * (1 - p) ** (n - k) : Math.exp(lf[n] - lf[k] - lf[n - k] + k * Math.log(p) + (n - k) * Math.log1p(-p));
  let lo = 0, hi = 0; for (let k = 0; k <= r; k++) lo += P(k); for (let k = r; k <= n; k++) hi += P(k);
  return { eq: P(r), le: Math.min(1, lo), ge: Math.min(1, hi), mean: n * p, var: n * p * (1 - p), sd: Math.sqrt(n * p * (1 - p)) };
}

/* ---------- paparan nombor ---------- */
// set.fmt: 'norm' | 'norm1' | 'fix' | 'sci', set.dg: bilangan digit. Pulangan {m, e}.
function format(x, set) {
  if (x === 0) return { m: set.fmt === 'fix' ? (0).toFixed(set.dg) : set.fmt === 'sci' ? (0).toFixed(Math.max(0, (set.dg || 10) - 1)) : '0', e: set.fmt === 'sci' ? 0 : null };
  const y = Math.abs(x), cut = s => s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  const sci = (d, trim) => { const [m, e] = x.toExponential(d).split('e'); return { m: trim ? cut(m) : m, e: +e }; };
  if (set.fmt === 'sci') return sci((set.dg || 10) - 1, false);
  if (y >= 1e10 || +y.toPrecision(10) >= 1e10) return sci(9, true);
  if (set.fmt === 'fix') return { m: fixed(x, set.dg), e: null };
  if (y < (set.fmt === 'norm1' ? 1e-2 : 1e-9)) return sci(9, true);
  const whole = Math.max(1, Math.floor(Math.log10(y)) + 1), room = 10 - whole;
  const s = cut(x.toFixed(Math.max(0, y < 1 ? 9 : room)));
  // Nombor kecil hilang digit bererti jika dipaksa muat 10 tempat: tunjuk bentuk piawai.
  return y < 1e-4 && Math.abs(+s - x) > 1e-10 * y ? sci(9, true) : { m: s, e: null };
}
function fixed(x, d) { const s = Number(Math.abs(x).toPrecision(14)), k = Math.round(Number(s + 'e' + d)); const v = Number.isFinite(k) ? Number(k + 'e-' + d) : s; return (x < 0 && v ? '-' : '') + v.toFixed(d); }
function engineering(x, shift) {
  if (x === 0) return { m: '0', e: 0 };
  const e = Math.floor((+Math.abs(x).toExponential(9).split('e')[1]) / 3) * 3 + shift * 3;
  return { m: String(Number((x / 10 ** e).toPrecision(10))), e };
}
function dms(x) {
  const s = x < 0 ? '-' : ''; let t = Math.round(Math.abs(x) * 3600 * 100) / 100;
  const d = Math.floor(t / 3600); t -= d * 3600; const m = Math.floor(t / 60 + 1e-9);
  return `${s}${d}°${m}′${+(t - m * 60).toFixed(2)}″`;
}
function primes(n) {
  if (!Number.isInteger(n) || n < 2 || n >= 1e10) return null;
  const out = []; for (let k = 2; k * k <= n; k += k === 2 ? 1 : 2) { let c = 0; while (n % k === 0) { n /= k; c++; } if (c) out.push([k, c]); }
  if (n > 1) out.push([n, 1]); return out;
}

/* ---------- 40 pemalar saintifik, CODATA 2022 ---------- */
const CONST = [
  ['mₚ', 'Jisim proton', 1.67262192595e-27, 'kg'], ['mₙ', 'Jisim neutron', 1.67492750056e-27, 'kg'], ['mₑ', 'Jisim elektron', 9.1093837139e-31, 'kg'], ['m_μ', 'Jisim muon', 1.883531627e-28, 'kg'],
  ['a₀', 'Jejari Bohr', 5.29177210544e-11, 'm'], ['h', 'Pemalar Planck', 6.62607015e-34, 'J s'], ['μ_N', 'Magneton nukleus', 5.0507837393e-27, 'J/T'], ['μ_B', 'Magneton Bohr', 9.2740100657e-24, 'J/T'],
  ['ħ', 'Pemalar Planck terturun', 1.054571817646156e-34, 'J s'], ['α', 'Pemalar struktur halus', 7.2973525643e-3, ''], ['rₑ', 'Jejari klasik elektron', 2.8179403205e-15, 'm'], ['λ_C', 'Panjang gelombang Compton', 2.42631023538e-12, 'm'],
  ['γₚ', 'Nisbah giromagnet proton', 2.6752218708e8, '1/(s T)'], ['λ_Cp', 'Compton proton', 1.32140985360e-15, 'm'], ['λ_Cn', 'Compton neutron', 1.31959090382e-15, 'm'], ['R_∞', 'Pemalar Rydberg', 10973731.568157, '1/m'],
  ['u', 'Unit jisim atom', 1.66053906892e-27, 'kg'], ['μₚ', 'Momen magnet proton', 1.41060679545e-26, 'J/T'], ['μₑ', 'Momen magnet elektron', -9.2847646917e-24, 'J/T'], ['μₙ', 'Momen magnet neutron', -9.6623653e-27, 'J/T'],
  ['μ_μ', 'Momen magnet muon', -4.49044830e-26, 'J/T'], ['F', 'Pemalar Faraday', 96485.33212331001, 'C/mol'], ['e', 'Cas asas', 1.602176634e-19, 'C'], ['N_A', 'Pemalar Avogadro', 6.02214076e23, '1/mol'],
  ['k', 'Pemalar Boltzmann', 1.380649e-23, 'J/K'], ['V_m', 'Isi padu molar gas (0 °C, 1 atm)', 0.0224139695450141, 'm³/mol'], ['R', 'Pemalar gas', 8.31446261815324, 'J/(mol K)'], ['c', 'Laju cahaya', 299792458, 'm/s'],
  ['C₁', 'Pemalar sinaran pertama', 3.741771852192757e-16, 'W m²'], ['C₂', 'Pemalar sinaran kedua', 0.01438776877503933, 'm K'], ['σ', 'Pemalar Stefan-Boltzmann', 5.670374419184431e-8, 'W/(m² K⁴)'], ['ε₀', 'Ketelusan elektrik vakum', 8.8541878188e-12, 'F/m'],
  ['μ₀', 'Ketelapan magnet vakum', 1.25663706127e-6, 'N/A²'], ['Φ₀', 'Kuantum fluks magnet', 2.067833848461929e-15, 'Wb'], ['g', 'Pecutan graviti piawai', 9.80665, 'm/s²'], ['G₀', 'Kuantum konduktans', 7.748091729863649e-5, 'S'],
  ['Z₀', 'Impedans vakum', 376.730313412, 'Ω'], ['T₀', 'Suhu 0 °C dalam kelvin', 273.15, 'K'], ['G', 'Pemalar kegravitian', 6.67430e-11, 'm³/(kg s²)'], ['atm', 'Atmosfera piawai', 101325, 'Pa'],
];

const Engine = { CalcError, Cx, Mat, Vec, Pair, SYNTAX, parse, evaluate, equation, varsIn, solve, evalBase, baseStr, linear, quadratic, cubic, stat1, REG, regress, normUpper, binom, exact, tidy, format, fixed, engineering, dms, primes, fromRad, abs, re, im, VARS, CONV, CONST, isDigit };
if (typeof module === 'object' && module.exports) module.exports = Engine; else root.Engine = Engine;
})(typeof self === 'object' ? self : this);
