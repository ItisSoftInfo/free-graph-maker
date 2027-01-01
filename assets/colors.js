/* Choosing colours: Matplotlib's names and colormaps, a honeycomb to walk through, a search, lighter and darker steps. */
{
const { esc } = GM, $ = (q, r = document) => r.querySelector(q), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = c => '#' + c.map(v => Math.round(Math.min(Math.max(v, 0), 255)).toString(16).padStart(2, '0')).join('');
/* a few names of the colour survey are rude: those colours show their code; typing the name still works */
const RUDE = /\b(shit|piss|poop?|puke|vomit|barf|diarrhea|snot|booger)\b/, cells = s => s.split(',').map(q => { const i = q.lastIndexOf(' '), n = q.slice(0, i), c = '#' + q.slice(i + 1); return i < 0 ? null : { n: RUDE.test(n) ? c : n, was: n, c }; });
const N = GM.NAMED, TAB = cells(N.tab).map(q => ({ ...q, n: 'tab:' + q.n })), SETS = { css: N.css.map(cells), xkcd: N.xkcd.map(cells) };
const BASE = { b: '#0000ff', g: '#008000', r: '#ff0000', c: '#00bfbf', m: '#bf00bf', y: '#bfbf00', k: '#000000', w: '#ffffff' };
/* the ones in front, on every colour of the page */
const FRONT = [...TAB, { n: 'black', c: '#000000' }, { n: 'white', c: '#ffffff' }];
const ALSO = Object.fromEntries(['css', 'xkcd'].map(k => [k, Object.fromEntries(N.also[k].split(',').map(q => q.split(':')))]));
const byName = { css: {}, xkcd: {} }, byHex = new Map();
for (const k of ['css', 'xkcd']) SETS[k].flat().forEach(q => { if (!q) return; byName[k][q.was] = q.c; if (!byHex.has(q.c) && q.n === q.was) byHex.set(q.c, k === 'xkcd' ? 'xkcd:' + q.n : q.n); }); TAB.forEach(q => byHex.set(q.c, q.n));

/* ---------- from a text to a colour and back: "teal", "tab:blue", "C2", "xkcd:sea green", "k", "0.5", "#08f" ---------- */
const find = t => {
  let s = String(t).trim().toLowerCase(); if (/^#?[0-9a-f]{6}$/.test(s)) return '#' + s.replace('#', ''); if (/^#[0-9a-f]{3}$/.test(s)) return '#' + [...s.slice(1)].map(c => c + c).join('');
  if (Object.hasOwn(BASE, s)) return BASE[s]; if (/^c\d+$/.test(s)) return TAB[+s.slice(1) % 10].c; if (/^(0?\.\d+|0|1|1\.0+)$/.test(s)) { const v = +s * 255; return hex([v, v, v]); }
  s = s.replace(/\s+/g, ' '); if (s.startsWith('tab:')) return TAB.find(q => q.n === s.replace('grey', 'gray'))?.c || null;
  const x = s.startsWith('xkcd:'), n = s.replace(/^xkcd:\s*/, ''), c = n.replace(/ /g, ''), at = (k, w) => Object.hasOwn(byName[k], w) ? byName[k][w] : Object.hasOwn(ALSO[k], w) ? byName[k][ALSO[k][w]] : null;
  return (!x && at('css', c)) || at('xkcd', n) || at('xkcd', n.replace('gray', 'grey')) || null;
};
const lab = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const unlab = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return hex([4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => 255 * (v <= .0031308 ? 12.92 * Math.max(v, 0) : 1.055 * v ** (1 / 2.4) - .055))); };
let labs = null;
const name = h => { h = h.toLowerCase(); if (byHex.has(h)) return byHex.get(h); labs ||= [...byHex].map(([c, n]) => [n, lab(c)]); const q = lab(h); let best = '', d = 9; for (const [n, v] of labs) { const e = (v[0] - q[0]) ** 2 + (v[1] - q[1]) ** 2 + (v[2] - q[2]) ** 2; if (e < d) { d = e; best = n; } } return 'close to ' + best; };
/* seven steps from light to dark with the hue of the colour */
const steps = h => { const [L, a, b] = lab(h); return [.94, .86, .76, .64, .52, .4, .28].map(l => { const k = Math.min(1, (1 - Math.abs(l - L)) * (l > .85 ? .45 : l > .7 ? .85 : 1)); return unlab([l, a * k, b * k]); }); };

/* ---------- colormaps ---------- */
const MAPS = Object.fromEntries(GM.MAPS.flatMap(([t, l]) => Object.entries(l).map(([n, s]) => [n, { n, group: t === 'Separate groups', c: s.match(/.{6}/g).map(q => '#' + q) }])));
const colourAt = (m, t) => { const { c, group } = MAPS[m]; if (group) return c[Math.min(Math.floor(t * c.length), c.length - 1)]; const u = Math.min(Math.max(t, 0), 1) * (c.length - 1), k = Math.min(Math.floor(u), c.length - 2); return GM.mix(c[k + 1], c[k], u - k); };
const strip = m => { const { c, group } = MAPS[m]; return `linear-gradient(90deg, ${group ? c.map((q, i) => `${q} ${GM.r(i / c.length * 100, 2)}% ${GM.r((i + 1) / c.length * 100, 2)}%`) : c})`; };
/* nearly white ends are hard to see on paper: the part that is offered first leaves them out */
const part = m => { if (MAPS[m].group) return [0, 100]; const ok = t => lab(colourAt(m, t / 100))[0] < .86; let a = 0, b = 100; while (a < 60 && !ok(a)) a += 5; while (b > 40 && !ok(b)) b -= 5; return [a, b]; };
/* a set of colours is one of the page's own, or map:{name}:{from}:{to} */
GM.pal = id => {
  if (Object.hasOwn(GM.PAL, id)) return GM.PAL[id]; const q = /^map:([\w-]+):(\d{1,3}):(\d{1,3})$/.exec(String(id)); if (!q || !Object.hasOwn(MAPS, q[1])) return null; const m = q[1], a = Math.min(+q[2], 100) / 100, b = Math.min(+q[3], 100) / 100;
  return MAPS[m].group ? { n: m, c: a > b ? [...MAPS[m].c].reverse() : MAPS[m].c } : { n: m, ramp: Array.from({ length: 41 }, (_, i) => colourAt(m, a + (b - a) * i / 40)) };
};

/* ---------- the window ---------- */
const DIR = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const place = n => { const out = [[0, 0]]; for (let r = 1; out.length < n; r++) { let q = 0, s = -r; for (const [a, b] of DIR) for (let i = 0; i < r; i++) { out.push([q, s]); q += a; s += b; } } return out; };
const hexagon = (x, y, r) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return `${GM.r(x + r * Math.cos(a), 2)},${GM.r(y + r * Math.sin(a), 2)}`; }).join(' ');
const comb = (k, f) => {
  const [list, grey] = SETS[k], at = place(list.length), u = k === 'css' ? 26 : 10, xy = at.map(([q, s]) => [(q + s / 2) * u, s * u * Math.sqrt(3) / 2]), R = u / Math.sqrt(3), w = Math.max(...xy.map(p => Math.abs(p[0]))) + u / 2 + 2, h = Math.max(...xy.map(p => Math.abs(p[1]))) + R + 2, hit = q => !f || q.n.includes(f), g = 2 * w / grey.length;
  return (f ? `<div class="hits">${[...list, ...grey].filter(q => q && q.n.includes(f)).slice(0, 40).map(q => `<button data-c="${q.c}" data-n="${esc(q.n)}"><i style="background:${q.c}"></i>${esc(q.n)}</button>`).join('') || '<p class="hint">No colour has this word in its name.</p>'}</div>` : '') + `<svg class="comb" viewBox="${GM.r(-w)} ${GM.r(-h)} ${GM.r(2 * w)} ${GM.r(2 * h + g + 8)}" role="img" aria-label="Named colours, light in the middle and dark outside">` + list.map((q, i) => q ? `<polygon points="${hexagon(...xy[i], R + .25)}" fill="${q.c}" data-c="${q.c}" data-n="${esc(q.n)}"${hit(q) ? '' : ' class="off"'}/>` : '').join('') +
    grey.map((q, i) => `<rect x="${GM.r(-w + i * g)}" y="${GM.r(h + 6)}" width="${GM.r(g + .3)}" height="${GM.r(g)}" fill="${q.c}" data-c="${q.c}" data-n="${esc(q.n)}"${hit(q) ? '' : ' class="off"'}/>`).join('') + `<polygon class="lens" points="" hidden/></svg>`;
};
const mapList = (f, on) => GM.MAPS.map(([t, l]) => { const m = Object.keys(l).filter(n => !f || n.toLowerCase().includes(f) || t.toLowerCase().includes(f)); return m.length ? `<h3>${t}</h3>` + m.map(n => `<button class="map${n === on ? ' on' : ''}" data-m="${n}"><span>${n}</span><i style="background:${strip(n)}"></i></button>`).join('') : ''; }).join('') || '<p class="hint">No colormap with this name.</p>';
const mem = { get: () => { try { return JSON.parse(localStorage.getItem('gm:colours')) || []; } catch { return []; } }, add: c => { try { localStorage.setItem('gm:colours', JSON.stringify([c, ...mem.get().filter(q => q !== c)].slice(0, 10))); } catch { /* private window */ } } };
let W = null;                                                                  /* what the open window works on */
const dots = l => l.map(q => `<button class="spot" data-c="${q.c}" data-n="${esc(q.n)}" title="${esc(q.n)}" aria-label="${esc(q.n)}" style="background:${q.c}"></button>`).join('');
const show = (c, n) => { const b = $('#cpick'); if (!b || !W || W.maps) return; $('.now', b).style.background = c; $('#cpName').textContent = n || name(c); $('#cpHex').textContent = c; };
const body = () => {
  const b = $('#cpick .in'), f = W.find.trim().toLowerCase().replace(/^(xkcd|tab):\s*/, ''); if (W.maps) { b.innerHTML = mapList(f, W.map?.n); return; }
  document.querySelectorAll('#cpick [data-cp]').forEach(q => q.setAttribute('aria-selected', q.dataset.cp === W.tab)); b.innerHTML = W.tab === 'maps' ? '<p class="hint">Click a strip at the place whose colour you like.</p>' + mapList(f) : comb(W.tab, W.tab === 'css' ? f.replace(/ /g, '') : f);
};
const tints = () => { const t = $('#cpTints'); if (t) t.innerHTML = steps(W.c).map(c => `<button class="spot" data-c="${c}" title="${c}" aria-label="${c}" style="background:${c}"></button>`).join(''); };
const close = () => { const b = $('#cpick'); if (!b) return; b.remove(); const e = W?.id && document.getElementById(W.id); W = null; if (e) e.focus({ preventScroll: true }); };
const put = html => { $('#cpick')?.remove(); document.body.insertAdjacentHTML('beforeend', `<div id="cpick" role="dialog" aria-label="Choose a colour">${html}</div>`); const b = $('#cpick'), e = document.getElementById(W.id)?.getBoundingClientRect(); if (e && innerWidth > 900) { b.style.right = '12px'; b.style.top = `${Math.max(10, Math.min(e.bottom + 6, innerHeight - b.offsetHeight - 10))}px`; } };
const FINDER = p => `<label class="sr" for="cpFind">Find a name</label><input type="search" id="cpFind" placeholder="${p}" spellcheck="false">`;
/* one colour: id of the field, its colour, what to do with the choice, the colours of the figure */
const open = (id, c, done, used = []) => {
  W = { id, c, done, tab: W?.tab || 'css', find: '' }; const last = mem.get().filter(q => /^#[0-9a-f]{6}$/.test(q));
  put(`<div class="top"><i class="now"></i><span><b id="cpName"></b><code id="cpHex"></code></span><label class="any">Mix your own<input type="color" id="cpAny" value="${c}"></label>${'EyeDropper' in window ? '<button id="cpEye" title="Take a colour from anywhere on the screen">Pick from screen</button>' : ''}<button id="cpX" aria-label="Close">×</button></div>
    <div class="spots">${dots(FRONT)}</div>${used.length ? `<p class="hint">In your graph</p><div class="spots">${dots(used.map(q => ({ n: name(q), c: q })))}</div>` : ''}${last.length ? `<p class="hint">Used lately</p><div class="spots">${dots(last.map(q => ({ n: name(q), c: q })))}</div>` : ''}<p class="hint">Lighter and darker</p><div class="spots" id="cpTints"></div>
    <div class="tabs" role="tablist"><button role="tab" data-cp="css">Web colours</button><button role="tab" data-cp="xkcd">949 more</button><button role="tab" data-cp="maps">Colormaps</button></div>${FINDER('Find a name: teal, sea, rose')}<div class="in"></div>`); body(); show(c); tints(); const e = document.getElementById(id)?.getBoundingClientRect(), b = $('#cpick'); if (e && innerWidth > 900) b.style.top = `${Math.max(10, Math.min(e.bottom + 6, innerHeight - b.offsetHeight - 10))}px`; $('#cpFind').focus({ preventScroll: true });
};
/* all curves at once: a colormap, the part of it, its direction */
const openMaps = (id, pal, n, done) => {
  const q = /^map:([\w-]+):(\d+):(\d+)$/.exec(pal || ''); W = { id, done, n, maps: true, find: '', map: q && MAPS[q[1]] ? { n: q[1], a: +q[2], b: +q[3] } : null };
  put(`<div class="top"><span><b>Colours for all ${n > 1 ? n : ''} at once</b></span><button id="cpX" aria-label="Close">×</button></div><div class="spots wide" id="cpNow"></div><div class="part"><label for="cpA">From</label><input type="range" id="cpA" min="0" max="100" step="5"><label for="cpB">To</label><input type="range" id="cpB" min="0" max="100" step="5"><button id="cpTurn">Turn round</button></div>${FINDER('Find a colormap: blues, viridis, diverging')}<div class="in"></div>`); body(); tell(); const e = document.getElementById(id)?.getBoundingClientRect(), b = $('#cpick'); if (e && innerWidth > 900) b.style.top = `${Math.max(10, Math.min(e.bottom + 6, innerHeight - b.offsetHeight - 10))}px`; $('#cpFind').focus({ preventScroll: true });
};
const tell = () => { const m = W.map, off = !m || MAPS[m.n].group; $('#cpA').value = m?.a ?? 0; $('#cpB').value = m?.b ?? 100; ['cpA', 'cpB'].forEach(i => { $('#' + i).disabled = off; }); $('#cpTurn').disabled = !m; $('#cpNow').innerHTML = m ? GM.palette(`map:${m.n}:${m.a}:${m.b}`, W.n).map(c => `<i class="spot" style="background:${c}"></i>`).join('') : '<p class="hint">Click a colormap. The graph changes at once.</p>'; };
const apply = () => { tell(); document.querySelectorAll('#cpick .map').forEach(b => b.classList.toggle('on', b.dataset.m === W.map.n)); W.done(`map:${W.map.n}:${W.map.a}:${W.map.b}`); };
const take = (c, n) => { W.c = c; mem.add(c); show(c, n); tints(); $('#cpAny').value = c; W.done(c); };
const along = (e, ev) => { const r = $('i', e).getBoundingClientRect(); return Math.min(Math.max((ev.clientX - r.left) / r.width, 0), .9999); };
document.addEventListener('click', ev => {
  if (!W) return; const e = ev.target.closest?.('#cpick [data-c],#cpick button'); if (!e) return; ev.stopPropagation(); const d = e.dataset;
  if (e.id === 'cpX') return close(); if (d.cp) { W.tab = d.cp; body(); return; } if (e.id === 'cpEye') { new window.EyeDropper().open().then(r => take(find(r.sRGBHex) || W.c), () => { }); return; }
  if (e.id === 'cpTurn') { [W.map.a, W.map.b] = [W.map.b, W.map.a]; apply(); return; }
  if (d.m && W.maps) { const [a, b] = part(d.m); W.map = { n: d.m, a, b }; apply(); return; } if (d.m) { take(ev.detail ? colourAt(d.m, along(e, ev)) : colourAt(d.m, .5)); return; }
  if (d.c) take(d.c, d.n);
}, true);
document.addEventListener('input', ev => {
  const i = ev.target.id; if (!W || !ev.target.closest?.('#cpick')) return; ev.stopPropagation();
  if (i === 'cpFind') { W.find = ev.target.value; const c = !W.maps && find(W.find); body(); if (c) show(c, name(c)); } if (i === 'cpAny') { take(ev.target.value); } if (i === 'cpA' || i === 'cpB') { W.map[i === 'cpA' ? 'a' : 'b'] = +ev.target.value; apply(); }
}, true);
document.addEventListener('change', ev => { if (ev.target.closest?.('#cpick')) ev.stopPropagation(); }, true);
document.addEventListener('pointermove', ev => {
  if (!W || W.maps) return; const e = ev.target.closest?.('#cpick [data-c],#cpick .map'), l = $('#cpick .lens'); if (!e) { if (l) l.setAttribute('hidden', ''); show(W.c); return; }
  if (e.dataset.m) { const c = colourAt(e.dataset.m, along(e, ev)); show(c, `${e.dataset.m}, ${name(c)}`); return; } show(e.dataset.c, e.dataset.n);
  if (l && e.tagName === 'polygon' && !e.classList.contains('off')) { const b = e.getBBox(); l.setAttribute('points', hexagon(b.x + b.width / 2, b.y + b.height / 2, b.height * (W.tab === 'css' ? .72 : 1.15))); l.setAttribute('fill', e.dataset.c); l.removeAttribute('hidden'); }
});
document.addEventListener('pointerdown', ev => { if (W && !ev.target.closest?.('#cpick') && ev.target.id !== W.id && !ev.target.closest?.('.col')) close(); }, true);
document.addEventListener('keydown', ev => { if (!W) return; if (ev.key === 'Escape') { ev.preventDefault(); close(); } if (ev.key === 'Enter' && ev.target.id === 'cpFind') { ev.preventDefault(); if (W.maps) { $('#cpick .map')?.click(); return; } const c = find(W.find) || $('#cpick .hits [data-c]')?.dataset.c; if (c) take(c); } }, true);
GM.colours = { find, name, open, openMaps, close, front: FRONT, maps: MAPS, at: colourAt, part, steps, count: { css: Object.keys(byName.css).length + Object.keys(ALSO.css).length, xkcd: Object.keys(byName.xkcd).length + Object.keys(ALSO.xkcd).length } };
}
