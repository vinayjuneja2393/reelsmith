/* Reelsmith — Text+ and Sticker effects for the Reels engine, drawn by the shared kit (kit.js). */
(function (G) {
'use strict';
const R = G.Reelsmith, K = G.ReelKit; if (!R || !K) return;
const { P, def } = R.lib;
const opt = (list, d, label) => P('select', d, label, { options: list.map(x => x[0]), labels: list.map(x => x[1]) });
const XY = (y = .5) => ({ x: P('range', .5, 'X', { min: 0, max: 1, step: .005 }), y: P('range', y, 'Y', { min: 0, max: 1, step: .005 }) });
const MOTION = () => ({ anim: opt(K.ANIMS, 'pop', 'Animate in'), out: opt(K.OUTS, 'fade', 'Animate out'), idle: opt(K.IDLES, 'none', 'Loop motion') });
const FONT_OPTS = Object.entries(K.FONTS).map(([k, f]) => [k, f.label]);
const grp = (g, o) => { for (const v of Object.values(o)) v.group = g; return o; };
const num = (p, k) => p[k] === '' || p[k] == null ? undefined : +p[k];

def('kit-text', {
  name: 'Text+', cat: 'Text', dur: 3, desc: 'Fully styled text: 19 fonts, gradient, outline, glow, shadow, 8 box styles, spacing, rotation and 15 animations. Drag it anywhere.',
  params: {
    ...grp('Text', { text: P('text', 'Your text here', 'Text') }),
    ...grp('Font', { font: opt(FONT_OPTS, 'Inter', 'Font'), weight: opt([['0', 'Auto'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold'], ['800', 'Extra bold'], ['900', 'Black']], '0', 'Weight'), size: P('range', 72, 'Size', { min: 16, max: 320, step: 1 }), align: P('select', 'center', 'Align', { options: ['left', 'center', 'right'] }), case: opt(K.CASES, 'none', 'Case') }),
    ...grp('Colour & fill', { color: P('color', '#ffffff', 'Colour'), fill: opt(K.FILLS, 'solid', 'Fill'), color2: P('color', '#FF1D67', 'Gradient end'), gradAngle: P('range', 90, 'Gradient angle', { min: 0, max: 360, step: 5 }), accent: P('color', '', 'Accent for *starred* words') }),
    ...grp('Background', { bg: opt(K.BGS, 'none', 'Background'), bgColor: P('color', '#111111', 'Background colour'), bgOpacity: P('range', 1, 'Background opacity', { min: 0, max: 1, step: .01, pct: true }), radius: P('range', -1, 'Corner radius', { min: -1, max: 80, step: 1, autoLabel: 'Auto' }) }),
    ...grp('Outline, shadow & glow', { stroke: P('range', 0, 'Outline', { min: 0, max: 1.5, step: .01 }), strokeColor: P('color', '#111111', 'Outline colour'), shadow: P('range', .45, 'Shadow', { min: 0, max: 1, step: .01, pct: true }), glow: P('range', 0, 'Glow', { min: 0, max: 1, step: .01, pct: true }), glowColor: P('color', '', 'Glow colour') }),
    ...grp('Spacing', { track: P('range', 0, 'Letter spacing', { min: -.08, max: .5, step: .005 }), lineH: P('range', 0, 'Line height', { min: 0, max: 2.2, step: .02, autoLabel: 'Auto' }), w: P('range', .84, 'Box width', { min: .15, max: 1, step: .01, pct: true }) }),
    ...grp('Position & transform', { rot: P('range', 0, 'Rotation', { min: -180, max: 180, step: 1 }), opacity: P('range', 1, 'Opacity', { min: 0, max: 1, step: .01, pct: true }), ...XY(.5) }),
    ...grp('Animation', { ...MOTION(), inDur: P('range', .5, 'In speed (s)', { min: .1, max: 2, step: .05 }) }),
  },
  top(ctx, p, k, env) { K.drawText(ctx, Object.assign({}, p, { size: +p.size, weight: +p.weight || 0, radius: num(p, 'radius'), lineH: +p.lineH || 0, track: +p.track || 0 }), { W: env.W, H: env.H, t: k.t, d: k.d, accent: env.accent }); },
});

for (const [key, d] of Object.entries(K.STICKERS)) {
  const params = {};
  for (const [f, label, v, kind] of d.fields) params[f] = Object.assign(Array.isArray(kind) ? P('select', v, label, { options: kind }) : P('text', v, label), { group: 'Content' });
  const look = { color: P('color', d.color || (key === 'dm' ? '#FF5A1F' : '#ffffff'), 'Colour') }; if (d.skins) look.skin = P('select', 'light', 'Style', { options: ['light', 'dark', 'glass'] });
  look.w = P('range', d.w, 'Size', { min: .08, max: 1.4, step: .01, pct: true }); look.shadow = P('range', .28, 'Shadow', { min: 0, max: .8, step: .01, pct: true });
  Object.assign(params, grp('Look', look), grp('Position & transform', { rot: P('range', 0, 'Rotation', { min: -180, max: 180, step: 1 }), opacity: P('range', 1, 'Opacity', { min: 0, max: 1, step: .01, pct: true }), ...XY(.62) }), grp('Animation', MOTION()));
  def('st-' + key, {
    name: d.name, cat: 'Sticker', dur: 3, desc: `${d.group} sticker — drag it anywhere, edit its text, colour and animation.`, sticker: key, params,
    top(ctx, p, k, env) { K.drawSticker(ctx, Object.assign({ type: key, id: key }, p, { skin: p.skin === 'light' ? '' : p.skin }), { W: env.W, H: env.H, t: k.t, d: k.d, accent: env.accent }); },
  });
}
})(typeof window !== 'undefined' ? window : self);
