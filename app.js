'use strict';
/* Reelsmith editor — app logic */
const R = Reelsmith;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const ic = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const uid = p => p + '-' + Math.random().toString(36).slice(2, 8);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (t, ms = true) => { t = Math.max(0, Math.round(t * 1000) / 1000); const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + (ms ? s.toFixed(2).padStart(5, '0') : String(Math.floor(s)).padStart(2, '0')); };
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const CATCOL = { Preset: '#2fd6a3', Text: '#8b5cf6', Camera: '#06b6d4', Frame: '#f59e0b', Overlay: '#22c55e', Sticker: '#f472b6', Transition: '#ff1d67', Look: '#9ca3af' };
const CATICON = { Preset: 'cube', Text: 'type', Camera: 'film', Frame: 'image', Overlay: 'layers', Sticker: 'sticker', Transition: 'swap', Look: 'spark' };
const PALETTE = ['#FEBB22', '#8B7CFF', '#FF5C93', '#2ED3B7', '#ffffff', '#4F8BFF'];
const FILLERS = new Set(['um', 'uh', 'umm', 'uhh', 'erm', 'er', 'ah', 'hmm', 'mm', 'like', 'basically', 'literally', 'actually', 'so', 'you know', 'i mean', 'kinda', 'sort of']);
const STRONG_FILLERS = new Set(['um', 'uh', 'umm', 'uhh', 'erm', 'er', 'ah', 'hmm', 'mm']);
const PREVIEW_FPS = 30;

/* ================= STATE ================= */
let project = blankProject();
function blankProject() { return { v: 3, name: 'Untitled reel', accent: '#FEBB22', aspect: '9:16', fps: 30, words: [], fx: [], clips: [], media: {}, audio: { studio: false, strength: .85, enhance: true, normalize: true, duck: true, duckAmt: .7, fadeIn: .5, fadeOut: 1.5, loud: null, autoSfx: false, sfxVol: 1 }, sfx: [], markers: [], inP: null, outP: null, mix: {} }; }
const media = {};          // id → {file,url,type,el,probe,thumb,strip,peaks,audioBuf,clean:{}}
const clipEls = {};
let sel = null, curT = 0, playing = false, loop = false, snapOn = true, pxs = 60, tab = 'presets', fxCat = 'All', fxQuery = '';
let txSel = null;          // transcript selection [i0,i1]
const engine = new R.Engine($('#cv'));
const spd = c => c.speed || 1;
const clipLen = c => erLen(c);
const clipEnd = c => c.start + clipLen(c);
const duration = () => { const ends = project.clips.filter(c => c.track === 'video').map(clipEnd); return Math.max(1, ends.length ? Math.max(...ends) : 10); };
const fxDef = f => R.FX[f.type];

/* ================= HISTORY ================= */
let undoStack = [], redoStack = [], lastSnap = '';
function snapshot() { const { name, accent, aspect, size, fps, words, fx, clips, media: md, audio, markers, inP, outP, mix } = project; return JSON.stringify({ name, accent, aspect, size, fps, words, fx, clips, media: md, audio, markers, inP, outP, mix }); }
function commit() {
  const s = snapshot(); if (s === lastSnap) return;
  if (lastSnap) undoStack.push(lastSnap); if (undoStack.length > 150) undoStack.shift();
  redoStack = []; lastSnap = s; persist(); updateHistBtns(); scheduleMix();
}
function restore(s) { txSel = txFix = txBase = null; Object.assign(project, JSON.parse(s)); lastSnap = s; if (sel && !findSel()) sel = null; applyAspect(); engine.cache = {}; renderAll(); persist(); updateHistBtns(); scheduleMix(); seekTo(curT); }
function undo() { if (!undoStack.length) return; redoStack.push(lastSnap); restore(undoStack.pop()); toast('Undone'); }
function redo() { if (!redoStack.length) return; undoStack.push(lastSnap); restore(redoStack.pop()); toast('Redone'); }
function updateHistBtns() { $('#bUndo').disabled = !undoStack.length; $('#bRedo').disabled = !redoStack.length; }
let persistT; function persist() { $('#saved').textContent = 'Saving…'; clearTimeout(persistT); persistT = setTimeout(() => { const s = snapshot(); if (project.clips.length || project.fx.length || project.words.length) LS.set('reelsmith.v3', s); $('#saved').textContent = 'Saved'; }, 300); }
function showResume() {
  const b = $('#bResume'); if (!b) return; let j = null; try { j = JSON.parse(LS.get('reelsmith.last') || 'null'); } catch (e) {}
  const has = j && ((j.clips || []).length || (j.fx || []).length); b.hidden = !has; if (!has) return;
  b.innerHTML = `${ic('undo')}Resume “${esc(j.name || 'last edit')}”<em>${(j.fx || []).length} effects · ${(j.clips || []).length} clips</em>`;
  b.onclick = () => { Object.assign(project, blankProject(), j); project.audio = Object.assign(blankProject().audio, j.audio || {}); applyAspect(); lastSnap = snapshot(); undoStack = []; redoStack = []; updateHistBtns(); engine.cache = {}; renderAll(); seekTo(0); toast('Last edit restored — re-add your media files to relink them', 4000); };
}

/* ================= TOAST / MODAL ================= */
function toast(m, ms = 2200, action) {
  const t = $('#toast'); t.innerHTML = esc(m) + (action ? ` <button>${esc(action.label)}</button>` : '');
  if (action) t.querySelector('button').onclick = () => { action.fn(); t.classList.remove('on'); };
  t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms);
}
function modal(html) { $('#modal').classList.toggle('on', !!html); $('#mbox').classList.remove('palbox', 'xbox', 'bldbox'); $('#mbox').style.maxWidth = ''; if (html) $('#mbox').innerHTML = html; }
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal' && !busy) modal(); });
let busy = false;

/* ================= ASPECT ================= */
let PH, PHM;
function makePlaceholder() {
  const W = R.W, H = R.H; PH = new OffscreenCanvas(W, H); PHM = new OffscreenCanvas(W, H);
  const x = PH.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a3a46'); g.addColorStop(1, '#141418'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const y = PHM.getContext('2d'), U = Math.min(W, H) / 1080;
  for (const c of [x, y]) { c.fillStyle = c === x ? '#5d5d6b' : '#fff'; c.beginPath(); c.arc(W / 2, H * .38, 175 * U, 0, 7); c.fill(); c.beginPath(); c.ellipse(W / 2, H * .38 + 660 * U, 400 * U, 430 * U, 0, 0, 7); c.fill(); }
}
function applyAspect() {
  const [w, h] = project.aspect === 'custom' && project.size ? project.size : (R.ASPECTS[project.aspect] || R.ASPECTS['9:16']); R.setSize(w, h); const rb = $('#ratioBtn'); if (rb) rb.innerHTML = `${ratioIcon(w, h)}<b>${w}×${h}</b><span>${project.aspect === 'custom' ? 'Custom' : project.aspect}</span>${ic('right').replace('class="i"', 'class="i" style="width:13px;height:13px;transform:rotate(90deg)"')}`; const aq = $('#bAspectQ'); if (aq) aq.textContent = project.aspect === 'custom' ? w + '×' + h : project.aspect;

  makePlaceholder(); fitStage(); 
  $('#bSafe').style.display = project.aspect === '9:16' ? '' : 'none'; if (project.aspect !== '9:16') { $('#safe').classList.remove('on'); $('#bSafe').classList.remove('on'); }
  thumbSrcKey = ''; engine.cache = {};
}
function fitStage() { const wrap = $('#stageWrap'), st = $('#stage'), cs = getComputedStyle(wrap), aw = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ah = wrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), r = R.W / R.H; let w = aw, h = aw / r; if (h > ah) { h = ah; w = ah * r; } st.style.width = Math.max(50, w) + 'px'; st.style.height = Math.max(50, h) + 'px';
  const dpr = Math.min(2, window.devicePixelRatio || 1), cv = $('#cv'), cw = Math.min(R.W, Math.round(Math.max(50, w) * dpr)), ch = Math.round(cw * R.H / R.W); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; if (typeof draw === 'function' && engine.project) try { draw(); } catch (e) {} } }
const ASPECT_GROUPS = [['Instagram', [['9:16', 'Reels & Stories'], ['4:5', 'Feed portrait'], ['3:4', 'Profile grid'], ['1:1', 'Square post'], ['1.91:1', 'Feed landscape']]], ['Video', [['16:9', 'YouTube · widescreen'], ['4:3', 'Classic'], ['21:9', 'Cinema'], ['2:1', 'Univisium']]], ['Other', [['2:3', 'Pinterest · poster'], ['9:21', 'Tall banner']]]];
function aspectName(a) { for (const [, l] of ASPECT_GROUPS) for (const [k, n] of l) if (k === a) return n; return a === 'custom' ? 'Custom size' : ''; }
function ratioIcon(w, h) { const s = 13 / Math.max(w, h); return `<i style="width:${Math.max(4, w * s)}px;height:${Math.max(4, h * s)}px"></i>`; }
function setAspect(a, size) { project.aspect = a; if (size) project.size = size; applyAspect(); commit(); renderAll(); seekTo(curT); toast(`Canvas set to ${a === 'custom' ? size.join('×') : a}`); }
$('#ratio').onclick = e => {
  e.stopPropagation(); const m = $('#ratioMenu'); if (m.classList.contains('on')) return m.classList.remove('on');
  m.innerHTML = ASPECT_GROUPS.map(([g, l]) => `<div class="rmg">${g}</div>` + l.map(([k, n]) => { const [w, h] = R.ASPECTS[k]; return `<button data-r="${k}" class="${project.aspect === k ? 'on' : ''}">${ratioIcon(w, h)}<b>${k}</b><span>${n}</span><em>${w}×${h}</em></button>`; }).join('')).join('') + `<div class="rmg">Custom</div><div class="rmc"><input type="number" id="cuW" value="${R.W}" min="200" max="4096" aria-label="Width"><span>×</span><input type="number" id="cuH" value="${R.H}" min="200" max="4096" aria-label="Height"><button class="btn" id="cuGo">Set</button></div>`;
  m.classList.add('on');
  m.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { m.classList.remove('on'); if (b.dataset.r !== project.aspect) setAspect(b.dataset.r); });
  $('#cuGo').onclick = () => { const w = clamp(Math.round(+$('#cuW').value / 2) * 2, 200, 4096), h = clamp(Math.round(+$('#cuH').value / 2) * 2, 200, 4096); m.classList.remove('on'); setAspect('custom', [w, h]); };
  m.onclick = ev => ev.stopPropagation();
};
document.addEventListener('click', () => $('#ratioMenu')?.classList.remove('on'));

/* ================= MEDIA ================= */
function kindOf(file) { return file.type.startsWith('video') ? 'video' : file.type.startsWith('image') ? 'image' : file.type.startsWith('audio') ? 'audio' : /\.(mp4|mov|webm|m4v)$/i.test(file.name) ? 'video' : /\.(mp3|wav|m4a|aac|ogg)$/i.test(file.name) ? 'audio' : null; }
async function importFiles(files, opts = {}) {
  const ids = []; if (files.length > 1) toast(`Adding ${files.length} files…`, 6000);
  for (const file of files) {
    const type = kindOf(file); if (!type) { toast(`${file.name}: unsupported file`); continue; }
    const gone = !opts.relinkId && Object.keys(project.media).find(k => !media[k] && project.media[k].name === file.name && project.media[k].type === type);
    const id = opts.relinkId || gone || uid(type[0]);
    try { await loadMedia(id, file, type); ids.push(id); } catch (e) { toast(`${file.name}: ${e.message}`, 3500); }
  }
  if (tab === 'media') renderLeft(); return ids;
}
async function loadMedia(id, file, type) {
  const m = media[id] = { file, type, url: URL.createObjectURL(file), clean: {} };
  if (type === 'image') { m.el = await createImageBitmap(file); m.w = m.el.width; m.h = m.el.height; m.duration = 4; m.thumb = thumbOf(m.el, m.w, m.h); }
  else {
    const el = document.createElement(type === 'audio' ? 'audio' : 'video'); el.preload = 'auto'; el.playsInline = true; el.muted = true; el.src = m.url;
    await new Promise((res, rej) => { el.onloadedmetadata = res; el.onerror = () => rej(new Error('cannot be opened in this browser')); });
    if (!isFinite(el.duration)) await new Promise(r => { const ok = () => { if (isFinite(el.duration)) { el.removeEventListener('durationchange', ok); r(); } }; el.addEventListener('durationchange', ok); el.currentTime = 1e7; setTimeout(r, 4000); });   // recordings often don't store their length: jumping to the end reveals it
    if (!isFinite(el.duration) || !el.duration) throw new Error('has no readable length. Convert it to MP4 first');
    m.duration = el.duration; m.w = el.videoWidth || 0; m.h = el.videoHeight || 0; m.probe = el;
    if (type === 'video') { await seekEl(el, Math.min(.5, m.duration / 3)); m.thumb = thumbOf(el, m.w, m.h); makeStrip(id); }
  }
  project.media[id] = { name: file.name, type, duration: +m.duration.toFixed(3), w: m.w, h: m.h };
  if (type !== 'image') decodeAudio(id);
  for (const c of project.clips) if (c.media === id) delete clipEls[c.id];
}
function thumbOf(src, w, h) { const c = document.createElement('canvas'); c.width = 240; c.height = 320; const x = c.getContext('2d'); const s = Math.max(240 / w, 320 / h); x.drawImage(src, (240 - w * s) / 2, (320 - h * s) / 2, w * s, h * s); return c; }
function seekEl(el, t) { return new Promise(r => { if (Math.abs(el.currentTime - t) < .0005 && el.readyState >= 2) return r(); const done = () => { el.removeEventListener('seeked', done); r(); }; el.addEventListener('seeked', done); el.currentTime = t; setTimeout(done, 1500); }); }
async function makeStrip(id) {
  const m = media[id], el = document.createElement('video'); el.muted = true; el.src = m.url; await new Promise(r => el.onloadeddata = r);
  const n = Math.min(30, Math.max(6, Math.ceil(m.duration / 1.2))); m.strip = [];
  for (let i = 0; i < n; i++) { await seekEl(el, (i + .5) / n * m.duration); const c = document.createElement('canvas'); c.width = 54; c.height = 96; const x = c.getContext('2d'); const s = Math.max(54 / m.w, 96 / m.h); x.drawImage(el, (54 - m.w * s) / 2, (96 - m.h * s) / 2, m.w * s, m.h * s); m.strip.push(c); }
  await seekEl(el, m.duration * .3); const pw = 540, ph2 = Math.round(540 * m.h / m.w); m.poster = Object.assign(document.createElement('canvas'), { width: pw, height: ph2 }); m.poster.getContext('2d').drawImage(el, 0, 0, pw, ph2);
  el.removeAttribute('src'); el.load(); posterMask(id); renderTimeline(); thumbSrcKey = ''; if (tab === 'effects' || tab === 'transitions' || tab === 'captions') renderLeft();
}
async function posterMask(id) {
  const m = media[id]; for (let i = 0; i < 60 && !segReady; i++) await new Promise(r => setTimeout(r, 250)); if (!segReady || !m.poster) return;
  while (segBusy) await new Promise(r => setTimeout(r, 30)); segBusy = true;
  try { await segment(m.poster); m.posterMask = Object.assign(document.createElement('canvas'), { width: m.poster.width, height: m.poster.height }); m.posterMask.getContext('2d').drawImage(maskC, 0, 0, m.poster.width, m.poster.height); } finally { segBusy = false; maskFresh = false; }
  thumbSrcKey = ''; for (const k in capThumbs) delete capThumbs[k]; if (tab === 'effects' || tab === 'transitions' || tab === 'captions') renderLeft(); if (!playing) seekTo(curT);
}
async function decodeAudio(id) {
  const m = media[id];
  try {
    const ac = new OfflineAudioContext(1, 48000, 48000); m.audioBuf = await ac.decodeAudioData(await m.file.arrayBuffer());
    const d = m.audioBuf.getChannelData(0), per = Math.max(1, Math.floor(m.audioBuf.sampleRate / 50)), n = Math.floor(d.length / per), p = new Float32Array(n);
    let mx = 1e-6; for (let i = 0; i < n; i++) { let a = 0; for (let j = i * per; j < (i + 1) * per; j += 4) a = Math.max(a, Math.abs(d[j])); p[i] = a; mx = Math.max(mx, a); }
    for (let i = 0; i < n; i++) p[i] /= mx; m.peaks = p; renderTimeline(); scheduleMix();
  } catch (e) { m.audioBuf = null; }
}
function clipEl(c) {
  if (clipEls[c.id]) return clipEls[c.id]; const m = media[c.media]; if (!m) return null;
  if (m.type === 'image') return (clipEls[c.id] = m.el);
  const el = document.createElement(m.type === 'audio' ? 'audio' : 'video'); el.preload = 'auto'; el.playsInline = true; el.src = m.url; el.muted = true;
  return (clipEls[c.id] = el);
}

/* ================= SEGMENTATION ================= */
let seg = null, segReady = false, segBusy = false, maskC = new OffscreenCanvas(16, 16), maskFresh = false;
let segInit = null;
function initSeg() { return segInit || (segInit = initSeg0()); }
async function initSeg0() {
  $('#segst').className = 'busy'; $('#segst span').textContent = 'Loading person cut-out…';
  try {
    seg = new SelfieSegmentation({ locateFile: f => 'vendor/seg/' + ({ 'selfie_segmentation.binarypb': 'graph.png', 'selfie_segmentation.tflite': 'model.png', 'selfie_segmentation_solution_simd_wasm_bin.data': 'simd-data.txt' }[f] || f) });
    seg.setOptions({ modelSelection: 0 });
    seg.onResults(r => { const im = r.image, w = im.videoWidth || im.width, h = im.videoHeight || im.height; if (maskC.width !== w || maskC.height !== h) maskC = new OffscreenCanvas(w, h); const x = maskC.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(r.segmentationMask, 0, 0, w, h); maskFresh = true; });
    await seg.initialize(); segReady = true; $('#segst').className = 'ok'; $('#segst span').textContent = window.ReelsmithSeg === 'hd' ? 'HD person cut-out ready' : 'Person cut-out ready'; if (sel === null && typeof renderInsp === 'function') renderInsp();
  } catch (e) { console.warn(e); $('#segst').className = 'err'; $('#segst span').textContent = 'Person cut-out unavailable here — other effects still work'; }
}
let SEGFX = null, SEGN = 0, lastSeg = 0;
function segFx() { const ks = Object.keys(R.FX); if (!SEGFX || ks.length !== SEGN) { SEGN = ks.length; SEGFX = new Set(ks.filter(k => { const d = R.FX[k]; return !!d.mask || Object.values(d).some(v => typeof v === 'function' && /needPerson|\.head\b|headCam|env\.mask|\bmask\b/.test(v.toString())); })); } return SEGFX; }
/* person cut-out costs ~8–10 ms a frame, so it only runs when an effect near the playhead uses the person or the face */
function needSeg(t) { const S = segFx(), n = project.fx.some(f => S.has(f.type) && t >= f.start - .6 && t <= f.end + .2); if (n && !segInit) initSeg().then(() => { if (!playing) seekTo(curT); }); return n; }
async function segment(src) { if (!segReady || !src) return; try { await seg.send({ image: src }); } catch (e) {} }

/* ================= AUDIO MIX (preview + export) ================= */
let AU = null; const audioMod = () => AU || (AU = import('./audio.js'));
let actx = null, mixBuf = null, mixSrc = null, audioT0 = 0, mixTimer = null, mixBusy = false, mixAgain = false;
function scheduleMix() { clearTimeout(mixTimer); mixTimer = setTimeout(rebuildMix, 350); }
async function cleanBuf(id) {
  const m = media[id], A = project.audio, k = A.strength.toFixed(2); if (!m.audioBuf) return null;
  if (!m.clean[k]) { m.clean[k] = (await audioMod()).denoise(m.audioBuf, A.strength, p => setAudioStatus(`Cleaning voice… ${Math.round(p * 100)}%`)); }
  return m.clean[k];
}
let audioStatus = ''; function setAudioStatus(s) { audioStatus = s; const el = $('#audst'); if (el) el.textContent = s; }
/* sound effects: the ones you placed, plus automatic ones on effects when that is on */
function sfxEvents() { if (!window.ReelSounds) return []; const A = project.audio; return [...(project.sfx || []), ...(A.autoSfx ? ReelSounds.autoEvents(project.fx, duration()) : [])]; }
async function buildMix(voiceOnly) {
  const A = project.audio, list = [];
  for (const c of project.clips) {
    const m = media[c.media]; if (!m || !m.audioBuf || m.type === 'image') continue;
    const buf = c.track === 'video' && A.studio ? await cleanBuf(c.media) : m.audioBuf;
    list.push(...erAudioItems(c, buf));
  }
  if (!voiceOnly) for (const e of sfxEvents()) { const b = await ReelSounds.buffer(e.sound); if (b) list.push({ track: 'sfx', start: Math.max(0, e.at), buf: b, volume: (e.vol ?? .6) * (A.sfxVol ?? 1), muted: false, in: 0, out: b.duration, speed: 1 }); }
  return (await audioMod()).renderMix(duration(), list, { enhance: A.studio && A.enhance, duck: A.duck, duckAmt: A.duckAmt, fadeIn: A.fadeIn, fadeOut: A.fadeOut, normalize: A.normalize && A.loud == null, voiceOnly });
}
async function rebuildMix() {
  if (mixBusy) { mixAgain = true; return; } mixBusy = true;
  try { mixBuf = erApplyLoudness(await buildMix(false)); if (project.audio.studio) setAudioStatus('Studio Sound on'); else setAudioStatus(''); }
  catch (e) { console.warn('mix', e); mixBuf = null; }
  finally { mixBusy = false; if (mixAgain) { mixAgain = false; rebuildMix(); } else if (playing) startAudio(); }
}
function startAudio() {
  stopAudio(); if (!mixBuf) return; actx = actx || new AudioContext(); actx.resume();
  mixSrc = actx.createBufferSource(); mixSrc.buffer = mixBuf; mixSrc.connect(actx.destination); erTapMeter(mixSrc);
  const off = clamp(curT, 0, mixBuf.duration - .01); mixSrc.start(0, off); audioT0 = actx.currentTime - curT;
}
function stopAudio() { if (mixSrc) { try { mixSrc.stop(); } catch (e) {} mixSrc.disconnect(); mixSrc = null; } }

/* ================= PLAYBACK / RENDER ================= */
function clipAt(t, track = 'video') { return project.clips.find(c => c.track === track && t >= c.start && t < clipEnd(c)); }
const BLACK = new OffscreenCanvas(9, 16); BLACK.getContext('2d').fillRect(0, 0, 9, 16);
function sourceAt(t) { const c = clipAt(t); if (!c) return project.clips.length ? { src: null } : { src: PH, mask: PHM }; return { src: clipEl(c), clip: c }; }
function placeOf(c) { return c ? { fit: c.fit || 'fill', zoom: c.zoom || 1, x: c.x || 0, y: c.y || 0, bg: c.bg || '#000' } : null; }
function assetFn(id, lt) {
  const m = media[id]; if (!m) return null; if (m.type === 'image') return m.el;
  if (m.type === 'video') { const el = m.probe; const want = lt % (m.duration || 1); if (!playing || Math.abs(el.currentTime - want) > .3) el.currentTime = want; if (playing && el.paused) el.play().catch(() => {}); if (!playing && !el.paused) el.pause(); return el; }
  return null;
}
function syncEngine() { engine.project = Object.assign(engine.project || {}, { duration: duration(), matte: project.matte || 'natural', accent: project.accent, words: R.shownWords(project.words), fx: project.fx, fps: project.fps || 30, cuts: cutPoints() }); }
let subtleWait = false;
function draw() {
  syncEngine();
  const s = sourceAt(curT), ns = needSeg(curT), f = erFrame(curT, { src: s.src, clip: s.clip, mask: ns ? s.mask || (s.src && maskFresh ? maskC : null) : null }); engine.fast = playing;
  engine.render(curT, f.src || BLACK, f.mask, assetFn, f.place);
  if (engine.pendingAsync && !subtleWait && R.SUBTLE) { subtleWait = true; R.SUBTLE.onReady(() => { subtleWait = false; if (!playing) draw(); }); }
  $('#tc').innerHTML = fmt(curT) + ` <span>/ ${fmt(duration())}</span>`;
  placePlayhead(); placeHandle(); if (tab === 'transcript') markNowWord();
}
let seekTok = 0;
async function seekTo(t) {
  curT = clamp(t, 0, duration() - 1 / PREVIEW_FPS); const tok = ++seekTok; syncMedia(false);
  const c = clipAt(curT);
  if (!c) await erSeekPartners(curT);
  if (c) { const el = clipEl(c); if (el && el.tagName === 'VIDEO') { await seekEl(el, erSrcClamped(c, curT)); await erSeekPartners(curT); if (tok !== seekTok) return; maskFresh = false; if (needSeg(curT)) await segment(el); } else if (el) { maskFresh = false; if (needSeg(curT)) await segment(el); } }
  if (tok === seekTok && R.subtlePrepare && project.fx.some(f => f.type === 'subtle-captions')) { syncEngine(); await R.subtlePrepare(engine, curT); }
  if (tok === seekTok) draw();
}
function syncMedia(play) {
  const active = new Set();
  for (const c of project.clips) {
    if (c.track !== 'video') continue; const [wa, wb] = erWindow(c); if (curT < wa || curT >= wb) continue;
    const m = media[c.media]; if (!m || m.type === 'image') continue; const el = clipEl(c); active.add(el); el.muted = true; erSyncClip(c, el, play);
  }
  for (const el of Object.values(clipEls)) if (el.pause && !active.has(el) && !el.paused) el.pause();
  if (!play) for (const el of active) if (!el.paused) el.pause();
}
let clockStart = 0;
function play() { if (curT >= duration() - .05) curT = 0; playing = true; clockStart = performance.now() - curT * 1000; $('#playBtn').innerHTML = ic('pause'); syncMedia(true); startAudio(); }
function stop() { playing = false; $('#playBtn').innerHTML = ic('play'); stopAudio(); syncMedia(false); Object.values(media).forEach(m => m.probe && m.probe.pause && m.probe.pause()); }
function tick() {
  if (playing) {
    let t = mixSrc && actx ? actx.currentTime - audioT0 : (performance.now() - clockStart) / 1000;
    if (t >= duration()) { if (loop) { curT = 0; clockStart = performance.now(); syncMedia(true); startAudio(); } else { curT = duration() - 1 / PREVIEW_FPS; stop(); draw(); requestAnimationFrame(tick); return; } }
    else curT = t;
    syncMedia(true);
    const s = sourceAt(curT); if (s.src && s.clip && !segBusy && segReady && performance.now() - lastSeg > 45 && needSeg(curT)) { segBusy = true; lastSeg = performance.now(); segment(s.src).finally(() => segBusy = false); }
    draw(); followPlayhead();
  }
  requestAnimationFrame(tick);
}

/* ================= LEFT PANELS ================= */
let thumbSrcKey = '';
function renderLeft() {
  if ((tab === 'effects' || tab === 'captions' || tab === 'presets') && !segInit && Object.values(media).some(m => m.poster && !m.posterMask)) initSeg().then(() => { for (const id in media) if (media[id].poster && !media[id].posterMask) posterMask(id); });
  const L = $('#left'); $$('.rbtn').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const PANELS = { presets: L2 => window.VXUI ? VXUI.panel(L2) : panelMedia(L2), media: panelMedia, transcript: panelTranscript, captions: panelCaptions, text: panelText, stickers: panelStickers, effects: () => panelEffects(false), transitions: () => { panelEffects(true); erCutTransBlock($('#left')); }, styles: panelTemplates, audio: () => { panelAudio(L); erAudioBlock(L); }, color: panelColor };
  if (!PANELS[tab]) tab = 'media'; PANELS[tab](L);
}
$('#rail').onclick = e => { const b = e.target.closest('.rbtn'); if (b) { tab = b.dataset.tab; renderLeft(); } };

function panelMedia(L) {
  const items = Object.entries(project.media);
  L.innerHTML = `<div class="ph"><h2>Media</h2><button class="btn" id="bAddMedia">${ic('plus')}Import</button></div>
    <div class="pbody"><div class="drop" id="mdrop">${ic('upload')}<b>Drop videos, images or music</b><span class="desc">They go straight onto the timeline</span></div>
    <div class="mgrid">${items.map(([id, d]) => `<div class="mitem ${media[id] ? '' : 'offline'}" draggable="${!!media[id]}" data-mid="${id}" tabindex="0" title="${esc(d.name)}">
      ${d.type === 'audio' ? `<div style="height:100%;display:grid;place-items:center;background:linear-gradient(160deg,#0f2c22,#121214)"><svg class="i" style="width:34px;height:34px;color:#22c55e"><use href="#i-music"/></svg></div>` : '<canvas></canvas>'}
      <div class="badge">${ic(d.type === 'video' ? 'film' : d.type === 'image' ? 'image' : 'music')}${d.type === 'image' ? 'Image' : fmt(d.duration, false)}</div>
      ${project.clips.some(c => c.media === id) ? '<span class="ontl">On timeline</span>' : ''}<button class="add" title="Add to timeline" aria-label="Add ${esc(d.name)} to timeline">${ic('plus')}</button>
      <div class="meta"><span>${esc(d.name)}</span></div></div>`).join('')}</div>
    ${items.length ? '' : '<p class="desc" style="text-align:center;margin-top:18px">Your clips, screenshots and music live here.</p>'}</div>`;
  L.querySelectorAll('.mitem').forEach(it => {
    const id = it.dataset.mid, cv = it.querySelector('canvas'), m = media[id];
    if (cv && m && m.thumb) { cv.width = 240; cv.height = 320; cv.getContext('2d').drawImage(m.thumb, 0, 0); }
    it.querySelector('.add').onclick = e => { e.stopPropagation(); if (m) addClipFromMedia(id); };
    it.onclick = () => { if (!m) { relinkId = id; $('#fRelink').value = ''; $('#fRelink').click(); return; } const c = project.clips.find(c => c.media === id); if (c) { select('clip', c.id); reveal(c); seekTo(c.start); } else { addClipFromMedia(id); toast('Added to the timeline', 2500, { label: 'Undo', fn: undo }); } };
    it.ondragstart = e => { e.dataTransfer.setData('text/reelsmith', JSON.stringify({ kind: 'media', id })); e.dataTransfer.effectAllowed = 'copy'; dragPayload = { kind: 'media', id }; };
    it.ondragend = () => dragPayload = null;
  });
  $('#bAddMedia').onclick = () => { $('#fMedia').value = ''; $('#fMedia').click(); };
  const md = $('#mdrop'); md.onclick = () => $('#bAddMedia').click();
  md.ondragover = e => { e.preventDefault(); md.classList.add('over'); }; md.ondragleave = () => md.classList.remove('over');
  md.ondrop = async e => { e.preventDefault(); md.classList.remove('over'); if (e.dataTransfer.files.length) { const ids = await importFiles([...e.dataTransfer.files]); autoPlace(ids); commit(); } };
}

/* ---------- transcript (text-based editing) ---------- */
let asrMod = null, asrBusy = false;
function isFiller(i) { const w = project.words[i]; if (!w) return false; const t = w.w.toLowerCase().replace(/[^a-z' ]/g, ''); if (STRONG_FILLERS.has(t)) return true; if (t === 'like' || t === 'so' || t === 'basically' || t === 'literally' || t === 'actually') { const nx = project.words[i + 1], pv = project.words[i - 1]; return /[,.]$/.test(w.w) || (pv && /[,.]$/.test(pv.w)) || (nx && nx.s - w.e > .25); } if (t === 'you' && /^know[,.]?$/i.test(project.words[i + 1]?.w || '')) return true; return false; }
let txMode = 'pick', txFix = null, txFind = null, txHeld = '', txBase = null, txT = 0;   // script panel: pick words | type as text, open correction, find & replace, held Z/X
const txRange = () => txSel && [Math.min(...txSel), Math.max(...txSel)];
const txPlain = (a, b) => { const l = project.words.slice(a, b + 1), v = l.filter(w => !w.hide); return (v.length ? v : l).map(w => w.w).join(' '); };
/* new word list in, everything that shows words follows; one undo step */
function setWords(ws, msg) { project.words = ws; engine.cache = {}; if (sel && sel.kind === 'word') sel = null; multi = null; commit(); renderLeftKeepScroll(); renderTimeline(); renderInsp(); draw(); if (msg) toast(msg, 3000, { label: 'Undo', fn: undo }); }
function panelTranscript(L) {
  const W = project.words, hasVoice = project.clips.some(c => c.track === 'video' && media[c.media]?.audioBuf);
  if (!W.length) {
    L.innerHTML = `<div class="ph"><h2>Script</h2><span class="desc"></span></div><div class="pbody"><div class="card"><h3>${ic('mic')}Transcribe your video</h3><p class="desc" style="margin:0 0 12px">Turns your speech into text with word-by-word timing, right here in the browser (English). Then edit the video by editing the text.</p>
      <button class="btn pri" id="bAsr" ${hasVoice ? '' : 'disabled'}>${ic('mic')}Transcribe</button><div class="pbar" id="asrBar" style="display:none"><i></i></div><p class="desc" id="asrSt">${hasVoice ? 'First run downloads the speech model (~50 MB), then it is fast.' : 'Add a video with sound to the timeline first.'}</p></div>
      <div class="card"><h3>${ic('text')}Or paste your script</h3><textarea id="tx" placeholder="Paste exactly what you say…"></textarea><div class="acts" style="margin-top:8px;flex-direction:column;align-items:stretch"><button class="btn" id="bSpread">Time it across the video</button><button class="btn ghost" id="bWordsJson">Import timed JSON</button></div></div></div>`;
    txSel = txFix = txFind = txBase = null; txMode = 'pick';
    $('#bAsr').onclick = () => runAsr();
    $('#bSpread').onclick = () => { spreadWords($('#tx').value); ensureCaptions(); commit(); renderAll(); toast(`${project.words.length} words timed`); };
    $('#bWordsJson').onclick = () => { $('#fRecipe').value = ''; $('#fRecipe').click(); };
    return;
  }
  if (txSel && Math.max(...txSel) >= W.length) txSel = txFix = null;
  const typing = txMode === 'text', nShown = R.shownWords(W).length, nHid = W.length - nShown;
  L.innerHTML = `<div class="ph"><h2>Script</h2><span class="desc">${nShown} words${nHid ? ` · ${nHid} hidden` : ''}</span><button class="ibtn ${txFind ? 'on' : ''}" id="bFind" title="Find and replace (Ctrl F)" aria-label="Find and replace" aria-pressed="${!!txFind}">${ic('search')}</button></div><div class="pbody">
    <div class="seg txseg" role="group" aria-label="How to edit the script"><button id="bPick" class="${typing ? '' : 'on'}" aria-pressed="${!typing}">Pick words</button><button id="bType" class="${typing ? 'on' : ''}" aria-pressed="${typing}" title="Alt C">Type freely</button></div>
    ${txFind ? `<form class="txfind" id="txF"><input type="text" id="fQ" placeholder="Find a word or phrase" aria-label="Find" value="${esc(txFind.q)}" autocomplete="off"><input type="text" id="fR" placeholder="Replace with" aria-label="Replace with" value="${esc(txFind.r)}" autocomplete="off"><div class="r"><span class="desc" id="fN" aria-live="polite"></span><button class="btn" type="button" id="fNext">Next</button><button class="btn pri" type="button" id="fAll">Replace all</button></div></form>` : ''}
    ${typing ? txTypeHTML() : txPickHTML(W)}</div>`;
  $('#bPick').onclick = () => txSetMode('pick'); $('#bType').onclick = () => txSetMode('text');
  $('#bFind').onclick = () => txOpenFind(!txFind);
  if (txFind) txBindFind();
  typing ? txBindType() : txBindPick(W);
}
function txSetMode(m) { txFlush(); txFix = null; txSel = null; txMode = m; renderLeftKeepScroll(); if (m === 'text') $('#txEd')?.focus({ preventScroll: true }); }

/* --- pick words: correct, cut or hide what you select --- */
function txPickHTML(W) {
  const gapMin = project._gap ?? .6, nFill = W.reduce((n, w, i) => n + (isFiller(i) ? 1 : 0), 0), nCap = R.fixCaps(W).n; let pauses = 0, h = '';
  for (let i = 0; i < W.length; i++) {
    if (i > 0) { const g = W[i].s - W[i - 1].e; if (g > gapMin) pauses++; if (g > .35) h += `<span class="pause ${g > gapMin ? 'long' : ''}" data-gap="${i}" title="Pause ${g.toFixed(1)}s. Click to cut it">${g.toFixed(1)}s</span>`; }
    h += `<span data-i="${i}" class="${isFiller(i) ? 'fill' : ''} ${W[i].hide ? 'hid' : ''}" ${W[i].hide ? 'title="Hidden from the captions"' : ''}>${esc(W[i].w)}</span> `;
  }
  return `<p class="desc txhint">Click a word to correct it, cut it or hide it. Drag to pick several.</p>
    <div class="txbar ${nFill || pauses || nCap ? '' : 'none'}"><button class="btn" id="bFill" ${nFill ? '' : 'hidden'}>${ic('trash')}Remove ${nFill} filler${nFill === 1 ? '' : 's'}</button><button class="btn" id="bPauses" ${pauses ? '' : 'hidden'}>${ic('cut')}Shorten ${pauses} pause${pauses === 1 ? '' : 's'}</button>${nCap ? `<button class="btn" id="bCaps" title="Capital letter after every full stop">${ic('type')}Fix ${nCap} capital${nCap === 1 ? '' : 's'}</button>` : ''}</div>
    <div class="rowx"><span class="desc">Pauses longer than</span><input type="range" id="gapR" aria-label="Pauses longer than" min=".3" max="2" step=".1" value="${gapMin}" style="width:110px"><b id="gapV" style="font-size:12px">${gapMin.toFixed(1)}s</b></div>
    <div class="tx" id="txt">${h}</div>
    <div class="acts" style="margin-top:10px"><button class="btn ghost" id="bReAsr">Transcribe again</button><button class="btn ghost" id="bClearTx" style="color:var(--danger)">Clear transcript</button></div>`;
}
function txBindPick(W) {
  const tx = $('#txt'), at = e => { const s = e.target.closest('[data-i]'); return s ? +s.dataset.i : null; }; let drag = null;
  tx.onpointerdown = e => {
    if (e.target.closest('.txpop') || e.button > 0) return; const i = at(e);
    if (txFix && txSaveFix(true)) { e.preventDefault(); return; }   // clicking away keeps what you typed
    txFix = null; if (i == null) { txSel = null; return paintTxSel(); }
    if (txHeld) { e.preventDefault(); txSel = [i, i]; txTurn(txHeld === 'z' ? R.cycleCaps : R.cyclePunct); return; }
    if (e.shiftKey && txSel) { txSel = [txSel[0], i]; return paintTxSel(); }
    drag = i; txSel = null; paintTxSel();
  };
  tx.onpointerover = e => { if (drag == null || !(e.buttons & 1)) return; const i = at(e); if (i != null && (txSel || i !== drag)) { txSel = [drag, i]; paintTxSel(true); } };
  tx.onpointerup = () => { if (drag == null) return; const i = drag, one = !txSel; drag = null; if (playing) stop(); if (one) txSel = [i, i]; else txSel = txRange(); if (multi) { multi = null; renderTimeline(); } seekTo(project.words[txSel[0]].s + .01); paintTxSel(); };
  tx.onpointercancel = () => { drag = null; };
  tx.ondblclick = e => { const i = at(e); if (i != null) { txSel = [i, i]; txOpenFix(); } };
  tx.querySelectorAll('.pause').forEach(p => p.onclick = () => { const i = +p.dataset.gap; txSel = null; cutRanges([[project.words[i - 1].e + .12, project.words[i].s - .08]]); toast('Pause cut', 3000, { label: 'Undo', fn: undo }); });
  $('#gapR').oninput = e => { project._gap = +e.target.value; $('#gapV').textContent = project._gap.toFixed(1) + 's'; };
  $('#gapR').onchange = () => renderLeftKeepScroll();
  $('#bFill').onclick = () => { txSel = null; const rs = []; W.forEach((w, i) => { if (!isFiller(i)) return; const pv = W[i - 1], nx = W[i + 1]; rs.push([pv ? Math.max(pv.e + .02, w.s - .03) : w.s - .03, nx ? Math.min(nx.s - .02, w.e + .03) : w.e + .03]); }); cutRanges(rs); toast(`Removed ${rs.length} filler words`, 3000, { label: 'Undo', fn: undo }); };
  $('#bPauses').onclick = () => { txSel = null; const g0 = project._gap ?? .6, rs = []; for (let i = 1; i < W.length; i++) { const g = W[i].s - W[i - 1].e; if (g > g0) rs.push([W[i - 1].e + .15, W[i].s - .1]); } cutRanges(rs); toast(`Shortened ${rs.length} pauses`, 3000, { label: 'Undo', fn: undo }); };
  if ($('#bCaps')) $('#bCaps').onclick = () => { const r = R.fixCaps(project.words); setWords(r.words, `Fixed ${r.n} capital${r.n === 1 ? '' : 's'}`); };
  $('#bReAsr').onclick = () => { if (R.shownWords(W).length && !confirmAsr()) return; runAsr(); };
  $('#bClearTx').onclick = () => { txSel = txFix = null; project.words = []; engine.cache = {}; commit(); renderAll(); draw(); toast('Transcript cleared', 4000, { label: 'Undo', fn: undo }); };
  paintTxSel();
}
/* a new transcription replaces corrections: ask with a second press instead of a pop-up */
let asrSure = 0;
function confirmAsr() { if (Date.now() < asrSure) { asrSure = 0; return true; } asrSure = Date.now() + 5000; toast('This replaces your text and any corrections. Press again to go ahead.', 4500); return false; }
function paintTxSel(dragging) {
  const tx = $('#txt'); if (!tx) return; const r = txRange(), hits = txFind && txFind.q ? R.findWords(project.words, txFind.q) : [];
  tx.querySelectorAll('[data-i]').forEach(s => { const i = +s.dataset.i; s.classList.toggle('sl', !!r && i >= r[0] && i <= r[1]); s.classList.toggle('hit', hits.some(h => i >= h[0] && i <= h[1])); });
  const old = tx.querySelector('.txpop'); if (old) old.remove(); if (!r || dragging) return;
  const p = document.createElement(txFix ? 'form' : 'div'); p.className = 'txpop' + (txFix ? ' ed' : ''); const n = r[1] - r[0] + 1, hid = project.words.slice(r[0], r[1] + 1).every(w => w.hide);
  if (txFix) p.innerHTML = `<div class="r"><input type="text" id="fixT" aria-label="Correct text" autocomplete="off" autocapitalize="off" spellcheck="true" value="${esc(txFix.val)}"><button class="btn pri" id="fixOk">Save</button></div>
      <div class="r"><button type="button" class="btn" id="fixAa" title="Change capitals" aria-label="Change capitals">Aa</button><button type="button" class="btn" id="fixPu" title="Change punctuation" aria-label="Change punctuation">. , ?</button><button type="button" class="btn" id="fixAll" hidden></button></div>`;
  else { p.setAttribute('role', 'toolbar'); p.setAttribute('aria-label', 'Selected words'); p.innerHTML = `<button class="btn pri" id="bFixSel" title="Correct the text. The video stays the same (C)">Correct</button><button class="btn" id="bCutSel" title="Cut these words out of the video (Delete)">${ic('cut')}Cut${n > 1 ? ' ' + n : ''}</button><button class="btn" id="bHideSel" title="${hid ? 'Show in the captions again' : 'Hide from the captions. The video stays the same'}">${hid ? 'Show' : 'Hide'}</button><button class="ibtn" id="bMoreSel" title="Pick the next word too" aria-label="Pick the next word too" ${r[1] < project.words.length - 1 ? '' : 'disabled'}>${ic('plus')}</button>`; }
  /* sits above the first picked word, so the words you read next stay in view and clickable */
  tx.appendChild(p); const a = tx.querySelector(`[data-i="${r[0]}"]`); p.style.top = a.offsetTop - p.offsetHeight - 5 + 'px';
  if (!txFix) { const l = Math.max(0, a.offsetLeft - 8); if (l + p.offsetWidth + 24 > tx.clientWidth) { p.style.left = 'auto'; p.style.right = '0'; } else p.style.left = l + 'px'; setTimeout(() => { if (p.isConnected) p.scrollIntoView({ block: 'nearest' }); }, 350); }
  else p.scrollIntoView({ block: 'nearest' });
  txFix ? txBindFix(r) : txBindBar(r, hid);
}
function txBindBar(r, hid) {
  $('#bFixSel').onclick = () => txOpenFix();
  $('#bCutSel').onclick = () => { const W = project.words, [a, b] = r, s = W[a].s - .04, e = W[b + 1] ? Math.min(W[b].e + .06, W[b + 1].s - .02) : W[b].e + .06; txSel = null; cutRanges([[W[a - 1] ? Math.max(s, W[a - 1].e) : s, e]]); toast(`Cut ${b - a + 1} word${b > a ? 's' : ''} from the video`, 3000, { label: 'Undo', fn: undo }); };
  $('#bHideSel').onclick = () => { const ws = project.words.map((w, i) => { if (i < r[0] || i > r[1]) return w; const o = { ...w }; if (hid) delete o.hide; else o.hide = 1; return o; }); txSel = null; setWords(ws, hid ? 'Back in the captions' : 'Hidden from the captions. The video is the same'); };
  $('#bMoreSel').onclick = () => { txSel = [r[0], r[1] + 1]; paintTxSel(); };
}
/* capitals or punctuation of the selected words, straight in the script */
function txTurn(fn) { const [a, b] = txRange(), W = project.words, i = fn === R.cyclePunct ? b : null; txSel = null; setWords(W.map((w, k) => k < a || k > b || (i != null && k !== i) ? w : { ...w, w: fn(w.w) })); }
function txOpenFix() { const r = txRange(); if (!r) return; if (playing) stop(); txFix = { val: txPlain(...r) }; txFix.was = txFix.val; paintTxSel(); const t = $('#fixT'); t.focus({ preventScroll: true }); t.select(); }
function txBindFix(r) {
  const f = $('.txpop'), t = $('#fixT'), all = $('#fixAll'), same = R.findWords(project.words, txFix.was).filter(h => h[0] > r[1] || h[1] < r[0]);
  const upd = () => { txFix.val = t.value; const v = t.value.trim(), on = !!v && same.length > 0 && v.replace(/[.,!?]+$/, '') !== txFix.was.replace(/[.,!?]+$/, ''); all.hidden = !on; all.textContent = `Fix all ${same.length + 1}`; all.title = `“${txFix.was}” is in the script ${same.length + 1} times`; $('#fixOk').textContent = v ? 'Save' : 'Hide'; };
  t.oninput = upd; upd();
  t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); txFix = null; paintTxSel(); } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !all.hidden) { e.preventDefault(); all.click(); } };
  f.onsubmit = e => { e.preventDefault(); if (!txSaveFix()) { txFix = null; paintTxSel(); } };
  const turn = fn => { const a = t.selectionStart; t.value = t.value.split(/(\s+)/).map((x, i, l) => /\S/.test(x) && (fn === R.cycleCaps || i === l.length - 1) ? fn(x) : x).join(''); t.focus(); t.setSelectionRange(a, a); upd(); };
  $('#fixAa').onclick = () => turn(R.cycleCaps); $('#fixPu').onclick = () => { t.value = t.value.trimEnd(); turn(R.cyclePunct); };
  all.onclick = () => { const x = R.replaceRanges(project.words, [r, ...same], t.value, r, duration()); txFix = txSel = null; setWords(x.words, `Fixed in ${x.n} places`); };
}
/* true when something changed */
function txSaveFix(away) {
  const r = txRange(), v = txFix.val.trim(); if (!r || v === txFix.was || (away && !v)) return false;
  const x = R.rewriteWords(project.words, r[0], r[1], v, duration()); txFix = null; txSel = null; setWords(x.words, v ? 'Text fixed. The video is the same' : 'Hidden from the captions. The video is the same'); return true;
}

/* --- type freely: the script as a normal document --- */
function txTypeHTML() { return `<p class="desc txhint">Type like in a document. Only the words change, the video stays the same.</p><textarea id="txEd" class="txed" spellcheck="true" aria-label="Your script">${esc(R.scriptText(project.words))}</textarea><p class="desc">Words you delete here are hidden from the captions. To cut them out of the video, use <b>Pick words</b>.</p>`; }
function txBindType() {
  const t = $('#txEd'), fit = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }; txBase = null; fit();
  const word = () => { const n = (t.value.slice(0, t.selectionStart).match(/\S+/g) || []).length, i = /\S/.test(t.value[t.selectionStart - 1] || '') ? n - 1 : n, l = R.shownWords(project.words); return l[clamp(i, 0, l.length - 1)]; };
  const show = () => { if (playing) return; const w = word(); if (w && (curT < w.s - .01 || curT > w.e)) seekTo(w.s + .01); else draw(); };
  t.oninput = () => { if (!txBase) txBase = project.words; fit(); clearTimeout(txT); txT = setTimeout(() => { txApply(); show(); }, 160); };
  t.onclick = () => { if (playing) stop(); show(); };
  t.onblur = () => txFlush();
  t.onkeydown = e => { if (e.altKey && e.key.toLowerCase() === 'c' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); txSetMode('pick'); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); e.stopPropagation(); txOpenFind(true); } };
}
function txApply() { const t = $('#txEd'); clearTimeout(txT); txT = 0; if (!t || !txBase) return; project.words = R.retypeWords(txBase, t.value, duration()); engine.cache = {}; persist(); }
function txFlush() { if (!txBase) return; txApply(); txBase = null; if (sel && sel.kind === 'word') sel = null; commit(); renderTimeline(); renderInsp(); draw(); }

/* --- find and replace --- */
function txOpenFind(on) { txFlush(); const r = txRange(); txFix = null; txFind = on ? { q: r ? txPlain(...r) : '', r: '', at: -1 } : null; if (on) { txMode = 'pick'; txSel = null; } renderLeftKeepScroll(); if (on) { const b = $('#left .pbody'); b.scrollTop = 0; $('#fQ').focus(); $('#fQ').select(); } }
function txBindFind() {
  const q = $('#fQ'), rp = $('#fR'), hits = () => R.findWords(project.words, txFind.q);
  const upd = () => { const n = hits().length; $('#fN').textContent = txFind.q.trim() ? (n ? `${n} found` : 'Not in your script') : ''; $('#fNext').disabled = !n; $('#fAll').disabled = !n || !txFind.r.trim(); };
  const next = () => { const h = hits(); if (!h.length) return; txFind.at = (txFind.at + 1) % h.length; txFix = null; txSel = h[txFind.at].slice(); seekTo(project.words[txSel[0]].s + .01); paintTxSel(); };
  q.oninput = () => { txFind.q = q.value; txFind.at = -1; upd(); paintTxSel(); }; rp.oninput = () => { txFind.r = rp.value; upd(); }; upd();
  $('#fNext').onclick = next; $('#txF').onsubmit = e => { e.preventDefault(); next(); };
  q.onkeydown = rp.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); txOpenFind(false); } else if (e.key === 'Enter') { e.preventDefault(); if (e.target === rp && !$('#fAll').disabled) $('#fAll').click(); else next(); } };
  $('#fAll').onclick = () => { const x = R.replaceRanges(project.words, hits(), txFind.r, null, duration()); txSel = txFix = null; txFind = { q: '', r: '', at: -1 }; setWords(x.words, `Replaced in ${x.n} place${x.n === 1 ? '' : 's'}`); };
}
/* Script-panel keys: C correct · Alt C type freely · Ctrl F find · hold Z or X and click for capitals or punctuation */
function txKey(e) {
  if (tab !== 'transcript' || !project.words.length || $('#modal').classList.contains('on')) return false; const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && !e.altKey && !e.shiftKey && k === 'f') { txOpenFind(true); return true; }
  if (e.altKey && !mod && (k === 'c' || e.code === 'KeyC')) { txSetMode(txMode === 'text' ? 'pick' : 'text'); return true; }
  if (mod || e.altKey) return false;
  if (k === 'c' && txSel) { txOpenFix(); return true; }
  if ((k === 'z' || k === 'x') && txMode === 'pick') { txHeld = k; return true; }
  return false;
}
document.addEventListener('keyup', e => { if (e.key.toLowerCase() === txHeld) txHeld = ''; }); window.addEventListener('blur', () => { txHeld = ''; });
function renderLeftKeepScroll() { const b = $('#left .pbody'), y = b ? b.scrollTop : 0; renderLeft(); const b2 = $('#left .pbody'); if (b2) b2.scrollTop = y; }
let lastNow = -1;
function markNowWord() { let i = -1; for (let k = 0; k < project.words.length; k++) { const w = project.words[k]; if (w.s > curT) break; if (curT < w.e + .05) i = k; } if (i === lastNow && $('#txt .now')) return; $$('#txt .now').forEach(s => s.classList.remove('now')); lastNow = i; if (i >= 0) { const s = $(`#txt [data-i="${i}"]`); if (s) { s.classList.add('now'); if (playing) s.scrollIntoView({ block: 'nearest' }); } } }
async function runAsr(opts) {
  if (asrBusy) return; if (!project.clips.some(c => c.track === 'video' && media[c.media]?.audioBuf)) return toast('Add a video with sound first');
  asrBusy = true; const bar = $('#asrBar'), st = $('#asrSt'); if (bar) bar.style.display = 'block';
  const prog = (stg, p) => { if ($('#asrBar i')) $('#asrBar i').style.width = (p * 100) + '%'; if ($('#asrSt')) $('#asrSt').textContent = stg; else toast(stg, 1500); };
  try {
    asrMod = asrMod || await import('./asr.js');
    prog('Preparing your audio…', .02);
    const voice = await buildMix(true); if (!voice) throw new Error('no voice audio found');
    const audio = await (await audioMod()).to16k(voice);
    const words = await asrMod.transcribe(audio, p => prog(p.stage === 'model' ? `Loading speech model… ${Math.round(p.p * 100)}%` : `Listening… ${Math.round(p.p * 100)}%`, p.stage === 'model' ? p.p * .4 : .4 + p.p * .6));
    const caps = !(opts && opts.captions === false); project.words = words; engine.cache = {}; if (caps) ensureCaptions(); commit(); renderAll(); seekTo(curT);
    toast(words.length ? `Transcribed ${words.length} words${caps ? ' — captions added' : ''}` : 'No speech found', 3500);
  } catch (e) { console.error(e); toast('Transcription failed: ' + e.message, 5000); if ($('#asrSt')) $('#asrSt').textContent = 'Something went wrong. Try again, or send the video to Claude.'; }
  finally { asrBusy = false; }
}
function ensureCaptions() { if (!project.fx.some(f => f.type === 'pop-captions')) project.fx.push(R.fxi('pop-captions', 0, duration(), { style: 'bold' })); }
function spreadWords(text) {
  const ws = text.split(/\s+/).filter(Boolean); if (!ws.length) { project.words = []; return; }
  const total = ws.reduce((a, w) => a + w.length + 2, 0), span = duration() - .3; let t = .15;
  project.words = ws.map(w => { const d = span * (w.length + 2) / total, o = { w, s: +t.toFixed(2), e: +(t + d * .9).toFixed(2) }; t += d; return o; }); engine.cache = {};
}
/* ripple-cut timeline ranges [[a,b],...] from the video track, captions and effects */
function cutRanges(ranges) {
  ranges = ranges.map(([a, b]) => [Math.max(0, a), b]).filter(([a, b]) => b - a > .03).sort((x, y) => y[0] - x[0]);
  for (const [a, b] of ranges) {
    const d = b - a, out = [];
    for (const c of project.clips) {
      if (c.track !== 'video') { out.push(c); continue; }
      const s = c.start, e = clipEnd(c), k = spd(c);
      if (e <= a + 1e-6) { out.push(c); continue; }
      if (s >= b - 1e-6) { c.start = +(s - d).toFixed(3); out.push(c); continue; }
      const ra = erSplitRanges(c, a)[0], rb = erSplitRanges(c, b)[1];
      if (s < a) out.push({ ...c, in: +ra.in.toFixed(3), out: +ra.out.toFixed(3), fadeOut: 0 });
      if (e > b) out.push({ ...c, id: s < a ? uid('c') : c.id, start: +a.toFixed(3), in: +rb.in.toFixed(3), out: +rb.out.toFixed(3), transIn: s < a ? null : c.transIn, fadeIn: s < a ? 0 : c.fadeIn });
    }
    project.clips = out;
    project.words = project.words.filter(w => { const m = (w.s + w.e) / 2; return m < a || m > b; }).map(w => w.s >= b ? { ...w, s: +(w.s - d).toFixed(3), e: +(w.e - d).toFixed(3) } : w);
    project.fx = project.fx.map(f => {
      let s = f.start, e = f.end; const ns = s >= b ? s - d : s > a ? a : s, ne = e >= b ? e - d : e > a ? a : e;
      return { ...f, start: +ns.toFixed(3), end: +ne.toFixed(3) };
    }).filter(f => f.end - f.start > .08);
  }
  const D = duration(); project.fx.forEach(f => { if (R.FX[f.type]?.dur === 0 || f.end > D) f.end = Math.min(f.end, D); if (R.FX[f.type]?.dur === 0) f.end = D; });
  for (const k in clipEls) if (!project.clips.find(c => c.id === k)) delete clipEls[k];
  engine.cache = {}; sel = null; commit(); renderAll(); seekTo(Math.min(curT, duration() - .05));
}

/* ---------- captions panel ---------- */
const CAP_STYLES = ['bold', 'boxed', 'clean', 'serif', 'karaoke', 'neon', 'outline', 'highlight', 'bubble', 'hormozi', 'minimal', 'gradient'];
const capThumbs = {};
function panelCaptions(L) {
  const cap = project.fx.find(f => f.type === 'pop-captions'), cur = cap?.params.style || 'bold';
  const studio = project.fx.find(f => f.type === 'caption-studio'), sCur = studio?.params.style;
  const subFx = project.fx.find(f => f.type === 'subtle-captions'), subCur = subFx?.params.style;
  L.innerHTML = `<div class="ph"><h2>Captions</h2>${cap || studio || subFx ? `<button class="btn ghost" id="bCapOff" style="color:var(--danger)">Remove</button>` : ''}</div><div class="pbody">
    ${project.words.length ? '' : `<div class="tip" style="margin-bottom:12px;flex-wrap:wrap">${ic('mic')}<span style="flex:1;min-width:160px">Captions follow your words — transcribe your video first.</span><button class="btn sm pri" id="bCapTx">Transcribe now</button></div>`}
    ${R.SUBTLE ? `<div class="sechd"><b>${ic('cc')}More styles<span class="newb">39</span></b><span>by Refs · open source</span></div>
    <div class="chips subf">${SUB_FILTERS.map(([k, l]) => `<button class="chip ${subFilter === k ? 'on' : ''}" data-sf="${k}">${l}</button>`).join('')}</div>
    <div class="csgrid">${subList().map(k => `<button class="cst sbt ${subCur === k ? 'on' : ''}" data-sb="${k}" title="${esc(Subtle.STYLES[k].description || '')}"><img class="pre" src="${capThumbURL(k)}" alt="" width="180" height="320" decoding="async"><span><b>${esc(R.SUBTLE.label(k))}</b>${Subtle.isBehind(k) ? '<i>BEHIND YOU</i>' : Subtle.CATEGORY[k] === 'music' ? '<i>MUSIC</i>' : ''}</span></button>`).join('')}</div>
    ${subFx ? `<div class="acts" style="margin-top:12px"><button class="btn" id="bSbTweak">${ic('sliders')}Tweak ${esc(R.SUBTLE.label(subCur))}</button><button class="btn ghost" id="bSbWords">${ic('text')}Edit words</button></div>` : ''}
    <div style="height:22px"></div>` : ''}
    <div class="sechd"><b>${ic('spark')}Designer styles<span class="newb">NEW</span></b><span>${Object.keys(R.CAPTION_STUDIO).length} styles</span></div>
    <div class="csgrid">${Object.entries(R.CAPTION_STUDIO).map(([k, st]) => `<button class="cst ${sCur === k ? 'on' : ''}" data-cs="${k}" title="${esc(st.desc)}"><canvas width="180" height="${Math.round(180 * R.H / R.W)}"></canvas><span><b>${st.name}</b>${st.behind ? '<i>BEHIND YOU</i>' : ''}</span></button>`).join('')}</div>
    ${studio ? `<div class="acts" style="margin-top:12px"><button class="btn" id="bCsTweak">${ic('sliders')}Tweak ${esc(R.CAPTION_STUDIO[sCur]?.name || '')}</button><button class="btn ghost" id="bCsWords">${ic('text')}Edit words</button></div>` : ''}
    <div class="sechd" style="margin-top:22px"><b>Classic word-by-word</b><span>12 styles</span></div>
    <div class="capgrid">${CAP_STYLES.map(s => `<div class="capt ${cap && cur === s ? 'on' : ''}" data-s="${s}" tabindex="0"><canvas width="216" height="384"></canvas><b>${esc(capLabel(s))}</b></div>`).join('')}</div>
    ${cap ? `<div class="acts" style="margin-top:14px"><button class="btn" id="bCapEdit">${ic('spark')}Fine-tune (size, font, colours…)</button></div>` : ''}
    <div class="card" style="margin-top:14px"><h3>${ic('download')}Caption files</h3><p class="desc" style="margin:0 0 10px">Download SRT / VTT / TXT for YouTube, Instagram or a client.</p><button class="btn" id="bSrt" ${project.words.length ? '' : 'disabled'}>Download captions (.zip)</button></div></div>`;
  L.querySelectorAll('.capt').forEach(t => {
    const s = t.dataset.s, cv = t.querySelector('canvas');
    if (!capThumbs[s + thumbSrcKey]) { const c = document.createElement('canvas'); c.width = 216; c.height = 384; renderThumbFx('pop-captions', .35, c, { style: s, y: .55, size: 1.3 }); capThumbs[s + thumbSrcKey] = c; }
    cv.getContext('2d').drawImage(capThumbs[s + thumbSrcKey], 0, 0);
    t.onclick = t.onkeydown = e => { if (e.type === 'keydown' && e.key !== 'Enter') return; let c = project.fx.find(f => f.type === 'pop-captions'); if (!c) { c = R.fxi('pop-captions', 0, duration(), {}); project.fx.push(c); } c.params.style = s; engine.cache = {}; commit(); sel = { kind: 'fx', id: c.id }; renderAll(); draw(); };
  });
  if (cap || studio || subFx) $('#bCapOff').onclick = () => { project.fx = project.fx.filter(f => f !== cap && f !== studio && f !== subFx); commit(); renderAll(); draw(); };
  if (subFx) { $('#bSbTweak').onclick = () => select('fx', subFx.id); $('#bSbWords').onclick = () => { tab = 'transcript'; renderLeft(); }; }
  if ($('#bCapTx')) $('#bCapTx').onclick = () => { tab = 'transcript'; $$('#rail .rbtn').forEach(b => b.classList.toggle('on', b.dataset.tab === tab)); renderLeft(); const b = $('#bAsr'); if (b && !b.disabled) b.click(); else toast('Add a video with your voice first'); };
  L.querySelectorAll('[data-sf]').forEach(b => b.onclick = () => { subFilter = b.dataset.sf; renderLeft(); });
  const sbCards = [...L.querySelectorAll('.sbt')];
  sbCards.forEach(b => b.onclick = () => applySubtle(b.dataset.sb));
  // previews are pre-drawn images (instant); only a missing one is drawn live
  sbCards.forEach(b => { const im = b.querySelector('img.pre'); if (im) im.onerror = () => { const c = document.createElement('canvas'); c.width = 180; c.height = Math.round(180 * R.H / R.W); im.replaceWith(c); drawSubThumb(b); }; });
  if (cap) $('#bCapEdit').onclick = () => select('fx', cap.id);
  if (studio) { $('#bCsTweak').onclick = () => select('fx', studio.id); $('#bCsWords').onclick = () => { tab = 'transcript'; renderLeft(); }; }
  const csCards = [...L.querySelectorAll('.cst[data-cs]')];
  csCards.forEach(b => {
    const k = b.dataset.cs, st = R.CAPTION_STUDIO[k];
    b.onclick = () => applyStudio(k);
    b.onmouseenter = () => { stopAnimThumb(); const cv = b.querySelector('canvas'), t0 = performance.now(); let last = 0; const f = now => { if (now - last > 60) { last = now; try { csThumb(k, ((now - t0) / 1000) % 4.2, cv); } catch (e) {} } animT = requestAnimationFrame(f); }; animT = requestAnimationFrame(f); };
    b.onmouseleave = () => { stopAnimThumb(); drawCsThumb(b); };
  });
  const stepCs = () => { const b = csCards.shift(); if (!b) return; drawCsThumb(b); rsIdle(stepCs); }; stepCs();
  $('#bSrt').onclick = () => saveCaptionsZip();
}


/* ---------- Text+ and Stickers (shared kit) ---------- */
const K = window.ReelKit;
let stGroup = 'All', stQuery = '';
function kitTile(item, label, payload, sq) { return `<div class="kt ${sq ? 'sq' : ''}" draggable="true" tabindex="0" data-kp="${esc(JSON.stringify(payload))}" title="${esc(label)}"><canvas width="${sq ? 220 : 240}" height="${sq ? 220 : 180}"></canvas><button class="add" aria-label="Add ${esc(label)}">${ic('plus')}</button><span>${esc(label)}</span></div>`; }
function bindKitTiles(L, items) {
  L.querySelectorAll('.kt').forEach((el, i) => {
    const p = JSON.parse(el.dataset.kp), add = () => { const f = addFx(p.type, curT, p.params ? JSON.parse(JSON.stringify(p.params)) : {}); return f; };
    el.onclick = add; el.onkeydown = e => { if (e.key === 'Enter') add(); };
    el.ondragstart = e => { e.dataTransfer.setData('text/reelsmith', JSON.stringify({ kind: 'fx', type: p.type, params: p.params })); e.dataTransfer.effectAllowed = 'copy'; dragPayload = { kind: 'fx', type: p.type, params: p.params }; };
    el.ondragend = () => dragPayload = null;
    const draw = () => { try { K.thumb(el.querySelector('canvas'), items[i], '#16161b'); } catch (e) {} }; rsIdle(draw);
  });
  K.loadFonts('').then(() => L.querySelectorAll('.kt').forEach((el, i) => { if (items[i]) try { K.thumb(el.querySelector('canvas'), items[i], '#16161b'); } catch (e) {} }));
}
function panelText(L) {
  const items = K.PRESETS.map(p => ({ kind: 'text', s: p.s }));
  L.innerHTML = `<div class="ph"><h2>Text</h2><button class="btn" id="bTxt">${ic('plus')}Add text</button></div>
    <div class="pbody"><div class="tip" style="margin-bottom:12px">${ic('type')}<span>Click a style to add it at the playhead, or drag it onto the timeline. Then edit font, colour, outline, glow, box, spacing and animation on the right.</span></div>
    <div class="kgrid">${K.PRESETS.map(p => kitTile(null, p.name, { type: 'kit-text', params: Object.assign({ x: .5, y: .5 }, p.s) })).join('')}</div>
    <div class="sechd" style="margin-top:16px"><b>${ic('type')}Classic titles</b><span>animated</span></div>
    <div class="fxgrid">${Object.values(R.FX).filter(f => f.cat === 'Text' && f.id !== 'kit-text' && f.id !== 'pop-captions').map(f => tileHTML(f)).join('')}</div></div>`;
  $('#bTxt').onclick = () => addFx('kit-text', curT, { text: 'Your text here', x: .5, y: .5 });
  bindKitTiles(L, items);
  L.querySelectorAll('.fxt').forEach(card => { const type = card.dataset.fx; card.querySelector('.add').onclick = e => { e.stopPropagation(); addFx(type, curT); }; card.ondblclick = () => addFx(type, curT); card.ondragstart = e => { e.dataTransfer.setData('text/reelsmith', JSON.stringify({ kind: 'fx', type })); dragPayload = { kind: 'fx', type }; }; card.ondragend = () => dragPayload = null; card.onmouseenter = () => animThumb(card, type); card.onmouseleave = () => stopAnimThumb(card, type); });
  queueThumbs(L.querySelectorAll('.fxt'));
}
function panelStickers(L) {
  const all = Object.values(K.STICKERS).filter(d => (stGroup === 'All' || d.group === stGroup) && (!stQuery || (d.name + ' ' + (d.aka || '') + ' ' + d.key + ' ' + d.group).toLowerCase().includes(stQuery)));
  const items = all.map(d => ({ kind: 'st', key: d.key }));
  L.innerHTML = `<div class="ph"><h2>Stickers</h2><span class="desc">${Object.keys(K.STICKERS).length}</span></div>
    <div class="pbody"><div class="search">${ic('search')}<input type="text" id="stq" placeholder="Search stickers…" value="${esc(stQuery)}"></div>
    <div class="chips">${['All', ...K.STICKER_GROUPS].map(g => `<button class="chip ${g === stGroup ? 'on' : ''}" data-g="${g}">${g}</button>`).join('')}</div>
    <div class="kgrid">${all.map(d => kitTile(null, d.name, { type: "st-" + d.key })).join('')}</div>${all.length ? '' : '<p class="desc">Nothing matches.</p>'}
    <p class="desc" style="margin-top:12px">Every sticker animates in and out, can loop (float, pulse, wiggle…), and you can drag it anywhere on the preview.</p></div>`;
  L.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { stGroup = b.dataset.g; renderLeft(); });
  const q = $('#stq'); q.oninput = () => { stQuery = q.value.toLowerCase(); const pos = q.selectionStart; renderLeft(); const q2 = $('#stq'); q2.focus(); q2.setSelectionRange(pos, pos); };
  bindKitTiles(L, items);
}

/* ---------- effects + transitions ---------- */
const FEATURED = ['engraved-note', 'ink-impact', 'code-body', 'blow-away', 'dolly-zoom', 'layer-explode', 'post-wall', 'carousel-spin', 'glass-widgets', 'orbit-ring', 'letter-dive', 'magazine-cover', 'day-dial', 'rabbit-hole', 'behind-me', 'freeze-sticker'];
const NEW_FX = new Set(['engraved-note', 'ink-impact', 'code-body', 'blow-away', 'dolly-zoom', 'layer-explode', 'dot-reveal', 'rabbit-hole', 'head-stack', 'post-wall', 'carousel-spin', 'day-dial', 'letter-dive', 'glass-widgets', 'magazine-cover', 'led-sign', 'imessage-stack', 'tier-list', 'predict-keys', 'select-resize']);
const CATNAME = { Preset: 'Presets', Text: 'Text & titles', Camera: 'You & the camera', Frame: 'Frames & sets', Overlay: 'Overlays & UI', Sticker: 'Stickers', Look: 'Looks', Transition: 'Transitions' };
function tileHTML(f, big) { return `<div class="fxt ${big ? 'big' : ''}" draggable="true" data-fx="${f.id}" tabindex="0" title="${esc(f.desc)}"><div class="th"><canvas width="${big ? 216 : 180}" height="${Math.round((big ? 216 : 180) * R.H / R.W)}"></canvas></div>${f.mask ? '<span class="cut" title="Cuts you out of the background">CUT-OUT</span>' : ''}<button class="add" aria-label="Add ${esc(f.name)}">${ic('plus')}</button><div class="nm"><i style="background:${CATCOL[f.cat]}"></i><span>${esc(f.name)}</span></div>${big ? `<div class="ds">${esc(f.desc)}</div>` : ''}</div>`; }
function panelEffects(trans) {
  const L = $('#left'), cats = trans ? [] : ['All', 'Signature', ...Object.keys(CATCOL).filter(c => c !== 'Transition' && c !== 'Sticker' && c !== 'Preset')];
  const match = f => f.cat !== 'Preset' && f.cat !== 'Hidden' && (trans ? f.cat === 'Transition' : f.cat !== 'Transition' && f.cat !== 'Sticker') && !['pop-captions', 'subtle-captions', 'caption-studio'].includes(f.id) && (!fxQuery || (f.name + ' ' + f.desc + ' ' + f.id + ' ' + (f.aka || '')).toLowerCase().includes(fxQuery));
  const all = Object.values(R.FX).filter(match), cuts = cutPoints();
  let body = '';
  if (trans) body = `<div class="fxgrid">${all.map(f => tileHTML(f)).join('')}</div>`;
  else if (fxQuery) body = `<div class="fxgrid">${all.map(f => tileHTML(f)).join('')}</div>`;
  else if (fxCat === 'Signature') body = `<div class="fxgrid">${FEATURED.map(id => R.FX[id]).filter(Boolean).map(f => tileHTML(f)).join('')}</div>`;
  else if (fxCat === 'All') {
    body = `<div class="sechd"><b>${ic('spark')}Signature</b><span>${FEATURED.filter(id => R.FX[id]).length}</span></div><div class="fxgrid">${FEATURED.map(id => R.FX[id]).filter(Boolean).map(f => tileHTML(f)).join('')}</div>`;
    for (const c of Object.keys(CATCOL)) { if (c === 'Transition' || c === 'Sticker' || c === 'Preset') continue; const l = all.filter(f => f.cat === c); if (!l.length) continue; body += `<div class="sechd"><b><i style="background:${CATCOL[c]}"></i>${CATNAME[c]}</b><span>${l.length}</span></div><div class="fxgrid">${l.map(f => tileHTML(f)).join('')}</div>`; }
  } else body = `<div class="fxgrid">${all.filter(f => f.cat === fxCat).map(f => tileHTML(f)).join('')}</div>`;
  L.innerHTML = `<div class="ph"><h2>${trans ? 'Transitions' : 'Effects'}</h2><span class="desc">${all.length}</span></div>
    <div class="pbody"><div class="search">${ic('search')}<input type="text" id="fxq" placeholder="Search ${trans ? 'transitions' : 'effects'}…  (Ctrl K for everything)" value="${esc(fxQuery)}"></div>
    ${trans ? `<div class="tip" style="margin-bottom:12px">${ic('swap')}<span>Drop a transition on a cut (or click + for the cut nearest the playhead). ${cuts.length ? `You have <b>${cuts.length}</b> cut${cuts.length > 1 ? 's' : ''}.` : 'Split your video (S) to make cuts.'}</span></div>` :
    `<div class="chips">${cats.map(c => `<button class="chip ${c === fxCat ? 'on' : ''}" data-c="${c}">${c === 'Signature' ? ic('spark').replace('class="i"', 'class="i" style="width:12px;height:12px"') : c !== 'All' ? `<i style="background:${CATCOL[c]}"></i>` : ''}${c === 'Signature' ? 'Signature' : c}</button>`).join('')}</div>`}
    ${body}${all.length ? '' : '<p class="desc">Nothing matches.</p>'}
    ${trans && cuts.length ? `<div class="card" style="margin-top:14px"><h3>${ic('swap')}Every cut at once</h3><div style="display:flex;gap:8px"><select id="allT">${all.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select><button class="btn" id="bAllT">Apply</button></div></div>` : ''}</div>`;
  L.querySelectorAll('.chip').forEach(b => b.onclick = () => { fxCat = b.dataset.c; renderLeft(); });
  const q = $('#fxq'); q.oninput = () => { fxQuery = q.value.toLowerCase(); const pos = q.selectionStart; renderLeft(); const q2 = $('#fxq'); q2.focus(); q2.setSelectionRange(pos, pos); };
  L.querySelectorAll('.fxt').forEach(card => {
    const type = card.dataset.fx;
    card.querySelector('.add').onclick = e => { e.stopPropagation(); addFx(type, curT); };
    card.onclick = e => { if (!e.target.closest('.add')) { card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 300); } };
    card.ondblclick = () => addFx(type, curT);
    card.onkeydown = e => { if (e.key === 'Enter') addFx(type, curT); };
    card.ondragstart = e => { e.dataTransfer.setData('text/reelsmith', JSON.stringify({ kind: 'fx', type })); e.dataTransfer.effectAllowed = 'copy'; dragPayload = { kind: 'fx', type }; };
    card.ondragend = () => dragPayload = null;
    card.onmouseenter = () => animThumb(card, type); card.onmouseleave = () => stopAnimThumb(card, type);
  });
  if ($('#bAllT')) $('#bAllT').onclick = () => { const type = $('#allT').value, d = R.FX[type].dur; for (const c of cutPoints()) project.fx.push(R.fxi(type, Math.max(0, c - d / 2), Math.min(duration(), c + d / 2), {})); commit(); renderAll(); toast(`${R.FX[type].name} added to ${cutPoints().length} cuts`); };
  queueThumbs(L.querySelectorAll('.fxt')); startShowreel();
}
/* featured tiles take turns playing their animation */
let showTimer = null, showIdx = 0;
function startShowreel() {
  clearInterval(showTimer); showTimer = setInterval(() => {
    if (tab !== 'effects' || animT) return; const tiles = [...document.querySelectorAll('.featrow .fxt, .fxgrid.one .fxt')].filter(t => { const r = t.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight; });
    if (!tiles.length) return; const t = tiles[showIdx++ % tiles.length]; playOnce(t, t.dataset.fx);
  }, 2600);
}
function playOnce(card, type) {
  const cv = card.querySelector('canvas'), dur = R.FX[type].dur || 3, t0 = performance.now(); let last = 0; card.classList.add('playing');
  const f = now => { const u = (now - t0) / 1000 / dur; if (u >= 1 || animT) { card.classList.remove('playing'); if (thumbCache[type]) cv.getContext('2d').drawImage(thumbCache[type], 0, 0, cv.width, cv.height); return; } if (now - last > 70) { last = now; renderThumbFx(type, u, cv); } requestAnimationFrame(f); }; requestAnimationFrame(f);
}

/* ================= COMMAND PALETTE (Ctrl/Cmd + K) ================= */
function paletteItems() {
  const items = [];
  for (const f of Object.values(R.FX)) if (f.id !== 'pop-captions' && f.cat !== 'Hidden') items.push({ k: 'fx', id: f.id, label: f.name, aka: f.aka || '', sub: (f.cat === 'Transition' ? 'Transition' : f.cat === 'Preset' ? 'Preset · ' + f.kind : CATNAME[f.cat]) + ' · ' + f.desc, icon: CATICON[f.cat], color: CATCOL[f.cat] });
  for (const [k, p] of Object.entries(R.PRESETS)) items.push({ k: 'preset', id: k, label: /style$/i.test(p.name) ? p.name : p.name + ' style', aka: p.aka || '', sub: p.desc, icon: 'wand', color: '#FEBB22' });
  { const cs = R.FX['pop-captions'].params.style; for (const s of CAP_STYLES) { const i = cs.options.indexOf(s); items.push({ k: 'cap', id: s, label: 'Captions: ' + ((cs.labels || [])[i] || s), aka: (cs.aka || [])[i] || s, sub: 'Switch caption style', icon: 'cc', color: '#FEBB22' }); } }
  for (const [k, st] of Object.entries(R.CAPTION_STUDIO || {})) items.push({ k: 'capcs', id: k, label: 'Captions: ' + st.name, aka: st.aka || k, sub: st.desc || 'Designer caption style', icon: 'cc', color: '#FEBB22' });
  if (R.SUBTLE && window.Subtle) for (const k of Object.keys(Subtle.STYLES)) items.push({ k: 'capsb', id: k, label: 'Captions: ' + R.SUBTLE.label(k), aka: R.SUBTLE.oldLabel ? R.SUBTLE.oldLabel(k) : k, sub: Subtle.STYLES[k].description || 'Caption style', icon: 'cc', color: '#FEBB22' });
  const act = (id, label, sub, icon) => items.push({ k: 'act', id, label, sub, icon, color: '#a0a0ab' });
  act('transcribe', 'Transcribe video', 'Speech to text with word timing', 'mic'); act('fillers', 'Remove filler words', 'um, uh, like…', 'trash'); act('pauses', 'Shorten long pauses', 'Tighten the edit', 'cut');
  act('studio', 'Toggle Studio Sound', 'Clean up your voice', 'wave'); act('split', 'Split at playhead', 'S', 'cut'); act('export', 'Export video', 'MP4 / WebM', 'download'); act('import', 'Import media', 'Video, image, music', 'upload');
  for (const r of Object.keys(R.ASPECTS)) act('aspect:' + r, 'Canvas ' + r, aspectName(r) || 'Change aspect ratio', 'ratio');
  items.push(...erPaletteItems());
  return items;
}
function openPalette() {
  modal(`<div class="pal"><div class="search" style="margin:0">${ic('search')}<input type="text" id="palq" placeholder="Search effects, actions, what was said… or ask: “make it cinematic”" autocomplete="off"></div><div class="pallist" id="pall"></div><div class="palfoot"><span class="kbd">↑</span><span class="kbd">↓</span> move · <span class="kbd">Enter</span> add at playhead · <span class="kbd">Esc</span> close</div></div>`);
  $('#mbox').classList.add('palbox'); const all = paletteItems(); let shown = [], idx = 0;
  const draw = () => { const q = $('#palq').value.toLowerCase().trim(); shown = (q ? [...erMagic(q), ...erTranscriptHits(q), ...all.filter(i => (i.label + ' ' + i.sub + ' ' + i.id + ' ' + (i.aka || '')).toLowerCase().includes(q))] : all.filter(i => i.k === 'act' || FEATURED.includes(i.id))).slice(0, 60); idx = Math.min(idx, Math.max(0, shown.length - 1));
    $('#pall').innerHTML = shown.map((i, n) => `<div class="pi ${n === idx ? 'on' : ''}" data-n="${n}"><span class="pic" style="background:${i.color}">${ic(i.icon)}</span><span class="pt"><b>${esc(i.label)}</b><small>${esc(i.sub)}</small></span>${NEW_FX.has(i.id) ? '<span class="new">NEW</span>' : ''}</div>`).join('') || '<p class="desc" style="padding:12px">No matches</p>';
    $('#pall .pi.on')?.scrollIntoView({ block: 'nearest' }); };
  const run = i => { modal(); $('#mbox').classList.remove('palbox'); if (!i) return;
    if (i.k === 'er') return erRun(i.id); if (i.k === 'jump') { stop(); return seekTo(i.t); }
    if (i.k === 'fx') addFx(i.id, curT); else if (i.k === 'preset') applyPreset(i.id);
    else if (i.k === 'capcs') applyStudio(i.id);
    else if (i.k === 'capsb') applySubtle(i.id);
    else if (i.k === 'cap') { let c = project.fx.find(f => f.type === 'pop-captions'); if (!c) { c = R.fxi('pop-captions', 0, duration(), {}); project.fx.push(c); } c.params.style = i.id; engine.cache = {}; commit(); renderAll(); draw(); }
    else if (i.id === 'transcribe') { tab = 'transcript'; renderLeft(); runAsr(); } else if (i.id === 'fillers' || i.id === 'pauses') { tab = 'transcript'; renderLeft(); setTimeout(() => $(i.id === 'fillers' ? '#bFill' : '#bPauses')?.click(), 50); }
    else if (i.id === 'studio') { project.audio.studio = !project.audio.studio; commit(); tab = 'audio'; renderLeft(); toast('Studio Sound ' + (project.audio.studio ? 'on' : 'off')); }
    else if (i.id === 'split') splitAt(); else if (i.id === 'export') $('#bExport').click(); else if (i.id === 'import') { $('#fMedia').value = ''; $('#fMedia').click(); }
    else if (i.id.startsWith('aspect:')) setAspect(i.id.slice(7)); };
  $('#palq').oninput = () => { idx = 0; draw(); };
  $('#palq').onkeydown = e => { if (e.key === 'ArrowDown') { idx = Math.min(shown.length - 1, idx + 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); draw(); e.preventDefault(); } else if (e.key === 'Enter') run(shown[idx]); else if (e.key === 'Escape') run(null); };
  $('#pall').onclick = e => { const p = e.target.closest('.pi'); if (p) run(shown[+p.dataset.n]); };
  draw(); setTimeout(() => $('#palq').focus(), 30);
}
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); } }, true);

function panelStyles(L) {
  L.innerHTML = `<div class="ph"><h2>Styles</h2></div><div class="pbody"><p class="desc" style="margin:0 0 12px">One click builds a full edit from your transcript. Tweak anything after.</p>
    ${Object.entries(R.PRESETS).map(([k, p], i) => `<div class="stcard"><h3><span class="sw" style="background:${['linear-gradient(135deg,#FEBB22,#ff8a3c)', 'linear-gradient(135deg,#ff1d67,#FEBB22)', 'linear-gradient(135deg,#e8d8c0,#6b6b6b)', 'linear-gradient(135deg,#00707a,#ff8a3c)', 'linear-gradient(135deg,#4040ee,#FEBB22)', 'linear-gradient(135deg,#22c55e,#0b0b0b)', 'linear-gradient(135deg,#ff1d67,#4040ee)'][i % 7]}"></span>${esc(p.name)}</h3><div class="desc">${esc(p.desc)}</div><div class="row2"><code>${k}</code><button class="btn" data-preset="${k}">Apply</button></div></div>`).join('')}
    <div class="tip">${ic('mic')}<span>Styles key off your words — transcribe in <b>Script</b> first.</span></div></div>`;
  L.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => applyPreset(b.dataset.preset));
}
/* ---- sound effects card (Audio tab) ---- */
let sfxQuery = '', sfxOpen = {}, sfxPrev = null;
if (window.ReelSounds) ReelSounds.ready.then(() => { if (tab === 'audio') renderLeftKeepScroll(); scheduleMix(); });
function sfxCard(tg) {
  if (!window.ReelSounds) return '';
  const A = project.audio, all = ReelSounds.list(), q = sfxQuery.trim().toLowerCase(), hits = all.filter(x => !q || (x.name + ' ' + x.cat).toLowerCase().includes(q));
  const cats = [...new Set(hits.map(x => x.cat))], packN = all.filter(x => x.mine).length, placed = [...(project.sfx || [])].map((e, i) => ({ e, i })).sort((a, b) => a.e.at - b.e.at);
  const row = x => `<div class="sfxi" data-n="${esc(x.name)}"><button class="ibtn sm" data-play title="Listen">${ic('play')}</button><span title="${esc(x.note || '')}">${esc(x.name)}${x.note ? ' <em class="desc">·game/app</em>' : ''}</span><button class="btn sm" data-add title="Add at the playhead">Add</button></div>`;
  return `<div class="card"><h3>${ic('wave')}Sound effects</h3>
    ${tg('aAutoSfx', A.autoSfx, 'Auto sounds on effects', 'Whoosh on zooms and cuts, shutter on freeze frames, pop on stickers, ticks on numbers')}
    <div class="field" style="margin-top:12px"><label>Sound effects volume <span id="aSfxV">${Math.round((A.sfxVol ?? 1) * 100)}%</span></label><input type="range" id="aSfxA" min="0" max="2" step=".05" value="${A.sfxVol ?? 1}"></div>
    <p class="desc" style="margin:4px 0 10px">${all.filter(x => !x.mine).length} sounds built in.${packN ? ` ${packN} of your own, kept in this browser.` : ' Add your own sounds too; they stay in this browser.'}</p>
    <div class="two"><button class="btn sm" id="sfxDirB">${ic('folder')}Add folder</button><button class="btn sm" id="sfxFilesB">${ic('plus')}Add files</button></div>
    ${packN ? '<button class="btn sm ghost" id="sfxClear" style="margin-top:6px">Remove my own sounds</button>' : ''}
    <input type="file" id="sfxDir" webkitdirectory multiple hidden><input type="file" id="sfxFiles" accept="audio/*,.mp3,.wav,.m4a" multiple hidden>
    ${placed.length ? `<h4 style="margin:14px 0 6px">On your video (${placed.length})</h4>${placed.map(({ e, i }) => `<div class="sfxi placed" data-i="${i}"><button class="chip" data-go>${fmt(e.at)}</button><span>${esc(e.sound)}</span><button class="ibtn sm" data-del title="Remove">×</button></div>`).join('')}` : ''}
    <div class="search" style="margin:14px 0 8px">${ic('search')}<input type="text" id="sfxQ" placeholder="Search: whoosh, click, shutter…" value="${esc(sfxQuery)}"></div>
    ${cats.map(c => `<details class="sfxcat" data-c="${esc(c)}" ${sfxOpen[c] || q ? 'open' : ''}><summary>${esc(c)} <span class="desc">${hits.filter(x => x.cat === c).length}</span></summary>${hits.filter(x => x.cat === c).map(row).join('')}</details>`).join('') || '<p class="desc">No sound matches.</p>'}
  </div>`;
}
function sfxWire(L) {
  if (!window.ReelSounds || !$('#sfxQ')) return; const A = project.audio;
  $('#aSfxA').oninput = e => { $('#aSfxV').textContent = Math.round(e.target.value * 100) + '%'; }; $('#aSfxA').onchange = e => { A.sfxVol = +e.target.value; commit(); };
  $('#sfxQ').oninput = e => { sfxQuery = e.target.value; const pos = e.target.selectionStart; renderLeftKeepScroll(); const q = $('#sfxQ'); q.focus(); q.setSelectionRange(pos, pos); };
  $$('#left .sfxcat').forEach(d => d.ontoggle = () => { sfxOpen[d.dataset.c] = d.open; });
  const pick = async (input, files) => { if (!files.length) return; toast('Adding sounds…', 1500); const n = await ReelSounds.importFiles(files); toast(`${n} sound${n === 1 ? '' : 's'} added`); renderLeftKeepScroll(); scheduleMix(); };
  $('#sfxDirB').onclick = () => $('#sfxDir').click(); $('#sfxFilesB').onclick = () => $('#sfxFiles').click();
  $('#sfxDir').onchange = e => pick(e.target, e.target.files); $('#sfxFiles').onchange = e => pick(e.target, e.target.files);
  if ($('#sfxClear')) $('#sfxClear').onclick = async () => { await ReelSounds.clearPack(); toast('Sound pack removed from this browser'); renderLeftKeepScroll(); scheduleMix(); };
  L.onclick = async e => {
    const it = e.target.closest('.sfxi'); if (!it) return;
    if (e.target.closest('[data-play]')) { const b = await ReelSounds.buffer(it.dataset.n); if (!b) return toast('That sound could not be played'); actx = actx || new AudioContext(); actx.resume(); if (sfxPrev) try { sfxPrev.stop(); } catch (er) {} sfxPrev = actx.createBufferSource(); sfxPrev.buffer = b; sfxPrev.connect(actx.destination); sfxPrev.start(); }
    else if (e.target.closest('[data-add]')) { (project.sfx = project.sfx || []).push({ at: +curT.toFixed(3), sound: it.dataset.n, vol: .6 }); commit(); renderLeftKeepScroll(); renderTimeline(); toast(`${it.dataset.n} added at ${fmt(curT)}`); }
    else if (e.target.closest('[data-del]')) { project.sfx.splice(+it.dataset.i, 1); commit(); renderLeftKeepScroll(); renderTimeline(); }
    else if (e.target.closest('[data-go]')) seekTo(project.sfx[+it.dataset.i].at);
  };
}
/* ---- Assets tab: your own graphics, video overlays and sounds (connected folder, never uploaded) ---- */
let asQuery = '', asCat = 'All', asLimit = 120, asObs = null;
if (window.ReelAssets) ReelAssets.onChange(() => { if (tab === 'assets') renderLeftKeepScroll(); relinkAssets(true); });
async function relinkAssets(quiet) {
  if (!window.ReelAssets || ReelAssets.state !== 'ready') return 0; let n = 0;
  for (const [id, pm] of Object.entries(project.media)) if (pm.assetPath && !media[id]) { const f = await ReelAssets.getFile(pm.assetPath); if (f) { try { await loadMedia(id, f, pm.type); n++; } catch (e) {} } }
  if (n) { engine.cache = {}; renderTimeline(); if (!playing) seekTo(curT); if (!quiet) toast(`${n} asset${n === 1 ? '' : 's'} relinked`); }
  return n;
}
async function addAsset(it) {
  const f = await ReelAssets.getFile(it); if (!f) return toast('Reconnect your asset folder first', 3000);
  if (it.kind === 'audio') { (project.sfx = project.sfx || []).push({ at: +curT.toFixed(3), sound: it.name, vol: .6 }); commit(); renderTimeline(); scheduleMix(); return toast(`${it.name} added at ${fmt(curT)}`); }
  let id = Object.keys(project.media).find(k => project.media[k].assetPath === it.path && media[k]);
  if (!id) { const ids = await importFiles([f]); id = ids[0]; if (!id) return toast('This file does not play in the browser. Convert it to MP4 or WebM (ProRes .mov files do not play).', 5000); project.media[id].assetPath = it.path; project.media[id].label = it.name; }
  const m = media[id], D = duration(), d = it.kind === 'image' ? 3 : Math.min(m.duration || 3, 8), st = Math.min(curT, Math.max(0, D - .5));
  const fx = R.fxi('my-asset', +st.toFixed(3), +Math.min(D, st + d).toFixed(3), Object.assign({ asset: id }, ReelAssets.defaults(it)));
  fx.label = it.name; project.fx.push(fx); engine.cache = {}; commit(); renderTimeline(); select('fx', fx.id); if (!playing) seekTo(curT); toast(`${it.name} added at ${fmt(st)}`);
}
/* your own pack links (Drive, Dropbox…): saved in this browser only, never published */
const LINKS_KEY = 'reelsmith-pack-links';
const getLinks = () => { try { return JSON.parse(localStorage.getItem(LINKS_KEY) || '[]'); } catch (e) { return []; } };
const setLinks = l => { try { localStorage.setItem(LINKS_KEY, JSON.stringify(l)); } catch (e) {} };
function linksCard() {
  const l = getLinks();
  return `<div class="card" style="margin-bottom:12px"><h3>${ic('link')}Your pack links</h3>
    <p class="desc" style="margin:4px 0 10px">Keep the Drive or download links of your packs here. Only you see them: they stay in this browser.</p>
    ${l.map((x, i) => `<div class="sfxi"><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit">${esc(x.name || x.url)}</a><button class="ibtn sm" data-lk="${i}" title="Remove">×</button></div>`).join('')}
    <div style="display:flex;gap:6px;margin-top:8px"><div class="search" style="flex:1;min-width:0">${ic('link')}<input type="text" id="lkUrl" placeholder="Paste a link"></div><button class="btn sm" id="lkAdd">${ic('plus')}Add</button></div></div>`;
}
function wireLinks(L) {
  const add = $('#lkAdd'); if (!add) return;
  add.onclick = () => { const raw = $('#lkUrl').value.trim(); const urls = raw.split(/\s+/).filter(u => /^https?:\/\//i.test(u)); if (!urls.length) return toast('Paste a link that starts with https://');
    const l = getLinks(); for (const u of urls) if (!l.some(x => x.url === u)) l.push({ url: u, name: '' }); setLinks(l); renderLeftKeepScroll(); toast(`${urls.length} link${urls.length === 1 ? '' : 's'} saved in this browser`); };
  L.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => { const l = getLinks(); l.splice(+b.dataset.lk, 1); setLinks(l); renderLeftKeepScroll(); });
}
function panelAssets(L) {
  const A = window.ReelAssets; if (!A) { L.innerHTML = '<div class="pbody"><p class="desc">Assets are not available.</p></div>'; return; }
  const st = A.state, n = A.items.length, keep = A.canKeep();
  const head = `<div class="ph"><h2>Your assets</h2><span class="desc">${n ? `${n} files from “${esc(A.folder)}”` : 'Your own graphics, overlays and sounds'}</span></div>`;
  const pick = `<input type="file" id="asDir" webkitdirectory multiple hidden>`;
  if (st === 'none' || st === 'needs-permission' || st === 'scanning') {
    L.innerHTML = head + `<div class="pbody">${linksCard()}<div class="card"><h3>${ic('folder')}${st === 'needs-permission' ? 'Reconnect your folder' : 'Connect your asset folder'}</h3>
      <p class="desc" style="margin:6px 0 12px">${st === 'scanning' ? 'Reading your folder… <b id="asCount">0</b> files so far.' : st === 'needs-permission'
        ? `Your browser needs your OK again to read “${esc(A.folder)}”. Nothing is uploaded.`
        : 'Pick the folder with your graphics, video overlays and sounds: any size, any number of sub-folders. Nothing is uploaded or copied. Every file gets a plain name and a category you can search: light leak, film burn, arrow, paper, whoosh…'}</p>
      ${st === 'scanning' ? '' : `<button class="btn" id="asConnect">${ic('folder')}${st === 'needs-permission' ? 'Reconnect folder' : 'Choose folder'}</button>`}
      ${keep ? '' : '<p class="desc" style="margin-top:10px">This browser keeps the folder for this visit only. Chrome or Edge remember it.</p>'}${pick}</div></div>`;
    wireAssetPick(L); wireLinks(L); return;
  }
  const cats = A.categories(), hits = A.search(asQuery, asCat), show = hits.slice(0, asLimit), missing = Object.values(project.media).filter(m => m.assetPath).length - Object.keys(project.media).filter(k => project.media[k].assetPath && media[k]).length;
  L.innerHTML = head + `<div class="pbody">${linksCard()}
    <div class="two" style="margin-bottom:10px"><button class="btn sm" id="asRescan">${ic('reset')}Rescan</button><button class="btn sm" id="asConnect">${ic('folder')}Change folder</button></div>
    ${missing > 0 ? `<button class="btn sm" id="asRelink" style="width:100%;margin-bottom:10px">${ic('link')}Relink ${missing} asset${missing === 1 ? '' : 's'} in this project</button>` : ''}
    <div class="search" style="margin-bottom:10px">${ic('search')}<input type="text" id="asQ" placeholder="Search: light leak, film burn, arrow, whoosh…" value="${esc(asQuery)}"></div>
    <div class="aschips"><button data-c="All" class="${asCat === 'All' ? 'on' : ''}">All ${n}</button><button data-c="Graphics" class="${asCat === 'Graphics' ? 'on' : ''}">Graphics</button><button data-c="Sounds" class="${asCat === 'Sounds' ? 'on' : ''}">Sounds</button>${cats.map(([c, k]) => `<button data-c="${esc(c)}" class="${asCat === c ? 'on' : ''}">${esc(c)} <span>${k}</span></button>`).join('')}</div>
    <p class="desc" style="margin:8px 0">${hits.length} match${hits.length === 1 ? '' : 'es'}. Tap one to add it at the playhead.${A.skipped ? ` ${A.skipped} other files (project files, LUTs, archives) are skipped.` : ''}</p>
    <div class="asgrid">${show.map((it, i) => `<button class="ascard ${it.kind}" data-i="${i}" title="${esc(it.path)}">${it.kind === 'audio' ? `<span class="asico">${ic('wave')}</span>` : `<img alt="" data-p="${esc(it.path)}">`}<b>${esc(it.name)}</b><small>${esc(it.cat)}${it.kind === 'video' ? ' · video' : ''}</small>${it.kind === 'audio' ? `<span class="asplay" data-play="${i}" title="Listen">${ic('play')}</span>` : ''}</button>`).join('') || '<p class="desc">No matches. Try another word.</p>'}</div>
    ${hits.length > asLimit ? `<button class="btn sm ghost" id="asMore" style="width:100%;margin-top:10px">Show more (${hits.length - asLimit} left)</button>` : ''}
    <button class="btn sm ghost" id="asForget" style="width:100%;margin-top:14px">Disconnect folder</button>${pick}</div>`;
  wireAssetPick(L); wireLinks(L);
  $('#asQ').oninput = e => { asQuery = e.target.value; asLimit = 120; const pos = e.target.selectionStart; renderLeftKeepScroll(); const q = $('#asQ'); q.focus(); q.setSelectionRange(pos, pos); };
  L.querySelectorAll('.aschips [data-c]').forEach(b => b.onclick = () => { asCat = b.dataset.c; asLimit = 120; renderLeft(); });
  $('#asRescan').onclick = async () => { toast('Rescanning your folder…', 1500); await A.rescan(c => { const el = $('#asCount'); if (el) el.textContent = c; }); };
  if ($('#asRelink')) $('#asRelink').onclick = () => relinkAssets(false);
  if ($('#asMore')) $('#asMore').onclick = () => { asLimit += 240; renderLeftKeepScroll(); };
  $('#asForget').onclick = async () => { await A.forget(); toast('Folder disconnected. Your files were not touched.'); };
  L.querySelectorAll('.ascard').forEach(c => c.onclick = async e => {
    const it = show[+c.dataset.i]; if (!it) return;
    if (e.target.closest('[data-play]')) { const b = await ReelSounds.buffer(it.name); if (!b) return toast('That sound could not be played'); actx = actx || new AudioContext(); actx.resume(); if (sfxPrev) try { sfxPrev.stop(); } catch (er) {} sfxPrev = actx.createBufferSource(); sfxPrev.buffer = b; sfxPrev.connect(actx.destination); sfxPrev.start(); return; }
    c.disabled = true; try { await addAsset(it); } finally { c.disabled = false; }
  });
  if (asObs) asObs.disconnect();
  asObs = new IntersectionObserver(ents => ents.forEach(en => { if (!en.isIntersecting) return; const img = en.target; asObs.unobserve(img); const it = A.items.find(x => x.path === img.dataset.p); if (it) A.thumb(it).then(u => { if (u) img.src = u; else img.classList.add('none'); }); }), { root: L.querySelector('.pbody'), rootMargin: '200px' });
  L.querySelectorAll('.asgrid img[data-p]').forEach(i => asObs.observe(i));
}
function wireAssetPick(L) {
  const A = window.ReelAssets, b = $('#asConnect'), inp = $('#asDir'); if (!b) return;
  b.onclick = async () => {
    if (A.state === 'needs-permission' && A.canKeep() && await A.reconnect()) return;
    const r = await A.connect(c => { const el = $('#asCount'); if (el) el.textContent = c; });
    if (r === null) inp.click(); else if (r) toast(`${A.items.length} assets ready`);
  };
  inp.onchange = async () => { if (inp.files.length) { await A.fromInput(inp.files); toast(`${A.items.length} assets ready`); } };
}
function panelAudio(L) {
  const A = project.audio, tg = (id, on, label, sub) => `<div class="toggle ${on ? 'on' : ''}" id="${id}" role="switch" aria-checked="${on}" tabindex="0"><span><b style="display:block">${label}</b><span class="desc">${sub}</span></span><div class="sw2"></div></div>`;
  const hasMusic = project.clips.some(c => c.track === 'audio');
  L.innerHTML = `<div class="ph"><h2>Audio</h2><span class="desc" id="audst">${esc(audioStatus)}</span></div><div class="pbody">
    ${sfxCard(tg)}
    <div class="card"><h3>${ic('mic')}Studio Sound</h3><p class="desc" style="margin:0 0 12px">Removes background noise, fan hum and room echo from your voice, then polishes it like a studio mic.</p>
      ${tg('aStudio', A.studio, 'Clean voice', 'AI noise reduction on the video track')}
      <div class="field" style="margin-top:12px;${A.studio ? '' : 'opacity:.45;pointer-events:none'}"><label>Strength <span id="aStrV">${Math.round(A.strength * 100)}%</span></label><input type="range" id="aStr" min=".2" max="1" step=".05" value="${A.strength}"></div>
      <div style="${A.studio ? '' : 'opacity:.45;pointer-events:none'}">${tg('aEnh', A.enhance, 'Voice enhance', 'Warm EQ, presence and gentle compression')}</div></div>
    <div class="card"><h3>${ic('gauge')}Loudness</h3>${tg('aNorm', A.normalize, 'Normalize', 'Even, Instagram-ready loudness')}</div>
    <div class="card"><h3>${ic('music')}Music</h3>${hasMusic ? '' : '<p class="desc" style="margin:0 0 10px">Drop a song on the Music track to use these.</p>'}
      ${tg('aDuck', A.duck, 'Auto-duck under voice', 'Music dips whenever you talk')}
      <div class="field" style="margin-top:12px"><label>Duck amount <span id="aDuckV">${Math.round(A.duckAmt * 100)}%</span></label><input type="range" id="aDuckA" min=".2" max=".95" step=".05" value="${A.duckAmt}"></div>
      <div class="two"><div class="field"><label>Fade in (s)</label><input type="number" id="aFi" min="0" max="10" step=".5" value="${A.fadeIn}"></div><div class="field"><label>Fade out (s)</label><input type="number" id="aFo" min="0" max="10" step=".5" value="${A.fadeOut}"></div></div></div>
    <div class="tip">${ic('wave')}<span>Preview plays the processed sound, and Export uses exactly the same mix.</span></div></div>`;
  const tog = (id, key) => { const el = $('#' + id); el.onclick = el.onkeydown = e => { if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; A[key] = !A[key]; commit(); renderLeft(); if (key === 'studio' && A.studio) setAudioStatus('Cleaning voice…'); }; };
  tog('aStudio', 'studio'); tog('aEnh', 'enhance'); tog('aNorm', 'normalize'); tog('aDuck', 'duck'); tog('aAutoSfx', 'autoSfx'); sfxWire(L);
  $('#aStr').oninput = e => { $('#aStrV').textContent = Math.round(e.target.value * 100) + '%'; }; $('#aStr').onchange = e => { A.strength = +e.target.value; commit(); };
  $('#aDuckA').oninput = e => { $('#aDuckV').textContent = Math.round(e.target.value * 100) + '%'; }; $('#aDuckA').onchange = e => { A.duckAmt = +e.target.value; commit(); };
  $('#aFi').onchange = e => { A.fadeIn = +e.target.value; commit(); }; $('#aFo').onchange = e => { A.fadeOut = +e.target.value; commit(); };
}

/* ---- thumbnails rendered with the real engine ---- */
const thumbEngine = new R.Engine(Object.assign(document.createElement('canvas'), { width: 180, height: 320 }));
const SAMPLE_WORDS = [{ w: 'Your', s: 0, e: .3 }, { w: 'website', s: .3, e: .8 }, { w: 'sells.', s: .8, e: 1.4 }, { w: 'Watch', s: 1.5, e: 1.9 }, { w: 'this.', s: 1.9, e: 3 }];
const thumbCache = {}; let thumbQueue = [];
function thumbSource() {
  const c = project.clips.find(c => c.track === 'video' && media[c.media]); const m = c && media[c.media];
  if (m && (m.poster || m.strip?.length || m.type === 'image')) return { key: c.media + (m.poster ? 'p' : '') + (m.posterMask ? 'm' : '') + (m.strip?.length || 0) + project.aspect, src: m.type === 'image' ? m.el : m.poster || m.strip[Math.floor(m.strip.length / 3)], mask: m.posterMask || null, place: placeOf(c) };
  return { key: 'ph' + project.aspect, src: PH, mask: PHM };
}
const capLabel = s => { const st = R.FX['pop-captions'].params.style, i = st.options.indexOf(s); return (st.labels || [])[i] || s; };
const SUB_FILTERS = [['top', 'Top picks'], ['behind', 'Behind you'], ['bold', 'Bold'], ['elegant', 'Elegant'], ['minimal', 'Minimal'], ['music', 'Music'], ['all', 'All']];
let subFilter = 'top';
function subList() { const S = window.Subtle; if (!S) return []; if (subFilter === 'top') return S.TOP; if (subFilter === 'all') return S.ORDER; if (subFilter === 'behind') return S.ORDER.filter(S.isBehind); return S.ORDER.filter(n => S.CATEGORY[n] === subFilter); }
function applyStudio(k) {
  const st = R.CAPTION_STUDIO[k]; project.fx = project.fx.filter(f => f.type !== 'caption-studio' && f.type !== 'pop-captions'); const f = R.fxi('caption-studio', 0, +duration().toFixed(3), { style: k, behind: !!st.behind }); f.lane = 0; project.fx.forEach(x => { if (x.lane != null) x.lane++; }); project.fx.push(f); compactLanes(); engine.cache = {}; commit(); sel = { kind: 'fx', id: f.id }; renderAll(); draw(); if (!project.words.length) toast('Transcribe in Script to see your words in this style', 3200); else toast(`${st.name} captions on — tweak them in the panel on the right`); }
function applySubtle(k) {
  project.fx = project.fx.filter(f => !['subtle-captions', 'caption-studio', 'pop-captions'].includes(f.type));
  const f = R.fxi('subtle-captions', 0, +duration().toFixed(3), { style: k }); f.lane = 0; project.fx.forEach(x => { if (x.lane != null) x.lane++; }); project.fx.push(f); compactLanes();
  engine.cache = {}; commit(); sel = { kind: 'fx', id: f.id }; renderAll(); seekTo(curT);
  toast(project.words.length ? `${R.SUBTLE.label(k)} captions on — tweak them on the right` : 'Transcribe in Script to see your words in this style', 3200);
}
const SUB_WORDS = (() => { const o = []; let t = 0; 'In 2023 Sarah built three websites without writing any code.'.split(' ').forEach(w => { o.push({ w, s: t, e: t + .34 }); t += .42; }); return o; })();
const subThumbCache = {};
let subThumbEngine = null;
function capThumbURL(k) { const p = 'vendor/capthumbs/' + k + '.jpg'; return window.__vfs ? window.__vfs(p) : p; }
async function drawSubThumb(b) {
  const k = b.dataset.sb, cv = b.querySelector('canvas'), key = k + thumbSrcKey + R.W + 'x' + R.H;
  if (!subThumbCache[key]) {
    const ts = thumbSource(); subThumbEngine = subThumbEngine || new R.Engine(Object.assign(document.createElement('canvas'), { width: 180, height: 320 })); const e = subThumbEngine; e.out.width = cv.width; e.out.height = cv.height;
    e.project = { duration: 4.8, accent: project.accent, words: SUB_WORDS, fps: 30, cuts: [], fx: [{ id: 'sb', type: 'subtle-captions', start: 0, end: 4.8, params: { style: k } }] };
    let tt = 1.45; try { const st = R.SUBTLE.styleOf({ style: k }), cap = R.SUBTLE.captionsFor({ words: SUB_WORDS, fps: 30, duration: 4.8, cuts: [] }, { style: k }, st); const b = (cap.big || [])[0]; if (b) tt = Math.min(b.endMs - 50, b.startMs + 600) / 1000; else { const pg = cap.pages.find(p => p.words.some(w => w.emphasis)) || cap.pages[0]; if (pg) tt = (pg.startMs + Math.min(pg.endMs, pg.words[pg.words.length - 1].endMs)) / 2000; } } catch (e) {}
    try { await R.subtlePrepare(e, tt); e.cache = {}; e.render(tt, ts.src, ts.mask, () => ts.src, ts.place); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(e.out, 0, 0, c.width, c.height); subThumbCache[key] = c; } catch (err) { console.warn(err); return; }
  }
  cv.getContext('2d').drawImage(subThumbCache[key], 0, 0, cv.width, cv.height);
}
const CS_WORDS = (() => { const o = []; let t = 0; 'I built 3 websites in 10 days without code'.split(' ').forEach(w => { o.push({ w, s: t, e: t + .32 }); t += .42; }); return o; })();
const csThumbCache = {};
function csThumb(style, time, out) {
  const ts = thumbSource(), st = R.CAPTION_STUDIO[style]; thumbEngine.out.width = out.width; thumbEngine.out.height = out.height;
  thumbEngine.project = { duration: 4.2, accent: project.accent, words: CS_WORDS, fx: [{ id: 'cs', type: 'caption-studio', start: 0, end: 4.2, params: { style, behind: !!st.behind, size: 1.15 } }] };
  thumbEngine.cache = {}; thumbEngine.freezes = {}; thumbEngine.stores = {};
  thumbEngine.render(time, ts.src, ts.mask, () => ts.src, ts.place); out.getContext('2d').drawImage(thumbEngine.out, 0, 0, out.width, out.height);
}
function drawCsThumb(b) { const k = b.dataset.cs, cv = b.querySelector('canvas'), key = k + thumbSrcKey + R.W + 'x' + R.H; if (!csThumbCache[key]) { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const st = R.CAPTION_STUDIO[k]; try { csThumb(k, st.words === 1 ? .95 : 1.55, c); } catch (e) { console.warn(e); } csThumbCache[key] = c; } cv.getContext('2d').drawImage(csThumbCache[key], 0, 0); }
function renderThumbFx(type, u, out, params = {}) {
  const d = R.FX[type], dur = d.dur || 3, ts = thumbSource();
  thumbEngine.out.width = out.width; thumbEngine.out.height = out.height;
  const p = Object.assign(type === 'picture-pop' || type === 'split-react' ? { asset: '__thumb' } : {}, params);
  thumbEngine.project = { duration: dur, accent: project.accent, words: SAMPLE_WORDS, fx: [{ id: 'th', type, start: 0, end: dur, params: p }] };
  thumbEngine.cache = {}; thumbEngine.freezes = {}; thumbEngine.stores = {};
  thumbEngine.render(u * dur, ts.src, ts.mask, () => ts.src, ts.place);
  out.getContext('2d').drawImage(thumbEngine.out, 0, 0, out.width, out.height);
}
function queueThumbs(cards) {
  const ts = thumbSource(); if (ts.key !== thumbSrcKey) { thumbSrcKey = ts.key; for (const k in thumbCache) delete thumbCache[k]; }
  const paint = card => { const type = card.dataset.fx, cv = card.querySelector('canvas'); if (!cv || !R.FX[type]) return;
    if (!thumbCache[type]) { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; renderThumbFx(type, R.FX[type].cat === 'Transition' ? .42 : .55, c); thumbCache[type] = c; }
    cv.getContext('2d').drawImage(thumbCache[type], 0, 0, cv.width, cv.height); };
  const todo = []; for (const c of cards) { if (thumbCache[c.dataset.fx]) paint(c); else todo.push(c); } rsLazy(todo, paint);
}
let animT = null;
function animThumb(card, type) {
  stopAnimThumb(); const cv = card.querySelector('canvas'), dur = R.FX[type].dur || 3; const t0 = performance.now(); let last = 0;
  const f = now => { if (now - last > 66) { last = now; const u = ((now - t0) / 1000 % (dur + .4)) / dur; renderThumbFx(type, Math.min(.999, u), cv); } animT = requestAnimationFrame(f); }; animT = requestAnimationFrame(f);
}
function stopAnimThumb(card, type) { if (animT) cancelAnimationFrame(animT); animT = null; if (card && thumbCache[type]) card.querySelector('canvas').getContext('2d').drawImage(thumbCache[type], 0, 0); }

/* ================= EDIT ACTIONS ================= */
function cutPoints() { const v = project.clips.filter(c => c.track === 'video').sort((a, b) => a.start - b.start), out = []; for (let i = 1; i < v.length; i++) if (Math.abs(v[i].start - clipEnd(v[i - 1])) < .05) out.push(v[i].start); return out; }
function addFx(type, at, extra = {}) {
  const d = R.FX[type], D = duration(), len = d.dur || D; let start = d.dur ? at : 0;
  if (d.cat === 'Transition') { const cuts = cutPoints(); if (cuts.length) { const c = cuts.reduce((a, b) => Math.abs(b - at) < Math.abs(a - at) ? b : a); if (Math.abs(c - at) < 3 || at === curT) start = c - len / 2; } }
  start = clamp(start, 0, Math.max(0, D - Math.min(len, D)));
  const f = R.fxi(type, start, Math.min(D, start + len), extra); let l = 0; while (!laneFree(l, f.start, f.end)) l++; f.lane = l; project.fx.push(f); commit(); select('fx', f.id); seekTo(d.cat === 'Transition' ? f.start + len * .3 : Math.max(curT, f.start)); toast(`${d.name} added`, 1600);
  return f;
}
/* every uploaded video goes on the timeline, one after another in the order picked, as a single undo step */
function autoPlace(ids) {
  ids = ids.filter(id => project.media[id]); if (!ids.length) return; const back = ids.filter(id => project.clips.some(c => c.media === id));
  commit();   // the files stay in Media, so Undo only takes them off the timeline
  const added = ids.filter(id => !back.includes(id)).map(id => addClipFromMedia(id, null, null, true)).filter(Boolean);
  if (back.length) { engine.cache = {}; renderAll(); seekTo(curT); if (!added.length) { fitZoom(); toast(back.length === 1 ? 'Your clip is back in the timeline' : `${back.length} clips are back in the timeline`, 2500); } }
  if (!added.length) return;
  const v = added.find(c => c.track === 'video') || added[0], n = k => added.filter(c => project.media[c.media].type === k).length, say = [[n('video'), 'video'], [n('image'), 'photo']].filter(x => x[0]).map(([k, w]) => k === 1 ? w : `${k} ${w}s`).concat(n('audio') ? ['music'] : []);
  commit(); select('clip', v.id); fitZoom(); seekTo(v.start); if (v.track === 'video') $('#empty').classList.add('hide');
  toast(`${(say.length > 1 ? say.slice(0, -1).join(', ') + ' and ' + say[say.length - 1] : say[0]).replace(/^./, m => m.toUpperCase())} added to the timeline`, 3500, { label: 'Undo', fn: undo });
}
/* a clip you add is never left outside the part of the timeline you can see */
function reveal(c) { const [t0, t1] = viewT(); if (c.start < t0 - .01 || Math.min(clipEnd(c), c.start + (t1 - t0) * .5) > t1) fitZoom(); }
function addClipFromMedia(id, at, track, quiet) {
  const d = project.media[id]; if (!d) return;
  track = track || (d.type === 'audio' ? 'audio' : 'video'); if (track === 'video' && d.type === 'audio') track = 'audio';
  if (track === 'audio' && d.type === 'image') { toast('Images go on the video track'); return; }
  const len = d.type === 'image' ? 4 : d.duration;
  const lane = project.clips.filter(c => c.track === track);
  let start = at == null ? (lane.length ? Math.max(...lane.map(clipEnd)) : 0) : at;
  start = fitSlot(track, start, len, null);
  const first = !project.clips.some(c => c.track === 'video') && track === 'video';
  const c = { id: uid('c'), media: id, track, start: +start.toFixed(3), in: 0, out: +len.toFixed(3), volume: track === 'audio' ? .35 : 1, muted: false, speed: 1, fit: 'fill', zoom: 1, x: 0, y: 0 };
  if (track === 'video' && d.w && d.h) { const sr = d.w / d.h, cr = R.W / R.H; if (Math.abs(sr - cr) > .25) c.fit = 'blur'; }
  project.clips.push(c); if (quiet) return c; commit(); select('clip', c.id); if (first) { fitZoom(); seekTo(0); } else { reveal(c); seekTo(curT); } if (tab === 'media') renderLeftKeepScroll();
  $('#empty').classList.add('hide');
}
function fitSlot(track, t, len, ignoreId) {
  const lane = project.clips.filter(c => c.track === track && c.id !== ignoreId).map(c => [c.start, clipEnd(c)]).sort((a, b) => a[0] - b[0]);
  let s = Math.max(0, t); for (const [a, b] of lane) { if (s + len <= a + 1e-6) break; if (s < b - 1e-6) s = b; } return s;
}
function findSel() { if (!sel) return null; if (sel.kind === 'fx') return project.fx.find(f => f.id === sel.id); if (sel.kind === 'clip') return project.clips.find(c => c.id === sel.id); if (sel.kind === 'word') return project.words[sel.id]; return null; }
let multi = null; // [{kind,id}] when many items are selected (Ctrl+A or a track name)
function isSel(kind, id) { return multi ? multi.some(m => m.kind === kind && m.id === id) : sel?.kind === kind && sel.id === id; }
function select(kind, id) { multi = null; if (kind && txSel) { txSel = txFix = null; paintTxSel(); } sel = kind ? { kind, id } : null; renderTimeline(); renderInsp(); placeHandle(); }
const CAPTION_FX = ['pop-captions', 'caption-studio', 'subtle-captions'];
function groupItems(group) {
  const fx = project.fx, out = [];
  if (group === 'all' || group === 'fx') fx.filter(f => group === 'all' || !CAPTION_FX.includes(f.type)).forEach(f => out.push({ kind: 'fx', id: f.id }));
  if (group === 'cap') { fx.filter(f => CAPTION_FX.includes(f.type)).forEach(f => out.push({ kind: 'fx', id: f.id })); }
  if (group === 'all' || group === 'cap') project.words.forEach((w, i) => out.push({ kind: 'word', id: i }));
  if (group === 'all' || group === 'video') project.clips.filter(c => c.track === 'video').forEach(c => out.push({ kind: 'clip', id: c.id }));
  if (group === 'all' || group === 'audio') project.clips.filter(c => c.track === 'audio').forEach(c => out.push({ kind: 'clip', id: c.id }));
  return out;
}
const GROUP_NAME = { all: 'everything', fx: 'all effects', cap: 'all captions', video: 'all video clips', audio: 'all music' };
function selectGroup(group) {
  const items = groupItems(group); if (!items.length) { toast(group === 'all' ? 'The timeline is empty' : `No ${GROUP_NAME[group].replace('all ', '')} to select`); return; }
  sel = null; multi = items; multi.group = group; renderTimeline(); renderInsp(); placeHandle();
  toast(`Selected ${GROUP_NAME[group]} (${items.length}) — press Delete to remove`, 3000);
}
function deleteMulti() {
  if (!multi || !multi.length) return; const n = multi.length, g = multi.group;
  const fxIds = new Set(multi.filter(m => m.kind === 'fx').map(m => m.id)), clipIds = new Set(multi.filter(m => m.kind === 'clip').map(m => m.id)), words = new Set(multi.filter(m => m.kind === 'word').map(m => m.id));
  project.fx = project.fx.filter(f => !fxIds.has(f.id)); project.clips = project.clips.filter(c => { if (clipIds.has(c.id)) { delete clipEls[c.id]; return false; } return true; });
  if (words.size) project.words = project.words.filter((w, i) => !words.has(i));
  multi = null; sel = null; engine.cache = {}; commit(); renderAll(); seekTo(Math.min(curT, Math.max(0, duration() - .05)));
  toast(`Deleted ${GROUP_NAME[g] || n + ' items'}`, 4000, { label: 'Undo', fn: undo });
}
function deleteSel() {
  const o = findSel(); if (!o) return;
  if (sel.kind === 'fx') project.fx = project.fx.filter(f => f !== o);
  if (sel.kind === 'clip') { project.clips = project.clips.filter(c => c !== o); delete clipEls[o.id]; }
  if (sel.kind === 'word') project.words = project.words.filter((w, i) => i !== sel.id);
  sel = null; engine.cache = {}; commit(); renderAll(); seekTo(curT); toast('Deleted', 2500, { label: 'Undo', fn: undo });
}
function duplicateSel() {
  const o = findSel(); if (!o || sel.kind === 'word') return; const c = JSON.parse(JSON.stringify(o));
  if (sel.kind === 'fx') { const len = o.end - o.start; c.id = uid(o.type); c.start = +Math.max(0, Math.min(duration() - len, o.end)).toFixed(3); c.end = +(c.start + len).toFixed(3); project.fx.push(c); commit(); select('fx', c.id); }
  else { c.id = uid('c'); c.start = fitSlot(c.track, clipEnd(o), clipLen(o), null); project.clips.push(c); commit(); select('clip', c.id); }
}
function splitAt() {
  let target = sel && findSel();
  if (sel?.kind === 'clip' && target && (curT <= target.start || curT >= clipEnd(target))) target = null;
  if (sel?.kind === 'fx' && target && (curT <= target.start || curT >= target.end)) target = null;
  if (!target || sel?.kind === 'word') { const c = clipAt(curT); if (c) { target = c; sel = { kind: 'clip', id: c.id }; } }
  if (!target) return toast('Put the playhead over a clip to split it');
  if (sel.kind === 'clip') {
    if (curT - target.start < .05 || clipEnd(target) - curT < .05) return; const [lp, rp] = erSplitRanges(target, curT);
    const b = { ...JSON.parse(JSON.stringify(target)), id: uid('c'), start: +curT.toFixed(3), in: +rp.in.toFixed(3), out: +rp.out.toFixed(3), transIn: null, fadeIn: 0 };
    target.in = +lp.in.toFixed(3); target.out = +lp.out.toFixed(3); target.fadeOut = 0; project.clips.push(b); commit(); select('clip', b.id);
  } else { const b = { ...JSON.parse(JSON.stringify(target)), id: uid(target.type), start: +curT.toFixed(3) }; target.end = +curT.toFixed(3); project.fx.push(b); commit(); select('fx', b.id); }
  toast('Split');
}
function applyPreset(k) {
  const p = R.PRESETS[k]; if (!project.words.length) toast('Tip: transcribe first — styles key off your words', 3500);
  const had = project.fx.length; project.fx = p.build(R.shownWords(project.words), duration());
  for (const c of cutPoints()) if (k !== 'clean-creator') project.fx.push(R.fxi(k === 'cinematic' ? 'dip' : k === 'editorial' ? 'swipe' : 'zoom-through', Math.max(0, c - .3), c + .3, {}));
  engine.cache = {}; commit(); select(null); seekTo(curT);
  toast(`${p.name} applied${had ? ' — replaced ' + had + ' effects' : ''}`, 3000, { label: 'Undo', fn: undo });
}

/* ================= TIMELINE ================= */
const HEAD = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--trackhead')) || 150;
const tX = t => HEAD() + t * pxs;
function laneWidth() { return Math.max($('#tlScroll').clientWidth - HEAD(), (duration() + 6) * pxs); }
function laneFree(lane, st, en, ignoreId) { return !project.fx.some(f => f.id !== ignoreId && f.lane != null && f.lane === lane && f.start < en - 1e-6 && f.end > st + 1e-6); }
function ensureLanes() { for (const f of project.fx) if (f.lane == null) { let l = 0; while (!laneFree(l, f.start, f.end, f.id)) l++; f.lane = l; } compactLanes(); }
function compactLanes() { const used = [...new Set(project.fx.map(f => f.lane ?? 0))].sort((a, b) => a - b), map = {}; used.forEach((l, i) => map[l] = i); project.fx.forEach(f => f.lane = map[f.lane ?? 0]); }
function nLanesExcept(id) { const l = project.fx.filter(f => f.id !== id).map(f => f.lane ?? 0); return l.length ? Math.max(...l) + 1 : 0; }
function nLanes() { return project.fx.length ? Math.max(...project.fx.map(f => f.lane ?? 0)) + 1 : 1; }
function packFx() { const lanes = [], out = {}; [...project.fx].sort((a, b) => a.start - b.start || b.end - a.end).forEach(f => { let i = lanes.findIndex(e => e <= f.start + 1e-6); if (i < 0) { i = lanes.length; lanes.push(0); } lanes[i] = f.end; out[f.id] = i; }); return { map: out, n: Math.max(1, lanes.length) }; }
let packed = { map: {}, n: 1 }, frozenPack = null;
function renderTimeline() {
  const inner = $('#tlInner'), lw = laneWidth(); if (!frozenPack) ensureLanes(); packed = { n: Math.max(nLanes(), frozenPack ? frozenPack.n : 0) };
  let h = `<div class="trow ruler"><div class="thead">${fmt(curT)}</div><div class="tlane" id="rulerLane" style="width:${lw}px">${rulerHTML(lw)}</div></div>`;
  for (let i = 0; i < packed.n; i++) h += `<div class="trow fx" data-lane="fx" data-l="${i}"><div class="thead" title="Click to select all effects">${i === 0 ? ic('spark') + 'Effects' : ''}<span class="lnum">${packed.n > 1 ? 'L' + (i + 1) : ''}</span></div><div class="tlane" style="width:${lw}px">${i === 0 && !project.fx.length ? '<span class="lanehint">Drag effects here</span>' : ''}</div></div>`;
  h += `<div class="trow cap" data-lane="cap"><div class="thead" title="Click to select all captions">${ic('cc')}Captions</div><div class="tlane" style="width:${lw}px">${project.words.length ? '' : '<span class="lanehint">Transcribe in the Script panel</span>'}</div></div>`;
  const vm = project.clips.filter(c => c.track === 'video'), vMuted = vm.length && vm.every(c => c.muted);
  h += `<div class="trow vid" data-lane="video"><div class="thead" title="Click to select all video clips">${ic('film')}Video<span class="sp"></span><button class="ibtn" id="muteV" title="${vMuted ? 'Unmute' : 'Mute'} video sound">${ic(vMuted ? 'volx' : 'vol')}</button></div><div class="tlane" style="width:${lw}px">${vm.length ? '' : '<span class="lanehint">Drop your video here</span>'}</div></div>`;
  h += `<div class="trow aud" data-lane="audio"><div class="thead" title="Click to select all music">${ic('music')}Music</div><div class="tlane" style="width:${lw}px">${project.clips.some(c => c.track === 'audio') ? '' : '<span class="lanehint">Drop music here</span>'}${sfxEvents().map(e => `<i class="sfxmk ${e.auto ? 'auto' : ''}" style="left:${(e.at * pxs).toFixed(1)}px" title="${esc(e.sound)} · ${fmt(e.at)}${e.auto ? ' (auto)' : ''}"></i>`).join('')}</div></div>`;
  h += `<div id="playhead"></div><div id="snapline"></div><div id="dropghost"></div>`;
  inner.innerHTML = h; inner.style.width = (HEAD() + lw) + 'px';
  const fxRows = $$('.trow.fx .tlane');
  for (const f of project.fx) {
    const d = fxDef(f); if (!d) continue; const el = document.createElement('div');
    el.className = 'item fxi' + (isSel('fx', f.id) ? ' sel' : ''); el.dataset.id = f.id; el.style.setProperty('--cc', CATCOL[d.cat]);
    el.style.left = f.start * pxs + 'px'; el.style.width = Math.max(8, (f.end - f.start) * pxs) + 'px'; el.title = `${d.name} · ${fmt(f.start)} → ${fmt(f.end)}`;
    const extra = f.type === 'my-asset' ? ((project.media[f.params?.asset] || {}).label || (project.media[f.params?.asset] || {}).name || '') : d.cat === 'Preset' && window.VXUI && VXUI.label ? VXUI.label(f) : d.cat === 'Preset' ? (() => { const e = Object.entries(d.params).find(([k, s]) => s.type === 'text' && String(f.params?.[k] ?? s.def).trim()); return e ? (f.params?.[e[0]] ?? e[1].def) : ''; })() : (f.params?.text || (f.params?.style && d.params.style ? ((d.params.style.labels || [])[d.params.style.options.indexOf(f.params.style)] || f.params.style) : '') || f.params?.look || ''); el.innerHTML = `<div class="h l"></div><span>${esc(d.name)}${extra ? ' · ' + esc(String(extra).replace(/\n/g, ' ')) : ''}</span><div class="h r"></div>`;
    (fxRows[f.lane ?? 0] || fxRows[0])?.appendChild(el); bindItem(el, 'fx', f);
  }
  const capLane = $('.trow.cap .tlane');
  project.words.forEach((w, i) => { const el = document.createElement('div'); el.className = 'word' + (isSel('word', i) ? ' sel' : '') + (w.hide ? ' hid' : ''); el.style.left = w.s * pxs + 'px'; el.style.width = pxs < 14 ? Math.max(1, (w.e - w.s) * pxs) + 'px' : Math.max(4, (w.e - w.s) * pxs - 1) + 'px'; if (pxs < 14) el.classList.add('tiny'); el.textContent = pxs > 25 ? w.w : ''; el.title = w.w; el.onpointerdown = e => { e.stopPropagation(); select('word', i); seekTo(w.s + .01); }; capLane.appendChild(el); });
  for (const c of project.clips) {
    const lane = $(c.track === 'video' ? '.trow.vid .tlane' : '.trow.aud .tlane'), d = project.media[c.media] || { name: 'missing', type: 'video' };
    const el = document.createElement('div'); el.className = `item clip ${c.track === 'audio' ? 'aud' : ''} ${d.type === 'image' ? 'img' : ''} ${c.muted ? 'muted' : ''} ${isSel('clip', c.id) ? 'sel' : ''}`;
    el.dataset.id = c.id; const len = clipLen(c); el.style.left = c.start * pxs + 'px'; el.style.width = Math.max(8, len * pxs) + 'px';
    el.innerHTML = `<canvas class="strip"></canvas><canvas class="wave"></canvas><div class="cl">${ic(d.type === 'audio' ? 'music' : d.type === 'image' ? 'image' : 'film')}${esc(d.name)} <em>${len.toFixed(1)}s${c.ramp ? ' · ramp' : spd(c) !== 1 ? ' · ' + spd(c) + '×' : ''}${c.reversed ? ' · rev' : ''}${c.grade && !ER.isNeutral(c.grade) ? ' · ' + esc(c.grade.look || 'graded') : ''}${c.transIn ? ' · ' + c.transIn.kind : ''}${c.freeze ? ' · freeze' : ''}</em>${c.muted ? ic('volx') : ''}</div><div class="h l"></div><div class="h r"></div>`;
    el.querySelectorAll('.cl svg').forEach(s => s.style.cssText = 'width:12px;height:12px');
    lane.appendChild(el); paintClip(el, c); bindItem(el, 'clip', c);
  }
  const mv = $('#muteV'); if (mv) mv.onclick = e => { e.stopPropagation(); const v = !vMuted; project.clips.filter(c => c.track === 'video').forEach(c => c.muted = v); commit(); renderTimeline(); renderInsp(); };
  $('#rulerLane').onpointerdown = rulerDown; erBindRuler();
  $$('.trow .tlane').forEach(l => { if (l.id !== 'rulerLane') l.addEventListener('pointerdown', laneDown); });
  placePlayhead();
}
function rulerHTML(lw) {
  const steps = [.1, .25, .5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600]; const maj = steps.find(s => s * pxs >= 70) || 3600, minr = maj / (maj >= 1 ? 5 : 2.5);
  let h = ''; const end = lw / pxs;
  for (let k = 0; k * minr <= end; k++) { const t = +(k * minr).toFixed(4); const isM = Math.abs(t / maj - Math.round(t / maj)) < 1e-6; h += `<div class="tk ${isM ? 'maj' : 'min'}" style="left:${t * pxs}px"></div>`; if (isM) h += `<div class="lb" style="left:${t * pxs}px">${maj < 1 ? fmt(t) : fmt(t, false)}</div>`; }
  return h + erRulerExtra();
}
function paintClip(el, c) {
  const m = media[c.media], len = clipLen(c), w = Math.max(8, Math.round(len * pxs)), hgt = c.track === 'video' ? 58 : 38, k = spd(c);
  const st = el.querySelector('canvas.strip'), wv = el.querySelector('canvas.wave');
  const cw = Math.min(w, 16000), sx = cw / w;   // browsers refuse very wide pictures: draw smaller and let it stretch
  if (m && c.track === 'video') {
    st.width = cw; st.height = hgt; const x = st.getContext('2d'); x.scale(sx, 1); const tw = hgt * 9 / 16;
    if (m.type === 'image') { for (let px = 0; px < w; px += tw) x.drawImage(m.thumb, px, 0, tw, hgt); }
    else if (m.strip?.length) { for (let px = 0; px < w; px += tw) { const t = erSrc(c, c.start + (px + tw / 2) / pxs); const i = clamp(Math.floor(t / m.duration * m.strip.length), 0, m.strip.length - 1); x.drawImage(m.strip[i], px, 0, tw, hgt); } x.fillStyle = 'rgba(10,10,30,.35)'; x.fillRect(0, 0, w, hgt); }
  }
  if (m && m.peaks) {
    wv.width = cw; wv.height = hgt; const x = wv.getContext('2d'), mid = c.track === 'video' ? hgt - 9 : hgt / 2, amp = c.track === 'video' ? 8 : hgt / 2 - 4;
    x.scale(sx, 1); x.fillStyle = c.track === 'video' ? 'rgba(255,255,255,.75)' : 'rgba(74,222,128,.9)';
    for (let px = 0; px < w; px += 2 / sx) { const t = erSrc(c, c.start + px / pxs), i = Math.floor(t * 50), v = m.peaks[i] || 0; const hh = Math.max(1, v * amp); x.fillRect(px, mid - hh, 1.4 / sx, hh * 2); }
    if (c.track === 'audio' && m.beats && c === erMusicClip()) { const bars = new Set(erBeatTimes(true)); x.fillStyle = 'rgba(255,255,255,.55)'; for (const b of erBeatTimes()) { const px = (b - c.start) * pxs; if (px < 0 || px > w) continue; x.fillRect(px, 0, bars.has(b) ? 2 : 1, bars.has(b) ? hgt : 6); } }
  }
  const fcv = c.track === 'video' && m && m.type !== 'audio' ? st : m && m.peaks ? wv : null; if (fcv && (c.fadeIn || c.fadeOut)) { const x = fcv.getContext('2d'), H2 = fcv.height; x.fillStyle = 'rgba(0,0,0,.45)'; if (c.fadeIn) { x.beginPath(); x.moveTo(0, 0); x.lineTo(c.fadeIn * pxs, 0); x.lineTo(0, H2); x.fill(); } if (c.fadeOut) { const e = w; x.beginPath(); x.moveTo(e, 0); x.lineTo(e - c.fadeOut * pxs, 0); x.lineTo(e, H2); x.fill(); } }
}
function placePlayhead() { const p = $('#playhead'); if (p) p.style.left = tX(curT) + 'px'; const np = $('#tlNav .np'); if (np) np.style.left = clamp(curT / navT(), 0, 1) * 100 + '%'; const rh = $('.trow.ruler .thead'); if (rh) rh.textContent = fmt(curT); }
function followPlayhead() { const s = $('#tlScroll'), x = tX(curT); if (x > s.scrollLeft + s.clientWidth - 60 || x < s.scrollLeft + HEAD()) s.scrollLeft = x - HEAD() - 40; }
function timeFromEvent(e) { const r = $('#tlInner').getBoundingClientRect(); return (e.clientX - r.left - HEAD()) / pxs; }
function rulerDown(e) { e.preventDefault(); if (playing) stop(); const go = ev => seekTo(snapT(timeFromEvent(ev), null, true)); go(e); const mv = ev => go(ev); window.addEventListener('pointermove', mv); window.addEventListener('pointerup', () => { window.removeEventListener('pointermove', mv); $('#snapline').style.display = 'none'; }, { once: true }); }
$('#tlInner').addEventListener('pointerdown', e => { if (e.target.id === 'playhead') rulerDown(e); });
function laneDown(e) { if (e.target.closest('.item,.word,.ibtn')) return; if (playing) stop(); select(null); seekTo(timeFromEvent(e)); }
function snapPoints(ignoreId) { const p = [0, duration(), curT]; for (const c of project.clips) if (c.id !== ignoreId) p.push(c.start, clipEnd(c)); for (const f of project.fx) if (f.id !== ignoreId) p.push(f.start, f.end, (f.start + f.end) / 2); for (const w of project.words) p.push(w.s); for (const m of project.markers || []) p.push(m.t); if (project.inP != null) p.push(project.inP); if (project.outP != null) p.push(project.outP); if (erSnapBeats) p.push(...erBeatTimes()); return p; }
function snapT(t, ignoreId, noPlayhead) {
  const sl = $('#snapline'); if (!snapOn) { sl.style.display = 'none'; return t; }
  const thr = 8 / pxs; let best = null, bd = thr;
  for (const p of snapPoints(ignoreId)) { if (noPlayhead && p === curT) continue; const d = Math.abs(p - t); if (d < bd) { bd = d; best = p; } }
  if (best != null) { sl.style.display = 'block'; sl.style.left = tX(best) + 'px'; return best; }
  sl.style.display = 'none'; return t;
}
function bindItem(el, kind, o) {
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0) return; e.stopPropagation(); e.preventDefault();
    const mode = e.target.classList.contains('l') ? 'l' : e.target.classList.contains('r') ? 'r' : 'm';
    if (!(sel && sel.kind === kind && sel.id === o.id)) { sel = { kind, id: o.id }; $$('.item.sel').forEach(x => x.classList.remove('sel')); el.classList.add('sel'); renderInsp(); placeHandle(); }
    const x0 = e.clientX, y0 = e.clientY, s = JSON.parse(JSON.stringify(o)); let moved = false, laneMoved = false; frozenPack = { n: packed.n }; el.setPointerCapture(e.pointerId);
    const len = kind === 'fx' ? s.end - s.start : clipLen(s), k = kind === 'clip' ? spd(o) : 1, mdur = kind === 'clip' ? (project.media[o.media]?.type === 'image' ? 3600 : project.media[o.media]?.duration || s.out) : 0;
    el.onpointermove = ev => {
      const dt = (ev.clientX - x0) / pxs; if (!moved && Math.abs(ev.clientX - x0) < 3 && Math.abs(ev.clientY - y0) < 6) return; moved = true;
      if (kind === 'fx' && mode === 'm') {
        const rowH = $('.trow.fx')?.getBoundingClientRect().height || 30, maxL = nLanesExcept(o.id), tl = clamp((s.lane ?? 0) + Math.round((ev.clientY - y0) / rowH), 0, maxL);
        if (tl !== (o.lane ?? 0)) { o.lane = tl; laneMoved = true; let rows = $$('.trow.fx'); if (tl >= rows.length) { const last = rows[rows.length - 1], nr = last.cloneNode(false); nr.innerHTML = `<div class="thead"><span class="lnum">L${tl + 1}</span></div><div class="tlane" style="width:${laneWidth()}px"></div>`; nr.dataset.l = tl; last.after(nr); frozenPack.n = tl + 1; rows = $$('.trow.fx'); } el.style.transform = `translateY(${rows[tl].getBoundingClientRect().top - rows[s.lane ?? 0].getBoundingClientRect().top}px)`; el.classList.add('lifting'); }
      }
      if (kind === 'fx') {
        if (mode === 'm') { let ns = s.start + dt; const isT = fxDef(o).cat === 'Transition'; const a = snapT(ns, o.id), b = snapT(ns + len, o.id), c = isT ? snapT(ns + len / 2, o.id) : null; if (isT && c !== ns + len / 2) ns = c - len / 2; else ns = Math.abs(a - ns) <= Math.abs(b - ns - len) ? a : b - len; o.start = +clamp(ns, 0, duration() - len).toFixed(3); o.end = +(o.start + len).toFixed(3); }
        if (mode === 'l') o.start = +clamp(snapT(s.start + dt, o.id), 0, o.end - .1).toFixed(3);
        if (mode === 'r') o.end = +clamp(snapT(s.end + dt, o.id), o.start + .1, duration()).toFixed(3);
        el.style.left = o.start * pxs + 'px'; el.style.width = (o.end - o.start) * pxs + 'px';
      } else {
        const others = project.clips.filter(c => c.track === o.track && c.id !== o.id);
        const prevEnd = Math.max(0, ...others.filter(c => clipEnd(c) <= s.start + 1e-6).map(clipEnd));
        const nextStart = Math.min(1e9, ...others.filter(c => c.start >= s.start + len - 1e-6).map(c => c.start));
        if (mode === 'm') { let ns = s.start + dt; const a = snapT(ns, o.id), b = snapT(ns + len, o.id); ns = Math.abs(a - ns) <= Math.abs(b - ns - len) ? a : b - len; o.start = +Math.max(0, ns).toFixed(3); }
        if (mode === 'l') { const ns = clamp(snapT(s.start + dt, o.id), Math.max(prevEnd, s.start - s.in / k), s.start + len - .1); o.start = +ns.toFixed(3); const v = +erSrc(s, ns).toFixed(3); if (s.reversed) o.out = v; else o.in = Math.max(0, v); }
        if (mode === 'r') { const ne = clamp(snapT(s.start + len + dt, o.id), s.start + .1, Math.min(nextStart, s.start + (mdur - s.in) / k)); const v = +erSrc(s, ne).toFixed(3); if (s.reversed) o.in = Math.max(0, v); else o.out = v; }
        el.style.left = o.start * pxs + 'px'; el.style.width = clipLen(o) * pxs + 'px'; paintClip(el, o);
      }
      engine.cache = {}; if (!playing) seekTo(curT);
    };
    el.onpointerup = () => {
      el.onpointermove = null; frozenPack = null; $('#snapline').style.display = 'none'; el.classList.remove('lifting'); el.style.transform = '';
      if (kind === 'fx' && laneMoved) { let l = o.lane ?? 0; if (!laneFree(l, o.start, o.end, o.id)) { const dir = l >= (s.lane ?? 0) ? 1 : -1; let found = null; for (let d = 0; d < 40 && found == null; d++) for (const c of [l + dir * d, l - dir * d]) if (c >= 0 && laneFree(c, o.start, o.end, o.id)) { found = c; break; } o.lane = found ?? nLanes(); if (found != null && found !== l) toast('That layer is busy there — placed on L' + (found + 1)); } compactLanes(); engine.cache = {}; }
      if (kind === 'clip' && mode === 'm' && moved) o.start = +fitSlot(o.track, o.start, clipLen(o), o.id).toFixed(3);
      if (moved) { commit(); renderTimeline(); renderInsp(); seekTo(curT); }
    };
    el.ondblclick = () => seekTo(o.start + .02);
  });
}

/* drag from panels */
let dragPayload = null;
const scrollEl = $('#tlScroll');
scrollEl.addEventListener('dragover', e => {
  const files = e.dataTransfer.types.includes('Files'); if (!dragPayload && !files) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
  let t = Math.max(0, snapT(timeFromEvent(e), null)); const g = $('#dropghost'), row = e.target.closest('.trow');
  $$('.lane-over').forEach(x => x.classList.remove('lane-over'));
  let target = row?.dataset.lane, len = 3;
  if (dragPayload?.kind === 'fx') { target = 'fx'; const d = R.FX[dragPayload.type]; len = d.dur || duration(); if (!d.dur) t = 0; if (d.cat === 'Transition') { const cs = cutPoints(); const c = cs.find(c => Math.abs(c - t) < 40 / pxs); if (c != null) t = c - len / 2; } }
  if (dragPayload?.kind === 'media') { const d = project.media[dragPayload.id]; target = d.type === 'audio' ? 'audio' : target === 'fx' && d.type === 'image' ? 'fx' : 'video'; len = target === 'fx' ? 3 : d.type === 'image' ? 4 : d.duration; }
  const rowEl = target === 'fx' ? $('.trow.fx') : target === 'audio' ? $('.trow.aud') : target === 'video' || files ? $('.trow.vid') : row;
  if (rowEl) { rowEl.querySelector('.tlane').classList.add('lane-over'); const rr = rowEl.getBoundingClientRect(), ir = $('#tlInner').getBoundingClientRect(); g.style.display = 'block'; g.style.left = tX(t) + 'px'; g.style.width = len * pxs + 'px'; g.style.top = (rr.top - ir.top + 3) + 'px'; g.style.height = (rr.height - 6) + 'px'; }
});
scrollEl.addEventListener('dragleave', e => { if (!scrollEl.contains(e.relatedTarget)) { $('#dropghost').style.display = 'none'; $$('.lane-over').forEach(x => x.classList.remove('lane-over')); } });
scrollEl.addEventListener('drop', async e => {
  e.preventDefault(); $('#dropghost').style.display = 'none'; $('#snapline').style.display = 'none'; $$('.lane-over').forEach(x => x.classList.remove('lane-over'));
  const t = Math.max(0, snapT(timeFromEvent(e), null)), row = e.target.closest('.trow')?.dataset.lane;
  if (e.dataTransfer.files.length) { const ids = await importFiles([...e.dataTransfer.files]); let at = t; for (const id of ids) { addClipFromMedia(id, at); const c = project.clips[project.clips.length - 1]; at = clipEnd(c); } return; }
  let p = dragPayload; try { p = JSON.parse(e.dataTransfer.getData('text/reelsmith')); } catch (err) {}
  if (!p) return;
  if (p.kind === 'fx') addFx(p.type, t, p.params ? JSON.parse(JSON.stringify(p.params)) : {});
  if (p.kind === 'media') { const ty = project.media[p.id]?.type; if (row === 'fx' && ty !== 'audio') addFx('picture-pop', t, { asset: p.id }); else addClipFromMedia(p.id, t, ty === 'audio' ? 'audio' : 'video'); }
  dragPayload = null;
});

/* preview: drop + drag positioning */
const stage = $('#stage');
stage.addEventListener('dragover', e => { e.preventDefault(); stage.classList.add('dragover'); });
stage.addEventListener('dragleave', () => stage.classList.remove('dragover'));
stage.addEventListener('drop', async e => {
  e.preventDefault(); stage.classList.remove('dragover');
  if (e.dataTransfer.files.length) { const files = [...e.dataTransfer.files]; const rec = files.find(f => f.name.endsWith('.json')); if (rec) return importRecipe(JSON.parse(await rec.text())); autoPlace(await importFiles(files)); return; }
  let p = dragPayload; try { p = JSON.parse(e.dataTransfer.getData('text/reelsmith')); } catch (err) {}
  if (p?.kind === 'fx') addFx(p.type, curT); if (p?.kind === 'media') addClipFromMedia(p.id);
});
function dragTarget() { const o = findSel(); if (!o) return null; if (sel.kind === 'fx' && 'x' in (R.FX[o.type].params || {}) && 'y' in R.FX[o.type].params) return { kind: 'fx', o }; if (sel.kind === 'clip' && o.track === 'video') return { kind: 'clip', o }; return null; }
function placeHandle() {
  const h = $('#handle'), d = dragTarget(); stage.classList.toggle('dragmode', !!d);
  if (!d || d.kind !== 'fx' || curT < d.o.start || curT > d.o.end) { h.style.display = 'none'; return; }
  const p = d.o.params, df = R.FX[d.o.type].params; h.style.display = 'block'; h.style.left = ((p.x ?? df.x.def) * 100) + '%'; h.style.top = ((p.y ?? df.y.def) * 100) + '%';
}
stage.addEventListener('pointerdown', e => {
  const d = dragTarget(); if (!d || e.target.closest('#empty')) return; e.preventDefault(); stage.setPointerCapture(e.pointerId);
  const r = stage.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, st = { x: d.o.x || 0, y: d.o.y || 0 };
  const mv = ev => {
    if (d.kind === 'fx') { d.o.params.x = +clamp((ev.clientX - r.left) / r.width, 0, 1).toFixed(3); d.o.params.y = +clamp((ev.clientY - r.top) / r.height, 0, 1).toFixed(3); if (curT < d.o.start || curT > d.o.end) seekTo(d.o.start + .5); }
    else { d.o.x = +(st.x + (ev.clientX - x0) / r.width).toFixed(3); d.o.y = +(st.y + (ev.clientY - y0) / r.height).toFixed(3); }
    draw();
  };
  if (d.kind === 'fx') mv(e);
  stage.onpointermove = mv; stage.onpointerup = () => { stage.onpointermove = null; commit(); renderInsp(); };
});
stage.addEventListener('wheel', e => { const d = dragTarget(); if (!d || d.kind !== 'clip') return; e.preventDefault(); d.o.zoom = +clamp((d.o.zoom || 1) * Math.exp(-e.deltaY * .0015), .3, 5).toFixed(3); draw(); clearTimeout(stage.wt); stage.wt = setTimeout(() => { commit(); renderInsp(); }, 300); }, { passive: false });

/* zoom: the far end always shows the whole video with room to spare, however long it is */
const ZMAX = 500, viewW = () => Math.max(80, scrollEl.clientWidth - HEAD());
const fitPx = () => { const D = Math.max(.5, duration()), w = viewW(), a = (w - 40) / D; return Math.min(ZMAX, D > 60 ? Math.min(a, (w - 4) / (D + 6)) : a); };
const zMin = () => Math.min(8, fitPx() * .5), zToPx = v => zMin() * Math.pow(ZMAX / zMin(), v / 100), pxToZ = p => Math.log(p / zMin()) / Math.log(ZMAX / zMin()) * 100;
const viewT = () => [scrollEl.scrollLeft / pxs, (scrollEl.scrollLeft + viewW()) / pxs];
/* zoom around the pointer, else the playhead, else the middle of what you see */
function setZoom(p, anchorT) { const s = scrollEl, [t0, t1] = viewT(), aT = anchorT ?? (curT >= t0 && curT <= t1 ? curT : (t0 + t1) / 2), ax = tX(aT) - s.scrollLeft; pxs = clamp(p, zMin(), ZMAX); $('#zoom').value = pxToZ(pxs); renderTimeline(); s.scrollLeft = tX(aT) - ax; paintNav(); }
function fitZoom() { setZoom(fitPx(), 0); scrollEl.scrollLeft = 0; paintNav(); }
function showRange(t0, t1) { t0 = Math.max(0, t0); setZoom(viewW() / Math.max(.4, t1 - t0), t0); scrollEl.scrollLeft = t0 * pxs; paintNav(); }
let zRaf = 0, zJob = null; const soon = fn => { zJob = fn; if (!zRaf) zRaf = requestAnimationFrame(() => { zRaf = 0; const f = zJob; zJob = null; f(); }); };   // one redraw per frame while you drag
$('#zoom').oninput = e => { const v = +e.target.value; soon(() => setZoom(zToPx(v))); };
$('#bZi').onclick = () => setZoom(pxs * 1.4); $('#bZo').onclick = () => setZoom(pxs / 1.4); $('#bFit').onclick = fitZoom;
let zWheel = 1; scrollEl.addEventListener('wheel', e => {
  if (e.ctrlKey || e.metaKey) { e.preventDefault(); const t = timeFromEvent(e); zWheel *= Math.exp(-e.deltaY * .0025); soon(() => { const k = zWheel; zWheel = 1; setZoom(pxs * k, t); }); }
  else if (!e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX) && (scrollEl.scrollHeight <= scrollEl.clientHeight + 2 || e.target.closest('.ruler'))) { e.preventDefault(); scrollEl.scrollLeft += e.deltaY; }
}, { passive: false });
/* two fingers on a phone or tablet */
{ let pinch = null; const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), mid = t => ({ clientX: (t[0].clientX + t[1].clientX) / 2 });
  scrollEl.addEventListener('touchstart', e => { if (e.touches.length === 2) pinch = { d: gap(e.touches), px: pxs, t: timeFromEvent(mid(e.touches)) }; }, { passive: true });
  scrollEl.addEventListener('touchmove', e => { if (!pinch || e.touches.length !== 2) return; e.preventDefault(); const k = gap(e.touches) / pinch.d, q = pinch; soon(() => setZoom(q.px * k, q.t)); }, { passive: false });
  scrollEl.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; }); }

/* overview strip under the timeline: the whole video at a glance. Drag the window to move, drag its ends to zoom */
const navT = () => Math.max(.5, duration() * 1.015);
function paintNav() {
  const n = $('#tlNav'); if (!n) return; const has = project.clips.length > 0; n.classList.toggle('off', !has); if (!has) return;
  const T = navT(), [t0, t1] = viewT(), pc = t => clamp(t / T, 0, 1) * 100, key = project.clips.map(c => c.id + c.track[0] + c.start + '-' + clipEnd(c)).join() + T;
  if (n.dataset.k !== key) { n.dataset.k = key; n.querySelector('.nc').innerHTML = project.clips.map(c => `<i class="${c.track === 'audio' ? 'a' : ''}" style="left:${pc(c.start)}%;width:${Math.max(.3, pc(clipEnd(c)) - pc(c.start))}%"></i>`).join(''); }
  const w = n.querySelector('.nw'), a = pc(t0), z = pc(t1); w.style.left = a + '%'; w.style.width = Math.max(z - a, 0) + '%'; n.querySelector('.np').style.left = pc(curT) + '%';
}
{ const n = $('#tlNav'), at = e => { const r = n.querySelector('.nt').getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * navT(); };
  n.onpointerdown = e => {
    if (e.button > 0) return; e.preventDefault(); try { n.setPointerCapture(e.pointerId); } catch (err) {} let [a, b] = viewT(); b = Math.min(b, navT()); const g = e.target.closest('.g'), x0 = at(e), len = b - a;
    if (!g && !e.target.closest('.nw')) { a = clamp(x0 - len / 2, 0, Math.max(0, navT() - len)); b = a + len; scrollEl.scrollLeft = a * pxs; }
    const min = Math.max(.4, viewW() / ZMAX);
    n.onpointermove = ev => { const t = at(ev); if (!g) { scrollEl.scrollLeft = (a + t - x0) * pxs; return; } const l = g.classList.contains('l'); soon(() => l ? showRange(clamp(t, 0, b - min), b) : showRange(a, Math.max(a + min, t >= navT() * .995 && a <= .01 ? viewW() / fitPx() : t))); };
    n.onpointerup = n.onpointercancel = () => { n.onpointermove = n.onpointerup = n.onpointercancel = null; };
  };
  n.ondblclick = fitZoom; scrollEl.addEventListener('scroll', paintNav, { passive: true }); window.addEventListener('resize', () => setTimeout(paintNav, 60)); }
$('#tlResize').onpointerdown = e => { const y0 = e.clientY, h0 = $('#tl').getBoundingClientRect().height; const mv = ev => { document.documentElement.style.setProperty('--tl', clamp(h0 - (ev.clientY - y0), 160, innerHeight * .6) + 'px'); fitStage(); }; window.addEventListener('pointermove', mv); window.addEventListener('pointerup', () => window.removeEventListener('pointermove', mv), { once: true }); };

/* ================= INSPECTOR ================= */
function segCtl(id, opts, v, labels) { return `<div class="seg" id="${id}">${opts.map((o, i) => `<button data-v="${esc(o)}" class="${String(o) === String(v) ? 'on' : ''}">${esc(labels ? labels[i] : o)}</button>`).join('')}</div>`; }
function swatchCtl(id, v, list) { return `<div class="swatches" id="${id}">${(list || PALETTE).map(c => `<button class="swatch ${c.toLowerCase() === String(v).toLowerCase() ? 'on' : ''}" style="background:${c}" data-v="${c}" aria-label="${c}"></button>`).join('')}<label class="swatch pick" title="Custom colour"><input type="color" value="${esc(/^#[0-9a-f]{6}$/i.test(v) ? v : '#ffffff')}"></label></div>`; }
function bindSwatches(id, cb) { const w = $('#' + id); w.querySelectorAll('[data-v]').forEach(b => b.onclick = () => cb(b.dataset.v)); const ci = w.querySelector('input'); ci.oninput = () => cb(ci.value, true); ci.onchange = () => cb(ci.value); }
function bindSeg(id, cb) { const el = $('#' + id); el.onclick = e => { const v = e.target.closest('[data-v]')?.dataset.v; if (v == null) return; el.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); cb(v); }; }
function renderInsp() {
  const I = $('#insp'), o = findSel();
  if (multi) {
    const c = k => multi.filter(m => m.kind === k).length, parts = [[c('fx'), 'effect'], [c('word'), 'caption word'], [c('clip'), 'clip']].filter(([n]) => n).map(([n, l]) => `${n} ${l}${n > 1 ? 's' : ''}`);
    I.innerHTML = `<div class="isec"><div class="ititle"><div class="dot" style="background:var(--danger)">${ic('layers')}</div><div><b>${multi.length} selected</b><code>${esc(GROUP_NAME[multi.group] || '')}</code></div></div></div>
      <div class="isec"><p class="desc" style="margin:0 0 14px">${parts.join(' · ')}</p><div class="acts"><button class="btn" id="mDel" style="color:var(--danger)">${ic('trash')}Delete ${multi.length}</button><button class="btn ghost" id="mClr">Clear selection</button></div>
      <p class="desc" style="margin:14px 0 0">Tip: <span class="kbd">Delete</span> removes them, <span class="kbd">Ctrl Z</span> brings them back.</p></div>`;
    $('#mDel').onclick = deleteMulti; $('#mClr').onclick = () => select(null); return;
  }
  if (!o) {
    const D = duration();
    I.innerHTML = `<div class="isec"><div class="ititle"><div class="dot" style="background:var(--acc)">${ic('layers')}</div><div><b>Project</b><code>${R.W} × ${R.H} · ${project.aspect}</code></div></div></div>
      <div class="isec"><h4>Brand accent</h4>${swatchCtl('accSw', project.accent)}<p class="desc" style="margin:10px 0 0">Used by caption highlights, cards, bars and buttons.</p></div>
      <div class="isec"><h4>Overview</h4><dl class="kv"><dt>Length</dt><dd>${fmt(D)}</dd><dt>Clips</dt><dd>${project.clips.length}</dd><dt>Effects</dt><dd>${project.fx.length}</dd><dt>Words</dt><dd>${project.words.length}</dd><dt>Studio Sound</dt><dd>${project.audio.studio ? 'On' : 'Off'}</dd></dl></div>
      <div class="isec"><button class="btn ghost" id="bKeys" style="width:100%;justify-content:flex-start">${ic('list')}Keyboard shortcuts<span class="kbd" style="margin-left:auto">?</span></button></div>
      <div class="isec"><div class="tip">${ic('spark')}<span>Select a clip to reframe it (drag on the preview, scroll to zoom). Select a Text, Circle or Magnifier effect to drag it into place.</span></div></div>`;
    bindSwatches('accSw', (v, live) => { project.accent = v; draw(); if (!live) { commit(); renderInsp(); thumbSrcKey = ''; } });
    $('#bKeys').onclick = showKeys;
    return;
  }
  if (sel.kind === 'word') {
    I.innerHTML = `<div class="isec"><div class="ititle"><div class="dot" style="background:var(--acc)">${ic('cc')}</div><div><b>Caption word</b><code>#${sel.id + 1} of ${project.words.length}</code></div></div></div>
      <div class="isec"><div class="field"><label>Text</label><input type="text" id="wW" value="${esc(o.w)}"></div><div class="two"><div class="field"><label>Start</label><input type="number" step=".05" id="wS" value="${o.s}"></div><div class="field"><label>End</label><input type="number" step=".05" id="wE" value="${o.e}"></div></div>
      <div class="acts"><button class="btn ghost" id="wPrev">${ic('left')}Prev</button><button class="btn ghost" id="wNext">Next${ic('right')}</button><button class="btn ghost" id="wCut" title="Cut this word from the video">${ic('cut')}Cut</button></div></div>`;
    const put = k => { project.words = project.words.map((w, i) => i === sel.id ? { ...w, ...k } : w); engine.cache = {}; draw(); }; $('#wW').oninput = e => put({ w: e.target.value }); $('#wW').onchange = () => { commit(); renderTimeline(); if (tab === 'transcript') renderLeftKeepScroll(); };
    $('#wS').onchange = e => { const w = project.words[sel.id], s = +e.target.value; put({ s, e: Math.max(w.e, s + .05) }); commit(); renderTimeline(); };
    $('#wE').onchange = e => { put({ e: Math.max(project.words[sel.id].s + .05, +e.target.value) }); commit(); renderTimeline(); };
    $('#wPrev').onclick = () => { if (sel.id > 0) { select('word', sel.id - 1); seekTo(project.words[sel.id].s + .01); } };
    $('#wNext').onclick = () => { if (sel.id < project.words.length - 1) { select('word', sel.id + 1); seekTo(project.words[sel.id].s + .01); } };
    $('#wCut').onclick = () => { const i = sel.id, w = project.words[i], nx = project.words[i + 1]; cutRanges([[w.s - .03, nx ? Math.min(nx.s - .02, w.e + .04) : w.e + .04]]); };
    return;
  }
  if (sel.kind === 'clip') {
    const d = project.media[o.media] || {}, len = clipLen(o), isV = o.track === 'video';
    I.innerHTML = `<div class="isec"><div class="ititle"><div class="dot" style="background:${isV ? '#5b5bff' : '#22c55e'};color:#fff">${ic(d.type === 'audio' ? 'music' : d.type === 'image' ? 'image' : 'film')}</div><div><b style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.name)}</b><code>${isV ? 'Video track' : 'Music track'} · ${d.type}</code></div></div></div>
      ${isV ? `<div class="isec"><h4>Framing <button class="ibtn" id="cRst" title="Reset framing" style="width:26px;height:26px">${ic('reset')}</button></h4>
        <div class="field"><label>Fit</label>${segCtl('cFit', ['fill', 'fit', 'blur'], o.fit || 'fill', ['Fill', 'Fit', 'Blur fill'])}</div>
        <div class="field"><label>Zoom <span id="cZv">${Math.round((o.zoom || 1) * 100)}%</span></label><input type="range" id="cZ" min=".3" max="4" step=".01" value="${o.zoom || 1}"></div>
        <div class="two"><div class="field"><label>Move X</label><input type="range" id="cX" min="-1" max="1" step=".005" value="${o.x || 0}"></div><div class="field"><label>Move Y</label><input type="range" id="cY" min="-1" max="1" step=".005" value="${o.y || 0}"></div></div>
        <p class="desc" style="margin:0">${ic('move').replace('class="i"', 'class="i" style="width:13px;height:13px;vertical-align:-2px"')} Drag on the preview to move · scroll on it to zoom.</p></div>` : ''}
      <div class="isec"><h4>Timing</h4><div class="two"><div class="field"><label>Starts at</label><input type="number" step=".05" id="cS" value="${o.start}"></div><div class="field"><label>Length</label><input type="number" step=".05" id="cL" value="${len.toFixed(2)}"></div></div>
        ${d.type !== 'image' ? `<div class="two"><div class="field"><label>Trim in</label><input type="number" step=".05" id="cI" value="${o.in}"></div><div class="field"><label>Trim out</label><input type="number" step=".05" id="cO" value="${o.out}"></div></div>
        <div class="field"><label>Speed <span id="cSpv">${spd(o)}×</span></label>${segCtl('cSp', ['0.5', '0.75', '1', '1.25', '1.5', '2'], String(spd(o)), ['.5×', '.75×', '1×', '1.25×', '1.5×', '2×'])}</div>` : ''}</div>
      ${d.type !== 'image' ? `<div class="isec"><h4>Sound</h4><div class="field"><label>Volume <span id="cVv">${Math.round((o.volume ?? 1) * 100)}%</span></label><input type="range" id="cV" min="0" max="2" step=".01" value="${o.volume ?? 1}"></div>
        <div class="toggle ${o.muted ? 'on' : ''}" id="cM"><span>Mute</span><div class="sw2"></div></div></div>` : ''}
      <div class="isec"><div class="acts"><button class="btn" id="cSplit">${ic('cut')}Split</button><button class="btn" id="cDup">${ic('copy')}Duplicate</button><button class="btn ghost" id="cDel" style="color:var(--danger)">${ic('trash')}Delete</button></div></div>`;
    const re = () => { commit(); renderTimeline(); seekTo(curT); };
    erInspClip(I, o, d, re);
    if (isV) {
      bindSeg('cFit', v => { o.fit = v; re(); });
      $('#cZ').oninput = e => { o.zoom = +e.target.value; $('#cZv').textContent = Math.round(o.zoom * 100) + '%'; draw(); }; $('#cZ').onchange = () => commit();
      $('#cX').oninput = e => { o.x = +e.target.value; draw(); }; $('#cX').onchange = () => commit();
      $('#cY').oninput = e => { o.y = +e.target.value; draw(); }; $('#cY').onchange = () => commit();
      $('#cRst').onclick = () => { o.fit = 'fill'; o.zoom = 1; o.x = 0; o.y = 0; re(); renderInsp(); };
    }
    $('#cS').onchange = e => { o.start = +fitSlot(o.track, Math.max(0, +e.target.value), len, o.id).toFixed(3); re(); renderInsp(); };
    $('#cL').onchange = e => { const mdur = d.type === 'image' ? 3600 : d.duration; const v = erSrc({ ...o, reversed: false }, o.start + Math.max(.1, +e.target.value)); if (o.reversed) o.in = +clamp(o.in + o.out - v, 0, o.out - .1).toFixed(3); else o.out = +clamp(v, o.in + .1, mdur).toFixed(3); re(); renderInsp(); };
    if (d.type !== 'image') {
      $('#cI').onchange = e => { o.in = +clamp(+e.target.value, 0, o.out - .1).toFixed(3); re(); renderInsp(); };
      $('#cO').onchange = e => { o.out = +clamp(+e.target.value, o.in + .1, d.duration).toFixed(3); re(); renderInsp(); };
      bindSeg('cSp', v => { erSetSpeed(o, +v); $('#cSpv').textContent = v + '×'; re(); renderInsp(); });
      $('#cV').oninput = e => { o.volume = +e.target.value; $('#cVv').textContent = Math.round(o.volume * 100) + '%'; }; $('#cV').onchange = () => commit();
      $('#cM').onclick = () => { o.muted = !o.muted; commit(); renderInsp(); renderTimeline(); };
    }
    $('#cSplit').onclick = splitAt; $('#cDup').onclick = duplicateSel; $('#cDel').onclick = deleteSel; return;
  }
  /* effect */
  if (fxDef(o).cat === 'Preset' && window.VXUI) return VXUI.insp(I, o, fxDef(o));
  const d = fxDef(o), col = CATCOL[d.cat]; let ph = '', pgCur = null;
  for (const [k, s] of Object.entries(d.params)) {
    const v = o.params[k] !== undefined ? o.params[k] : s.def; let ctl;
    if (s.type === 'select') ctl = s.options.length <= 4 ? segCtl('p_' + k, s.options, v, s.labels) : `<select id="p_${k}">${s.options.map((x, i) => `<option value="${esc(x)}" ${x == v ? 'selected' : ''}>${esc(s.labels ? s.labels[i] : x)}</option>`).join('')}</select>`;
    else if (s.type === 'range') ctl = `<input type="range" id="p_${k}" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}">`;
    else if (s.type === 'bool') ctl = `<div class="toggle ${v ? 'on' : ''}" id="p_${k}"><span>${esc(s.label)}</span><div class="sw2"></div></div>`;
    else if (s.type === 'color') ctl = swatchCtl('p_' + k, v || (o.type === 'caption-studio' ? R.CAPTION_STUDIO[o.params.style || 'magazine']?.accent : '') || project.accent, s.swatches);
    else if (s.type === 'number') ctl = `<input type="number" id="p_${k}" value="${v}">`;
    else if (s.type === 'asset') { const opts = Object.entries(project.media).filter(([, m]) => m.type !== 'audio'); ctl = `<div style="display:flex;gap:6px"><select id="p_${k}"><option value="">Choose media…</option>${opts.map(([id, m]) => `<option value="${id}" ${id === v ? 'selected' : ''}>${esc(m.label || m.name)}</option>`).join('')}</select><button class="btn" id="pa_${k}" title="Import">${ic('plus')}</button></div>`; }
    else if (s.label === 'Text' || /line|Items|Data|Quote|Lines/.test(s.label) || String(v).length > 24 || String(v).includes('\n')) ctl = `<textarea id="p_${k}">${esc(v)}</textarea>`;
    else ctl = `<input type="text" id="p_${k}" value="${esc(v)}">`;
    if (s.group && s.group !== pgCur) { ph += (pgCur ? '</div></details>' : '') + `<details class="pgrp" data-pg="${esc(s.group)}" ${(PG_OPEN[s.group] ?? (s.group === 'Text' || s.group === 'Content')) ? 'open' : ''}><summary>${esc(s.group)}</summary><div>`; pgCur = s.group; }
    ph += s.type === 'bool' ? `<div class="field">${ctl}</div>` : `<div class="field"><label>${esc(s.label)}${s.type === 'range' ? `<span id="pv_${k}">${rangeLbl(s, v)}</span>` : ''}</label>${ctl}</div>`;
  }
  if (pgCur) ph += '</div></details>';
  const hasXY = 'x' in d.params && 'y' in d.params;
  I.innerHTML = `<div class="isec"><div class="ititle"><div class="dot" style="background:${col}">${ic(CATICON[d.cat])}</div><div><b>${esc(d.name)}</b><code>${d.cat} · ${o.type}${d.mask ? ' · cut-out' : ''}</code></div></div><p class="desc" style="margin:10px 0 0">${esc(d.desc)}</p>${hasXY ? `<div class="tip" style="margin-top:10px">${ic('move')}<span>Drag on the preview to place it.</span></div>` : ''}</div>
    <div class="isec"><h4>Timing</h4><div class="two"><div class="field"><label>Start</label><input type="number" step=".05" id="fS" value="${o.start}"></div><div class="field"><label>Length</label><input type="number" step=".05" id="fL" value="${(o.end - o.start).toFixed(2)}"></div></div>
      <div class="acts"><button class="btn ghost" id="fToPh">To playhead</button><button class="btn ghost" id="fFull">Whole video</button></div></div>
    ${ph ? `<div class="isec"><h4>Settings <button class="ibtn" id="fReset" title="Reset settings" style="width:26px;height:26px">${ic('reset')}</button></h4>${ph}</div>` : ''}
    ${o.type === 'caption-studio' ? `<div class="isec"><div class="acts"><button class="btn" id="fWords">${ic('text')}Edit words</button><button class="btn ghost" id="fStyles">${ic('cc')}All styles</button></div></div>` : ''}
    <div class="isec"><div class="acts"><button class="btn" id="fGo">${ic('play')}Preview</button><button class="btn" id="fDup">${ic('copy')}Duplicate</button><button class="btn ghost" id="fDel" style="color:var(--danger)">${ic('trash')}Delete</button></div></div>`;
  I.querySelectorAll('details.pgrp').forEach(x => x.ontoggle = () => PG_OPEN[x.dataset.pg] = x.open);
  const re = () => { engine.cache = {}; commit(); renderTimeline(); seekTo(curT); };
  $('#fS').onchange = e => { const L = o.end - o.start; o.start = +clamp(+e.target.value, 0, duration() - .1).toFixed(3); o.end = +Math.min(duration(), o.start + L).toFixed(3); re(); renderInsp(); };
  $('#fL').onchange = e => { o.end = +clamp(o.start + +e.target.value, o.start + .1, duration()).toFixed(3); re(); renderInsp(); };
  $('#fToPh').onclick = () => { const L = o.end - o.start; o.start = +clamp(curT, 0, duration() - L).toFixed(3); o.end = +(o.start + L).toFixed(3); re(); renderInsp(); };
  $('#fFull').onclick = () => { o.start = 0; o.end = +duration().toFixed(3); re(); renderInsp(); };
  const setP = (k, v, live) => { o.params[k] = v; engine.cache = {}; if (live) draw(); else { commit(); renderTimeline(); draw(); } };
  for (const [k, s] of Object.entries(d.params)) {
    const el = $('#p_' + k); if (!el) continue;
    if (s.type === 'select' && el.classList.contains('seg')) bindSeg('p_' + k, v => setP(k, v));
    else if (s.type === 'bool') el.onclick = () => { const v = !(o.params[k] !== undefined ? o.params[k] : s.def); setP(k, v); el.classList.toggle('on', v); };
    else if (s.type === 'color') bindSwatches('p_' + k, (v, live) => { setP(k, v, live); if (!live) renderInsp(); });
    else if (s.type === 'range') { el.oninput = () => { $('#pv_' + k).textContent = rangeLbl(s, +el.value); setP(k, +el.value, true); placeHandle(); }; el.onchange = () => commit(); }
    else if (s.type === 'asset') { el.onchange = () => setP(k, el.value); $('#pa_' + k).onclick = () => { pickFor = { o, k }; $('#fMedia').value = ''; $('#fMedia').click(); }; }
    else { el.oninput = () => setP(k, s.type === 'number' ? +el.value : el.value, true); el.onchange = () => { commit(); renderTimeline(); }; }
  }
  $('#fReset') && ($('#fReset').onclick = () => { o.params = {}; re(); renderInsp(); });
  $('#fGo').onclick = () => { seekTo(o.start); setTimeout(() => { play(); const end = o.end; const chk = () => { if (!playing) return; if (curT >= end) stop(); else requestAnimationFrame(chk); }; chk(); }, 120); };
  $('#fDup').onclick = duplicateSel; $('#fDel').onclick = deleteSel;
  if ($('#fWords')) { $('#fWords').onclick = () => { tab = 'transcript'; renderLeft(); if (MQ_PHONE.matches) setLeft(true); }; $('#fStyles').onclick = () => { tab = 'captions'; renderLeft(); if (MQ_PHONE.matches) setLeft(true); }; }
}
const PG_OPEN = {};
function rangeLbl(s, v) { if (s.autoLabel && v < (s.min + .001)) return s.autoLabel; return s.pct ? Math.round(v * 100) + '%' : v; }
let pickFor = null, relinkId = null;
$('#fMedia').addEventListener('cancel', () => { pickFor = null; });   // closing a picker opened for an effect must not swallow the next upload
$('#fMedia').onchange = async e => {
  const files = [...e.target.files]; if (!files.length) return; const ids = await importFiles(files);
  if (pickFor && ids[0]) { pickFor.o.params[pickFor.k] = ids[0]; pickFor = null; engine.cache = {}; commit(); renderInsp(); draw(); return; }
  autoPlace(ids); commit(); tab = 'media'; renderLeft();
};
$('#fRelink').onchange = async e => { const f = e.target.files[0]; if (!f || !relinkId) return; await importFiles([f], { relinkId }); relinkId = null; commit(); renderAll(); seekTo(curT); toast('Media relinked'); };

/* ================= RECIPES ================= */
function recipeOut() { const { name, accent, aspect, size, fps, fx, words, clips, media: md, audio, markers, inP, outP, mix, sfx } = project; return { app: 'reelsmith', v: 3, name, accent, aspect, size, fps, duration: +duration().toFixed(3), fx, words: R.shownWords(words), hiddenWords: words.some(w => w.hide) ? words.filter(w => w.hide) : undefined, clips, media: md, audio, sfx, autoSfx: !!audio.autoSfx, markers, inP, outP, mix }; }
function importRecipe(j) {
  if (!j || typeof j !== 'object') return toast('That file is not a recipe');
  if (Array.isArray(j)) { project.words = j.filter(w => w.w != null); ensureCaptions(); engine.cache = {}; commit(); renderAll(); return toast(`${project.words.length} timed words imported`); }
  if (j.words) project.words = j.hiddenWords ? j.words.concat(j.hiddenWords.map(w => ({ ...w, hide: 1 }))).sort((a, b) => a.s - b.s) : j.words; if (j.accent) project.accent = j.accent; if (j.name) project.name = j.name; if (j.aspect) project.aspect = j.aspect; if (j.size) project.size = j.size; if (j.audio) Object.assign(project.audio, j.audio);
  if (j.media) for (const [id, m] of Object.entries(j.media)) if (!project.media[id]) project.media[id] = m;
  if (j.clips?.length) project.clips = j.clips; if (j.markers) project.markers = j.markers; if ('inP' in j) project.inP = j.inP; if ('outP' in j) project.outP = j.outP; if (j.mix) project.mix = j.mix;
  if (Array.isArray(j.sfx)) project.sfx = j.sfx.filter(e => e && e.sound).map(e => ({ at: +(e.at ?? e.start ?? 0), sound: String(e.sound), vol: e.vol ?? .6 })); if ('autoSfx' in j) project.audio.autoSfx = !!j.autoSfx;
  let fx = j.fx || []; if (j.preset && R.PRESETS[j.preset] && !fx.length) fx = R.PRESETS[j.preset].build(R.shownWords(project.words), duration());
  project.fx = fx.filter(f => R.FX[f.type]).map(f => ({ id: f.id || uid(f.type), type: f.type, start: +f.start || 0, end: f.end === 'end' || f.end == null ? duration() : +f.end, params: f.params || {} }));
  applyAspect(); engine.cache = {}; sel = null; commit(); renderAll(); seekTo(curT); toast(`Recipe loaded — ${project.fx.length} effects`);
}
$('#bImport').onclick = () => { $('#fRecipe').value = ''; $('#fRecipe').click(); };
$('#fRecipe').onchange = async e => { const f = e.target.files[0]; if (f) try { importRecipe(JSON.parse(await f.text())); } catch (err) { toast('That file is not a recipe'); } };
if ($('#bCopy')) $('#bCopy').onclick = async () => { const txt = JSON.stringify(recipeOut()); try { await navigator.clipboard.writeText(txt); toast('Recipe copied — paste it to Claude with your files'); } catch (e) { modal(`<h3>Recipe</h3><p class="desc">Copy this and paste it to Claude.</p><textarea style="min-height:320px;margin-top:10px" onclick="this.select()">${esc(txt)}</textarea><p style="text-align:right;margin-bottom:0"><button class="btn" onclick="modal()">Close</button></p>`); } };
$('#bList').onclick = () => modal(`<h3>Style list</h3><p class="desc">Say these names in chat when you send a video. Example: “Hype style, hormozi captions, orbit-ring ‘WEB DESIGN’ at 0:04 and zoom-through on every cut.”</p>
  <h4 style="margin:18px 0 6px">Full styles</h4><table>${Object.entries(R.PRESETS).map(([k, p]) => `<tr><td>${p.name}</td><td><code>${k}</code></td><td class="desc">${p.desc}</td></tr>`).join('')}</table>
  <h4 style="margin:18px 0 6px">Caption styles</h4><p class="desc">${CAP_STYLES.join(' · ')}</p>
  ${Object.keys(CATCOL).map(cat => `<h4 style="margin:18px 0 6px">${cat}${cat === 'Transition' ? 's' : ''}</h4><table>${Object.values(R.FX).filter(f => f.cat === cat).map(f => `<tr><td><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${CATCOL[f.cat]};margin-right:6px"></span>${f.name}</td><td><code>${f.id}</code></td><td class="desc">${f.desc}</td></tr>`).join('')}</table>`).join('')}
  <p style="text-align:right;margin-bottom:0"><button class="btn" onclick="modal()">Close</button></p>`);

/* ================= EXPORT ================= */
let lastExport = null;
async function saveBlob(blob, fname) {
  let dl = null; try { dl = window.claude && await claude.use('downloads'); } catch (e) {}
  if (dl) { try { await dl.save({ filename: fname, data: blob }); toast('Saved ' + fname); } catch (e) { if (e.code !== 'declined') toast('Could not save: ' + (e.message || e.code), 4000); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove();
}
const slug = () => (project.name || 'reel').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'reel';
const VFORMATS = [
  { id: 'mp4-h264', label: 'MP4 · H.264', note: 'Plays everywhere — best for Instagram', box: 'mp4', mux: 'avc', codec: (px) => px > 8.9e6 ? 'avc1.64003C' : px > 2.2e6 ? 'avc1.640033' : 'avc1.640028', alt: ['avc1.640034', 'avc1.4d0028', 'avc1.42003e'] },
  { id: 'mp4-hevc', label: 'MP4 · H.265 / HEVC', note: '~40% smaller at the same quality', box: 'mp4', mux: 'hevc', codec: (px) => px > 8.9e6 ? 'hvc1.1.6.L180.B0' : px > 2.2e6 ? 'hvc1.1.6.L153.B0' : 'hvc1.1.6.L123.B0', alt: ['hev1.1.6.L153.B0', 'hev1.1.6.L123.B0'] },
  { id: 'mp4-av1', label: 'MP4 · AV1', note: 'Smallest files, newest devices', box: 'mp4', mux: 'av1', codec: (px) => px > 8.9e6 ? 'av01.0.16M.08' : px > 2.2e6 ? 'av01.0.12M.08' : 'av01.0.08M.08', alt: ['av01.0.04M.08'] },
  { id: 'mp4-vp9', label: 'MP4 · VP9', note: 'Open codec in an MP4 box', box: 'mp4', mux: 'vp9', codec: (px) => px > 8.9e6 ? 'vp09.00.60.08' : px > 2.2e6 ? 'vp09.00.51.08' : 'vp09.00.41.08', alt: ['vp09.00.10.08'] },
  { id: 'webm-vp9', label: 'WebM · VP9', note: 'Web and Chrome friendly', box: 'webm', mux: 'V_VP9', codec: (px) => px > 8.9e6 ? 'vp09.00.60.08' : px > 2.2e6 ? 'vp09.00.51.08' : 'vp09.00.41.08', alt: ['vp09.00.10.08'] },
  { id: 'webm-av1', label: 'WebM · AV1', note: 'Tiny web video', box: 'webm', mux: 'V_AV1', codec: (px) => px > 8.9e6 ? 'av01.0.16M.08' : px > 2.2e6 ? 'av01.0.12M.08' : 'av01.0.08M.08', alt: ['av01.0.04M.08'] },
  { id: 'webm-vp8', label: 'WebM · VP8', note: 'Oldest, most compatible WebM', box: 'webm', mux: 'V_VP8', codec: () => 'vp8', alt: [] },
  { id: 'gif', label: 'GIF', note: 'Silent loop for previews and DMs', box: 'gif' },
  { id: 'png-seq', label: 'PNG sequence', note: 'Every frame as lossless PNG in a .zip', box: 'seq', mime: 'image/png' },
  { id: 'jpg-seq', label: 'JPG sequence', note: 'Every frame as JPG in a .zip', box: 'seq', mime: 'image/jpeg' },
];
const XPRESETS = [
  { id: 'reels', name: 'Instagram Reels', aspect: '9:16', f: 'mp4-h264', res: '1080', fps: '30', q: 'high' },
  { id: 'stories', name: 'IG Stories', aspect: '9:16', f: 'mp4-h264', res: '1080', fps: '30', q: 'standard' },
  { id: 'feed', name: 'IG Feed 4:5', aspect: '4:5', f: 'mp4-h264', res: '1080', fps: '30', q: 'high' },
  { id: 'tiktok', name: 'TikTok', aspect: '9:16', f: 'mp4-h264', res: '1080', fps: '30', q: 'high' },
  { id: 'shorts', name: 'YouTube Shorts', aspect: '9:16', f: 'mp4-h264', res: '1080', fps: '60', q: 'high' },
  { id: 'yt4k', name: 'YouTube 4K', aspect: '16:9', f: 'mp4-hevc', res: '2160', fps: '30', q: 'max' },
  { id: 'x', name: 'X / Twitter', aspect: null, f: 'mp4-h264', res: '1080', fps: '30', q: 'standard' },
  { id: 'linkedin', name: 'LinkedIn', aspect: null, f: 'mp4-h264', res: '1080', fps: '30', q: 'standard' },
  { id: 'whatsapp', name: 'WhatsApp', aspect: null, f: 'mp4-h264', res: '720', fps: '30', q: 'standard' },
  { id: 'master', name: 'Archive master', aspect: null, f: 'mp4-hevc', res: '2160', fps: '30', q: 'max' },
];
const QBR = { standard: 6, high: 12, max: 22 };
function outSize(short) { const sc = short / Math.min(R.W, R.H); return [Math.round(R.W * sc / 2) * 2, Math.round(R.H * sc / 2) * 2]; }
async function videoConfigFor(f, OW, OH, fps, o) {
  const base = { width: OW, height: OH, framerate: fps, bitrate: o.mbps * 1e6, bitrateMode: o.brMode || 'variable', hardwareAcceleration: o.hw || 'no-preference' };
  for (const codec of [f.codec(OW * OH), ...f.alt]) { const c = Object.assign({}, base, { codec }); if (f.mux === 'avc') c.avc = { format: 'avc' }; try { const r = await VideoEncoder.isConfigSupported(c); if (r.supported) return r.config || c; } catch (e) {} delete c.bitrateMode; try { const r = await VideoEncoder.isConfigSupported(c); if (r.supported) return r.config || c; } catch (e) {} }
  return null;
}
$('#bExport').onclick = () => {
  if (!project.clips.some(c => c.track === 'video')) return toast('Add a video to the timeline first');
  stop(); const saved = (() => { try { return JSON.parse(LS.get('reelsmith.export') || '{}'); } catch (e) { return {}; } })();
  const o = Object.assign({ preset: 'custom', f: 'mp4-h264', res: '1080', fps: String(project.fps || 30), q: 'high', mbps: 12, brMode: 'variable', kf: 2, hw: 'no-preference', aCodec: 'auto', aBr: 192, aCh: 2, range: 'all', from: 0, to: +duration().toFixed(2), gifW: 480, gifFps: 15 }, saved, { range: project.inP != null || project.outP != null ? 'custom' : 'all', from: +(project.inP ?? 0).toFixed(2), to: +(project.outP ?? duration()).toFixed(2) });
  const support = {};
  const sizeEst = () => { const D = (o.range === 'all' ? duration() : Math.max(0, o.to - o.from)), f = VFORMATS.find(x => x.id === o.f); if (f.box === 'gif') return '≈ ' + Math.max(.2, D * o.gifFps * (o.gifW * o.gifW * R.H / R.W) * .45 / 1048576).toFixed(1) + ' MB'; if (f.box === 'seq') return `${Math.floor(D * +o.fps)} frames`; return '≈ ' + ((o.mbps * 1e6 * D + o.aBr * 1e3 * D) / 8 / 1048576).toFixed(1) + ' MB'; };
  const render = () => {
    const f = VFORMATS.find(x => x.id === o.f), isV = f.box === 'mp4' || f.box === 'webm', [OW, OH] = outSize(+o.res), pre = XPRESETS.find(p => p.id === o.preset);
    const mism = pre && pre.aspect && pre.aspect !== project.aspect;
    modal(`<div class="xp2"><div class="xhead"><div><h3 style="margin:0">Export</h3><p class="desc" style="margin:2px 0 0">${project.aspect === 'custom' ? R.W + '×' + R.H : project.aspect} · ${fmt(duration())} · ${project.fx.length} effects${project.audio.studio ? ' · Studio Sound' : ''}</p></div><button class="btn ib" onclick="modal()" aria-label="Close">${ic('x')}</button></div>
    <div class="field"><label>Preset</label><div class="chips xpre">${[{ id: 'custom', name: 'Custom' }, ...XPRESETS].map(p => `<button class="chip ${o.preset === p.id ? 'on' : ''}" data-xp="${p.id}">${p.name}</button>`).join('')}</div>
      ${mism ? `<div class="xwarn">${pre.name} expects ${pre.aspect} — your canvas is ${project.aspect}. <button class="btn sm" id="xFixA">Switch canvas to ${pre.aspect}</button></div>` : ''}</div>
    <div class="xgrid">
      <div class="field"><label>Format</label><select id="xFmt">${['Video', 'Animated', 'Frames'].map(g => `<optgroup label="${g}">${VFORMATS.filter(v => (g === 'Video' ? v.box === 'mp4' || v.box === 'webm' : g === 'Animated' ? v.box === 'gif' : v.box === 'seq')).map(v => `<option value="${v.id}" ${o.f === v.id ? 'selected' : ''} ${support[v.id] === false ? 'disabled' : ''}>${v.label}${support[v.id] === false ? ' — not supported in this browser' : ''}</option>`).join('')}</optgroup>`).join('')}</select><span class="desc">${f.note}</span></div>
      ${f.box === 'gif' ? `<div class="field"><label>GIF width</label>${segCtl('xGw', ['320', '480', '600', '720'], String(o.gifW), ['320', '480', '600', '720 px'])}</div><div class="field"><label>GIF frame rate</label>${segCtl('xGf', ['10', '12', '15', '20'], String(o.gifFps), ['10', '12', '15', '20 fps'])}</div>`
      : `<div class="field"><label>Resolution <span class="desc">${OW}×${OH}${+o.res > Math.min(R.W, R.H) ? ' · rendered natively, sharp' : ''}</span></label>${segCtl('xR', ['480', '720', '1080', '1440', '2160', '2880'], o.res, ['480p', '720p', '1080p', '2K', '4K', '5K'])}</div>
      <div class="field"><label>Frame rate</label>${segCtl('xFps', ['24', '25', '30', '50', '60'], o.fps, ['24', '25', '30', '50', '60'])}</div>`}
      ${isV ? `<div class="field"><label>Quality <span class="desc">${o.mbps} Mbps</span></label>${segCtl('xQ', ['standard', 'high', 'max', 'custom'], o.q, ['Standard', 'High', 'Max', 'Custom'])}${o.q === 'custom' ? `<div class="xrow"><input type="number" id="xMb" min="1" max="120" step="1" value="${o.mbps}"><span class="desc">Mbps</span></div>` : ''}</div>` : ''}
      <div class="field"><label>Range</label>${segCtl('xRg', ['all', 'custom'], o.range, ['Whole video', 'In → Out'])}${o.range === 'custom' ? `<div class="xrow"><input type="number" id="xFrom" min="0" step=".1" value="${o.from}"><span class="desc">to</span><input type="number" id="xTo" min="0" step=".1" value="${o.to}"><button class="btn sm" id="xUseIn" title="Set start to the playhead">In = playhead</button>${project.inP != null || project.outP != null ? `<button class="btn sm" id="xUseIO" title="Use the I / O marks from the timeline">Use I/O marks</button>` : ''}</div>` : ''}</div>
      ${isV || f.box === 'gif' ? '' : ''}${isV ? `<div class="field"><label>Loudness</label><select id="xLoud">${ER.LOUDNESS.map(([v, n]) => `<option value="${v ?? ''}" ${(project.audio.loud ?? null) === v ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="desc">BS.1770 measured, peaks under −1 dBFS</span></div>` : ''}
    </div>
    ${isV ? `<details class="xadv"><summary>Advanced</summary><div class="xgrid">
      <div class="field"><label>Bitrate mode</label>${segCtl('xBm', ['variable', 'constant'], o.brMode, ['VBR', 'CBR'])}</div>
      <div class="field"><label>Keyframe every</label>${segCtl('xKf', ['1', '2', '5', '10'], String(o.kf), ['1s', '2s', '5s', '10s'])}</div>
      <div class="field"><label>Encoder</label>${segCtl('xHw', ['no-preference', 'prefer-hardware', 'prefer-software'], o.hw, ['Auto', 'GPU', 'CPU'])}</div>
      <div class="field"><label>Audio codec</label>${segCtl('xAc', f.box === 'webm' ? ['auto', 'none'] : ['auto', 'aac', 'opus', 'none'], o.aCodec === 'aac' && f.box === 'webm' ? 'auto' : o.aCodec, f.box === 'webm' ? ['Opus', 'No sound'] : ['Auto', 'AAC', 'Opus', 'No sound'])}</div>
      <div class="field"><label>Audio bitrate</label>${segCtl('xAb', ['96', '128', '192', '256', '320'], String(o.aBr), ['96', '128', '192', '256', '320k'])}</div>
      <div class="field"><label>Channels</label>${segCtl('xCh', ['2', '1'], String(o.aCh), ['Stereo', 'Mono'])}</div>
    </div></details>` : ''}
    <h4 class="xh4">More exports</h4>
    <div class="xextra">
      <button class="btn" id="xAud">${ic('wave')}<span>Audio · M4A</span><small>AAC, ready to share</small></button>
      <button class="btn" id="xWav">${ic('wave')}<span>Audio · WAV</span><small>Lossless 48 kHz</small></button>
      <button class="btn" id="xCap" ${project.words.length ? '' : 'disabled'}>${ic('cc')}<span>Captions</span><small>SRT · VTT · TXT in a .zip</small></button>
      <button class="btn" id="xPng">${ic('image')}<span>Cover frame</span><small>Current frame as PNG</small></button>
      <button class="btn" id="xRec">${ic('clip')}<span>Project file</span><small>.json backup to reopen later</small></button>
    </div>
    <div class="xgo"><span class="desc">${f.label} · ${sizeEst()}</span><span style="flex:1"></span><button class="btn ghost" onclick="modal()">Cancel</button><button class="btn pri" id="xGo">${ic('download')}Export ${f.box === 'gif' ? 'GIF' : f.box === 'seq' ? 'frames' : 'video'}</button></div></div>`);
    $('#mbox').classList.add('xbox');
    const rr = () => { o.preset = o.preset; render(); };
    $$('[data-xp]').forEach(b => b.onclick = () => { o.preset = b.dataset.xp; const p = XPRESETS.find(x => x.id === o.preset); if (p) { o.f = support[p.f] === false ? 'mp4-h264' : p.f; o.res = p.res; o.fps = p.fps; o.q = p.q; o.mbps = Math.round(QBR[p.q] * Math.max(.35, (+p.res / 1080) ** 2) * (+p.fps / 30 > 1 ? 1.4 : 1)); } rr(); });
    const custom = () => o.preset = 'custom';
    if ($('#xFixA')) $('#xFixA').onclick = () => { setAspect(pre.aspect); rr(); };
    $('#xFmt').onchange = e => { o.f = e.target.value; custom(); rr(); };
    if ($('#xR')) bindSeg('xR', v => { o.res = v; if (o.q !== 'custom') o.mbps = Math.round(QBR[o.q] * Math.max(.35, (+v / 1080) ** 2)); custom(); rr(); });
    if ($('#xFps')) bindSeg('xFps', v => { o.fps = v; custom(); });
    if ($('#xGw')) bindSeg('xGw', v => { o.gifW = +v; rr(); }); if ($('#xGf')) bindSeg('xGf', v => { o.gifFps = +v; rr(); });
    if ($('#xQ')) bindSeg('xQ', v => { o.q = v; if (v !== 'custom') o.mbps = Math.round(QBR[v] * Math.max(.35, (+o.res / 1080) ** 2)); custom(); rr(); });
    if ($('#xMb')) $('#xMb').onchange = e => { o.mbps = clamp(+e.target.value || 12, 1, 120); rr(); };
    bindSeg('xRg', v => { o.range = v; rr(); });
    if ($('#xFrom')) { $('#xFrom').onchange = e => { o.from = clamp(+e.target.value, 0, duration() - .2); rr(); }; $('#xTo').onchange = e => { o.to = clamp(+e.target.value, o.from + .2, duration()); rr(); }; $('#xUseIn').onclick = () => { o.from = +curT.toFixed(2); rr(); }; if ($('#xUseIO')) $('#xUseIO').onclick = () => { o.from = +(project.inP ?? 0).toFixed(2); o.to = +(project.outP ?? duration()).toFixed(2); rr(); }; }
    if ($('#xLoud')) $('#xLoud').onchange = e => { project.audio.loud = e.target.value === '' ? null : +e.target.value; commit(); };
    if ($('#xBm')) { bindSeg('xBm', v => o.brMode = v); bindSeg('xKf', v => o.kf = +v); bindSeg('xHw', v => o.hw = v); bindSeg('xAc', v => o.aCodec = v); bindSeg('xAb', v => { o.aBr = +v; }); bindSeg('xCh', v => o.aCh = +v); }
    $('#xGo').onclick = () => { LS.set('reelsmith.export', JSON.stringify(o)); const fn = f.box === 'gif' ? exportGif : f.box === 'seq' ? exportSequence : exportVideo; fn(Object.assign({}, o, { short: +o.res })).catch(err => { busy = false; $('#mbox').classList.remove('xbox'); modal(); console.error(err); toast('Export failed: ' + err.message, 5000); }); };
    $('#xAud').onclick = () => exportAudio().catch(err => toast('Audio export failed: ' + err.message, 5000));
    $('#xWav').onclick = () => exportWav().catch(err => toast('WAV export failed: ' + err.message, 5000));
    $('#xCap').onclick = () => saveCaptionsZip();
    $('#xPng').onclick = async () => { draw(); const c = engine.comp, b = c.convertToBlob ? await c.convertToBlob({ type: 'image/png' }) : await new Promise(r => c.toBlob(r, 'image/png')); saveBlob(b, `${slug()}-cover.png`); };
    $('#xRec').onclick = () => saveBlob(new Blob([JSON.stringify(recipeOut(), null, 1)], { type: 'application/json' }), `${slug()}-recipe.json`);
  };
  render();
  if ('VideoEncoder' in window) (async () => { const [OW, OH] = outSize(1080); for (const f of VFORMATS) if (f.codec) support[f.id] = !!(await videoConfigFor(f, OW, OH, 30, { mbps: 8 })); if ($('#xFmt')) { if (support[o.f] === false) o.f = 'mp4-h264'; render(); } })();
};
async function freshMix() { clearTimeout(mixTimer); while (mixBusy) await new Promise(r => setTimeout(r, 50)); await rebuildMix(); while (mixBusy) await new Promise(r => setTimeout(r, 50)); return mixBuf; }
async function pickAudioCodec(box, pref = 'auto', ch = 2, br = 192) { if (pref === 'none') return null; const list = box === 'webm' ? ['opus'] : pref === 'opus' ? ['opus', 'mp4a.40.2'] : ['mp4a.40.2', 'opus']; for (const c of list) { const ok = await AudioEncoder.isConfigSupported({ codec: c, sampleRate: 48000, numberOfChannels: ch, bitrate: br * 1000 }).catch(() => ({})); if (ok.supported) return c; } return null; }
async function encodeAudio(audio, codec, addChunk, opt = {}) {
  const ch = opt.ch || 2, br = (opt.br || 192) * 1000, from = Math.round((opt.from || 0) * 48000), to = Math.min(audio.length, opt.to != null ? Math.round(opt.to * 48000) : audio.length);
  const ae = new AudioEncoder({ output: addChunk, error: e => console.warn(e) }); ae.configure({ codec, sampleRate: 48000, numberOfChannels: ch, bitrate: br });
  const chunk = 4096, L0 = audio.getChannelData(0), R0 = audio.getChannelData(audio.numberOfChannels > 1 ? 1 : 0);
  for (let o = from; o < to; o += chunk) {
    const n = Math.min(chunk, to - o), buf = new Float32Array(n * ch);
    if (ch === 2) { buf.set(L0.subarray(o, o + n), 0); buf.set(R0.subarray(o, o + n), n); } else for (let i = 0; i < n; i++) buf[i] = (L0[o + i] + R0[o + i]) * .5;
    const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: ch, timestamp: Math.round((o - from) / 48000 * 1e6), data: buf }); ae.encode(ad); ad.close();
  }
  await ae.flush();
}
function exportRange(o) { const D = duration(); return o.range === 'custom' ? [clamp(+o.from || 0, 0, D - .1), clamp(+o.to || D, (+o.from || 0) + .1, D)] : [0, D]; }
function progressModal(title) { $('#mbox').classList.remove('xbox'); modal(`<h3>${title}</h3><p class="desc" id="xp">Preparing</p><div class="prog"><i id="xb"></i></div><p class="desc" id="xeta">&nbsp;</p><p style="text-align:right;margin-bottom:0"><button class="btn ghost" id="xc">Cancel</button></p>`); const st = { cancel: false }; $('#xc').onclick = () => st.cancel = true; return st; }
function progressTick(i, N, t0, what = 'Frame') { if (i % 4) return; const el = (performance.now() - t0) / 1000, eta = el / (i + 1) * (N - i - 1); $('#xb').style.width = (i / N * 100) + '%'; $('#xp').textContent = `${what} ${i + 1} of ${N}`; $('#xeta').textContent = `About ${Math.ceil(eta)}s left`; }
function doneModal(blob, fname, info, kind) {
  lastExport = { blob, fname };
  modal(`<h3>Your ${kind} is ready</h3><p class="desc">${(blob.size / 1048576).toFixed(1)} MB · ${info}</p><p style="text-align:right;margin-bottom:0;display:flex;gap:8px;justify-content:flex-end"><button class="btn ghost" onclick="modal()">Close</button><button class="btn pri" id="xSave">${ic('download')}Save ${fname.split('.').pop().toUpperCase()}</button></p>`);
  $('#xSave').onclick = () => saveBlob(lastExport.blob, lastExport.fname); saveBlob(blob, fname);
}
async function exportVideo(o) {
  if (!('VideoEncoder' in window)) return toast('This browser cannot export — use Chrome or Edge', 4000);
  const f = VFORMATS.find(x => x.id === o.f) || VFORMATS[0], webm = f.box === 'webm', fps = +o.fps, [a, b] = exportRange(o), N = Math.max(1, Math.floor((b - a) * fps)), [OW, OH] = outSize(o.short);
  busy = true; const st = progressModal('Exporting…'); $('#xp').textContent = 'Mixing sound';
  const vc = await videoConfigFor(f, OW, OH, fps, o); if (!vc) { busy = false; modal(); return toast(`This browser cannot encode ${f.label} at ${OW}×${OH} — try H.264`, 5000); }
  const audio = o.aCodec === 'none' ? null : await freshMix().catch(() => null), aCodec = audio ? await pickAudioCodec(f.box, o.aCodec, o.aCh, o.aBr) : null;
  const M = webm ? WebMMuxer : Mp4Muxer;
  const muxer = new M.Muxer({ target: new M.ArrayBufferTarget(), video: webm ? { codec: f.mux, width: OW, height: OH, frameRate: fps } : { codec: f.mux, width: OW, height: OH, frameRate: fps }, ...(aCodec ? { audio: webm ? { codec: 'A_OPUS', numberOfChannels: o.aCh, sampleRate: 48000 } : { codec: aCodec === 'opus' ? 'opus' : 'aac', numberOfChannels: o.aCh, sampleRate: 48000 } } : {}), ...(webm ? {} : { fastStart: 'in-memory' }) });
  let encErr = null; const ve = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => encErr = e });
  ve.configure(vc);
  /* bigger than the preview (2K/4K/5K): draw every frame natively at the export size so text, stickers and graphics stay sharp — never upscale */
  const PW = R.W, PH = R.H, native = OW > R.W || OH > R.H, restoreSize = () => { if (native && (R.W !== PW || R.H !== PH)) { R.setSize(PW, PH); engine.cache = {}; engine.freezes = {}; } };
  if (native) { R.setSize(OW, OH); engine.cache = {}; engine.freezes = {}; }
  const outC = native || (OW === R.W && OH === R.H) ? null : Object.assign(document.createElement('canvas'), { width: OW, height: OH }); const octx = outC ? outC.getContext('2d') : null;
  const wasT = curT, t0 = performance.now(), kfEvery = Math.max(1, Math.round(fps * (o.kf || 2)));
  for (let i = 0; i < N && !st.cancel; i++) {
    await seekTo(a + i / fps);
    if (octx) { octx.imageSmoothingQuality = 'high'; octx.drawImage(engine.comp, 0, 0, OW, OH); }
    const fr = new VideoFrame(outC || engine.comp, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); ve.encode(fr, { keyFrame: i % kfEvery === 0 }); fr.close();
    while (ve.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 4));
    if (encErr) break; progressTick(i, N, t0);
  }
  if (st.cancel || encErr) { try { ve.close(); } catch (e) {} busy = false; restoreSize(); modal(); seekTo(wasT); return toast(encErr ? 'Export failed: ' + encErr.message : 'Export cancelled'); }
  await ve.flush();
  if (aCodec) { $('#xp').textContent = 'Adding sound…'; await encodeAudio(audio, aCodec, (c, m) => muxer.addAudioChunk(c, m), { ch: o.aCh, br: o.aBr, from: a, to: b }); }
  muxer.finalize(); busy = false; restoreSize(); seekTo(wasT);
  const blob = new Blob([muxer.target.buffer], { type: webm ? 'video/webm' : 'video/mp4' }), tag = f.id.split('-')[1], fname = `${slug()}-${(project.aspect === 'custom' ? R.W + 'x' + R.H : project.aspect.replace(':', 'x'))}-${o.res}p-${tag}.${f.box}`;
  doneModal(blob, fname, `${f.label} · ${OW}×${OH} · ${fps} fps · ${fmt(b - a)}${aCodec ? ' · ' + (aCodec === 'opus' ? 'Opus' : 'AAC') + ' ' + o.aBr + 'k' + erLoudTag() : ' · no sound'}`, 'video');
}
let GIFENC = null;
async function exportGif(o) {
  GIFENC = GIFENC || await import('./vendor/gifenc.js'); const { GIFEncoder, quantize, applyPalette } = GIFENC;
  const fps = +o.gifFps, [a, b] = exportRange(o), N = Math.max(1, Math.floor((b - a) * fps)), sc = o.gifW / R.W, GW = Math.round(R.W * sc), GH = Math.round(R.H * sc);
  busy = true; const st = progressModal('Making GIF…'), c = Object.assign(document.createElement('canvas'), { width: GW, height: GH }), x = c.getContext('2d', { willReadFrequently: true });
  const gif = GIFEncoder(), wasT = curT, t0 = performance.now(), delay = Math.round(1000 / fps);
  for (let i = 0; i < N && !st.cancel; i++) {
    await seekTo(a + i / fps); x.imageSmoothingQuality = 'high'; x.drawImage(engine.comp, 0, 0, GW, GH);
    const px = x.getImageData(0, 0, GW, GH).data, pal = quantize(px, 256, { format: 'rgb565' }), idx = applyPalette(px, pal, 'rgb565');
    gif.writeFrame(idx, GW, GH, { palette: pal, delay, repeat: 0 }); progressTick(i, N, t0); if (i % 3 === 0) await new Promise(r => setTimeout(r, 0));
  }
  busy = false; seekTo(wasT); if (st.cancel) { modal(); return toast('Export cancelled'); }
  gif.finish(); doneModal(new Blob([gif.bytes()], { type: 'image/gif' }), `${slug()}-${o.gifW}w.gif`, `${GW}×${GH} · ${fps} fps · ${N} frames · loops`, 'GIF');
}
async function exportSequence(o) {
  const f = VFORMATS.find(x => x.id === o.f), fps = +o.fps, [a, b] = exportRange(o), N = Math.max(1, Math.floor((b - a) * fps)), [OW, OH] = outSize(o.short);
  busy = true; const st = progressModal('Exporting frames…'), c = Object.assign(document.createElement('canvas'), { width: OW, height: OH }), x = c.getContext('2d');
  const files = [], wasT = curT, t0 = performance.now(), ext = f.mime === 'image/png' ? 'png' : 'jpg', pad = String(N).length + 1;
  for (let i = 0; i < N && !st.cancel; i++) {
    await seekTo(a + i / fps); x.imageSmoothingQuality = 'high'; x.drawImage(engine.comp, 0, 0, OW, OH);
    const bl = await new Promise(r => c.toBlob(r, f.mime, .92)); files.push([`${slug()}_${String(i).padStart(pad, '0')}.${ext}`, new Uint8Array(await bl.arrayBuffer())]); progressTick(i, N, t0);
  }
  busy = false; seekTo(wasT); if (st.cancel) { modal(); return toast('Export cancelled'); }
  $('#xp').textContent = 'Zipping…'; doneModal(zip(files), `${slug()}-${ext}-frames.zip`, `${N} ${ext.toUpperCase()} frames · ${OW}×${OH} · ${fps} fps`, 'frames');
}
async function exportWav() {
  toast('Mixing sound…', 1500); const audio = await freshMix(); if (!audio) return toast('There is no sound to export');
  const n = audio.length, ch = 2, dv = new DataView(new ArrayBuffer(44 + n * ch * 2)), w = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); dv.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true); dv.setUint32(24, 48000, true); dv.setUint32(28, 48000 * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * ch * 2, true);
  const L = audio.getChannelData(0), Rr = audio.getChannelData(audio.numberOfChannels > 1 ? 1 : 0); let p = 44;
  for (let i = 0; i < n; i++) { dv.setInt16(p, Math.max(-1, Math.min(1, L[i])) * 32767, true); dv.setInt16(p + 2, Math.max(-1, Math.min(1, Rr[i])) * 32767, true); p += 4; }
  saveBlob(new Blob([dv.buffer], { type: 'audio/wav' }), `${slug()}-audio.wav`);
}
async function exportAudio() {
  toast('Mixing sound…', 1500); const audio = await freshMix(); if (!audio) return toast('There is no sound to export');
  const codec = await pickAudioCodec('mp4'); if (!codec) return toast('This browser cannot encode audio');
  const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), audio: { codec: codec === 'opus' ? 'opus' : 'aac', numberOfChannels: 2, sampleRate: 48000 }, fastStart: 'in-memory' });
  await encodeAudio(audio, codec, (c, m) => muxer.addAudioChunk(c, m)); muxer.finalize();
  saveBlob(new Blob([muxer.target.buffer], { type: 'audio/mp4' }), `${slug()}-audio.m4a`);
}
/* captions zip (stored, no compression) */
function captionCues() { return R.groupWords(R.shownWords(project.words), 7, 42).map(g => ({ s: g.s, e: Math.max(g.e, g.s + .5), text: g.words.map(w => w.w).join(' ') })); }
function tcode(t, comma) { const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = Math.floor(t % 60), ms = Math.round((t % 1) * 1000); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${comma ? ',' : '.'}${String(ms).padStart(3, '0')}`; }
function crc32(u8) { let c, crc = 0xFFFFFFFF; for (let n = 0; n < u8.length; n++) { c = (crc ^ u8[n]) & 0xFF; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xFFFFFFFF) >>> 0; }
function zip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const [name, text] of files) {
    const data = typeof text === 'string' ? enc.encode(text) : text, nm = enc.encode(name), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(h.buffer), nm, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + data.length;
  }
  const csize = central.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
function saveCaptionsZip() {
  if (!project.words.length) return toast('Transcribe first');
  const cues = captionCues(), srt = cues.map((c, i) => `${i + 1}\n${tcode(c.s, true)} --> ${tcode(c.e, true)}\n${c.text}\n`).join('\n'), vtt = 'WEBVTT\n\n' + cues.map(c => `${tcode(c.s)} --> ${tcode(c.e)}\n${c.text}\n`).join('\n'), txt = R.shownWords(project.words).map(w => w.w).join(' ');
  saveBlob(zip([[`${slug()}.srt`, srt], [`${slug()}.vtt`, vtt], [`${slug()}-transcript.txt`, txt]]), `${slug()}-captions.zip`);
}

/* ================= WIRING ================= */
$('#playBtn').onclick = () => playing ? stop() : play();
$('#bStart').onclick = () => { stop(); seekTo(0); scrollEl.scrollLeft = 0; };
$('#bPrev').onclick = () => { stop(); seekTo(curT - 1 / PREVIEW_FPS); }; $('#bNext').onclick = () => { stop(); seekTo(curT + 1 / PREVIEW_FPS); };
$('#bLoop').onclick = () => { loop = !loop; $('#bLoop').classList.toggle('on', loop); };
$('#bSafe').onclick = () => { $('#safe').classList.toggle('on'); $('#bSafe').classList.toggle('on'); };
$('#bFull').onclick = () => { const s = $('#stage'); (s.requestFullscreen ? s.requestFullscreen() : Promise.reject()).catch(() => toast('Full screen is not allowed here')); };
$('#bUndo').onclick = undo; $('#bRedo').onclick = redo; $('#bSplit').onclick = splitAt; $('#bDel').onclick = deleteSel; $('#bDup').onclick = duplicateSel;
/* markers, in/out, ripple delete and cut-to-beat live in the timeline's ⋯ menu (and on their keys) */
$('#bSnap').onclick = () => { snapOn = !snapOn; $('#bSnap').classList.toggle('on', snapOn); toast('Snapping ' + (snapOn ? 'on' : 'off'), 1200); };
$('#bPal') && ($('#bPal').onclick = openPalette);
$('#bOpen2').onclick = () => { $('#fMedia').value = ''; $('#fMedia').click(); };
$('#pname').onchange = e => { project.name = e.target.value || 'Untitled reel'; commit(); if ($('#crumbName')) $('#crumbName').textContent = project.name; };
document.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
document.addEventListener('drop', async e => { if (e.defaultPrevented) return; e.preventDefault(); if (e.dataTransfer.files.length) { const ids = await importFiles([...e.dataTransfer.files]); autoPlace(ids); tab = 'media'; renderLeft(); commit(); } });
document.addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || busy) return;
  const mod = e.ctrlKey || e.metaKey;
  if (txKey(e)) { e.preventDefault(); return; }
  if (!$('#modal').classList.contains('on') && erKey(e)) return;
  if (e.code === 'Space') { e.preventDefault(); playing ? stop() : play(); }
  else if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSel(); }
  else if (mod && e.key.toLowerCase() === 'a' && tab !== 'transcript') { e.preventDefault(); selectGroup('all'); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { if (multi) { e.preventDefault(); deleteMulti(); } else if (tab === 'transcript' && txSel) { e.preventDefault(); $('#bCutSel')?.click(); } else if (sel) { e.preventDefault(); deleteSel(); } }
  else if (e.key.toLowerCase() === 's' && !mod) splitAt();
  else if (e.key.toLowerCase() === 'n') $('#bSnap').click();
  else if (e.key === 'ArrowLeft') { stop(); seekTo(curT - (e.shiftKey ? 1 : 1 / PREVIEW_FPS)); }
  else if (e.key === 'ArrowRight') { stop(); seekTo(curT + (e.shiftKey ? 1 : 1 / PREVIEW_FPS)); }
  else if (e.key === 'Home') { stop(); seekTo(0); } else if (e.key === 'End') { stop(); seekTo(duration()); }
  else if (e.key === '=' || e.key === '+') setZoom(pxs * 1.4); else if (e.key === '-' || e.key === '_') setZoom(pxs / 1.4); else if (e.key === '0' && !mod) fitZoom();
  else if (e.key === 'Escape') { multi = null; select(null); modal(); txSel = txFix = null; if (tab === 'transcript') renderLeftKeepScroll(); }
});
window.addEventListener('resize', () => { fitStage(); renderTimeline(); });
document.addEventListener('click', e => { const h = e.target.closest('.trow .thead'); if (!h || e.target.closest('button')) return; const row = h.parentElement, ln = row.dataset.lane; const g = ln === 'fx' ? 'fx' : ln === 'cap' ? 'cap' : ln === 'video' ? 'video' : ln === 'audio' ? 'audio' : null; if (g) selectGroup(g); });
function renderAll() { $('#pname').value = project.name; if ($('#crumbName')) $('#crumbName').textContent = project.name; tab === 'transcript' ? renderLeftKeepScroll() : renderLeft(); renderTimeline(); renderInsp(); $('#empty').classList.toggle('hide', project.clips.some(c => c.track === 'video')); }
window.REELSMITH = { project: () => project, applyTemplate, findTemplate, setAspect, exportVideo, exportGif, exportSequence, exportWav, ensureLanes, importRecipe, seekTo, addFx, addClipFromMedia, importFiles, splitAt, undo, redo, select, media, setZoom, play, stop, cutRanges, runAsr, buildMix, freshMix, get mixBuf() { return mixBuf; } };

(async () => {
  await R.loadFonts('vendor/fonts/'); window.ReelKit && ReelKit.loadFonts('').then(() => { engine.cache = {}; draw(); });
  // Every visit starts from zero. The last edit stays saved and can be resumed from the start screen.
  try { const s = LS.get('reelsmith.v3'); if (s) LS.set('reelsmith.last', s); } catch (e) {}
  curT = 0; applyAspect(); lastSnap = snapshot(); updateHistBtns(); showResume();
  renderAll(); requestAnimationFrame(() => { fitStage(); fitZoom(); draw(); }); tick(); if (project.fx.some(f => segFx().has(f.type))) initSeg().then(() => seekTo(curT)); 
})();
document.addEventListener('fullscreenchange', () => { const cv = $('#cv'); if (document.fullscreenElement) { cv.width = R.W; cv.height = R.H; } else fitStage(); draw(); });

/* ================= TEMPLATES ================= */
const TPL_KEY = 'reelsmith.templates';
function myTemplates() { try { return JSON.parse(LS.get(TPL_KEY) || '[]'); } catch (e) { return []; } }
function saveMyTemplates(l) { LS.set(TPL_KEY, JSON.stringify(l)); }
function allTemplates() { return [...myTemplates(), ...R.TEMPLATES]; }
function findTemplate(id) { return allTemplates().find(t => t.id === id); }
const TPL_WORDS = (() => { const out = []; let t = 0; 'Here is how I made 3 websites in 10 days without writing code and it changed my business'.split(' ').forEach(w => { out.push({ w, s: t, e: t + .34 }); t += .6; }); return out; })();
let tplFilter = 'all';
function panelTemplates(L) {
  const mine = myTemplates(), tags = ['all', 'popular', 'captions', 'viral', 'minimal', 'cinematic'].concat(mine.length ? ['mine'] : []);
  const list = allTemplates().filter(t => tplFilter === 'all' || (t.tags || []).includes(tplFilter));
  L.innerHTML = `<div class="ph"><h2>Templates</h2><span class="desc">${R.TEMPLATES.length + mine.length}</span></div><div class="pbody">
    <p class="desc" style="margin:0 0 10px">A full reel package — captions, look, hook intro, beat effects, transitions and outro. It adapts to your words and cuts.</p>
    <div class="tplact"><button class="btn pri" id="tplNew" title="Build a new template">${ic('plus')}New</button><button class="btn" id="tplFromEdit" title="Turn the current edit into a reusable template">${ic('wand')}From my edit</button><button class="btn ib" id="tplImport" title="Import a template .json" aria-label="Import template">${ic('upload')}</button></div>
    <div class="chips tplchips">${tags.map(t => `<button class="chip ${tplFilter === t ? 'on' : ''}" data-tf="${t}">${t === 'all' ? 'All' : t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <div class="tplgrid">${list.map(t => `<div class="tplcard" data-tpl="${esc(t.id)}"><div class="tplprev"><canvas width="150" height="${Math.round(150 * R.H / R.W)}"></canvas><span class="tplacc" style="background:${esc(t.accent || '#FEBB22')}"></span>${t.mine ? '<span class="tplmine">MINE</span>' : ''}</div>
      <div class="tplmeta"><b>${esc(t.name)}</b><span class="desc">${esc(t.desc || '')}</span><div class="tplbtns"><button class="btn sm pri" data-apply>Apply</button><button class="btn sm" data-edit>${t.mine ? 'Edit' : 'Customize'}</button>${t.mine ? `<button class="btn sm ib" data-del aria-label="Delete template">${ic('trash')}</button>` : ''}</div></div></div>`).join('') || '<div class="desc">No templates with this tag yet.</div>'}</div>
    <details class="legacy"><summary>Quick styles (classic)</summary>${Object.entries(R.PRESETS).map(([k, p]) => `<div class="stcard"><h3>${esc(p.name)}</h3><div class="desc">${esc(p.desc)}</div><div class="row2"><code>${k}</code><button class="btn sm" data-preset="${k}">Apply</button></div></div>`).join('')}</details>
    <div class="tip">${ic('mic')}<span>Templates key off your words — transcribe in <b>Script</b> first for hooks, keywords and number pops.</span></div></div>`;
  L.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => applyPreset(b.dataset.preset));
  L.querySelectorAll('[data-tf]').forEach(b => b.onclick = () => { tplFilter = b.dataset.tf; renderLeft(); });
  $('#tplNew').onclick = () => openBuilder(null);
  $('#tplFromEdit').onclick = () => { if (!project.fx.length) return toast('Add some effects first — then save the edit as a template'); openBuilder(R.templateFromProject(project, { name: (project.name || 'My edit') + ' template' })); };
  $('#tplImport').onclick = () => { const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' }); i.onchange = async () => { try { const j = JSON.parse(await i.files[0].text()); const arr = Array.isArray(j) ? j : j.templates || [j]; const l = myTemplates(); for (const t of arr) { if (!t.name) continue; t.id = t.id && !R.TEMPLATES.find(x => x.id === t.id) ? t.id : 'my-' + Math.random().toString(36).slice(2, 8); t.mine = true; l.unshift(t); } saveMyTemplates(l); tplFilter = 'mine'; renderLeft(); toast(`Imported ${arr.length} template${arr.length > 1 ? 's' : ''}`); } catch (e) { toast('That file is not a Reelsmith template'); } }; i.click(); };
  L.querySelectorAll('.tplcard').forEach(card => {
    const t = findTemplate(card.dataset.tpl);
    card.querySelector('[data-apply]').onclick = () => applyTemplate(t);
    card.querySelector('[data-edit]').onclick = () => openBuilder(t.mine ? t : Object.assign(JSON.parse(JSON.stringify(t)), { id: 'my-' + Date.now().toString(36), name: t.name + ' (mine)', tags: [...(t.tags || []).filter(x => x !== 'popular'), 'mine'], mine: true }), !t.mine);
    const del = card.querySelector('[data-del]'); if (del) del.onclick = () => { saveMyTemplates(myTemplates().filter(x => x.id !== t.id)); renderLeft(); toast('Template deleted'); };
    card.querySelector('.tplprev').onmouseenter = () => animTemplate(card, t); card.querySelector('.tplprev').onmouseleave = () => { stopAnimThumb(); drawTemplateThumb(card, t); };
  });
  rsLazy(L.querySelectorAll('.tplcard'), c => drawTemplateThumb(c, findTemplate(c.dataset.tpl)));
}
const tplThumbCache = {};
function tplFx(t, D = 10) { const r = R.applyTemplate(t, TPL_WORDS, D, [5.6]); r.fx.forEach((f, i) => { f.id = 'tp' + i; if (f.params.asset === undefined && (f.type === 'picture-pop' || f.type === 'split-react')) f.params.asset = '__thumb'; }); return r; }
function renderTemplateFrame(t, time, out) {
  const ts = thumbSource(), r = tplFx(t); thumbEngine.out.width = out.width; thumbEngine.out.height = out.height;
  thumbEngine.project = { duration: 10, accent: t.accent || project.accent, words: TPL_WORDS, fx: r.fx };
  thumbEngine.cache = {}; thumbEngine.freezes = {}; thumbEngine.stores = {};
  thumbEngine.render(time, ts.src, ts.mask, () => ts.src, ts.place); out.getContext('2d').drawImage(thumbEngine.out, 0, 0, out.width, out.height);
}
function tplHeroTime(t) { const r = tplFx(t); const beat = r.fx.find(f => f.end - f.start < 9 && R.FX[f.type].cat !== 'Transition' && f.start > .4); return beat ? beat.start + (beat.end - beat.start) * .55 : (t.intro ? (t.intro.dur || 2) * .5 : 2); }
function drawTemplateThumb(card, t) {
  const cv = card.querySelector('canvas'), key = t.id + JSON.stringify(t).length + thumbSrcKey + R.W + 'x' + R.H;
  if (!tplThumbCache[key]) { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; try { renderTemplateFrame(t, tplHeroTime(t), c); } catch (e) { console.warn(e); } tplThumbCache[key] = c; }
  cv.getContext('2d').drawImage(tplThumbCache[key], 0, 0);
}
function animTemplate(card, t) {
  stopAnimThumb(); const cv = card.querySelector('canvas'), t0 = performance.now(); let last = 0;
  const f = now => { if (now - last > 70) { last = now; try { renderTemplateFrame(t, ((now - t0) / 1000 * 1.6) % 10, cv); } catch (e) {} } animT = requestAnimationFrame(f); }; animT = requestAnimationFrame(f);
}
function applyTemplate(t) {
  if (!project.clips.some(c => c.track === 'video')) return toast('Add a video first');
  if (!project.words.length) toast('Tip: transcribe first — templates key off your words', 3500);
  const had = project.fx.length, r = R.applyTemplate(t, R.shownWords(project.words), duration(), cutPoints(), { name: LS.get('reelsmith.name') || 'Vinay Juneja' });
  project.fx = r.fx; if (r.accent) project.accent = r.accent;
  if (r.aspect && r.aspect !== project.aspect && R.ASPECTS[r.aspect]) { project.aspect = r.aspect; applyAspect(); }
  if (r.audio) Object.assign(project.audio, r.audio);
  const pr = f => f.type === 'pop-captions' ? 0 : R.FX[f.type].cat === 'Transition' ? 3 : (f.start <= .01 && f.end >= duration() - .01) ? 4 : 1;
  [...project.fx].sort((a, b) => pr(a) - pr(b) || a.start - b.start).forEach(f => { f.lane = undefined; let l = 0; while (!laneFree(l, f.start, f.end, f.id)) l++; f.lane = l; });
  compactLanes(); engine.cache = {}; commit(); select(null); renderAll(); seekTo(Math.min(curT, duration() - .05));
  toast(`${t.name} applied — ${project.fx.length} effects${had ? ', replaced ' + had : ''}`, 3200, { label: 'Undo', fn: undo });
}

/* ---- Template Builder ---- */
const TEXT_KEYS = ['text', 'word', 'label', 'title', 'headline', 'caption'];
function autoParams(type, role) { const d = R.FX[type], p = {}; for (const k of TEXT_KEYS) if (d.params?.[k] && d.params[k].type === 'text') { p[k] = role === 'intro' ? '$HOOK' : '$KEYWORD'; break; } return p; }
function openBuilder(spec, isCopy) {
  const t = spec ? JSON.parse(JSON.stringify(spec)) : { id: 'my-' + Date.now().toString(36), name: 'My template', desc: '', tags: ['mine'], accent: project.accent || '#FEBB22', captions: { style: 'boxed', anim: 'pop', y: .74, words: 3 }, look: [], intro: null, beats: { every: 3.5, pool: [] }, transitions: { pool: [] }, outro: null, audio: { studio: true, duck: true }, mine: true };
  t.mine = true; t.beats = t.beats || { every: 3.5, pool: [] }; t.transitions = t.transitions || { pool: [] }; t.look = t.look || []; t.audio = t.audio || {};
  const nonT = Object.values(R.FX).filter(d => d.cat !== 'Transition' && d.id !== 'pop-captions'), trans = Object.values(R.FX).filter(d => d.cat === 'Transition');
  const looks = Object.values(R.FX).filter(d => d.cat === 'Look' || ['progress-bar', 'date-stamp', 'background', 'slow-push', 'cinema-bars', 'film-grain'].includes(d.id));
  const cats = ['Text', 'Camera', 'Frame', 'Overlay', 'Look'];
  const opt = (sel, list, none) => (none ? `<option value="">${none}</option>` : '') + list.map(d => `<option value="${d.id}" ${sel === d.id ? 'selected' : ''}>${esc(d.name)}${d.cat ? ' · ' + d.cat : ''}</option>`).join('');
  const chip = (id, on, label, attr) => `<button class="chip ${on ? 'on' : ''}" ${attr}="${id}" aria-pressed="${on}">${esc(label)}</button>`;
  const cap = t.captions || {}, gradeLook = (t.look.find(l => l.type === 'color-grade') || {}).params?.look || '';
  modal(`<div class="bld"><div class="bldhead"><div><h2>${isCopy ? 'Customize template' : spec ? 'Edit template' : 'New template'}</h2><p class="desc">Pick what happens and when — it rebuilds itself on every video you apply it to.</p></div><button class="btn ib" id="bldClose" aria-label="Close">${ic('x')}</button></div>
  <div class="bldbody"><div class="bldform">
    <section><h4>Basics</h4><div class="fr"><label>Name<input type="text" id="tName" value="${esc(t.name)}"></label><label class="sm">Accent<input type="color" id="tAcc" value="${esc(t.accent || '#FEBB22')}"></label></div>
      <label>Description<input type="text" id="tDesc" value="${esc(t.desc || '')}" placeholder="What this template does"></label>
      <div class="fr"><label>Tags<input type="text" id="tTags" value="${esc((t.tags || []).join(', '))}"></label><label>Canvas<select id="tAsp"><option value="">Keep current</option>${Object.keys(R.ASPECTS).map(a => `<option ${t.aspect === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label></div></section>
    <section><h4>Captions</h4><div class="chips" id="capStyles">${chip('', !t.captions, 'None', 'data-cs')}${CAP_STYLES.map(s => chip(s, t.captions && cap.style === s, s, 'data-cs')).join('')}</div>
      <div class="fr"><label>Animation<select id="tCapA">${['pop', 'bounce', 'slide', 'fade', 'none'].map(a => `<option ${cap.anim === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label><label>Words / line<input type="number" id="tCapW" min="1" max="8" value="${cap.words || 3}"></label><label>Height<input type="range" id="tCapY" min=".1" max=".9" step=".01" value="${cap.y || .72}"></label><label class="sm">Uppercase<input type="checkbox" id="tCapU" ${cap.upper !== false ? 'checked' : ''}></label></div></section>
    <section><h4>Look <span class="desc">— runs the whole video</span></h4><div class="fr"><label>Colour grade<select id="tGrade"><option value="">None</option>${R.FX['color-grade'].params.look.options.map(o => `<option ${gradeLook === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label></div>
      <div class="chips" id="lookChips">${looks.filter(d => d.id !== 'color-grade').map(d => chip(d.id, t.look.some(l => l.type === d.id), d.name, 'data-lk')).join('')}</div></section>
    <section><h4>Hook intro <span class="desc">— at 0s</span></h4><div class="fr"><label>Effect<select id="tIntro">${opt(t.intro?.type, nonT, 'No intro')}</select></label><label class="sm">Seconds<input type="number" id="tIntroD" min=".5" max="6" step=".1" value="${t.intro?.dur || 2.2}"></label></div></section>
    <section><h4>Beat effects <span class="desc">— one lands on a word every few seconds</span></h4><div class="fr"><label>Every<input type="range" id="tEvery" min="1.5" max="10" step=".1" value="${t.beats.every || 3.5}"><output id="tEveryO">${(+t.beats.every || 3.5).toFixed(1)}s</output></label><label>Order<select id="tOrder"><option value="cycle" ${t.beats.order !== 'shuffle' ? 'selected' : ''}>In order</option><option value="shuffle" ${t.beats.order === 'shuffle' ? 'selected' : ''}>Shuffle</option></select></label></div>
      ${cats.map(c => `<div class="bcat">${c}</div><div class="chips">${nonT.filter(d => d.cat === c).map(d => chip(d.id, t.beats.pool.some(p => p.type === d.id), d.name, 'data-bt')).join('')}</div>`).join('')}</section>
    <section><h4>Transitions <span class="desc">— on every cut between clips</span></h4><div class="chips">${trans.map(d => chip(d.id, t.transitions.pool.includes(d.id), d.name, 'data-tr')).join('')}</div></section>
    <section><h4>Outro <span class="desc">— the last seconds</span></h4><div class="fr"><label>Effect<select id="tOutro">${opt(t.outro?.type, nonT, 'No outro')}</select></label><label class="sm">Seconds<input type="number" id="tOutroD" min=".5" max="6" step=".1" value="${t.outro?.dur || 2.5}"></label></div></section>
    <section><h4>Audio</h4><div class="chips">${chip('studio', t.audio.studio, 'Studio Sound', 'data-au')}${chip('duck', t.audio.duck, 'Duck music', 'data-au')}${chip('normalize', t.audio.normalize !== false, 'Normalize', 'data-au')}</div></section>
  </div>
  <div class="bldside"><div class="bldprev"><canvas id="bldCv" width="240" height="${Math.round(240 * R.H / R.W)}"></canvas></div><div class="bldtl" id="bldTl"></div><p class="desc" id="bldSum"></p></div></div>
  <div class="bldfoot"><button class="btn" id="bldJson">${ic('download')}Export .json</button><span style="flex:1"></span><button class="btn" id="bldApply">Apply to video</button><button class="btn pri" id="bldSave">${ic('check')}Save template</button></div></div>`);
  $('#mbox').classList.add('bldbox');
  const M = $('#mbox .bld');
  const read = () => {
    t.name = $('#tName').value.trim() || 'My template'; t.desc = $('#tDesc').value.trim(); t.accent = $('#tAcc').value; t.tags = $('#tTags').value.split(',').map(s => s.trim()).filter(Boolean); if (!t.tags.includes('mine')) t.tags.push('mine');
    t.aspect = $('#tAsp').value || undefined;
    const cs = M.querySelector('[data-cs].on')?.dataset.cs; t.captions = cs ? Object.assign({}, t.captions || {}, { style: cs, anim: $('#tCapA').value, words: +$('#tCapW').value, y: +$('#tCapY').value, upper: $('#tCapU').checked }) : null;
    const g = $('#tGrade').value, keep = l => t.look.find(x => x.type === l)?.params || {};
    t.look = [...(g ? [{ type: 'color-grade', params: Object.assign({}, keep('color-grade'), { look: g }) }] : []), ...[...M.querySelectorAll('[data-lk].on')].map(b => ({ type: b.dataset.lk, params: keep(b.dataset.lk) }))];
    const it = $('#tIntro').value; t.intro = it ? { type: it, params: t.intro?.type === it ? t.intro.params : autoParams(it, 'intro'), dur: +$('#tIntroD').value } : null;
    const ot = $('#tOutro').value; t.outro = ot ? { type: ot, params: t.outro?.type === ot ? t.outro.params : autoParams(ot), dur: +$('#tOutroD').value } : null;
    const old = t.beats.pool; t.beats = { every: +$('#tEvery').value, order: $('#tOrder').value, pool: [...M.querySelectorAll('[data-bt].on')].map(b => old.find(p => p.type === b.dataset.bt) || { type: b.dataset.bt, params: autoParams(b.dataset.bt) }) };
    t.transitions = { pool: [...M.querySelectorAll('[data-tr].on')].map(b => b.dataset.tr) };
    t.audio = Object.assign({}, t.audio, { studio: !!M.querySelector('[data-au="studio"].on'), duck: !!M.querySelector('[data-au="duck"].on'), normalize: !!M.querySelector('[data-au="normalize"].on') });
    return t;
  };
  let prevAnim = null, pt0 = performance.now();
  const refresh = () => {
    read(); const r = tplFx(t);
    const lanes = [['Captions', f => f.type === 'pop-captions'], ['Look', f => f.start === 0 && f.end >= 9.9 && f.type !== 'pop-captions'], ['Beats', f => R.FX[f.type].cat !== 'Transition' && !(f.start === 0 && f.end >= 9.9)], ['Cuts', f => R.FX[f.type].cat === 'Transition']];
    $('#bldTl').innerHTML = lanes.map(([n, fn]) => `<div class="btr"><span>${n}</span><div>${r.fx.filter(fn).map(f => `<i style="left:${f.start * 10}%;width:${Math.max(1.5, (f.end - f.start) * 10)}%;background:${R.FX[f.type].cat === 'Transition' ? '#4040ee' : f.type === 'pop-captions' ? '#666' : t.accent}" title="${esc(R.FX[f.type].name)}"></i>`).join('')}</div></div>`).join('') + '<div class="btr axis"><span></span><div><em style="left:0">0s</em><em style="left:50%">5s</em><em style="right:0">10s</em></div></div>';
    $('#bldSum').textContent = `${r.fx.length} effects on a 10s sample · ${t.beats.pool.length} in the beat pool · ${t.transitions.pool.length} transitions`;
    $('#tEveryO').textContent = (+$('#tEvery').value).toFixed(1) + 's';
  };
  const loop = now => { if (!$('#bldCv')) return; try { renderTemplateFrame(t, ((now - pt0) / 1000) % 10, $('#bldCv')); } catch (e) {} prevAnim = setTimeout(() => requestAnimationFrame(loop), 60); };
  M.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    if (b.dataset.cs !== undefined) M.querySelectorAll('[data-cs]').forEach(x => x.classList.toggle('on', x === b)); else b.classList.toggle('on');
    b.setAttribute('aria-pressed', b.classList.contains('on')); refresh();
  });
  M.querySelectorAll('input,select').forEach(i => i.addEventListener('input', refresh));
  const close = () => { clearTimeout(prevAnim); $('#mbox').classList.remove('bldbox'); modal(null); };
  $('#bldClose').onclick = close;
  const save = () => { read(); const l = myTemplates().filter(x => x.id !== t.id); l.unshift(JSON.parse(JSON.stringify(t))); saveMyTemplates(l); return t; };
  $('#bldSave').onclick = () => { save(); close(); tab = 'styles'; tplFilter = 'mine'; renderLeft(); toast(`“${t.name}” saved to your templates`, 2600, { label: 'Apply now', fn: () => applyTemplate(findTemplate(t.id)) }); };
  $('#bldApply').onclick = () => { read(); close(); applyTemplate(t); };
  $('#bldJson').onclick = () => { read(); const { mine, ...clean } = t; saveBlob(new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' }), (t.name.replace(/[^\w-]+/g, '-').toLowerCase() || 'template') + '.reelsmith-template.json'); };
  if ($('#bldCopy')) $('#bldCopy').onclick = async () => { read(); const { mine, ...clean } = t; const txt = 'Render my video with this Reelsmith template:\n```json\n' + JSON.stringify(clean) + '\n```'; try { await navigator.clipboard.writeText(txt); toast('Copied — paste it to Claude with your video'); } catch (e) { close(); modal(`<h3>Copy this to Claude</h3><textarea style="min-height:220px;margin-top:10px" onclick="this.select()">${esc(txt)}</textarea><p style="text-align:right;margin-bottom:0"><button class="btn" onclick="modal()">Done</button></p>`); } };
  refresh(); requestAnimationFrame(loop);
}

/* ================= RESPONSIVE: drawers, sheets, more menu ================= */
const MQ_TAB = matchMedia('(max-width:960px)'), MQ_PHONE = matchMedia('(max-width:640px)');
function setInsp(open) { document.body.classList.toggle('insp-open', !!open && MQ_TAB.matches); if (open && MQ_PHONE.matches) document.body.classList.remove('left-open'); }
function setLeft(open) { document.body.classList.toggle('left-open', !!open && MQ_PHONE.matches); if (open) document.body.classList.remove('insp-open'); }
$('#bInspT').onclick = () => setInsp(!document.body.classList.contains('insp-open'));
$('#inspX').onclick = () => setInsp(false); $('#leftX').onclick = () => setLeft(false);
$('#rail').addEventListener('click', e => { const b = e.target.closest('.rbtn'); if (!b || !MQ_PHONE.matches) return; const open = document.body.classList.contains('left-open'); setLeft(!(open && b.dataset.tab === b.dataset.was)); $$('.rbtn').forEach(x => x.dataset.was = ''); b.dataset.was = b.dataset.tab; });
{ const _sel = select; select = function (kind, id) { _sel(kind, id); if (kind && MQ_TAB.matches && !MQ_PHONE.matches) setInsp(true); }; }
$('#tlInner').addEventListener('pointerup', e => { if (MQ_TAB.matches && e.target.closest('.item') && !e.target.closest('.h')) setTimeout(() => { if (sel) setInsp(true); }, 0); });
const themeIcon = () => { const b = $('#bTheme'); if (b) b.innerHTML = ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'); }; themeIcon();
$('#bTheme').onclick = () => { window.ReelUI.setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); themeIcon(); try { renderTimeline(); } catch (e) {} };
const MORE = [['format', 'ratio', 'Format & size', ''], ['bPal', 'search', 'Search everything', 'Ctrl K'], ['bImport', 'upload', 'Open project file', ''], ['keys', 'list', 'Keyboard shortcuts', '?'], ['bTheme', 'sun', 'Light / dark mode', '']];
const TOOLS = [['mark', 'flag', 'Add marker', 'M'], ['marks', 'list', 'All markers', '⇧ M'], ['in', 'bin', 'Set In point', 'I'], ['out', 'bin', 'Set Out point', 'O'], ['clrio', 'x', 'Clear In / Out', 'Alt X'], ['ripple', 'ripple', 'Ripple delete', '⇧ Del'], ['beat', 'beat', 'Cut clips to the beat', '']];
function openMenu(btn, items, run) { const m = $('#moreMenu'); if (m.classList.contains('on') && m.dataset.for === btn.id) { m.classList.remove('on'); return; }
  m.dataset.for = btn.id; m.innerHTML = items.map(([id, i, l, k]) => `<button role="menuitem" data-go="${id}">${ic(i)}<span>${l}</span>${k ? `<span class="kbd">${k}</span>` : ''}</button>`).join('');
  const r = btn.getBoundingClientRect(), up = r.top > innerHeight / 2, narrow = innerWidth < 640; m.style.width = narrow ? 'auto' : ''; m.style.left = narrow ? '8px' : Math.max(8, Math.min(innerWidth - 248, r.right - 240)) + 'px'; m.style.right = narrow ? '8px' : 'auto'; m.style.top = up ? 'auto' : (r.bottom + 6) + 'px'; m.style.bottom = up ? (innerHeight - r.top + 6) + 'px' : 'auto'; m.style.transformOrigin = up ? 'bottom right' : 'top right';
  m.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { m.classList.remove('on'); run(b.dataset.go); }); m.classList.add('on'); }
function showKeys() { modal(`<h3 style="margin:0 0 14px">Keyboard shortcuts</h3><dl class="kv" style="font-size:13px;gap:9px 24px"><dt>Play / pause</dt><dd><span class="kbd">Space</span></dd><dt>Split at playhead</dt><dd><span class="kbd">S</span></dd><dt>Delete</dt><dd><span class="kbd">Del</span></dd><dt>Ripple delete</dt><dd><span class="kbd">⇧ Del</span></dd><dt>Duplicate</dt><dd><span class="kbd">Ctrl D</span></dd><dt>Correct a script word</dt><dd><span class="kbd">C</span></dd><dt>Type the script freely</dt><dd><span class="kbd">Alt C</span></dd><dt>Find in the script</dt><dd><span class="kbd">Ctrl F</span></dd><dt>Script word: capitals / punctuation</dt><dd>hold <span class="kbd">Z</span> / <span class="kbd">X</span> + click</dd><dt>Timeline: zoom in / out</dt><dd><span class="kbd">+</span> <span class="kbd">-</span> or <span class="kbd">Ctrl</span> + scroll</dd><dt>Timeline: see everything</dt><dd><span class="kbd">0</span></dd><dt>Undo / redo</dt><dd><span class="kbd">Ctrl Z</span> <span class="kbd">Ctrl ⇧ Z</span></dd><dt>Marker / all markers</dt><dd><span class="kbd">M</span> <span class="kbd">⇧ M</span></dd><dt>Previous / next marker</dt><dd><span class="kbd">;</span> <span class="kbd">'</span></dd><dt>In / out / clear</dt><dd><span class="kbd">I</span> <span class="kbd">O</span> <span class="kbd">Alt X</span></dd><dt>Freeze frame</dt><dd><span class="kbd">F</span></dd><dt>Snapping</dt><dd><span class="kbd">N</span></dd><dt>Search everything</dt><dd><span class="kbd">Ctrl K</span></dd></dl><div style="display:flex;justify-content:flex-end;margin-top:18px"><button class="btn pri" id="kOk">Done</button></div>`); const mb = $('#mbox'); if (mb) mb.style.maxWidth = '520px'; $('#kOk').onclick = () => modal(null); $('#kOk').focus(); }
$('#bMore').onclick = e => { e.stopPropagation(); openMenu(e.currentTarget, MORE, id => id === 'keys' ? showKeys() : id === 'format' ? setTimeout(() => $('#ratio').click(), 0) : $('#' + id).click()); };
$('#bTools').onclick = e => { e.stopPropagation(); openMenu(e.currentTarget, TOOLS, id => ({ mark: erAddMarker, marks: erMarkerList, in: erSetIn, out: erSetOut, clrio: erClearIO, ripple: erRippleDelete, beat: erCutToBeat })[id]()); };
document.addEventListener('keydown', e => { if ((e.key === '?' || (e.key === '/' && e.shiftKey)) && !e.ctrlKey && !e.metaKey && !e.target.matches('input,textarea,select,[contenteditable]')) { e.preventDefault(); showKeys(); } });
document.addEventListener('click', e => { if (!e.target.closest('#moreMenu,#bMore,#bTools')) $('#moreMenu').classList.remove('on'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('#moreMenu').classList.remove('on'); if (!$('#modal').classList.contains('on')) { setInsp(false); setLeft(false); } } });
const onMQ = () => { if (!MQ_TAB.matches) document.body.classList.remove('insp-open'); if (!MQ_PHONE.matches) document.body.classList.remove('left-open'); setTimeout(() => { try { fitStage(); renderTimeline(); } catch (e) {} }, 320); };
MQ_TAB.addEventListener('change', onMQ); MQ_PHONE.addEventListener('change', onMQ);
