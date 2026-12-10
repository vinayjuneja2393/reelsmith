/* Reelsmith — preset pack 2: talking-head scenes, caption looks and more titles.
   Original designs. Every one reads your script: words appear the moment you say them. */
(function (G) {
'use strict';
const R = G.Reelsmith, X = R.VX, L = R.lib;
const { P, clamp, lerp, E, rng, rr, font, hexA, mkCanvas } = L;
const { preset, line, say, whole, metrics, glassRect, blurredFrame, LOOK, SPEED, TXT, STYLE, VFX, SRC, mediaIds, top, phrases, big, upw, capw, strong, bare, wscore, numOf, isW, txtOf, untilStop, fromStop, clause, ink, soft, mix, shade, isLight, vgrad, ENDS, PAUSE } = X;
const WH = () => [R.W, R.H], SC = () => X.sc();
Object.assign(X.LOOK_NAMES, { slap: 'Slap', wipeup: 'Wipe Up', push: 'Push', fade: 'Fade', unfold: 'Unfold', spin: 'Spin In', marker: 'Marker', stagger: 'Stagger', sweep: 'Sweep', type: 'Typewriter', bloom: 'Bloom', lift: 'Lift' });

/* ---------- shared helpers ---------- */
/* text as words: spoken words keep their times; your own text gets a gentle stagger from `t0` */
const toW = (v, t0 = 0, gap = .1) => isW(v) ? v : String(v ?? '').split(/\s+/).filter(Boolean).map((w, i) => ({ w, t0: t0 + i * gap }));
const firstT = v => (v && v.length ? v[0].t0 : 0);
const since = (o, v) => (o.tr - firstT(v)) * o.sp;
function wrap(c, words, f, maxW) {
  c.save(); c.font = f; const sp = c.measureText(' ').width, lines = [[]]; let lw = 0;
  for (const wd of words) { const w = c.measureText(wd.w).width; if (lines[lines.length - 1].length && lw + sp + w > maxW) { lines.push([]); lw = 0; } lines[lines.length - 1].push(wd); lw += (lw ? sp : 0) + w; }
  c.restore(); return lines.filter(l => l.length);
}
const keyIdx = ws => { let b = -1, bs = -1e9; ws.forEach((x, i) => { const s = wscore(x); if (s > bs) { bs = s; b = i; } }); return b; };
/* the frame as it was before a scene covers it (for framed or cut-out shots of you) */
const FR = {};
function grabFrame(o) {
  const [W, H] = WH(); let g = FR.c; if (!g || g.width !== W || g.height !== H) g = FR.c = mkCanvas(W, H);
  const key = o.env.time + ':' + (o.f ? o.f.id : ''); if (FR.k !== key) { const x = g.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(o.env.snapshot(), 0, 0); x.globalCompositeOperation = 'source-over'; FR.k = key; }
  return g;
}
const sceneVis = o => Math.min(E.out3(clamp(o.tr * o.sp / .4)), clamp(o.rem / .35));
const LY = {};
function lay() { const [W, H] = WH(); let c = LY.c; if (!c || c.width !== W || c.height !== H) c = LY.c = mkCanvas(W, H); const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.clearRect(0, 0, W, H); return c; }
/* a full-frame scene: paints its background (wipe up or fade), then lays out a 1080×1920 design box that fits any aspect */
function withScene(c, o, paintBg, body) {
  const snap = grabFrame(o), [W, H] = WH(), q = sceneVis(o); if (q <= 0) return;
  const e = E.io3(q), fade = o.p.look === 'fade'; let dst = c;
  if (fade) { dst = lay().getContext('2d'); dst.setTransform(c.getTransform()); }
  dst.save(); dst.setTransform(1, 0, 0, 1, 0, 0); if (!fade) { dst.beginPath(); dst.rect(0, 0, W, H * e); dst.clip(); } if (paintBg) paintBg(dst, W, H); dst.restore();
  const F = o.F, k = Math.min(F.w / 1080, F.h / 1920), Fk = { x0: F.x0 / k, y0: F.y0 / k, x1: F.x1 / k, y1: F.y1 / k }; Fk.w = Fk.x1 - Fk.x0; Fk.h = Fk.y1 - Fk.y0; Fk.cx = (Fk.x0 + Fk.x1) / 2; Fk.cy = (Fk.y0 + Fk.y1) / 2;
  dst.save(); if (!fade) { dst.beginPath(); dst.rect(F.x0, F.y0, F.w, F.h * e); dst.clip(); } dst.scale(k, k);
  try { body(dst, Object.assign({}, o, { F: Fk }), snap, q); } finally { dst.restore(); }
  if (fade) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = e; c.drawImage(LY.c, 0, 0); c.restore(); }
}
/* you, cropped around your face into a shape (local coordinates) */
function personFrame(c, o, snap, shape, x, y, w, h, r = 28, zoom = 1) {
  const [W, H] = WH(), hc = o.env.headCam || { x: W / 2, y: H * .33, w: Math.min(W, H) * .3 };
  let sw = Math.max(hc.w * (shape === 'circle' ? 2.6 : 2.9) / zoom, 60), sh = sw * h / w; if (sw > W) { sw = W; sh = sw * h / w; } if (sh > H) { sh = H; sw = sh * w / h; }
  let sx = clamp(hc.x - sw / 2, 0, W - sw), sy = clamp(hc.y - sh * .34, 0, H - sh);
  c.save(); c.beginPath(); if (shape === 'circle') c.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, 7); else c.roundRect(x, y, w, h, r); c.clip(); c.drawImage(snap, sx, sy, sw, sh, x, y, w, h); c.restore();
}
/* you, cut out of your background, scaled down to stand at the bottom of a scene */
function personCut(c, o, snap, k = .62, dy = 0) {
  const [W, H] = WH(), F = o.F;
  if (o.env.mask) { const dw = F.w * k, dh = F.h * k; c.drawImage(o.env.person, 0, 0, W, H, F.cx - dw / 2, F.y1 - dh + dy, dw, dh); return true; }
  const s = Math.min(F.w * .62, F.h * .36); personFrame(c, o, snap, 'circle', F.cx - s / 2, F.y1 - s - 90 + dy, s, s); return false;
}
function grid(c, W, H, minor, major, col, colMajor) {
  c.save(); c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); for (let x = 0; x <= W; x += minor) { c.moveTo(x + .5, 0); c.lineTo(x + .5, H); } for (let y = 0; y <= H; y += minor) { c.moveTo(0, y + .5); c.lineTo(W, y + .5); } c.stroke();
  if (major) { c.strokeStyle = colMajor; c.beginPath(); for (let x = 0; x <= W; x += major) { c.moveTo(x + .5, 0); c.lineTo(x + .5, H); } for (let y = 0; y <= H; y += major) { c.moveTo(0, y + .5); c.lineTo(W, y + .5); } c.stroke(); } c.restore();
}
/* text filled with something painted in canvas coordinates (the shot itself, a gradient…) */
const TF = {};
function fillText(c, txt, x, y, f, paint, align = 'center', ls = 0) {
  const [W, H] = WH(); let t = TF.c; if (!t || t.width !== W || t.height !== H) t = TF.c = mkCanvas(W, H);
  const x2 = t.getContext('2d'); x2.setTransform(1, 0, 0, 1, 0, 0); x2.globalCompositeOperation = 'source-over'; x2.clearRect(0, 0, W, H);
  x2.setTransform(c.getTransform()); x2.font = f; x2.letterSpacing = ls + 'px'; x2.textAlign = align; x2.textBaseline = 'alphabetic'; x2.fillStyle = '#fff'; x2.fillText(txt, x, y);
  x2.setTransform(1, 0, 0, 1, 0, 0); x2.globalCompositeOperation = 'source-in'; paint(x2, W, H); x2.globalCompositeOperation = 'source-over';
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(t, 0, 0); c.restore();
}
/* rough marker stroke (highlighter / underline) */
function marker(c, x, y, w, h, q, col, seed = 3) {
  if (q <= 0) return; const r = rng(seed), n = 8, ww = w * q; c.save(); c.fillStyle = col; c.beginPath(); c.moveTo(x, y + h * (.15 + r() * .2));
  for (let i = 1; i <= n; i++) c.lineTo(x + ww * i / n, y + h * (r() * .25)); for (let i = n; i >= 0; i--) c.lineTo(x + ww * i / n, y + h * (.82 + r() * .22)); c.closePath(); c.fill(); c.restore();
}
function scribble(c, x, y, w, q, col, lw = 10, seed = 5) {
  if (q <= 0) return; const r = rng(seed); c.save(); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
  const pts = 14; for (let i = 0; i <= pts * q; i++) { const px = x + w * i / pts, py = y + Math.sin(i * 1.7) * 6 + (r() - .5) * 6; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); c.restore();
}
function star(c, R0, r1, n) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 - Math.PI / 2, rr2 = i % 2 ? r1 : R0; i ? c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2) : c.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } c.closePath(); }
const CAPT = new Set(['pop-captions', 'caption-studio', 'subtle-captions']);
/* scenes with their own caption line hide it when a caption look already runs, so words never show twice */
const capsOn = o => (o.env.active || []).some(f => f !== o.f && (CAPT.has(f.type) || (R.FX[f.type] && R.FX[f.type].whole)));
const SCENE = (k = 'Scenes') => ({ kind: k, anchor: [.5, .5], noDepth: true });
/* the phrase around your strongest word: words before (≤b), the word, words after (≤a) */
function around(ws, b = 3, a = 3) { const k = top(ws, 1)[0]; return { pre: fromStop(ws.slice(0, k), b), key: big(ws[k]), post: untilStop(ws.slice(k + 1), a), k }; }
const asArr = v => isW(v) ? v : null;

/* ---------- captions: whole-video looks that follow every word you say ---------- */
const CAPS = (nW, y, sample) => ({ src: SRC(), sample: P('text', sample || 'Your words show up here the moment you say them', 'Sample text', { group: 'Text', hint: 'Shown until your script is read' }),
  words: P('number', nW, 'Words per line', { min: 1, max: 14, group: 'Captions' }), size: P('range', 1, 'Size', { min: .5, max: 1.8, step: .01, pct: true, group: 'Captions' }), y: P('range', y, 'Height', { min: .06, max: .94, step: .01, pct: true, group: 'Captions' }) });
const CG = {};
function capGroups(o, nW, maxC) {
  const all = o.S && o.S.all, key = (o.f ? o.f.id + ':' + o.f.start + ':' + o.f.end : 'x') + ':' + nW + ':' + maxC + ':' + (all ? all.length + ':' + (all[0] ? all[0].t0 : 0) : 'c:' + o.p.sample + ':' + o.d);
  if (CG.k === key) return CG.g; CG.k = key; return (CG.g = capGroupsRaw(o, nW, maxC));
}
function capGroupsRaw(o, nW, maxC) {
  let words; if (o.S && o.S.all) words = o.S.all.map(x => ({ w: x.w, s: x.t0, e: Math.max(x.t1, x.t0 + .12) }));
  else { const toks = String(o.p.sample || '').split(/\s+/).filter(Boolean), per = clamp(o.d / Math.max(1, toks.length), .22, .42); words = []; for (let r = 0, t = 0; t < o.d && toks.length; r++) for (let i = 0; i < toks.length && t < o.d; i++, t += per) words.push({ w: toks[i], s: t, e: t + per * .85 }); }
  return R.groupWords(words, Math.max(1, Math.round(nW)), maxC);
}
function capNow(o, nW, maxC) { const t = o.tr, g = capGroups(o, nW, maxC).find(g => t >= g.s - .03 && t < g.end); return g ? { g, t, vis: Math.min(clamp((t - g.s + .03) / .12), clamp((g.end - t) / .12)) } : null; }
const state = (w, t) => t >= w.e ? 'done' : t >= w.s ? 'now' : 'next';
function cap(id, o) { o.mask = false; o.kind = 'Captions'; o.anchor = [.5, .5]; o.noDepth = true; o.noTrim = true; o.dur = 0; o.whole = true; o.script = ws => ({ all: ws }); o.toText = S => ({ sample: txtOf(S.all.slice(0, 40)) }); preset(id, o); }
const capY = o => o.F.y0 + o.F.h * o.p.y;
function lineWidths(c, ws, f, gap) { c.save(); c.font = f; const sp = c.measureText(' ').width * gap, wd = ws.map(w => c.measureText(w.w).width); c.restore(); return { sp, wd, tot: wd.reduce((a, b) => a + b, 0) + sp * (ws.length - 1) }; }

cap('vx-cap-frost', {
  name: 'Frost Pill', thumb: { at: 1.2, y: .74, person: true, zoom: 1.35 }, desc: 'Lowercase words on a frosted-glass pill; what you have said is bright, what is coming waits in grey.',
  params: Object.assign({ look: LOOK(['fade', 'lift']), speed: SPEED() }, CAPS(5, .76), STYLE('#ffffff', '#ffffff', {}, 'Highlight')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 5, 32); if (!n) return; const { g, t, vis } = n, p = o.p, f = font(56, 'Inter', 600), ws = g.words.map(w => Object.assign({}, w, { w: w.w.toLowerCase() }));
    const m = lineWidths(c, ws, f, 1), fit = Math.min(1, (o.F.w * .9 - 70) / m.tot), y = capY(o), h = 84;
    c.save(); c.translate(0, y + (p.look === 'lift' ? (1 - vis) * 26 : 0)); c.scale(fit, fit); c.globalAlpha = vis * o.out;
    glassRect(c, o.env, -m.tot / 2 - 34, -h / 2, m.tot + 68, h, h / 2, 1);
    let x = -m.tot / 2; c.font = f; c.textBaseline = 'middle';
    ws.forEach((w, i) => { const st = state(w, t); c.fillStyle = st === 'next' ? hexA(p.c1, .42) : st === 'now' ? p.c2 : p.c1; c.fillText(w.w, x, 2); x += m.wd[i] + m.sp; });
    c.restore();
  },
});

cap('vx-cap-xray', {
  name: 'X-Ray Word', thumb: { at: 1.1, y: .7, person: true, zoom: 1.35 }, desc: 'Bold words pop in as you say them; the strongest word goes huge, filled with a negative of your own shot.',
  params: Object.assign({ look: LOOK(['pop', 'slap']), speed: SPEED() }, CAPS(3, .7), STYLE('#ffffff', '#FFD23F', {}, 'Highlight')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 3, 22); if (!n) return; const { g, t, vis } = n, p = o.p, ki = keyIdx(g.words), y = capY(o);
    const items = g.words.map((w, i) => ({ w: i === ki ? strong(w.w) : w.w, big: i === ki && wscore(w) >= 4, s: w.s, e: w.e }));
    const fs = it => it.big ? font(230, 'Anton', 400) : font(84, 'Inter', 900), gap = 26;
    c.save(); const ws = items.map(it => { c.font = fs(it); return c.measureText(it.w).width; }); c.restore();
    const tot = ws.reduce((a, b) => a + b, 0) + gap * (items.length - 1), k = Math.min(1, o.F.w * .92 / tot); let x = -tot / 2;
    c.save(); c.translate(0, y); c.scale(k, k); c.globalAlpha = vis * o.out;
    items.forEach((it, i) => {
      const q = clamp((t - it.s) / .16); if (q <= 0) { x += ws[i] + gap; return; } const sc = p.look === 'slap' ? lerp(1.5, 1, E.out3(q)) : Math.max(.01, E.outBack(q)), cx = x + ws[i] / 2;
      c.save(); c.translate(cx, 0); c.scale(sc, sc);
      if (it.big) { fillText(c, it.w, 0, 70, fs(it), (x2, W, H) => { x2.filter = 'invert(1) contrast(1.35) saturate(1.3)'; x2.drawImage(grabFrame(o), 0, 0); x2.filter = 'none'; x2.fillStyle = hexA(p.c2, .18); x2.fillRect(0, 0, W, H); }); c.font = fs(it); c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = hexA('#ffffff', .9); c.strokeText(it.w, 0, 70); }
      else { c.font = fs(it); c.textAlign = 'center'; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 18 * SC(); c.fillStyle = t < it.e + .05 && i === ki ? p.c2 : p.c1; c.fillText(it.w, 0, 30); }
      c.restore(); x += ws[i] + gap;
    });
    c.restore();
  },
});

cap('vx-cap-muse', {
  name: 'Muse Serif', thumb: { at: 1.4, y: .72, person: true, zoom: 1.35 }, desc: 'Clean sans words with your strongest word set large in an elegant italic serif, each landing as you say it.',
  params: Object.assign({ look: LOOK(['lift', 'fade']), speed: SPEED() }, CAPS(4, .72), STYLE('#ffffff', '#ffffff', {}, 'Serif word')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 4, 28); if (!n) return; const { g, t, vis } = n, p = o.p, ki = keyIdx(g.words), y = capY(o);
    const fs = i => i === ki ? font(118, 'Instrument Serif', 400, 'italic') : font(62, 'Inter', 600);
    c.save(); const ws = g.words.map((w, i) => { c.font = fs(i); return c.measureText(w.w).width; }); c.font = fs(-1); const sp = c.measureText(' ').width; c.restore();
    const tot = ws.reduce((a, b) => a + b, 0) + sp * (g.words.length - 1), k = Math.min(1, o.F.w * .9 / tot); let x = -tot / 2;
    c.save(); c.translate(0, y); c.scale(k, k); c.globalAlpha = vis * o.out; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 20 * SC();
    g.words.forEach((w, i) => { const q = clamp((t - w.s) / .3); if (q > 0) { c.save(); c.globalAlpha *= E.out3(q); c.translate(0, p.look === 'lift' ? (1 - E.out3(q)) * 24 : 0); c.font = fs(i); c.fillStyle = i === ki ? p.c2 : p.c1; c.fillText(w.w, x, 18); c.restore(); } x += ws[i] + sp; });
    c.restore();
  },
});

cap('vx-cap-focus', {
  name: 'Focus Glow', thumb: { at: 1.1, y: .72, person: true, zoom: 1.35 }, desc: 'Heavy yellow words; what is coming shows faintly, the word you are saying pops and glows.',
  params: Object.assign({ look: LOOK(['pop', 'fade']), speed: SPEED() }, CAPS(3, .72), STYLE('#FFE14D', '#FFE14D', {}, 'Glow')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 3, 22); if (!n) return; const { g, t, vis } = n, p = o.p, f = font(76, 'Inter', 900), y = capY(o), m = lineWidths(c, g.words, f, .9), k = Math.min(1, o.F.w * .9 / m.tot); let x = -m.tot / 2;
    c.save(); c.translate(0, y); c.scale(k, k); c.globalAlpha = vis * o.out; c.font = f; c.textBaseline = 'middle'; c.letterSpacing = '-2px';
    g.words.forEach((w, i) => { const st = state(w, t), cx = x + m.wd[i] / 2, pop = st === 'now' && p.look === 'pop' ? 1 + .12 * (1 - E.out3((t - w.s) / .2)) : 1; c.save(); c.translate(cx, 0); c.scale(pop, pop); c.textAlign = 'center';
      if (st === 'now') { c.shadowColor = hexA(p.c2, .75); c.shadowBlur = 30 * SC(); } else { c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 12 * SC(); }
      c.fillStyle = st === 'next' ? hexA(p.c1, .3) : p.c1; c.fillText(w.w, 0, 0); c.restore(); x += m.wd[i] + m.sp; });
    c.restore();
  },
});

cap('vx-cap-reveal', {
  name: 'Light-Up Paragraph', thumb: { at: 2.2, y: .26, person: true }, desc: 'A big paragraph of what you are saying; each word lights from grey to white as you say it, the key word in colour.',
  params: Object.assign({ look: LOOK(['fade', 'lift']), speed: SPEED() }, CAPS(12, .2), STYLE('#ffffff', '#A78BFF', {}, 'Key word')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 12, 80); if (!n) return; const { g, t, vis } = n, p = o.p, ki = keyIdx(g.words), f = font(84, 'Inter', 700), maxW = Math.min(920, o.F.w * .86);
    const lines = wrap(c, g.words.map((w, i) => Object.assign({}, w, { i })), f, maxW), lh = 96, x0 = o.F.x0 + (o.F.w - maxW) / 2, y0 = capY(o);
    c.save(); c.globalAlpha = vis * o.out;
    const [W, H] = WH(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const gr = c.createLinearGradient(0, 0, 0, H * .55); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H * .55); c.restore();
    c.font = f; c.textBaseline = 'alphabetic'; c.letterSpacing = '-1px'; const sp = c.measureText(' ').width;
    lines.forEach((ln, li) => { let x = x0; for (const w of ln) { const q = clamp((t - w.s) / .18), on = w.i === ki && q > 0; c.fillStyle = q <= 0 ? hexA(p.c1, .2) : on ? mix(p.c1, p.c2, q) : mix('#7a7a7a', p.c1, q); c.fillText(w.w, x, y0 + li * lh + (p.look === 'lift' && q < 1 ? (1 - q) * 10 : 0)); x += c.measureText(w.w).width + sp; } });
    c.restore();
  },
});

cap('vx-cap-hop', {
  name: 'Hop Chip', thumb: { at: 1.3, y: .74, person: true, zoom: 1.35 }, desc: 'A coloured chip hops from word to word as you say them.',
  params: Object.assign({ look: LOOK(['slide', 'pop']), speed: SPEED() }, CAPS(4, .74), STYLE('#ffffff', '#3BE3A0', {}, 'Chip')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 4, 26); if (!n) return; const { g, t, vis } = n, p = o.p, f = font(66, 'Inter', 800), y = capY(o), m = lineWidths(c, g.words, f, 1.25), k = Math.min(1, o.F.w * .9 / m.tot);
    const xs = []; let x = -m.tot / 2; g.words.forEach((w, i) => { xs.push(x); x += m.wd[i] + m.sp; });
    let ai = -1; g.words.forEach((w, i) => { if (t >= w.s) ai = i; });
    c.save(); c.translate(0, y); c.scale(k, k); c.globalAlpha = vis * o.out;
    if (ai >= 0) { const w = g.words[ai], q = p.look === 'slide' ? E.out3(clamp((t - w.s) / .14)) : 1, pi = Math.max(0, ai - 1), cx = lerp(ai ? xs[pi] : xs[ai], xs[ai], ai ? q : 1), cw = lerp(ai ? m.wd[pi] : m.wd[ai], m.wd[ai], ai ? q : 1), sc = p.look === 'pop' ? E.outBack(clamp((t - w.s) / .2)) : 1;
      c.save(); c.translate(cx + cw / 2, -4); c.scale(sc, sc); c.rotate(-.025); rr(c, -cw / 2 - 18, -48, cw + 36, 92, 16); c.fillStyle = p.c2; c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 16 * SC(); c.fill(); c.restore(); }
    c.font = f; c.textBaseline = 'middle'; c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 14 * SC();
    g.words.forEach((w, i) => { c.save(); if (i === ai) { c.shadowColor = 'transparent'; c.fillStyle = isLight(p.c2) ? '#0b0b0b' : '#fff'; } else c.fillStyle = t >= w.s ? p.c1 : hexA(p.c1, .55); c.fillText(w.w, xs[i], 0); c.restore(); });
    c.restore();
  },
});

cap('vx-cap-stack', {
  name: 'Stack Punch', thumb: { at: 1.3, y: .7, person: true, zoom: 1.35 }, desc: 'Two stacked lines: the line with your strongest word punches in big and condensed, the rest sits small above it.',
  params: Object.assign({ look: LOOK(['slap', 'wipeup']), speed: SPEED() }, CAPS(4, .7), STYLE('#ffffff', '#FFD23F', {}, 'Big line')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 4, 30); if (!n) return; const { g, t, vis } = n, p = o.p, ki = keyIdx(g.words), y = capY(o);
    const small = g.words.filter((w, i) => i < ki), bigL = g.words.filter((w, i) => i >= ki);
    c.save(); c.translate(0, y); c.globalAlpha = vis * o.out; c.textAlign = 'center'; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 18 * SC();
    if (small.length) { const txt = small.map(w => w.w).join(' '), q = clamp((t - small[0].s) / .2); c.globalAlpha = vis * o.out * q; c.font = font(52, 'Inter', 800); c.fillStyle = p.c1; c.fillText(txt, 0, -118 + (1 - q) * 12, o.F.w * .9); }
    let bx = 0; const bf = font(170, 'Anton', 400), btxt = bigL.map(w => strong(w.w).toUpperCase()).join(' '); c.font = bf; const bw = c.measureText(btxt).width, kk = Math.min(1, o.F.w * .92 / bw);
    c.save(); c.scale(kk, kk); let x = -bw / 2; c.textAlign = 'left';
    bigL.forEach(w => { const s = strong(w.w).toUpperCase(), ww = c.measureText(s).width, q = clamp((t - w.s) / .16); if (q > 0) { c.save(); c.globalAlpha = vis * o.out * clamp(q * 3); if (p.look === 'slap') { c.translate(x + ww / 2, 30); const sc = lerp(1.45, 1, E.out3(q)); c.scale(sc, sc); c.translate(-(x + ww / 2), -30); } else { c.beginPath(); c.rect(x - 10, 60 - 200 * E.out3(q), ww + 20, 220); c.clip(); } c.fillStyle = p.c2; c.fillText(s, x, 60); c.restore(); } x += ww + c.measureText(' ').width; });
    c.restore(); c.restore();
  },
});

cap('vx-cap-type', {
  name: 'Typewriter Mono', thumb: { at: 1.6, y: .74, person: true, zoom: 1.35 }, desc: 'Monospace captions typed out letter by letter in time with your voice, with a blinking block cursor.',
  params: Object.assign({ look: LOOK(['type', 'fade']), speed: SPEED() }, CAPS(5, .76), STYLE('#ffffff', '#3BE3A0', {}, 'Cursor')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 5, 30); if (!n) return; const { g, t, vis } = n, p = o.p, f = font(48, 'Space Mono', 700), y = capY(o);
    let shown = ''; g.words.forEach((w, i) => { const q = p.look === 'type' ? clamp((t - w.s) / Math.max(.08, w.e - w.s)) : t >= w.s ? 1 : 0; const part = w.w.slice(0, Math.ceil(w.w.length * q)); if (part) shown += (shown ? ' ' : '') + part; });
    const full = g.words.map(w => w.w).join(' '); c.save(); c.font = f; const fw = c.measureText(full).width, cw = c.measureText('M').width; const k = Math.min(1, (o.F.w * .9 - 60) / fw);
    c.translate(0, y); c.scale(k, k); c.globalAlpha = vis * o.out; const x0 = -fw / 2;
    rr(c, x0 - 28, -48, fw + 56 + cw, 92, 10); c.fillStyle = 'rgba(8,8,10,.72)'; c.fill();
    c.textBaseline = 'middle'; c.fillStyle = p.c1; c.fillText(shown, x0, 2); const sw = c.measureText(shown).width;
    if (Math.floor(o.env.time * 2.4) % 2 === 0 || shown.length < full.length) { c.fillStyle = p.c2; c.fillRect(x0 + sw + 6, -26, cw * .9, 54); }
    c.restore();
  },
});

/* =====================================================================
   TITLES
   ===================================================================== */
preset('vx-sticky', {
  name: 'Sticky Note', kind: 'Titles', dur: 3.2, anchor: [.62, .6], thumb: { at: 2, y: .6 }, say: [2, 6],
  desc: 'A yellow sticky note slaps onto the frame with what you say written in marker.',
  params: Object.assign({ look: LOOK(['slap', 'spin', 'fade']), speed: SPEED(), src: SRC(), text: TXT('Open text box', 'Note') }, STYLE('#141414', '#FFE45C', {}, 'Note'), VFX(false)),
  script(ws) { const a = around(ws, 2, 2); return { text: [...a.pre, a.key, ...a.post] }; },
  draw(c, o) {
    const p = o.p, words = toW(o.S ? o.S.text : p.text, .15, .12), t0 = since(o, words) + (o.S ? .15 : 0), q = clamp(t0 / .45); if (q <= 0) return;
    let sc = 1, rot = -.07, a = o.out; if (p.look === 'slap') sc = lerp(1.4, 1, E.out3(q)), a *= clamp(q * 4); else if (p.look === 'spin') sc = E.outBack(q), rot += (1 - E.out3(q)) * -.9; else a *= E.out3(q);
    const S = 440; c.save(); c.globalAlpha = a; c.rotate(rot); c.scale(sc, sc);
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 40 * SC(); c.shadowOffsetY = 18 * SC();
    c.beginPath(); c.moveTo(-S / 2, -S / 2); c.lineTo(S / 2, -S / 2); c.lineTo(S / 2, S / 2 - 70); c.lineTo(S / 2 - 70, S / 2); c.lineTo(-S / 2, S / 2); c.closePath();
    const gr = c.createLinearGradient(0, -S / 2, 0, S / 2); gr.addColorStop(0, shade(p.c2, .25)); gr.addColorStop(1, p.c2); c.fillStyle = gr; c.fill(); c.shadowColor = 'transparent';
    c.beginPath(); c.moveTo(S / 2, S / 2 - 70); c.lineTo(S / 2 - 70, S / 2); c.lineTo(S / 2 - 62, S / 2 - 62); c.closePath(); c.fillStyle = shade(p.c2, -.25); c.fill();
    c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(-S / 2, -S / 2, S, 34);
    const f = font(92, 'Caveat', 700), lines = wrap(c, words.map(w => Object.assign({}, w, { w: w.w.toUpperCase() })), f, S - 80).slice(0, 4), lh = 86;
    lines.forEach((ln, i) => say(c, ln, 0, (i - (lines.length - 1) / 2) * lh + 30, o, { f, fill: p.c1, align: 'center', look: 'fade', st: .02, ld: .25, maxW: S - 60 }));
    c.restore();
  },
});

preset('vx-highlighter', {
  name: 'Highlighter Note', kind: 'Titles', dur: 3.8, anchor: [.5, .26], thumb: { at: 2.4, y: .27 }, say: [3, 8],
  desc: 'A handwritten line, then your strongest word in heavy type with a marker highlight swept behind it and a red underline.',
  params: Object.assign({ look: LOOK(['marker', 'fade']), speed: SPEED(), src: SRC(), small: TXT('a friend of mine', 'Handwritten'), key: TXT('$100', 'Big word'), tail: TXT('billion company', 'Underlined') }, STYLE('#111111', '#FFE14D', { c3: P('color', '#E5322C', 'Underline', { group: 'Style' }) }, 'Highlight'), VFX(false)),
  script(ws) { const a = around(ws, 4, 3); return { small: a.pre, key: [a.key], tail: a.post }; },
  draw(c, o) {
    const p = o.p, V = k => toW(o.S ? o.S[k] : p[k], { small: 0, key: .45, tail: 1.1 }[k]), I = ink(p);
    say(c, V('small'), -360, -205, o, { f: font(66, 'Caveat', 700), fill: isLight(I) ? I : '#2a3b8f', align: 'left', look: 'fade', st: .03, maxW: 760 });
    const kv = V('key'), kt = txtOf(kv), kf = font(190, 'Inter', 900), km = metrics(c, kt, kf, -6), kr = Math.min(1, Math.min(860, X.fw() * .94) / (km.w || 1)), q = E.io3(clamp(since(o, kv) / .45));
    marker(c, -376, 10 - km.asc * kr * 1.02, km.w * kr + 36, km.asc * kr * 1.18, q * o.out, hexA(p.c2, .92), 7);
    say(c, kv, -360, 10, o, { f: kf, fill: I, align: 'left', look: p.look === 'marker' ? 'fade' : 'glide', st: .03, ls: -6, maxW: 860 });
    const tv = V('tail'), tr = say(c, tv.map(w => Object.assign({}, w, { w: w.w.toUpperCase() })), -360, 120, o, { f: font(70, 'Bebas Neue', 400), fill: I, align: 'left', look: 'fade', st: .02, ls: 2, maxW: 860 });
    if (tr) scribble(c, -360, 140, tr.w, E.io3(clamp((since(o, tv) - .15) / .5)) * o.out, p.c3, 9, 11);
  },
});

preset('vx-big-number', {
  name: 'Big Number Title', kind: 'Titles', dur: 3.6, anchor: [.5, .27], thumb: { at: 2.2, y: .28 }, say: [3, 8],
  desc: 'A huge number counts up with a bold two-line title under it — say a number and it uses it.',
  params: Object.assign({ look: LOOK(['count', 'fade']), speed: SPEED(), src: SRC(), num: P('number', 37, 'Number', { group: 'Text' }), text: TXT('Open tabs in your brain', 'Title') }, STYLE('#ffffff', '#3BE3A0'), VFX(false)),
  /* a spoken number counts up; with no number said, your strongest word takes the big slot instead */
  script(ws) { const j = ws.findIndex(x => numOf(x.w) != null); if (j < 0) { const a = around(ws, 0, 4); return { num: null, word: strong(a.key.w), nt: a.key.t0, text: a.post.length ? a.post : fromStop(ws.slice(0, a.k), 4) }; } return { num: numOf(ws[j].w), nt: ws[j].t0, text: untilStop(ws.slice(j + 1).filter(x => numOf(x.w) == null), 5) }; },
  toText(S) { const o = { text: txtOf(S.text) }; if (S.num != null) o.num = S.num; return o; },
  draw(c, o) {
    const p = o.p, I = ink(p), word = o.S && o.S.num == null ? o.S.word : null, num = o.S && o.S.num != null ? o.S.num : +p.num || 0, t = o.S ? (o.tr - o.S.nt) * o.sp : o.t, q = p.look === 'count' ? E.out3(clamp(t / 1.1)) : 1, a = clamp(t / .25) * o.out; if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.font = font(300, 'Inter', 900); c.letterSpacing = '-14px'; c.textBaseline = 'alphabetic'; const txt = word != null ? word : Math.round(num * q).toLocaleString('en-US'); c.fillStyle = I; c.fillText(txt, -400, 40, 820);
    c.fillStyle = p.c2; c.fillRect(-396, 80, 120 * E.out3(clamp(t / .6)), 10); c.restore();
    const words = toW(o.S ? o.S.text : p.text, .35, .1), f = font(86, 'Inter', 800), lines = wrap(c, words, f, 780).slice(0, 3);
    lines.forEach((ln, i) => say(c, ln, -400, 200 + i * 96, o, { f, fill: I, align: 'left', look: 'glide', st: .02, ls: -2, maxW: 820 }));
  },
});

preset('vx-swiss', {
  name: 'Swiss Headline', kind: 'Titles', dur: 3.8, anchor: [.5, .24], thumb: { at: 2.2, y: .25 }, say: [3, 8],
  desc: 'An off-white Swiss poster band: red square bullet, a two-tone headline and a small italic line.',
  params: Object.assign({ look: LOOK(['wipe', 'rise']), speed: SPEED(), src: SRC(), a: TXT('Exactly', 'Red word'), b: TXT('what', 'Black words'), sub: TXT('the end user got', 'Small line') }, STYLE('#111111', '#E8321E', { band: P('color', '#F3F1EC', 'Band', { group: 'Style' }) }, 'Red'), VFX(false)),
  script(ws) { const a = around(ws, 0, 2); return { a: [a.key], b: a.post.slice(0, 2), sub: fromStop(ws.slice(0, a.k), 4) }; },
  draw(c, o) {
    const p = o.p, V = k => toW(o.S ? o.S[k] : p[k], { a: .2, b: .45, sub: .8 }[k]), F = o.F, q = E.io3(clamp(o.t / .5)) * o.out, I = p.c1;
    c.save(); c.globalAlpha = o.out * (p.look === 'wipe' ? 1 : E.out3(clamp(o.t / .3))); c.fillStyle = p.band; c.fillRect(F.x0, -230, F.w * (p.look === 'wipe' ? E.io3(clamp(o.t / .5)) : 1), 420); c.restore();
    c.save(); c.globalAlpha = q; c.fillStyle = p.c2; c.fillRect(-440, -190, 34, 34); c.fillStyle = I; c.fillRect(-380, -175, 300 * q, 4); c.restore();
    const av = V('a'), bv = V('b'), f = font(150, 'Inter', 900), r1 = say(c, av, -440, 30, o, { f, fill: p.c2, align: 'left', look: p.look === 'rise' ? 'rise' : 'glide', st: .03, ls: -6, maxW: 880 });
    say(c, bv, -440 + (r1 ? r1.w + 34 : 0), 30, o, { f, fill: I, align: 'left', look: p.look === 'rise' ? 'rise' : 'glide', st: .03, ls: -6, maxW: Math.max(120, 880 - (r1 ? r1.w + 34 : 0)) });
    say(c, V('sub'), 440, 130, o, { f: font(58, 'Instrument Serif', 400, 'italic'), fill: I, align: 'right', look: 'glide', st: .02, maxW: 760 });
  },
});

preset('vx-tape-labels', {
  name: 'Tape Labels', kind: 'Titles', dur: 4.6, anchor: [.5, .3], thumb: { at: 3, y: .3 }, say: [5, 14], sents: 3,
  desc: 'Each thing you say lands as a strip of coloured tape with typewriter caps, slapped on at an angle.',
  params: Object.assign({ look: LOOK(['slap', 'unfold']), speed: SPEED(), src: SRC(), l1: TXT('PM #1: their thing', 'Tape 1'), l2: TXT('blends together', 'Tape 2'), l3: TXT('smoothie, almost', 'Tape 3') }, STYLE('#111111', '#4F7BFF', { c3: P('color', '#FF4FA3', 'Tape 2', { group: 'Style' }), c4: P('color', '#FFD23F', 'Tape 3', { group: 'Style' }) }, 'Tape 1'), VFX(false)),
  script(ws) { const g = phrases(ws, 3); return { tapes: g.map(x => ({ text: x.slice(0, 5).map(w => w.w).join(' '), t0: x[0].t0 })) }; },
  toText(S) { const o = { l1: '', l2: '', l3: '' }; S.tapes.forEach((x, i) => { if (i < 3) o['l' + (i + 1)] = x.text; }); return o; },
  draw(c, o) {
    const p = o.p, tapes = o.S ? o.S.tapes : [p.l1, p.l2, p.l3].map((x, i) => ({ text: x, t0: .2 + i * .45 })).filter(x => String(x.text || '').trim()), cols = [p.c2, p.c3, p.c4], pos = [[-150, -140, -.05], [90, 0, .04], [-60, 140, -.03]], f = font(40, 'Space Mono', 700);
    tapes.forEach((tp, i) => {
      const q = clamp((o.tr - tp.t0) * o.sp / .3); if (q <= 0) return; const txt = String(tp.text).toUpperCase(), m = metrics(c, txt, f, 3), w = Math.min(880, m.w + 70), h = 74, [x, y, rot] = pos[i % 3], col = cols[i % 3];
      c.save(); c.globalAlpha = o.out; c.translate(x, y); c.rotate(rot); if (p.look === 'slap') { const s = lerp(1.35, 1, E.out3(q)); c.scale(s, s); c.globalAlpha *= clamp(q * 4); } else { c.beginPath(); c.rect(-w / 2 - 20, -h, (w + 40) * E.out3(q), h * 2); c.clip(); }
      c.beginPath(); const zz = 9; c.moveTo(-w / 2, -h / 2); for (let k = 0; k <= 6; k++) c.lineTo(-w / 2 + (k % 2 ? zz : 0), -h / 2 + h * k / 6); c.lineTo(w / 2, h / 2); for (let k = 6; k >= 0; k--) c.lineTo(w / 2 - (k % 2 ? zz : 0), -h / 2 + h * k / 6); c.closePath();
      c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 14 * SC(); c.fillStyle = col; c.fill(); c.shadowColor = 'transparent'; c.globalAlpha *= .12; c.fillStyle = '#fff'; for (let k = 0; k < 6; k++) c.fillRect(-w / 2 + k * w / 6, -h / 2, 2, h); c.globalAlpha = o.out;
      c.font = f; c.letterSpacing = '3px'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = isLight(col) ? '#111' : '#fff'; c.fillText(txt, 0, 3, w - 40); c.restore();
    });
  },
});

preset('vx-starburst', {
  name: 'Starburst Sticker', kind: 'Titles', dur: 3, anchor: [.68, .3], thumb: { at: 1.8, y: .3 }, say: [1, 4],
  desc: 'A spiky sticker badge spins in with your strongest word or two.',
  params: Object.assign({ look: LOOK(['spin', 'slap']), speed: SPEED(), src: SRC(), text: TXT('Save it!', 'Sticker') }, STYLE('#111111', '#FFD23F'), VFX(false)),
  script(ws) { const a = around(ws, 0, 1); return { text: [a.key, ...a.post.slice(0, 1)] }; },
  draw(c, o) {
    const p = o.p, words = toW(o.S ? o.S.text : p.text, .1, .1), t = since(o, words) + (o.S ? .1 : 0), q = clamp(t / .5); if (q <= 0) return;
    const sc = p.look === 'slap' ? lerp(1.6, 1, E.out3(q)) : E.outBack(q), rot = (p.look === 'spin' ? (1 - E.out3(q)) * -2.4 : 0) + Math.sin(o.env.time * 1.2) * .05;
    c.save(); c.globalAlpha = o.out * clamp(q * 3); c.scale(sc, sc); c.rotate(rot); c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 26 * SC(); c.shadowOffsetY = 10 * SC(); star(c, 250, 205, 18); c.fillStyle = p.c2; c.fill(); c.shadowColor = 'transparent';
    c.lineWidth = 6; c.strokeStyle = shade(p.c2, -.2); c.stroke(); c.rotate(-.12);
    const f = font(84, 'Inter', 900), lines = wrap(c, words.map(w => Object.assign({}, w, { w: w.w.toUpperCase() })), f, 340).slice(0, 3);
    lines.forEach((ln, i) => say(c, ln, 0, (i - (lines.length - 1) / 2) * 84 + 30, o, { f, fill: p.c1, align: 'center', look: 'fade', ld: .2, ls: -2, maxW: 340 }));
    c.restore();
  },
});

preset('vx-riso', {
  name: 'Riso Word', kind: 'Titles', dur: 3.8, anchor: [.5, .3], thumb: { at: 2.2, y: .3 }, say: [2, 6],
  desc: 'A giant word printed riso-style — two inks slightly off-register — over a halftone sun, with a small mono label.',
  split: p => p.behind ? 'split' : 'front',
  params: Object.assign({ look: LOOK(['bloom', 'rise']), speed: SPEED(), src: SRC(), label: TXT('people feel it', 'Label'), word: TXT('Feel it.', 'Big word') }, STYLE('#ffffff', '#FF4FA3', { c3: P('color', '#FFD23F', 'Sun', { group: 'Style' }) }, 'Second ink'), VFX(true)),
  script(ws) { const a = around(ws, 3, 1); return { label: a.pre, word: [a.key, ...a.post.filter(x => bare(x.w).length <= 4).slice(0, 1)] }; },
  draw(c, o) {
    const p = o.p, lab = toW(o.S ? o.S.label : p.label, 0), wv = toW(o.S ? o.S.word : p.word, .25), t = since(o, wv) + (o.S ? .25 : 0);
    if (X.parts(o, 'behind')) {
      const q = E.outBack(clamp((t - .05) / .6)); if (q > 0) { c.save(); c.globalAlpha = o.out; c.translate(150, 40); c.scale(q, q); c.beginPath(); c.arc(0, 0, 250, 0, 7); c.fillStyle = p.c3; c.fill(); c.clip(); c.fillStyle = hexA(shade(p.c3, -.35), .5); for (let y = -250; y < 250; y += 22) for (let x = -250; x < 250; x += 22) { const r = 2 + (y + 250) / 500 * 6; c.beginPath(); c.arc(x + (y / 22 % 2 ? 11 : 0), y, r, 0, 7); c.fill(); } c.restore(); }
      const txt = txtOf(wv), f = font(250, 'Inter', 900), m = metrics(c, txt, f, -10), k = Math.min(1, 980 / m.w), q2 = clamp(t / .45); if (q2 > 0) { const dy = p.look === 'rise' ? (1 - E.out3(q2)) * 80 : 0, mis = (p.look === 'bloom' ? (1 - E.out3(q2)) * 30 : 0) + 9;
        c.save(); c.globalAlpha = o.out * E.out3(q2); c.scale(k, k); whole(c, txt, mis, 80 + dy + mis * .4, f, hexA(p.c2, .95), 'center', -10); whole(c, txt, 0, 80 + dy, f, ink(p), 'center', -10); c.restore(); }
    }
    if (X.parts(o, 'front')) say(c, lab.map(w => Object.assign({}, w, { w: w.w.toUpperCase() })), -420, -190, o, { f: font(36, 'Space Mono', 700), fill: ink(p), align: 'left', look: 'type', st: .03, ld: .08, ls: 4, maxW: 800 });
  },
});

preset('vx-numbered', {
  name: 'Numbered Editorial', kind: 'Titles', dur: 3.8, anchor: [.5, .2], thumb: { at: 2.3, y: .21 }, say: [3, 8],
  desc: 'A paper card at the top: “No. 01” in red italic, a small heading and a headline that ends on your strongest word in red serif.',
  params: Object.assign({ look: LOOK(['unfold', 'fade']), speed: SPEED(), src: SRC(), no: P('number', 1, 'Number', { min: 1, max: 99, group: 'Text' }), head: TXT('Inside it', 'Heading'), l1: TXT('A chemical', 'Headline'), l2: TXT('sandwich', 'Red serif') }, STYLE('#111111', '#D8402C', { card: P('color', '#F4F1EA', 'Card', { group: 'Style' }) }, 'Red'), VFX(false)),
  script(ws) { const a = around(ws, 3, 0); return { head: untilStop(ws.slice(a.k + 1), 3), l1: a.pre, l2: [a.key] }; },
  draw(c, o) {
    const p = o.p, V = k => toW(o.S ? o.S[k] : p[k], { head: .3, l1: .45, l2: .75 }[k]), F = o.F, q = E.out3(clamp(o.t / .5)), w = Math.min(980, F.w - 60), h = 420;
    c.save(); c.globalAlpha = o.out; if (p.look === 'unfold') { c.beginPath(); c.rect(-w / 2, -h / 2, w, h * q); c.clip(); } else c.globalAlpha *= q;
    c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 30 * SC(); c.shadowOffsetY = 10 * SC(); rr(c, -w / 2, -h / 2, w, h, 18); c.fillStyle = p.card; c.fill(); c.restore();
    const x0 = -w / 2 + 56, I = '#111111';
    c.save(); c.globalAlpha = o.out * clamp((o.t - .15) / .3); c.font = font(52, 'Instrument Serif', 400, 'italic'); c.fillStyle = p.c2; c.fillText('No. ' + String(Math.round(+p.no || 1)).padStart(2, '0'), x0, -h / 2 + 90); c.font = font(26, 'Space Mono', 700); c.textAlign = 'right'; c.fillStyle = '#9a958c'; c.fillText(String(Math.round(+p.no || 1)).padStart(2, '0') + ' / 03', w / 2 - 50, -h / 2 + 84); c.restore();
    say(c, V('head'), x0 + 160, -h / 2 + 86, o, { f: font(36, 'Inter', 700), fill: I, align: 'left', look: 'fade', st: .02, maxW: 520 });
    say(c, V('l1'), x0, 40, o, { f: font(104, 'Inter', 800), fill: I, align: 'left', look: 'glide', st: .02, ls: -3, maxW: w - 110 });
    say(c, V('l2'), x0, 150, o, { f: font(118, 'Instrument Serif', 400, 'italic'), fill: p.c2, align: 'left', look: 'glide', st: .03, maxW: w - 110 });
  },
});

preset('vx-red-bar', {
  name: 'Red Bar Title', kind: 'Titles', dur: 3.4, anchor: [.5, .26], thumb: { at: 2, y: .26 }, say: [3, 7],
  desc: 'Heavy white lines with a red bar sweeping in behind each one as you say it.',
  params: Object.assign({ look: LOOK(['sweep', 'push']), speed: SPEED(), src: SRC(), text: TXT('Right culture wins', 'Text') }, STYLE('#ffffff', '#E8321E', {}, 'Bar'), VFX(false)),
  script(ws) { return { text: clause(ws, 7) }; },
  draw(c, o) {
    const p = o.p, words = toW(o.S ? o.S.text : p.text, .1, .12), f = font(104, 'Inter', 900), lines = wrap(c, words, f, 860).slice(0, 3), lh = 138, y0 = -(lines.length - 1) / 2 * lh;
    lines.forEach((ln, i) => {
      const y = y0 + i * lh, m = metrics(c, txtOf(ln), f, -3), w = Math.min(m.w, 900), x = -w / 2, q = E.io3(clamp(since(o, ln) / .32));
      c.save(); c.globalAlpha = o.out; c.transform(1, 0, -.12, 1, 0, 0); if (p.look === 'sweep') { c.fillStyle = p.c2; c.fillRect(x - 24, y - m.asc - 16, (w + 48) * q, m.asc + 34); } else { c.fillStyle = p.c2; c.fillRect(x - 24 - (1 - q) * 300, y - m.asc - 16, w + 48, m.asc + 34); } c.restore();
      say(c, ln, x, y, o, { f, fill: ink(p), align: 'left', look: p.look === 'push' ? 'overshoot' : 'fade', st: .02, ld: .25, ls: -3, maxW: 900 });
    });
  },
});

preset('vx-dash', {
  name: 'Dash Statement', kind: 'Titles', dur: 4.4, anchor: [.5, .62], thumb: { at: 3.2, y: .6 }, say: [5, 14],
  desc: 'A small red dash, then a serif sentence where each word lights from grey to white as you say it.',
  params: Object.assign({ look: LOOK(['fade', 'lift']), speed: SPEED(), src: SRC(), text: TXT("So that's something actually called the Zeigarnik effect.", 'Sentence') }, STYLE('#ffffff', '#E8321E', { c3: P('color', '#A78BFF', 'Key word', { group: 'Style' }) }, 'Dash'), VFX(false)),
  script(ws) { return { text: clause(ws, 14) }; },
  draw(c, o) {
    const p = o.p, words = toW(o.S ? o.S.text : p.text, .3, .16), ki = keyIdx(words), f = font(86, 'Instrument Serif', 400), maxW = Math.min(900, o.F.w * .86), lines = wrap(c, words.map((w, i) => Object.assign({}, w, { i })), f, maxW), lh = 96, x0 = -maxW / 2, y0 = -((lines.length - 1) * lh) / 2;
    const [W, H] = WH(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const g = c.createLinearGradient(0, H * .35, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.7)'); c.globalAlpha = o.out * clamp(o.t / .4); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
    c.save(); c.globalAlpha = o.out; c.fillStyle = p.c2; c.fillRect(x0, y0 - 110, 76 * E.out3(clamp(o.t / .4)), 9); c.font = f; c.textBaseline = 'alphabetic'; const sp = c.measureText(' ').width;
    const tr = o.tr; lines.forEach((ln, li) => { let x = x0; for (const w of ln) { const q = clamp((tr - w.t0) * o.sp / .3), on = w.i === ki; c.save(); c.font = on ? font(86, 'Instrument Serif', 400, 'italic') : f; c.fillStyle = q <= 0 ? 'rgba(255,255,255,.18)' : on ? mix('#8a8a8a', p.c3, q) : mix('#8a8a8a', p.c1, q); c.fillText(w.w, x, y0 + li * lh - (p.look === 'lift' ? (1 - E.out3(q)) * 10 * (q > 0) : 0)); x += c.measureText(w.w).width + sp; c.restore(); } });
    c.restore();
  },
});

preset('vx-num-list', {
  name: 'Numbered List', kind: 'Titles', dur: 5, anchor: [.5, .24], thumb: { at: 3.6, y: .26 }, say: [6, 18], sents: 4,
  desc: 'A title bar and a numbered list; each thing you say becomes the next line, the newest one highlighted.',
  params: Object.assign({ look: LOOK(['stagger', 'fade']), speed: SPEED(), src: SRC(), title: TXT('The team', 'Title'), i1: TXT('Small', 'Item 1'), i2: TXT('Incredibly cracked', 'Item 2'), i3: TXT('Highly technical', 'Item 3'), i4: TXT('Very flat', 'Item 4') }, STYLE('#ffffff', '#FFD23F', {}, 'Newest'), VFX(false)),
  script(ws) { const g = phrases(ws, 4), k = top(ws, 1)[0]; return { title: [big(ws[k])], items: g.map(x => ({ text: x.slice(0, 4).map(w => strong(w.w)).join(' '), t0: x[0].t0 })) }; },
  toText(S) { const o = { title: txtOf(S.title), i1: '', i2: '', i3: '', i4: '' }; S.items.forEach((x, i) => { if (i < 4) o['i' + (i + 1)] = x.text; }); return o; },
  draw(c, o) {
    const p = o.p, I = ink(p), items = o.S ? o.S.items : [p.i1, p.i2, p.i3, p.i4].map((x, i) => ({ text: x, t0: .4 + i * .5 })).filter(x => String(x.text || '').trim());
    const tt = toW(o.S ? o.S.title : p.title, 0), tq = E.out3(clamp(o.t / .4));
    say(c, tt.map(w => Object.assign({}, w, { w: w.w.toUpperCase() })), -420, -150, o, { f: font(64, 'Unbounded', 800), fill: I, align: 'left', look: 'fade', st: .02, maxW: 600 });
    c.save(); c.globalAlpha = o.out; c.fillStyle = hexA(isLight(I) ? '#ffffff' : '#000000', .55); c.fillRect(-420, -110, 840 * tq, 3); c.font = font(24, 'Space Mono', 700); c.textAlign = 'right'; c.fillStyle = hexA(isLight(I) ? '#ffffff' : '#000000', .6); c.fillText(String(items.length).padStart(2, '0') + ' ITEMS', 420, -150); c.restore();
    let last = -1; items.forEach((it, i) => { if (o.tr >= it.t0 - .02) last = i; });
    items.forEach((it, i) => {
      const q = clamp((o.tr - it.t0) * o.sp / .35); if (q <= 0) return; const y = -40 + i * 84, hi = i === last, col = hi ? p.c2 : I;
      c.save(); c.globalAlpha = o.out * E.out3(q); c.translate(p.look === 'stagger' ? (1 - E.out3(q)) * -60 : 0, 0);
      c.beginPath(); c.arc(-398, y - 16, 22, 0, 7); c.lineWidth = 3; c.strokeStyle = col; c.stroke(); if (hi) { c.fillStyle = col; c.fill(); }
      c.font = font(24, 'Inter', 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = hi ? (isLight(col) ? '#111' : '#fff') : col; c.fillText(String(i + 1), -398, y - 15);
      c.font = font(48, 'Inter', 800); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = col; c.letterSpacing = '1px'; c.fillText(String(it.text).toUpperCase(), -350, y, 770); c.restore();
    });
  },
});

/* =====================================================================
   SCENES — full-frame layouts that frame or cut you out
   ===================================================================== */
const sceneP = extra => Object.assign({ look: LOOK(['wipeup', 'fade']), speed: SPEED(), src: SRC() }, extra);
preset('vx-scene-pastel', Object.assign(SCENE(), {
  name: 'Pastel Split', dur: 4.6, thumb: { at: 2.6, y: .5, person: true }, say: [4, 12],
  desc: 'Your room turns pastel; you stand cut out at the bottom while an editorial card (label, title, picture, caption) fills the top.',
  params: sceneP({ label: TXT('Childhood', 'Label'), title: TXT('Big dreams', 'Title'), caption: TXT('Astronaut. Planet-saver. World-changer.', 'Caption'), media: P('assets', '', 'Picture', { group: 'Media' }),
    bg: P('color', '#BFE7D6', 'Background', { group: 'Style' }), c1: P('color', '#123128', 'Text', { group: 'Style' }), c2: P('color', '#5A2A3A', 'Accent', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 2, 1); return { label: a.pre, title: [capw(a.key), ...a.post], caption: untilStop(ws.slice(a.k + 1 + a.post.length), 6) }; },
  draw(c, o) {
    const p = o.p;
    withScene(c, o, (x, W, H) => { x.fillStyle = p.bg; x.fillRect(0, 0, W, H); }, (c, o, snap) => { const F = o.F; personCut(c, o, snap, .6);
    const V = k => toW(o.S ? o.S[k] : p[k], { label: .2, title: .35, caption: .9 }[k]), x0 = -440;
    say(c, V('label').map(w => Object.assign({}, w, { w: w.w.toUpperCase() })), x0, -800, o, { f: font(28, 'Inter', 800), fill: p.c1, align: 'left', look: 'fade', ls: 4, maxW: 700 });
    say(c, V('title'), x0, -700, o, { f: font(96, 'Inter', 600), fill: p.c1, align: 'left', look: 'glide', st: .02, ls: -3, maxW: 880 });
    const ids = mediaIds(p, 1), img = ids[0] ? o.env.asset(ids[0], o.t) : null, mq = E.out3(clamp((o.t - .5) / .5));
    if (mq > 0) { c.save(); c.globalAlpha = mq; rr(c, x0, -640, 880, 330, 22); c.save(); c.clip(); if (img) { const sw = img.videoWidth || img.width, sh = img.videoHeight || img.height, cr = L.coverRect(sw, sh, 880, 330); c.drawImage(img, x0 + cr.x, -640 + cr.y, cr.w, cr.h); } else { const g = c.createLinearGradient(x0, -640, x0 + 880, -310); g.addColorStop(0, shade(p.bg, -.25)); g.addColorStop(1, shade(p.bg, .35)); c.fillStyle = g; c.fill(); personFrame(c, o, snap, 'rect', x0, -640, 880, 330, 22, .6); } c.restore(); c.restore(); }
    say(c, V('caption'), x0, -250, o, { f: font(34, 'Inter', 500), fill: p.c1, align: 'left', look: 'fade', st: .02, maxW: 880 });
    });
  },
}));

preset('vx-scene-circle', Object.assign(SCENE(), {
  name: 'Circle Cam', dur: 4.6, thumb: { at: 2.6, y: .5, person: true }, say: [4, 12],
  desc: 'A clean page with a tag and a two-part headline; you sit in a circle below while your words run in a caption pill.',
  params: sceneP({ tag: TXT('Productivity', 'Tag'), l1: TXT('Unfinished tasks', 'Headline'), l2: TXT('in your head', 'Italic line'),
    page: P('select', 'light', 'Page', { options: ['light', 'dark'], labels: ['Light', 'Dark'], group: 'Style' }), c2: P('color', '#2F9E5B', 'Accent', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 3, 2); return { tag: [], l1: a.pre.length ? a.pre : [capw(a.key)], l2: a.pre.length ? [a.key, ...a.post] : a.post }; },
  draw(c, o) {
    const p = o.p, dark = p.page === 'dark', bg = dark ? '#0E0F11' : '#F7F7F4', I = dark ? '#F4F4F2' : '#111111';
    withScene(c, o, (x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); }, (c, o, snap) => { const F = o.F;
    const V = k => toW(o.S ? o.S[k] : p[k], { tag: 0, l1: .25, l2: .5 }[k]), x0 = -420;
    const tg = txtOf(V('tag')); if (tg) { c.save(); c.font = font(26, 'Inter', 700); const tw = c.measureText(tg.toUpperCase()).width; rr(c, x0, -760, tw + 40, 48, 24); c.fillStyle = p.c2; c.fill(); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(tg.toUpperCase(), x0 + 20, -735); c.restore(); }
    say(c, V('l1'), x0, -600, o, { f: font(104, 'Inter', 800), fill: I, align: 'left', look: 'glide', st: .02, ls: -4, maxW: 860 });
    say(c, V('l2'), x0, -490, o, { f: font(108, 'Instrument Serif', 400, 'italic'), fill: p.c2, align: 'left', look: 'glide', st: .03, maxW: 860 });
    const D = Math.min(620, F.w * .58), cy = F.y1 - D / 2 - 170, cq = E.outBack(clamp((o.t - .2) / .5)); c.save(); c.translate(0, cy); c.scale(cq, cq); c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowBlur = 40 * SC(); c.beginPath(); c.arc(0, 0, D / 2 + 8, 0, 7); c.fillStyle = dark ? '#1b1c20' : '#fff'; c.fill(); c.shadowColor = 'transparent'; personFrame(c, o, snap, 'circle', -D / 2, -D / 2, D, D); c.restore();
    const W2 = o.env.words; if (W2 && W2.length && !capsOn(o)) { const g = R.groupWords(W2.filter(w => w.s >= o.f.start - .1 && w.s < o.f.end), 4, 24).find(g => o.env.time >= g.s - .03 && o.env.time < g.end); if (g) { c.save(); c.font = font(40, 'Inter', 600); const txt = g.words.map(w => w.w).join(' '), tw = c.measureText(txt).width; rr(c, -tw / 2 - 26, cy - D / 2 - 104, tw + 52, 66, 14); c.fillStyle = dark ? 'rgba(255,255,255,.12)' : 'rgba(20,20,20,.82)'; c.fill(); let x = -tw / 2; c.textBaseline = 'middle'; for (const w of g.words) { c.fillStyle = o.env.time >= w.s ? (dark ? '#fff' : '#fff') : 'rgba(255,255,255,.4)'; c.fillText(w.w, x, cy - D / 2 - 70); x += c.measureText(w.w + ' ').width; } c.restore(); } }
    });
  },
}));

preset('vx-scene-blueprint', Object.assign(SCENE(), {
  name: 'Blueprint Frame', dur: 4.6, thumb: { at: 2.8, y: .5, person: true }, say: [3, 10],
  desc: 'A blue technical drawing: grid, caps headline, and you in a measured frame with dimension lines and a name tag.',
  params: sceneP({ l1: TXT('200+ direct reports.', 'Headline'), l2: TXT('On purpose.', 'Yellow line'), tag: TXT('Wang', 'Tag'),
    bg: P('color', '#1F4FB8', 'Blueprint', { group: 'Style' }), c2: P('color', '#FFC83D', 'Accent', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 3, 1); return { l1: a.pre.length ? a.pre : ws.slice(0, 3), l2: [a.key, ...a.post], tag: [a.key] }; },
  draw(c, o) {
    const p = o.p;
    withScene(c, o, (x, W, H) => { x.fillStyle = p.bg; x.fillRect(0, 0, W, H); grid(x, W, H, Math.round(W / 27), Math.round(W / 27) * 5, 'rgba(255,255,255,.07)', 'rgba(255,255,255,.16)'); }, (c, o, snap) => { const F = o.F; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.strokeRect(F.x0 + 28, F.y0 + 28, F.w - 56, F.h - 56);
    const V = k => toW(o.S ? o.S[k] : p[k], { l1: .2, l2: .5, tag: .7 }[k]), up = v => v.map(w => Object.assign({}, w, { w: w.w.toUpperCase() }));
    say(c, up(V('l1')), 0, -700, o, { f: font(64, 'Unbounded', 800), fill: '#fff', align: 'center', look: 'fade', st: .02, maxW: 900 });
    say(c, up(V('l2')), 0, -615, o, { f: font(64, 'Unbounded', 800), fill: p.c2, align: 'center', look: 'fade', st: .03, maxW: 900 });
    const w = 560, h = 680, x = -w / 2, y = -360, fq = E.out3(clamp((o.t - .3) / .6));
    c.save(); c.globalAlpha = fq; personFrame(c, o, snap, 'rect', x, y, w, h, 6); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(x, y, w, h);
    c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 46); c.lineTo(x + w * fq, y - 46); c.moveTo(x, y - 60); c.lineTo(x, y - 32); c.moveTo(x + w, y - 60); c.lineTo(x + w, y - 32); c.moveTo(x - 46, y); c.lineTo(x - 46, y + h * fq); c.moveTo(x - 60, y); c.lineTo(x - 32, y); c.moveTo(x - 60, y + h); c.lineTo(x - 32, y + h); c.stroke();
    for (let i = 0; i < 18; i++) { c.beginPath(); c.arc(x + w * i / 17, y - 46, 4, 0, 7); c.fillStyle = '#fff'; c.fill(); }
    c.font = font(22, 'Space Mono', 700); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(Math.round(w * fq) + ' PX', 0, y - 66); c.save(); c.translate(x - 66, y + h / 2); c.rotate(-Math.PI / 2); c.fillText(Math.round(h * fq) + ' PX', 0, 0); c.restore();
    const tg = txtOf(V('tag')).toUpperCase(); if (tg) { c.font = font(28, 'Space Mono', 700); const tw = c.measureText(tg).width; c.fillStyle = '#fff'; c.fillRect(-tw / 2 - 16, y - 120, tw + 32, 44); c.fillStyle = p.bg; c.textBaseline = 'middle'; c.fillText(tg, 0, y - 97); }
    c.restore();
    const W2 = o.env.words; if (W2 && W2.length && !capsOn(o)) { const g = R.groupWords(W2.filter(w => w.s >= o.f.start - .1 && w.s < o.f.end), 2, 16).find(g => o.env.time >= g.s - .03 && o.env.time < g.end); if (g) { c.save(); c.font = font(88, 'Inter', 900); c.textAlign = 'center'; c.fillStyle = g.words.some(w => wscore(w) >= 6) ? p.c2 : '#fff'; c.fillText(g.words.map(w => w.w).join(' '), 0, y + h + 130, F.w * .9); c.restore(); } }
    });
  },
}));

preset('vx-scene-orb', Object.assign(SCENE(), {
  name: 'Grid Orb Diagram', dur: 4.8, thumb: { at: 3, y: .45, person: true }, say: [4, 12],
  desc: 'A light grid page with a glowing orb; the key words you say become labelled nodes around it, and you sit in a card below.',
  params: sceneP({ small: TXT('inside a battery,', 'Small line'), title: TXT('three parts', 'Title'), nodes: P('text', 'anode, cathode, electrolyte', 'Nodes', { group: 'Text', hint: 'Comma-separated' }),
    bg: P('color', '#F1F2EE', 'Page', { group: 'Style' }), c2: P('color', '#3BCB8C', 'Orb', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 4, 0), seen = new Set([bare(a.key.w)]), nodes = []; for (const x of ws) { const b = bare(x.w); if (wscore(x) < 3 || seen.has(b)) continue; seen.add(b); nodes.push({ w: strong(x.w), t0: x.t0 }); if (nodes.length >= 4) break; } return { small: a.pre, title: [a.key], nodes }; },
  toText(S) { return { small: txtOf(S.small), title: txtOf(S.title), nodes: S.nodes.map(x => x.w).join(', ') }; },
  draw(c, o) {
    const p = o.p;
    withScene(c, o, (x, W, H) => { x.fillStyle = p.bg; x.fillRect(0, 0, W, H); grid(x, W, H, Math.round(W / 18), 0, 'rgba(0,0,0,.06)'); }, (c, o, snap) => { const F = o.F;
    say(c, toW(o.S ? o.S.small : p.small, .15), 0, -720, o, { f: font(50, 'Instrument Serif', 400), fill: '#333', align: 'center', look: 'fade', st: .02, maxW: 900 });
    say(c, toW(o.S ? o.S.title : p.title, .4), 0, -600, o, { f: font(130, 'Instrument Serif', 400, 'italic'), fill: '#111', align: 'center', look: 'glide', st: .03, maxW: 900 });
    const cy = -180, pulse = (o.env.time * .7) % 1, oq = E.outBack(clamp((o.t - .3) / .6));
    c.save(); c.translate(0, cy); for (let i = 0; i < 3; i++) { const r = (180 + ((pulse + i / 3) % 1) * 260) * oq; c.beginPath(); c.arc(0, 0, r, 0, 7); c.strokeStyle = hexA(p.c2, .35 * (1 - ((pulse + i / 3) % 1))); c.lineWidth = 2; c.stroke(); }
    const g = c.createRadialGradient(-30, -30, 10, 0, 0, 150 * oq + 1); g.addColorStop(0, shade(p.c2, .6)); g.addColorStop(.6, p.c2); g.addColorStop(1, hexA(p.c2, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 150 * oq, 0, 7); c.fill();
    const nodes = o.S ? o.S.nodes : String(p.nodes || '').split(',').map(s => s.trim()).filter(Boolean).map((w, i) => ({ w, t0: .8 + i * .35 }));
    nodes.forEach((nd, i) => { const nq = E.outBack(clamp((o.tr - nd.t0) * o.sp / .4)); if (nq <= 0) return; const an = -Math.PI / 2 + (i + .5) / nodes.length * Math.PI * 2 + Math.PI / nodes.length, rx = Math.cos(an) * 300, ry = Math.sin(an) * 230;
      c.save(); c.globalAlpha = clamp(nq); c.strokeStyle = 'rgba(0,0,0,.25)'; c.setLineDash([6, 8]); c.beginPath(); c.moveTo(0, 0); c.lineTo(rx * nq, ry * nq); c.stroke(); c.setLineDash([]); c.translate(rx, ry); c.scale(nq, nq); c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fillStyle = '#111'; c.fill(); c.fillStyle = '#fff'; c.font = font(30, 'Inter', 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 0, 2); c.fillStyle = '#222'; c.font = font(28, 'Space Mono', 700); c.fillText(String(nd.w).toLowerCase(), 0, 62); c.restore(); });
    c.restore();
    const cw = 360, chh = 420, cq = E.out3(clamp((o.t - .4) / .5)); c.save(); c.globalAlpha = cq; c.shadowColor = 'rgba(0,0,0,.2)'; c.shadowBlur = 30 * SC(); rr(c, -cw / 2, F.y1 - chh - 120, cw, chh, 28); c.fillStyle = '#fff'; c.fill(); c.shadowColor = 'transparent'; personFrame(c, o, snap, 'rect', -cw / 2 + 10, F.y1 - chh - 110, cw - 20, chh - 20, 22); c.restore();
    });
  },
}));

preset('vx-scene-paper', Object.assign(SCENE(), {
  name: 'Paper Desk', dur: 4.6, thumb: { at: 2.8, y: .45, person: true }, say: [3, 9],
  desc: 'A cream paper page: a handwritten line, your strongest word highlighted in marker, and you taped on as a photo.',
  params: sceneP({ small: TXT('a friend of mine', 'Handwritten'), key: TXT('$100', 'Big word'), tail: TXT('billion company', 'Underlined'),
    paper: P('color', '#EFE9DC', 'Paper', { group: 'Style' }), c2: P('color', '#FFE14D', 'Highlight', { group: 'Style' }), c3: P('color', '#E5322C', 'Underline', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 4, 3); return { small: a.pre, key: [a.key], tail: a.post }; },
  draw(c, o) {
    const p = o.p;
    withScene(c, o, (x, W, H) => { x.drawImage(L.paperTex(Math.round(W / 2), Math.round(H / 2), p.paper, 7), 0, 0, W, H); }, (c, o, snap) => { const F = o.F;
    const V = k => toW(o.S ? o.S[k] : p[k], { small: .2, key: .45, tail: 1.2 }[k]);
    say(c, V('small'), -400, -760, o, { f: font(70, 'Caveat', 700), fill: '#24357f', align: 'left', look: 'fade', st: .03, maxW: 800 });
    const kv = V('key'), kf = font(170, 'Inter', 900), km = metrics(c, txtOf(kv), kf, -6), kq = E.io3(clamp(since(o, kv) / .45)), kr = Math.min(1, Math.min(860, X.fw() * .94) / (km.w || 1));
    marker(c, -414, -610 - km.asc * kr * 1.02, km.w * kr + 32, km.asc * kr * 1.18, kq, hexA(p.c2, .92), 9);
    say(c, kv, -400, -610, o, { f: kf, fill: '#111', align: 'left', look: 'fade', ls: -6, maxW: 860 });
    const pw = 700, ph = 600, pq = E.out3(clamp((o.t - .35) / .55)); c.save(); c.globalAlpha = pq; c.translate(0, -120 + (1 - pq) * 60); c.rotate(-.04);
    c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 30 * SC(); c.shadowOffsetY = 12 * SC(); c.fillStyle = '#fff'; c.fillRect(-pw / 2, -ph / 2, pw, ph + 70); c.shadowColor = 'transparent'; personFrame(c, o, snap, 'rect', -pw / 2 + 22, -ph / 2 + 22, pw - 44, ph - 44, 2);
    c.fillStyle = 'rgba(245,235,190,.75)'; c.save(); c.translate(-pw / 2 + 40, -ph / 2 - 6); c.rotate(-.5); c.fillRect(-70, -22, 140, 44); c.restore(); c.save(); c.translate(pw / 2 - 40, -ph / 2 - 6); c.rotate(.5); c.fillRect(-70, -22, 140, 44); c.restore(); c.restore();
    const tv = V('tail'), tr = say(c, tv.map(w => Object.assign({}, w, { w: w.w.toUpperCase() })), -400, 380, o, { f: font(84, 'Bebas Neue', 400), fill: '#111', align: 'left', look: 'fade', ls: 2, maxW: 860 });
    if (tr) scribble(c, -400, 404, tr.w, E.io3(clamp((since(o, tv) - .1) / .5)), p.c3, 10, 4);
    });
  },
}));

preset('vx-scene-glass', Object.assign(SCENE(), {
  name: 'Glass Card List', dur: 5, thumb: { at: 3.2, y: .45, person: true }, say: [6, 18], sents: 3,
  desc: 'A dark stage: frosted cards stack up, one for each thing you say (headline + detail), and you stand cut out below.',
  params: sceneP({ head: TXT('Tasks in your head', 'Header'), c1t: TXT('A bunch', 'Card 1'), c1s: TXT('of unfinished tasks', 'Card 1 detail'), c2t: TXT('Harder', 'Card 2'), c2s: TXT('to get through them', 'Card 2 detail'), c3t: TXT('Pile up', 'Card 3'), c3s: TXT('as they keep stacking up', 'Card 3 detail'),
    bg: P('color', '#0B0B0E', 'Stage', { group: 'Style' }), c2: P('color', '#A78BFF', 'Glow', { group: 'Style' }) }),
  script(ws) { const g = phrases(ws, 3), k = top(ws, 1)[0]; return { head: [capw(big(ws[k]))], cards: g.map(x => { const n = Math.min(2, Math.max(1, Math.round(x.length / 3))); return { t: x.slice(0, n).map(w => strong(w.w)).join(' '), s: x.slice(n, n + 6).map(w => w.w).join(' '), t0: x[0].t0 }; }) }; },
  toText(S) { const o = { head: txtOf(S.head) }; S.cards.forEach((x, i) => { if (i < 3) { o['c' + (i + 1) + 't'] = x.t; o['c' + (i + 1) + 's'] = x.s; } }); return o; },
  draw(c, o) {
    const p = o.p;
    withScene(c, o, (x, W, H) => { x.fillStyle = p.bg; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(W / 2, H * .3, 10, W / 2, H * .3, W * .9); g.addColorStop(0, hexA(p.c2, .16)); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }, (c, o, snap) => { const F = o.F; personCut(c, o, snap, .58);
    say(c, toW(o.S ? o.S.head : p.head, .1), -420, -780, o, { f: font(36, 'Inter', 600), fill: '#9a9aa6', align: 'left', look: 'fade', st: .02, maxW: 800 });
    const cards = o.S ? o.S.cards : [[p.c1t, p.c1s], [p.c2t, p.c2s], [p.c3t, p.c3s]].map((x, i) => ({ t: x[0], s: x[1], t0: .3 + i * .55 })).filter(x => String(x.t || '').trim());
    cards.forEach((cd, i) => { const cq = clamp((o.tr - cd.t0) * o.sp / .4); if (cq <= 0) return; const y = -720 + i * 170, w = 840, h = 146;
      c.save(); c.globalAlpha = E.out3(cq); c.translate(0, (1 - E.out3(cq)) * 40); rr(c, -w / 2, y, w, h, 22); c.fillStyle = 'rgba(255,255,255,.06)'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.14)'; c.stroke();
      c.font = font(64, 'Inter', 700); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.fillText(String(cd.t), -w / 2 + 36, y + 76, w - 72); c.font = font(30, 'Inter', 500); c.fillStyle = '#9a9aa6'; c.fillText(String(cd.s || ''), -w / 2 + 36, y + 120, w - 72); c.restore(); });
    });
  },
}));

preset('vx-scene-funnel', Object.assign(SCENE(), {
  name: 'Funnel Chart', dur: 5, thumb: { at: 3.4, y: .42, person: true }, say: [4, 12],
  desc: 'A dark data scene: your line as the title and a funnel of narrowing bars with numbers, with you in a circle below.',
  params: sceneP({ title: TXT('Harder to get through', 'Title'), sub: TXT('The more that piles up, the less gets finished.', 'Subtitle'), data: P('text', 'On your list: 13, Started: 9, Half done: 5, Finished: 2', 'Bars', { group: 'Text', hint: 'Label: number, …' }),
    bg: P('color', '#111312', 'Stage', { group: 'Style' }), c2: P('color', '#3BCB6B', 'Bars', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 3, 2); return { title: [...a.pre, a.key, ...a.post], sub: untilStop(ws.slice(a.k + 1 + a.post.length), 8) }; },
  draw(c, o) {
    const p = o.p;
    withScene(c, o, (x, W, H) => { x.fillStyle = p.bg; x.fillRect(0, 0, W, H); }, (c, o, snap) => { const F = o.F;
    say(c, toW(o.S ? o.S.title : p.title, .1), -420, -780, o, { f: font(76, 'Inter', 800), fill: '#fff', align: 'left', look: 'glide', st: .02, ls: -2, maxW: 860 });
    say(c, toW(o.S ? o.S.sub : p.sub, .5, .05), -420, -715, o, { f: font(32, 'Inter', 500), fill: '#9aa29c', align: 'left', look: 'fade', st: .01, maxW: 860 });
    const rows = String(p.data || '').split(',').map(s => s.split(':')).filter(r => r[0].trim()).slice(0, 6), mx = Math.max(1, ...rows.map(r => +r[1] || 0));
    rows.forEach((r, i) => { const bq = E.out3(clamp((o.t - .6 - i * .22) / .5)); if (bq <= 0) return; const v = +r[1] || 0, w = (300 + 560 * v / mx) * bq, y = -620 + i * 118;
      c.save(); rr(c, -w / 2, y, w, 96, 10); c.fillStyle = mix(shade(p.c2, -.55), p.c2, i / Math.max(1, rows.length - 1)); c.fill(); c.font = font(32, 'Inter', 600); c.fillStyle = i / rows.length > .5 ? '#06170c' : '#fff'; c.textBaseline = 'middle'; c.fillText(r[0].trim(), -w / 2 + 24, y + 50, w * .6); c.textAlign = 'right'; c.font = font(32, 'Space Mono', 700); c.fillText(String(Math.round(v * bq)), w / 2 - 24, y + 50); c.restore(); });
    const D = Math.min(520, F.w * .48), cy = F.y1 - D / 2 - 150, cq = E.outBack(clamp((o.t - .3) / .5)); c.save(); c.translate(0, cy); c.scale(cq, cq); c.beginPath(); c.arc(0, 0, D / 2 + 6, 0, 7); c.fillStyle = '#222'; c.fill(); personFrame(c, o, snap, 'circle', -D / 2, -D / 2, D, D); c.restore();
    });
  },
}));

preset('vx-scene-mindmap', Object.assign(SCENE(), {
  name: 'Mind Map', dur: 5, thumb: { at: 3.4, y: .4, person: true }, say: [5, 16],
  desc: 'A soft gradient page: your strongest word in a big circle, the other key words pop up as pills around it, and you sit framed below.',
  params: sceneP({ title: TXT('Too many open tabs.', 'Title'), center: TXT('Brain', 'Centre'), pills: P('text', 'Emails, Bills, Deadlines, Calls, Errands, Ideas', 'Pills', { group: 'Text', hint: 'Comma-separated' }),
    c2: P('color', '#C6E86B', 'Centre', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 3, 2), seen = new Set([bare(a.key.w)]), pills = []; for (const x of ws) { const b = bare(x.w); if (wscore(x) < 3 || seen.has(b)) continue; seen.add(b); pills.push({ w: strong(x.w), t0: x.t0 }); if (pills.length >= 6) break; } return { title: clause(ws, 6), center: [capw(a.key)], pills }; },
  toText(S) { return { title: txtOf(S.title), center: txtOf(S.center), pills: S.pills.map(x => x.w).join(', ') }; },
  draw(c, o) {
    const p = o.p;
    withScene(c, o, (x, W, H) => { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#FBE3E8'); g.addColorStop(.5, '#FBF6EA'); g.addColorStop(1, '#E3F4EA'); x.fillStyle = g; x.fillRect(0, 0, W, H); }, (c, o, snap) => { const F = o.F;
    say(c, toW(o.S ? o.S.title : p.title, .1), 0, -780, o, { f: font(78, 'Instrument Serif', 400), fill: '#151515', align: 'center', look: 'glide', st: .02, maxW: 920 });
    const cy = -400, cv = toW(o.S ? o.S.center : p.center, .4), cq = E.outBack(clamp(since(o, cv) / .5));
    const pills = o.S ? o.S.pills : String(p.pills || '').split(',').map(s => s.trim()).filter(Boolean).map((w, i) => ({ w, t0: .8 + i * .25 })), pc = ['#F7B7C4', '#BFD9FF', '#FFD9A8', '#C9F0D3', '#E4D2FF', '#FFE79A'];
    pills.forEach((pl, i) => { const pq = E.outBack(clamp((o.tr - pl.t0) * o.sp / .4)); if (pq <= 0) return; const an = -Math.PI / 2 + i / pills.length * Math.PI * 2 + .3, rx = Math.cos(an) * 360, ry = Math.sin(an) * 230;
      c.save(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, cy); c.lineTo(rx * clamp(pq), cy + ry * clamp(pq)); c.stroke(); c.translate(rx, cy + ry); c.scale(pq, pq); c.font = font(30, 'Inter', 800); const txt = String(pl.w).toUpperCase(), tw = c.measureText(txt).width; rr(c, -tw / 2 - 22, -28, tw + 44, 56, 28); c.fillStyle = pc[i % pc.length]; c.fill(); c.lineWidth = 2; c.strokeStyle = '#151515'; c.stroke(); c.fillStyle = '#151515'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 2); c.restore(); });
    if (cq > 0) { c.save(); c.translate(0, cy); c.scale(cq, cq); c.beginPath(); c.arc(0, 0, 140, 0, 7); c.fillStyle = p.c2; c.fill(); c.lineWidth = 3; c.strokeStyle = '#151515'; c.stroke(); c.font = font(68, 'Instrument Serif', 400); c.fillStyle = '#151515'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txtOf(cv), 0, 4, 250); c.restore(); }
    const fw = 640, fh = 480, fq = E.out3(clamp((o.t - .4) / .5)); c.save(); c.globalAlpha = fq; c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowBlur = 30 * SC(); rr(c, -fw / 2, F.y1 - fh - 110, fw, fh, 30); c.fillStyle = '#fff'; c.fill(); c.shadowColor = 'transparent'; personFrame(c, o, snap, 'rect', -fw / 2 + 12, F.y1 - fh - 98, fw - 24, fh - 24, 22); c.restore();
    });
  },
}));

preset('vx-scene-radar', Object.assign(SCENE(), {
  name: 'Radar Rings', dur: 4.6, thumb: { at: 2.6, y: .4, person: true }, say: [3, 10],
  desc: 'A dark stage with rings pulsing out from your strongest word, a small header above and you cut out below.',
  params: sceneP({ head: TXT('Open tabs in your brain', 'Header'), center: TXT('Your brain', 'Centre'), bg: P('color', '#08080A', 'Stage', { group: 'Style' }), c2: P('color', '#8C7BFF', 'Rings', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 4, 2); return { head: [...a.pre, a.key, ...a.post], center: [capw(a.key)] }; },
  draw(c, o) {
    const p = o.p;
    withScene(c, o, (x, W, H) => { x.fillStyle = p.bg; x.fillRect(0, 0, W, H); }, (c, o, snap) => { const F = o.F; personCut(c, o, snap, .56);
    say(c, toW(o.S ? o.S.head : p.head, .1), 0, -790, o, { f: font(40, 'Inter', 600), fill: '#a3a3ad', align: 'center', look: 'fade', st: .02, maxW: 900 });
    const cy = -420, cv = toW(o.S ? o.S.center : p.center, .35), cq = E.out3(clamp(since(o, cv) / .5)), ph = (o.env.time * .5) % 1;
    c.save(); c.translate(0, cy); for (let i = 0; i < 5; i++) { const u = (ph + i / 5) % 1, r = (90 + u * 330) * cq; c.beginPath(); c.arc(0, 0, r, 0, 7); c.strokeStyle = hexA(p.c2, .5 * (1 - u)); c.lineWidth = 2; c.stroke(); }
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 120); g.addColorStop(0, hexA(p.c2, .35)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 120, 0, 7); c.fill();
    c.beginPath(); c.arc(0, 0, 78 * cq, 0, 7); c.fillStyle = 'rgba(255,255,255,.06)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.25)'; c.stroke(); c.globalAlpha = cq; c.font = font(30, 'Inter', 600); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txtOf(cv), 0, 2, 140); c.restore();
    });
  },
}));

preset('vx-scene-photos', Object.assign(SCENE(), {
  name: 'Numbered Photo Split', dur: 5, thumb: { at: 3.4, y: .4, person: true }, say: [5, 14], sents: 3,
  desc: 'The top half fills with numbered picture strips — one per thing you say, each with a red number label — over you below.',
  params: sceneP({ l1: TXT('From scratch', 'Strip 1'), l2: TXT('Right principles', 'Strip 2'), l3: TXT('Right culture', 'Strip 3'), media: P('assets', '', 'Pictures (in order)', { group: 'Media' }), c2: P('color', '#E8321E', 'Label', { group: 'Style' }) }),
  script(ws) { const g = phrases(ws, 3); return { strips: g.map(x => ({ text: x.slice(0, 3).map(w => strong(w.w)).join(' '), t0: x[0].t0 })) }; },
  toText(S) { const o = { l1: '', l2: '', l3: '' }; S.strips.forEach((x, i) => { if (i < 3) o['l' + (i + 1)] = x.text; }); return o; },
  draw(c, o) {
    const snap = grabFrame(o), p = o.p, F = o.F, vis = sceneVis(o); if (vis <= 0) return;
    const strips = o.S ? o.S.strips : [p.l1, p.l2, p.l3].map((x, i) => ({ text: x, t0: .2 + i * .6 })).filter(x => String(x.text || '').trim()), ids = mediaIds(p, 3), h = F.h * .52 / 3;
    strips.slice(0, 3).forEach((st, i) => { const sq = E.out3(clamp((o.tr - st.t0) * o.sp / .4)); if (sq <= 0) return; const y = F.y0 + i * h, img = ids[i] ? o.env.asset(ids[i], o.t) : null;
      c.save(); c.globalAlpha = vis; c.beginPath(); c.rect(F.x0, y, F.w * sq, h - 4); c.clip(); c.fillStyle = '#1a1a1a'; c.fillRect(F.x0, y, F.w, h);
      if (img) { const sw = img.videoWidth || img.width, sh = img.videoHeight || img.height, cr = L.coverRect(sw, sh, F.w, h); c.filter = 'grayscale(1) contrast(1.1)'; c.drawImage(img, F.x0 + cr.x, y + cr.y, cr.w, cr.h); c.filter = 'none'; }
      else { c.filter = 'grayscale(1) contrast(1.15) brightness(.85)'; personFrame(c, o, snap, 'rect', F.x0, y, F.w, h, 0, .5 + i * .25); c.filter = 'none'; }
      c.font = font(36, 'Inter', 800); const num = String(i + 1).padStart(2, '0'), txt = String(st.text), tw = c.measureText(txt).width; c.fillStyle = p.c2; c.fillRect(F.x0 + 40, y + h - 96, 64, 56); c.fillStyle = '#111'; c.fillRect(F.x0 + 104, y + h - 96, tw + 40, 56); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(num, F.x0 + 52, y + h - 66); c.fillText(txt, F.x0 + 124, y + h - 66); c.restore(); });
    if (strips.length) { const lq = E.out3(clamp((o.tr - strips[0].t0) * o.sp / .5)); c.save(); c.globalAlpha = vis; c.fillStyle = p.c2; c.fillRect(F.x0 + 18, F.y0, 4, F.h * .52 * lq); c.restore(); }
  },
}));

preset('vx-scene-impact', Object.assign(SCENE(), {
  name: 'Impact Slide', dur: 2.8, thumb: { at: 1.8, y: .5 }, say: [1, 6],
  desc: 'A full red slide snaps in: your strongest word huge in white with a black bar and a small line under it.',
  params: sceneP({ word: TXT('Taste.', 'Big word'), sub: TXT('His taste and sensibilities', 'Small line'), bg: P('color', '#E8321E', 'Slide', { group: 'Style' }), c1: P('color', '#ffffff', 'Text', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 3, 3); return { word: [capw(a.key)], sub: [...a.pre, ...a.post].slice(0, 6) }; },
  draw(c, o) {
    const p = o.p, F = o.F, [W, H] = WH(), vis = sceneVis(o); if (vis <= 0) return; const wv = toW(o.S ? o.S.word : p.word, 0), t = o.S ? since(o, wv) : o.t;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(0, 0, W * E.io3(vis), H); c.clip(); c.fillStyle = p.bg; c.fillRect(0, 0, W, H); c.restore();
    c.save(); c.beginPath(); c.rect(F.x0, F.y0, F.w * E.io3(vis), F.h); c.clip();
    const txt = txtOf(wv).replace(/[.!?]*$/, '') + '.', f = font(250, 'Inter', 900), m = metrics(c, txt, f, -12), k = Math.min(1, F.w * .86 / m.w), q = clamp(t / .35);
    c.save(); c.globalAlpha = E.out3(q); c.scale(k, k); const sc = lerp(1.25, 1, E.out3(q)); c.scale(sc, sc); whole(c, txt, -F.w * .43 / k / sc, -40, f, p.c1, 'left', -12); c.restore();
    c.fillStyle = '#111'; c.fillRect(F.x0 + F.w * .07, 30, 230 * E.out3(clamp((t - .2) / .4)), 16);
    say(c, toW(o.S ? o.S.sub : p.sub, .35, .06), F.x0 + F.w * .07, 110, o, { f: font(42, 'Inter', 700), fill: p.c1, align: 'left', look: 'fade', st: .015, maxW: F.w * .8 });
    c.restore();
  },
}));

X.P2 = { toW, firstT, since, wrap, keyIdx, grabFrame, withScene, personFrame, personCut, grid, fillText, marker, scribble, star, around, cap, capNow, capY, lineWidths, state, CAPS, SCENE, sceneP, sceneVis, capsOn };
})(typeof window !== 'undefined' ? window : globalThis);
