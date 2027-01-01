/* Eye diagram: a digital signal cut into bits and laid on top of itself. */
{
const { make: { N, A, C, B, L, M }, r, esc, fmt, isNum } = GM;
/* complementary error function, relative error below 1.2e-7 (Numerical Recipes, Chebyshev fit) */
const erfc = x => { const z = Math.abs(x), t = 1 / (1 + .5 * z), v = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (.37409196 + t * (.09678418 + t * (-.18628806 + t * (.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-.82215223 + t * .17087277))))))))); return x >= 0 ? v : 2 - v; }, phi = x => .5 * erfc(-x / Math.SQRT2);
const mean = v => v.reduce((a, b) => a + b, 0) / v.length, sdev = v => { const m = mean(v); return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(v.length - 1, 1)); };

/* ---------- a made-up signal: random bits, soft edges, a slow cable, noise and an unsteady clock ---------- */
const PER = 24, bitOf = o => 1000 / o.eyRate;
const signal = o => {
  const rnd = GM.rng(Math.round(o.eySeed) * 131 + 7), nz = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()), T0 = bitOf(o), n = Math.round(o.eyBits), bits = Array.from({ length: n + 1 }, () => rnd() < .5 ? 0 : 1), edge = [];
  for (let k = 1; k <= n; k++) if (bits[k] !== bits[k - 1]) edge.push({ t: (k + nz() * o.eyJit / 100) * T0, d: bits[k] - bits[k - 1] });
  const s = Math.max(o.eyRise / 100 * T0 / 2.5631, T0 * 1e-3), tau = T0 / (2 * Math.PI * o.eyBand / 100), k = s / tau, step = t => t < -6 * s ? 0 : t > 14 * tau + 8 * s ? 1 : Math.min(Math.max(phi(t / s) - Math.exp(k * k / 2 - t / tau) * phi(t / s - k), 0), 1), rows = []; let e0 = 0, base = bits[0];
  for (let i = 0; i <= n * PER; i++) { const t = i / PER * T0; while (e0 < edge.length && t - edge[e0].t > 14 * tau + 8 * s) base += edge[e0++].d; let v = base; for (let e = e0; e < edge.length && edge[e].t < t + 6 * s; e++) v += edge[e].d * step(t - edge[e].t); rows.push(`${+t.toFixed(4)}\t${+(o.eyV0 + (o.eyV1 - o.eyV0) * (v + nz() * o.eyNoise / 100)).toPrecision(5)}`); }
  return ['time (ps)\tvoltage (V)', ...rows].join('\n');
};

/* ---------- reading the signal: levels, bit length, crossings ---------- */
let memo = {};
const analyse = S => {
  const d = GM.data[0], o = S.o; if (!d) return null; const key = JSON.stringify([S.dataId, o.eySrc, o.eyBit, o.eyRate, o.eyWin]); if (memo.key === key && memo.d === d) return memo.a;
  const t = d.x, v = d.y, n = t.length; let c0 = Math.min(...v.slice(0, 1e5)), c1 = Math.max(...v.slice(0, 1e5)), a = null;
  for (let i = 0; i < 40; i++) { const m = (c0 + c1) / 2; let s0 = 0, n0 = 0, s1 = 0, n1 = 0; for (const x of v) if (x > m) { s1 += x; n1++; } else { s0 += x; n0++; } if (!n0 || !n1) break; const p = s0 / n0, q = s1 / n1; if (p === c0 && q === c1) break; c0 = p; c1 = q; }
  const mid = (c0 + c1) / 2, lo = mid - .15 * (c1 - c0), hi = mid + .15 * (c1 - c0), cross = []; let st = v[0] > mid ? 1 : 0, last = null;
  for (let i = 1; i < n; i++) { if ((v[i - 1] - mid) * (v[i] - mid) < 0 || (v[i] === mid && v[i - 1] !== mid)) last = t[i - 1] + (mid - v[i - 1]) / (v[i] - v[i - 1]) * (t[i] - t[i - 1]); if (st ? v[i] < lo : v[i] > hi) { st = 1 - st; if (last !== null) cross.push(last); last = null; } }
  if (cross.length >= 3 && c1 > c0) {
    const gap = cross.slice(1).map((c, i) => c - cross[i]).filter(g => g > 0), q = GM.quantile(gap, .1, 'inc'); let T = o.eySrc === 'sim' ? bitOf(o) : o.eyBit > 0 ? o.eyBit : 0;
    if (!T) { T = GM.quantile(gap.filter(g => g <= 1.5 * q), .5, 'inc'); for (let k = 0; k < 6; k++) { let m = 0; const w = cross.map((c, i) => { if (i) m += Math.max(Math.round((c - cross[i - 1]) / T), 0); return m; }), a0 = mean(w), b0 = mean(cross), den = w.reduce((s, x) => s + (x - a0) ** 2, 0); if (!den) break; T = w.reduce((s, x, i) => s + (x - a0) * (cross[i] - b0), 0) / den; } }
    let sx = 0, sy = 0; cross.forEach(c => { const h = 2 * Math.PI * ((c / T) % 1); sx += Math.cos(h); sy += Math.sin(h); }); const start = Math.atan2(sy, sx) / 2 / Math.PI * T, off = cross.map(c => { const u = (c - start) / T; return (u - Math.round(u)) * T; });
    const half = o.eyWin / 200, one = [], zero = []; for (let i = 0; i < n; i++) { const u = (t[i] - start) / T - .5; if (Math.abs(u - Math.round(u)) <= half) (v[i] > mid ? one : zero).push(v[i]); }
    if (one.length > 1 && zero.length > 1 && isFinite(T) && T > 0 && (t[n - 1] - t[0]) / T < 2e5) {
      const m1 = mean(one), m0 = mean(zero), s1 = sdev(one), s0 = sdev(zero), jit = sdev(off), Q = (m1 - m0) / (s1 + s0 || 1e-12), at = x => { let p = 0, z = n - 1; while (z - p > 1) { const m = p + z >> 1; t[m] <= x ? p = m : z = m; } return v[p] + (v[z] - v[p]) * (x - t[p]) / (t[z] - t[p] || 1); }, xs = [];
      cross.forEach(c => { const w = start + Math.round((c - start) / T) * T; if (w >= t[0] && w <= t[n - 1]) xs.push(at(w)); });
      a = { T, start, cross, m1, m0, s1, s0, mid, jit, pp: Math.max(...off) - Math.min(...off), Q, ber: .5 * erfc(Q / Math.SQRT2), eh: m1 - 3 * s1 - (m0 + 3 * s0), ew: T - 6 * jit, xl: (mean(xs) - m0) / (m1 - m0) * 100, bits: Math.floor((t[n - 1] - t[0]) / T), at };
    }
  }
  memo = { key, d, a }; return a;
};
GM.eyeOf = analyse;
/* the pieces of the signal, each centred on one bit */
const pieces = (S, a) => {
  const { x: t, y: v } = GM.data[0], o = S.o, h = o.eySpan / 2 * a.T, first = Math.ceil((t[0] + h - a.start) / a.T - .5 - 1e-9), last = Math.floor((t[t.length - 1] - h - a.start) / a.T - .5 + 1e-9), out = []; let p = 0;
  for (let k = first; k <= last && out.length < o.eyMax; k++) { const c = a.start + (k + .5) * a.T, x = [-h], y = [a.at(c - h)]; while (p > 0 && t[p] > c - h) p--; while (p < t.length && t[p] <= c - h) p++; for (let i = p; i < t.length && t[i] < c + h; i++) { x.push(t[i] - c); y.push(v[i]); } x.push(h); y.push(a.at(c + h)); out.push({ c, x, y }); }
  return { list: out, first };
};
const HEAT = { fire: { n: 'Yellow to dark red', c: ['#ffe3b8', '#ff9a4d', '#d3222a', '#3d0814'] }, blue: { n: 'Light to dark blue', c: ['#dbe9fb', '#5b9bea', '#123a7a'] }, viridis: { n: 'Viridis', c: ['#fde725', '#5ec962', '#21918c', '#3b528b', '#440154'] }, grey: { n: 'Greys', c: ['#e2e2e2', '#8a8a8a', '#111111'] }, scope: { n: 'Green screen (for a black background)', c: ['#0a4a24', '#13a64b', '#b9ffce'] } }, LV = 12;
const ramp = (id, i) => { const c = HEAT[id]?.c || GM.pal(id).ramp || GM.pal(id).c, u = i / (LV - 1) * (c.length - 1), k = Math.min(Math.floor(u), c.length - 2); return GM.mix(c[k + 1], c[k], u - k); };
const lens = (S, a) => { const o = S.o, w = o.eyMW / 200 * a.T, h = o.eyMH / 200 * (a.m1 - a.m0), y = (a.m1 + a.m0) / 2; return [[-w, y], [-w / 2, y + h], [w / 2, y + h], [w, y], [w / 2, y - h], [-w / 2, y - h]]; };
/* how many pieces enter the mask: looked at on a fine grid */
const maskHits = (S, a, list) => { const m = lens(S, a), w = m[3][0], y0 = m[0][1], h = m[1][1] - y0; if (!(w > 0 && h > 0)) return 0; return list.filter(p => { for (let i = 1; i < p.x.length; i++) for (let k = 0; k < 4; k++) { const x = p.x[i - 1] + (p.x[i] - p.x[i - 1]) * k / 4, y = p.y[i - 1] + (p.y[i] - p.y[i - 1]) * k / 4; if (Math.abs(x) < w && Math.abs(y - y0) < h * Math.min(1, 2 * (1 - Math.abs(x) / w))) return true; } return false; }).length; };

/* files in seconds: the axis then counts in ms, µs, ns, ps or fs */
const UN = { '-3': 'ms', '-6': 'µs', '-9': 'ns', '-12': 'ps', '-15': 'fs' }, sc = T => T >= .01 ? 1 : 10 ** Math.max(3 * Math.floor(Math.log10(T) / 3 + 1e-9), -15);
const layers = S => {
  const o = S.o, a = analyse(S); if (!a) return { empty: true, ext: [0, 1, 0, 1] }; const P = pieces(S, a), ui = o.eyX === 'ui', q = ui ? a.T : sc(a.T), h = o.eySpan / 2 * a.T / q, ys = P.list.flatMap(p => [Math.min(...p.y), Math.max(...p.y)]), lo = Math.min(...ys, a.m0), hi = Math.max(...ys, a.m1), pad = (hi - lo) * .08, F = { a, P, q };
  return { ext: [-h, h, lo - pad, hi + pad], F, empty: !P.list.length, entries: [],
    over: C => {
      const s = S.series[0]; if (!s.on) return '';
      if (o.eyLook === 'lines') return `<g data-g="series" data-s="0" fill="none" stroke="${esc(s.col)}" stroke-width="${r(s.w)}" stroke-opacity="${r(s.op / 100)}" stroke-linejoin="round">${P.list.map(p => `<path d="M${p.x.map((x, i) => r(C.X(x / q), 1) + ' ' + r(C.Y(p.y[i]), 1)).join('L')}"/>`).join('')}</g>`;
      /* heat: in every column, the cells between the two edges of a piece get one hit */
      const nx = o.eyNx, ny = Math.round(o.eyNx * .62), v0 = C.fi(C.v0), v1 = C.fi(C.v1), H = Array.from({ length: ny }, () => new Uint32Array(nx)); let top = 0;
      P.list.forEach(p => { let k = 1; const row = Array.from({ length: nx + 1 }, (_, i) => { const x = (C.x0 + (C.x1 - C.x0) * i / nx) * q; if (x < p.x[0] - 1e-9 || x > p.x[p.x.length - 1] + 1e-9) return null; while (k < p.x.length - 1 && p.x[k] < x) k++; const y = p.y[k - 1] + (p.y[k] - p.y[k - 1]) * Math.min(Math.max((x - p.x[k - 1]) / (p.x[k] - p.x[k - 1] || 1), 0), 1); return Math.floor((y - v0) / (v1 - v0) * ny); }); for (let i = 0; i < nx; i++) { if (row[i] === null || row[i + 1] === null) continue; const b = Math.min(row[i], row[i + 1]), e = Math.max(row[i], row[i + 1]); for (let j = Math.max(b, 0); j <= Math.min(e, ny - 1); j++) top = Math.max(top, ++H[j][i]); } });
      F.heat = { nx, ny, top }; const path = Array.from({ length: LV + 1 }, () => ''), X = i => C.X(C.x0 + (C.x1 - C.x0) * i / nx), Y = j => C.Y(v0 + (v1 - v0) * j / ny), lv = c => c ? Math.max(1, Math.ceil(Math.log1p(c) / Math.log1p(top) * LV - 1e-9)) : 0;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx;) { const l = lv(H[j][i]); let e = i + 1; while (e < nx && lv(H[j][e]) === l) e++; if (l) path[l] += `M${r(X(i), 2)} ${r(Y(j), 2)}H${r(X(e), 2)}V${r(Y(j + 1), 2)}H${r(X(i), 2)}Z`; i = e; }
      return `<g data-g="eyLook" shape-rendering="crispEdges">${path.map((p, l) => p ? `<path d="${p}" fill="${ramp(o.eyMap, l - 1)}"/>` : '').join('')}</g>`;
    },
    top: C => {
      let g = ''; const T = (x, y, t, k = {}) => C.T(x, y, t, { size: o.eyMS, col: o.eyMC, bold: true, ...k });
      if (o.eyMask) { const m = lens(S, a).map(([x, y]) => [C.X(x / q), C.Y(y)]); F.mask = lens(S, a).map(([x, y]) => [x / q, y]); g += `<path data-g="eyMask" d="M${m.map(p => p.map(v => r(v, 2)).join(' ')).join('L')}Z" fill="${esc(o.eyMCol)}" fill-opacity="${r(o.eyMOp / 100)}" stroke="${esc(o.eyMCol)}" stroke-width="${r(o.eyMLine)}" stroke-linejoin="round"/>`; }
      let k = ''; if (o.eyLev) [[a.m1, 'one'], [a.m0, 'zero']].forEach(([v, n]) => { k += C.line(C.P.x, C.Y(v), C.P.x + C.P.w, C.Y(v), o.eyMC, o.eyMW2, 'dash') + T(C.P.x + 4, C.Y(v) + (n === 'one' ? -3 : o.eyMS * .95 + 1), `Level ${n}: ${num(v)}${unit(o, 1)}`); });
      const arrow = (x1, y1, x2, y2) => { const l = Math.hypot(x2 - x1, y2 - y1); if (l < 2) return ''; const ux = (x2 - x1) / l, uy = (y2 - y1) / l, z = Math.min(o.eyMS * .75, l / 2), w = z * .42, hd = (x, y, d) => `<path d="M${r(x)} ${r(y)}L${r(x - d * ux * z - uy * w)} ${r(y - d * uy * z + ux * w)}L${r(x - d * ux * z + uy * w)} ${r(y - d * uy * z - ux * w)}Z" fill="${esc(o.eyMC)}"/>`; return C.line(x1 + ux * z * .8, y1 + uy * z * .8, x2 - ux * z * .8, y2 - uy * z * .8, o.eyMC, o.eyMW2) + hd(x2, y2, 1) + hd(x1, y1, -1); };
      if (o.eyH && a.eh > 0) { const x = C.X(0), y1 = C.Y(a.m0 + 3 * a.s0), y2 = C.Y(a.m1 - 3 * a.s1), t = ['Eye height', num(a.eh) + unit(o, 1)]; F.h = { x: 0, a: a.m0 + 3 * a.s0, b: a.m1 - 3 * a.s1, tx: x + 5, ty: Math.min(y2 + (y1 - y2) * .2, C.Y(a.mid) - o.eyMS * 1.15 - 4), t }; k += arrow(x, y1, x, y2) + t.map((w, i) => T(F.h.tx, F.h.ty + i * o.eyMS * 1.15, w)).join(''); }
      if (o.eyW && a.ew > 0) { const y = C.Y(a.mid), w = a.ew / 2 / q, t = ['Eye width', num(a.ew / q) + (ui ? ' bit' : unit(o, 0))], tw = Math.max(...t.map(w => C.wid(w, o.eyMS, true))); F.w = { y: a.mid, a: -w, b: w, tx: C.X(0) - 6 - tw, ty: y + o.eyMS * 1.15 + 1, t }; k += arrow(C.X(-w), y, C.X(w), y) + t.map((v, i) => T(F.w.tx, F.w.ty + i * o.eyMS * 1.15, v)).join(''); }
      return g + (k ? `<g data-g="eyMeas">${k}</g>` : '');
    } };
};
const num = v => String(+(+v).toPrecision(3)).replace('-', '−'), unit = (o, k) => { const m = /\(([^()]*)\)\s*$/.exec(GM.plain(k ? o.yTitle : o.eyX === 'ui' ? o.eyTU || '' : o.xTitle)); return m ? ' ' + m[1] : ''; };

/* ---------- settings ---------- */
const sim = S => S.o.eySrc === 'sim', heat = S => S.o.eyLook === 'heat', meas = S => S.o.eyH || S.o.eyW || S.o.eyLev, mask = S => S.o.eyMask;
GM.GROUPS.push(
  { id: 'eySim', t: 'Signal', for: 'eye', items: [L('eySrc', 'Signal', 'sim', { sim: 'Made up by the page', own: 'My own data' }), A('eyBit', 'Length of one bit', S => !sim(S)), N('eyRate', 'Bit rate', 10, .1, 100, .1, 'Gbit/s', sim), N('eyBits', 'Number of bits', 240, 30, 800, 10, '', sim), N('eyV0', 'Voltage of a zero', 0, -10, 10, .1, 'V', sim), N('eyV1', 'Voltage of a one', 1, -10, 10, .1, 'V', sim), N('eyRise', 'Rise time', 30, 1, 100, 1, '% of bit', sim), N('eyBand', 'Bandwidth of the cable', 80, 10, 300, 1, '% of rate', sim), N('eyNoise', 'Noise', 2.5, 0, 25, .1, '% of step', sim), N('eyJit', 'Jitter of the clock', 2.5, 0, 25, .1, '% of bit', sim), N('eySeed', 'Random bits number', 4, 1, 9999, 1, '', sim)], custom: 'eySim' },
  { id: 'eyLook', t: 'Look of the eye', for: 'eye', items: [N('eySpan', 'Bits shown', 2, 1, 4, 1, ''), L('eyX', 'Horizontal axis in', 'time', { time: 'Time', ui: 'Bit periods' }), L('eyLook', 'Draw as', 'lines', { lines: 'Lines over each other', heat: 'Colours by number of hits' }), M('eyMap', 'Colours', 'fire', Object.fromEntries(Object.entries(HEAT).map(([k, v]) => [k, v.n])), heat), N('eyNx', 'Cells across', 160, 40, 320, 10, '', heat), N('eyMax', 'Most pieces drawn', 400, 10, 2000, 10, '')] },
  { id: 'eyMeas', t: 'Eye height, eye width and levels', for: 'eye', items: [B('eyH', 'Arrow for the eye height', true), B('eyW', 'Arrow for the eye width', true), B('eyLev', 'Lines at the two levels', false), C('eyMC', 'Colour', '#111111', meas), N('eyMW2', 'Line width', 1.1, .1, 6, .1, 'pt', meas), N('eyMS', 'Text size', 8, 4, 32, .5, 'pt', meas), N('eyWin', 'Part of the bit used for the levels', 20, 2, 60, 1, '%')] },
  { id: 'eyMask', t: 'Mask', for: 'eye', items: [B('eyMask', 'Show a mask', false), N('eyMW', 'Mask width', 45, 2, 100, 1, '% of bit', mask), N('eyMH', 'Mask height', 40, 2, 100, 1, '% of step', mask), C('eyMCol', 'Mask colour', '#7a8194', mask), N('eyMOp', 'Strength', 35, 0, 100, 1, '%', mask), N('eyMLine', 'Outline width', 1, 0, 6, .1, 'pt', mask)] });
const READY = { clean: ['Clean link', { eyRise: 30, eyBand: 80, eyNoise: 2.5, eyJit: 2.5 }], noisy: ['Noisy', { eyRise: 30, eyBand: 80, eyNoise: 9, eyJit: 2.5 }], cable: ['Long cable', { eyRise: 40, eyBand: 24, eyNoise: 2, eyJit: 2.5 }], clock: ['Unsteady clock', { eyRise: 25, eyBand: 100, eyNoise: 2, eyJit: 9 }] };
const ready = () => `<div class="btns">${Object.entries(READY).map(([k, v]) => `<button data-act="ready" data-id="${k}">${v[0]}</button>`).join('')}</div>`;
GM.KIND.eye = {
  nums: () => [0, 1], colours: S => [null, S.series[0]?.col],
  open: ['eySim', 'eyLook', 'size', 'series'], numX: () => true, whole: () => false, layers, scale: ['eyMS', 'eyMW2'], layouts: { xy: 'Two columns: time, voltage' }, stay: ['eySrc', 'eyBit', 'eyRate', 'eyBits', 'eyV0', 'eyV1', 'eyRise', 'eyBand', 'eyNoise', 'eyJit', 'eySeed'], noSame: true,
  groups: S => ['eySim', 'eyLook', 'size', 'title', ...(heat(S) ? [] : ['series']), 'eyMeas', 'eyMask', 'xaxis', 'yaxis', 'axtext', 'lines', 'grid', 'marks'], hide: () => ['yLog'], titles: () => ({ series: 'Lines: colour, width, strength' }),
  serItems: () => [GM.ui.col('col', 'Colour'), GM.ui.num('w', 'Line width', .1, 10, .1, 'pt'), GM.ui.num('op', 'Strength', 2, 100, 1, '%')],
  about: S => sim(S) ? 'Made-up signal of random bits.' : '', textHint: () => 'Two columns: time and voltage, at least a few bits long. Paste from Excel or an oscilloscope file, or drop a file here.',
  dataTab: S => sim(S) ? { html: `<p>Choose a kind of link, or change noise, jitter and bandwidth under "Signal".</p>${ready()}` } : { html: '' }, custom: { eySim: S => sim(S) ? ready() : '<p class="hint">Leave the length of one bit empty, and the page finds it from the signal.</p>' },
  load: S => {
    if (sim(S)) S.text = signal(S.o); const q = GM.readXY(S.text, 'xy'); GM.data = q.series.slice(0, 1); GM.setSeries(S, GM.data.map(() => 'Signal'), () => ({ w: .6, op: 30 })); const a = GM.data.length ? analyse({ ...S, dataId: 'l' + S.text.length + Math.random() }) : null; memo = {};
    S.note = !GM.data.length ? q.note : a ? `${GM.data[0].x.length} samples, ${a.bits} bits, one bit is ${num(a.T / sc(a.T))}${unit(S.o, 0)} long.` : 'No bits were found. The signal has to change between a low and a high level several times.'; return { series: GM.data, note: S.note };
  },
  own: S => { const o = S.o; Object.assign(o, { eySrc: 'own', eyBit: null, xMin: null, xMax: null, yMin: null, yMax: null, xStep: null, yStep: null }); const { rows, sep } = GM.table(S.text); if (rows[0]?.length >= 2 && isNaN(GM.num(rows[0][0], sep)) && isNaN(GM.num(rows[0][1], sep))) { const cap = t => t.charAt(0).toUpperCase() + t.slice(1, 80); o.eyTU = cap(rows[0][0]); if (o.eyX === 'time') o.xTitle = o.eyTU; o.yTitle = cap(rows[0][1]); }
    const keep = GM.data; GM.data = GM.readXY(S.text, 'xy').series.slice(0, 1); memo = {}; const a = GM.data.length && analyse({ ...S, dataId: Math.random() }); GM.data = keep; memo = {}; if (a && sc(a.T) !== 1) { o.eyTU = `Time (${UN[Math.round(Math.log10(sc(a.T)))]})`; if (o.eyX === 'time') o.xTitle = o.eyTU; } },
  changed: (S, k) => { const o = S.o; if (k === 'eyX') { if (o.eyX === 'ui') { o.eyTU = o.xTitle; o.xTitle = 'Time (bit periods)'; } else o.xTitle = o.eyTU || 'Time (ps)'; o.xMin = o.xMax = o.xStep = null; return false; } if (k === 'eySpan') { o.xMin = o.xMax = null; return false; } if (k === 'eySrc') { S.sample = sim(S); if (sim(S)) { o.xTitle = o.eyX === 'ui' ? o.xTitle : 'Time (ps)'; o.eyTU = 'Time (ps)'; } return true; } return sim(S) && ['eyRate', 'eyBits', 'eyV0', 'eyV1', 'eyRise', 'eyBand', 'eyNoise', 'eyJit', 'eySeed'].includes(k); },
  act: (S, a, d) => { if (a === 'ready' && READY[d.id]) { Object.assign(S.o, READY[d.id][1]); return 'load'; } return ''; },
  check: (S, D) => { const { at: _, cross, ...a } = D.lay.F.a; return { ...a, n: cross.length, pieces: D.lay.F.P.list.length, hits: maskHits(S, D.lay.F.a, D.lay.F.P.list), heat: D.lay.F.heat || null, win: S.o.eyWin }; },
  tip: (S, D, p) => `<span>${num(D.inv(p.x))}${S.o.eyX === 'ui' ? ' bit' : unit(S.o, 0)}</span><span>${num(D.C.fi(D.v1 - (p.y - D.P.y) / D.P.h * (D.v1 - D.v0)))}${unit(S.o, 1)}</span>`,
  read: (S, D) => {
    const o = S.o, { a, P } = D.lay.F, uy = esc(unit(o, 1)), ux = esc(unit(o, 0)), amp = a.m1 - a.m0, k = sc(a.T), open = a.eh / amp * 100, wide = a.ew / a.T * 100, hits = maskHits(S, a, P.list), f = num;
    const say = [open <= 0 ? 'The eye is closed from top to bottom: noise and slow edges are as large as the step between the two levels, so many bits will be read wrongly.' : open > 60 ? 'The eye is wide open from top to bottom, so a zero and a one are easy to tell apart.' : 'The eye is partly closed from top to bottom. Look for noise (thick, fuzzy bands) or a slow cable (several separate lines instead of one band).', wide <= 0 ? 'It is also closed from left to right, because the bits change at very different moments.' : wide > 75 ? 'It is wide open from left to right, so the moment of reading can move a little without harm.' : 'It is narrowed from left to right by jitter: the bits do not all change at the same moment.', Math.abs(a.xl - 50) > 8 ? `The lines cross at ${f(a.xl)} % of the step, not near the middle: ${a.xl > 50 ? 'ones last longer than zeros' : 'zeros last longer than ones'}.` : 'The lines cross near the middle, so ones and zeros last equally long.'];
    return `<p>${P.list.length} pieces of the signal, each ${o.eySpan} ${o.eySpan > 1 ? 'bits' : 'bit'} long, lie on top of each other. The open space in the middle is the eye. The more open it is, the safer a receiver can read the bits.</p><p>${say.join(' ')}</p>` + GM.ui.tbl(['What', 'Value', 'Meaning'], [
      ['Length of one bit', f(a.T / k) + ux, /ps/.test(ux) ? `${f(1000 / a.T * k)} Gbit/s` : /ns/.test(ux) ? `${f(1000 / a.T * k)} Mbit/s` : 'One divided by this is the bit rate'], ['Level one', f(a.m1) + uy, `spread (SD) ${f(a.s1)}${uy}`], ['Level zero', f(a.m0) + uy, `spread (SD) ${f(a.s0)}${uy}`], ['Eye height', open > 0 ? f(a.eh) + uy : 'closed', `${fmt(Math.max(open, 0), 0)} % of the step, with three spreads taken off on each side`], ['Eye width', wide > 0 ? f(a.ew / k) + ux : 'closed', `${fmt(Math.max(wide, 0), 0)} % of a bit, with three spreads of the crossings taken off on each side`], ['Jitter', f(a.jit / k) + ux, `SD of the crossings; largest spread ${f(a.pp / k)}${ux}`], ['Q factor', f(a.Q), 'Step divided by the sum of the two spreads'], ['Estimated error rate', a.ber < 1e-300 ? 'practically zero' : a.ber < 1e-3 ? GM.ui.rt(`${(+a.ber.toExponential(0).split('e')[0])} × 10^{${fmt(+a.ber.toExponential(0).split('e')[1], 0)}}`) : f(a.ber), 'From Q, if the noise is bell-shaped'], ...(o.eyMask ? [['Pieces that touch the mask', hits, hits ? 'The link fails this mask' : 'The link passes this mask']] : [])]) +
      '<p>How to read the shape: a thick band at the top or bottom means noise. A wide crossing means jitter. Slow, rounded edges and separate lines mean that the cable is too slow for this bit rate.</p>';
  },
};
GM.TOOLS['eye-diagram'] = { name: 'Eye diagram', kind: 'eye', blurb: 'A digital signal folded over itself: how clean the link is.', about: 'Made-up signal of random bits.', o: { xTitle: 'Time (ps)', yTitle: 'Voltage (V)', w: 130, h: 88, yRoom: 0 }, start: () => {} };
}
