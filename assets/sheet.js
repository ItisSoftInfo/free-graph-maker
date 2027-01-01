/* The data as a sheet: letters on top, numbers on the left, typing, copying and pasting as in a spreadsheet. Draws only the rows in view. */
{
const { esc } = GM, $ = q => document.querySelector(q), RH = 27, HH = 30, NW = 52;
const letter = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
let X = null;                                                                  /* the open sheet: rows, place of the cursor, its other corner, the options */
const nCol = () => X.rows.reduce((m, r) => Math.max(m, r.length), 0), clean = t => String(t).replace(/[\t\r\n]+/g, ' ').trim();
const shownRows = () => Math.max(X.rows.length + 6, 12), shownCols = () => X.w.length;
const get = (r, c) => X.rows[r]?.[c] ?? '';
const text = () => { const n = Math.max(nCol(), 1), r = X.rows.map(q => Array.from({ length: n }, (_, i) => clean(q[i] ?? ''))); while (r.length && r[r.length - 1].every(c => !c)) r.pop(); return r.map(q => q.join('\t')).join('\n'); };
const box = () => ({ r0: Math.min(X.r, X.r2), r1: Math.max(X.r, X.r2), c0: Math.min(X.c, X.c2), c1: Math.max(X.c, X.c2) });
/* widths from the text: the longest of the first rows */
const widths = () => { const few = X.rows.slice(0, 60), room = ($('#sheet')?.clientWidth || 600) - NW; X.w = Array.from({ length: Math.max(nCol() + 1, 6) }, (_, c) => Math.min(Math.max(78, ...few.map(r => String(r[c] ?? '').length * 7.6 + 22)), 330)); while (X.w.reduce((a, b) => a + b, 0) < room) X.w.push(78); X.x = X.w.reduce((a, w) => [...a, a[a.length - 1] + w], [NW]); };
const headed = () => X.o.head ? X.o.head(X.rows) : X.rows.length > 1 && X.rows[0].some(c => c) && X.rows[0].every(c => !c || isNaN(GM.num(c)));
const draw = () => {
  const el = $('#sheet'); if (!el || !X) return; const nr = shownRows(), nc = shownCols(), first = Math.max(0, Math.floor(el.scrollTop / RH) - 6), last = Math.min(nr, first + Math.ceil(el.clientHeight / RH) + 14), b = box(), hd = headed(), used = nCol(), cols = X.o.colours?.(used) || [];
  const cell = (r, c) => { const v = get(r, c), bad = v !== '' && !(hd && r === 0) && r < X.rows.length && X.o.numeric?.(c) && isNaN(GM.num(v)), n = v !== '' && !isNaN(GM.num(v)), on = r >= b.r0 && r <= b.r1 && c >= b.c0 && c <= b.c1; return `<td data-r="${r}" data-c="${c}" class="${on ? 'on ' : ''}${r === X.r && c === X.c ? 'at ' : ''}${n ? 'n ' : ''}${hd && r === 0 ? 'hd ' : ''}${bad ? 'bad' : ''}"${bad ? ' title="Not a number, so this row is left out here"' : ''}>${esc(v)}</td>`; };
  let h = `<colgroup><col style="width:${NW}px">${X.w.map(w => `<col style="width:${w}px">`).join('')}</colgroup><thead><tr><th class="corner" data-all="1" title="Select everything"></th>${X.w.map((_, c) => `<th data-col="${c}" class="${c >= b.c0 && c <= b.c1 ? 'on' : ''}"${cols[c] ? ` style="box-shadow: inset 0 -4px ${cols[c]}"` : ''}>${letter(c)}</th>`).join('')}</tr></thead><tbody><tr style="height:${first * RH}px"></tr>`;
  for (let r = first; r < last; r++) h += `<tr><th data-row="${r}" class="${r >= b.r0 && r <= b.r1 ? 'on' : ''}">${r + 1}</th>${Array.from({ length: nc }, (_, c) => cell(r, c)).join('')}</tr>`;
  const t = $('#cells'); t.style.width = X.x[X.x.length - 1] + 'px'; t.innerHTML = h + `<tr style="height:${(nr - last) * RH}px"></tr></tbody>`; tell();
};
/* the editor lies on the cell under the cursor all the time: it takes the typing, the pasting and the keyboard of a phone */
const spot = () => { const e = $('#cellEd'); if (!e || !X) return; e.style.left = X.x[X.c] + 'px'; e.style.top = `${HH + X.r * RH}px`; e.style.width = X.w[X.c] + 'px'; e.setAttribute('aria-label', `Cell ${letter(X.c)}${X.r + 1}: ${get(X.r, X.c) || 'empty'}`); };
const tell = () => {
  const e = $('#cellSay'); if (!e) return; const b = box(), n = (b.r1 - b.r0 + 1) * (b.c1 - b.c0 + 1); let k = 0, sum = 0, lo = Infinity, hi = -Infinity; if (n > 1) for (let r = b.r0; r <= Math.min(b.r1, X.rows.length - 1); r++) for (let c = b.c0; c <= b.c1; c++) { const v = GM.num(get(r, c)); if (!isNaN(v)) { k++; sum += v; lo = Math.min(lo, v); hi = Math.max(hi, v); } }
  const f = v => String(+v.toPrecision(5)).replace('-', '−'); e.innerHTML = `<b>${letter(X.c)}${X.r + 1}</b>${n > 1 ? ` ${b.r1 - b.r0 + 1} × ${b.c1 - b.c0 + 1} cells` : ''}${k > 1 ? `: mean ${f(sum / k)}, lowest ${f(lo)}, highest ${f(hi)}, ${k} numbers` : ''}`;
};
const seen = () => { const el = $('#sheet'); if (!el) return; const y = X.r2 * RH, x = X.x[X.c2], w = X.w[X.c2]; if (y < el.scrollTop) el.scrollTop = y; else if (y + RH + HH > el.scrollTop + el.clientHeight - 14) el.scrollTop = y + RH + HH - el.clientHeight + 14; if (x - NW < el.scrollLeft) el.scrollLeft = x - NW; else if (x + w > el.scrollLeft + el.clientWidth - 14) el.scrollLeft = x + w - el.clientWidth + 14; };
const go = (r, c, more) => { const nr = shownRows(), nc = shownCols(); r = Math.min(Math.max(r, 0), nr - 1); c = Math.min(Math.max(c, 0), nc - 1); if (more) { X.r2 = r; X.c2 = c; } else { X.r = X.r2 = r; X.c = X.c2 = c; } seen(); draw(); spot(); };
/* a change: soft means that the columns stay, so names of peaks stay too */
const save = soft => { const t = text(); X.text = t; widths(); X.o.change(t, soft); draw(); spot(); };
const set = (r, c, v) => { while (X.rows.length <= r) X.rows.push([]); const q = X.rows[r]; while (q.length <= c) q.push(''); q[c] = clean(v); };
const start = keep => { const e = $('#cellEd'); X.ed = keep ? 'in' : 'over'; if (keep) { e.value = get(X.r, X.c); e.setSelectionRange(e.value.length, e.value.length); } e.classList.add('live'); };
const stop = (ok, dr = 0, dc = 0) => { const e = $('#cellEd'), was = X.ed, v = e.value; X.ed = null; e.value = ''; e.classList.remove('live'); if (was && ok && clean(v) !== get(X.r, X.c)) { const n = nCol(); set(X.r, X.c, v); save(X.c < n); } if (dr || dc) go(X.r + dr, X.c + dc); else { draw(); spot(); } };
const wipe = () => { const b = box(); let any = false; for (let r = b.r0; r <= Math.min(b.r1, X.rows.length - 1); r++) for (let c = b.c0; c <= b.c1; c++) if (get(r, c) !== '') { X.rows[r][c] = ''; any = true; } if (any) save(true); };
const block = () => { const b = box(); return Array.from({ length: Math.min(b.r1, Math.max(X.rows.length - 1, b.r0)) - b.r0 + 1 }, (_, r) => Array.from({ length: Math.min(b.c1, Math.max(nCol() - 1, b.c0)) - b.c0 + 1 }, (_, c) => get(b.r0 + r, b.c0 + c)).join('\t')).join('\n'); };
/* cells of a spreadsheet: tabs between them; a cell with a line break stands in quotes */
const cut = t => { const out = [[]]; let c = '', q = false; t = t.replace(/\r/g, ''); for (let i = 0; i < t.length; i++) { const k = t[i]; if (q) { if (k === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += k; } else if (k === '"' && c === '' && /^"(?:[^"]|"")*"(?:\t|\n|$)/.test(t.slice(i, i + 4000))) q = true; else if (k === '\t') { out[out.length - 1].push(clean(c)); c = ''; } else if (k === '\n') { out[out.length - 1].push(clean(c)); c = ''; out.push([]); } else c += k; } out[out.length - 1].push(clean(c)); while (out.length > 1 && out[out.length - 1].every(v => !v)) out.pop(); return out; };
const paste = t => {
  if (!t.trim()) return; const b = box(), all = b.r0 === 0 && b.c0 === 0, lines = t.split('\n').filter(l => l.trim()).length;
  /* a whole table on the first cell, or on everything, takes the place of the old one: no old rows stay below it */
  if (all && (lines > 2 || !X.rows.length || (b.r1 >= X.rows.length - 1 && b.c1 >= nCol() - 1))) { const rows = t.includes('\t') ? cut(t) : X.o.cells(t); X.rows = rows.map(r => r.map(clean)); const n = nCol(); X.r = X.r2 = X.c = X.c2 = 0; $('#sheet').scrollTop = 0; $('#sheet').scrollLeft = 0; save(false); X.o.say?.(`The table was replaced: ${X.rows.length} rows, ${n} ${n === 1 ? 'column' : 'columns'}. Undo brings the old one back.`); return; }
  const p = cut(t), n = nCol(), one = p.length === 1 && p[0].length === 1; if (one) for (let r = b.r0; r <= b.r1; r++) for (let c = b.c0; c <= b.c1; c++) set(r, c, p[0][0]); else p.forEach((q, i) => q.forEach((v, j) => set(b.r0 + i, b.c0 + j, v)));
  X.r = b.r0; X.c = b.c0; if (!one) { X.r2 = b.r0 + p.length - 1; X.c2 = b.c0 + Math.max(...p.map(q => q.length)) - 1; } save(nCol() === n);
};
const acts = {
  rowIn: () => { const b = box(), n = b.r1 - b.r0 + 1; while (X.rows.length < b.r0) X.rows.push([]); X.rows.splice(b.r0, 0, ...Array.from({ length: n }, () => [])); X.text = null; X.hold = true; draw(); spot(); },
  rowOut: () => { const b = box(); if (b.r0 >= X.rows.length) return; X.rows.splice(b.r0, b.r1 - b.r0 + 1); X.r = X.r2 = b.r0; save(true); },
  colIn: () => { const b = box(); X.rows.forEach(r => { while (r.length < b.c0) r.push(''); r.splice(b.c0, 0, ...Array(b.c1 - b.c0 + 1).fill('')); }); widths(); draw(); spot(); },
  colOut: () => { const b = box(); if (b.c0 >= nCol()) return; X.rows.forEach(r => r.splice(b.c0, b.c1 - b.c0 + 1)); X.c = X.c2 = b.c0; save(false); },
};
/* html of the sheet, and its start: text, cells(text), change(text, soft), numeric(column), colours(columns), head(rows), undo, redo, say */
GM.tableHtml = () => `<div id="sheet" role="group" aria-label="Your data as a sheet. Arrow keys move, typing replaces a cell."><table id="cells" role="grid"></table><textarea id="cellEd" rows="1" spellcheck="false" autocomplete="off"></textarea></div>
  <div class="btns under-sheet"><span id="cellSay"></span><span class="end"><button data-sheet="rowIn">Insert row</button><button data-sheet="rowOut">Delete row</button><button data-sheet="colIn">Insert column</button><button data-sheet="colOut">Delete column</button></span></div>`;
GM.tableOpen = (t, o) => {
  const same = X && X.tool === o.tool; X = { tool: o.tool, o, text: t, rows: o.cells(t).map(r => [...r]), r: same ? X.r : 0, c: same ? X.c : 0, r2: same ? X.r2 : 0, c2: same ? X.c2 : 0, top: same ? X.top || 0 : 0, left: same ? X.left || 0 : 0 }; widths();
  X.r = Math.min(X.r, shownRows() - 1); X.r2 = Math.min(X.r2, shownRows() - 1); X.c = Math.min(X.c, shownCols() - 1); X.c2 = Math.min(X.c2, shownCols() - 1); draw(); const el = $('#sheet'); el.scrollTop = X.top; el.scrollLeft = X.left; draw(); spot();
  el.addEventListener('scroll', () => { X.top = el.scrollTop; X.left = el.scrollLeft; requestAnimationFrame(draw); }, { passive: true });
};
/* the text changed elsewhere (undo, a dragged note, a new layout); a change made here leaves the cells as they are, empty rows too */
GM.tableNew = t => { if (!X || !$('#sheet') || X.text === t) { if (X && $('#sheet')) draw(); return; } X.text = t; X.rows = X.o.cells(t).map(r => [...r]); widths(); X.r = Math.min(X.r, shownRows() - 1); X.r2 = X.r; X.c = Math.min(X.c, shownCols() - 1); X.c2 = X.c; draw(); spot(); };
GM.tableText = () => X ? text() : '';

let pull = null, last = { t: 0, r: -1, c: -1 };
const here = ev => { const e = ev.target.closest?.('#sheet td,#sheet th'); return e ? { e, d: e.dataset } : null; };
document.addEventListener('pointerdown', ev => {
  const h = here(ev); if (!h || !X) return; const ed = $('#cellEd'), touch = ev.pointerType === 'touch'; if (X.ed) stop(true);
  if (touch) return; ev.preventDefault(); const nr = Math.max(X.rows.length, 1), nc = Math.max(nCol(), 1), { d } = h;
  if (d.all) { X.r = X.c = 0; X.r2 = nr - 1; X.c2 = nc - 1; draw(); } else if (d.col) { const c = +d.col; if (ev.shiftKey) X.c2 = c; else X.c = X.c2 = c; X.r = 0; X.r2 = nr - 1; pull = 'col'; draw(); } else if (d.row) { const r = +d.row; if (ev.shiftKey) X.r2 = r; else X.r = X.r2 = r; X.c = 0; X.c2 = nc - 1; pull = 'row'; draw(); } else { go(+d.r, +d.c, ev.shiftKey); pull = 'cell'; } spot(); ed.focus({ preventScroll: true });
  /* the cells are drawn again at the first click, so the browser sees no double click: two clicks on one cell within half a second */
  if (d.r && !ev.shiftKey && ev.timeStamp - last.t < 500 && last.r === d.r && last.c === d.c) { pull = null; start(true); last.t = 0; } else last = { t: ev.timeStamp, r: d.r, c: d.c };
});
document.addEventListener('pointermove', ev => { if (!pull || !X) return; if (!ev.buttons) { pull = null; return; } const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('#sheet td,#sheet th'); if (!el) return; const d = el.dataset, r = +(d.r ?? d.row ?? NaN), c = +(d.c ?? d.col ?? NaN); if (pull !== 'col' && !isNaN(r) && r !== X.r2) { X.r2 = r; draw(); } if (pull !== 'row' && !isNaN(c) && c !== X.c2) { X.c2 = c; draw(); } });
document.addEventListener('pointerup', () => { pull = null; });
/* a finger scrolls the sheet; a tap goes to the cell */
document.addEventListener('click', ev => { const b = ev.target.closest?.('[data-sheet]'); if (b && X) { if (X.ed) stop(true); acts[b.dataset.sheet](); $('#cellEd')?.focus({ preventScroll: true }); return; } const h = here(ev); if (h && ev.pointerType === 'touch' && h.d.r) { go(+h.d.r, +h.d.c); $('#cellEd').focus({ preventScroll: true }); } });
document.addEventListener('input', ev => { if (ev.target.id !== 'cellEd' || !X) return; ev.stopPropagation(); if (!X.ed) start(false); if (/\n/.test(ev.target.value)) stop(true, 1); }, true);
document.addEventListener('change', ev => { if (ev.target.id === 'cellEd') ev.stopPropagation(); }, true);
document.addEventListener('focusout', ev => { if (ev.target.id === 'cellEd' && X?.ed) stop(true); });
document.addEventListener('copy', ev => { if (document.activeElement?.id !== 'cellEd' || X.ed) return; ev.preventDefault(); ev.clipboardData.setData('text/plain', block()); });
document.addEventListener('cut', ev => { if (document.activeElement?.id !== 'cellEd' || X.ed) return; ev.preventDefault(); ev.clipboardData.setData('text/plain', block()); wipe(); });
document.addEventListener('paste', ev => { if (document.activeElement?.id !== 'cellEd' || X.ed) return; ev.preventDefault(); paste(ev.clipboardData.getData('text/plain')); });
document.addEventListener('keydown', ev => {
  if (ev.target.id !== 'cellEd' || !X || ev.isComposing) return; last.t = 0; const k = ev.key, ctrl = ev.ctrlKey || ev.metaKey, no = () => { ev.preventDefault(); ev.stopPropagation(); }, page = Math.max(1, Math.floor(($('#sheet').clientHeight - HH) / RH) - 1), mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
  if (X.ed) { if (k === 'Enter') { no(); stop(true, ev.shiftKey ? -1 : 1); } else if (k === 'Tab') { no(); stop(true, 0, ev.shiftKey ? -1 : 1); } else if (k === 'Escape') { no(); stop(false); } else if (mv && X.ed === 'over') { no(); stop(true, ...mv); } return; }
  const r = ev.shiftKey ? X.r2 : X.r, c = ev.shiftKey ? X.c2 : X.c, lr = Math.max(X.rows.length - 1, 0), lc = Math.max(nCol() - 1, 0);
  if (mv) { no(); if (ctrl) go(mv[0] < 0 ? 0 : mv[0] > 0 ? lr : r, mv[1] < 0 ? 0 : mv[1] > 0 ? lc : c, ev.shiftKey); else go(r + mv[0], c + mv[1], ev.shiftKey); return; }
  if (k === 'Enter') { no(); go(X.r + (ev.shiftKey ? -1 : 1), X.c); } else if (k === 'Tab') { no(); go(X.r, X.c + (ev.shiftKey ? -1 : 1)); } else if (k === 'F2') { no(); start(true); } else if (k === 'Delete' || k === 'Backspace') { no(); wipe(); } else if (k === 'Escape') { no(); ev.target.blur(); $('[data-tab=data]')?.focus(); }
  else if (k === 'Home') { no(); go(ctrl ? 0 : r, 0, ev.shiftKey); } else if (k === 'End') { no(); go(ctrl ? lr : r, lc, ev.shiftKey); } else if (k === 'PageDown' || k === 'PageUp') { no(); go(r + (k === 'PageDown' ? page : -page), c, ev.shiftKey); }
  else if (ctrl && k.toLowerCase() === 'a') { no(); X.r = X.c = 0; X.r2 = lr; X.c2 = lc; draw(); } else if (ctrl && k.toLowerCase() === 'z') { no(); X.o[ev.shiftKey ? 'redo' : 'undo'](); } else if (ctrl && k.toLowerCase() === 'y') { no(); X.o.redo(); }
}, true);
}
