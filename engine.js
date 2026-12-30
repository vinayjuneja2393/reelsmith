/* Reelsmith engine — original effects engine for vertical talking-head reels.
   Same file powers the in-browser editor and the headless renderer. */
(function (G) {
'use strict';
let W = 1080, H = 1920;

/* ---------- utils ---------- */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
/* cubic-bezier easing, sampled once into a lookup table (same curves as CSS) */
function bezier(x1, y1, x2, y2) {
  const N = 256, xs = new Float32Array(N + 1), ys = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; xs[i] = 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t; ys[i] = 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t; }
  return t => { t = clamp(t); if (t <= 0) return 0; if (t >= 1) return 1; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] < t) lo = m; else hi = m; } const f = (t - xs[lo]) / ((xs[hi] - xs[lo]) || 1); return ys[lo] + (ys[hi] - ys[lo]) * f; };
}
/* Motion system: strong deceleration for anything arriving (quint-out), a decisive ease-in-out for on-screen moves,
   gentle overshoot only. Cubic curves read as sluggish and cheap; these match pro motion-design defaults. */
const E = {
  out3: bezier(.23, 1, .32, 1),        // entrances / settles (quint-out)
  in3: t => Math.pow(clamp(t), 3),     // exits accelerate away
  io3: bezier(.77, 0, .175, 1),        // on-screen moves (quart in-out)
  expo: bezier(.16, 1, .3, 1),         // snappiest settle
  outBack: t => { t = clamp(t); const c = 1.45; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  spring: t => { t = Math.max(0, t); return 1 - Math.exp(-7 * t) * Math.cos(11 * t); },
};
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function mkCanvas(w = W, h = H) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
/* in/out envelope: rises over a seconds, falls over b seconds at the end */
function env(k, a = .25, b = .25) { return Math.min(a > 0 ? clamp(k.t / a) : 1, b > 0 ? clamp((k.d - k.t) / b) : 1); }
function font(size, fam = 'Inter', weight = 800, style = '') { return `${style} ${weight} ${Math.round(size)}px "${fam}"`.trim(); }
function wrapLines(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
    }
    out.push(line);
  }
  return out;
}
function fitFont(ctx, lines, fam, weight, maxW, maxSize, minSize = 30) {
  let s = maxSize;
  for (; s > minSize; s -= 4) { ctx.font = font(s, fam, weight); if (lines.every(l => ctx.measureText(l).width <= maxW)) break; }
  return s;
}
function hexA(hex, a) { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }

/* ---------- fonts ---------- */
async function loadFonts(base = 'vendor/fonts/') {
  const list = [
    ['Inter', 'inter-latin-500-normal.woff2', '500'], ['Inter', 'inter-latin-700-normal.woff2', '700'],
    ['Inter', 'inter-latin-800-normal.woff2', '800'], ['Inter', 'inter-latin-900-normal.woff2', '900'],
    ['Anton', 'anton-latin-400-normal.woff2', '400'], ['Caveat', 'caveat-latin-700-normal.woff2', '700'],
    ['Instrument Serif', 'instrument-serif-latin-400-normal.woff2', '400'],
    ['Instrument Serif', 'instrument-serif-latin-400-italic.woff2', '400', 'italic'],
    ['Space Mono', 'space-mono-latin-700-normal.woff2', '700'], ['Playfair Display', 'playfair-display-latin-900-normal.woff2', '900'], ['Playfair Display', 'playfair-display-latin-400-italic.woff2', '400', 'italic'],
    ['Kaushan Script', 'kaushan-script-latin-400-normal.woff2', '400'], ['Unbounded', 'unbounded-latin-800-normal.woff2', '800'], ['Bebas Neue', 'bebas-neue-latin-400-normal.woff2', '400'],
  ];
  const fontSet = (typeof document !== 'undefined') ? document.fonts : self.fonts;
  await Promise.all(list.map(async ([fam, file, weight, style]) => {
    try {
      const buf = await (await fetch(base + file)).arrayBuffer();
      const f = new FontFace(fam, buf, { weight, style: style || 'normal' });
      await f.load(); fontSet.add(f);
    } catch (e) { console.warn('font', file, e); }
  }));
}

/* ---------- shared textures ---------- */
const TEX = {};
function grainTiles() {
  if (TEX.grain) return TEX.grain;
  TEX.grain = [0, 1, 2, 3].map(i => {
    const c = mkCanvas(256, 256), x = c.getContext('2d'), d = x.createImageData(256, 256), r = rng(i + 7);
    for (let p = 0; p < d.data.length; p += 4) { const v = 128 + (r() - .5) * 200; d.data[p] = d.data[p + 1] = d.data[p + 2] = v; d.data[p + 3] = 255; }
    x.putImageData(d, 0, 0); return c;
  });
  return TEX.grain;
}
function paperTex(w, h, tint = '#f3eee2', seed = 3) {
  const key = `paper${w}x${h}${tint}${seed}`; if (TEX[key]) return TEX[key];
  const c = mkCanvas(w, h), x = c.getContext('2d'); x.fillStyle = tint; x.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < w * h / 90; i++) { x.fillStyle = `rgba(80,60,30,${r() * .05})`; x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(120,100,60,${r() * .04})`; x.lineWidth = 1; x.beginPath(); const y = r() * h; x.moveTo(0, y); x.bezierCurveTo(w * .3, y + (r() - .5) * 40, w * .6, y + (r() - .5) * 40, w, y + (r() - .5) * 30); x.stroke(); }
  return (TEX[key] = c);
}

/* ---------- drawing helpers ---------- */
function coverRect(sw, sh, dw, dh, fx = .5, fy = .5) {
  const s = Math.max(dw / sw, dh / sh), w = sw * s, h = sh * s;
  return { x: (dw - w) * fx, y: (dh - h) * fy, w, h, s };
}
function drawCover(ctx, img, x, y, w, h, fx = .5, fy = .5) {
  const sw = img.videoWidth || img.width, sh = img.videoHeight || img.height; if (!sw) return;
  const r = coverRect(sw, sh, w, h, fx, fy);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.drawImage(img, x + r.x, y + r.y, r.w, r.h); ctx.restore();
}
function shadowed(ctx, blur, oy, a, fn) { ctx.save(); ctx.shadowColor = `rgba(0,0,0,${a})`; ctx.shadowBlur = blur; ctx.shadowOffsetY = oy; fn(); ctx.restore(); }
function strokeText(ctx, txt, x, y, sw, stroke = '#000', fill = '#fff') {
  if (sw > 0) { ctx.lineJoin = 'round'; ctx.miterLimit = 2; ctx.lineWidth = sw; ctx.strokeStyle = stroke; ctx.strokeText(txt, x, y); }
  ctx.fillStyle = fill; ctx.fillText(txt, x, y);
}
function rgbSplit(ctx, src, off, tmp) {
  const t = tmp.getContext('2d');
  t.globalCompositeOperation = 'copy'; t.drawImage(src, -Math.abs(off) * .5 + off * .5, 0, W + Math.abs(off) * 2, H); t.globalCompositeOperation = 'multiply'; t.fillStyle = '#f00'; t.fillRect(0, 0, W, H);
  t.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#0ff'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'screen'; ctx.drawImage(tmp, 0, 0); ctx.restore();
}
function drawHeart(ctx, x, y, s, fill) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 32, s / 32); ctx.beginPath();
  ctx.moveTo(16, 29); ctx.bezierCurveTo(-8, 14, 2, -4, 16, 7); ctx.bezierCurveTo(30, -4, 40, 14, 16, 29); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } else { ctx.lineWidth = 3; ctx.stroke(); } ctx.restore();
}
function cursorPath(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 34); ctx.lineTo(8, 26); ctx.lineTo(14, 40); ctx.lineTo(20, 37); ctx.lineTo(14, 24); ctx.lineTo(25, 24); ctx.closePath();
  ctx.fillStyle = '#111'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill(); ctx.restore();
}
function jagged(seed, n, amp) { const r = rng(seed); const pts = []; for (let i = 0; i <= n; i++) pts.push((r() - .5) * 2 * amp * (i % 2 ? 1 : .55)); return pts; }

/* ---------- caption grouping ---------- */
function groupWords(words, maxWords = 3, maxChars = 18) {
  const groups = []; let cur = [];
  const flush = () => { if (cur.length) groups.push({ words: cur, s: cur[0].s, e: cur[cur.length - 1].e }); cur = []; };
  for (let i = 0; i < words.length; i++) {
    const w = words[i], prev = cur[cur.length - 1];
    const chars = cur.reduce((a, b) => a + b.w.length + 1, 0) + w.w.length;
    if (prev && (cur.length >= maxWords || chars > maxChars || w.s - prev.e > .45)) flush();
    cur.push(w);
    if (/[.!?,;:]$/.test(w.w)) flush();
  }
  flush();
  for (let i = 0; i < groups.length; i++) { const nx = groups[i + 1]; groups[i].end = nx ? Math.min(nx.s, groups[i].e + .6) : groups[i].e + .6; }
  return groups;
}

/* =====================================================================
   EFFECT REGISTRY
   stage: pre (flags/camera) · bg · behind · front · wrap · top · post
   k = {t: seconds since start, d: duration, u: 0..1}
   ===================================================================== */
const P = (type, def, label, extra = {}) => Object.assign({ type, def, label }, extra);
const POS = P('select', 'low', 'Position', { options: ['high', 'mid', 'low'] });
const posY = p => ({ high: .2, mid: .5, low: .72 })[p] ?? .72;

const FX = {};
function def(id, o) { o.id = id; FX[id] = o; }

/* ---------------- TEXT ---------------- */
const CAP_STYLES = ['bold', 'boxed', 'clean', 'serif', 'karaoke', 'neon', 'outline', 'highlight', 'bubble', 'hormozi', 'minimal', 'gradient'];
const CAP_BASE = { bold: 88, boxed: 86, clean: 74, serif: 104, karaoke: 84, neon: 86, outline: 94, highlight: 82, bubble: 62, hormozi: 116, minimal: 56, gradient: 92 };
def('pop-captions', {
  name: 'Captions', cat: 'Text', dur: 0, desc: 'Word-by-word captions from your speech in 12 styles; the spoken word lights up.',
  params: {
    style: P('select', 'bold', 'Style', { options: CAP_STYLES }), anim: P('select', 'pop', 'Animation', { options: ['pop', 'bounce', 'slide', 'fade', 'none'] }),
    font: P('select', 'auto', 'Font', { options: ['auto', 'Inter', 'Anton', 'Serif', 'Hand'] }), size: P('range', 1, 'Size', { min: .5, max: 1.8, step: .05 }),
    y: P('range', .72, 'Height', { min: .08, max: .92, step: .01 }), words: P('number', 3, 'Words per line', { min: 1, max: 8 }),
    color: P('color', '#ffffff', 'Text colour'), hi: P('color', '', 'Highlight colour'), upper: P('bool', true, 'Uppercase'),
  },
  top(ctx, p, k, env, f) {
    const words = env.words; if (!words || !words.length) return;
    const st = CAP_STYLES.includes(p.style) ? p.style : 'bold', nW = st === 'hormozi' ? Math.min(2, +p.words || 2) : Math.max(1, +p.words || 3);
    const key = 'g' + nW; env.cache[key] = env.cache[key] || groupWords(words, nW, nW * 7);
    const t = env.time, g = env.cache[key].find(g => t >= g.s && t < g.end); if (!g) return;
    const hi = p.hi || env.accent, col = p.color || '#fff', U = Math.min(W, H) / 1080;
    let yF = p.y; if (f && f.params && f.params.y === undefined && f.params.pos) yF = posY(f.params.pos);
    const lowerStyles = ['clean', 'serif', 'minimal', 'bubble'];
    const upper = (f && f.params && f.params.upper !== undefined) ? p.upper : (p.upper && !lowerStyles.includes(st));
    const fontSel = p.font === 'auto' ? ({ serif: 'Serif', hormozi: 'Inter' }[st] || 'Inter') : p.font;
    const fam = { Inter: 'Inter', Anton: 'Anton', Serif: 'Instrument Serif', Hand: 'Caveat' }[fontSel] || 'Inter';
    const wt = fam === 'Inter' ? (st === 'minimal' ? 700 : st === 'clean' || st === 'bubble' ? 800 : 900) : fam === 'Caveat' ? 700 : 400, sty = fam === 'Instrument Serif' ? 'italic' : '';
    let size = CAP_BASE[st] * p.size * U * (fam === 'Caveat' ? 1.25 : 1);
    const toks = g.words.map(w => st === 'minimal' ? w.w.toLowerCase() : upper ? w.w.toUpperCase() : w.w);
    const setF = () => { ctx.font = font(size, fam, wt, sty); };
    setF(); let gap = size * (st === 'boxed' || st === 'highlight' ? .5 : .36);
    let widths = toks.map(x => ctx.measureText(x).width), total = widths.reduce((a, b) => a + b, 0) + gap * (toks.length - 1);
    const maxW = W * .86; if (total > maxW) { size *= maxW / total; gap *= maxW / total; setF(); widths = toks.map(x => ctx.measureText(x).width); total = widths.reduce((a, b) => a + b, 0) + gap * (toks.length - 1); }
    const y = H * yF; let x = (W - total) / 2;
    const ga = clamp((t - g.s) / .14), ge = E.out3(ga);
    ctx.save(); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    if (p.anim === 'fade' || st === 'minimal') ctx.globalAlpha = ge;
    else ctx.globalAlpha = clamp(ga * 3);
    if (p.anim === 'slide') ctx.translate(0, (1 - ge) * 46 * U);
    if (p.anim === 'pop' || p.anim === 'bounce') { const sc = p.anim === 'bounce' ? .7 + .3 * E.spring(ga * 1.4) : .88 + .12 * ge; ctx.translate(W / 2, y); ctx.scale(sc, sc); ctx.translate(-W / 2, -y); }
    if (st === 'bubble') { const padX = size * .7, bh = size * 1.75; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 30 * U; ctx.shadowOffsetY = 8 * U; ctx.fillStyle = '#fff'; rr(ctx, x - padX, y - bh / 2, total + padX * 2, bh, bh / 2); ctx.fill(); ctx.restore(); }
    toks.forEach((tok, i) => {
      const w = g.words[i], isLast = i === toks.length - 1, active = t >= w.s && (t < w.e + .05 || (isLast && t < g.end)), spoken = t >= w.e;
      let pop = 1; if (active && p.anim === 'pop') pop = 1 + .14 * (1 - E.out3((t - w.s) / .18)); if (active && p.anim === 'bounce') pop = 1 + .2 * Math.max(0, 1 - E.spring((t - w.s) / .3));
      if (st === 'hormozi' && active) pop *= 1.08;
      const ww = widths[i], cx = x + ww / 2;
      ctx.save(); ctx.translate(cx, y); ctx.scale(pop, pop); const lx = -ww / 2;
      switch (st) {
        case 'bold': strokeText(ctx, tok, lx, 0, size * .16, '#000', active ? hi : col); break;
        case 'boxed': if (active) { ctx.fillStyle = hi; rr(ctx, lx - size * .2, -size * .62, ww + size * .4, size * 1.18, size * .2); ctx.fill(); ctx.fillStyle = '#0b0b0b'; ctx.fillText(tok, lx, 0); } else strokeText(ctx, tok, lx, 0, size * .16, '#000', col); break;
        case 'clean': ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24 * U; ctx.shadowOffsetY = 4 * U; ctx.fillStyle = active ? hi : col; ctx.fillText(tok, lx, 0); break;
        case 'serif': ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 24 * U; ctx.fillStyle = col; ctx.globalAlpha *= active ? 1 : .62; ctx.fillText(tok, lx, 0); break;
        case 'karaoke': {
          const prog = spoken ? 1 : active ? clamp((t - w.s) / Math.max(.05, w.e - w.s)) : 0;
          strokeText(ctx, tok, lx, 0, size * .12, 'rgba(0,0,0,.85)', hexA(col.length === 7 ? col : '#ffffff', .55));
          if (prog > 0) { ctx.save(); ctx.beginPath(); ctx.rect(lx - 4, -size, (ww + 8) * prog, size * 2); ctx.clip(); ctx.fillStyle = hi; ctx.fillText(tok, lx, 0); ctx.restore(); }
          break; }
        case 'neon': ctx.shadowColor = hi; ctx.shadowBlur = (active ? 46 : 22) * U; ctx.fillStyle = active ? '#fff' : hexA(col.length === 7 ? col : '#ffffff', .9); ctx.fillText(tok, lx, 0); ctx.fillText(tok, lx, 0); if (active) { ctx.shadowBlur = 90 * U; ctx.fillText(tok, lx, 0); } break;
        case 'outline': ctx.lineJoin = 'round'; ctx.lineWidth = size * .055; ctx.strokeStyle = active ? hi : col; if (active) { ctx.fillStyle = hi; ctx.fillText(tok, lx, 0); } ctx.strokeText(tok, lx, 0); break;
        case 'highlight': if (active) { ctx.fillStyle = hi; ctx.beginPath(); ctx.moveTo(lx - size * .18, -size * .5); ctx.lineTo(lx + ww + size * .22, -size * .56); ctx.lineTo(lx + ww + size * .16, size * .52); ctx.lineTo(lx - size * .24, size * .48); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#0b0b0b'; ctx.fillText(tok, lx, size * .03); } else { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 20 * U; ctx.fillStyle = col; ctx.fillText(tok, lx, 0); } break;
        case 'bubble': ctx.fillStyle = active ? hi : '#111'; ctx.fillText(tok, lx, 0); if (active) { ctx.fillRect(lx, size * .5, ww, size * .08); } break;
        case 'hormozi': { const c2 = active ? (i % 2 ? '#3ee26c' : hi) : col; ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowOffsetY = 8 * U; ctx.shadowBlur = 0; strokeText(ctx, tok, lx, 0, size * .2, '#000', c2); break; }
        case 'minimal': ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 16 * U; ctx.fillStyle = col; ctx.fillText(tok, lx, 0); break;
        case 'gradient': if (active) { const gr = ctx.createLinearGradient(lx, -size / 2, lx + ww, size / 2); gr.addColorStop(0, hi); gr.addColorStop(1, '#ff1d67'); strokeText(ctx, tok, lx, 0, size * .14, '#000', gr); } else strokeText(ctx, tok, lx, 0, size * .14, '#000', col); break;
      }
      ctx.restore(); x += ww + gap;
    });
    ctx.restore();
  }
});

def('slam-title', {
  name: 'Slam Title', cat: 'Text', dur: 1.6, desc: 'Huge headline slams onto the screen with a hit of shake.',
  params: { text: P('text', 'THIS CHANGED\nEVERYTHING', 'Text'), pos: P('select', 'mid', 'Position', { options: ['high', 'mid', 'low'] }), color: P('color', '#ffffff', 'Color') },
  camera(cam, p, k) { if (k.t < .22) { const a = (1 - k.t / .22) * 26, r = rng(Math.floor(k.t * 60) + 1); cam.dx += (r() - .5) * a; cam.dy += (r() - .5) * a; } },
  front(ctx, p, k, env) {
    const lines = String(p.text).toUpperCase().split('\n');
    const size = Math.min(fitFont(ctx, lines, 'Anton', 400, W * .88, 260), 260);
    const inS = 1 + 1.3 * (1 - E.out3(k.t / .2)), out = clamp((k.d - k.t) / .2);
    ctx.save(); ctx.globalAlpha = clamp(k.t / .06) * out; ctx.font = font(size, 'Anton', 400); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const y0 = H * posY(p.pos) - (lines.length - 1) * size * .5;
    ctx.translate(W / 2, y0); ctx.scale(inS * (.9 + .1 * out), inS * (.9 + .1 * out));
    lines.forEach((l, i) => { shadowed(ctx, 40, 10, .5, () => strokeText(ctx, l, 0, i * size * 1.02, 0, null, p.color)); });
    ctx.restore();
  }
});

def('behind-me', {
  name: 'Behind Me', cat: 'Text', dur: 2.5, mask: true, desc: 'Giant word sits behind you — you stand in front of the text.',
  params: { text: P('text', 'DESIGN', 'Text'), y: P('range', .28, 'Height', { min: .1, max: .7, step: .01 }), color: P('color', '#ffffff', 'Color'), outline: P('bool', false, 'Outline only') },
  behind(ctx, p, k, env) {
    const lines = String(p.text).toUpperCase().split('\n');
    const size = fitFont(ctx, lines, 'Anton', 400, W * .96, 520, 60);
    ctx.save(); ctx.font = font(size, 'Anton', 400); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const out = clamp((k.d - k.t) / .3);
    lines.forEach((l, i) => {
      const y = H * p.y + i * size * .95 + size * .4;
      const rise = E.out3((k.t - i * .08) / .45);
      ctx.save(); ctx.beginPath(); ctx.rect(0, y - size * 1.05, W, size * 1.12); ctx.clip();
      ctx.globalAlpha = out; const yy = y + (1 - rise) * size + (1 - out) * -size * .3;
      if (p.outline) { ctx.lineWidth = 6; ctx.strokeStyle = p.color; ctx.strokeText(l, W / 2, yy); } else { ctx.fillStyle = p.color; ctx.fillText(l, W / 2, yy); }
      ctx.restore();
    });
    ctx.restore();
  }
});

function orbitChars(p, k, env) {
  const h = env.headCam; const grow = E.out3(k.t / .5) * clamp((k.d - k.t) / .35);
  const rx = h.w * (.8 + .4 * p.size) * grow, ry = rx * .26;
  const txt = (String(p.text).toUpperCase() + ' • ').repeat(3);
  const n = txt.length, spin = env.time * p.speed * .9, out = [];
  for (let i = 0; i < n; i++) {
    const a = spin - i / n * Math.PI * 2, s = Math.sin(a);
    out.push({ ch: txt[i], x: h.x + rx * Math.cos(a), y: h.y - h.w * .12 + ry * s, front: s > 0, z: s, a });
  }
  return { out, size: Math.max(28, rx * .17), grow };
}
function drawOrbit(ctx, p, k, env, front) {
  const { out, size, grow } = orbitChars(p, k, env); if (grow <= .01) return;
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const c of out) {
    if (c.front !== front) continue;
    const sc = .78 + .3 * (c.z + 1) / 2; ctx.font = font(size * sc, 'Inter', 900);
    ctx.globalAlpha = (.55 + .45 * (c.z + 1) / 2) * clamp(grow * 1.5);
    ctx.fillStyle = front ? p.color : hexA(p.color, .85);
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(Math.max(.2, Math.abs(Math.sin(c.a + Math.PI / 2)) * .6 + .4), 1); ctx.fillText(c.ch, 0, 0); ctx.restore();
  }
  ctx.restore();
}
def('orbit-ring', {
  name: 'Orbit Ring', cat: 'Text', dur: 3, mask: true, desc: 'A ring of text orbits your head — passing behind and in front of you.',
  params: { text: P('text', 'WEB DESIGN', 'Text'), speed: P('range', 1, 'Speed', { min: .2, max: 3, step: .1 }), size: P('range', .5, 'Ring size', { min: 0, max: 1, step: .05 }), color: P('color', '#ffffff', 'Color') },
  behind(ctx, p, k, env) { drawOrbit(ctx, p, k, env, false); },
  front(ctx, p, k, env) { drawOrbit(ctx, p, k, env, true); },
});

def('type-on', {
  name: 'Type On', cat: 'Text', dur: 3, desc: 'Text types itself out in a clean card with a blinking cursor.',
  params: { text: P('text', 'How I booked 3 clients this week', 'Text'), pos: POS, theme: P('select', 'light', 'Card', { options: ['light', 'dark', 'none'] }) },
  front(ctx, p, k, env) {
    const full = String(p.text), n = Math.floor(clamp((k.t - .15) * 22, 0, full.length)), shown = full.slice(0, n);
    ctx.save(); ctx.font = font(74, 'Inter', 700); const lines = wrapLines(ctx, full, W * .74);
    const lh = 94, bw = Math.max(...lines.map(l => ctx.measureText(l).width)) + 96, bh = lines.length * lh + 70;
    const x = (W - bw) / 2, y = H * posY(p.pos) - bh / 2, a = E.out3(k.t / .25) * clamp((k.d - k.t) / .2);
    ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 30);
    if (p.theme !== 'none') shadowed(ctx, 50, 18, .35, () => { ctx.fillStyle = p.theme === 'dark' ? 'rgba(14,14,16,.92)' : 'rgba(255,255,255,.96)'; rr(ctx, x, y, bw, bh, 34); ctx.fill(); });
    ctx.fillStyle = p.theme === 'light' ? '#111' : '#fff'; ctx.textBaseline = 'top';
    let left = n, cy = y + 38, cx = x + 48, lastW = 0;
    lines.forEach((l, i) => {
      const part = l.slice(0, Math.max(0, left)); left -= l.length + 1;
      if (p.theme === 'none') strokeText(ctx, part, x + 48, y + 38 + i * lh, 12); else ctx.fillText(part, x + 48, y + 38 + i * lh);
      if (part.length || i === 0) { cy = y + 38 + i * lh; lastW = ctx.measureText(part).width; }
    });
    if (Math.floor(env.time * 2.4) % 2 === 0 || n < full.length) { ctx.fillStyle = env.accent; ctx.fillRect(cx + lastW + 6, cy + 4, 9, 76); }
    ctx.restore();
  }
});

def('marker', {
  name: 'Marker Sweep', cat: 'Text', dur: 2.5, desc: 'Bold lines get a highlighter swept under them, editorial style.',
  params: { text: P('text', 'Your website\nis your best\nsalesperson', 'Text'), pos: POS },
  front(ctx, p, k, env) {
    const lines = String(p.text).split('\n'); ctx.save();
    const size = Math.min(110, fitFont(ctx, lines, 'Inter', 900, W * .8, 110));
    ctx.font = font(size, 'Inter', 900); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const lh = size * 1.22, y0 = H * posY(p.pos) - (lines.length - 1) * lh / 2, out = clamp((k.d - k.t) / .25);
    ctx.globalAlpha = out;
    lines.forEach((l, i) => {
      const w = ctx.measureText(l).width, x = (W - w) / 2, y = y0 + i * lh, sw = E.io3((k.t - .1 - i * .18) / .35);
      if (sw <= 0) return;
      ctx.save(); ctx.fillStyle = env.accent; ctx.beginPath();
      ctx.moveTo(x - 22, y - size * .55); ctx.lineTo(x - 22 + (w + 44) * sw, y - size * .6); ctx.lineTo(x - 18 + (w + 44) * sw, y + size * .58); ctx.lineTo(x - 26, y + size * .55); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.rect(x - 30, y - size, (w + 60) * sw, size * 2); ctx.clip(); ctx.fillStyle = '#0b0b0b'; ctx.fillText(l, x, y + 4); ctx.restore();
    });
    ctx.restore();
  }
});

def('sketch-words', {
  name: 'Sketch Words', cat: 'Text', dur: 2.5, desc: 'Hand-written words that wobble like a sketch, with a drawn underline.',
  params: { text: P('text', 'trust me', 'Text'), pos: P('select', 'high', 'Position', { options: ['high', 'mid', 'low'] }), color: P('color', '#ffffff', 'Color'), mark: P('select', 'underline', 'Mark', { options: ['underline', 'circle', 'arrow', 'none'] }) },
  front(ctx, p, k, env) {
    const boil = Math.floor(env.time * 10), r = rng(boil + 11), out = clamp((k.d - k.t) / .2);
    ctx.save(); ctx.font = font(200, 'Caveat', 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const y = H * posY(p.pos), w = ctx.measureText(p.text).width, rev = clamp(k.t / .5);
    ctx.globalAlpha = out; ctx.beginPath(); ctx.rect(W / 2 - w / 2 - 20, y - 140, (w + 40) * rev, 280); ctx.save(); ctx.clip();
    ctx.translate(W / 2 + (r() - .5) * 4, y + (r() - .5) * 4); ctx.rotate((r() - .5) * .025 - .03);
    shadowed(ctx, 16, 4, .45, () => { ctx.fillStyle = p.color; ctx.fillText(p.text, 0, 0); });
    ctx.restore();
    const d = clamp((k.t - .45) / .45); if (d > 0 && p.mark !== 'none') {
      const rr2 = rng(boil + 99); ctx.strokeStyle = env.accent; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
      if (p.mark === 'underline') { const pts = 12; for (let i = 0; i <= pts * d; i++) { const xx = W / 2 - w / 2 + (w) * i / pts, yy = y + 82 + Math.sin(i * .9) * 6 + (rr2() - .5) * 5; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } }
      else if (p.mark === 'circle') { const steps = 40; for (let i = 0; i <= steps * d; i++) { const a = -2.2 + i / steps * Math.PI * 2.15, rx = w * .62 + (rr2() - .5) * 6, ry = 120 + (rr2() - .5) * 6; const xx = W / 2 + rx * Math.cos(a), yy = y + ry * Math.sin(a); i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } }
      else { const x0 = W / 2 + w * .25, y0 = y + 90, x1 = W / 2 + w * .05, y1 = y + 330; ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + 120, y0 + 140, lerp(x0, x1, d), lerp(y0, y1, d)); if (d > .9) { ctx.moveTo(x1 - 40, y1 - 50); ctx.lineTo(x1, y1); ctx.lineTo(x1 + 52, y1 - 30); } }
      ctx.stroke();
    }
    ctx.restore();
  }
});

def('number-roll', {
  name: 'Number Roll', cat: 'Text', dur: 2.5, desc: 'A big number counts up fast to the result, with a label.',
  params: { from: P('number', 0, 'From'), to: P('number', 10000, 'To'), prefix: P('text', '$', 'Prefix'), suffix: P('text', '', 'Suffix'), label: P('text', 'in 30 days', 'Label'), pos: P('select', 'high', 'Position', { options: ['high', 'mid', 'low'] }) },
  front(ctx, p, k, env) {
    const U = Math.min(W, H) / 1080, dec = Math.min(3, Math.max(...[p.from, p.to].map(x => (String(x).split('.')[1] || '').length)));   // decimals follow the numbers given (2.5 rolls 0.0 → 2.5)
    const raw = lerp(+p.from, +p.to, E.out3(k.t / Math.min(1.4, k.d * .7))), v = dec ? raw : Math.round(raw), out = clamp((k.d - k.t) / .2), a = clamp(k.t / .12) * out;
    const txt = p.prefix + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + p.suffix; ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const size = fitFont(ctx, [txt], 'Anton', 400, W * .86, 300 * U, 30 * U); ctx.font = font(size, 'Anton', 400);
    const y = H * posY(p.pos), sc = 1 + .08 * (1 - E.out3(k.t / .3));
    ctx.translate(W / 2, y); ctx.scale(sc, sc); shadowed(ctx, 40 * U, 10 * U, .5, () => { ctx.fillStyle = env.accent; ctx.fillText(txt, 0, 0); });
    if (p.label) { ctx.font = font(56 * U, 'Inter', 800); shadowed(ctx, 20 * U, 4 * U, .6, () => { ctx.fillStyle = '#fff'; ctx.fillText(String(p.label).toUpperCase(), 0, size * .62); }); }
    ctx.restore();
  }
});

/* ---------------- CAMERA ---------------- */
def('punch-in', {
  name: 'Punch In', cat: 'Camera', dur: 1.5, desc: 'Snappy zoom into your face to stress a point.',
  params: { amount: P('range', 1.22, 'Zoom', { min: 1.05, max: 1.8, step: .01 }), hold: P('bool', false, 'Stay zoomed (hard cut back)') },
  camera(cam, p, k) { const e = p.hold ? E.out3(k.t / .12) : Math.min(E.out3(k.t / .12), E.io3((k.d - k.t) / .2)); cam.s *= lerp(1, p.amount, e); }
});
def('slow-push', {
  name: 'Slow Push', cat: 'Camera', dur: 4, desc: 'Gentle cinematic push-in across the whole clip.',
  params: { amount: P('range', 1.15, 'Zoom', { min: 1.02, max: 1.6, step: .01 }), dir: P('select', 'in', 'Direction', { options: ['in', 'out'] }) },
  camera(cam, p, k) { const u = E.io3(k.u); cam.s *= p.dir === 'in' ? lerp(1, p.amount, u) : lerp(p.amount, 1, u); }
});
def('impact-shake', {
  name: 'Impact Shake', cat: 'Camera', dur: .5, desc: 'Hard camera shake with a colour split — for hits and reveals.',
  params: { power: P('range', 1, 'Power', { min: .2, max: 2.5, step: .1 }) },
  camera(cam, p, k) { const d = 1 - k.u, r = rng(Math.floor(k.t * 60) + 5); cam.dx += (r() - .5) * 70 * p.power * d; cam.dy += (r() - .5) * 70 * p.power * d; cam.rot += (r() - .5) * .03 * p.power * d; cam.s *= 1 + .04 * p.power * d; },
  post(ctx, p, k, env) { const off = 18 * p.power * (1 - k.u); if (off > 1) { const src = env.snapshot(); rgbSplit(ctx, src, off, env.tmp2); } }
});
def('zoom-blur', {
  name: 'Zoom Blur', cat: 'Camera', dur: .45, desc: 'Radial speed-blur zoom — great on a cut.',
  params: { power: P('range', 1, 'Power', { min: .3, max: 2, step: .1 }) },
  camera(cam, p, k) { cam.s *= 1 + .18 * p.power * Math.sin(Math.PI * k.u); },
  post(ctx, p, k, env) {
    const m = Math.sin(Math.PI * k.u) * p.power; if (m < .03) return; const src = env.snapshot();
    ctx.save(); for (let i = 1; i <= 7; i++) { const s = 1 + i * .022 * m; ctx.globalAlpha = .22; ctx.setTransform(s, 0, 0, s, W / 2 * (1 - s), H * .4 * (1 - s)); ctx.drawImage(src, 0, 0); } ctx.restore();
  }
});
def('rack-focus', {
  name: 'Rack Focus', cat: 'Camera', dur: 3, mask: true, desc: 'Background melts into blur while you stay sharp.',
  params: { blur: P('range', 18, 'Blur', { min: 4, max: 40, step: 1 }) },
  pre(env, p, k) { env.bgBlur = Math.max(env.bgBlur, p.blur * env.k(k, .5, .5)); env.needPerson = true; }
});
def('spotlight', {
  name: 'Spotlight', cat: 'Camera', dur: 3, mask: true, desc: 'The room goes dark and a light lands on you.',
  params: { dim: P('range', .8, 'Darkness', { min: .3, max: .95, step: .01 }) },
  pre(env, p, k) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const e = env.k(k, .35, .35), h = env.headCam;
    ctx.save(); ctx.fillStyle = `rgba(0,0,0,${p.dim * e})`; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(h.x, h.y + H * .12, 40, h.x, h.y + H * .12, W * .75);
    g.addColorStop(0, `rgba(255,236,200,${.5 * e})`); g.addColorStop(1, 'rgba(255,236,200,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
});
def('impact-frame', {
  name: 'Impact Frame', cat: 'Camera', dur: .35, mask: true, desc: 'Anime-style ink frame with speed lines that flickers for a split second.',
  params: {},
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const h = env.headCam, r = rng(7 + Math.floor(env.time * 30));
    ctx.save(); ctx.fillStyle = '#f4f1ea'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#0b0b0b';
    for (let i = 0; i < 90; i++) { const a = r() * Math.PI * 2, w = .004 + r() * .012, R0 = 260 + r() * 260; ctx.beginPath(); ctx.moveTo(h.x + Math.cos(a) * R0, h.y + Math.sin(a) * R0); ctx.lineTo(h.x + Math.cos(a - w) * 2600, h.y + Math.sin(a - w) * 2600); ctx.lineTo(h.x + Math.cos(a + w) * 2600, h.y + Math.sin(a + w) * 2600); ctx.closePath(); ctx.fill(); }
    ctx.restore(); env.personFilter = 'grayscale(1) contrast(3.2) brightness(.95)';
  },
  post(ctx, p, k, env) { if (Math.floor(k.t * 30 / 2) % 2 === 1) { const s = env.snapshot(); ctx.save(); ctx.filter = 'invert(1)'; ctx.globalCompositeOperation = 'copy'; ctx.drawImage(s, 0, 0); ctx.restore(); } }
});
def('freeze-sticker', {
  name: 'Freeze Sticker', cat: 'Camera', dur: 1.8, mask: true, desc: 'Time freezes — you pop out as a die-cut sticker over a grey world.',
  params: { tilt: P('range', -4, 'Tilt°', { min: -15, max: 15, step: 1 }) },
  pre(env, p, k, fx) { env.freeze(fx); env.needPerson = true; env.bgFilter += ' grayscale(1) brightness(.55)'; env.hidePerson = true; },
  front(ctx, p, k, env) {
    const e = E.outBack(k.t / .35) * clamp((k.d - k.t) / .2), sc = lerp(1, 1.07, e), h = env.headCam;
    const per = env.person; const t2 = env.tmp.getContext('2d'); t2.clearRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; t2.drawImage(per, Math.cos(a) * 14, Math.sin(a) * 14); }
    t2.globalCompositeOperation = 'source-in'; t2.fillStyle = '#fff'; t2.fillRect(0, 0, W, H); t2.globalCompositeOperation = 'source-over'; t2.drawImage(per, 0, 0);
    ctx.save(); ctx.translate(h.x, h.y + 300); ctx.rotate(p.tilt * Math.PI / 180 * e); ctx.scale(sc, sc); ctx.translate(-h.x, -h.y - 300);
    shadowed(ctx, 40, 22, .5 * e, () => ctx.drawImage(env.tmp, 0, 0)); ctx.restore();
  }
});
def('clone-row', {
  name: 'Clone Row', cat: 'Camera', dur: 2.5, mask: true, desc: 'Copies of you line up on both sides, one by one.',
  params: { count: P('select', '4', 'Clones', { options: ['2', '4', '6'] }), spread: P('range', .3, 'Spread', { min: .15, max: .45, step: .01 }) },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const n = +p.count / 2, per = env.person, out = clamp((k.d - k.t) / .25);
    for (let j = n; j >= 1; j--) for (const side of [-1, 1]) {
      const a = E.outBack((k.t - (j - 1) * .12) / .3) * out; if (a <= 0) continue;
      const s = Math.pow(.86, j), x = side * W * p.spread * j * a, h = env.headCam;
      ctx.save(); ctx.globalAlpha = clamp(a); ctx.filter = `brightness(${1 - j * .12})`;
      ctx.translate(W / 2 + x, H); ctx.scale(s, s); ctx.translate(-W / 2, -H); ctx.drawImage(per, 0, 0); ctx.restore();
    }
  }
});

/* ---------------- FRAMES (wrap the whole picture) ---------------- */
function bgBlurred(ctx, src, blur = 40, dim = .45) { ctx.save(); ctx.filter = `blur(${blur}px) brightness(${1 - dim})`; ctx.drawImage(src, -60, -60, W + 120, H + 120); ctx.restore(); }
let NOTE = null;
function buildNote(label, accent) {
  const key = label + accent; if (NOTE && NOTE.key === key) return NOTE;
  const w = 900, h = 1480, c = mkCanvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#dfe6d2'; x.fillRect(0, 0, w, h);
  const g = x.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, h * .7); g.addColorStop(0, 'rgba(255,255,240,.5)'); g.addColorStop(1, 'rgba(120,150,110,.35)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(40,80,50,.16)'; x.lineWidth = 1.2;
  for (let i = 0; i < 70; i++) { x.beginPath(); for (let y = 0; y <= h; y += 8) { const xx = w * i / 70 + Math.sin(y / 60 + i * .7) * 16 + Math.sin(y / 23) * 4; y ? x.lineTo(xx, y) : x.moveTo(xx, y); } x.stroke(); }
  const ros = (cx, cy, R) => { x.strokeStyle = 'rgba(30,70,45,.5)'; x.lineWidth = 1.4; for (let j = 0; j < 24; j++) { x.beginPath(); for (let a = 0; a <= Math.PI * 2 + .01; a += .03) { const r = R * (.55 + .45 * Math.abs(Math.sin(a * 6 + j * .26))); const xx = cx + r * Math.cos(a), yy = cy + r * Math.sin(a); a ? x.lineTo(xx, yy) : x.moveTo(xx, yy); } x.stroke(); } };
  ros(160, 165, 95); ros(w - 160, h - 165, 95);
  x.strokeStyle = '#1f4a33'; x.lineWidth = 26; x.strokeRect(26, 26, w - 52, h - 52); x.lineWidth = 3; x.strokeRect(58, 58, w - 116, h - 116);
  x.setLineDash([2, 6]); x.strokeRect(70, 70, w - 140, h - 140); x.setLineDash([]);
  x.fillStyle = '#1f4a33'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = font(50, 'Instrument Serif', 400); x.fillText('THE CENTRAL BANK OF REELS', w / 2, 300);
  x.font = font(30, 'Inter', 700); x.letterSpacing = '8px'; x.fillText('LEGAL TENDER FOR ALL ATTENTION', w / 2, 350); x.letterSpacing = '0px';
  x.font = font(120, 'Anton', 400); x.fillText('100', 160, 165); x.fillText('100', w - 160, h - 165);
  x.font = font(46, 'Instrument Serif', 400, 'italic'); x.fillText(label, w / 2, h - 330);
  x.font = font(34, 'Inter', 800); x.letterSpacing = '6px'; x.fillText('ONE HUNDRED VIEWS', w / 2, h - 268); x.letterSpacing = '0px';
  x.fillStyle = '#9b2c2c'; x.font = font(36, 'Inter', 700); x.fillText('RS 1655 0042 A', w - 230, 165); x.fillText('RS 1655 0042 A', 230, h - 165);
  NOTE = { key, c, w, h, oval: { cx: w / 2, cy: h * .52, rx: w * .32, ry: h * .24 } }; return NOTE;
}
def('money-frame', {
  name: 'Money Frame', cat: 'Frame', dur: 2.5, desc: 'You become the face on a banknote that slides into frame.',
  params: { label: P('text', 'In Design We Trust', 'Line under portrait') },
  wrap(ctx, src, p, k, env) {
    const n = buildNote(p.label, env.accent), e = E.out3(k.t / .5), out = E.in3(1 - clamp((k.d - k.t) / .3));
    bgBlurred(ctx, src, 38, .55);
    const sc = Math.min(W * .9 / n.w, H * .9 / n.h); ctx.save();
    ctx.translate(W / 2, H / 2 + (1 - e) * H * .9 - out * H * .9); ctx.rotate((1 - e) * -.18 + out * .15); ctx.scale(sc, sc); ctx.translate(-n.w / 2, -n.h / 2);
    shadowed(ctx, 70, 30, .55, () => ctx.drawImage(n.c, 0, 0));
    const o = n.oval; ctx.save(); ctx.beginPath(); ctx.ellipse(o.cx, o.cy, o.rx, o.ry, 0, 0, Math.PI * 2); ctx.clip();
    ctx.filter = 'grayscale(1) contrast(1.35) brightness(1.05)';
    const h = env.headCam, zw = o.rx * 2 / (W * .62), sx = o.cx - h.x * zw, sy = o.cy - (h.y + 140) * zw; ctx.drawImage(src, sx, sy, W * zw, H * zw);
    ctx.filter = 'none'; ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#b9cfa6'; ctx.fillRect(0, 0, n.w, n.h);
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(20,50,30,.18)'; ctx.lineWidth = 1; for (let y = 0; y < n.h; y += 5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(n.w, y); ctx.stroke(); }
    ctx.restore(); ctx.lineWidth = 10; ctx.strokeStyle = '#1f4a33'; ctx.beginPath(); ctx.ellipse(o.cx, o.cy, o.rx, o.ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
});
def('front-page', {
  name: 'Front Page', cat: 'Frame', dur: 3, desc: 'Old-film newspaper spin: you make the front page.',
  params: { paper: P('text', 'The Daily Reel', 'Paper name'), headline: P('text', 'LOCAL DESIGNER BREAKS THE INTERNET', 'Headline'), sub: P('text', 'Sources confirm the website actually converts.', 'Subhead') },
  wrap(ctx, src, p, k, env) {
    const ph = H * .86, pw = Math.min(W * .92, ph * .68), pt = paperTex(Math.round(pw), Math.round(ph), '#f1ecdf', 9);
    const sp = E.out3(k.t / .8), out = clamp((k.d - k.t) / .25);
    ctx.fillStyle = '#121212'; ctx.fillRect(0, 0, W, H); bgBlurred(ctx, src, 50, .7);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate((1 - sp) * Math.PI * 4); const s = lerp(.04, 1, sp) * lerp(1.25, 1, out); ctx.scale(s, s); ctx.globalAlpha = out; ctx.translate(-pw / 2, -ph / 2);
    shadowed(ctx, 60, 20, .6, () => ctx.drawImage(pt, 0, 0));
    ctx.fillStyle = '#141414'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    let fs = 150; ctx.font = font(fs, 'Instrument Serif', 400); while (ctx.measureText(p.paper).width > pw * .88) { fs -= 6; ctx.font = font(fs, 'Instrument Serif', 400); }
    ctx.fillText(p.paper, pw / 2, 170);
    ctx.fillRect(40, 196, pw - 80, 5); ctx.fillRect(40, 248, pw - 80, 2);
    ctx.font = font(24, 'Inter', 700); ctx.letterSpacing = '3px'; const d = new Date(); ctx.fillText(`VOL. CLXV · ${d.toDateString().toUpperCase()} · PRICE: ONE FOLLOW`, pw / 2, 234); ctx.letterSpacing = '0px';
    ctx.font = font(100, 'Anton', 400); const lines = wrapLines(ctx, String(p.headline).toUpperCase(), pw - 100);
    const hs = fitFont(ctx, lines, 'Anton', 400, pw - 100, 108); ctx.font = font(hs, 'Anton', 400);
    lines.forEach((l, i) => ctx.fillText(l, pw / 2, 350 + i * hs * 1.02));
    let y = 350 + lines.length * hs * 1.02 + 10;
    ctx.font = font(40, 'Instrument Serif', 400, 'italic'); wrapLines(ctx, p.sub, pw - 140).forEach((l, i) => ctx.fillText(l, pw / 2, y + i * 46)); y += 90;
    const phW = pw - 80, phH = ph - y - 260; ctx.save(); ctx.beginPath(); ctx.rect(40, y, phW, phH); ctx.clip(); ctx.filter = 'grayscale(1) contrast(1.4) brightness(1.08)';
    const h = env.headCam, zz = Math.max(phW / W, phH / (H * .62)); ctx.drawImage(src, 40 + phW / 2 - h.x * zz, y + phH * .42 - h.y * zz, W * zz, H * zz);
    ctx.filter = 'none'; ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#e9e1cc'; ctx.fillRect(40, y, phW, phH); ctx.restore();
    ctx.lineWidth = 2; ctx.strokeStyle = '#141414'; ctx.strokeRect(40, y, phW, phH);
    y += phH + 30; const colW = (pw - 80 - 60) / 3, rr3 = rng(4);
    for (let c = 0; c < 3; c++) for (let i = 0; i < 9; i++) { ctx.fillStyle = 'rgba(20,20,20,.55)'; ctx.fillRect(40 + c * (colW + 30), y + i * 24, colW * (i === 8 ? .5 + rr3() * .3 : .92 + rr3() * .08), 9); }
    ctx.restore();
  }
});
def('polaroid', {
  name: 'Polaroid Drop', cat: 'Frame', dur: 2.5, desc: 'The shot freezes into a polaroid that drops onto the table with a caption.',
  params: { caption: P('text', 'day one of 1655 ✦', 'Caption') },
  wrap(ctx, src, p, k, env) {
    bgBlurred(ctx, src, 30, .6); const e = E.spring(k.t / .55), out = clamp((k.d - k.t) / .25);
    const cw = Math.min(W * .76, (H * .82 - 220) / 1.06), ph = cw * 1.06, chh = ph + 220, h = env.headCam;
    ctx.save(); ctx.globalAlpha = out; ctx.translate(W / 2, H * .47 - (1 - e) * H * .8); ctx.rotate(lerp(.35, -.05, e)); ctx.translate(-cw / 2, -chh / 2);
    shadowed(ctx, 50, 26, .55, () => { ctx.fillStyle = '#fbfaf6'; ctx.fillRect(0, 0, cw, chh); });
    ctx.save(); ctx.beginPath(); ctx.rect(40, 40, cw - 80, ph - 40); ctx.clip(); const z = (cw - 80) / (W * .78); ctx.filter = 'saturate(.85) contrast(1.05) sepia(.12)';
    ctx.drawImage(src, cw / 2 - h.x * z, 40 + (ph - 40) * .38 - h.y * z, W * z, H * z); ctx.restore();
    ctx.fillStyle = '#222'; ctx.font = font(78, 'Caveat', 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.caption, cw / 2, ph + 105);
    ctx.restore();
  }
});
def('phone-frame', {
  name: 'In The Phone', cat: 'Frame', dur: 3, desc: 'Your clip plays inside a phone with a social feed overlay.',
  params: { handle: P('text', '@vinayjunejaa', 'Handle'), likes: P('text', '12.4K', 'Likes') },
  wrap(ctx, src, p, k, env) {
    bgBlurred(ctx, src, 44, .5); const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, hexA(env.accent, .25)); g.addColorStop(1, 'rgba(0,0,0,.4)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const e = E.spring(k.t / .5), out = clamp((k.d - k.t) / .25), pw = Math.min(W * .66, H * .86 / 2.06), ph = pw * 2.06;
    ctx.save(); ctx.globalAlpha = out; ctx.translate(W / 2, H / 2 + (1 - e) * 300); const s = lerp(.7, 1, e); ctx.scale(s, s); ctx.translate(-pw / 2, -ph / 2);
    shadowed(ctx, 80, 40, .6, () => { ctx.fillStyle = '#0d0d0f'; rr(ctx, 0, 0, pw, ph, 96); ctx.fill(); });
    ctx.save(); rr(ctx, 18, 18, pw - 36, ph - 36, 80); ctx.clip(); drawCover(ctx, src, 18, 18, pw - 36, ph - 36, .5, .4);
    const gg = ctx.createLinearGradient(0, ph * .6, 0, ph); gg.addColorStop(0, 'rgba(0,0,0,0)'); gg.addColorStop(1, 'rgba(0,0,0,.65)'); ctx.fillStyle = gg; ctx.fillRect(0, 0, pw, ph);
    ctx.fillStyle = '#fff'; ctx.font = font(34, 'Inter', 800); ctx.textBaseline = 'middle'; ctx.fillText(p.handle, 60, ph - 150);
    ctx.font = font(28, 'Inter', 500); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText('Original audio', 60, ph - 104);
    const ix = pw - 92; const liked = k.t > .9; const hp = liked ? 1 + .35 * (1 - E.out3((k.t - .9) / .3)) : 1;
    ctx.save(); ctx.translate(ix, ph * .56); ctx.scale(hp, hp); ctx.strokeStyle = '#fff'; drawHeart(ctx, -26, -24, 52, liked ? '#ff2d55' : null); ctx.restore();
    ctx.font = font(26, 'Inter', 700); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(p.likes, ix, ph * .56 + 52);
    ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ix, ph * .66, 24, 22, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ix - 26, ph * .76 - 22); ctx.lineTo(ix + 26, ph * .76); ctx.lineTo(ix - 26, ph * .76 + 22); ctx.closePath(); ctx.stroke();
    ctx.restore(); ctx.fillStyle = '#000'; rr(ctx, pw / 2 - 90, 40, 180, 50, 25); ctx.fill(); ctx.restore();
  }
});
def('split-react', {
  name: 'Split React', cat: 'Frame', dur: 4, desc: 'Screen splits: another clip or image on one half, you on the other.',
  params: { asset: P('asset', '', 'Other media'), you: P('select', 'bottom', 'You on', { options: ['bottom', 'top'] }) },
  wrap(ctx, src, p, k, env) {
    const a = env.asset(p.asset, k.t), e = E.out3(k.t / .35), h = env.headCam, wide = W > H;
    const youFirst = p.you === 'top';
    const r1 = wide ? [0, 0, W / 2, H] : [0, 0, W, H / 2], r2 = wide ? [W / 2, 0, W / 2, H] : [0, H / 2, W, H / 2];
    const ry = youFirst ? r1 : r2, ro = youFirst ? r2 : r1;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(...ry); ctx.clip(); ctx.drawImage(src, ry[0] + ry[2] / 2 - h.x, ry[1] + ry[3] * .45 - h.y); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(...ro); ctx.clip();
    const off = (1 - e) * (wide ? ro[2] : ro[3]) * (youFirst ? 1 : -1); ctx.translate(wide ? off : 0, wide ? 0 : off);
    if (a) drawCover(ctx, a, ...ro); else { ctx.fillStyle = '#1b1b1f'; ctx.fillRect(...ro); ctx.fillStyle = '#888'; ctx.font = font(44, 'Inter', 700); ctx.textAlign = 'center'; ctx.fillText('Add media', ro[0] + ro[2] / 2, ro[1] + ro[3] / 2); }
    ctx.restore(); ctx.fillStyle = '#000'; if (wide) ctx.fillRect(W / 2 - 3, 0, 6, H); else ctx.fillRect(0, H / 2 - 3, W, 6);
  }
});
def('picture-pop', {
  name: 'Picture Pop', cat: 'Frame', dur: 3, desc: 'A screenshot or clip pops up as a card — show your work while you talk.',
  params: { asset: P('asset', '', 'Media'), pos: P('select', 'high', 'Position', { options: ['high', 'mid', 'low'] }), size: P('range', .78, 'Width', { min: .4, max: .95, step: .01 }), tilt: P('range', -3, 'Tilt°', { min: -12, max: 12, step: 1 }) },
  top(ctx, p, k, env) {
    const a = env.asset(p.asset, k.t); const e = E.outBack(k.t / .4), out = E.in3(1 - clamp((k.d - k.t) / .25));
    const cw = W * p.size; const ar = a ? (a.videoHeight || a.height) / (a.videoWidth || a.width) : .62; const ch = Math.min(H * .5, cw * ar);
    ctx.save(); ctx.translate(W / 2, H * posY(p.pos) + out * 200); ctx.rotate(p.tilt * Math.PI / 180); const s = Math.max(.001, e * (1 - out)); ctx.scale(s, s);
    shadowed(ctx, 60, 24, .5, () => { ctx.fillStyle = '#fff'; rr(ctx, -cw / 2 - 12, -ch / 2 - 12, cw + 24, ch + 24, 34); ctx.fill(); });
    ctx.save(); rr(ctx, -cw / 2, -ch / 2, cw, ch, 24); ctx.clip();
    if (a) drawCover(ctx, a, -cw / 2, -ch / 2, cw, ch, .5, 0); else { ctx.fillStyle = '#eceae4'; ctx.fillRect(-cw / 2, -ch / 2, cw, ch); ctx.fillStyle = '#999'; ctx.font = font(40, 'Inter', 700); ctx.textAlign = 'center'; ctx.fillText('Add an image', 0, 12); }
    ctx.restore(); ctx.restore();
  }
});

/* ---------------- YOUR OWN ASSETS ---------------- */
def('my-asset', {
  name: 'Your asset', cat: 'Overlay', dur: 3, desc: 'One of your own graphics or video clips on top of the video: light leaks, film burns, textures, arrows, stickers.',
  params: {
    asset: P('asset', '', 'File'),
    blend: P('select', 'normal', 'Blend', { options: ['normal', 'screen', 'add', 'multiply', 'overlay', 'soft-light'], labels: ['Normal', 'Brighten (light leaks, flares, burns)', 'Glow', 'Darken (paper, dust, textures)', 'Contrast', 'Soft'] }),
    fit: P('select', 'cover', 'Size', { options: ['cover', 'contain', 'place'], labels: ['Fill the screen', 'Whole file visible', 'Place it'] }),
    opacity: P('range', 1, 'Strength', { min: .05, max: 1, step: .05 }),
    x: P('range', .5, 'Left ↔ right', { min: 0, max: 1, step: .01 }), y: P('range', .5, 'Up ↕ down', { min: 0, max: 1, step: .01 }),
    size: P('range', .5, 'Size (when placed)', { min: .1, max: 1.2, step: .01 }),
    fade: P('range', .25, 'Fade in/out (s)', { min: 0, max: 1.5, step: .05 }), pop: P('bool', false, 'Pop in'), loop: P('bool', true, 'Repeat short clips'),
  },
  top(ctx, p, k, env) {
    const a = env.asset(p.asset, k.t); if (!a) return;
    const iw = a.videoWidth || a.width, ih = a.videoHeight || a.height; if (!iw || !ih) return;
    const f = p.fade > 0 ? Math.min(clamp(k.t / p.fade), clamp((k.d - k.t) / p.fade)) : 1;
    const mode = { normal: 'source-over', screen: 'screen', add: 'lighter', multiply: 'multiply', overlay: 'overlay', 'soft-light': 'soft-light' }[p.blend] || 'source-over';
    ctx.save(); ctx.globalCompositeOperation = mode; ctx.globalAlpha = p.opacity * f;
    if (p.fit === 'cover') drawCover(ctx, a, 0, 0, W, H);
    else if (p.fit === 'contain') { const s = Math.min(W / iw, H / ih); ctx.drawImage(a, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s); }
    else { const w = W * p.size, h = w * ih / iw, s = p.pop ? E.outBack(clamp(k.t / .35)) : 1; ctx.translate(W * p.x, H * p.y); ctx.scale(Math.max(.001, s), Math.max(.001, s)); ctx.drawImage(a, -w / 2, -h / 2, w, h); }
    ctx.restore();
  }
});

/* ---------------- UI OVERLAYS ---------------- */
def('comment-drop', {
  name: 'Comment Drop', cat: 'Overlay', dur: 2.5, desc: 'A viewer comment card drops in — answer it on camera.',
  params: { user: P('text', 'mandeep_matcha', 'Username'), text: P('text', 'How do you get clients from Instagram?', 'Comment'), pos: P('select', 'high', 'Position', { options: ['high', 'mid', 'low'] }) },
  top(ctx, p, k, env) {
    const e = E.spring(k.t / .5), out = E.in3(1 - clamp((k.d - k.t) / .25)); ctx.save();
    ctx.font = font(44, 'Inter', 600); const lines = wrapLines(ctx, p.text, W * .62); const cw = W * .84, ch = 150 + lines.length * 56;
    ctx.translate(W / 2, H * posY(p.pos) - (1 - e) * 220 - out * 160); ctx.rotate((1 - e) * -.08 - .015); ctx.globalAlpha = clamp(k.t / .12) * (1 - out); ctx.translate(-cw / 2, -ch / 2);
    shadowed(ctx, 50, 18, .35, () => { ctx.fillStyle = '#fff'; rr(ctx, 0, 0, cw, ch, 40); ctx.fill(); });
    ctx.fillStyle = env.accent; ctx.beginPath(); ctx.arc(80, 82, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(40, 'Inter', 900); ctx.fillText(String(p.user)[0]?.toUpperCase() || '?', 80, 84);
    ctx.textAlign = 'left'; ctx.font = font(34, 'Inter', 800); ctx.fillText(p.user, 146, 66); const uw = ctx.measureText(p.user).width;
    ctx.font = font(30, 'Inter', 500); ctx.fillStyle = '#8a8a8a'; ctx.fillText('2h', 146 + uw + 18, 66);
    ctx.fillStyle = '#111'; ctx.font = font(44, 'Inter', 600); lines.forEach((l, i) => ctx.fillText(l, 146, 120 + i * 56));
    ctx.strokeStyle = '#999'; drawHeart(ctx, cw - 84, 50, 40, null);
    ctx.restore();
  }
});
def('voice-note', {
  name: 'Voice Note', cat: 'Overlay', dur: 3, desc: 'A chat voice-note bubble with a live waveform while you speak.',
  params: { length: P('text', '0:14', 'Length label'), pos: P('select', 'high', 'Position', { options: ['high', 'mid', 'low'] }) },
  top(ctx, p, k, env) {
    const e = E.outBack(k.t / .35) * clamp((k.d - k.t) / .2), bw = W * .74, bh = 150;
    ctx.save(); ctx.translate(W / 2, H * posY(p.pos)); ctx.scale(e, e); ctx.translate(-bw / 2, -bh / 2);
    shadowed(ctx, 40, 14, .35, () => { ctx.fillStyle = '#1f2c24'; rr(ctx, 0, 0, bw, bh, 75); ctx.fill(); });
    ctx.fillStyle = env.accent; ctx.beginPath(); ctx.arc(75, 75, 48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); if (k.u < .98) { ctx.fillRect(58, 54, 12, 42); ctx.fillRect(80, 54, 12, 42); } ctx.fill();
    const n = 34, x0 = 150, ww = bw - 290, prog = k.u, r = rng(21);
    for (let i = 0; i < n; i++) { const amp = .25 + .75 * Math.abs(Math.sin(i * 1.7 + env.time * 9 * (r() + .4))) * r(), hh = 10 + amp * 70; ctx.fillStyle = i / n < prog ? '#fff' : 'rgba(255,255,255,.35)'; rr(ctx, x0 + i * ww / n, 75 - hh / 2, ww / n * .55, hh, 4); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = font(32, 'Inter', 700); ctx.textBaseline = 'middle'; ctx.fillText(p.length, bw - 120, 76);
    ctx.restore();
  }
});
def('live-cursor', {
  name: 'Live Cursor', cat: 'Overlay', dur: 2, desc: 'A mouse cursor glides across and clicks, with a ripple and label.',
  params: { x1: P('range', .85, 'Start X', { min: 0, max: 1, step: .01 }), y1: P('range', .85, 'Start Y', { min: 0, max: 1, step: .01 }), x2: P('range', .5, 'Click X', { min: 0, max: 1, step: .01 }), y2: P('range', .62, 'Click Y', { min: 0, max: 1, step: .01 }), label: P('text', 'Book a call', 'Button label') },
  top(ctx, p, k, env) {
    const m = E.io3(k.t / .9), x = lerp(p.x1, p.x2, m) * W + Math.sin(m * Math.PI) * 80, y = lerp(p.y1, p.y2, m) * H - Math.sin(m * Math.PI) * 60, out = clamp((k.d - k.t) / .2);
    ctx.save(); ctx.globalAlpha = out;
    if (p.label) { const bx = p.x2 * W, by = p.y2 * H, ap = E.outBack((k.t - .1) / .35); ctx.font = font(48, 'Inter', 800); const tw = ctx.measureText(p.label).width + 90;
      const press = k.t > .95 && k.t < 1.15 ? .94 : 1; ctx.save(); ctx.translate(bx, by); ctx.scale(ap * press, ap * press);
      shadowed(ctx, 30, 10, .35, () => { ctx.fillStyle = env.accent; rr(ctx, -tw / 2, -50, tw, 100, 50); ctx.fill(); });
      ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.label, 0, 2); ctx.restore(); }
    if (k.t > .95) { const r = (k.t - .95) / .5; if (r < 1) { ctx.strokeStyle = `rgba(255,255,255,${1 - r})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(p.x2 * W, p.y2 * H, 20 + r * 110, 0, Math.PI * 2); ctx.stroke(); } }
    const cs = k.t > .95 && k.t < 1.12 ? 2.3 : 2.6; shadowed(ctx, 14, 6, .4, () => cursorPath(ctx, x, y, cs));
    ctx.restore();
  }
});
def('notification', {
  name: 'Notification', cat: 'Overlay', dur: 2.8, desc: 'A phone notification banner slides down from the top.',
  params: { app: P('text', 'Stripe', 'App'), title: P('text', 'Payment received', 'Title'), msg: P('text', '₹45,000 from a new client', 'Message') },
  top(ctx, p, k, env) {
    const e = E.spring(k.t / .5), out = E.in3(1 - clamp((k.d - k.t) / .3)), bw = W * .9, bh = 190;
    ctx.save(); ctx.translate((W - bw) / 2, lerp(-bh - 40, 90, e) - out * 320);
    shadowed(ctx, 50, 16, .3, () => { ctx.fillStyle = 'rgba(246,246,248,.96)'; rr(ctx, 0, 0, bw, bh, 50); ctx.fill(); });
    ctx.fillStyle = env.accent; rr(ctx, 36, 40, 110, 110, 28); ctx.fill(); ctx.fillStyle = '#111'; ctx.font = font(56, 'Inter', 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(p.app)[0] || '•', 91, 97);
    ctx.textAlign = 'left'; ctx.font = font(30, 'Inter', 600); ctx.fillStyle = '#6b6b70'; ctx.fillText(String(p.app).toUpperCase(), 176, 58); ctx.textAlign = 'right'; ctx.fillText('now', bw - 40, 58);
    ctx.textAlign = 'left'; ctx.fillStyle = '#111'; ctx.font = font(40, 'Inter', 800); ctx.fillText(p.title, 176, 104); ctx.font = font(36, 'Inter', 500); ctx.fillStyle = '#2b2b2f'; ctx.fillText(p.msg, 176, 150);
    ctx.restore();
  }
});
def('progress-bar', {
  name: 'Progress Bar', cat: 'Overlay', dur: 0, desc: 'Thin bar along the top that fills as the video plays.',
  params: { label: P('text', '', 'Chapter label') },
  top(ctx, p, k, env) {
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, 0, W, 12); ctx.fillStyle = env.accent; ctx.fillRect(0, 0, W * clamp(env.time / env.duration), 12);
    if (p.label) { ctx.font = font(32, 'Inter', 800); const tw = ctx.measureText(p.label).width + 44; ctx.fillStyle = 'rgba(0,0,0,.55)'; rr(ctx, 40, 40, tw, 60, 30); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(p.label, 62, 72); }
    ctx.restore();
  }
});

/* ---------------- TRANSITIONS ---------------- */
def('paper-tear', {
  name: 'Paper Tear', cat: 'Transition', dur: 1.6, desc: 'A paper card with a title tears open to reveal you.',
  params: { text: P('text', 'PART 2', 'Title on paper'), color: P('select', 'cream', 'Paper', { options: ['cream', 'white', 'black'] }) },
  top(ctx, p, k, env) {
    const pc = { cream: '#efe7d6', white: '#f7f7f5', black: '#141414' }[p.color], pt = paperTex(W, H, pc, 5);
    const open = E.in3((k.t - k.d * .5) / (k.d * .5)) * 1.0, ns = 26, jag = jagged(hashStr(p.text), ns, 46);
    const edge = (side) => { const pts = []; for (let i = 0; i <= ns; i++) pts.push([W / 2 + jag[i] + side * 0, i * H / ns]); return pts; };
    const pts = edge(0);
    const half = (dir) => {
      ctx.save(); ctx.translate(dir * open * W * .7, open * 40); ctx.rotate(dir * open * .12);
      ctx.beginPath(); ctx.moveTo(dir < 0 ? -40 : W + 40, -40); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(dir < 0 ? -40 : W + 40, H + 40); ctx.closePath();
      ctx.save(); ctx.clip(); ctx.drawImage(pt, 0, 0);
      ctx.fillStyle = p.color === 'black' ? '#f4f1ea' : '#121212'; ctx.font = font(fitFont(ctx, [String(p.text).toUpperCase()], 'Anton', 400, W * .8, 300), 'Anton', 400); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const ts = 1 + .2 * (1 - E.out3(k.t / .3)); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(ts, ts); ctx.globalAlpha = clamp(k.t / .1); ctx.fillText(String(p.text).toUpperCase(), 0, 0); ctx.restore();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 7; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x + dir * 3, y) : ctx.moveTo(x + dir * 3, y)); ctx.stroke();
      ctx.restore();
    };
    if (open <= 0) {
      ctx.drawImage(pt, 0, 0); ctx.fillStyle = p.color === 'black' ? '#f4f1ea' : '#121212'; ctx.font = font(fitFont(ctx, [String(p.text).toUpperCase()], 'Anton', 400, W * .8, 300), 'Anton', 400); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const ts = 1 + .2 * (1 - E.out3(k.t / .3)); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(ts, ts); ctx.globalAlpha = clamp(k.t / .1); ctx.fillText(String(p.text).toUpperCase(), 0, 0); ctx.restore();
    } else if (open < 1) { shadowed(ctx, 40, 0, .5, () => { half(-1); half(1); }); }
  }
});
def('blade-slice', {
  name: 'Blade Slice', cat: 'Transition', dur: .6, desc: 'A white slash cuts the frame diagonally and the halves slide apart and back.',
  params: { angle: P('range', -24, 'Angle°', { min: -60, max: 60, step: 1 }) },
  post(ctx, p, k, env) {
    const src = env.snapshot(), a = p.angle * Math.PI / 180, nx = -Math.sin(a), ny = Math.cos(a), dx = Math.cos(a), dy = Math.sin(a);
    const line = E.out3(k.u / .25), sep = Math.sin(Math.PI * clamp((k.u - .15) / .85)) * 90;
    const cx = W / 2, cy = H / 2, L = 3000;
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.filter = `blur(${(26 * U_()).toFixed(0)}px) brightness(.5)`; ctx.setTransform(1.12, 0, 0, 1.12, -W * .06, -H * .06); ctx.drawImage(src, 0, 0); ctx.restore();   /* soft backdrop shows through the gap, not black */
    for (const s of [-1, 1]) {
      ctx.save(); ctx.beginPath(); ctx.moveTo(cx - dx * L, cy - dy * L); ctx.lineTo(cx + dx * L, cy + dy * L); ctx.lineTo(cx + dx * L + nx * s * L, cy + dy * L + ny * s * L); ctx.lineTo(cx - dx * L + nx * s * L, cy - dy * L + ny * s * L); ctx.closePath(); ctx.clip();
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 40 * U_(); ctx.drawImage(src, s * dx * sep + nx * s * sep * .25, s * dy * sep + ny * s * sep * .25); ctx.restore();
    }
    const glow = 1 - clamp((k.u - .5) / .5);
    ctx.save(); ctx.strokeStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 30; ctx.lineWidth = 8 * glow; ctx.globalAlpha = glow; ctx.beginPath();
    ctx.moveTo(cx - dx * L * line, cy - dy * L * line); ctx.lineTo(cx + dx * L * line, cy + dy * L * line); ctx.stroke(); ctx.restore();
  }
});
def('whip-pan', {
  name: 'Whip Pan', cat: 'Transition', dur: .45, desc: 'Fast smeared swipe out and back in, like a whipped camera.',
  params: { dir: P('select', 'left', 'Direction', { options: ['left', 'right', 'up', 'down'] }) },
  post(ctx, p, k, env) {
    const src = env.snapshot(), u = k.u, off = u < .5 ? E.in3(u * 2) : -(1 - E.out3((u - .5) * 2)), sm = Math.sin(Math.PI * u);
    const [vx, vy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[p.dir], D = vx ? W : H, dir = vx || vy;
    const draw3 = (s) => { for (const w of [-D, 0, D]) ctx.drawImage(src, vx * (s * D) + (vx ? w : 0), vy * (s * D) + (vy ? w : 0)); };
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.drawImage(src, 0, 0); ctx.globalCompositeOperation = 'source-over'; draw3(off);
    for (let i = 1; i <= 8; i++) { ctx.globalAlpha = .13 * sm; draw3(off - i * .025 * sm); }
    ctx.restore();
  }
});
def('flash', {
  name: 'Flash Cut', cat: 'Transition', dur: .3, desc: 'A bright white flash — mark a cut or a beat.',
  params: { color: P('color', '#ffffff', 'Color') },
  post(ctx, p, k) { ctx.save(); ctx.fillStyle = p.color; ctx.globalAlpha = Math.pow(1 - k.u, 1.6); ctx.fillRect(0, 0, W, H); ctx.restore(); }
});
def('glitch', {
  name: 'Glitch Hit', cat: 'Transition', dur: .4, desc: 'Digital glitch — sliced, shifted and colour-split for a beat.',
  params: { power: P('range', 1, 'Power', { min: .3, max: 2, step: .1 }) },
  post(ctx, p, k, env) {
    const src = env.snapshot(), r = rng(Math.floor(env.time * 24) + 3), m = Math.sin(Math.PI * k.u) * p.power;
    rgbSplit(ctx, src, 24 * m, env.tmp2); const s2 = env.snapshot();
    for (let i = 0; i < 12; i++) { const y = r() * H, h = 20 + r() * 140, dx = (r() - .5) * 200 * m; ctx.drawImage(s2, 0, y, W, h, dx, y, W, h); }
  }
});

/* ---------------- LOOKS ---------------- */
const GRADES = {
  warm: { f: 'saturate(1.12) contrast(1.06)', ov: [['soft-light', '#ff9a3c', .22]] },
  'teal-orange': { f: 'contrast(1.12) saturate(1.2)', ov: [['soft-light', '#00707a', .3], ['soft-light', '#ff8a3c', .14]] },
  mono: { f: 'grayscale(1) contrast(1.28) brightness(1.04)', ov: [] },
  matte: { f: 'contrast(.88) saturate(.82) brightness(1.05)', ov: [['lighten', '#24232a', 1], ['soft-light', '#e8d8c0', .15]] },
  night: { f: 'saturate(.8) brightness(.93) contrast(1.08)', ov: [['soft-light', '#2346ff', .25]] },
  punch: { f: 'saturate(1.35) contrast(1.18)', ov: [] },
};
def('color-grade', {
  name: 'Colour Grade', cat: 'Look', dur: 0, desc: 'One-tap film looks: warm, teal-orange, mono, matte, night, punch.',
  params: { look: P('select', 'warm', 'Look', { options: Object.keys(GRADES) }), mix: P('range', 1, 'Strength', { min: 0, max: 1, step: .05 }) },
  post(ctx, p, k, env) {
    const g = GRADES[p.look]; if (!g) return; const src = env.snapshot();
    ctx.save(); ctx.globalAlpha = p.mix; ctx.filter = g.f; ctx.drawImage(src, 0, 0); ctx.filter = 'none';
    for (const [op, col, a] of g.ov) { ctx.globalCompositeOperation = op; ctx.globalAlpha = a * p.mix; ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
});
def('film-grain', {
  name: 'Film Grain', cat: 'Look', dur: 0, desc: 'Moving film grain plus a soft vignette.',
  params: { amount: P('range', .35, 'Grain', { min: 0, max: 1, step: .05 }), vignette: P('range', .45, 'Vignette', { min: 0, max: 1, step: .05 }) },
  post(ctx, p, k, env) {
    const t = grainTiles()[Math.floor(env.time * 24) % 4], r = rng(Math.floor(env.time * 24) + 1); ctx.save();
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = p.amount * .5; const ox = -r() * 256, oy = -r() * 256;
    for (let x = ox; x < W; x += 256) for (let y = oy; y < H; y += 256) ctx.drawImage(t, x, y);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; const g = ctx.createRadialGradient(W / 2, H * .45, H * .25, W / 2, H * .45, H * .75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${p.vignette * .85})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
});
def('cinema-bars', {
  name: 'Cinema Bars', cat: 'Look', dur: 0, desc: 'Black letterbox bars slide in for a filmic frame.',
  params: { size: P('range', .12, 'Bar size', { min: .04, max: .25, step: .01 }) },
  post(ctx, p, k) { const h = H * p.size * E.io3(k.t / .5) * (k.d > 1 ? clamp((k.d - k.t) / .5) : 1); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h); }
});

/* =====================================================================
   EFFECT PACK 2 — graphics, cut-out, looks, transitions
   ===================================================================== */
const FONTS = { Inter: ['Inter', 900, ''], Anton: ['Anton', 400, ''], Serif: ['Instrument Serif', 400, 'italic'], Hand: ['Caveat', 700, ''] };
const U_ = () => Math.min(W, H) / 1080;
const XY = { x: P('range', .5, 'X', { min: 0, max: 1, step: .005 }), y: P('range', .3, 'Y', { min: 0, max: 1, step: .005 }) };
/* midpoint transition curve: a rises to 1 at the cut (middle) and falls back */
const TR = k => ({ out: k.u < .5, a: k.u < .5 ? E.in3(k.u * 2) : 1 - E.out3((k.u - .5) * 2) });
function dilate(dst, src, r, color) { const x = dst.getContext('2d'); x.clearRect(0, 0, W, H); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; x.drawImage(src, Math.cos(a) * r, Math.sin(a) * r); } x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; return dst; }

def('text-box', {
  name: 'Text', cat: 'Text', dur: 3, desc: 'Free text you can drag anywhere on the video — any font, size, colour and box.',
  params: { text: P('text', 'Your text here', 'Text'), font: P('select', 'Inter', 'Font', { options: Object.keys(FONTS) }), size: P('range', 1, 'Size', { min: .3, max: 3.5, step: .05 }), color: P('color', '#ffffff', 'Colour'),
    look: P('select', 'shadow', 'Look', { options: ['plain', 'shadow', 'box', 'pill', 'outline'] }), box: P('color', '#111111', 'Box colour'), anim: P('select', 'pop', 'Animation', { options: ['pop', 'fade', 'slide', 'type', 'none'] }), ...XY },
  top(ctx, p, k) {
    const [fam, wt, sty] = FONTS[p.font] || FONTS.Inter, S = 80 * p.size * U_() * (p.font === 'Hand' ? 1.3 : 1);
    let txt = String(p.text); if (p.anim === 'type') txt = txt.slice(0, Math.floor(clamp((k.t - .1) * 24, 0, txt.length)));
    ctx.font = font(S, fam, wt, sty); const lines = txt.split('\n'), lh = S * 1.15, ws = lines.map(l => ctx.measureText(l).width), bw = Math.max(...ws, 1), bh = lines.length * lh;
    const inn = p.anim === 'none' || p.anim === 'type' ? 1 : E.out3(k.t / .3), out = clamp((k.d - k.t) / .25), cx = p.x * W, cy = p.y * H;
    ctx.globalAlpha = (p.anim === 'fade' ? inn : clamp(inn * 2)) * out; ctx.translate(cx, cy + (p.anim === 'slide' ? (1 - inn) * 50 : 0));
    if (p.anim === 'pop') { const s = E.outBack(k.t / .35); ctx.scale(s, s); }
    if (p.look === 'box' || p.look === 'pill') { const px = S * .45, py = S * .25; ctx.fillStyle = p.box; rr(ctx, -bw / 2 - px, -bh / 2 - py, bw + px * 2, bh + py * 2, p.look === 'pill' ? (bh + py * 2) / 2 : S * .2); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => { const y = -bh / 2 + lh * (i + .5);
      if (p.look === 'outline') { ctx.lineWidth = S * .06; ctx.strokeStyle = p.color; ctx.strokeText(l, 0, y); }
      else { if (p.look === 'shadow') { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = S * .3; ctx.shadowOffsetY = S * .05; } ctx.fillStyle = p.color; ctx.fillText(l, 0, y); ctx.shadowColor = 'transparent'; } });
  }
});
def('lower-third', {
  name: 'Lower Third', cat: 'Text', dur: 3.5, desc: 'Name and role bar that slides in — introduce yourself or a guest.',
  params: { name: P('text', 'Vinay Juneja', 'Name'), role: P('text', 'Web designer · 1655 Studio', 'Role'), y: P('range', .78, 'Height', { min: .1, max: .92, step: .01 }), theme: P('select', 'light', 'Card', { options: ['light', 'dark'] }) },
  top(ctx, p, k, env) {
    const U = U_(), inn = E.out3(k.t / .45), out = E.in3(1 - clamp((k.d - k.t) / .35)), x0 = W * .07, y0 = H * p.y;
    ctx.font = font(56 * U, 'Inter', 800); const w1 = ctx.measureText(p.name).width; ctx.font = font(34 * U, 'Inter', 500); const w2 = ctx.measureText(p.role).width;
    const cw = Math.max(w1, w2) + 70 * U, ch = 150 * U, rev = clamp(inn - out);
    ctx.fillStyle = env.accent; ctx.fillRect(x0, y0 - ch / 2 + ch * (1 - clamp(inn * 1.6)) / 2, 12 * U, ch * clamp(inn * 1.6) * (1 - out));
    ctx.save(); ctx.beginPath(); ctx.rect(x0 + 12 * U, y0 - ch / 2, cw * rev, ch); ctx.clip();
    ctx.fillStyle = p.theme === 'dark' ? 'rgba(14,14,16,.92)' : 'rgba(255,255,255,.95)'; ctx.fillRect(x0 + 12 * U, y0 - ch / 2, cw, ch);
    ctx.textBaseline = 'middle'; ctx.fillStyle = p.theme === 'dark' ? '#fff' : '#111'; ctx.font = font(56 * U, 'Inter', 800); ctx.fillText(p.name, x0 + 46 * U, y0 - 24 * U);
    ctx.fillStyle = p.theme === 'dark' ? '#b5b5bd' : '#55555c'; ctx.font = font(34 * U, 'Inter', 500); ctx.fillText(p.role, x0 + 46 * U, y0 + 34 * U); ctx.restore();
  }
});
def('chapter-card', {
  name: 'Chapter Card', cat: 'Text', dur: 2, desc: 'Full-screen chapter title that wipes in and out between sections.',
  params: { num: P('text', '01', 'Number'), title: P('text', 'The problem', 'Title'), theme: P('select', 'dark', 'Theme', { options: ['dark', 'light', 'accent'] }) },
  top(ctx, p, k, env) {
    const U = U_(), inn = E.io3(k.t / .4), out = E.io3((k.t - (k.d - .4)) / .4), bg = { dark: '#0d0d0f', light: '#f3efe6', accent: env.accent }[p.theme], fg = p.theme === 'dark' ? '#fff' : '#111';
    const top = H * (1 - inn), bot = H * (1 - out); if (bot <= top) return;
    ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, bot - top); ctx.clip(); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const ta = clamp((k.t - .25) / .3) * clamp((k.d - k.t - .3) / .2); ctx.globalAlpha = ta; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = font(300 * U, 'Anton', 400); ctx.lineWidth = 4 * U; ctx.strokeStyle = p.theme === 'accent' ? '#111' : env.accent; ctx.strokeText(p.num, W / 2, H * .42 + (1 - ta) * 30);
    ctx.font = font(84 * U, 'Inter', 900); const lines = wrapLines(ctx, String(p.title).toUpperCase(), W * .8);
    ctx.fillStyle = fg; lines.forEach((l, i) => ctx.fillText(l, W / 2, H * .6 + i * 96 * U));
    ctx.restore();
  }
});
def('checklist', {
  name: 'Checklist', cat: 'Text', dur: 4, desc: 'Points tick off one by one in a clean card — great for tips and steps.',
  params: { title: P('text', 'Your site needs', 'Title'), items: P('text', 'A clear offer\nProof from clients\nOne booking button', 'Items (one per line)'), y: P('range', .3, 'Height', { min: .1, max: .9, step: .01 }) },
  top(ctx, p, k, env) {
    const U = U_(), items = String(p.items).split('\n').filter(Boolean), cw = Math.min(W * .84, 900 * U), lh = 96 * U, ch = (p.title ? 110 * U : 30 * U) + items.length * lh + 30 * U;
    const inn = E.outBack(k.t / .4), out = E.in3(1 - clamp((k.d - k.t) / .3)), x0 = (W - cw) / 2, y0 = H * p.y - ch / 2;
    ctx.translate(W / 2, H * p.y); const s = clamp(inn) * (1 - out * .2); ctx.scale(s, s); ctx.globalAlpha = 1 - out; ctx.translate(-W / 2, -H * p.y);
    shadowed(ctx, 50 * U, 18 * U, .35, () => { ctx.fillStyle = '#fff'; rr(ctx, x0, y0, cw, ch, 34 * U); ctx.fill(); });
    ctx.textBaseline = 'middle'; let y = y0 + 30 * U;
    if (p.title) { ctx.fillStyle = '#111'; ctx.font = font(52 * U, 'Inter', 900); ctx.fillText(p.title, x0 + 44 * U, y + 36 * U); y += 100 * U; }
    const step = Math.min(.6, (k.d - 1) / Math.max(1, items.length));
    items.forEach((it, i) => {
      const t0 = .35 + i * step, a = clamp((k.t - t0) / .2), tick = clamp((k.t - t0 - .18) / .25), cy = y + lh / 2;
      ctx.globalAlpha = (1 - out) * (.25 + .75 * a); ctx.strokeStyle = '#d8d8dd'; ctx.lineWidth = 4 * U; rr(ctx, x0 + 44 * U, cy - 26 * U, 52 * U, 52 * U, 14 * U); ctx.stroke();
      if (tick > 0) { ctx.fillStyle = env.accent; rr(ctx, x0 + 44 * U, cy - 26 * U, 52 * U, 52 * U, 14 * U); ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 7 * U; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
        const pts = [[x0 + 57 * U, cy], [x0 + 67 * U, cy + 11 * U], [x0 + 85 * U, cy - 11 * U]]; ctx.moveTo(...pts[0]); if (tick < .5) ctx.lineTo(lerp(pts[0][0], pts[1][0], tick * 2), lerp(pts[0][1], pts[1][1], tick * 2)); else { ctx.lineTo(...pts[1]); ctx.lineTo(lerp(pts[1][0], pts[2][0], (tick - .5) * 2), lerp(pts[1][1], pts[2][1], (tick - .5) * 2)); } ctx.stroke(); }
      ctx.fillStyle = '#111'; ctx.font = font(46 * U, 'Inter', 700); ctx.fillText(it, x0 + 124 * U + (1 - a) * 20, cy); y += lh;
    });
  }
});
def('quote-card', {
  name: 'Quote Card', cat: 'Text', dur: 3.5, desc: 'A testimonial or quote on an elegant card over a dimmed background.',
  params: { text: P('text', 'Our bookings doubled in the first month.', 'Quote'), author: P('text', '— A happy client', 'Author'), y: P('range', .45, 'Height', { min: .15, max: .85, step: .01 }) },
  top(ctx, p, k, env) {
    const U = U_(), inn = E.out3(k.t / .45), out = clamp((k.d - k.t) / .3); ctx.fillStyle = `rgba(0,0,0,${.5 * inn * out})`; ctx.fillRect(0, 0, W, H);
    const cw = Math.min(W * .84, 920 * U); ctx.font = font(66 * U, 'Instrument Serif', 400, 'italic'); const lines = wrapLines(ctx, p.text, cw - 120 * U), ch = 190 * U + lines.length * 78 * U + 80 * U;
    ctx.globalAlpha = out; ctx.translate(W / 2, H * p.y + (1 - inn) * 60 * U); ctx.translate(-cw / 2, -ch / 2);
    shadowed(ctx, 60 * U, 20 * U, .4, () => { ctx.fillStyle = '#f7f4ee'; rr(ctx, 0, 0, cw, ch, 30 * U); ctx.fill(); });
    ctx.fillStyle = env.accent; ctx.font = font(260 * U, 'Instrument Serif', 400); ctx.textBaseline = 'top'; ctx.fillText('“', 44 * U, 18 * U);
    ctx.fillStyle = '#16161a'; ctx.font = font(66 * U, 'Instrument Serif', 400, 'italic'); lines.forEach((l, i) => ctx.fillText(l, 60 * U, 170 * U + i * 78 * U));
    ctx.fillStyle = '#6b6b72'; ctx.font = font(36 * U, 'Inter', 700); ctx.fillText(p.author, 60 * U, ch - 80 * U);
  }
});
def('word-stack', {
  name: 'Word Stack', cat: 'Text', dur: 2.5, desc: 'Big words slam in one per beat and stack up — punchy hook text.',
  params: { text: P('text', 'STOP\nBUILDING\nUGLY\nWEBSITES', 'Lines'), y: P('range', .45, 'Height', { min: .15, max: .85, step: .01 }), dim: P('bool', true, 'Dim background') },
  top(ctx, p, k, env) {
    const U = U_(), lines = String(p.text).toUpperCase().split('\n').filter(Boolean), n = lines.length, beat = Math.min(.32, (k.d * .6) / n), out = clamp((k.d - k.t) / .25);
    if (p.dim) { ctx.fillStyle = `rgba(0,0,0,${.45 * clamp(k.t / .2) * out})`; ctx.fillRect(0, 0, W, H); }
    const sizes = lines.map((l, i) => fitFont(ctx, [l], 'Anton', 400, W * .84, i % 2 ? 150 * U : 230 * U)); const total = sizes.reduce((a, b) => a + b * .98, 0);
    let y = H * p.y - total / 2; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    lines.forEach((l, i) => {
      const a = clamp((k.t - i * beat) / .12), s = sizes[i]; if (a <= 0) { y += s * .98; return; }
      ctx.save(); ctx.globalAlpha = out; ctx.font = font(s, 'Anton', 400); const x = W * .08, sc = 1 + .25 * (1 - E.out3(a));
      ctx.translate(x, y); ctx.scale(sc, sc);
      if (i === n - 1) { ctx.fillStyle = env.accent; ctx.fillText(l, 0, 0); } else if (i % 2) { ctx.lineWidth = 4 * U; ctx.strokeStyle = '#fff'; ctx.strokeText(l, 0, 0); } else { ctx.fillStyle = '#fff'; ctx.fillText(l, 0, 0); }
      ctx.restore(); y += s * .98;
    });
  }
});
def('bar-chart', {
  name: 'Bar Chart', cat: 'Text', dur: 3.5, desc: 'Animated bars with counting numbers — show before/after results.',
  params: { title: P('text', 'Conversion rate', 'Title'), data: P('text', 'Before:1.2, After:4.8', 'Data (label:value, …)'), unit: P('text', '%', 'Unit'), y: P('range', .3, 'Height', { min: .1, max: .9, step: .01 }) },
  top(ctx, p, k, env) {
    const U = U_(), rows = String(p.data).split(',').map(x => x.split(':')).filter(x => x.length === 2).map(([l, v]) => [l.trim(), parseFloat(v)]); if (!rows.length) return;
    const mx = Math.max(...rows.map(r => r[1])) || 1, cw = Math.min(W * .86, 940 * U), rh = 110 * U, ch = 140 * U + rows.length * rh, inn = E.outBack(k.t / .4), out = clamp((k.d - k.t) / .3);
    const x0 = (W - cw) / 2, y0 = H * p.y - ch / 2; ctx.globalAlpha = out; ctx.translate(W / 2, H * p.y); ctx.scale(clamp(inn), clamp(inn)); ctx.translate(-W / 2, -H * p.y);
    shadowed(ctx, 50 * U, 18 * U, .35, () => { ctx.fillStyle = 'rgba(16,16,20,.94)'; rr(ctx, x0, y0, cw, ch, 32 * U); ctx.fill(); });
    ctx.fillStyle = '#fff'; ctx.font = font(48 * U, 'Inter', 900); ctx.textBaseline = 'middle'; ctx.fillText(p.title, x0 + 44 * U, y0 + 70 * U);
    rows.forEach(([l, v], i) => {
      const g = E.out3((k.t - .4 - i * .25) / .9), y = y0 + 140 * U + i * rh, bw = (cw - 300 * U) * v / mx * g;
      ctx.fillStyle = '#9a9aa3'; ctx.font = font(34 * U, 'Inter', 700); ctx.fillText(l, x0 + 44 * U, y + 20 * U);
      ctx.fillStyle = i === rows.length - 1 ? env.accent : '#4a4a55'; rr(ctx, x0 + 44 * U, y + 44 * U, Math.max(4, bw), 40 * U, 10 * U); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = font(40 * U, 'Inter', 900); const val = v % 1 ? (v * g).toFixed(1) : Math.round(v * g); ctx.fillText(val + p.unit, x0 + 60 * U + Math.max(4, bw), y + 64 * U);
    });
  }
});
def('cta-button', {
  name: 'CTA Button', cat: 'Overlay', dur: 2.5, desc: 'A “Follow for more” button pops up and gets tapped.',
  params: { text: P('text', 'Follow for more', 'Text'), done: P('text', 'Following', 'After tap'), y: P('range', .8, 'Height', { min: .1, max: .92, step: .01 }) },
  top(ctx, p, k, env) {
    const U = U_(), tap = k.d * .55, tapped = k.t > tap, inn = E.outBack(k.t / .35), out = E.in3(1 - clamp((k.d - k.t) / .25));
    const label = tapped ? p.done : p.text; ctx.font = font(52 * U, 'Inter', 800); const bw = ctx.measureText(label).width + 110 * U, bh = 110 * U, cx = W / 2, cy = H * p.y;
    for (let r = 0; r < 2; r++) { const ph = ((k.t * 1.2 + r * .5) % 1); if (!tapped) { ctx.strokeStyle = hexA(env.accent, (1 - ph) * .6); ctx.lineWidth = 4 * U; rr(ctx, cx - bw / 2 - ph * 40 * U, cy - bh / 2 - ph * 40 * U, bw + ph * 80 * U, bh + ph * 80 * U, bh); ctx.stroke(); } }
    const press = k.t > tap - .06 && k.t < tap + .1 ? .92 : 1, s = clamp(inn) * press * (1 - out);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); shadowed(ctx, 40 * U, 14 * U, .4, () => { ctx.fillStyle = tapped ? '#fff' : env.accent; rr(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2); ctx.fill(); });
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, 2 * U); ctx.restore();
    if (k.t > tap - .5 && k.t < tap + .5) { const m = E.out3((k.t - tap + .5) / .44); shadowed(ctx, 12 * U, 5 * U, .4, () => cursorPath(ctx, lerp(W * .85, cx + 40 * U, m), lerp(H * .95, cy + 10 * U, m), 2.4 * U)); }
  }
});
def('date-stamp', {
  name: 'Date Stamp', cat: 'Overlay', dur: 0, desc: 'Camcorder REC dot, running timecode and an orange date stamp.',
  params: { date: P('text', '', 'Date (blank = today)'), rec: P('bool', true, 'REC dot') },
  top(ctx, p, k, env) {
    const U = U_(), d = p.date || new Date().toDateString().slice(4).toUpperCase(); ctx.textBaseline = 'middle';
    ctx.font = font(44 * U, 'Inter', 700); ctx.letterSpacing = 4 * U + 'px'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 8 * U;
    if (p.rec) { if (Math.floor(env.time * 1.6) % 2 === 0) { ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(70 * U, 90 * U, 16 * U, 0, 7); ctx.fill(); } ctx.fillStyle = '#fff'; ctx.fillText('REC', 104 * U, 92 * U);
      const s = env.time, tc = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}:${String(Math.floor(s * 30 % 30)).padStart(2, '0')}`; ctx.textAlign = 'right'; ctx.fillText(tc, W - 60 * U, 92 * U); }
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffa31a'; ctx.font = font(50 * U, 'Inter', 800); ctx.fillText(d, W - 60 * U, H - 110 * U); ctx.letterSpacing = '0px';
  }
});
def('confetti', {
  name: 'Confetti', cat: 'Overlay', dur: 2.5, desc: 'A burst of confetti — celebrate a win or a launch.',
  params: { ...XY, y: P('range', .55, 'Y', { min: 0, max: 1, step: .005 }), amount: P('range', 1, 'Amount', { min: .3, max: 2.5, step: .1 }) },
  top(ctx, p, k, env, f) {
    const U = U_(), r = rng(hashStr(f ? f.id : 'c')), n = Math.round(140 * p.amount), cols = [env.accent, '#ff1d67', '#4040ee', '#22c55e', '#ffffff', '#00d1ff'];
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (r() - .5) * 2.4, sp = (900 + r() * 1500) * U, t = k.t, drag = 1.6, vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp;
      const x = p.x * W + vx * (1 - Math.exp(-drag * t)) / drag + Math.sin(t * 6 + i) * 30 * U, y = p.y * H + vy * (1 - Math.exp(-drag * t)) / drag + 700 * U * t * t * .6;
      const a = clamp((k.d - t) / .5), rot = t * (4 + r() * 8) + i, w = (12 + r() * 14) * U, h = w * (.4 + r() * .4);
      ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, Math.cos(t * 9 + i)); ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore();
    }
  }
});
def('circle-mark', {
  name: 'Circle Mark', cat: 'Overlay', dur: 2.5, desc: 'Hand-drawn circle and arrow to point at something — drag it into place.',
  params: { ...XY, y: P('range', .45, 'Y', { min: 0, max: 1, step: .005 }), size: P('range', .25, 'Size', { min: .05, max: .7, step: .01 }), label: P('text', 'look here', 'Label'), color: P('color', '', 'Colour') },
  top(ctx, p, k, env) {
    const U = U_(), col = p.color || env.accent, d = E.io3(k.t / .5), out = clamp((k.d - k.t) / .25), boil = rng(Math.floor(env.time * 10) + 3), rx = p.size * W / 2, ry = rx * .7, cx = p.x * W, cy = p.y * H;
    ctx.globalAlpha = out; ctx.strokeStyle = col; ctx.lineWidth = 11 * U; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i <= 50 * d; i++) { const a = -2.3 + i / 50 * Math.PI * 2.12, j = 1 + (boil() - .5) * .03; const x = cx + rx * j * Math.cos(a), y = cy + ry * j * Math.sin(a); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    const la = clamp((k.t - .45) / .35); if (p.label && la > 0) {
      const above = cy > H * .4, ly = above ? cy - ry - 170 * U : cy + ry + 170 * U, lx = clamp(cx + rx * .6, 160 * U, W - 160 * U);
      ctx.beginPath(); const sx = lx - 30 * U, sy = ly + (above ? 50 : -50) * U, ex = cx + rx * .35, ey = cy + (above ? -ry - 14 * U : ry + 14 * U); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx - 60 * U, (sy + ey) / 2, lerp(sx, ex, la), lerp(sy, ey, la)); ctx.stroke();
      if (la > .95) { const ang = Math.atan2(ey - (sy + ey) / 2, ex - (sx - 60 * U)); ctx.beginPath(); ctx.moveTo(ex - Math.cos(ang - .5) * 34 * U, ey - Math.sin(ang - .5) * 34 * U); ctx.lineTo(ex, ey); ctx.lineTo(ex - Math.cos(ang + .5) * 34 * U, ey - Math.sin(ang + .5) * 34 * U); ctx.stroke(); }
      ctx.globalAlpha = out * la; ctx.fillStyle = col; ctx.font = font(84 * U, 'Caveat', 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 10 * U; ctx.fillText(p.label, lx, ly);
    }
  }
});
def('magnifier', {
  name: 'Magnifier', cat: 'Overlay', dur: 2.5, desc: 'A round lens zooms into one spot of the frame — drag it over the detail.',
  params: { ...XY, y: P('range', .4, 'Y', { min: 0, max: 1, step: .005 }), zoom: P('range', 2, 'Zoom', { min: 1.3, max: 4, step: .1 }), size: P('range', .32, 'Lens size', { min: .12, max: .7, step: .01 }) },
  top(ctx, p, k, env) {
    const U = U_(), src = env.snapshot(), R = p.size * Math.min(W, H) / 2 * E.outBack(k.t / .35) * clamp((k.d - k.t) / .2), cx = p.x * W, cy = p.y * H; if (R < 2) return;
    shadowed(ctx, 40 * U, 16 * U, .5, () => { ctx.beginPath(); ctx.arc(cx, cy, R + 10 * U, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); });
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip(); const z = p.zoom; ctx.drawImage(src, cx - cx * z, cy - cy * z, W * z, H * z); ctx.restore();
    const g = ctx.createRadialGradient(cx - R * .35, cy - R * .4, 0, cx, cy, R); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(.6, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
  }
});

/* ---------- cut-out ---------- */
def('background', {
  name: 'Background Swap', cat: 'Camera', dur: 0, mask: true, desc: 'Replace or blur the room behind you — colour, gradient, image, blur or black & white.',
  params: { mode: P('select', 'blur', 'Background', { options: ['blur', 'color', 'gradient', 'image', 'mono', 'dark'] }), color: P('color', '#111114', 'Colour'), asset: P('asset', '', 'Image'), amount: P('range', 22, 'Blur', { min: 4, max: 60, step: 1 }) },
  pre(env, p, k) { env.needPerson = true; const e = env.k(k, .3, .3); if (p.mode === 'blur') env.bgBlur = Math.max(env.bgBlur, p.amount * e); if (p.mode === 'mono' && e > .5) env.bgFilter += ' grayscale(1) contrast(1.1)'; },
  behind(ctx, p, k, env) {
    const e = env.k(k, .3, .3); ctx.globalAlpha = e;
    if (p.mode === 'color') { ctx.fillStyle = p.color; ctx.fillRect(0, 0, W, H); }
    if (p.mode === 'dark') { ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(0, 0, W, H); }
    if (p.mode === 'gradient') { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, env.accent); g.addColorStop(.55, '#ff1d67'); g.addColorStop(1, '#2a1a6e'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (p.mode === 'image') { const a = env.asset(p.asset, k.t); if (a) drawCover(ctx, a, 0, 0, W, H); else { ctx.fillStyle = p.color; ctx.fillRect(0, 0, W, H); } }
  }
});
def('neon-outline', {
  name: 'Neon Outline', cat: 'Camera', dur: 3, mask: true, desc: 'A glowing neon line traces around you and pulses.',
  params: { color: P('color', '', 'Colour'), width: P('range', 10, 'Thickness', { min: 3, max: 30, step: 1 }) },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const col = p.color || env.accent, e = env.k(k, .3, .3), pulse = .75 + .25 * Math.sin(env.time * 8);
    dilate(env.tmp, env.person, p.width * U_(), col); ctx.globalAlpha = e; ctx.shadowColor = col; ctx.shadowBlur = 40 * pulse * U_(); ctx.drawImage(env.tmp, 0, 0); ctx.drawImage(env.tmp, 0, 0);
  }
});
def('echo-trail', {
  name: 'Echo Trail', cat: 'Camera', dur: 2.5, mask: true, desc: 'Ghost copies of you trail behind every move.',
  params: { count: P('range', 6, 'Echoes', { min: 2, max: 10, step: 1 }), color: P('color', '', 'Tint') },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env, f) {
    const st = env.store(f), n = p.count | 0; st.ring = st.ring || []; st.i = (st.i || 0) + 1;
    if (st.i % 2 === 0) { let c = st.ring.length >= 10 ? st.ring.shift() : mkCanvas(Math.round(W / 2), Math.round(H / 2)); const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.drawImage(env.person, 0, 0, c.width, c.height); st.ring.push(c); }
    const col = p.color || env.accent, e = env.k(k, .2, .3), list = st.ring.slice(-n - 1, -1);
    list.forEach((c, i) => { const a = (i + 1) / (list.length + 1); const t2 = env.tmp2.getContext('2d'); t2.clearRect(0, 0, W, H); t2.drawImage(c, 0, 0, W, H); t2.globalCompositeOperation = 'source-atop'; t2.fillStyle = hexA(col.length === 7 ? col : '#FEBB22', .55); t2.fillRect(0, 0, W, H); t2.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a * .7 * e; ctx.drawImage(env.tmp2, 0, 0); });
  }
});
def('mirror-me', {
  name: 'Mirror Twin', cat: 'Camera', dur: 2.5, mask: true, desc: 'A mirrored twin of you appears on the other side.',
  params: { shift: P('range', .32, 'Distance', { min: 0, max: .6, step: .01 }) },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const h = env.headCam, dir = h.x < W / 2 ? 1 : -1, e = E.outBack(k.t / .4) * clamp((k.d - k.t) / .25), tx = W - h.x + dir * W * p.shift;
    ctx.globalAlpha = clamp(e); ctx.filter = 'brightness(.9)'; ctx.translate(tx, 0); ctx.scale(-1, 1); ctx.translate(-h.x, 0); ctx.translate(h.x, H); ctx.scale(lerp(.6, 1, clamp(e)), lerp(.6, 1, clamp(e))); ctx.translate(-h.x, -H); ctx.drawImage(env.person, 0, 0);
  }
});
def('face-follow', {
  name: 'Face Follow', cat: 'Camera', dur: 0, desc: 'Auto-reframe: the camera keeps your face centred and zoomed (great for wide clips in 9:16).',
  params: { zoom: P('range', 1.25, 'Zoom', { min: 1, max: 2.5, step: .05 }), height: P('range', .38, 'Face height', { min: .2, max: .6, step: .01 }) },
  pre(env) { env.needPerson = true; },
  camera(cam, p, k, env) {
    const e = env.k(k, .4, .4), h = env.head; if (!h) return; const s = lerp(1, p.zoom, e); cam.s *= s;
    cam.dx += clamp((W / 2 - h.x) * e, (W - h.x) * (1 - s), h.x * (s - 1)); cam.dy += clamp((H * p.height - h.y) * e, (H - h.y) * (1 - s), h.y * (s - 1));
  }
});
def('pop-out', {
  name: 'Pop-Out Frame', cat: 'Camera', dur: 3, mask: true, desc: 'You step out of a framed photo — head breaks over the frame edge (3D pop-out).',
  params: { color: P('color', '#f3efe6', 'Outside colour'), top: P('range', .32, 'Frame top', { min: .1, max: .6, step: .01 }), border: P('color', '#ffffff', 'Frame colour') },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const e = E.out3(k.t / .45) * clamp((k.d - k.t) / .3), U = U_(), fx = W * .1, fy = H * p.top + (1 - e) * H * .2, fw = W * .8, fh = H * .86 - fy;
    ctx.globalAlpha = clamp(e * 1.5); ctx.fillStyle = p.color; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(fx, fy, fw, fh); ctx.fill('evenodd');
    ctx.strokeStyle = p.border; ctx.lineWidth = 22 * U; ctx.strokeRect(fx, fy, fw, fh);
  }
});

/* ---------- looks ---------- */
def('vhs', {
  name: 'VHS Tape', cat: 'Look', dur: 0, desc: 'Retro VHS: colour bleed, scan lines, tracking wobble and noise.',
  params: { amount: P('range', 1, 'Amount', { min: .2, max: 2, step: .1 }) },
  post(ctx, p, k, env) {
    const src = env.snapshot(), m = p.amount, r = rng(Math.floor(env.time * 30) + 9);
    ctx.save(); ctx.filter = 'saturate(1.3) contrast(1.05) blur(1px)'; ctx.globalCompositeOperation = 'copy'; ctx.drawImage(src, 0, 0); ctx.restore(); rgbSplit(ctx, env.snapshot(), 6 * m, env.tmp2);
    const band = (env.time * .35 % 1.2) * H; const s2 = env.snapshot(); for (let y = band - 60; y < band + 60; y += 6) ctx.drawImage(s2, 0, y, W, 6, (r() - .5) * 30 * m, y, W, 6);
    ctx.fillStyle = `rgba(0,0,0,${.16 * m})`; for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1.5);
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .25 * m; const t = grainTiles()[Math.floor(env.time * 24) % 4]; for (let x = 0; x < W; x += 256) for (let y = 0; y < H; y += 256) ctx.drawImage(t, x, y);
  }
});
def('film-8mm', {
  name: 'Super 8', cat: 'Look', dur: 0, desc: 'Home-movie film: warm fade, gate weave, flicker, dust and scratches.',
  params: { amount: P('range', 1, 'Amount', { min: .2, max: 2, step: .1 }) },
  post(ctx, p, k, env) {
    const src = env.snapshot(), m = p.amount, r = rng(Math.floor(env.time * 18) + 4), fl = 1 + (r() - .5) * .08 * m;
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.filter = `sepia(${.45 * m}) contrast(1.08) brightness(${fl}) saturate(.9)`; ctx.drawImage(src, (r() - .5) * 6 * m, (r() - .5) * 8 * m, W + 4, H + 4); ctx.restore();
    ctx.fillStyle = 'rgba(30,20,10,.5)'; for (let i = 0; i < 10 * m; i++) { ctx.beginPath(); ctx.arc(r() * W, r() * H, 1 + r() * 4, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,240,.35)'; ctx.lineWidth = 1.5; if (r() < .5) { const x = r() * W; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (r() - .5) * 20, H); ctx.stroke(); }
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(20,10,0,${.65 * Math.min(1, m)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
});
def('duotone', {
  name: 'Duotone', cat: 'Look', dur: 0, desc: 'Two-colour poster look — shadows in one colour, highlights in another.',
  params: { dark: P('color', '#1b1464', 'Shadows'), light: P('color', '', 'Highlights'), mix: P('range', 1, 'Strength', { min: 0, max: 1, step: .05 }) },
  post(ctx, p, k, env) {
    const src = env.snapshot(), t = env.tmp2.getContext('2d'); t.globalCompositeOperation = 'copy'; t.filter = 'grayscale(1) contrast(1.2)'; t.drawImage(src, 0, 0); t.filter = 'none';
    t.globalCompositeOperation = 'screen'; t.fillStyle = p.dark; t.fillRect(0, 0, W, H); t.globalCompositeOperation = 'multiply'; t.fillStyle = p.light || env.accent; t.fillRect(0, 0, W, H); t.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = p.mix; ctx.drawImage(env.tmp2, 0, 0);
  }
});
def('stutter', {
  name: 'Stutter', cat: 'Look', dur: 1.5, desc: 'Choppy stop-motion frame rate — a stylish hiccup.',
  params: { fps: P('range', 8, 'Frames per second', { min: 2, max: 15, step: 1 }) },
  post(ctx, p, k, env, f) {
    const st = env.store(f); if (!st.c) st.c = mkCanvas(); if (st.t === undefined || env.time - st.t >= 1 / p.fps - 1e-4 || env.time < st.t) { st.c.getContext('2d').drawImage(env.snapshot(), 0, 0); st.t = env.time; }
    ctx.globalCompositeOperation = 'copy'; ctx.drawImage(st.c, 0, 0);
  }
});
def('film-frame', {
  name: 'Film Strip', cat: 'Frame', dur: 3, desc: 'Your shot runs inside a film strip with sprocket holes.',
  params: { label: P('text', 'KODAK 400TX', 'Edge text') },
  wrap(ctx, src, p, k, env) {
    const U = U_(), e = E.out3(k.t / .4), out = clamp((k.d - k.t) / .25); ctx.fillStyle = '#0c0c0c'; ctx.fillRect(0, 0, W, H);
    const side = W * .1, fw = W - side * 2, s = fw / W, off = (env.time * 120 * U) % (90 * U);
    ctx.save(); ctx.globalAlpha = out; ctx.translate(0, (1 - e) * H * .3);
    ctx.drawImage(src, side, H * (1 - s) / 2, fw, H * s);
    ctx.fillStyle = '#e8e2d2'; for (const x of [side * .3, W - side * .7]) for (let y = -off; y < H; y += 90 * U) rr(ctx, x, y, side * .4, 52 * U, 8 * U), ctx.fill();
    ctx.fillStyle = '#ffa31a'; ctx.font = font(26 * U, 'Inter', 700); ctx.save(); ctx.translate(W - side * .15, H * .2); ctx.rotate(Math.PI / 2); ctx.fillText(p.label + '  ▸ 24', 0, 0); ctx.restore(); ctx.restore();
  }
});

/* ---------- transitions (cut sits in the middle) ---------- */
/* motion blur: averages n copies of src spread along (dx, dy) — equal weights via 1/(i+1) alpha */
function mblur(ctx, src, x, y, dx, dy, n = 8) { if (n <= 1 || Math.hypot(dx, dy) < 1) { ctx.drawImage(src, x, y); return; } const a0 = ctx.globalAlpha; for (let i = 0; i < n; i++) { const f = i / (n - 1) - .5; ctx.globalAlpha = a0 / (i + 1); ctx.drawImage(src, x + dx * f, y + dy * f); } ctx.globalAlpha = a0; }
function shadeHex(hex, k) { const m = /^#?([\da-f]{6})/i.exec(hex || ''); if (!m) return hex; const n = parseInt(m[1], 16), f = c => Math.round(Math.max(0, Math.min(255, k < 0 ? c * (1 + k) : c + (255 - c) * k))); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join(''); }
const TRDEF = { cat: 'Transition', dur: .6, transition: true };
def('zoom-through', { ...TRDEF, name: 'Zoom Through', desc: 'Punches deep into the frame and lands on the next shot.', params: { power: P('range', 1, 'Power', { min: .3, max: 2, step: .1 }) },
  post(ctx, p, k, env) { const { a } = TR(k), src = env.snapshot(), s = 1 + 2.2 * a * p.power; ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.setTransform(s, 0, 0, s, W / 2 * (1 - s), H / 2 * (1 - s)); ctx.drawImage(src, 0, 0); ctx.restore();
    for (let i = 1; i <= 6 && a > .05; i++) { const s2 = s * (1 + i * .04 * a); ctx.globalAlpha = .18; ctx.setTransform(s2, 0, 0, s2, W / 2 * (1 - s2), H / 2 * (1 - s2)); ctx.drawImage(src, 0, 0); } } });
def('spin-cut', { ...TRDEF, name: 'Spin', desc: 'The frame spins out and the next shot spins in.', params: {},
  post(ctx, p, k, env) { const { a, out } = TR(k), src = env.snapshot(), rot = (out ? 1 : -1) * a * Math.PI * .7, s = 1 + .6 * a; if (a < .003) return;
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.filter = `blur(${(28 * U_()).toFixed(0)}px) brightness(.7)`; const z = 1.6; ctx.setTransform(z, 0, 0, z, W / 2 * (1 - z), H / 2 * (1 - z)); ctx.drawImage(src, 0, 0); ctx.restore();   /* blurred backdrop instead of black corners */
    for (let i = 4; i >= 0; i--) { ctx.save(); ctx.globalAlpha = i ? .16 * a : 1; ctx.translate(W / 2, H / 2); ctx.rotate(rot - (out ? 1 : -1) * i * .05 * a); ctx.scale(s, s); ctx.drawImage(src, -W / 2, -H / 2); ctx.restore(); } } });
def('swipe', { ...TRDEF, name: 'Smooth Push', desc: 'The shot pushes off-screen with motion blur and the next one slides in at full speed — one continuous move through the cut.', params: { dir: P('select', 'left', 'Direction', { options: ['left', 'right', 'up', 'down'] }), color: P('color', '', 'Seam glow (optional)') },
  post(ctx, p, k, env) { const src = env.snapshot(), [vx, vy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[p.dir] || [-1, 0], D = vx ? W : H, s = E.io3(k.u);
    const off = (k.u < .5 ? s : s - 1) * D, e = .5 / (30 * Math.max(.2, k.d)), vel = Math.abs(E.io3(clamp(k.u + e)) - E.io3(clamp(k.u - e))) * D * 1.15;
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    const tiles = [-1, 0, 1].map(tile => [vx * (off + tile * D), vy * (off + tile * D)]).filter(([ox, oy]) => Math.abs(vx ? ox : oy) < D);
    for (const [ox, oy] of tiles) ctx.drawImage(src, ox, oy);   /* solid base first, so the blurred copies never show a gap at the seam */
    if (vel > 6) for (const [ox, oy] of tiles) mblur(ctx, src, ox, oy, vx * vel, vy * vel, 9);
    if (p.color && vel > 4) { const seam = ((off % D) + D) % D, g = vx ? ctx.createLinearGradient(seam - 80, 0, seam + 80, 0) : ctx.createLinearGradient(0, seam - 80, 0, seam + 80); g.addColorStop(0, hexA(p.color, 0)); g.addColorStop(.5, hexA(p.color, Math.min(.85, vel / D * 6))); g.addColorStop(1, hexA(p.color, 0)); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    ctx.restore(); } });
def('iris', { ...TRDEF, name: 'Iris', desc: 'A soft-edged circle closes on your face as the shot leans in, then opens on the next one.', params: { color: P('color', '#000000', 'Colour') },
  post(ctx, p, k, env) { const { a } = TR(k), h = env.headCam, src = env.snapshot(), m = Math.min(W, H), Rmax = Math.hypot(Math.max(h.x, W - h.x), Math.max(h.y, H - h.y)) * 1.05, R = Math.max(0, Rmax * (1 - E.io3(a))), fe = m * .07, z = 1 + .1 * E.io3(a);
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.setTransform(z, 0, 0, z, h.x * (1 - z), h.y * (1 - z)); ctx.drawImage(src, 0, 0); ctx.restore();
    const g = ctx.createRadialGradient(h.x, h.y, Math.max(0, R - fe), h.x, h.y, R + fe * .4); g.addColorStop(0, hexA(p.color, 0)); g.addColorStop(1, hexA(p.color, 1)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (R > fe && a > .05) { ctx.strokeStyle = `rgba(255,255,255,${.22 * Math.sin(Math.PI * Math.min(1, a * 1.2))})`; ctx.lineWidth = m * .004; ctx.beginPath(); ctx.arc(h.x, h.y, R - fe * .35, 0, 7); ctx.stroke(); } } });
def('light-leak', { ...TRDEF, dur: .9, name: 'Light Leak', desc: 'A warm burst of film light washes over the cut.', params: { warmth: P('select', 'warm', 'Colour', { options: ['warm', 'pink', 'cool'] }) },
  post(ctx, p, k) { const { a } = TR(k), cols = { warm: ['255,140,40', '255,200,80'], pink: ['255,40,120', '255,170,90'], cool: ['80,140,255', '170,120,255'] }[p.warmth];
    ctx.globalCompositeOperation = 'screen'; for (let i = 0; i < 3; i++) { const x = W * lerp(-.2, 1.2, k.u) + i * W * .25, y = H * (.3 + i * .22), R = Math.max(W, H) * (.45 + .2 * i); const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(${cols[i % 2]},${.95 * a})`); g.addColorStop(1, `rgba(${cols[i % 2]},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = `rgba(255,250,235,${.45 * a * a})`; ctx.fillRect(0, 0, W, H); } });
def('stripes', { ...TRDEF, dur: .8, name: 'Stripes', desc: 'Shaded diagonal bars sweep across with soft shadows to cover the cut.', params: { color: P('color', '', 'Colour') },
  post(ctx, p, k, env) { const n = 7, L = Math.hypot(W, H), bw = L / n, { out } = TR(k), u = k.u, col = p.color || env.accent, U = U_(); ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-.5); ctx.translate(-L / 2, -L / 2);
    for (let i = 0; i < n; i++) { const c = out ? E.out3(clamp(u * 2 * 1.5 - i * .07)) : 1 - E.io3(clamp((u - .5) * 2 * 1.5 - i * .07)); if (c <= 0) continue; const len = L * c, dark = i % 2, g = ctx.createLinearGradient(i * bw, 0, (i + 1) * bw, 0);
      if (dark) { g.addColorStop(0, '#16161a'); g.addColorStop(1, '#0b0b0d'); } else { g.addColorStop(0, col); g.addColorStop(1, shadeHex(col, -.18)); }
      ctx.shadowColor = 'rgba(0,0,0,.38)'; ctx.shadowBlur = 40 * U; ctx.shadowOffsetX = 10 * U; ctx.fillStyle = g; ctx.fillRect(i * bw, 0, bw + 1, len); ctx.shadowColor = 'transparent';
      const hl = ctx.createLinearGradient(0, len - 120 * U, 0, len); hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(1, `rgba(255,255,255,${dark ? .08 : .22})`); ctx.fillStyle = hl; ctx.fillRect(i * bw, Math.max(0, len - 120 * U), bw + 1, Math.min(len, 120 * U)); }
    ctx.restore(); } });
def('pixelate', { ...TRDEF, name: 'Pixelate', desc: 'The frame breaks into big pixels and rebuilds as the next shot.', params: {},
  post(ctx, p, k, env) { const { a } = TR(k), b = Math.max(1, Math.round(1 + a * 70)); if (b < 2) return; const src = env.snapshot(), w = Math.max(1, Math.round(W / b)), h = Math.max(1, Math.round(H / b)), t = env.tmp2.getContext('2d');
    t.imageSmoothingEnabled = true; t.clearRect(0, 0, W, H); t.drawImage(src, 0, 0, w, h); ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'copy'; ctx.drawImage(env.tmp2, 0, 0, w, h, 0, 0, W, H); ctx.imageSmoothingEnabled = true; } });
def('shutter', { ...TRDEF, name: 'Shutter', desc: 'Shaded metal shutter blades rotate shut with a soft flash, then open on the next shot.', params: {},
  post(ctx, p, k, env) { const { a } = TR(k), q = E.io3(a), R = Math.hypot(W, H) * .62 * (1 - q), rot = q * Math.PI / 2.4, cx = W / 2, cy = H / 2, far = Math.hypot(W, H) * 1.2, U = U_(); if (q < .01) return;
    const pt = (an, r) => [cx + r * Math.cos(an), cy + r * Math.sin(an)];
    for (let i = 0; i < 6; i++) { const a0 = rot + i * Math.PI / 3, a1 = a0 + Math.PI / 3, [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), [x2, y2] = pt(a1 + 1.05, far), [x3, y3] = pt(a0 + 1.05, far);
      const g = ctx.createLinearGradient(x0, y0, x2, y2); g.addColorStop(0, i % 2 ? '#2a2a31' : '#33333b'); g.addColorStop(.5, '#17171c'); g.addColorStop(1, '#0c0c10');
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 36 * U; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2.5 * U; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x3, y3); ctx.stroke(); }
    if (a > .88) { ctx.fillStyle = `rgba(255,250,240,${Math.min(.85, (a - .88) * 7)})`; ctx.fillRect(0, 0, W, H); } } });
def('dip', { ...TRDEF, name: 'Dip to Colour', desc: 'The shot softens and fades down to black, white or your accent, then back up — a gentle exposure dip.', params: { color: P('select', 'black', 'Colour', { options: ['black', 'white', 'accent'] }) },
  post(ctx, p, k, env) { const { a } = TR(k), q = E.io3(a); if (q < .005) return; const src = env.snapshot(), U = U_(), col = { black: '#000', white: '#fff', accent: env.accent }[p.color] || '#000';
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.filter = `blur(${(q * 18 * U).toFixed(1)}px) brightness(${p.color === 'black' ? 1 - q * .4 : 1 + q * .9})`; ctx.drawImage(src, 0, 0); ctx.restore();
    ctx.globalAlpha = Math.pow(q, 1.35); ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } });
def('vhs-rewind', { ...TRDEF, dur: .9, name: 'VHS Rewind', desc: 'Tape-rewind glitch with tracking lines and a REWIND label.', params: {},
  post(ctx, p, k, env) { const { a } = TR(k), src = env.snapshot(), r = rng(Math.floor(env.time * 30) + 2), U = U_();
    for (let y = 0; y < H; y += 8) { const dx = Math.sin(y * .02 + env.time * 40) * 40 * a + (r() < .1 ? (r() - .5) * 200 * a : 0); ctx.drawImage(src, 0, y, W, 8, dx, y, W, 8); }
    rgbSplit(ctx, env.snapshot(), 14 * a, env.tmp2); ctx.fillStyle = `rgba(255,255,255,${.5 * a})`; for (let i = 0; i < 4; i++) ctx.fillRect(0, r() * H, W, 2 + r() * 6);
    if (a > .2) { ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.font = font(54 * U, 'Inter', 800); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 8; const x = 70 * U, y = 120 * U; for (const o of [0, 34]) { ctx.beginPath(); ctx.moveTo(x + (o + 34) * U, y - 22 * U); ctx.lineTo(x + o * U, y); ctx.lineTo(x + (o + 34) * U, y + 22 * U); ctx.fill(); } ctx.textBaseline = 'middle'; ctx.fillText('REWIND', x + 90 * U, y + 2 * U); } } });
def('door-split', { ...TRDEF, name: 'Doors', desc: 'The frame splits into two doors that slide apart over a soft blurred backdrop, then close on the next shot.', params: {},
  post(ctx, p, k, env) { const { a } = TR(k), q = E.io3(a), src = env.snapshot(), d = q * W / 2, U = U_();
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.filter = `blur(${(30 * U).toFixed(0)}px) brightness(.42) saturate(1.2)`; const z = 1.15; ctx.setTransform(z, 0, 0, z, W / 2 * (1 - z), H / 2 * (1 - z)); ctx.drawImage(src, 0, 0); ctx.restore();
    if (q < .002) { ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.drawImage(src, 0, 0); ctx.restore(); return; }
    for (const side of [0, 1]) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 50 * U; ctx.shadowOffsetX = side ? -8 * U : 8 * U; const x = side ? W / 2 + d : -d; ctx.drawImage(src, side * W / 2, 0, W / 2, H, x, 0, W / 2, H); ctx.restore();
      const ex = side ? W / 2 + d : W / 2 - d, g = ctx.createLinearGradient(ex, 0, ex + (side ? 60 : -60) * U, 0); const hv = Math.min(1, q * 10); g.addColorStop(0, `rgba(255,255,255,${.28 * hv})`); g.addColorStop(.08, `rgba(255,255,255,${.06 * hv})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(side ? ex : ex - 60 * U, 0, 60 * U, H); } } });
def('card-flip', { ...TRDEF, name: 'Card Flip', desc: 'The frame lifts into a rounded card and flips over, with light across its face, to reveal the next shot.', params: {},
  post(ctx, p, k, env) { const { a } = TR(k), q = E.io3(a), src = env.snapshot(), sx = Math.max(.003, Math.cos(q * Math.PI / 2)), lift = 1 - .14 * Math.sin(Math.PI * Math.min(1, a * 1.1)), U = U_();
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.filter = `blur(${(30 * U).toFixed(0)}px) brightness(.38)`; ctx.drawImage(src, 0, 0); ctx.restore();
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(sx * lift, lift); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 70 * U; ctx.shadowOffsetY = 30 * U; ctx.beginPath(); ctx.roundRect(-W / 2, -H / 2, W, H, 320 * U * (1 - lift)); ctx.fillStyle = '#000'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.clip(); ctx.drawImage(src, -W / 2, -H / 2);
      const g = ctx.createLinearGradient(-W / 2, 0, W / 2, 0); g.addColorStop(0, `rgba(255,255,255,${.22 * q})`); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(0,0,0,${.55 * q})`); ctx.fillStyle = g; ctx.fillRect(-W / 2, -H / 2, W, H); ctx.restore(); } });
def('focus-pull', { ...TRDEF, dur: .7, name: 'Focus Pull', desc: 'The shot drifts out of focus and leans in, the cut hides in the blur, and the next shot pulls back into sharp focus.', params: { power: P('range', 1, 'Strength', { min: .4, max: 2, step: .1 }) },
  post(ctx, p, k, env) { const { a } = TR(k), q = E.io3(a); if (q < .005) return; const src = env.snapshot(), U = U_(), z = 1 + .06 * q * p.power;
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.filter = `blur(${(q * 26 * U * p.power).toFixed(1)}px) brightness(${1 + q * .12})`; ctx.setTransform(z, 0, 0, z, W / 2 * (1 - z), H / 2 * (1 - z)); ctx.drawImage(src, 0, 0); ctx.restore(); } });
def('zoom-rush', { ...TRDEF, dur: .55, name: 'Zoom Rush', desc: 'A radial zoom blur rushes into the centre, the cut lands at peak speed, and the next shot settles out of the rush.', params: { power: P('range', 1, 'Strength', { min: .4, max: 2, step: .1 }) },
  post(ctx, p, k, env) { const { a } = TR(k), q = E.io3(a); if (q < .01) return; const src = env.snapshot(), base = 1 + .35 * q * p.power;
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.setTransform(base, 0, 0, base, W / 2 * (1 - base), H / 2 * (1 - base)); ctx.drawImage(src, 0, 0); ctx.restore();
    ctx.save(); for (let i = 1; i <= 10; i++) { const s2 = base * (1 + i * .025 * q * p.power); ctx.globalAlpha = 1 / (i + 1); ctx.setTransform(s2, 0, 0, s2, W / 2 * (1 - s2), H / 2 * (1 - s2)); ctx.drawImage(src, 0, 0); } ctx.restore();
    if (q > .6) { ctx.fillStyle = `rgba(255,255,255,${(q - .6) * .4})`; ctx.fillRect(0, 0, W, H); } } });

/* =====================================================================
   STYLE PRESETS — auto-build a full edit from the transcript
   ===================================================================== */
function sentences(words) {
  const out = []; let cur = [];
  for (const w of words) { cur.push(w); if (/[.!?]$/.test(w.w) || cur.length > 16) { out.push(cur); cur = []; } }
  if (cur.length) out.push(cur); return out.map(ws => ({ s: ws[0].s, e: ws[ws.length - 1].e, text: ws.map(w => w.w).join(' '), words: ws }));
}
function keyWord(ws) {
  const stop = new Set('the a an and or but to of in on for with is are was were be it this that i you we they my your our at as so do just not get got have has can will'.split(' '));
  const c = ws.filter(w => w.w.replace(/[^\w]/g, '').length > 3 && !stop.has(w.w.toLowerCase().replace(/[^\w]/g, '')));
  return (c.sort((a, b) => b.w.length - a.w.length)[0] || ws[0]);
}
const fxi = (type, start, end, params = {}) => ({ id: type + '-' + Math.random().toString(36).slice(2, 7), type, start: +start.toFixed(2), end: +end.toFixed(2), params });
const PRESETS = {
  'clean-creator': { name: 'Clean Creator', desc: 'Clean captions, warm grade, a punch-in at every new sentence.', build(words, dur) {
    const fx = [fxi('color-grade', 0, dur, { look: 'warm', mix: .8 }), fxi('pop-captions', 0, dur, { style: 'clean', pos: 'low', words: 3 })];
    sentences(words).forEach((s, i) => { if (i % 2 === 1) fx.push(fxi('punch-in', s.s, Math.min(s.e, s.s + 2.2), { amount: 1.16 })); });
    return fx; } },
  'hype': { name: 'Hype', desc: 'Boxed captions, punch-ins every few seconds, shakes and flashes on big words, grain.', build(words, dur) {
    const fx = [fxi('color-grade', 0, dur, { look: 'punch', mix: .8 }), fxi('film-grain', 0, dur, { amount: .3, vignette: .4 }), fxi('pop-captions', 0, dur, { style: 'boxed', pos: 'mid', words: 2 })];
    const ss = sentences(words); if (ss[0]) fx.push(fxi('slam-title', 0, Math.min(1.6, dur), { text: ss[0].words.slice(0, 4).map(w => w.w.replace(/[.,!?]/g, '')).join(' ').toUpperCase(), pos: 'high' }));
    let last = -9; ss.forEach(s => { if (s.s - last > 2.5) { fx.push(fxi('punch-in', s.s, Math.min(s.e, s.s + 1.4), { amount: 1.25 })); fx.push(fxi('flash', s.s, s.s + .25, {})); last = s.s; } });
    words.filter(w => /\d|!/.test(w.w)).slice(0, 6).forEach(w => fx.push(fxi('impact-shake', w.s, w.s + .45, { power: 1 })));
    return fx; } },
  'editorial': { name: 'Editorial', desc: 'Front-page intro, marker-swept key lines, matte grade, progress bar.', build(words, dur) {
    const ss = sentences(words), fx = [fxi('color-grade', 0, dur, { look: 'matte', mix: 1 }), fxi('progress-bar', 0, dur, {}), fxi('pop-captions', 2.6, dur, { style: 'serif', pos: 'low', words: 4 })];
    fx.push(fxi('front-page', 0, Math.min(2.6, dur), { headline: (ss[0]?.text || 'Big news').replace(/[.!?]$/, '').toUpperCase().slice(0, 60) }));
    ss.slice(1).forEach((s, i) => { if (i % 3 === 1) { const kw = keyWord(s.words); fx.push(fxi('marker', kw.s, Math.min(kw.s + 2, s.e + .5), { text: kw.w.replace(/[.,!?]/g, ''), pos: 'high' })); } });
    return fx; } },
  'cinematic': { name: 'Cinematic', desc: 'Letterbox, teal-orange, slow push, film grain, quiet captions.', build(words, dur) {
    return [fxi('cinema-bars', 0, dur, { size: .1 }), fxi('color-grade', 0, dur, { look: 'teal-orange', mix: .9 }), fxi('slow-push', 0, dur, { amount: 1.12 }), fxi('film-grain', 0, dur, { amount: .35, vignette: .5 }), fxi('pop-captions', 0, dur, { style: 'clean', pos: 'low', words: 4, upper: false })]; } },
  'viral-hook': { name: 'Viral Hook', desc: 'Word-stack hook, Hormozi captions, punch-ins, confetti on numbers, film grain.', build(words, dur) {
    const ss = sentences(words), fx = [fxi('color-grade', 0, dur, { look: 'punch', mix: .7 }), fxi('film-grain', 0, dur, { amount: .25, vignette: .35 })];
    const hookEnd = Math.min(2.2, dur); const hw = (ss[0]?.words || []).slice(0, 4).map(w => w.w.replace(/[^\w']/g, '').toUpperCase()).filter(Boolean);
    fx.push(fxi('word-stack', 0, hookEnd, { text: (hw.length ? hw : ['WATCH', 'THIS']).join('\n') }));
    fx.push(fxi('pop-captions', hookEnd, dur, { style: 'hormozi', anim: 'bounce', y: .7 }));
    let last = -9; ss.forEach(s => { if (s.s > hookEnd && s.s - last > 3) { fx.push(fxi('punch-in', s.s, Math.min(s.e, s.s + 1.5), { amount: 1.2 })); last = s.s; } });
    words.filter(w => /\d/.test(w.w)).slice(0, 2).forEach(w => fx.push(fxi('confetti', w.s, w.s + 2, { y: .45 })));
    return fx; } },
  'podcast-clip': { name: 'Podcast Clip', desc: 'Karaoke captions, name lower-third, soft background blur, progress bar.', build(words, dur) {
    return [fxi('background', 0, dur, { mode: 'blur', amount: 16 }), fxi('pop-captions', 0, dur, { style: 'karaoke', words: 4, y: .74 }), fxi('lower-third', .4, Math.min(dur, 4), {}), fxi('progress-bar', 0, dur, {}), fxi('color-grade', 0, dur, { look: 'warm', mix: .6 })]; } },
  'designer-mode': { name: 'Designer Mode', desc: 'Your niche look: boxed captions, text behind you on the hook, cursor click and a payment ping near the end.', build(words, dur) {
    const ss = sentences(words), fx = [fxi('color-grade', 0, dur, { look: 'warm', mix: .6 }), fxi('pop-captions', 0, dur, { style: 'boxed', pos: 'low', words: 3 })];
    if (ss[0]) fx.push(fxi('behind-me', 0, Math.min(2.4, dur), { text: keyWord(ss[0].words).w.replace(/[^\w]/g, '').toUpperCase() }));
    if (dur > 6) fx.push(fxi('live-cursor', dur * .45, dur * .45 + 2, {}));
    if (dur > 8) fx.push(fxi('notification', dur - 3.2, dur - .4, {}));
    ss.forEach((s, i) => { if (i % 2 === 1) fx.push(fxi('punch-in', s.s, Math.min(s.e, s.s + 1.8), { amount: 1.18 })); });
    return fx; } },
};

/* =====================================================================
   ENGINE
   ===================================================================== */
function containRect(sw, sh, dw, dh) { const s = Math.min(dw / sw, dh / sh), w = sw * s, h = sh * s; return { x: (dw - w) / 2, y: (dh - h) / 2, w, h, s }; }
/* where the source frame sits on the canvas. place = {fit:'fill'|'fit'|'blur', zoom, x, y, bg} */
function placeRect(fw, fh, pl) {
  const fit = pl && pl.fit || 'fill', z = pl && pl.zoom || 1;
  const r = fit === 'fill' ? coverRect(fw, fh, W, H) : containRect(fw, fh, W, H);
  return { x: W / 2 + (r.x - W / 2) * z + (pl && pl.x || 0) * W, y: H / 2 + (r.y - H / 2) * z + (pl && pl.y || 0) * H, w: r.w * z, h: r.h * z };
}
function setSize(w, h) { if (w === W && h === H) return; W = w; H = h; for (const k in TEX) delete TEX[k]; NOTE = null; G.Reelsmith.W = W; G.Reelsmith.H = H; }
const ASPECTS = { '9:16': [1080, 1920], '4:5': [1080, 1350], '3:4': [1080, 1440], '1:1': [1080, 1080], '2:3': [1080, 1620], '1.91:1': [1080, 566], '16:9': [1920, 1080], '4:3': [1440, 1080], '21:9': [2520, 1080], '2:1': [2160, 1080], '9:21': [1080, 2520] };

/* ---------- person cut-out refinement ----------
   The segmentation mask comes in soft and low-res: faces go see-through and edges smear into the room. This firms the
   inside of you up, snaps the edge to real edges in the picture (a guided filter on the frame), and steadies it frame
   to frame. Edge modes: natural, wide (keeps hair and headphones), tight, off. */
const MATTE = { natural: [.34, .66], wide: [.13, .46], tight: [.48, .80] };
function boxMean(a, out, w, h, r, t) {
  const n = (2 * r + 1) * (2 * r + 1);
  for (let y = 0; y < h; y++) { const o = y * w; let s = 0; for (let x = -r; x <= r; x++) s += a[o + (x < 0 ? 0 : x >= w ? w - 1 : x)];
    for (let x = 0; x < w; x++) { t[o + x] = s; s += a[o + (x + r + 1 >= w ? w - 1 : x + r + 1)] - a[o + (x - r < 0 ? 0 : x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[(y < 0 ? 0 : y >= h ? h - 1 : y) * w + x];
    for (let y = 0; y < h; y++) { out[y * w + x] = s / n; s += t[(y + r + 1 >= h ? h - 1 : y + r + 1) * w + x] - t[(y - r < 0 ? 0 : y - r) * w + x]; } }
}
function refineMatte(R, fd, md, mode, keep) {
  const n = R.w * R.h, { I, P, a, b, mI, mP, II, IP, t } = R.f, [lo, hi] = MATTE[mode] || MATTE.natural;
  let aSum = 0; for (let i = 3; i < md.length; i += 64) aSum += md[i]; const useA = aSum / (md.length / 64) < 250;
  for (let i = 0, j = 0; i < n; i++, j += 4) { I[i] = (fd[j] * .3 + fd[j + 1] * .59 + fd[j + 2] * .11) / 255; P[i] = (useA ? md[j + 3] : md[j]) / 255; a[i] = I[i] * I[i]; b[i] = I[i] * P[i]; }
  const r = Math.max(2, Math.round(Math.max(R.w, R.h) / 60)), eps = .0035;
  boxMean(I, mI, R.w, R.h, r, t); boxMean(P, mP, R.w, R.h, r, t); boxMean(a, II, R.w, R.h, r, t); boxMean(b, IP, R.w, R.h, r, t);
  for (let i = 0; i < n; i++) { const va = II[i] - mI[i] * mI[i], cv = IP[i] - mI[i] * mP[i], A = cv / (va + eps); a[i] = A; b[i] = mP[i] - A * mI[i]; }
  boxMean(a, II, R.w, R.h, r, t); boxMean(b, IP, R.w, R.h, r, t);
  const prev = keep && R.prev, out = R.img.data, q = R.q;
  for (let i = 0; i < n; i++) {
    let v = II[i] * I[i] + IP[i]; v = (v - lo) / (hi - lo); v = v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
    if (prev) { const d = Math.abs(v - prev[i]), wgt = Math.min(1, .45 + d * 3); v = prev[i] + (v - prev[i]) * wgt; }
    q[i] = v; out[i * 4 + 3] = v * 255;
  }
  if (!R.prev) R.prev = new Float32Array(n); R.prev.set(q);
}
class Engine {
  constructor(canvas) {
    this.out = canvas; this.octx = canvas.getContext('2d');
    this.small = mkCanvas(36, 64); this.sctx = this.small.getContext('2d', { willReadFrequently: true });
    this.alloc(); this.freezes = {}; this.cache = {}; this.cacheKey = ''; this.stores = {};
    this.project = Engine.blank();
  }
  alloc() {
    this.size = W + 'x' + H;
    this.comp = mkCanvas(); this.cctx = this.comp.getContext('2d');
    this.person = mkCanvas(); this.pctx = this.person.getContext('2d');
    this.tmp = mkCanvas(); this.tmp2 = mkCanvas(); this.snap = mkCanvas();
    this.head = { x: W / 2, y: H * .33, w: Math.min(W, H) * .3 }; this._headInit = false;
  }
  static blank() { return { w: W, h: H, fps: 30, duration: 10, accent: '#FEBB22', words: [], fx: [], assets: {} }; }
  setProject(p) { this.project = Object.assign(Engine.blank(), p); this.cache = {}; this.freezes = {}; this.stores = {}; }
  /* mask = CanvasImageSource where person is opaque, same size as frame */
  /* left and right edge of whatever is drawn on a layer (read from a small copy, so it is cheap) */
  inkSpan(L) {
    const sw = 160, sh = Math.max(1, Math.round(L.height * sw / L.width));
    if (!this.sideProbe || this.sideProbe.width !== sw || this.sideProbe.height !== sh) { this.sideProbe = mkCanvas(sw, sh); this.sideProbeCtx = this.sideProbe.getContext('2d', { willReadFrequently: true }); }
    const sc = this.sideProbeCtx; sc.clearRect(0, 0, sw, sh); sc.drawImage(L, 0, 0, sw, sh);
    const d = sc.getImageData(0, 0, sw, sh).data; let x0 = sw, x1 = -1;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (d[(y * sw + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
    return x1 < 0 ? null : [x0 * L.width / sw, (x1 + 1) * L.width / sw];
  }
  updateHead(mask, fw, fh, pl) {
    if (!mask) return; const s = this.sctx, cr = placeRect(fw, fh, pl);
    s.clearRect(0, 0, 36, 64); s.drawImage(mask, cr.x * 36 / W, cr.y * 64 / H, cr.w * 36 / W, cr.h * 64 / H);
    const d = s.getImageData(0, 0, 36, 64).data, A = (x, y) => d[(y * 36 + x) * 4 + 3] > 110;
    let top = -1; for (let y = 0; y < 64 && top < 0; y++) { let c = 0; for (let x = 0; x < 36; x++) c += A(x, y); if (c >= 2) top = y; }
    if (top < 0) return;
    let sx = 0, n = 0, wmax = 0; for (let y = top; y < Math.min(64, top + 8); y++) { let c = 0, minx = 99, maxx = -1; for (let x = 0; x < 36; x++) if (A(x, y)) { sx += x; n++; c++; minx = Math.min(minx, x); maxx = Math.max(maxx, x); } if (y >= top + 3) wmax = Math.max(wmax, maxx - minx + 1); }
    const hw = clamp(wmax / 36 * W, Math.min(W, H) * .12, Math.min(W, H) * .42), tgt = { x: (sx / n + .5) / 36 * W, y: top / 64 * H + hw * .62, w: hw };
    const a = this._headInit ? .35 : 1; this._headInit = true;
    for (const k of ['x', 'y', 'w']) this.head[k] = lerp(this.head[k], tgt[k], a);
  }
  /* refined person mask for this frame, in source space at a small working size */
  matte(src, mask, t) {
    const mode = this.project.matte || 'natural'; if (mode === 'off') return null;
    const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height; if (!sw || !sh) return null;
    const k = Math.min(1, 480 / Math.max(sw, sh)), w = Math.max(8, Math.round(sw * k)), h = Math.max(8, Math.round(sh * k));
    let R = this._mt; if (!R || R.w !== w || R.h !== h) { const n = w * h, F = () => new Float32Array(n); R = this._mt = { w, h, g: mkCanvas(w, h), o: mkCanvas(w, h), f: { I: F(), P: F(), a: F(), b: F(), mI: F(), mP: F(), II: F(), IP: F(), t: F() }, q: F(), prev: null, pt: -9 }; R.img = new ImageData(w, h); R.img.data.fill(255); }
    try {
      const g = R.g.getContext('2d', { willReadFrequently: true }); g.globalCompositeOperation = 'copy';
      g.drawImage(src, 0, 0, w, h); const fd = g.getImageData(0, 0, w, h).data;
      g.drawImage(mask, 0, 0, w, h); const md = g.getImageData(0, 0, w, h).data;
      refineMatte(R, fd, md, mode, Math.abs(t - R.pt) < .12 && R.mode === mode); R.pt = t; R.mode = mode;
      R.o.getContext('2d').putImageData(R.img, 0, 0); return R.o;
    } catch (e) { return null; }
  }
  activeAt(t) { return this.project.fx.filter(f => FX[f.type] && t >= f.start && t < f.end).sort((a, b) => (b.lane ?? 0) - (a.lane ?? 0)); }
  needsMask(t) { return this.activeAt(t).some(f => FX[f.type].mask); }
  /* frame: CanvasImageSource for time t; mask optional; assetFn(id, localT) → drawable; place: clip framing */
  render(t, frame, mask, assetFn, place) {
    if (this.size !== W + 'x' + H) this.alloc();
    const pr = this.project, c = this.cctx, fw = frame.videoWidth || frame.width, fh = frame.videoHeight || frame.height;
    const key = (window.Reelsmith.wordsKey ? window.Reelsmith.wordsKey(pr.words) : pr.words.length) + ':' + pr.fx.length; if (key !== this.cacheKey) { this.cache = {}; this.cacheKey = key; }
    const active = this.activeAt(t), kOf = f => { const d = Math.max(.001, f.end - f.start), tt = t - f.start; return { t: tt, d, u: clamp(tt / d) }; };
    const pOf = f => { const o = {}; const ps = FX[f.type].params; for (const k in ps) o[k] = (f.params && f.params[k] !== undefined && (f.params[k] !== '' || ps[k].type === 'text')) ? f.params[k] : ps[k].def; return o; };
    const self = this;
    const env = {
      W, H, time: t, duration: pr.duration, fps: pr.fps || 30, cuts: pr.cuts || [], accent: pr.accent || '#FEBB22', words: pr.words, cache: this.cache, tmp: this.tmp, tmp2: this.tmp2,
      bgBlur: 0, bgFilter: '', personFilter: '', needPerson: false, hidePerson: false, k: (k, a, b) => Math.min(clamp(k.t / a), clamp((k.d - k.t) / b)),
      source: frame, mask, person: this.person, place, head: this.head, active,
      asset: (id, lt) => assetFn ? assetFn(id, lt) : null,
      snapshot() { const s = self.snap.getContext('2d'); s.globalCompositeOperation = 'copy'; s.drawImage(self.comp, 0, 0); s.globalCompositeOperation = 'source-over'; return self.snap; },
      store(f) { let st = self.stores[f.id]; if (!st || st.lastT > t + .05 || t - st.lastT > 1) st = self.stores[f.id] = { lastT: t }; st.lastT = t; return st; },
      freeze(f) {
        let z = self.freezes[f.id];
        if (!z || z.start !== f.start) {
          z = { start: f.start, src: mkCanvas(fw, fh), mask: mask ? mkCanvas(fw, fh) : null };
          z.src.getContext('2d').drawImage(frame, 0, 0, fw, fh); if (mask) z.mask.getContext('2d').drawImage(mask, 0, 0, fw, fh);
          self.freezes[f.id] = z;
        }
        env.source = z.src; env.mask = z.mask;
      },
    };
    if (mask) this.updateHead(mask, fw, fh, place);
    for (const f of active) { const d = FX[f.type]; if (d.pre) d.pre(env, pOf(f), kOf(f), f); if (d.mask) env.needPerson = true; }
    const cam = { s: 1, dx: 0, dy: 0, rot: 0 };
    for (const f of active) { const d = FX[f.type]; if (d.camera) d.camera(cam, pOf(f), kOf(f), env); }
    const cr = placeRect(fw, fh, place), fxp = this.head.x, fyp = this.head.y;
    const applyCam = (ctx) => { ctx.translate(fxp + cam.dx, fyp + cam.dy); ctx.rotate(cam.rot); ctx.scale(cam.s, cam.s); ctx.translate(-fxp, -fyp); };
    const camPt = (x, y) => { const X = (x - fxp) * cam.s, Y = (y - fyp) * cam.s, c2 = Math.cos(cam.rot), s2 = Math.sin(cam.rot); return { x: fxp + cam.dx + X * c2 - Y * s2, y: fyp + cam.dy + X * s2 + Y * c2 }; };
    const hc = camPt(this.head.x, this.head.y); env.headCam = { x: hc.x, y: hc.y, w: this.head.w * cam.s }; env.cam = cam; env.applyCam = applyCam; env.srcRect = cr;
    // base
    c.save(); c.globalCompositeOperation = 'source-over'; c.fillStyle = (place && place.bg) || '#000'; c.fillRect(0, 0, W, H);
    if (place && place.fit === 'blur') { const cv = coverRect(fw, fh, W, H); c.save(); c.filter = 'blur(40px) brightness(.7)'; c.drawImage(env.source, cv.x - 80, cv.y - 80, cv.w + 160, cv.h + 160); c.restore(); }
    const bf = ((env.bgBlur > .3 ? `blur(${env.bgBlur.toFixed(1)}px) ` : '') + env.bgFilter).trim();
    c.save(); if (bf) c.filter = bf; applyCam(c); const pad = env.bgBlur > .3 ? env.bgBlur * 2 : 0; c.drawImage(env.source, cr.x - pad, cr.y - pad, cr.w + pad * 2, cr.h + pad * 2); c.restore();
    const hasPerson = env.needPerson && env.mask;
    if (hasPerson) {
      const rm = this.matte(env.source, env.mask, t); if (rm) { env.maskRaw = env.mask; env.mask = rm; }
      const p = this.pctx; p.save(); p.globalCompositeOperation = 'copy'; p.filter = rm ? 'blur(.6px)' : 'blur(2px)'; applyCam(p); p.drawImage(env.mask, cr.x, cr.y, cr.w, cr.h); p.restore();
      p.save(); p.globalCompositeOperation = 'source-in'; applyCam(p); p.drawImage(env.source, cr.x, cr.y, cr.w, cr.h); p.restore();
    } else if (env.needPerson) { this.pctx.clearRect(0, 0, W, H); }
    const ord = (st) => active.filter(f => FX[f.type][st]).forEach(f => {
      const sd = f.params && (f.params.side === 'left' || f.params.side === 'right') ? f.params.side : '';
      if (!sd) { c.save(); FX[f.type][st](c, pOf(f), kOf(f), env, f); c.restore(); return; }
      /* Side setting: draw on a layer of its own, find where the drawing is, then slide it to the left or right edge */
      const L = this.sideLayer && this.sideLayer.width === W && this.sideLayer.height === H ? this.sideLayer : (this.sideLayer = mkCanvas(W, H)), lc = L.getContext('2d');
      lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H); lc.save(); FX[f.type][st](lc, pOf(f), kOf(f), env, f); lc.restore();
      const b = this.inkSpan(L); if (!b) return;
      const m = W * .06, dx = sd === 'left' ? m - b[0] : W - m - b[1];
      c.save(); c.drawImage(L, Math.round(dx), 0); c.restore();
    });
    ord('bg'); ord('behind');
    if (hasPerson && !env.hidePerson) { c.save(); if (env.personFilter) c.filter = env.personFilter; c.drawImage(this.person, 0, 0); c.restore(); }
    else if (env.needPerson && !env.mask && !env.hidePerson && (env.bgBlur > .3 || env.bgFilter)) { c.save(); applyCam(c); c.drawImage(env.source, cr.x, cr.y, cr.w, cr.h); c.restore(); }
    ord('front');
    for (const f of active) { const d = FX[f.type]; if (!d.wrap) continue; const src = env.snapshot(); c.save(); c.clearRect(0, 0, W, H); d.wrap(c, src, pOf(f), kOf(f), env, f); c.restore(); }
    ord('top');
    const posts = active.filter(f => FX[f.type].post).sort((a, b) => (FX[a.type].cat === 'Look') - (FX[b.type].cat === 'Look'));
    for (const f of posts) { c.save(); FX[f.type].post(c, pOf(f), kOf(f), env, f); c.restore(); }
    c.restore();
    this.octx.imageSmoothingEnabled = true; this.octx.imageSmoothingQuality = this.fast ? 'medium' : 'high'; this.octx.drawImage(this.comp, 0, 0, this.out.width, this.out.height);
    this.pendingAsync = !!env.subtlePending;
  }
}

const lib = { P, def, POS, posY, clamp, lerp, E, rng, hashStr, mkCanvas, rr, font, wrapLines, fitFont, hexA, shadowed, strokeText, drawCover, coverRect, paperTex, grainTiles, dilate, TR, cursorPath, drawHeart, jagged, rgbSplit, bgBlurred, envelope: env, FONTS };
G.Reelsmith = { W, H, FX, PRESETS, Engine, loadFonts, groupWords, sentences, fxi, E, setSize, ASPECTS, placeRect, lib };
})(typeof window !== 'undefined' ? window : self);
