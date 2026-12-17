/* Reelsmith — sound effects.
   Built-in sounds are synthesised here (no files). Your own sound pack (a folder of .mp3/.wav, one sub-folder per group)
   is imported once and kept in this browser only (IndexedDB), never uploaded.
   Auto sounds: each effect gets a fitting sound where it starts (whoosh on zooms and cuts, shutter on freeze frames …). */
(function (G) {
  'use strict';
  const SR = 48000, DB = 'reelsmith-sounds', ST = 'sounds';
  /* ---------- which kind of sound each effect gets ---------- */
  const KIND_OF = {};
  const put = (kind, ids) => ids.split(/\s+/).filter(Boolean).forEach(id => { KIND_OF[id] = kind; });
  put('whoosh', 'punch-in zoom-blur whip-pan swipe spin-cut zoom-through zoom-rush card-flip door-split stripes iris shutter light-leak focus-pull blade-slice flash ' +
    'vx-zoomthru vx-italic-whip vx-card-fan vx-toss vx-carousel carousel-spin orbit-ring vx-media-orbit vx-image-trail blow-away');
  put('whoosh', 'dip behind-me lower-third chapter-card quote-card text-box magnifier vx-serif-behind vx-steps vx-split-blocks vx-behind-outline vx-extended vx-keyword vx-gradient-word ' +
    'vx-numbered vx-red-bar vx-num-list vx-top3 vx-pullquote vx-swoosh vx-ticker vx-flipboard vx-tapes vx-scene-pastel vx-scene-circle vx-scene-blueprint vx-scene-orb vx-scene-glass ' +
    'vx-scene-funnel vx-scene-mindmap vx-scene-radar vx-scene-versus vx-scene-window vx-scene-phone vx-scene-wordwall vx-scene-spotlight post-wall day-dial led-sign');
  put('pop', 'marker sketch-words vx-highlighter vx-dash voice-note');
  put('click', 'date-stamp');
  put('hit', 'impact-shake impact-frame slam-title word-stack ink-impact vx-stamp vx-stack vx-tumble vx-scene-impact vx-poster layer-explode vx-big-number');
  put('riser', 'dolly-zoom rabbit-hole letter-dive dot-reveal rack-focus');
  put('shutter', 'freeze-sticker polaroid pop-out magazine-cover front-page vx-scene-photos clone-row');
  put('pop', 'picture-pop comment-drop vx-sticky vx-bubbles vx-orbit-pills head-stack glass-widgets vx-starburst circle-mark vx-circled vx-word-cloud vx-tape-labels vx-labelmaker');
  put('message', 'notification imessage-stack vx-chat vx-notifs');
  put('click', 'cta-button live-cursor select-resize vx-checkoff checklist tier-list');
  put('typing', 'type-on predict-keys vx-terminal vx-search code-body');
  put('count', 'number-roll vx-counter bar-chart');
  put('cash', 'money-frame engraved-note');
  put('glitch', 'glitch vx-glitch pixelate');
  put('rewind', 'vhs-rewind');
  put('paper', 'paper-tear vx-scene-paper vx-scene-notebook');
  put('party', 'confetti');
  const STICKER_KIND = { notification: 'message', imessage: 'message', button: 'click', tap: 'click', checklist: 'click', price: 'cash', stat: 'count', countdown: 'count', timer: 'count' };
  function kindOf(f) {
    if (!f || !f.type) return null;
    if (f.type.startsWith('st-')) return STICKER_KIND[f.type.slice(3)] || 'pop';
    return KIND_OF[f.type] || null;
  }
  /* sound pack names to use for each kind (first one found wins; several rotate for variety) */
  const PICKS = {
    whoosh: ['Whoosh 1', 'Fast whoosh', 'Whoosh 2', 'Clean swoosh', 'Whoosh 3', 'Fast whoosh 2', 'Whoosh 4'], hit: ['Impact', 'Punch', 'Grand hit', 'Boom 2'],
    riser: ['Suction riser', 'Power up', 'Build-up'], shutter: ['Camera shutter', 'Shutter click', 'Camera snap'], pop: ['Pop', 'Pop 2', 'Bloop', 'Suction pop'],
    message: ['Message', 'Ding'], click: ['Mouse click', 'Click', 'Mouse click 3'], typing: ['Keyboard typing'], count: ['Digital count'], countEnd: ['Ding', 'Correct'],
    cash: ['Cash ting', 'Ka-ching'], glitch: ['Glitch', 'Glitch 3', 'Glitch 1'], rewind: ['Tape rewind', 'Rewind'], paper: ['Paper rip', 'Page flip'], party: ['Party horn', 'Kids yay'],
  };
  const VOL = { whoosh: .45, hit: .6, riser: .5, shutter: .6, pop: .5, message: .5, click: .55, typing: .35, count: .35, countEnd: .5, cash: .55, glitch: .45, rewind: .45, paper: .5, party: .5 };

  /* ---------- built-in sounds, synthesised ---------- */
  const BUILT = [['whoosh', 'Simple whoosh', .55], ['hit', 'Simple boom', 1.2], ['riser', 'Simple riser', 1.2], ['shutter', 'Simple shutter', .3], ['pop', 'Simple pop', .18],
    ['message', 'Simple ding', 1.1], ['click', 'Simple click', .06], ['typing', 'Simple typing', 1.2], ['count', 'Simple ticks', .3], ['countEnd', 'Simple chime', 1.1],
    ['cash', 'Simple cash', .9], ['glitch', 'Simple glitch', .5], ['rewind', 'Simple rewind', .8], ['paper', 'Simple paper rip', .35], ['party', 'Simple party', 1]];
  const bufCache = {};
  async function synth(kind) {
    const spec = BUILT.find(b => b[0] === kind); if (!spec) return null; const len = spec[2];
    const ctx = new OfflineAudioContext(2, Math.ceil(len * SR), SR), out = ctx.createGain(); out.connect(ctx.destination);
    const noise = (sec = len) => { const b = ctx.createBuffer(1, Math.ceil(sec * SR), SR), d = b.getChannelData(0); let s = 11; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } const n = ctx.createBufferSource(); n.buffer = b; return n; };
    const tone = (f, t0, dur, a, type = 'sine') => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(a, t0 + .004); g.gain.exponentialRampToValueAtTime(.001, t0 + dur); o.connect(g).connect(out); o.start(t0); o.stop(t0 + dur + .02); };
    const tick = (t0, hp = 2500, a = 1, d = .04) => { const n = noise(d + .02), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = hp; g.gain.setValueAtTime(a, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d); n.connect(f).connect(g).connect(out); n.start(t0); };
    if (kind === 'whoosh' || kind === 'rewind') {
      const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(), pan = ctx.createStereoPanner(); f.type = 'bandpass'; f.Q.value = kind === 'rewind' ? 6 : 1.2;
      if (kind === 'rewind') { f.frequency.setValueAtTime(3000, 0); f.frequency.exponentialRampToValueAtTime(500, len); for (let t = 0; t < len; t += .05) tick(t, 4000, .15, .02); }
      else { f.frequency.setValueAtTime(300, 0); f.frequency.exponentialRampToValueAtTime(4200, len * .55); f.frequency.exponentialRampToValueAtTime(800, len); }
      g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(.9, len * .45); g.gain.exponentialRampToValueAtTime(.001, len); pan.pan.setValueAtTime(-.6, 0); pan.pan.linearRampToValueAtTime(.6, len);
      n.connect(f).connect(pan).connect(g).connect(out); n.start();
    } else if (kind === 'hit') {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, 0); o.frequency.exponentialRampToValueAtTime(38, .6); g.gain.setValueAtTime(1, 0); g.gain.exponentialRampToValueAtTime(.001, len); o.connect(g).connect(out); o.start();
      const n = noise(.3), f = ctx.createBiquadFilter(), gn = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 900; gn.gain.setValueAtTime(.6, 0); gn.gain.exponentialRampToValueAtTime(.001, .25); n.connect(f).connect(gn).connect(out); n.start();
    } else if (kind === 'riser') {
      const o = ctx.createOscillator(), n = noise(), f = ctx.createBiquadFilter(), gn = ctx.createGain(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(180, 0); o.frequency.exponentialRampToValueAtTime(1400, len);
      f.type = 'lowpass'; f.frequency.setValueAtTime(400, 0); f.frequency.exponentialRampToValueAtTime(8000, len); gn.gain.value = .25; g.gain.setValueAtTime(.001, 0); g.gain.exponentialRampToValueAtTime(.55, len * .95); g.gain.linearRampToValueAtTime(0, len);
      o.connect(f); n.connect(gn).connect(f); f.connect(g).connect(out); o.start(); n.start();
    } else if (kind === 'shutter') { tick(0, 1800, 1, .05); tick(.09, 2600, .8, .06); tone(180, 0, .05, .3, 'square'); }
    else if (kind === 'pop') { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(900, 0); o.frequency.exponentialRampToValueAtTime(260, .12); g.gain.setValueAtTime(.9, 0); g.gain.exponentialRampToValueAtTime(.001, len); o.connect(g).connect(out); o.start(); }
    else if (kind === 'message' || kind === 'countEnd') { const base = kind === 'message' ? 1318 : 1568; [[base, .55], [base * 2, .22], [base * 3, .1]].forEach(([f, a]) => tone(f, 0, len, a)); if (kind === 'message') [[base * 1.5, .4]].forEach(([f, a]) => tone(f, .12, len - .12, a)); }
    else if (kind === 'click') tick(0, 2500, 1, .05);
    else if (kind === 'typing') { let s = 3; for (let t = 0; t < len - .05; ) { s = (s * 16807) % 2147483647; tick(t, 2000 + (s % 2000), .55 + (s % 40) / 100, .03); t += .07 + (s % 90) / 1000; } }
    else if (kind === 'count') { for (let j = 0; j < 4; j++) tone(2200, j * .07, .03, .25, 'square'); }
    else if (kind === 'cash') { tick(0, 3000, .8, .05); tone(2637, .06, .8, .4); tone(3951, .06, .7, .2); tone(1975, .1, .6, .25); }
    else if (kind === 'glitch') { let s = 5; for (let t = 0; t < len; t += .045) { s = (s * 16807) % 2147483647; if (s % 3) tone(200 + (s % 1800), t, .035, .25, 'square'); else tick(t, 800, .5, .03); } }
    else if (kind === 'paper') { const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 1500; g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(.8, .03); g.gain.exponentialRampToValueAtTime(.001, len); n.connect(f).connect(g).connect(out); n.start(); }
    else if (kind === 'party') { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * .08, .5, .3, 'triangle')); }
    return ctx.startRendering();
  }

  /* ---------- your sound pack, stored in this browser ---------- */
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'name' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = async (mode, fn) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction(ST, mode), s = t.objectStore(ST), out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }); };
  let packList = null;   // [{name, cat, note}] — sounds you added yourself
  let bundled = [];
  let external = [];      // sounds from your connected asset folder: [{name, cat, get()}]       // the sound pack that ships with the app (sfx/index.json)
  const bundledReady = (typeof fetch !== 'undefined' && typeof location !== 'undefined' && /^https?:/.test(location.protocol))
    ? fetch('sfx/index.json').then(r => r.ok ? r.json() : []).then(j => { bundled = Array.isArray(j) ? j : []; return bundled; }).catch(() => [])
    : Promise.resolve([]);
  async function loadPackList() {
    try { const all = await tx('readonly', s => s.getAll()); packList = all.map(x => ({ name: x.name, cat: x.cat, note: x.note || '', blob: x.blob })); }
    catch (e) { packList = []; }
    return packList;
  }
  /* files from a folder pick: "<pack>/<Group>/<Name>.mp3" (sounds.json, if present, supplies groups and notes) */
  async function importFiles(files, onProgress) {
    files = [...files]; let meta = {};
    const js = files.find(f => /(^|\/)sounds\.json$/i.test(f.webkitRelativePath || f.name));
    if (js) { try { for (const s of JSON.parse(await js.text())) meta[s.file.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase()] = s; } catch (e) {} }
    const aud = files.filter(f => /\.(mp3|wav|m4a|aac|ogg|flac|webm)$/i.test(f.name)); let n = 0;
    for (const f of aud) {
      const name = f.name.replace(/\.[^.]+$/, '').trim(), parts = (f.webkitRelativePath || '').split('/'), m = meta[name.toLowerCase()] || {};
      const cat = m.category || (parts.length > 2 ? parts[parts.length - 2] : 'My sounds');
      await tx('readwrite', s => s.put({ name, cat, note: m.note || '', blob: f }));
      delete bufCache['p:' + name]; n++; onProgress && onProgress(n, aud.length);
    }
    await loadPackList(); return n;
  }
  async function clearPack() { await tx('readwrite', s => s.clear()); for (const k of Object.keys(bufCache)) if (k.startsWith('p:')) delete bufCache[k]; await loadPackList(); }

  /* ---------- names, buffers, auto sounds ---------- */
  const builtinName = kind => (BUILT.find(b => b[0] === kind) || [])[1];
  function list() {
    const mine = (packList || []).map(p => ({ name: p.name, cat: p.cat, note: p.note, mine: true })), seen = new Set(mine.map(p => p.name.toLowerCase()));
    const ship = bundled.filter(b => !seen.has(b.name.toLowerCase())).map(b => ({ name: b.name, cat: b.cat }));
    const base = ship.length ? [] : BUILT.map(([kind, name]) => ({ name, cat: 'Built-in', kind, builtin: true }));   // simple sounds only until the pack loads
    const ext = external.filter(e => !seen.has(e.name.toLowerCase())).map(e => ({ name: e.name, cat: 'Your folder · ' + e.cat, mine: true }));
    return [...base, ...ship, ...mine, ...ext];
  }
  const lc = n => String(n).toLowerCase();
  const has = name => (packList || []).some(p => lc(p.name) === lc(name)) || bundled.some(b => lc(b.name) === lc(name)) || external.some(e => lc(e.name) === lc(name));
  let actx = null;
  async function buffer(name) {
    const b = BUILT.find(x => x[1].toLowerCase() === String(name).toLowerCase());
    if (b) return bufCache['b:' + b[0]] || (bufCache['b:' + b[0]] = await synth(b[0]));
    actx = actx || new OfflineAudioContext(2, 1, SR);
    const p = (packList || []).find(x => lc(x.name) === lc(name));
    if (p) {
      if (bufCache['p:' + p.name]) return bufCache['p:' + p.name];
      try { return (bufCache['p:' + p.name] = await actx.decodeAudioData(await p.blob.arrayBuffer())); } catch (e) { return null; }
    }
    const ex = !bundled.some(x => lc(x.name) === lc(name)) && external.find(x => lc(x.name) === lc(name));
    if (ex) { if (bufCache['e:' + ex.name]) return bufCache['e:' + ex.name]; try { const f = await ex.get(); if (!f) return null; return (bufCache['e:' + ex.name] = await actx.decodeAudioData(await f.arrayBuffer())); } catch (e) { return null; } }
    const s = bundled.find(x => lc(x.name) === lc(name)); if (!s) return null;
    if (bufCache['s:' + s.name]) return bufCache['s:' + s.name];
    try { const ab = await (await fetch('sfx/' + s.file)).arrayBuffer(); return (bufCache['s:' + s.name] = await actx.decodeAudioData(ab)); } catch (e) { return null; }
  }
  /* the sound name for a kind: from your pack when it is imported, otherwise the built-in one */
  function pick(kind, i = 0) { const c = (PICKS[kind] || []).filter(has); return c.length ? c[i % c.length] : builtinName(kind); }
  /* auto sounds for a list of effects (times in seconds). Returns [{at, sound, vol, auto:true}] */
  function autoEvents(fxList, D) {
    const ev = [], used = {};
    for (const f of [...fxList].sort((a, b) => a.start - b.start)) {
      const kind = kindOf(f); if (!kind) continue; const n = used[kind] = (used[kind] || 0) + 1, len = Math.max(0, f.end - f.start);
      let at = f.start;
      const cat = f.cat || ((G.Reelsmith && G.Reelsmith.FX && G.Reelsmith.FX[f.type]) || {}).cat;
      if (kind === 'whoosh' && cat === 'Transition') at = f.start + len / 2 - .25;   // the whoosh peaks on the cut
      ev.push({ at, sound: pick(kind, n - 1), vol: VOL[kind], auto: true });
      if (kind === 'count') ev.push({ at: f.start + Math.min(1.4, len * .7), sound: pick('countEnd'), vol: VOL.countEnd, auto: true });
    }
    ev.sort((a, b) => a.at - b.at);
    return ev.filter((e, i) => e.at >= 0 && e.at < (D || 1e9) - .05 && !(i && e.at - ev[i - 1].at < .2));
  }
  if (typeof indexedDB !== 'undefined') loadPackList(); else packList = [];
  G.ReelSounds = { setExternal: l => { external = l || []; for (const k of Object.keys(bufCache)) if (k.startsWith('e:')) delete bufCache[k]; }, ready: bundledReady, list, buffer, importFiles, clearPack, loadPackList, autoEvents, kindOf, pick, PICKS, VOL, KIND_OF, STICKER_KIND, BUILT: BUILT.map(b => b[1]), BUILT_KIND: Object.fromEntries(BUILT.map(b => [b[1], b[0]])) };
})(typeof window !== 'undefined' ? window : globalThis);
