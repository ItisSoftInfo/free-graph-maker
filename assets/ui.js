/* The pages: search, menu, settings, data, reading, files, undo. */
{
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], { esc, isNum } = GM;
let S, D, hist = [], at = -1, open = new Set(), tab = 'data', mode = '', timer = 0, find = '', drag = null, base = null, seq = 0;
const single = () => window.GM_SINGLE, href = t => single() ? '#' + t : (GM.root || '') + (t ? t + '/' : '') + 'index.html';
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } } };
mode = store.get('gm:mode') === 'text' ? 'text' : 'table';
const kind = () => GM.TOOLS[S.tool].kind, plug = () => GM.kindOf(S), variant = S => GM.kindOf(S)?.variant?.(S);

/* ---------- home ---------- */
const REPO = 'https://github.com/ItisSoftInfo/free-graph-maker', CHANNEL = 'https://www.youtube.com/@ItisSoftInfo', online = id => !GM.ONLINE || GM.ONLINE.includes(id), shelves = () => GM.SHELVES.map(([t, l]) => [t, l.filter(online)]).filter(q => q[1].length);
const ASK = 'Write its name in a comment under any of our videos. We will explain it in a video of its own and add it here, free for you to draw.';
const SOON = 'Its video and its page come together. Would you like it first? Say so in a comment under any of our videos.';
const flat = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), tight = t => flat(t).replace(/[^a-z0-9]/g, '');
/* does a graph fit the words typed? every word in its name, its description or its other names; "uvvis" and "box plot" work too */
GM.fits = (id, q) => { const t = GM.TOOLS[id], hay = flat(`${t.name} ${t.blurb} ${GM.WORDS[id] || ''} ${GM.SHELVES.find(s => s[1].includes(id))[0]}`), w = flat(q).split(/[\s,-]+/).filter(Boolean); return !w.length || w.every(k => hay.includes(k)) || (tight(q).length > 2 && tight(hay).includes(tight(q))); };
GM.home = () => {
  S = null; D = null;
  const card = id => {
    const t = GM.TOOLS[id], s = GM.fresh(id); s.dataId = 'h' + id; Object.assign(s.o, { w: 120, h: 78, fit: 'page' }); if (t.card) { t.card(s); GM.load(s); }
    const pic = GM.clean(GM.draw(s).svg).replace(/ width="[^"]*mm" height="[^"]*mm"/, ` role="img" aria-label="Example: ${esc(t.name)}"`);
    return `<a class="card" data-id="${id}" href="${href(id)}">${pic}<b>${esc(t.name)}</b><span>${esc(t.blurb)}</span></a>`;
  };
  const soon = GM.PLAN.filter(id => !online(id)).map(id => esc(GM.TOOLS[id].name));
  document.body.innerHTML = `<header class="bar"><a class="brand" href="${REPO}" title="The Free Graph Maker on GitHub">It is Soft Info</a>${GM.LIST ? `<a id="list" class="main" href="${GM.LIST}">YouTube Playlist</a>` : `<a class="end" href="${CHANNEL}">The videos on YouTube</a>`}</header>
  <main class="home"><h1>Draw your graph, set every detail, take it with you</h1><p class="lead">Paste your data from Excel, change what you like, and download a PNG or an SVG. Free and easy: no account, nothing to install, and your data stay on your device.</p>
  <div class="search"><label class="sr" for="seek">Search for a graph</label><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg><input type="search" id="seek" placeholder="Which graph do you need? Try spectrum, crystal or groups" autocomplete="off" spellcheck="false"><p id="found" role="status"></p><a class="miss" href="#ask">Not here? Ask for it</a></div>
  ${shelves().map(([t, l]) => `<section class="shelf"><h2>${t}</h2><div class="cards">${l.map(card).join('')}</div></section>`).join('')}
  <section class="ask" id="ask"><div><h2 id="askT">Is your graph missing?</h2><p id="askP">${ASK}</p>${soon.length ? `<p class="hint">Coming next, each with its own video: ${soon.join(', ')}.</p>` : ''}</div><a class="go" href="${CHANNEL}">Ask under a video</a></section></main>`;
  document.title = 'Free Graph Maker - online graphs for research';
};
const seek = q => {
  let n = 0; $$('.shelf').forEach(s => { let k = 0; $$('.card', s).forEach(c => { c.hidden = !GM.fits(c.dataset.id, q); if (!c.hidden) k++; }); s.hidden = !k; n += k; });
  const t = q.trim(), soon = t ? GM.PLAN.filter(id => !online(id) && GM.fits(id, t)) : []; $('#found').textContent = !t ? '' : n ? `${n} ${n === 1 ? 'graph' : 'graphs'}. Enter opens the first one.` : soon.length ? '' : `Nothing here yet for “${t}”.`;
  $('#askT').textContent = t && !n ? soon.length ? `${GM.TOOLS[soon[0]].name}: coming soon with its own video` : `You need “${t}”? Ask for it` : 'Is your graph missing?'; $('#askP').textContent = t && !n && soon.length ? SOON : ASK; $('.ask').classList.toggle('hot', !!t && !n);
};

/* ---------- the menu inside a graph: first the kind, then the graph ---------- */
const menuGraphs = k => shelves()[k][1].map(id => `<a href="${href(id)}" data-id="${id}"${id === S.tool ? ' aria-current="page"' : ''}>${esc(GM.TOOLS[id].name)}</a>`).join('');
const menu = on => {
  const m = $('#menu'), b = $('#tool'); if (!m) return; m.hidden = !on; b.setAttribute('aria-expanded', !!on); if (!on) return; const l = shelves(), k = Math.max(0, l.findIndex(q => q[1].includes(S.tool)));
  m.innerHTML = `<div class="lists"><div class="cats" aria-label="Kinds of graphs">${l.map(([t], i) => `<button data-cat="${i}" aria-pressed="${i === k}">${t}</button>`).join('')}</div><div class="graphs" aria-label="Graphs">${menuGraphs(k)}</div></div><a class="all" href="${href('')}">Search all graphs, or ask for a new one</a>`;
};
const menuCat = b => { if (b.getAttribute('aria-pressed') === 'true') return; $$('#menu [data-cat]').forEach(q => q.setAttribute('aria-pressed', q === b)); $('#menu .graphs').innerHTML = menuGraphs(+b.dataset.cat); };

/* ---------- state and undo ---------- */
const snap = () => JSON.stringify({ ...S, dataId: undefined });
const buttons = () => { $('#undo').disabled = at <= 0; $('#redo').disabled = at >= hist.length - 1; };
const remember = () => { clearTimeout(timer); const s = snap(); if (hist[at] === s) return; hist = hist.slice(Math.max(0, at - 60), at + 1); hist.push(s); at = hist.length - 1; store.set('gm:' + S.tool, s); buttons(); };
const later = () => { clearTimeout(timer); timer = setTimeout(remember, 350); $('#undo').disabled = false; };
const head = () => { $('#clearBg').checked = !!S.clear; $('#file').value = S.file || ''; $('#dpi').value = S.dpi || 600; };
const restore = s => { const id = ++seq; S = JSON.parse(s); delete S.styles; const keep = S.series; GM.load(S); keep.forEach((k, i) => { if (S.series[i]) S.series[i] = k; }); S.dataId = id; head(); panel(); under(); paint(); };
const step = d => { remember(); if (!hist[at + d]) return; at += d; restore(hist[at]); store.set('gm:' + S.tool, hist[at]); buttons(); };
const change = full => { paint(); if (full) panel(); later(); };
const say = (t, bad) => { const e = $('#say'); e.textContent = t; e.className = bad ? 'bad' : ''; clearTimeout(say.t); say.t = setTimeout(() => { e.textContent = ''; }, 7000); };

/* ---------- controls ---------- */
const field = (i, v, id) => {
  const a = `id="${id}" data-k="${i.k}"`, a2 = `id="${id}n" data-k="${i.k}"`;
  if (i.y === 'num') return `<span class="num"><input type="range" ${a} min="${i.min}" max="${i.max}" step="${i.step}" value="${v}" tabindex="-1" aria-hidden="true"><input type="number" ${a2} min="${i.min}" max="${i.max}" step="any" value="${v}"><i>${i.unit || ''}</i></span>`;
  if (i.y === 'auto') return `<input type="number" step="any" ${a} value="${v ?? ''}" placeholder="auto">`;
  if (i.y === 'col') return `<span class="col"><input type="color" ${a} value="${esc(v)}" title="${esc(/^#[0-9a-f]{6}$/i.test(v) ? GM.colours.name(v) : '')}: click for all colours"><input type="text" ${a2} value="${esc(v)}" aria-label="${esc(i.t)}, as a code or a name" title="A code or a Matplotlib name: teal, tab:blue, xkcd:sea green" spellcheck="false" maxlength="40"><span class="front">${GM.colours.front.map(q => `<button tabindex="-1" data-front="${q.c}" title="${q.n}" aria-label="${q.n}" style="background:${q.c}"></button>`).join('')}<button tabindex="-1" class="more" data-more="${id}" title="All Matplotlib colours" aria-label="All Matplotlib colours"></button></span></span>`;
  if (i.y === 'chk') return `<input type="checkbox" ${a}${v ? ' checked' : ''}>`;
  if (i.y === 'map') return `<span class="cmap"><select ${a}>${Object.entries({ ...i.opts, ...(GM.pal(v) ? { [v]: `Matplotlib: ${GM.pal(v).n}` } : {}) }).map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select><button data-maps="${i.k}" id="${id}m" title="All Matplotlib colormaps" aria-label="All Matplotlib colormaps"></button></span>`;
  if (i.y === 'sel') return `<select ${a}>${Object.entries(i.opts).map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  return `<input type="text" ${a} value="${esc(v ?? '')}">`;
};
const row = (i, v, id, changed) => `<div class="row${i.y === 'chk' ? ' chk' : ''}"><label for="${id}${i.y === 'num' ? 'n' : ''}">${esc(i.t)}</label>${field(i, v, id)}${changed ? `<button class="back" data-back="${i.k}" title="Back to the start value" aria-label="Back to the start value: ${esc(i.t)}">↺</button>` : ''}</div>`;
const num = (k, t, min, max, step, unit) => ({ k, t, y: 'num', min, max, step, unit }), sel = (k, t, opts) => ({ k, t, y: 'sel', opts }), col = (k, t) => ({ k, t, y: 'col' }), aut = (k, t) => ({ k, t, y: 'auto' }), str = (k, t) => ({ k, t, y: 'txt' });
GM.serItems = box => [str('name', 'Name'), col('col', box ? 'Fill colour' : 'Colour'), ...(box ? [col('edge', 'Outline colour'), col('area', 'Background of its area')] : [num('w', 'Line width', 0, 10, .1, 'pt'), sel('dash', 'Line style', GM.DASHES), num('op', 'Strength', 5, 100, 1, '%'), num('fill', 'Shade under the curve', 0, 100, 1, '%'), sel('mark', 'Symbols', GM.MARKS), num('ms', 'Symbol size', 1, 20, .5, 'pt'), num('every', 'Symbol on every nth point', 1, 200, 1, '')])];
GM.serFields = S => GM.kindOf(S)?.serItems?.(S) || GM.serItems(GM.TOOLS[S.tool].kind === 'box');
GM.ui = { row, num, sel, col, aut, str };
GM.markItems = (m, xy) => {
  const axis = t => xy ? [sel('axis', t, { x: 'Horizontal axis', y: 'Vertical axis' })] : [];
  return m.type === 'area' ? [str('text', 'Text'), ...axis('Along the'), aut('a', 'From'), aut('b', 'To'), col('col', 'Colour'), num('op', 'Strength', 2, 100, 1, '%'), num('size', 'Text size', 4, 32, .5, 'pt')]
    : m.type === 'line' ? [str('text', 'Text'), ...axis('On the'), aut('a', 'Position'), col('col', 'Colour'), num('w', 'Width', .1, 8, .1, 'pt'), sel('dash', 'Style', GM.DASHES), num('size', 'Text size', 4, 32, .5, 'pt')]
      : [str('text', 'Text'), num('a', 'From the left', 0, 100, .5, '%'), num('b', 'From the top', 0, 100, .5, '%'), col('col', 'Colour'), num('size', 'Text size', 4, 40, .5, 'pt')];
};
/* a project file may come from anyone: keep only values of the right kind and size */
const safeItem = (i, v, d) => {
  if (i.y === 'num') return typeof v === 'number' && isFinite(v) ? Math.min(Math.max(v, i.min), i.max) : d;
  if (i.y === 'auto') return typeof v === 'number' && isFinite(v) ? v : null;
  if (i.y === 'col') return /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  if (i.y === 'chk') return typeof v === 'boolean' ? v : d;
  if (i.y === 'sel') return Object.hasOwn(i.opts, v) ? v : d; if (i.y === 'map') return Object.hasOwn(i.opts, v) || (/^map:/.test(v) && GM.pal(v)) ? v : d;
  return typeof v === 'string' ? v.slice(0, 400) : d;
};
GM.safe = p => {
  const keep = GM.data, K = GM.KIND[GM.TOOLS[p.tool].kind], S = GM.fresh(p.tool), box = GM.TOOLS[p.tool].kind === 'box', s400 = v => String(v ?? '').slice(0, 400), fin = v => typeof v === 'number' && isFinite(v), list = a => Array.isArray(a) ? a.filter(v => v && typeof v === 'object') : [];
  GM.GROUPS.forEach(g => g.items.forEach(i => { if (p.o && i.k in p.o && i.k in S.o) S.o[i.k] = safeItem(i, p.o[i.k], S.o[i.k]); }));
  if (typeof p.text === 'string') { S.text = p.text; S.sample = p.sample === true; S.tags = list(p.tags).filter(t => fin(t.s) && fin(t.x) && fin(t.tol)).map(t => ({ s: t.s, x: t.x, tol: t.tol, text: s400(t.text) })); }
  if ((K ? Object.keys(K.layouts || {}) : box ? ['cols', 'long'] : ['xy', 'xyxy']).includes(p.layout)) S.layout = p.layout; if (GM.pal(p.pal)) S.pal = p.pal;
  if (K?.safe) K.safe(S, p, { safeItem, list, s400, fin }); S.series = []; GM.load(S); const n = S.series.length, fields = GM.serFields(S);
  list(p.series).slice(0, n).forEach((q, i) => { const s = S.series[i]; fields.forEach(t => { if (t.k in q) s[t.k] = safeItem(t, q[t.k], s[t.k]); }); s.on = q.on !== false; });
  S.styles = list(p.series).map(q => Object.fromEntries(fields.filter(t => t.k !== 'name' && t.k in q).map(t => [t.k, safeItem(t, q[t.k])]).filter(e => e[1] !== undefined)));
  S.marks = list(p.marks).filter(m => ['area', 'line', 'note'].includes(m.type)).map(m => ({ type: m.type, axis: m.axis === 'y' || !GM.numX(S) ? 'y' : 'x', ...Object.fromEntries(GM.markItems(m, false).map(t => [t.k, safeItem(t, m[t.k], { col: '#666666', text: '' }[t.k] ?? t.min)])) }));
  S.peaks = Array.isArray(p.peaks) ? list(p.peaks).filter(k => fin(k.x) && Number.isInteger(k.s) && k.s >= 0 && k.s < n).map(k => ({ s: k.s, x: k.x, text: s400(k.text), on: k.on !== false, ...(fin(k.fwhm) ? { fwhm: k.fwhm } : {}), ...(fin(k.prom) ? { prom: k.prom } : {}) })) : null;
  S.file = s400(p.file); S.dpi = [150, 300, 600, 1200].includes(p.dpi) ? p.dpi : 600; S.clear = p.clear === true; if (fin(p.lam) && p.lam > 0) S.lam = p.lam;
  GM.data = keep; return S;
};
const custom = {
  series: () => {
    const K = plug(), box = kind() === 'box', fields = GM.serFields(S), sw = id => GM.palette(id, 5).map(c => `<i style="background:${c}"></i>`).join(''), map = /^map:/.test(S.pal) && GM.pal(S.pal);
    return `<div class="pals" role="group" aria-label="Colour sets">${Object.entries(GM.PAL).map(([k, p]) => `<button data-pal="${k}" aria-pressed="${S.pal === k}"><span>${sw(k)}</span>${esc(p.n)}</button>`).join('')}<button id="maps" class="maps" aria-pressed="${!!map}"><span>${map ? sw(S.pal) : ['plasma', 'coolwarm', 'viridis'].map(m => [.1, .35, .6, .85].map(t => `<i style="background:${GM.colours.at(m, t)}"></i>`).join('')).join('')}</span>${map ? `Matplotlib: ${esc(map.n)}. Change it` : 'All Matplotlib colormaps'}</button></div>` +
      S.series.map((s, i) => `<details class="sub" data-sub="s${i}"${open.has('s' + i) ? ' open' : ''}><summary><i class="dot" style="background:${esc(s.col)}"></i>${esc(GM.plain(s.name || S.o.bdNone || ''))}</summary><div data-list="series" data-i="${i}">${fields.filter(t => t.k !== 'area').map(t => row(t, t.k === 'edge' ? s.edge || s.col : s[t.k], `s${i}${t.k}`)).join('')}${row({ k: 'on', t: 'Show it', y: 'chk' }, s.on, `s${i}on`)}${S.series.length > 1 && !box && !K?.noSame ? `<button data-same="${i}">Use this line style for all</button>` : ''}</div></details>`).join('');
  },
  peaks: () => {
    if (!S.o.peakShow) return ''; const l = D?.pk || [];
    return `<p class="hint">${S.peaks ? 'This is your own list.' : 'Found by the page. Change any row and the list becomes yours.'}</p><div class="pk" data-list="peaks">${l.map((p, i) => `<div data-i="${i}"><input type="checkbox" id="p${i}on" data-k="on" aria-label="Show"${p.on ? ' checked' : ''}><i class="dot" style="background:${esc(S.series[p.s]?.col || '#999999')}"></i><input type="number" id="p${i}x" step="any" data-k="x" aria-label="Position" value="${+p.x.toFixed(4)}"><input type="text" id="p${i}t" data-k="text" aria-label="Name" value="${esc(p.text)}" placeholder="name"><button data-del="${i}" aria-label="Remove this peak">×</button></div>`).join('')}</div><div class="btns"><button data-addpk="1">Add a peak</button>${S.peaks ? '<button data-autopk="1">Find the peaks again</button>' : ''}</div>`;
  },
  areas: () => `<p class="hint">The colour of each group\u2019s area. Choose one, and the background shows it.</p>` + S.series.map((s, i) => `<div data-list="series" data-i="${i}">${row({ k: 'area', t: GM.plain(s.name), y: 'col' }, s.area || GM.boxes.tint(s), `s${i}area`)}</div>`).join(''),
  marks: () => `<div class="btns"><button data-add="area">Add a shaded area</button><button data-add="line">Add a line</button><button data-add="note">Add a note</button></div>` + S.marks.map((m, i) => `<details class="sub" data-sub="m${i}"${open.has('m' + i) ? ' open' : ''}><summary>${{ area: 'Shaded area', line: 'Line', note: 'Note' }[m.type]}${m.text ? ': ' + esc(GM.plain(m.text)) : ''}</summary><div data-list="marks" data-i="${i}">${GM.markItems(m, GM.numX(S)).map(t => row(t, m[t.k], `m${i}${t.k}`)).join('')}<button data-delmark="${i}">Remove</button></div></details>`).join(''),
};
const startValues = () => { const d = GM.data, v = variant(S), s = GM.fresh(S.tool, v); GM.data = d; s.variant = v; return s; };
const panel = () => {
  const f = find.trim().toLowerCase(), box = kind() === 'box', K = plug(); if (!base || base.tool !== S.tool || base.variant !== variant(S)) base = startValues();
  $('#groups').innerHTML = GM.groupsFor(S).map(g => {
    const t = K?.titles?.(S)[g.id] || (box && g.tb ? g.tb : g.t), inT = !f || t.toLowerCase().includes(f), it = g.items.filter(i => (!i.when || i.when(S)) && (inT || i.t.toLowerCase().includes(f)));
    const extra = g.custom && (inT || (g.custom === 'series' && GM.serFields(S).some(i => i.t.toLowerCase().includes(f)))) ? (custom[g.custom] || (() => K.custom[g.custom](S, D, open)))() : '';
    if (f && !it.length && !extra) return '';
    const pre = g.id === 'size' && !f ? `<div class="btns">${Object.entries(GM.PRESETS).map(([k, p]) => `<button data-preset="${k}">${esc(p.n)}</button>`).join('')}</div>` : '';
    const tip = g.id === 'title' && !f ? '<p class="hint">In any text: ^{2} raises, _{2} lowers, *d* makes italic.</p>' : '';
    return `<details class="grp" id="g-${g.id}" data-grp="${g.id}"${f || open.has(g.id) ? ' open' : ''}><summary>${esc(t)}</summary><div data-list="o">${pre}${tip}${g.note ? `<p class="hint">${esc(g.note)}</p>` : ''}${g.first ? extra : ''}${it.map(i => row(i, S.o[i.k], 'o-' + i.k, S.o[i.k] !== base.o[i.k])).join('')}</div>${g.first ? '' : extra}</details>`;
  }).join('') || '<p class="hint" style="margin:14px">No setting with that word.</p>';
};

/* ---------- the picture ---------- */
const paint = () => {
  D = GM.draw(S); const st = $('#stage');
  st.innerHTML = D.svg.replace(/ width="[^"]*mm" height="[^"]*mm"/, ' role="img" aria-label="Your graph"') + '<div id="tip" hidden></div>'; st.style.setProperty('--ar', D.W / D.H);
  st.classList.toggle('clear', !!S.clear); $('#sz').textContent = `${GM.r(D.W / GM.MM, 1)} × ${GM.r(D.H / GM.MM, 1)} mm on paper,`;
  const d = S.dpi || 600; $('#px').textContent = `${Math.round(D.W / 72 * d)} × ${Math.round(D.H / 72 * d)} pixels as PNG. ${plug()?.hint?.(S) || 'Click any part of the graph to change it.'}`;
  const msg = D.empty ? S.note : D.warn.join(' '); $('#warn').textContent = msg; $('#warn').hidden = !msg;
  /* the lower part follows the drawing: the reading, the field plan, and the sheet when a plan gives way to a plot */
  if (tab !== 'data' || plug()?.dataTab?.(S, D)?.whole || !$('#sheet, #text') || extra !== (plug()?.dataTab?.(S, D)?.html || '')) under();
  else if ($('#about')) $('#about').textContent = source();
};

/* ---------- under the graph ---------- */
const tbl = (h, rows) => `<div class="scroll"><table><thead><tr>${h.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const rt = s => GM.rich(String(s)).map(p => { const t = esc(p.t); return p.s === 1 ? `<sup>${t}</sup>` : p.s === -1 ? `<sub>${t}</sub>` : p.it ? `<em>${t}</em>` : t; }).join('');
const nm = i => `<i class="dot" style="background:${esc(S.series[i].col)}"></i>${rt(S.series[i].name)}`;
const SOURCES = [[1.5406, 'Copper, 1.5406 Å'], [1.789, 'Cobalt, 1.7890 Å'], [1.936, 'Iron, 1.9360 Å'], [2.2897, 'Chromium, 2.2897 Å'], [.7093, 'Molybdenum, 0.7093 Å']];
Object.assign(GM.ui, { tbl, rt, nm });
GM.scherrer = (x2, fwhm, lam) => .9 * lam / 10 / (fwhm * Math.PI / 180 * Math.cos(x2 / 2 * Math.PI / 180));
/* straight line through absorbance and concentration, when the names start with numbers */
GM.beer = (S, D, at) => {
  const p = D.cur.map(c => [parseFloat(GM.plain(c.s.name).replace(',', '.')), GM.yAt({ x: c.x, y: c.y0 }, at)]).filter(a => isNum(a[0])); if (new Set(p.map(a => a[0])).size < 3) return null;
  const n = p.length, m = k => p.reduce((s, a) => s + a[k], 0) / n, mx = m(0), my = m(1), s = (i, j) => p.reduce((t, a) => t + (a[i] - [mx, my][i]) * (a[j] - [mx, my][j]), 0), k = s(0, 1) / s(0, 0);
  return { k, c: my - k * mx, lo: Math.min(...p.map(a => a[0])), hi: Math.max(...p.map(a => a[0])), r2: s(0, 1) ** 2 / s(0, 0) / s(1, 1) };
};
/* PL and UV-Vis compare all curves: every peak, also after names were typed; a name goes to the same peak of the other curves */
const everyPeak = () => {
  const own = S.peaks, auto = GM.peakList({ ...S, peaks: null, o: { ...S.o, peakSer: 'all' } }, D.cur), w = D.x1 - D.x0, near = (a, b, k) => Math.abs(a.x - b.x) <= Math.abs(w) * k;
  const seen = auto.filter(p => !own.some(q => !q.on && q.s === p.s && near(p, q, .01))).map(p => { const q = own.filter(q => q.on && q.text && near(p, q, q.s === p.s ? .01 : .035)).sort((a, b) => (b.s === p.s) - (a.s === p.s) || Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; return q ? { ...p, text: q.text } : p; });
  return [...seen, ...own.filter(q => q.on && !seen.some(p => p.s === q.s && near(p, q, .01)))].sort((a, b) => a.s - b.s || a.x - b.x);
};
const read = () => {
  const f = (v, d = 1) => GM.fmt(v, d), t = S.tool, o = S.o; if (D.empty) return '<p>No data yet.</p>'; if (plug()) return plug().read(S, D);
  const lit = GM.light.of(S);
  if (kind() === 'box') {
    const g = D.groups, top = [...g].sort((a, b) => b.b.med - a.b.med)[0], wide = [...g].sort((a, b) => b.b.iqr - a.b.iqr)[0], few = g.filter(a => !a.alone && a.b.n <= 5);
    return '<p>The line in a box is the median: half of the values are below it. The box holds the middle half of the values. Points beyond the whiskers are possible outliers: check them, but do not delete them for that reason alone.</p>' +
      tbl(['Group', 'n', 'Median', 'Lower quartile', 'Upper quartile', 'Box height (IQR)', 'Whiskers', 'Outside', 'Mean', 'SD'], g.map(a => [nm(a.i), a.b.n, f(a.b.med, 2), f(a.b.q1, 2), f(a.b.q3, 2), f(a.b.iqr, 2), `${f(a.b.lo, 2)} to ${f(a.b.hi, 2)}`, a.b.out.length ? a.b.out.map(v => f(v, 2)).join(', ') : 'none', f(a.b.mean, 2), f(a.b.sd, 2)])) +
      (g.length > 1 ? `<p>Highest median: <b>${rt(top.s.name)}</b> (${f(top.b.med, 2)}). Widest middle half: <b>${rt(wide.s.name)}</b> (${f(wide.b.iqr, 2)}). Overlapping boxes do not prove that groups are equal, and separate boxes are not a test. Use a statistical test for that.</p>` : '') +
      (few.length ? `<p class="few">Few values: ${few.map(a => `<b>${rt(a.s.name)}</b> (${a.b.n})`).join(', ')}. A box made of so few values changes with every single one of them, so show their points instead: Points and outliers, <b>Points only, no box</b>.</p>` : '') +
      `<p>For your caption: <b id="caption">${esc(GM.boxes.caption(g, o))}</b></p>`;
  }
  const list = (lit && S.peaks ? everyPeak() : S.peaks || GM.peakList({ ...S, o: { ...o, peakSer: lit ? 'all' : o.peakSer } }, D.cur)).filter(p => p.on && D.cur.some(c => c.i === p.s)).map(p => {
    const c = D.cur.find(c => c.i === p.s), near = p.fwhm ? p : GM.peaks(c.x, c.y0, { down: o.peakDown, prom: .5, dist: 0, max: 400 }).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0], ok = near && Math.abs(near.x - p.x) < (c.x[c.x.length - 1] - c.x[0]) * .005;
    return { ...p, y: GM.yAt({ x: c.x, y: c.y0 }, p.x), fwhm: ok ? near.fwhm : 0, prom: ok ? near.prom : 0 };
  });
  if (!list.length) return '<p>No peaks were found. Lower "Smallest peak to find" under "Peaks and labels".</p>';
  if (t === 'xrd') {
    const lam = S.lam || 1.5406, most = {}; list.forEach(p => { most[p.s] = Math.max(most[p.s] || 0, p.prom); });
    return `<p>Each peak comes from one set of planes in a crystal. Bragg’s law turns its angle into the distance between those planes. A broader peak means smaller crystallites.</p><div class="row in"><label for="lam">X-ray source</label><select id="lam">${SOURCES.map(([v, n]) => `<option value="${v}"${v === lam ? ' selected' : ''}>${n}</option>`).join('')}</select></div><br>` +
      tbl(['Curve', 'Planes', '2θ (°)', 'Plane distance <em>d</em> (Å)', 'Height (%)', 'Width at half height (°)', 'Crystallite size (nm)'], list.map(p => [nm(p.s), esc(p.text) || '–', f(p.x, 2), f(lam / 2 / Math.sin(p.x / 360 * Math.PI), 3), p.prom ? f(p.prom / most[p.s] * 100, 0) : '–', p.fwhm ? f(p.fwhm, 2) : '–', p.fwhm ? f(GM.scherrer(p.x, p.fwhm, lam), 0) : '–'])) +
      '<p>The size comes from the Scherrer equation with a shape factor of 0.9. It leaves out the broadening of the instrument, so the true size is larger. To name the material, compare the <em>d</em> values with a reference pattern.</p>';
  }
  if (t === 'ftir' || t === 'raman') {
    const ref = t === 'ftir' ? GM.IR : GM.RAMAN, ratio = t === 'raman' ? D.cur.map(c => { const at = (a, b) => list.find(p => p.s === c.i && p.x >= a && p.x <= b && p.prom), d = at(1320, 1370), g = at(1570, 1605); return d && g ? `<p>${nm(c.i)}: the D band is ${f(GM.overLine(c, d.x, g.x), 2)} times as high as the G band, both measured from a straight line under the two bands. In graphite-like carbon, more defects first raise this ratio.</p>` : ''; }).join('') : '';
    return `<p>${t === 'ftir' ? 'Each dip is light taken up by a bond. The position suggests the bond. Use several bands together before you name a substance.' : 'Each peak is a vibration. Its position suggests what vibrates, and ratios of heights compare samples.'}</p>` + tbl(['Curve', 'Position (cm<sup>−1</sup>)', 'Usually'], list.map(p => [nm(p.s), f(p.x, 0), GM.lookup(ref, p.x).map(rt).join('<br>') || 'not in this page’s short list'])) + ratio + '<p>These are usual ranges, not proof. Neighbouring groups and hydrogen bonds move a band.</p>';
  }
  if (t === 'pl') return GM.light.read(S, D, list);
  const main = {}; list.forEach(p => { if (!main[p.s] || p.prom > main[p.s].prom) main[p.s] = p; }); const m = Object.values(main), num = i => parseFloat(GM.plain(S.series[i].name).replace(',', '.')), std = m.filter(p => isNum(num(p.s))).sort((a, b) => num(b.s) - num(a.s)), L0 = (std.length > 2 ? std[0] : m[m.length - 1]).x, b = GM.beer(S, D, L0);
  /* curves without a number in front of their name are unknown samples: read them from the line */
  const unit = b ? esc(GM.plain(S.series[std[0].s].name).replace(/^[\s\d.,+-]+/, '').trim()) : '', un = b ? D.cur.filter(c => !isNum(num(c.i))).map(c => {
    const a = GM.yAt({ x: c.x, y: c.y0 }, L0), v = (a - b.c) / b.k, far = v > b.hi * 1.005 ? 'above the strongest standard: dilute the sample and measure again' : v < b.lo * .995 ? 'below the weakest standard: add weaker standards' : '';
    return `<p>${nm(c.i)}: absorbance ${f(a, 3)}, so the line gives <b>${f(v, 2)} ${unit}</b>.${far ? ` This is ${far}.` : ''}</p>`;
  }).join('') : '';
  return '<p>The peak position tells what absorbs. The height tells how much of it there is.</p>' + tbl(['Curve', 'Highest peak (nm)', 'Absorbance there', 'Photon energy (eV)'], m.map(p => { const l = GM.light.nm(S, p.x); return [nm(p.s), f(l, 0), f(p.y, 3), f(1239.84 / l, 2)]; })) +
    (b ? `<p>The names start with numbers, so the page takes them as concentrations and fits a straight line at ${f(GM.light.nm(S, L0), 0)} nm: absorbance = ${f(b.k, 4)} × concentration ${b.c < 0 ? '−' : '+'} ${Math.abs(b.c).toFixed(4)}, R<sup>2</sup> = ${f(b.r2, 4)}. The Beer–Lambert law expects a straight line. Read an unknown sample from it only inside this range.</p>${un || '<p>To get the concentration of an unknown sample, add its curve as one more column and give it a name without a number in front.</p>'}` : '');
};
const OWN = 'Your data. They stay on this device.';
let extra = '';                                                       // what a graph shows above its table
const source = () => S.sample ? (plug()?.about?.(S) || GM.TOOLS[S.tool].about) + ' Replace it with your own data.' : OWN;   // the line above the table
const under = () => {
  $$('[role=tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab)); const u = $('#under');
  if (tab === 'data') {
    const K = plug(); extra = K?.dataTab?.(S, D)?.html || ''; if (K?.dataTab?.(S, D)?.whole) { u.innerHTML = K.dataTab(S, D).html; return; }
    const lay = K ? K.layouts || {} : kind() === 'box' ? { cols: 'One column per group', long: 'Two columns: group, value' } : { xy: 'First column x, then one column per curve', xyxy: 'Pairs of columns: x, y, x, y' };
    u.innerHTML = `<p id="about">${esc(source())}</p>${K?.dataTab?.(S, D)?.html || ''}<div class="btns"><span class="seg" role="group" aria-label="Show the data as"><button data-mode="table" aria-pressed="${mode !== 'text'}">Table</button><button data-mode="text" aria-pressed="${mode === 'text'}">Text</button></span><button id="pick">Open a file (CSV, TXT, XY)</button><button id="clear">Clear</button>${S.sample ? '' : '<button id="sample">Bring the sample back</button>'}<span class="row in"${Object.keys(lay).length < 2 ? ' hidden' : ''}><label for="lay">Columns</label><select id="lay">${Object.entries(lay).map(([k, t]) => `<option value="${k}"${k === S.layout ? ' selected' : ''}>${t}</option>`).join('')}</select></span></div>
    ${mode === 'text' ? `<label for="text" class="hint">${K?.textHint?.(S) || 'Paste from Excel, or drop a file here'}</label><textarea id="text" rows="11" spellcheck="false">${esc(S.text)}</textarea>` : `<p class="hint">Click a cell and type. To use your own table, copy it in Excel, click cell A1 here and press Ctrl\u00a0+\u00a0V.${K?.textHint ? ' ' + K.textHint(S).replace(/ ?Paste from Excel.*$/, '') : ''}</p>${GM.tableHtml()}`}<p id="note" role="status">${esc(S.note)}</p>`;
    if (mode !== 'text') GM.tableOpen(S.text, sheetFor(K));
  } else u.innerHTML = read();
};
/* what the sheet needs to know about the data of this graph */
const sheetFor = K => {
  const k = kind(), box = k === 'box', nums = K ? K.nums?.(S) : box && S.layout === 'long' ? [1] : null;
  return { tool: S.tool, cells: t => (K?.cells ? K.cells(t, S.layout) : GM.table(t).rows), change: (t, soft) => newData(t, true, soft), numeric: c => nums ? nums.includes(c) : !K, head: K?.head ? r => K.head(r, S) : null, undo: () => step(-1), redo: () => step(1), say,
    colours: n => { const c = S.series.map(s => s.col); if (K) return K.colours?.(S, n) || []; if (box) return S.layout === 'long' ? [] : c; return S.layout === 'xyxy' ? c.flatMap(q => [q, q]) : c.length === n - 1 ? [null, ...c] : []; } };
};
/* settings that describe the sample and not the look: emptied for own data, back with the sample */
const about = (S, back) => (GM.TOOLS[S.tool].dataKeys || []).forEach(k => { const d0 = GM.fresh(S.tool).o[k]; if (back) S.o[k] = d0; else if (byKey[k].y === 'auto' && S.o[k] === d0) S.o[k] = null; });
const newData = (text, own = true, soft = false) => { const was = S.text; S.text = text; if (own) { if (S.sample && !GM.keeps(was, text)) about(S); S.sample = false; if (!soft) S.tags = []; plug()?.own?.(S, was, D); if (plug()?.names && !GM.keeps(was, text)) { const d0 = GM.fresh(S.tool); plug().names.forEach(k => { if (S.o[k] === d0.o[k]) S.o[k] = ''; }); } } if (!soft) S.peaks = null; GM.load(S); S.dataId = ++seq; const n = $('#note'), b = $('#about'); if (n) n.textContent = S.note; if (b && !S.sample) b.textContent = OWN; change(true); };

/* ---------- start ---------- */
GM.start = tool => {
  if (!GM.TOOLS[tool]) return GM.home(); GM.colours.close();
  const t = GM.TOOLS[tool]; document.title = `${t.name} maker - It is Soft Info`;
  document.body.innerHTML = `<header class="bar"><a class="brand" href="${href('')}">It is Soft Info</a><div class="pick"><button id="tool" aria-haspopup="true" aria-expanded="false" title="Choose another graph">${t.name}</button><div id="menu" hidden></div></div>${GM.VIDEOS?.[tool] ? `<a id="watch" class="main" href="${GM.VIDEOS[tool]}">Watch the video</a>` : ''}
    <span class="end"><button id="undo" title="Ctrl+Z">Undo</button><button id="redo" title="Ctrl+Y">Redo</button><button id="reset">Start again</button><button id="openP">Open project</button><button id="saveP">Save project</button></span></header>
  <main class="work"><section class="left"><h1 class="sr">${t.name} maker</h1><div class="take"><button id="png" class="main">Download PNG</button><label class="sr" for="dpi">Sharpness</label><select id="dpi">${[150, 300, 600, 1200].map(d => `<option value="${d}">${d} dpi</option>`).join('')}</select><button id="svg" class="main">Download SVG</button><button id="copy">Copy picture</button><span class="row in"><input type="checkbox" id="clearBg"><label for="clearBg">See-through background</label></span><span class="row in"><label for="file">File name</label><input type="text" id="file" placeholder="${t.name}"></span></div>
    <p class="hint"><span id="sz"></span> <span id="px"></span></p><div id="stage"></div><p id="warn" role="alert" hidden></p><p id="say" role="status"></p>
    <div class="tabs" role="tablist"><button role="tab" data-tab="data">Your data</button><button role="tab" data-tab="read">Read the graph</button></div><div id="under" role="tabpanel"></div></section>
  <aside class="right" aria-label="Settings"><div class="seek"><label for="find">Find a setting</label><input type="search" id="find" placeholder="colour, size, tick, legend"></div><div id="groups"></div><details class="grp"><summary>Use the style of another project</summary><div><p class="hint">Takes sizes, colours and line styles from a saved project. Your data, titles and axis limits stay.</p><button id="style">Choose a project file</button></div></details></aside></main>
  <input type="file" id="fData" hidden accept=".csv,.txt,.xy,.dat,.tsv,.asc,.dpt"><input type="file" id="fProj" hidden accept=".json"><input type="file" id="fStyle" hidden accept=".json">`;
  open = new Set(GM.KIND[t.kind]?.open || t.open || ['size', 'series']); tab = 'data'; find = ''; hist = []; at = -1; base = null;
  const old = store.get('gm:' + tool); let back = false;
  S = GM.fresh(tool); S.dataId = ++seq; const first = snap();
  if (old) try { hist = [first]; at = 0; restore(JSON.stringify(GM.safe({ ...JSON.parse(old), tool }))); back = true; } catch { hist = []; at = -1; S = GM.fresh(tool); S.dataId = ++seq; }
  if (!back) { head(); panel(); paint(); under(); panel(); }
  remember(); buttons(); if (back) say('Your last work on this graph is back. "Start again" brings the sample.');
};

/* ---------- events, once for the whole page ---------- */
const byKey = {}; GM.GROUPS.forEach(g => g.items.forEach(i => { byKey[i.k] = i; }));
const val = e => e.type === 'checkbox' ? e.checked : e.type === 'number' ? (e.value === '' ? null : +e.value) : e.type === 'range' ? +e.value : e.value;
document.addEventListener('input', ev => {
  if (ev.target.id === 'seek') { seek(ev.target.value); return; }
  if (!S) return; const e = ev.target, k = e.dataset.k;
  if (e.id === 'find') { find = e.value; panel(); return; }
  if (e.id === 'text') { clearTimeout(newData.t); newData.t = setTimeout(() => newData(e.value), 250); return; }
  if (e.id === 'file') { S.file = e.value; later(); return; }
  if (!k) return; let v = val(e); const l = e.closest('[data-list]'), where = l.dataset.list, pair = e.closest('.num,.col');
  if (e.type === 'text' && pair) { const h = v.trim().length > 1 ? GM.colours.find(v) : null; if (!h) return; v = h; }
  const mayBeEmpty = where === 'o' ? byKey[k].y === 'auto' : where !== 'peaks' && !pair;
  if (e.type === 'number' && v === null && !mayBeEmpty) return;
  if (e.type === 'number' && pair) { const bad = v < +e.min || v > +e.max; e.setCustomValidity(bad ? `${e.min} to ${e.max}` : ''); if (bad) return; }
  if (where === 'o' && /Step$/.test(k) && v !== null && v <= 0) return;
  if (where === 'o' && /Dec$/.test(k) && v !== null && !(Number.isInteger(v) && v >= 0 && v <= 8)) return;
  if (pair) $$('input', pair).forEach(o => { if (o !== e) o.value = v; });
  if (where === 'o') { S.o[k] = v; if (k === 'areas' && v === 'own' && !S.series.some(s => s.area)) S.series.forEach(s => { s.area = GM.boxes.tint(s); }); if (whatChanged(k)) reload(); if (['prom', 'dist', 'maxPk', 'peakSer', 'peakDown'].includes(k)) S.peaks = null; }
  else if (where === 'series') { const s = S.series[+l.dataset.i]; s[k] = v; if (k === 'col') $('.dot', l.closest('details')).style.background = v; if (k === 'area' && S.o.areas !== 'own') { if (S.o.areas === 'box') S.series.forEach(q => { q.area ||= GM.boxes.tint(q); }); S.o.areas = 'own'; } }
  else if (where === 'marks') S.marks[+l.dataset.i][k] = v;
  else if (where === 'peaks') { const i = +e.closest('[data-i]').dataset.i; if (k === 'x' && v === null) return; if (!S.peaks) S.peaks = D.pk.map(p => ({ ...p })); S.peaks[i][k] = v; if (k === 'x') { delete S.peaks[i].fwhm; delete S.peaks[i].prom; } }
  else { if (plug().edit ? plug().edit(S, where, +l.dataset.i, k, v) : (S[where][+l.dataset.i][k] = v, false)) reload(); }
  paint(); later();
});
/* does the graph read its data again after this setting? */
const whatChanged = k => (plug() || GM.TOOLS[S.tool]).changed?.(S, k);
/* the data changed through a setting or a click on the figure */
const reload = () => { GM.load(S); S.dataId = ++seq; if (tab !== 'data') return; if ($('#text')) $('#text').value = S.text; if ($('#sheet')) GM.tableNew(S.text); if ($('#note')) $('#note').textContent = S.note; };
const STAY = ['title', 'xTitle', 'yTitle', 'xMin', 'xMax', 'yMin', 'yMax', 'xStep', 'yStep', 'xDec', 'yDec', 'xRev', 'yRev', 'yLog', 'peakShow', 'peakDown', 'peakUnit', 'peakSer', 'prom', 'dist', 'maxPk', 'label', 'peakDec', 'base', 'lam', 'smooth', 'poly', 'norm', 'stack', 'gap', 'xIn', 'xKind', 'jac', 'topAx', 'topTitle', 'topStep', 'topDec', 'light', 'exc', 'excPos', 'binW', 'binAt', 'order'];
document.addEventListener('change', ev => {
  if (!S) return; const e = ev.target, id = e.id;
  if (id === 'dpi') { S.dpi = +e.value; paint(); later(); return; }
  if (id === 'clearBg') { S.clear = e.checked; paint(); later(); return; }
  if (id === 'lay') { S.layout = e.value; newData(S.text, !S.sample); return; }
  if (id === 'lam') { S.lam = +e.value; under(); later(); return; }
  if (e.type === 'file') {
    const f = e.files[0]; if (!f) return;
    f.text().then(x => {
      e.value = '';
      if (id === 'fData') { S.file = S.file || f.name.replace(/\.[^.]+$/, ''); head(); newData(x); tab = 'data'; under(); say(`${f.name}: ${S.note}`); return; }
      let p; try { p = JSON.parse(x); if (!p.o || !Array.isArray(p.series) || !GM.TOOLS[p.tool]) throw 0; } catch { say('That file is not a saved project of this page.', true); return; }
      if (id === 'fProj') {
        const whole = JSON.stringify(GM.safe(p));
        if (p.tool !== S.tool) { store.set('gm:' + p.tool, whole); if (single()) location.hash = p.tool; else location.href = href(p.tool); return; }
        restore(whole); remember(); say('Project opened.'); return;
      }
      p = GM.safe(p); p.series = p.styles.length ? p.styles : p.series;
      Object.keys(S.o).forEach(k => { if (k in p.o && !STAY.includes(k) && !(plug()?.stay || []).includes(k)) S.o[k] = p.o[k]; }); if (p.pal) S.pal = p.pal;
      const c = GM.palette(S.pal, S.series.length); S.series.forEach((s, i) => { const q = p.series[i % (p.series.length || 1)] || {}; ['w', 'dash', 'op', 'mark', 'ms', 'every', 'fill'].forEach(k => { if (k in q) s[k] = q[k]; }); s.col = p.series[i]?.col || c[i]; if (p.series[i]?.edge) s.edge = p.series[i].edge; else delete s.edge; if (p.series[i]?.area) s.area = p.series[i].area; });
      change(true); say('Style taken over.');
    }); return;
  }
  /* some settings show or hide others: draw the list again and keep the place */
  if (e.dataset.k) again(e.tagName !== 'SELECT', id);
});
/* The list drawn again under a pressed mouse button would swallow that click or drag, so it waits until the button is up. */
let held = false, due = null;
const again = (wait, id) => {
  if (wait && held) { due = () => again(false); return; }
  const f = document.activeElement, i = id || f?.id, c = f?.id === i && f.type === 'text' ? [f.selectionStart, f.selectionEnd] : null; due = null; panel();
  const n = i && document.getElementById(i); if (n) { n.focus({ preventScroll: true }); if (c && n.type === 'text') n.setSelectionRange(...c); } remember();
};
/* a title clicked a moment ago is open already, but the browser has not told us yet: look before drawing the list again */
const up = () => { held = false; if (!due) return; if (!find) $$('#groups details').forEach(d => { const k = d.dataset.grp || d.dataset.sub; if (k) open[d.open ? 'add' : 'delete'](k); }); due(); };
document.addEventListener('pointerdown', () => { held = true; }, true);
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => setTimeout(up, 0), true));
document.addEventListener('pointermove', ev => { if (held && !ev.buttons) up(); }, true);
GM.fileName = S => (S.file || GM.TOOLS[S.tool].name).replace(/[\\/:*?"<>|\s]+/g, ' ').trim() || 'graph';
const files = {
  png: async () => { try { GM.save(await GM.png(GM.clean(D.svg, S.clear), D.W, D.H, S.dpi || 600), GM.fileName(S) + '.png'); say('PNG saved.'); } catch { say('The picture is too large for this browser. Choose a lower dpi, or take the SVG.', true); } },
  svg: () => { GM.save(new Blob([GM.clean(D.svg, S.clear)], { type: 'image/svg+xml' }), GM.fileName(S) + '.svg'); say('SVG saved.'); },
  copy: async () => {
    const d = S.dpi || 600; let big = false;                                /* the resolution chosen beside Download PNG */
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': GM.png(GM.clean(D.svg, S.clear), D.W, D.H, d).catch(e => { big = true; throw e; }) })]); say(`Copied at ${d} dpi, ${Math.round(D.W / 72 * d)} × ${Math.round(D.H / 72 * d)} pixels. Paste it into Word or PowerPoint.`); }
    catch { say(big ? 'The picture is too large for this browser. Choose a lower dpi, or take the SVG.' : 'This browser does not allow copying pictures. Download the PNG instead.', true); }
  },
};
/* a colour chosen in the window or in the row in front goes through the field, like a typed one */
const setColour = (id, c) => { const f = document.getElementById(id); if (!f) return; f.value = c; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); };
const pickFor = id => { const f = document.getElementById(id); if (!f) return; const l = new Set([...S.series.map(s => s.col), ...S.series.map(s => s.edge), ...S.marks.map(m => m.col), ...(S.regs || []).map(q => q.col)].filter(c => /^#[0-9a-f]{6}$/i.test(c || ''))); GM.colours.open(id, f.value, c => setColour(id, c), [...l].slice(0, 12)); };
const useSet = id => { S.pal = id; const c = GM.palette(id, S.series.length), h = GM.pal(id).dash; S.series.forEach((s, i) => { s.col = c[i]; delete s.edge; s.dash = h ? h[i % h.length] : 'solid'; }); change(true); };
const showPart = (g, s, sub = s && 's' + s) => {
  open.add(g); if (sub) open.add(sub); find = ''; $('#find').value = ''; panel();
  const t = (sub && $(`[data-sub="${sub}"]`)) || $('#g-' + g); if (!t) return; const p = $('.right');
  if (getComputedStyle(p).overflowY === 'auto') p.scrollTop += t.getBoundingClientRect().top - p.getBoundingClientRect().top - 62; else t.scrollIntoView({ block: 'center' });
  t.classList.add('lit'); setTimeout(() => t.classList.remove('lit'), 1200);
};
document.addEventListener('click', ev => {
  if (S && ev.target.matches?.('.col input[type=color]')) { ev.preventDefault(); pickFor(ev.target.id); return; }
  if (S && !ev.target.closest?.('.pick')) menu(false); if (S && ev.target.closest?.('#menu a')) { remember(); return; }
  const e = ev.target.closest?.('button,[data-g]'); if (!S || !e) return; const d = e.dataset, id = e.id, own = () => (S.peaks || D.pk).map(p => ({ ...p }));
  if (files[id]) { if (!D.empty) files[id](); return; }
  if (id === 'tool') return menu($('#menu').hidden); if (d.cat) return menuCat(e);
  if (id === 'undo') return step(-1); if (id === 'redo') return step(1);
  if (d.act) { const a = plug().act(S, d.act, d, D); if (a === 'load') reload(); if (a) { change(true); if (tab === 'data') under(); } return; }
  if (id === 'reset') { S = GM.fresh(S.tool, variant(S)); S.dataId = ++seq; head(); paint(); panel(); under(); remember(); say('Back to the sample. Undo brings your work back.'); return; }
  if (id === 'saveP') { GM.save(new Blob([snap()], { type: 'application/json' }), GM.fileName(S) + ' - project.json'); say('Project saved. "Open project" brings it back.'); return; }
  if (id === 'openP') return $('#fProj').click(); if (id === 'style') return $('#fStyle').click(); if (id === 'pick') return $('#fData').click();
  if (id === 'clear') { if ($('#text')) $('#text').value = ''; newData(''); if ($('#sheet')) under(); return; }
  if (d.mode) { mode = d.mode; store.set('gm:mode', mode); under(); return; }
  if (id === 'sample' && plug()) { const d0 = GM.fresh(S.tool, variant(S)), t = GM.TOOLS[S.tool], was = d0.o; d0.o = { ...S.o, ...t.o, ...t.variants?.[variant(S)]?.o }; [...(plug().stay || []), ...(plug().names || [])].forEach(k => { d0.o[k] = was[k]; }); ['file', 'dpi', 'clear'].forEach(k => { if (S[k]) d0[k] = S[k]; }); S = d0; reload(); change(true); under(); return; }
  if (id === 'sample') { const d0 = GM.fresh(S.tool); Object.assign(S, { text: d0.text, layout: d0.layout, tags: d0.tags, sample: true, series: [], pal: d0.pal }); about(S, true); newData(S.text, false); under(); return; }
  if (d.tab) { tab = d.tab; under(); return; }
  if (d.back) { S.o[d.back] = base.o[d.back]; if (whatChanged(d.back)) reload(); change(true); return; }
  if (d.preset && plug()) { const p = GM.PRESETS[d.preset], f = { one: .85, two: 1, slide: 2, poster: 2.7 }[d.preset], sheet = plug().whole(S); Object.assign(S.o, sheet ? { w: p.o.w, h: p.o.h, fit: d.preset === 'slide' ? 'page' : 'width' } : p.o); if (!sheet) { (plug().scale || []).forEach(k => { S.o[k] = +(base.o[k] * f).toFixed(1); }); S.series.forEach((s, i) => { s.w = +((base.series[i]?.w || 1.2) * f).toFixed(1); if (base.series[i]?.ms) s.ms = +(base.series[i].ms * f).toFixed(1); }); } change(true); return; }
  if (d.preset) { const p = GM.PRESETS[d.preset]; Object.assign(S.o, p.o, { boxLine: +(p.lw * .85).toFixed(1), medW: +(p.lw * 1.7).toFixed(1), excSize: p.o.legSize, lightH: +(p.lw * 4.5).toFixed(1), whiskW: +(p.lw * .85).toFixed(1), ptSize: +(p.lw * 2.8).toFixed(1), meanSize: +(p.lw * 4.2).toFixed(1), sepW: +(p.lw * .7).toFixed(1), distLine: +(p.lw * .5).toFixed(1), joinW: +(p.lw * .85).toFixed(1) }); S.series.forEach(s => { s.w = p.lw; }); change(true); return; }
  if (d.pal) { useSet(d.pal); return; }
  if (id === 'maps') { GM.colours.openMaps('maps', S.pal, S.series.length, useSet); return; }
  if (d.maps) { GM.colours.openMaps(id, S.o[d.maps], S.regs?.length || 12, q => { S.o[d.maps] = q; if (whatChanged(d.maps)) reload(); change(true); }); return; }
  if (d.front) { const f = $('input[type=color]', e.closest('.col')); setColour(f.id, d.front); return; }
  if (d.more) { pickFor(d.more); return; }
  if (d.same) { const a = S.series[+d.same]; S.series.forEach(s => ['w', 'dash', 'op', 'fill', 'mark', 'ms', 'every'].forEach(k => { s[k] = a[k]; })); change(true); return; }
  if (d.add) {
    const x = GM.numX(S) ? 'x' : 'y', lo = x === 'x' ? D.x0 : D.fi(D.v0), hi = x === 'x' ? D.x1 : D.fi(D.v1), p = q => +(lo + (hi - lo) * q).toPrecision(4);
    S.marks.push(d.add === 'area' ? { type: 'area', axis: x, a: p(.3), b: p(.4), col: '#f2a600', op: 20, text: '', size: 8 } : d.add === 'line' ? { type: 'line', axis: x, a: p(.5), col: '#666666', w: .8, dash: 'dash', text: '', size: 8 } : { type: 'note', a: 5, b: 10, text: 'Your note', col: '#222222', size: 9 });
    open.add('m' + (S.marks.length - 1)); change(true); return;
  }
  if (d.delmark) { S.marks.splice(+d.delmark, 1); change(true); return; }
  if (d.del) { S.peaks = own().filter((_, i) => i !== +d.del); change(true); return; }
  if (d.addpk) { S.peaks = [...own(), { s: D.cur[0].i, x: +((D.x0 + D.x1) / 2).toPrecision(5), text: '', on: true }]; change(true); return; }
  if (d.autopk) { S.peaks = null; change(true); return; }
  if (d.g && !drag?.moved) { if (plug()?.click?.(S, D, ptr(ev)) && tab === 'read') under(); }
  if (d.g && !drag?.moved) showPart(d.g, ev.target.closest('[data-s]')?.dataset.s, ev.target.closest('[data-o]')?.dataset.o);
});
document.addEventListener('toggle', ev => { const d = ev.target.dataset, k = d?.grp || d?.sub; if (k && !find) { if (ev.target.open) open.add(k); else open.delete(k); } }, true);
document.addEventListener('keydown', ev => { if (!S || !(ev.ctrlKey || ev.metaKey) || ev.target.tagName === 'TEXTAREA') return; const k = ev.key.toLowerCase(); if (k === 'z' && !ev.shiftKey) { ev.preventDefault(); step(-1); } if (k === 'y' || (k === 'z' && ev.shiftKey)) { ev.preventDefault(); step(1); } });

document.addEventListener('keydown', ev => {
  const e = ev.target, k = ev.key; if (e.id === 'seek' && k === 'Enter') { $$('.card').find(c => !c.hidden && !c.parentElement.parentElement.hidden)?.click(); return; } if (!S && k === '/' && $('#seek') && e.id !== 'seek') { ev.preventDefault(); $('#seek').focus(); return; }
  const m = $('#menu'); if (!m || m.hidden) return; if (k === 'Escape') { menu(false); $('#tool').focus(); return; } const d = { ArrowDown: 1, ArrowUp: -1 }[k];
  if (d) { ev.preventDefault(); const l = e.closest('.graphs') ? $$('.graphs a') : $$('.cats button'), i = l.indexOf(e), q = l[(i + d + l.length) % l.length]; q.focus(); if (q.dataset.cat) menuCat(q); } if (k === 'ArrowRight' && !e.closest('.graphs')) { ev.preventDefault(); $('#menu .graphs a').focus(); } if (k === 'ArrowLeft' && e.closest('.graphs')) { ev.preventDefault(); $('#menu [aria-pressed=true]').focus(); }
});
document.addEventListener('pointerover', ev => { const b = ev.pointerType === 'mouse' && ev.target.closest?.('#menu [data-cat]'); if (b) menuCat(b); });

/* drag the legend; show the values under the pointer */
/* what is dragged into a place of its own (a note into a group) goes with the pointer; its place is shown faintly */
const lift = p => {
  if (!drag.pic) return; const to = $(`#stage [data-drag="n:${drag.held()}"]`); if (!to) return;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'lifted'; g.setAttribute('transform', `translate(${(p.x - D.x) / D.k - drag.from[0]} ${(p.y - D.y) / D.k - drag.from[1]})`); g.append(drag.pic.cloneNode(true));
  to.style.opacity = .3; to.parentNode.append(g);
};
const ptr = (ev, f) => { const b = f ? f.b : $('#stage svg').getBoundingClientRect(), { W, H } = f || D; return { x: (ev.clientX - b.left) / b.width * W, y: (ev.clientY - b.top) / b.height * H }; };
document.addEventListener('pointerdown', ev => { drag = null; const h = D && !D.empty && ev.target.closest?.('#stage [data-drag]')?.dataset.drag; if (h && h !== '1') { const p = ptr(ev), m = plug().drag(S, D, h, p); if (m) { drag = { ...m, still: m.fixed && { b: $('#stage svg').getBoundingClientRect(), W: D.W, H: D.H }, x0: p.x, y0: p.y, moved: false, on: true, pic: m.held && ev.target.closest('#stage [data-drag]').cloneNode(true), from: [(p.x - D.x) / D.k, (p.y - D.y) / D.k] }; ev.preventDefault(); } } else if (h) { const p = ptr(ev); drag = { x: p.x - D.F.leg.x, y: p.y - D.F.leg.y, x0: p.x, y0: p.y, moved: false, on: true }; ev.preventDefault(); } });
document.addEventListener('pointermove', ev => {
  if (!D || D.empty || !$('#stage svg')) return; const tip = $('#tip'), P = D.P;
  if (drag?.on) { const p = ptr(ev); if (!drag.moved && Math.hypot(p.x - drag.x0, p.y - drag.y0) < 3) return; drag.moved = true; tip.hidden = true; if (drag.move) { if (drag.move(drag.still ? ptr(ev, drag.still) : p)) reload(); paint(); lift(p); return; } const c = v => Math.round(Math.min(Math.max(v, 0), 100) * 10) / 10; Object.assign(S.o, { legPos: 'own', legX: c((p.x - drag.x - P.x) / P.w * 100), legY: c((p.y - drag.y - P.y) / P.h * 100) }); paint(); return; }
  if (!ev.target.closest?.('#stage')) { tip.hidden = true; return; }
  const p = ptr(ev); let h = '';
  if (p.x >= P.x && p.x <= P.x + P.w && p.y >= P.y && p.y <= P.y + P.h) {
    if (plug()) h = plug().tip?.(S, D, p) || '';
    else if (D.cur.length) { const x = D.inv(p.x); h = `<b>${GM.fmt(x, Math.min((D.xDec || 0) + 1, 6))}${GM.light.of(S) && x > 0 ? S.o.xKind === 'ev' ? ` eV, ${GM.fmt(1239.84 / x, 0)} nm` : ` nm, ${GM.fmt(1239.84 / x, 2)} eV` : ''}</b>` + D.cur.map(c => x < c.x[0] || x > c.x[c.x.length - 1] ? '' : `<span>${nm(c.i)} ${String(+GM.yAt({ x: c.x, y: c.y0 }, x).toPrecision(4)).replace('-', '−')}</span>`).join(''); }
    else { const g = D.groups[Math.floor((D.hz ? p.y - P.y : p.x - P.x) / D.slot)]; if (g) h = `<b>${rt(g.s.name)}</b><span>Median ${GM.fmt(g.b.med, 2)}</span><span>Box ${GM.fmt(g.b.q1, 2)} to ${GM.fmt(g.b.q3, 2)}</span><span>Whiskers ${GM.fmt(g.b.lo, 2)} to ${GM.fmt(g.b.hi, 2)}</span><span>Mean ${GM.fmt(g.b.mean, 2)}, n = ${g.b.n}</span>`; }
  }
  tip.innerHTML = h; tip.hidden = !h; const st = $('#stage').getBoundingClientRect(), X = ev.clientX - st.left, left = X > st.width * .6;
  tip.style.left = `${X + (left ? -14 : 14)}px`; tip.style.top = `${Math.max(4, ev.clientY - st.top - 10)}px`; tip.style.transform = left ? 'translateX(-100%)' : 'none';
});
document.addEventListener('pointerup', () => { if (!drag) return; drag.on = false; if (drag.moved) { if (drag.held) paint(); if (drag.end?.()) { reload(); paint(); } panel(); if (tab === 'data' && drag.end) under(); remember(); setTimeout(() => { drag = null; }, 0); } });
document.addEventListener('dragover', ev => { if (S) ev.preventDefault(); });
document.addEventListener('drop', ev => { if (!S) return; ev.preventDefault(); const f = ev.dataTransfer.files[0]; if (f) f.text().then(x => { newData(x); tab = 'data'; under(); say(`${f.name}: ${S.note}`); }); });

/* for the checks */
GM.useData = t => { newData(t); under(); }; GM.state = () => S; GM.drawn = () => D; GM.edit = f => { f(S); S.dataId = ++seq; paint(); panel(); under(); }; GM.readNow = read;
if (window.GM_SINGLE) window.addEventListener('hashchange', () => GM.start(location.hash.slice(1)));
}
