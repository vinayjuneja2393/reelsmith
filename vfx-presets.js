/* Reelsmith — VFX presets: depth-aware titles, media carousels and camera VFX.
   Original implementations. Every preset is a normal engine effect (cat 'Preset'), so the editor,
   Auto Edit and the headless renderer all draw them the same way.
   Shared controls: Quick Look (animation), Speed, text rows, Style (size, light/dark/glass, colours)
   and VFX (follow the person, offset, scale, behind the person, match colour, motion blur, grain). */
(function (G) {
'use strict';
const R = G.Reelsmith, L = R.lib, { P, def, clamp, lerp, E, rng, mkCanvas, rr, font, hexA, grainTiles, coverRect } = L;
const WH = () => [R.W, R.H], U = () => Math.min(R.W, R.H) / 1080;
let SC = 1, FW = 1080; // current design-space → canvas scale (for blur and shadow sizes); frame width in design units

/* ---------- colour helpers ---------- */
function rgbOf(hex) { const h = String(hex || '#ffffff').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h.slice(0, 6), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
const toHex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
function mix(a, b, t) { const A = rgbOf(a), B = rgbOf(b); return toHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }
const shade = (hex, amt) => amt >= 0 ? mix(hex, '#ffffff', amt) : mix(hex, '#000000', -amt);
const isLight = hex => { const [r, g, b] = rgbOf(hex); return r * .299 + g * .587 + b * .114 > 150; };
const ink = p => p.theme === 'dark' && isLight(p.c1) ? '#121212' : p.c1;
const soft = p => p.theme === 'dark' && isLight(p.c1) ? 'rgba(18,18,18,.78)' : hexA(p.c1, .82);
/* gradient fills built per letter: (ctx, ox, m) → ox = line start x in the letter's own coordinates */
const vgrad = stops => (c, ox, m) => { const g = c.createLinearGradient(0, -m.asc, 0, m.desc * .6); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
const hgrad = (stops, shift = 0) => (c, ox, m) => { const w = m.w || 1, g = c.createLinearGradient(ox - w * shift, 0, ox + w * (1 - shift) * 1, 0); stops.forEach(([o, col]) => g.addColorStop(clamp(o), col)); return g; };

/* ---------- letter animation ---------- */
const LOOKS = {
  glide: q => ({ dy: (1 - E.out3(q)) * .42, a: clamp(q * 1.7), blur: (1 - q) * 12 }),
  signature: q => ({ s: lerp(1.85, 1, E.out3(q)), a: clamp(q * 2.2), blur: (1 - E.out3(q)) * 16 }),
  swing: q => ({ sy: .3 + .7 * E.outBack(q), rot: (1 - E.out3(q)) * -.35, a: clamp(q * 3), blur: (1 - q) * 4 }),
  molten: q => ({ a: clamp(q * 1.5), heat: 1 - E.out3(q), dy: (1 - E.out3(q)) * .12, blur: (1 - q) * 5 }),
  counter: (q, i) => ({ dy: (1 - E.out3(q)) * (i % 2 ? .75 : -.75), a: clamp(q * 2), blur: (1 - q) * 7 }),
  elastic: q => ({ s: .55 + .45 * E.spring(q * 1.15), a: clamp(q * 4) }),
  overshoot: q => ({ dx: (1 - E.outBack(q)) * .9, a: clamp(q * 2.4), blur: (1 - q) * 6 }),
  domino: q => ({ rot: (1 - E.outBack(q)) * 1.25, a: clamp(q * 3), pivot: 1 }),
  depth: q => ({ s: lerp(.35, 1, E.out3(q)), a: clamp(q * 2), blur: (1 - E.out3(q)) * 18 }),
  whip: q => ({ dx: (1 - E.out3(q)) * -2.4, skew: (1 - E.out3(q)) * -.7, a: clamp(q * 2.6), blur: (1 - q) * 14 }),
  pop: q => ({ s: .62 + .38 * E.outBack(q), a: clamp(q * 3.2), blur: (1 - E.out3(q)) * 5 }),
  rise: q => ({ dy: (1 - E.out3(q)) * .7, a: clamp(q * 2), blur: (1 - E.out3(q)) * 8 }),
  stamp: q => ({ s: lerp(1.35, 1, E.out3(q)), a: clamp(q * 3), blur: (1 - q) * 10 }),
  focus: q => ({ a: clamp(q * 1.3), blur: (1 - E.out3(q)) * 26 }),
  type: q => ({ a: q > 0 ? 1 : 0 }),
  fade: q => ({ a: E.out3(q), blur: (1 - E.out3(q)) * 4 }),
};
const MC = {}; let mcN = 0;
function metrics(c, txt, fnt, ls) {
  const key = fnt + '|' + ls + '|' + txt; let m = MC[key]; if (m) return m;
  if (++mcN > 900) { for (const k in MC) delete MC[k]; mcN = 0; }
  c.save(); c.font = fnt; c.letterSpacing = '0px';
  const chars = [...txt], xs = [], ws = [], wi = []; let w = 0, word = 0;
  for (let i = 0; i < chars.length; i++) { xs.push(c.measureText(chars.slice(0, i).join('')).width + i * ls); ws.push(c.measureText(chars[i]).width); if (chars[i] === ' ' && i && chars[i - 1] !== ' ') word++; wi.push(word); }
  w = c.measureText(txt).width + Math.max(0, chars.length - 1) * ls;
  const mt = c.measureText(txt.replace(/ /g, '') || 'M');
  m = MC[key] = { chars, xs, ws, wi, w, asc: mt.actualBoundingBoxAscent, desc: mt.actualBoundingBoxDescent, words: word + 1 }; c.restore(); return m;
}
const sizeOf = f => +(/(\d+(?:\.\d+)?)px/.exec(f) || [0, 40])[1];
const reSize = (f, s) => f.replace(/(\d+(?:\.\d+)?)px/, Math.max(6, Math.round(s)) + 'px');
/* draw one line letter by letter.
   o: f font · fill colour|gradientFn · align · t local seconds · look · st stagger · ld letter duration · ls letter spacing
      by letter|word|line · glow [colour, blur] · stroke [colour, width] · out (exit 0..1) · maxW · glass {env} · order 'center' */
function line(c, txt, x, y, o) {
  txt = String(txt ?? ''); if (!txt.trim()) return null;
  let f = o.f, ls = o.ls || 0, m = metrics(c, txt, f, ls);
  const mw = o.maxW ? Math.min(o.maxW, FW * .94) : 0; if (mw && m.w > mw) { f = reSize(f, sizeOf(f) * mw / m.w); ls *= mw / m.w; m = metrics(c, txt, f, ls); }
  const size = sizeOf(f), x0 = o.align === 'center' ? x - m.w / 2 : o.align === 'right' ? x - m.w : x, out = o.out ?? 1;
  const look = LOOKS[o.look] || LOOKS.glide, st = o.st ?? .035, ld = o.ld ?? .5, n = m.chars.length;
  if (o.glass && o.t > 0) glassRect(c, o.glass, x0 - size * .32, y - m.asc - size * .26, m.w + size * .64, m.asc + m.desc + size * .52, size * .3, clamp(o.t / .3) * out);
  c.save(); c.font = f; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  for (let i = 0; i < n; i++) {
    const ch = m.chars[i]; if (ch === ' ') continue;
    const idx = o.by === 'word' ? m.wi[i] : o.by === 'line' ? 0 : o.order === 'center' ? Math.abs(i - (n - 1) / 2) : i;
    const q = clamp((o.t - idx * st) / ld); if (q <= 0) continue;
    const Lk = look(q, i);
    let a = (Lk.a ?? 1) * out * (o.alpha ?? 1); if (a <= .004) continue;
    const lw = m.ws[i], lx = x0 + m.xs[i], blur = (Lk.blur || 0) + (1 - out) * 10;
    c.save(); c.globalAlpha = clamp(a);
    if (Lk.pivot) { c.translate(lx, y); } else c.translate(lx + lw / 2, y);
    c.translate((Lk.dx || 0) * size, ((Lk.dy || 0) - (1 - out) * .22) * size);
    if (Lk.rot) c.rotate(Lk.rot); if (Lk.skew) c.transform(1, 0, Lk.skew, 1, 0, 0);
    const s = Lk.s ?? 1; if (s !== 1 || Lk.sy) c.scale(s, s * (Lk.sy ?? 1));
    if (blur > .7) c.filter = `blur(${(blur * SC).toFixed(1)}px)`;
    const dx = Lk.pivot ? 0 : -lw / 2, ox = dx - m.xs[i];
    const fill = typeof o.fill === 'function' ? o.fill(c, ox, m) : o.fill;
    if (Lk.heat > .02) { c.save(); c.shadowColor = hexA('#ff7a1a', Lk.heat); c.shadowBlur = 60 * SC * Lk.heat; c.fillStyle = mix('#ffffff', '#ffd27a', 1 - Lk.heat); c.fillText(ch, dx, 0); c.restore(); c.globalAlpha = clamp(a * (1 - Lk.heat * .85)); }
    if (o.glow) { c.shadowColor = o.glow[0]; c.shadowBlur = o.glow[1] * SC; }
    if (o.fill !== null) { c.fillStyle = fill; c.fillText(ch, dx, 0); }
    if (o.stroke) { c.shadowColor = 'transparent'; c.lineJoin = 'round'; c.lineWidth = o.stroke[1]; c.strokeStyle = o.stroke[0]; c.strokeText(ch, dx, 0); }
    c.restore();
  }
  c.restore(); return { x0, w: m.w, asc: m.asc, desc: m.desc, size };
}
/* a line drawn whole (for wipes / clips / gradients that must not restart per letter) */
function whole(c, txt, x, y, f, fill, align = 'center', ls = 0, maxW) {
  let m = metrics(c, txt, f, ls); if (maxW) maxW = Math.min(maxW, FW * .94); if (maxW && m.w > maxW) { f = reSize(f, sizeOf(f) * maxW / m.w); ls *= maxW / m.w; m = metrics(c, txt, f, ls); }
  const x0 = align === 'center' ? x - m.w / 2 : align === 'right' ? x - m.w : x;
  c.save(); c.font = f; c.letterSpacing = ls + 'px'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = typeof fill === 'function' ? fill(c, x0, m) : fill; c.fillText(txt, x0, y); c.restore();
  return { x0, w: m.w, asc: m.asc, desc: m.desc, f, ls };
}

/* ---------- frosted glass panels ---------- */
function blurredFrame(env) {
  const key = 'vxglass'; let g = env.cache[key]; const [W, H] = WH();
  if (g && g.t === env.time && g.w === W) return g.c;
  if (!g || g.w !== W || g.h !== H) g = env.cache[key] = { c: mkCanvas(Math.max(8, W >> 2), Math.max(8, H >> 2)), w: W, h: H };
  const x = g.c.getContext('2d'); x.filter = 'blur(6px)'; x.drawImage(env.snapshot(), 0, 0, g.c.width, g.c.height); x.filter = 'none'; g.t = env.time; return g.c;
}
function glassRect(c, env, x, y, w, h, r, a = 1) {
  if (a <= .01) return; const [W, H] = WH(); c.save(); c.globalAlpha = a; rr(c, x, y, w, h, r); c.save(); c.clip(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(blurredFrame(env), 0, 0, W, H); c.restore();
  c.fillStyle = 'rgba(255,255,255,.13)'; c.fill(); c.lineWidth = 1.5 / Math.max(.2, SC) * SC; c.strokeStyle = 'rgba(255,255,255,.34)'; c.stroke(); c.restore();
}
const glassOf = o => o.p.theme === 'glass' ? o.env : null;

/* ---------- layers for grain / motion blur / colour match ---------- */
const LAY = {};
function layer(k) { const [W, H] = WH(); let c = LAY[k]; if (!c || c.width !== W || c.height !== H) c = LAY[k] = mkCanvas(W, H); const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.clearRect(0, 0, W, H); return c; }
function avgColor(env) {
  const k = 'vxavg'; let a = env.cache[k]; if (a && a.t === env.time) return a.col;
  const c = (a && a.c) || mkCanvas(6, 10), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(env.source, 0, 0, 6, 10);
  const d = x.getImageData(0, 0, 6, 10).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const n = d.length / 4;
  env.cache[k] = { t: env.time, c, col: toHex(r / n, g / n, b / n) }; return env.cache[k].col;
}

/* ---------- shared params ---------- */
const SPEEDS = { fast: 1.45, default: 1, slow: .7 };
const LOOK = opts => P('select', opts[0], 'Quick Look', { options: opts, labels: opts.map(lookName), group: 'Look', ui: 'chips' });
const LOOK_NAMES = {}; function lookName(k) { return LOOK_NAMES[k] || ({ glide: 'Glide', signature: 'Signature', swing: 'Swing', molten: 'Molten Edge', counter: 'Counter Sweep', elastic: 'Elastic Letters', overshoot: 'Smart Overshoot', depth: 'Depth', domino: 'Domino', whip: 'Whip', pop: 'Pop', rise: 'Rise', stamp: 'Stamp', focus: 'Focus Pull', type: 'Typewriter', glow: 'Glow Bloom', write: 'Write-on', flicker: 'Neon Flicker', split: 'Centre Split', count: 'Count Up', slot: 'Slot Roll', stack: 'Stack Drop', slice: 'Slice', shutter: 'Shutter', slide: 'Slide', wipe: 'Wipe', sweep: 'Sweep', expand: 'Expand', echo: 'Echo', drift: 'Drift', scatter: 'Scatter', glitch: 'Glitch', reveal: 'Iris Reveal', glass: 'Frost In', track: 'Track Out', slam: 'Slam' })[k] || (k.charAt(0).toUpperCase() + k.slice(1)); }
const SPEED = () => P('select', 'default', 'Speed', { options: ['fast', 'default', 'slow'], labels: ['Fast', 'Default', 'Slow'], group: 'Look' });
const TXT = (d, label) => P('text', d, label, { group: 'Text' });
const STYLE = (c1, c2, extra = {}, c2label = 'Accent') => Object.assign({
  size: P('range', 1, 'Size', { min: .4, max: 1.8, step: .01, pct: true, group: 'Style' }),
  theme: P('select', 'light', 'Text', { options: ['light', 'dark', 'glass'], labels: ['Light', 'Dark', 'Glass'], group: 'Style' }),
  c1: P('color', c1, 'Text', { group: 'Style' }), c2: P('color', c2, c2label, { group: 'Style' }),
}, extra);
const VFX = (behind = false, follow = false, behindLabel = 'Behind person') => ({
  follow: P('bool', follow, 'Follow person', { group: 'VFX' }),
  ox: P('range', 0, 'X', { min: -.5, max: .5, step: .005, pct: true, group: 'VFX' }),
  oy: P('range', 0, 'Y', { min: -.5, max: .5, step: .005, pct: true, group: 'VFX' }),
  scale: P('range', 1, 'Scale', { min: .3, max: 2, step: .01, pct: true, group: 'VFX' }),
  behind: P('bool', behind, behindLabel, { group: 'VFX' }),
  match: P('bool', false, 'Match colour', { group: 'VFX' }),
  mblur: P('bool', false, 'Motion blur', { group: 'VFX' }),
  grain: P('range', 0, 'Grain', { min: 0, max: 1, step: .01, pct: true, group: 'VFX' }),
});
const CARDS = (n = 6, aspect = 'landscape', cs = 1) => ({
  media: P('assets', '', 'Media (in order)', { group: 'Media' }),
  cards: P('number', n, 'Cards', { min: 2, max: 12, group: 'Cards' }),
  aspect: P('select', aspect, 'Card aspect', { options: ['landscape', 'portrait', 'square'], labels: ['Landscape 4:3', 'Portrait 3:4', 'Square 1:1'], group: 'Cards' }),
  csize: P('range', cs, 'Card size', { min: .4, max: 2, step: .01, pct: true, group: 'Cards' }),
  radius: P('range', 24, 'Corner radius', { min: 0, max: 80, step: 1, group: 'Cards' }),
  appear: P('select', 'pop', 'Card appearance', { options: ['pop', 'fade', 'flip', 'blur'], labels: ['Pop (scale back-out)', 'Fade', 'Flip', 'Blur in'], group: 'Cards' }),
  empty: P('select', 'words', 'Cards without images', { options: ['words', 'colour'], labels: ['Show my words', 'Plain colour'], group: 'Cards' }),
});

/* ---------- runner: speed, anchor, follow, depth stage, layer post ---------- */
function stage(name) { return function (ctx, p, k, env, f) { run(this, ctx, p, k, env, f, name); }; }
function run(d, ctx, p, k, env, f, st) {
  const mode = d.split ? d.split(p) : (p.behind ? 'behind' : 'front');
  let part;
  if (mode === 'split') part = st; else if (mode === st) part = 'all'; else return;
  const [W, H] = WH(), sp = SPEEDS[p.speed] || 1, t = k.t * sp, rem = (k.d - k.t) * sp;
  const base = d.anchor || [.5, .45]; let ax = W * base[0], ay = H * base[1], s = (p.scale ?? 1) * (p.size ?? 1) * U();
  if (p.follow && env.headCam) { const h = env.headCam, fs = clamp(h.w / (Math.min(W, H) * .3), .45, 2.2); ax = h.x + (ax - W / 2) * fs; ay = h.y + (ay - H * .33) * fs; s *= fs; }
  ax += (p.ox || 0) * W; ay += (p.oy || 0) * H;
  const F = { x0: -ax / s, y0: -ay / s, x1: (W - ax) / s, y1: (H - ay) / s }; F.w = F.x1 - F.x0; F.h = F.y1 - F.y0; F.cx = (F.x0 + F.x1) / 2; F.cy = (F.y0 + F.y1) / 2;
  const S = d.script ? scriptSlots(d, f, env.words, p) : null; if (S && S.empty) return;
  const go = (c, tt, a = 1) => { c.save(); c.translate(ax, ay); c.scale(s, s); SC = s; FW = F.w; d.draw(c, { t: tt, tr: k.t - (t - tt) / sp, d: k.d, rem: rem + (t - tt), out: clamp((rem + (t - tt)) / .42), p, env, part, F, sp, f, S, def: d }); c.restore(); };
  const post = p.grain > 0 || p.mblur || p.match;
  if (!post) { go(ctx, t); return; }
  const A = layer('a' + st), ax2 = A.getContext('2d');
  if (p.mblur) { const B = layer('b' + st); for (const [dt, al] of [[.075, .2], [.04, .34]]) { const bx = B.getContext('2d'); bx.clearRect(0, 0, W, H); go(bx, t - dt * sp); ax2.globalAlpha = al; ax2.drawImage(B, 0, 0); } ax2.globalAlpha = 1; }
  go(ax2, t);
  if (p.match) { ax2.save(); ax2.globalCompositeOperation = 'source-atop'; ax2.globalAlpha = .32; ax2.fillStyle = avgColor(env); ax2.fillRect(0, 0, W, H); ax2.restore(); }
  if (p.grain > 0) {
    const B = layer('g' + st), bx = B.getContext('2d'); bx.drawImage(A, 0, 0); bx.globalCompositeOperation = 'overlay'; bx.globalAlpha = clamp(p.grain) * .9;
    const tile = grainTiles()[Math.floor(env.time * 24) % 4]; for (let x = 0; x < W; x += 256) for (let y = 0; y < H; y += 256) bx.drawImage(tile, x, y);
    bx.globalAlpha = 1; bx.globalCompositeOperation = 'destination-in'; bx.drawImage(A, 0, 0); bx.globalCompositeOperation = 'source-over'; ctx.drawImage(B, 0, 0); return;
  }
  ctx.drawImage(A, 0, 0);
}
function preset(id, o) {
  o.cat = 'Preset'; o.mask = o.mask !== false; o.behind = stage('behind'); o.front = stage('front');
  def(id, o); (R.VFX_LIB[o.kind] = R.VFX_LIB[o.kind] || []).push(id);
}
R.VFX_LIB = { Titles: [], Carousels: [], VFX: [] };
R.VFX_LOOKNAME = lookName;
const parts = (o, which) => o.part === 'all' || o.part === which;

/* =====================================================================
   SCRIPT — titles read what you say. With "Text from: Script" (the default) a title takes the words
   spoken inside its own time on the timeline, picks the strongest words for the big type, and shows each
   word at the moment you say it. Move or stretch the title and its words follow. "My text" uses your own.
   ===================================================================== */
const STOP = new Set(('a an the and or but so to of in on at for with from by as into onto about over under up down out off is are was were be been being am ' +
  'i you he she it we they me him us them my your our their his her its this that these those there here what which who whom whose how why when where ' +
  'if then than just very really also too not no yes do does did done have has had having will would can could should shall may might must ' +
  'get got gets going go goes like um uh oh okay ok yeah im youre dont cant wont thats theres lets let ill ive id hes shes were theyre weve youve gonna wanna kinda ' +
  'most never always more less much many some any all every each even still only ever again now right well back way thing things something anything everything nothing actually basically literally').split(' '));
const bare = w => String(w || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9%$]/g, '');
const clean = w => String(w || '').replace(/^["'“‘(\[]+|["'”’)\]]+$/g, '').trim();
const strong = w => clean(w).replace(/[,.;:]+$/, '');
const SRC = () => P('select', 'script', 'Text from', { options: ['script', 'custom'], labels: ['Script (auto)', 'My text'], group: 'Text', ui: 'src' });
const NUMW = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000, million: 1e6 };
function numOf(w) {
  const s = String(w || '').toLowerCase().replace(/[^a-z0-9.,%$k]/g, '');
  const m = /^\$?(\d[\d,]*(?:\.\d+)?)(k|m)?%?$/.exec(s); if (m) { let v = parseFloat(m[1].replace(/,/g, '')); if (m[2] === 'k') v *= 1e3; if (m[2] === 'm') v *= 1e6; return isFinite(v) ? v : null; }
  const b = bare(w); return NUMW[b] ?? null;
}
/* words spoken inside the effect's time, in seconds from its start */
function spoken(f, words) {
  if (!f || !words || !words.length) return [];
  const a = f.start, b = f.end, out = [];
  for (const w of words) { const c = clean(w.w); if (c && w.s >= a - .08 && w.s < b - .05) out.push({ w: c, raw: String(w.w), t0: Math.max(0, w.s - a), t1: Math.max(0, w.e - a) }); }
  return out.sort((x, y) => x.t0 - y.t0);
}
function wscore(x) { const b = bare(x.w); if (!b) return -99; let s = Math.min(b.length, 10); if (STOP.has(b)) s -= 9; if (/^\$?\d/.test(b)) s += 7; if (/[!?]$/.test(x.raw)) s += 1.5; if (b.length <= 2) s -= 3; return s; }
/* indexes of the k strongest words, in spoken order */
function top(ws, k) { return ws.map((x, i) => [wscore(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, Math.min(k, ws.length)).map(p => p[1]).sort((a, b) => a - b); }
const big = x => Object.assign({}, x, { w: strong(x.w) });
const upw = arr => arr.map(x => Object.assign({}, x, { w: x.w.toUpperCase() }));
const capw = x => Object.assign({}, x, { w: x.w.charAt(0).toUpperCase() + x.w.slice(1) });
/* split words into up to k phrases: one per sentence; long sentences split at their best pause, extra short ones merged */
function bestCut(g) { const n = g.length; let best = Math.round(n / 2), bs = -1e9; for (let i = 2; i <= n - 2; i++) { let s = (g[i].t0 - g[i - 1].t1) * 2.5 - Math.abs(i - n / 2) * .45; if (/[,;:]["”’)]?$/.test(g[i - 1].raw)) s += 1.6; if (STOP.has(bare(g[i].w))) s += .25; if (s > bs) { bs = s; best = i; } } return best; }
function phrases(ws, k) {
  let groups = [], cur = [];
  ws.forEach((x, i) => { cur.push(x); const nx = ws[i + 1]; if (/[.!?]["”’)]?$/.test(x.raw) || (nx && nx.t0 - x.t1 > .8)) { groups.push(cur); cur = []; } });
  if (cur.length) groups.push(cur);
  while (groups.length > k) { let bi = 0, bl = 1e9; for (let i = 0; i < groups.length - 1; i++) { const l = groups[i].length + groups[i + 1].length; if (l < bl) { bl = l; bi = i; } } groups.splice(bi, 2, groups[bi].concat(groups[bi + 1])); }
  while (groups.length < k) { let gi = -1, gl = 6; groups.forEach((g, i) => { if (g.length > gl) { gl = g.length; gi = i; } }); if (gi < 0) break; const g = groups[gi], cut = bestCut(g); groups.splice(gi, 1, g.slice(0, cut), g.slice(cut)); }
  return groups.filter(g => g.length);
}
/* raw params decide: an explicit choice wins; old titles with typed text stay on that text */
function srcOf(d, f) {
  const raw = (f && f.params) || {}; if (raw.src) return raw.src;
  return Object.keys(d.params).some(k => k !== 'src' && d.params[k].type === 'text' && raw[k] !== undefined && raw[k] !== '') ? 'custom' : 'script';
}
const ENDS = /[.!?]["”’)]?$/, PAUSE = /[,;:]["”’)]?$/;
/* drop a leftover end of the previous sentence at the start, and a stray start of the next one at the end */
function trimEdges(ws) {
  let a = 0, b = ws.length;
  for (let i = 0; i < Math.min(3, b); i++) if (ENDS.test(ws[i].raw) && b - (i + 1) >= 3) { a = i + 1; break; }
  for (let i = b - 2; i >= Math.max(a, b - 3); i--) if (ENDS.test(ws[i].raw) && i + 1 - a >= 3) { b = i + 1; break; }
  return ws.slice(a, b);
}
/* the first clause: up to a full stop (or a comma once there are 3+ words), at most `max` words */
function clause(ws, max) { const out = []; for (const x of ws) { out.push(x); if (out.length >= max || ENDS.test(x.raw) || (out.length >= 3 && PAUSE.test(x.raw))) break; } return out; }
const untilStop = (ws, max) => { const out = []; for (const x of ws) { out.push(x); if (out.length >= max || ENDS.test(x.raw) || PAUSE.test(x.raw)) break; } return out; };
const fromStop = (ws, max) => { let a = 0; for (let i = 0; i < ws.length - 1; i++) if (ENDS.test(ws[i].raw) || PAUSE.test(ws[i].raw)) a = i + 1; return ws.slice(Math.max(a, ws.length - max)); };
function scriptSlots(d, f, words, p) {
  if (!d.script || srcOf(d, f) === 'custom' || !words || !words.length) return null;
  const w0 = spoken(f, words), ws = d.noTrim ? w0 : trimEdges(w0); return ws.length ? d.script(ws, p || {}) : { empty: true };
}
const isW = v => Array.isArray(v);
const txtOf = v => isW(v) ? v.map(x => x.w).join(' ') : String(v ?? '');
/* animation clock for a slot: spoken words start when they are said, your own text after a fixed delay */
const tAt = (o, v, delay = 0) => isW(v) ? (o.tr - (v.length ? v[0].t0 : 0)) * o.sp : (o.tc ?? o.t) - delay;
/* draw a slot: a string (your text) or a list of spoken words, each appearing as it is said */
function say(c, v, x, y, o, base, delay = 0) {
  const out = base.out ?? o.out;
  if (!isW(v)) return line(c, v, x, y, Object.assign({}, base, { t: (base.t ?? o.t) - delay, out }));
  if (!v.length) return null;
  let f = base.f, ls = base.ls || 0; const all = txtOf(v); let m = metrics(c, all, f, ls);
  const mw = base.maxW ? Math.min(base.maxW, FW * .94) : 0; if (mw && m.w > mw) { const k = mw / m.w; f = reSize(f, sizeOf(f) * k); ls *= k; m = metrics(c, all, f, ls); }
  c.save(); c.font = f; const gap = c.measureText(' ').width + ls; c.restore();
  const ws = v.map(x => metrics(c, x.w, f, ls).w), tot = ws.reduce((a, b) => a + b, 0) + gap * (v.length - 1), size = sizeOf(f);
  let cx = base.align === 'center' ? x - tot / 2 : base.align === 'right' ? x - tot : x; const x0 = cx, t0 = (o.tr - v[0].t0) * o.sp;
  if (base.glass && t0 > 0) glassRect(c, base.glass, x0 - size * .32, y - m.asc - size * .26, tot + size * .64, m.asc + m.desc + size * .52, size * .3, clamp(t0 / .3) * out);
  v.forEach((wd, i) => { line(c, wd.w, cx, y, Object.assign({}, base, { f, ls, align: 'left', maxW: 0, glass: null, t: (o.tr - wd.t0) * o.sp, out })); cx += ws[i] + gap; });
  return { x0, w: tot, asc: m.asc, desc: m.desc, size };
}
/* turn script slots back into plain text (inspector preview, timeline label, "My text" starting point) */
function scriptText(d, S) {
  if (!S || S.empty) return null; if (d.toText) return d.toText(S);
  const o = {}; for (const [k, v] of Object.entries(S)) if (d.params[k] && isW(v)) o[k] = txtOf(v); return o;
}
R.vxScriptSlots = (f, words) => { const d = R.FX[f.type]; if (!d) return null; const p = {}; for (const k in d.params) p[k] = (f.params && f.params[k] !== undefined) ? f.params[k] : d.params[k].def; return scriptSlots(d, f, words, p); };
R.vxScriptText = (f, words) => { const d = R.FX[f.type], S = R.vxScriptSlots(f, words); return S ? (S.empty ? { empty: true } : scriptText(d, S)) : null; };
R.vxSrc = f => { const d = R.FX[f.type]; return d && d.script ? srcOf(d, f) : 'custom'; };
/* where a title should sit when you drop it at time `at`: from the word you are saying to the end of the thought */
R.vxAutoSpan = (type, W, at, D) => {
  const d = R.FX[type]; if (!d || !d.script || !W || !W.length) return null;
  const [mn, mx] = d.say || [4, 10], sents = d.sents || 1; let i = W.findIndex(w => w.e > at + .02); if (i < 0) return null; if (ENDS.test(String(W[i].w)) && W[i + 1]) i++;
  let j = i, n = 1, ends = 0;
  for (;;) { const wj = String(W[j].w), nx = W[j + 1], isEnd = ENDS.test(wj) || !nx || nx.s - W[j].e > .7; if (isEnd) ends++; const soft = sents === 1 && PAUSE.test(wj) && n >= mn + 2;
    if (!nx || n >= mx || (n >= mn && ((isEnd && ends >= sents) || soft))) break; j++; n++; }
  const nxt = W[j + 1], hold = d.hold ?? .7, s = Math.max(0, W[i].s - .06);
  let e = W[j].e + hold; if (nxt) e = Math.max(W[j].e + .3, Math.min(e, nxt.s + .02)); e = Math.min(D, Math.max(e, s + 1.4));
  return { start: +s.toFixed(3), end: +e.toFixed(3) };
};

/* =====================================================================
   TITLES
   ===================================================================== */
preset('vx-serif-behind', {
  name: 'Gold Serif Behind', kind: 'Titles', dur: 4.6, anchor: [.5, .4], thumb: { at: 2.4, y: .4 }, say: [5, 11],
  desc: 'Two small lines and two giant words — a glowing italic serif and a heavy heat-gradient word — set behind you. Reads your strongest words from the script.',
  params: Object.assign({ look: LOOK(['glide', 'signature', 'swing', 'molten', 'counter', 'elastic']), speed: SPEED(), src: SRC(),
    l1: TXT('Most', 'Line 1'), l2: TXT('editors', 'Big word'), l3: TXT('never learn how to', 'Line 2'), l4: TXT('finish', 'Heavy word'), l5: TXT('the edit,', 'Tail') },
    STYLE('#ffffff', '#FFC062', { c3: P('color', '#FF7A2F', 'Heat', { group: 'Style' }) }, 'Gold'), VFX(true)),
  script(ws) {
    if (ws.length === 1) return { l1: [], l2: [big(ws[0])], l3: [], l4: [], l5: [] };
    const [a, b] = top(ws, 2); return { l1: fromStop(ws.slice(0, a), 4), l2: [big(ws[a])], l3: ws.slice(a + 1, b).slice(-6), l4: [big(ws[b])], l5: untilStop(ws.slice(b + 1), 4) };
  },
  draw(c, o) {
    const { p } = o, S = o.S, V = k => S ? S[k] : p[k], lk = p.look, I = ink(p), gl = glassOf(o);
    const gold = vgrad([[0, '#FFF3D2'], [.5, p.c2], [1, shade(p.c2, -.38)]]), heat = vgrad([[0, '#FFE6B8'], [.45, p.c3], [1, shade(p.c3, -.32)]]);
    say(c, V('l1'), -300, -335, o, { f: font(56, 'Inter', 700), fill: I, align: 'left', look: lk, glass: gl, maxW: 700 }, 0);
    say(c, V('l2'), 0, -150, o, { f: font(250, 'Instrument Serif', 400, 'italic'), fill: gold, align: 'center', look: lk, st: .06, ld: .62, glow: [hexA(p.c2, .55), 46], maxW: 980 }, .22);
    say(c, V('l3'), -300, 72, o, { f: font(56, 'Inter', 700), fill: I, align: 'left', look: lk, st: .018, glass: gl, maxW: 760 }, .85);
    say(c, V('l4'), 0, 272, o, { f: font(232, 'Inter', 900), fill: heat, align: 'center', look: lk, st: .06, ld: .62, ls: -7, glow: [hexA(p.c3, .6), 52], maxW: 980 }, 1.1);
    say(c, V('l5'), 330, 352, o, { f: font(52, 'Inter', 700), fill: I, align: 'right', look: lk, glass: gl, maxW: 700 }, 1.65);
  },
});

preset('vx-steps', {
  name: 'Step Sequence', kind: 'Titles', dur: 6.6, anchor: [.5, .56], thumb: { at: 1.3, y: .56 }, say: [6, 24], sents: 3, hold: .9,
  desc: 'Numbered steps with a progress track, a giant gradient numeral and a two-line item. With your script, each thing you say becomes the next step.',
  split: p => (p.look === 'depth' || p.behind) ? 'split' : 'front',
  params: Object.assign({ look: LOOK(['signature', 'overshoot', 'depth', 'swing', 'domino', 'glide']), speed: SPEED(), src: SRC(),
    each: P('range', 2.2, 'Each item', { min: .8, max: 6, step: .1, unit: 's', group: 'Sequence', onlyCustom: true }),
    i1: P('text', 'Plan your', 'Item 1', { group: 'Text' }), k1: P('text', 'first hook', 'Item 1 key', { group: 'Text' }),
    i2: P('text', 'Film it in', 'Item 2', { group: 'Text' }), k2: P('text', 'one take', 'Item 2 key', { group: 'Text' }),
    i3: P('text', 'Post it', 'Item 3', { group: 'Text' }), k3: P('text', 'every day', 'Item 3 key', { group: 'Text' }) },
    STYLE('#ffffff', '#D9FF3F', { c3: P('color', '#FFE14A', 'Number', { group: 'Style' }) }, 'Key'), VFX(false)),
  script(ws) {
    return { items: phrases(ws, 3).map(g => { const n = g.length, kn = n >= 3 ? Math.min(3, Math.ceil(n / 3)) : n === 2 ? 1 : 0; let it = g.slice(0, n - kn), key = g.slice(n - kn).map(big); if (it.length > 6) it = it.slice(0, 6); if (!it.length) { it = key; key = []; } return { it, key, t0: g[0].t0 }; }) };
  },
  toText(S) { const o = {}; S.items.forEach((x, i) => { if (i < 3) { o['i' + (i + 1)] = txtOf(x.it); o['k' + (i + 1)] = txtOf(x.key); } }); for (let i = S.items.length; i < 3; i++) { o['i' + (i + 1)] = ''; o['k' + (i + 1)] = ''; } return o; },
  draw(c, o) {
    const { p, sp } = o, S = o.S; let items, n, idx, lt, itemOut;
    if (S) {
      items = S.items.map(x => [x.it, x.key]); n = items.length; idx = 0; S.items.forEach((x, i) => { if (o.tr >= x.t0 - .05) idx = i; });
      const nx = idx < n - 1 ? S.items[idx + 1].t0 : null; lt = (o.tr - S.items[idx].t0) * sp; itemOut = nx == null ? o.out : clamp((nx - o.tr) * sp / .3);
    } else {
      items = [[p.i1, p.k1], [p.i2, p.k2], [p.i3, p.k3]].filter(x => (x[0] || '').trim() || (x[1] || '').trim()); n = items.length; if (!n) return;
      const each = Math.max(.5, +p.each || 2.2); idx = Math.min(n - 1, Math.floor(o.tr / each)); lt = (o.tr - idx * each) * sp; itemOut = idx === n - 1 ? o.out : clamp(((idx + 1) * each - o.tr) * sp / .3);
    }
    if (!n) return;
    const numPart = (p.look === 'depth' || p.behind) ? 'behind' : 'front', txtPart = p.behind ? 'behind' : 'front';
    const lk = p.look === 'depth' ? 'glide' : p.look, I = ink(p), gl = glassOf(o);
    if (parts(o, txtPart)) {
      const x0 = -60, gap = 112, y = -205, pr = 23, inA = clamp((S ? (o.tr - S.items[0].t0) * sp : o.t) / .35) * o.out;
      c.save(); c.globalAlpha = inA;
      for (let i = 0; i < n - 1; i++) { const lx = x0 + i * gap + pr + 6, lw = gap - pr * 2 - 12; c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(lx, y - 2, lw, 4); const grow = i === idx - 1 ? E.out3(lt / .5) : i < idx ? 1 : 0; c.fillStyle = p.c2; c.fillRect(lx, y - 2, lw * grow, 4); }
      for (let i = 0; i < n; i++) {
        const done = i <= idx, cx = x0 + i * gap, pop = i === idx ? E.outBack(clamp(lt / .4)) : 1;
        c.save(); c.translate(cx, y); c.scale(lerp(.6, 1, pop), lerp(.6, 1, pop)); c.beginPath(); c.arc(0, 0, pr, 0, 7);
        c.fillStyle = done ? p.c2 : 'rgba(18,18,18,.82)'; c.fill(); if (!done) { c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke(); }
        c.fillStyle = done ? '#111' : '#fff'; c.font = font(24, 'Inter', 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 0, 1); c.restore();
      }
      c.restore();
      const [it, key] = items[idx];
      say(c, it, -128, -22, o, { f: font(68, 'Inter', 700), fill: I, align: 'left', look: lk, st: .025, out: itemOut, glass: gl, maxW: 560, t: lt }, .15);
      say(c, key, -128, 62, o, { f: font(68, 'Inter', 800), fill: p.c2, align: 'left', look: lk, st: .03, out: itemOut, glow: [hexA(p.c2, .45), 22], maxW: 560, t: lt }, .3);
    }
    if (parts(o, numPart)) {
      const num = String(idx + 1), rise = E.out3(clamp(lt / .55)), q = clamp(lt / .6), Lk = (LOOKS[p.look] || LOOKS.glide)(q, 0);
      const f = font(560, 'Bebas Neue', 400);
      c.save(); c.globalAlpha = clamp((Lk.a ?? 1) * itemOut); c.translate(-250 + (Lk.dx || 0) * 120, 175 + (1 - itemOut) * 60); if (Lk.rot) c.rotate(Lk.rot * .4); const sc = (Lk.s ?? 1); c.scale(sc, sc * (Lk.sy ?? 1));
      if ((Lk.blur || 0) > .7) c.filter = `blur(${(Lk.blur * SC).toFixed(1)}px)`;
      c.beginPath(); c.rect(-300, -520 * rise, 600, 520 * rise + 140); c.clip();
      const m = metrics(c, num, f, 0), g = c.createLinearGradient(0, -m.asc, 0, m.desc + 10); g.addColorStop(0, p.c3); g.addColorStop(.55, p.c2); g.addColorStop(1, hexA(p.c2, 0));
      c.font = f; c.textAlign = 'center'; c.fillStyle = g; c.shadowColor = hexA(p.c2, .35); c.shadowBlur = 40 * SC; c.fillText(num, 0, 0); c.restore();
    }
  },
});

preset('vx-neon-script', {
  name: 'Brush Glow', kind: 'Titles', dur: 3.6, anchor: [.5, .42], thumb: { at: 2, y: .42 }, say: [2, 6],
  desc: 'A heavy word over a glowing brush-script word, like a neon sign switching on. The script word is the strongest word you say.',
  params: Object.assign({ look: LOOK(['glow', 'write', 'flicker']), speed: SPEED(), src: SRC(), l1: TXT('Pure', 'Top word'), l2: TXT('Energy.', 'Script word') }, STYLE('#ffffff', '#FF2D55', {}, 'Neon'), VFX(false)),
  script(ws) { const [a] = top(ws, 1); return { l1: fromStop(ws.slice(0, a), 2), l2: [big(ws[a])] }; },
  draw(c, o) {
    const { p } = o, S = o.S, V = k => S ? S[k] : p[k], I = ink(p);
    say(c, V('l1'), 0, -95, o, { f: font(150, 'Inter', 900), fill: I, align: 'center', look: 'glide', st: .05, maxW: 900, glass: glassOf(o) }, 0);
    const v2 = V('l2'), txt = txtOf(v2); if (!txt.trim()) return;
    const t = tAt(o, v2, 0) + (isW(v2) ? .35 : 0);
    const f = font(230, 'Kaushan Script', 400), m = metrics(c, txt, f, 0), w = Math.min(m.w, 980, FW * .94), sc = w / m.w;
    let a = o.out, reveal = 1, bloom = 1;
    if (p.look === 'write') { reveal = E.io3(clamp((t - .3) / 1)); a *= clamp((t - .3) / .15); }
    else if (p.look === 'flicker') { const r = rng(Math.floor(t * 24) + 3)(); a *= t < .35 ? 0 : t < 1.1 ? (r > .45 ? 1 : .15) : 1; }
    else { const q = clamp((t - .35) / .6); a *= E.out3(q); bloom = 1 + (1 - E.out3(q)) * 2; }
    if (a <= .01) return;
    c.save(); c.translate(0, 125); c.rotate(-.07); c.scale(sc, sc); c.globalAlpha = a;
    if (reveal < 1) { c.beginPath(); c.rect(-m.w / 2 - 40, -m.asc - 80, (m.w + 80) * reveal, m.asc + m.desc + 160); c.clip(); }
    c.font = f; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.shadowColor = p.c2; c.shadowBlur = 70 * SC * bloom; c.fillStyle = p.c2; c.fillText(txt, 0, 0);
    c.shadowBlur = 22 * SC; c.fillStyle = mix(p.c2, '#ffffff', .35); c.fillText(txt, 0, 0);
    c.restore();
  },
});

/* words in *stars* get the accent; "/" or a new line breaks the line */
function richLines(txt) { return String(txt || '').split(/\n|\s\/\s|\//).map(l => l.trim()).filter(Boolean).map(l => l.split(/\s+/).map(w => ({ w: w.replace(/\*/g, ''), acc: /^\*.*\*$/.test(w) || /^\*/.test(w) || /\*$/.test(w) }))); }
preset('vx-italic-whip', {
  name: 'Italic Accent Whip', kind: 'Titles', dur: 3.8, anchor: [.5, .37], thumb: { at: 2.2, y: .37 }, say: [4, 9],
  desc: 'Words whip in as you say them; your strongest word lands as a big italic accent with a swoosh underline.',
  params: Object.assign({ look: LOOK(['whip', 'glide', 'elastic']), speed: SPEED(), src: SRC(), text: P('text', 'and the *best* part / is free', 'Text', { group: 'Text', hint: 'Put *stars* around the accent word, / for a new line' }) }, STYLE('#ffffff', '#FF5AD9'), VFX(false)),
  script(ws) {
    const w8 = clause(ws, 9), n = w8.length, [a] = top(w8, 1), r2 = n >= 4 ? Math.min(3, Math.floor(n / 3) + 1) : 0;
    const all = w8.map((x, i) => ({ w: i === a ? strong(x.w) : x.w, acc: i === a, t0: x.t0 }));
    return { rows: r2 ? [all.slice(0, n - r2), all.slice(n - r2)] : [all] };
  },
  toText(S) { return { text: S.rows.map(r => r.map(x => x.acc ? `*${x.w}*` : x.w).join(' ')).join(' / ') }; },
  draw(c, o) {
    const { p } = o, S = o.S, I = ink(p), rows = S ? S.rows : richLines(p.text); let wi = 0;
    rows.forEach((row, ri) => {
      const bigR = ri === rows.length - 1 && rows.length > 1 ? 1.22 : 1, base = font(96 * bigR, 'Inter', 800), acc = font(176 * bigR, 'Instrument Serif', 400, 'italic');
      c.save(); c.font = base; const spc = c.measureText(' ').width; c.restore();
      const ws = row.map(w => metrics(c, w.w, w.acc ? acc : base, 0).w); const tot = ws.reduce((a, b) => a + b, 0) + spc * (row.length - 1), k = Math.min(1, Math.min(1000, FW * .94) / tot);
      let x = -tot / 2; const y = (ri - (rows.length - 1) / 2) * 175;
      c.save(); c.scale(k, k);
      row.forEach((w, j) => {
        const tt = S ? (o.tr - w.t0) * o.sp : o.t - wi * .13;
        const r = line(c, w.w, x, y + (w.acc ? 18 : 0), { f: w.acc ? acc : base, fill: w.acc ? p.c2 : I, align: 'left', t: tt, look: p.look, by: 'line', ld: .45, out: o.out, glow: w.acc ? [hexA(p.c2, .45), 30] : null, glass: w.acc ? null : glassOf(o) });
        if (w.acc && r) { const q = E.io3(clamp((tt - .35) / .45)) * o.out; if (q > 0) { c.save(); c.strokeStyle = p.c2; c.lineWidth = 9; c.lineCap = 'round'; c.globalAlpha = o.out; c.beginPath(); const x1 = x - 6, x2 = x + ws[j] + 6, yy = y + 46; c.moveTo(x1, yy); c.quadraticCurveTo((x1 + x2) / 2, yy + 26, x1 + (x2 - x1) * q, yy - 4 * q); c.stroke(); c.restore(); } }
        x += ws[j] + spc; wi++;
      });
      c.restore();
    });
  },
});

preset('vx-script-condensed', {
  name: 'Script + Condensed', kind: 'Titles', dur: 3.8, anchor: [.5, .33], thumb: { at: 2, y: .33 }, say: [3, 8],
  desc: 'Your strongest word as giant condensed type behind you, with a hand-script word and a small line over the top.',
  split: p => p.behind ? 'split' : 'front',
  params: Object.assign({ look: LOOK(['stamp', 'rise', 'split']), speed: SPEED(), src: SRC(), small: TXT('the comeback is always', 'Small line'), script: TXT('stay', 'Script word'), big: TXT('STRONG', 'Condensed word') }, STYLE('#ffffff', '#FFD23F'), VFX(true)),
  script(ws) { const [a] = top(ws, 1), prev = ws[a - 1], s1 = prev && bare(prev.w).length <= 6 ? 1 : 0; return { big: upw([big(ws[a])]), script: s1 ? [big(prev)] : [], small: fromStop(ws.slice(0, a - s1), 5) }; },
  draw(c, o) {
    const { p } = o, S = o.S, V = k => S ? S[k] : p[k], I = ink(p), lk = p.look === 'split' ? 'rise' : p.look, bigV = isW(V('big')) ? V('big') : String(V('big') || '').toUpperCase();
    if (parts(o, 'behind')) say(c, bigV, 0, 110, o, { f: font(330, 'Anton', 400), fill: I, align: 'center', look: lk, st: .045, ld: .5, ls: 4, order: p.look === 'split' ? 'center' : undefined, maxW: 1000 }, .1);
    if (parts(o, 'front')) {
      say(c, V('small'), 0, -236, o, { f: font(40, 'Inter', 600), fill: soft(p), align: 'center', look: 'glide', st: .015, ls: 1, glass: glassOf(o), maxW: 800 }, .45);
      c.save(); c.translate(-150, -86); c.rotate(-.13); say(c, V('script'), 0, 0, o, { f: font(190, 'Kaushan Script', 400), fill: p.c2, align: 'center', look: 'glide', st: .06, glow: ['rgba(0,0,0,.35)', 18], maxW: 600 }, .7); c.restore();
    }
  },
});

preset('vx-counter', {
  name: 'Counter + Geometric', kind: 'Titles', dur: 3.8, anchor: [.5, .31], thumb: { at: 2.4, y: .31 }, say: [3, 8],
  desc: 'A number counts up inside a ticking ring, with an outlined unit and a bold word underneath. Say a number (“10 minutes”) and it counts to it.',
  params: Object.assign({ look: LOOK(['count', 'slot', 'flip']), speed: SPEED(), src: SRC(), from: P('number', 0, 'From', { group: 'Text' }), to: P('number', 10, 'To', { group: 'Text' }), unit: TXT('MIN', 'Unit'), word: TXT('discipline', 'Word') }, STYLE('#ffffff', '#3BE3A0'), VFX(false)),
  script(ws) {
    const j = ws.findIndex(x => numOf(x.w) != null);
    if (j < 0) { const [a] = top(ws, 1); return { num: null, numT: 0, unit: [], word: [big(ws[a])] }; }
    let u = ws[j + 1] && !STOP.has(bare(ws[j + 1].w)) ? ws[j + 1] : null; if (u && /^percent/.test(bare(u.w))) u = Object.assign({}, u, { w: '%' });
    const rest = ws.filter((x, i) => i !== j && x !== u && numOf(x.w) == null), a = top(rest, 1)[0];
    return { num: numOf(ws[j].w), numT: ws[j].t0, unit: u ? [Object.assign({}, u, { w: strong(u.w).toUpperCase() })] : [], word: a != null ? [big(rest[a])] : [] };
  },
  toText(S) { const o = { unit: txtOf(S.unit), word: txtOf(S.word) }; if (S.num != null) { o.to = S.num; o.from = 0; } return o; },
  draw(c, o) {
    const { p } = o, S = o.S, I = ink(p), useN = S && S.num != null, t = useN ? (o.tr - S.numT) * o.sp : S && S.word.length ? (o.tr - S.word[0].t0) * o.sp : o.t;
    const q = E.out3(clamp((t - .15) / 1.25)), from = useN ? 0 : +p.from || 0, to = useN ? S.num : +p.to || 0, val = Math.round(lerp(from, to, q)), a0 = clamp(t / .3) * o.out;
    if (a0 <= .005 && t < 0) return;
    c.save(); c.globalAlpha = a0 * .9; c.translate(-40, -40); c.rotate(-Math.PI / 2 + t * .25);
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, on = i / 60 <= q; c.strokeStyle = on ? hexA(p.c2, .9) : 'rgba(255,255,255,.22)'; c.lineWidth = i % 5 ? 3 : 5; c.beginPath(); c.moveTo(Math.cos(a) * 262, Math.sin(a) * 262); c.lineTo(Math.cos(a) * (i % 5 ? 248 : 238), Math.sin(a) * (i % 5 ? 248 : 238)); c.stroke(); }
    c.strokeStyle = p.c2; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 286, 0, Math.PI * 2 * q); c.stroke();
    c.fillStyle = p.c2; c.beginPath(); c.arc(Math.cos(Math.PI * 2 * q) * 286, Math.sin(Math.PI * 2 * q) * 286, 13, 0, 7); c.fill(); c.restore();
    const txt = val.toLocaleString('en-US'), f = font(330, 'Anton', 400);
    c.save(); c.globalAlpha = a0; c.font = f; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.fillStyle = I;
    const nm = c.measureText(txt).width; if (nm > 520) { c.translate(40, 70); c.scale(520 / nm, 520 / nm); c.translate(-40, -70); }
    if (p.look === 'slot') {
      const fv = lerp(from, to, q), digits = String(Math.round(Math.max(Math.abs(to), Math.abs(from)))).length, dw = c.measureText('0').width, rh = 280; let x = 40;
      for (let d = 0; d < digits; d++) {
        const pos = Math.abs(fv) / Math.pow(10, d); if (d > 0 && pos < 1) break; const dig = Math.floor(pos) % 10, frac = q >= 1 ? 0 : E.io3(clamp((pos - Math.floor(pos) - .45) / .55));
        c.save(); c.beginPath(); c.rect(x - dw - 4, 70 - 252, dw + 8, 264); c.clip(); c.fillText(String(dig), x, 70 - frac * rh); if (frac > 0) c.fillText(String((dig + 1) % 10), x, 70 + (1 - frac) * rh); c.restore(); x -= dw;
      }
    } else { const flip = p.look === 'flip' ? 1 - .5 * Math.abs(Math.sin((lerp(from, to, q) % 1) * Math.PI)) : 1; c.translate(40, 70); c.scale(1, flip); c.fillText(txt, 0, 0); }
    c.restore();
    const unitV = S ? S.unit : String(p.unit || '').toUpperCase();
    say(c, unitV, 70, -110, o, { f: font(150, 'Anton', 400), fill: null, stroke: [I, 4], align: 'left', look: 'glide', st: .05, maxW: 380 }, .4);
    say(c, S ? S.word : p.word, -40, 250, o, { f: font(150, 'Inter', 900), fill: vgrad([[0, I], [1, isLight(I) ? '#bfc7c3' : '#3a3a3a']]), align: 'center', look: 'glide', st: .04, ls: -4, maxW: 960, glass: glassOf(o) }, .8);
  },
});

preset('vx-poster', {
  name: 'Editorial Poster', kind: 'Titles', dur: 3.8, anchor: [.5, .3], thumb: { at: 2.2, y: .3 }, say: [4, 8],
  desc: 'A magazine-poster stack: a spaced caps line, a huge red condensed headline behind you and a script tag in front.',
  split: p => p.behind ? 'split' : 'front',
  params: Object.assign({ look: LOOK(['stack', 'slice', 'shutter']), speed: SPEED(), src: SRC(), l1: TXT('ASK YOURSELF', 'Caps line'), l2: TXT('WHAT IS IT', 'Headline'), l3: TXT('all for?', 'Script tag') }, STYLE('#ffffff', '#FF3B30', {}, 'Headline'), VFX(true)),
  script(ws) { const [a] = top(ws, 1); return { l1: upw(fromStop(ws.slice(0, a), 3)), l2: upw([big(ws[a])]), l3: untilStop(ws.slice(a + 1), 3) }; },
  draw(c, o) {
    const { p } = o, S = o.S, V = k => S ? S[k] : p[k], I = ink(p);
    if (parts(o, 'front')) {
      const v1 = isW(V('l1')) ? V('l1') : String(V('l1') || '').toUpperCase();
      const r = say(c, v1, 0, -250, o, { f: font(34, 'Space Mono', 700), fill: I, align: 'center', look: 'type', st: .03, ld: .1, ls: 10, maxW: 760, glass: glassOf(o) }, 0);
      if (r) { const q = E.out3(clamp(tAt(o, v1, 0) / .6)) * o.out; c.save(); c.globalAlpha = o.out; c.fillStyle = I; c.fillRect(r.x0 - 30 - 140 * q, -262, 140 * q, 3); c.fillRect(r.x0 + r.w + 30, -262, 140 * q, 3); c.restore(); }
      c.save(); c.translate(150, 95); c.rotate(-.08); say(c, V('l3'), 0, 0, o, { f: font(150, 'Kaushan Script', 400), fill: I, align: 'center', look: 'glide', st: .05, glow: ['rgba(0,0,0,.4)', 20], maxW: 640 }, 1); c.restore();
    }
    if (parts(o, 'behind')) {
      const v2 = V('l2'), txt = txtOf(v2).toUpperCase(), f = font(270, 'Bebas Neue', 400), t = tAt(o, v2, 0) + (isW(v2) ? .25 : 0); if (!txt.trim()) return;
      if (p.look === 'stack') { say(c, isW(v2) ? v2 : txt, 0, -20, o, { f, fill: p.c2, align: 'center', look: 'rise', st: .04, ld: .45, maxW: 1000 }, .25); return; }
      const m = metrics(c, txt, f, 0), k = Math.min(1, Math.min(1000, FW * .94) / m.w), N = p.look === 'slice' ? 6 : 9;
      c.save(); c.scale(k, k);
      for (let i = 0; i < N; i++) {
        const q = E.out3(clamp((t - .25 - i * .05) / .5)); if (q <= 0) continue;
        c.save(); c.globalAlpha = o.out;
        if (p.look === 'slice') { const tp = -20 - m.asc + (m.asc + m.desc) * i / N, h = (m.asc + m.desc) / N + 1; c.beginPath(); c.rect(-m.w, tp, m.w * 2, h); c.clip(); c.translate((1 - q) * (i % 2 ? 420 : -420), 0); }
        else { const lft = -m.w / 2 + m.w * i / N, w = m.w / N + 1; c.beginPath(); c.rect(lft, -20 - m.asc - 10, w, (m.asc + m.desc + 20) * q); c.clip(); }
        whole(c, txt, 0, -20, f, p.c2); c.restore();
      }
      c.restore();
    }
  },
});

preset('vx-split-blocks', {
  name: 'Split Blocks + Line', kind: 'Titles', dur: 3.8, anchor: [.5, .64], thumb: { at: 2.2, y: .62 }, say: [5, 16], sents: 3,
  desc: 'What you say lands on three alternating blocks, joined by a thin line that draws itself down the frame.',
  params: Object.assign({ look: LOOK(['slide', 'wipe', 'pop']), speed: SPEED(), src: SRC(), l1: TXT('how will', 'Block 1'), l2: TXT('people see', 'Block 2'), l3: TXT('the value?', 'Block 3') }, STYLE('#ffffff', '#FFD23F', {}, 'Block 3'), VFX(false)),
  script(ws) { const g = phrases(ws, 3); return { blocks: g.map(x => ({ text: x.slice(0, 4).map(w => w.w).join(' '), t0: x[0].t0 })) }; },
  toText(S) { const o = { l1: '', l2: '', l3: '' }; S.blocks.forEach((b, i) => { if (i < 3) o['l' + (i + 1)] = b.text; }); return o; },
  draw(c, o) {
    const { t, p } = o, S = o.S, rows = S ? S.blocks.map(b => b.text) : [p.l1, p.l2, p.l3], xs = [-150, 40, -70], f = font(64, 'Inter', 800), dark = p.theme === 'dark', glass = p.theme === 'glass';
    const cols = [[dark ? '#111' : '#fff', dark ? '#fff' : '#111'], [dark ? '#fff' : '#111', dark ? '#111' : '#fff'], [p.c2, '#111']];
    const nodes = [];
    rows.forEach((txt, i) => {
      txt = String(txt || ''); if (!txt.trim()) return;
      const m = metrics(c, txt, f, 0), padX = 30, padY = 20, w = Math.min(900, m.w + padX * 2), h = m.asc + m.desc + padY * 2, y = -150 + i * 128, x = xs[i] - w / 2;
      const q = clamp((S ? (o.tr - S.blocks[i].t0) * o.sp : t - .2 - i * .28) / .5), e = E.out3(q); if (q <= 0) return; nodes.push([x, y + h / 2]);
      c.save(); c.globalAlpha = o.out;
      if (p.look === 'pop') { c.translate(x + w / 2, y + h / 2); const s = E.outBack(q); c.scale(s, s); c.translate(-(x + w / 2), -(y + h / 2)); }
      if (p.look === 'slide') { c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(-(1 - e) * w, 0); }
      const ww = p.look === 'wipe' ? w * e : w;
      if (glass) glassRect(c, o.env, x, y, ww, h, 12, 1); else { rr(c, x, y, ww, h, 10); c.fillStyle = cols[i][0]; c.fill(); }
      const ta = p.look === 'wipe' ? clamp((q - .55) / .3) : 1; c.globalAlpha = o.out * ta; c.font = f; c.textBaseline = 'alphabetic'; c.fillStyle = glass ? ink(p) : cols[i][1]; c.fillText(txt, x + padX, y + padY + m.asc, w - padX * 2);
      c.restore();
    });
    if (nodes.length) {
      const lx = Math.min(...nodes.map(n => n[0])) - 46, tp = nodes[0][1], bot = nodes[nodes.length - 1][1];
      const prog = S ? clamp((o.tr - S.blocks[0].t0) / Math.max(.6, S.blocks[S.blocks.length - 1].t0 - S.blocks[0].t0 + .6)) : clamp((t - .3) / 1.2), q = E.io3(prog) * o.out;
      c.save(); c.strokeStyle = ink(p); c.fillStyle = ink(p); c.lineWidth = 3; c.globalAlpha = o.out; c.beginPath(); c.moveTo(lx, tp); c.lineTo(lx, tp + (bot - tp) * q); c.stroke();
      nodes.forEach(([nx, ny]) => { if (ny <= tp + (bot - tp) * q + 1) { c.beginPath(); c.moveTo(lx, ny); c.lineTo(nx - 8, ny); c.stroke(); c.beginPath(); c.arc(lx, ny, 8, 0, 7); c.fill(); } });
      c.restore();
    }
  },
});

preset('vx-behind-outline', {
  name: 'Behind + Outline', kind: 'Titles', dur: 3.8, anchor: [.5, .36], thumb: { at: 2, y: .36 }, say: [2, 7],
  desc: 'Your two strongest words as giant solid type behind you, with an outlined copy in front — you stand inside the type.',
  split: p => p.behind ? 'split' : 'front',
  params: Object.assign({ look: LOOK(['rise', 'slam', 'track']), speed: SPEED(), src: SRC(), l1: TXT('POSTING', 'Line 1'), l2: TXT('DAILY.', 'Line 2') }, STYLE('#ffffff', '#ffffff', {}, 'Outline'), VFX(true)),
  script(ws) { const ids = top(ws, 2); return { l1: upw([big(ws[ids[0]])]), l2: ids[1] != null ? upw([big(ws[ids[1]])]) : [] }; },
  draw(c, o) {
    const { p } = o, S = o.S, I = ink(p), rows = (S ? [S.l1, S.l2] : [p.l1, p.l2].map(s => String(s || '').toUpperCase())).filter(v => txtOf(v).trim());
    const lk = p.look === 'slam' ? 'stamp' : p.look === 'track' ? 'fade' : 'rise', trk = p.look === 'track' ? lerp(-26, 6, E.out3(clamp(tAt(o, rows[0] || '', 0) / 1))) : 4;
    rows.forEach((v, i) => {
      const y = (i - (rows.length - 1) / 2) * 270 + 110, base = { f: font(310, 'Anton', 400), align: 'center', look: lk, st: .04, ld: .5, ls: trk, maxW: 1010 };
      if (parts(o, 'behind')) say(c, v, 0, y, o, Object.assign({ fill: I }, base), i * .18);
      if (parts(o, 'front')) say(c, v, 0, y, o, Object.assign({ fill: null, stroke: [p.behind ? p.c2 : shade(I, -.1), 4.5], alpha: p.behind ? 1 : .0001 }, base), i * .18);
    });
  },
});

preset('vx-extended', {
  name: 'Extended Echo', kind: 'Titles', dur: 3.8, anchor: [.5, .31], thumb: { at: 2, y: .31 }, say: [3, 7],
  desc: 'Your strongest word wide-tracked over a soft italic echo, with the rest of the line underneath.',
  split: p => p.behind ? 'split' : 'front',
  params: Object.assign({ look: LOOK(['focus', 'expand', 'echo']), speed: SPEED(), src: SRC(), word: TXT('CLARITY', 'Wide word'), echo: TXT('Clarity', 'Echo word'), small: TXT('comes from action', 'Small line') }, STYLE('#ffffff', '#B9A7FF', {}, 'Echo'), VFX(true)),
  script(ws) { const [a] = top(ws, 1), after = untilStop(ws.slice(a + 1), 4), before = fromStop(ws.slice(0, a), 4); return { word: upw([big(ws[a])]), echo: [capw(big(ws[a]))], small: after.length ? after : before }; },
  draw(c, o) {
    const { p } = o, S = o.S, V = k => S ? S[k] : p[k], I = ink(p);
    if (parts(o, 'behind')) {
      const ev = V('echo'), t = tAt(o, ev, 0) + (isW(ev) ? .1 : 0), q = E.out3(clamp((t - .1) / .9)), n = p.look === 'echo' ? 3 : 1;
      if (q > 0) for (let i = n - 1; i >= 0; i--) { c.save(); c.globalAlpha = o.out * q * (i ? .18 : .42); c.filter = `blur(${((p.look === 'focus' ? (1 - q) * 30 : 0) + 3 + i * 4) * SC}px)`; whole(c, txtOf(ev), (1 - q) * 160 + i * 70, 70 + i * 6, font(320, 'Instrument Serif', 400, 'italic'), p.c2, 'center', 0, 1060); c.restore(); }
    }
    if (parts(o, 'front')) {
      const wv = V('word'), t = tAt(o, wv, 0), q = E.out3(clamp(t / .9)), ls = p.look === 'expand' ? lerp(-6, 22, q) : p.look === 'focus' ? lerp(60, 22, q) : 22;
      if (t > 0) { c.save(); c.globalAlpha = o.out * clamp(t / .4); if (p.look === 'focus' && q < 1) c.filter = `blur(${((1 - q) * 22 * SC).toFixed(1)}px)`; whole(c, txtOf(wv).toUpperCase(), 0, 20, font(118, 'Unbounded', 800), I, 'center', ls, 1000); c.restore(); }
      say(c, V('small'), 0, 120, o, { f: font(42, 'Inter', 600), fill: soft(p), align: 'center', look: 'glide', st: .02, ls: 2, glass: glassOf(o), maxW: 800 }, .7);
    }
  },
});

preset('vx-keyword', {
  name: 'Caption Key Word', kind: 'Titles', dur: 3.4, anchor: [.5, .63], thumb: { at: 2, y: .62 }, say: [4, 10],
  desc: 'What you say as a caption line, with your strongest word huge and highlighted — perfect over the lower third.',
  params: Object.assign({ look: LOOK(['pop', 'sweep', 'type']), speed: SPEED(), src: SRC(), small: TXT('when you speak to your', 'Lead line'), key: TXT('Audience', 'Key word'), tail: TXT('they trust you', 'Tail') }, STYLE('#ffffff', '#FFE34D', {}, 'Key word'), VFX(false)),
  script(ws) { const [a] = top(ws, 1); return { small: fromStop(ws.slice(0, a), 5), key: [capw(big(ws[a]))], tail: untilStop(ws.slice(a + 1), 4) }; },
  draw(c, o) {
    const { p } = o, S = o.S, V = k => S ? S[k] : p[k], I = ink(p), gl = glassOf(o), typ = p.look === 'type';
    say(c, V('small'), 0, -150, o, { f: font(54, 'Inter', 700), fill: I, align: 'center', look: typ ? 'type' : 'glide', st: .02, ld: typ ? .05 : .4, glass: gl, maxW: 900 }, 0);
    const kv = V('key'), kt = txtOf(kv), kf = font(210, 'Inter', 900), m = metrics(c, kt, kf, -6), k = Math.min(1, Math.min(980, FW * .94) / (m.w || 1)), kd = p.look === 'sweep' ? .7 : .4;
    if (p.look === 'sweep') { const q = E.io3(clamp((tAt(o, kv, 0) + (isW(kv) ? .7 : 0) - .45) / .45)); if (q > 0) { c.save(); c.globalAlpha = o.out; c.fillStyle = hexA(p.c2, .9); rr(c, -m.w * k / 2 - 26, 40 - 150 * k, (m.w * k + 52) * q, 190 * k, 14); c.fill(); c.restore(); } }
    say(c, isW(kv) ? kv.map(x => Object.assign({}, x, { t0: x.t0 - (p.look === 'sweep' ? 0 : 0) })) : kv, 0, 60, o, { f: kf, fill: p.look === 'sweep' ? '#111' : p.c2, align: 'center', look: p.look === 'pop' ? 'elastic' : typ ? 'type' : 'glide', st: typ ? .07 : .035, ld: typ ? .05 : .55, ls: -6, glow: p.look === 'sweep' ? null : [hexA(p.c2, .45), 34], maxW: 980 }, kd);
    say(c, V('tail'), 380, 150, o, { f: font(50, 'Inter', 700), fill: soft(p), align: 'right', look: 'glide', st: .02, glass: gl, maxW: 760 }, 1.1);
  },
});

preset('vx-orbit-pills', {
  name: 'Orbit Pills', kind: 'Titles', dur: 5, anchor: [.5, .34], thumb: { at: 1.6, y: .34, person: true }, say: [6, 16],
  desc: 'The key words you say become label pills that orbit around you — passing behind your head and back in front.',
  split: p => p.behind ? 'split' : 'front',
  params: Object.assign({ look: LOOK(['pop', 'fade', 'scatter']), speed: SPEED(), src: SRC(), items: P('text', 'Strategy, Design, Content, Growth, Ads', 'Pills', { group: 'Text', hint: 'Comma-separated' }),
    pstyle: P('select', 'solid', 'Pill style', { options: ['solid', 'glass', 'outline'], labels: ['Solid', 'Glass', 'Outline'], group: 'Orbit' }),
    radius: P('range', 1, 'Orbit size', { min: .4, max: 1.8, step: .01, pct: true, group: 'Orbit' }), tilt: P('range', .3, 'Tilt', { min: 0, max: .7, step: .01, group: 'Orbit' }),
    spin: P('range', .16, 'Orbit speed', { min: 0, max: .8, step: .01, unit: ' turns/s', group: 'Orbit' }) }, STYLE('#111111', '#3BE3A0', {}, 'Dot'), VFX(true, true, 'Pass behind person')),
  script(ws) { const seen = new Set(), items = []; for (const x of ws) { const b = bare(x.w); if (wscore(x) < 3 || seen.has(b)) continue; seen.add(b); items.push({ w: capw(big(x)).w, t0: x.t0 }); if (items.length >= 6) break; } if (!items.length) { const [a] = top(ws, 1); items.push({ w: capw(big(ws[a])).w, t0: ws[a].t0 }); } return { items }; },
  toText(S) { return { items: S.items.map(x => x.w).join(', ') }; },
  draw(c, o) {
    const { t, p } = o, S = o.S, items = S ? S.items : String(p.items || '').split(',').map(s => s.trim()).filter(Boolean).map((w, i) => ({ w, t0: null, i }));
    if (!items.length) return;
    const n = items.length, R0 = 380 * p.radius, f = font(40, 'Inter', 700), list = [];
    items.forEach((it, i) => { const a = i / n * Math.PI * 2 + t * Math.PI * 2 * p.spin, z = Math.sin(a); list.push({ txt: it.w, t0: it.t0, i, x: Math.cos(a) * R0, y: z * R0 * p.tilt + 40 + (i % 2 ? -18 : 18), z }); });
    list.sort((a, b) => a.z - b.z);
    for (const it of list) {
      if (o.part === 'behind' && it.z >= 0) continue; if (o.part === 'front' && it.z < 0) continue;
      const q = clamp(((it.t0 != null ? (o.tr - it.t0) * o.sp : t - .1 - it.i * .12)) / .45), sc0 = .74 + .3 * (it.z + 1) / 2;
      let s = sc0, a = (.62 + .38 * (it.z + 1) / 2) * o.out, dx = 0, dy = 0;
      if (p.look === 'pop') s *= Math.max(0, E.outBack(q)); else if (p.look === 'fade') a *= E.out3(q); else { const r = rng(it.i + 5); dx = (r() - .5) * 900 * (1 - E.out3(q)); dy = (r() - .5) * 900 * (1 - E.out3(q)); a *= clamp(q * 2); }
      if (a <= .01 || s <= .01) continue;
      const m = metrics(c, it.txt, f, 0), w = m.w + 72, h = 74;
      c.save(); c.translate(it.x + dx, it.y + dy); c.scale(s, s); c.globalAlpha = a;
      if (p.pstyle === 'glass') glassRect(c, o.env, -w / 2, -h / 2, w, h, h / 2, 1);
      else { rr(c, -w / 2, -h / 2, w, h, h / 2); if (p.pstyle === 'outline') { c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); } else { c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 24 * SC; c.shadowOffsetY = 8 * SC; c.fillStyle = '#fff'; c.fill(); c.shadowColor = 'transparent'; } }
      c.fillStyle = p.c2; c.beginPath(); c.arc(-w / 2 + 30, 0, 8, 0, 7); c.fill();
      c.font = f; c.textBaseline = 'middle'; c.fillStyle = p.pstyle === 'solid' ? p.c1 : '#fff'; c.fillText(it.txt, -w / 2 + 48, 2); c.restore();
    }
  },
});

preset('vx-word-cloud', {
  name: 'Word Cloud Title', kind: 'Titles', dur: 4, anchor: [.5, .38], thumb: { at: 2.4, y: .38 }, say: [4, 12],
  desc: 'Your two strongest words in three typefaces lock together while the other words you say drift around them.',
  params: Object.assign({ look: LOOK(['pop', 'drift', 'scatter']), speed: SPEED(), src: SRC(), w1: TXT('limit', 'Word 1'), w2: TXT('your', 'Script word'), w3: TXT('mindset', 'Word 3'), cloud: P('text', 'focus, habits, energy, growth, calm, drive', 'Small words', { group: 'Text', hint: 'Comma-separated' }) }, STYLE('#ffffff', '#FF5AD9', {}, 'Script'), VFX(false)),
  script(ws) {
    const ids = top(ws, 2), a = ids[0], b = ids[1] ?? ids[0]; let mid = null; for (let i = a + 1; i < b; i++) if (bare(ws[i].w).length <= 5) mid = ws[i];
    const cloud = ws.filter((x, i) => i !== a && i !== b && x !== mid && wscore(x) >= 3).slice(0, 6);
    return { w1: [big(ws[a])], w2: mid ? [big(mid)] : [], w3: b !== a ? [big(ws[b])] : [], cloud };
  },
  toText(S) { return { w1: txtOf(S.w1), w2: txtOf(S.w2), w3: txtOf(S.w3), cloud: S.cloud.map(x => strong(x.w)).join(', ') }; },
  draw(c, o) {
    const { t, p } = o, S = o.S, I = ink(p), cloud = S ? S.cloud.map(x => ({ w: strong(x.w), t0: x.t0 })) : String(p.cloud || '').split(',').map(s => s.trim()).filter(Boolean).map(w => ({ w, t0: null }));
    cloud.forEach((cw, i) => { const r = rng(i * 7 + 2), a = r() * Math.PI * 2, rad = 330 + r() * 120, q = clamp(((cw.t0 != null ? (o.tr - cw.t0) * o.sp : t - .9 - i * .07)) / .6); if (q <= 0) return; c.save(); c.globalAlpha = .5 * E.out3(q) * o.out; c.filter = `blur(${(1 - q) * 6 * SC}px)`; whole(c, cw.w, Math.cos(a) * rad * 1.15 + Math.sin(t * .6 + i) * 10, Math.sin(a) * rad * .8 + 20, font(34, 'Inter', 600), I, 'center'); c.restore(); });
    const V = k => S ? S[k] : p[k];
    const Wd = [[V('w1'), font(190, 'Inter', 900), I, -60, -30, 0], [V('w2'), font(112, 'Kaushan Script', 400), p.c2, 250, -150, -.12], [V('w3'), font(240, 'Instrument Serif', 400, 'italic'), I, 10, 160, 0]];
    Wd.forEach(([v, f, fill, x, y, rot], i) => {
      const txt = txtOf(v); if (!txt.trim()) return;
      const q = clamp((isW(v) ? tAt(o, v, 0) : t - .1 - i * .3) / .55); if (q <= 0) return; const r = rng(i + 11);
      let s = 1, dx = 0, dy = 0, a = o.out, ro = rot, blur = 0;
      if (p.look === 'pop') { s = Math.max(0, E.outBack(q)); ro += (1 - E.out3(q)) * (i % 2 ? .5 : -.5); a *= clamp(q * 3); }
      else if (p.look === 'drift') { dy = (1 - E.out3(q)) * 200; blur = (1 - q) * 18; a *= q; }
      else { const an = r() * Math.PI * 2; dx = Math.cos(an) * 900 * (1 - E.out3(q)); dy = Math.sin(an) * 900 * (1 - E.out3(q)); ro += (1 - q) * 1.4; a *= clamp(q * 2); }
      c.save(); c.translate(x + dx, y + dy); c.rotate(ro); c.scale(s, s); c.globalAlpha = clamp(a); if (blur > .7) c.filter = `blur(${blur * SC}px)`; if (i === 1) { c.shadowColor = hexA(p.c2, .5); c.shadowBlur = 24 * SC; }
      whole(c, txt, 0, 0, f, fill, 'center', i === 0 ? -5 : 0, 900); c.restore();
    });
  },
});

preset('vx-gradient-word', {
  name: 'Gradient Word', kind: 'Titles', dur: 3.8, anchor: [.5, .31], thumb: { at: 2.2, y: .31 }, say: [2, 6],
  desc: 'Your strongest word as giant condensed type filled with a moving three-colour gradient, behind you.',
  split: p => p.behind ? 'split' : 'front',
  params: Object.assign({ look: LOOK(['sweep', 'rise', 'glitch']), speed: SPEED(), src: SRC(), top: TXT('LATE', 'Top line'), word: TXT('NIGHT', 'Gradient word'), small: TXT('shift energy', 'Small line') }, STYLE('#ffffff', '#7B61FF', { c3: P('color', '#FF5AD9', 'Gradient end', { group: 'Style' }) }, 'Gradient start'), VFX(true)),
  script(ws) { const [a] = top(ws, 1); return { top: upw(fromStop(ws.slice(0, a), 1)), word: upw([big(ws[a])]), small: untilStop(ws.slice(a + 1), 3) }; },
  draw(c, o) {
    const { p } = o, S = o.S, V = k => S ? S[k] : p[k], I = ink(p);
    if (parts(o, 'front')) {
      const tv = isW(V('top')) ? V('top') : String(V('top') || '').toUpperCase();
      say(c, tv, 0, -235, o, { f: font(40, 'Space Mono', 700), fill: I, align: 'center', look: 'type', st: .06, ld: .05, ls: 18, glass: glassOf(o), maxW: 700 }, 0);
      say(c, V('small'), 0, 175, o, { f: font(46, 'Inter', 600), fill: soft(p), align: 'center', look: 'glide', st: .02, maxW: 800 }, .9);
    }
    if (parts(o, 'behind')) {
      const wv = V('word'), txt = txtOf(wv).toUpperCase(), f = font(360, 'Anton', 400), sh = (o.t * .35) % 1, t = tAt(o, wv, 0) + (isW(wv) ? .2 : 0); if (!txt.trim()) return;
      const fill = (cx, x0, m) => { const g = cx.createLinearGradient(x0 - m.w * sh, 0, x0 + m.w * (2 - sh), 0); [[0, p.c2], [.25, p.c3], [.5, shade(p.c2, .55)], [.75, p.c2], [1, p.c3]].forEach(([o2, col]) => g.addColorStop(o2, col)); return g; };
      if (p.look === 'sweep') { const q = E.io3(clamp((t - .2) / .8)); if (q <= 0) return; const m = metrics(c, txt, f, 2), k = Math.min(1, Math.min(1000, FW * .94) / m.w); c.save(); c.globalAlpha = o.out; c.scale(k, k); c.beginPath(); c.rect(-m.w / 2 - 20, -400, (m.w + 40) * q, 600); c.clip(); whole(c, txt, 0, 95, f, fill, 'center', 2); c.restore(); }
      else if (p.look === 'glitch') { const q = clamp((t - .15) / .7); if (q <= 0) return; const j = q < 1 ? (rng(Math.floor(o.t * 30))() - .5) * 40 * (1 - q) : 0; c.save(); c.globalAlpha = o.out * clamp(q * 3); if (q < 1) { c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .6; whole(c, txt, -j, 95, f, '#ff2d55', 'center', 2, 1000); whole(c, txt, j, 95, f, '#2de1ff', 'center', 2, 1000); c.globalCompositeOperation = 'source-over'; c.globalAlpha = o.out * q; } whole(c, txt, 0, 95, f, fill, 'center', 2, 1000); c.restore(); }
      else say(c, isW(wv) ? wv : txt, 0, 95, o, { f, fill, align: 'center', look: 'rise', st: .05, ls: 2, maxW: 1000 }, .15);
    }
  },
});

preset('vx-logo-end', {
  name: 'Logo Ending', kind: 'Titles', dur: 2.6, anchor: [.5, .5], mask: false, noDepth: true, thumb: { at: 1.8, y: .5 },
  desc: 'End card: the shot frosts and dims, your logo (or a plus mark) appears with your handle.',
  params: Object.assign({ look: LOOK(['reveal', 'glass', 'slide']), speed: SPEED(), handle: TXT('yourstudio.com', 'Handle'), tag: TXT('Follow for more', 'Tag line'), logo: P('asset', '', 'Logo', { group: 'Text' }),
    dim: P('range', .55, 'Dim', { min: 0, max: .95, step: .01, pct: true, group: 'Style' }) }, STYLE('#ffffff', '#3BE3A0', {}, 'Mark'), { ox: P('range', 0, 'X', { min: -.5, max: .5, step: .005, pct: true, group: 'VFX' }), oy: P('range', 0, 'Y', { min: -.5, max: .5, step: .005, pct: true, group: 'VFX' }), scale: P('range', 1, 'Scale', { min: .3, max: 2, step: .01, pct: true, group: 'VFX' }) }),
  draw(c, o) {
    const { t, p, F, env } = o, q = E.out3(clamp(t / .7)) * o.out, I = ink(p);
    c.save();
    if (p.look === 'reveal') { c.beginPath(); c.arc(F.cx, F.cy, Math.hypot(F.w, F.h) * .6 * q, 0, 7); c.clip(); }
    else c.globalAlpha = q;
    { const [W, H] = WH(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(blurredFrame(env), 0, 0, W, H); c.fillStyle = `rgba(0,0,0,${p.dim})`; c.fillRect(0, 0, W, H); c.restore(); }
    c.restore();
    const a = clamp((t - .35) / .4) * o.out, rise = p.look === 'slide' ? (1 - E.out3(clamp((t - .3) / .6))) * 140 : 0; if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.translate(0, rise);
    const img = p.logo ? env.asset(p.logo, t) : null;
    if (img) { const sw = img.videoWidth || img.width, sh = img.videoHeight || img.height, k = Math.min(260 / sw, 260 / sh); c.drawImage(img, -sw * k / 2, -120 - sh * k / 2, sw * k, sh * k); }
    else { const s = E.outBack(clamp((t - .35) / .5)); c.save(); c.translate(0, -120); c.scale(s, s); c.strokeStyle = p.c2; c.lineWidth = 10; c.beginPath(); c.arc(0, 0, 92, 0, 7); c.stroke(); c.lineCap = 'round'; c.beginPath(); c.moveTo(-40, 0); c.lineTo(40, 0); c.moveTo(0, -40); c.lineTo(0, 40); c.stroke(); c.restore(); }
    c.restore();
    line(c, p.handle, 0, 70 + rise, { f: font(66, 'Inter', 800), fill: I, align: 'center', t: t - .55, look: 'glide', st: .02, out: o.out, maxW: 940 });
    line(c, p.tag, 0, 140 + rise, { f: font(38, 'Inter', 600), fill: soft(p), align: 'center', t: t - .8, look: 'glide', st: .015, out: o.out, ls: 1, maxW: 800 });
  },
});

/* =====================================================================
   CAROUSELS — media cards that move around (and behind) you
   ===================================================================== */
const PAL = ['#FF4A2E', '#2E8BFF', '#3BE3A0', '#F4F4F2', '#FFD23F', '#8B5CFF', '#FF6BB5', '#25D0E0', '#FF9A3D', '#1E1E22', '#B8F34A', '#5B6CFF'];
function cardSize(p) { const s = (+p.csize || 1) * 300; return p.aspect === 'portrait' ? [s * .8, s * 1.066] : p.aspect === 'square' ? [s * .9, s * .9] : [s, s * .75]; }
function mediaIds(p, n) { const ids = String(p.media || '').split(',').map(s => s.trim()).filter(Boolean); return Array.from({ length: n }, (_, i) => ids.length ? ids[i % ids.length] : null); }
function appear(mode, q) {
  if (q >= 1) return { s: 1, a: 1, sx: 1, blur: 0 };
  if (mode === 'fade') return { s: 1, a: E.out3(q), sx: 1, blur: 0 };
  if (mode === 'flip') return { s: 1, a: clamp(q * 3), sx: Math.max(.02, E.outBack(q)), blur: 0 };
  if (mode === 'blur') return { s: lerp(.85, 1, E.out3(q)), a: E.out3(q), sx: 1, blur: (1 - q) * 20 };
  return { s: Math.max(0, E.outBack(q)), a: clamp(q * 4), sx: 1, blur: 0 };
}
/* cards without images show the strongest words you say in this part (or the whole video), in spoken order */
const CW = {}; let cwN = 0;
function cardWords(o) {
  const f = o.f, W = o.env.words; if (!W || !W.length) return null; const key = (f ? f.id + ':' + f.start + ':' + f.end : '') + ':' + (R.wordsKey ? R.wordsKey(W) : W.length) + ':' + (W[0] && W[0].s);
  if (CW[key] !== undefined) return CW[key]; if (++cwN > 200) { for (const k in CW) delete CW[k]; cwN = 0; }
  const pool = f ? W.filter(w => w.s >= f.start - .1 && w.s < f.end) : []; const src = pool.length >= 3 ? pool : W, seen = new Set(), out = [];
  for (const w of src) { const x = { w: strong(w.w), raw: String(w.w) }, b = bare(x.w); if (!b || seen.has(b) || wscore(x) < 3) continue; seen.add(b); out.push(x.w); if (out.length >= 12) break; }
  return (CW[key] = out.length ? out : null);
}
function cardLabel(c, o, w, h, i, col) {
  const list = o.p.empty === 'colour' ? null : cardWords(o); const pad = Math.min(w, h) * .1, txt = list ? list[i % list.length] : null, ink2 = isLight(col) ? '#141414' : '#ffffff';
  c.save(); c.fillStyle = hexA(ink2, .55); c.font = font(Math.max(12, Math.min(w, h) * .085), 'Space Mono', 700); c.textBaseline = 'top'; c.fillText(String(i + 1).padStart(2, '0'), -w / 2 + pad, -h / 2 + pad * .8);
  if (txt) { const t2 = txt.length > 3 ? txt.charAt(0).toUpperCase() + txt.slice(1) : txt.toUpperCase(); let fs = h * .3; c.font = font(fs, 'Inter', 900); const mw = c.measureText(t2).width; if (mw > w - pad * 2) { fs *= (w - pad * 2) / mw; c.font = font(fs, 'Inter', 900); }
    c.fillStyle = ink2; c.textBaseline = 'alphabetic'; c.letterSpacing = (-fs * .03).toFixed(1) + 'px'; c.fillText(t2, -w / 2 + pad, h / 2 - pad); }
  c.restore();
}
function card(c, o, x, y, w, h, i, ids, opt = {}) {
  const ap = opt.ap || { s: 1, a: 1, sx: 1, blur: 0 }, a = (opt.a ?? 1) * ap.a * o.out; if (a <= .01 || ap.s <= .01) return;
  const p = o.p, r = Math.min(+p.radius || 0, w / 2, h / 2), img = ids[i % ids.length] ? o.env.asset(ids[i % ids.length], o.t) : null;
  c.save(); c.translate(x, y); if (opt.rot) c.rotate(opt.rot); c.scale(ap.s * ap.sx * (opt.sx ?? 1), ap.s * (opt.sy ?? 1)); c.globalAlpha = clamp(a);
  if (ap.blur > .7) c.filter = `blur(${(ap.blur * SC).toFixed(1)}px)`;
  c.shadowColor = 'rgba(0,0,0,.32)'; c.shadowBlur = 34 * SC; c.shadowOffsetY = 14 * SC;
  rr(c, -w / 2, -h / 2, w, h, r); c.fillStyle = PAL[i % PAL.length]; c.fill(); c.shadowColor = 'transparent';
  if (img) { const sw = img.videoWidth || img.width, sh = img.videoHeight || img.height; if (sw) { c.save(); rr(c, -w / 2, -h / 2, w, h, r); c.clip(); const cr = coverRect(sw, sh, w, h); c.drawImage(img, -w / 2 + cr.x, -h / 2 + cr.y, cr.w, cr.h); c.restore(); } }
  else cardLabel(c, o, w, h, i, PAL[i % PAL.length]);
  if (opt.shade) { rr(c, -w / 2, -h / 2, w, h, r); c.fillStyle = `rgba(0,0,0,${opt.shade})`; c.fill(); }
  c.restore();
}
const CAROUSEL_VFX = (follow, behind = true) => VFX(behind, follow, 'Pass behind person');

preset('vx-media-orbit', {
  name: 'Media Orbit', kind: 'Carousels', dur: 6, anchor: [.5, .55], thumb: { at: 2.6, y: .55, person: true },
  desc: 'Your images start as a full-screen cover, then orbit around you — passing behind and in front — and burst away.',
  split: p => p.behind ? 'split' : 'front',
  params: Object.assign({}, CARDS(6), {
    start: P('select', 'cover', 'Start', { options: ['cover', 'stack', 'pop'], labels: ['Full cover (first card)', 'Stack in the middle', 'Pop in place'], group: 'Orbit' }),
    ending: P('select', 'burst', 'Ending', { options: ['burst', 'collapse', 'hold'], labels: ['Burst (chaotic collapse)', 'Collapse to centre', 'Hold'], group: 'Orbit' }),
    turns: P('range', .75, 'Orbit turns', { min: 0, max: 3, step: .05, group: 'Orbit' }), stagger: P('range', .16, 'Card stagger', { min: 0, max: .6, step: .01, unit: 's', group: 'Orbit' }),
    spread: P('range', 1, 'Burst spread', { min: .2, max: 2, step: .01, pct: true, group: 'Orbit' }), orbit: P('range', 1, 'Orbit size', { min: .4, max: 1.8, step: .01, pct: true, group: 'Orbit' }), speed: SPEED() }, CAROUSEL_VFX(true)),
  draw(c, o) {
    const { t, p, F } = o, n = clamp(Math.round(+p.cards || 6), 2, 12), ids = mediaIds(p, n), [cw, ch] = cardSize(p), R0 = 400 * p.orbit;
    const st = .95, en = p.ending === 'hold' ? 0 : .85, mid = Math.max(.1, o.d * o.sp - st - en), list = [];
    for (let i = 0; i < n; i++) {
      const u = clamp((t - st) / mid), th = i / n * Math.PI * 2 + u * Math.PI * 2 * p.turns + Math.PI / 2;
      let x = Math.cos(th) * R0, z = Math.sin(th), y = (i % 3 - 1) * 70 + z * 38, s = .78 + .34 * (z + 1) / 2, w = cw, h = ch, rot = (i % 2 ? .05 : -.05), a = 1, ap = appear(p.appear, clamp((t - i * p.stagger) / .5));
      if (t < st) {
        if (p.start === 'cover' && i === 0) { const e = E.io3(clamp(t / st)); x = lerp(F.cx, x, e); y = lerp(F.cy, y, e); w = lerp(F.w, cw, e); h = lerp(F.h, ch, e); s = lerp(1, s, e); rot *= e; ap = { s: 1, a: 1, sx: 1, blur: 0 }; z = lerp(-1.2, z, e); }
        else if (p.start === 'stack') { const e = E.io3(clamp((t - .35) / (st - .35))); x = lerp(0, x, e); y = lerp(-i * 10, y, e); }
        else if (p.start === 'cover') ap = appear(p.appear, clamp((t - .45 - i * p.stagger) / .45));
      }
      if (en && o.rem < en) {
        const e = 1 - o.rem / en, r = rng(i * 13 + 1);
        if (p.ending === 'burst') { const an = r() * Math.PI * 2; x += Math.cos(an) * 1100 * p.spread * E.in3(e) + Math.cos(an) * 80 * E.out3(e); y += Math.sin(an) * 1100 * p.spread * E.in3(e); rot += (r() - .5) * 3 * e; s *= 1 + .5 * e; }
        else { x = lerp(x, 0, E.in3(e)); y = lerp(y, 0, E.in3(e)); s *= 1 - E.in3(e); }
      }
      list.push({ i, x, y, z, s, w, h, rot, a, ap });
    }
    list.sort((a, b) => a.z - b.z);
    for (const k of list) { if (o.part === 'behind' && k.z >= 0) continue; if (o.part === 'front' && k.z < 0) continue; card(c, o, k.x, k.y, k.w * k.s, k.h * k.s, k.i, ids, { rot: k.rot, ap: k.ap, shade: k.z < 0 ? -k.z * .22 : 0 }); }
  },
});

preset('vx-carousel', {
  name: 'Carousel', kind: 'Carousels', dur: 5, anchor: [.5, .5], thumb: { at: 2.3, y: .5 },
  desc: 'A cover-flow row of cards sliding sideways behind you, one step at a time.',
  params: Object.assign({}, CARDS(6, 'portrait', 1.45), { hold: P('range', .9, 'Step every', { min: .3, max: 3, step: .05, unit: 's', group: 'Motion' }), gap: P('range', 1.08, 'Spacing', { min: .7, max: 1.8, step: .01, group: 'Motion' }), speed: SPEED() }, CAROUSEL_VFX(false)),
  draw(c, o) {
    const { t, p } = o, n = clamp(Math.round(+p.cards || 6), 2, 12), ids = mediaIds(p, n), [cw, ch] = cardSize(p), hold = Math.max(.2, +p.hold), raw = Math.max(0, t - .5) / hold, step = Math.floor(raw) + E.io3(clamp((raw % 1) / .55)), list = [];
    for (let j = -3; j <= 3; j++) { const d = j - (step % 1), i = ((Math.floor(step) + j) % n + n) % n, ad = Math.abs(d); list.push({ d, ad, i }); }
    list.sort((a, b) => b.ad - a.ad);
    for (const k of list) { const ap = appear(p.appear, clamp((t - (k.d + 3) * .08) / .5)); card(c, o, k.d * cw * p.gap * .82, 0, cw * (1 - Math.min(k.ad, 3) * .14), ch * (1 - Math.min(k.ad, 3) * .14), k.i, ids, { sx: 1 - Math.min(k.ad, 2) * .12, shade: Math.min(k.ad, 3) * .16, ap, a: clamp(3.4 - k.ad) }); }
  },
});

preset('vx-image-trail', {
  name: 'Image Trail', kind: 'Carousels', dur: 4.5, anchor: [.5, .5], thumb: { at: 2.4, y: .5 },
  desc: 'Cards drop one after another along a curving path, like a cursor leaving an image trail.',
  params: Object.assign({}, CARDS(8, 'square'), { gap2: P('range', .16, 'Drop every', { min: .05, max: .6, step: .01, unit: 's', group: 'Motion' }), life: P('range', 1.6, 'Card life', { min: .4, max: 5, step: .1, unit: 's', group: 'Motion' }), speed: SPEED() }, CAROUSEL_VFX(false, false)),
  draw(c, o) {
    const { t, p } = o, n = clamp(Math.round(+p.cards || 8), 2, 12), [cw, ch] = cardSize(p), gap = Math.max(.04, +p.gap2), total = Math.floor(t / gap) + 1, ids = mediaIds(p, Math.max(n, total));
    for (let j = Math.max(0, total - 40); j < total; j++) {
      const age = t - j * gap; if (age < 0) continue; const life = +p.life, fade = age > life ? 1 - clamp((age - life) / .4) : 1; if (fade <= 0) continue;
      const s = (j * .085) % 2, u = s < 1 ? s : 2 - s, x = lerp(-380, 380, u), y = Math.sin(u * Math.PI * 2.2 + j * .02) * 260 - u * 120 + 60;
      card(c, o, x, y, cw * .72, ch * .72, j % n, ids, { rot: (j % 2 ? 1 : -1) * .09, ap: appear(p.appear, clamp(age / .35)), a: fade });
    }
  },
});

preset('vx-tumble', {
  name: 'Tumble', kind: 'Carousels', dur: 4.5, anchor: [.5, .55], thumb: { at: 2.4, y: .55 },
  desc: 'Cards fall from the top, tumble and pile up behind you, then the pile drops away.',
  params: Object.assign({}, CARDS(6), { speed: SPEED() }, CAROUSEL_VFX(false)),
  draw(c, o) {
    const { t, p, F } = o, n = clamp(Math.round(+p.cards || 6), 2, 12), ids = mediaIds(p, n), [cw, ch] = cardSize(p), end = o.rem < .7 ? E.in3(1 - o.rem / .7) : 0;
    for (let i = 0; i < n; i++) {
      const r = rng(i * 5 + 3), t0 = i * .22, q = clamp((t - t0) / .75); if (q <= 0) continue;
      const fx = (r() - .5) * 360, fy = 260 - i * 26, rot = (r() - .5) * .9, y0 = F.y0 - ch;
      const fall = q < .7 ? E.in3(q / .7) : 1, bounce = q >= .7 ? Math.sin((q - .7) / .3 * Math.PI) * 40 * (1 - (q - .7) / .3) : 0;
      const y = lerp(y0, fy, fall) - bounce + end * (F.y1 - fy + ch) * (1 + i * .1), x = fx + (1 - fall) * (r() - .5) * 300;
      card(c, o, x, y, cw, ch, i, ids, { rot: rot + (1 - fall) * (r() - .5) * 3 + end * (r() - .5) * 2 });
    }
  },
});

preset('vx-toss', {
  name: 'Toss', kind: 'Carousels', dur: 4.5, anchor: [.5, .5], thumb: { at: 2.6, y: .5, person: true },
  desc: 'Cards are tossed in from the bottom corners, spin through the air and land scattered around you.',
  split: p => p.behind ? 'split' : 'front',
  params: Object.assign({}, CARDS(6), { scatter: P('range', 1, 'Scatter', { min: .3, max: 1.8, step: .01, pct: true, group: 'Motion' }), speed: SPEED() }, CAROUSEL_VFX(false)),
  draw(c, o) {
    const { t, p, F } = o, n = clamp(Math.round(+p.cards || 6), 2, 12), ids = mediaIds(p, n), [cw, ch] = cardSize(p);
    for (let i = 0; i < n; i++) {
      const back = i % 2 === 0; if (o.part === 'behind' && !back) continue; if (o.part === 'front' && back) continue;
      const r = rng(i * 9 + 4), q = clamp((t - i * .18) / .8); if (q <= 0) continue;
      const side = i % 2 ? 1 : -1, sx = side * (F.w / 2 + cw), sy = F.y1 + ch, an = (i / n) * Math.PI * 2 + r() * .6, ex = Math.cos(an) * 360 * p.scatter, ey = Math.sin(an) * 420 * p.scatter;
      const e = E.out3(q), x = lerp(sx, ex, e), y = lerp(sy, ey, e) - Math.sin(e * Math.PI) * 300, rot = (1 - e) * side * 6 + (r() - .5) * .5;
      card(c, o, x, y, cw * .9, ch * .9, i, ids, { rot, shade: back && p.behind ? .12 : 0 });
    }
  },
});

preset('vx-grid-3d', {
  name: '3D Grid', kind: 'Carousels', dur: 5, anchor: [.5, .5], thumb: { at: 2.6, y: .5 },
  desc: 'A wall of cards tilted back in perspective, rippling in from the centre and scrolling up behind you.',
  params: Object.assign({}, CARDS(12, 'portrait'), { tilt: P('range', .9, 'Tilt', { min: 0, max: 1.3, step: .01, group: 'Motion' }), scroll: P('range', 1, 'Scroll speed', { min: 0, max: 3, step: .05, group: 'Motion' }), speed: SPEED() }, CAROUSEL_VFX(false)),
  draw(c, o) {
    const { t, p } = o, n = clamp(Math.round(+p.cards || 12), 2, 12), ids = mediaIds(p, n), [cw0, ch0] = cardSize(p), cw = cw0 * .62, ch = ch0 * .62, cols = 5, rows = 7, gx = cw * 1.12, gy = ch * 1.12, tilt = +p.tilt, f = 1300, off = (t * 60 * p.scroll) % gy, list = [];
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const X = (k - (cols - 1) / 2) * gx, Y = (r - (rows - 1) / 2) * gy + off, Yp = Y * Math.cos(tilt), Z = -Y * Math.sin(tilt), pp = f / (f + Z + 260);
      const dist = Math.hypot(k - (cols - 1) / 2, r - (rows - 1) / 2), ap = appear(p.appear, clamp((t - dist * .12) / .5));
      list.push({ x: X * pp, y: Yp * pp - 40, s: pp * 1.15, z: Z, i: (r * cols + k) % n, ap, sy: Math.cos(tilt) * .85 + .15 });
    }
    list.sort((a, b) => b.z - a.z);
    for (const q of list) card(c, o, q.x, q.y, cw * q.s, ch * q.s, q.i, ids, { sy: q.sy, ap: q.ap, shade: clamp(q.z / 1400) * .5 });
  },
});

preset('vx-card-fan', {
  name: 'Card Fan', kind: 'Carousels', dur: 4.5, anchor: [.5, .55], thumb: { at: 2.2, y: .5, person: true },
  desc: 'Cards fan out from behind you like a hand of cards, then fold back.',
  params: Object.assign({}, CARDS(5, 'portrait', 1.2), { spreadA: P('range', 1, 'Fan width', { min: .3, max: 1.8, step: .01, pct: true, group: 'Motion' }), speed: SPEED() }, CAROUSEL_VFX(true)),
  draw(c, o) {
    const { t, p } = o, n = clamp(Math.round(+p.cards || 5), 2, 12), ids = mediaIds(p, n), [cw, ch] = cardSize(p), open = E.outBack(clamp((t - .2) / .9)) * (o.rem < .6 ? E.io3(o.rem / .6) : 1);
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : i / (n - 1) - .5, ang = u * 1.5 * p.spreadA * open, piv = 520;
      c.save(); c.translate(0, piv - 240 * open); c.rotate(ang); card(c, o, 0, -piv, cw, ch, i, ids, { ap: appear(p.appear, clamp((t - i * .06) / .4)) }); c.restore();
    }
  },
});

preset('vx-stack', {
  name: 'Stacking Cards', kind: 'Carousels', dur: 4.5, anchor: [.5, .58], thumb: { at: 2.6, y: .56 },
  desc: 'Cards slam down onto a pile one after another, each slightly turned.',
  params: Object.assign({}, CARDS(6, 'landscape', 1.15), { every: P('range', .35, 'Drop every', { min: .1, max: 1.2, step: .01, unit: 's', group: 'Motion' }), speed: SPEED() }, CAROUSEL_VFX(false, false)),
  draw(c, o) {
    const { t, p } = o, n = clamp(Math.round(+p.cards || 6), 2, 12), ids = mediaIds(p, n), [cw, ch] = cardSize(p), shown = Math.min(n, Math.floor(t / p.every) + 1), end = o.rem < .6 ? E.in3(1 - o.rem / .6) : 0;
    for (let i = 0; i < shown; i++) {
      const r = rng(i * 3 + 9), q = clamp((t - i * p.every) / .32), sc = lerp(1.7, 1, E.out3(q)), depth = shown - 1 - i;
      card(c, o, (r() - .5) * 40, depth * 16 - end * 900 * (1 + i * .05), cw, ch, i, ids, { rot: (r() - .5) * .3, ap: { s: sc, a: clamp(q * 3), sx: 1, blur: (1 - q) * 10 }, shade: Math.min(depth, 4) * .06 });
    }
  },
});

/* =====================================================================
   VFX — camera and person treatments
   ===================================================================== */
function vfx(id, o) { o.cat = 'Preset'; o.kind = 'VFX'; o.mask = true; o.noDepth = true; def(id, o); R.VFX_LIB.VFX.push(id); }
const ramp = (k, a = .35) => Math.min(clamp(k.t / a), clamp((k.d - k.t) / a));
vfx('vx-camera-lock', {
  name: 'Camera Lock', dur: 0, thumb: { person: true },
  desc: 'Locks the frame onto you: steadies handheld shake, keeps you centred, or follows you smoothly.',
  params: { lock: P('select', 'steady', 'Lock to', { options: ['steady', 'centre', 'follow'], labels: ['Steady', 'Centre', 'Smooth follow'], group: 'Camera' }),
    strength: P('range', 50, 'Strength', { min: 0, max: 100, step: 1, group: 'Camera' }), zoom: P('range', 1.03, 'Zoom', { min: 1, max: 1.6, step: .01, unit: '×', group: 'Camera' }) },
  camera(cam, p, k, env) {
    const [W, H] = WH(), h = env.head, st = env.cache.vxlock = env.cache.vxlock || {}, str = clamp(p.strength / 100) * ramp(k, .4);
    if (!st.ok || Math.abs(env.time - st.t) > .25 || env.time < st.t) { st.ax = h.x; st.ay = h.y; st.ok = 1; }
    const a = p.lock === 'follow' ? .14 : .035; st.ax = lerp(st.ax, h.x, a); st.ay = lerp(st.ay, h.y, a); st.t = env.time;
    let tx = st.ax, ty = st.ay; if (p.lock === 'centre') { tx = W / 2; ty = H * .34; }
    const dx = (tx - h.x) * str, dy = (ty - h.y) * str, need = 1 + 2.1 * Math.max(Math.abs(dx) / W, Math.abs(dy) / H);
    cam.dx += dx; cam.dy += dy; cam.s *= Math.max(lerp(1, +p.zoom, ramp(k, .4)), need);
  },
});
vfx('vx-bg-blur', {
  name: 'Background Blur', dur: 0, thumb: { person: true },
  desc: 'Blurs and dims the room behind you so you pop — like a wide-open lens.',
  params: { amount: P('range', .6, 'Blur', { min: 0, max: 1, step: .01, pct: true, group: 'Background' }), dim: P('range', .15, 'Darken', { min: 0, max: .8, step: .01, pct: true, group: 'Background' }) },
  pre(env, p, k) { const r = ramp(k, .3); env.bgBlur = Math.max(env.bgBlur, p.amount * 26 * U() * r); if (p.dim > 0) env.bgFilter = (env.bgFilter + ` brightness(${(1 - p.dim * r).toFixed(3)})`).trim(); env.needPerson = true; },
});
vfx('vx-zoom', {
  name: 'Smart Zoom', dur: 2.5, thumb: { person: true },
  desc: 'Pushes in on your face, punches in on a beat, or pulls out — centred on you.',
  params: { mode: P('select', 'push', 'Zoom', { options: ['push', 'punch', 'pull'], labels: ['Push in', 'Punch in', 'Pull out'], group: 'Camera' }), amount: P('range', 1.25, 'Amount', { min: 1.02, max: 2, step: .01, unit: '×', group: 'Camera' }) },
  camera(cam, p, k) {
    const a = +p.amount; let s = 1;
    if (p.mode === 'punch') s = lerp(1, a, E.out3(clamp(k.t / .18)) * clamp((k.d - k.t) / .15));
    else if (p.mode === 'pull') s = lerp(a, 1, E.io3(k.u));
    else s = lerp(1, a, E.io3(k.u)) * (k.d - k.t < .2 ? 1 : 1);
    cam.s *= s;
  },
});

R.VX = { preset, line, say, whole, metrics, glassRect, blurredFrame, LOOK, SPEED, TXT, STYLE, VFX, SRC, CARDS, mediaIds, card, appear, cardSize, top, phrases, big, upw, capw, strong, bare, wscore, numOf, isW, txtOf, tAt, untilStop, fromStop, clause, ink, soft, mix, shade, isLight, vgrad, hgrad, parts, LOOKS, ENDS, PAUSE, STOP, srcOf, spoken, LOOK_NAMES, PAL, sc: () => SC, fw: () => FW };
})(typeof window !== 'undefined' ? window : globalThis);
