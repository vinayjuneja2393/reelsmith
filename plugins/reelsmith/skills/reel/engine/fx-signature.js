/* Reelsmith — Signature pack: effects that transform the person (engraving, ink, code, particles, depth) */
(function (G) {
'use strict';
const R = G.Reelsmith, L = R.lib, { P, def, clamp, lerp, E, rng, hashStr, mkCanvas, rr, font, fitFont, hexA, shadowed, strokeText, drawCover, coverRect, paperTex, dilate, cursorPath } = L;
const WH = () => [R.W, R.H], U = () => Math.min(R.W, R.H) / 1080;
const XY = (x = .5, y = .3) => ({ x: P('range', x, 'X', { min: 0, max: 1, step: .005 }), y: P('range', y, 'Y', { min: 0, max: 1, step: .005 }) });

/* ---------- shared helpers ---------- */
const GRID = {};
/* sample a source into a small grid; returns Uint8ClampedArray RGBA */
function sample(src, cols, rows, key = 'g') {
  let g = GRID[key]; if (!g || g.c.width !== cols || g.c.height !== rows) { const c = mkCanvas(cols, rows); g = GRID[key] = { c, x: c.getContext('2d', { willReadFrequently: true }) }; }
  g.x.clearRect(0, 0, cols, rows); g.x.drawImage(src, 0, 0, cols, rows); return g.x.getImageData(0, 0, cols, rows).data;
}
const lum = (d, i) => (d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114) / 255;
/* background with the person removed (holes filled with a heavy blur of the surroundings) */
function cleanPlate(env, key = 'plate') {
  const [W, H] = WH(); let st = env.cache[key]; if (st && st.t === env.time) return st.c;
  const snap = env.snapshot(); if (!st) st = env.cache[key] = { c: mkCanvas(), m: mkCanvas(), b: mkCanvas() };
  if (st.c.width !== W || st.c.height !== H) { st.c = mkCanvas(); st.m = mkCanvas(); st.b = mkCanvas(); }
  const c = st.c.getContext('2d'), b = st.b.getContext('2d');
  b.globalCompositeOperation = 'copy'; b.drawImage(snap, 0, 0); b.globalCompositeOperation = 'destination-out'; dilate(st.m, env.person, 26 * U(), '#000'); b.drawImage(st.m, 0, 0); b.globalCompositeOperation = 'source-over';
  const av = sample(st.b, 24, 40, 'avg'); let sr = 0, sg = 0, sb = 0, n = 0; for (let i = 0; i < av.length; i += 4) if (av[i + 3] > 200) { sr += av[i]; sg += av[i + 1]; sb += av[i + 2]; n++; } n = Math.max(1, n);
  c.globalCompositeOperation = 'copy'; c.fillStyle = `rgb(${sr / n | 0},${sg / n | 0},${sb / n | 0})`; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  c.filter = 'blur(40px)'; for (const o of [.62, -.62, .45, -.45, .3, -.3, .16, -.16]) c.drawImage(st.b, o * W, 0);
  for (const bl of [90, 40, 16]) { c.filter = `blur(${bl}px)`; c.drawImage(st.b, 0, 0); }
  c.filter = 'none'; c.drawImage(st.b, 0, 0);
  st.t = env.time; return st.c;
}
/* "post" tiles cut from the current shot with different looks (stand-ins for your other reels) */
function tiles(env, f, n = 24) {
  const k = 'tiles' + (f ? f.id : '') + n; if (env.cache[k]) return env.cache[k];
  const [W, H] = WH(), snap = env.snapshot(), r = rng(hashStr(k)), out = [], looks = ['none', 'grayscale(1) contrast(1.2)', 'sepia(.6)', 'saturate(1.6) hue-rotate(-20deg)', 'contrast(1.3) brightness(.9)', 'hue-rotate(180deg) saturate(.7)', 'invert(1) grayscale(1)'];
  const words = ['DAY 1', 'BOOKED', '+3 CLIENTS', 'FRAMER', 'NEW SITE', 'LAUNCH', 'BTS', 'HOW TO', '10K', 'PART 2'];
  for (let i = 0; i < n; i++) {
    const c = mkCanvas(216, 384), x = c.getContext('2d'), z = 1 + r() * 1.4, cx = W * (.3 + r() * .4), cy = H * (.25 + r() * .3);
    if (i % 5 === 3) { x.fillStyle = ['#111', '#FEBB22', '#ff1d67', '#4040ee', '#f3efe6'][i % 5]; x.fillRect(0, 0, 216, 384); x.fillStyle = i % 5 === 1 || i % 5 === 4 ? '#111' : '#fff'; x.font = font(40, 'Anton', 400); x.textAlign = 'center'; x.fillText(words[i % words.length], 108, 200); }
    else { x.filter = looks[i % looks.length]; const sw = W / z, sh = sw * 384 / 216; x.drawImage(snap, cx - sw / 2, cy - sh / 2, sw, sh, 0, 0, 216, 384); x.filter = 'none'; if (r() < .45) { x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 300, 216, 84); x.fillStyle = '#fff'; x.font = font(22, 'Inter', 800); x.fillText(words[(i * 3) % words.length], 14, 350); } }
    x.fillStyle = 'rgba(255,255,255,.9)'; x.font = font(16, 'Inter', 700); x.fillText('▶ ' + (1 + Math.floor(r() * 90)) + '.' + Math.floor(r() * 9) + 'K', 12, 372);
    out.push(c);
  }
  return (env.cache[k] = out);
}
const ink = '#14100b';

/* ================= PERSON TRANSFORMS ================= */
/* Engraved banknote — your face becomes a currency engraving */
function engrave(ctx, src, x0, y0, w, h, color, step = 7, wave = 1) {
  const cols = Math.max(8, Math.round(w / 5)), rows = Math.max(8, Math.round(h / step)), d = sample(src, cols, rows, 'eng');
  ctx.fillStyle = color;
  for (let r = 0; r < rows; r++) {
    const yc = y0 + (r + .5) * h / rows; ctx.beginPath(); const top = [], bot = [];
    for (let c = 0; c <= cols; c++) {
      const cc = Math.min(cols - 1, c), i = (r * cols + cc) * 4, a = d[i + 3] / 255, l = a < .05 ? 1 : lum(d, i);
      const t = Math.max(0, (1 - l) * step * .92 - .2) * (a < .05 ? 0 : 1), x = x0 + c * w / cols, off = Math.sin(c / cols * Math.PI * 2 + r * .18) * 2.2 * wave + Math.sin(c * .5) * .4;
      top.push([x, yc + off - t / 2]); bot.push([x, yc + off + t / 2]);
    }
    ctx.moveTo(...top[0]); for (const p of top) ctx.lineTo(...p); for (let k = bot.length - 1; k >= 0; k--) ctx.lineTo(...bot[k]); ctx.closePath(); ctx.fill();
  }
}
def('engraved-note', {
  name: 'Banknote', cat: 'Camera', dur: 3, mask: true, desc: 'You turn into an engraved portrait on a banknote, full screen, with a value counting up.',
  params: { value: P('number', 174953, 'Value'), label: P('text', 'THE CENTRAL BANK OF REELS', 'Top line'), tint: P('color', '#1f4a33', 'Ink colour') },
  pre(env) { env.needPerson = true; env.hidePerson = true; },
  front(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), e = E.out3(k.t / .5), out = clamp((k.d - k.t) / .3), h = env.headCam;
    ctx.save(); ctx.globalAlpha = clamp(e * 1.4) * out;
    ctx.drawImage(paperTex(W, H, '#e3e9d6', 21), 0, 0);
    ctx.strokeStyle = hexA(p.tint, .14); ctx.lineWidth = 1.2; for (let i = 0; i < 46; i++) { ctx.beginPath(); for (let y = 0; y <= H; y += 10) { const x = W * i / 46 + Math.sin(y / 70 + i * .7) * 18; y ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    const R0 = Math.min(W, H) * .62; ctx.lineWidth = 1.3; for (let j = 0; j < 30; j++) { ctx.beginPath(); for (let a = 0; a <= 6.30; a += .02) { const rr2 = R0 * (.78 + .22 * Math.abs(Math.sin(a * 9 + j * .2))); const xx = h.x + rr2 * Math.cos(a), yy = h.y + R0 * .15 + rr2 * 1.15 * Math.sin(a); a ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); }
    const zoom = lerp(1.25, 1.05, E.io3(k.u)), w2 = W * zoom, h2 = H * zoom; ctx.save(); ctx.translate(h.x, h.y); ctx.scale(zoom, zoom); ctx.translate(-h.x, -h.y);
    engrave(ctx, env.person, 0, 0, W, H, p.tint, 7 * u, 1); ctx.restore();
    ctx.lineWidth = 26 * u; ctx.strokeStyle = p.tint; ctx.strokeRect(22 * u, 22 * u, W - 44 * u, H - 44 * u); ctx.lineWidth = 3 * u; ctx.strokeRect(54 * u, 54 * u, W - 108 * u, H - 108 * u);
    ctx.fillStyle = p.tint; ctx.textAlign = 'center'; ctx.font = font(44 * u, 'Playfair Display', 900); ctx.fillText(p.label, W / 2, 140 * u);
    ctx.fillStyle = '#9b2c2c'; ctx.font = font(34 * u, 'Space Mono', 700); ctx.textAlign = 'right'; ctx.fillText('AI ' + (17493335 + Math.floor(k.t * 3)) + ' VE', W - 90 * u, 210 * u);
    const v = Math.round(+p.value * E.out3(k.t / Math.min(1.6, k.d * .7))); ctx.textAlign = 'left'; ctx.fillStyle = p.tint; ctx.font = font(150 * u, 'Playfair Display', 900);
    ctx.fillText(v.toLocaleString('en-US') + '.', 80 * u, H - 120 * u);
    ctx.restore();
  }
});
/* Manga ink impact — line art of you, screentone, speed lines, a word slam */
def('ink-impact', {
  name: 'Ink Impact', cat: 'Camera', dur: .8, mask: true, desc: 'Manga panel: you turn into black ink line art with speed lines and a word that slams in.',
  params: { word: P('text', 'IMPACT', 'Word'), paper: P('color', '#f2eee4', 'Paper') },
  pre(env) { env.needPerson = true; env.hidePerson = true; },
  front(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), h = env.headCam, r = rng(Math.floor(env.time * 12) + 9);
    ctx.fillStyle = p.paper; ctx.fillRect(0, 0, W, H); ctx.fillStyle = ink;
    for (let i = 0; i < 110; i++) { const a = r() * 6.283, wd = .003 + r() * .01, R0 = Math.min(W, H) * (.32 + r() * .2); ctx.beginPath(); ctx.moveTo(h.x + Math.cos(a) * R0, h.y + Math.sin(a) * R0); ctx.lineTo(h.x + Math.cos(a - wd) * 3000, h.y + Math.sin(a - wd) * 3000); ctx.lineTo(h.x + Math.cos(a + wd) * 3000, h.y + Math.sin(a + wd) * 3000); ctx.fill(); }
    // line art: luminance edges + shadow screentone, computed at low res
    const cols = Math.round(W / 4), rows = Math.round(H / 4), d = sample(env.person, cols, rows, 'ink'), cw = W / cols, ch = H / rows;
    const tone = (x, y) => { const i = (y * cols + x) * 4; return d[i + 3] < 40 ? -1 : lum(d, i); };
    ctx.fillStyle = p.paper; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (tone(x, y) >= 0) ctx.fillRect(x * cw, y * ch, cw + .5, ch + .5);
    ctx.fillStyle = ink;
    for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
      const c = tone(x, y); if (c < 0) { if (tone(x + 1, y) >= 0 || tone(x, y + 1) >= 0 || tone(x - 1, y) >= 0 || tone(x, y - 1) >= 0) ctx.fillRect(x * cw - cw * .4, y * ch - ch * .4, cw * 1.8, ch * 1.8); continue; }
      const gx = (tone(x + 1, y) - tone(x - 1, y)), gy = (tone(x, y + 1) - tone(x, y - 1)), g = Math.abs(gx) + Math.abs(gy);
      if (g > .16) ctx.fillRect(x * cw, y * ch, cw * 1.2, ch * 1.2);
      else if (c < .22) ctx.fillRect(x * cw, y * ch, cw + .5, ch + .5);
      else if (c < .42 && (x + y) % 3 === 0) { ctx.beginPath(); ctx.arc(x * cw + cw / 2, y * ch + ch / 2, cw * .55, 0, 6.283); ctx.fill(); }
    }
    const s = 1 + 1.6 * (1 - E.out3(k.t / .15)), fs = fitFont(ctx, [String(p.word).toUpperCase()], 'Anton', 400, W * .8, 260 * u);
    ctx.save(); ctx.translate(W / 2, H * .82); ctx.scale(s, s); ctx.rotate(-.04); ctx.font = font(fs, 'Anton', 400); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 18 * u; ctx.strokeStyle = p.paper; ctx.strokeText(String(p.word).toUpperCase(), 0, 0); ctx.fillStyle = ink; ctx.fillText(String(p.word).toUpperCase(), 0, 0); ctx.restore();
    if (k.t < .06) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(0, 0, W, H); }
  }
});
/* Code body — you are made of glowing code */
const CODE = 'const fn=()=>{}let if(x){return}01<>[]/*+*/=>;awaitclass{}reelsmith.render();'.split('');
let GLY = null;
function glyphs(px, color) { const k = px + color; if (GLY && GLY.k === k) return GLY; const n = CODE.length, c = mkCanvas(n * px, px * 1.4), x = c.getContext('2d'); x.font = font(px, 'Space Mono', 700); x.fillStyle = color; x.textBaseline = 'top'; CODE.forEach((ch, i) => x.fillText(ch, i * px + px * .15, px * .1)); return (GLY = { k, c, px, n }); }
def('code-body', {
  name: 'Code Body', cat: 'Camera', dur: 2.5, mask: true, desc: 'The room goes dark and your body turns into glowing lines of code.',
  params: { color: P('color', '#3dff8b', 'Code colour'), size: P('range', 16, 'Glyph size', { min: 8, max: 28, step: 1 }) },
  pre(env) { env.needPerson = true; env.hidePerson = true; },
  front(ctx, p, k, env) {
    const [W, H] = WH(), e = clamp(k.t / .5), out = clamp((k.d - k.t) / .35), px = Math.round(p.size * U()), g = glyphs(px, p.color);
    const cols = Math.ceil(W / px), rows = Math.ceil(H / (px * 1.3)), d = sample(env.person, cols, rows, 'code'), step = Math.floor(env.time * 14), sweep = e * (rows + 20);
    ctx.save(); ctx.globalAlpha = .94 * Math.min(e * 2, out); ctx.fillStyle = '#010402'; ctx.fillRect(0, 0, W, H); ctx.restore();
    const r = rng(7);
    for (let c = 0; c < cols; c += 3) { const sp = .6 + r() * 1.4, head = ((env.time * sp * 10 + r() * rows) % (rows + 10)); for (let j = 0; j < 8; j++) { const y = Math.floor(head - j); if (y < 0 || y >= rows) continue; ctx.globalAlpha = (1 - j / 8) * .28 * out; const gi = (c * 7 + y * 3 + step) % g.n; ctx.drawImage(g.c, gi * px, 0, px, px * 1.4, c * px, y * px * 1.3, px, px * 1.4); } }
    for (let y = 0; y < rows; y++) { if (y > sweep) break; for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4; if (d[i + 3] < 90) continue; const l = lum(d, i); const flick = ((x * 31 + y * 17 + step) % 23 === 0) ? 1.4 : 1;
      ctx.globalAlpha = clamp((.32 + Math.pow(l, .8) * 1.5) * flick) * out * (y > sweep - 4 ? .5 : 1); const gi = (x * 13 + y * 7 + (l > .6 ? step : 0)) % g.n;
      ctx.drawImage(g.c, gi * px, 0, px, px * 1.4, x * px, y * px * 1.3, px, px * 1.4);
    } }
    ctx.globalAlpha = 1; if (sweep < rows) { ctx.fillStyle = hexA(p.color, .8); ctx.fillRect(0, sweep * px * 1.3, W, 2); }
  }
});
/* Blow away — you disintegrate into particles that blow off */
def('blow-away', {
  name: 'Blow Away', cat: 'Camera', dur: 2.5, mask: true, desc: 'You dissolve into dust and blow away, leaving the empty room.',
  params: { dir: P('select', 'right', 'Wind', { options: ['right', 'left', 'up'] }), cell: P('range', 7, 'Particle size', { min: 4, max: 14, step: 1 }) },
  pre(env) { env.needPerson = true; env.hidePerson = true; },
  behind(ctx, p, k, env) { const pl = cleanPlate(env); ctx.globalCompositeOperation = 'copy'; ctx.drawImage(pl, 0, 0); },
  front(ctx, p, k, env, f) {
    const [W, H] = WH(), st = env.store(f), cs = Math.round(p.cell * U());
    if (!st.pts || k.t < .05) {
      const cols = Math.ceil(W / cs), rows = Math.ceil(H / cs), d = sample(env.person, cols, rows, 'blow'), r = rng(hashStr(f.id)); st.pts = []; st.cols = cols; st.rows = rows;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = (y * cols + x) * 4; if (d[i + 3] < 110) continue; st.pts.push({ x: x * cs, y: y * cs, c: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`, n: r(), v: .6 + r() * 1.2, a: r() * 6.283 }); }
      st.snap = mkCanvas(); st.snap.getContext('2d').drawImage(env.person, 0, 0);
    }
    const dir = p.dir, span = dir === 'up' ? H : W, front = (k.t / (k.d * .75)) * (span * 1.25) - span * .1;
    const key = q => dir === 'right' ? q.x : dir === 'left' ? W - q.x : H - q.y;
    // un-released part of you
    ctx.save(); ctx.beginPath(); if (dir === 'right') ctx.rect(front, 0, W, H); else if (dir === 'left') ctx.rect(0, 0, W - front, H); else ctx.rect(0, 0, W, H - front); ctx.clip(); ctx.drawImage(st.snap, 0, 0); ctx.restore();
    for (const q of st.pts) {
      const rel = (front - key(q) - q.n * 60) / span; if (rel <= 0) continue; const t = rel * k.d * 1.1, s = q.v;
      const dx = (dir === 'right' ? 1 : dir === 'left' ? -1 : (q.n - .5) * .6) * (t * 520 * s + t * t * 300), dy = (dir === 'up' ? -1 : -.35) * (t * 260 * s + t * t * 200) + Math.sin(t * 6 + q.a) * 30 * t;
      const a = clamp(1 - t * 1.1); if (a <= 0) continue; ctx.globalAlpha = a; ctx.fillStyle = q.c; const sz = cs * (1 - t * .5); ctx.fillRect(q.x + dx, q.y + dy, sz, sz);
    }
    ctx.globalAlpha = 1;
  }
});
/* Dolly zoom — background rushes while you stay put */
def('dolly-zoom', {
  name: 'Dolly Zoom', cat: 'Camera', dur: 2, mask: true, desc: 'Vertigo shot: the room stretches away behind you while you stay the same size.',
  params: { amount: P('range', 1.6, 'Strength', { min: 1.1, max: 3, step: .05 }), dir: P('select', 'in', 'Room moves', { options: ['in', 'out'] }) },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const [W, H] = WH(), plate = cleanPlate(env), h = env.headCam, u = E.io3(k.u), s = p.dir === 'in' ? lerp(1, p.amount, u) : lerp(p.amount, 1, u);
    ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); for (let i = 3; i >= 0; i--) { const si = s * (1 + i * .012 * Math.sin(Math.PI * k.u) * p.amount); ctx.globalAlpha = i ? .25 : 1; ctx.setTransform(si, 0, 0, si, h.x * (1 - si), h.y * (1 - si)); ctx.drawImage(plate, 0, 0); } ctx.restore();
  }
});
/* Layer explode — the shot splits into depth layers that fly apart in 3D */
def('layer-explode', {
  name: 'Layer Explode', cat: 'Camera', dur: 2.2, mask: true, desc: 'The shot explodes into floating depth layers (room, you, title) and snaps back.',
  params: { text: P('text', 'layer explode', 'Title layer') },
  pre(env) { env.needPerson = true; env.hidePerson = true; },
  front(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), sp = Math.sin(Math.PI * clamp(k.u * 1.05)), plate = cleanPlate(env);
    const layers = [{ img: plate, z: -1 }, { img: env.person, z: 0 }, { txt: true, z: 1 }];
    ctx.fillStyle = '#07080a'; ctx.fillRect(0, 0, W, H);
    for (const Ly of layers) {
      const z = Ly.z, sc = 1 - sp * (.34 - z * .06), dx = sp * z * W * .16 + sp * W * .06, dy = sp * z * -H * .04, sk = sp * .18;
      ctx.save(); ctx.translate(W / 2 + dx, H / 2 + dy); ctx.transform(1, -sk * .35, 0, 1, 0, 0); ctx.scale(sc * (1 - sk * .25), sc); ctx.translate(-W / 2, -H / 2);
      if (sp > .02) { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 50 * sp; ctx.shadowOffsetX = 30 * sp; }
      if (Ly.img) ctx.drawImage(Ly.img, 0, 0);
      else { ctx.font = font(150 * u, 'Instrument Serif', 400, 'italic'); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(p.text, W / 2, H * .3); }
      ctx.shadowColor = 'transparent'; if (sp > .02) { ctx.strokeStyle = `rgba(255,255,255,${.7 * sp})`; ctx.lineWidth = 3; ctx.setLineDash(z === 1 ? [12, 10] : []); ctx.strokeRect(0, 0, W, H); }
      ctx.restore();
    }
  }
});
/* Dot reveal — the shot builds out of glowing dots, then snaps into focus */
def('dot-reveal', {
  name: 'Dot Reveal', cat: 'Transition', dur: 1.6, desc: 'The picture assembles from glowing halftone dots, then snaps sharp.',
  params: { dot: P('range', 18, 'Dot size', { min: 8, max: 40, step: 1 }) },
  post(ctx, p, k, env) {
    const [W, H] = WH(), cs = p.dot * U(), cols = Math.ceil(W / cs), rows = Math.ceil(H / cs), snap = env.snapshot(), d = sample(snap, cols, rows, 'dots'), build = E.out3(k.u / .7), sharp = clamp((k.u - .7) / .3);
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4, l = lum(d, i), delay = ((x * 7 + y * 13) % 29) / 29 * .5, a = clamp((build - delay) / .5); if (a <= 0) continue;
      ctx.fillStyle = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`; ctx.beginPath(); ctx.arc(x * cs + cs / 2, y * cs + cs / 2, cs * .5 * (.25 + l * .85) * a, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = sharp; ctx.drawImage(snap, 0, 0); ctx.restore();
  }
});
/* Rabbit hole — the room tunnels away behind you */
def('rabbit-hole', {
  name: 'Rabbit Hole', cat: 'Camera', dur: 3, mask: true, desc: 'Nested frames of the room tunnel away behind you, endlessly.',
  params: { frame: P('color', '#ffffff', 'Frame colour'), spin: P('range', .08, 'Twist', { min: -.4, max: .4, step: .01 }) },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const [W, H] = WH(), snap = env.snapshot(), h = env.headCam, e = clamp(k.t / .4) * clamp((k.d - k.t) / .3), ph = (env.time * .45) % 1, u = U();
    const copy = env.tmp2.getContext('2d'); copy.globalCompositeOperation = 'copy'; copy.drawImage(snap, 0, 0); copy.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.globalAlpha = e; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) { const s = Math.pow(.72, i + ph); ctx.save(); ctx.translate(h.x, h.y + H * .08); ctx.rotate(p.spin * (i + ph)); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2); ctx.drawImage(env.tmp2, 0, 0); ctx.lineWidth = 14 * u / s * .5; ctx.strokeStyle = p.frame; ctx.strokeRect(0, 0, W, H); ctx.restore(); }
    ctx.restore();
  }
});
/* Head stack — tags stack up above your head */
def('head-stack', {
  name: 'Head Stack', cat: 'Overlay', dur: 3, mask: true, desc: 'Sticker tags pop out of your head and stack up one by one.',
  params: { items: P('text', 'Orbit ring\nBlade slice\nPress front\nBlow away', 'Tags (one per line)') },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env, f) {
    const [W, H] = WH(), u = U(), h = env.headCam, items = String(p.items).split('\n').filter(Boolean), cols = ['#ffffff', '#FEBB22', '#111111', '#ff1d67', '#4040ee'];
    const room = h.y - h.w * .55 > H * .32, side = h.x < W / 2 ? 1 : -1, sx = room ? h.x : clamp(h.x + side * h.w * 1.25, W * .2, W * .8);
    const base = room ? h.y - h.w * .55 : h.y + h.w * .9; let y = base; const out = clamp((k.d - k.t) / .3);
    items.forEach((it, i) => {
      const t0 = .15 + i * Math.min(.45, (k.d - .8) / items.length), a = E.outBack((k.t - t0) / .4); if (a <= 0) return;
      ctx.font = font(46 * u, 'Inter', 800); const tw = ctx.measureText(it).width + 56 * u, th = 82 * u, yy = lerp(h.y, y - th, clamp(a)), rot = ((hashStr(it) % 9) - 4) * .012;
      const bg = cols[i % cols.length], fg = bg === '#111111' || bg === '#4040ee' || bg === '#ff1d67' ? '#fff' : '#111';
      ctx.save(); ctx.globalAlpha = out; ctx.translate(sx, yy); ctx.rotate(rot); ctx.scale(clamp(a, .2, 1.2), clamp(a, .2, 1.2));
      shadowed(ctx, 20 * u, 8 * u, .35, () => { ctx.fillStyle = bg; rr(ctx, -tw / 2, -th / 2, tw, th, 16 * u); ctx.fill(); });
      ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it, 0, 2 * u); ctx.restore();
      y -= th * .92;
    });
  }
});

/* ================= WORLD / SET PIECES ================= */
def('post-wall', {
  name: 'Post Wall', cat: 'Frame', dur: 3, mask: true, desc: 'A wall of your posts fills the room behind you while a counter races up.',
  params: { count: P('number', 1711, 'Count to'), label: P('text', 'POSTS', 'Label'), tint: P('color', '#000000', 'Wall') },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env, f) {
    const [W, H] = WH(), u = U(), ts = tiles(env, f, 30), cols = W > H ? 10 : 6, tw = W / cols, th = tw * 16 / 9, rows = Math.ceil(H / th) + 1, push = lerp(1.08, 1, E.out3(k.t / 1.2));
    ctx.fillStyle = p.tint; ctx.globalAlpha = clamp(k.t / .2); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(push, push); ctx.translate(-W / 2, -H / 2);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, t0 = ((c * 5 + r * 3) % 17) / 17 * Math.min(1.2, k.d * .5), a = E.outBack((k.t - t0) / .3); if (a <= 0) continue;
      ctx.save(); ctx.translate(c * tw + tw / 2, r * th + th / 2 - (r % 2) * th * .0); ctx.scale(a * .94, a * .94); ctx.drawImage(ts[i % ts.length], -tw / 2, -th / 2, tw, th); ctx.restore();
    }
    ctx.restore();
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(.35, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const v = Math.round(+p.count * E.out3(k.t / (k.d * .8))); ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.font = font(96 * u, 'Space Mono', 700);
    ctx.fillText(v.toLocaleString('en-US'), W - 150 * u, 170 * u); ctx.font = font(26 * u, 'Space Mono', 700); ctx.fillText(p.label, W - 50 * u, 170 * u);
    ctx.textAlign = 'left'; ctx.fillText('DAY ' + Math.max(1, Math.round(v / 6.5)), 50 * u, 170 * u);
  }
});
def('carousel-spin', {
  name: 'Carousel Spin', cat: 'Frame', dur: 3.5, mask: true, desc: 'A 3D carousel of your posts spins around you — behind, then in front.',
  params: { count: P('range', 9, 'Cards', { min: 5, max: 14, step: 1 }), speed: P('range', .6, 'Speed', { min: .1, max: 2, step: .05 }) },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env, f) { this._draw(ctx, p, k, env, f, false); },
  front(ctx, p, k, env, f) { this._draw(ctx, p, k, env, f, true); },
  _draw(ctx, p, k, env, f, front) {
    const [W, H] = WH(), ts = tiles(env, f, 14), n = p.count | 0, h = env.headCam, e = E.out3(k.t / .6) * clamp((k.d - k.t) / .35), R0 = Math.min(W, H) * .6 * e, cw = Math.min(W, H) * .24, ch = cw * 16 / 9;
    const list = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + env.time * p.speed; list.push({ i, a, z: Math.cos(a) }); }
    list.sort((a, b) => a.z - b.z);
    for (const c of list) { if ((c.z > 0) !== front) continue; const x = h.x + Math.sin(c.a) * R0, y = h.y + h.w * 1.05 + c.z * 30, s = .7 + .3 * (c.z + 1) / 2, sx = Math.max(.08, Math.abs(Math.cos(c.a)) * .65 + .35);
      ctx.save(); ctx.globalAlpha = e * (.55 + .45 * (c.z + 1) / 2); ctx.translate(x, y); ctx.scale(s * sx, s); shadowed(ctx, 30, 12, .45, () => { rr(ctx, -cw / 2, -ch / 2, cw, ch, 16); ctx.save(); ctx.clip(); ctx.drawImage(ts[c.i % ts.length], -cw / 2, -ch / 2, cw, ch); ctx.restore(); }); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.8)'; rr(ctx, -cw / 2, -ch / 2, cw, ch, 16); ctx.stroke(); ctx.restore(); }
  }
});
def('day-dial', {
  name: 'Day Dial', cat: 'Frame', dur: 2.5, mask: true, desc: 'A giant engraved dial sits behind your head and a pointer swings to the answer.',
  params: { words: P('text', 'day,week,month,year', 'Ring words (comma)'), target: P('number', 2, 'Lands on #'), tag: P('text', 'dial', 'Pointer tag') },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), h = env.headCam, e = E.out3(k.t / .5), out = clamp((k.d - k.t) / .3), R0 = Math.max(W, H) * .42, cx = h.x, cy = h.y + h.w * .35;
    ctx.save(); ctx.globalAlpha = out; ctx.fillStyle = '#efe8d8'; ctx.fillRect(0, 0, W, H);
    ctx.translate(cx, cy); ctx.rotate((1 - e) * -.6); ctx.strokeStyle = ink; ctx.fillStyle = ink;
    for (const rr2 of [R0, R0 * .82, R0 * .45]) { ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.arc(0, 0, rr2, 0, 6.283); ctx.stroke(); }
    for (let i = 0; i < 120; i++) { const a = i / 120 * 6.283, l = i % 10 === 0 ? 40 : 16; ctx.lineWidth = i % 10 === 0 ? 4 * u : 1.6 * u; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R0, Math.sin(a) * R0); ctx.lineTo(Math.cos(a) * (R0 - l * u), Math.sin(a) * (R0 - l * u)); ctx.stroke(); }
    ctx.font = font(84 * u, 'Instrument Serif', 400); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * 6.283 - Math.PI / 2; ctx.fillText(String(i), Math.cos(a) * R0 * .72, Math.sin(a) * R0 * .72); }
    const ws = String(p.words).split(',').map(s => s.trim()).filter(Boolean); ctx.font = font(48 * u, 'Instrument Serif', 400, 'italic');
    ws.forEach((w, i) => { const a = i / ws.length * 6.283 - Math.PI / 2 + .26; ctx.save(); ctx.rotate(a + Math.PI / 2); ctx.fillText(w, 0, -R0 * .9); ctx.restore(); });
    const ti = clamp((+p.target || 1) - 1, 0, ws.length - 1), ta = ti / ws.length * 6.283 - Math.PI / 2 + .26, sw = E.outBack(clamp((k.t - .4) / .9)), ang = lerp(ta - 2.4, ta, sw);
    ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(0, -26 * u); ctx.lineTo(R0 * .95, -6 * u); ctx.lineTo(R0 * .95, 6 * u); ctx.lineTo(0, 26 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#efe8d8'; ctx.font = font(44 * u, 'Instrument Serif', 400, 'italic'); ctx.fillText(p.tag, R0 * .55, 2 * u);
    ctx.restore();
  }
});
def('letter-dive', {
  name: 'Letter Dive', cat: 'Transition', dur: 1.6, desc: 'A giant word on paper — the camera dives into a letter and your shot is inside it.',
  params: { word: P('text', 'dive', 'Word'), letter: P('number', 1, 'Dive into letter #'), paper: P('color', '#efe8d8', 'Paper') },
  post(ctx, p, k, env) {
    const [W, H] = WH(), snap = env.snapshot(), word = String(p.word) || 'a', li = clamp((+p.letter || 1) - 1, 0, word.length - 1);
    const fs = fitFont(ctx, [word], 'Playfair Display', 900, W * .92, Math.min(W, H) * .9); ctx.font = font(fs, 'Playfair Display', 900);
    const total = ctx.measureText(word).width, pre = ctx.measureText(word.slice(0, li)).width, lw = ctx.measureText(word[li]).width, x0 = (W - total) / 2, by = H * .5 + fs * .32;
    const m = env.tmp2.getContext('2d'); m.globalCompositeOperation = 'copy'; m.fillStyle = p.paper; m.fillRect(0, 0, W, H); m.globalCompositeOperation = 'destination-out'; m.font = ctx.font; m.textBaseline = 'alphabetic'; m.fillText(word, x0, by); m.globalCompositeOperation = 'source-over';
    const ck = 'ld' + word + li + W + H + fs; if (!env.cache[ck]) { const bx = Math.round(x0 + pre), bw = Math.max(1, Math.round(lw)), byy = Math.round(by - fs * .75), bh = Math.round(fs * .75), id = m.getImageData(bx, byy, bw, bh).data, cx = bw / 2, cy = bh * .6; let best = [x0 + pre + lw / 2, by - fs * .3], bd = 1e9;
      for (let yy = 0; yy < bh; yy += 3) for (let xx = 0; xx < bw; xx += 3) if (id[(yy * bw + xx) * 4 + 3] < 10) { const dd = (xx - cx) ** 2 + (yy - cy) ** 2; if (dd < bd) { bd = dd; best = [bx + xx, byy + yy]; } } env.cache[ck] = best; }
    const [tx, ty] = env.cache[ck], z = Math.pow(90, E.in3(clamp(k.u / .85)));
    ctx.save(); ctx.globalCompositeOperation = 'copy'; ctx.drawImage(snap, 0, 0); ctx.globalCompositeOperation = 'source-over';
    if (k.u < .97) { ctx.setTransform(z, 0, 0, z, tx * (1 - z), ty * (1 - z)); ctx.drawImage(env.tmp2, 0, 0); }
    ctx.restore();
  }
});
def('glass-widgets', {
  name: 'Glass Widgets', cat: 'Overlay', dur: 3.5, mask: true, desc: 'Frosted-glass stat widgets float around your head (number, chart, notification).',
  params: { big: P('text', '38', 'Big number'), bigLabel: P('text', 'effects in one clip', 'Number label'), chart: P('text', 'Views', 'Chart title'), note: P('text', 'Rendered in 4K', 'Notification') },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), h = env.headCam, snap = env.snapshot(), out = clamp((k.d - k.t) / .3), bob = t => Math.sin(env.time * 2 + t) * 8 * u;
    const glass = (x, y, w, hh, a, fn) => { if (a <= 0) return; ctx.save(); ctx.globalAlpha = out; ctx.translate(x + w / 2, y + hh / 2); ctx.scale(a, a); ctx.translate(-w / 2, -hh / 2);
      shadowed(ctx, 40 * u, 16 * u, .28, () => { rr(ctx, 0, 0, w, hh, 34 * u); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fill(); });
      rr(ctx, 0, 0, w, hh, 34 * u); ctx.save(); ctx.clip(); ctx.filter = 'blur(26px) saturate(1.4) brightness(1.15)'; ctx.drawImage(snap, -(x), -(y), W, H); ctx.filter = 'none'; ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(0, 0, w, hh);
      const g = ctx.createLinearGradient(0, 0, 0, hh); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(.4, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh); fn(w, hh); ctx.restore();
      ctx.lineWidth = 2 * u; ctx.strokeStyle = 'rgba(255,255,255,.65)'; rr(ctx, 1, 1, w - 2, hh - 2, 33 * u); ctx.stroke(); ctx.restore(); };
    const s = Math.min(W, H) * .32, gx = clamp(h.x - h.w * 1.25 - s, 30 * u, W * .5 - s), gy = clamp(h.y - s * 1.2, 90 * u + s * .1, H * .55);
    glass(Math.max(30 * u, gx), gy + bob(0), s, s, E.outBack((k.t - .1) / .45), (w, hh) => { ctx.fillStyle = '#111'; ctx.font = font(150 * u, 'Inter', 900); ctx.fillText(p.big, 30 * u, 165 * u); ctx.font = font(30 * u, 'Inter', 700); ctx.fillStyle = 'rgba(0,0,0,.65)'; const ws = L.wrapLines(ctx, p.bigLabel, w - 60 * u); ws.slice(0, 2).forEach((l, i) => ctx.fillText(l, 30 * u, 230 * u + i * 36 * u)); });
    glass(clamp(h.x + h.w * 1.2, W * .5, W - s - 30 * u), gy + s * .25 + bob(1), s, s * 1.05, E.outBack((k.t - .35) / .45), (w, hh) => { ctx.fillStyle = '#111'; ctx.font = font(32 * u, 'Inter', 800); ctx.fillText(p.chart, 30 * u, 58 * u); const bars = [.3, .45, .4, .6, .55, .8, 1], g2 = clamp((k.t - .6) / .8); bars.forEach((b, i) => { const bh = (hh - 140 * u) * b * E.out3(g2 - i * .05); ctx.fillStyle = i === bars.length - 1 ? '#ff1d67' : 'rgba(0,0,0,.75)'; rr(ctx, 30 * u + i * (w - 60 * u) / 7, hh - 40 * u - bh, (w - 60 * u) / 7 - 10 * u, bh, 8 * u); ctx.fill(); }); });
    const nw = Math.min(W * .8, 640 * u), nh = 120 * u; glass((W - nw) / 2, Math.min(H - nh - 80 * u, h.y + h.w * 1.6) + bob(2), nw, nh, E.outBack((k.t - .6) / .45), (w, hh) => { ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(60 * u, hh / 2, 26 * u, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(48 * u, hh / 2); ctx.lineTo(57 * u, hh / 2 + 9 * u); ctx.lineTo(73 * u, hh / 2 - 9 * u); ctx.stroke(); ctx.fillStyle = '#111'; ctx.font = font(38 * u, 'Inter', 800); ctx.textBaseline = 'middle'; ctx.fillText(p.note, 110 * u, hh / 2 + 2 * u); });
  }
});
def('magazine-cover', {
  name: 'Cover Star', cat: 'Frame', dur: 3, mask: true, desc: 'You become a magazine cover — huge masthead behind your head, cover lines, barcode.',
  params: { title: P('text', 'VINAY', 'Masthead'), left: P('text', 'THE AI\nISSUE', 'Left line'), right: P('text', '22 EFFECTS\nNO EDITOR', 'Right line'), color: P('color', '#ff5a7a', 'Masthead colour') },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), e = E.out3(k.t / .45), out = clamp((k.d - k.t) / .3); ctx.save(); ctx.globalAlpha = out;
    const fs = fitFont(ctx, [String(p.title).toUpperCase()], 'Playfair Display', 900, W * .94, Math.min(W, H) * .42); ctx.font = font(fs, 'Playfair Display', 900); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillStyle = p.color; ctx.fillText(String(p.title).toUpperCase(), W / 2, H * .04 - (1 - e) * 120 * u); ctx.restore();
  },
  top(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), out = clamp((k.d - k.t) / .3), a = clamp((k.t - .25) / .3) * out; ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 14 * u;
    ctx.font = font(54 * u, 'Inter', 900); ctx.textBaseline = 'top'; String(p.left).split('\n').forEach((l, i) => { ctx.textAlign = 'left'; ctx.fillText(l, 50 * u, H * .44 + i * 58 * u); });
    String(p.right).split('\n').forEach((l, i) => { ctx.textAlign = 'right'; ctx.fillText(l, W - 50 * u, H * .44 + i * 58 * u); });
    ctx.shadowColor = 'transparent'; ctx.fillStyle = '#fff'; const bx = 50 * u, by = H - 200 * u; ctx.fillRect(bx - 10 * u, by - 10 * u, 230 * u, 140 * u); ctx.fillStyle = '#111'; const r = rng(77); for (let x = 0; x < 200 * u;) { const w = (1 + Math.floor(r() * 3)) * 2 * u; ctx.fillRect(bx + x, by, w, 96 * u); x += w + (1 + Math.floor(r() * 3)) * 2 * u; }
    ctx.font = font(18 * u, 'Space Mono', 700); ctx.fillText('9 771655 202611', bx, by + 102 * u);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = font(26 * u, 'Space Mono', 700); ctx.fillText(new Date().toDateString().slice(4).toUpperCase() + ' · ISSUE 01', W - 50 * u, H - 90 * u);
  }
});
def('led-sign', {
  name: 'LED Sign', cat: 'Frame', dur: 3, mask: true, desc: 'Lights drop and a glowing LED dot-matrix sign types itself out behind you.',
  params: { text: P('text', 'OPEN FOR CLIENTS', 'Text'), color: P('color', '#ff3b30', 'LED colour'), y: P('range', .2, 'Height', { min: .05, max: .7, step: .01 }) },
  pre(env) { env.needPerson = true; },
  behind(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), e = clamp(k.t / .3), out = clamp((k.d - k.t) / .3), txt = String(p.text).toUpperCase(), n = Math.floor(clamp((k.t - .3) * 14, 0, txt.length));
    ctx.save(); ctx.fillStyle = `rgba(0,0,0,${.7 * e * out})`; ctx.fillRect(0, 0, W, H);
    const dot = 13 * u, gw = Math.floor(W / dot), mc = mkCanvas(8, 8).getContext('2d'); mc.font = font(11, 'Space Mono', 700);
    const allLines = L.wrapLines(mc, txt, gw - 4); let left = n; const rowsTxt = allLines.map(l => { const part = l.slice(0, Math.max(0, left)); left -= l.length + 1; return part; });
    const gc = mkCanvas(gw, 13 * rowsTxt.length + 4), gx = gc.getContext('2d', { willReadFrequently: true }); gx.fillStyle = '#fff'; gx.font = font(11, 'Space Mono', 700); gx.textBaseline = 'top'; gx.textAlign = 'center';
    rowsTxt.forEach((l, i) => gx.fillText(l, gw / 2, 1 + i * 13)); const d = gx.getImageData(0, 0, gc.width, gc.height).data;
    const y0 = H * p.y; ctx.globalAlpha = out;
    for (let y = 0; y < gc.height; y++) for (let x = 0; x < gw; x++) { const on = d[(y * gw + x) * 4 + 3] > 100; ctx.fillStyle = on ? p.color : 'rgba(255,255,255,.05)'; if (on) { ctx.shadowColor = p.color; ctx.shadowBlur = 18 * u; } else ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(x * dot + dot / 2, y0 + y * dot, dot * .38, 0, 6.283); ctx.fill(); }
    ctx.restore();
  }
});
def('imessage-stack', {
  name: 'Messages', cat: 'Overlay', dur: 3.5, desc: 'iMessage notifications pop in one after another and stack with a soft glow.',
  params: { from: P('text', 'Client', 'Sender'), lines: P('text', 'Can we start Monday?\nLoved the homepage 😍\nSending the deposit now', 'Messages (one per line)') },
  top(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), msgs = String(p.lines).split('\n').filter(Boolean), cw = Math.min(W * .9, 900 * u), chh = 150 * u, out = clamp((k.d - k.t) / .3);
    msgs.forEach((m, i) => {
      const t0 = .1 + i * Math.min(.7, (k.d - .8) / msgs.length), a = E.outBack((k.t - t0) / .45); if (a <= 0) return;
      const newer = msgs.filter((_, j) => j > i && k.t > .1 + j * Math.min(.7, (k.d - .8) / msgs.length)).length, y = 70 * u + newer * (chh + 18 * u) * .92, s = 1 - newer * .035;
      ctx.save(); ctx.globalAlpha = out * (1 - newer * .12); ctx.translate(W / 2, y + chh / 2 - (1 - clamp(a)) * 100 * u); ctx.scale(s * clamp(a, .3, 1.05), s * clamp(a, .3, 1.05));
      shadowed(ctx, 50 * u, 16 * u, .3, () => { ctx.fillStyle = 'rgba(245,245,247,.94)'; rr(ctx, -cw / 2, -chh / 2, cw, chh, 40 * u); ctx.fill(); });
      const g = ctx.createLinearGradient(0, -chh / 2, 0, chh / 2); g.addColorStop(0, '#5df07a'); g.addColorStop(1, '#16c03e'); ctx.fillStyle = g; rr(ctx, -cw / 2 + 28 * u, -40 * u, 80 * u, 80 * u, 20 * u); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-cw / 2 + 68 * u, -2 * u, 24 * u, 20 * u, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#111'; ctx.textBaseline = 'middle'; ctx.font = font(36 * u, 'Inter', 800); ctx.fillText(p.from, -cw / 2 + 132 * u, -26 * u);
      ctx.fillStyle = '#8e8e93'; ctx.font = font(28 * u, 'Inter', 500); ctx.textAlign = 'right'; ctx.fillText('now', cw / 2 - 30 * u, -26 * u); ctx.textAlign = 'left';
      ctx.fillStyle = '#1c1c1e'; ctx.font = font(36 * u, 'Inter', 500); ctx.fillText(m, -cw / 2 + 132 * u, 26 * u); ctx.restore();
    });
  }
});
def('tier-list', {
  name: 'Tier List', cat: 'Overlay', dur: 4, desc: 'A tier list drops in and your pick flies into S tier.',
  params: { items: P('text', 'C: Doing it by hand\nB: Templates\nA: Big agencies\nS: 1655 Studio', 'Items (tier: name)') },
  top(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), tiers = ['S', 'A', 'B', 'C', 'D'], cols = { S: '#ff6b6b', A: '#ffa94d', B: '#ffd43b', C: '#69db7c', D: '#4dabf7' }, cw = Math.min(W * .9, 920 * u), rh = 110 * u, x0 = (W - cw) / 2, y0 = H * .14;
    const e = E.out3(k.t / .4), out = clamp((k.d - k.t) / .3); ctx.save(); ctx.globalAlpha = out; ctx.translate(0, (1 - e) * -H * .6);
    shadowed(ctx, 50 * u, 18 * u, .4, () => { ctx.fillStyle = '#18181b'; rr(ctx, x0, y0, cw, rh * 5 + 24 * u, 26 * u); ctx.fill(); });
    tiers.forEach((t, i) => { const y = y0 + 12 * u + i * rh; ctx.fillStyle = cols[t]; rr(ctx, x0 + 12 * u, y + 6 * u, rh - 12 * u, rh - 12 * u, 14 * u); ctx.fill(); ctx.fillStyle = '#111'; ctx.font = font(56 * u, 'Inter', 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x0 + 12 * u + (rh - 12 * u) / 2, y + rh / 2 + 2 * u); ctx.fillStyle = 'rgba(255,255,255,.05)'; rr(ctx, x0 + rh + 6 * u, y + 6 * u, cw - rh - 18 * u, rh - 12 * u, 12 * u); ctx.fill(); });
    const items = String(p.items).split('\n').map(l => l.split(':')).filter(a => a.length > 1).map(([t, n]) => [t.trim().toUpperCase(), n.trim()]); const counts = {};
    items.forEach(([t, n], i) => {
      const ti = Math.max(0, tiers.indexOf(t)), slot = counts[t] = (counts[t] || 0) + 1, t0 = .6 + i * Math.min(.7, (k.d - 1.4) / items.length), a = E.outBack((k.t - t0) / .5); if (a <= 0) return;
      ctx.font = font(34 * u, 'Inter', 800); const pw = ctx.measureText(n).width + 44 * u, ty = y0 + 12 * u + ti * rh + rh / 2, tx = x0 + rh + 20 * u + (slot - 1) * (pw + 14 * u) + pw / 2;
      const sx = W * .5, sy = H * .9, x = lerp(sx, tx, clamp(a)), y = lerp(sy, ty, clamp(a)) - Math.sin(clamp(a) * Math.PI) * 140 * u, last = i === items.length - 1;
      ctx.save(); ctx.translate(x, y); ctx.scale(last ? 1 + .25 * Math.sin(clamp(a) * Math.PI) : 1, last ? 1 + .25 * Math.sin(clamp(a) * Math.PI) : 1);
      ctx.fillStyle = last ? env.accent : '#fff'; rr(ctx, -pw / 2, -34 * u, pw, 68 * u, 34 * u); ctx.fill(); ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, 0, 2 * u); ctx.restore();
    });
    ctx.restore();
  }
});
def('predict-keys', {
  name: 'Predict Keys', cat: 'Overlay', dur: 3.5, desc: 'A phone keyboard types your line key by key, with predictive words popping above.',
  params: { text: P('text', 'make my reels go viral', 'Typed text'), theme: P('select', 'light', 'Keyboard', { options: ['light', 'dark'] }) },
  top(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), dark = p.theme === 'dark', txt = String(p.text), n = Math.floor(clamp((k.t - .35) * 13, 0, txt.length)), cur = txt[n - 1] || '', e = E.out3(k.t / .35), out = clamp((k.d - k.t) / .3);
    const kh = 640 * u, y0 = H - kh * e + (1 - out) * kh; ctx.save();
    ctx.fillStyle = dark ? '#2b2b2f' : '#d1d3d9'; ctx.fillRect(0, y0, W, kh);
    const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'], kw = (W - 22 * u) / 10, khh = 100 * u;
    const words = txt.slice(0, n).split(' '), last = words[words.length - 1] || '', preds = [last, last + 's', (words.length > 1 ? 'more' : 'my')].map((w, i) => i === 0 ? `"${w}"` : w);
    ctx.fillStyle = dark ? '#3a3a3e' : '#c4c6cc'; ctx.fillRect(0, y0, W, 92 * u); ctx.font = font(36 * u, 'Inter', 500); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = dark ? '#fff' : '#111'; preds.forEach((w, i) => ctx.fillText(w, W * (i + .5) / 3, y0 + 46 * u));
    rows.forEach((row, r) => { const off = (W - row.length * kw) / 2; [...row].forEach((ch, i) => { const x = off + i * kw + 5 * u, y = y0 + 110 * u + r * (khh + 20 * u), pressed = ch === cur.toLowerCase() && (k.t * 13 % 1) < .55;
      ctx.fillStyle = pressed ? (dark ? '#77777c' : '#a7a9b0') : (dark ? '#6a6a6f' : '#fff'); shadowed(ctx, 0, 3 * u, .3, () => { rr(ctx, x, y, kw - 10 * u, khh, 12 * u); ctx.fill(); });
      ctx.fillStyle = dark ? '#fff' : '#111'; ctx.font = font(44 * u, 'Inter', 500); ctx.fillText(ch, x + (kw - 10 * u) / 2, y + khh / 2 + 2 * u);
      if (pressed) { ctx.fillStyle = dark ? '#77777c' : '#fff'; shadowed(ctx, 16 * u, 4 * u, .3, () => { rr(ctx, x - 12 * u, y - 140 * u, kw + 14 * u, 150 * u, 18 * u); ctx.fill(); }); ctx.fillStyle = dark ? '#fff' : '#111'; ctx.font = font(64 * u, 'Inter', 500); ctx.fillText(ch, x + (kw - 10 * u) / 2, y - 70 * u); } }); });
    const bw = Math.min(W * .86, 900 * u); ctx.font = font(48 * u, 'Inter', 600); const lines = L.wrapLines(ctx, txt.slice(0, n) + (Math.floor(env.time * 2.5) % 2 ? '|' : ' '), bw - 70 * u), bh = 40 * u + lines.length * 60 * u;
    shadowed(ctx, 30 * u, 10 * u, .3, () => { ctx.fillStyle = dark ? '#1c1c1e' : '#fff'; rr(ctx, (W - bw) / 2, y0 - bh - 40 * u, bw, bh, 30 * u); ctx.fill(); });
    ctx.fillStyle = dark ? '#fff' : '#111'; ctx.textAlign = 'left'; lines.forEach((l, i) => ctx.fillText(l, (W - bw) / 2 + 35 * u, y0 - bh - 40 * u + 50 * u + i * 60 * u)); ctx.restore();
  }
});
def('select-resize', {
  name: 'Select & Resize', cat: 'Overlay', dur: 2.5, desc: 'Figma-style selection box grabs part of the shot and a cursor drags it bigger.',
  params: { ...XY(.5, .62), size: P('range', .32, 'Box size', { min: .1, max: .7, step: .01 }), grow: P('range', 1.6, 'Grows to', { min: 1.1, max: 2.5, step: .05 }) },
  top(ctx, p, k, env) {
    const [W, H] = WH(), u = U(), snap = env.snapshot(), w0 = p.size * W, h0 = w0 * .78, cx = p.x * W, cy = p.y * H, g = lerp(1, p.grow, E.io3(clamp((k.t - .7) / .9))), w = w0 * g, h = h0 * g, out = clamp((k.d - k.t) / .25), blue = '#0d99ff';
    ctx.save(); ctx.globalAlpha = out;
    if (g > 1.001) { ctx.save(); ctx.beginPath(); ctx.rect(cx - w / 2, cy - h / 2, w, h); ctx.clip(); ctx.drawImage(snap, cx - w0 / 2, cy - h0 / 2, w0, h0, cx - w / 2, cy - h / 2, w, h); ctx.restore(); }
    const ap = clamp(k.t / .25); ctx.strokeStyle = blue; ctx.lineWidth = 4 * u; ctx.globalAlpha = out * ap; ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
    for (const [hx, hy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) { ctx.fillStyle = '#fff'; ctx.fillRect(cx + hx * w / 2 - 9 * u, cy + hy * h / 2 - 9 * u, 18 * u, 18 * u); ctx.strokeRect(cx + hx * w / 2 - 9 * u, cy + hy * h / 2 - 9 * u, 18 * u, 18 * u); }
    const lab = `${Math.round(w / u * .4)} × ${Math.round(h / u * .4)}`; ctx.font = font(30 * u, 'Inter', 700); const lw = ctx.measureText(lab).width + 28 * u; ctx.fillStyle = blue; rr(ctx, cx - lw / 2, cy + h / 2 + 22 * u, lw, 48 * u, 8 * u); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lab, cx, cy + h / 2 + 47 * u);
    const m = E.io3(clamp(k.t / .7)), hx = cx + w / 2, hy = cy + h / 2, px = lerp(W * .95, hx, m), py = lerp(H * .98, hy, m);
    shadowed(ctx, 10 * u, 4 * u, .4, () => cursorPath(ctx, px + 4 * u, py + 4 * u, 2.3 * u)); ctx.restore();
  }
});

/* ---------- upgrade older effects to the new look ---------- */
const oldImpact = R.FX['impact-frame']; R.FX['impact-frame'] = Object.assign({}, R.FX['ink-impact'], { id: 'impact-frame', name: 'Impact Frame', dur: .5, desc: oldImpact.desc });

/* ---------- signature styles ---------- */
const fxi = R.fxi;
R.PRESETS['signature'] = { name: 'Signature Reel', desc: 'The “Claude Code effects” reel look: code body hook, post wall, banknote, ink impact, blow-away ending — one per beat.', build(words, dur) {
  const ss = R.sentences(words), fx = [fxi('pop-captions', 0, dur, { style: 'boxed', words: 3, y: .74 }), fxi('color-grade', 0, dur, { look: 'punch', mix: .5 })];
  const plan = ['code-body', 'post-wall', 'orbit-ring', 'engraved-note', 'ink-impact', 'glass-widgets', 'dolly-zoom', 'carousel-spin', 'layer-explode'], beats = [];
  const starts = words.map(w => w.s); for (let t = .15; t < dur - (dur > 4 ? 2.6 : .8); ) { const near = starts.filter(x => x >= t && x < t + 1.2)[0]; const b = near ?? t; beats.push(b); t = b + 2.8; }
  beats.forEach((b, i) => { const type = plan[i % plan.length], len = Math.min(R.FX[type].dur || 2.5, dur - b - .3); if (len > .5) fx.push(fxi(type, b, b + len, {})); });
  if (dur > 4) fx.push(fxi('blow-away', Math.max(0, dur - 2.4), dur, {}));
  return fx; } };
})(typeof window !== 'undefined' ? window : self);
