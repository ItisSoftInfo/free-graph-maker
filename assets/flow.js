/* BPMN diagram: a table of steps becomes a process with lanes, events, tasks, gateways and connectors. */
{
const { make: { N, C, B, L, T }, r, esc } = GM;
const TYPES = {
  start: ['Start event', 'event', 'start'], 'message start': ['Message start event', 'event', 'start', 'mail'], 'timer start': ['Timer start event', 'event', 'start', 'clock'], timer: ['Timer event', 'event', 'mid', 'clock'], message: ['Message event', 'event', 'mid', 'mail'], end: ['End event', 'event', 'end'], 'message end': ['Message end event', 'event', 'end', 'sent'], stop: ['Terminate end event', 'event', 'end', 'stop'],
  task: ['Task', 'task'], 'user task': ['User task', 'task', '', 'user'], 'manual task': ['Manual task', 'task', '', 'hand'], 'service task': ['Service task', 'task', '', 'gear'], 'send task': ['Send task', 'task', '', 'sent'], 'receive task': ['Receive task', 'task', '', 'mail'], 'script task': ['Script task', 'task', '', 'script'], subprocess: ['Subprocess', 'task', '', 'plus'],
  exclusive: ['Exclusive gateway', 'gate', 'x'], parallel: ['Parallel gateway', 'gate', '+'], inclusive: ['Inclusive gateway', 'gate', 'o'], data: ['Data object', 'data'], note: ['Text annotation', 'note'],
};
const MEAN = { start: 'The process begins here.', 'message start': 'A message starts the process.', 'timer start': 'A date or time starts the process.', timer: 'The process waits for a moment in time.', message: 'The process waits for a message.', end: 'This way through the process ends here.', 'message end': 'The process ends by sending a message.', stop: 'Everything stops here, all other ways too.', task: 'One piece of work.', 'user task': 'A person does this with a computer.', 'manual task': 'A person does this by hand.', 'service task': 'Software does this without a person.', 'send task': 'A message is sent.', 'receive task': 'The step waits for a message.', 'script task': 'A script runs.', subprocess: 'A process of its own, folded up.', exclusive: 'Exactly one way is taken.', parallel: 'All ways are taken at the same time; the closing one waits for all of them.', inclusive: 'One or more ways are taken.', data: 'Information that a step uses or makes.', note: 'A remark. It does not change the process.' };
const typeOf = t => { t = String(t || '').trim().toLowerCase().replace(/ (event|gateway)$/, ''); return Object.hasOwn(TYPES, t) ? t : { user: 'user task', manual: 'manual task', service: 'service task', send: 'send task', receive: 'receive task', script: 'script task', xor: 'exclusive', or: 'inclusive', and: 'parallel', gateway: 'exclusive', decision: 'exclusive', 'data object': 'data', annotation: 'note', 'text annotation': 'note', 'terminate end': 'stop', terminate: 'stop' }[t] || 'task'; }, kin = n => TYPES[n.type][1], link = n => kin(n) !== 'data' && kin(n) !== 'note';

/* ---------- the table: id, type, text, lane, next, place ---------- */
const HEAD = ['id', 'type', 'text', 'lane', 'next', 'place'];
const cells = text => { const l = String(text).replace(/\r/g, '').split('\n').filter(t => t.trim()); if (l.some(t => t.includes('\t'))) return l.map(t => t.split('\t').map(c => c.trim().replace(/^"(.*)"$/, '$1'))); return l.map(t => { const o = []; let c = '', q = false; for (const k of t) { if (k === '"') q = !q; else if (k === ',' && !q) { o.push(c.trim()); c = ''; } else c += k; } o.push(c.trim()); return o; }); };
const parse = text => {
  let q = cells(text); if (q[0] && /^(id|no\.?|number)$/i.test(q[0][0])) q = q.slice(1); const ids = new Set(), out = [];
  q.slice(0, 200).forEach(c => { const id = c[0]; if (!id || ids.has(id)) return; ids.add(id); const p = /^\s*(-?[\d.]+)\s*[,;]\s*(-?[\d.]+)\s*$/.exec(c[5] || ''); out.push({ id, type: typeOf(c[1]), text: c[2] || '', lane: c[3] || '', next: (c[4] || '').split(';').map(s => s.trim()).filter(Boolean).map(s => { const i = s.indexOf(':'); return i < 0 ? { to: s, label: '' } : { to: s.slice(0, i).trim(), label: s.slice(i + 1).trim() }; }), place: p ? [Math.min(Math.max(+p[1], 0), 60), Math.min(Math.max(+p[2], 0), 20)] : null }); });
  return out;
};
const write = n => [HEAD.join('\t'), ...n.map(s => [s.id, s.type, s.text, s.lane, s.next.map(e => e.to + (e.label ? ': ' + e.label : '')).join('; '), s.place ? s.place.join(', ') : ''].map(c => String(c).replace(/[\t\n]/g, ' ')).join('\t'))].join('\n');
const SAMPLE = `id	type	text	lane	next
1	start	Instrument needed	Student	2
2	user task	Fill in the request	Student	3
3	user task	Check training and calendar	Lab manager	4
4	exclusive	Trained and free?	Lab manager	5: no; 6: yes
5	user task	Suggest a course or a new date	Lab manager	2
6	parallel		Lab manager	7; 8
7	manual task	Read the safety sheet	Student	9
8	manual task	Prepare the instrument	Technician	9
9	parallel		Technician	10
10	manual task	Take the measurements	Student	11
11	manual task	Clean the instrument	Technician	12
12	end	Instrument is back	Technician	
13	data	Request form	Student	2`;

/* ---------- places: columns by the longest way from the start, rows inside each lane ---------- */
const arrange = nodes => {
  const by = new Map(nodes.map(n => [n.id, n])), flow = nodes.filter(link), out = n => n.next.map(e => by.get(e.to)).filter(m => m && link(m) && m !== n), state = new Map(), back = new Set();
  const walk = n => { state.set(n, 1); out(n).forEach(m => { if (state.get(m) === 1) back.add(n.id + '>' + m.id); else if (!state.has(m)) walk(m); }); state.set(n, 2); }; [...flow.filter(n => TYPES[n.type][2] === 'start'), ...flow].forEach(n => { if (!state.has(n)) walk(n); });
  const col = new Map(flow.map(n => [n, 0])); for (let k = 0; k < flow.length; k++) { let moved = false; flow.forEach(n => out(n).forEach(m => { if (!back.has(n.id + '>' + m.id) && col.get(m) < col.get(n) + 1) { col.set(m, col.get(n) + 1); moved = true; } })); if (!moved) break; }
  const lanes = [...new Set(nodes.map(n => n.lane))], used = new Set(), pos = new Map(), take = (n, c, want) => { for (let d = 0; d < 40; d++) for (const w of d ? [want + d, want - d] : [want]) if (w >= 0 && !used.has(`${n.lane}|${c}|${w}`)) { used.add(`${n.lane}|${c}|${w}`); return w; } return 0; };
  /* steps of one column: first the ones named first by the step before, so the first way out runs straight on */
  const turn = n => Math.min(...flow.map((m, i) => { const k = back.has(m.id + '>' + n.id) ? -1 : m.next.findIndex(e => e.to === n.id); return k < 0 ? 1e6 : k * 1e3 + i; }));
  [...flow].sort((a, b) => col.get(a) - col.get(b) || turn(a) - turn(b)).forEach(n => { const p = flow.filter(m => out(m).includes(n) && pos.has(m) && m.lane === n.lane).sort((a, b) => col.get(b) - col.get(a))[0]; pos.set(n, [col.get(n), take(n, col.get(n), p ? Math.round(pos.get(p)[1]) : 0)]); });
  nodes.filter(n => !link(n)).forEach(n => { const m = by.get(n.next[0]?.to) || nodes.find(q => q.next.some(e => e.to === n.id)), p = m && pos.get(m), c = p ? p[0] : 0; pos.set(n, [c, take(n, c, p && m.lane === n.lane ? p[1] + 1 : 0)]); });
  return { lanes, back, at: n => n.place || pos.get(n) };
};
const memo = {};
const layout = S => {
  const o = S.o, nodes = GM.data.nodes, A = arrange(nodes), P = new Map(nodes.map(n => [n, A.at(n)])), size = n => ({ event: [o.flEv, o.flEv], gate: [o.flGate, o.flGate], task: [o.flW, o.flH], data: [o.flEv * .85, o.flEv * 1.1], note: [o.flW, o.flH * .8] }[kin(n)]);
  const cols = Math.floor(Math.max(0, ...nodes.map(n => P.get(n)[0]))) + 1, need = n => kin(n) === 'task' || kin(n) === 'note' ? o.flW : Math.max(size(n)[0], Math.min(o.flW * .74, 62), ...(kin(n) === 'gate' ? n.next.map(e => o.flGate + 2 * (GM.width(GM.plain(e.label), o.flLT, o.font) + o.flArr + 8 - o.flGX)) : [])), cw = Array.from({ length: cols }, (_, c) => Math.max(...nodes.filter(n => Math.abs(P.get(n)[0] - c) < .5).map(need), 0) || o.flW * .6), edge = [0]; cw.forEach(w => edge.push(edge[edge.length - 1] + w + o.flGX)); const mid = cw.map((w, i) => (edge[i] + edge[i + 1]) / 2);
  const named = A.lanes.some(Boolean), pn = o.flPool ? o.flPS * 1.9 : 0, ln = named ? o.flLS * 1.9 : 0, left = pn + ln, xOf = c => { const k = Math.min(Math.max(Math.floor(c), 0), cols - 1); return left + (k >= cols - 1 ? mid[cols - 1] + (c - cols + 1) * (o.flW + o.flGX) : mid[k] + (c - k) * (mid[k + 1] - mid[k])); }, cOf = x => { x -= left; if (x <= mid[0] || cols === 1) return Math.max(0, (x - mid[0]) / (o.flW + o.flGX)); let k = 0; while (k < cols - 1 && x > mid[k + 1]) k++; return k >= cols - 1 ? cols - 1 + (x - mid[cols - 1]) / (o.flW + o.flGX) : k + (x - mid[k]) / (mid[k + 1] - mid[k]); };
  const rh = o.flH + o.flGY, pad = o.flGY * .35, lanes = []; let y = 0; A.lanes.forEach(l => { const m = Math.max(0, ...nodes.filter(n => n.lane === l).map(n => P.get(n)[1])), h = (m + 1) * rh + 2 * pad; lanes.push({ l, y, h, i: lanes.length }); y += h; });
  const W = Math.max(left + edge[cols], ...nodes.map(n => xOf(P.get(n)[0]) + need(n) / 2 + o.flGX / 2)), H = y, box = nodes.map((n, i) => { const [c, q] = P.get(n), l = lanes.find(t => t.l === n.lane), [w, h] = size(n); return { n, i, w, h, x: xOf(c), y: l.y + pad + (q + .5) * rh, c, q }; });
  return { box, lanes, W, H, left, pn, ln, named, edge: edge.map(e => e + left), rh, pad, A, cOf, colsX: mid.map(m => m + left) };
};

/* ---------- connectors: the cheapest way along a net of lines between the shapes ---------- */
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const routes = (S, Q) => {
  const o = S.o, by = new Map(Q.box.map(b => [b.n.id, b])), t = Math.min(o.flGX, o.flGY) * .24, uniq = a => { a = a.filter(v => isFinite(v)).sort((p, q) => p - q); return a.filter((v, i) => !i || v - a[i - 1] > .8); };
  const xs = uniq([...Q.box.map(b => b.x), ...Q.edge.flatMap(e => [e, e - t, e + t]), ...Q.box.flatMap(b => [b.x - b.w / 2 - 12, b.x + b.w / 2 + 12])]), rowY = Q.lanes.flatMap(l => Array.from({ length: Math.round((l.h - 2 * Q.pad) / Q.rh) + 1 }, (_, k) => l.y + Q.pad + k * Q.rh)), ys = uniq([...Q.box.map(b => b.y), ...rowY.flatMap(e => [e, e - t, e + t]), ...Q.box.flatMap(b => [b.y - b.h / 2 - 10, b.y + b.h / 2 + 10])]).filter(y => y > 1 && y < Q.H - 1), nx = xs.length, ny = ys.length;
  const solid = Q.box.map(b => [b.x - b.w / 2 - 3, b.x + b.w / 2 + 3, b.y - b.h / 2 - 3, b.y + b.h / 2 + 3]), soft = Q.box.filter(b => b.lab).map(b => b.lab), cross = (l, a, b, c, d) => l.some(s => s[0] < b && s[1] > a && s[2] < d && s[3] > c);
  const H = new Float32Array(nx * ny), V = new Float32Array(nx * ny), uh = new Uint8Array(nx * ny), uv = new Uint8Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i < nx - 1) H[k] = cross(solid, xs[i], xs[i + 1], ys[j] - .1, ys[j] + .1) ? 1e9 : cross(soft, xs[i], xs[i + 1], ys[j] - .1, ys[j] + .1) ? 45 : 0; if (j < ny - 1) V[k] = cross(solid, xs[i] - .1, xs[i] + .1, ys[j], ys[j + 1]) ? 1e9 : cross(soft, xs[i] - .1, xs[i] + .1, ys[j], ys[j + 1]) ? 45 : 0; }
  const ix = v => xs.findIndex(x => Math.abs(x - v) <= .81), iy = v => ys.findIndex(y => Math.abs(y - v) <= .81), ports = new Map(), use = (b, p, k) => { const q = `${b.i}|${p}`; ports.set(q, (ports.get(q) || '') + k); };
  const port = (b, p) => { const [dx, dy] = DIR[p], x = b.x + dx * b.w / 2, y = b.y + dy * b.h / 2; let i = ix(b.x), j = iy(b.y); if (i < 0 || j < 0) return null; if (dx) { i = dx > 0 ? xs.findIndex(v => v > x + 4) : xs.findLastIndex(v => v < x - 4); if (i < 0) return null; } else { j = dy > 0 ? ys.findIndex(v => v > y + 4) : ys.findLastIndex(v => v < y - 4); if (j < 0) return null; } const lo = Math.min(x, xs[i]), hi = Math.max(x, xs[i]), a = Math.min(y, ys[j]), c = Math.max(y, ys[j]); if (cross(solid.filter((_, q) => q !== b.i), lo - .1, hi + .1, a - .1, c + .1)) return null; return { x, y, i, j, d: Math.abs(x - xs[i]) + Math.abs(y - ys[j]) }; };
  const all = Q.box.flatMap(b => b.n.next.map(e => ({ a: b, b: by.get(e.to), label: e.label })).filter(e => e.b && e.b !== b)), rank = e => Q.A.back.has(e.a.n.id + '>' + e.b.n.id) ? 1e6 : Math.abs(e.a.x - e.b.x) + 2 * Math.abs(e.a.y - e.b.y);
  return all.sort((p, q) => rank(p) - rank(q)).map(e => {
    const loose = !link(e.a.n) || !link(e.b.n), { a, b } = e, gate = kin(a.n) === 'gate', out = loose ? [0, 0, 0, 0] : gate ? [0, 14, 70, 26] : [0, 34, 80, 34], inn = loose ? [0, 0, 0, 0] : kin(b.n) === 'gate' ? [70, 14, 0, 20] : [80, 28, 0, 28], n = nx * ny * 4, cost = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), heap = [], goal = new Map();
    const push = (c, s) => { heap.push([c, s]); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
    const busy = (q, p, k) => { const u = ports.get(`${q.i}|${p}`) || ''; return u.includes(k === 'o' ? 'i' : 'o') ? 60 : k === 'o' && u ? 70 : u ? 6 : 0; }, S0 = [], G0 = [];
    for (let p = 0; p < 4; p++) { const s = port(a, p); if (s) { const id = (s.j * nx + s.i) * 4 + p, c = s.d + out[p] + busy(a, p, 'o'); S0[p] = s; if (c < cost[id]) { cost[id] = c; from[id] = -2 - p; push(c, id); } } const g = port(b, p); if (g) { G0[p] = g; goal.set((g.j * nx + g.i) * 4 + (p + 2) % 4, [g.d + inn[p] + busy(b, p, 'i'), p]); } }
    let best = null; while (heap.length) { const [c, s] = pop(); if (c > cost[s]) continue; if (best && c >= best.c) break; const g = goal.get(s); if (g && (!best || c + g[0] < best.c)) best = { c: c + g[0], s, p: g[1] };
      const d = s & 3, k = s >> 2, i = k % nx, j = (k - i) / nx; for (let q = 0; q < 4; q++) { if (q === (d + 2) % 4) continue; const u = i + DIR[q][0], v = j + DIR[q][1]; if (u < 0 || v < 0 || u >= nx || v >= ny) continue; const h = DIR[q][0] !== 0, m = h ? j * nx + Math.min(i, u) : Math.min(j, v) * nx + i, w = h ? H[m] : V[m]; if (w >= 1e9) continue; const z = v * nx + u, c2 = c + Math.abs(xs[u] - xs[i]) + Math.abs(ys[v] - ys[j]) + (q !== d ? 26 : 0) + w + (h ? uh[m] : uv[m]) * 70 + ((h ? uv[z] : uh[z]) ? 9 : 0), id = z * 4 + q; if (c2 < cost[id]) { cost[id] = c2; from[id] = s; push(c2, id); } } }
    let pts; if (best) { const way = []; let s = best.s; while (s >= 0) { way.push(s >> 2); if (from[s] < 0) { e.pa = -2 - from[s]; break; } s = from[s]; } way.reverse(); e.pb = best.p; for (let q = 1; q < way.length; q++) { const m = way[q - 1], w = way[q]; if (Math.abs(m - w) === 1) uh[Math.min(m, w)]++; else uv[Math.min(m, w)]++; } use(a, e.pa, 'o'); use(b, e.pb, 'i'); pts = [[S0[e.pa].x, S0[e.pa].y], ...way.map(w => [xs[w % nx], ys[Math.floor(w / nx)]]), [G0[e.pb].x, G0[e.pb].y]]; }
    else { const right = b.x >= a.x; e.pa = right ? 0 : 2; e.pb = right ? 2 : 0; pts = [[a.x + (right ? 1 : -1) * a.w / 2, a.y], [b.x - (right ? 1 : -1) * b.w / 2, b.y]]; }
    pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > .05); for (let i = pts.length - 2; i > 0; i--) { const [p, q, w] = [pts[i - 1], pts[i], pts[i + 1]]; if ((Math.abs(p[0] - q[0]) < .85 && Math.abs(q[0] - w[0]) < .85) || (Math.abs(p[1] - q[1]) < .85 && Math.abs(q[1] - w[1]) < .85)) pts.splice(i, 1); }
    /* nearly level pieces become exactly level */
    for (let i = 1; i < pts.length - 1; i++) { const p = pts[i - 1], q = pts[i]; if (Math.abs(p[0] - q[0]) < .85) q[0] = p[0]; else if (Math.abs(p[1] - q[1]) < .85) q[1] = p[1]; } const z = pts.length - 1; if (z > 1) { if (Math.abs(pts[z][0] - pts[z - 1][0]) < .85) pts[z - 1][0] = pts[z][0]; else if (Math.abs(pts[z][1] - pts[z - 1][1]) < .85) pts[z - 1][1] = pts[z][1]; }
    return { ...e, pts, loose, open: loose && (kin(a.n) === 'data' || kin(b.n) === 'data') };
  });
};

/* ---------- small pictures inside the shapes: lines and circles in a square of side 1 ---------- */
const gear = () => { const p = []; for (let i = 0; i < 8; i++) for (const [d, R] of [[-.17, .34], [-.11, .47], [.11, .47], [.17, .34]]) { const a = (i + d * 1.6) * Math.PI / 4; p.push([+(.5 + R * Math.cos(a)).toFixed(3), +(.5 + R * Math.sin(a)).toFixed(3)]); } return p; };
const ICON = {
  user: [{ c: [.5, .28, .19] }, { p: [[.14, .92], [.14, .74], [.3, .56], [.7, .56], [.86, .74], [.86, .92]], z: 1 }], hand: [{ p: [[.05, .42], [.4, .14], [.52, .2], [.4, .36], [.95, .36], [.95, .49], [.62, .49], [.92, .49], [.92, .62], [.62, .62], [.86, .62], [.86, .75], [.6, .75], [.78, .75], [.78, .88], [.3, .88], [.05, .7]], z: 1 }], gear: [{ p: gear(), z: 1 }, { c: [.5, .5, .15] }],
  mail: [{ p: [[.06, .2], [.94, .2], [.94, .8], [.06, .8]], z: 1 }, { p: [[.06, .2], [.5, .55], [.94, .2]] }], sent: [{ p: [[.06, .24], [.06, .8], [.94, .8], [.94, .24], [.5, .58]], z: 1, f: 1 }, { p: [[.1, .16], [.9, .16], [.5, .47]], z: 1, f: 1 }], script: [{ p: [[.2, .08], [.86, .08], [.74, .3], [.86, .55], [.74, .92], [.1, .92], [.22, .55], [.1, .3]], z: 1 }, { p: [[.3, .32], [.62, .32]] }, { p: [[.32, .52], [.68, .52]] }, { p: [[.3, .72], [.62, .72]] }],
  clock: [{ c: [.5, .5, .46] }, { p: [[.5, .2], [.5, .5], [.72, .62]] }], stop: [{ c: [.5, .5, .5], f: 1 }], plus: [{ p: [[.08, .08], [.92, .08], [.92, .92], [.08, .92]], z: 1 }, { p: [[.5, .25], [.5, .75]] }, { p: [[.25, .5], [.75, .5]] }],
};
const icon = (k, x, y, z, col, w) => (ICON[k] || []).map(q => { const at = `fill="${q.f ? esc(col) : 'none'}" stroke="${q.f ? 'none' : esc(col)}" stroke-width="${r(w)}" stroke-linejoin="round" stroke-linecap="round"`; return q.c ? `<circle cx="${r(x + q.c[0] * z)}" cy="${r(y + q.c[1] * z)}" r="${r(q.c[2] * z)}" ${at}/>` : `<path d="M${q.p.map(p => r(x + p[0] * z) + ' ' + r(y + p[1] * z)).join('L')}${q.z ? 'Z' : ''}" ${at}/>`; }).join('');
const look = (o, n) => { const [, k, s] = TYPES[n.type]; return k === 'task' ? [o.flTaskF, o.flTaskL] : k === 'gate' ? [o.flGateF, o.flGateL] : k === 'event' ? (s === 'start' ? [o.flStartF, o.flStartL] : s === 'end' ? [o.flEndF, o.flEndL] : [o.flMidF, o.flMidL]) : [o.flDataF, o.flDataL]; };
/* a bent line with round corners */
const bent = (p, R) => { let d = `M${r(p[0][0])} ${r(p[0][1])}`; for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(R, la / 2, lc / 2); if (q < .1) { d += `L${r(b[0])} ${r(b[1])}`; continue; } d += `L${r(b[0] + (a[0] - b[0]) / la * q)} ${r(b[1] + (a[1] - b[1]) / la * q)}Q${r(b[0])} ${r(b[1])} ${r(b[0] + (c[0] - b[0]) / lc * q)} ${r(b[1] + (c[1] - b[1]) / lc * q)}`; } const e = p[p.length - 1]; return d + `L${r(e[0])} ${r(e[1])}`; };

const draw = S => {
  const o = S.o, nodes = GM.data.nodes; if (!nodes.length) return { ...GM.sheet(S, 200, 80, ''), empty: true };
  const { txt, G, line, dash } = GM.el, wid = (t, z, b) => GM.width(t, z, o.font, b), Q = layout(S), sg = o.flLab, F = { texts: [], flows: [], heads: [] };
  /* text under or over events and gateways: its place is kept free where possible */
  Q.box.forEach(b => { const k = kin(b.n); if (k === 'task' || k === 'note' || !b.n.text) return; b.wrap = GM.wrap(b.n.text, Math.max(58, o.flW * .8), sg, o.font); b.lw = Math.max(...b.wrap.map(t => wid(t, sg))); b.lh = b.wrap.length * sg * 1.15; b.side = k === 'gate' ? 'top' : 'bottom'; b.lab = b.side === 'top' ? [b.x - b.lw / 2, b.x + b.lw / 2, b.y - b.h / 2 - 3 - b.lh, b.y - b.h / 2 - 2] : [b.x - b.lw / 2, b.x + b.lw / 2, b.y + b.h / 2 + 2, b.y + b.h / 2 + 3 + b.lh]; });
  const R = routes(S, Q), taken = new Set(R.flatMap(e => [`${e.a.i}|${e.pa}`, `${e.b.i}|${e.pb}`]));
  let q = '', fr = '';
  if (Q.named || o.flPool) {
    const nm = (t, x, y, h, z, b, id) => { const s = Math.min(z, z * (h - 6) / (wid(t, z, b) || 1)); F.heads.push({ x: x + s * .35, y: y + h / 2, t, z: s, b }); return txt(S, x + s * .35, y + h / 2, t, { size: s, col: o.flHC, bold: b, anchor: 'middle', rot: 90 }).replace('<text', `<text${id}`); };
    Q.lanes.forEach(l => { const s = S.series[l.i], f = s && s.on ? GM.mix(s.col, '#ffffff', o.flTint / 100) : '#ffffff'; l.fill = f; fr += `<g data-g="series" data-s="${l.i}"><rect x="${r(Q.pn)}" y="${r(l.y)}" width="${r(Q.W - Q.pn)}" height="${r(l.h)}" fill="${f}" stroke="${esc(o.flFC)}" stroke-width="${r(o.flFW)}"/>${Q.named ? line(Q.left, l.y, Q.left, l.y + l.h, o.flFC, o.flFW) + (s?.name ? nm(s.name, Q.pn + Q.ln / 2, l.y, l.h, o.flLS, true, '') : '') : ''}</g>`; });
    if (o.flPool) fr += `<g data-g="flPool"><rect x="0" y="0" width="${r(Q.pn)}" height="${r(Q.H)}" fill="#ffffff" stroke="${esc(o.flFC)}" stroke-width="${r(o.flFW)}"/>${nm(o.flPool, Q.pn / 2, 0, Q.H, o.flPS, true, '')}</g>`;
  }
  const said = new Set();
  R.forEach(e => {
    const p = e.pts.map(v => v.slice()), z = p.length - 1, d = Math.hypot(p[z][0] - p[z - 1][0], p[z][1] - p[z - 1][1]) || 1, ux = (p[z][0] - p[z - 1][0]) / d, uy = (p[z][1] - p[z - 1][1]) / d, h = Math.min(o.flArr, d * .8), tip = p[z].slice(); let head = '';
    if (!e.loose) { p[z] = [tip[0] - ux * h * .8, tip[1] - uy * h * .8]; e.head = [tip, [tip[0] - ux * h - uy * h * .42, tip[1] - uy * h + ux * h * .42], [tip[0] - ux * h + uy * h * .42, tip[1] - uy * h - ux * h * .42]]; head = `<path d="M${e.head.map(v => v.map(w => r(w)).join(' ')).join('L')}Z" fill="${esc(o.flLC)}"/>`; }
    else if (e.open) { e.head = [[tip[0] - ux * h - uy * h * .45, tip[1] - uy * h + ux * h * .45], tip, [tip[0] - ux * h + uy * h * .45, tip[1] - uy * h - ux * h * .45]]; head = `<path d="M${e.head.map(v => v.map(w => r(w)).join(' ')).join('L')}" fill="none" stroke="${esc(o.flLC)}" stroke-width="${r(o.flLW * .8)}"/>`; }
    e.line = p; let t = ''; if (e.label) { const s = e.pts[0], hor = Math.abs(e.pts[1][1] - s[1]) < .1, right = e.pts[1][0] >= s[0], down = e.pts[1][1] > s[1]; e.tx = hor ? (right ? s[0] + 3 : s[0] - 3 - wid(e.label, o.flLT)) : s[0] + 4; e.ty = hor ? s[1] - 3.5 : down ? s[1] + o.flLT * 1.05 : s[1] - 4;
      /* a second answer at the same corner stands beside the end of its own line */
      const at = `${e.a.i}|${e.pa}`, n = e.pts.length - 2, c = e.pts[n]; if (said.has(at) && n > 0) { const up = Math.abs(e.pts[n - 1][0] - c[0]) < .1; e.tx = up ? c[0] - 3.5 - wid(e.label, o.flLT) : c[0] + 4; e.ty = c[1] - 4; } said.add(at); t = txt(S, e.tx, e.ty, e.label, { size: o.flLT, col: o.flLTC }); }
    q += `<g data-g="flLines"><path d="${bent(p, o.flBend)}" fill="none" stroke="${esc(o.flLC)}" stroke-width="${r(e.loose ? o.flLW * .8 : o.flLW)}"${e.loose ? dash('dot', o.flLW * 1.3) : ''}/>${head}${t}</g>`;
  });
  Q.box.forEach(b => {
    const n = b.n, [, k, s, ic] = TYPES[n.type], [f, l] = look(o, n), at = (w = o.flLine) => `fill="${esc(f)}" stroke="${esc(l)}" stroke-width="${r(w)}"`; let g = '';
    if (k === 'event') { b.lw2 = s === 'end' ? o.flLine * o.flEndW : o.flLine; g = `<circle cx="${r(b.x)}" cy="${r(b.y)}" r="${r(b.w / 2 - b.lw2 / 2)}" ${at(b.lw2)}/>` + (s === 'mid' ? `<circle cx="${r(b.x)}" cy="${r(b.y)}" r="${r(b.w / 2 - o.flLine * 2.8)}" fill="none" stroke="${esc(l)}" stroke-width="${r(o.flLine)}"/>` : ''); if (ic) { const z = b.w * (ic === 'stop' ? .5 : .52); b.ic = [ic, b.x - z / 2, b.y - z / 2, z]; } }
    if (k === 'task') { g = `<rect x="${r(b.x - b.w / 2)}" y="${r(b.y - b.h / 2)}" width="${r(b.w)}" height="${r(b.h)}" rx="${r(Math.min(o.flRad, b.h / 2))}" ${at()}/>`; if (ic && o.flIcon) b.ic = ic === 'plus' ? [ic, b.x - o.flIS / 2, b.y + b.h / 2 - o.flIS - 1.5, o.flIS] : [ic, b.x - b.w / 2 + 3.5, b.y - b.h / 2 + 3, o.flIS]; }
    if (k === 'gate') { const h = b.w / 2; g = `<path d="M${r(b.x)} ${r(b.y - h)}L${r(b.x + h)} ${r(b.y)}L${r(b.x)} ${r(b.y + h)}L${r(b.x - h)} ${r(b.y)}Z" ${at()} stroke-linejoin="round"/>`; const m = h * .36, w = Math.max(b.w * .075, o.flLine); if (s === 'x') g += `<path d="M${r(b.x - m)} ${r(b.y - m)}L${r(b.x + m)} ${r(b.y + m)}M${r(b.x + m)} ${r(b.y - m)}L${r(b.x - m)} ${r(b.y + m)}" stroke="${esc(l)}" stroke-width="${r(w)}" fill="none"/>`; if (s === '+') g += `<path d="M${r(b.x - m * 1.25)} ${r(b.y)}H${r(b.x + m * 1.25)}M${r(b.x)} ${r(b.y - m * 1.25)}V${r(b.y + m * 1.25)}" stroke="${esc(l)}" stroke-width="${r(w)}" fill="none"/>`; if (s === 'o') g += `<circle cx="${r(b.x)}" cy="${r(b.y)}" r="${r(m)}" fill="none" stroke="${esc(l)}" stroke-width="${r(w)}"/>`; }
    if (k === 'data') { const c = b.w * .32, x = b.x - b.w / 2, y = b.y - b.h / 2; g = `<path d="M${r(x)} ${r(y)}H${r(x + b.w - c)}L${r(x + b.w)} ${r(y + c)}V${r(y + b.h)}H${r(x)}Z" ${at()} stroke-linejoin="round"/><path d="M${r(x + b.w - c)} ${r(y)}V${r(y + c)}H${r(x + b.w)}" fill="none" stroke="${esc(l)}" stroke-width="${r(o.flLine)}" stroke-linejoin="round"/>`; }
    if (k === 'note') { const x = b.x - b.w / 2, y = b.y - b.h / 2; g = `<rect x="${r(x)}" y="${r(y)}" width="${r(b.w)}" height="${r(b.h)}" fill="${esc(f)}" fill-opacity=".6"/><path d="M${r(x + 7)} ${r(y)}H${r(x)}V${r(y + b.h)}H${r(x + 7)}" fill="none" stroke="${esc(l)}" stroke-width="${r(o.flLine)}"/>`; }
    if (b.ic) g += icon(b.ic[0], b.ic[1], b.ic[2], b.ic[3], l, Math.max(o.flLine * .8, .5));
    const put = (x, y, t, z, a, c, bold) => { F.texts.push({ i: b.i, x, y, t, z, a, c, b: bold }); g += txt(S, x, y, t, { size: z, col: c, anchor: a, bold }); };
    if (n.text && (k === 'task' || k === 'note')) {
      const room = b.w - (k === 'note' ? 9 : 8), top = k === 'task' && b.ic ? (ic === 'plus' ? 0 : o.flIS * .55) : 0, bot = ic === 'plus' && b.ic ? o.flIS * .9 : 0; let z = o.flTS, w; for (;;) { w = GM.wrap(n.text, room, z, o.font, o.flTB); if (z <= o.flTS * .5 || (w.length * z * 1.16 <= b.h - 5 - top - bot && Math.max(...w.map(t => wid(t, z, o.flTB))) <= room + .1)) break; z -= .25; }
      const y0 = b.y + (top - bot) / 2 - (w.length - 1) * z * .58 + z * .35; w.forEach((t, i) => put(k === 'note' ? b.x - b.w / 2 + 6 : b.x, y0 + i * z * 1.16, t, z, k === 'note' ? 'start' : 'middle', o.flTC, k === 'task' && o.flTB));
    } else if (n.text) {
      const free = p => !taken.has(`${b.i}|${p}`), side = b.side === 'top' ? (free(3) ? 'top' : free(1) ? 'bottom' : 'corner') : free(1) ? 'bottom' : free(3) ? 'top' : 'corner', y = side === 'bottom' ? b.y + b.h / 2 + 2 + sg : side === 'top' ? b.y - b.h / 2 - 4 - (b.wrap.length - 1) * sg * 1.15 : b.y + b.h / 2 + sg * .6, x = side === 'corner' ? b.x + 5 : b.x;
      b.wrap.forEach((t, i) => put(x, y + i * sg * 1.15, t, sg, side === 'corner' ? 'start' : 'middle', o.flLabC, false)); b.side2 = side;
    }
    q += `<g data-g="flSteps" data-o="n${b.i}" data-drag="n:${b.i}">${g}</g>`;
  });
  const ins = o.flFW / 2, body = fr + q; return GM.sheet(S, Q.W + ins, Q.H + ins, body, { Q, R, L: F });
};

/* ---------- what is wrong with the process ---------- */
const problems = nodes => {
  const by = new Map(nodes.map(n => [n.id, n])), f = nodes.filter(link), into = n => f.filter(m => m.next.some(e => e.to === n.id)).length, nm = n => `"${n.text || TYPES[n.type][0]}" (${n.id})`, out = [], is = (n, k) => TYPES[n.type][2] === k;
  if (!f.some(n => is(n, 'start'))) out.push('There is no start event.'); if (!f.some(n => is(n, 'end'))) out.push('There is no end event.');
  nodes.forEach(n => n.next.forEach(e => { if (!by.has(e.to)) out.push(`${nm(n)} leads to step ${e.to}, which does not exist.`); }));
  const seen = new Set(), go = n => { if (seen.has(n)) return; seen.add(n); n.next.forEach(e => { const m = by.get(e.to); if (m && link(m)) go(m); }); }; f.filter(n => is(n, 'start')).forEach(go);
  f.forEach(n => {
    const ex = n.next.filter(e => by.has(e.to) && link(by.get(e.to))), k = kin(n), i = into(n);
    if (!is(n, 'end') && !ex.length) out.push(`${nm(n)} leads nowhere. Only an end event may stop a way.`); if (is(n, 'end') && ex.length) out.push(`${nm(n)} is an end event, so nothing may follow it.`); if (is(n, 'start') && i) out.push(`${nm(n)} is a start event, so nothing may lead to it.`); if (!is(n, 'start') && !seen.has(n) && f.some(q => is(q, 'start'))) out.push(`${nm(n)} cannot be reached from the start.`);
    if (k === 'gate' && n.type !== 'parallel' && ex.length > 1 && ex.some(e => !e.label)) out.push(`${nm(n)}: write the answer on every way out, for example "5: yes; 6: no".`); if (k === 'gate' && ex.length < 2 && i < 2) out.push(`${nm(n)} has one way in and one way out, so it is not needed.`); if (k === 'task' && ex.length > 1) out.push(`${nm(n)} has ${ex.length} ways out. Put a gateway after it that says which way is taken.`);
  });
  const p = f.filter(n => n.type === 'parallel'), split = p.filter(n => n.next.length > 1).length, join = p.filter(n => into(n) > 1).length; if (split > join) out.push('A parallel gateway opens several ways, but no parallel gateway brings them together again.');
  return out;
};
GM.flowProblems = problems;

/* ---------- settings ---------- */
GM.GROUPS.push(
  { id: 'flSteps', t: 'Steps', for: 'flow', items: [], custom: 'flSteps' },
  { id: 'flPool', t: 'Frame and names', for: 'flow', items: [T('flPool', 'Name of the process', 'Borrowing an instrument'), N('flPS', 'Its size', 10, 4, 36, .5, 'pt', S => !!S.o.flPool), N('flLS', 'Size of the lane names', 9.5, 4, 36, .5, 'pt'), C('flHC', 'Colour of the names', '#1d2433'), C('flFC', 'Frame colour', '#8b93a5'), N('flFW', 'Frame width', .8, 0, 5, .1, 'pt'), N('flTint', 'Strength of the lane colours', 9, 0, 100, 1, '%')] },
  { id: 'flSize', t: 'Shapes: size and distance', for: 'flow', items: [N('flW', 'Task width', 76, 30, 240, 1, 'pt'), N('flH', 'Task height', 42, 16, 160, 1, 'pt'), N('flEv', 'Size of events', 27, 10, 90, 1, 'pt'), N('flGate', 'Size of gateways', 34, 12, 100, 1, 'pt'), N('flGX', 'Distance across', 26, 8, 160, 1, 'pt'), N('flGY', 'Distance down', 32, 8, 160, 1, 'pt'), N('flRad', 'Round corners of tasks', 6, 0, 40, .5, 'pt'), L('flSnap', 'Moving by hand', 'half', { free: 'Freely', quarter: 'In quarter steps', half: 'In half steps', one: 'In whole steps' })] },
  { id: 'flColor', t: 'Shapes: colours and outlines', for: 'flow', items: [N('flLine', 'Outline width', 1.2, .2, 6, .1, 'pt'), N('flEndW', 'End event thicker by', 2.4, 1, 6, .1, 'times'), C('flTaskF', 'Tasks, inside', '#e9f2fe'), C('flTaskL', 'Tasks, outline', '#2563b8'), C('flGateF', 'Gateways, inside', '#fff3cf'), C('flGateL', 'Gateways, outline', '#b57a00'), C('flStartF', 'Start events, inside', '#e0f6e6'), C('flStartL', 'Start events, outline', '#1d8a3f'), C('flMidF', 'Middle events, inside', '#f1ebfd'), C('flMidL', 'Middle events, outline', '#6b46c1'), C('flEndF', 'End events, inside', '#fde6e3'), C('flEndL', 'End events, outline', '#c0271d'), C('flDataF', 'Data and notes, inside', '#ffffff'), C('flDataL', 'Data and notes, outline', '#5b6270')] },
  { id: 'flText', t: 'Text and small pictures', for: 'flow', items: [N('flTS', 'Text in tasks', 8.5, 4, 32, .5, 'pt'), C('flTC', 'Its colour', '#1d2433'), B('flTB', 'Bold', false), N('flLab', 'Text at events and gateways', 8, 4, 32, .5, 'pt'), C('flLabC', 'Its colour', '#1d2433'), B('flIcon', 'Small pictures in tasks', true), N('flIS', 'Their size', 10, 4, 40, .5, 'pt', S => S.o.flIcon)] },
  { id: 'flLines', t: 'Connectors', for: 'flow', items: [C('flLC', 'Colour', '#3b4252'), N('flLW', 'Width', 1.1, .2, 6, .1, 'pt'), N('flBend', 'Round corners', 5, 0, 30, .5, 'pt'), N('flArr', 'Arrow size', 7, 2, 24, .5, 'pt'), N('flLT', 'Text size', 8, 4, 32, .5, 'pt'), C('flLTC', 'Text colour', '#1d2433')] });
const steps = f => S => { const n = parse(S.text), x = f(n); S.text = write(x || n); S.sample = false; return 'load'; }, freeze = (S, D) => { const n = parse(S.text); D.Q.box.forEach(b => { const m = n.find(q => q.id === b.n.id); if (m) m.place = [+b.c.toFixed(2), +b.q.toFixed(2)]; }); return n; }, nextId = n => String(Math.max(0, ...n.map(q => parseInt(q.id, 10) || 0)) + 1);
GM.KIND.flow = {
  cells, nums: () => [], head: r => /^(id|no\.?|number)$/i.test(r[0]?.[0] || ''),
  open: ['flSteps', 'size'], numX: () => false, whole: () => true, draw, layouts: { rows: 'id, type, text, lane, next' }, stay: ['flPool'], noSame: true, groups: () => ['flSteps', 'size', 'title', 'series', 'flPool', 'flSize', 'flColor', 'flText', 'flLines'], hide: () => [], titles: () => ({ series: 'Lanes: names and colours' }), serItems: () => [GM.ui.str('name', 'Name'), GM.ui.col('col', 'Colour')],
  hint: () => 'Click a step to change it. Drag it to move it, also into another lane.', about: () => 'Made-up process: a student borrows a laboratory instrument.', textHint: () => 'Columns: id, type, text, lane, next. In "next" write the ids of the following steps, with the answer after a colon: 6: yes; 5: no. Paste from Excel, or drop a file here.',
  load: S => { const n = parse(S.text), lanes = [...new Set(n.map(q => q.lane))]; GM.setSeries(S, lanes); GM.data = Object.assign(lanes.map(name => ({ name, x: [], y: [] })), { nodes: n }); const p = problems(n); S.note = !n.length ? 'No steps yet. Each row needs an id.' : `${n.length} steps in ${lanes.length} ${lanes.length === 1 ? 'lane' : 'lanes'}. ` + (p.length ? `${p.length} ${p.length === 1 ? 'thing' : 'things'} to look at under "Read the graph".` : 'The checks found no problem.'); return { series: GM.data, note: S.note }; },
  dataTab: () => ({ html: `<details class="hint"><summary>All types of steps</summary><p>${Object.entries(TYPES).map(([k, v]) => `<b>${k}</b>: ${v[0].toLowerCase()}`).join(', ')}.</p></details>` }),
  edit: (S, w, i, k, v) => { if (w !== 'steps') { S[w][i][k] = v; return false; } const n = parse(S.text); if (!n[i]) return false; if (k === 'next') n[i].next = parse(`x\ttask\t\t\t${v}`)[0]?.next || []; else n[i][k] = v; S.text = write(n); S.sample = false; return true; },
  custom: { flSteps: (S, D, open) => { const { row, str, sel } = GM.ui, it = [sel('type', 'Type', Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, v[0]]))), str('text', 'Text'), str('lane', 'Lane'), str('next', 'Next steps')];
    return `<div class="btns"><button data-act="new">Add a step</button><button data-act="auto">Arrange automatically</button></div>` + GM.data.nodes.map((n, i) => `<details class="sub" data-sub="n${i}"${open.has('n' + i) ? ' open' : ''}><summary>${esc(n.id)}: ${esc(GM.plain(n.text)) || TYPES[n.type][0]}</summary><div data-list="steps" data-i="${i}">${it.map(t => row(t, t.k === 'next' ? n.next.map(e => e.to + (e.label ? ': ' + e.label : '')).join('; ') : n[t.k], `n${i}${t.k}`)).join('')}<div class="btns"><button data-act="after" data-id="${i}">Add a step after this one</button><button data-act="drop" data-id="${i}">Remove</button></div></div></details>`).join(''); } },
  act: (S, a, d) => {
    if (a === 'new') return steps(n => { const l = n[n.length - 1]; n.push({ id: nextId(n), type: n.length ? 'task' : 'start', text: 'New step', lane: l?.lane || '', next: [], place: null }); })(S);
    if (a === 'auto') return steps(n => { n.forEach(q => { q.place = null; }); })(S);
    if (a === 'after') return steps(n => { const p = n[+d.id], id = nextId(n); n.splice(+d.id + 1, 0, { id, type: 'task', text: 'New step', lane: p.lane, next: TYPES[p.type][2] === 'end' ? [] : p.next, place: null }); p.next = [{ to: id, label: '' }]; n.forEach(q => { q.place = null; }); })(S);
    if (a === 'drop') return steps(n => { const p = n[+d.id]; n.forEach(q => { q.next = q.next.flatMap(e => e.to !== p.id ? [e] : link(p) ? p.next.filter(f => f.to !== q.id && !q.next.some(g => g.to === f.to)).map(f => ({ to: f.to, label: e.label || f.label })) : []); }); return n.filter(q => q !== p); })(S); return '';
  },
  /* moving a step by hand keeps all other steps where they are */
  drag: (S, D, h, p) => { const i = +h.split(':')[1], b = D.Q.box[i]; if (!b) return null; const Q = D.Q, dx = b.x - (p.x - D.x) / D.k, dy = b.y - (p.y - D.y) / D.k, g = { free: .01, quarter: .25, half: .5, one: 1 }[S.o.flSnap], at = v => Math.max(0, +(Math.round(v / g) * g).toFixed(2)); let n = null;
    /* fixed: the pointer is read on the figure as it was at the start. On the figure as it is now, a place could change the size, and the size the place, back and forth */
    return { fixed: true, end: () => false, move: q => { n ||= freeze(S, D); const x = (q.x - D.x) / D.k + dx, y = (q.y - D.y) / D.k + dy, l = Q.lanes.findLast(t => y >= t.y) || Q.lanes[0], m = n[i], place = [at(Q.cOf(x)), at(Math.min((y - l.y - Q.pad) / Q.rh - .5, Math.round((l.h - 2 * Q.pad) / Q.rh)))]; if (m.lane === l.l && String(m.place) === String(place)) return false; m.lane = l.l; m.place = place; S.text = write(n); S.sample = false; return true; } }; },
  check: (S, D) => ({ box: D.Q.box.map(b => ({ id: b.n.id, x: b.x, y: b.y, w: b.w, h: b.h })), flows: D.R.map(e => ({ a: e.a.n.id, b: e.b.n.id, pts: e.pts })), W: D.Q.W, H: D.Q.H }),
  names: ['flPool'],
  tip: (S, D, p) => { const x = (p.x - D.x) / D.k, y = (p.y - D.y) / D.k, b = D.Q.box.find(b => Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2); return b ? `<b>${TYPES[b.n.type][0]}</b><span>${MEAN[b.n.type]}</span>` : ''; },
  read: S => {
    const { tbl, rt } = GM.ui, n = GM.data.nodes, by = new Map(n.map(q => [q.id, q])), f = n.filter(link), over = f.flatMap(q => q.next.map(e => by.get(e.to)).filter(m => m && link(m) && m.lane !== q.lane)).length, p = problems(n), kinds = [...new Set(n.map(q => q.type))].sort((a, b) => Object.keys(TYPES).indexOf(a) - Object.keys(TYPES).indexOf(b)), work = l => f.filter(q => q.lane === l && kin(q) === 'task').length;
    return '<p>Read the diagram from the start event and follow the arrows. Each lane shows who does the work. A rounded box is work, a circle is something that happens, and a diamond splits or joins the way.</p>' + (p.length ? `<p><b>To look at:</b></p><ul>${p.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p><b>Checks:</b> every way starts at a start event and ends at an end event, and every decision has its answers.</p>') +
      tbl(['Lane', 'Tasks'], S.series.map((s, i) => [GM.ui.nm(i), work(GM.data[i].name)])) + `<p>The work passes from one lane to another <b>${over} times</b>. Each hand-over is a place where work can wait or get lost, so look there first to make a process faster.</p>` + tbl(['Symbol in this diagram', 'Meaning'], kinds.map(k => [TYPES[k][0], MEAN[k]])).replace(/<p><\/p>/, '') + (rt('') || '');
  },
};
GM.TOOLS['bpmn-diagram'] = { name: 'BPMN diagram', kind: 'flow', blurb: 'A process with its events, tasks and decisions, placed and connected for you.', about: '', o: { fit: 'own', pad: 8 }, pal: 'tol', start: S => { S.text = SAMPLE; },
  card: S => { S.o.flPool = ''; S.text = '1\tstart\tRequest\tStudent\t2\n2\tuser task\tFill in the form\tStudent\t3\n3\texclusive\tFree?\tLab\t4: yes; 2: no\n4\tmanual task\tLend the instrument\tLab\t5\n5\tend\tDone\tLab'; } };
}
