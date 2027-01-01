/* Draws the figure as SVG. All lengths are in points (1/72 inch), as in matplotlib. */
{
const { esc, r, fmt, isNum } = GM, MM = 72 / 25.4;
GM.MM = MM;

/* processed curves: baseline, smoothing, scaling, then the place in the stack */
let memo = {};
GM.curves = S => {
  const o = S.o, key = JSON.stringify([o.base, o.lam, o.smooth, o.poly, o.norm, o.peakDown, S.dataId]);
  if (memo.key !== key || memo.data !== GM.data) memo = { key, data: GM.data, ys: GM.data.map(d => {
    let y = d.y.slice(); const n = y.length;
    if (o.base === 'line') { const x = d.x; y = y.map((v, i) => v - (d.y[0] + (d.y[n - 1] - d.y[0]) * (x[i] - x[0]) / (x[n - 1] - x[0]))); }
    if (o.base === 'als') { const z = GM.als(y, 10 ** o.lam, o.peakDown ? .99 : .01); y = y.map((v, i) => v - z[i]); }
    if (o.smooth > 2) y = GM.savgol(y, o.smooth, o.poly);
    if (o.norm !== 'none') {
      const lo = Math.min(...y), hi = Math.max(...y); let k = 1, s = 0;
      if (o.norm === 'max') k = hi || 1; if (o.norm === 'range') { s = lo; k = hi - lo || 1; }
      if (o.norm === 'area') k = Math.abs(y.reduce((a, v, i) => i ? a + (v + y[i - 1]) / 2 * (d.x[i] - d.x[i - 1]) : 0, 0)) || 1;
      y = y.map(v => (v - s) / k);
    }
    return y;
  }) };
  const vis = S.series.map((s, i) => i).filter(i => S.series[i].on && GM.data[i]);
  const inX = d => { const a = o.xMin ?? -Infinity, b = o.xMax ?? Infinity, lo = Math.min(a, b), hi = Math.max(a, b); return d.x.map(v => v >= lo && v <= hi); };
  const ext = vis.map(i => { const m = inX(GM.data[i]), y = memo.ys[i].filter((_, k) => m[k]); return y.length ? [Math.min(...y), Math.max(...y)] : [0, 1]; });
  const n = vis.length, cur = vis.map((i, k) => ({ i, s: S.series[i], x: GM.data[i].x, y0: memo.ys[i], y: memo.ys[i], off: 0, lo: ext[k][0], hi: ext[k][1] }));
  cur.pk = o.peakShow ? GM.peakList(S, cur) : []; cur.head = 0;                             /* head: room the peak labels need, in points */
  cur.pk.filter(p => p.on && S.series[p.s]?.on).forEach(p => { const t = GM.peakText(p, o), a = o.peakRot * Math.PI / 180; if (t) cur.head = Math.max(cur.head, GM.width(t, o.peakSize, o.font, o.peakBold) * Math.sin(a) + o.peakSize * Math.cos(a) + o.peakGap + 2); });
  if (o.stack === 'stacked') {
    /* a curve and its labels together make one storey of the stack */
    const tall = Math.max(...ext.map(e => e[1] - e[0]), 1e-12) / (1 - Math.min(n * cur.head / (o.h * MM * .78), .6));
    cur.forEach((c, k) => { c.off = (o.flip ? n - 1 - k : k) * o.gap / 100 * tall; if (c.off) { c.y = c.y0.map(v => v + c.off); c.lo += c.off; c.hi += c.off; } });
  }
  return cur;
};
/* the peak list: found by the page, or the user's own list */
GM.peakList = (S, cur) => {
  const o = S.o; if (S.peaks) return S.peaks;
  const high = p => o.peakSer !== 'top' || o.stack !== 'over' || cur.every(c => p.x < c.x[0] || p.x > c.x[c.x.length - 1] || (yAt({ x: c.x, y: c.y0 }, p.x) - p.y) * (o.peakDown ? -1 : 1) <= 1e-9 * Math.abs(p.y));
  const pick = o.peakSer === 'first' ? cur.slice(0, 1) : o.peakSer === 'last' ? cur.slice(-1) : cur;
  return pick.flatMap(c => GM.peaks(c.x, c.y0, { down: o.peakDown, prom: o.prom, dist: o.dist, max: o.maxPk })
    .filter(p => (o.xMin == null || p.x >= Math.min(o.xMin, o.xMax ?? Infinity)) && (o.xMax == null || p.x <= Math.max(o.xMax, o.xMin ?? -Infinity)))
    .filter(high).map(p => { const at = GM.light.of(S) ? GM.light.nm(S, p.x) : p.x, t = S.tags.filter(t => t.s === c.i && Math.abs(t.x - at) <= t.tol).sort((a, b) => Math.abs(a.x - at) - Math.abs(b.x - at))[0]; return { s: c.i, x: p.x, text: t ? t.text : '', on: true, fwhm: p.fwhm, prom: p.prom }; }));
};
GM.peakText = (p, o) => {
  const pos = p.x.toFixed(o.peakDec) + (o.peakUnit || '');
  return o.label === 'mark' ? '' : o.label === 'pos' ? pos : o.label === 'text' ? p.text || pos : p.text ? `${p.text} ${pos}` : pos;
};
const yAt = (c, x) => { let a = 0, b = c.x.length - 1; if (x <= c.x[0]) return c.y[0]; if (x >= c.x[b]) return c.y[b]; while (b - a > 1) { const m = a + b >> 1; c.x[m] <= x ? a = m : b = m; } return c.y[a] + (c.y[b] - c.y[a]) * (x - c.x[a]) / (c.x[b] - c.x[a]); };
GM.yAt = yAt;

const txt = (S, x, y, str, { size, col, bold, it, anchor = 'start', rot = 0 }) => {
  const parts = GM.rich(String(str)); let dy = 0;
  const inner = parts.map(p => { const up = p.s === 1 ? -.36 * size : p.s === -1 ? .16 * size : 0, d = up - dy; dy = up;
    return `<tspan${d ? ` dy="${r(d)}"` : ''}${p.s ? ` font-size="${r(size * .7)}"` : ''}${p.it ? ' font-style="italic"' : ''}>${esc(p.t)}</tspan>`; }).join('');
  return `<text x="${r(x)}" y="${r(y)}" font-size="${r(size)}" fill="${esc(col)}"${bold ? ' font-weight="700"' : ''}${it ? ' font-style="italic"' : ''}${anchor === 'start' ? '' : ` text-anchor="${anchor}"`}${rot ? ` transform="rotate(${r(-rot)} ${r(x)} ${r(y)})"` : ''} xml:space="preserve">${parts.length === 1 && !parts[0].s && !parts[0].it ? esc(parts[0].t) : inner}</text>`;
};
const dash = (d, w) => GM.DASH[d] ? ` stroke-dasharray="${GM.DASH[d].map(v => r(v * Math.max(w, .4))).join(' ')}"` : '';
const line = (x1, y1, x2, y2, col, w, d = 'solid', op = 1) => w > 0 ? `<line x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}" stroke="${esc(col)}" stroke-width="${r(w)}"${dash(d, w)}${op < 1 ? ` stroke-opacity="${r(op)}"` : ''}/>` : '';
const mark = (m, x, y, d, col, op = 1, down) => {
  const h = d / 2, f = `fill="${esc(col)}"${op < 1 ? ` fill-opacity="${r(op)}"` : ''}`, st = `fill="none" stroke="${esc(col)}" stroke-width="${r(Math.max(d * .18, .4))}"${op < 1 ? ` stroke-opacity="${r(op)}"` : ''}`, P = a => `<path d="M${a.map(p => r(x + p[0] * h) + ' ' + r(y + p[1] * h)).join('L')}Z" ${f}/>`;
  if (m === 'circle') return `<circle cx="${r(x)}" cy="${r(y)}" r="${r(h)}" ${f}/>`;
  if (m === 'square') return P([[-.89, -.89], [.89, -.89], [.89, .89], [-.89, .89]]);
  if (m === 'diamond') return P([[0, -1.2], [1.2, 0], [0, 1.2], [-1.2, 0]]);
  if (m === 'tri') return down ? P([[0, 1], [1, -.8], [-1, -.8]]) : P([[0, -1], [1, .8], [-1, .8]]);
  if (m === 'plus') return `<path d="M${r(x - h)} ${r(y)}H${r(x + h)}M${r(x)} ${r(y - h)}V${r(y + h)}" ${st}/>`;
  if (m === 'cross') return `<path d="M${r(x - h)} ${r(y - h)}L${r(x + h)} ${r(y + h)}M${r(x - h)} ${r(y + h)}L${r(x + h)} ${r(y - h)}" ${st}/>`;
  return '';
};
const G = (id, body) => body ? `<g data-g="${id}">${body}</g>` : '';
GM.el = { txt, line, mark, dash, G };

/* figures without axes: a drawing with its own size in points, set into the figure */
GM.sheet = (S, w, h, body, extra) => {
  const o = S.o, pad = o.pad; w = Math.max(w, o.title ? GM.width(o.title, o.titleSize, o.font, o.titleBold, o.titleIt) : 0, 20); h = Math.max(h, 10);
  const th = o.title ? o.titleSize * 1.1 + o.titleGap : 0, dw = w + 2 * pad, dh = h + th + 2 * pad, k = o.fit === 'own' ? 1 : o.fit === 'width' ? o.w * MM / dw : Math.min(o.w * MM / dw, o.h * MM / dh);
  const W = o.fit === 'own' ? dw : o.w * MM, H = o.fit === 'page' ? o.h * MM : dh * k, x = (W - dw * k) / 2 + pad * k, y = (H - dh * k) / 2 + (pad + th) * k;
  const title = o.title ? G('title', txt(S, o.titlePos === 'start' ? 0 : o.titlePos === 'end' ? w : w / 2, -o.titleGap - o.titleSize * .1, o.title, { size: o.titleSize, col: o.titleCol, bold: o.titleBold, it: o.titleIt, anchor: o.titlePos })) : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${r(W / MM)}mm" height="${r(H / MM)}mm" viewBox="0 0 ${r(W)} ${r(H)}" font-family="${esc(GM.stack(o.font))}">${G('size', `<rect width="${r(W)}" height="${r(H)}" fill="${esc(o.bg)}"/>`)}<g transform="translate(${r(x)} ${r(y)}) scale(${r(k, 5)})">${title}${body}</g></svg>`;
  return { svg, W, H, k, x, y, w, h, P: { x, y, w: w * k, h: h * k }, warn: [], F: {}, cur: [], groups: [], ...extra };
};
GM.draw = S => {
  const K = GM.kindOf(S); if (K && (K.fixed || K.whole(S))) return K.draw(S);
  const lay = K ? K.layers(S) : null;                                                       /* a graph with its own file draws inside these axes */
  const o = S.o, kind = GM.TOOLS[S.tool].kind, W = o.w * MM, H = o.h * MM, F = { mm: MM }, warn = [];
  const T = (x, y, s, a) => txt(S, x, y, s, a), wid = (s, z, b, i) => GM.width(s, z, o.font, b, i);
  const box = kind === 'box', hz = box && o.horiz, cur = box ? [] : lay ? Object.assign([], { pk: [], head: 0 }) : GM.curves(S);
  const groups = box ? S.series.map((s, i) => ({ s, i })).filter(g => g.s.on && GM.data[g.i]).map(g => ({ ...g, v: GM.data[g.i].y, b: GM.box(GM.data[g.i].y, o) })) : [];
  if (lay?.warn) warn.push(...lay.warn);
  if (!cur.length && !groups.length && !(lay && !lay.empty)) return { empty: true, W, H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${r(o.w)}mm" height="${r(o.h)}mm" viewBox="0 0 ${r(W)} ${r(H)}"><rect width="100%" height="100%" fill="${esc(o.bg)}"/></svg>` };

  /* limits of the value axis and, for curves, of the x axis */
  let vLo = lay ? lay.ext[2] : box ? Math.min(...groups.map(g => Math.min(o.pts === 'none' ? g.b.lo : g.b.min, g.b.lo))) : Math.min(...cur.map(c => c.lo));
  let vHi = lay ? lay.ext[3] : box ? Math.max(...groups.map(g => Math.max(o.pts === 'none' ? g.b.hi : g.b.max, g.b.hi))) : Math.max(...cur.map(c => c.hi));
  const log = o.yLog === 'log' && (box || o.stack === 'over');
  if (log) { const p = (lay ? [vLo, vHi] : box ? groups.flatMap(g => g.v) : cur.flatMap(c => c.y)).filter(v => v > 0); if (!p.length) warn.push('A logarithmic scale needs values above zero.'); vLo = Math.min(...p, vHi > 0 ? vHi : 1); }
  const f = v => log ? Math.log10(Math.max(v, 1e-300)) : v, fi = v => log ? 10 ** v : v;
  const pk = box ? [] : cur.pk;
  const room = (o.yRoom / 100) * (f(vHi) - f(vLo) || 1), down = o.peakDown;
  let yLo = o.yMin ?? null, yHi = o.yMax ?? null; if (log && yLo != null && yLo <= 0) { yLo = null; warn.push('The axis start must be above zero on a logarithmic scale.'); }
  /* the margins need the tick labels and the labels need the margins: two passes settle it */
  const ps = p => ({ p, t: GM.peakText(p, o) }), labels = pk.filter(p => p.on && S.series[p.s]?.on).map(ps);
  let M, P, v0, v1, x0, x1, vt, xt, vDec, xDec;
  const xs = lay ? lay.ext.slice(0, 2) : cur.flatMap(c => [c.x[0], c.x[c.x.length - 1]]);
  x0 = o.xMin ?? Math.min(...xs); x1 = o.xMax ?? Math.max(...xs); if (x0 > x1) [x0, x1] = [x1, x0]; if (x0 === x1) x1 = x0 + 1;
  const names = groups.map(g => g.s.name + (o.nShow ? `\n(n = ${g.b.n})` : '')), nLines = o.nShow ? 2 : 1;
  const outLen = (o.tickDir === 'out' || o.tickDir === 'both') ? o.tickLen : 0;
  const lit = GM.light.of(S), top2 = lit && o.topAx, exc = lit ? GM.light.excited(S) : null, topH = top2 ? outLen + o.numGap + o.numSize * .98 + (o.topTitle ? o.axGap + o.axSize * 1.05 : 0) : 0; let tt = null;
  const entries = lay && lay.entries ? lay.entries : S.series.filter((s, i) => s.on && GM.data[i]), boxKey = box || (lay && lay.boxKey);
  const legRows = Math.ceil(entries.length / o.legCols), key = boxKey ? o.legSize * .9 : o.legLine;
  const colW = Math.max(0, ...entries.map(e => wid(e.name, o.legSize))) + key + 5, legW = colW * Math.min(o.legCols, entries.length) + (Math.min(o.legCols, entries.length) - 1) * 8 + 8, legH = legRows * o.legSize * 1.15 + (legRows - 1) * o.legGap + 8;
  const fz = o.numSize, pw = o.pad;
  const named = !box && o.serLab !== 'none' ? o.serSize + Math.max(o.serUp, 0) + 3 : 0, roomUp = box ? 0 : Math.max(down ? 0 : cur.head, named) + (top2 && labels.length && !down ? 4 + (o.tickDir === 'in' || o.tickDir === 'both' ? o.tickLen : 0) : 0), roomDn = (box || !down ? 0 : cur.head) + (lit && o.light === 'strip' ? o.lightH + 3 : 0);
  /* the label of the highest (or deepest) peak that has to move aside for its neighbour sits 4 pt further out */
  const lw = labels.map(l => ({ x: l.p.x, v: ((c, x) => c ? f(yAt(c, x)) : 0)(cur.find(c => c.i === l.p.s), l.p.x), h: o.peakRot ? o.peakSize * 1.08 / Math.max(Math.sin(o.peakRot * Math.PI / 180), .35) : wid(l.t, o.peakSize, o.peakBold) + 3 }));
  const aside = ph => { if (lw.length < 2) return 0; const q = ph / (f(vHi) - f(vLo) || 1), e = down ? Math.min(...lw.map(l => l.v)) : Math.max(...lw.map(l => l.v)), pt = (P ? P.w : W * .8) / (x1 - x0);
    return lw.some(l => Math.abs(l.v - e) * q < 4 && lw.some(m => m !== l && Math.abs(m.x - l.x) * pt < (m.h + l.h) / 2 + 1 && Math.abs(m.v - l.v) * q < cur.head)) ? 4 : 0; };
  for (let pass = 0; pass < 4; pass++) {
    const ph = P ? P.h : H * .75, ex = P ? aside(ph) : 0, k = P ? Math.min((roomUp + (down ? 0 : ex)) / ph, .6) : 0, kd = P ? Math.min((roomDn + (down ? ex : 0)) / ph, .6) : 0;
    /* top (or bottom, for peaks that point down) keeps the labels inside the axes */
    const a = f(vLo), b = f(vHi), d = b - a || 1, low = box ? room : (S.tool === 'uv-vis' || lay ? 0 : d * .03);
    v0 = yLo != null ? f(yLo) : a - Math.max(low, 0); v1 = yHi != null ? f(yHi) : b + room;
    if (yHi == null && k) v1 = Math.max(v1, (b - v0 * k) / (1 - k));
    if (yLo == null && kd) v0 = Math.min(v0, (a - v1 * kd) / (1 - kd));
    if (v0 > v1) [v0, v1] = [v1, v0]; if (v0 === v1) v1 = v0 + 1;
    const vPix = hz ? (P ? P.w : W * .8) : ph, vs = o.yStep || (log ? 1 : GM.step(v1 - v0, Math.max(2, Math.min(9, vPix / (fz * (hz ? 5 : 3.4))))));
    vt = GM.ticks(v0, v1, vs, log ? 0 : o.minor);
    if (log && vt.out.length < 2 && !o.yStep) { const a = fi(v0), b = fi(v1); vt = { out: GM.ticks(a, b, GM.step(b - a, 5), 0).out.filter(v => v > 0).map(Math.log10), sub: [] }; }
    if (log && o.minor && Number.isInteger(vs)) { vt.sub = []; for (let e = Math.floor(v0); e <= v1; e++) for (let q = 2; q < 10; q++) { const u = e + Math.log10(q); if (u >= v0 && u <= v1) vt.sub.push(u); } }
    vDec = o.yDec ?? GM.decimals(vs);
    vt.lab = vt.out.map(v => log ? (Number.isInteger(+v.toFixed(6)) ? `10^{${fmt(v, 0)}}` : String(+fi(v).toPrecision(3))) : fmt(v, vDec));
    if (lay && lay.xt) xt = lay.xt; else if (!box) { const st = o.xStep || GM.step(x1 - x0, Math.max(2, Math.min(9, (P ? P.w : W * .8) / (fz * 5)))); xt = GM.ticks(x0, x1, st, o.minor); xDec = o.xDec ?? GM.decimals(st); xt.lab = xt.out.map(v => fmt(v, xDec)); }
    if (top2) tt = GM.light.topTicks(S, x0, x1, P ? P.w : W * .8, wid);
    const vW = o.yNums ? Math.max(0, ...vt.lab.map(t => wid(t, fz, o.numBold))) : 0;
    const turned = (list, sz) => { const a = o.xRot * Math.PI / 180; return o.xRot ? Math.max(0, ...list.map(t => wid(t, sz, o.numBold))) * Math.sin(a) + sz * Math.cos(a) : sz; };
    const oneLine = o.xRot && !hz, nmW = Math.max(0, ...names.flatMap(t => (oneLine ? [t.replace('\n', ' ')] : t.split('\n')).map(q => wid(q, fz, o.numBold))));
    const bot = hz ? (o.yNums ? turned(vt.lab, fz) + o.numGap : 0) : box ? (o.xRot ? nmW * Math.sin(o.xRot * Math.PI / 180) + fz : fz * 1.2 * nLines) + o.numGap : o.xNums ? turned(xt.lab, fz) + o.numGap : 0;
    const left = (hz ? nmW : vW) + (hz || o.yNums ? o.numGap : 0), tX = hz ? o.yTitle : o.xTitle, tY = hz ? o.xTitle : o.yTitle;
    const lastX = !box && o.xNums && xt.out.length ? (() => { const e = o.xRev ? xt.out[0] : xt.out[xt.out.length - 1], q = (o.xRev ? e - x0 : x1 - e) / (x1 - x0) * (P ? P.w : W * .8); return Math.max(0, wid(xt.lab[o.xRev ? 0 : xt.lab.length - 1], fz, o.numBold) / 2 - q); })() : 0;
    const topOut = !tt || !tt.out.length ? 0 : Math.max(0, ...tt.pos.map((p, i) => tt.half[i] + (o.xRev ? -p : p - (P ? P.w : W * .8))));
    const cosR = Math.cos(o.xRot * Math.PI / 180), pwid = P ? P.w : W * .8, hang = !o.xRot ? 0 : Math.max(0, ...(box && !hz ? names.map((t, k) => wid(t.replace('\n', ' '), fz, o.numBold) * cosR - pwid * (k + .5) / names.length) : hz ? vt.lab.map((t, k) => wid(t, fz, o.numBold) * cosR - pwid * (vt.out[k] - v0) / (v1 - v0)) : o.xNums ? xt.lab.map((t, k) => wid(t, fz, o.numBold) * cosR - pwid * (o.xRev ? x1 - xt.out[k] : xt.out[k] - x0) / (x1 - x0)) : []));
    const A = { l: pw + (tY ? o.axSize * 1.15 + o.axGap : 0) + left + outLen, r: pw + Math.max(lastX, topOut, hz && o.yNums ? wid(vt.lab[vt.lab.length - 1] || '', fz) / 2 : 0) + (o.legPos === 'out' ? legW + 6 : 0) + o.axW / 2,
      t: pw + (o.title ? o.titleSize * 1.1 + o.titleGap : 0) + (top2 ? topH : box || hz || o.stack === 'stacked' ? 0 : fz * .2) + o.axW / 2, b: pw + (tX ? o.axSize * 1.2 + o.axGap : 0) + bot + outLen };
    A.l = Math.max(A.l, pw + hang);
    M = o.autoM ? A : { l: o.mL * MM, r: o.mR * MM, t: o.mT * MM, b: o.mB * MM }; F.botText = bot; F.leftText = left;
    P = { x: M.l, y: M.t, w: Math.max(W - M.l - M.r, 10), h: Math.max(H - M.t - M.b, 10) };
  }
  const X = v => P.x + P.w * (o.xRev ? (x1 - v) / (x1 - x0) : (v - x0) / (x1 - x0)), rev = !box && o.yRev, u = v => (f(v) - v0) / (v1 - v0), Y = v => P.y + P.h * (rev ? u(v) : 1 - u(v)), VX = v => P.x + P.w * u(v);
  const n = groups.length, slot = (hz ? P.h : P.w) / (n || 1), cat = k => (hz ? P.y : P.x) + slot * (k + .5), V = hz ? VX : Y;
  const vp = v => (v - v0) / (v1 - v0), yT = v => P.y + P.h * (rev ? vp(v) : 1 - vp(v)), xT = v => P.x + P.w * vp(v);
  const B = [];

  /* background, shaded areas, grid */
  B.push(G('size', (o.bg === 'none' ? '' : `<rect width="${r(W)}" height="${r(H)}" fill="${esc(o.bg)}"/>`) + (o.plotBg === 'none' || o.plotBg === o.bg ? '' : `<rect x="${r(P.x)}" y="${r(P.y)}" width="${r(P.w)}" height="${r(P.h)}" fill="${esc(o.plotBg)}"/>`)));
  const inV = v => v >= fi(v0) && v <= fi(v1), clipX = v => Math.min(Math.max(v, P.x), P.x + P.w), clipY = v => Math.min(Math.max(v, P.y), P.y + P.h);
  const onV = m => box || (lay && lay.xt) || m.axis === 'y', pos = (m, v) => onV(m) ? (hz ? clipX(V(v)) : clipY(V(v))) : clipX(X(v)), flat = m => onV(m) && !hz;
  const C = lay ? { ...GM.el, X, Y, P, T, wid, r, esc, x0, x1, v0, v1, fi, f, log, o, S } : null, clip = `clip-path="url(#c${S.tool})"`;
  const lid = 'l' + S.tool; if (lit && o.light !== 'none') B.push(GM.light.gradient(lid, P, S, x0, x1));
  if (lay && lay.back) B.push(`<g ${clip}>${lay.back(C)}</g>`);
  let ma = '', mb = '';
  S.marks.filter(m => isNum(m.a)).forEach(m => {
    const a = pos(m, m.a), fl = flat(m);
    if (m.type === 'area' && isNum(m.b)) {
      const b = pos(m, m.b), lo = Math.min(a, b), w = Math.abs(b - a);
      ma += fl ? `<rect x="${r(P.x)}" y="${r(lo)}" width="${r(P.w)}" height="${r(w)}" fill="${esc(m.col)}" fill-opacity="${r(m.op / 100)}"/>` : `<rect x="${r(lo)}" y="${r(P.y)}" width="${r(w)}" height="${r(P.h)}" fill="${esc(m.col)}" fill-opacity="${r(m.op / 100)}"/>`;
      if (m.text) mb += fl ? T(P.x + 4, lo + m.size + 1, m.text, { size: m.size, col: '#333333' }) : T(lo + w / 2, P.y + m.size + 3, m.text, { size: m.size, col: '#333333', anchor: 'middle' });
    } else if (m.type === 'line') {
      ma += fl ? line(P.x, a, P.x + P.w, a, m.col, m.w, m.dash) : line(a, P.y, a, P.y + P.h, m.col, m.w, m.dash);
      if (m.text) mb += fl ? T(P.x + P.w - 4, a - 3, m.text, { size: m.size, col: '#333333', anchor: 'end' }) : T(a + 3, P.y + m.size + 3, m.text, { size: m.size, col: '#333333' });
    } else if (m.type === 'note' && m.text) mb += T(P.x + P.w * m.a / 100, P.y + P.h * (m.b ?? 50) / 100, m.text, { size: m.size, col: m.col });
  });
  if (o.gridX || o.gridY) {
    let g = ''; const gl = (t, vert, w) => t.forEach(v => { const c = vert ? (hz ? xT(v) : X(v)) : yT(v); g += vert ? line(c, P.y, c, P.y + P.h, o.gridCol, w, o.gridDash) : line(P.x, c, P.x + P.w, c, o.gridCol, w, o.gridDash); });
    const gx = hz ? vt : xt; if (o.gridX && gx) { if (o.gridMinor) gl(gx.sub, 1, o.gridW * .6); gl(gx.out, 1, o.gridW); }
    if (o.gridY && !hz) { if (o.gridMinor) gl(vt.sub, 0, o.gridW * .6); gl(vt.out, 0, o.gridW); }
    B.push(G('grid', g));
  }
  B.push(G('marks', ma)); if (lit && o.light === 'strip') { const h = Math.min(o.lightH, P.h); B.push(G('light', `<rect x="${r(P.x)}" y="${r(P.y + P.h - h)}" width="${r(P.w)}" height="${r(h)}" fill="url(#${lid})" fill-opacity="${r(o.lightOp / 100)}"/>`)); }

  /* the data */
  const id = 'c' + S.tool; F.text = [];
  let d = lay ? lay.over(C) : '', over = '', shade = '';
  if (!box) cur.forEach(c => {
    const s = c.s, pt = []; let a = c.x.findIndex(v => v >= x0), b = c.x.length - 1; while (b > 0 && c.x[b] > x1) b--; a = Math.max(a - 1, 0); b = Math.min(b + 1, c.x.length - 1);
    for (let i = a; i <= b; i++) if (!log || c.y[i] > 0) pt.push(r(X(c.x[i]), 2) + ' ' + r(Y(c.y[i]), 2));
    if (!pt.length) return; const op = s.op / 100, floor = down ? c.hi : c.lo;
    let q = '';
    const shine = lit && o.light === 'fill', flat = s.fill > 0 || shine ? `<path d="M${r(X(c.x[a]), 2)} ${r(Y(log ? fi(v0) : floor), 2)}L${pt.join('L')}L${r(X(c.x[b]), 2)} ${r(Y(log ? fi(v0) : floor), 2)}Z" fill="${shine ? `url(#${lid})` : esc(s.col)}" fill-opacity="${r((shine ? o.lightOp : s.fill) / 100)}"/>` : ''; if (shine) shade += flat; else q += flat;      /* the colours of light lie under every line */
    if (s.w > 0) q += `<path d="M${pt.join('L')}" fill="none" stroke="${esc(s.col)}" stroke-width="${r(s.w)}" stroke-linejoin="round" stroke-linecap="${s.dash === 'solid' ? 'round' : 'butt'}"${dash(s.dash, s.w)}${op < 1 ? ` stroke-opacity="${r(op)}"` : ''}/>`;
    if (s.mark !== 'none') for (let i = 0; i < c.x.length; i += Math.max(1, s.every)) if (c.x[i] >= x0 && c.x[i] <= x1 && inV(c.y[i])) q += mark(s.mark, X(c.x[i]), Y(c.y[i]), s.ms, s.col, op);
    d += `<g data-g="series" data-s="${c.i}">${q}</g>`;
  });
  else groups.forEach((g, k) => {
    const { s, b } = g, c = cat(k), hw = slot * o.boxW / 200, cw = hw * o.cap / 100, e = s.edge || s.col; let q = '';
    const pt = (off, v) => hz ? [V(v), c + off] : [c + off, V(v)], seg = (o1, a, o2, z, col, w, ds) => { const p = pt(o1, a), t = pt(o2, z); return line(p[0], p[1], t[0], t[1], col, w, ds); };
    q += seg(0, b.q1, 0, b.lo, e, o.whiskW, o.whiskDash) + seg(0, b.q3, 0, b.hi, e, o.whiskW, o.whiskDash); if (o.cap > 0) q += seg(-cw, b.lo, cw, b.lo, e, o.whiskW) + seg(-cw, b.hi, cw, b.hi, e, o.whiskW);
    const nw = hw * .5, sh = o.notch ? [[-hw, b.q1], [hw, b.q1], [hw, b.cilo], [nw, b.med], [hw, b.cihi], [hw, b.q3], [-hw, b.q3], [-hw, b.cihi], [-nw, b.med], [-hw, b.cilo]] : [[-hw, b.q1], [hw, b.q1], [hw, b.q3], [-hw, b.q3]];
    const path = 'M' + sh.map(p => pt(...p).map(v => r(v)).join(' ')).join('L') + 'Z';
    q += `<path d="${path}" fill="${o.plotBg === 'none' ? 'none' : esc(o.plotBg)}"/><path d="${path}" fill="${esc(s.col)}" fill-opacity="${r(o.fillOp / 100)}" stroke="${o.boxLine > 0 ? esc(e) : 'none'}" stroke-width="${r(o.boxLine)}" stroke-linejoin="round"/>`;
    const mw = o.notch ? nw : hw; q += seg(-mw, b.med, mw, b.med, o.medColBy === 'own' ? o.medCol : e, o.medW);
    g.jit = g.v.map((_, i) => o.pts === 'all' ? (((i * .61803398875) % 1) * 2 - 1) * o.jit / 100 : 0);
    if (o.pts !== 'none') g.v.forEach((v, i) => { if (!inV(v) || (o.pts === 'out' && v >= b.lo && v <= b.hi)) return; const p = pt(g.jit[i] * hw, v); q += mark('circle', p[0], p[1], o.ptSize, e, o.ptOp / 100); });
    if (o.mean) { const p = pt(0, b.mean); q += mark(o.meanMark, p[0], p[1], o.meanSize, o.meanCol); }
    if (o.medVal) { const p = pt(hw, b.med), t = fmt(b.med, Math.max(vDec, 1)); over += hz ? T(p[0], c - hw - 3, t, { size: fz, col: o.numCol, anchor: 'middle' }) : T(p[0] + 3, p[1] + fz * .35, t, { size: fz, col: o.numCol }); }
    d += `<g data-g="series" data-s="${g.i}">${q}</g>`;
  });
  B.push(`<clipPath id="${id}"><rect x="${r(P.x)}" y="${r(P.y)}" width="${r(P.w)}" height="${r(P.h)}"/></clipPath><g clip-path="url(#${id})">${G('light', shade)}${d}</g>`, G('box', over), lay && lay.top ? lay.top(C) : '');

  /* peak marks and labels; labels that would touch are moved apart and get a thin leader */
  const taken = [];
  if (labels.length) {
    let q = ''; const a = o.peakRot * Math.PI / 180, sz = o.peakSize, sg = down !== rev ? 1 : -1;
    const L = labels.map(({ p, t }) => { const c = cur.find(c => c.i === p.s); if (!c || p.x < x0 || p.x > x1) return null; const v = yAt(c, p.x), w = wid(t, sz, o.peakBold);
      return { p, t, c, v, x: X(p.x), y: Y(v), run: o.peakRot ? w * Math.cos(a) : 0, hw: (o.peakRot ? sz * 1.08 / Math.max(Math.sin(a), .35) : w + 3) / 2, hh: w * Math.sin(a) + sz }; }).filter(Boolean).sort((m, n) => m.x - n.x);
    L.forEach(l => { l.lx = l.x; });
    const inside = l => { const side = o.peakRot ? sz * .6 : l.hw, run = l.run; l.lx = Math.min(Math.max(l.lx, P.x + side + (sg > 0 ? run : 0)), P.x + P.w - side - (sg < 0 ? run : 0)); };
    L.forEach(inside); L.sort((m, n) => m.lx - n.lx || m.x - n.x);
    for (let it = 0; it < 120; it++, L.forEach(inside)) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const m = L[i], z = L[j], ov = m.hw + z.hw + (o.peakRot && o.peakRot < 90 ? Math.max(0, m.y - z.y) / Math.tan(a) : 0) - (z.lx - m.lx); if (ov > .05 && Math.abs(m.y - z.y) < Math.max(m.hh, z.hh)) { m.lx -= ov / 2; z.lx += ov / 2; } }
    L.forEach(l => {
      const moved = Math.abs(l.lx - l.x) > 1.2, up = o.peakGap + (moved ? 4 : 0), yy = l.y + sg * up;
      if (o.peakMark === 'drop') q += line(l.x, l.y, l.x, P.y + P.h, o.markCol, o.markW, 'dash'); else if (o.peakMark !== 'none') q += mark(o.peakMark, l.x, l.y + sg * (o.peakMark === 'tri' ? 2 + o.markW * 2 : 0), o.markW * 5, o.markCol, 1, sg < 0);
      if (!l.t) return; if (moved) q += line(l.x, l.y + sg * 1.5, l.lx, yy - sg * 1, o.markCol, .4);
      const th = o.peakRot, bl = th ? .35 * sz : sg < 0 ? 0 : .75 * sz;
      q += T(l.lx + (th ? bl * Math.sin(a) : 0), yy + (th ? bl * Math.cos(a) : bl), l.t, { size: sz, col: o.peakCol, bold: o.peakBold, anchor: th ? (sg < 0 ? 'start' : 'end') : 'middle', rot: th });
      const hw = th ? sz * .6 * Math.sin(a) + wid(l.t, sz, o.peakBold) * Math.cos(a) : l.hw; taken.push([l.lx - hw, l.lx + hw, Math.min(yy, yy + sg * l.hh), Math.max(yy, yy + sg * l.hh)]);
      F.text.push({ x: l.p.x, y: l.v, t: l.t, dx: l.lx - l.x, dy: -sg * up, moved, up: sg < 0 });
    });
    if (o.peakMark !== 'none') F.markAt = L.map(l => [l.p.x, l.v]);
    B.push(G('peaks', q));
  }
  /* names on the curves */
  if (!box && o.serLab !== 'none') {
    let q = ''; const right = o.serLab === 'right'; F.names = [];
    if (exc) { const w = wid(exc.t, o.excSize), x = P.x + P.w * exc.fx + exc.dx, y = P.y + P.h * (1 - exc.fy) - exc.dy, l = exc.a === 'start' ? x : exc.a === 'end' ? x - w : x - w / 2; taken.push([l, l + w, y - o.excSize * .85, y + o.excSize * .3]); }
    cur.forEach(c => { const w = wid(c.s.name, o.serSize, o.serBold), inv = p => o.xRev ? x1 - (p - P.x) / P.w * (x1 - x0) : x0 + (p - P.x) / P.w * (x1 - x0);
      /* start at the chosen end and move inwards to the first place that is free of labels and other curves */
      const N = Math.max(24, Math.ceil(w * 4)), free = (p0, y) => { const t = y - o.serSize * .8, b = y + o.serSize * .25; let hit = t < P.y + 1 ? 1 : 0; taken.forEach(k => { if (k[0] < p0 + w + 3 && k[1] > p0 - 3 && k[2] < b && k[3] > t) hit += 1; });
        cur.forEach(e => { if (e !== c) for (let i = 0; i <= N; i++) { const v = Y(yAt(e, inv(p0 + w * i / N))); if (v > t - 1 && v < b + 1) { hit += 1; break; } } }); return hit; };
      /* every place from the chosen end inwards, on the curve or above the labels there; the cheapest free one is near the end and near the curve */
      const all = []; for (let sh = 0; !sh || (sh < P.w * .7 && sh + w + 12 < P.w); sh += 4) {
        const px = right ? P.x + P.w - 6 - sh : P.x + 6 + sh, p0 = right ? px - w : px, v = []; for (let i = 0; i <= N; i++) v.push(Y(yAt(c, inv(p0 - 3 + (w + 6) * i / N)))); v.sort((m, z) => m - z);
        const y = v[0] - o.serUp, k = taken.filter(k => k[0] < p0 + w + 3 && k[1] > p0 - 3 && k[2] < y + o.serSize * .25), up = Math.min(y, ...k.map(k => k[2] - o.serSize * .25 - 2));
        [y, up].forEach(y => { const hit = free(p0, y); all.push({ px, y, hit, cost: hit * 1e4 + sh + 2 * (v[N >> 1] - y) }); });
      }
      const best = all.reduce((m, t) => t.cost < m.cost ? t : m);
      const { px, y } = best; taken.push([right ? px - w : px, right ? px : px + w, y - o.serSize * .8, y + o.serSize * .25]);
      const vv = rev ? v0 + (y - P.y) / P.h * (v1 - v0) : v1 - (y - P.y) / P.h * (v1 - v0);
      F.names.push({ i: c.i, x: inv(px), y: fi(vv), right, t: c.s.name }); q += T(px, y, c.s.name, { size: o.serSize, col: o.serCol ? c.s.col : '#222222', bold: o.serBold, anchor: right ? 'end' : 'start' }); });
    B.push(G('arrange', q));
  }
  B.push(G('marks', mb));
  if (exc) B.push(G('light', T(P.x + P.w * exc.fx + exc.dx, P.y + P.h * (1 - exc.fy) - exc.dy, exc.t, { size: o.excSize, col: o.excCol, anchor: exc.a })));

  /* axis lines, ticks, numbers */
  const xb = P.y + P.h, xr = P.x + P.w; let ax = '', nx = '', ny = '';
  if (o.axW > 0 && o.frame === 'box') ax += `<rect x="${r(P.x)}" y="${r(P.y)}" width="${r(P.w)}" height="${r(P.h)}" fill="none" stroke="${esc(o.axLine)}" stroke-width="${r(o.axW)}"/>`;
  if (o.axW > 0 && o.frame === 'L') ax += `<path d="M${r(P.x)} ${r(P.y)}V${r(xb)}H${r(xr)}" fill="none" stroke="${esc(o.axLine)}" stroke-width="${r(o.axW)}" stroke-linecap="square"/>`;
  const tk = (list, vert, len) => list.forEach(v => { const e = o.tickDir === 'in' ? [0, -len] : o.tickDir === 'both' ? [len, -len] : [len, 0];
    if (vert) { const c = hz ? xT(v) : X(v); ax += line(c, xb + e[0], c, xb + e[1], o.axLine, o.tickW); if (o.mirror && o.frame === 'box' && !top2) ax += line(c, P.y - e[0], c, P.y - e[1], o.axLine, o.tickW); }
    else { const c = yT(v); ax += line(P.x - e[0], c, P.x - e[1], c, o.axLine, o.tickW); if (o.mirror && o.frame === 'box') ax += line(xr + e[0], c, xr + e[1], c, o.axLine, o.tickW); } });
  const ht = hz ? vt : xt, st = { size: fz, col: o.numCol, bold: o.numBold };
  if (o.tickDir !== 'none') { if (ht) { if (o.minor) tk(ht.sub, 1, o.minorLen); tk(ht.out, 1, o.tickLen); } if (!hz && (o.yNums || box)) { if (o.minor) tk(vt.sub, 0, o.minorLen); tk(vt.out, 0, o.tickLen); }
    if (box) for (let k = 0; k < n; k++) { const c = cat(k), e = o.tickDir === 'in' ? [0, -o.tickLen] : o.tickDir === 'both' ? [o.tickLen, -o.tickLen] : [o.tickLen, 0]; ax += hz ? line(P.x - e[0], c, P.x - e[1], c, o.axLine, o.tickW) : line(c, xb + e[0], c, xb + e[1], o.axLine, o.tickW); if (o.mirror && o.frame === 'box') ax += hz ? line(xr + e[0], c, xr + e[1], c, o.axLine, o.tickW) : line(c, P.y - e[0], c, P.y - e[1], o.axLine, o.tickW); } }
  const under = (x, s, k = 0) => o.xRot ? T(x + fz * .35 * Math.sin(o.xRot * Math.PI / 180), xb + outLen + o.numGap + fz * .35 + (k ? 0 : 0), s, { ...st, anchor: 'end', rot: o.xRot }) : T(x, xb + outLen + o.numGap + fz * (.78 + 1.2 * k), s, { ...st, anchor: 'middle' });
  if (ht && (hz ? o.yNums : o.xNums)) ht.out.forEach((v, i) => { nx += under(hz ? xT(v) : X(v), ht.lab[i]); });
  if (!hz && o.yNums) vt.out.forEach((v, i) => { ny += T(P.x - outLen - o.numGap, yT(v) + fz * .35, vt.lab[i], { ...st, anchor: 'end' }); });
  if (box) names.forEach((t, k) => { const l = o.xRot && !hz ? [t.replace('\n', ' ')] : t.split('\n'); l.forEach((q, j) => { nx += hz ? T(P.x - outLen - o.numGap, cat(k) + fz * (.35 + 1.2 * (j - (l.length - 1) / 2)), q, { ...st, anchor: 'end' }) : under(cat(k), q, j); }); });
  let nt = ''; if (top2) {
    const up = (list, len) => list.forEach(v => { const c = X(GM.light.HC / v), e = o.tickDir === 'in' ? [0, -len] : o.tickDir === 'both' ? [len, -len] : [len, 0]; if (c >= P.x - .01 && c <= xr + .01) ax += line(c, P.y - e[0], c, P.y - e[1], o.axLine, o.tickW); });
    if (o.frame === 'L' && o.axW > 0) ax += line(P.x, P.y, xr, P.y, o.axLine, o.axW); if (o.tickDir !== 'none') { if (o.minor) up(tt.sub, o.minorLen); up(tt.out, o.tickLen); }
    tt.out.forEach((v, i) => { nt += T(X(GM.light.HC / v), P.y - outLen - o.numGap - fz * .2, tt.lab[i], { ...st, anchor: 'middle' }); });
    if (o.topTitle) nt += T(P.x + P.w / 2, P.y - outLen - o.numGap - fz * .98 - o.axGap - o.axSize * .25, o.topTitle, { size: o.axSize, col: o.axCol, bold: o.axBold, it: o.axIt, anchor: 'middle' });
  }
  B.push(G('lines', ax), G('xaxis', nx), G('yaxis', ny), G('light', nt));

  /* titles */
  const at = { size: o.axSize, col: o.axCol, bold: o.axBold, it: o.axIt, anchor: 'middle' }, hT = hz ? o.yTitle : o.xTitle, vT = hz ? o.xTitle : o.yTitle;
  if (hT) B.push(G(hz ? 'yaxis' : 'xaxis', T(P.x + P.w / 2, xb + outLen + F.botText + o.axGap + o.axSize * .85, hT, at)));
  if (vT) B.push(G(hz ? 'xaxis' : 'yaxis', T(P.x - outLen - F.leftText - o.axGap - o.axSize * .25, P.y + P.h / 2, vT, { ...at, rot: 90 })));
  if (o.title) B.push(G('title', T(o.titlePos === 'start' ? P.x : o.titlePos === 'end' ? xr : P.x + P.w / 2, P.y - topH - o.titleGap - o.titleSize * .1, o.title, { size: o.titleSize, col: o.titleCol, bold: o.titleBold, it: o.titleIt, anchor: o.titlePos })));

  /* legend */
  if (o.legPos !== 'none' && entries.length) {
    const p = o.legPos, ip = 5, lx = p === 'out' ? xr + 6 : p === 'own' ? P.x + P.w * o.legX / 100 : p[1] === 'l' ? P.x + ip : p[1] === 'r' ? xr - ip - legW : P.x + (P.w - legW) / 2, ly = p === 'out' ? P.y : p === 'own' ? P.y + P.h * o.legY / 100 : p[0] === 't' ? P.y + ip : p[0] === 'b' ? xb - ip - legH : P.y + (P.h - legH) / 2;
    let q = `<rect x="${r(lx)}" y="${r(ly)}" width="${r(legW)}" height="${r(legH)}" fill="${o.legFill ? esc(o.legBg) : '#ffffff'}" fill-opacity="${o.legFill ? 1 : 0}"${o.legFrame ? ` stroke="${esc(o.legFrameCol)}" stroke-width=".5"` : ''}/>`;
    entries.forEach((e, i) => { const c = Math.floor(i / legRows), rw = i % legRows, x = lx + 4 + c * (colW + 8), y = ly + 4 + rw * (o.legSize * 1.15 + o.legGap) + o.legSize * .575;
      q += boxKey ? `<rect x="${r(x)}" y="${r(y - key / 2)}" width="${r(key)}" height="${r(key)}" fill="${esc(e.col)}" fill-opacity="${r(o.fillOp / 100)}" stroke="${esc(e.edge || e.col)}" stroke-width="${r(Math.min(o.boxLine, 1.5))}"/>` : line(x, y, x + key, y, e.col, e.w, e.dash, e.op / 100) + (e.mark !== 'none' ? mark(e.mark, x + key / 2, y, e.ms, e.col, e.op / 100) : '');
      q += T(x + key + 5, y + o.legSize * .35, e.name, { size: o.legSize, col: o.legCol }); });
    B.push(`<g data-g="legend" data-drag="1">${q}</g>`); F.leg = { x: lx, y: ly, w: legW, h: legH };
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${r(o.w)}mm" height="${r(o.h)}mm" viewBox="0 0 ${r(W)} ${r(H)}" font-family="${esc(GM.stack(o.font))}">${B.join('')}</svg>`;
  const inv = px => o.xRev ? x1 - (px - P.x) / P.w * (x1 - x0) : x0 + (px - P.x) / P.w * (x1 - x0);
  return { svg, W, H, P, X, Y, V, inv, lay, C, cur, groups, pk, x0, x1, v0, v1, fi, xt, vt, log, rev, warn, F, slot, cat, hz, vDec, xDec, legRows, top: tt, exc, topH };
};
/* the file version: no inner marks of the page */
GM.clean = (svg, clear) => { svg = svg.replace(/ data-(g|s|o|drag)="[^"]*"/g, ''); return clear ? svg.replace(/<g><rect width="[^"]*" height="[^"]*" fill="[^"]*"\/>/, '<g>') : svg; };
GM.png = (svg, W, H, dpi) => new Promise((ok, no) => {
  const w = Math.round(W / 72 * dpi), h = Math.round(H / 72 * dpi), img = new Image(), url = URL.createObjectURL(new Blob([svg.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `width="${w}" height="${h}"`)], { type: 'image/svg+xml' }));
  img.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url); c.toBlob(b => b ? GM.pngDpi(b, dpi).then(ok) : no(new Error('size')), 'image/png'); };
  img.onerror = () => { URL.revokeObjectURL(url); no(new Error('draw')); }; img.src = url;
});
}
