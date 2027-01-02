/* Reading data, processing, text with powers, files. No outside libraries. */
const GM = {};
GM.KIND = {};                                    /* the graphs with their own file: phase, split, eye, flow, board */
GM.kindOf = S => GM.KIND[GM.TOOLS[S.tool].kind];
GM.numX = S => { const k = GM.TOOLS[S.tool].kind, K = GM.KIND[k]; return K ? K.numX(S) : k === 'xy'; };

GM.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
GM.r = (v, d = 3) => { const s = (+v).toFixed(d); return s.includes('.') ? s.replace(/\.?0+$/, '') : s; };
GM.fmt = (v, d) => (+v).toFixed(d).replace(/^-(0(\.0+)?)$/, '$1').replace('-', '\u2212');
GM.isNum = v => typeof v === 'number' && isFinite(v);

/* ---------- text: ^{up} _{down} *italic* ---------- */
GM.rich = str => {
  const out = []; let i = 0, it = false, buf = '';
  const push = (t, s) => { if (t) out.push({ t, s, it }); };
  while (i < str.length) {
    const c = str[i];
    if ((c === '^' || c === '_') && str[i + 1] === '{') {
      const e = str.indexOf('}', i); if (e < 0) { buf += c; i++; continue; }
      push(buf, 0); buf = ''; push(str.slice(i + 2, e), c === '^' ? 1 : -1); i = e + 1;
    } else if (c === '*' && (it || str.indexOf('*', i + 1) > 0)) { push(buf, 0); buf = ''; it = !it; i++; } else { buf += c; i++; }
  }
  push(buf, 0); return out;
};
GM.plain = str => GM.rich(str).map(p => p.t).join('');
const ctx = document.createElement('canvas').getContext('2d');
GM.width = (str, size, font, bold, italic) => GM.rich(String(str)).reduce((w, p) => {
  ctx.font = `${italic || p.it ? 'italic ' : ''}${bold ? '700 ' : ''}100px ${GM.stack(font)}`;
  return w + ctx.measureText(p.t).width / 100 * size * (p.s ? 0.7 : 1);
}, 0);
/* lines of a text that fit a width; a line break typed by the user stays */
GM.wrap = (str, max, size, font, bold, it) => String(str).split('\n').flatMap(par => {
  const out = []; let cur = '';
  par.split(/\s+/).filter(Boolean).forEach(w => { const t = cur ? cur + ' ' + w : w; if (cur && GM.width(t, size, font, bold, it) > max) { out.push(cur); cur = w; } else cur = t; });
  out.push(cur); return out;
});
/* does a new table still hold a row of the old one? */
GM.keeps = (was, now) => { const l = new Set(String(was).split(/\r?\n/).slice(1).map(t => t.trim()).filter(Boolean)); return String(now).split(/\r?\n/).some(t => l.has(t.trim())); };
GM.rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
GM.stack = f => `"${f}", ${/Times|Georgia|Cambria|Garamond/.test(f) ? 'serif' : /Courier|Consolas/.test(f) ? 'monospace' : 'Arial, Helvetica, sans-serif'}`;

/* ---------- reading pasted text and files ---------- */
GM.table = text => {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim() && !/^\s*[#!%]/.test(l));
  if (!lines.length) return { head: [], rows: [] };
  const probe = lines[Math.min(lines.length - 1, Math.floor(lines.length / 2))];
  const sep = probe.includes('\t') ? '\t' : probe.includes(';') ? ';' : probe.includes(',') && !/^\s*-?\d+,\d+\s+-?\d+,\d+/.test(probe) ? ',' : /\s+/;
  const lone = sep instanceof RegExp && !/\s/.test(probe.trim());                    /* one column: a name such as "No water" stays whole */
  const cut = l => (lone ? [l] : sep instanceof RegExp ? l.trim().split(sep) : l.split(sep)).map(c => c.trim().replace(/^"(.*)"$/, '$1'));
  return { sep, rows: lines.map(cut) };
};
GM.num = (c, sep) => {
  if (c == null || c === '') return NaN;
  let s = String(c).replace('\u2212', '-');
  if (sep !== ',' && /^-?\d*,\d+([eE][-+]?\d+)?$/.test(s)) s = s.replace(',', '.');
  return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s) ? parseFloat(s) : NaN;
};
/* spectra: x, y1, y2 ... or x1, y1, x2, y2 ... */
GM.readXY = (text, layout) => {
  const { rows, sep } = GM.table(text); if (!rows.length) return { series: [], note: 'No data yet.' };
  let k = rows.findIndex(r => r.filter(c => !isNaN(GM.num(c, sep))).length >= 2 && !isNaN(GM.num(r[0], sep)));
  if (k < 0) return { series: [], note: 'No row with two numbers was found. Each row needs an x value and at least one y value.' };
  const nc = Math.max(...rows.slice(k, k + 50).map(r => r.length)), head = k > 0 ? rows[k - 1] : null;
  const name = (j, i) => head && head.length >= nc && head[j] ? head[j] : `Sample ${i + 1}`;
  const series = []; let bad = 0;
  const pairs = layout === 'xyxy' && nc >= 2 ? Array.from({ length: Math.floor(nc / 2) }, (_, i) => [2 * i, 2 * i + 1]) : Array.from({ length: nc - 1 }, (_, i) => [0, i + 1]);
  pairs.forEach(([a, b], i) => {
    const x = [], y = [];
    for (let j = k; j < rows.length; j++) {
      const u = GM.num(rows[j][a], sep), v = GM.num(rows[j][b], sep);
      if (isNaN(u) || isNaN(v)) { if ((rows[j][a] || '') !== '' && (rows[j][b] || '') !== '') bad++; continue; }
      x.push(u); y.push(v);
    }
    if (x.length < 2) return;
    const ix = x.map((_, q) => q).sort((p, q) => x[p] - x[q]);
    series.push({ name: name(b, i), x: ix.map(q => x[q]), y: ix.map(q => y[q]) });
  });
  const n = series.reduce((m, s) => Math.max(m, s.x.length), 0);
  return { series, note: `${series.length} ${series.length === 1 ? 'curve' : 'curves'}, ${n} points each at most` + (bad ? `, ${bad} cells were not numbers and were left out` : '') + '.' };
};
/* groups: one column per group, or two columns: group, value */
GM.readGroups = (text, layout) => {
  const { rows, sep } = GM.table(text); if (!rows.length) return { series: [], note: 'No data yet.' };
  const g = new Map(); let bad = 0;
  const add = (n, c) => { if (c == null || c === '') return; const v = GM.num(c, sep); if (isNaN(v)) { bad++; return; } if (!g.has(n)) g.set(n, []); g.get(n).push(v); };
  if (layout === 'long') rows.forEach((r, i) => { if (i === 0 && isNaN(GM.num(r[1], sep))) return; add(r[0], r[1]); });
  else {
    const hasHead = rows[0].some(c => c !== '' && isNaN(GM.num(c, sep)));
    const nc = Math.max(...rows.map(r => r.length));
    for (let j = 0; j < nc; j++) for (let i = hasHead ? 1 : 0; i < rows.length; i++) add(hasHead ? rows[0][j] || `Group ${j + 1}` : `Group ${j + 1}`, rows[i][j]);
  }
  const series = [...g].filter(([, v]) => v.length).map(([name, y]) => ({ name, y }));
  return { series, note: `${series.length} groups, ${series.reduce((m, s) => m + s.y.length, 0)} values` + (bad ? `, ${bad} cells were not numbers and were left out` : '') + '.' };
};

/* ---------- processing ---------- */
const solve = (A, b) => {
  const n = b.length; A = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
  }
  return A.map((r, i) => r[n] / r[i]);
};
/* Savitzky-Golay, the same as scipy.signal.savgol_filter with mode "interp" */
GM.savgol = (y, win, poly) => {
  win = Math.min(win | 1, y.length % 2 ? y.length : y.length - 1); if (win < 3) return y.slice(); poly = Math.min(poly, win - 1);
  const h = (win - 1) / 2, P = poly + 1, u = i => i / h;
  const fit = seg => {
    const A = Array.from({ length: P }, () => Array(P).fill(0)), b = Array(P).fill(0);
    for (let i = -h; i <= h; i++) for (let r = 0; r < P; r++) { b[r] += u(i) ** r * seg[i + h]; for (let c = 0; c < P; c++) A[r][c] += u(i) ** (r + c); }
    return solve(A, b);
  };
  const w = Array.from({ length: win }, (_, i) => { const e = Array(win).fill(0); e[i] = 1; return fit(e)[0]; });
  const out = y.slice(), n = y.length, at = (c, t) => c.reduce((s, a, k) => s + a * u(t) ** k, 0);
  for (let i = h; i < n - h; i++) { let s = 0; for (let j = 0; j < win; j++) s += w[j] * y[i - h + j]; out[i] = s; }
  const L = fit(y.slice(0, win)), R = fit(y.slice(n - win));
  for (let i = 0; i < h; i++) { out[i] = at(L, i - h); out[n - 1 - i] = at(R, h - i); }
  return out;
};
/* Baseline by asymmetric least squares (Eilers): (W + L D'D) z = W y, solved as a banded system */
GM.als = (y, lam, p, iter = 10) => {
  const n = y.length; if (n < 6) return y.map(() => 0);
  const w = new Float64Array(n).fill(1), d0 = new Float64Array(n), d1 = new Float64Array(n), d2 = new Float64Array(n);
  for (let i = 0; i < n - 2; i++) { d0[i] += 1; d0[i + 1] += 4; d0[i + 2] += 1; d1[i] -= 2; d1[i + 1] -= 2; d2[i] += 1; }
  let z = new Float64Array(n);
  for (let k = 0; k < iter; k++) {
    const D = new Float64Array(n), E = new Float64Array(n), F = new Float64Array(n), q = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const e1 = i > 0 ? E[i - 1] : 0, f1 = i > 0 ? F[i - 1] : 0, f2 = i > 1 ? F[i - 2] : 0, D1 = i > 0 ? D[i - 1] : 0, D2 = i > 1 ? D[i - 2] : 0;
      D[i] = w[i] + lam * d0[i] - D1 * e1 * e1 - D2 * f2 * f2;
      E[i] = (lam * d1[i] - D1 * e1 * f1) / D[i]; F[i] = lam * d2[i] / D[i];
      q[i] = w[i] * y[i] - e1 * (i > 0 ? q[i - 1] : 0) - f2 * (i > 1 ? q[i - 2] : 0);
    }
    z = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) z[i] = q[i] / D[i] - (i + 1 < n ? E[i] * z[i + 1] : 0) - (i + 2 < n ? F[i] * z[i + 2] : 0);
    for (let i = 0; i < n; i++) w[i] = y[i] > z[i] ? p : y[i] < z[i] ? 1 - p : 0;
  }
  return Array.from(z);
};
/* Two neighbouring bands: height of the first over height of the second, both above a straight line from the lowest place on the left to the lowest place on the right */
GM.overLine = (c, a, b) => {
  const n = c.x.length, low = (p, q) => { let k = -1; for (let i = 0; i < n; i++) if (c.x[i] >= p && c.x[i] <= q && (k < 0 || c.y0[i] < c.y0[k])) k = i; if (k < 0) return null; let s = 0, m = 0; for (let i = Math.max(0, k - 5); i <= Math.min(n - 1, k + 5); i++) { s += c.y0[i]; m++; } return [c.x[k], s / m]; };
  let l = low(a - 350, a - 120), r = low(b + 100, b + 350); if (!l && !r) l = r = [a, Math.min(...c.y0)]; l = l || [a, r[1]]; r = r || [b, l[1]];
  const at = v => r[0] === l[0] ? l[1] : l[1] + (r[1] - l[1]) * (v - l[0]) / (r[0] - l[0]), y = v => GM.yAt({ x: c.x, y: c.y0 }, v) - at(v);
  return y(a) / y(b);
};
/* Peaks by prominence, with the width at half prominence */
GM.peaks = (x, y0, { down, prom, dist, max }) => {
  const y = down ? y0.map(v => -v) : y0, n = y.length, lo = Math.min(...y), hi = Math.max(...y), out = [];
  for (let i = 1; i < n - 1; i++) {
    if (!(y[i] > y[i - 1])) continue; let j = i; while (j < n - 1 && y[j + 1] === y[i]) j++;
    if (j >= n - 1 || y[j + 1] > y[i]) { i = j; continue; }
    let a = y[i], b = y[i], l = i, r = j;
    while (l >= 0 && y[l] <= y[i]) { a = Math.min(a, y[l]); l--; }
    while (r < n && y[r] <= y[i]) { b = Math.min(b, y[r]); r++; }
    const pr = y[i] - Math.max(a, b);
    if (pr >= prom / 100 * (hi - lo) && pr > 0) out.push({ i, x: x[i], y: y0[i], prom: pr });
    i = j;
  }
  const keep = [], span = (x[n - 1] - x[0]) * dist / 100;
  out.sort((p, q) => q.prom - p.prom).forEach(p => { if (keep.length < max && keep.every(k => Math.abs(k.x - p.x) >= span)) keep.push(p); });
  keep.forEach(p => {
    const lv = y[p.i] - p.prom / 2; let l = p.i, r = p.i;
    while (l > 0 && y[l] > lv) l--; while (r < n - 1 && y[r] > lv) r++;
    const at = (a, b) => y[a] === y[b] ? x[a] : x[a] + (lv - y[a]) / (y[b] - y[a]) * (x[b] - x[a]);
    p.fwhm = Math.abs(at(r, r - 1) - at(l, l + 1));
  });
  return keep.sort((p, q) => p.x - q.x);
};
/* Quantiles by the nine rules of Hyndman and Fan (the numbers of R's "type"): inc is type 7 (NumPy, Excel QUARTILE.INC), exc is type 6 (Excel QUARTILE.EXC) */
GM.quantile = (v, p, how) => {
  const s = [...v].sort((a, b) => a - b), n = s.length, at = j => s[Math.min(Math.max(j, 1), n) - 1], e = 1e-9;
  if (how === 't1') return at(Math.ceil(n * p - e));
  if (how === 't2') { const j = Math.floor(n * p + e); return Math.abs(n * p - j) < e ? (at(j) + at(j + 1)) / 2 : at(j + 1); }
  if (how === 't3') { const g = n * p - .5, j = Math.floor(g + e); return Math.abs(g - j) < e && j % 2 === 0 ? at(j) : at(j + 1); }
  const [a, b] = { exc: [0, 0], t4: [0, 1], t5: [.5, .5], t8: [1 / 3, 1 / 3], t9: [3 / 8, 3 / 8] }[how] || [1, 1];
  const h = n * p + a + p * (1 - a - b) - 1, k = Math.min(Math.max(h, 0), n - 1), f = Math.floor(k);
  return s[f] + (k - f) * ((s[f + 1] ?? s[f]) - s[f]);
};
/* the two quartiles; "tukey" and "mm": the median of each half, with and without the value in the middle */
GM.quartiles = (v, how) => {
  if (how !== 'tukey' && how !== 'mm') return [GM.quantile(v, .25, how), GM.quantile(v, .75, how)];
  const s = [...v].sort((a, b) => a - b), n = s.length, m = how === 'tukey' ? Math.ceil(n / 2) : Math.max(Math.floor(n / 2), 1); return [GM.quantile(s.slice(0, m), .5, 'inc'), GM.quantile(s.slice(n - m), .5, 'inc')];
};
GM.box = (v, o) => {
  const q = p => GM.quantile(v, p, o.quart), s = [...v].sort((a, b) => a - b), n = s.length;
  const [q1, q3] = GM.quartiles(s, o.quart), med = GM.quantile(s, .5, 'inc'), iqr = q3 - q1, mean = s.reduce((a, b) => a + b, 0) / n, sd = n > 1 ? Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  const pc = { p1: 1, p2: 2, p5: 5, p10: 10, own: o.whiskP }[o.whisk]; let lo, hi;
  if (o.whisk === 'range') { lo = s[0]; hi = s[n - 1]; } else if (pc != null) { lo = Math.min(q1, q(pc / 100)); hi = Math.max(q3, q(1 - pc / 100)); } else if (o.whisk === 'sd') { lo = Math.min(q1, mean - o.whiskS * sd); hi = Math.max(q3, mean + o.whiskS * sd); } else {
    lo = Math.min(q1, s.find(a => a >= q1 - o.whiskK * iqr)); hi = Math.max(q3, [...s].reverse().find(a => a <= q3 + o.whiskK * iqr));
  }
  const ci = 1.57 * iqr / Math.sqrt(n);
  return { n, q1, med, q3, iqr, mean, lo, hi, cilo: med - ci, cihi: med + ci, out: s.filter(a => a < lo || a > hi), min: s[0], max: s[n - 1], sd };
};

/* ---------- ticks ---------- */
GM.step = (range, n) => { const raw = range / n, m = 10 ** Math.floor(Math.log10(raw)), f = raw / m; return (f < 1.5 ? 1 : f < 2.25 ? 2 : f < 3.5 && m >= 10 ? 2.5 : f < 7.5 ? 5 : 10) * m; };
GM.ticks = (a, b, step, minor) => {
  const out = [], sub = [], e = Math.abs(step) * 1e-6;
  if (!(step > 0) || (b - a) / step > 400) return { out: [], sub: [] };
  const k0 = Math.floor(a / step) - 1, k1 = Math.ceil(b / step) + 1;
  for (let k = k0; k <= k1; k++) {
    const v = k * step; if (v >= a - e && v <= b + e) out.push(Math.abs(v) < e ? 0 : v);
    for (let j = 1; j <= minor; j++) { const w = v + j * step / (minor + 1); if (w >= a - e && w <= b + e) sub.push(w); }
  }
  return { out, sub };
};
GM.decimals = step => { for (let d = 0; d < 9; d++) if (Math.abs(step * 10 ** d - Math.round(step * 10 ** d)) < 1e-6 * 10 ** d * step + 1e-9) return d; return 4; };

/* ---------- colours ---------- */
GM.PAL = {
  std: { n: 'Clear (default)', c: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'] },
  okabe: { n: 'Okabe and Ito (colour-blind safe)', c: ['#0072b2', '#e69f00', '#009e73', '#d55e00', '#cc79a7', '#56b4e9', '#f0e442', '#000000'] },
  tol: { n: 'Tol bright (colour-blind safe)', c: ['#4477aa', '#ee6677', '#228833', '#ccbb44', '#66ccee', '#aa3377', '#bbbbbb'] },
  black: { n: 'Black, with dash patterns', c: ['#000000'], dash: ['solid', 'dash', 'dot', 'dashdot', 'long'] },
  blues: { n: 'Light to dark blue (ordered)', ramp: ['#93c1f3', '#257de0', '#0d355f'] },
  reds: { n: 'Light to dark red (ordered)', ramp: ['#f5aa8c', '#d9402f', '#650f18'] },
  viridis: { n: 'Viridis (ordered)', ramp: ['#fde725', '#5ec962', '#21918c', '#3b528b', '#440154'], rev: 1 },
  greys: { n: 'Greys (ordered)', ramp: ['#b9b9b9', '#6e6e6e', '#111111'] },
  ink: { n: 'One dark colour', c: ['#1d2433'] },
};
GM.palette = (id, n) => {
  const p = GM.pal(id); if (p.c) return Array.from({ length: n }, (_, i) => p.c[i % p.c.length]);
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  return Array.from({ length: n }, (_, i) => {
    const t = (n === 1 ? .5 : i / (n - 1)) * (p.ramp.length - 1), k = Math.min(Math.floor(t), p.ramp.length - 2), a = rgb(p.ramp[k]), b = rgb(p.ramp[k + 1]);
    return '#' + a.map((v, j) => Math.round(v + (b[j] - v) * (t - k)).toString(16).padStart(2, '0')).join('');
  });
};
/* t of the first colour over the second one */
GM.mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * t + parseInt(b.slice(i, i + 2), 16) * (1 - t)).toString(16).padStart(2, '0')).join('');
GM.DASH = { solid: '', dash: [5, 2.5], dot: [1, 1.8], dashdot: [5, 2, 1, 2], long: [9, 3] };

/* ---------- files ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
/* writes the true size into the PNG, so Word places it at the size set here */
GM.pngDpi = async (blob, dpi) => {
  const b = new Uint8Array(await blob.arrayBuffer()), ch = new Uint8Array(21), v = new DataView(ch.buffer), ppm = Math.round(dpi / .0254);
  v.setUint32(0, 9); ch.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); ch[16] = 1; v.setUint32(17, crc(ch.slice(4, 17)));
  return new Blob([b.slice(0, 33), ch, b.slice(33)], { type: 'image/png' });
};
GM.csv = rows => rows.map(r => r.map(c => /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(',')).join('\n') + '\n';
GM.save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
