/* Light: wavelength and photon energy, the colours of light, and how to read a PL spectrum. For the PL and the UV-Vis page. */
{
const HC = 1239.84;                                                                        /* photon energy in eV = 1239.84 / wavelength in nm */
const NM = { nm: x => x, um: x => 1000 * x, ev: x => HC / x, cm: x => 1e7 / x };           /* what the first column holds, as nm */
const TITLE = { nm: 'Wavelength (nm)', ev: 'Photon energy (eV)' };
/* colours of light on white paper; grey: the eye does not see it */
const TAB = [[370, '#9a9a9a'], [390, '#7d6aa8'], [410, '#6a1fc4'], [430, '#4a18e8'], [450, '#1f35ff'], [470, '#0078ff'], [490, '#00bfe0'], [510, '#00cc66'], [530, '#2fcf10'], [550, '#8bd600'], [570, '#d6d600'], [590, '#ffb000'], [610, '#ff7a00'], [630, '#ff4000'], [660, '#ee1200'], [700, '#c40000'], [740, '#9a4a4a'], [770, '#9a9a9a']];
const NAMES = [[400, 'ultraviolet'], [450, 'violet'], [485, 'blue'], [500, 'blue-green'], [565, 'green'], [590, 'yellow'], [625, 'orange'], [750, 'red'], [Infinity, 'infrared']];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const colour = nm => { let k = TAB.findIndex(t => t[0] >= nm); if (k < 0) k = TAB.length - 1; if (k < 1) return TAB[k][1]; const [a, p] = TAB[k - 1], [b, q] = TAB[k], t = Math.min((nm - a) / (b - a), 1), P = rgb(p), Q = rgb(q); return '#' + P.map((v, i) => Math.round(v + (Q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const isEv = S => S.o.xKind === 'ev', nm = (S, x) => isEv(S) ? HC / x : x;

/* the data in the unit of the axis; for emission the heights follow, so that the area under a band stays the same light */
const conv = (S, d) => {
  const { xIn: a, xKind: b } = S.o, dens = S.tool === 'pl' && S.o.jac; if (a === b) return d;
  const p = []; d.x.forEach((x, i) => { if (!(x > 0)) return; const l = NM[a](x); let y = d.y[i]; if (dens) y *= (a === 'ev' ? x * x / HC : a === 'cm' ? x * x / 1e7 : 1) * (b === 'ev' ? l * l / HC : 1); p.push([b === 'ev' ? HC / l : l, y]); });
  p.sort((m, n) => m[0] - n[0]); return { name: d.name, x: p.map(v => v[0]), y: p.map(v => v[1]), raw: { x: d.x, y: d.y } };
};
const load = (S, r) => {
  const top = Math.max(...r.series.map(d => d.x[d.x.length - 1])); r.series = r.series.map(d => conv(S, d)).filter(d => d.x.length > 1);
  if (r.series.length && S.o.xIn === 'nm' && top < 30) r.note += ' The first column does not look like nanometers. Set its unit under \u201cLight\u201d.';
};
/* the axis changed its unit: titles, limits, marks and the own peak list go with it */
const changed = (S, k) => {
  if (k === 'xKind') {
    const o = S.o, b = o.xKind, a = b === 'ev' ? 'nm' : 'ev', w = v => GM.isNum(v) && v > 0 ? +(HC / v).toPrecision(6) : null;
    if (o.xTitle === TITLE[a]) o.xTitle = TITLE[b]; if (o.topTitle === TITLE[b]) o.topTitle = TITLE[a];
    if (o.peakUnit.trim() === (a === 'nm' ? 'nm' : 'eV')) o.peakUnit = b === 'nm' ? ' nm' : ' eV';
    if (b === 'ev' && o.peakDec === 0) o.peakDec = 2; else if (b === 'nm' && o.peakDec === 2) o.peakDec = 0;
    [o.xMin, o.xMax] = [w(o.xMax), w(o.xMin)]; o.xStep = o.xDec = o.topStep = o.topDec = null;
    S.marks.forEach(m => { if (m.axis !== 'y' && m.type !== 'note') { m.a = w(m.a); if (m.type === 'area') m.b = w(m.b); } });
    if (S.peaks) S.peaks = S.peaks.map(p => ({ s: p.s, x: w(p.x) ?? p.x, text: p.text, on: p.on }));
  }
  return ['xKind', 'xIn', 'jac'].includes(k);
};

/* the second axis: round numbers in the other unit, as many as fit side by side */
const topTicks = (S, x0, x1, w, wid) => {
  const o = S.o, fz = o.numSize, a = HC / x1, b = HC / Math.max(x0, x1 * .02), at = v => (HC / v - x0) / (x1 - x0) * w; if (!(x1 > 0)) return { out: [], sub: [], lab: [], pos: [] };
  let best = null; for (let n = 10; n > 0 && !best; n--) {
    const st = o.topStep > 0 ? o.topStep : GM.step(b - a, n), t = GM.ticks(a, b, st, o.minor), dec = o.topDec ?? GM.decimals(st), out = t.out.filter(v => v > 0); t.sub = t.sub.filter(v => v > 0);
    const lab = out.map(v => GM.fmt(v, dec)), c = out.map(at), half = lab.map(l => wid(l, fz, o.numBold) / 2), free = c.every((p, i) => !i || Math.abs(p - c[i - 1]) >= half[i] + half[i - 1] + fz * .6);
    if (free || o.topStep > 0 || n === 1) best = { ...t, out, lab, half, pos: c };
  }
  return best;
};

/* page: the colours as one gradient along the axis */
const stops = D => { const list = [D.x0, D.x1]; for (let l = 360; l <= 780; l += 5) { const x = D.ev ? HC / l : l; if (x > D.x0 && x < D.x1) list.push(x); }
  return list.sort((a, b) => a - b).map(x => [(x - D.x0) / (D.x1 - D.x0), colour(D.ev ? HC / Math.max(x, 1e-9) : x)]); };
const gradient = (id, P, S, x0, x1) => { let s = stops({ x0, x1, ev: isEv(S) }); if (S.o.xRev) s = s.map(([p, c]) => [1 - p, c]).reverse(); return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${GM.r(P.x)}" y1="0" x2="${GM.r(P.x + P.w)}" y2="0">${s.map(([p, c]) => `<stop offset="${GM.r(p, 4)}" stop-color="${c}"/>`).join('')}</linearGradient>`; };

/* where the excitation is written: anchor, place in the axes (0 to 1) and shift in points */
const EXC = { tl: ['start', 0, 1], tc: ['middle', .5, 1], tr: ['end', 1, 1], ml: ['start', 0, .5], mr: ['end', 1, .5], bl: ['start', 0, 0], br: ['end', 1, 0] };
const excited = S => {
  const o = S.o; if (S.tool !== 'pl' || o.exc == null || o.excPos === 'none') return null; const [a, fx, fy] = EXC[o.excPos], z = o.excSize, strip = o.light === 'strip' ? o.lightH : 0;
  return { t: `\u03bb_{ex} = ${GM.fmt(o.exc, Number.isInteger(o.exc) ? 0 : 1)} nm`, a, fx, fy, dx: a === 'start' ? 6 : a === 'end' ? -6 : 0, dy: fy === 1 ? -5 - z * .8 : fy ? -z * .35 : 6 + z * .2 + strip };
};

/* how to read a PL spectrum */
const read = (S, D, list) => {
  const { tbl, rt, nm: name } = GM.ui, f = GM.fmt, o = S.o, curves = D.cur, wl = p => nm(S, p.x), scaled = o.norm !== 'none', first = curves[0];
  const wide = p => { if (!p.fwhm) return null; const a = p.x - p.fwhm / 2, b = p.x + p.fwhm / 2; return a > 0 ? isEv(S) ? [HC / a - HC / b, p.fwhm * 1000] : [p.fwhm, (HC / a - HC / b) * 1000] : null; };
  const top = Math.max(...list.map(p => p.y)), hue = l => NAMES.find(n => l < n[0])[1];
  let h = '<p>The sample was excited with light of higher energy and gives part of it back. The position of a peak is the energy of that light. In a semiconductor the strongest peak often lies near the band gap, and a broad peak at lower energy often comes from defects.</p>' +
    tbl(['Curve', 'Peak', 'Position (nm)', 'Photon energy (eV)', 'Colour of the light', 'Width at half height (nm)', 'The same in meV', 'Height (%)'], list.map(p => { const w = wide(p), l = wl(p); return [name(p.s), rt(p.text) || '\u2013', f(l, 0), f(HC / l, 2), `<i class="dot" style="background:${colour(l)}"></i>${hue(l)}`, w ? f(w[0], 0) : '\u2013', w ? f(w[1], 0) : '\u2013', f(p.y / top * 100, 0)]; }));
  /* the light of the lamp */
  if (o.exc > 0) list.forEach(p => [1, 2].forEach(k => { if (Math.abs(wl(p) - k * o.exc) < 4) h += `<p><b>Check the peak at ${f(wl(p), 0)} nm.</b> It lies at ${k === 1 ? '' : 'twice '}the excitation wavelength, so it is probably light of the lamp or laser and not of the sample.</p>`; }));
  /* two bands in one curve */
  const two = curves.map(c => { const p = list.filter(p => p.s === c.i).sort((a, b) => b.y - a.y).slice(0, 2).sort((a, b) => wl(a) - wl(b)); return p.length === 2 ? [c, ...p] : null; }).filter(Boolean);
  if (two.length) h += '<p>Two bands in one curve: the ratio of their heights compares samples better than one height, because it does not depend on how much light the detector caught.</p>' + tbl(['Curve', 'Peak at', 'Peak at', 'First divided by second'], two.map(([c, a, b]) => [name(c.i), `${f(wl(a), 0)} nm`, `${f(wl(b), 0)} nm`, f(a.y / b.y, 2)])) + '<p>For a semiconductor with a band-edge peak and a defect peak, a higher ratio points to fewer light-giving defects.</p>';
  /* against the first curve */
  if (curves.length > 1) {
    if (scaled) h += '<p>The curves are scaled, so their heights do not tell how strong the light was. Set \u201cScale each curve\u201d to No to compare them.</p>';
    else { const area = c => Math.abs(c.y0.reduce((a, v, i) => i ? a + (v + c.y0[i - 1]) / 2 * (c.x[i] - c.x[i - 1]) : 0, 0)), A = area(first), mine = list.filter(p => p.s === first.i);
      h += `<p>Against the first curve, ${rt(first.s.name)}:</p>` + tbl(['Curve', 'All light together', 'Shift of its peaks'], curves.slice(1).map(c => [name(c.i), A > 0 ? `${f(area(c) / A * 100, 0)} %` : '\u2013', list.filter(p => p.s === c.i).map(p => { const m = mine.map(k => [Math.abs(wl(k) - wl(p)), k]).sort((a, b) => a[0] - b[0])[0]; if (!m || m[0] > 40) return ''; const d = wl(p) - wl(m[1]), e = (HC / wl(p) - HC / wl(m[1])) * 1000; return Math.abs(d) < .5 ? `${f(wl(p), 0)} nm: none` : `${f(wl(p), 0)} nm: ${f(Math.abs(d), 0)} nm to the ${d > 0 ? 'red' : 'blue'} (${f(Math.abs(e), 0)} meV)`; }).filter(Boolean).join('<br>') || '\u2013'])) +
        '<p>Less light than before is called quenching. Compare heights only when the lamp, the slits, the detector setting and the amount of sample were the same.</p>'; }
  }
  return h + `<p>The peak energy is close to the band gap, but it is not the gap itself: the light usually has a little less energy.${isEv(S) && o.jac ? ' On this energy axis the heights are corrected, so peaks can lie at slightly different places than on the wavelength axis. This is most visible for broad peaks.' : ''}</p>`;
};
/* numbers for check.py */
const check = (S, D) => ({ top: D.top ? { v: D.top.out, pos: D.top.pos.map(p => D.x0 + p / D.P.w * (D.x1 - D.x0)) } : null, colours: [350, 400, 455, 520, 575, 640, 800].map(colour), raw: GM.data.map(d => d.raw || null), o: { xIn: S.o.xIn, xKind: S.o.xKind, jac: S.tool === 'pl' && S.o.jac } });
GM.light = { HC, TITLE, nm, isEv, load, changed, topTicks, gradient, colour, excited, read, check, of: S => !!GM.TOOLS[S.tool].light };
}
