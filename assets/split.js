/* Split plot design: the randomized field plan, and the interaction plot of the results with its analysis of variance. */
{
const { make: { N, C, B, L, T }, r, esc, fmt, plain } = GM, MM = 72 / 25.4;
const names = t => [...new Set(String(t).split(/[,;\n]/).map(s => s.trim()).filter(Boolean))].slice(0, 30), plot = o => o.spView === 'inter';

/* ---------- the plan ---------- */
GM.splitPlan = o => {
  const A = names(o.spLA), D = names(o.spLB), rnd = GM.rng(Math.round(o.spSeed) * 7919 + 13), mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let blocks; if (o.spDesign === 'rcbd') blocks = Array.from({ length: o.spBlocks }, (_, b) => mix(A).map(a => ({ a, rep: b + 1 })));
  else { const c = {}, all = mix(Array.from({ length: o.spBlocks }, () => A).flat()).map(a => ({ a, rep: c[a] = (c[a] || 0) + 1 })); blocks = Array.from({ length: o.spBlocks }, (_, b) => all.slice(b * A.length, (b + 1) * A.length)); }
  let run = 0; blocks.forEach((b, i) => b.forEach((w, j) => { w.no = i * A.length + j + 1; w.subs = mix(D).map((s, k) => ({ s, no: o.spNo !== 'block' ? ++run : o.spDesign === 'rcbd' ? (i + 1) * 100 + j * D.length + k + 1 : w.no * 100 + k + 1 })); }));
  return { A, D, blocks, rows: blocks.flatMap((b, i) => b.flatMap(w => w.subs.map(s => [s.no, o.spDesign === 'rcbd' ? i + 1 : w.rep, w.no, w.a, s.s]))) };
};
const planHead = o => ['plot', o.spDesign === 'rcbd' ? 'block' : 'replicate', 'whole plot', o.spFA, o.spFB];

/* ---------- the table: block, whole-plot level, subplot level, value ---------- */
const parse = text => {
  const { rows, sep } = GM.table(text), out = { rows: [], A: [], D: [], R: [], head: ['Block', 'Whole plot factor', 'Subplot factor', 'Value'], note: 'No data yet.' }; if (!rows.length) return out;
  let k = 0; if (isNaN(GM.num(rows[0][3], sep)) && rows[0].length >= 4) { out.head = rows[0].slice(0, 4); k = 1; } let bad = 0;
  rows.slice(k).forEach(q => { const v = GM.num(q[3], sep); if (isNaN(v) || !q[1] || !q[2]) { bad++; return; } out.rows.push({ r: q[0], a: q[1], s: q[2], v }); }); const uniq = f => [...new Set(out.rows.map(f))]; out.R = uniq(q => q.r); out.A = uniq(q => q.a); out.D = uniq(q => q.s);
  out.note = `${out.rows.length} values: ${out.R.length} blocks, ${out.A.length} whole-plot levels, ${out.D.length} subplot levels` + (bad ? `, ${bad} rows were not complete and were left out` : '') + '.'; return out;
};
const mean = v => v.reduce((a, b) => a + b, 0) / v.length, sdev = v => { const m = mean(v); return v.length > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)) : 0; };
/* tail of the F distribution through the incomplete beta function (continued fraction) */
const lg = z => { const c = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; if (z < .5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lg(1 - z); z -= 1; let x = .99999999999980993; c.forEach((v, i) => { x += v / (z + i + 1); }); const t = z + 7.5; return .5 * Math.log(2 * Math.PI) + (z + .5) * Math.log(t) - t + Math.log(x); };
const beta = (x, a, b) => { if (x <= 0) return 0; if (x >= 1) return 1; if (x > (a + 1) / (a + b + 2)) return 1 - beta(1 - x, b, a); const front = Math.exp(lg(a + b) - lg(a) - lg(b) + a * Math.log(x) + b * Math.log(1 - x)), tiny = 1e-300; let c = 1, d = 1 - (a + b) * x / (a + 1); d = 1 / (Math.abs(d) < tiny ? tiny : d); let h = d;
  for (let m = 1; m < 400; m++) { const m2 = 2 * m; for (const q of [m * (b - m) * x / ((a + m2 - 1) * (a + m2)), -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1))]) { d = 1 + q * d; d = 1 / (Math.abs(d) < tiny ? tiny : d); c = 1 + q / c; if (Math.abs(c) < tiny) c = tiny; h *= d * c; } if (Math.abs(d * c - 1) < 1e-15) break; } return front * h / a; };
GM.fTail = (F, d1, d2) => F <= 0 ? 1 : beta(d2 / (d2 + d1 * F), d2 / 2, d1 / 2);
/* the analysis of variance: two error terms */
GM.splitAnova = (q, design) => {
  const a = q.A.length, b = q.D.length, n = q.R.length; if (a < 2 || b < 2 || n < 2) return { why: 'The analysis needs at least two blocks, two whole-plot levels and two subplot levels.' };
  const cell = new Map(); q.rows.forEach(w => { const k = JSON.stringify([w.r, w.a, w.s]); cell.set(k, [...(cell.get(k) || []), w.v]); }); let miss = 0, more = 0; q.R.forEach(w => q.A.forEach(x => q.D.forEach(y => { const c = cell.get(JSON.stringify([w, x, y])); if (!c) miss++; else if (c.length > 1) more++; })));
  if (miss || more) return { why: `The analysis needs exactly one value for each block and treatment: ${miss} missing, ${more} given more than once. The plot shows the means of what is there.` };
  const v = (i, j, k) => cell.get(JSON.stringify([q.R[i], q.A[j], q.D[k]]))[0], I = [...Array(n).keys()], J = [...Array(a).keys()], K = [...Array(b).keys()], G = mean(q.rows.map(w => w.v)), sq = l => l.reduce((s, x) => s + (x - G) ** 2, 0);
  const SA = n * b * sq(J.map(j => mean(I.flatMap(i => K.map(k => v(i, j, k)))))), SB = n * a * sq(K.map(k => mean(I.flatMap(i => J.map(j => v(i, j, k)))))), SR = a * b * sq(I.map(i => mean(J.flatMap(j => K.map(k => v(i, j, k)))))), SW = b * sq(I.flatMap(i => J.map(j => mean(K.map(k => v(i, j, k)))))), SC = n * sq(J.flatMap(j => K.map(k => mean(I.map(i => v(i, j, k)))))), ST = sq(q.rows.map(w => w.v));
  const crd = design === 'crd', Ea = SW - SA - (crd ? 0 : SR), da = crd ? a * (n - 1) : (a - 1) * (n - 1), SAB = SC - SA - SB, Eb = ST - SW - SB - SAB, db = a * (n - 1) * (b - 1), Ma = Ea / da, Mb = Eb / db;
  const line = (s, ss, df, ms) => ({ s, ss, df, ms: ss / df, ...(ms ? { F: ss / df / ms, p: GM.fTail(ss / df / ms, df, ms === Ma ? da : db) } : {}) });
  return { G, Ma, Mb, a, b, n, rows: [...(crd ? [] : [line('Blocks', SR, n - 1)]), line(q.head[1], SA, a - 1, Ma), line('Error a (whole plots)', Ea, da), line(q.head[2], SB, b - 1, Mb), line(`${q.head[1]} × ${q.head[2]}`, SAB, (a - 1) * (b - 1), Mb), line('Error b (subplots)', Eb, db), { s: 'Total', ss: ST, df: a * b * n - 1 }],
    cv: [Math.sqrt(Ma) / G * 100, Math.sqrt(Mb) / G * 100], sed: [Math.sqrt(2 * Ma / (n * b)), Math.sqrt(2 * Mb / (n * a)), Math.sqrt(2 * Mb / n), Math.sqrt(2 * ((b - 1) * Mb + Ma) / (n * b))] };
};
const sample = () => {
  const rnd = GM.rng(17), z = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()), A = { Low: 0, Medium: 1.25, High: 1.8 }, D = { Arta: 0, Bela: .15, Cora: .55, Dena: .75 }, X = { 'Low|Bela': .75, 'Low|Dena': -.85, 'High|Dena': .45, 'High|Bela': -.35 }, R = [.2, -.15, .05, -.1], out = ['Block\tIrrigation\tVariety\tYield (t/ha)'];
  R.forEach((b, i) => Object.entries(A).forEach(([a, x]) => { const w = z() * .16; Object.entries(D).forEach(([d, y]) => out.push(`${i + 1}\t${a}\t${d}\t${(4.1 + b + x + y + (X[`${a}|${d}`] || 0) + w + z() * .17).toFixed(2)}`)); })); return out.join('\n');
};

/* ---------- the field plan as a figure of its own ---------- */
const spot = (S, no) => { const s = S.series[no]; return s && { fill: s.on ? GM.mix(s.col, '#ffffff', S.o.spOp / 100) : '#ffffff', on: s.on }; };
const draw = S => {
  const o = S.o, { txt, G } = GM.el, P = GM.splitPlan(o), wid = (t, z, b) => GM.width(t, z, o.font, b), cw = o.spW * MM, ch = o.spH * MM, gs = o.spG1 * MM, gw = o.spG2 * MM, gb = o.spG3 * MM, down = o.spDir === 'down', nb = P.D.length, na = P.A.length, pad = o.spBox ? 3 : 0, D = { cells: [], wholes: [], heads: [], keys: [] };
  if (!na || !nb) return { ...GM.sheet(S, 200, 60, ''), empty: true };
  const iw = down ? cw : nb * cw + (nb - 1) * gs, ih = down ? nb * ch + (nb - 1) * gs : ch, hw = o.spWName ? o.spWSize * 1.45 : 0, ww = iw + 2 * pad, wh = hw + ih + 2 * pad, hb = o.spDesign === 'rcbd' && o.spBName ? o.spBSize * 1.6 : 0, bw = down ? na * ww + (na - 1) * gw : ww, bh = hb + (down ? wh : na * wh + (na - 1) * gw), cols = Math.min(o.spCols, P.blocks.length);
  let q = ''; const no = l => o.colBy === 'whole' ? P.A.indexOf(l.a) : P.D.indexOf(l.s);
  P.blocks.forEach((b, i) => {
    const X = (i % cols) * (bw + gb), Y = Math.floor(i / cols) * (bh + (hb ? gb : gw)); if (hb) { const t = `${o.spBName} ${i + 1}`; D.heads.push({ x: X, y: Y + o.spBSize * .85, t, z: o.spBSize, b: true, col: o.spTextCol, a: 'start' }); q += G('spText', txt(S, X, Y + o.spBSize * .85, t, { size: o.spBSize, col: o.spTextCol, bold: true })); }
    b.forEach((w, j) => {
      const x = X + (down ? j * (ww + gw) : 0), y = Y + hb + (down ? 0 : j * (wh + gw)), bx = [x, y + hw, ww, ih + 2 * pad]; D.wholes.push(bx);
      if (hw) { const z = Math.min(o.spWSize, o.spWSize * ww / (wid(w.a, o.spWSize, o.spWBold) || 1)); D.heads.push({ x: x + ww / 2, y: y + o.spWSize * .92, t: w.a, z, b: o.spWBold, col: o.spTextCol, a: 'middle' }); q += G('spText', txt(S, x + ww / 2, y + o.spWSize * .92, w.a, { size: z, col: o.spTextCol, bold: o.spWBold, anchor: 'middle' })); }
      if (o.spBox) q += G('spLook', `<rect x="${r(bx[0])}" y="${r(bx[1])}" width="${r(bx[2])}" height="${r(bx[3])}" rx="${r(o.spRad ? o.spRad + 2 : 0)}" fill="none" stroke="${esc(o.spBoxCol)}" stroke-width="${r(o.spBoxW)}"/>`);
      w.subs.forEach((s, k) => {
        const cx = x + pad + (down ? 0 : k * (cw + gs)), cy = y + hw + pad + (down ? k * (ch + gs) : 0), n = no({ a: w.a, s: s.s }), f = spot(S, n), nz = o.spNo === 'no' ? 0 : o.spNSize, nm = S.series[o.colBy === 'whole' ? -1 : n]?.name || s.s, room = cw - 4 - (nz ? 2 * (wid(String(s.no), nz) + 2) : 0), z = Math.min(o.spSize, o.spSize * Math.max(room, 6) / (wid(nm, o.spSize) || 1));
        const c = { x: cx, y: cy, n, no: s.no, a: w.a, s: s.s, t: o.spSub ? nm : '', z, fill: f.fill, on: f.on, rep: o.spDesign === 'rcbd' ? i + 1 : w.rep }; D.cells.push(c);
        q += `<g data-g="series" data-s="${n}"><rect x="${r(cx)}" y="${r(cy)}" width="${r(cw)}" height="${r(ch)}" rx="${r(Math.min(o.spRad, ch / 2, cw / 2))}" fill="${c.fill}"${o.spLine > 0 ? ` stroke="${esc(o.spLineCol)}" stroke-width="${r(o.spLine)}"` : ''}/>${c.t && f.on ? txt(S, cx + cw / 2, cy + ch / 2 + z * .35, c.t, { size: z, col: o.spTextCol, anchor: 'middle' }) : ''}${nz ? txt(S, cx + 2.5, cy + nz * .95 + 1, String(s.no), { size: nz, col: o.spNCol }) : ''}</g>`;
      });
    });
  });
  const rows = Math.ceil(P.blocks.length / cols), w = cols * bw + (cols - 1) * gb; let h = rows * bh + (rows - 1) * (hb ? gb : gw);
  if (o.spKey) { const z = o.spKSize, y = h + z * 1.7; let x = 0, k = ''; const put = (t, b) => { D.keys.push({ x, y, t, b }); k += txt(S, x, y, t, { size: z, col: o.spTextCol, bold: b }); x += wid(t, z, b); }; put((o.colBy === 'whole' ? o.spFA : o.spFB) + ':', true); x += z * .8;
    S.series.forEach((s, i) => { D.keys.push({ x, y: y - z * .78, box: z * .9, i }); k += `<rect data-s="${i}" x="${r(x)}" y="${r(y - z * .78)}" width="${r(z * .9)}" height="${r(z * .9)}" rx="1.5" fill="${spot(S, i).fill}" stroke="${esc(o.spLineCol)}" stroke-width=".5"/>`; x += z * 1.25; put(s.name); x += z * 1.1; }); q += G('spText', k); h = y + z * .3; D.kw = x; }
  return GM.sheet(S, Math.max(w, D.kw || 0), h, q, { plan: P, L: D, cw, ch, hit: p => D.cells.find(c => p.x >= c.x && p.x <= c.x + cw && p.y >= c.y && p.y <= c.y + ch) });
};

/* ---------- the interaction plot, inside the axes ---------- */
const table = S => { const d = GM.data.info, byA = S.o.colBy === 'whole', X = byA ? d.D : d.A; return { d, X, get: (line, x) => d.rows.filter(q => (byA ? q.a : q.s) === line && (byA ? q.s : q.a) === x).map(q => q.v) }; };
const layers = S => {
  const o = S.o, { d, X, get } = table(S), F = {}, m = S.series.length, step = m > 1 ? o.spDodge / 100 / (m - 1) : 0, err = v => o.spErr === 'none' ? 0 : o.spErr === 'sd' ? sdev(v) : sdev(v) / Math.sqrt(v.length);
  const lines = S.series.map((s, j) => ({ s, j, p: X.map((x, i) => { const v = get(s.src, x); return v.length ? { x: i + (j - (m - 1) / 2) * step, i, v, m: mean(v), e: err(v) } : null; }).filter(Boolean) })).filter(l => l.s.on && l.p.length);
  const all = lines.flatMap(l => l.p.flatMap(p => [p.m - p.e, p.m + p.e, ...(o.spRaw ? p.v : [])])), lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo || Math.abs(hi) || 1) * .06, end = o.spEnd ? Math.max(0, ...lines.map(l => GM.width(l.s.name, o.spEndSize, o.font, true))) + 10 : 0, span = X.length - .3, W = o.w * MM * .84;
  F.lines = lines;
  return { ext: [-.35, X.length - .65 + (end ? Math.max(span * end / Math.max(W - end, 40) - .3, 0) : 0), lo - pad, hi + pad], empty: !lines.length, F, xt: { out: X.map((_, i) => i), sub: [], lab: X },
    over: () => '', top: C => lines.map(l => { const { s, j } = l, pt = l.p.map(p => [C.X(p.x), C.Y(p.m)]), op = s.op / 100; let q = '';
      if (o.spRaw) l.p.forEach(p => p.v.forEach((v, k) => { q += C.mark('circle', C.X(p.x) + ((k * .618) % 1 - .5) * 7, C.Y(v), o.spRawSize, s.col, o.spRawOp / 100); }));
      if (s.w > 0) q += `<path d="M${pt.map(p => p.map(v => r(v, 2)).join(' ')).join('L')}" fill="none" stroke="${esc(s.col)}" stroke-width="${r(s.w)}" stroke-linejoin="round"${C.dash(s.dash, s.w)}${op < 1 ? ` stroke-opacity="${r(op)}"` : ''}/>`;
      l.p.forEach(p => { if (p.e > 0) { const x = C.X(p.x), a = C.Y(p.m - p.e), b = C.Y(p.m + p.e), c = o.spCap / 2; q += C.line(x, a, x, b, s.col, o.spErrW, 'solid', op) + (c ? C.line(x - c, a, x + c, a, s.col, o.spErrW, 'solid', op) + C.line(x - c, b, x + c, b, s.col, o.spErrW, 'solid', op) : ''); } });
      pt.forEach(p => { q += C.mark(s.mark, p[0], p[1], s.ms, s.col, op); }); return `<g data-g="series" data-s="${j}">${q}</g>`; }).join('') + (() => {
        if (!o.spEnd) return ''; const z = o.spEndSize, t = lines.map(l => { const p = l.p[l.p.length - 1]; return { l, p, x: C.X(p.x) + l.s.ms / 2 + 4, y0: C.Y(p.m), y: C.Y(p.m) }; }).sort((a, b) => a.y - b.y); for (let k = 0; k < 80; k++) for (let i = 1; i < t.length; i++) { const g = z * 1.1 - (t[i].y - t[i - 1].y); if (g > .01) { t[i].y += g / 2; t[i - 1].y -= g / 2; } }
        const x = Math.max(...t.map(a => a.x)); F.ends = t.map(a => ({ j: a.l.j, x, y: a.y + z * .35 })); return `<g data-g="spMeans">${t.map(a => C.T(x, a.y + z * .35, a.l.s.name, { size: z, col: a.l.s.col, bold: true })).join('')}</g>`; })() };
};

/* ---------- settings ---------- */
const isL = S => !plot(S.o), errs = S => S.o.spErr !== 'none', key = S => S.o.spKey, wn = S => S.o.spWName;
GM.GROUPS.push(
  { id: 'spKind', t: 'What to draw', for: 'split', items: [L('spView', 'Draw', 'layout', { layout: 'The field plan', inter: 'The interaction plot' }), L('colBy', 'Colours show', 'sub', { sub: 'The subplot factor', whole: 'The whole-plot factor' }), L('spDesign', 'Whole plots are arranged', 'rcbd', { rcbd: 'In complete blocks', crd: 'Fully at random' })] },
  { id: 'spPlan', t: 'Factors, levels and blocks', for: 'split', items: [T('spFA', 'Whole-plot factor', 'Irrigation'), T('spLA', 'Its levels', 'Low, Medium, High'), T('spFB', 'Subplot factor', 'Variety'), T('spLB', 'Its levels', 'Arta, Bela, Cora, Dena'), N('spBlocks', 'Number of blocks', 4, 1, 12, 1, ''), N('spSeed', 'Random order number', 12, 1, 9999, 1, '')], custom: 'spPlan' },
  { id: 'spLook', t: 'Plots, gaps and outlines', for: 'split', items: [N('spW', 'Plot width', 22, 4, 80, .5, 'mm'), N('spH', 'Plot height', 9, 3, 60, .5, 'mm'), L('spDir', 'Subplots run', 'down', { down: 'One below the other', right: 'Side by side' }), N('spCols', 'Blocks side by side', 2, 1, 12, 1, ''), N('spG1', 'Gap between subplots', .6, 0, 10, .1, 'mm'), N('spG2', 'Gap between whole plots', 2.5, 0, 30, .5, 'mm'), N('spG3', 'Gap between blocks', 7, 0, 60, .5, 'mm'),
    N('spOp', 'Colour strength', 32, 0, 100, 1, '%'), N('spRad', 'Round corners', 2, 0, 20, .5, 'pt'), N('spLine', 'Plot outline', .5, 0, 5, .1, 'pt'), C('spLineCol', 'Outline colour', '#6b7280', S => S.o.spLine > 0 || key(S)), B('spBox', 'Outline round each whole plot', true), N('spBoxW', 'Its width', 1.2, .2, 6, .1, 'pt', S => S.o.spBox), C('spBoxCol', 'Its colour', '#1d2433', S => S.o.spBox)] },
  { id: 'spText', t: 'Names, numbers and key', for: 'split', items: [B('spSub', 'Write the subplot level', true), N('spSize', 'Text size', 8.5, 4, 32, .5, 'pt', S => S.o.spSub), C('spTextCol', 'Text colour', '#1d2433'), L('spNo', 'Plot numbers', 'block', { no: 'None', run: '1, 2, 3 …', block: '101, 102 … 201, 202 …' }), N('spNSize', 'Number size', 5.5, 3, 24, .5, 'pt', S => S.o.spNo !== 'no'), C('spNCol', 'Number colour', '#4b5263', S => S.o.spNo !== 'no'),
    B('spWName', 'Name above each whole plot', true), N('spWSize', 'Its size', 9, 4, 32, .5, 'pt', wn), B('spWBold', 'Bold', true, wn), T('spBName', 'Word for a block', 'Block', S => S.o.spDesign === 'rcbd'), N('spBSize', 'Size of the block name', 10.5, 4, 36, .5, 'pt', S => S.o.spDesign === 'rcbd' && !!S.o.spBName), B('spKey', 'Colour key under the plan', true), N('spKSize', 'Key size', 8.5, 4, 32, .5, 'pt', key)] },
  { id: 'spMeans', t: 'Means, error bars and names', for: 'split', items: [L('spErr', 'Error bars', 'se', { none: 'None', se: 'Standard error of the mean', sd: 'Standard deviation' }), N('spErrW', 'Bar width', 1, .1, 6, .1, 'pt', errs), N('spCap', 'Cap width', 5, 0, 30, .5, 'pt', errs), N('spDodge', 'Sideways spread of the lines', 8, 0, 80, 1, '%'), B('spRaw', 'Show every value', false), N('spRawSize', 'Size of the values', 2.6, .5, 12, .1, 'pt', S => S.o.spRaw), N('spRawOp', 'Strength of the values', 45, 5, 100, 1, '%', S => S.o.spRaw), B('spEnd', 'Names at the ends of the lines', true), N('spEndSize', 'Name size', 8.5, 4, 32, .5, 'pt', S => S.o.spEnd)] });

const VAR = { layout: { o: { spView: 'layout', fit: 'own', pad: 8 } }, inter: { o: { spView: 'inter', xTitle: 'Irrigation', yTitle: 'Yield (t/ha)', legPos: 'none', w: 120, h: 85, minor: 1, pad: 5, xStep: null, yMin: null, yMax: null } } };
const p3 = p => p < .001 ? 'below 0.001' : fmt(p, 3), tx = S => S.o.colBy === 'whole' ? GM.data.info.head[2] : GM.data.info.head[1];
GM.KIND.split = {
  nums: () => [3],
  open: ['spKind', 'spPlan', 'size', 'series'], numX: () => false, whole: S => !plot(S.o), variant: S => S.o.spView, draw, layers, noSame: false, scale: ['spEndSize', 'spErrW', 'spCap', 'spRawSize'], layouts: { long: 'Four columns: block, whole-plot level, subplot level, value' }, stay: ['spView', 'colBy', 'spDesign', 'spFA', 'spLA', 'spFB', 'spLB', 'spBlocks', 'spSeed'],
  groups: S => plot(S.o) ? ['spKind', 'size', 'title', 'series', 'spMeans', 'xaxis', 'yaxis', 'axtext', 'lines', 'grid', 'legend', 'marks'] : ['spKind', 'spPlan', 'size', 'title', 'series', 'spLook', 'spText'], hide: () => [],
  titles: S => ({ series: plot(S.o) ? 'Lines: colour, width, symbols' : 'Colours and names' }), hint: S => plot(S.o) ? '' : 'Click any part to change it.', about: () => 'Made-up field trial: three irrigation levels on the whole plots, four varieties on the subplots, four blocks.', textHint: () => 'Four columns: block, whole-plot level, subplot level, value. Paste from Excel, or drop a file here.',
  serItems: S => { const u = GM.ui; return [u.str('name', 'Name'), u.col('col', 'Colour'), ...(plot(S.o) ? [u.num('w', 'Line width', 0, 10, .1, 'pt'), u.sel('dash', 'Line style', GM.DASHES), u.num('op', 'Strength', 5, 100, 1, '%'), u.sel('mark', 'Symbol', GM.MARKS), u.num('ms', 'Symbol size', 1, 20, .5, 'pt')] : [])]; },
  load: S => { const o = S.o, d = parse(S.text), byA = o.colBy === 'whole', n = plot(o) ? (byA ? d.A : d.D) : names(byA ? o.spLA : o.spLB); GM.setSeries(S, n, i => ({ w: 1.6, ms: 5.5, mark: ['circle', 'square', 'tri', 'diamond', 'plus', 'cross'][i % 6] })); GM.data = Object.assign(n.map(name => ({ name, x: [], y: [] })), { info: d }); S.note = plot(o) || d.rows.length ? d.note : 'No data yet.'; S.u = tx(S); return { series: GM.data, note: S.note }; },
  /* the viewer's own trial also sets the names and levels of the plan */
  own: S => { const d = parse(S.text), o = S.o; if (!d.rows.length) return; Object.assign(o, { spFA: d.head[1], spFB: d.head[2], spLA: d.A.join(', '), spLB: d.D.join(', '), spBlocks: Math.min(d.R.length, 12), yTitle: d.head[3], xTitle: o.colBy === 'whole' ? d.head[2] : d.head[1] }); },
  changed: (S, k) => { const o = S.o; if (k === 'spView') { const d = GM.data.info; Object.assign(o, VAR[o.spView].o, o.spView === 'inter' ? { xTitle: tx(S), yTitle: d.head[3] } : {}); return true; } if (k === 'colBy') { S.series = []; if (o.xTitle === S.u) o.xTitle = tx(S); return true; } return ['spLA', 'spLB', 'spFA', 'spFB'].includes(k); },
  safe: () => {},
  dataTab: S => { if (plot(S.o)) return { html: '<div class="btns"><button data-act="view">Show the field plan</button></div>' }; const P = GM.splitPlan(S.o);
    return { whole: true, html: `<p>The page draws lots for you: first the whole plots in each block, then the subplots inside each whole plot. The names and levels are under "Factors, levels and blocks". Print the table below as a field book, or fill in the results and paste them into the interaction plot.</p><div class="btns"><button data-act="seed" class="main">New random order</button><button data-act="save">Download the plan (CSV)</button><button data-act="copy">Copy the plan for Excel</button><button data-act="view">Show the interaction plot</button></div>${GM.ui.tbl(planHead(S.o).map(h => esc(h)), P.rows.map(q => q.map(c => esc(c))))}` }; },
  custom: { spPlan: () => '<div class="btns"><button data-act="seed">New random order</button></div>' },
  act: (S, a) => {
    if (a === 'seed') { S.o.spSeed = 1 + Math.floor(Math.random() * 9999); return 'paint'; } if (a === 'view') { S.o.spView = plot(S.o) ? 'layout' : 'inter'; GM.KIND.split.changed(S, 'spView'); return 'load'; }
    const rows = [planHead(S.o), ...GM.splitPlan(S.o).rows]; if (a === 'save') GM.save(new Blob(['\ufeff' + GM.csv(rows)], { type: 'text/csv' }), GM.fileName(S) + ' - plan.csv'); if (a === 'copy') navigator.clipboard?.writeText(rows.map(q => q.join('\t')).join('\n')).catch(() => {}); return '';
  },
  check: (S, D) => plot(S.o) ? { anova: GM.splitAnova(GM.data.info, S.o.spDesign), rows: GM.data.info.rows, means: D.lay.F.lines.map(l => ({ n: l.s.src, m: l.p.map(p => [p.i, p.m, p.e]) })) } : { plan: D.plan.rows, cells: D.L.cells, cw: D.cw, ch: D.ch, A: D.plan.A, D: D.plan.D },
  tip: (S, D, p) => {
    if (!plot(S.o)) { const c = D.hit({ x: (p.x - D.x) / D.k, y: (p.y - D.y) / D.k }); return c ? `<b>${S.o.spNo === 'no' ? '' : 'Plot ' + c.no}</b><span>${esc(S.o.spFA)}: ${esc(c.a)}</span><span>${esc(S.o.spFB)}: ${esc(c.s)}</span>` : ''; }
    const i = Math.round(D.inv(p.x)), X = D.xt.lab; if (!X[i]) return ''; return `<b>${esc(X[i])}</b>` + D.lay.F.lines.map(l => { const q = l.p.find(q => q.i === i); return q ? `<span>${GM.ui.nm(l.j)} ${fmt(q.m, 2)}</span>` : ''; }).join('');
  },
  read: (S, D) => {
    const o = S.o, { tbl, rt } = GM.ui, e = esc;
    if (!plot(o)) {
      const P = D.plan, a = P.A.length, b = P.D.length, n = P.blocks.length, crd = o.spDesign === 'crd', bad = a < 2 || b < 2 || n < 2;
      return `<p>A split plot has two sizes of plot. The large whole plots carry the factor that is hard to change on a small area, here <b>${e(o.spFA)}</b>. The subplots inside them carry the other factor, here <b>${e(o.spFB)}</b>.</p><p>This plan has ${n} ${crd ? 'replicates' : 'blocks'} × ${a} whole plots × ${b} subplots = <b>${n * a * b} plots</b>. Lots were drawn twice: once for the whole plots${crd ? '' : ' in each block'}, and again for the subplots in every whole plot.</p>` +
        (bad ? '<p>The analysis needs at least two blocks and two levels of each factor.</p>' : '<p>That is why the analysis has two error terms. These are its degrees of freedom:</p>' + tbl(['Source', 'Degrees of freedom', 'Tested against'], [...(crd ? [] : [['Blocks', n - 1, '']]), [e(o.spFA), a - 1, 'Error a'], ['Error a (whole plots)', crd ? a * (n - 1) : (a - 1) * (n - 1), ''], [e(o.spFB), b - 1, 'Error b'], [`${e(o.spFA)} × ${e(o.spFB)}`, (a - 1) * (b - 1), 'Error b'], ['Error b (subplots)', a * (n - 1) * (b - 1), ''], ['Total', n * a * b - 1, '']]) + `<p>Error b has more degrees of freedom than error a, so the trial compares ${e(o.spFB)} levels more precisely than ${e(o.spFA)} levels. Put the factor you care about most on the subplots.</p>`);
    }
    const d = GM.data.info, v = GM.splitAnova(d, o.spDesign), { X, get } = table(S); let h = `<p>Each point is a mean. Lines that run side by side mean that the effect of ${e(d.head[1])} is the same for every ${e(d.head[2])}. Lines that come together, drift apart or cross point to an interaction.</p>`;
    h += tbl([`Mean ${rt(d.head[3])}`, ...X.map(e)], S.series.map((s, i) => [GM.ui.nm(i), ...X.map(x => { const w = get(s.src, x); return w.length ? fmt(mean(w), 2) : '–'; })])); if (v.why) return h + `<p>${e(v.why)}</p>`;
    const [A, B2, AB] = [d.head[1], d.head[2], `${d.head[1]} × ${d.head[2]}`].map(n => v.rows.find(q => q.s === n)), sig = q => q.p < .05;
    h += '<p>Analysis of variance with the two error terms of a split plot:</p>' + tbl(['Source', 'Degrees of freedom', 'Sum of squares', 'Mean square', 'F', 'p'], v.rows.map(q => [e(q.s), q.df, fmt(q.ss, 3), q.ms ? fmt(q.ms, 4) : '', q.F ? fmt(q.F, 2) : '', q.F ? p3(q.p) : '']));
    h += sig(AB) ? `<p>The interaction is significant at 5 % (p ${p3(AB.p)}). So do not read the two factors alone: compare the ${e(d.head[2])} levels inside each level of ${e(d.head[1])}.</p>` : `<p>The interaction is not significant at 5 % (p ${p3(AB.p)}), so the two factors can be read one by one: ${e(d.head[1])} ${sig(A) ? 'has' : 'does not have'} a significant effect (p ${p3(A.p)}), and ${e(d.head[2])} ${sig(B2) ? 'has' : 'does not have'} one (p ${p3(B2.p)}).</p>`;
    return h + '<p>Standard error of a difference between two means:</p>' + tbl(['Comparison', 'Standard error of the difference'], [[`Two ${e(d.head[1])} levels`, fmt(v.sed[0], 3)], [`Two ${e(d.head[2])} levels`, fmt(v.sed[1], 3)], [`Two ${e(d.head[2])} levels inside one ${e(d.head[1])} level`, fmt(v.sed[2], 3)], [`Two ${e(d.head[1])} levels at one ${e(d.head[2])} level`, fmt(v.sed[3], 3)]]) + `<p>Variation left: ${fmt(v.cv[0], 1)} % of the mean between whole plots, ${fmt(v.cv[1], 1)} % between subplots.</p>`;
  },
};
GM.TOOLS['split-plot'] = { name: 'Split plot design', kind: 'split', blurb: 'The randomized field plan and the interaction plot of a two-factor trial.', about: '', o: {}, variants: VAR, start: S => { S.text = sample(); S.layout = 'long'; } };
}
