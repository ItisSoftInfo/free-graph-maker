/* Affinity diagram: a list of notes becomes groups of sticky notes that can be sorted by dragging. */
{
const { make: { N, C, B, L, T }, r, esc } = GM;
const SAMPLE = `note	group	votes
Phone calls near the desks	Noise	5
The printer is loud	Noise	2
Group work next to silent readers	Noise	6
No seat after 10 in the morning	Seats and rooms	7
More rooms for two to four people	Seats and rooms	4
Chairs hurt after an hour	Seats and rooms	3
Bags keep seats all day	Seats and rooms	5
Too few power sockets	Light and power	6
The back tables are dark	Light and power	3
Sockets under the table are hard to reach	Light and power	1
Closed on Sunday	Opening hours	4
Open longer before exams	Opening hours	8
The door closes too early on Friday	Opening hours	2
I never know which desk to ask	Help and signs	2
Shelf numbers are hard to find	Help and signs	3
Show free seats on a screen	Help and signs	5
A short tour for new students	Help and signs	1
A water bottle filler, please		2
The lift is slow		1`;
/* rows { t: note, g: group, v: votes }; a row without a note keeps an empty group */
const cells = (text, layout) => {
  const q = String(text).replace(/\r/g, '').split('\n').filter(t => t.trim()); if (!q.length) return [];
  const tab = q.some(t => t.includes('\t')), sep = tab ? '\t' : layout === 'cols' ? (q[0].includes(';') ? ';' : ',') : (/[,;]\s*"?(group|theme|category|topic)/i.exec(q[0]) || [''])[0][0] || '';
  const cut = t => { if (!sep) return [t.trim()]; const o = []; let c = '', on = false; for (const k of t) { if (k === '"') on = !on; else if (k === sep && !on) { o.push(c.trim()); c = ''; } else c += k; } o.push(c.trim()); return o; };
  return q.map(cut);
};
const HEAD = /^(notes?|comments?|ideas?|text)$/i;
const parse = (text, layout) => {
  let l = cells(text, layout), rows = [], groups = []; if (!l.length) return { rows, groups }; const see = g => { if (!groups.includes(g)) groups.push(g); };
  if (layout === 'cols') { l[0].forEach(see); l[0].forEach((g, i) => l.slice(1).forEach(c => { if (c[i]) rows.push({ t: c[i], g, v: 0 }); })); }
  else { if (HEAD.test(l[0][0])) l = l.slice(1); l.forEach(c => { const g = c[1] || '', v = Math.max(0, Math.min(Math.round(+c[2]) || 0, 999)); if (!c[0] && !g) return; see(g); if (c[0]) rows.push({ t: c[0], g, v }); }); }
  groups = [...groups.filter(Boolean), ...(groups.includes('') ? [''] : [])]; return { rows: rows.slice(0, 400), groups: groups.slice(0, 40) };
};
const read = S => parse(S.text, S.layout), clean = t => String(t).replace(/[\t\r\n]/g, ' ');
/* the table is written group by group, so the groups keep their order */
const write = (S, { rows, groups }) => { const v = rows.some(n => n.v), out = [`note\tgroup${v ? '\tvotes' : ''}`]; groups.forEach(g => { const l = rows.filter(n => n.g === g); if (!l.length && g) out.push(`\t${clean(g)}`); l.forEach(n => out.push([clean(n.t), clean(g), ...(v ? [n.v || ''] : [])].join('\t').replace(/\t+$/, ''))); }); if (out.length === 1 + rows.length && rows.every(n => !n.g)) out[0] = v ? 'note\tgroup\tvotes' : 'note\tgroup'; S.text = out.join('\n'); S.layout = 'rows'; S.sample = false; };
const dark = c => { const n = parseInt(String(c).slice(1), 16), f = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16 & 255) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255) < .36; }, mix = (...a) => GM.mix(...a);

/* ---------- sizes and places ---------- */
const layout = S => {
  const o = S.o, { rows, groups } = GM.data.board, wid = (t, z, b) => GM.width(t, z, o.font, b), rnd = GM.rng(Math.round(o.bdSeed) * 77 + 5), tilt = rows.map(() => (rnd() * 2 - 1) * o.bdTilt), pad = o.bdPad, per = Math.round(o.bdPer), gw = per * o.bdNW + (per - 1) * o.bdNG + 2 * pad;
  let list = groups.map((g, i) => ({ g, i, s: S.series[i], notes: rows.map((n, k) => ({ ...n, k, tilt: tilt[k] })).filter(n => n.g === g) })).filter(q => q.s?.on); if (o.bdSort === 'size') list = [...list].sort((a, b) => !a.g - !b.g || b.notes.length - a.notes.length); if (o.bdSort === 'votes') { const v = q => q.notes.reduce((s, n) => s + n.v, 0); list = [...list].sort((a, b) => !a.g - !b.g || v(b) - v(a)); }
  const foot = n => o.bdVotes === 'none' || !n.v ? 0 : o.bdVotes === 'num' ? o.bdDot * 1.7 + 3 : o.bdDot + 3;
  /* many notes that are not sorted yet lie side by side in a wide field below the groups, so that all of them are in reach */
  const loose = list.find(q => !q.g && q.notes.length > 4), main = list.filter(q => q !== loose), cols = Math.min(Math.round(o.bdCols), Math.max(main.length, 1)), mw = cols * (gw + o.bdGG) - o.bdGG;
  if (loose) { loose.per = Math.max(Math.min(loose.notes.length, 5), Math.floor((mw - 2 * pad + o.bdNG) / (o.bdNW + o.bdNG))); loose.gw = Math.max(mw, loose.per * o.bdNW + (loose.per - 1) * o.bdNG + 2 * pad); }
  list.forEach(q => {
    if (o.bdOrder === 'votes') q.notes = [...q.notes].sort((a, b) => b.v - a.v); q.name = q.s.name || o.bdNone; const cnt = o.bdCount === 'none' ? '' : o.bdCount === 'votes' ? String(q.notes.reduce((s, n) => s + n.v, 0)) : String(q.notes.length); q.cnt = cnt; q.cw = cnt ? Math.max(wid(cnt, o.bdHS * .85, true) + o.bdHS * .8, o.bdHS * 1.45) : 0;
    q.head = GM.wrap(q.name, (q.gw || gw) - 2 * Math.max(pad, 4) - (cnt ? q.cw + 4 : 0), o.bdHS, o.font, o.bdHB); q.hh = q.head.length * o.bdHS * 1.18 + o.bdHS * .75;
    q.notes.forEach(n => { const room = o.bdNW - 10; let z = o.bdTS, w; for (;;) { w = GM.wrap(n.t, room, z, o.font, o.bdTB); if (z <= o.bdTS * .5 || (Math.max(...w.map(t => wid(t, z, o.bdTB))) <= room + .1 && (o.bdFit === 'text' || w.length * z * 1.18 <= o.bdNH - 7 - foot(n)))) break; z -= .25; } n.z = z; n.lines = w; n.h = o.bdFit === 'text' ? Math.max(w.length * z * 1.18 + 9 + foot(n), z * 2) : o.bdNH; n.foot = foot(n); });
  });
  const rowsOf = []; main.forEach((q, i) => { (rowsOf[Math.floor(i / cols)] ||= []).push(q); }); if (loose) rowsOf.push([loose]); let y = 0;
  rowsOf.forEach(l => { const hh = Math.max(...l.map(q => q.hh)); l.forEach((q, c) => { q.x = c * (gw + o.bdGG); q.y = y; q.hh = hh; let yy = y + hh + pad; for (let i = 0, p = q.per || per; i < q.notes.length; i += p) { const line = q.notes.slice(i, i + p), h = Math.max(...line.map(n => n.h)); line.forEach((n, j) => { n.x = q.x + pad + j * (o.bdNW + o.bdNG); n.y = yy; n.w = o.bdNW; if (o.bdFit === 'text') n.h = h; }); yy += h + o.bdNG; } q.h = (q.notes.length ? yy - o.bdNG + pad : hh + 2 * pad + o.bdNH * .6 + y) - y; q.w = q.gw || gw; }); const h = Math.max(...l.map(q => q.h)); if (o.bdEven) l.forEach(q => { q.h = h; }); y += h + o.bdGG; });
  return { list, W: Math.max(mw, loose ? loose.gw : 0), H: Math.max(y - o.bdGG, 10), gw };
};
const tint = (c, p) => mix(c, '#ffffff', p / 100);
const draw = S => {
  const o = S.o; if (!GM.data.board.groups.length) return { ...GM.sheet(S, 200, 80, ''), empty: true }; const { txt, dash } = GM.el, Q = layout(S); if (!Q.list.length) return { ...GM.sheet(S, 200, 80, ''), Q }; let b = '';
  Q.list.forEach(q => {
    const c = q.s.col, bar = o.bdHL === 'bar'; q.fill = q.g ? tint(c, o.bdPanel) : '#ffffff'; q.line = tint(c, o.bdPLine); q.hf = bar ? c : 'none'; q.ht = o.bdHT === 'own' ? o.bdHC : bar ? (dark(c) ? '#ffffff' : '#1d2433') : '#1d2433'; const R = Math.min(o.bdPR, q.w / 2, q.hh); let g = `<rect x="${r(q.x)}" y="${r(q.y)}" width="${r(q.w)}" height="${r(q.h)}" rx="${r(R)}" fill="${q.fill}" stroke="${q.line}" stroke-width="${r(o.bdPW)}"${q.g ? '' : dash('dash', o.bdPW)}/>`;
    if (bar) g += `<path d="M${r(q.x)} ${r(q.y + q.hh)}V${r(q.y + R)}Q${r(q.x)} ${r(q.y)} ${r(q.x + R)} ${r(q.y)}H${r(q.x + q.w - R)}Q${r(q.x + q.w)} ${r(q.y)} ${r(q.x + q.w)} ${r(q.y + R)}V${r(q.y + q.hh)}Z" fill="${esc(c)}"/>`; if (o.bdHL === 'line') g += GM.el.line(q.x + o.bdPad, q.y + q.hh, q.x + q.w - o.bdPad, q.y + q.hh, c, 1.6);
    const px = Math.max(o.bdPad, 4), mid = o.bdHA === 'middle' && !q.cnt; q.tx = mid ? q.x + q.w / 2 : o.bdHA === 'middle' ? q.x + (q.w - q.cw - px + 4) / 2 : q.x + px; q.ty = q.y + q.hh / 2 - (q.head.length - 1) * o.bdHS * .59 + o.bdHS * .35; q.head.forEach((t, i) => { g += txt(S, q.tx, q.ty + i * o.bdHS * 1.18, t, { size: o.bdHS, col: q.ht, bold: o.bdHB, anchor: o.bdHA }); });
    if (q.cnt) { const h = o.bdHS * 1.45, x = q.x + q.w - px - q.cw; q.pill = [x, q.y + q.hh / 2 - h / 2, q.cw, h]; g += `<rect x="${r(x)}" y="${r(q.pill[1])}" width="${r(q.cw)}" height="${r(h)}" rx="${r(h / 2)}" fill="${bar ? '#ffffff' : c}"/>` + txt(S, x + q.cw / 2, q.y + q.hh / 2 + o.bdHS * .3, q.cnt, { size: o.bdHS * .85, col: bar ? '#1d2433' : dark(c) ? '#ffffff' : '#1d2433', bold: true, anchor: 'middle' }); }
    b += `<g data-g="series" data-s="${q.i}" data-drag="g:${q.i}">${g}</g>`;
    q.notes.forEach(n => {
      n.fill = tint(c, o.bdTint); n.edge = tint(c, Math.min(o.bdTint + 35, 100)); const cx = n.x + n.w / 2, cy = n.y + n.h / 2, f = Math.min(o.bdFold, n.w / 2, n.h / 2), st = o.bdNL ? ` stroke="${n.edge}" stroke-width="${r(o.bdNL)}"` : '', shape = (dx, dy, at) => f ? `<path d="M${r(n.x + dx)} ${r(n.y + dy)}h${r(n.w)}v${r(n.h - f)}l${r(-f)} ${r(f)}h${r(f - n.w)}Z" ${at}/>` : `<rect x="${r(n.x + dx)}" y="${r(n.y + dy)}" width="${r(n.w)}" height="${r(n.h)}" rx="${r(Math.min(o.bdNR, n.h / 2))}" ${at}/>`; let k = '';
      if (o.bdShad) k += shape(o.bdShad * .6, o.bdShad, 'fill="#000000" fill-opacity=".16"'); k += shape(0, 0, `fill="${n.fill}"${st}`); if (f) k += `<path d="M${r(n.x + n.w)} ${r(n.y + n.h - f)}h${r(-f)}v${r(f)}Z" fill="${n.edge}"/>`;
      const mid = o.bdTA === 'middle', tx = n.tx = mid ? cx : n.x + 5, ty = n.ty = n.y + (n.h - n.foot) / 2 - (n.lines.length - 1) * n.z * .59 + n.z * .35; n.lines.forEach((t, i) => { k += txt(S, tx, ty + i * n.z * 1.18, t, { size: n.z, col: o.bdTC, bold: o.bdTB, anchor: o.bdTA }); });
      if (n.foot) { const d = o.bdDot, y = n.y + n.h - d / 2 - 2.5; if (o.bdVotes === 'dots' && n.v * (d + 1.2) <= n.w - 8 - f) { n.dots = Array.from({ length: n.v }, (_, i) => [n.x + 5 + d / 2 + i * (d + 1.2), y]); k += n.dots.map(p => `<circle cx="${r(p[0])}" cy="${r(y)}" r="${r(d / 2)}" fill="${esc(o.bdDC)}"/>`).join(''); } else { n.num = [n.x + 5, n.y + n.h - 3.5, `${n.v} ${n.v === 1 ? 'vote' : 'votes'}`]; k += txt(S, n.num[0], n.num[1], n.num[2], { size: d * 1.7, col: o.bdDC, bold: true }); } }
      b += `<g data-g="bdNotes" data-o="n${n.k}" data-drag="n:${n.k}"${n.tilt ? ` transform="rotate(${r(n.tilt)} ${r(cx)} ${r(cy)})"` : ''}>${k}</g>`;
    });
  });
  return GM.sheet(S, Q.W, Q.H, b, { Q });
};

/* ---------- settings ---------- */
GM.GROUPS.push(
  { id: 'bdNotes', t: 'Notes', for: 'board', items: [], custom: 'bdNotes' },
  { id: 'bdSheet', t: 'Arrangement', for: 'board', items: [N('bdCols', 'Groups in one row', 6, 1, 20, 1, ''), N('bdPer', 'Notes side by side in a group', 1, 1, 8, 1, ''), L('bdSort', 'Order of the groups', 'own', { own: 'As in the table', size: 'Most notes first', votes: 'Most votes first' }), L('bdOrder', 'Order of the notes', 'own', { own: 'As in the table', votes: 'Most votes first' }), N('bdGG', 'Distance between groups', 9, 0, 80, .5, 'pt'), N('bdNG', 'Distance between notes', 6, 0, 60, .5, 'pt'), B('bdEven', 'Groups of a row equally high', true), T('bdNone', 'Name for notes without a group', 'Not sorted yet')] },
  { id: 'bdNote', t: 'Notes: size and look', for: 'board', items: [N('bdNW', 'Width', 96, 30, 320, 1, 'pt'), L('bdFit', 'Height', 'same', { same: 'The same for all', text: 'As high as the text' }), N('bdNH', 'Note height', 42, 12, 240, 1, 'pt', S => S.o.bdFit === 'same'), N('bdTint', 'Strength of the colour', 26, 0, 100, 1, '%'), N('bdNL', 'Outline width', 0, 0, 5, .1, 'pt'), N('bdFold', 'Folded corner', 7, 0, 40, .5, 'pt'), N('bdNR', 'Round corners', 2, 0, 40, .5, 'pt', S => !S.o.bdFold), N('bdShad', 'Shadow', 1.6, 0, 10, .1, 'pt'), N('bdTilt', 'Turned by hand, up to', 0, 0, 12, .5, '°'), N('bdSeed', 'Another random turn', 1, 1, 999, 1, '', S => S.o.bdTilt > 0)] },
  { id: 'bdText', t: 'Notes: text and votes', for: 'board', items: [N('bdTS', 'Text size', 8.5, 4, 32, .5, 'pt'), C('bdTC', 'Text colour', '#1d2433'), B('bdTB', 'Bold', false), L('bdTA', 'Position', 'middle', { start: 'Left', middle: 'Centre' }), L('bdVotes', 'Votes', 'dots', { dots: 'As dots', num: 'As a number', none: 'Hidden' }), N('bdDot', 'Size of the votes', 4, 1.5, 16, .5, 'pt', S => S.o.bdVotes !== 'none'), C('bdDC', 'Colour of the votes', '#c0271d', S => S.o.bdVotes !== 'none')] },
  { id: 'bdHead', t: 'Groups: header and frame', for: 'board', items: [L('bdHL', 'Header', 'bar', { bar: 'Coloured bar', line: 'Coloured line', none: 'Only text' }), N('bdHS', 'Header text size', 10, 4, 40, .5, 'pt'), B('bdHB', 'Header bold', true), L('bdHA', 'Header position', 'start', { start: 'Left', middle: 'Centre' }), L('bdHT', 'Header text colour', 'auto', { auto: 'Dark or white, as readable', own: 'Own colour' }), C('bdHC', 'Own colour', '#1d2433', S => S.o.bdHT === 'own'), L('bdCount', 'Number in the header', 'notes', { notes: 'Notes', votes: 'Votes', none: 'None' }), N('bdPanel', 'Strength of the background', 7, 0, 100, 1, '%'), N('bdPW', 'Frame width', .8, 0, 6, .1, 'pt'), N('bdPLine', 'Strength of the frame', 45, 0, 100, 1, '%'), N('bdPR', 'Round corners', 6, 0, 40, .5, 'pt'), N('bdPad', 'Space inside', 7, 0, 40, .5, 'pt')] });
const change = f => S => { const b = read(S); write(S, f(b) || b); return 'load'; }, fresh = (g, w) => { let k = 1, t = w; while (g.includes(t)) t = `${w} ${++k}`; return t; };
GM.KIND.board = {
  cells, nums: S => S.layout === 'cols' ? [] : [2], head: (r, S) => S.layout === 'cols' || HEAD.test(r[0]?.[0] || ''), colours: S => S.layout === 'cols' ? S.series.map(s => s.src ? s.col : null) : [],
  open: ['bdNotes', 'size'], numX: () => false, whole: () => true, draw, layouts: { rows: 'note, group, votes', cols: 'One column per group' }, noSame: true, scale: [], groups: () => ['bdNotes', 'size', 'title', 'series', 'bdSheet', 'bdNote', 'bdText', 'bdHead'], hide: () => [], titles: () => ({ series: 'Groups: names and colours' }), serItems: () => [GM.ui.str('name', 'Name'), GM.ui.col('col', 'Colour')],
  hint: () => 'Drag a note into another group, or drag a group by its header.', about: () => 'Made-up comments of students about a library.', textHint: S => S.layout === 'cols' ? 'First row: the names of the groups. Below each name: its notes. Paste from Excel, or drop a file here.' : 'Columns: note, group and, if you like, votes. A plain list of notes works too: sort it by dragging. Paste from Excel, or drop a file here.',
  load: S => {
    const b = read(S); GM.setSeries(S, b.groups, (i, name) => name ? {} : { col: '#8a93a3' }, true); const k = b.groups.indexOf(''); if (k >= 0 && GM.palette(S.pal, b.groups.length).includes(S.series[k].col)) S.series[k].col = '#8a93a3'; GM.data = Object.assign(b.groups.map(name => ({ name, x: [], y: [] })), { board: b });
    const n = b.rows.length, g = b.groups.filter(Boolean).length, u = b.rows.filter(q => !q.g).length; S.note = n ? `${n} ${n === 1 ? 'note' : 'notes'} in ${g} ${g === 1 ? 'group' : 'groups'}${u ? `, ${u} not sorted yet` : ''}.` : 'No notes yet. Write one note in each line.'; return { series: GM.data, note: S.note };
  },
  names: ['title'],
  dataTab: () => ({ html: '' }),
  edit: (S, w, i, k, v) => { if (w !== 'notes') { S[w][i][k] = v; return false; } const b = read(S), n = b.rows[i]; if (!n) return false; if (k === 't') n.t = clean(v) || ' '; if (k === 'v') n.v = Math.max(0, Math.round(+v) || 0); if (k === 'g') { n.g = b.groups[+v] ?? ''; if (!b.groups.includes(n.g)) b.groups.push(n.g); } write(S, b); return true; },
  custom: { bdNotes: (S, D, open) => { const { row, str, sel, num } = GM.ui, { rows, groups } = GM.data.board, names = Object.fromEntries([...groups.map((g, i) => [i, g || S.o.bdNone]), ...(groups.includes('') ? [] : [[groups.length, S.o.bdNone]])]), it = [str('t', 'Text'), sel('g', 'Group', names), num('v', 'Votes', 0, 999, 1, '')];
    return '<div class="btns"><button data-act="note">Add a note</button><button data-act="group">Add a group</button></div>' + rows.map((n, i) => `<details class="sub" data-sub="n${i}"${open.has('n' + i) ? ' open' : ''}><summary>${esc(GM.plain(n.t))}</summary><div data-list="notes" data-i="${i}">${it.map(t => row(t, t.k === 'g' ? String(groups.includes(n.g) ? groups.indexOf(n.g) : groups.length) : n[t.k], `n${i}${t.k}`)).join('')}<div class="btns"><button data-act="drop" data-id="${i}">Remove</button></div></div></details>`).join(''); } },
  act: (S, a, d) => {
    if (a === 'note') return change(b => { b.rows.push({ t: 'New note', g: '', v: 0 }); if (!b.groups.includes('')) b.groups.push(''); })(S); if (a === 'drop') return change(b => { b.rows.splice(+d.id, 1); })(S);
    if (a === 'group') return change(b => { const g = fresh(b.groups, 'New group'), k = b.groups.indexOf(''); b.groups.splice(k < 0 ? b.groups.length : k, 0, g); })(S); return '';
  },
  drag: (S, D, h, p) => {
    const [w, id] = h.split(':'), at = q => [(q.x - D.x) / D.k, (q.y - D.y) / D.k], near = (Q, x, y) => { let b = null, m = Infinity; Q.list.forEach(q => { const dx = Math.max(q.x - x, 0, x - q.x - q.w), dy = Math.max(q.y - y, 0, y - q.y - q.h), d = dx * dx + dy * dy; if (d < m) { m = d; b = q; } }); return b; };
    /* what is seen now becomes the order in the table */
    const settle = () => { const Q = layout(S), b = read(S), g = Q.list.map(q => q.g); b.groups = [...g, ...b.groups.filter(t => !g.includes(t))]; b.rows = [...Q.list.flatMap(q => q.notes.map(n => b.rows[n.k])), ...b.rows.filter(n => !g.includes(n.g))]; return { Q, b }; };
    if (w === 'g') { let me = GM.data.board.groups[+id]; if (!me) return null; return { end: () => false, move: q => { const [x, y] = at(q), { Q, b } = settle(), to = near(Q, x, y); if (!to || !to.g || to.g === me) return false; const i = b.groups.indexOf(me), k = b.groups.indexOf(to.g); b.groups.splice(i, 1); b.groups.splice(k, 0, me); S.o.bdSort = 'own'; write(S, b); return true; } }; }
    let me = GM.data.board.rows[+id]; if (!me) return null; me = { ...me }; const is = n => n.t === me.t && n.g === me.g && n.v === me.v;
    return { end: () => false, held: () => GM.data.board.rows.findIndex(is), move: q => { const [x, y] = at(q), { Q, b } = settle(), to = near(Q, x, y); if (!to) return false; const rest = to.notes.filter(n => !is(n)), k = rest.filter(n => y > n.y + n.h || (y > n.y && ((to.per || Math.round(S.o.bdPer)) === 1 ? y > n.y + n.h / 2 : x > n.x + n.w / 2))).length, i = b.rows.findIndex(is), own = b.rows.filter(n => n.g === to.g); if (i < 0 || (me.g === to.g && (S.o.bdOrder !== 'own' || own.indexOf(b.rows[i]) === k))) return false; const n = b.rows.splice(i, 1)[0]; n.g = me.g = to.g; const l = b.rows.filter(t => t.g === to.g); if (k >= l.length) b.rows.push(n); else b.rows.splice(b.rows.indexOf(l[k]), 0, n); write(S, b); return true; } };
  },
  check: (S, D) => ({ W: D.Q.W, H: D.Q.H, groups: D.Q.list.map(q => ({ g: q.g, x: q.x, y: q.y, w: q.w, h: q.h, n: q.notes.length })), notes: D.Q.list.flatMap(q => q.notes.map(n => ({ t: n.t, g: q.g, x: n.x, y: n.y, w: n.w, h: n.h, v: n.v }))) }), tip: () => '',
  read: S => {
    const { tbl, nm } = GM.ui, { rows, groups } = GM.data.board, n = rows.length, of = g => rows.filter(q => q.g === g), sum = l => l.reduce((s, q) => s + q.v, 0), all = sum(rows), ord = groups.map((g, i) => ({ g, i, l: of(g) })).sort((a, b) => !a.g - !b.g || b.l.length - a.l.length), named = ord.filter(q => q.g), hint = [], same = rows.map(q => q.t.toLowerCase()).filter((t, i, a) => a.indexOf(t) !== i);
    if (of('').length) hint.push(`${of('').length} ${of('').length === 1 ? 'note is' : 'notes are'} not sorted yet. A note that fits nowhere may stay alone; do not press it into a group.`); named.forEach(q => { const t = esc(GM.plain(S.series[q.i].name)); if (!q.l.length) hint.push(`"${t}" is empty.`); else if (q.l.length === 1) hint.push(`"${t}" has only one note. Does it belong to another group?`); if (q.l.length > 10) hint.push(`"${t}" has ${q.l.length} notes. Can it be split into two groups?`); if (/^(other|others|misc|miscellaneous|various|general)$/i.test(q.g)) hint.push(`"${t}" does not say what its notes have in common.`); }); if (same.length) hint.push(`Some notes are there twice: ${esc([...new Set(same)].slice(0, 3).join('; '))}.`);
    const top = named.filter(q => q.l.length && q.l.length === named[0].l.length), byV = [...named].sort((a, b) => sum(b.l) - sum(a.l))[0], best = [...rows].sort((a, b) => b.v - a.v)[0], name = q => `<b>${esc(GM.plain(S.series[q.i].name))}</b>`;
    return '<p>Each small note is one idea or comment. Notes that belong together stand in one group, and the header says what they have in common.</p>' + (n ? tbl(['Group', 'Notes', 'Share', ...(all ? ['Votes'] : [])], ord.map(q => [q.g ? nm(q.i) : esc(S.series[q.i].name || S.o.bdNone), q.l.length, `${Math.round(q.l.length / n * 100)} %`, ...(all ? [sum(q.l)] : [])])) : '') +
      (top.length ? `<p>${top.length === 1 ? `The largest group is ${top.map(name)[0]} with ${top[0].l.length} of ${n} notes.` : `The largest groups are ${top.map(name).join(' and ')} with ${top[0].l.length} notes each.`} ${all ? `${name(byV)} got the most votes, ${sum(byV.l)} of ${all}. The single note with the most votes is "${esc(GM.plain(best.t))}".` : ''}</p>` : '') + (hint.length ? `<p><b>To look at:</b></p><ul>${hint.map(t => `<li>${t}</li>`).join('')}</ul>` : '') +
      '<p><b>How to make one:</b></p><ol><li>Write one idea on each note, without judging it.</li><li>Put notes that feel related next to each other. Talk about it afterwards.</li><li>Give each group a header that says what its notes share.</li><li>Vote, for example with three dots per person.</li><li>Start with the group that matters most.</li></ol><p>A large group shows what many people wrote about. It does not show how serious the problem is; the votes, or a second look at the notes, tell more about that.</p>';
  },
};
GM.TOOLS['affinity-diagram'] = { name: 'Affinity diagram', kind: 'board', blurb: 'Sort notes and comments into groups by dragging them.', about: '', o: { fit: 'own', pad: 8, title: 'What would make the library better?', titleSize: 13, titlePos: 'start' }, pal: 'tol', start: S => { S.text = SAMPLE; },
  card: S => { S.o.title = ''; S.text = SAMPLE.split('\n').filter((t, i) => !i || /\t(Noise|Light and power|Opening hours)\t/.test(t)).join('\n'); } };
}
