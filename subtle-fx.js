/* Reelsmith — Subtle captions: the 39 caption styles of Subtle (MIT, © 2026 Refs — refs.video, github.com/0xpratzyy/subtle),
   rendered by Subtle's own engine (vendor/subtle/subtle.js) as SVG and rasterised onto the Reelsmith canvas.
   Behind-you styles draw their giant words between the background and the person cut-out. */
(function (G) {
'use strict';
const R = G.Reelsmith, S = G.Subtle; if (!R || !S) return;
const { P, def, mkCanvas } = R.lib;
const LABEL = n => (S.STYLES[n] && S.STYLES[n].label) || n[0].toUpperCase() + n.slice(1);

/* ---------- caption files (grouped pages + highlights + giant words), cached per words/style/options ---------- */
const capCache = new Map();
function styleOf(p) {
  const tw = {}; if (p.accent) tw.accent = p.accent; if (+p.size && +p.size !== 1) tw.size = Math.round(+p.size * 100); if (+p.y >= 0) tw.y = Math.round(+p.y * 100); if (p.case && p.case !== 'auto') tw.case = p.case; if (p.shadow === false) tw.shadow = false;
  return S.styleFor(S.STYLES[p.style] ? p.style : 'cover', tw);
}
function captionsFor(env, p, st) {
  const words = env.words || [], W = R.W, H = R.H, fps = env.fps || 30, dur = Math.round((env.duration || 1) * 1000);
  const key = [p.style, JSON.stringify(st.page), !!(st.behind && st.behind.enabled), +p.words || 0, p.highlights !== false, p.force || '', W, H, fps, dur, R.wordsKey ? R.wordsKey(words) : words.length, words.length ? words[0].s + words[words.length - 1].e : 0, (env.cuts || []).join(',')].join('|');
  let c = capCache.get(key); if (c && c.words === words) return c.cap;
  const ms = words.map(w => ({ text: String(w.w).trim(), startMs: Math.round(w.s * 1000), endMs: Math.round(w.e * 1000) })).filter(w => w.text);
  let cap = S.buildCaptions(ms, st, { width: W, height: H, fps, durationMs: dur }, { cuts: (env.cuts || []).map(x => Math.round(x * 1000)), maxWords: +p.words || undefined, forced: String(p.force || '').split(/[,;]+/).map(s => s.trim()).filter(Boolean), emphasis: p.highlights === false ? 'off' : 'auto' });
  if (p.highlights === false) cap.big = [];
  if (capCache.size > 40) capCache.clear(); capCache.set(key, { words, cap }); return cap;
}

/* ---------- SVG → image cache ---------- */
const imgCache = new Map(), pending = new Map(), fontCss = new Map();
let listeners = [];
function onReady(fn) { listeners.push(fn); }
function notify() { const l = listeners; listeners = []; l.forEach(f => { try { f(); } catch (e) {} }); if (R.onSubtleReady) R.onSubtleReady(); }
async function cssFor(st) { const k = JSON.stringify(st.font) + JSON.stringify(st.anim || {}) + JSON.stringify(st.behind || {}) + JSON.stringify(st.emphasis || {}); if (!fontCss.has(k)) fontCss.set(k, S.loadFonts(st)); return fontCss.get(k); }
function lumaToAlpha(img, W, H) { const c = mkCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H); const d = x.getImageData(0, 0, W, H), a = d.data; for (let i = 0; i < a.length; i += 4) { a[i + 3] = a[i]; a[i] = a[i + 1] = a[i + 2] = 255; } x.putImageData(d, 0, 0); return c; }
async function rasterise(svg, W, H, asMask) {
  const im = new Image(); const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try { im.src = url; await im.decode(); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  if (asMask) return lumaToAlpha(im, W, H);
  return im;
}
function jobKey(p, env, frame, layer) { return [p.style, p.accent || '', p.size || 1, p.y ?? -1, p.case || 'auto', p.shadow !== false, p.highlights !== false, +p.words || 0, p.force || '', R.W, R.H, env.fps || 30, R.wordsKey ? R.wordsKey(env.words) : (env.words || []).length, frame, layer].join('|'); }
const svgImg = new Map(); // identical SVGs share one image (most frames of a page are the same once its words are in)
async function build(p, env, frame, layer) {
  const st = styleOf(p), css = await cssFor(st), cap = captionsFor(env, p, st), W = R.W, H = R.H;
  const svg = S.svg(cap, st, frame, layer, W, H, env.fps || 30, css); if (!svg) return null;
  const sk = layer + '|' + svg.length + '|' + hash(svg); if (svgImg.has(sk)) return svgImg.get(sk);
  const img = await rasterise(svg, W, H, layer === 'mask'); if (svgImg.size > 400) svgImg.clear(); svgImg.set(sk, img); return img;
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i += 7) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
function request(p, env, frame, layer) {
  const k = jobKey(p, env, frame, layer); if (imgCache.has(k)) return imgCache.get(k);
  if (!pending.has(k)) pending.set(k, build(p, env, frame, layer).then(img => { if (imgCache.size > 900) imgCache.clear(); imgCache.set(k, img); pending.delete(k); notify(); return img; }).catch(e => { console.warn('subtle', e); pending.delete(k); imgCache.set(k, null); return null; }));
  return undefined;
}
function layersFor(p, env) { const behind = p.behind !== false && S.isBehind(p.style) && !!env.mask; const out = behind ? ['behind', 'front'] : ['all']; if (S.hasMask(p.style)) out.push('mask'); return out; }
const fr = env => Math.round(env.time * (env.fps || 30) + 1e-6);
function draw(ctx, layer, p, env) {
  const f = fr(env), img = request(p, env, f, layer);
  if (img === undefined) { env.subtlePending = true; for (let k = 1; k <= 4; k++) request(p, env, f + k, layer); return; }
  for (let k = 1; k <= 3; k++) request(p, env, f + k, layer); // prefetch while playing
  if (img) ctx.drawImage(img, 0, 0, R.W, R.H);
}
def('subtle-captions', {
  name: 'Subtle Captions', cat: 'Text', dur: 0,
  desc: 'All 39 caption styles from Subtle by Refs (open source): Cover, Outline, Magazine, Stack, Rise, Sticker, Duo, Editorial, Cinema, Impact, Block, Highlighter, Numeral, Split, Keyword, Glide, Serif, Shine, Newsroom, Cards, Punch, Flip and more — rendered by Subtle’s own engine.',
  params: {
    style: P('select', 'cover', 'Style', { options: S.ORDER, labels: S.ORDER.map(LABEL) }),
    accent: P('color', '', 'Accent', { swatches: ['#FFE066', '#FFFFFF', '#FF3D7F', '#7CF29C', '#5BD6F5', '#A78BFA', '#FF8A1F', '#FFE9A8'] }),
    size: P('range', 1, 'Size', { min: .5, max: 2, step: .05, pct: true }),
    case: P('select', 'auto', 'Case', { options: ['auto', 'upper', 'sentence', 'lower'], seg: true }),
    y: P('range', -.01, 'Position', { min: -.01, max: .95, step: .01, pct: true, autoLabel: 'Style default' }),
    shadow: P('bool', true, 'Shadow'), highlights: P('bool', true, 'Highlights'), behind: P('bool', true, 'Behind you'),
    words: P('number', 0, 'Max words per page (0 = style default)', { min: 0, max: 12 }),
    force: P('text', '', 'Always highlight (comma separated)'),
  },
  pre(env, p) { if (p.behind !== false && S.isBehind(p.style)) env.needPerson = true; },
  behind(ctx, p, k, env) { const ls = layersFor(p, env); if (ls.includes('behind')) draw(ctx, 'behind', p, env); },
  top(ctx, p, k, env) {
    const ls = layersFor(p, env);
    if (ls.includes('mask')) { const f = fr(env), m = request(p, env, f, 'mask'); if (m) { const W = R.W, H = R.H; const t = env.cache.__sbBlur || (env.cache.__sbBlur = mkCanvas(W, H)); if (t.width !== W || t.height !== H) { t.width = W; t.height = H; } const x = t.getContext('2d'); x.globalCompositeOperation = 'copy'; x.filter = `blur(${Math.round(Math.min(W, H) / 60)}px) saturate(1.2)`; x.drawImage(env.snapshot(), 0, 0); x.filter = 'none'; x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0); x.globalCompositeOperation = 'source-over'; ctx.drawImage(t, 0, 0); } else if (m === undefined) env.subtlePending = true; }
    draw(ctx, ls.includes('front') ? 'front' : 'all', p, env);
  },
});
/* make sure every Subtle layer for time t is rasterised before an export/render frame is drawn */
R.subtlePrepare = async (engine, t) => {
  const pr = engine.project || {}, fx = (pr.fx || []).filter(f => f.type === 'subtle-captions' && t >= f.start && t < f.end); if (!fx.length) return;
  const env = { time: t, words: pr.words || [], fps: pr.fps || 30, duration: pr.duration, cuts: pr.cuts || [], mask: true };
  await Promise.all(fx.flatMap(f => { const p = Object.assign({}, ...Object.entries(R.FX['subtle-captions'].params).map(([k, d]) => ({ [k]: d.def })), f.params); return [...new Set([...layersFor(p, env), ...layersFor(p, Object.assign({}, env, { mask: null }))])].map(l => { const r = request(p, env, fr(env), l); return r === undefined ? pending.get(jobKey(p, env, fr(env), l)) : r; }); }));
};
R.SUBTLE = { label: LABEL, captionsFor, styleOf, layersFor, onReady };
})(typeof window !== 'undefined' ? window : self);
