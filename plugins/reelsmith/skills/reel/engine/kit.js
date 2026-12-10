/* Reelsmith Kit — shared text styles, stickers, fonts and animations for the Reels editor and the Stories editor.
   All drawing is plain Canvas2D. Coordinates: el.x / el.y are 0..1 of the frame, sizes are in px at a 1080 base. */
(function (G) {
'use strict';
const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function bezier(x1, y1, x2, y2) {
  const N = 256, xs = new Float32Array(N + 1), ys = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; xs[i] = 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t; ys[i] = 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t; }
  return t => { t = clamp(t); if (t <= 0) return 0; if (t >= 1) return 1; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] < t) lo = m; else hi = m; } const f = (t - xs[lo]) / ((xs[hi] - xs[lo]) || 1); return ys[lo] + (ys[hi] - ys[lo]) * f; };
}
const E = {
  out3: bezier(.23, 1, .32, 1), in3: t => Math.pow(clamp(t), 3), inOut: bezier(.77, 0, .175, 1),
  back: t => { t = clamp(t); const c = 1.3, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  bounce: t => { t = clamp(t); const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; },
};

/* ---------- fonts (all bundled, all OFL — see vendor/subtle/fonts/OFL-*.txt) ---------- */
const FA = 'vendor/fonts/', FB = 'vendor/subtle/fonts/';
const FONTS = {
  Inter: { label: 'Inter', fam: 'Inter', wt: 800, files: [[FB + 'Inter-Regular.woff2', '400'], [FB + 'Inter-Medium.woff2', '500'], [FB + 'Inter-SemiBold.woff2', '600'], [FA + 'inter-latin-700-normal.woff2', '700'], [FA + 'inter-latin-800-normal.woff2', '800'], [FA + 'inter-latin-900-normal.woff2', '900']] },
  Poppins: { label: 'Poppins', fam: 'Poppins', wt: 800, files: [[FB + 'Poppins-Medium.woff2', '500'], [FB + 'Poppins-SemiBold.woff2', '600'], [FB + 'Poppins-Bold.woff2', '700'], [FB + 'Poppins-ExtraBold.woff2', '800'], [FB + 'Poppins-Black.woff2', '900'], [FB + 'Poppins-SemiBoldItalic.woff2', '600', 'italic']] },
  Montserrat: { label: 'Montserrat', fam: 'Montserrat', wt: 900, files: [[FB + 'Montserrat-Medium.woff2', '500'], [FB + 'Montserrat-Bold.woff2', '700'], [FB + 'Montserrat-ExtraBold.woff2', '800'], [FB + 'Montserrat-Black.woff2', '900']] },
  Archivo: { label: 'Archivo Black', fam: 'Archivo Black', wt: 400, files: [[FB + 'ArchivoBlack-Regular.woff2', '400']] },
  Bebas: { label: 'Bebas Neue', fam: 'Bebas Neue', wt: 400, files: [[FB + 'BebasNeue-Regular.woff2', '400']] },
  Anton: { label: 'Anton (condensed)', fam: 'Anton', wt: 400, files: [[FA + 'anton-latin-400-normal.woff2', '400']] },
  Abril: { label: 'Abril Fatface', fam: 'Abril Fatface', wt: 400, files: [[FB + 'AbrilFatface-Regular.woff2', '400']] },
  Playfair: { label: 'Playfair Black', fam: 'Playfair Display', wt: 900, files: [[FA + 'playfair-display-latin-900-normal.woff2', '900'], [FB + 'PlayfairDisplay-BlackItalic.woff2', '900', 'italic'], [FA + 'playfair-display-latin-400-italic.woff2', '400', 'italic'], [FB + 'PlayfairDisplay-MediumItalic.woff2', '500', 'italic']] },
  PlayfairI: { label: 'Playfair italic', fam: 'Playfair Display', wt: 500, sty: 'italic' },
  Serif: { label: 'Instrument Serif', fam: 'Instrument Serif', wt: 400, files: [[FA + 'instrument-serif-latin-400-normal.woff2', '400'], [FA + 'instrument-serif-latin-400-italic.woff2', '400', 'italic']] },
  SerifI: { label: 'Instrument Serif italic', fam: 'Instrument Serif', wt: 400, sty: 'italic' },
  Baskerville: { label: 'Libre Baskerville', fam: 'Libre Baskerville', wt: 700, files: [[FB + 'LibreBaskerville-wght.woff2', '400 700']] },
  Corben: { label: 'Corben (rounded)', fam: 'Corben', wt: 700, files: [[FB + 'Corben-Bold.woff2', '700']] },
  Courier: { label: 'Courier Prime', fam: 'Courier Prime', wt: 700, files: [[FB + 'CourierPrime-Regular.woff2', '400'], [FB + 'CourierPrime-Bold.woff2', '700']] },
  Mono: { label: 'Space Mono', fam: 'Space Mono', wt: 700, files: [[FA + 'space-mono-latin-700-normal.woff2', '700']] },
  Hand: { label: 'Caveat (handwritten)', fam: 'Caveat', wt: 700, files: [[FA + 'caveat-latin-700-normal.woff2', '700'], [FB + 'Caveat-SemiBold.woff2', '600']] },
  Gloria: { label: 'Gloria (marker)', fam: 'Gloria Hallelujah', wt: 400, files: [[FB + 'GloriaHallelujah-Regular.woff2', '400']] },
  Reenie: { label: 'Reenie (scribble)', fam: 'Reenie Beanie', wt: 400, files: [[FB + 'ReenieBeanie-Regular.woff2', '400']] },
  Pinyon: { label: 'Pinyon Script', fam: 'Pinyon Script', wt: 400, files: [[FB + 'PinyonScript-Regular.woff2', '400']] },
};
let fontsP = null;
function loadFonts(base = '') {
  if (fontsP) return fontsP; if (typeof FontFace === 'undefined') return (fontsP = Promise.resolve());
  const jobs = [];
  for (const f of Object.values(FONTS)) for (const [file, weight, style] of f.files || []) {
    try { const ff = new FontFace(f.fam, `url(${base}${file})`, { weight, style: style || 'normal' }); jobs.push(ff.load().then(x => (G.document ? document.fonts : self.fonts).add(x)).catch(() => {})); } catch (e) {}
  }
  return (fontsP = Promise.all(jobs));
}
const fontOf = (key, wt) => { const f = FONTS[key] || FONTS.Inter; return { fam: f.fam, wt: wt || f.wt, sty: f.sty || '' }; };
const fstr = (F, size) => `${F.sty ? F.sty + ' ' : ''}${F.wt} ${Math.max(1, Math.round(size))}px "${F.fam}"`;

/* ---------- helpers ---------- */
function rr(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const ns = c => { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; };
function hexA(hex, a) { const m = /^#?([\da-f]{6})/i.exec(hex || ''); if (!m) return hex; const n = parseInt(m[1], 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
function lum(hex) { const m = /^#?([\da-f]{6})/i.exec(hex || ''); if (!m) return 1; const n = parseInt(m[1], 16); return ((n >> 16 & 255) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; }
const ink = bg => lum(bg) > .6 ? '#111111' : '#ffffff';
function wrap(c, text, maxW) { const out = []; for (const para of String(text ?? '').split('\n')) { let line = ''; for (const w of para.split(' ')) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } out.push(line); } return out; }
function F(c, wt, size, fam = 'Inter', sty = '') { c.font = `${sty ? sty + ' ' : ''}${wt} ${Math.round(size)}px "${fam}"`; }
function avatar(c, x, y, r, label, col = '#5BD6F5', fg = '#111') { c.save(); c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); c.fillStyle = fg; F(c, 800, r * .9); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(label || '?').replace('@', '')[0]?.toUpperCase() || '?', x, y + r * .05); c.restore(); }
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hash = s => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const skin = el => el.skin === 'dark' ? { bg: '#16161a', fg: '#ffffff', sub: '#9a9aa3', line: '#2a2a30', soft: '#232329' } : el.skin === 'glass' ? { bg: 'rgba(255,255,255,.18)', fg: '#ffffff', sub: 'rgba(255,255,255,.75)', line: 'rgba(255,255,255,.3)', soft: 'rgba(255,255,255,.16)' } : { bg: '#ffffff', fg: '#111111', sub: '#8e8e93', line: '#e6e6ea', soft: '#f1f1f4' };
const igGrad = (c, x0, x1) => { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#FEDA75'); g.addColorStop(.3, '#FA7E1E'); g.addColorStop(.6, '#D62976'); g.addColorStop(1, '#4F5BD5'); return g; };

/* ---------- animation ---------- */
const ANIMS = [['none', 'None'], ['fade', 'Fade'], ['pop', 'Pop'], ['slide-up', 'Slide up'], ['slide-down', 'Slide down'], ['slide-left', 'Slide in from right'], ['slide-right', 'Slide in from left'], ['zoom-in', 'Zoom in'], ['zoom-out', 'Zoom out'], ['drop', 'Drop & bounce'], ['blur-in', 'Blur in'], ['spin-in', 'Spin in'], ['flip', 'Flip'], ['typewriter', 'Typewriter (text)'], ['word-pop', 'Word by word (text)'], ['word-rise', 'Words rise (text)']];
const OUTS = [['none', 'None'], ['fade', 'Fade'], ['slide-down', 'Slide down'], ['slide-up', 'Slide up'], ['zoom-out', 'Shrink'], ['blur-out', 'Blur out']];
const IDLES = [['none', 'None'], ['float', 'Float'], ['pulse', 'Pulse'], ['wiggle', 'Wiggle'], ['breathe', 'Breathe'], ['shake', 'Shake'], ['swing', 'Swing'], ['spin', 'Spin']];
function anim(el, t, d) {
  const r = { a: 1, sx: 1, sy: 1, dx: 0, dy: 0, rot: 0, blur: 0, q: 1 };
  if (t == null || !isFinite(t)) return r;
  const id = el.inDur || .5, q = clamp(t / id); r.q = q; const a2 = clamp(q * 2.5);
  switch (el.anim) {
    case 'fade': r.a = E.out3(q); r.blur = (1 - E.out3(q)) * 3; break;
    case 'pop': { const s = .82 + .18 * E.back(q); r.sx = r.sy = s; r.a = clamp(q * 3); r.blur = (1 - E.out3(q)) * 5; break; }
    case 'slide-up': r.dy = (1 - E.out3(q)) * .12; r.a = a2; r.blur = (1 - E.out3(q)) * 8; break;
    case 'slide-down': r.dy = -(1 - E.out3(q)) * .12; r.a = a2; r.blur = (1 - E.out3(q)) * 8; break;
    case 'slide-left': r.dx = (1 - E.out3(q)) * .4; r.a = a2; r.blur = (1 - E.out3(q)) * 10; break;
    case 'slide-right': r.dx = -(1 - E.out3(q)) * .4; r.a = a2; r.blur = (1 - E.out3(q)) * 10; break;
    case 'zoom-in': { const s = .8 + .2 * E.out3(q); r.sx = r.sy = s; r.a = a2; r.blur = (1 - E.out3(q)) * 6; break; }
    case 'zoom-out': { const s = 1.25 - .25 * E.out3(q); r.sx = r.sy = s; r.a = E.out3(q); r.blur = (1 - E.out3(q)) * 10; break; }
    case 'drop': r.dy = -(1 - E.bounce(q)) * .3; r.a = clamp(q * 5); break;
    case 'blur-in': r.blur = (1 - E.out3(q)) * 28; r.a = E.out3(q); break;
    case 'spin-in': { r.rot = -(1 - E.out3(q)) * 28; const s = .75 + .25 * E.out3(q); r.sx = r.sy = s; r.a = a2; r.blur = (1 - E.out3(q)) * 6; break; }
    case 'flip': r.sx = Math.max(.001, Math.abs(Math.cos((1 - E.out3(q)) * PI / 2))); r.a = a2; break;
  }
  if (d != null && isFinite(d) && el.out && el.out !== 'none') {
    const qo = E.out3(clamp((d - t) / (el.outDur || .28)));
    switch (el.out) {
      case 'fade': r.a *= qo; r.blur += (1 - qo) * 3; break;
      case 'slide-down': r.dy += (1 - qo) * .08; r.a *= qo; r.blur += (1 - qo) * 6; break;
      case 'slide-up': r.dy -= (1 - qo) * .08; r.a *= qo; r.blur += (1 - qo) * 6; break;
      case 'zoom-out': r.sx *= .9 + .1 * qo; r.sy *= .9 + .1 * qo; r.a *= qo; r.blur += (1 - qo) * 4; break;
      case 'blur-out': r.blur += (1 - qo) * 28; r.a *= qo; break;
    }
  }
  const ph = t * (el.idleSpeed || 1);
  switch (el.idle) {
    case 'float': r.dy += Math.sin(ph * 2.2) * .009; break;
    case 'pulse': { const s = 1 + Math.sin(ph * 5) * .045; r.sx *= s; r.sy *= s; break; }
    case 'wiggle': r.rot += Math.sin(ph * 7) * 4; break;
    case 'breathe': { const s = 1 + Math.sin(ph * 1.8) * .03; r.sx *= s; r.sy *= s; break; }
    case 'shake': r.dx += Math.sin(ph * 47) * .004; r.dy += Math.cos(ph * 39) * .003; break;
    case 'swing': r.rot += Math.sin(ph * 2.4) * 8; break;
    case 'spin': r.rot += ph * 90; break;
  }
  return r;
}
const base = o => o.base || Math.min(o.W, o.H);
function aabb(cx, cy, x, y, w, h, deg) {
  const a = (deg || 0) * PI / 180, c = Math.cos(a), s = Math.sin(a), pts = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([px, py]) => [cx + px * c - py * s, cy + px * s + py * c]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const X = Math.min(...xs), Y = Math.min(...ys); return { x: X, y: Y, w: Math.max(...xs) - X, h: Math.max(...ys) - Y };
}

/* ---------- text ---------- */
const TEXT_DEFAULTS = { text: 'Your text', font: 'Inter', weight: 0, size: 64, color: '#ffffff', accent: '', fill: 'solid', color2: '#FF1D67', gradAngle: 90, align: 'center', w: .84, lineH: 0, track: 0, case: 'none',
  bg: 'none', bgColor: '#111111', bgOpacity: 1, radius: -1, stroke: 0, strokeColor: '#111111', shadow: .45, shadowColor: '#000000', glow: 0, glowColor: '', opacity: 1, rot: 0, anim: 'none', out: 'none', idle: 'none' };
const BGS = [['none', 'None'], ['tag', 'Tag per line'], ['card', 'Card'], ['pill', 'Pill'], ['marker', 'Highlighter'], ['underline', 'Underline'], ['bar', 'Full-width bar'], ['outline', 'Outline box'], ['frost', 'Frosted glass']];
const FILLS = [['solid', 'Solid'], ['gradient', 'Gradient'], ['outline', 'Outline only']];
const CASES = [['none', 'As typed'], ['upper', 'UPPERCASE'], ['lower', 'lowercase'], ['title', 'Title Case']];
function tokens(text) { const out = []; let acc = false; for (const part of String(text ?? '').split('*')) { part.split(/(\n| )/).forEach(t => { if (t === '') return; out.push({ t, acc }); }); acc = !acc; } return out; }
function caseOf(s, k) { return k === 'upper' ? s.toUpperCase() : k === 'lower' ? s.toLowerCase() : k === 'title' ? s.replace(/\b\w/g, m => m.toUpperCase()) : s; }
function autoLH(fam) { return fam === 'Anton' || fam === 'Bebas Neue' ? 1.04 : fam === 'Instrument Serif' || fam === 'Pinyon Script' ? 1.1 : fam === 'Reenie Beanie' || fam === 'Caveat' ? 1.05 : 1.2; }
function layoutText(c, el, o) {
  const B = base(o), S = (el.size ?? 64) * B / 1080, Fn = fontOf(el.font, +el.weight || 0), maxW = (el.w ?? .84) * B;
  c.font = fstr(Fn, S); try { c.letterSpacing = ((el.track || 0) * S).toFixed(2) + 'px'; } catch (e) {}
  const lines = [[]]; let lw = 0; const sp = c.measureText(' ').width;
  for (const tk of tokens(caseOf(el.text, el.case))) {
    if (tk.t === '\n') { lines.push([]); lw = 0; continue; } if (tk.t === ' ') continue;
    const w = c.measureText(tk.t).width, line = lines[lines.length - 1];
    if (line.length && lw + sp + w > maxW) { lines.push([]); lw = 0; }
    const L = lines[lines.length - 1]; L.push({ ...tk, w }); lw += (L.length > 1 ? sp : 0) + w;
  }
  const lh = S * (el.lineH || autoLH(Fn.fam)) * (el.bg === 'tag' ? 1.24 : 1);
  const widths = lines.map(l => l.reduce((a, t) => a + t.w, 0) + Math.max(0, l.length - 1) * sp);
  return { Fn, S, B, maxW, lines, lh, sp, widths };
}
function drawText(c, el0, o) {
  const el = Object.assign({}, TEXT_DEFAULTS, el0), L = layoutText(c, el, o), { S, B, maxW, lh, sp } = L;
  const A = anim(el, o.t, o.d), cx = el.x * o.W, cy = el.y * o.H, totalH = L.lines.length * lh, top = -totalH / 2;
  const xFor = w => el.align === 'center' ? -w / 2 : el.align === 'right' ? maxW / 2 - w : -maxW / 2;
  const accent = el.accent || o.accent || '#FEBB22', col = el.color || '#ffffff', bgC = el.bgColor || '#111111', boxed = ['tag', 'card', 'pill', 'bar', 'outline', 'frost'].includes(el.bg);
  const R = el.radius >= 0 ? el.radius * B / 1080 : null, mw = Math.max(...L.widths, 1);
  c.save(); c.translate(cx + A.dx * B, cy + A.dy * B); c.rotate(((el.rot || 0) + A.rot) * PI / 180); c.scale(A.sx, A.sy);
  c.globalAlpha *= clamp((el.opacity ?? 1) * A.a); if (A.blur > .3) c.filter = `blur(${A.blur.toFixed(1)}px)`;
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = fstr(L.Fn, S); try { c.letterSpacing = ((el.track || 0) * S).toFixed(2) + 'px'; } catch (e) {}
  // backgrounds
  const bga = clamp(el.bgOpacity ?? 1);
  const bgFill = () => { c.fillStyle = el.bg === 'frost' ? 'rgba(255,255,255,.2)' : hexA(bgC, bga); };
  let bx = xFor(mw) - S * .6, by = top - S * .45, bw = mw + S * 1.2, bh = totalH + S * .9;
  if (el.bg === 'bar') { bx = -maxW / 2 - S * .5; bw = maxW + S; }
  if (el.bg === 'card' || el.bg === 'pill' || el.bg === 'bar' || el.bg === 'outline' || el.bg === 'frost') {
    c.save(); if (el.bg !== 'outline') { c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = S * .5; c.shadowOffsetY = S * .12; }
    rr(c, bx, by, bw, bh, el.bg === 'pill' ? bh / 2 : R ?? (el.bg === 'bar' ? S * .15 : S * .4));
    if (el.bg === 'outline') { c.lineWidth = Math.max(2, S * .07); c.strokeStyle = hexA(bgC, bga); c.stroke(); } else { bgFill(); c.fill(); if (el.bg === 'frost') { ns(c); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.45)'; c.stroke(); } }
    c.restore();
  }
  // per-line backgrounds
  L.lines.forEach((ln, i) => {
    const w = L.widths[i], y = top + lh * (i + .5), x = xFor(w); if (!ln.length) return;
    if (el.bg === 'tag') { const px = S * .32; c.save(); bgFill(); rr(c, x - px, y - lh * .46, w + px * 2, lh * .92, R ?? S * .22); c.fill(); c.restore(); }
    if (el.bg === 'marker') { c.save(); c.fillStyle = hexA(bgC, bga * .9); c.beginPath(); c.moveTo(x - S * .16, y - S * .34); c.lineTo(x + w + S * .12, y - S * .4); c.lineTo(x + w + S * .18, y + S * .36); c.lineTo(x - S * .1, y + S * .42); c.closePath(); c.fill(); c.restore(); }
    if (el.bg === 'underline') { c.save(); c.fillStyle = hexA(bgC, bga); rr(c, x, y + S * .42, w, Math.max(3, S * .09), S * .05); c.fill(); c.restore(); }
  });
  // shadow / glow setup
  const words = []; L.lines.forEach((ln, i) => { const w = L.widths[i], y = top + lh * (i + .5); let x = xFor(w); ln.forEach(tk => { words.push({ ...tk, x, y }); x += tk.w + sp; }); });
  const nW = words.length, totalChars = words.reduce((a, w) => a + w.t.length, 0);
  let fillFor = tk => (tk.acc && !boxed ? accent : boxed && !el.color ? ink(bgC) : col);
  if (el.fill === 'gradient') { const a = (el.gradAngle ?? 90) * PI / 180, r = Math.max(mw, totalH) / 2, g = c.createLinearGradient(-Math.cos(a) * r, -Math.sin(a) * r, Math.cos(a) * r, Math.sin(a) * r); g.addColorStop(0, col); g.addColorStop(1, el.color2 || '#FF1D67'); fillFor = tk => tk.acc && !boxed ? accent : g; }
  const sh = clamp(el.bg === 'none' || el.bg === 'marker' || el.bg === 'underline' ? (el.shadow ?? .45) : 0), glow = clamp(el.glow || 0), strokeW = (el.stroke || 0) * S * .16;
  const outlineOnly = el.fill === 'outline';
  let chars = 0, typed = el.anim === 'typewriter' && o.t != null ? Math.floor(Math.max(0, o.t - .05) * (el.cps || 22)) : Infinity;
  words.forEach((tk, j) => {
    let txt = tk.t; if (typed !== Infinity) { const left = typed - chars; chars += txt.length + 1; if (left <= 0) return; txt = txt.slice(0, left); }
    c.save(); let ox = 0, oy = 0, sc = 1, al = 1;
    if (o.t != null && (el.anim === 'word-pop' || el.anim === 'word-rise')) {
      const st = Math.min(.09, 1.1 / Math.max(1, nW)), q = clamp((o.t - j * st) / .28);
      if (el.anim === 'word-pop') { sc = Math.max(.001, E.back(q)); al = clamp(q * 3); } else { oy = (1 - E.out3(q)) * S * .7; al = E.out3(q); }
    }
    c.globalAlpha *= al; c.translate(tk.x + tk.w / 2 + ox, tk.y + oy); c.scale(sc, sc); const X = -tk.w / 2, Y = S * .04;
    if (glow > 0) { c.save(); c.shadowColor = el.glowColor || (tk.acc ? accent : col); c.shadowBlur = S * .55 * glow; c.fillStyle = el.glowColor || (tk.acc ? accent : col); for (let k = 0; k < 2; k++) c.fillText(txt, X, Y); c.restore(); }
    if (sh > 0 && !outlineOnly) { c.shadowColor = hexA(el.shadowColor || '#000000', .75 * sh); c.shadowBlur = S * .35 * sh + 4; c.shadowOffsetY = S * .05 * sh + 1; }
    if (strokeW > 0 || outlineOnly) { c.save(); c.lineJoin = 'round'; c.miterLimit = 2; c.lineWidth = outlineOnly ? Math.max(2, (el.stroke || .4) * S * .1) : strokeW; c.strokeStyle = outlineOnly ? (tk.acc && !boxed ? accent : col) : (el.strokeColor || '#111'); c.strokeText(txt, X, Y); c.restore(); ns(c); }
    if (!outlineOnly) { c.fillStyle = fillFor(tk); c.fillText(txt, X, Y); }
    c.restore();
  });
  c.restore();
  const pad = el.bg === 'none' ? S * .1 : S * .5, lx = el.bg === 'bar' ? -maxW / 2 - S * .5 : el.align === 'center' ? -mw / 2 - pad : el.align === 'right' ? maxW / 2 - mw - pad : -maxW / 2 - pad, lw = el.bg === 'bar' ? maxW + S : (el.align === 'center' ? mw : Math.max(mw, maxW * .5)) + pad * 2;
  return aabb(cx, cy, lx, top - pad, lw, totalH + pad * 2, el.rot);
}

/* ---------- text presets (shared by Reels "Text" and Stories "Add text") ---------- */
const PRESETS = [
  { id: 'headline', name: 'Headline', s: { text: 'Big bold headline', font: 'Inter', weight: 900, size: 96 } },
  { id: 'subhead', name: 'Subhead', s: { text: 'A clean subheading', font: 'Inter', weight: 700, size: 54 } },
  { id: 'body', name: 'Body', s: { text: 'Short body text with an *accent* word.', font: 'Inter', weight: 500, size: 40, w: .78 } },
  { id: 'tag', name: 'Tag', s: { text: 'tag line', size: 46, bg: 'tag', bgColor: '#FFE14D', color: '#111111', weight: 800 } },
  { id: 'pill', name: 'Pill', s: { text: 'Pill label', size: 46, bg: 'pill', bgColor: '#ffffff', color: '#111111', weight: 800 } },
  { id: 'card', name: 'Card note', s: { text: 'A short note on a card', size: 44, bg: 'card', bgColor: '#ffffff', color: '#111111', weight: 700, w: .7 } },
  { id: 'marker', name: 'Highlighter', s: { text: 'Highlight this', size: 72, bg: 'marker', bgColor: '#FFE14D', color: '#111111', weight: 900, shadow: 0 } },
  { id: 'underline', name: 'Underlined', s: { text: 'Underlined point', size: 64, bg: 'underline', bgColor: '#FF1D67', weight: 800 } },
  { id: 'neon', name: 'Neon', s: { text: 'NEON GLOW', font: 'Montserrat', size: 92, color: '#ffffff', glow: 1, glowColor: '#FF2BD6', shadow: 0, idle: 'pulse' } },
  { id: 'outline', name: 'Outline', s: { text: 'OUTLINE', font: 'Anton', size: 150, fill: 'outline', stroke: .5, shadow: 0 } },
  { id: 'gradient', name: 'Gradient', s: { text: 'Gradient pop', font: 'Poppins', weight: 900, size: 96, fill: 'gradient', color: '#FFD84D', color2: '#FF1D67', gradAngle: 0 } },
  { id: 'editorial', name: 'Editorial', s: { text: 'Quietly confident', font: 'SerifI', size: 104, shadow: .3 } },
  { id: 'condensed', name: 'Condensed', s: { text: 'STOP SCROLLING', font: 'Bebas', size: 150, track: .02 } },
  { id: 'retro', name: 'Retro', s: { text: 'Retro Sunday', font: 'Abril', size: 104, color: '#FFE14D', stroke: .5, strokeColor: '#2b1a0f', shadow: .6 } },
  { id: 'hand', name: 'Handwritten', s: { text: 'just a little note', font: 'Hand', size: 96, rot: -4 } },
  { id: 'scribble', name: 'Scribble', s: { text: 'honestly?', font: 'Reenie', size: 130 } },
  { id: 'marker-pen', name: 'Marker pen', s: { text: 'Read this first', font: 'Gloria', size: 70 } },
  { id: 'typewriter', name: 'Typewriter', s: { text: 'Day 1 of building in public', font: 'Courier', size: 46, bg: 'card', bgColor: '#F3EFE6', color: '#1b1b1b', anim: 'typewriter', w: .72 } },
  { id: 'sticker', name: 'Sticker text', s: { text: 'NO WAY', font: 'Archivo', size: 110, stroke: .9, strokeColor: '#111111', rot: -5, anim: 'pop' } },
  { id: 'bubble', name: 'Bubble', s: { text: 'so cute', font: 'Corben', size: 110, color: '#ffffff', stroke: .9, strokeColor: '#FF4F9A', shadow: .3, idle: 'float' } },
  { id: 'lower', name: 'Lower third', s: { text: 'Vinay Juneja · Designer', size: 40, weight: 700, bg: 'bar', bgColor: '#000000', bgOpacity: .7, align: 'left', w: .86, y: .82, anim: 'slide-right' } },
  { id: 'frost', name: 'Frosted', s: { text: 'Frosted glass', size: 54, weight: 700, bg: 'frost' } },
  { id: 'luxury', name: 'Luxury script', s: { text: 'Signature', font: 'Pinyon', size: 140, fill: 'gradient', color: '#F7E7B4', color2: '#C9A24A', gradAngle: 90 } },
  { id: 'kinetic', name: 'Kinetic words', s: { text: 'EVERY WORD LANDS', font: 'Montserrat', size: 92, anim: 'word-pop' } },
  { id: 'classic', name: 'Classic serif', s: { text: 'A timeless line', font: 'Baskerville', size: 66 } },
  { id: 'code', name: 'Code', s: { text: 'npm run ship', font: 'Mono', size: 46, bg: 'card', bgColor: '#0d1117', color: '#7ee787', w: .7 } },
  { id: 'number', name: 'Big number', s: { text: '+312%', font: 'Bebas', size: 260, fill: 'gradient', color: '#5BE36B', color2: '#00D1FF', gradAngle: 0, anim: 'zoom-in' } },
  { id: 'boxed', name: 'Boxed', s: { text: 'MYTH', font: 'Archivo', size: 70, bg: 'outline', bgColor: '#ffffff', shadow: 0 } },
];

/* ---------- stickers ---------- */
// each draw(c, el, w, o) draws centred on 0,0 (already translated/rotated), returns {w,h}
const ST = {};
const def = (k, o) => { o.key = k; ST[k] = o; };
const fld = (k, label, d, kind) => [k, label, d, kind];

def('question', { name: 'Q&A box', group: 'Interactive', w: .66, color: '#FF5A1F', fields: [fld('title', 'Prompt', 'Ask me anything'), fld('hint', 'Hint', 'Type something…')],
  draw(c, el, w) { const s = w / 700, h = 300 * s, x = -w / 2, y = -h / 2; c.fillStyle = '#fff'; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    const g = c.createLinearGradient(x, y, x + w, y); g.addColorStop(0, el.color || '#FF5A1F'); g.addColorStop(1, el.color2 || '#FF1D67'); c.fillStyle = g; rr(c, x, y, w, 150 * s, 34 * s); c.fill(); c.fillRect(x, y + 110 * s, w, 40 * s);
    avatar(c, 0, y, 42 * s, 'Y', '#fff'); c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 800, 46 * s); c.fillText(el.title, 0, y + 88 * s, w - 40 * s);
    c.fillStyle = '#efefef'; rr(c, x + 36 * s, y + 178 * s, w - 72 * s, 90 * s, 22 * s); c.fill(); c.fillStyle = '#9b9b9b'; F(c, 600, 36 * s); c.fillText(el.hint, 0, y + 224 * s, w - 100 * s); return { w, h: h + 90 * s }; } });
def('reply', { name: 'Comment reply', group: 'Interactive', w: .7, fields: [fld('text', 'Comment', 'does this come with templates?'), fld('name', 'Name', 'username'), fld('note', 'Note', 'Replying to username')], skins: true,
  draw(c, el, w) { const s = w / 700, k = skin(el); F(c, 700, 40 * s); const lines = wrap(c, el.text, w - 200 * s), h = Math.max(150, 70 + lines.length * 50) * s, x = -w / 2, y = -h / 2;
    c.fillStyle = el.skin ? k.bg : 'rgba(255,255,255,.96)'; rr(c, x, y, w, h, 30 * s); c.fill(); ns(c); avatar(c, x + 72 * s, 0, 44 * s, el.name, '#d9d9d9');
    c.fillStyle = k.fg; lines.forEach((l, i) => c.fillText(l, x + 140 * s, y + 46 * s + i * 50 * s)); c.fillStyle = k.sub; F(c, 600, 28 * s); c.fillText(el.note, x + 140 * s, y + h - 32 * s); return { w, h }; } });
def('poll', { name: 'Poll', group: 'Interactive', w: .7, fields: [fld('q', 'Question', 'Which would help you more?'), fld('a', 'Option A', 'Templates'), fld('b', 'Option B', 'Coaching')], skins: true,
  draw(c, el, w) { const s = w / 700, k = skin(el), h = 330 * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c); c.fillStyle = k.fg; c.textAlign = 'center'; F(c, 800, 44 * s); c.fillText(el.q, 0, y + 76 * s, w - 60 * s);
    [el.a, el.b].forEach((t, i) => { const by = y + 140 * s + i * 92 * s; c.fillStyle = k.soft; rr(c, x + 36 * s, by, w - 72 * s, 76 * s, 38 * s); c.fill(); c.fillStyle = igGrad(c, x, x + w); F(c, 800, 38 * s); c.fillText(t, 0, by + 39 * s, w - 120 * s); }); return { w, h }; } });
def('quiz', { name: 'Quiz', group: 'Interactive', w: .72, color: '#7C3AED', fields: [fld('q', 'Question', 'What kills most websites?'), fld('a', 'Answer A', 'Slow pages'), fld('b', 'Answer B', 'No clear offer'), fld('c', 'Answer C', 'Bad fonts'), fld('right', 'Correct (A/B/C)', 'B')],
  draw(c, el, w) { const s = w / 700, h = 470 * s, x = -w / 2, y = -h / 2; c.fillStyle = '#fff'; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    c.fillStyle = el.color || '#7C3AED'; rr(c, x, y, w, 130 * s, 34 * s); c.fill(); c.fillRect(x, y + 90 * s, w, 40 * s); c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 800, 42 * s); c.fillText(el.q, 0, y + 66 * s, w - 50 * s);
    const R = String(el.right || 'A').trim().toUpperCase();
    ['a', 'b', 'c'].forEach((key, i) => { const by = y + 158 * s + i * 98 * s, ok = R === key.toUpperCase(); c.fillStyle = ok ? '#22c55e' : '#f2f2f4'; rr(c, x + 32 * s, by, w - 64 * s, 80 * s, 40 * s); c.fill();
      c.fillStyle = ok ? '#fff' : '#111'; c.textAlign = 'left'; F(c, 800, 34 * s); c.fillText(key.toUpperCase(), x + 66 * s, by + 41 * s); F(c, 700, 34 * s); c.fillText(el[key], x + 116 * s, by + 41 * s, w - 230 * s);
      if (ok) { c.strokeStyle = '#fff'; c.lineWidth = 7 * s; c.lineCap = 'round'; c.beginPath(); const tx = x + w - 92 * s, ty = by + 40 * s; c.moveTo(tx - 14 * s, ty); c.lineTo(tx - 3 * s, ty + 12 * s); c.lineTo(tx + 18 * s, ty - 12 * s); c.stroke(); } }); return { w, h }; } });
def('slider', { name: 'Emoji slider', group: 'Interactive', w: .66, fields: [fld('q', 'Question', 'How stuck are you on this?'), fld('emoji', 'Emoji', '🔥'), fld('val', 'Value 0-100', '62')], skins: true,
  draw(c, el, w) { const s = w / 700, k = skin(el), h = 250 * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c); c.fillStyle = k.fg; c.textAlign = 'center'; F(c, 800, 42 * s); c.fillText(el.q, 0, y + 70 * s, w - 60 * s);
    const v = clamp((+el.val || 62) / 100), ty = y + 170 * s, tx = x + 60 * s, tw = w - 120 * s; c.fillStyle = k.soft; rr(c, tx, ty - 8 * s, tw, 16 * s, 8 * s); c.fill(); const g = c.createLinearGradient(tx, 0, tx + tw, 0); g.addColorStop(0, '#fbbf24'); g.addColorStop(1, '#ef4444'); c.fillStyle = g; rr(c, tx, ty - 8 * s, tw * v, 16 * s, 8 * s); c.fill();
    c.font = `${78 * s}px sans-serif`; c.fillText(el.emoji, tx + tw * v, ty + 4 * s); return { w, h }; } });
def('countdown', { name: 'Countdown', group: 'Interactive', w: .66, color: '#6d28d9', fields: [fld('title', 'Title', 'Doors open'), fld('clock', 'Clock', '02 : 14 : 37'), fld('when', 'When', 'Tuesday · 9 AM')],
  draw(c, el, w) { const s = w / 700, h = 280 * s, x = -w / 2, y = -h / 2, g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, el.color || '#6d28d9'); g.addColorStop(1, el.color2 || '#db2777'); c.fillStyle = g; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 800, 44 * s); c.fillText(el.title, 0, y + 70 * s, w - 40 * s); F(c, 700, 80 * s, 'Space Mono'); c.fillText(el.clock || '02 : 14 : 37', 0, y + 160 * s, w - 40 * s); F(c, 600, 30 * s); c.globalAlpha *= .85; c.fillText(el.when, 0, y + 236 * s); return { w, h }; } });
def('link', { name: 'Link sticker', group: 'Interactive', w: .5, color: '#3b82f6', fields: [fld('label', 'Label', 'Get the guide')],
  draw(c, el, w0) { const s = w0 / 500; F(c, 800, 40 * s); const tw = c.measureText(el.label).width, w = tw + 150 * s, h = 100 * s, x = -w / 2, y = -h / 2; c.fillStyle = '#fff'; rr(c, x, y, w, h, 26 * s); c.fill(); ns(c);
    const col = el.color || '#3b82f6'; c.strokeStyle = col; c.lineWidth = 7 * s; c.lineCap = 'round'; const ix = x + 56 * s; c.beginPath(); c.moveTo(ix - 12 * s, 12 * s); c.lineTo(ix + 12 * s, -12 * s); c.stroke(); c.beginPath(); c.arc(ix - 14 * s, 14 * s, 12 * s, 0, PI * 2); c.moveTo(ix + 26 * s, -14 * s); c.arc(ix + 14 * s, -14 * s, 12 * s, 0, PI * 2); c.stroke();
    c.fillStyle = col; c.fillText(el.label, x + 96 * s, 2 * s); return { w, h }; } });
def('dm', { name: 'DM keyword', group: 'Interactive', w: .6, color: '#FF5A1F', fields: [fld('lead', 'Lead-in', 'DM me'), fld('keyword', 'Keyword', 'STORIES')],
  draw(c, el, w0, o) { const s = w0 / 600; F(c, 800, 46 * s); const a = el.lead + ' ', b = el.keyword, aw = c.measureText(a).width, bw = c.measureText(b).width, tw = aw + bw + 60 * s, h = 120 * s, W2 = tw + 60 * s, x = -W2 / 2, y = -h / 2;
    const bg = el.color || o.tagBg || '#FF5A1F'; c.fillStyle = bg; rr(c, x, y, W2, h, h / 2); c.fill(); ns(c); c.fillStyle = el.color ? ink(bg) : (o.tagColor || ink(bg)); c.fillText(a, x + 60 * s, 0); c.fillStyle = '#fff'; rr(c, x + 60 * s + aw - 10 * s, y + 22 * s, bw + 26 * s, h - 44 * s, 16 * s); c.fill(); c.fillStyle = '#111'; c.fillText(b, x + 60 * s + aw + 3 * s, 2 * s); return { w: W2, h }; } });
def('mention', { name: '@ Mention', group: 'Interactive', w: .5, fields: [fld('handle', 'Handle', '@vinayjunejaa')],
  draw(c, el, w0) { const s = w0 / 500; F(c, 800, 48 * s); const t = String(el.handle || '@you').toUpperCase(), tw = c.measureText(t).width, w = tw + 70 * s, h = 96 * s; c.fillStyle = '#fff'; rr(c, -w / 2, -h / 2, w, h, 22 * s); c.fill(); ns(c); c.fillStyle = igGrad(c, -tw / 2, tw / 2); c.textAlign = 'center'; c.fillText(t, 0, 3 * s); return { w, h }; } });
def('hashtag', { name: '# Hashtag', group: 'Interactive', w: .5, fields: [fld('tag', 'Tag', '#buildinpublic')],
  draw(c, el, w0) { const s = w0 / 500; F(c, 900, 50 * s); const t = String(el.tag || '#tag'), tw = c.measureText(t.toUpperCase()).width, w = tw + 70 * s, h = 98 * s; c.fillStyle = '#fff'; rr(c, -w / 2, -h / 2, w, h, 22 * s); c.fill(); ns(c); const g = c.createLinearGradient(-tw / 2, 0, tw / 2, 0); g.addColorStop(0, '#F58529'); g.addColorStop(1, '#FEDA77'); c.fillStyle = g; c.textAlign = 'center'; c.fillText(t.toUpperCase(), 0, 3 * s); return { w, h }; } });
def('location', { name: 'Location', group: 'Interactive', w: .52, color: '#8B5CF6', fields: [fld('place', 'Place', 'New Delhi, India')],
  draw(c, el, w0) { const s = w0 / 520; F(c, 800, 44 * s); const t = String(el.place).toUpperCase(), tw = c.measureText(t).width, w = tw + 120 * s, h = 96 * s, x = -w / 2; c.fillStyle = '#fff'; rr(c, x, -h / 2, w, h, 22 * s); c.fill(); ns(c);
    const col = el.color || '#8B5CF6', px = x + 50 * s; c.fillStyle = col; c.beginPath(); c.arc(px, -8 * s, 18 * s, PI, 0); c.lineTo(px, 26 * s); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(px, -8 * s, 7 * s, 0, PI * 2); c.fill();
    c.fillStyle = col; c.fillText(t, x + 86 * s, 3 * s); return { w, h }; } });
def('time', { name: 'Time', group: 'Interactive', w: .46, fields: [fld('time', 'Time', '9:41'), fld('ampm', 'AM / PM', 'AM')],
  draw(c, el, w) { const s = w / 460, h = 170 * s; c.fillStyle = '#fff'; rr(c, -w / 2, -h / 2, w, h, 30 * s); c.fill(); ns(c); c.fillStyle = '#111'; c.textAlign = 'center'; F(c, 700, 110 * s, 'Space Mono'); const t = String(el.time); const tw = c.measureText(t).width; c.fillText(t, -20 * s, 6 * s); F(c, 800, 34 * s); c.fillText(el.ampm || '', tw / 2 + 24 * s, 34 * s); return { w, h }; } });
def('addyours', { name: 'Add Yours', group: 'Interactive', w: .66, fields: [fld('prompt', 'Prompt', 'Show your desk setup'), fld('count', 'People', '1.2K')], skins: true,
  draw(c, el, w) { const s = w / 660, k = skin(el), h = 250 * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    c.fillStyle = igGrad(c, -150 * s, 150 * s); rr(c, -150 * s, y + 26 * s, 300 * s, 54 * s, 27 * s); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 800, 30 * s); c.fillText('ADD YOURS', 0, y + 54 * s);
    c.fillStyle = k.fg; F(c, 800, 42 * s); c.fillText(el.prompt, 0, y + 130 * s, w - 60 * s); c.fillStyle = k.sub; F(c, 600, 28 * s); c.fillText(`${el.count} people added theirs`, 0, y + 196 * s); return { w, h }; } });
def('music', { name: 'Music', group: 'Interactive', w: .66, color: '#FF1D67', fields: [fld('song', 'Song', 'Midnight Drive'), fld('artist', 'Artist', 'Lo-fi Studio')], skins: true,
  draw(c, el, w, o) { const s = w / 660, k = skin(el), h = 160 * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 28 * s); c.fill(); ns(c);
    const g = c.createLinearGradient(x + 24 * s, y + 24 * s, x + 136 * s, y + 136 * s); g.addColorStop(0, el.color || '#FF1D67'); g.addColorStop(1, el.color2 || '#4040ee'); c.fillStyle = g; rr(c, x + 22 * s, y + 22 * s, 116 * s, 116 * s, 16 * s); c.fill();
    c.fillStyle = '#fff'; c.font = `${50 * s}px sans-serif`; c.textAlign = 'center'; c.fillText('♪', x + 80 * s, 4 * s); c.textAlign = 'left';
    c.fillStyle = k.fg; F(c, 800, 38 * s); c.fillText(el.song, x + 164 * s, y + 56 * s, w - 300 * s); c.fillStyle = k.sub; F(c, 600, 30 * s); c.fillText(el.artist, x + 164 * s, y + 100 * s, w - 300 * s);
    c.fillStyle = el.color || '#FF1D67'; const tt = o.t || 0; for (let i = 0; i < 5; i++) { const bh = (18 + 34 * Math.abs(Math.sin(tt * 6 + i * 1.3))) * s; rr(c, x + w - 120 * s + i * 18 * s, -bh / 2, 10 * s, bh, 5 * s); c.fill(); } return { w, h }; } });
def('emoji', { name: 'Emoji', group: 'Interactive', w: .3, fields: [fld('emoji', 'Emoji', '🔥')],
  draw(c, el, w) { c.textAlign = 'center'; c.font = `${w * .82}px sans-serif`; c.fillText(el.emoji || '🔥', 0, w * .06); return { w, h: w }; } });

def('arrow', { name: 'Arrow', group: 'Graphics', w: .34, color: '#ffffff', fields: [fld('dir', 'Direction', 'right', ['right', 'left', 'up', 'down', 'curve-right', 'curve-left'])],
  draw(c, el, w) { const r = rng(hash(el.id || 'a')), col = el.color || '#fff', lw = w * .055, d = el.dir || 'right'; c.save(); c.rotate({ right: 0, left: PI, up: -PI / 2, down: PI / 2, 'curve-right': 0, 'curve-left': PI }[d] || 0); if (d === 'curve-left') c.scale(1, -1);
    c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; const L = w * .42; c.beginPath();
    if (d.startsWith('curve')) { c.moveTo(-L, L * .4); c.quadraticCurveTo(-L * .1, -L * .9, L, -L * .1); } else { c.moveTo(-L, (r() - .5) * lw); c.bezierCurveTo(-L * .3, (r() - .5) * lw * 2, L * .3, (r() - .5) * lw * 2, L, 0); }
    c.stroke(); const ex = L, ey = d.startsWith('curve') ? -L * .1 : 0, ang = d.startsWith('curve') ? .35 : 0; c.beginPath(); c.moveTo(ex - Math.cos(ang - .55) * w * .2, ey - Math.sin(ang - .55) * w * .2); c.lineTo(ex, ey); c.lineTo(ex - Math.cos(ang + .55) * w * .2, ey - Math.sin(ang + .55) * w * .2); c.stroke(); c.restore(); return { w, h: w * .7 }; } });
def('circle', { name: 'Circle doodle', group: 'Graphics', w: .5, color: '#FF1D67', fields: [],
  draw(c, el, w) { const r = rng(hash(el.id || 'c')), h = w * .62; c.strokeStyle = el.color || '#FF1D67'; c.lineWidth = w * .028; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 64; i++) { const a = -PI * .7 + i / 64 * PI * 2.15, j = 1 + (r() - .5) * .06; const X = Math.cos(a) * w * .46 * j, Y = Math.sin(a) * h * .44 * j; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke(); return { w, h }; } });
def('scribble', { name: 'Scribble underline', group: 'Graphics', w: .5, color: '#FFE14D', fields: [],
  draw(c, el, w) { const h = w * .16; c.strokeStyle = el.color || '#FFE14D'; c.lineWidth = w * .035; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-w * .46, -h * .1); c.bezierCurveTo(-w * .2, -h * .45, w * .2, -h * .2, w * .46, -h * .35); c.lineTo(-w * .38, h * .3); c.bezierCurveTo(-w * .1, h * .05, w * .2, h * .15, w * .4, h * .1); c.stroke(); return { w, h }; } });
def('shape', { name: 'Shape', group: 'Graphics', w: .3, color: '#FFE14D', fields: [fld('shape', 'Shape', 'star', ['circle', 'square', 'heart', 'star', 'blob', 'triangle'])],
  draw(c, el, w) { const r = w / 2, k = el.shape || 'star'; c.fillStyle = el.color || '#FFE14D'; c.beginPath();
    if (k === 'circle') c.arc(0, 0, r, 0, PI * 2); else if (k === 'square') rr(c, -r, -r, w, w, r * .25);
    else if (k === 'heart') { c.moveTo(0, r * .9); c.bezierCurveTo(-r * 1.4, -r * .1, -r * .6, -r * 1.1, 0, -r * .45); c.bezierCurveTo(r * .6, -r * 1.1, r * 1.4, -r * .1, 0, r * .9); }
    else if (k === 'star') { for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, R = i % 2 ? r * .45 : r; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); } c.closePath(); }
    else if (k === 'triangle') { c.moveTo(0, -r); c.lineTo(r * .95, r * .75); c.lineTo(-r * .95, r * .75); c.closePath(); }
    else { const g = rng(hash(el.id || 'b')); for (let i = 0; i <= 12; i++) { const a = i / 12 * PI * 2, R = r * (.8 + g() * .2); i ? c.lineTo(Math.cos(a) * R, Math.sin(a) * R) : c.moveTo(Math.cos(a) * R, Math.sin(a) * R); } c.closePath(); }
    c.fill(); return { w, h: w }; } });
def('burst', { name: 'Burst badge', group: 'Graphics', w: .34, color: '#FFE14D', fields: [fld('text', 'Text', 'NEW!')],
  draw(c, el, w) { const r = w / 2, col = el.color || '#FFE14D'; c.fillStyle = col; c.beginPath(); for (let i = 0; i < 32; i++) { const a = i * PI / 16, R = i % 2 ? r * .8 : r; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); } c.closePath(); c.fill(); ns(c);
    c.fillStyle = ink(col); c.textAlign = 'center'; F(c, 400, w * .2, 'Archivo Black'); c.save(); c.rotate(-.18); c.fillText(String(el.text).toUpperCase(), 0, w * .02, w * .7); c.restore(); return { w, h: w }; } });
def('badge', { name: 'Live badge', group: 'Graphics', w: .3, color: '#FF1D4E', fields: [fld('text', 'Text', 'LIVE')],
  draw(c, el, w0) { const s = w0 / 300; F(c, 900, 44 * s); const tw = c.measureText(String(el.text).toUpperCase()).width, w = tw + 100 * s, h = 80 * s, col = el.color || '#FF1D4E'; c.fillStyle = col; rr(c, -w / 2, -h / 2, w, h, 14 * s); c.fill(); ns(c);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(-w / 2 + 36 * s, 0, 10 * s, 0, PI * 2); c.fill(); c.fillStyle = ink(col); c.fillText(String(el.text).toUpperCase(), -w / 2 + 60 * s, 3 * s); return { w, h }; } });
def('label', { name: 'Label', group: 'Graphics', w: .3, color: '#111111', fields: [fld('text', 'Text', 'TIP #1')],
  draw(c, el, w0) { const s = w0 / 300; F(c, 400, 44 * s, 'Archivo Black'); const t = String(el.text).toUpperCase(), tw = c.measureText(t).width, w = tw + 56 * s, h = 78 * s, col = el.color || '#111'; c.fillStyle = col; c.fillRect(-w / 2, -h / 2, w, h); ns(c); c.fillStyle = ink(col); c.textAlign = 'center'; c.fillText(t, 0, 3 * s); return { w, h }; } });
def('price', { name: 'Price tag', group: 'Graphics', w: .4, color: '#22c55e', fields: [fld('price', 'Price', '₹4,999'), fld('was', 'Was', '₹9,999')],
  draw(c, el, w) { const s = w / 400, h = 150 * s, x = -w / 2, col = el.color || '#22c55e'; c.fillStyle = col; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 50 * s, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(w / 2, h / 2); c.lineTo(x + 50 * s, h / 2); c.closePath(); c.fill(); ns(c);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(x + 48 * s, 0, 12 * s, 0, PI * 2); c.fill(); c.fillStyle = ink(col); c.textAlign = 'center'; F(c, 900, 58 * s); c.fillText(el.price, 30 * s, el.was ? -12 * s : 2 * s, w - 110 * s);
    if (el.was) { F(c, 700, 28 * s); c.globalAlpha *= .75; const ww = c.measureText(el.was).width; c.fillText(el.was, 30 * s, 40 * s); c.fillRect(30 * s - ww / 2, 38 * s, ww, 3 * s); } return { w, h }; } });
def('button', { name: 'CTA button', group: 'Graphics', w: .56, color: '#ffffff', fields: [fld('text', 'Text', 'Book a call')],
  draw(c, el, w0) { const s = w0 / 560; F(c, 800, 46 * s); const tw = c.measureText(el.text).width, w = tw + 170 * s, h = 112 * s, col = el.color || '#fff'; c.fillStyle = col; rr(c, -w / 2, -h / 2, w, h, h / 2); c.fill(); ns(c);
    c.fillStyle = ink(col); c.fillText(el.text, -w / 2 + 56 * s, 3 * s); const ax = w / 2 - 62 * s; c.fillStyle = ink(col); c.beginPath(); c.arc(ax, 0, 32 * s, 0, PI * 2); c.fill(); c.strokeStyle = col; c.lineWidth = 6 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(ax - 12 * s, 0); c.lineTo(ax + 12 * s, 0); c.moveTo(ax + 2 * s, -10 * s); c.lineTo(ax + 12 * s, 0); c.lineTo(ax + 2 * s, 10 * s); c.stroke(); return { w, h }; } });
def('tap', { name: 'Tap here', group: 'Graphics', w: .3, color: '#ffffff', fields: [fld('text', 'Text', 'TAP')],
  draw(c, el, w, o) { const col = el.color || '#fff', t = o.t || 0; for (let i = 0; i < 2; i++) { const q = (t * .9 + i * .5) % 1; c.strokeStyle = hexA(col.length === 7 ? col : '#ffffff', (1 - q) * .8); c.lineWidth = w * .02; c.beginPath(); c.arc(0, -w * .12, w * (.12 + q * .26), 0, PI * 2); c.stroke(); }
    c.fillStyle = col; c.beginPath(); c.arc(0, -w * .12, w * .1, 0, PI * 2); c.fill(); c.textAlign = 'center'; F(c, 900, w * .14); c.fillText(String(el.text).toUpperCase(), 0, w * .36); return { w, h: w }; } });
def('swipe', { name: 'Swipe up', group: 'Graphics', w: .34, color: '#ffffff', fields: [fld('text', 'Text', 'See more')],
  draw(c, el, w, o) { const col = el.color || '#fff', t = o.t || 0, b = Math.sin(t * 4) * w * .03; c.strokeStyle = col; c.lineWidth = w * .035; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < 2; i++) { const y = -w * .2 + i * w * .11 - b; c.globalAlpha = i ? .55 : 1; c.beginPath(); c.moveTo(-w * .12, y + w * .06); c.lineTo(0, y - w * .04); c.lineTo(w * .12, y + w * .06); c.stroke(); } c.globalAlpha = 1; c.fillStyle = col; c.textAlign = 'center'; F(c, 800, w * .13); c.fillText(el.text, 0, w * .2, w); return { w, h: w * .6 }; } });

def('notification', { name: 'Notification', group: 'Cards', w: .82, color: '#22c55e', fields: [fld('app', 'App', 'STRIPE'), fld('title', 'Title', 'Payment received'), fld('msg', 'Message', '₹24,000 from a new client'), fld('ago', 'Time', 'now')], skins: true,
  draw(c, el, w) { const s = w / 820, k = el.skin ? skin(el) : { bg: 'rgba(245,245,247,.94)', fg: '#111', sub: '#555' }, h = 190 * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 40 * s); c.fill(); ns(c);
    c.fillStyle = el.color || '#22c55e'; rr(c, x + 30 * s, y + 34 * s, 76 * s, 76 * s, 18 * s); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 900, 40 * s); c.fillText(String(el.app || 'A')[0], x + 68 * s, y + 74 * s); c.textAlign = 'left';
    c.fillStyle = k.sub; F(c, 600, 26 * s); c.fillText(String(el.app).toUpperCase(), x + 130 * s, y + 46 * s); c.textAlign = 'right'; c.fillText(el.ago, w / 2 - 34 * s, y + 46 * s); c.textAlign = 'left';
    c.fillStyle = k.fg; F(c, 800, 36 * s); c.fillText(el.title, x + 130 * s, y + 96 * s, w - 170 * s); F(c, 500, 32 * s); c.fillStyle = k.fg; c.fillText(el.msg, x + 130 * s, y + 142 * s, w - 170 * s); return { w, h }; } });
def('tweet', { name: 'Post card', group: 'Cards', w: .84, fields: [fld('name', 'Name', 'Vinay Juneja'), fld('handle', 'Handle', '@vinayjunejaa'), fld('text', 'Post', 'Your website is your best salesperson. Make it work like one.'), fld('likes', 'Likes', '2.4K')], skins: true,
  draw(c, el, w) { const s = w / 840, k = skin(el); F(c, 500, 38 * s); const lines = wrap(c, el.text, w - 90 * s), h = (200 + lines.length * 50) * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 32 * s); c.fill(); ns(c);
    avatar(c, x + 76 * s, y + 76 * s, 36 * s, el.name, '#8B7CFF', '#fff'); c.fillStyle = k.fg; F(c, 800, 32 * s); c.fillText(el.name, x + 130 * s, y + 62 * s, w - 200 * s); c.fillStyle = '#1D9BF0'; const nw = c.measureText(el.name).width; c.beginPath(); c.arc(x + 130 * s + Math.min(nw, w - 200 * s) + 22 * s, y + 62 * s, 12 * s, 0, PI * 2); c.fill();
    c.fillStyle = k.sub; F(c, 500, 28 * s); c.fillText(el.handle, x + 130 * s, y + 98 * s); c.fillStyle = k.fg; F(c, 500, 38 * s); lines.forEach((l, i) => c.fillText(l, x + 44 * s, y + 160 * s + i * 50 * s));
    c.fillStyle = '#F91880'; F(c, 700, 28 * s); c.fillText('♥ ' + el.likes, x + 44 * s, y + h - 38 * s); return { w, h }; } });
def('imessage', { name: 'Chat bubbles', group: 'Cards', w: .8, color: '#0A84FF', fields: [fld('lines', 'Messages (one per line, > for yours)', 'how much for a website?\n> starts at ₹40k\nok when can we start?')],
  draw(c, el, w) { const s = w / 800, msgs = String(el.lines || '').split('\n').filter(Boolean); F(c, 500, 36 * s); let y = 0; const rows = msgs.map(m => { const me = m.startsWith('>'), t = me ? m.slice(1).trim() : m, ls = wrap(c, t, w * .66), bw = Math.max(...ls.map(l => c.measureText(l).width)) + 56 * s, bh = ls.length * 46 * s + 34 * s, r = { me, ls, bw, bh, y }; y += bh + 14 * s; return r; });
    const h = Math.max(10, y - 14 * s), oy = -h / 2; rows.forEach(r => { const x = r.me ? w / 2 - r.bw : -w / 2; c.fillStyle = r.me ? (el.color || '#0A84FF') : '#E9E9EB'; rr(c, x, oy + r.y, r.bw, r.bh, 36 * s); c.fill(); c.save(); ns(c); c.fillStyle = r.me ? '#fff' : '#111'; r.ls.forEach((l, i) => c.fillText(l, x + 28 * s, oy + r.y + 40 * s + i * 46 * s)); c.restore(); }); return { w, h }; } });
def('quote', { name: 'Quote', group: 'Cards', w: .8, color: '#FEBB22', fields: [fld('text', 'Quote', 'The best time to fix your website was last year. The second best is today.'), fld('by', 'Author', '— a client')], skins: true,
  draw(c, el, w) { const s = w / 800, k = el.skin ? skin(el) : { bg: '#111114', fg: '#fff', sub: '#a1a1aa' }; F(c, 400, 48 * s, 'Instrument Serif', 'italic'); const lines = wrap(c, el.text, w - 120 * s), h = (190 + lines.length * 58) * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 30 * s); c.fill(); ns(c);
    c.fillStyle = el.color || '#FEBB22'; F(c, 400, 160 * s, 'Instrument Serif'); c.fillText('“', x + 40 * s, y + 80 * s); c.fillStyle = k.fg; F(c, 400, 48 * s, 'Instrument Serif', 'italic'); lines.forEach((l, i) => c.fillText(l, x + 60 * s, y + 130 * s + i * 58 * s)); c.fillStyle = k.sub; F(c, 600, 28 * s); c.fillText(el.by, x + 60 * s, y + h - 44 * s); return { w, h }; } });
def('checklist', { name: 'Checklist', group: 'Cards', w: .74, color: '#22c55e', fields: [fld('items', 'Items (one per line, x = done)', 'x Clear offer\nx Fast pages\nProof above the fold\nOne call to action')], skins: true,
  draw(c, el, w) { const s = w / 740, k = skin(el), items = String(el.items || '').split('\n').filter(Boolean), h = (60 + items.length * 86) * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 30 * s); c.fill(); ns(c);
    items.forEach((it, i) => { const done = /^x\s/i.test(it), t = done ? it.slice(2) : it, cy = y + 72 * s + i * 86 * s; c.fillStyle = done ? (el.color || '#22c55e') : k.soft; rr(c, x + 34 * s, cy - 24 * s, 48 * s, 48 * s, 12 * s); c.fill();
      if (done) { c.strokeStyle = '#fff'; c.lineWidth = 6 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 46 * s, cy); c.lineTo(x + 56 * s, cy + 10 * s); c.lineTo(x + 72 * s, cy - 10 * s); c.stroke(); }
      c.fillStyle = done ? k.sub : k.fg; F(c, 700, 38 * s); c.fillText(t, x + 106 * s, cy + 2 * s, w - 140 * s); if (done) { const tw = Math.min(c.measureText(t).width, w - 140 * s); c.fillRect(x + 106 * s, cy + 2 * s, tw, 3 * s); } }); return { w, h }; } });
def('progress', { name: 'Progress bar', group: 'Cards', w: .74, color: '#8B7CFF', fields: [fld('label', 'Label', 'Launch progress'), fld('pct', 'Percent', '72')], skins: true,
  draw(c, el, w, o) { const s = w / 740, k = skin(el), h = 170 * s, x = -w / 2, y = -h / 2, p = clamp((+el.pct || 0) / 100) * (o.t == null ? 1 : E.out3(o.t / 1.2)); c.fillStyle = k.bg; rr(c, x, y, w, h, 30 * s); c.fill(); ns(c);
    c.fillStyle = k.fg; F(c, 800, 36 * s); c.fillText(el.label, x + 36 * s, y + 52 * s, w - 200 * s); c.textAlign = 'right'; c.fillText(Math.round(p * 100) + '%', w / 2 - 36 * s, y + 52 * s); c.fillStyle = k.soft; rr(c, x + 36 * s, y + 100 * s, w - 72 * s, 36 * s, 18 * s); c.fill(); c.fillStyle = el.color || '#8B7CFF'; rr(c, x + 36 * s, y + 100 * s, Math.max(36 * s, (w - 72 * s) * p), 36 * s, 18 * s); c.fill(); return { w, h }; } });
def('steps', { name: 'Step counter', group: 'Cards', w: .5, color: '#ffffff', fields: [fld('n', 'Step', '2'), fld('of', 'Of', '5'), fld('label', 'Label', 'STEP')],
  draw(c, el, w) { const s = w / 500, n = Math.max(1, +el.of || 5), cur = clamp(+el.n || 1, 1, n), col = el.color || '#fff', h = 120 * s; c.fillStyle = col; c.textAlign = 'center'; F(c, 900, 44 * s); c.fillText(`${String(el.label).toUpperCase()} ${cur} / ${n}`, 0, -22 * s);
    const gw = 20 * s, tot = n * 50 * s - gw; for (let i = 0; i < n; i++) { c.globalAlpha = i < cur ? 1 : .35; rr(c, -tot / 2 + i * 50 * s, 26 * s, 30 * s, 14 * s, 7 * s); c.fill(); } return { w, h }; } });
def('sticky', { name: 'Sticky note', group: 'Cards', w: .5, color: '#FFE97A', fields: [fld('text', 'Note', "don't forget:\nship it friday")],
  draw(c, el, w) { const h = w, x = -w / 2, y = -h / 2, col = el.color || '#FFE97A'; c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h * .86); c.lineTo(x + w * .86, y + h); c.lineTo(x, y + h); c.closePath(); c.fill(); ns(c);
    c.fillStyle = 'rgba(0,0,0,.08)'; c.beginPath(); c.moveTo(x + w, y + h * .86); c.lineTo(x + w * .86, y + h * .86); c.lineTo(x + w * .86, y + h); c.closePath(); c.fill();
    c.fillStyle = '#2b2b2b'; F(c, 700, w * .13, 'Caveat'); wrap(c, el.text, w * .82).slice(0, 6).forEach((l, i) => c.fillText(l, x + w * .09, y + w * .17 + i * w * .14)); return { w, h }; } });
def('speech', { name: 'Speech bubble', group: 'Cards', w: .6, color: '#ffffff', fields: [fld('text', 'Text', 'wait, what?!')],
  draw(c, el, w) { const s = w / 600, col = el.color || '#fff'; F(c, 800, 54 * s); const lines = wrap(c, el.text, w - 90 * s), h = (lines.length * 64 + 70) * s, x = -w / 2, y = -h / 2; c.fillStyle = col; rr(c, x, y, w, h, 60 * s); c.fill(); c.beginPath(); c.moveTo(x + w * .2, y + h - 2); c.lineTo(x + w * .12, y + h + 54 * s); c.lineTo(x + w * .36, y + h - 2); c.fill(); ns(c);
    c.fillStyle = ink(col); c.textAlign = 'center'; lines.forEach((l, i) => c.fillText(l, 0, y + 66 * s + i * 64 * s)); return { w, h: h + 54 * s }; } });
def('date', { name: 'Calendar date', group: 'Cards', w: .34, color: '#FF3B30', fields: [fld('month', 'Month', 'DEC'), fld('day', 'Day', '12'), fld('note', 'Note', 'Launch')],
  draw(c, el, w) { const s = w / 340, h = 380 * s, x = -w / 2, y = -h / 2; c.fillStyle = '#fff'; rr(c, x, y, w, h, 40 * s); c.fill(); ns(c); c.save(); rr(c, x, y, w, h, 40 * s); c.clip(); c.fillStyle = el.color || '#FF3B30'; c.fillRect(x, y, w, 100 * s); c.restore();
    c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 800, 50 * s); c.fillText(String(el.month).toUpperCase(), 0, y + 54 * s); c.fillStyle = '#111'; F(c, 800, 170 * s); c.fillText(el.day, 0, y + 214 * s); c.fillStyle = '#8e8e93'; F(c, 700, 34 * s); c.fillText(el.note, 0, y + 320 * s, w - 40 * s); return { w, h }; } });
def('stat', { name: 'Stat', group: 'Cards', w: .6, color: '#5BE36B', fields: [fld('value', 'Value', '+312%'), fld('label', 'Label', 'more booked calls')], skins: true,
  draw(c, el, w, o) { const s = w / 600, k = el.skin ? skin(el) : { bg: '#0f0f12', fg: '#fff', sub: '#a1a1aa' }, h = 280 * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    let v = String(el.value); const m = /^([^\d]*)([\d.,]+)(.*)$/.exec(v); if (m && o.t != null) { const n = parseFloat(m[2].replace(/,/g, '')), q = E.out3(o.t / 1.2); v = m[1] + (Number.isInteger(n) ? Math.round(n * q).toLocaleString() : (n * q).toFixed(1)) + m[3]; }
    c.fillStyle = el.color || '#5BE36B'; c.textAlign = 'center'; F(c, 400, 150 * s, 'Bebas Neue'); c.fillText(v, 0, y + 120 * s, w - 40 * s); c.fillStyle = k.sub; F(c, 700, 36 * s); c.fillText(el.label, 0, y + 222 * s, w - 40 * s); return { w, h }; } });
def('beforeafter', { name: 'Before / After', group: 'Cards', w: .8, fields: [fld('a', 'Left', 'BEFORE'), fld('b', 'Right', 'AFTER')],
  draw(c, el, w) { const s = w / 800, h = 90 * s; F(c, 400, 44 * s, 'Archivo Black'); c.fillStyle = '#111'; rr(c, -w / 2, -h / 2, w / 2, h, 16 * s); c.fill(); c.fillStyle = '#fff'; rr(c, 0, -h / 2, w / 2, h, 16 * s); c.fill(); ns(c);
    c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(String(el.a).toUpperCase(), -w / 4, 3 * s); c.fillStyle = '#111'; c.fillText(String(el.b).toUpperCase(), w / 4, 3 * s); c.fillStyle = '#FF1D67'; c.fillRect(-3 * s, -h / 2 - 20 * s, 6 * s, h + 40 * s); return { w, h }; } });
def('timer', { name: 'Timer', group: 'Cards', w: .44, color: '#FF5A1F', fields: [fld('secs', 'Seconds', '30')],
  draw(c, el, w, o) { const r = w / 2, tot = Math.max(1, +el.secs || 30), left = o.t == null ? tot : Math.max(0, tot - o.t), p = left / tot; c.fillStyle = '#111114'; c.beginPath(); c.arc(0, 0, r, 0, PI * 2); c.fill(); ns(c);
    c.strokeStyle = '#2a2a30'; c.lineWidth = r * .12; c.beginPath(); c.arc(0, 0, r * .82, 0, PI * 2); c.stroke(); c.strokeStyle = el.color || '#FF5A1F'; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r * .82, -PI / 2, -PI / 2 + PI * 2 * p); c.stroke();
    c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 700, r * .42, 'Space Mono'); const mm = Math.floor(left / 60), ss = Math.ceil(left % 60) % 60; c.fillText(`${mm}:${String(ss).padStart(2, '0')}`, 0, r * .04); return { w, h: w }; } });
def('rating', { name: 'Rating', group: 'Cards', w: .62, color: '#FFC83D', fields: [fld('stars', 'Stars (0-5)', '5'), fld('label', 'Label', '“Best website we ever had”')], skins: true,
  draw(c, el, w) { const s = w / 620, k = skin(el), h = 200 * s, x = -w / 2, y = -h / 2, n = clamp(+el.stars || 0, 0, 5); c.fillStyle = k.bg; rr(c, x, y, w, h, 30 * s); c.fill(); ns(c);
    for (let i = 0; i < 5; i++) { const cx = -160 * s + i * 80 * s, cy = y + 70 * s, R = 32 * s; c.fillStyle = i < Math.round(n) ? (el.color || '#FFC83D') : k.soft; c.beginPath(); for (let j = 0; j < 10; j++) { const a = -PI / 2 + j * PI / 5, rr2 = j % 2 ? R * .45 : R; c.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); } c.closePath(); c.fill(); }
    c.fillStyle = k.fg; c.textAlign = 'center'; F(c, 700, 34 * s); c.fillText(el.label, 0, y + 152 * s, w - 50 * s); return { w, h }; } });
def('frame', { name: 'Photo frame', group: 'Cards', w: .6, color: '#ffffff', fields: [fld('caption', 'Caption', 'day 1 vs day 100')],
  draw(c, el, w) { const h = w * 1.18, x = -w / 2, y = -h / 2, col = el.color || '#fff'; c.fillStyle = col; c.fillRect(x, y, w, h); ns(c); c.fillStyle = 'rgba(20,20,24,.85)'; c.fillRect(x + w * .06, y + w * .06, w * .88, w * .88);
    c.fillStyle = ink(col); c.textAlign = 'center'; F(c, 700, w * .085, 'Caveat'); c.fillText(el.caption, 0, y + h - w * .1, w * .85); return { w, h }; } });

/* ---------- Reels & Story UI stickers (original takes on familiar Instagram moments) ---------- */
const emo = (c, ch, x, y, size) => { c.save(); c.font = `${Math.round(size)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, x, y); c.restore(); };
const pill = (c, x, y, w, h, fill) => { c.fillStyle = fill; rr(c, x, y, w, h, h / 2); c.fill(); };
const heartPath = (c, r) => { c.beginPath(); c.moveTo(0, r * .9); c.bezierCurveTo(-r * 1.4, -r * .1, -r * .6, -r * 1.1, 0, -r * .45); c.bezierCurveTo(r * .6, -r * 1.1, r * 1.4, -r * .1, 0, r * .9); c.closePath(); };
const ringAv = (c, x, y, r, label, col = '#5BD6F5') => { c.save(); c.fillStyle = igGrad(c, x - r, x + r); c.beginPath(); c.arc(x, y, r * 1.18, 0, PI * 2); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r * 1.07, 0, PI * 2); c.fill(); c.restore(); avatar(c, x, y, r, label, col); };
def('qa-answer', { name: 'Q&A answer', group: 'Reels', w: .74, fields: [fld('q', 'Question', 'How do I get my first client?'), fld('name', 'Asked by', '@username'), fld('label', 'Label', 'YOU ASKED')], skins: true,
  draw(c, el, w) { const s = w / 740, k = skin(el); F(c, 800, 46 * s); const lines = wrap(c, el.q, w - 90 * s).slice(0, 4), h = (150 + lines.length * 56) * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    F(c, 800, 26 * s); const lw = c.measureText(el.label).width + 56 * s; c.fillStyle = igGrad(c, x + 40 * s, x + 40 * s + lw); rr(c, x + 40 * s, y + 30 * s, lw, 48 * s, 24 * s); c.fill(); c.fillStyle = '#fff'; c.fillText(String(el.label).toUpperCase(), x + 68 * s, y + 55 * s);
    c.fillStyle = k.sub; F(c, 600, 26 * s); c.fillText(el.name, x + 60 * s + lw, y + 55 * s, w - lw - 100 * s); c.fillStyle = k.fg; F(c, 800, 46 * s); lines.forEach((l, i) => c.fillText(l, x + 44 * s, y + 124 * s + i * 56 * s)); return { w, h }; } });
def('ask-pill', { name: 'Ask me pill', group: 'Reels', w: .56, fields: [fld('text', 'Text', 'Ask me anything')],
  draw(c, el, w0) { const s = w0 / 560; F(c, 800, 42 * s); const t = String(el.text), tw = c.measureText(t).width, w = tw + 150 * s, h = 104 * s, x = -w / 2; pill(c, x, -h / 2, w, h, igGrad(c, x, x + w)); ns(c);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 56 * s, 0, 30 * s, 0, PI * 2); c.fill(); c.fillStyle = '#D62976'; F(c, 900, 38 * s); c.textAlign = 'center'; c.fillText('?', x + 56 * s, 2 * s); c.textAlign = 'left'; c.fillStyle = '#fff'; F(c, 800, 42 * s); c.fillText(t, x + 104 * s, 2 * s); return { w, h }; } });
def('poll-result', { name: 'Poll results', group: 'Reels', w: .72, fields: [fld('q', 'Question', 'Do you post every day?'), fld('a', 'Option A', 'Yes'), fld('b', 'Option B', 'Not yet'), fld('pa', 'Option A %', '38')], skins: true,
  draw(c, el, w, o) { const s = w / 720, k = skin(el), h = 340 * s, x = -w / 2, y = -h / 2, pa = clamp((+el.pa || 50) / 100), q = o.t == null ? 1 : E.out3(clamp(o.t / 1.1)); c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    c.fillStyle = k.fg; c.textAlign = 'center'; F(c, 800, 44 * s); c.fillText(el.q, 0, y + 72 * s, w - 60 * s); c.textAlign = 'left';
    [[el.a, pa], [el.b, 1 - pa]].forEach(([t, v], i) => { const by = y + 134 * s + i * 96 * s, bw = w - 72 * s, lead = v >= .5; c.fillStyle = k.soft; rr(c, x + 36 * s, by, bw, 78 * s, 39 * s); c.fill(); c.save(); rr(c, x + 36 * s, by, bw, 78 * s, 39 * s); c.clip(); c.fillStyle = lead ? igGrad(c, x, x + w) : hexA(k.fg === '#ffffff' ? '#ffffff' : '#111111', .12); c.fillRect(x + 36 * s, by, bw * v * q, 78 * s); c.restore();
      c.fillStyle = lead && v * q > .25 ? '#fff' : k.fg; F(c, 800, 36 * s); c.fillText(t, x + 66 * s, by + 40 * s, bw - 160 * s); c.fillStyle = lead && v * q > .92 ? '#fff' : k.fg; c.textAlign = 'right'; c.fillText(Math.round(v * 100 * q) + '%', x + 36 * s + bw - 30 * s, by + 40 * s); c.textAlign = 'left'; }); return { w, h }; } });
def('poll4', { name: 'Poll · 4 options', group: 'Reels', w: .72, fields: [fld('q', 'Question', 'What should I cover next?'), fld('a', 'Option 1', 'Pricing'), fld('b', 'Option 2', 'Finding clients'), fld('c', 'Option 3', 'My tools'), fld('d', 'Option 4', 'Portfolio tips')], skins: true,
  draw(c, el, w) { const s = w / 720, k = skin(el), opts = [el.a, el.b, el.c, el.d].filter(v => String(v || '').trim()), h = (130 + opts.length * 88) * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    c.fillStyle = k.fg; c.textAlign = 'center'; F(c, 800, 42 * s); c.fillText(el.q, 0, y + 66 * s, w - 60 * s); c.textAlign = 'left';
    opts.forEach((t, i) => { const by = y + 116 * s + i * 88 * s; c.fillStyle = k.soft; rr(c, x + 36 * s, by, w - 72 * s, 72 * s, 36 * s); c.fill(); c.strokeStyle = k.line; c.lineWidth = 4 * s; c.beginPath(); c.arc(x + 82 * s, by + 36 * s, 16 * s, 0, PI * 2); c.stroke(); c.fillStyle = k.fg; F(c, 700, 34 * s); c.fillText(t, x + 118 * s, by + 37 * s, w - 190 * s); }); return { w, h }; } });
def('yesno', { name: 'Yes / No', group: 'Reels', w: .7, fields: [fld('q', 'Question', 'Would you try this?'), fld('yes', 'Yes', 'YES'), fld('no', 'No', 'NO')], skins: true,
  draw(c, el, w) { const s = w / 700, k = skin(el), h = 290 * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c); c.fillStyle = k.fg; c.textAlign = 'center'; F(c, 800, 44 * s); c.fillText(el.q, 0, y + 74 * s, w - 60 * s);
    const bw = (w - 108 * s) / 2; [[el.yes, '#22c55e', '👍'], [el.no, '#ef4444', '👎']].forEach(([t, col, e], i) => { const bx = x + 36 * s + i * (bw + 36 * s), by = y + 136 * s; c.fillStyle = col; rr(c, bx, by, bw, 116 * s, 30 * s); c.fill(); emo(c, e, bx + 58 * s, by + 58 * s, 50 * s); c.fillStyle = '#fff'; F(c, 900, 44 * s); c.fillText(String(t).toUpperCase(), bx + bw / 2 + 28 * s, by + 60 * s, bw - 120 * s); }); return { w, h }; } });
def('reactions', { name: 'Quick reactions', group: 'Reels', w: .7, fields: [fld('emojis', 'Emojis', '😍 😂 🔥 👏 😮 😢')], skins: true,
  draw(c, el, w, o) { const s = w / 700, k = skin(el), list = String(el.emojis || '').split(/\s+/).filter(Boolean).slice(0, 8), h = 130 * s, x = -w / 2; pill(c, x, -h / 2, w, h, k.bg); ns(c); const step = (w - 80 * s) / Math.max(1, list.length), t = o.t || 0;
    list.forEach((e, i) => { const bob = Math.max(0, Math.sin(t * 5 - i * .7)) * 14 * s; emo(c, e, x + 40 * s + step * (i + .5), -bob + 4 * s, 70 * s); }); return { w, h }; } });
def('follow', { name: 'Follow card', group: 'Reels', w: .7, color: '#0095F6', fields: [fld('name', 'Name', 'Vinay Juneja'), fld('handle', 'Handle', '@vinayjunejaa'), fld('btn', 'Button', 'Follow')], skins: true,
  draw(c, el, w) { const s = w / 700, k = skin(el), h = 170 * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c); ringAv(c, x + 92 * s, 0, 48 * s, el.name, '#8B7CFF');
    c.fillStyle = k.fg; F(c, 800, 38 * s); c.fillText(el.name, x + 170 * s, -18 * s, w - 410 * s); c.fillStyle = k.sub; F(c, 600, 30 * s); c.fillText(el.handle, x + 170 * s, 26 * s, w - 410 * s);
    F(c, 800, 34 * s); const bw = c.measureText(el.btn).width + 70 * s; c.fillStyle = el.color || '#0095F6'; rr(c, w / 2 - bw - 36 * s, -38 * s, bw, 76 * s, 20 * s); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(el.btn, w / 2 - bw / 2 - 36 * s, 2 * s); return { w, h }; } });
def('like', { name: 'Like heart', group: 'Reels', w: .36, color: '#FF3040', fields: [fld('count', 'Count', '12.4K')],
  draw(c, el, w, o) { const t = o.t, beat = t == null ? 1 : (t < .35 ? E.outBack(clamp(t / .35)) * 1.15 : 1 + Math.max(0, Math.sin((t - .35) * 7)) * .06 * Math.exp(-(t - .35) * .8)), r = w * .36; c.save(); c.translate(0, -w * .08); c.scale(beat, beat); heartPath(c, r); const g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#FF6B81'); g.addColorStop(1, el.color || '#FF3040'); c.fillStyle = g; c.fill(); ns(c); c.restore();
    if (el.count) { c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 900, w * .14); c.fillText(el.count, 0, w * .46); } return { w, h: w * 1.1 }; } });
def('pinned', { name: 'Pinned comment', group: 'Reels', w: .76, fields: [fld('name', 'Name', 'vinayjunejaa'), fld('text', 'Comment', 'Comment “SITE” and I’ll send you the checklist'), fld('note', 'Label', 'Pinned by creator')], skins: true,
  draw(c, el, w) { const s = w / 760, k = skin(el); F(c, 600, 36 * s); const lines = wrap(c, el.text, w - 190 * s).slice(0, 3), h = (120 + lines.length * 46) * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 30 * s); c.fill(); ns(c); avatar(c, x + 70 * s, y + 70 * s, 36 * s, el.name, '#8B7CFF', '#fff');
    c.fillStyle = k.sub; F(c, 600, 26 * s); emo(c, '📌', x + 140 * s, y + 40 * s, 26 * s); c.fillText(el.note, x + 162 * s, y + 40 * s, w - 220 * s); c.fillStyle = k.fg; F(c, 800, 30 * s); c.fillText(el.name, x + 128 * s, y + 80 * s, w - 180 * s); F(c, 500, 36 * s); lines.forEach((l, i) => c.fillText(l, x + 128 * s, y + 126 * s + i * 46 * s)); return { w, h }; } });
def('views', { name: 'View count', group: 'Reels', w: .46, fields: [fld('value', 'Views', '1.2M'), fld('label', 'Label', 'views')],
  draw(c, el, w0, o) { const s = w0 / 460; let v = String(el.value); const m = /^([\d.,]+)(.*)$/.exec(v); if (m && o.t != null) { const n = parseFloat(m[1].replace(/,/g, '')), q = E.out3(clamp(o.t / 1)); v = (Number.isInteger(n) ? Math.round(n * q) : (n * q).toFixed(1)) + m[2]; }
    F(c, 900, 56 * s); const t = v + ' ' + el.label, tw = c.measureText(t).width, w = tw + 150 * s, h = 110 * s, x = -w / 2; pill(c, x, -h / 2, w, h, 'rgba(0,0,0,.62)'); ns(c);
    c.strokeStyle = '#fff'; c.lineWidth = 6 * s; const ex = x + 62 * s; c.beginPath(); c.moveTo(ex - 28 * s, 0); c.quadraticCurveTo(ex, -26 * s, ex + 28 * s, 0); c.quadraticCurveTo(ex, 26 * s, ex - 28 * s, 0); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, 0, 9 * s, 0, PI * 2); c.fill(); c.fillText(t, x + 108 * s, 3 * s); return { w, h }; } });
def('save', { name: 'Save this', group: 'Reels', w: .6, color: '#FFD60A', fields: [fld('text', 'Text', 'Save this for later')],
  draw(c, el, w0) { const s = w0 / 600; F(c, 900, 46 * s); const t = String(el.text), tw = c.measureText(t).width, w = tw + 150 * s, h = 112 * s, x = -w / 2, col = el.color || '#FFD60A'; pill(c, x, -h / 2, w, h, col); ns(c);
    const bx = x + 58 * s; c.fillStyle = ink(col); c.beginPath(); c.moveTo(bx - 18 * s, -30 * s); c.lineTo(bx + 18 * s, -30 * s); c.lineTo(bx + 18 * s, 30 * s); c.lineTo(bx, 16 * s); c.lineTo(bx - 18 * s, 30 * s); c.closePath(); c.fill(); c.fillText(t, x + 100 * s, 3 * s); return { w, h }; } });
def('share', { name: 'Send to a friend', group: 'Reels', w: .74, fields: [fld('text', 'Text', 'Send this to a friend who needs it')], skins: true,
  draw(c, el, w) { const s = w / 740, k = skin(el); F(c, 800, 40 * s); const lines = wrap(c, el.text, w - 200 * s).slice(0, 3), h = Math.max(140, 60 + lines.length * 52) * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    const px = x + 80 * s; c.fillStyle = igGrad(c, px - 40 * s, px + 40 * s); c.beginPath(); c.moveTo(px - 38 * s, -4 * s); c.lineTo(px + 40 * s, -36 * s); c.lineTo(px + 10 * s, 40 * s); c.lineTo(px - 2 * s, 10 * s); c.closePath(); c.fill();
    c.fillStyle = k.fg; lines.forEach((l, i) => c.fillText(l, x + 150 * s, -(lines.length - 1) * 26 * s + i * 52 * s, w - 190 * s)); return { w, h }; } });
def('part', { name: 'Part 1 of 3', group: 'Reels', w: .4, color: '#ffffff', fields: [fld('label', 'Label', 'PART'), fld('n', 'Number', '1'), fld('of', 'Of', '3')],
  draw(c, el, w0) { const s = w0 / 400, col = el.color || '#fff'; F(c, 400, 54 * s, 'Archivo Black'); const t = `${String(el.label).toUpperCase()} ${el.n}`, tw = c.measureText(t).width; F(c, 700, 34 * s); const sub = el.of ? `/ ${el.of}` : '', sw = c.measureText(sub).width, w = tw + sw + 90 * s, h = 100 * s, x = -w / 2;
    c.fillStyle = col; rr(c, x, -h / 2, w, h, 16 * s); c.fill(); ns(c); c.fillStyle = ink(col); F(c, 400, 54 * s, 'Archivo Black'); c.fillText(t, x + 34 * s, 4 * s); F(c, 700, 34 * s); c.globalAlpha *= .6; c.fillText(sub, x + 46 * s + tw, 8 * s); return { w, h }; } });
def('collab', { name: 'Collab tag', group: 'Reels', w: .56, fields: [fld('a', 'You', 'Vinay'), fld('b', 'With', '@partner')],
  draw(c, el, w0) { const s = w0 / 560; F(c, 800, 40 * s); const t = 'with ' + el.b, tw = c.measureText(t).width, w = tw + 200 * s, h = 104 * s, x = -w / 2; pill(c, x, -h / 2, w, h, '#ffffff'); ns(c);
    avatar(c, x + 58 * s, 0, 32 * s, el.a, '#8B7CFF', '#fff'); c.save(); c.strokeStyle = '#fff'; c.lineWidth = 6 * s; c.beginPath(); c.arc(x + 102 * s, 0, 33 * s, 0, PI * 2); c.stroke(); c.restore(); avatar(c, x + 102 * s, 0, 30 * s, el.b, '#FFB547', '#111'); c.fillStyle = '#111'; F(c, 800, 40 * s); c.fillText(t, x + 152 * s, 2 * s); return { w, h }; } });
def('watch', { name: 'Watch till the end', group: 'Reels', w: .6, color: '#FF1D67', fields: [fld('text', 'Text', 'Watch till the end')],
  draw(c, el, w0) { const s = w0 / 600; F(c, 800, 42 * s); const t = String(el.text), tw = c.measureText(t).width, w = tw + 140 * s, h = 104 * s, x = -w / 2, col = el.color || '#FF1D67'; pill(c, x, -h / 2, w, h, col); ns(c);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 54 * s, 0, 28 * s, 0, PI * 2); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(x + 46 * s, -14 * s); c.lineTo(x + 66 * s, 0); c.lineTo(x + 46 * s, 14 * s); c.closePath(); c.fill(); c.fillStyle = ink(col); c.fillText(t, x + 98 * s, 2 * s); return { w, h }; } });
def('product', { name: 'Product tag', group: 'Reels', w: .58, fields: [fld('name', 'Product', 'Website audit'), fld('price', 'Price', '₹2,999')],
  draw(c, el, w0) { const s = w0 / 580; F(c, 800, 38 * s); const nw = c.measureText(el.name).width; F(c, 700, 32 * s); const pw = c.measureText(el.price).width, w = Math.max(nw, pw) + 170 * s, h = 140 * s, x = -w / 2, y = -h / 2; c.fillStyle = 'rgba(255,255,255,.96)'; rr(c, x, y, w, h, 26 * s); c.fill(); ns(c);
    const bx = x + 62 * s; c.fillStyle = '#111'; rr(c, bx - 30 * s, -18 * s, 60 * s, 52 * s, 10 * s); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 6 * s; c.beginPath(); c.arc(bx, -18 * s, 16 * s, PI, 0); c.stroke();
    c.fillStyle = '#111'; F(c, 800, 38 * s); c.fillText(el.name, x + 120 * s, -20 * s); c.fillStyle = '#6b6b70'; F(c, 700, 32 * s); c.fillText(el.price, x + 120 * s, 28 * s); return { w, h }; } });
def('remind', { name: 'Reminder', group: 'Reels', w: .64, color: '#A855F7', fields: [fld('title', 'Title', 'Live Q&A'), fld('when', 'When', 'Sun · 7 PM'), fld('btn', 'Button', 'Remind me')], skins: true,
  draw(c, el, w) { const s = w / 640, k = skin(el), h = 250 * s, x = -w / 2, y = -h / 2, col = el.color || '#A855F7'; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    const bx = x + 80 * s, by = y + 82 * s; c.fillStyle = col; c.beginPath(); c.arc(bx, by, 40 * s, 0, PI * 2); c.fill(); emo(c, '🔔', bx, by + 2 * s, 40 * s); c.fillStyle = k.fg; F(c, 800, 40 * s); c.fillText(el.title, x + 144 * s, by - 16 * s, w - 180 * s); c.fillStyle = k.sub; F(c, 600, 30 * s); c.fillText(el.when, x + 144 * s, by + 26 * s, w - 180 * s);
    c.fillStyle = col; rr(c, x + 36 * s, y + 158 * s, w - 72 * s, 66 * s, 33 * s); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 800, 32 * s); c.fillText(el.btn, 0, y + 192 * s); return { w, h }; } });
def('storybar', { name: 'Story top bar', group: 'Story UI', w: .94, fields: [fld('name', 'Name', 'vinayjunejaa'), fld('ago', 'Time', '2h'), fld('n', 'Slides', '4'), fld('cur', 'Current slide', '2')],
  draw(c, el, w, o) { const s = w / 940, n = clamp(+el.n || 4, 1, 12), cur = clamp(+el.cur || 1, 1, n), h = 150 * s, x = -w / 2, y = -h / 2, g = 10 * s, sw = (w - g * (n - 1)) / n, prog = o.t == null ? .6 : clamp(o.t / Math.max(1, o.d || 5));
    ns(c); for (let i = 0; i < n; i++) { const sx = x + i * (sw + g); c.fillStyle = 'rgba(255,255,255,.38)'; rr(c, sx, y, sw, 7 * s, 3.5 * s); c.fill(); const f = i < cur - 1 ? 1 : i === cur - 1 ? prog : 0; if (f > 0) { c.fillStyle = '#fff'; rr(c, sx, y, sw * f, 7 * s, 3.5 * s); c.fill(); } }
    avatar(c, x + 40 * s, y + 80 * s, 34 * s, el.name, '#8B7CFF', '#fff'); c.fillStyle = '#fff'; F(c, 800, 32 * s); c.fillText(el.name, x + 92 * s, y + 80 * s); const nw = c.measureText(el.name).width; c.globalAlpha *= .7; F(c, 600, 30 * s); c.fillText(el.ago, x + 108 * s + nw, y + 80 * s); c.globalAlpha /= .7;
    c.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(w / 2 - 80 * s + i * 16 * s, y + 80 * s, 4.5 * s, 0, PI * 2); c.fill(); } c.strokeStyle = '#fff'; c.lineWidth = 5 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(w / 2 - 30 * s, y + 66 * s); c.lineTo(w / 2 - 6 * s, y + 92 * s); c.moveTo(w / 2 - 6 * s, y + 66 * s); c.lineTo(w / 2 - 30 * s, y + 92 * s); c.stroke(); return { w, h }; } });
def('ring', { name: 'Story ring', group: 'Story UI', w: .3, fields: [fld('name', 'Name', 'your story')],
  draw(c, el, w) { const r = w * .3; ringAv(c, 0, -w * .1, r, el.name, '#8B7CFF'); c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 600, w * .1); c.fillText(el.name, 0, w * .4, w * 1.2); return { w, h: w }; } });
def('highlight', { name: 'Highlight circle', group: 'Story UI', w: .3, color: '#1E1E22', fields: [fld('emoji', 'Icon', '💼'), fld('label', 'Label', 'Work')],
  draw(c, el, w) { const r = w * .32, cy = -w * .1, col = el.color || '#1E1E22'; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = w * .02; c.beginPath(); c.arc(0, cy, r * 1.12, 0, PI * 2); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(0, cy, r, 0, PI * 2); c.fill(); ns(c); emo(c, el.emoji, 0, cy + 2, r * 1.05);
    c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 600, w * .1); c.fillText(el.label, 0, w * .42, w * 1.2); return { w, h: w }; } });
def('note', { name: 'Note bubble', group: 'Story UI', w: .5, fields: [fld('text', 'Note', 'shipping a new site today ✨'), fld('name', 'Name', 'Vinay')],
  draw(c, el, w) { const s = w / 500; F(c, 600, 34 * s); const lines = wrap(c, el.text, w - 80 * s).slice(0, 3), bh = (40 + lines.length * 42) * s, y0 = -w * .32; c.fillStyle = '#fff'; rr(c, -w / 2, y0 - bh, w, bh, 40 * s); c.fill(); c.beginPath(); c.arc(-w * .12, y0 + 12 * s, 14 * s, 0, PI * 2); c.fill(); c.beginPath(); c.arc(-w * .18, y0 + 38 * s, 8 * s, 0, PI * 2); c.fill(); ns(c);
    c.fillStyle = '#111'; c.textAlign = 'center'; lines.forEach((l, i) => c.fillText(l, 0, y0 - bh + 40 * s + i * 42 * s)); avatar(c, 0, y0 + 120 * s, 70 * s, el.name, '#8B7CFF', '#fff'); return { w, h: w * 1.15 }; } });
def('typing', { name: 'Typing dots', group: 'Story UI', w: .3, color: '#E9E9EB', fields: [],
  draw(c, el, w, o) { const h = w * .48, col = el.color || '#E9E9EB', t = o.t || 0; c.fillStyle = col; rr(c, -w / 2, -h / 2, w, h, h / 2); c.fill(); ns(c); for (let i = 0; i < 3; i++) { const q = (Math.sin(t * 6 - i * .9) + 1) / 2; c.fillStyle = hexA(ink(col), .35 + q * .5); c.beginPath(); c.arc(-w * .2 + i * w * .2, -q * w * .04, w * .06, 0, PI * 2); c.fill(); } return { w, h }; } });
def('voice', { name: 'Voice note', group: 'Story UI', w: .66, color: '#8B5CF6', fields: [fld('len', 'Length', '0:12')],
  draw(c, el, w, o) { const s = w / 660, h = 130 * s, x = -w / 2, col = el.color || '#8B5CF6', t = o.t || 0; pill(c, x, -h / 2, w, h, col); ns(c); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 70 * s, 0, 34 * s, 0, PI * 2); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(x + 60 * s, -16 * s); c.lineTo(x + 84 * s, 0); c.lineTo(x + 60 * s, 16 * s); c.closePath(); c.fill();
    const r = rng(7), bars = 26, bx = x + 128 * s, bwid = w - 260 * s, prog = clamp(t / 3); c.fillStyle = '#fff'; for (let i = 0; i < bars; i++) { const bh = (14 + r() * 50) * s, px = bx + i * bwid / bars; c.globalAlpha = i / bars < prog ? 1 : .5; rr(c, px, -bh / 2, 6 * s, bh, 3 * s); c.fill(); } c.globalAlpha = 1; F(c, 700, 30 * s); c.fillText(el.len, w / 2 - 100 * s, 2 * s); return { w, h }; } });
def('replybar', { name: 'Send message bar', group: 'Story UI', w: .94, fields: [fld('text', 'Placeholder', 'Send message')],
  draw(c, el, w) { const s = w / 940, h = 110 * s, x = -w / 2, bw = w - 220 * s; c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3 * s; rr(c, x, -h / 2, bw, h, h / 2); c.stroke(); ns(c); c.fillStyle = 'rgba(255,255,255,.85)'; F(c, 500, 36 * s); c.fillText(el.text, x + 44 * s, 2 * s, bw - 80 * s);
    c.save(); c.translate(x + bw + 70 * s, 0); c.strokeStyle = '#fff'; c.lineWidth = 5 * s; heartPath(c, 26 * s); c.stroke(); c.restore(); const px = x + bw + 160 * s; c.strokeStyle = '#fff'; c.lineWidth = 5 * s; c.lineJoin = 'round'; c.beginPath(); c.moveTo(px - 26 * s, -4 * s); c.lineTo(px + 26 * s, -26 * s); c.lineTo(px + 6 * s, 28 * s); c.lineTo(px - 2 * s, 8 * s); c.closePath(); c.stroke(); return { w, h }; } });
def('closefriends', { name: 'Close Friends', group: 'Story UI', w: .5, color: '#22C55E', fields: [fld('text', 'Text', 'Close Friends')],
  draw(c, el, w0) { const s = w0 / 500; F(c, 800, 38 * s); const t = String(el.text), tw = c.measureText(t).width, w = tw + 130 * s, h = 92 * s, x = -w / 2, col = el.color || '#22C55E'; pill(c, x, -h / 2, w, h, col); ns(c);
    c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, R = i % 2 ? 11 * s : 25 * s; c.lineTo(x + 52 * s + Math.cos(a) * R, Math.sin(a) * R); } c.closePath(); c.fill(); c.fillText(t, x + 92 * s, 2 * s); return { w, h }; } });
def('profile', { name: 'Profile card', group: 'Story UI', w: .82, fields: [fld('name', 'Name', 'Vinay Juneja'), fld('bio', 'Bio', 'Websites for coaches & creators'), fld('posts', 'Posts', '214'), fld('followers', 'Followers', '18.2K'), fld('following', 'Following', '312')], skins: true,
  draw(c, el, w) { const s = w / 820, k = skin(el), h = 400 * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c); ringAv(c, x + 110 * s, y + 116 * s, 66 * s, el.name, '#8B7CFF');
    [['posts', 'Posts'], ['followers', 'Followers'], ['following', 'Following']].forEach(([key, lab], i) => { const cx = x + 330 * s + i * 170 * s; c.fillStyle = k.fg; c.textAlign = 'center'; F(c, 800, 40 * s); c.fillText(el[key], cx, y + 102 * s); c.fillStyle = k.sub; F(c, 600, 26 * s); c.fillText(lab, cx, y + 146 * s); }); c.textAlign = 'left';
    c.fillStyle = k.fg; F(c, 800, 34 * s); c.fillText(el.name, x + 44 * s, y + 232 * s, w - 88 * s); c.fillStyle = k.sub; F(c, 500, 30 * s); c.fillText(el.bio, x + 44 * s, y + 274 * s, w - 88 * s);
    const bw = (w - 112 * s) / 2; [['Follow', '#0095F6', '#fff'], ['Message', k.soft, k.fg]].forEach(([t, bg, fg], i) => { const bx = x + 44 * s + i * (bw + 24 * s); c.fillStyle = bg; rr(c, bx, y + 312 * s, bw, 62 * s, 16 * s); c.fill(); c.fillStyle = fg; c.textAlign = 'center'; F(c, 800, 30 * s); c.fillText(t, bx + bw / 2, y + 344 * s); }); return { w, h }; } });
def('weather', { name: 'Weather', group: 'Story UI', w: .44, fields: [fld('temp', 'Temperature', '28°'), fld('emoji', 'Icon', '☀️'), fld('place', 'Place', 'Delhi')],
  draw(c, el, w) { const s = w / 440, h = 220 * s, x = -w / 2, y = -h / 2, g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#4FA3FF'); g.addColorStop(1, '#2563EB'); c.fillStyle = g; rr(c, x, y, w, h, 40 * s); c.fill(); ns(c);
    emo(c, el.emoji, x + 96 * s, y + 92 * s, 90 * s); c.fillStyle = '#fff'; F(c, 800, 96 * s); c.fillText(el.temp, x + 170 * s, y + 96 * s, w - 190 * s); F(c, 700, 32 * s); c.globalAlpha *= .9; c.fillText(String(el.place).toUpperCase(), x + 44 * s, y + 182 * s, w - 80 * s); return { w, h }; } });
def('nominate', { name: 'Your turn', group: 'Story UI', w: .7, fields: [fld('title', 'Title', 'Your turn'), fld('text', 'Prompt', 'Share your workspace and tag 3 friends')], skins: true,
  draw(c, el, w) { const s = w / 700, k = skin(el); F(c, 600, 34 * s); const lines = wrap(c, el.text, w - 90 * s).slice(0, 3), h = (210 + lines.length * 44) * s, x = -w / 2, y = -h / 2; c.fillStyle = k.bg; rr(c, x, y, w, h, 34 * s); c.fill(); ns(c);
    ['#FFB547', '#8B7CFF', '#5BD6F5'].forEach((col, i) => { c.save(); c.strokeStyle = k.bg; c.lineWidth = 6 * s; c.beginPath(); c.arc(-50 * s + i * 50 * s, y + 70 * s, 34 * s, 0, PI * 2); c.stroke(); c.restore(); avatar(c, -50 * s + i * 50 * s, y + 70 * s, 32 * s, 'ABC'[i], col, '#111'); });
    c.fillStyle = k.fg; c.textAlign = 'center'; F(c, 900, 46 * s); c.fillText(el.title, 0, y + 150 * s, w - 60 * s); c.fillStyle = k.sub; F(c, 600, 34 * s); lines.forEach((l, i) => c.fillText(l, 0, y + 200 * s + i * 44 * s)); return { w, h }; } });
def('newpost', { name: 'New post', group: 'Story UI', w: .5, color: '#ffffff', fields: [fld('text', 'Text', 'NEW POST'), fld('sub', 'Sub', 'tap to see')],
  draw(c, el, w) { const s = w / 500, h = 220 * s, x = -w / 2, y = -h / 2, col = el.color || '#fff'; c.fillStyle = col; rr(c, x, y, w, h, 30 * s); c.fill(); ns(c); c.fillStyle = igGrad(c, x, x + w); rr(c, x + 26 * s, y + 26 * s, 96 * s, 96 * s, 22 * s); c.fill(); emo(c, '✨', x + 74 * s, y + 76 * s, 50 * s);
    c.fillStyle = ink(col); F(c, 400, 46 * s, 'Archivo Black'); c.fillText(String(el.text).toUpperCase(), x + 146 * s, y + 76 * s, w - 170 * s); F(c, 700, 30 * s); c.globalAlpha *= .6; c.fillText(el.sub + '  →', x + 30 * s, y + 176 * s, w - 60 * s); return { w, h }; } });
def('tip', { name: 'Pro tip', group: 'Cards', w: .74, color: '#FFD60A', fields: [fld('label', 'Label', 'PRO TIP'), fld('text', 'Tip', 'Put your offer in the first line of your bio.')], skins: true,
  draw(c, el, w) { const s = w / 740, k = el.skin ? skin(el) : { bg: '#111114', fg: '#fff', sub: '#a1a1aa' }; F(c, 700, 40 * s); const lines = wrap(c, el.text, w - 90 * s).slice(0, 4), h = (130 + lines.length * 52) * s, x = -w / 2, y = -h / 2, col = el.color || '#FFD60A'; c.fillStyle = k.bg; rr(c, x, y, w, h, 30 * s); c.fill(); ns(c);
    emo(c, '💡', x + 64 * s, y + 58 * s, 46 * s); c.fillStyle = col; F(c, 900, 30 * s); c.fillText(String(el.label).toUpperCase(), x + 100 * s, y + 58 * s); c.fillStyle = k.fg; F(c, 700, 40 * s); lines.forEach((l, i) => c.fillText(l, x + 44 * s, y + 118 * s + i * 52 * s)); return { w, h }; } });
def('mythfact', { name: 'Myth vs Fact', group: 'Cards', w: .78, fields: [fld('myth', 'Myth', 'You need 10K followers to get clients'), fld('fact', 'Fact', 'You need a clear offer and a way to book')],
  draw(c, el, w) { const s = w / 780; F(c, 700, 36 * s); const a = wrap(c, el.myth, w - 190 * s).slice(0, 3), b = wrap(c, el.fact, w - 190 * s).slice(0, 3), ha = (60 + a.length * 46) * s, hb = (60 + b.length * 46) * s, h = ha + hb + 20 * s, x = -w / 2, y = -h / 2;
    [[a, ha, y, '#2a1416', '#ef4444', '✕', 'MYTH'], [b, hb, y + ha + 20 * s, '#0f2418', '#22c55e', '✓', 'FACT']].forEach(([ls, hh, yy, bg, col, mark, lab]) => { c.fillStyle = bg; rr(c, x, yy, w, hh, 26 * s); c.fill(); ns(c); c.fillStyle = col; c.beginPath(); c.arc(x + 64 * s, yy + 52 * s, 28 * s, 0, PI * 2); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; F(c, 900, 32 * s); c.fillText(mark, x + 64 * s, yy + 53 * s); c.textAlign = 'left';
      c.fillStyle = col; F(c, 900, 24 * s); c.fillText(lab, x + 114 * s, yy + 38 * s); c.fillStyle = '#fff'; F(c, 700, 36 * s); ls.forEach((l, i) => c.fillText(l, x + 114 * s, yy + 78 * s + i * 46 * s)); }); return { w, h }; } });

const STICKER_GROUPS = ['Interactive', 'Reels', 'Story UI', 'Graphics', 'Cards'];
function stickerDefaults(k) { const d = ST[k]; if (!d) return {}; const o = { type: k, w: d.w, color: d.color || '', skin: '', rot: 0, opacity: 1, shadow: .28, anim: 'pop', out: 'none', idle: 'none' }; for (const [f, , v] of d.fields) o[f] = v; return o; }
/* Stickers get real depth: drawn once into a scratch layer, then composited with three stacked shadows
   (tight contact, key, wide ambient) — the layered-shadow technique, instead of one hard drop shadow. */
let SL = null, SM = null, SB = null;
const sized = (cv, w, h) => (cv && cv.width >= w && cv.height >= h) ? cv : ((typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(Math.max(w, cv ? cv.width : 0), Math.max(h, cv ? cv.height : 0)) : Object.assign(document.createElement('canvas'), { width: Math.max(w, cv ? cv.width : 0), height: Math.max(h, cv ? cv.height : 0) }));
const scratch = c => { const w = c.canvas.width, h = c.canvas.height; if (!SL || SL.width !== w || SL.height !== h) SL = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); return SL; };
function drawSticker(c, el, o) {
  const d = ST[el.type]; if (!d) return null; const B = base(o), w = (el.w ?? d.w) * B, cx = el.x * o.W, cy = el.y * o.H, A = anim(el, o.t, o.d);
  const sh = el.shadow ?? .28, alpha = clamp((el.opacity ?? 1) * A.a), layered = sh > 0 && c.canvas && c.getTransform && alpha > .003;
  const X = layered ? scratch(c).getContext('2d') : c;
  X.save(); if (layered) X.setTransform(c.getTransform());
  X.translate(cx + A.dx * B, cy + A.dy * B); X.rotate(((el.rot || 0) + A.rot) * PI / 180); X.scale(A.sx * (el.flip ? -1 : 1), A.sy);
  if (!layered) { X.globalAlpha *= alpha; if (A.blur > .3) X.filter = `blur(${A.blur.toFixed(1)}px)`; if (sh > 0) { X.shadowColor = `rgba(0,0,0,${sh})`; X.shadowBlur = 30 * w / 700; X.shadowOffsetY = 8 * w / 700; } }
  X.textBaseline = 'middle'; X.textAlign = 'left'; let r; const M = layered ? X.getTransform() : null;
  try { r = d.draw(X, Object.assign({}, el, { color: el.color || d.color || '' }), w, o) || { w, h: w * .3 }; } catch (e) { r = { w, h: w * .3 }; }
  X.restore();
  if (layered) {
    const pts = [[-r.w / 2, -r.h / 2], [r.w / 2, -r.h / 2], [r.w / 2, r.h / 2], [-r.w / 2, r.h / 2]].map(([x, y]) => M.transformPoint({ x, y })), ds = Math.hypot(M.a, M.b) / Math.max(.001, Math.abs(A.sx)) || 1;
    const pad = 24 * ds * w / 700 + A.blur * 3 + 6, cw = c.canvas.width, ch = c.canvas.height;
    const x0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p.x)) - pad)), y0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p.y)) - pad)), x1 = Math.min(cw, Math.ceil(Math.max(...pts.map(p => p.x)) + pad)), y1 = Math.min(ch, Math.ceil(Math.max(...pts.map(p => p.y)) + pad));
    if (x1 > x0 && y1 > y0) {
      /* three soft shadows (contact, mid, ambient). The two wide ones are blurred at quarter resolution — identical to the eye,
         ~16x cheaper, which keeps CPU renders fast. */
      const k = ds * w / 700, bw = x1 - x0, bh = y1 - y0, ab = A.blur > .3 ? A.blur * ds : 0;
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
      const base = c.globalAlpha * alpha;
      for (const [oy, br, a, q] of [[1.5, 3, .55, 1], [8, 16, .5, 4], [24, 46, .42, 4]]) {
        const bl = br * k + ab, m = Math.ceil(bl * 2 / q + 2), sw = Math.max(1, Math.ceil(bw / q)), shh = Math.max(1, Math.ceil(bh / q));
        SM = sized(SM, sw + m * 2, shh + m * 2); SB = sized(SB, sw + m * 2, shh + m * 2);
        const g = SM.getContext('2d'), hb = SB.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.filter = 'none'; g.drawImage(SL, x0, y0, bw, bh, m, m, sw, shh);
        g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, sw + m * 2, shh + m * 2); g.globalCompositeOperation = 'source-over';
        hb.setTransform(1, 0, 0, 1, 0, 0); hb.globalCompositeOperation = 'copy'; hb.filter = `blur(${(bl / q).toFixed(2)}px)`; hb.drawImage(SM, 0, 0, sw + m * 2, shh + m * 2, 0, 0, sw + m * 2, shh + m * 2); hb.filter = 'none'; hb.globalCompositeOperation = 'source-over';
        c.globalAlpha = base * sh * a; c.imageSmoothingQuality = 'high';
        c.drawImage(SB, 0, 0, sw + m * 2, shh + m * 2, x0 - m * q, y0 - m * q + oy * k, (sw + m * 2) * q, (shh + m * 2) * q);
      }
      c.globalAlpha = base; if (ab) c.filter = `blur(${ab.toFixed(1)}px)`;
      c.drawImage(SL, x0, y0, bw, bh, x0, y0, bw, bh); c.restore();
      X.save(); X.setTransform(1, 0, 0, 1, 0, 0); X.clearRect(x0, y0, bw, bh); X.restore();
    }
  }
  return aabb(cx, cy, -r.w / 2, -r.h / 2, r.w, r.h, el.rot);
}

/* thumbnails: draws an item into a small canvas for pickers */
let thumbCv = null;
function thumb(canvas, item, bg = '#1b1b21', t) {
  if (!thumbCv) { thumbCv = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(1400, 1400) : Object.assign(document.createElement('canvas'), { width: 1400, height: 1400 }); }
  const x = thumbCv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 1400, 1400); const o = { W: 1400, H: 1400, base: 1080, t, accent: '#FEBB22' }; let b;
  if (item.kind === 'text') b = drawText(x, Object.assign({}, TEXT_DEFAULTS, item.s, { x: .5, y: .5, rot: item.s.rot || 0, anim: t == null ? 'none' : item.s.anim, out: 'none', idle: 'none' }), o);
  else b = drawSticker(x, Object.assign(stickerDefaults(item.key), { x: .5, y: .5, anim: 'none', id: 'thumb' }), o);
  const c = canvas.getContext('2d'), cw = canvas.width, ch = canvas.height; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = bg; c.fillRect(0, 0, cw, ch); if (!b) return;
  const pad = .12, sc = Math.min(cw * (1 - pad * 2) / b.w, ch * (1 - pad * 2) / b.h, cw / 300), dw = b.w * sc, dh = b.h * sc;
  c.imageSmoothingQuality = 'high'; c.drawImage(thumbCv, b.x, b.y, b.w, b.h, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
}

G.ReelKit = { aabb, FONTS, loadFonts, fontOf, fstr, TEXT_DEFAULTS, BGS, FILLS, CASES, ANIMS, OUTS, IDLES, PRESETS, STICKERS: ST, STICKER_GROUPS, stickerDefaults, drawText, drawSticker, anim, thumb, hexA, ink };
})(typeof window !== 'undefined' ? window : self);
