#!/usr/bin/env node
/* Reelsmith catalog — lists every effect, preset, caption style, sticker, transition and template straight from the engine.
   node catalog.js                      summary counts
   node catalog.js --search "behind"    find effects by name / description
   node catalog.js --fx vx-serif-behind full settings of one effect (text fields, options, ranges)
   node catalog.js --json catalog.json  machine-readable catalog (render.py uses it to check recipes)
   node catalog.js --md DIR             markdown catalogs: presets.md, effects.md, captions.md, stickers.md, transitions.md, templates.md */
'use strict';
const path = require('path'), fs = require('fs');
const DIR = __dirname;
global.window = global;
global.document = { createElement: () => ({ getContext: () => null, style: {} }), fonts: { add() {}, load: async () => {} }, head: { appendChild() {} } };
if (typeof navigator === 'undefined') global.navigator = { userAgent: 'node' };
global.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return null; } };
global.FontFace = class { load() { return Promise.resolve(this); } };
for (const f of ['engine.js', 'fx-signature.js', 'vfx-presets.js', 'vfx-presets2.js', 'vfx-presets3.js', 'captions-studio.js', 'vendor/subtle/subtle.js', 'subtle-fx.js', 'kit.js', 'kit-fx.js', 'templates.js', 'plain.js'])
  require(path.join(DIR, f));
const R = window.Reelsmith, F = R.FX, KIT = window.ReelKit;

const clean = v => JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x));
function entry(id) {
  const d = F[id], o = { id, name: d.name, cat: d.cat, dur: d.dur ?? null, desc: d.desc || '' };
  if (d.aka && d.aka !== d.name) o.aka = d.aka;
  if (d.kind) o.kind = d.kind;
  if (d.thumb) o.thumb = clean(d.thumb);
  if (d.cat === 'Sticker' && d.sticker && KIT && KIT.STICKERS[d.sticker]) o.group = KIT.STICKERS[d.sticker].group;
  if (d.mask || /behind|person|face/i.test(d.desc || '')) o.person = true;
  o.params = {};
  for (const [k, p] of Object.entries(d.params || {})) {
    const q = { type: p.type, def: p.def, label: p.label };
    if (p.options) q.options = p.options; if (p.labels) q.labels = p.labels; if (p.aka) q.aka = p.aka;
    if (p.min !== undefined) q.min = p.min; if (p.max !== undefined) q.max = p.max; if (p.group) q.group = p.group;
    o.params[k] = q;
  }
  return o;
}
const ids = Object.keys(F), by = (fn) => ids.filter(k => fn(F[k]));
const CAPTION_ENGINES = ['pop-captions', 'caption-studio', 'subtle-captions'];
const sheets = {
  'presets-titles': by(d => d.cat === 'Preset' && d.kind === 'Titles'),
  'presets-scenes': by(d => d.cat === 'Preset' && d.kind === 'Scenes'),
  'presets-carousels-vfx': by(d => d.cat === 'Preset' && (d.kind === 'Carousels' || d.kind === 'VFX')),
  'effects-text': by(d => d.cat === 'Text' && !CAPTION_ENGINES.includes(d.id)),
  'effects-camera': by(d => d.cat === 'Camera'),
  'effects-frame-overlay': by(d => d.cat === 'Frame' || d.cat === 'Overlay'),
  'effects-look': by(d => d.cat === 'Look'),
  'captions-presets': by(d => d.cat === 'Preset' && d.kind === 'Captions'),
  'transitions': by(d => d.cat === 'Transition'),
};
for (const g of (KIT && KIT.STICKER_GROUPS) || []) sheets['stickers-' + g.toLowerCase().replace(/\s+/g, '-')] = by(d => d.cat === 'Sticker' && KIT.STICKERS[d.sticker] && KIT.STICKERS[d.sticker].group === g);
const capStyles = Object.fromEntries(CAPTION_ENGINES.filter(k => F[k]).map(k => [k, F[k].params.style.options]));
for (const k of CAPTION_ENGINES) if (F[k]) sheets['captions-' + k.replace('-captions', '').replace('caption-', '')] = F[k].params.style.options.map(s => k + ':' + s);
const catalog = {
  version: 1, built: new Date().toISOString().slice(0, 10),
  fx: Object.fromEntries(ids.map(k => [k, entry(k)])),
  styles: Object.keys(R.PRESETS || {}),
  styleInfo: Object.fromEntries(Object.entries(R.PRESETS || {}).map(([k, p]) => [k, { name: p.name || k, aka: p.aka, desc: p.desc || '' }])),
  templates: (R.TEMPLATES || []).map(t => ({ id: t.id, name: t.name, aka: t.aka, desc: t.desc || '', tags: t.tags || [], accent: t.accent })),
  captionInfo: Object.fromEntries(CAPTION_ENGINES.filter(k => F[k]).map(k => { const st = F[k].params.style; return [k, st.options.map((s, i) => ({ style: s, name: (st.labels || [])[i] || s, aka: (st.aka || [])[i] || s,
    desc: k === 'pop-captions' ? (R.PLAIN && R.PLAIN.CAPTION_DESC[s]) || '' : k === 'caption-studio' ? ((R.CAPTION_STUDIO || {})[s] || {}).desc || '' : ((window.Subtle && window.Subtle.STYLES[s]) || {}).description || '' }))]; })),
  captionStyles: capStyles,
  stickerGroups: (KIT && KIT.STICKER_GROUPS) || [],
  sheets,
};

/* ---------- markdown ---------- */
const short = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };
function settings(e, skip = []) {
  const P = e.params, text = [], sel = [], other = [];
  for (const [k, p] of Object.entries(P)) {
    if (skip.includes(k)) continue;
    if (p.type === 'text') text.push(`${k} (${p.label}${p.def ? `, e.g. "${short(p.def, 34)}"` : ''})`);
    else if (p.type === 'select' && p.options) sel.push(`${k}: ${p.options.slice(0, 8).join('|')}${p.options.length > 8 ? `|… (${p.options.length})` : ''}`);
    else other.push(k);
  }
  const bits = [];
  if (text.length) bits.push('text → ' + text.join(', '));
  if (sel.length) bits.push(sel.join(' · '));
  if (other.length) bits.push('also: ' + other.slice(0, 10).join(', ') + (other.length > 10 ? '…' : ''));
  return bits.join(' · ');
}
const STICKER_COMMON = ['anim', 'out', 'idle', 'shadow', 'rot', 'opacity', 'x', 'y', 'w', 'color'];
function line(n, id) {
  const e = catalog.fx[id], st = e.cat === 'Sticker', generic = /^Interactive sticker/.test(e.desc || '');
  return `${n}. **${e.name}** \`${id}\`${e.aka ? ` (was ${e.aka})` : ''}${e.dur && !st ? ` · ${e.dur}s` : ''}${generic ? '' : ` — ${short(e.desc, 170)}`}\n   ${settings(e, st ? STICKER_COMMON : [])}`;
}
function section(title, key, intro) { const L = sheets[key] || []; return `## ${title} (${L.length}) — gallery: ${key}.jpg\n${intro ? intro + '\n' : ''}\n${L.map((id, i) => line(i + 1, id)).join('\n')}\n`; }
const md = {};
md['presets.md'] = `# Presets — ${sheets['presets-titles'].length + sheets['presets-scenes'].length + sheets['presets-carousels-vfx'].length} (fx type "vx-…")
Animated title/scene/carousel designs. Most go **behind the person** (needs the cut-out, automatic).
**Text:** by default a preset picks its words from the script (\`src: "script"\`). To use the creator's exact words set \`"src":"custom"\` and fill its text fields (l1, l2 …) — word for word, never reworded.
Common settings on most presets: \`look\` (motion style), \`speed\` (default|fast|slow), \`size\`, \`theme\`, colours (c1, c2 …), \`behind\` (behind the person, default true), \`follow\` (follow the person), \`mblur\`, \`grain\`, \`ox/oy/scale\` (position).
Recipe example: {"type":"vx-serif-behind","word":"most editors","params":{"src":"custom","l1":"Most","l2":"editors","l3":"never learn how to","l4":"finish","l5":"the edit,"}}

${section('Titles', 'presets-titles')}
${section('Scenes', 'presets-scenes')}
${section('Carousels and VFX', 'presets-carousels-vfx')}
Caption presets (vx-cap-…) are with the captions (captions.md, /reel-captions).
`;
md['effects.md'] = `# Effects — camera moves, text graphics, frames, overlays, looks
Place them on the words they stress (\`"word": "…"\`), usually 0.5–3 s. Camera effects stack fine with captions and presets.

${section('Text graphics', 'effects-text')}
${section('Camera', 'effects-camera')}
${section('Frames and overlays', 'effects-frame-overlay', 'Frames that need a picture or clip take `params.asset` = an id from the recipe "assets" map.')}
${section('Looks (full-video colour and texture)', 'effects-look', 'Usually the whole video: "start":0,"end":"end".')}
`;
const capLines = (eng) => catalog.captionInfo[eng].map((c, i) => `${i + 1}. **${c.name}** — style \`${c.style}\`${c.aka && c.aka.toLowerCase() !== c.name.toLowerCase() ? ` (was ${c.aka})` : ''}${c.desc ? ` — ${short(c.desc, 150)}` : ''}`).join('\n');
md['captions.md'] = `# Captions — use ONE caption style per video, full length ("start":0,"end":"end")
Every style is named for what it looks like. All read the transcript automatically, word-timed.

## Say it in plain words — how each part of a request maps to settings
| He says | Setting |
|---|---|
| a look ("tilted word pile", "3 captions stacked at angles", "glass pill") | the style whose name or description matches best (lists below) |
| "main word / key word / spoken word in purple" | classic: \`hi\` · designer and more: \`accent\` · caption presets: \`c2\` |
| "captions in purple" (all the words) | classic: \`color\` (and \`hi\`) · designer and more: \`accent\` · caption presets: \`c1\` |
| "on the left" / "on the right" / "in the middle" | \`side\`: left · right · center |
| "at the top" / "middle" / "bottom" | \`y\`: 0.2 · 0.5 · 0.8 |
| "3 at a time", "two words", "one word at a time" | \`words\`: 3 · 2 · 1 |
| "bigger" / "huge" / "smaller" | \`size\`: 1.2 · 1.4 · 0.85 |
| "all caps" / "lowercase" | classic: \`upper\` true/false · designer and more: \`case\` upper/lower |
| "behind me", "behind my head" | \`behind: true\` (styles that go behind you) |

Colours: yellow #FFD60A · purple #8B5CF6 · violet #7C3AED · pink #FF3D7F · red #FF3B30 · orange #FF8A00 · green #22C55E · lime #C6F432 · blue #3B82F6 · light blue #38BDF8 · teal #14B8A6 · gold #E8C27A · cream #F6F1E7 · white #FFFFFF · black #111111. Any other colour he names: its usual hex.
Example: "3 captions stack, main caption in purple, on the left" → {"type":"caption-studio","start":0,"end":"end","params":{"style":"stack","words":3,"accent":"#8B5CF6","side":"left"}}

## Captions · classic — \`pop-captions\` — 12 word-by-word styles — gallery: captions-pop.jpg
${capLines('pop-captions')}
Settings: ${settings(catalog.fx['pop-captions'], ['style'])}

## Captions · designer — \`caption-studio\` — 15 page-at-a-time styles — gallery: captions-studio.jpg
${capLines('caption-studio')}
Settings: ${settings(catalog.fx['caption-studio'], ['style'])}
\`behind: true\` puts the big word behind you (big word rises behind you, big numbers behind you, wall-to-wall word behind you).

## Captions · more styles — \`subtle-captions\` — 39 styles (from Subtle by Refs, open source) — gallery: captions-subtle.jpg
${capLines('subtle-captions')}
Settings: ${settings(catalog.fx['subtle-captions'], ['style'])}
\`behind: true\` puts giant words behind you (magazine title word, outline word, big word rises, big numbers, giant keyword …). \`force\` = words to always highlight.
Names ending in 2 are a second version of the designer style with the same name.

${section('Caption presets (vx-cap-…)', 'captions-presets', 'Full-length caption designs; use one instead of a style above. Colours: c1 text, c2 highlight.')}
Recipe example: {"type":"caption-studio","start":0,"end":"end","params":{"style":"magazine","accent":"#FFD60A"}}
`;
md['stickers.md'] = `# Stickers — ${by(d => d.cat === 'Sticker').length} Instagram Reels and Stories stickers (fx type "st-…")
Fill the text fields with the creator's exact words. Position: \`x\`,\`y\` (0–1, centre of the sticker), \`w\` size, \`rot\`; animation: \`anim\` in, \`out\`, \`idle\` loop; \`skin\` light/dark where offered.
Keep stickers clear of the face and of the captions (captions usually sit around y 0.7–0.8).
Recipe example: {"type":"st-poll","word":"which one","dur":3.5,"params":{"q":"Framer or Webflow?","a":"Framer","b":"Webflow","y":0.3}}

${catalog.stickerGroups.map(g => section(g, 'stickers-' + g.toLowerCase().replace(/\s+/g, '-'))).join('\n')}`;
md['transitions.md'] = `# Transitions — ${sheets.transitions.length} (centre them on a cut)
Cuts exist where clips join (several --video ranges). In the recipe: {"type":"swipe","cut":1} (cut number) or {"type":"focus-pull","cut":"all"}.
Default length shown; keep 0.3–0.9 s for talking heads.

${section('Transitions', 'transitions')}`;
md['templates.md'] = `# Templates — complete looks in one word ("template": "<id>")
A template brings captions, colour, a hook intro, beat effects on the words, transitions on cuts and an outro. Extra fx in the recipe go on top.

${catalog.templates.map((t, i) => `${i + 1}. **${t.name}** \`${t.id}\`${t.aka && t.aka !== t.name ? ` (was ${t.aka})` : ''} — ${short(t.desc, 200)}${t.tags.length ? ` (${t.tags.join(', ')})` : ''}`).join('\n')}

## Style presets ("preset": "<id>")
${catalog.styles.map(k => `- \`${k}\`${catalog.styleInfo[k].desc ? ' — ' + short(catalog.styleInfo[k].desc, 160) : ''}`).join('\n')}
`;

/* ---------- CLI ---------- */
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify(catalog));
if (arg('--md')) { fs.mkdirSync(arg('--md'), { recursive: true }); for (const [n, s] of Object.entries(md)) fs.writeFileSync(path.join(arg('--md'), n), s); }
if (arg('--fx')) { const e = catalog.fx[arg('--fx')]; if (!e) { console.error('unknown effect ' + arg('--fx')); process.exit(2); } console.log(JSON.stringify(e, null, 1)); }
if (arg('--search')) { const q = arg('--search').toLowerCase().split(/\s+/); ids.filter(k => { const e = catalog.fx[k], s = (k + ' ' + e.name + ' ' + e.desc + ' ' + (e.kind || '') + ' ' + e.cat).toLowerCase(); return q.every(w => s.includes(w)); }).forEach(k => console.log(`${k}  —  ${catalog.fx[k].name} [${catalog.fx[k].kind || catalog.fx[k].cat}]  ${short(catalog.fx[k].desc, 110)}`)); }
if (process.argv.length <= 2) { const c = {}; ids.forEach(k => { const e = F[k]; const g = e.kind ? 'Preset/' + e.kind : e.cat; c[g] = (c[g] || 0) + 1; }); console.log(JSON.stringify(c, null, 1), '\ntemplates', catalog.templates.length, '\ncaption styles', Object.values(capStyles).reduce((a, b) => a + b.length, 0)); }
process.exit(0);
