/* Phase diagrams: pressure and temperature of one substance, or temperature and composition of two metals or of salt and water. */
{
const { make: { N, A, C, B, L, T }, r, esc, fmt, isNum } = GM, GAS = 8.314462618;

/* ---------- one substance: reference equations, in kelvin and pascal ----------
   Water: IAPWS (melting and sublimation R14-08(2011), vapour pressure of Wagner and Pruss). Carbon dioxide: Span and Wagner, 1996. */
const SUBST = {
  water: { Tt: 273.16, pt: 611.657, Tc: 647.096, pc: 22.064e6, Tmin: 50, mHi: 208.566e6, mT: 251.165, view: { C: [-60, 540], K: [220, 820], F: [-80, 1000], p: [1, 1e8] }, at1: ['Melts at 1 atm', 'Boils at 1 atm'],
    spot: { Solid: [228, 3e5], Liquid: [380, 1.2e7], Gas: [470, 3e3], Supercritical: [730, 5e7] },
    vap: t => { const u = 1 - t / 647.096; return 22.064e6 * Math.exp(647.096 / t * (-7.85951783 * u + 1.84408259 * u ** 1.5 - 11.7866497 * u ** 3 + 22.6807411 * u ** 3.5 - 15.9618719 * u ** 4 + 1.80122502 * u ** 7.5)); },
    sub: t => { const h = t / 273.16; return 611.657 * Math.exp((-21.2144006 * h ** (1 / 300) + 27.3203819 * h ** 1.20666667 - 6.10598130 * h ** 1.70333333) / h); },
    melt: t => { const h = t / 273.16; return 611.657 * (1 + 1195393.37 * (1 - h ** 3) + 80818.3159 * (1 - h ** 25.75) + 3338.26860 * (1 - h ** 103.75)); } },
  co2: { Tt: 216.592, pt: 517950, Tc: 304.1282, pc: 7.3773e6, Tmin: 90, mHi: 7.5e8, mT: 326, view: { C: [-110, 90], K: [160, 370], F: [-170, 200], p: [1e4, 1e8] }, at1: ['Sublimes at 1 atm'],
    spot: { Solid: [185, 5e6], Liquid: [262, 2e7], Gas: [285, 1e5], Supercritical: [335, 3e7] },
    vap: t => { const u = 1 - t / 304.1282; return 7.3773e6 * Math.exp(304.1282 / t * (-7.0602087 * u + 1.9391218 * u ** 1.5 - 1.6463597 * u ** 2 - 3.2995634 * u ** 4)); },
    sub: t => { const u = 1 - t / 216.592; return 517950 * Math.exp(216.592 / t * (-14.740846 * u + 2.4327015 * u ** 1.9 - 5.3061778 * u ** 2.9)); },
    melt: t => { const u = t / 216.592 - 1; return 517950 * (1 + 1955.539 * u + 2055.4593 * u * u); } },
};
GM.SUBST = SUBST;
const TU = { C: { n: '°C', f: k => k - 273.15, b: v => v + 273.15 }, K: { n: 'K', f: k => k, b: v => v }, F: { n: '°F', f: k => (k - 273.15) * 1.8 + 32, b: v => (v - 32) / 1.8 + 273.15 } };
const PU = { Pa: 1, kPa: 1e3, MPa: 1e6, bar: 1e5, atm: 101325, mmHg: 133.322387 };
const solve = (f, y, a, b) => { const up = f(b) > f(a); for (let i = 0; i < 60; i++) { const m = (a + b) / 2; (f(m) < y) === up ? a = m : b = m; } return (a + b) / 2; };
const pure = o => o.phKind === 'water' || o.phKind === 'co2', metal = o => o.phKind === 'eut' || o.phKind === 'iso', salty = o => o.phKind === 'salt', made = o => pure(o) || metal(o) || salty(o), press = o => pure(o) || o.phKind === 'pt';
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
/* the limits of the axes when the page computes the lines */
const view = o => {
  let v; if (pure(o)) { const F = SUBST[o.phKind].view, e = p => 10 ** Math.round(Math.log10(p / PU[o.pUnit])); v = [...F[o.tUnit], ...F.p.map(e)]; } else if (salty(o)) v = [0, 40, -30, 10]; else v = [0, 100, o.phTL, Math.ceil((Math.max(o.phTA, o.phTB) + 75) / 50) * 50];
  v = [o.xMin ?? v[0], o.xMax ?? v[1], o.yMin ?? v[2], o.yMax ?? v[3]]; if (pure(o) && v[2] <= 0) v[2] = v[3] / 1e8;
  return [Math.min(v[0], v[1]), Math.max(v[0], v[1]), Math.min(v[2], v[3]), Math.max(v[2], v[3])];
};
const phaseOf = (F, t, p) => t >= F.Tc && p >= F.pc ? 'Supercritical' : F.mT < F.Tt
  ? (t < F.Tt ? (t > F.mT && p > F.melt(t) ? 'Liquid' : p > F.sub(Math.max(t, 20)) ? 'Solid' : 'Gas') : t < F.Tc && p > F.vap(t) ? 'Liquid' : 'Gas')
  : (t < F.Tt ? (p > F.sub(Math.max(t, 20)) ? 'Solid' : 'Gas') : p > F.melt(t) ? 'Solid' : t < F.Tc && p > F.vap(t) ? 'Liquid' : 'Gas');
const pureRows = o => {
  const F = SUBST[o.phKind], t = TU[o.tUnit], u = PU[o.pUnit], V = view(o), rows = [], put = (n, k, p) => rows.push([n, +t.f(k).toPrecision(7), +(p / u).toPrecision(7)]);
  const lo = Math.max(t.b(V[0]), F.Tmin), hi = t.b(V[1]), p0 = V[2] * u, p1 = V[3] * u, top = Math.min(p1, F.mHi);
  if (top > F.pt) span(Math.log(F.pt), Math.log(top), 80).forEach((q, i) => put('Melting line', i ? solve(F.melt, Math.exp(q), F.Tt, F.mT) : F.Tt, Math.exp(q)));
  const tb = solve(F.vap, 101325, F.Tt, F.Tc); [...span(F.Tt, F.Tc, 120), ...(F.pt < 101325 ? [tb] : [])].sort((a, b) => a - b).forEach(k => put('Boiling line', k, k === F.Tc ? F.pc : F.vap(k)));
  const s0 = F.sub(lo) < p0 && p0 < F.pt ? solve(F.sub, p0, lo, F.Tt) : lo; if (s0 < F.Tt) span(s0, F.Tt, 70).forEach(k => put('Sublimation line', k, k === F.Tt ? F.pt : F.sub(k)));
  if (p1 > F.pc && hi > F.Tc) [[F.Tc, p1], [F.Tc, F.pc], [hi, F.pc]].forEach(q => put('Supercritical border', ...q));
  put('Triple point', F.Tt, F.pt); put('Critical point', F.Tc, F.pc);
  if (o.phKind === 'water') { put(F.at1[0], solve(F.melt, 101325, F.Tt, F.mT), 101325); put(F.at1[1], tb, 101325); } else put(F.at1[0], solve(F.sub, 101325, F.Tmin, F.Tt), 101325);
  Object.entries(F.spot).forEach(([n, q]) => put('area: ' + n, ...q)); return rows;
};

/* ---------- two metals ---------- */
const eut = o => {
  const TE = Math.min(o.phTE, Math.min(o.phTA, o.phTB) - 5), TL = Math.min(o.phTL, TE - 5), xE = o.phXE, sA = Math.min(o.phSA, xE - 1), sB = Math.max(o.phSB, xE + 1), b = o.phBL / 100, s = o.phBS / 100, v = o.phBV / 100;
  const down = (u, k) => (1 - k) * u + k * u * u, back = (d, k) => k < 1e-9 ? d : (-(1 - k) + Math.sqrt((1 - k) ** 2 + 4 * k * d)) / (2 * k);
  const side = (Tm, x, k) => u => [x(u), Tm - (Tm - TE) * down(u, k)], w = q => (1 - v) * q + v * q * q, a0 = Math.min(o.phSA0, sA), b0 = Math.max(o.phSB0, sB);
  return { TE, TL, xE, sA, sB, fixed: TE !== o.phTE || sA !== o.phSA || sB !== o.phSB || TL !== o.phTL, liqA: side(o.phTA, u => xE * u, b), liqB: side(o.phTB, u => 100 - (100 - xE) * u, b), solA: side(o.phTA, u => sA * u, s), solB: side(o.phTB, u => 100 - (100 - sB) * u, s),
    venA: q => [a0 + (sA - a0) * w(q), TL + (TE - TL) * q], venB: q => [b0 - (b0 - sB) * w(q), TL + (TE - TL) * q],
    /* composition of each boundary at a temperature */
    at: t => t >= TE ? { a: t < o.phTA ? [sA * back((o.phTA - t) / (o.phTA - TE), s), xE * back((o.phTA - t) / (o.phTA - TE), b)] : null, b: t < o.phTB ? [100 - (100 - xE) * back((o.phTB - t) / (o.phTB - TE), b), 100 - (100 - sB) * back((o.phTB - t) / (o.phTB - TE), s)] : null }
      : { s: [a0 + (sA - a0) * w((t - TL) / (TE - TL)), b0 - (b0 - sB) * w((t - TL) / (TE - TL))] } };
};
const iso = o => { const a = o.phTA + 273.15, b = (Math.abs(o.phTB - o.phTA) < 1 ? o.phTA + 1 : o.phTB) + 273.15;
  return { a, b, at: t => { const k = t + 273.15, p = Math.exp(-o.phHA * 1e3 / GAS * (1 / k - 1 / a)), q = Math.exp(-o.phHB * 1e3 / GAS * (1 / k - 1 / b)), s = Math.min(Math.max((1 - p) / (q - p), 0), 1); return [100 * s, 100 * s * q]; } }; };
GM.metals = o => o.phKind === 'eut' ? eut(o) : iso(o);

/* ---------- salt (NaCl) and water, weight % and °C ----------
   Freezing line: Bodnar, 1993. Solubility above 0.1 °C: Sterner, Hall and Bodnar, 1988. Between the eutectic point and 0.1 °C a straight line:
   there the solid salt is hydrohalite, NaCl·2H2O, with 61.86 % salt. */
const SALT = { TE: -21.2, TP: .1, hyd: 61.86, ice: t => { const d = -t; return 1.78 * d - .0442 * d * d + 5.57e-4 * d ** 3; }, hal: t => { const u = t / 100; return 26.242 + .4928 * u + 1.42 * u * u - .223 * u ** 3; } };
SALT.xE = SALT.ice(SALT.TE); SALT.sol = t => t < SALT.TP ? SALT.xE + (SALT.hal(SALT.TP) - SALT.xE) * (t - SALT.TE) / (SALT.TP - SALT.TE) : SALT.hal(t);
SALT.at = t => { const b = t < SALT.TP ? SALT.hyd : 100; return t < SALT.TE ? { s: [0, b] } : { a: t < 0 ? [0, SALT.ice(t)] : null, b: [SALT.sol(t), b] }; };
GM.SALT = SALT;
const saltRows = () => {
  const rows = [], put = (n, x, t) => rows.push([n, +x.toFixed(4), +t.toFixed(4)]), E = SALT.TE;
  span(0, E, 60).forEach(t => put('Freezing line', SALT.ice(t), t)); [...span(E, SALT.TP, 20), ...span(SALT.TP, 60, 30).slice(1)].forEach(t => put('Solubility line', SALT.sol(t), t)); [0, SALT.hyd].forEach(x => put('Eutectic line', x, E));
  put('Pure water freezes', 0, 0); put('Eutectic point', SALT.xE, E); [['Salt water', 11, 3], ['Ice + salt water', 6, -14], ['Salt + salt water', 32, -8], ['Ice + salt', 20, -26]].forEach(q => put('area: ' + q[0], q[1], q[2])); return rows;
};
const saltPhase = (x, t) => { const q = SALT.at(t); return q.s ? 'Ice + salt' : q.a && x < q.a[1] ? 'Ice + salt water' : x > q.b[0] ? 'Salt + salt water' : 'Salt water'; };
const metalRows = o => {
  const rows = [], put = (n, [x, t]) => rows.push([n, +x.toFixed(4), +t.toFixed(4)]), a = o.phA || 'A', b = o.phB || 'B', U = span(0, 1, 40), D = [...U].reverse();
  if (o.phKind === 'eut') {
    const m = eut(o); U.forEach(u => put('Liquidus', m.liqA(u))); D.slice(1).forEach(u => put('Liquidus', m.liqB(u))); U.forEach(u => put('Solidus', m.solA(u))); D.forEach(u => put('Solidus', m.solB(u)));
    D.forEach(q => put('Solvus of α', m.venA(q))); D.forEach(q => put('Solvus of β', m.venB(q)));
    put('Eutectic point', [m.xE, m.TE]); put(`Melting point of ${a}`, [0, o.phTA]); put(`Melting point of ${b}`, [100, o.phTB]);
    const f = (u, i, j) => { const p = i(u), q = j(u); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
    [['L', [m.xE, Math.max(o.phTA, o.phTB)]], ['α', [m.sA / 2, m.TE]], ['β', [(100 + m.sB) / 2, m.TE]], ['α + L', f(.7, m.solA, m.liqA)], ['β + L', f(.7, m.solB, m.liqB)], ['α + β', [m.xE, (m.TE + m.TL) / 2]]].forEach(([n, p]) => put('area: ' + n, p));
  } else {
    const m = iso(o), t = span(o.phTA, m.b - 273.15, 60), ends = i => i === 0 ? 0 : i === 60 ? 100 : null; [['Liquidus', 1], ['Solidus', 0]].forEach(([n, k]) => t.forEach((q, i) => put(n, [ends(i) ?? m.at(q)[k], q])));
    put(`Melting point of ${a}`, [0, o.phTA]); put(`Melting point of ${b}`, [100, m.b - 273.15]); const h = m.at((o.phTA + m.b - 273.15) / 2), q = Math.max(o.phTA, o.phTB), l = Math.min(o.phTA, o.phTB);
    put('area: L', [o.phTA < o.phTB ? 10 : 90, q]); put('area: α', [o.phTA < o.phTB ? 90 : 10, l]); put('area: α + L', [(h[0] + h[1]) / 2, (o.phTA + m.b - 273.15) / 2]);
  }
  return rows;
};
const metalPhase = (o, x, t) => {
  if (o.phKind === 'iso') { const m = iso(o), hi = Math.max(m.a, m.b) - 273.15, lo = Math.min(m.a, m.b) - 273.15; if (t >= hi) return 'L'; if (t <= lo) return 'α'; const [s, l] = m.at(t), a = Math.min(s, l), b = Math.max(s, l); return x > a && x < b ? 'α + L' : (x <= a) === (l < s) ? 'L' : 'α'; }
  const m = eut(o), q = m.at(t); if (q.s) return x < q.s[0] ? 'α' : x > q.s[1] ? 'β' : 'α + β';
  if (q.a && x < q.a[1]) return x < q.a[0] ? 'α' : 'α + L'; if (q.b && x > q.b[0]) return x > q.b[1] ? 'β' : 'β + L'; return 'L';
};

/* ---------- the table: name, x, y ---------- */
const parse = text => {
  const { rows, sep } = GM.table(text), m = new Map(), areas = []; let bad = 0;
  rows.forEach((q, i) => { const x = GM.num(q[1], sep), y = GM.num(q[2], sep); if (isNaN(x) || isNaN(y)) { if (i) bad++; return; } const a = /^area:\s*(.+)$/i.exec(q[0]); if (a) { areas.push({ name: a[1], x, y }); return; } if (!m.has(q[0])) m.set(q[0], []); m.get(q[0]).push([x, y]); });
  const all = [...m].map(([name, p]) => ({ name, x: p.map(q => q[0]), y: p.map(q => q[1]) })), lines = all.filter(l => l.x.length > 1), points = all.filter(l => l.x.length === 1).map(l => ({ name: l.name, x: l.x[0], y: l.y[0] }));
  const s = (n, w) => `${n} ${n === 1 ? w : w + 's'}`;
  return { lines, points, areas, note: rows.length ? `${s(lines.length, 'line')}, ${s(points.length, 'point')}, ${s(areas.length, 'named area')}` + (bad ? `, ${bad} rows without two numbers were left out` : '') + '.' : 'No data yet.' };
};
const SETS = { soft: { n: 'Soft colours', c: ['#cfe3f8', '#a5cbef', '#fdeac4', '#ead8f2', '#cdebdc', '#f8d5cd', '#e2e5ea', '#f3e3b5'] }, metal: { n: 'Warm and cool', c: ['#fde2bf', '#b9d4f2', '#f3c0c4', '#dbe9e3', '#fbdccb', '#dfd9ec', '#e7e7da', '#d9e6f5'] }, blues: { n: 'Blues', c: ['#e3eefb', '#c4dbf5', '#a3c6ee', '#d4e5f8', '#b4d1f1', '#92bbe9', '#eef4fc', '#cbdff6'] }, greys: { n: 'Greys', c: ['#ededed', '#d6d6d6', '#c2c2c2', '#e2e2e2', '#cccccc', '#b5b5b5', '#f4f4f4', '#dadada'] }, white: { n: 'White', c: ['#ffffff'] } };
const tint = (S, i, n = S.regs.length) => { const c = SETS[S.o.arSet]?.c || GM.palette(S.o.arSet, Math.max(n, 1)); return c[i % c.length]; };

/* ---------- areas: the closed spaces between the lines and the frame ---------- */
const clip = (a, b, c, d, X0, Y0, X1, Y1) => { let t0 = 0, t1 = 1; const dx = c - a, dy = d - b; for (const [p, q] of [[-dx, a - X0], [dx, X1 - a], [-dy, b - Y0], [dy, Y1 - b]]) { if (p === 0) { if (q < 0) return null; } else { const t = q / p; if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; } } } return [a + t0 * dx, b + t0 * dy, a + t1 * dx, b + t1 * dy]; };
const near = (s, x, y) => { const dx = s[2] - s[0], dy = s[3] - s[1], l = dx * dx + dy * dy, t = l ? Math.min(Math.max(((x - s[0]) * dx + (y - s[1]) * dy) / l, 0), 1) : 0, u = s[0] + t * dx, v = s[1] + t * dy; return { t, u, v, d: Math.hypot(x - u, y - v) }; };
const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const findFaces = (polys, W, H) => {
  const segs = polys.flatMap(p => p.slice(1).map((q, i) => clip(p[i][0], p[i][1], q[0], q[1], 0, 0, W, H)).filter(s => s && Math.hypot(s[2] - s[0], s[3] - s[1]) > 1e-6)), lines = segs.slice();
  /* an end that stops just short of another line is joined to it */
  polys.forEach(p => [p[0], p[p.length - 1]].forEach(([x, y]) => { if (x < .1 || y < .1 || x > W - .1 || y > H - .1) return; let b = null; lines.forEach(s => { const n = near(s, x, y); if (n.d > .05 && n.d < 3 && (!b || n.d < b.d)) b = n; }); const own = lines.some(s => Math.hypot(s[0] - x, s[1] - y) > .05 && Math.hypot(s[2] - x, s[3] - y) > .05 && near(s, x, y).d <= .05); if (b && !own && !p.some(q => Math.hypot(q[0] - b.u, q[1] - b.v) < 2.9 && q !== p[0] && q !== p[p.length - 1])) segs.push([x, y, b.u, b.v]); }));
  segs.push([0, 0, W, 0], [W, 0, W, H], [W, H, 0, H], [0, H, 0, 0]);
  const cut = segs.map(() => [0, 1]), n = segs.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = segs[i], b = segs[j]; if (Math.max(a[0], a[2]) < Math.min(b[0], b[2]) - .1 || Math.max(b[0], b[2]) < Math.min(a[0], a[2]) - .1 || Math.max(a[1], a[3]) < Math.min(b[1], b[3]) - .1 || Math.max(b[1], b[3]) < Math.min(a[1], a[3]) - .1) continue;
    for (const [s, q, k] of [[a, b, i], [b, a, j]]) for (const e of [0, 2]) { const m = near(s, q[e], q[e + 1]); if (m.d < .06) cut[k].push(m.t); }
    const d = (a[2] - a[0]) * (b[3] - b[1]) - (a[3] - a[1]) * (b[2] - b[0]); if (Math.abs(d) > 1e-9) { const t = ((b[0] - a[0]) * (b[3] - b[1]) - (b[1] - a[1]) * (b[2] - b[0])) / d, u = ((b[0] - a[0]) * (a[3] - a[1]) - (b[1] - a[1]) * (a[2] - a[0])) / d; if (t > 0 && t < 1 && u > 0 && u < 1) { cut[i].push(t); cut[j].push(u); } }
  }
  const nodes = [], hash = new Map(), node = (x, y) => { const cx = Math.round(x * 5), cy = Math.round(y * 5); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const k of hash.get(`${cx + i},${cy + j}`) || []) if (Math.hypot(nodes[k][0] - x, nodes[k][1] - y) < .07) return k; nodes.push([x, y]); const q = `${cx},${cy}`; if (!hash.has(q)) hash.set(q, []); hash.get(q).push(nodes.length - 1); return nodes.length - 1; };
  const adj = new Map(), link = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); adj.get(a).add(b); };
  segs.forEach((s, i) => { const t = cut[i].sort((a, b) => a - b); let p = node(s[0], s[1]); t.slice(1).forEach(u => { const q = node(s[0] + u * (s[2] - s[0]), s[1] + u * (s[3] - s[1])); if (q !== p) { link(p, q); link(q, p); } p = q; }); });
  const ring = new Map([...adj].map(([a, b]) => [a, [...b].sort((p, q) => Math.atan2(nodes[p][1] - nodes[a][1], nodes[p][0] - nodes[a][0]) - Math.atan2(nodes[q][1] - nodes[a][1], nodes[q][0] - nodes[a][0]))])), seen = new Set(), out = [];
  ring.forEach((list, a) => list.forEach(b => {
    if (seen.has(a + '>' + b)) return; let u = a, v = b; const poly = [];
    for (let g = 0; g < 1e5; g++) { seen.add(u + '>' + v); poly.push(nodes[u]); const l = ring.get(v), k = l[(l.indexOf(u) - 1 + l.length) % l.length]; u = v; v = k; if (u === a && v === b) break; }
    const area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2; if (area > 1) out.push({ poly, area });
  }));
  return { faces: out.sort((a, b) => b.area - a.area), segs: lines };
};
/* the place in an area with the most room for a text of this half width and half height */
const roomiest = (f, segs, hw, hh, W, H) => {
  const xs = f.poly.map(p => p[0]), ys = f.poly.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys), all = [...segs, [0, 0, W, 0], [W, 0, W, H], [W, H, 0, H], [0, H, 0, 0]].filter(s => Math.max(s[0], s[2]) >= a - 1 && Math.min(s[0], s[2]) <= b + 1 && Math.max(s[1], s[3]) >= c - 1 && Math.min(s[1], s[3]) <= d + 1).map(s => [s[0] / hw, s[1] / hh, s[2] / hw, s[3] / hh]);
  let mx = 0, my = 0, n = 0, best = { s: -1, x: (a + b) / 2, y: (c + d) / 2, m: 0 }; const N0 = 15, cand = [];
  for (let i = 0; i < N0; i++) for (let j = 0; j < N0; j++) { const x = a + (b - a) * (i + .5) / N0, y = c + (d - c) * (j + .5) / N0; if (inside(f.poly, x, y)) { mx += x; my += y; n++; cand.push([x, y]); } } mx /= n || 1; my /= n || 1;
  const score = (x, y) => { let m = 9; for (const s of all) m = Math.min(m, near(s, x / hw, y / hh).d); return { x, y, m, s: Math.min(m, 2.6) - .35 * Math.hypot((x - mx) / (b - a || 1), (y - my) / (d - c || 1)) }; };
  cand.forEach(([x, y]) => { const q = score(x, y); if (q.s > best.s) best = q; }); let hx = (b - a) / N0 / 2, hy = (d - c) / N0 / 2;
  for (let k = 0; k < 4; k++, hx /= 2, hy /= 2) { const o = best; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const x = o.x + i * hx, y = o.y + j * hy; if ((i || j) && inside(f.poly, x, y)) { const q = score(x, y); if (q.s > best.s) best = q; } } }
  return best;
};
let memo = {};
const geometry = (S, C) => {
  const { P, X, Y } = C, o = S.o, key = JSON.stringify([S.dataId, P, C.x0, C.x1, C.v0, C.v1, C.log, o.xRev, o.yRev]); if (memo.key === key && memo.data === GM.data && memo.text === S.text) return memo.g;
  const g = findFaces(GM.data.map(l => l.x.map((x, i) => [X(x) - P.x, C.log && l.y[i] <= 0 ? P.h * 3 : Y(l.y[i]) - P.y])), P.w, P.h);
  g.val = (x, y) => { const u = o.xRev ? C.x1 - x / P.w * (C.x1 - C.x0) : C.x0 + x / P.w * (C.x1 - C.x0), v = o.yRev ? C.v0 + y / P.h * (C.v1 - C.v0) : C.v1 - y / P.h * (C.v1 - C.v0); return [u, C.fi(v)]; };
  g.faces.forEach(f => { f.reg = -1; if (made(o)) { const q = roomiest(f, g.segs, 1, 1, P.w, P.h), [x, y] = g.val(q.x, q.y), n = pure(o) ? phaseOf(SUBST[o.phKind], TU[o.tUnit].b(x), y * PU[o.pUnit]) : salty(o) ? saltPhase(x, y) : metalPhase(o, x, y); f.reg = GM.data.areas.findIndex(a => a.name === n); } });
  g.face = (x, y) => { let b = null; g.faces.forEach(f => { if (inside(f.poly, x, y)) b = f; }); return b; };                    /* sorted by size: the last hit is the smallest */
  if (!made(o)) GM.data.areas.forEach((a, i) => { const f = g.face(X(a.x) - P.x, Y(a.y) - P.y); if (f && f.reg < 0) f.reg = i; });
  g.name = (x, y) => { const f = g.face(X(x) - P.x, Y(y) - P.y); return f && f.reg >= 0 ? S.regs[f.reg].name : ''; };
  memo = { key, data: GM.data, text: S.text, g }; return g;
};
/* where the lines cross a level (axis 1: y) or an upright (axis 0: x), in axis values */
const crossings = (C, axis, v) => { const f = C.f, out = []; GM.data.forEach(l => { for (let i = 1; i < l.x.length; i++) { const p = [[l.x[i - 1], f(l.y[i - 1])], [l.x[i], f(l.y[i])]], w = axis ? f(v) : v, a = p[0][axis], b = p[1][axis]; if (a === b || (a - w) * (b - w) > 0) continue; const t = (w - a) / (b - a), q = p[0][1 - axis] + t * (p[1][1 - axis] - p[0][1 - axis]); out.push(axis ? q : C.fi(q)); } }); return out.sort((a, b) => a - b); };
/* the phases met along a straight way through the figure */
GM.phaseWay = (S, C, axis, v) => {
  const g = geometry(S, C), ends = axis ? [C.x0, C.x1] : [C.fi(C.v0), C.fi(C.v1)], c = [ends[0], ...crossings(C, axis, v).filter(q => q > ends[0] && q < ends[1]), ends[1]], out = [];
  for (let i = 1; i < c.length; i++) { const m = axis ? (c[i - 1] + c[i]) / 2 : C.fi((C.f(c[i - 1]) + C.f(c[i])) / 2); if (Math.abs(c[i] - c[i - 1]) < 1e-9 * Math.abs(ends[1] - ends[0])) continue; const n = axis ? g.name(m, v) : g.name(v, m); if (out.length && out[out.length - 1].n === n) out[out.length - 1].b = c[i]; else out.push({ n, a: c[i - 1], b: c[i] }); }
  return out;
};
GM.lever = (S, C) => {
  const x = S.o.stX, y = S.o.stY; if (!isNum(x) || !isNum(y) || press(S.o)) return null; const w = GM.phaseWay(S, C, 1, y), i = w.findIndex(q => x >= q.a && x <= q.b); if (i < 0 || !/\+/.test(w[i].n)) return null;
  const { a, b, n } = w[i], one = q => q && q.n && !/\+/.test(q.n) ? q.n : '', part = n.split('+').map(t => t.trim()); let l = one(w[i - 1]), k = one(w[i + 1]); if (!l) l = part.find(p => p !== k) || part[0]; if (!k) k = part.find(p => p !== l) || part[1];
  /* an end that the frame cuts off comes from the model, not from the edge of the figure */
  const M = salty(S.o) ? SALT.at(y) : S.o.phKind === 'eut' ? eut(S.o).at(y) : null, e = M && (M.s || [M.a, M.b].find(q => q && x >= q[0] && x <= q[1])); if (e) { const A = salty(S.o) || a <= C.x0 + 1e-9 ? e[0] : a, B = salty(S.o) || b >= C.x1 - 1e-9 ? e[1] : b; return { a: A, b: B, l, r: k, n, fl: (B - x) / (B - A), fr: (x - A) / (B - A) }; }
  return { a, b, l, r: k, n, fl: (b - x) / (b - a), fr: (x - a) / (b - a) };
};
const nice = v => String(Math.abs(v) >= 1000 ? Math.round(v) : +(+v).toPrecision(4)).replace('-', '−');
const temp = v => String(+(+v).toFixed(2)).replace('-', '−'), one = v => String(+(+v).toFixed(1));
/* units: known for the computed diagrams, else the brackets at the end of the axis titles */
const units = o => pure(o) ? [' ' + TU[o.tUnit].n, ' ' + o.pUnit] : metal(o) ? [` % ${GM.plain(o.phB)}`, ' °C'] : salty(o) ? [' % salt', ' °C'] : [o.xTitle, o.yTitle].map(t => { const m = /\(([^()]*)\)\s*$/.exec(GM.plain(t)); return m ? ' ' + m[1] : ''; });
const pair = (o, x, y) => pure(o) ? `${temp(x)} ${TU[o.tUnit].n}, ${nice(y)} ${o.pUnit}` : metal(o) ? (x === 0 || x === 100 ? `${nice(y)} °C` : `${nice(x)} % ${o.phB}, ${nice(y)} °C`) : salty(o) ? (x === 0 ? `${temp(y)} °C` : `${fmt(x, 1)} % salt, ${temp(y)} °C`) : `${nice(x)}${units(o)[0]}, ${nice(y)}${units(o)[1]}`;

/* ---------- drawing inside the axes ---------- */
const layers = S => {
  const o = S.o, d = GM.data, all = d.flatMap((l, i) => S.series[i].on ? [l] : []), xs = d.flatMap(l => l.x).concat(d.points.map(p => p.x)), ys = d.flatMap(l => l.y).concat(d.points.map(p => p.y)), F = {};
  const ext = made(o) ? view(o) : xs.length ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : [0, 1, 0, 1], warn = [];
  if (o.phKind === 'water' && ext[3] * PU[o.pUnit] > 2.0857e8) warn.push('Above 209 MPa other forms of ice exist. This page draws ordinary ice only.');
  if (o.phKind === 'eut') { if (eut(o).fixed) warn.push('Some numbers of the two metals do not fit together, so the page moved them: the eutectic lies below both melting points, and between the two solubility limits.'); const m = eut(o); if (span(.05, 1, 19).some(u => m.solA(u)[1] > o.phTA - (o.phTA - m.TE) * ((1 - o.phBL / 100) * (m.solA(u)[0] / m.xE) + o.phBL / 100 * (m.solA(u)[0] / m.xE) ** 2) + .5)) warn.push('The solidus crosses the liquidus. Lower its bend.'); }
  let geo; const at = (C, x, y) => x >= C.x0 && x <= C.x1 && y >= Math.min(C.fi(C.v0), C.fi(C.v1)) && y <= Math.max(C.fi(C.v0), C.fi(C.v1));
  return { ext, warn, F, empty: !xs.length, entries: S.series.filter((s, i) => s.on && d[i]),
    back: C => { geo = geometry(S, C); F.geo = geo; F.fills = []; if (!o.arOp) return ''; const paper = o.plotBg;
      return geo.faces.map(f => { if (f.reg < 0) return ''; const c = GM.mix(S.regs[f.reg].col, paper, o.arOp / 100); F.fills.push({ i: f.reg, col: c, pts: f.poly.map(p => geo.val(p[0], p[1])) });
        return `<path data-g="phAreas" data-o="r${f.reg}" d="M${f.poly.map(p => r(C.P.x + p[0], 2) + ' ' + r(C.P.y + p[1], 2)).join('L')}Z" fill="${c}" stroke="${c}" stroke-width=".3"/>`; }).join(''); },
    over: C => d.map((l, i) => { const s = S.series[i]; if (!s.on || !s.w) return ''; const p = l.x.map((x, k) => C.log && l.y[k] <= 0 ? null : r(C.X(x), 2) + ' ' + r(C.Y(l.y[k]), 2)).filter(Boolean); return `<g data-g="series" data-s="${i}"><path d="M${p.join('L')}" fill="none" stroke="${esc(s.col)}" stroke-width="${r(s.w)}" stroke-linejoin="round"${C.dash(s.dash, s.w)}${s.op < 100 ? ` stroke-opacity="${r(s.op / 100)}"` : ''}/></g>`; }).join(''),
    top: C => {
      const { P, X, Y, wid } = C, taken = [], segs = geo.segs.map(s => [s[0] + P.x, s[1] + P.y, s[2] + P.x, s[3] + P.y]); let q = '';
      const hits = (a, b, c, e, skip) => taken.filter(t => t[0] < b && t[1] > a && t[2] < e && t[3] > c).length * 2 + (skip ? 0 : segs.some(s => clip(...s, a, c, b, e)) ? 1.5 : 0) + (a < P.x + 1 || b > P.x + P.w - 1 || c < P.y + 1 || e > P.y + P.h - 1 ? 4 : 0);
      const say = (x, y, lines, a) => lines.map((t, k) => C.T(x, y + k * a.size * 1.2, t, a)).join('');
      F.areas = []; F.pts = []; F.names = [];
      const dots = !o.ptShow ? [] : d.points.map((p, i) => ({ p, i, s: S.pts[i] })).filter(a => a.s.on && at(C, a.p.x, a.p.y)); dots.forEach(a => { const x = X(a.p.x), y = Y(a.p.y); taken.push([x - o.phMs / 2 - 1, x + o.phMs / 2 + 1, y - o.phMs / 2 - 1, y + o.phMs / 2 + 1]); });
      const st = o.stShow && isNum(o.stX) && isNum(o.stY) && at(C, o.stX, o.stY) ? [X(o.stX), Y(o.stY)] : null; if (st) taken.push([st[0] - o.stSize / 2 - 2, st[0] + o.stSize / 2 + 2, st[1] - o.stSize / 2 - 2, st[1] + o.stSize / 2 + 2]);
      const lev = o.stShow ? GM.lever(S, C) : null; F.lev = lev; if (lev && o.tieShow) taken.push([Math.min(Math.max(X(lev.a), P.x), P.x + P.w), Math.min(Math.max(X(lev.b), P.x), P.x + P.w), st[1] - 2, st[1] + 2].map((v, i, a) => i < 2 ? [Math.min(a[0], a[1]), Math.max(a[0], a[1])][i] : v));
      /* names of the areas */
      if (o.arShow) S.regs.forEach((g, i) => {
        if (!g.on || !g.name) return; const z = o.arSize, f = geo.faces.find(f => f.reg === i); if (!f && g.x == null) return; const opts = [[g.name], ...(g.name.includes(' ') && !/\+/.test(g.name) ? [GM.wrap(g.name, wid(g.name, z, o.arBold) * .62, z, o.font, o.arBold)] : [])];
        let b = null; opts.forEach(l => { const w = Math.max(...l.map(t => wid(t, z, o.arBold))) / 2 + 3, h = l.length * z * .6 + 2; let c = { x: 0, y: 0, m: 0 }; if (f) { c = roomiest(f, [...geo.segs, ...taken.flatMap(t => { const [a, e, u, v] = [t[0] - P.x, t[1] - P.x, t[2] - P.y, t[3] - P.y]; return [[a, u, e, u], [e, u, e, v], [e, v, a, v], [a, v, a, u]]; })], w, h, P.w, P.h); } if (!b || (b.c.m < 1.02 && c.m > b.c.m)) b = { l, w, h, c }; });
        let x = Math.min(Math.max(b.c.x, b.w), P.w - b.w) + P.x, y = b.c.y + P.y; if (g.x != null) x = X(g.x); if (g.y != null) y = Y(g.y); if (!(x >= P.x && x <= P.x + P.w && y >= P.y && y <= P.y + P.h)) return;
        const y0 = y - (b.l.length - 1) * z * .6 + z * .35; F.areas.push({ i, x, y: y0, l: b.l }); taken.push([x - b.w, x + b.w, y - b.h, y + b.h]);
        q += `<g data-g="phAreas" data-o="r${i}" data-drag="reg:${i}">${say(x, y0, b.l, { size: z, col: o.arCol, bold: o.arBold, anchor: 'middle' })}</g>`;
      });
      /* tie line and state point */
      let m = '';
      if (lev && o.tieShow) { const y = st[1], a = X(lev.a), b = X(lev.b); const in_ = x => Math.min(Math.max(x, P.x), P.x + P.w); m += C.line(in_(a), y, in_(b), y, o.tieCol, o.tieW, o.tieDash); [[a, lev.a], [b, lev.b]].forEach(([x, v], k) => { if (x < P.x - .5 || x > P.x + P.w + .5) return; m += C.mark('circle', x, y, o.stSize * .62, o.tieCol); if (o.tieDrop) m += C.line(x, y, x, P.y + P.h, o.tieCol, o.tieW * .7, 'dot'); if (o.tieVals) { const t = `${one(v)} %`, w = wid(t, o.stTextSize, true), left = x === Math.min(a, b), px = Math.min(Math.max(left ? x - 5 - w : x + 5, P.x + 2), P.x + P.w - w - 2), up = hits(px, px + w, y - 4 - o.stTextSize * .8, y - 3), dn = hits(px, px + w, y + 3, y + 4 + o.stTextSize * .8), py = up <= dn ? y - 4 : y + 4 + o.stTextSize * .8; m += C.T(px, py, t, { size: o.stTextSize, col: o.tieCol, bold: true }); taken.push([px, px + w, py - o.stTextSize, py + 2]); (F.tie ||= []).push({ x: px, y: py, t }); } }); }
      if (st) { m += C.mark(o.stMark, st[0], st[1], o.stSize, o.stCol); if (o.stText) { const w = wid(o.stText, o.stTextSize), a = st[0] + o.stSize / 2 + 3, px = a + w > P.x + P.w - 2 ? st[0] - o.stSize / 2 - 3 - w : a, py = st[1] + o.stTextSize * 1.1; F.stText = { x: px, y: py }; m += C.T(px, py, o.stText, { size: o.stTextSize, col: o.stCol }); taken.push([px, px + w, py - o.stTextSize, py + 2]); } }
      /* special points: the label takes the freest of eight places */
      dots.forEach(({ p, i, s }) => {
        const x = X(p.x), y = Y(p.y), z = o.ptLab, l = o.ptText ? [s.name, ...(o.ptVals ? [pair(o, p.x, p.y)] : [])] : []; let k = `${C.mark(o.phMark, x, y, o.phMs, o.phMsCol)}`; const w = Math.max(0, ...l.map(t => wid(t, z, o.ptBold))), h = l.length * z * 1.2, g = o.phMs / 2 + 3;
        if (l.length) { let b = null; if (s.dx != null && s.dy != null) b = { dx: s.dx, dy: s.dy }; else [[g, -g - h], [g, -h / 2], [g, g], [-g - w, -g - h], [-g - w, -h / 2], [-g - w, g], [-w / 2, -g - h - 1], [-w / 2, g + 1], [g + 8, -g - h - 10], [g + 8, g + 10], [-g - w - 8, -g - h - 10], [-g - w - 8, g + 10], [g + 26, -g - h - 4], [-g - w - 26, -g - h - 4], [g + 26, g + 4], [-g - w - 26, g + 4]].forEach(([dx, dy], n) => { const c = hits(x + dx - 1, x + dx + w + 1, y + dy, y + dy + h) + n * .05; if (!b || c < b.c) b = { dx, dy, c }; });
          const px = x + b.dx, py = y + b.dy; taken.push([px - 1, px + w + 1, py, py + h]); const cx = Math.min(Math.max(x, px), px + w), cy = Math.min(Math.max(y, py), py + h), far = Math.hypot(cx - x, cy - y) > g + 4; if (far) k += C.line(x, y, cx, cy, o.phMsCol, .5); F.pts.push({ i, dx: b.dx, dy: b.dy + z * .92, l, far: far ? [cx - x, cy - y] : null });
          k += `<g data-drag="pt:${i}">${say(px, py + z * .92, l, { size: z, col: o.ptCol, bold: o.ptBold })}</g>`; }
        m += `<g data-g="phPoints" data-o="p${i}">${k}</g>`;
      });
      /* names along the lines: the straightest free piece near the middle */
      if (o.lnShow) d.forEach((ln, i) => {
        const s = S.series[i]; if (!s.on || !s.lab || !s.name) return; const p = []; ln.x.forEach((x, k) => { if (C.log && ln.y[k] <= 0) return; p.push([X(x), Y(ln.y[k])]); }); const z = o.lnSize, w = wid(s.name, z, o.lnBold), keep = [];
        for (let k = 1; k < p.length; k++) { const c = clip(...p[k - 1], ...p[k], P.x, P.y, P.x + P.w, P.y + P.h); if (c) { if (!keep.length) keep.push([c[0], c[1]]); keep.push([c[2], c[3]]); } } if (keep.length < 2) return;
        const len = [0]; for (let k = 1; k < keep.length; k++) len.push(len[k - 1] + Math.hypot(keep[k][0] - keep[k - 1][0], keep[k][1] - keep[k - 1][1])); const total = len[len.length - 1], on = t => { let k = 1; while (k < len.length - 1 && len[k] < t) k++; const u = (t - len[k - 1]) / (len[k] - len[k - 1] || 1); return [keep[k - 1][0] + u * (keep[k][0] - keep[k - 1][0]), keep[k - 1][1] + u * (keep[k][1] - keep[k - 1][1])]; };
        let b = null; const half = w / 2 + 3; const tryAt = (t, side, cost) => { const a = on(Math.max(t - half, 0)), e = on(Math.min(t + half, total)); let ang = Math.atan2(e[1] - a[1], e[0] - a[0]); if (ang > Math.PI / 2 + .02) ang -= Math.PI; if (ang <= -Math.PI / 2 + .02 && ang < -Math.PI / 2) ang += Math.PI;
          const nx = Math.sin(ang), ny = -Math.cos(ang); let up = 0, dn = 0; for (let k = 0; k <= 10; k++) { const c = on(Math.min(Math.max(t - half + 2 * half * k / 10, 0), total)), h = (c[0] - (a[0] + e[0]) / 2) * nx + (c[1] - (a[1] + e[1]) / 2) * ny; up = Math.max(up, h); dn = Math.min(dn, h); }
          const off = side > 0 ? up + o.lnGap : dn - o.lnGap - z * .75, cx = (a[0] + e[0]) / 2 + nx * off, cy = (a[1] + e[1]) / 2 + ny * off, mid = off + z * .35, X0 = (a[0] + e[0]) / 2, Y0 = (a[1] + e[1]) / 2; let c = cost + (up - dn) * .12 + (2 * half > total ? 3 : 0);
          for (let k = -4; k <= 4; k++) { const u = X0 + nx * mid + Math.cos(ang) * w * k / 8, v = Y0 + ny * mid + Math.sin(ang) * w * k / 8, e2 = z * .42; c += taken.some(t => t[0] < u + e2 && t[1] > u - e2 && t[2] < v + e2 && t[3] > v - e2) ? .8 : 0; c += segs.some(g => near(g, u, v).d < z * .42) ? .6 : 0; c += u < P.x + e2 || u > P.x + P.w - e2 || v < P.y + e2 || v > P.y + P.h - e2 ? 2 : 0; }
          if (!b || c < b.c) b = { c, x: cx, y: cy, ang: -ang * 180 / Math.PI, box: [-4, -2, 0, 2, 4].map(k => [X0 + nx * mid + Math.cos(ang) * w * k / 8, Y0 + ny * mid + Math.sin(ang) * w * k / 8]) }; };
        if (s.at != null) [1, -1].forEach(sd => tryAt(total * Math.min(Math.max(s.at, 0), 100) / 100, sd, sd < 0 ? .1 : 0)); else for (let k = 0; k <= 16; k++) [1, -1].forEach(sd => tryAt(half + Math.max(total - 2 * half, 0) * k / 16, sd, Math.abs(k - 8) * .04 + (sd < 0 ? .1 : 0)));
        b.box.forEach(c => taken.push([c[0] - z * .5, c[0] + z * .5, c[1] - z * .5, c[1] + z * .5])); F.names.push({ i, x: b.x, y: b.y, rot: b.ang });
        q += `<g data-g="series" data-s="${i}">${C.T(b.x, b.y, s.name, { size: z, col: o.lnBy ? s.col : o.lnCol, bold: o.lnBold, anchor: 'middle', rot: b.ang })}</g>`;
      });
      return q + `<g data-g="phState"${st ? ' data-drag="state"' : ''}>${m.replace(/<g data-g="phPoints"[\s\S]*$/, '')}</g>` + (m.match(/<g data-g="phPoints"[\s\S]*$/)?.[0] || '');
    } };
};

/* ---------- settings ---------- */
const isP = S => pure(S.o), isM = S => metal(S.o), isE = S => S.o.phKind === 'eut', ar = S => S.o.arShow, ln = S => S.o.lnShow, pt = S => S.o.ptShow, ptl = S => pt(S) && S.o.ptText, sts = S => S.o.stShow, tie = S => sts(S) && !press(S.o) && S.o.tieShow;
GM.GROUPS.push(
  { id: 'phKind', t: 'Kind of phase diagram', for: 'phase', items: [
    L('phKind', 'Diagram', 'water', { water: 'Water: pressure and temperature', co2: 'Carbon dioxide: pressure and temperature', salt: 'Salt and water: temperature and composition', eut: 'Two metals with a eutectic', iso: 'Two metals that mix fully', pt: 'My own data: pressure and temperature', tx: 'My own data: temperature and composition' }),
    L('tUnit', 'Temperature in', 'C', { C: '°C', K: 'K', F: '°F' }, isP), L('pUnit', 'Pressure in', 'kPa', { Pa: 'Pa', kPa: 'kPa', MPa: 'MPa', bar: 'bar', atm: 'atm', mmHg: 'mmHg' }, isP)] },
  { id: 'phMetals', t: 'The two metals', for: 'phase', items: [
    T('phA', 'Name of the first metal', 'A', isM), T('phB', 'Name of the second metal', 'B', isM), N('phTA', 'Melting point, first metal', 640, 50, 3400, 1, '°C', isM), N('phTB', 'Melting point, second metal', 480, 50, 3400, 1, '°C', isM),
    N('phTE', 'Eutectic temperature', 340, 30, 3000, 1, '°C', isE), N('phXE', 'Eutectic composition', 58, 5, 95, .5, '%', isE), N('phSA', 'Most of the second metal that α holds', 16, 0, 60, .5, '%', isE), N('phSB', 'Composition of β at the eutectic', 90, 40, 100, .5, '%', isE), N('phSA0', 'α at the lowest temperature', 4, 0, 60, .5, '%', isE), N('phSB0', 'β at the lowest temperature', 97, 40, 100, .5, '%', isE),
    N('phHA', 'Heat of melting, first metal', 45, 2, 60, .5, 'kJ/mol', S => S.o.phKind === 'iso'), N('phHB', 'Heat of melting, second metal', 55, 2, 60, .5, 'kJ/mol', S => S.o.phKind === 'iso'), N('phTL', 'Lowest temperature', 100, 0, 3000, 5, '°C', isM), N('phBL', 'Bend of the liquidus', 35, 0, 90, 1, '%', isE), N('phBS', 'Bend of the solidus', 20, 0, 80, 1, '%', isE), N('phBV', 'Bend of the solvus', 70, 0, 100, 1, '%', isE)] },
  { id: 'phAreas', t: 'Areas: names and colours', for: 'phase', items: [
    GM.make.M('arSet', 'Colour set', 'soft', Object.fromEntries(Object.entries(SETS).map(([k, v]) => [k, v.n]))), N('arOp', 'Fill strength', 100, 0, 100, 1, '%'), B('arShow', 'Write the names', true), N('arSize', 'Name size', 10, 4, 40, .5, 'pt', ar), C('arCol', 'Name colour', '#1d2433', ar), B('arBold', 'Bold names', true, ar)], custom: 'phAreas' },
  { id: 'phNames', t: 'Names on the lines', for: 'phase', items: [B('lnShow', 'Write the names along the lines', true), N('lnSize', 'Text size', 8, 4, 32, .5, 'pt', ln), B('lnBy', 'In the colour of the line', false, ln), C('lnCol', 'Text colour', '#1d2433', S => ln(S) && !S.o.lnBy), B('lnBold', 'Bold', false, ln), N('lnGap', 'Space to the line', 3, 0, 20, .5, 'pt', ln)] },
  { id: 'phPoints', t: 'Special points', for: 'phase', items: [
    B('ptShow', 'Show the points', true), L('phMark', 'Symbol', 'circle', { circle: 'Circle', square: 'Square', diamond: 'Diamond', tri: 'Triangle', plus: 'Plus', cross: 'Cross' }, pt), N('phMs', 'Symbol size', 5.5, 1, 20, .5, 'pt', pt), C('phMsCol', 'Symbol colour', '#1d2433', pt), B('ptText', 'Write the names', true, pt), B('ptVals', 'Write the values too', true, ptl), N('ptLab', 'Text size', 7.5, 4, 32, .5, 'pt', ptl), C('ptCol', 'Text colour', '#1d2433', ptl), B('ptBold', 'Bold', false, ptl)], custom: 'phPoints' },
  { id: 'phState', t: 'State point and tie line', for: 'phase', items: [
    B('stShow', 'Show a state point', true), A('stX', 'Horizontal value', sts), A('stY', 'Vertical value', sts), T('stText', 'Text beside it', '', sts), N('stTextSize', 'Text size', 7.5, 4, 32, .5, 'pt', sts), L('stMark', 'Symbol', 'circle', { circle: 'Circle', square: 'Square', diamond: 'Diamond', tri: 'Triangle', plus: 'Plus', cross: 'Cross' }, sts), N('stSize', 'Symbol size', 7, 1, 24, .5, 'pt', sts), C('stCol', 'Colour', '#d6231f', sts),
    B('tieShow', 'Tie line where two phases meet', true, S => sts(S) && !press(S.o)), C('tieCol', 'Colour of the tie line', '#d6231f', tie), N('tieW', 'Width of the tie line', 1.2, .2, 8, .1, 'pt', tie), L('tieDash', 'Style of the tie line', 'solid', GM.DASHES, tie), B('tieVals', 'Write the two compositions', true, tie), B('tieDrop', 'Lines down to the axis', false, tie)] });

const PT = { yLog: 'log', yRoom: 0, axBold: false, minor: 1, h: 92, w: 130, xStep: null, legPos: 'none', arSet: 'soft', xMin: null, xMax: null, yMin: null, yMax: null, yStep: null }, MT = { ...PT, yLog: 'lin', arSet: 'metal', stText: '' };
const titles = o => pure(o) ? [`Temperature (${TU[o.tUnit].n})`, `Pressure (${o.pUnit})`] : salty(o) ? ['Salt in the mixture (weight %)', 'Temperature (°C)'] : [`Composition (${o.phKind === 'iso' ? 'atom' : 'weight'} % ${o.phB || 'B'})`, 'Temperature (°C)'];
const unit = o => ({ k: o.phKind, t: o.tUnit, p: o.pUnit, x: titles(o)[0], y: titles(o)[1] });
const VAR = {
  water: { o: { ...PT, phKind: 'water', xTitle: 'Temperature (°C)', yTitle: 'Pressure (kPa)', tUnit: 'C', pUnit: 'kPa', stX: 25, stY: 101.325, stText: 'Room' } }, co2: { o: { ...PT, phKind: 'co2', xTitle: 'Temperature (°C)', yTitle: 'Pressure (kPa)', tUnit: 'C', pUnit: 'kPa', stX: 25, stY: 101.325, stText: 'Room' } },
  salt: { o: { ...MT, phKind: 'salt', arSet: 'soft', xTitle: 'Salt in the mixture (weight %)', yTitle: 'Temperature (°C)', stX: 10, stY: -10 } },
  eut: { o: { ...MT, phKind: 'eut', phTA: 640, phTB: 480, xTitle: 'Composition (weight % B)', yTitle: 'Temperature (°C)', stX: 32, stY: 430, phTL: 100, phA: 'A', phB: 'B' } }, iso: { o: { ...MT, phKind: 'iso', phTA: 960, phTB: 1240, phTL: 800, phA: 'A', phB: 'B', xTitle: 'Composition (atom % B)', yTitle: 'Temperature (°C)', stX: 45, stY: 1100 } },
};
const baseOf = o => o.phKind === 'pt' ? 'water' : o.phKind === 'tx' ? 'eut' : o.phKind, LIM = ['xMin', 'xMax', 'yMin', 'yMax'], freeze = o => { const v = view(o); LIM.forEach((k, i) => { if (o[k] == null) o[k] = v[i]; }); };
const ABOUT = { water: 'Water: the lines come from the international reference equations for water (IAPWS).', co2: 'Carbon dioxide: the lines come from the reference equations of Span and Wagner (1996).', salt: 'Salt (NaCl) and water at normal air pressure, from published equations for the freezing line and the solubility. Below 0.1 °C the solid salt holds water (hydrohalite, NaCl·2H2O).', eut: 'Two made-up metals. Change their numbers under "The two metals".', iso: 'Two made-up metals that mix fully, drawn with the ideal solution model. Change their numbers under "The two metals".' };
GM.KIND.phase = {
  nums: () => [1, 2],
  open: ['phKind', 'phMetals', 'size'],
  numX: () => true, whole: () => false, variant: S => baseOf(S.o), layers, scale: ['arSize', 'lnSize', 'ptLab', 'phMs', 'stSize', 'stTextSize', 'tieW'], layouts: { rows: 'Three columns: name, x, y' }, stay: ['phKind', 'tUnit', 'pUnit', 'phA', 'phB', 'phTA', 'phTB', 'phTE', 'phXE', 'phSA', 'phSB', 'phSA0', 'phSB0', 'phHA', 'phHB', 'phTL', 'phBL', 'phBS', 'phBV', 'stX', 'stY', 'stText', 'stShow'],
  groups: S => ['phKind', ...(metal(S.o) ? ['phMetals'] : []), 'size', 'title', 'phAreas', 'series', 'phNames', 'phPoints', 'phState', 'xaxis', 'yaxis', 'axtext', 'lines', 'grid', 'legend', 'marks'], hide: () => ['yRoom'], titles: () => ({ series: 'Lines: colour, width, style' }),
  hint: () => 'Click any part to change it. Drag a name or the red point to move it.', about: S => ABOUT[S.o.phKind] || '', textHint: () => 'Three columns: name, x, y. Rows with one name make a line, a single row makes a point, and "area: Liquid" names the area around that place. Paste from Excel, or drop a file here.',
  serItems: () => [GM.ui.str('name', 'Name'), GM.ui.col('col', 'Colour'), GM.ui.num('w', 'Line width', 0, 10, .1, 'pt'), GM.ui.sel('dash', 'Line style', GM.DASHES), GM.ui.num('op', 'Strength', 5, 100, 1, '%'), { k: 'lab', t: 'Name on the line', y: 'chk' }, GM.ui.aut('at', 'Name at, % of the line')],
  load: S => {
    const o = S.o; if (made(o)) S.text = [pure(o) ? ['name', `temperature (${TU[o.tUnit].n})`, `pressure (${o.pUnit})`] : ['name', `% ${salty(o) ? 'salt' : o.phB}`, 'temperature (°C)'], ...(pure(o) ? pureRows(o) : salty(o) ? saltRows() : metalRows(o))].map(q => q.join('\t')).join('\n');
    const d = parse(S.text), old = S.series || []; S.series = d.lines.map((l, i) => old[i] && !d.lines.some(q => q.name === old[i].src) && !old.some(q => q.src === l.name) ? { ...old[i], src: l.name, name: '' } : old.find(q => q.src === l.name)).map((s, i) => s || null);
    S.series = d.lines.map((l, i) => { const dim = /border|solvus/i.test(l.name), s = { col: GM.palette(S.pal, d.lines.length)[i], w: 1.5, dash: /border/i.test(l.name) ? 'dash' : 'solid', op: 100, mark: 'none', ms: 4, every: 10, fill: 0, on: true, lab: !/border/i.test(l.name), at: null, ...(dim ? { w: 1.1 } : {}), ...(S.series[i] || {}) }; return { ...s, name: s.src === l.name && s.name ? s.name : l.name, src: l.name }; });
    const match = (list, names, make) => names.map((n, i) => ({ ...make(n, i), ...((list || []).find(q => q.src === n) || {}), src: n }));
    S.regs = match(S.regs, d.areas.map(a => a.name), (n, i) => ({ name: n, col: tint(S, i, d.areas.length), on: true, x: null, y: null })); S.pts = match(S.pts, d.points.map(p => p.name), n => ({ name: n, on: true, dx: null, dy: null }));
    GM.data = Object.assign(d.lines, { points: d.points, areas: d.areas }); S.note = d.note; S.u = unit(o); return { series: d.lines, note: d.note };
  },
  /* a typed or pasted table is the viewer's own: the page stops computing */
  own: (S, was, D) => { const o = S.o; if (!made(o)) return; const set = new Set(S.text.split('\n')), a = was.split('\n'), edit = a.filter(l => set.has(l)).length > a.length / 2; if (edit) freeze(o); else LIM.forEach(k => { o[k] = null; }); o.phKind = pure(o) ? 'pt' : 'tx'; },
  changed: (S, k) => {
    const o = S.o, u = S.u || unit(o);
    if (k === 'phKind') {
      const now = o.phKind, own = !made(o), old = { ...o, phKind: u.k };
      if (!own || press(old) !== press(o)) { Object.assign(o, VAR[baseOf(o)].o); S.regs = S.pts = S.series = []; S.sample = !own; if (own) { GM.load(S); freeze(o); } } else if (made(old)) { o.phKind = u.k; freeze(o); S.sample = false; }
      o.phKind = now; return true;                                                          /* own data start from the lines that are there */
    }
    if (k === 'tUnit' || k === 'pUnit') { const x = v => v == null ? null : +TU[o.tUnit].f(TU[u.t].b(v)).toPrecision(5), y = v => v == null ? null : +(v * PU[u.p] / PU[o.pUnit]).toPrecision(5), [q, w] = titles(o); if (k === 'tUnit') { ['xMin', 'xMax', 'stX'].forEach(n => { o[n] = x(o[n]); }); o.xStep = null; S.regs.forEach(g => { g.x = x(g.x); }); } else { ['yMin', 'yMax', 'stY'].forEach(n => { o[n] = y(o[n]); }); S.regs.forEach(g => { g.y = y(g.y); }); } if (o.xTitle === u.x) o.xTitle = q; if (o.yTitle === u.y) o.yTitle = w; return true; }
    if (k === 'phB' && o.xTitle === u.x) o.xTitle = titles(o)[0]; if (k === 'arSet') { S.regs.forEach((g, i) => { g.col = tint(S, i); }); return false; }
    return made(o) && (LIM.includes(k) || (/^ph[A-Z]/.test(k) && !/^phM/.test(k)));
  },
  safe: (S, p, { list, s400, fin }) => { const n = v => fin(v) ? v : null; S.regs = list(p.regs).slice(0, 60).map(q => ({ src: s400(q.src), name: s400(q.name), col: /^#[0-9a-f]{6}$/i.test(q.col) ? q.col : '#e2e5ea', on: q.on !== false, x: n(q.x), y: n(q.y) })); S.pts = list(p.pts).slice(0, 60).map(q => ({ src: s400(q.src), name: s400(q.name), on: q.on !== false, dx: n(q.dx), dy: n(q.dy) })); },
  custom: {
    phAreas: (S, D, open) => { const { row, str, col, aut } = GM.ui, it = [str('name', 'Name'), col('col', 'Colour'), { k: 'on', t: 'Write the name', y: 'chk' }, aut('x', 'Name at, horizontal'), aut('y', 'Name at, vertical')];
      return (made(S.o) ? '' : '<div class="btns"><button data-act="area">Name the areas that have no name</button></div>') + S.regs.map((g, i) => `<details class="sub" data-sub="r${i}"${open.has('r' + i) ? ' open' : ''}><summary><i class="dot" style="background:${esc(g.col)}"></i>${esc(GM.plain(g.name))}</summary><div data-list="regs" data-i="${i}">${it.map(t => row(t, g[t.k], `r${i}${t.k}`)).join('')}</div></details>`).join('') + '<div class="btns"><button data-act="tidy">Put all names back in place</button></div>'; },
    phPoints: (S, D, open) => { const { row, str } = GM.ui; return !S.o.ptShow ? '' : S.pts.map((g, i) => `<details class="sub" data-sub="p${i}"${open.has('p' + i) ? ' open' : ''}><summary>${esc(GM.plain(g.name))}</summary><div data-list="pts" data-i="${i}">${[str('name', 'Name'), { k: 'on', t: 'Show it', y: 'chk' }].map(t => row(t, g[t.k], `p${i}${t.k}`)).join('')}</div></details>`).join(''); },
  },
  act: (S, a, d, D) => {
    if (a === 'tidy') { S.regs.forEach(g => { g.x = g.y = null; }); S.pts.forEach(g => { g.dx = g.dy = null; }); S.series.forEach(s => { s.at = null; }); return 'paint'; }
    if (a === 'area') { const g = D.lay?.F.geo; if (!g) return ''; let n = S.regs.length; g.faces.filter(f => f.reg < 0 && f.area > 60).forEach(f => { const q = roomiest(f, g.segs, 10, 6, D.P.w, D.P.h), [x, y] = g.val(q.x, q.y); S.text = S.text.trimEnd() + `\narea: Area ${++n}\t${+x.toPrecision(5)}\t${+y.toPrecision(5)}`; }); return 'load'; }
  },
  drag: (S, D, h, p) => {
    const [k, i] = h.split(':'), g = D.lay.F.geo, P = D.P, val = (x, y) => g.val(Math.min(Math.max(x - P.x, 0), P.w), Math.min(Math.max(y - P.y, 0), P.h)).map(v => +v.toPrecision(5));
    if (k === 'reg') { const t = D.lay.F.areas.find(a => a.i === +i), z = S.o.arSize, y0 = t.y - z * .35 + (t.l.length - 1) * z * .6, dx = t.x - p.x, dy = y0 - p.y; return { move: q => { [S.regs[i].x, S.regs[i].y] = val(q.x + dx, q.y + dy); } }; }
    if (k === 'pt') { const t = D.lay.F.pts.find(a => a.i === +i), a = t.dx - p.x, b = t.dy - S.o.ptLab * .92 - p.y; return { move: q => { S.pts[i].dx = +(q.x + a).toFixed(1); S.pts[i].dy = +(q.y + b).toFixed(1); } }; }
    if (k === 'state') return { move: q => { [S.o.stX, S.o.stY] = val(q.x, q.y).map(v => +v.toPrecision(4)); } }; return null;
  },
  check: (S, D) => ({ lever: GM.lever(S, D.C), fills: D.lay.F.fills.map(f => ({ n: GM.data.areas[f.i].name, p: f.pts })), ways: isNum(S.o.stX) ? [GM.phaseWay(S, D.C, 1, S.o.stY), GM.phaseWay(S, D.C, 0, S.o.stX)] : [], lines: GM.data.map(l => ({ name: l.name, x: l.x, y: l.y })), points: GM.data.points }),
  tip: (S, D, p) => { const g = D.lay.F.geo, [x, y] = g.val(p.x - D.P.x, p.y - D.P.y), n = g.name(x, y), o = S.o; return (n ? `<b>${GM.ui.rt(n)}</b>` : '') + units(o).map((u, i) => `<span>${nice([x, y][i])}${esc(u)}</span>`).join(''); },
  read: (S, D) => {
    const o = S.o, { rt, tbl } = GM.ui, C = D.C, [ux, uy] = units(o).map(esc), ok = isNum(o.stX) && isNum(o.stY) && o.stX >= C.x0 && o.stX <= C.x1 && C.f(o.stY) >= C.v0 && C.f(o.stY) <= C.v1, nm = n => n ? `<b>${rt(n)}</b>` : 'an area without a name';
    const pts = GM.data.points.length ? tbl(['Special point', pure(o) ? 'Temperature' : press(o) ? 'Horizontal value' : 'Composition', pure(o) ? 'Pressure' : press(o) ? 'Vertical value' : 'Temperature'], GM.data.points.map((p, i) => [rt(S.pts[i].name), (pure(o) ? temp : nice)(p.x) + ux, nice(p.y) + uy])) : '';
    let h = press(o) ? '<p>Each area is one phase. On a line, two phases exist side by side. At the triple point, three do. The boiling line ends at the critical point: beyond it, liquid and gas can no longer be told apart.</p>' : salty(o) ? '<p>Each area shows what salt and water become at that mixture and temperature. Between the freezing line and the solubility line everything is liquid. Below the eutectic line everything is solid. In an area named with a plus sign, two phases exist together.</p>' : '<p>Each area shows which phases are stable at that composition and temperature. Above the liquidus everything is liquid, below the solidus everything is solid. In an area named with a plus sign, two phases exist together.</p>';
    if (ok) {
      const here = D.lay.F.geo.name(o.stX, o.stY); h += `<p>The state point is at ${nice(o.stX)}${ux} and ${nice(o.stY)}${uy}: ${nm(here)}. Drag it on the graph to read another place.</p>`;
      if (press(o)) {
        const verb = (a, b) => ({ 'Solid>Liquid': 'it melts', 'Liquid>Gas': 'it boils', 'Solid>Gas': 'it sublimes, straight from solid to gas', 'Gas>Solid': 'it turns solid', 'Gas>Liquid': 'it condenses', 'Liquid>Solid': 'it freezes', 'Solid>Supercritical': 'it melts into a supercritical fluid' }[`${a}>${b}`] || 'it changes');
        const way = (axis, v) => GM.phaseWay(S, C, axis, v), say = (w, u) => w.length < 2 ? `It stays ${nm(w[0]?.n)} over the whole range shown.` : `It starts as ${nm(w[0].n)}. ` + w.slice(1).map((q, i) => `At ${pure(o) && u === ux ? temp(q.a) : nice(q.a)}${u} ${verb(GM.plain(w[i].n), GM.plain(q.n))}: ${nm(q.n)}.`).join(' ');
        h += tbl(['Way', 'What happens'], [[`Heating at ${nice(o.stY)}${uy}, from left to right`, say(way(1, o.stY), ux)], [`More pressure at ${nice(o.stX)}${ux}, from bottom to top`, say(way(0, o.stX), uy)]]);
      } else {
        const w = GM.phaseWay(S, C, 0, o.stX).reverse(), l = GM.lever(S, C);
        h += `<p>Cooling this ${salty(o) ? 'mixture' : 'alloy'} from the top of the graph:</p>` + tbl(['From', 'To', 'Phases'], w.map(q => [nice(q.b) + uy, nice(q.a) + uy, nm(q.n)]));
        if (l) h += `<p>Lever rule at ${nice(o.stY)}${uy}: the tie line ends at ${nice(l.a)}${ux} (${rt(l.l)}) and ${nice(l.b)}${ux} (${rt(l.r)}). These are the compositions of the two phases. The share of a phase is the length of the tie line on the <em>other</em> side of the state point:</p>` + tbl(['Phase', 'Its composition', `Share of the ${salty(o) ? 'mixture' : 'alloy'}`], [[rt(l.l), nice(l.a) + ux, `(${nice(l.b)} − ${nice(o.stX)}) / (${nice(l.b)} − ${nice(l.a)}) = <b>${fmt(l.fl * 100, 1)} %</b>`], [rt(l.r), nice(l.b) + ux, `(${nice(o.stX)} − ${nice(l.a)}) / (${nice(l.b)} − ${nice(l.a)}) = <b>${fmt(l.fr * 100, 1)} %</b>`]]);
        else h += '<p>Move the state point into an area with two phases, and the page works out how much of each there is.</p>';
      }
    }
    h += pts; if (o.phKind === 'water') h += '<p>The melting line of water leans to the left, so pressure lowers the melting point of ice. In most substances, carbon dioxide among them, it leans to the right.</p>'; if (o.phKind === 'co2') h += '<p>The triple point lies above normal air pressure. That is why dry ice never melts in a room: it turns straight into gas.</p>'; if (salty(o)) h += '<p>The ice is pure water, so the liquid that is left gets saltier with every bit of ice. Below the eutectic point no salt water stays liquid: salt on a colder road does not melt the ice.</p>';
    return h;
  },
};
GM.TOOLS['phase-diagram'] = { card: S => { S.o.ptVals = false; }, name: 'Phase diagram', kind: 'phase', blurb: 'Water, carbon dioxide, salt and water, or two metals mixed: which phase is stable.', about: ABOUT.water, o: {}, pal: 'ink', variants: VAR, start: S => { S.regs = []; S.pts = []; } };
}
