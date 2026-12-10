/* Reel Studio — brand kit → style board → storyboard → render, for Reelsmith's Auto Edit.
   Three looks (Hi-fi, Lo-fi, Showcase), style variants (Clean, Paper, Depth, Receipt, or described),
   graphics in your fonts and colours, sound effects synthesised on the device, J-cuts and a lip-sync check.
   All of it is Reelsmith's own code and runs in the browser. */
(function (G) {
'use strict';
const R = G.Reelsmith, K = G.ReelKit; if (!R || !K) return;
const { P, def, E, clamp, lerp, rr, wrapLines, fitFont, hexA, paperTex } = R.lib;
const font = (size, fam, wt = 800, sty = '') => `${sty} ${wt} ${Math.round(size)}px "${fam}"`.trim();
const famOf = k => (K.FONTS[k] || K.FONTS.Inter).fam, wtOf = k => (K.FONTS[k] || K.FONTS.Inter).wt, styOf = k => (K.FONTS[k] || {}).sty || '';

/* ---------- brand presets ---------- */
const BRANDS = {
  bold:    { head: 'Anton', body: 'Inter', bg: '#0E0E10', fg: '#FFFFFF', acc: '#FFD60A', acc2: '#5BD6F5' },
  premium: { head: 'Serif', body: 'Inter', bg: '#111013', fg: '#F4EFE6', acc: '#C9A86A', acc2: '#8C7B5E' },
  playful: { head: 'Poppins', body: 'Poppins', bg: '#FFF4E8', fg: '#1E1B2E', acc: '#FF3D7F', acc2: '#7C5CFF' },
  calm:    { head: 'Montserrat', body: 'Inter', bg: '#F3F5F2', fg: '#1C2A24', acc: '#3FA36B', acc2: '#8FB8A6' },
  tech:    { head: 'Mono', body: 'Inter', bg: '#0A0F1A', fg: '#E6F0FF', acc: '#38BDF8', acc2: '#A78BFA' },
};
const MODES = [['lofi', 'Lo-fi', 'Selfie style: word-by-word captions and screenshot cards over you'], ['hifi', 'Hi-fi', 'Produced look: full-screen data cards for numbers and key lines'], ['showcase', 'Showcase', 'A different motion graphic and transition on every line']];
const VARIANTS = [['clean', 'Clean'], ['paper', 'Paper'], ['depth', 'Depth'], ['receipt', 'Receipt'], ['custom', 'Describe your own']];
const SFX = [['none', 'No sound'], ['whoosh', 'Whoosh'], ['pop', 'Pop'], ['click', 'Click'], ['ding', 'Ding'], ['riser', 'Riser'], ['boom', 'Boom'], ['tick', 'Ticks']];
const GRAPHICS = [['none', 'No graphic'], ['stat', 'Number card'], ['list', 'List card'], ['title', 'Title card'], ['quote', 'Quote card'], ['behind', 'Text behind you'], ['mg', 'Motion graphic']];
const MG = ['Stack', 'Reveal', 'Marker', 'Typewriter', 'Punch', 'Ticker', 'Outline fill', 'Split'];
const TRANS = ['whip-pan', 'zoom-through', 'swipe', 'flash', 'spin-cut', 'stripes', 'light-leak', 'glitch', 'card-flip', 'door-split', 'pixelate', 'shutter'];

const BRANDP = () => ({ head: P('text', 'Anton', 'Heading font'), body: P('text', 'Inter', 'Body font'), bg: P('color', '#0E0E10', 'Card colour'), fg: P('color', '#FFFFFF', 'Text colour'), acc: P('color', '#FFD60A', 'Accent'), acc2: P('color', '#5BD6F5', 'Second accent'), v: P('text', 'clean', 'Variant') });
const NUM = /([-+]?\$?€?£?₹?\d[\d,]*(?:\.\d+)?)(\s?(?:%|x|k|m|b|K|M|B|\+)?)/;
function countUp(str, u) { const m = String(str).match(NUM); if (!m) return str; const raw = m[1].replace(/[$€£₹,]/g, ''), n = parseFloat(raw); if (!isFinite(n)) return str; const pre = m[1].match(/^[-+]?[$€£₹]?/)[0].replace(/[-+]/, ''), dec = (raw.split('.')[1] || '').length, v = n * E.out3(u); const s = v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); return String(str).replace(m[0], pre + s + (m[2] || '')); }
const inOut = (k, a = .35, b = .25) => ({ i: E.out3(k.t / a), o: 1 - E.in3((k.t - (k.d - b)) / b) });

/* ---------- drawing helpers ---------- */
function bgFor(ctx, p, W, H, x, y, w, h, r) {
  if (p.v === 'paper') { ctx.save(); rr(ctx, x, y, w, h, r * .3); ctx.clip(); ctx.drawImage(paperTex(Math.max(64, Math.round(w)), Math.max(64, Math.round(h)), '#F3EEE3', 5), x, y, w, h); ctx.restore(); return; }
  if (p.v === 'receipt') { ctx.save(); ctx.fillStyle = '#FBFAF6'; ctx.beginPath(); const z = Math.max(10, w / 40); ctx.moveTo(x, y + z); for (let i = 0; i <= w / z; i++) ctx.lineTo(x + i * z, y + (i % 2 ? 0 : z)); ctx.lineTo(x + w, y + h - z); for (let i = Math.ceil(w / z); i >= 0; i--) ctx.lineTo(x + i * z, y + h - (i % 2 ? 0 : z)); ctx.closePath(); ctx.fill(); ctx.restore(); return; }
  if (p.v === 'depth') { ctx.save(); rr(ctx, x, y, w, h, r); ctx.fillStyle = hexA(p.bg, .55); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = Math.max(2, W / 400); ctx.stroke(); ctx.restore(); return; }
  ctx.save(); rr(ctx, x, y, w, h, r); const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, p.bg); g.addColorStop(1, hexA(p.bg, .92)); ctx.fillStyle = g; ctx.fill(); ctx.restore();
}
const inkOf = p => p.v === 'paper' || p.v === 'receipt' ? '#1D1B18' : p.fg;
const headFam = p => p.v === 'receipt' ? 'Space Mono' : p.v === 'paper' ? 'Instrument Serif' : famOf(p.head);
const headWt = p => p.v === 'receipt' ? 700 : p.v === 'paper' ? 400 : wtOf(p.head);
const headSty = p => p.v === 'paper' ? 'italic' : styOf(p.head);
function shadow(ctx, W, a = .35) { ctx.shadowColor = `rgba(0,0,0,${a})`; ctx.shadowBlur = W / 30; ctx.shadowOffsetY = W / 90; }
function noShadow(ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }

/* ---------- graphics ---------- */
def('rs-card', {
  name: 'Studio card', cat: 'Graphic', dur: 2.4, desc: 'Number, list, title or quote card in your brand — full-screen or floating.',
  params: Object.assign({ kind: P('select', 'stat', 'Kind', { options: ['stat', 'list', 'title', 'quote'] }), text: P('text', 'Label', 'Text'), big: P('text', '', 'Big number'), items: P('text', '', 'List items (separate with |)'), full: P('bool', true, 'Full screen') }, BRANDP()),
  top(ctx, p, k, env) {
    const W = env.W, H = env.H, U = Math.min(W, H) / 1080, { i, o } = inOut(k), a = Math.min(i, o); if (a <= 0) return; const ink = inkOf(p);
    ctx.save(); ctx.globalAlpha = a;
    let x, y, w, h, r = 46 * U;
    if (p.full) { x = 0; y = 0; w = W; h = H; r = 0;
      if (p.v === 'depth') { const s = env.snapshot(); ctx.save(); ctx.filter = 'blur(28px) brightness(.55)'; ctx.drawImage(s, 0, 0); ctx.restore(); x = W * .07; y = H * .22; w = W * .86; h = H * .56; r = 54 * U; }
      else if (p.v === 'receipt') { ctx.fillStyle = '#1A1A1D'; ctx.fillRect(0, 0, W, H); x = W * .1; w = W * .8; h = receiptH(ctx, p, w, U); y = (H - h) / 2 + (1 - i) * H * .3; }
      else { ctx.translate(0, (1 - i) * H * .06); }
    } else { w = W * .8; x = (W - w) / 2; h = p.v === 'receipt' ? receiptH(ctx, p, w, U) : p.kind === 'list' ? H * .3 : H * .2; y = Math.min(H * .42, H * .66 - h) + (1 - i) * H * .05; ctx.translate(W / 2, y + h / 2); ctx.rotate((p.v === 'paper' ? -2.2 : -1.2) * Math.PI / 180 * (1 - .3 * i)); ctx.translate(-W / 2, -(y + h / 2)); shadow(ctx, W); }
    bgFor(ctx, p, W, H, x, y, w, h, r); noShadow(ctx);
    if (p.v === 'paper' && !p.full) { ctx.fillStyle = 'rgba(255,240,180,.75)'; ctx.save(); ctx.translate(x + w / 2, y + 4 * U); ctx.rotate(-.04); ctx.fillRect(-70 * U, -18 * U, 140 * U, 36 * U); ctx.restore(); }
    const pad = (p.full && p.v !== 'depth' && p.v !== 'receipt' ? 90 : 56) * U, cx = x + w / 2, iw = w - pad * 2, hf = headFam(p), hw = headWt(p), hs = headSty(p), bf = p.v === 'receipt' ? 'Space Mono' : famOf(p.body);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    if (p.v === 'receipt') return drawReceipt(ctx, p, k, x, y, w, h, U), ctx.restore();
    if (p.kind === 'stat') {
      const big = countUp(p.big || p.text, clamp((k.t - .1) / .7)), maxS = (p.full ? 300 : 170) * U; ctx.font = font(maxS, hf, hw, hs); let s = maxS; while (s > 40 && ctx.measureText(big).width > iw) { s -= 6; ctx.font = font(s, hf, hw, hs); }
      const yB = y + h * (p.full ? .5 : .52); ctx.fillStyle = p.acc; ctx.fillText(big, cx, yB);
      const lab = String(p.text || ''); if (lab && lab !== p.big) { ctx.font = font((p.full ? 58 : 40) * U, bf, 700); const ls = wrapLines(ctx, lab, iw).slice(0, 3); ls.forEach((l, j) => { ctx.globalAlpha = a * E.out3((k.t - .3 - j * .08) / .35); ctx.fillStyle = ink; ctx.fillText(l, cx, yB + (p.full ? 90 : 62) * U + j * (p.full ? 70 : 48) * U); }); }
      ctx.globalAlpha = a; ctx.fillStyle = p.acc2; const uw = iw * .3 * E.out3((k.t - .2) / .5); ctx.fillRect(cx - uw / 2, yB + 24 * U, uw, 8 * U);
    } else if (p.kind === 'list') {
      const items = String(p.items || p.text).split('|').map(s => s.trim()).filter(Boolean).slice(0, 5), lh = (p.full ? 120 : 72) * U, fs = (p.full ? 64 : 44) * U; let yy = y + (h - items.length * lh) / 2 + fs;
      ctx.textAlign = 'left'; items.forEach((it, j) => { const e = E.out3((k.t - .15 - j * .22) / .35); if (e <= 0) return; ctx.globalAlpha = a * e; const xx = x + pad + (1 - e) * 40 * U;
        ctx.fillStyle = p.acc; ctx.beginPath(); ctx.arc(xx + fs * .35, yy - fs * .33, fs * .32, 0, 7); ctx.fill(); ctx.fillStyle = p.bg; ctx.font = font(fs * .42, bf, 800); ctx.textAlign = 'center'; ctx.fillText(String(j + 1), xx + fs * .35, yy - fs * .18); ctx.textAlign = 'left';
        ctx.fillStyle = ink; ctx.font = font(fs, bf, 700); let t = it; while (t.length > 3 && ctx.measureText(t).width > iw - fs) t = t.slice(0, -2); ctx.fillText(t === it ? t : t + '…', xx + fs * .95, yy); yy += lh; });
    } else {
      const quote = p.kind === 'quote', text = String(p.text || ''), maxS = (p.full ? (quote ? 96 : 150) : 78) * U; ctx.font = font(maxS, hf, hw, hs); let s = maxS, ls = wrapLines(ctx, quote ? text : text.toUpperCase(), iw);
      while (s > 34 && (ls.length > 5 || ls.some(l => ctx.measureText(l).width > iw))) { s -= 6; ctx.font = font(s, hf, hw, hs); ls = wrapLines(ctx, quote ? text : text.toUpperCase(), iw); }
      const lh = s * 1.08, y0 = y + h / 2 - (ls.length - 1) * lh / 2 + s * .35, key = longest(text);
      if (quote) { ctx.fillStyle = p.acc; ctx.font = font(s * 2.4, 'Instrument Serif', 400); ctx.fillText('“', cx, y0 - s * .9); ctx.font = font(s, hf, hw, hs); }
      ls.forEach((l, j) => { const e = E.out3((k.t - j * .09) / .4); ctx.globalAlpha = a * e; const yy = y0 + j * lh + (1 - e) * 30 * U;
        if (!quote && key && l.includes(key.toUpperCase())) { const lw = ctx.measureText(l).width, pre = ctx.measureText(l.slice(0, l.indexOf(key.toUpperCase()))).width, kw = ctx.measureText(key.toUpperCase()).width; ctx.fillStyle = hexA(p.acc, .9); ctx.fillRect(cx - lw / 2 + pre - 8 * U, yy - s * .82, (kw + 16 * U) * E.out3((k.t - .35) / .4), s * .98); }
        ctx.fillStyle = ink; ctx.fillText(l, cx, yy); });
    }
    ctx.restore();
  },
});
function longest(t) { return String(t).split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}'%$]/gu, '')).sort((a, b) => b.length - a.length)[0] || ''; }
function receiptRows(ctx, p, w, U) { const fs = 44 * U, pad = 54 * U; if (p.kind === 'list') return String(p.items || p.text).split('|').map(s => s.trim()).filter(Boolean).slice(0, 6).map((s, i) => [s, String(i + 1).padStart(2, '0')]); if (p.kind === 'stat') return [[p.text || 'RESULT', '']]; ctx.font = font(fs, 'Space Mono', 400); return wrapLines(ctx, String(p.text).toUpperCase(), w - pad * 2).slice(0, 6).map(l => [l, '']); }
function receiptH(ctx, p, w, U) { const fs = 44 * U, n = receiptRows(ctx, p, w, U).length; return 54 * U * 2 + fs * 3.2 + n * fs * 1.45 + (p.kind === 'stat' ? fs * 2.6 : 0) + fs * 3; }
function drawReceipt(ctx, p, k, x, y, w, h, U) {
  const ink = '#1D1B18', pad = 54 * U, fs = 44 * U; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = font(fs * 1.15, 'Space Mono', 700); let yy = y + pad + fs;
  ctx.fillText(String(p.brand || 'RECEIPT').toUpperCase().slice(0, 22), x + w / 2, yy); yy += fs * .85; ctx.font = font(fs * .55, 'Space Mono', 400); ctx.fillText(new Date().toISOString().slice(0, 10) + ' · #' + String(Math.abs(hash(p.text)) % 9000 + 1000), x + w / 2, yy);
  const dash = () => { yy += fs * .7; ctx.save(); ctx.setLineDash([10 * U, 8 * U]); ctx.strokeStyle = ink; ctx.lineWidth = 2 * U; ctx.beginPath(); ctx.moveTo(x + pad, yy); ctx.lineTo(x + w - pad, yy); ctx.stroke(); ctx.restore(); yy += fs * .2; };
  dash(); const rows = receiptRows(ctx, p, w, U);
  ctx.font = font(fs, 'Space Mono', 400); rows.forEach((r, i) => { const e = clamp((k.t - .2 - i * .18) / .25); yy += fs * 1.45; if (e <= 0) return; ctx.globalAlpha = e; ctx.textAlign = 'left'; const lim = (w - pad * 2) * (r[1] ? .8 : 1); let l = String(r[0]).toUpperCase(); while (l.length > 3 && ctx.measureText(l).width > lim) l = l.slice(0, -2); ctx.fillText(l, x + pad, yy); if (r[1]) { ctx.textAlign = 'right'; ctx.fillText(r[1], x + w - pad, yy); } });
  ctx.globalAlpha = 1; dash(); if (p.kind === 'stat') { yy += fs * 1.9; ctx.font = font(fs * 1.6, 'Space Mono', 700); ctx.textAlign = 'left'; ctx.fillText('TOTAL', x + pad, yy); ctx.textAlign = 'right'; ctx.fillStyle = /^#F{6}$/i.test(p.acc) ? ink : p.acc; ctx.fillText(countUp(p.big || '', clamp((k.t - .2) / .8)), x + w - pad, yy); }
  ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = font(fs * .55, 'Space Mono', 400); ctx.fillText('THANK YOU FOR WATCHING', x + w / 2, y + h - pad); ctx.globalAlpha = 1;
}
function wrapRows(ctx, text, w, fs) { ctx.font = font(fs, 'Space Mono', 400); return wrapLines(ctx, String(text).toUpperCase(), w).slice(0, 6).map(l => [l, '']); }
function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }


/* where can giant "behind you" words go? score layouts against a 36x64 grid of the person cut-out:
   aim for ~20% of the letters tucked behind the head/body (the depth look), never more than ~40% hidden */
const BF = { cv: null };
function behindGrid(env) {
  const m = env.mask; if (!m || !m.width) return null; const W = env.W, H = env.H, pl = env.place || {}, fw = m.width, fh = m.height;
  const sc = (pl.fit || 'fill') === 'fill' ? Math.max(W / fw, H / fh) : Math.min(W / fw, H / fh), z = pl.zoom || 1, rw = fw * sc, rh = fh * sc;
  const x = W / 2 + ((W - rw) / 2 - W / 2) * z + (pl.x || 0) * W, y = H / 2 + ((H - rh) / 2 - H / 2) * z + (pl.y || 0) * H;
  if (!BF.cv) BF.cv = Object.assign(document.createElement('canvas'), { width: 36, height: 64 }); const c = BF.cv.getContext('2d', { willReadFrequently: true });
  c.clearRect(0, 0, 36, 64); c.drawImage(m, x * 36 / W, y * 64 / H, rw * z * 36 / W, rh * z * 64 / H);
  const d = c.getImageData(0, 0, 36, 64).data, g = new Uint8Array(36 * 64); let any = 0; for (let i = 0; i < g.length; i++) { g[i] = d[i * 4 + 3] > 110 ? 1 : 0; any += g[i]; }
  return any > 20 ? g : null;
}
function behindFit(ctx, env, words, s0, hf, hw, hs, p) {
  const key = 'bf' + p.text + '|' + Math.round(env.time * 2); if (env.cache && env.cache[key] !== undefined) return env.cache[key];
  const g = behindGrid(env); let best = null;
  if (g) {
    const W = env.W, H = env.H, U = Math.min(W, H) / 1080;
    const cov = (x0, y0, x1, y1) => { const a = Math.max(0, Math.floor(x0 / W * 36)), b = Math.min(35, Math.floor(x1 / W * 36)), c = Math.max(0, Math.floor(y0 / H * 64)), d = Math.min(63, Math.floor(y1 / H * 64)); let n = 0, h = 0; for (let yy = c; yy <= d; yy++) for (let xx = a; xx <= b; xx++) { n++; h += g[yy * 36 + xx]; } return n ? h / n : 1; };
    for (let s = s0; s >= 120 * U; s *= .88) for (const wid of [.92, .6, .46]) {
      ctx.font = font(s, hf, hw, hs); const ls = wrapLines(ctx, words.join(' '), W * wid); if (ls.length > 3 || ls.some(l => ctx.measureText(l).width > W * .96)) continue;
      const bw = Math.max(...ls.map(l => ctx.measureText(l).width)), bh = ls.length * s * .92;
      for (const x of [W / 2, W * .28, W * .72]) { if (x - bw / 2 < W * .02 || x + bw / 2 > W * .98) continue;
        for (let y = H * .035 + s * .37; y + bh - s * .55 < H * .62; y += H * .03) {   // glyphs span y-.37s … y+(n-1)*.92s+.35s
          const c = cov(x - bw / 2, y - s * .37, x + bw / 2, y + bh - s * .57), sc = (s / s0) * (1 - Math.abs(c - .2) * 1.6) - (c > .42 ? 9 : 0) - Math.abs(y - H * .14) / H * .3;
          if (!best || sc > best.sc) best = { sc, s, ls, y, x, c };
        } }
    }
    if (best && best.sc < -1) best = null;
  }
  if (env.cache) env.cache[key] = best; return best;
}

def('rs-behind', {
  name: 'Studio text behind you', cat: 'Graphic', dur: 2.4, mask: true, desc: 'Big headline in your font that sits behind you.',
  params: Object.assign({ text: P('text', 'BIG IDEA', 'Text'), y: P('range', .3, 'Height', { min: .1, max: .7, step: .01 }) }, BRANDP()),
  behind(ctx, p, k, env) {
    const W = env.W, H = env.H, U = Math.min(W, H) / 1080, { o } = inOut(k, .45, .3), hf = headFam(p), hw = headWt(p), hs = headSty(p);
    let words = String(p.text).toUpperCase().replace(/[^\p{L}\p{N}'%$ ]/gu, '').split(/\s+/).filter(Boolean); if (words.length > 4) words = words.slice(0, 3);  // giant words read best as a short phrase, in order
    let s = 420 * U, ls; for (;;) { ctx.font = font(s, hf, hw, hs); ls = wrapLines(ctx, words.join(' '), W * .92); if ((ls.length <= 2 && ls.every(l => ctx.measureText(l).width <= W * .94)) || s < 70 * U) break; s -= 10 * U; }
    let yTop = H * p.y, cx = W / 2; const fit = behindFit(ctx, env, words, s, hf, hw, hs, p);  // read where the person is, so the words stay readable
    if (fit) { s = fit.s; ls = fit.ls; yTop = fit.y; cx = fit.x; ctx.font = font(s, hf, hw, hs); }
    ctx.textAlign = 'center';
    ls.forEach((l, j) => { const e = E.out3((k.t - j * .1) / .5), y = yTop + j * s * .92 + s * .35 + (1 - e) * s * .5; ctx.save(); ctx.globalAlpha = Math.min(e, o); if (p.v === 'depth') { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = W / 25; ctx.shadowOffsetY = W / 60; }
      ctx.fillStyle = j % 2 ? p.acc : (p.v === 'paper' ? '#1D1B18' : p.fg); ctx.fillText(l, cx, y); ctx.restore(); });
  },
});

def('rs-mg', {
  name: 'Studio motion graphic', cat: 'Graphic', dur: 2.4, desc: 'Eight hand-built kinetic type moves for Showcase edits.',
  params: Object.assign({ text: P('text', 'Your line', 'Text'), style: P('number', 0, 'Style', { min: 0, max: 7 }), y: P('range', .3, 'Height', { min: .1, max: .8, step: .01 }) }, BRANDP()),
  top(ctx, p, k, env) {
    const W = env.W, H = env.H, U = Math.min(W, H) / 1080, { i, o } = inOut(k, .35, .25), a = o; if (a <= 0) return; const hf = headFam(p), hw = headWt(p), hs = headSty(p), ink = p.v === 'paper' ? '#1D1B18' : p.fg;
    const words = String(p.text).toUpperCase().split(/\s+/).filter(Boolean).slice(0, 12), cy = H * p.y, iw = W * .86, st = ((+p.style % 8) + 8) % 8;
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    const lay = (sz) => { ctx.font = font(sz, hf, hw, hs); return wrapLines(ctx, words.join(' '), iw); };
    let sz = 112 * U, ls = lay(sz); while (sz > 40 * U && ls.length > 3) { sz -= 6 * U; ls = lay(sz); }
    const lh = sz * 1.06, y0 = cy - (ls.length - 1) * lh / 2 + sz * .35, plate = () => { if (p.v === 'paper') { const w2 = Math.max(...ls.map(l => ctx.measureText(l).width)) + 80 * U, h2 = ls.length * lh + 50 * U; ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(-.025); ctx.drawImage(paperTex(Math.round(w2), Math.round(h2), '#F3EEE3', 7), -w2 / 2, -h2 / 2, w2, h2); ctx.restore(); } else { ctx.save(); shadow(ctx, W, .5); ctx.restore(); } };
    const strokeFill = (l, x, y) => { ctx.lineWidth = sz * .12; ctx.strokeStyle = p.v === 'paper' ? 'transparent' : 'rgba(0,0,0,.55)'; ctx.strokeText(l, x, y); ctx.fillText(l, x, y); };
    if (st === 0) { plate(); ls.forEach((l, j) => { const e = E.out3((k.t - j * .12) / .4), dir = j % 2 ? 1 : -1; ctx.save(); ctx.translate(dir * (1 - e) * W * .6, 0); if (j === 0) { const w2 = ctx.measureText(l).width + 30 * U; ctx.fillStyle = p.acc; ctx.fillRect(W / 2 - w2 / 2, y0 - sz * .86, w2, sz * 1.02); ctx.fillStyle = p.bg; ctx.fillText(l, W / 2, y0); } else { ctx.fillStyle = ink; strokeFill(l, W / 2, y0 + j * lh); } ctx.restore(); }); }
    else if (st === 1) { plate(); const e = E.io3(k.t / .55); ls.forEach((l, j) => { const lw = ctx.measureText(l).width, yy = y0 + j * lh; ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - lw / 2 - 10, yy - sz, (lw + 20) * clamp(e * 1.6 - j * .3), sz * 1.2); ctx.clip(); ctx.fillStyle = ink; strokeFill(l, W / 2, yy); ctx.restore(); const bx = W / 2 - lw / 2 + (lw + 20) * clamp(e * 1.6 - j * .3); if (e < 1) { ctx.fillStyle = p.acc; ctx.fillRect(bx - 6 * U, yy - sz * .9, 12 * U, sz * 1.1); } }); }
    else if (st === 2) { plate(); ls.forEach((l, j) => { const lw = ctx.measureText(l).width, yy = y0 + j * lh, e = E.out3((k.t - .2 - j * .2) / .45); ctx.fillStyle = hexA(p.acc, .85); ctx.save(); ctx.translate(W / 2 - lw / 2, yy - sz * .32); ctx.rotate(-.012); ctx.fillRect(-8 * U, -sz * .3, (lw + 16 * U) * e, sz * .5); ctx.restore(); ctx.globalAlpha = a * E.out3((k.t - j * .1) / .3); ctx.fillStyle = ink; ctx.fillText(l, W / 2, yy); ctx.globalAlpha = a; }); }
    else if (st === 3) { const full = ls.join('\n'), n = Math.floor(clamp(k.t / Math.max(.4, k.d * .55)) * full.length), shown = full.slice(0, n).split('\n'), bw = Math.max(...ls.map(l => ctx.measureText(l).width)) + 70 * U, bh = ls.length * lh + 60 * U; ctx.save(); shadow(ctx, W, .4); ctx.fillStyle = p.v === 'paper' ? '#F7F2E7' : p.bg; rr(ctx, W / 2 - bw / 2, cy - bh / 2, bw, bh, 22 * U); ctx.fill(); ctx.restore(); ctx.textAlign = 'left'; shown.forEach((l, j) => { ctx.fillStyle = ink; ctx.fillText(l, W / 2 - bw / 2 + 35 * U, y0 + j * lh); }); if ((k.t * 2.4 | 0) % 2 === 0) { const lt = shown[shown.length - 1] || ''; ctx.fillStyle = p.acc; ctx.fillRect(W / 2 - bw / 2 + 35 * U + ctx.measureText(lt).width + 6 * U, y0 + (shown.length - 1) * lh - sz * .8, 10 * U, sz * .9); } }
    else if (st === 4) { const per = Math.max(.18, (k.d - .3) / words.length), wi = Math.min(words.length - 1, Math.floor(k.t / per)), w = words[wi], e = E.out3((k.t - wi * per) / .18); ctx.font = font(260 * U, hf, hw, hs); let s = 260 * U; while (s > 60 && ctx.measureText(w).width > iw) { s -= 8; ctx.font = font(s, hf, hw, hs); } ctx.save(); ctx.translate(W / 2, cy); ctx.scale(lerp(1.6, 1, e), lerp(1.6, 1, e)); ctx.fillStyle = wi % 2 ? p.acc : ink; ctx.lineWidth = s * .1; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.strokeText(w, 0, s * .35); ctx.fillText(w, 0, s * .35); ctx.restore(); }
    else if (st === 5) { const band = sz * 1.6; ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(-.07); ctx.fillStyle = p.acc; ctx.fillRect(-W, -band / 2, W * 2, band); ctx.fillStyle = p.bg; ctx.font = font(sz, hf, hw, hs); const t1 = words.join(' • ') + ' • ', tw = ctx.measureText(t1).width, off = -(k.t * W * .35) % tw; ctx.textAlign = 'left'; for (let xx = -W + off; xx < W; xx += tw) ctx.fillText(t1, xx, sz * .35); ctx.restore(); }
    else if (st === 6) { plate(); ls.forEach((l, j) => { const lw = ctx.measureText(l).width, yy = y0 + j * lh, e = E.io3((k.t - .15 - j * .15) / .7); ctx.lineWidth = 3 * U; ctx.strokeStyle = ink; ctx.strokeText(l, W / 2, yy); ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - lw / 2, yy - sz, lw * e, sz * 1.2); ctx.clip(); ctx.fillStyle = p.acc; ctx.fillText(l, W / 2, yy); ctx.restore(); }); }
    else { const e = E.out3(k.t / .5), gap = (1 - e) * H * .12; ls.forEach((l, j) => { const yy = y0 + j * lh; [[-1, 0], [1, 1]].forEach(([s, half]) => { ctx.save(); ctx.beginPath(); ctx.rect(0, half ? yy - sz * .35 : yy - sz, W, sz * .65); ctx.clip(); ctx.translate(0, s * gap); ctx.fillStyle = half ? p.acc : ink; ctx.fillText(l, W / 2, yy); ctx.restore(); }); }); }
    ctx.restore();
  },
});

def('rs-words', {
  name: 'Studio captions', cat: 'Text', dur: 0, desc: 'Word-by-word captions in your brand font; the spoken word gets your accent.',
  params: Object.assign({ y: P('range', .74, 'Height', { min: .1, max: .92, step: .01 }), size: P('range', 1, 'Size', { min: .5, max: 1.8, step: .05 }), n: P('number', 3, 'Words per line', { min: 1, max: 5 }), upper: P('bool', true, 'Uppercase') }, BRANDP()),
  top(ctx, p, k, env) {
    const ws = env.words; if (!ws || !ws.length) return; const W = env.W, H = env.H, U = Math.min(W, H) / 1080, t = env.time, n = Math.max(1, +p.n || 3), key = 'rsw' + n;
    if (!env.cache[key]) { const gs = []; let cur = null; ws.forEach((w, i) => { if (!cur || cur.words.length >= n || w.s - cur.e > .5 || /[.!?,]$/.test(cur.words[cur.words.length - 1].w)) { cur = { words: [], s: w.s, e: w.e }; gs.push(cur); } cur.words.push(w); cur.e = w.e; }); gs.forEach((g, i) => g.end = gs[i + 1] ? Math.min(gs[i + 1].s, g.e + .6) : g.e + .6); env.cache[key] = gs; }
    const g = env.cache[key].find(g => t >= g.s - .03 && t < g.end); if (!g) return;
    const hf = headFam(p), hw = headWt(p), hs = headSty(p); let size = 92 * U * (+p.size || 1); const toks = g.words.map(w => p.upper ? String(w.w).toUpperCase() : String(w.w));
    ctx.font = font(size, hf, hw, hs); let gap = size * .3, tw = () => toks.reduce((a, w) => a + ctx.measureText(w).width, 0) + gap * (toks.length - 1); while (tw() > W * .88 && size > 30) { size -= 4; ctx.font = font(size, hf, hw, hs); gap = size * .3; }
    let x = W / 2 - tw() / 2; const y = H * p.y; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    toks.forEach((w, i) => { const wd = g.words[i], on = t >= wd.s && t < wd.e + .05, past = t >= wd.s, ww = ctx.measureText(w).width, pop = on ? 1 + .08 * (1 - clamp((t - wd.s) / .15)) : 1;
      ctx.save(); ctx.translate(x + ww / 2, y - size * .35); ctx.scale(pop, pop); ctx.translate(-(x + ww / 2), -(y - size * .35));
      if (on) { ctx.fillStyle = p.acc; rr(ctx, x - size * .14, y - size * .9, ww + size * .28, size * 1.12, size * .2); ctx.fill(); }
      ctx.lineWidth = size * .14; ctx.strokeStyle = on ? 'transparent' : 'rgba(0,0,0,.65)'; if (!on) ctx.strokeText(w, x, y); ctx.fillStyle = on ? p.bg : past ? p.fg : hexA(p.fg, .75); ctx.fillText(w, x, y); ctx.restore(); x += ww + gap; });
  },
});

/* ---------- brand helpers ---------- */
function parseGuide(text) {
  const out = {}; const hexes = [...String(text).matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map(m => '#' + (m[1].length === 3 ? m[1].split('').map(c => c + c).join('') : m[1]).toUpperCase());
  const lum = h => { const n = parseInt(h.slice(1), 16); return (.2126 * (n >> 16 & 255) + .7152 * (n >> 8 & 255) + .0722 * (n & 255)) / 255; }, sat = h => { const n = parseInt(h.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return (Math.max(r, g, b) - Math.min(r, g, b)) / 255; };
  const norm = h => h && '#' + (h.length === 4 ? h.slice(1).split('').map(c => c + c).join('') : h.slice(1)).toUpperCase();
  const labelled = (re) => { const m = String(text).match(new RegExp(re.source + '[^#\\n]{0,40}(#[0-9a-f]{6}\\b|#[0-9a-f]{3}\\b)', 'i')); return m ? norm(m[m.length - 1]) : null; };
  out.bg = labelled(/(background|bg|surface|base)/); out.fg = labelled(/(text|foreground|ink|body colou?r)/); out.acc = labelled(/(accent|primary|brand|highlight)/); out.acc2 = labelled(/(secondary|accent 2|second)/);
  const uniq = [...new Set(hexes)]; if (uniq.length) { const bySat = [...uniq].sort((a, b) => sat(b) - sat(a)); out.acc = out.acc || bySat[0]; out.acc2 = out.acc2 || bySat.find(h => h !== out.acc); const dark = [...uniq].sort((a, b) => lum(a) - lum(b)); out.bg = out.bg || dark[0]; out.fg = out.fg || (lum(out.bg) < .5 ? (dark.reverse().find(h => lum(h) > .8) || '#FFFFFF') : '#111111'); }
  const fonts = Object.entries(K.FONTS).filter(([k, f]) => f.files || f.sty).map(([k, f]) => [k, f.fam.toLowerCase()]); const low = String(text).toLowerCase();
  const found = fonts.filter(([k, fam]) => low.includes(fam)).sort((a, b) => low.indexOf(a[1]) - low.indexOf(b[1])).filter((x, i, arr) => arr.findIndex(y => y[1] === x[1]) === i).map(([k]) => k);
  const near = (word) => { const i = low.search(word); if (i < 0) return null; let best = null, bd = 1e9; for (const [k, fam] of fonts) { let j = low.indexOf(fam); while (j >= 0) { const d = Math.abs(j - i); if (d < bd && d < 80) { bd = d; best = k; } j = low.indexOf(fam, j + 1); } } return best; };
  const hn = near(/head|title|display/), bn = near(/body|text font|paragraph/); if (hn) { found.splice(found.indexOf(hn), 1); found.unshift(hn); } if (bn && bn !== found[0]) { found.splice(found.indexOf(bn), 1); found.splice(1, 0, bn); } const syn = [['serif', 'Serif'], ['mono', 'Mono'], ['condensed', 'Anton'], ['geometric', 'Montserrat'], ['rounded', 'Corben'], ['handwrit', 'Hand'], ['script', 'Pinyon']];
  if (!found.length) for (const [w, k] of syn) if (low.includes(w)) found.push(k);
  if (found[0]) out.head = found[0]; if (found[1]) out.body = found[1];
  if (out.bg && out.fg) { const cr = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05); if (cr(out.bg, out.fg) < 3) out.fg = lum(out.bg) < .5 ? '#FFFFFF' : '#111111'; }
  if (out.acc2 && (sat(out.acc2) < .2 || out.acc2 === out.bg)) delete out.acc2;
  for (const k in out) if (!out[k]) delete out[k]; return out;
}
function describe(text) { // free-text style ("neon cyber, chunky type")
  const t = String(text).toLowerCase(), o = {}; const col = { neon: '#39FF88', pink: '#FF3D7F', yellow: '#FFD60A', orange: '#FF7A1A', red: '#FF3B30', blue: '#3B82F6', purple: '#8B5CF6', green: '#22C55E', gold: '#C9A86A', teal: '#14B8A6', white: '#FFFFFF', black: '#0B0B0C', cream: '#F3EEE3', mint: '#7EE7C7', lime: '#B6F23F' };
  const hits = Object.keys(col).filter(c => t.includes(c)); if (hits[0]) o.acc = col[hits[0]]; if (hits[1]) o.acc2 = col[hits[1]];
  if (/(light|bright|clean white|minimal)/.test(t)) { o.bg = '#F6F6F4'; o.fg = '#111111'; } if (/(dark|night|moody|cyber|neon)/.test(t)) { o.bg = '#0A0A12'; o.fg = '#F5F5FF'; }
  if (/(chunky|bold|loud|impact)/.test(t)) o.head = 'Anton'; if (/(elegant|luxury|serif|editorial)/.test(t)) o.head = 'Serif'; if (/(tech|code|terminal|mono)/.test(t)) o.head = 'Mono'; if (/(fun|playful|round)/.test(t)) o.head = 'Poppins'; if (/(hand|notes|marker)/.test(t)) o.head = 'Hand';
  let v = 'clean'; if (/(paper|journal|notebook|scrapbook)/.test(t)) v = 'paper'; else if (/(depth|3d|glass|layer)/.test(t)) v = 'depth'; else if (/(receipt|invoice|ticket|bill)/.test(t)) v = 'receipt'; o.base = v; return o;
}
function fromAnswers(a) { const b = Object.assign({}, BRANDS[a.vibe] || BRANDS.bold); if (a.mood === 'light') { b.bg = '#F7F6F2'; b.fg = '#141414'; } if (a.mood === 'dark') { b.bg = '#0E0E10'; b.fg = '#FFFFFF'; } if (a.pop) b.acc = a.pop; return b; }

/* ---------- beats ---------- */
function beatsOf(words, breaks) {
  const out = []; let cur = null; const br = new Set(breaks || []);
  words.forEach((w, i) => { const pv = words[i - 1]; if (!cur || br.has(w.clip + '-' + w.i) || (pv && (/[.!?]["”']?$/.test(pv.w) || w.s - pv.e > .55)) || cur.words.length >= 16) { cur = { words: [], s: w.s, e: w.e }; out.push(cur); } cur.words.push(w); cur.e = w.e; });
  out.forEach((b, i) => { b.i = i; b.text = b.words.map(w => w.w).join(' '); b.key = 'b' + Math.abs(hash(b.text)).toString(36) + '-' + i; }); return out;
}
const NUMW = /\b(\d[\d,.]*\s?(%|x|k|m|percent|million|thousand|hours?|days?|weeks?|years?|minutes?|seconds?|dollars?|rupees?|lakhs?|crores?|times|clients?|views?|followers?|people|sales)?|one hundred|a thousand|a million|double|triple|half)\b/i;
function classify(text) {
  const t = String(text), words = t.split(/\s+/).length;
  if (NUMW.test(t) && /\d/.test(t)) return 'stat';
  if (/\b(first|second|third|step|steps|tips?|ways?|things|reasons?|mistakes?)\b/i.test(t) && /\b(\d|three|four|five|two)\b/i.test(t)) return 'list';
  if (/\?$/.test(t.trim())) return 'title';
  if (words <= 7) return 'title';
  return 'caption';
}
function statOf(text) { const m = String(text).match(/([$€£₹]?\d[\d,.]*(?:\s?%|[xXkKmM]\b|\+)?)/); if (!m) return { big: '', label: text }; const big = m[1].trim(); let label = String(text).replace(m[0], ' ').replace(/\s+/g, ' ').trim(); if (label.length > 60) label = label.split(/\s+/).slice(0, 9).join(' ') + '…'; return { big, label }; }
function listOf(text, beats, i) { const items = []; for (let j = i + 1; j < Math.min(beats.length, i + 6); j++) { const t = beats[j].text.replace(/^(and|so|then|also|next)\s+/i, ''); items.push(t.split(/\s+/).slice(0, 6).join(' ').replace(/[.,!?]+$/, '')); if (items.length >= 4) break; } return items.join(' | '); }

/* ---------- sound effects, synthesised (no files) ---------- */
const SR = 48000, sfxCache = {};
async function sfx(type) {
  if (sfxCache[type]) return sfxCache[type]; const len = { whoosh: .55, pop: .18, click: .06, ding: 1.1, riser: 1.2, boom: 1.2, tick: .3 }[type] || .3, ctx = new OfflineAudioContext(2, Math.ceil(len * SR), SR), now = 0;
  const noise = () => { const b = ctx.createBuffer(1, Math.ceil(len * SR), SR), d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } const n = ctx.createBufferSource(); n.buffer = b; return n; };
  const g = ctx.createGain(); g.connect(ctx.destination);
  if (type === 'whoosh') { const n = noise(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(300, now); f.frequency.exponentialRampToValueAtTime(4200, now + len * .55); f.frequency.exponentialRampToValueAtTime(800, now + len); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(.9, now + len * .45); g.gain.exponentialRampToValueAtTime(.001, now + len); const pan = ctx.createStereoPanner(); pan.pan.setValueAtTime(-.6, now); pan.pan.linearRampToValueAtTime(.6, now + len); n.connect(f).connect(pan).connect(g); n.start(); }
  else if (type === 'pop') { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(900, now); o.frequency.exponentialRampToValueAtTime(260, now + .12); g.gain.setValueAtTime(.9, now); g.gain.exponentialRampToValueAtTime(.001, now + len); o.connect(g); o.start(); }
  else if (type === 'click') { const n = noise(), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500; g.gain.setValueAtTime(1, now); g.gain.exponentialRampToValueAtTime(.001, now + len); n.connect(f).connect(g); n.start(); }
  else if (type === 'ding') { for (const [fr, a] of [[1318, .6], [2637, .25], [3951, .12]]) { const o = ctx.createOscillator(), gg = ctx.createGain(); o.frequency.value = fr; gg.gain.setValueAtTime(a, now); gg.gain.exponentialRampToValueAtTime(.001, now + len); o.connect(gg).connect(g); o.start(); } g.gain.value = .8; }
  else if (type === 'riser') { const o = ctx.createOscillator(), n = noise(), f = ctx.createBiquadFilter(), gn = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(180, now); o.frequency.exponentialRampToValueAtTime(1400, now + len); f.type = 'lowpass'; f.frequency.setValueAtTime(400, now); f.frequency.exponentialRampToValueAtTime(8000, now + len); gn.gain.value = .25; g.gain.setValueAtTime(.001, now); g.gain.exponentialRampToValueAtTime(.55, now + len * .95); g.gain.linearRampToValueAtTime(0, now + len); o.connect(f); n.connect(gn).connect(f); f.connect(g); o.start(); n.start(); }
  else if (type === 'boom') { const o = ctx.createOscillator(); o.frequency.setValueAtTime(110, now); o.frequency.exponentialRampToValueAtTime(38, now + .6); g.gain.setValueAtTime(1, now); g.gain.exponentialRampToValueAtTime(.001, now + len); o.connect(g); o.start(); const n = noise(), f = ctx.createBiquadFilter(), gn = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 900; gn.gain.setValueAtTime(.5, now); gn.gain.exponentialRampToValueAtTime(.001, now + .25); n.connect(f).connect(gn).connect(ctx.destination); n.start(); }
  else if (type === 'tick') { for (let j = 0; j < 4; j++) { const o = ctx.createOscillator(), gg = ctx.createGain(), t0 = j * .07; o.type = 'square'; o.frequency.value = 2200; gg.gain.setValueAtTime(0, 0); gg.gain.setValueAtTime(.25, t0); gg.gain.exponentialRampToValueAtTime(.001, t0 + .03); o.connect(gg).connect(g); o.start(); } }
  return (sfxCache[type] = await ctx.startRendering());
}

G.ReelStudio = { BRANDS, MODES, VARIANTS, SFX, GRAPHICS, MG, TRANS, parseGuide, describe, fromAnswers, beatsOf, classify, statOf, listOf, sfx, longest, hash };
})(typeof window !== 'undefined' ? window : self);
