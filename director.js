/* Director for Reelsmith Auto Edit — describe a video and get a first cut.
   Script writing from a prompt, a generated music score, text-prompt motion-graphic materials, web B-roll (Openverse,
   openly licensed), on-device voiceover (Kokoro, optional download), best-moment finder for long recordings and
   timeline export for Premiere / Resolve / Final Cut (EDL + FCPXML). All free; nothing needs an account. */
(function (G) {
'use strict';
const R = G.Reelsmith, K = G.ReelKit; if (!R) return;
const { P, def, E, clamp, lerp, rr, wrapLines, hexA } = R.lib;
const SR = 48000;
function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }

/* ---------- score: music written for the cut, on the device ---------- */
const MOODS = {
  upbeat:    { bpm: 118, key: 0, minor: false, prog: [0, 7, 9, 5], drums: 'four', lead: 'pluck', label: 'Upbeat' },
  chill:     { bpm: 86, key: 2, minor: false, prog: [0, 9, 5, 7], drums: 'soft', lead: 'keys', label: 'Chill' },
  cinematic: { bpm: 76, key: 9, minor: true, prog: [0, 8, 3, 10], drums: 'hits', lead: 'pad', label: 'Cinematic' },
  hype:      { bpm: 140, key: 5, minor: true, prog: [0, 0, 8, 10], drums: 'trap', lead: 'saw', label: 'Hype' },
  corporate: { bpm: 108, key: 7, minor: false, prog: [0, 5, 9, 7], drums: 'light', lead: 'pluck', label: 'Bright' },
};
function moodFromText(t) { t = String(t).toLowerCase(); if (/(hype|energy|energetic|gym|sport|trap|fast|bold)/.test(t)) return 'hype'; if (/(cinematic|epic|documentary|story|trailer|dramatic|emotional)/.test(t)) return 'cinematic'; if (/(chill|calm|relax|lofi|lo-fi|cozy|soft|vlog)/.test(t)) return 'chill'; if (/(corporate|saas|b2b|explainer|tutorial|demo|dashboard|product)/.test(t)) return 'corporate'; return 'upbeat'; }
async function score(o) {
  const M = MOODS[o.mood] || MOODS.upbeat, D = Math.max(2, o.D), beat = 60 / M.bpm, bar = beat * 4, r = rng(o.seed || hash(o.mood + D));
  const ctx = new OfflineAudioContext(2, Math.ceil((D + 1.5) * SR), SR), master = ctx.createGain(); master.gain.value = .55;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; master.connect(comp).connect(ctx.destination);
  const rev = ctx.createConvolver(); { const n = Math.ceil(SR * 1.8), ir = ctx.createBuffer(2, n, SR); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); } rev.buffer = ir; } const rg = ctx.createGain(); rg.gain.value = .22; rev.connect(rg).connect(master);
  const noiseBuf = (() => { const b = ctx.createBuffer(1, SR, SR), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const hz = n => 440 * Math.pow(2, (n - 69) / 12), root = 48 + M.key, scale = M.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const chordOf = deg => { const r0 = root + deg, third = M.minor ? ([0, 5, 7].includes(deg % 12) ? 3 : 4) : ([0, 5, 7].includes(deg % 12) ? 4 : 3); return [r0, r0 + third, r0 + 7, r0 + (M.lead === 'keys' ? 11 : 12)]; };
  const kick = t => { const o2 = ctx.createOscillator(), g = ctx.createGain(); o2.frequency.setValueAtTime(140, t); o2.frequency.exponentialRampToValueAtTime(42, t + .14); g.gain.setValueAtTime(.95, t); g.gain.exponentialRampToValueAtTime(.001, t + .38); o2.connect(g).connect(master); o2.start(t); o2.stop(t + .4); };
  const noiseHit = (t, f, d, a, type = 'highpass') => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl).connect(g).connect(master); if (type === 'bandpass') g.connect(rev); s.start(t, r() * .5); s.stop(t + d + .02); };
  const tone = (t, n, d, a, type, cutoff, toRev) => { const o2 = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter(); o2.type = type; o2.frequency.value = hz(n); o2.detune.value = (r() - .5) * 8; fl.type = 'lowpass'; fl.frequency.value = cutoff; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + Math.min(.02, d / 4)); g.gain.exponentialRampToValueAtTime(.001, t + d); o2.connect(fl).connect(g).connect(master); if (toRev) g.connect(rev); o2.start(t); o2.stop(t + d + .05); };
  const pad = (t, notes, d, a) => { for (const n of notes) for (const dt of [-7, 7]) { const o2 = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter(); o2.type = 'sawtooth'; o2.frequency.value = hz(n + 12); o2.detune.value = dt; fl.type = 'lowpass'; fl.frequency.setValueAtTime(600, t); fl.frequency.linearRampToValueAtTime(1600, t + d * .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a / notes.length, t + d * .25); g.gain.linearRampToValueAtTime(0, t + d); o2.connect(fl).connect(g).connect(master); g.connect(rev); o2.start(t); o2.stop(t + d + .05); } };
  const bars = Math.max(1, Math.round(D / bar)), L = bars * bar, sc = D / L; // stretch tempo slightly so the last bar lands on the end
  const B = beat * sc, BAR = bar * sc;
  for (let b = 0; b < bars; b++) {
    const t0 = b * BAR, ch = chordOf(M.prog[b % M.prog.length]), intro = b === 0 && bars > 3, last = b === bars - 1;
    pad(t0, ch.slice(0, 3), BAR * 1.02, M.lead === 'pad' ? .32 : .16);
    for (let q = 0; q < 4; q++) tone(t0 + q * B, ch[0] - 12, B * .9, M.drums === 'soft' ? .3 : .42, M.drums === 'trap' ? 'sine' : 'triangle', 500);
    if (!intro) {
      if (M.drums === 'four' || M.drums === 'light') { for (let q = 0; q < 4; q++) { kick(t0 + q * B); noiseHit(t0 + q * B + B / 2, 7000, .05, M.drums === 'light' ? .12 : .2); } noiseHit(t0 + B, 1800, .18, .35, 'bandpass'); noiseHit(t0 + 3 * B, 1800, .18, .35, 'bandpass'); }
      else if (M.drums === 'soft') { kick(t0); kick(t0 + 2.5 * B); noiseHit(t0 + B, 2200, .12, .18, 'bandpass'); noiseHit(t0 + 3 * B, 2200, .12, .18, 'bandpass'); for (let e = 0; e < 8; e++) noiseHit(t0 + e * B / 2, 8000, .03, .06); }
      else if (M.drums === 'trap') { kick(t0); kick(t0 + 1.75 * B); kick(t0 + 2.5 * B); noiseHit(t0 + 2 * B, 1500, .22, .45, 'bandpass'); for (let e = 0; e < 16; e++) if (e % 4 !== 3 || r() > .5) noiseHit(t0 + e * B / 4, 9000, .025, .1); }
      else if (M.drums === 'hits') { if (b % 2 === 0) { kick(t0); noiseHit(t0, 300, .9, .35, 'lowpass'); } }
    }
    const lead = M.lead === 'pad' ? null : M.lead;
    if (lead && !intro) { const steps = M.drums === 'soft' ? 4 : 8; for (let e = 0; e < steps; e++) { if (r() < .25) continue; const n = ch[(e + b) % 3] + 12 + (r() < .3 ? 12 : 0); tone(t0 + e * BAR / steps, n, BAR / steps * (lead === 'keys' ? 1.8 : .9), lead === 'saw' ? .09 : .13, lead === 'saw' ? 'sawtooth' : lead === 'keys' ? 'sine' : 'triangle', lead === 'saw' ? 2200 : 3500, true); } }
    if (last) { kick(t0 + BAR - .02 > D ? D - .05 : t0); }
  }
  // ending hit on the very end + soft riser into the first downbeat after the intro
  { const t = D - .02; kick(t); noiseHit(t, 400, 1.2, .3, 'lowpass'); pad(t, chordOf(M.prog[0]).slice(0, 3), 1.4, .2); }
  const buf = await ctx.startRendering();
  // fade the tail after the final hit
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c), f0 = Math.floor((D + .2) * SR); for (let i = f0; i < d.length; i++) d[i] *= Math.max(0, 1 - (i - f0) / (1.2 * SR)); }
  return buf;
}
function wav(buf) {
  const ch = buf.numberOfChannels, n = buf.length, out = new DataView(new ArrayBuffer(44 + n * ch * 2)), w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const cs = [...Array(ch)].map((_, c) => buf.getChannelData(c)); let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, cs[c][i])); out.setInt16(o, v < 0 ? v * 32768 : v * 32767, true); o += 2; }
  return new Blob([out.buffer], { type: 'audio/wav' });
}

/* ---------- script from a prompt ---------- */
const STOP = new Set('a an the for our my your new of to and with in on this that make video launch reel reels short 30 second seconds sec s about from into turn showcase promo ad ads clip please create build introducing intro vertical captions'.split(' '));
function subjectOf(p) { const q = String(p).match(/["“']([^"”']{2,40})["”']/); if (q) return q[1]; const m = String(p).match(/\b(?:for|about|of|introducing|launch(?:ing)?)\s+(?:our|my|the|a|an)?\s*(?:new\s+)?([A-Za-z0-9][\w\s-]{1,30}?)(?=[.,!?]|$|\s+(?:with|that|in|to|and|for)\b)/i); if (m) return m[1].trim(); const w = String(p).split(/\s+/).filter(x => !STOP.has(x.toLowerCase()) && x.length > 2); return w.slice(0, 2).join(' ') || 'Your product'; }
const cap = s => String(s).replace(/\b\w/g, c => c.toUpperCase());
function lengthOf(p, dflt) { const m = String(p).match(/(\d{1,3})\s*(?:-|\s)?\s*(s|sec|secs|second|seconds|min|minute)/i); if (!m) return dflt; const v = +m[1] * (/^m/i.test(m[2]) ? 60 : 1); return clamp(v, 6, 180); }
function writeScript(prompt, D, shots) {
  const t = String(prompt).toLowerCase(), subj = cap(subjectOf(prompt)), sc = [], add = (kind, text, extra = {}) => sc.push(Object.assign({ kind, text }, extra));
  const kind = /(launch|introduc|announce|new )/.test(t) ? 'launch' : /(explain|how to|tutorial|guide|steps?)/.test(t) ? 'explainer' : /(ugc|ad\b|ads\b|sale|offer|discount)/.test(t) ? 'ad' : /(documentary|story|journey)/.test(t) ? 'story' : 'promo';
  const quoted = [...String(prompt).matchAll(/["“]([^"”]{3,80})["”]/g)].map(m => m[1]);
  if (kind === 'launch') { add('title', `Introducing ${subj}`); add('stat', `Built to save you hours every week`, { big: '10X', label: 'faster' }); add('list', `What's new`, { items: ['Cleaner layout', 'Real-time updates', 'Works everywhere'] }); }
  else if (kind === 'explainer') { add('title', `How ${subj} works`); add('list', `In three steps`, { items: ['Set it up', 'Make it yours', 'Share it'] }); add('stat', `Ready in minutes`, { big: '5 min', label: 'to get started' }); }
  else if (kind === 'ad') { add('title', `Still doing it the hard way?`); add('title', `Meet ${subj}`); add('stat', `Customers love it`, { big: '4.9★', label: 'average rating' }); }
  else if (kind === 'story') { add('title', `It started with a question`); add('quote', `What if ${subj.toLowerCase()} could be simpler?`); add('title', `This is that story`); }
  else { add('title', subj); add('title', `Made for people who move fast`); add('stat', `Do more with less`, { big: '3X', label: 'more done' }); }
  quoted.filter(q => q.toLowerCase() !== subj.toLowerCase() && q.split(/\s+/).length > 1).forEach(q => sc.splice(1, 0, { kind: 'title', text: q }));
  (shots || []).forEach((s, i) => sc.splice(Math.min(sc.length, 1 + i * 2), 0, { kind: 'shot', text: s.caption || (i === 0 ? `See ${subj} in action` : ''), shot: s.id }));
  add('cta', /(sign ?up|try|download|book|buy|follow|link)/.test(t) ? cap((t.match(/(sign ?up|try it|download|book a call|buy now|follow|link in bio)[^.,]*/) || ['Try it today'])[0]) : 'Try it today', { sub: subj });
  const words = sc.map(s => (s.text + ' ' + (s.items || []).join(' ')).split(/\s+/).length), base = sc.map((s, i) => s.kind === 'shot' ? 3 : s.kind === 'list' ? 3.6 : s.kind === 'cta' ? 2.6 : Math.max(2, words[i] * .32 + 1.1)), tot = base.reduce((a, b) => a + b, 0), k = D ? D / tot : 1;
  sc.forEach((s, i) => s.dur = +Math.max(1.4, base[i] * k).toFixed(2)); return { scenes: sc, subject: subj, kind };
}
const end = t => /[.!?…]$/.test(String(t).trim()) ? String(t).trim() : String(t).trim() + '.';
function voiceLines(sc) { return sc.map(s => s.kind === 'list' ? end(`${s.text}: ${(s.items || []).join(', ')}`) : s.kind === 'stat' ? `${s.big ? end(s.big + ' ' + (s.label || '')) + ' ' : ''}${end(s.text)}` : s.kind === 'shot' ? (s.text ? end(s.text) : '') : end(s.text)); }

/* ---------- text-prompt materials for motion graphics ---------- */
const MATERIALS = { chrome: 'Chrome', neon: 'Neon', gold: 'Gold', glitch: 'Glitch', gradient: 'Gradient', outline: 'Outline', fire: 'Fire', ice: 'Ice' };
function materialOf(p) { const t = String(p).toLowerCase(); for (const k of Object.keys(MATERIALS)) if (t.includes(k)) return k; if (/metal|silver|steel/.test(t)) return 'chrome'; if (/glow|cyber/.test(t)) return 'neon'; if (/luxury|premium/.test(t)) return 'gold'; if (/rainbow|colorful|colourful/.test(t)) return 'gradient'; if (/frost|cold/.test(t)) return 'ice'; if (/hot|flame/.test(t)) return 'fire'; return null; }
function paintMaterial(ctx, mat, x, y, w, h, t, acc) {
  if (mat === 'chrome') { const g = ctx.createLinearGradient(0, y - h, 0, y + h * .2); g.addColorStop(0, '#FFFFFF'); g.addColorStop(.42, '#9AA3AD'); g.addColorStop(.5, '#2B2F36'); g.addColorStop(.58, '#E9EEF3'); g.addColorStop(1, '#7B8590'); return g; }
  if (mat === 'gold') { const g = ctx.createLinearGradient(0, y - h, 0, y + h * .2); g.addColorStop(0, '#FFF3B0'); g.addColorStop(.45, '#D4A017'); g.addColorStop(.55, '#7A5200'); g.addColorStop(1, '#F7D774'); return g; }
  if (mat === 'gradient') { const g = ctx.createLinearGradient(x - w / 2 + Math.sin(t) * w * .2, 0, x + w / 2, 0); g.addColorStop(0, '#FF3D7F'); g.addColorStop(.5, '#7C5CFF'); g.addColorStop(1, '#22D3EE'); return g; }
  if (mat === 'fire') { const g = ctx.createLinearGradient(0, y, 0, y - h); g.addColorStop(0, '#FF3B00'); g.addColorStop(.6, '#FFB800'); g.addColorStop(1, '#FFF1A8'); return g; }
  if (mat === 'ice') { const g = ctx.createLinearGradient(0, y - h, 0, y); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#7DD3FC'); return g; }
  return acc;
}
def('dr-title', {
  name: 'Prompt title', cat: 'Graphic', dur: 2.4, desc: 'Title in a material from your prompt — chrome, neon, gold, glitch, gradient, fire, ice or outline.',
  params: { text: P('text', 'LAUNCH DAY', 'Text'), mat: P('select', 'chrome', 'Material', { options: Object.keys(MATERIALS) }), font: P('text', 'Anton', 'Font'), y: P('range', .4, 'Height', { min: .1, max: .9, step: .01 }), acc: P('color', '#FFD60A', 'Accent') },
  top(ctx, p, k, env) {
    const W = env.W, H = env.H, U = Math.min(W, H) / 1080, inn = E.out3(k.t / .5), out = 1 - E.in3((k.t - (k.d - .3)) / .3), a = Math.min(inn, out); if (a <= 0) return;
    const f = (K && K.FONTS[p.font]) || { fam: 'Anton', wt: 400 }, lines = String(p.text).toUpperCase().split(/\n/).flatMap(l => { ctx.font = `${f.wt} ${Math.round(200 * U)}px "${f.fam}"`; return wrapLines(ctx, l, W * .86); }).slice(0, 3);
    let s = 230 * U; ctx.font = `${f.wt} ${Math.round(s)}px "${f.fam}"`; while (s > 50 * U && lines.some(l => ctx.measureText(l).width > W * .9)) { s -= 6 * U; ctx.font = `${f.wt} ${Math.round(s)}px "${f.fam}"`; }
    const lh = s * 1.02, y0 = H * p.y - (lines.length - 1) * lh / 2 + s * .36; ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    lines.forEach((l, j) => { const y = y0 + j * lh, sc = lerp(1.25, 1, E.out3((k.t - j * .08) / .45)), w = ctx.measureText(l).width; ctx.save(); ctx.translate(W / 2, y - s * .35); ctx.scale(sc, sc); ctx.translate(-W / 2, -(y - s * .35));
      if (p.mat === 'glitch') { const j2 = (Math.sin(k.t * 40 + j) > .7 ? 1 : 0) * 14 * U; ctx.fillStyle = '#FF2D55'; ctx.fillText(l, W / 2 - 8 * U - j2, y); ctx.fillStyle = '#00E5FF'; ctx.fillText(l, W / 2 + 8 * U + j2, y); ctx.fillStyle = '#FFFFFF'; ctx.fillText(l, W / 2, y); }
      else if (p.mat === 'neon') { ctx.shadowColor = p.acc; ctx.shadowBlur = 40 * U * (.8 + .2 * Math.sin(k.t * 12)); ctx.lineWidth = 6 * U; ctx.strokeStyle = p.acc; ctx.strokeText(l, W / 2, y); ctx.shadowBlur = 12 * U; ctx.fillStyle = '#FFFFFF'; ctx.fillText(l, W / 2, y); }
      else if (p.mat === 'outline') { ctx.lineWidth = 5 * U; ctx.strokeStyle = '#FFFFFF'; ctx.strokeText(l, W / 2, y); ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - w / 2, y - s, w * E.io3((k.t - .2) / .8), s * 1.2); ctx.clip(); ctx.fillStyle = p.acc; ctx.fillText(l, W / 2, y); ctx.restore(); }
      else { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 24 * U; ctx.shadowOffsetY = 10 * U; ctx.fillStyle = paintMaterial(ctx, p.mat, W / 2, y, w, s, k.t, p.acc); ctx.fillText(l, W / 2, y); ctx.shadowColor = 'transparent';
        if (p.mat === 'chrome' || p.mat === 'gold') { const sx = W / 2 - w / 2 + (w + s) * clamp((k.t - .3) / .9) - s / 2; ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.restore(); ctx.save(); ctx.beginPath(); ctx.rect(sx, y - s, s * .35, s * 1.2); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText(l, W / 2, y); ctx.restore(); } }
      ctx.restore(); });
    ctx.restore();
  },
});
/* backdrop for scenes with no footage */
def('dr-bg', {
  name: 'Scene backdrop', cat: 'Graphic', dur: 0, desc: 'Moving brand-colour backdrop for scenes built from a prompt.',
  params: { a: P('color', '#101014', 'Colour 1'), b: P('color', '#2A1B5C', 'Colour 2'), c: P('color', '#FF5A1F', 'Glow') },
  bg(ctx, p, k, env) {
    const W = env.W, H = env.H, t = env.time; const g = ctx.createLinearGradient(0, 0, W * .3, H); g.addColorStop(0, p.a); g.addColorStop(1, p.b); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 3; i++) { const x = W * (.5 + .38 * Math.sin(t * .23 + i * 2.1)), y = H * (.5 + .36 * Math.cos(t * .17 + i * 1.7)), r = W * (.55 + .15 * i), rg = ctx.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, hexA(i === 1 ? p.c : p.b, .35)); rg.addColorStop(1, hexA(p.a, 0)); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H); }
    ctx.save(); ctx.globalAlpha = .06; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; const s = W / 12, o = (t * 12) % s; for (let x = -s + o; x < W; x += s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = -s + o; y < H; y += s) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } ctx.restore();
  },
});
/* pictures: web B-roll, screenshots, product shots */
const IMG = {}; function img(url) { if (!url) return null; let i = IMG[url]; if (!i) { i = IMG[url] = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.src = url; } return i.complete && i.naturalWidth ? i : null; }
function preload(urls) { return Promise.all(urls.filter(Boolean).map(u => new Promise(r => { const i = IMG[u] || (IMG[u] = Object.assign(new Image(), { crossOrigin: 'anonymous', src: u })); if (i.complete && i.naturalWidth) return r(); i.onload = r; i.onerror = r; setTimeout(r, 8000); }))); }
def('dr-pic', {
  name: 'Picture (B-roll / screenshot)', cat: 'Graphic', dur: 3, desc: 'Full-screen B-roll with a slow push, or a screenshot in a floating card.',
  params: { src: P('text', '', 'Image URL'), mode: P('select', 'full', 'Mode', { options: ['full', 'card', 'phone'] }), credit: P('text', '', 'Credit'), dim: P('range', .3, 'Darken', { min: 0, max: .8, step: .05 }), acc: P('color', '#FFD60A', 'Accent') },
  front(ctx, p, k, env) {
    const im = img(p.src); if (!im) return; const W = env.W, H = env.H, U = Math.min(W, H) / 1080, inn = E.out3(k.t / .4), out = 1 - E.in3((k.t - (k.d - .3)) / .3), a = Math.min(inn, out); if (a <= 0) return;
    const iw = im.naturalWidth, ih = im.naturalHeight; ctx.save(); ctx.globalAlpha = a;
    if (p.mode === 'full') { const z = 1.06 + .08 * clamp(k.t / Math.max(1, k.d)), s = Math.max(W / iw, H / ih) * z, dx = (W - iw * s) / 2 + Math.sin(hash(p.src)) * W * .03 * clamp(k.t / k.d); ctx.drawImage(im, dx, (H - ih * s) / 2, iw * s, ih * s); if (+p.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${+p.dim})`; ctx.fillRect(0, 0, W, H); } }
    else { const maxW = W * (p.mode === 'phone' ? .62 : .84), maxH = H * .56, s = Math.min(maxW / iw, maxH / ih), w = iw * s, h = ih * s, x = (W - w) / 2, y = H * .44 - h / 2 + (1 - inn) * H * .08, r = (p.mode === 'phone' ? 46 : 26) * U;
      ctx.translate(W / 2, y + h / 2); ctx.rotate((1 - inn) * -.06); ctx.scale(lerp(.9, 1, inn), lerp(.9, 1, inn)); ctx.translate(-W / 2, -(y + h / 2));
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 50 * U; ctx.shadowOffsetY = 24 * U; ctx.fillStyle = '#0b0b0c'; rr(ctx, x - 10 * U, y - 10 * U, w + 20 * U, h + 20 * U, r + 8 * U); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip(); const z = 1 + .04 * clamp(k.t / k.d); ctx.drawImage(im, x - w * (z - 1) / 2, y - h * (z - 1) / 2, w * z, h * z); ctx.restore(); }
    if (p.credit) { ctx.globalAlpha = a * .8; ctx.font = `600 ${Math.round(20 * U)}px "Inter"`; ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 6; ctx.fillText(p.credit.slice(0, 70), W - 24 * U, H - 24 * U); }
    ctx.restore();
  },
});
def('dr-cta', {
  name: 'Call to action', cat: 'Graphic', dur: 2.6, desc: 'Closing card with your call to action.',
  params: { text: P('text', 'Try it today', 'Text'), sub: P('text', '', 'Small line'), font: P('text', 'Anton', 'Font'), fg: P('color', '#FFFFFF', 'Text'), acc: P('color', '#FFD60A', 'Button') },
  top(ctx, p, k, env) {
    const W = env.W, H = env.H, U = Math.min(W, H) / 1080, e = E.out3(k.t / .5), f = (K && K.FONTS[p.font]) || { fam: 'Anton', wt: 400 }; ctx.save(); ctx.textAlign = 'center';
    if (p.sub) { ctx.globalAlpha = e; ctx.fillStyle = p.fg; ctx.font = `${f.wt} ${Math.round(120 * U)}px "${f.fam}"`; let s = 120 * U; while (s > 40 && ctx.measureText(p.sub.toUpperCase()).width > W * .86) { s -= 4; ctx.font = `${f.wt} ${Math.round(s)}px "${f.fam}"`; } ctx.fillText(p.sub.toUpperCase(), W / 2, H * .42 + (1 - e) * 40 * U); }
    const b = E.outBack((k.t - .25) / .5), bw = W * .66, bh = 130 * U, by = H * .52; if (b > 0) { ctx.globalAlpha = Math.min(1, b); ctx.translate(W / 2, by + bh / 2); ctx.scale(b, b); ctx.translate(-W / 2, -(by + bh / 2)); ctx.fillStyle = p.acc; rr(ctx, (W - bw) / 2, by, bw, bh, bh / 2); ctx.fill(); ctx.fillStyle = '#111'; ctx.font = `800 ${Math.round(56 * U)}px "Inter"`; ctx.fillText(p.text, W / 2, by + bh * .64); }
    ctx.restore();
  },
});

/* ---------- web B-roll: Openverse (openly licensed, no key) ---------- */
async function brollSearch(q, n = 12) {
  const u = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=${n}&license_type=commercial,modification&mature=false`;
  const r = await fetch(u); if (!r.ok) throw new Error('B-roll search is busy (' + r.status + ')'); const j = await r.json();
  return (j.results || []).filter(x => x.thumbnail).map(x => ({ id: x.id, url: x.thumbnail, w: x.width, h: x.height, title: x.title, credit: `${x.creator || 'Unknown'} · ${String(x.license || '').toUpperCase()} ${x.license_version || ''} · ${x.source || ''}`.trim(), page: x.foreign_landing_url }));
}
const NOUNISH = /^(?!(?:the|and|that|this|with|have|from|they|what|your|you|our|was|were|will|just|like|really|very|about|into|then|than|there|their|them|some|more|most|been|being|would|could|should|because|when|where|which|while|also|only|even|still|here|over|after|before|again|every|make|made|want|need|know|think|said|going|get|got|ask|not|can|for|all|but|its|it's|i'm|we're|don't)$)[a-z]{4,}$/;
const BSTOP = new Set('video videos launch title titles chrome neon gold glitch second seconds reel reels vertical captions caption create build turn short intro faster slower music style match pacing color colour product demo first make'.split(' '));
function brollQueries(text) { const ws = String(text).replace(/["“][^"”]*["”]/g, ' ').toLowerCase().replace(/[^a-z\s']/g, ' ').split(/\s+/).filter(w => NOUNISH.test(w) && !BSTOP.has(w)); const f = {}; ws.forEach(w => f[w] = (f[w] || 0) + 1); return Object.keys(f).sort((a, b) => f[b] - f[a] || b.length - a.length).slice(0, 3); }

/* ---------- voiceover on the device (Kokoro, ~90 MB once) ---------- */
let ttsP = null; const VOICES = [['af_heart', 'Heart (US, female)'], ['af_bella', 'Bella (US, female)'], ['am_michael', 'Michael (US, male)'], ['am_fenrir', 'Fenrir (US, male)'], ['bf_emma', 'Emma (UK, female)'], ['bm_george', 'George (UK, male)']];
async function tts(lines, voice, progress) {
  ttsP = ttsP || (async () => { const m = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm'); return m.KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'wasm', progress_callback: d => { if (d.status === 'progress' && d.total && progress) progress(d.loaded / d.total); } }); })();
  const t = await ttsP, out = [];
  for (let i = 0; i < lines.length; i++) { if (!lines[i].trim()) { out.push(null); continue; } const a = await t.generate(lines[i], { voice: voice || 'af_heart' }); out.push({ pcm: a.audio, sr: a.sampling_rate }); progress && progress(1, i + 1, lines.length); }
  return out;
}

/* ---------- best moments in a long recording ---------- */
function bestMoments(words, o = {}) {
  const min = o.min || 20, max = o.max || 60, n = o.n || 5; if (!words || words.length < 10) return [];
  const sents = []; let cur = null; words.forEach((w, i) => { const pv = words[i - 1]; if (!cur || (pv && (/[.!?]$/.test(pv.w) || w.s - pv.e > .7))) { cur = { s: w.s, e: w.e, words: [], i0: i }; sents.push(cur); } cur.words.push(w); cur.e = w.e; cur.i1 = i; });
  sents.forEach(s => { const t = s.words.map(w => w.w).join(' '), l = t.toLowerCase(); s.text = t; s.score = (/\?$/.test(t) ? 1.2 : 0) + (/\d/.test(t) ? 1.4 : 0) + (/\b(secret|mistake|never|always|truth|biggest|best|worst|how to|why|here's|stop|nobody|everyone|actually|changed|learned)\b/.test(l) ? 1.6 : 0) + (/\b(i|you)\b/.test(l) ? .3 : 0) + Math.min(1, s.words.length / 14) - (/\b(um|uh|like|you know|sort of|kind of)\b/.test(l) ? .6 : 0); s.rate = s.words.length / Math.max(.5, s.e - s.s); });
  const cands = [];
  for (let a = 0; a < sents.length; a++) { let sc = 0, rate = 0; for (let b = a; b < sents.length; b++) { const d = sents[b].e - sents[a].s; if (d > max) break; sc += sents[b].score; rate += sents[b].rate; if (d >= min) { const hook = sents[a].score * 1.6, end = /[.!]$/.test(sents[b].text) ? .8 : 0; cands.push({ s: sents[a].s, e: sents[b].e, i0: sents[a].i0, i1: sents[b].i1, score: (sc / (b - a + 1)) * 2 + hook + end + Math.min(1.5, rate / (b - a + 1) / 3), hook: sents[a].text, text: sents.slice(a, b + 1).map(x => x.text).join(' ') }); } } }
  cands.sort((x, y) => y.score - x.score); const out = []; for (const c of cands) { if (out.some(o2 => c.s < o2.e && c.e > o2.s)) continue; out.push(c); if (out.length >= n) break; } return out.sort((x, y) => x.s - y.s);
}

/* ---------- timeline export for editing apps ---------- */
function tc(sec, fps) { const f = Math.round(sec * fps), ff = f % fps, s = Math.floor(f / fps), hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60, z = n => String(n).padStart(2, '0'); return `${z(hh)}:${z(mm)}:${z(ss)}:${z(ff)}`; }
function edl(segs, o) {
  const fps = o.fps || 30, L = [`TITLE: ${o.title || 'Reelsmith edit'}`, 'FCM: NON-DROP FRAME', '']; let n = 1;
  for (const g of segs) { const reel = (g.reel || g.name).replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_]/g, '_').slice(0, 8).toUpperCase() || 'AX', len = g.out - g.in, ev = String(n++).padStart(3, '0');
    L.push(`${ev}  ${reel.padEnd(8)} AA/V  C        ${tc(g.in, fps)} ${tc(g.out, fps)} ${tc(g.start, fps)} ${tc(g.start + len, fps)}`, `* FROM CLIP NAME: ${g.name}`, ''); }
  return L.join('\n');
}
function fcpxml(segs, o) {
  const fps = o.fps || 30, W = o.W || 1080, H = o.H || 1920, fd = `100/${fps * 100}s`, r = s => `${Math.round(s * fps) * 100}/${fps * 100}s`, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const assets = [...new Map(segs.map(g => [g.name, g])).values()].map((g, i) => ({ id: 'r' + (i + 2), name: g.name, dur: g.mediaDur || 3600, img: g.type === 'image' }));
  const aid = n => assets.find(a => a.name === n).id, total = segs.reduce((m, g) => Math.max(m, g.start + (g.out - g.in)), 0);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE fcpxml>\n<fcpxml version="1.9">\n  <resources>\n    <format id="r1" frameDuration="${fd}" width="${W}" height="${H}" colorSpace="1-1-1 (Rec. 709)"/>\n${assets.map(a => `    <asset id="${a.id}" name="${esc(a.name)}" start="0s" duration="${r(a.dur)}" hasVideo="1" ${a.img ? '' : 'hasAudio="1" audioSources="1" audioChannels="2" '}format="r1">\n      <media-rep kind="original-media" src="./sources/${encodeURI(a.name)}"/>\n    </asset>`).join('\n')}\n  </resources>\n  <library>\n    <event name="Reelsmith">\n      <project name="${esc(o.title || 'Reelsmith edit')}">\n        <sequence format="r1" duration="${r(total)}" tcStart="0s" tcFormat="NDF" audioLayout="stereo" audioRate="48k">\n          <spine>\n${segs.map(g => `            <asset-clip ref="${aid(g.name)}" name="${esc(g.name)}" offset="${r(g.start)}" start="${r(g.in)}" duration="${r(g.out - g.in)}" format="r1"/>`).join('\n')}\n          </spine>\n        </sequence>\n      </project>\n    </event>\n  </library>\n</fcpxml>\n`;
}

G.Director = { MOODS, moodFromText, score, wav, writeScript, voiceLines, subjectOf, lengthOf, MATERIALS, materialOf, brollSearch, brollQueries, preload, VOICES, tts, bestMoments, edl, fcpxml };
})(typeof window !== 'undefined' ? window : self);
