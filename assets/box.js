/* The box plot: what stands beside each box (points, histogram, density), the areas of the groups, and the drawing of it all. */
{
const { esc, r, fmt } = GM;
const B = GM.boxes = {};
/* the names of the rules, for the reading and the caption */
B.QUART = { inc: 'inclusive quartiles', exc: 'exclusive quartiles', tukey: 'Tukey\u2019s hinges', mm: 'quartiles as the median of each half', t1: 'quartiles of type 1', t2: 'quartiles of type 2', t3: 'quartiles of type 3', t4: 'quartiles of type 4', t5: 'quartiles of type 5', t8: 'quartiles of type 8', t9: 'quartiles of type 9' };
B.whisk = o => ({ iqr: `whiskers to the last value within ${r(o.whiskK, 2)} \u00d7 IQR`, range: 'whiskers from the lowest to the highest value', p1: 'whiskers from the 1st to the 99th percentile', p2: 'whiskers from the 2nd to the 98th percentile', p5: 'whiskers from the 5th to the 95th percentile', p10: 'whiskers from the 10th to the 90th percentile', own: `whiskers from percentile ${r(o.whiskP, 2)} to percentile ${r(100 - o.whiskP, 2)}`, sd: `whiskers at the mean \u00b1 ${r(o.whiskS, 2)} SD`, none: 'no whiskers' })[o.whisk];
const beside = o => o.only !== 'all' && o.pts === 'all' && o.ptPos !== 'on', bars = o => ['hist', 'both', 'hnorm'].includes(o.dist), curve = o => ['kde', 'both', 'norm', 'hnorm'].includes(o.dist);
B.beside = beside; B.bars = bars; B.curve = curve;
/* a group that shows its points without a box: every group, or the groups with few values (user, 2027-01-02) */
B.alone = (b, o) => o.only === 'all' || (o.only === 'few' && b.n <= o.fewN);

/* the order of the boxes */
B.sort = (g, o) => o.order === 'data' ? g : [...g].sort((a, b) => o.order === 'up' ? a.b.med - b.b.med : o.order === 'down' ? b.b.med - a.b.med : GM.plain(a.s.name).localeCompare(GM.plain(b.s.name), undefined, { numeric: true }));

/* Histogram and curve of every group, as shares per unit of the axis. All groups use the same bins, so their bars can be compared.
   f: the axis scale (log or not); the result is in units of the axis. */
B.dist = (groups, o, f, log) => {
  if (o.dist === 'none') return null;
  const U = groups.map(g => g.v.filter(v => !log || v > 0).map(f)), all = U.flat(); if (!all.length) return null;
  const lo = Math.min(...all), hi = Math.max(...all), med = a => GM.quantile(a, .5, 'inc'); let w = log ? null : o.binW, at = log ? null : o.binAt, max = 0;
  if (!(w > 0)) {                                                          /* the rule of NumPy's "auto": the smaller width of Sturges and Freedman-Diaconis, here rounded */
    const h = U.filter(u => u.length > 1).map(u => { const n = u.length, a = (Math.max(...u) - Math.min(...u)) / (Math.log2(n) + 1), b = 2 * (GM.quantile(u, .75, 'inc') - GM.quantile(u, .25, 'inc')) / n ** (1 / 3); return b > 0 ? Math.min(a, b) : a; }).filter(v => v > 0);
    const raw = h.length ? med(h) : (hi - lo) || 1; w = GM.step(raw, 1);
  }
  w = Math.max(w, ((hi - lo) || w) / 300); if (at == null) at = Math.floor(lo / w + 1e-9) * w; else at -= Math.ceil((at - lo) / w - 1e-9) * w;
  const D = { w, at, max: 0, lo, hi, g: U.map((u, k) => {
    const n = u.length, q = { bins: [], line: [], top: 0 }; if (!n || (groups[k].alone && o.only === 'few')) return q;      /* few values: no histogram either */
    if (bars(o)) {
      const c = new Map(); u.forEach(v => { const k = Math.floor((v - at) / w + 1e-9); c.set(k, (c.get(k) || 0) + 1); });
      q.bins = [...c].sort((a, b) => a[0] - b[0]).map(([k, m]) => ({ a: at + k * w, b: at + (k + 1) * w, n: m, d: m / n / w }));
    }
    if (curve(o) && n > 1) {
      const m = u.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(u.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)), G = (x, c, s) => Math.exp(-.5 * ((x - c) / s) ** 2) / s / Math.sqrt(2 * Math.PI);
      if (sd > 0) {
        const kde = o.dist === 'kde' || o.dist === 'both', bw = kde ? sd * n ** -.2 * o.bw : sd, a = kde ? Math.min(...u) - 2 * bw : m - 3 * sd, b = kde ? Math.max(...u) + 2 * bw : m + 3 * sd;
        for (let i = 0; i <= 120; i++) { const x = a + (b - a) * i / 120; q.line.push([x, kde ? u.reduce((s, c) => s + G(x, c, bw), 0) / n : G(x, m, sd)]); }
        q.bw = bw;
      }
    }
    q.top = Math.max(0, ...q.bins.map(b => b.d), ...q.line.map(p => p[1])); return q;
  }) };
  D.max = Math.max(...D.g.map(q => q.top)) || 1;
  D.lo = Math.min(lo, ...D.g.flatMap(q => [...q.bins.map(b => b.a), ...q.line.map(p => p[0])])); D.hi = Math.max(hi, ...D.g.flatMap(q => [...q.bins.map(b => b.b), ...q.line.map(p => p[0])]));
  return D;
};

/* The places inside one area, as shares of it, from -.5 to .5: the box, and what stands left and right of it. If all of it is wider than the area, everything shrinks together, so nothing leaves the area. */
B.plan = (o, num = 0) => {
  const L = [], R = [], gap = .03; if (beside(o)) (o.ptPos === 'left' ? L : R).push(['pts', o.ptW / 100]); if (o.dist !== 'none') (o.distPos === 'left' ? L : R).push(['dist', o.distW / 100]);
  const alone = !L.length && !R.length, w = o.boxW / 100, at = { side: R.length && !L.length ? -1 : 1 };
  if (alone) { const h = Math.min(w / 2, num ? Math.max(.5 - num - .01, .08) : .5); at.box = { a: -h, b: h, c: 0, h }; at.vals = { a: h, b: h + num, c: h + num / 2, h: num / 2 }; return at; }        /* the box stays in the middle; only numbers without room make it narrower */
  if (num) (at.side < 0 ? L : R).unshift(['vals', num]);                  /* the numbers stand next to the box, on the free side if there is one */
  const row = [...L.reverse(), ['box', w], ...R], fix = num + gap * (row.length - 1), sum = row.reduce((s, q) => s + (q[0] === 'vals' ? 0 : q[1]), 0), k = Math.max(Math.min(1, (.9 - fix) / sum), .1); let x = -(sum * k + fix) / 2;
  row.forEach(([id, w]) => { const z = id === 'vals' ? w : w * k; at[id] = { a: x, b: x + z, c: x + z / 2, h: z / 2 }; x += z + gap; }); return at;
};
/* sideways places of the points: a point moves aside only as far as it has to */
const swarm = (pos, d, lim) => {
  const out = pos.map(() => 0), done = [];
  pos.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]).forEach(([p, i]) => {
    const near = done.filter(q => p - q[0] < d), c = [0, ...near.flatMap(q => { const s = Math.sqrt(Math.max(d * d - (p - q[0]) ** 2, 0)) + 1e-6; return [q[1] - s, q[1] + s]; })].sort((a, b) => Math.abs(a) - Math.abs(b));
    const x = c.find(x => Math.abs(x) <= lim && near.every(q => (p - q[0]) ** 2 + (x - q[1]) ** 2 >= d * d - 1e-6)) ?? ((i * .61803398875) % 1 * 2 - 1) * lim; out[i] = x; done.push([p, x]);
  }); return out;
};

/* what lies behind everything: the background and the borders of the areas */
B.back = (groups, o, P, slot, hz) => {
  let q = ''; const rect = (k, c) => hz ? `<rect x="${r(P.x)}" y="${r(P.y + slot * k)}" width="${r(P.w)}" height="${r(slot)}" fill="${esc(c)}" fill-opacity="${r(o.areaOp / 100)}"/>` : `<rect x="${r(P.x + slot * k)}" y="${r(P.y)}" width="${r(slot)}" height="${r(P.h)}" fill="${esc(c)}" fill-opacity="${r(o.areaOp / 100)}"/>`;
  if (o.areas !== 'none') groups.forEach((g, k) => { const c = o.areas === 'box' ? B.tint(g.s) : o.areas === 'two' ? (k % 2 ? o.areaCol : '') : g.s.area; if (c) q += rect(k, c); });
  let l = ''; if (o.sep) for (let k = 1; k < groups.length; k++) { const c = (hz ? P.y : P.x) + slot * k; l += hz ? GM.el.line(P.x, c, P.x + P.w, c, o.sepCol, o.sepW, o.sepDash) : GM.el.line(c, P.y, c, P.y + P.h, o.sepCol, o.sepW, o.sepDash); }
  return [GM.el.G('areas', q), GM.el.G('areas', l)];
};
B.tint = s => GM.mix(s.col, '#ffffff', .16);

/* all boxes. C: V (place of a value), U (place of a value in units of the axis), cat (middle of an area), inV (is the value on the axis) */
B.draw = (groups, o, C) => {
  const { V, U, cat, inV, slot, hz, fz, vDec, T, dist } = C, { line, mark } = GM.el, nMax = Math.max(...groups.map(g => g.b.n)), sz = fz * .95, dec = Math.max(vDec, 1);
  const show = groups.map(({ b, alone }) => (alone && o.only === 'few' && ['quart', 'five'].includes(o.vals) ? { [o.vals]: [] } : { none: [], med: [b.med], mean: [b.mean], quart: [b.q1, b.med, b.q3], five: [b.lo, b.q1, b.med, b.q3, b.hi] })[o.vals].filter(inV).map(v => ({ t: fmt(v, dec), v })));
  const num = show.flat().length ? (hz ? sz * 1.15 : Math.max(...show.flat().map(l => GM.width(l.t, sz, o.font))) + 2) / slot : 0, plan = B.plan(o, num); let d = '', over = ''; const mid = { med: [], mean: [] };
  groups.forEach((g, k) => {
    const { s, b, alone } = g, c0 = cat(k), c = alone && o.only === 'few' && !show[k].length ? c0 : c0 + slot * plan.box.c, hw = slot * plan.box.h * (o.varW && !alone ? Math.sqrt(b.n / nMax) : 1), cw = hw * o.cap / 100, e = s.edge || s.col; let q = '';
    const pt = (off, v) => hz ? [V(v), c + off] : [c + off, V(v)], seg = (o1, a, o2, z, col, w, ds) => { const p = pt(o1, a), t = pt(o2, z); return line(p[0], p[1], t[0], t[1], col, w, ds); };
    /* histogram or curve, its foot towards the box */
    if (dist) {
      const D = dist.g[k], z = plan.dist, left = o.distPos === 'left', foot = c0 + slot * (left ? z.b : z.a), full = slot * z.h * 2 * (left ? -1 : 1) / (o.distBy === 'each' ? D.top || 1 : dist.max), xy = (x, u) => hz ? `${r(U(u), 2)} ${r(x, 2)}` : `${r(x, 2)} ${r(U(u), 2)}`; let h = '';
      D.bins.forEach(n => { const m = (n.b - n.a) * o.binGap / 200, a = n.a + m, t = n.b - m, x = foot + n.d * full; h += `M${xy(foot, a)}L${xy(x, a)}L${xy(x, t)}L${xy(foot, t)}Z`; });
      if (h) q += `<path d="${h}" fill="${esc(s.col)}" fill-opacity="${r(o.distOp / 100)}"${o.distLine > 0 ? ` stroke="${esc(e)}" stroke-width="${r(o.distLine)}" stroke-linejoin="miter"` : ''}/>`;
      if (D.line.length) { const l = D.line.map(p => xy(foot + p[1] * full, p[0])).join('L'); q += `<path d="M${xy(foot, D.line[0][0])}L${l}L${xy(foot, D.line[D.line.length - 1][0])}Z" fill="${h ? 'none' : esc(s.col)}"${h ? '' : ` fill-opacity="${r(o.distOp / 100)}"`} stroke="${esc(e)}" stroke-width="${r(Math.max(o.distLine, h ? .8 : 0))}" stroke-linejoin="round"/>`; }
    }
    if (alone && o.fewMid !== 'none') { const m = b[o.fewMid]; q += seg(-hw, m, hw, m, o.medColBy === 'own' ? o.medCol : e, Math.max(o.medW, .5)); }
    if (!alone) {
    if (o.whisk !== 'none') { q += seg(0, b.q1, 0, b.lo, e, o.whiskW, o.whiskDash) + seg(0, b.q3, 0, b.hi, e, o.whiskW, o.whiskDash); if (o.cap > 0) q += seg(-cw, b.lo, cw, b.lo, e, o.whiskW) + seg(-cw, b.hi, cw, b.hi, e, o.whiskW); }
    const nw = hw * .5, sh = o.notch ? [[-hw, b.q1], [hw, b.q1], [hw, b.cilo], [nw, b.med], [hw, b.cihi], [hw, b.q3], [-hw, b.q3], [-hw, b.cihi], [-nw, b.med], [-hw, b.cilo]] : [[-hw, b.q1], [hw, b.q1], [hw, b.q3], [-hw, b.q3]];
    const path = 'M' + sh.map(p => pt(...p).map(v => r(v)).join(' ')).join('L') + 'Z';
    q += `<path d="${path}" fill="${o.plotBg === 'none' ? 'none' : esc(o.plotBg)}"/><path d="${path}" fill="${esc(s.col)}" fill-opacity="${r(o.fillOp / 100)}" stroke="${o.boxLine > 0 ? esc(e) : 'none'}" stroke-width="${r(o.boxLine)}" stroke-linejoin="round"/>`;
    const mw = o.notch ? nw : hw; q += seg(-mw, b.med, mw, b.med, o.medColBy === 'own' ? o.medCol : e, o.medW);
    if (o.mean && o.meanLine) q += seg(-hw, b.mean, hw, b.mean, o.meanCol, Math.max(o.medW * .6, .5), 'dash');
    }
    /* the points: on the box, in a place of their own, or alone without a box; every value stands there once, unless the outliers are wanted at the whiskers too */
    const col = o.ptColBy === 'own' ? o.ptCol : e, op = o.ptOp / 100, side = beside(o) && !alone, isOut = v => !alone && (v < b.lo || v > b.hi), far = v => o.far && (v < b.q1 - 3 * b.iqr || v > b.q3 + 3 * b.iqr), outMark = o.outMark === 'same' ? o.ptMark : o.outMark;
    const put = (x, v, out) => { if (!inV(v)) return ''; const p = hz ? [V(v), x] : [x, V(v)], m = out && far(v) ? 'star' : out ? outMark : o.ptMark; return mark(m, p[0], p[1], o.ptSize * (m === 'star' ? 1.5 : 1), col, op); };
    g.at = [];                                                             /* where every value is drawn, for the checks */
    if (o.pts === 'all' || alone) {
      const z = plan.pts, lim = side ? Math.max(slot * z.h - o.ptSize / 2, 0) : hw * o.jit / 100, x0 = side ? c0 + slot * z.c : c, off = o.ptLay === 'swarm' ? swarm(g.v.map(v => V(v)), o.ptSize * 1.04, side ? lim : hw) : o.ptLay === 'line' ? g.v.map(() => 0) : g.v.map((_, i) => ((i * .61803398875) % 1 * 2 - 1) * lim);
      g.v.forEach((v, i) => { g.at.push([x0 + off[i], v]); q += put(x0 + off[i], v, !side && isOut(v)); });
    }
    if (!alone && (o.pts === 'out' || (side && o.outToo))) g.v.forEach(v => { if (isOut(v)) { g.at.push([c, v]); q += put(c, v, true); } });
    /* the value of an outlier stands beside its own point: towards the box when the points have a place of their own, and never outside the area */
    if (o.pts !== 'none' && o.outVal && !alone) [...new Set(b.out)].filter(inV).forEach(v => {
      const own = o.pts === 'all' && !(side && o.outToo), x = own ? g.at[g.v.indexOf(v)][0] : c, t = fmt(v, Math.max(vDec, 1)), z = fz * .9, h = o.ptSize / 2 + 2.5, wide = hz ? z : GM.width(t, z, o.font); let w = side && own ? (o.ptPos === 'right' ? -1 : 1) : hz ? -1 : plan.side < 0 ? -1 : 1;
      if (Math.abs(x + w * (h + wide) - c0) > slot / 2 - 1 && Math.abs(x - w * (h + wide) - c0) < slot / 2 - 1) w = -w;
      over += hz ? T(V(v), x + (w < 0 ? -h : h + z * .75), t, { size: z, col: o.numCol, anchor: 'middle' }) : T(x + w * h, V(v) + fz * .32, t, { size: z, col: o.numCol, anchor: w < 0 ? 'end' : 'start' });
    });
    if (o.mean && !alone) { const p = pt(0, b.mean); q += mark(o.meanMark, p[0], p[1], o.meanSize, o.meanCol); }
    mid.med.push(pt(0, b.med)); mid.mean.push(pt(0, b.mean));
    /* the numbers beside the box, moved apart where they would touch */
    if (show[k].length) {
      const z = plan.vals, l = show[k].map(q => ({ ...q, p: V(q.v), w: hz ? GM.width(q.t, sz, o.font) + 3 : sz * 1.02 })).sort((a, b) => a.p - b.p), x0 = c0 + slot * (plan.side < 0 ? z.b : z.a), y0 = c0 + slot * z.c + sz * .36;
      for (let it = 0; it < 60; it++) for (let i = 1; i < l.length; i++) { const gap = (l[i].w + l[i - 1].w) / 2 - (l[i].p - l[i - 1].p); if (gap > .01) { l[i].p += gap / 2; l[i - 1].p -= gap / 2; } }
      l.forEach(q => { over += hz ? T(q.p, y0, q.t, { size: sz, col: o.numCol, anchor: 'middle' }) : T(x0 + (plan.dist || plan.pts ? 0 : 2), q.p + sz * .35, q.t, { size: sz, col: o.numCol, anchor: plan.side < 0 ? 'end' : 'start' }); });
    }
    d += `<g data-g="series" data-s="${g.i}">${q}</g>`;
  });
  if (o.join !== 'none' && groups.length > 1) d += GM.el.G('mean', `<path d="M${mid[o.join].map(p => `${r(p[0])} ${r(p[1])}`).join('L')}" fill="none" stroke="${esc(o.joinCol)}" stroke-width="${r(o.joinW)}"${GM.el.dash(o.joinDash, o.joinW)}/>`);
  return { d, over, plan };
};

/* the sentence under a figure: how the boxes were made */
B.caption = (groups, o) => {
  const few = groups.filter(g => g.alone).length, every = few === groups.length, mids = few && o.fewMid !== 'none' ? `${every ? 'lines' : 'lines there'}: ${o.fewMid === 'med' ? 'medians' : 'means'}` : '', n = groups.map(g => g.b.n), same = Math.min(...n) === Math.max(...n), out = o.pts === 'all' ? `points: all values${beside(o) ? ' beside the boxes' : ''}` : o.pts === 'out' ? 'single points: values beyond the whiskers' : 'outliers not shown', d = { none: '', hist: 'histograms with the same bins for all groups', kde: 'density curves (Gaussian kernel)', both: 'histograms and density curves (Gaussian kernel)', norm: 'normal curves with the mean and SD of each group', hnorm: 'histograms and normal curves' }[o.dist];
  const count = same ? `n = ${n[0]} in each group` : `n = ${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
  if (every && few) return ['Points: all values', mids, o.only === 'all' ? d : '', count].filter(Boolean).join('; ') + '.';
  const t = [`Boxes: median and ${B.QUART[o.quart]}`, B.whisk(o), out, o.mean ? `${{ diamond: 'diamonds', circle: 'circles', square: 'squares', cross: 'crosses', plus: 'plus signs', tri: 'triangles' }[o.meanMark]}: means` : '', o.notch ? 'notches: 95 % confidence interval of the median' : '', d, few ? `groups with up to ${o.fewN} values: points only` : '', mids, count];
  return t.filter(Boolean).join('; ') + '.';
};
}
