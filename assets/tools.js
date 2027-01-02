/* The graphs: sample data, starting settings, how to read them; and the list of every setting. */
{
const rng = GM.rng;
const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const lor = (x, c, w) => 1 / (1 + 4 * ((x - c) / w) ** 2), gau = (x, c, w) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2);
const voigt = (x, c, w) => .5 * lor(x, c, w) + .5 * gau(x, c, w);
const range = (a, b, s) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => +(a + i * s).toFixed(4));
const toText = (xn, x, cols) => [[xn, ...cols.map(c => c[0])].join('\t'), ...x.map((v, i) => [v, ...cols.map(c => +c[1][i].toPrecision(6))].join('\t'))].join('\n');

const bragg = (a, hkl) => 2 * Math.asin(1.5406 / 2 / (a / Math.hypot(...hkl))) * 180 / Math.PI;
const SI = { a: 5.431, p: [[[1, 1, 1], 100], [[2, 2, 0], 55], [[3, 1, 1], 30], [[4, 0, 0], 6], [[3, 3, 1], 11], [[4, 2, 2], 12]] };
const NACL = { a: 5.640, p: [[[1, 1, 1], 13], [[2, 0, 0], 100], [[2, 2, 0], 55], [[2, 2, 2], 15], [[4, 0, 0], 6], [[4, 2, 0], 11], [[4, 2, 2], 7]] };
const xrdSample = () => {
  const x = range(20, 90, .05), r = rng(7), mk = (m, w0, bg) => x.map(v => bg * (1 + 1.6 * Math.exp(-(v - 20) / 22)) + m.p.reduce((s, [h, i]) => { const c = bragg(m.a, h); return s + 9.4 * i * voigt(v, c, w0 + c * .0022); }, 0) + normal(r) * 6);
  return { text: toText('2theta', x, [['Silicon', mk(SI, .2, 38)], ['Rock salt', mk(NACL, .34, 46)]]),
    tags: [SI, NACL].flatMap((m, s) => m.p.map(([h]) => ({ s, x: bragg(m.a, h), tol: .4, text: `(${h.join('')})` }))) };
};
const irSample = () => {
  const x = range(500, 4000, 2), r = rng(11);
  const eth = [[3330, 230, .7], [2974, 34, .5], [2927, 34, .27], [2882, 34, .24], [1455, 40, .13], [1380, 34, .2], [1274, 40, .09], [1088, 30, .45], [1046, 28, 1], [880, 24, .42]];
  const est = [[2985, 40, .13], [1741, 26, 1.1], [1448, 34, .13], [1374, 24, .5], [1240, 40, 1.15], [1098, 30, .28], [1047, 28, .7], [938, 26, .12], [847, 26, .12], [634, 26, .12], [608, 22, .12]];
  const mk = b => x.map(v => 98 * 10 ** -b.reduce((s, [c, w, a]) => s + a * voigt(v, c, w), 0) + normal(r) * .12);
  return { text: toText('wavenumber', x, [['Ethanol', mk(eth)], ['Ethyl acetate', mk(est)]]),
    tags: [[0, 3330, 'O\u2013H'], [0, 2974, 'C\u2013H'], [0, 1046, 'C\u2013O'], [1, 2985, 'C\u2013H'], [1, 1741, 'C=O'], [1, 1240, 'C\u2013O']].map(([s, p, text]) => ({ s, x: p, tol: 15, text })) };
};
const ramanSample = () => {
  const x = range(1000, 3200, 2), r = rng(5);
  const mk = (b, bg) => x.map(v => bg * (40 + (v - 1000) * .035) + b.reduce((s, [c, w, a]) => s + a * lor(v, c, w), 0) + normal(r) * 5);
  return { text: toText('shift', x, [['Graphite', mk([[1350, 42, 130], [1581, 22, 1000], [2690, 60, 260], [2724, 44, 330]], 1)], ['Graphene oxide', mk([[1350, 130, 860], [1594, 82, 900], [2700, 220, 95], [2935, 220, 105]], 2.4)]]),
    tags: [[0, 1350, 'D'], [0, 1581, 'G'], [0, 2720, '2D'], [1, 1350, 'D'], [1, 1594, 'G']].map(([s, p, text]) => ({ s, x: p, tol: 25, text })) };
};
const uvSample = () => {
  const x = range(200, 800, 1), r = rng(3), c = [1, 2, 3, 4, 5];
  const f = v => .2 * gau(v, 664, 48) + .088 * gau(v, 614, 56) + .098 * gau(v, 292, 30) + .055 * gau(v, 246, 26) + .09 * Math.exp(-(v - 200) / 14);
  return { text: toText('wavelength', x, c.map(k => [`${k} mg/L`, x.map(v => k * f(v) + .004 + normal(r) * .0012)])), tags: [] };
};
/* zinc oxide: the peak at the band edge grows with annealing, the broad defect band shrinks */
const plSample = () => {
  const x = range(340, 700, 1), r = rng(17), mk = (e, we, ae, d, wd, ad) => x.map(v => 12 + ae * voigt(v, e, we) + ad * gau(v, d, wd) + normal(r) * 1);
  return { text: toText('wavelength', x, [['As grown', mk(379, 18, 250, 548, 126, 640)], ['Annealed at 400 \u00b0C', mk(380, 16, 520, 545, 122, 340)], ['Annealed at 600 \u00b0C', mk(381, 14, 900, 541, 118, 130)]]),
    tags: [0, 1, 2].flatMap(s => [{ s, x: 380, tol: 12, text: 'Band edge' }, { s, x: 545, tol: 30, text: 'Defects' }]) };
};
const boxSample = () => {
  const r = rng(21), g = [['No fertilizer', 14.2, 1.7, [22.4]], ['Compost', 18.4, 2.1, []], ['Mineral', 19.8, 2.9, []], ['Both', 23.1, 2.0, [15.1, 30.6]]];
  const v = g.map(([, m, s, extra]) => [...Array.from({ length: 24 - extra.length }, () => (m + s * normal(r)).toFixed(1)), ...extra]);
  return { text: [g.map(a => a[0]).join('\t'), ...v[0].map((_, i) => v.map(c => c[i]).join('\t'))].join('\n'), tags: [] };
};

/* Where bonds absorb: usual ranges, in cm-1 */
const IR = [
  [3200, 3600, 'O\u2013H stretch of alcohols and water, broad'], [2500, 3300, 'O\u2013H stretch of carboxylic acids, very broad'], [3300, 3500, 'N\u2013H stretch of amines and amides'],
  [3000, 3100, 'C\u2013H stretch next to a double bond or ring'], [2850, 3000, 'C\u2013H stretch of CH_{2} and CH_{3}'], [2700, 2850, 'C\u2013H stretch of aldehydes'], [2210, 2260, 'C\u2261N stretch of nitriles'], [2100, 2260, 'C\u2261C stretch of alkynes'],
  [2300, 2400, 'CO_{2} of the air, often a background effect'], [1735, 1750, 'C=O stretch of esters'], [1700, 1725, 'C=O stretch of ketones, aldehydes and acids'], [1630, 1690, 'C=O stretch of amides'], [1620, 1680, 'C=C stretch'],
  [1450, 1600, 'C=C stretch of aromatic rings'], [1430, 1470, 'CH_{2} and CH_{3} bending'], [1370, 1390, 'CH_{3} bending'], [1000, 1300, 'C\u2013O stretch of alcohols, ethers and esters'], [1000, 1100, 'Si\u2013O stretch of silica and silicates'], [675, 900, 'C\u2013H bending of aromatic rings, out of plane'], [550, 850, 'C\u2013Cl stretch'],
];
const RAMAN = [
  [515, 525, 'Silicon, 520.7'], [1320, 1370, 'D band of carbon: defects'], [1570, 1605, 'G band of carbon: graphite-like bonds'], [1610, 1630, 'D\u2032 band of carbon: defects'], [2640, 2740, '2D band of carbon: number and stacking of layers'], [2900, 2960, 'D + G band of carbon; C\u2013H stretch also lies here'],
  [1080, 1090, 'Carbonate, calcite'], [140, 148, 'Titanium dioxide, anatase'], [1000, 1005, 'Ring breathing, as in polystyrene'],
];
GM.lookup = (tab, x) => tab.filter(([a, b]) => x >= a && x <= b).map(t => t[2]);
GM.IR = IR; GM.RAMAN = RAMAN;

const S2 = '2\u03b8';
GM.TOOLS = {
  xrd: { name: 'XRD pattern', kind: 'xy', blurb: 'X-ray diffraction: which crystals are in the sample.', sample: xrdSample, about: 'Made-up sample. The peaks sit where Bragg\u2019s law puts them for silicon and rock salt.',
    o: { xTitle: `${S2} (degrees)`, yTitle: 'Intensity (a.u.)', stack: 'stacked', gap: 105, yNums: false, peakShow: true, prom: 4, dist: 1, label: 'text', peakRot: 90, serLab: 'right', legPos: 'none' } },
  ftir: { name: 'FTIR spectrum', kind: 'xy', blurb: 'Infrared light: which chemical bonds are in the sample.', sample: irSample, about: 'Made-up sample, drawn with the usual band positions of the two liquids.',
    o: { xTitle: 'Wavenumber (cm^{\u22121})', yTitle: 'Transmittance (%)', xRev: true, stack: 'stacked', gap: 105, yNums: false, peakShow: true, peakDown: true, prom: 12, dist: 1.2, label: 'both', peakRot: 90, serLab: 'right', legPos: 'none' } },
  raman: { name: 'Raman spectrum', kind: 'xy', blurb: 'Scattered laser light: structure, layers and defects.', sample: ramanSample, about: 'Made-up sample, drawn with the usual band positions of the two carbons.',
    o: { xTitle: 'Raman shift (cm^{\u22121})', yTitle: 'Intensity (a.u.)', stack: 'stacked', gap: 108, yNums: false, peakShow: true, prom: 8, dist: 4, label: 'text', peakRot: 0, serLab: 'right', legPos: 'none' } },
  'uv-vis': { name: 'UV-Vis spectrum', kind: 'xy', light: true, changed: (S, k) => GM.light.changed(S, k), dataKeys: ['xIn'], blurb: 'Absorbed colours: how much of a substance is in a solution.', sample: uvSample, about: 'Made-up sample: a blue dye at five concentrations.',
    o: { xTitle: 'Wavelength (nm)', yTitle: 'Absorbance', peakShow: true, peakSer: 'last', prom: 30, dist: 5, label: 'pos', peakUnit: ' nm', peakRot: 0, legPos: 'tc', yMin: 0 }, pal: 'blues' },
  pl: { name: 'PL spectrum', kind: 'xy', light: true, changed: (S, k) => GM.light.changed(S, k), dataKeys: ['xIn', 'exc'], open: ['light', 'series'], blurb: 'Photoluminescence: the light a sample gives back, its band gap and defects.', sample: plSample, about: 'Made-up sample: zinc oxide before and after annealing, drawn with its usual band positions.',
    o: { xTitle: 'Wavelength (nm)', yTitle: 'PL intensity (a.u.)', yNums: false, peakShow: true, peakSer: 'top', prom: 5, dist: 5, label: 'both', peakUnit: ' nm', peakRot: 0, legPos: 'tr', topAx: true, light: 'strip', exc: 325, excPos: 'mr' }, pal: 'reds' },
  'box-plot': { name: 'Box plot', kind: 'box', blurb: 'Groups side by side: middle, spread and outliers.', sample: boxSample, about: 'Made-up sample: heights of 24 seedlings in each of four groups.',
    o: { xTitle: '', yTitle: 'Seedling height (cm)', legPos: 'none', minor: 0, h: 75 } },
};
/* other words for the search on the main page */
GM.WORDS = {
  xrd: 'x-ray xray diffraction diffractogram powder crystal crystallite bragg scherrer 2theta plane distance phase identification peak',
  ftir: 'infrared ir absorption transmittance bond functional group wavenumber peak spectroscopy', raman: 'laser vibration carbon graphene graphite graphene oxide d band g band ratio shift peak spectroscopy',
  'uv-vis': 'uv visible ultraviolet absorbance beer lambert calibration concentration dye wavelength band gap spectroscopy', pl: 'photoluminescence fluorescence emission excitation band gap defect ev nm semiconductor spectroscopy',
  'box-plot': 'boxplot box and whisker median quartile outlier spread compare groups statistics distribution raincloud strip plot dot plot swarm jitter points only few values small sample histogram density',
  'correlation-heatmap': 'heat map correlogram corrplot correlation matrix pearson spearman seaborn triangle bubble cluster dendrogram coefficient p value variables features matrix', '3d-frequency': '3d histogram bar chart bivariate joint distribution frequency visualization visualisation bins count density wave scatter two variables',
  'split-plot': 'splitplot anova experiment design field trial agriculture randomization randomisation subplot interaction factor statistics',
  'phase-diagram': 'water ice salt brine road freezing steam co2 carbon dioxide triple point critical point eutectic alloy metal lever rule isomorphous composition temperature pressure', 'eye-diagram': 'eye pattern signal jitter bit error rate noise link oscilloscope communication electronics mask',
  'bpmn-diagram': 'flowchart flow chart process business workflow swimlane lane gateway event task decision', 'affinity-diagram': 'sticky notes kj method brainstorm cluster group ideas comments interviews design thinking votes research',
};
/* the home page: three rows of graphs */
GM.SHELVES = [['Plot spectra and patterns', ['xrd', 'ftir', 'raman', 'uv-vis', 'pl']], ['Compare and explain data', ['box-plot', 'correlation-heatmap', '3d-frequency', 'split-plot', 'phase-diagram', 'eye-diagram']], ['Draw processes and ideas', ['bpmn-diagram', 'affinity-diagram']]];

/* ---------- every setting: key, name, type, start value ---------- */
const N = (k, t, d, min, max, step, unit, when) => ({ k, t, y: 'num', d, min, max, step, unit, when });
const A = (k, t, when, d = null) => ({ k, t, y: 'auto', d, when });
const C = (k, t, d, when) => ({ k, t, y: 'col', d, when });
const B = (k, t, d, when) => ({ k, t, y: 'chk', d, when });
const L = (k, t, d, opts, when) => ({ k, t, y: 'sel', d, opts, when });
const T = (k, t, d, when) => ({ k, t, y: 'txt', d, when });
const xy = GM.numX, bx = S => !xy(S), DASHES = { solid: 'Solid', dash: 'Dashed', dot: 'Dotted', dashdot: 'Dash and dot', long: 'Long dashes' };
const FONTS = Object.fromEntries(['Arial', 'Helvetica', 'Calibri', 'Segoe UI', 'Verdana', 'Tahoma', 'Times New Roman', 'Cambria', 'Georgia', 'Garamond', 'Courier New'].map(f => [f, f]));
GM.DASHES = DASHES;
GM.MARKS = { none: 'None', circle: 'Circle', square: 'Square', tri: 'Triangle', diamond: 'Diamond', plus: 'Plus', cross: 'Cross' };
const whole = S => !!GM.kindOf(S)?.whole(S);
const lit = S => !!GM.TOOLS[S.tool].light, isPl = S => S.tool === 'pl', topA = S => lit(S) && S.o.topAx, excS = S => isPl(S) && S.o.exc != null && S.o.excPos !== 'none';
const lab = S => S.o.peakShow, leg = S => S.o.legPos !== 'none', pts = S => S.o.pts !== 'none' || S.o.only !== 'no', outs = S => S.o.pts !== 'none' && S.o.only !== 'all', free = S => S.o.pts === 'all' && S.o.only !== 'all' && S.o.ptPos !== 'on', hor = S => S.o.horiz, ds = S => S.o.dist !== 'none', bn = S => GM.boxes.bars(S.o), jn = S => S.o.join !== 'none';
GM.GROUPS = [
  { id: 'size', t: 'Figure size and background', items: [
    L('fit', 'Size', 'own', { own: 'As large as the drawing needs', width: 'Set the width, height follows', page: 'Fit into a set width and height' }, whole),
    N('w', 'Width', 120, 40, 400, 1, 'mm', S => !whole(S) || S.o.fit !== 'own'), N('h', 'Height', 85, 30, 300, 1, 'mm', S => !whole(S) || S.o.fit === 'page'), B('autoM', 'Margins fitted to the text', true, S => !whole(S)),
    ...[['mL', 'Left margin', 16], ['mR', 'Right margin', 4], ['mT', 'Top margin', 4], ['mB', 'Bottom margin', 13]].map(([k, t, d]) => N(k, t, d, 0, 80, .5, 'mm', S => !whole(S) && !S.o.autoM)),
    N('pad', 'Space round the figure', 5, 0, 40, 1, 'pt', S => whole(S) || S.o.autoM), C('bg', 'Background', '#ffffff'), C('plotBg', 'Inside the axes', '#ffffff', S => !whole(S))] },
  { id: 'title', t: 'Title and text', items: [
    L('font', 'Font', 'Arial', FONTS), T('title', 'Title', ''), N('titleSize', 'Title size', 11, 5, 40, .5, 'pt', S => S.o.title), C('titleCol', 'Title colour', '#111111', S => S.o.title), B('titleBold', 'Bold title', true, S => S.o.title), B('titleIt', 'Italic title', false, S => S.o.title), L('titlePos', 'Title position', 'middle', { start: 'Left', middle: 'Centre', end: 'Right' }, S => S.o.title), N('titleGap', 'Space under the title', 7, 0, 40, 1, 'pt', S => S.o.title)] },
  { id: 'xaxis', t: 'Horizontal axis', items: [
    T('xTitle', 'Axis title', ''), A('xMin', 'From', xy), A('xMax', 'To', xy), A('xStep', 'Step between numbers', xy), A('xDec', 'Decimals', xy), B('xRev', 'High values on the left', false, xy), B('xNums', 'Show the numbers', true, xy), N('xRot', 'Turn the numbers', 0, 0, 90, 5, '\u00b0')] },
  { id: 'light', t: 'Light: nm, eV and colours', for: 'xy', only: lit, items: [
    L('xIn', 'First column of your data', 'nm', { nm: 'Wavelength in nm', um: 'Wavelength in \u00b5m', ev: 'Photon energy in eV', cm: 'Wavenumber in cm\u207b\u00b9' }), L('xKind', 'Horizontal axis shows', 'nm', { nm: 'Wavelength in nm', ev: 'Photon energy in eV' }),
    B('jac', 'Correct the heights for the new scale', true, S => isPl(S) && (S.o.xKind === 'ev') !== ['ev', 'cm'].includes(S.o.xIn)),
    B('topAx', 'Second axis on top, in the other unit', false), T('topTitle', 'Title of the second axis', 'Photon energy (eV)', topA), A('topStep', 'Step on the second axis', topA), A('topDec', 'Decimals on the second axis', topA),
    L('light', 'Colours of the light', 'none', { none: 'No', strip: 'Strip above the axis', fill: 'Under the curves' }), N('lightOp', 'Strength of the colours', 80, 5, 100, 1, '%', S => S.o.light !== 'none'), N('lightH', 'Height of the strip', 5, 1, 40, .5, 'pt', S => S.o.light === 'strip'),
    A('exc', 'Excitation wavelength in nm', isPl), L('excPos', 'Write it in the graph', 'none', { none: 'No', tl: 'Top left', tc: 'Top centre', tr: 'Top right', ml: 'Middle left', mr: 'Middle right', bl: 'Bottom left', br: 'Bottom right' }, S => isPl(S) && S.o.exc != null), N('excSize', 'Its text size', 8, 4, 32, .5, 'pt', excS), C('excCol', 'Its colour', '#222222', excS)] },
  { id: 'yaxis', t: 'Vertical axis', items: [
    T('yTitle', 'Axis title', ''), A('yMin', 'From'), A('yMax', 'To'), A('yStep', 'Step between numbers'), A('yDec', 'Decimals'), B('yRev', 'High values at the bottom', false, xy), L('yLog', 'Scale', 'lin', { lin: 'Even steps', log: 'Logarithmic' }, S => bx(S) || S.o.stack === 'over'), B('yNums', 'Show the numbers', true), N('yRoom', 'Free space above the data', 6, 0, 80, 1, '%', S => S.o.yMax == null)] },
  { id: 'axtext', t: 'Axis text', items: [
    N('axSize', 'Size of axis titles', 9, 4, 36, .5, 'pt'), C('axCol', 'Colour of axis titles', '#111111'), B('axBold', 'Bold axis titles', false), B('axIt', 'Italic axis titles', false), N('axGap', 'Space beside axis titles', 5, 0, 40, .5, 'pt'),
    N('numSize', 'Size of the numbers', 8, 4, 32, .5, 'pt'), C('numCol', 'Colour of the numbers', '#222222'), B('numBold', 'Bold numbers', false), N('numGap', 'Space beside the numbers', 3, 0, 20, .5, 'pt')] },
  { id: 'lines', t: 'Axis lines and ticks', items: [
    L('frame', 'Axis lines', 'box', { box: 'All four sides', L: 'Left and bottom', none: 'None' }), N('axW', 'Line width', .8, 0, 6, .1, 'pt'), C('axLine', 'Line colour', '#222222'), L('tickDir', 'Ticks point', 'out', { out: 'Outwards', in: 'Inwards', both: 'Both ways', none: 'No ticks' }), N('tickLen', 'Tick length', 3.5, 0, 16, .5, 'pt', S => S.o.tickDir !== 'none'), N('tickW', 'Tick width', .8, .1, 5, .1, 'pt', S => S.o.tickDir !== 'none'), N('minor', 'Small ticks between numbers', 1, 0, 9, 1, '', S => S.o.tickDir !== 'none'), N('minorLen', 'Small tick length', 2, 0, 12, .5, 'pt', S => S.o.tickDir !== 'none' && S.o.minor > 0), B('mirror', 'Ticks on the opposite sides too', false, S => S.o.frame === 'box' && S.o.tickDir !== 'none' && !(topA(S) && !S.o.yNums))] },
  { id: 'grid', t: 'Grid', items: [
    B('gridX', 'Vertical grid lines', false, S => xy(S) || hor(S)), B('gridY', 'Horizontal grid lines', false, S => !hor(S) || xy(S)), B('gridMinor', 'Lines at the small ticks', false, S => (S.o.gridX || S.o.gridY) && S.o.minor > 0), C('gridCol', 'Grid colour', '#d9d9d9', S => S.o.gridX || S.o.gridY), N('gridW', 'Grid line width', .5, .1, 4, .1, 'pt', S => S.o.gridX || S.o.gridY), L('gridDash', 'Grid line style', 'solid', DASHES, S => S.o.gridX || S.o.gridY)] },
  { id: 'series', t: 'Curves: colour, width, style', tb: 'Boxes: colours and names', items: [], custom: 'series' },
  { id: 'arrange', t: 'Arrange the curves', for: 'xy', items: [
    L('stack', 'Placement', 'over', { over: 'On the same axis', stacked: 'One above the other' }), N('gap', 'Distance between curves', 105, 0, 300, 1, '%', S => S.o.stack === 'stacked'), B('flip', 'First curve on top', false, S => S.o.stack === 'stacked'),
    L('serLab', 'Names on the curves', 'none', { none: 'No', left: 'At the left end', right: 'At the right end' }), N('serSize', 'Name size', 8.5, 4, 32, .5, 'pt', S => S.o.serLab !== 'none'), B('serBold', 'Bold names', true, S => S.o.serLab !== 'none'), B('serCol', 'Names in the curve\u2019s colour', true, S => S.o.serLab !== 'none'), N('serUp', 'Height above the curve', 6, -60, 80, 1, 'pt', S => S.o.serLab !== 'none')] },
  { id: 'process', t: 'Prepare the data', for: 'xy', note: 'Applied in this order: baseline, smoothing, scaling.', items: [
    L('base', 'Remove the baseline', 'none', { none: 'No', line: 'Straight line, end to end', als: 'Curved (least squares)' }), N('lam', 'Stiffness of the baseline', 5, 2, 9, .5, '', S => S.o.base === 'als'),
    N('smooth', 'Smoothing window', 0, 0, 101, 1, 'points'), N('poly', 'Smoothing order', 2, 1, 5, 1, '', S => S.o.smooth > 2), L('norm', 'Scale each curve', 'none', { none: 'No', max: 'Highest point = 1', range: 'Lowest = 0, highest = 1', area: 'Same area = 1' })] },
  { id: 'peaks', t: 'Peaks and labels', for: 'xy', items: [
    B('peakShow', 'Label the peaks', false), L('peakSer', 'On which curves', 'all', { all: 'All', first: 'First only', last: 'Last only', top: 'Only where a curve is the highest' }, lab), B('peakDown', 'Peaks point down', false, lab), N('prom', 'Smallest peak to find', 5, .5, 100, .5, '%', lab), N('dist', 'Smallest distance apart', 1, 0, 100, .1, '%', lab), N('maxPk', 'Most peaks per curve', 20, 1, 60, 1, '', lab),
    L('label', 'Label shows', 'pos', { pos: 'Position', text: 'Name, or position if none', both: 'Name and position', mark: 'Mark only' }, lab), N('peakDec', 'Decimals', 0, 0, 4, 1, '', S => lab(S) && S.o.label !== 'mark'), T('peakUnit', 'Unit after the number', '', S => lab(S) && S.o.label !== 'mark'),
    N('peakSize', 'Label size', 7, 4, 30, .5, 'pt', S => lab(S) && S.o.label !== 'mark'), C('peakCol', 'Label colour', '#222222', S => lab(S) && S.o.label !== 'mark'), B('peakBold', 'Bold labels', false, S => lab(S) && S.o.label !== 'mark'), N('peakRot', 'Turn the labels', 0, 0, 90, 5, '\u00b0', S => lab(S) && S.o.label !== 'mark'), N('peakGap', 'Space to the peak', 4, 0, 40, .5, 'pt', S => lab(S) && S.o.label !== 'mark'),
    L('peakMark', 'Mark at the peak', 'none', { none: 'None', drop: 'Line to the axis', circle: 'Circle', tri: 'Triangle' }, lab), C('markCol', 'Mark colour', '#777777', S => lab(S) && (S.o.peakMark !== 'none')), N('markW', 'Mark size or line width', .6, .2, 8, .1, 'pt', S => lab(S) && S.o.peakMark !== 'none')], custom: 'peaks' },
  { id: 'box', t: 'Box, quartiles and median', for: 'box', items: [
    L('quart', 'Quartile method', 'inc', { inc: 'Inclusive: Excel QUARTILE.INC, NumPy (type 7)', exc: 'Exclusive: Excel QUARTILE.EXC, Minitab (type 6)', tukey: 'Tukey\u2019s hinges: R boxplot', mm: 'Median of each half, without the middle value', t1: 'Type 1: inverted distribution function', t2: 'Type 2: the same with averages, SAS', t3: 'Type 3: nearest value', t4: 'Type 4: linear between the steps', t5: 'Type 5: Hazen, MATLAB', t8: 'Type 8: median-unbiased', t9: 'Type 9: normal-unbiased' }),
    N('boxW', 'Box width', 50, 5, 100, 1, '% of area'), B('varW', 'Box width shows the group size (\u221an)', false), N('boxLine', 'Outline width', 1, 0, 6, .1, 'pt'), N('fillOp', 'Fill opacity', 35, 0, 100, 1, '%'), B('notch', 'Notches: 95 % confidence interval of the median', false),
    N('medW', 'Median line width', 2, 0, 8, .1, 'pt'), L('medColBy', 'Median line colour', 'edge', { edge: 'As the outline', own: 'Own colour' }), C('medCol', 'Own median colour', '#111111', S => S.o.medColBy === 'own'),
    L('vals', 'Write the numbers', 'none', { none: 'None', med: 'Median', mean: 'Mean', quart: 'Median and quartiles', five: 'Five-number summary with the whiskers' }), B('horiz', 'Horizontal boxes', false), L('order', 'Order of the boxes', 'data', { data: 'As in your data', up: 'Median, low to high', down: 'Median, high to low', az: 'Names, A to Z' }), B('nShow', 'Write n under each name', true)] },
  { id: 'whisk', t: 'Whiskers', for: 'box', items: [
    L('whisk', 'Whiskers reach to', 'iqr', { iqr: 'Tukey: last value within k \u00d7 IQR', range: 'Minimum and maximum', p1: '1st and 99th percentile', p2: '2nd and 98th percentile', p5: '5th and 95th percentile', p10: '10th and 90th percentile', own: 'Percentiles of your choice', sd: 'Mean \u00b1 k \u00d7 standard deviation', none: 'No whiskers' }),
    N('whiskK', 'k, the factor of the IQR', 1.5, .5, 5, .1, '', S => ['iqr', 'none'].includes(S.o.whisk)), N('whiskP', 'Lower percentile', 7, 0, 25, .5, '%', S => S.o.whisk === 'own'), N('whiskS', 'k, the factor of the SD', 2, .5, 4, .1, '', S => S.o.whisk === 'sd'),
    N('whiskW', 'Whisker width', 1, .1, 6, .1, 'pt', S => S.o.whisk !== 'none'), L('whiskDash', 'Whisker style', 'solid', DASHES, S => S.o.whisk !== 'none'), N('cap', 'Cap width', 50, 0, 100, 1, '% of box', S => S.o.whisk !== 'none')] },
  { id: 'pts', t: 'Points and outliers', for: 'box', items: [
    L('pts', 'Show points', 'out', { none: 'None', out: 'Outliers only', all: 'All values' }, S => S.o.only !== 'all'),
    L('only', 'Points only, no box', 'no', { no: 'Never', few: 'For small groups', all: 'For all groups' }), N('fewN', 'Small means up to', 5, 1, 30, 1, 'values', S => S.o.only === 'few'), L('fewMid', 'Line with these points', 'none', { none: 'None', med: 'Median', mean: 'Mean' }, S => S.o.only !== 'no'),
    L('ptPos', 'Where they stand', 'on', { on: 'On the box', right: 'Beside the box, right', left: 'Beside the box, left' }, S => S.o.pts === 'all' && S.o.only !== 'all'), L('ptLay', 'Arrangement', 'jit', { jit: 'Jitter', swarm: 'Swarm, side by side', line: 'In one line' }, S => S.o.pts === 'all' || S.o.only !== 'no'),
    N('jit', 'Jitter', 40, 0, 100, 1, '% of box', S => S.o.ptLay === 'jit' && (S.o.only !== 'no' || (S.o.pts === 'all' && S.o.ptPos === 'on'))), N('ptW', 'Width of their place', 20, 2, 60, 1, '% of area', free), B('outToo', 'Show the outliers at the whiskers too', false, free),
    L('ptMark', 'Point symbol', 'circle', { circle: 'Filled circle', ring: 'Open circle', square: 'Square', diamond: 'Diamond', tri: 'Triangle', plus: 'Plus', cross: 'Cross', star: 'Star' }, pts), N('ptSize', 'Point size', 3.4, .5, 14, .1, 'pt', pts), N('ptOp', 'Point opacity', 80, 5, 100, 1, '%', pts), L('ptColBy', 'Point colour', 'edge', { edge: 'As the outline', own: 'Own colour' }, pts), C('ptCol', 'Own point colour', '#333333', S => pts(S) && S.o.ptColBy === 'own'),
    L('outMark', 'Outlier symbol', 'same', { same: 'As the points', ...{ circle: 'Filled circle', ring: 'Open circle', square: 'Square', diamond: 'Diamond', tri: 'Triangle', plus: 'Plus', cross: 'Cross', star: 'Star' } }, outs), B('far', 'Star for extreme outliers, beyond 3 \u00d7 IQR', false, outs), B('outVal', 'Write the value of each outlier', false, outs)] },
  { id: 'dist', t: 'Histogram or density beside the box', for: 'box', items: [
    L('dist', 'Beside each box', 'none', { none: 'Nothing', hist: 'Histogram', kde: 'Density curve (half violin)', both: 'Histogram and density curve', norm: 'Normal curve', hnorm: 'Histogram and normal curve' }), L('distPos', 'On which side', 'right', { right: 'Right', left: 'Left' }, ds), N('distW', 'Width of its place', 30, 5, 80, 1, '% of area', ds),
    A('binW', 'Bin width', S => bn(S) && S.o.yLog !== 'log'), A('binAt', 'Bins start at', S => bn(S) && S.o.yLog !== 'log'), N('binGap', 'Gap between the bars', 0, 0, 80, 1, '%', bn), N('bw', 'Bandwidth, times Scott\u2019s rule', 1, .2, 3, .1, '', S => ['kde', 'both'].includes(S.o.dist)),
    L('distBy', 'Length of the bars', 'all', { all: 'Same scale for all groups', each: 'Every group fills its place' }, ds), N('distOp', 'Fill opacity', 45, 0, 100, 1, '%', ds), N('distLine', 'Outline width', .6, 0, 4, .1, 'pt', ds)] },
  { id: 'areas', t: 'Borders and background of the groups', for: 'box', items: [
    B('sep', 'Borders between the groups', false), N('sepW', 'Border width', .8, .1, 8, .1, 'pt', S => S.o.sep), C('sepCol', 'Border colour', '#8a8f9c', S => S.o.sep), L('sepDash', 'Border style', 'solid', DASHES, S => S.o.sep),
    L('areas', 'Background', 'none', { none: 'None', box: 'A light tint of each box colour', two: 'Every second group', own: 'A colour for each group' }), C('areaCol', 'Colour of every second group', '#e9edf4', S => S.o.areas === 'two'), N('areaOp', 'Background opacity', 100, 5, 100, 1, '%', S => S.o.areas !== 'none')], custom: 'areas' },
  { id: 'mean', t: 'Mean and connecting line', for: 'box', items: [
    B('mean', 'Show the mean', true), L('meanMark', 'Mean symbol', 'diamond', { diamond: 'Diamond', circle: 'Circle', square: 'Square', cross: 'Cross', plus: 'Plus', tri: 'Triangle' }, S => S.o.mean), N('meanSize', 'Mean size', 5, 1, 16, .5, 'pt', S => S.o.mean), C('meanCol', 'Mean colour', '#111111', S => S.o.mean), B('meanLine', 'Dashed mean line across the box', false, S => S.o.mean),
    L('join', 'Connect the boxes', 'none', { none: 'No', med: 'Medians', mean: 'Means' }), N('joinW', 'Line width', 1, .1, 6, .1, 'pt', jn), C('joinCol', 'Line colour', '#444444', jn), L('joinDash', 'Line style', 'solid', DASHES, jn)] },
  { id: 'legend', t: 'Legend', items: [
    L('legPos', 'Position', 'none', { none: 'No legend', tl: 'Top left', tc: 'Top centre', tr: 'Top right', ml: 'Middle left', mr: 'Middle right', bl: 'Bottom left', bc: 'Bottom centre', br: 'Bottom right', out: 'Outside, right', own: 'Where I drag it' }), N('legX', 'From the left', 60, 0, 100, 1, '%', S => S.o.legPos === 'own'), N('legY', 'From the top', 5, 0, 100, 1, '%', S => S.o.legPos === 'own'),
    N('legSize', 'Text size', 8, 4, 32, .5, 'pt', leg), C('legCol', 'Text colour', '#222222', leg), N('legCols', 'Columns', 1, 1, 6, 1, '', leg), N('legLine', 'Length of the sample line', 16, 4, 60, 1, 'pt', S => leg(S) && (xy(S) || !!GM.kindOf(S))), N('legGap', 'Space between rows', 3, 0, 20, .5, 'pt', leg), B('legFrame', 'Frame', false, leg), C('legFrameCol', 'Frame colour', '#999999', S => leg(S) && S.o.legFrame), B('legFill', 'Filled background', false, leg), C('legBg', 'Legend background', '#ffffff', S => leg(S) && S.o.legFill)] },
  { id: 'marks', t: 'Shaded areas, lines and notes', items: [], custom: 'marks' },
];
/* a colour set of the page, or any colormap */
const M = (k, t, d, opts, when) => ({ k, t, y: 'map', d, opts, when });
GM.make = { N, A, C, B, L, T, M };
GM.groupsFor = S => {
  const K = GM.kindOf(S); if (!K) return GM.GROUPS.filter(g => (!g.for || g.for === GM.TOOLS[S.tool].kind) && (!g.only || g.only(S)));
  const hide = new Set(K.hide(S)); return K.groups(S).map(id => GM.GROUPS.find(g => g.id === id)).map(g => ({ ...g, items: g.items.filter(i => !hide.has(i.k)) }));
};
GM.PRESETS = {
  one: { n: 'Journal, one column', o: { w: 88, h: 66, titleSize: 9, axSize: 8, numSize: 7, legSize: 7, peakSize: 6, serSize: 7.5, axW: .6, tickW: .6, tickLen: 3 }, lw: .9 },
  two: { n: 'Journal, two columns', o: { w: 180, h: 100, titleSize: 11, axSize: 9, numSize: 8, legSize: 8, peakSize: 7, serSize: 8.5, axW: .8, tickW: .8, tickLen: 3.5 }, lw: 1.1 },
  slide: { n: 'Slide, 16:9', o: { w: 254, h: 143, titleSize: 22, axSize: 18, numSize: 15, legSize: 15, peakSize: 13, serSize: 16, axW: 1.4, tickW: 1.4, tickLen: 6 }, lw: 2.2 },
  poster: { n: 'Poster', o: { w: 300, h: 210, titleSize: 30, axSize: 24, numSize: 20, legSize: 20, peakSize: 17, serSize: 21, axW: 1.8, tickW: 1.8, tickLen: 8 }, lw: 2.8 },
};

/* ---------- starting state ---------- */
GM.fresh = (tool, variant) => {
  const t = GM.TOOLS[tool], S = { v: 1, tool, o: {}, series: [], peaks: null, tags: [], marks: [], layout: Object.keys(GM.KIND[t.kind]?.layouts || {})[0] || (t.kind === 'xy' ? 'xy' : 'cols'), pal: t.pal || 'std', sample: true };
  GM.GROUPS.forEach(g => { if (!g.for || [].concat(g.for).some(f => !GM.KIND[f] || f === t.kind)) g.items.forEach(i => { S.o[i.k] = i.d; }); }); Object.assign(S.o, t.o, t.variants ? (t.variants[variant] || Object.values(t.variants)[0]).o : {}); if (t.start) { t.start(S); GM.load(S); return S; }
  const s = t.sample(); S.text = s.text; S.tags = s.tags; GM.load(S); return S;
};
/* one entry per curve, box or group, keeping the user's colours; new ones take the next colour of the set */
/* the look of the curves by their place in the table; byName: by their name, so that a group that is moved keeps its colour and a new one gets a free colour */
GM.setSeries = (S, names, first = () => ({}), byName = false) => {
  const old = S.series, col = GM.palette(S.pal, names.length || 1), was = GM.palette(S.pal, old.length || 1), d = GM.pal(S.pal).dash, at = names.map((name, i) => { if (!byName) return i; const j = old.findIndex(s => s.src === name); return j >= 0 ? j : name && old[i]?.src && !names.includes(old[i].src) ? i : -1; });
  const kept = j => old[j].col !== was[j] ? old[j].col : byName && col[j] === was[j] ? was[j] : null, used = at.map((j, i) => old[j] ? kept(j) || col[i] : null), free = i => byName ? col.find(c => !used.includes(c)) || col[i] : col[i];
  S.series = names.map((name, i) => { const q = old[at[i]], c = q ? used[i] : (used[i] = free(i)); return { w: 1.2, dash: d ? d[i % d.length] : 'solid', op: 100, mark: 'none', ms: 4, every: 10, fill: 0, on: true, ...(q || {}), col: c, ...(q ? {} : first(i, name)), name: q && q.src === name ? q.name : name, src: name }; });
};
GM.load = S => {
  const K = GM.kindOf(S); if (K) return K.load(S);
  const r = GM.TOOLS[S.tool].kind === 'box' ? GM.readGroups(S.text, S.layout) : GM.readXY(S.text, S.layout);
  if (GM.TOOLS[S.tool].light) GM.light.load(S, r);
  GM.setSeries(S, r.series.map(s => s.name));
  GM.data = r.series; S.note = r.note; return r;
};
}
