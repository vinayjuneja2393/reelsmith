/* Reelsmith — Auto Edit. Drop talking clips, get a cut reel: on-device transcript, silence / filler / false-start cuts,
   9:16 reframe, captions, hook title, punch-ins, levelled voice + ducked music, reference-reel pacing. Revise by typing;
   every change is a new version. Exports MP4 and a project zip with the source clips and every render. No servers. */
(() => {
'use strict';
const RS = window.ReelStudio, DR = window.Director;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const R = window.Reelsmith, K = window.ReelKit;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const ic = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
const clone = o => JSON.parse(JSON.stringify(o));
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const fmtS = t => { t = Math.round(Math.max(0, t || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const fmt = t => { t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = t - m * 60; return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`; };
let toastT; function toast(m, ms = 2600) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
function busy(txt, f) { const b = $('#busy'); if (txt == null) { b.classList.remove('on'); return; } b.classList.add('on'); $('#busyT').textContent = txt; $('#busyB').style.width = f == null ? '0' : Math.round(clamp(f) * 100) + '%'; }

/* ---------- storage: project in localStorage, files in IndexedDB ---------- */
const DB = (() => { let p; const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open('rs-auto', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return { put: (k, v) => tx('readwrite', s => s.put(v, k)), get: k => tx('readonly', s => s.get(k)), del: k => tx('readwrite', s => s.delete(k)) }; })();
const DEF = { extras: [], aspect: '9:16', maxPause: .35, pad: .07, fillers: true, falseStarts: true, maxLen: 0, cap: true, capType: 'pop-captions', capStyle: 'bold', capSize: 1, capY: .72, capAccent: '', capUpper: true,
  zooms: 'auto', jump: true, hook: true, hookText: '', hookStyle: 'condensed', progress: false, enhance: true, clean: false, normalize: true, music: .18, duck: true, matchRef: false, frameX: 0 };
const KEY = 'rs.auto.v1';
const newProject = () => ({ id: uid(), name: 'Untitled edit', clips: [], ref: null, music: null, s: clone(DEF), manual: {}, versions: [], cur: -1, chat: [] });
let P = (() => { try { const p = JSON.parse(LS.get(KEY)); if (p && p.clips) { p.s = Object.assign(clone(DEF), p.s); return p; } } catch (e) {} return newProject(); })();
let saveT; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => LS.set(KEY, JSON.stringify(P)), 150); };
const MED = {}; // runtime media: {url, blob, el, ready, ab, clean}
const clipById = id => P.clips.find(c => c.id === id);

/* ---------- engine + canvas ---------- */
const cv = $('#cv'); let eng = null;
function applyAspect() { const [w, h] = R.ASPECTS[P.s.aspect] || R.ASPECTS['9:16']; R.setSize(w, h); cv.width = w; cv.height = h; eng = new R.Engine(cv); planDirty(); fit(); }
function fit() { const row = $('#stageRow').getBoundingClientRect(), [w, h] = [cv.width, cv.height], sc = Math.min((row.width - 32) / w, (row.height - 32) / h); const W2 = $('#stageWrap'); W2.style.width = Math.max(60, w * sc) + 'px'; W2.style.height = Math.max(60, h * sc) + 'px'; }
addEventListener('resize', () => { fit(); draw(); });

/* ---------- media ---------- */
function loadMed(c, blob) {
  return new Promise(res => {
    const url = URL.createObjectURL(blob), m = MED[c.id] = { url, blob, ready: false };
    if (c.type === 'image') { const im = new Image(); im.onload = () => { m.el = im; m.ready = true; c.w = im.naturalWidth; c.h = im.naturalHeight; c.dur = c.dur || 3; res(m); }; im.onerror = () => res(m); im.src = url; return; }
    const v = document.createElement('video'); v.src = url; v.playsInline = true; v.preload = 'auto'; m.el = v;
    v.onloadeddata = () => { m.ready = true; c.dur = v.duration; c.w = v.videoWidth; c.h = v.videoHeight; res(m); }; v.onerror = () => res(m);
  });
}
async function audioOf(c) { const m = MED[c.id]; if (!m || c.type !== 'video') return null; if (m.ab !== undefined) return m.ab; try { m.ab = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await m.blob.arrayBuffer()); } catch (e) { m.ab = null; } return m.ab; }
async function addClips(files) {
  let n = 0; for (const f of files) { if (!/^(video|image)\//.test(f.type)) continue; const c = { id: 'c' + uid(), name: f.name, type: f.type.startsWith('image') ? 'image' : 'video', dur: 0, words: null, cx: .5 }; await DB.put(c.id, f); P.clips.push(c); await loadMed(c, f); n++; }
  if (!n) return toast('Those files are not videos or images'); save(); planDirty(); renderAll(); draw();
  if (!P.chat.length) say('ed', `Got ${n} clip${n > 1 ? 's' : ''}. Tell me what you want — or press “Make my reel”.`);
}
async function restore() {
  for (const c of P.clips) { const b = await DB.get(c.id).catch(() => null); if (b) await loadMed(c, b); }
  if (P.music) { const b = await DB.get(P.music.id).catch(() => null); if (b) MED[P.music.id] = { url: URL.createObjectURL(b), blob: b, ready: true }; }
}

/* ---------- transcription (Whisper in the browser) ---------- */
let asrMod = null;
async function transcribeAll() {
  for (const c of P.clips) {
    if (c.type !== 'video' || c.words || !MED[c.id]?.ready) continue;
    busy(`Listening to ${c.name}…`, 0); asrMod = asrMod || await import('./asr.js');
    let data; try { const buf = await new OfflineAudioContext(1, 16000, 16000).decodeAudioData(await MED[c.id].blob.arrayBuffer()); data = buf.getChannelData(0); if (buf.numberOfChannels > 1) { const r2 = buf.getChannelData(1), mx = new Float32Array(data.length); for (let i = 0; i < data.length; i++) mx[i] = (data[i] + r2[i]) / 2; data = mx; } }
    catch (e) { c.words = []; continue; }
    c.words = await asrMod.transcribe(data, p => busy(p.stage === 'model' ? `Loading the speech model (first time only)… ${Math.round(p.p * 100)}%` : `Listening to ${c.name}… ${Math.round(p.p * 100)}%`, p.p));
    save();
  }
  busy(null);
}
/* ---------- subject framing (person segmentation, on device) ---------- */
let seg = null, segOk = null;
let segInitP = null;
function initSeg() { return segInitP || (segInitP = initSeg0()); }
async function initSeg0() { if (segOk !== null) return segOk; try { seg = new SelfieSegmentation({ locateFile: f => 'vendor/seg/' + ({ 'selfie_segmentation.binarypb': 'graph.png', 'selfie_segmentation.tflite': 'model.png', 'selfie_segmentation_solution_simd_wasm_bin.data': 'simd-data.txt' }[f] || f) }); seg.setOptions({ modelSelection: 0 }); await seg.initialize(); segOk = true; } catch (e) { console.warn(e); segOk = false; } return segOk; }
async function findSubjects() {
  const [W, H] = R.ASPECTS[P.s.aspect]; const target = W / H;
  for (const c of P.clips) {
    if (c.cxDone || c.type !== 'video' || !MED[c.id]?.ready) continue; if (c.w / c.h <= target * 1.08) { c.cx = .5; c.cxDone = true; continue; }
    busy(`Finding you in ${c.name}…`); if (!await initSeg()) break;
    const v = document.createElement('video'); v.muted = true; v.src = MED[c.id].url; await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 5000); });
    const sc = new OffscreenCanvas(96, Math.max(8, Math.round(96 * c.h / c.w))), x = sc.getContext('2d', { willReadFrequently: true }), xs = [];
    for (const f of [.12, .3, .5, .7, .88]) {
      v.currentTime = f * v.duration; await new Promise(r => { const t = setTimeout(r, 2000); v.onseeked = () => { clearTimeout(t); r(); }; });
      await new Promise(r => { seg.onResults(res => { x.clearRect(0, 0, sc.width, sc.height); x.drawImage(res.segmentationMask, 0, 0, sc.width, sc.height); const d = x.getImageData(0, 0, sc.width, sc.height).data; let aSum = 0; for (let i = 3; i < d.length; i += 4) aSum += d[i]; const useA = aSum / (d.length / 4) < 250; let sw = 0, sx = 0; for (let i = 0, p = 0; i < d.length; i += 4, p++) { const wv = useA ? d[i + 3] : d[i]; if (wv > 100) { sw += wv; sx += wv * (p % sc.width); } } if (sw > 0) xs.push(sx / sw / sc.width); r(); }); seg.send({ image: v }).catch(r); setTimeout(r, 3000); });
    }
    xs.sort((a, b) => a - b); c.cx = xs.length ? xs[Math.floor(xs.length / 2)] : .5; c.cxDone = true; v.removeAttribute('src'); save();
  }
  busy(null);
}

/* ---------- the edit plan ---------- */
const FILL = /^(um+|uh+|uhm+|umm+|erm+|er|ah+|hmm+|mm+|mhm)[,.!?…]*$/i;
const norm = w => String(w).toLowerCase().replace(/[^a-z0-9À-ɏ']/g, '');
function falseStarts(ws) {
  // A false start = a phrase begun at a sentence start or after a pause, abandoned, then said again after a pause.
  const cut = new Set(), N = ws.map(w => norm(w.w)), n = ws.length;
  const boundaryBefore = i => i === 0 || /[.!?…,;:—-]$/.test(ws[i - 1].w) || ws[i].s - ws[i - 1].e >= .25;
  for (let i = 0; i < n; i++) {
    if (cut.has(i) || !N[i] || !boundaryBefore(i)) continue;
    for (let j = i + 1; j < Math.min(n, i + 10); j++) {
      if (ws[j].s - ws[i].s > 10) break;
      let k = 0; while (j + k < n && i + k < j && N[i + k] && N[i + k] === N[j + k]) k++;
      const pauseBeforeRetake = ws[j].s - ws[j - 1].e >= .2 || /[,…—-]$/.test(ws[j - 1].w);
      if ((k >= 2 && pauseBeforeRetake) || (k >= 3 && j - i <= 6)) { for (let x = i; x < j; x++) cut.add(x); break; }
    }
  }
  for (let i = 0; i + 1 < n; i++) if (N[i] && N[i] === N[i + 1] && N[i].length <= 4 && ws[i + 1].s - ws[i].e < .6) cut.add(i); // stutters: "I I", "the the"
  return cut;
}
const CAP_TYPES = ['pop-captions', 'caption-studio', 'subtle-captions'];
function capStyles() { const out = []; for (const t of CAP_TYPES) { const d = R.FX[t]; if (!d) continue; const st = d.params.style; st.options.forEach((o, i) => out.push({ type: t, style: o, name: st.labels ? st.labels[i] : (t === 'caption-studio' && R.CAPTION_STUDIO?.[o]?.name) || String(o).replace(/(^|-)(\w)/g, (m, a, b) => (a ? ' ' : '') + b.toUpperCase()) })); } return out; }
/* what a word should read as: your correction, or what was heard. Cuts keep using the original words, so fixing text never changes the edit */
const said = w => w.cap ?? w.w;
let PL = null, planV = 0;
function planDirty() { PL = null; planV++; if (eng) { eng.cache = {}; eng.stores = {}; eng.freezes = {}; } }
function plan() {
  if (PL) return PL; const s = P.s, segs = [], why = {}; let T = 0;
  for (const c of P.clips) {
    if (!MED[c.id]?.ready || c.off || c.asShot) continue; const ws = c.words || [], man = P.manual[c.id] || {}, rs = why[c.id] = ws.map(() => '');
    if (s.fillers) ws.forEach((w, i) => { if (FILL.test(String(w.w).trim())) rs[i] = 'filler'; });
    if (s.falseStarts) for (const i of falseStarts(ws)) if (!rs[i]) rs[i] = 'repeat';
    for (const [i, v] of Object.entries(man)) if (rs[+i] !== undefined) rs[+i] = v ? 'manual' : '';
    if (c.type === 'image' || !ws.length) { const len = c.type === 'image' ? (c.dur || 3) : Math.min(c.dur || 0, 8); if (len > 0) segs.push({ c, in: 0, out: len, idx: [] }); continue; }
    let cur = null, last = -2;
    ws.forEach((w, i) => {
      if (rs[i]) return; let a = Math.max(0, w.s - s.pad); const b = Math.min(c.dur || w.e + 1, w.e + s.pad);
      if (cur && last === i - 1 && w.s - ws[i - 1].e <= s.maxPause) { cur.out = Math.max(cur.out, b); cur.idx.push(i); }
      else { if (cur) { let j = i - 1; while (j > last && rs[j]) j--; if (j < i - 1) { cur.out = Math.min(cur.out, ws[j + 1].s); a = Math.max(a, ws[i - 1].e); } else { const mid = (ws[last].e + w.s) / 2; cur.out = Math.min(cur.out, Math.max(ws[last].e + .02, mid)); a = Math.max(a, Math.min(w.s - .02, mid)); } }
        cur = { c, in: a, out: b, idx: [i] }; segs.push(cur); }
      last = i;
    });
  }
  segs.forEach(g => { g.start = T; T += Math.max(.04, g.out - g.in); });
  let words = []; for (const g of segs) for (const i of g.idx) { const w = g.c.words[i], s0 = +(g.start + Math.max(0, w.s - g.in)).toFixed(3), e0 = +(g.start + Math.min(g.out - g.in, w.e - g.in)).toFixed(3), t = said(w).split(/\s+/).filter(Boolean), l = words[words.length - 1];
    if (!t.length) { if (!w.hid && l && l.clip === g.c.id && l.s >= g.start - .01) l.e = e0; continue; }   // joined to the word before by a correction, or hidden
    const tot = t.reduce((a, x) => a + x.length + 2, 0); let at = s0; t.forEach((x, k) => { const e = k === t.length - 1 ? e0 : +(at + (e0 - s0) * (x.length + 2) / tot).toFixed(3); words.push({ w: x, s: at, e, clip: g.c.id, i }); at = e; }); }
  let D = T, lengthCut = {};
  let maxLen = s.maxLen || 0; if (s.matchRef && P.ref && !maxLen) maxLen = Math.max(6, P.ref.dur);
  if (maxLen && D > maxLen + .3) { // keep whole sentences from the start
    let endAt = 0; for (const w of words) { if (w.e > maxLen) break; if (/[.!?]["”']?$/.test(w.w)) endAt = w.e; } if (!endAt) endAt = maxLen;
    for (const w of words) if (w.s >= endAt - .01) { (lengthCut[w.clip] = lengthCut[w.clip] || new Set()).add(w.i); }
    const keep = []; for (const g of segs) { if (g.start >= endAt) continue; if (g.start + (g.out - g.in) > endAt) { g.out = g.in + (endAt - g.start) + .12; g.idx = g.idx.filter(i => !lengthCut[g.c.id]?.has(i)); } keep.push(g); }
    segs.length = 0; segs.push(...keep); words = words.filter(w => !lengthCut[w.clip]?.has(w.i)); D = segs.length ? segs[segs.length - 1].start + segs[segs.length - 1].out - segs[segs.length - 1].in : 0;
    for (const [cid, set2] of Object.entries(lengthCut)) for (const i of set2) if (why[cid] && !why[cid][i]) why[cid][i] = 'length';
  }
  // framing toggles (jump cuts + reference pacing) and punch-ins
  const frameAt = []; if (s.jump) segs.forEach((g, i) => { if (i) frameAt.push(g.start); });
  const cad = s.matchRef && P.ref?.asl ? clamp(P.ref.asl, .5, 6) : 0;
  if (cad) { let t = cad; while (t < D - .4) { const w = words.find(x => x.s >= t - .05); const at = w && w.s - t < cad * .6 ? w.s : t; if (!frameAt.some(f => Math.abs(f - at) < cad * .45)) frameAt.push(at); t = at + cad; } }
  frameAt.sort((a, b) => a - b);
  const zooms = []; if (s.zooms !== 'off') { const gap = cad ? Math.max(2, cad * 2.2) : s.zooms === 'more' ? 2.2 : s.zooms === 'less' ? 6.5 : 3.6; let lastZ = -99;
    words.forEach((w, i) => { const pv = words[i - 1], clean = String(w.w).replace(/[^\p{L}\p{N}]/gu, ''); const emph = /[!?]$/.test(w.w) || (pv && w.s - pv.e > .22) || clean.length >= 8 || /^\d/.test(clean); if (emph && w.s - lastZ >= gap && w.s > 1.4 && w.s < D - 1.2) { zooms.push(w.s); lastZ = w.s; } }); }
  let hook = ''; if (s.hook) { hook = s.hookText.trim(); if (!hook) { const first = []; for (const w of words) { first.push(w.w); if (/[.!?]$/.test(w.w) || first.length >= 7) break; } hook = first.join(' ').replace(/[.,!?;:]+$/, ''); } hook = hook.toUpperCase(); }
  const fx = []; const accent = s.capAccent || '';
  if (s.cap && words.length && R.FX[s.capType]) { const p = { style: s.capStyle, size: s.capSize }; if (s.capType === 'pop-captions') { p.y = s.capY; p.upper = s.capUpper; if (accent) p.hi = accent; } else { if ('y' in R.FX[s.capType].params) p.y = s.capY; p.case = s.capUpper ? 'upper' : 'auto'; if (accent) p.accent = accent; } if (s.capOwn && s.capSet) Object.assign(p, s.capSet); fx.push({ id: 'cap', type: s.capType, start: 0, end: D, lane: 0, params: p }); }
  if (hook) { const pr = (K.PRESETS.find(x => x.id === s.hookStyle) || K.PRESETS[0]).s; fx.push({ id: 'hook', type: 'kit-text', start: 0, end: Math.min(2.8, D), lane: 2, params: Object.assign({}, pr, { text: hook, x: .5, y: s.capY < .5 ? .78 : .2, w: .86, size: Math.min(pr.size || 96, 140), anim: 'pop', out: 'fade' }) }); }
  zooms.forEach((z, i) => fx.push({ id: 'z' + i, type: 'punch-in', start: Math.max(0, z - .05), end: Math.min(D, z + 1.3), lane: 3, params: { amount: 1.15 } }));
  if (s.progress) fx.push({ id: 'pb', type: 'progress-bar', start: 0, end: D, lane: 4, params: {} });
  (s.extras || []).forEach((x, i) => { if (!R.FX[x.type]) return; const st = Math.max(0, Math.min(x.start, Math.max(0, D - .3))); fx.push({ id: 'x' + i, type: x.type, start: st, end: Math.max(st + .3, Math.min(x.end, D)), lane: 1, extra: true, params: Object.assign({}, x.params) }); });
  const total = P.clips.reduce((a, c) => a + (MED[c.id]?.ready ? (c.type === 'image' ? (c.dur || 3) : (c.dur || 0)) : 0), 0);
  const counts = { filler: 0, repeat: 0, manual: 0, length: 0 }; for (const arr of Object.values(why)) for (const r of arr) if (counts[r] !== undefined) counts[r]++;
  let pauses = 0; for (let i = 1; i < segs.length; i++) if (segs[i].c === segs[i - 1].c) pauses++;
  PL = { segs, words, D, fx, why, zooms, frameAt, hook, total, counts, pauses }; const dsc = P.director?.on && P.director.mode === 'scenes'; if (P.studio?.on && !dsc && typeof studioDecorate === 'function') studioDecorate(PL); if (P.director?.on && typeof directorDecorate === 'function') directorDecorate(PL); aiDecorate(PL); return PL;
}
function segAt(t) { const p = plan(); let lo = 0, hi = p.segs.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (p.segs[mid].start <= t) lo = mid; else hi = mid - 1; } return p.segs[lo]; }
function placeFor(g, t) {
  const p = plan(), [W, H] = R.ASPECTS[P.s.aspect], c = g.c, fw = c.w || W, fh = c.h || H, n = p.frameAt.filter(f => f <= t + 1e-4).length, z = n % 2 ? 1.1 : 1;
  const cover = Math.max(W / fw, H / fh) * z, dw = fw * cover, x0 = (W - dw) / 2, want = W / 2 - (x0 + (c.cx ?? .5) * dw); let x = want + P.s.frameX * W; x = clamp(x, W - dw - x0, -x0);
  return { fit: 'fill', zoom: z, x: x / W, y: 0, bg: '#000' };
}
function render(t, e = eng, frameEl) {
  const p = plan(); if (!p.segs.length) return; const g = segAt(t), el = frameEl || MED[g.c.id]?.el; if (!el) return;
  e.project = Object.assign(R.Engine.blank(), { duration: p.D, fps: 30, accent: P.studio?.on ? P.studio.brand.acc : '#FEBB22', words: p.words, fx: p.fx });
  const mk = typeof studioMask === 'function' ? studioMask(e, el, t) : null;
  e.render(clamp(t, 0, Math.max(0, p.D - .001)), el, mk, null, placeFor(g, t));
}

/* ---------- preview player ---------- */
let T = 0, playing = false, curG = null, imgT0 = 0, musicEl = null, asyncBusy = false;
function draw() {
  const p = PL || (P.clips.length ? plan() : null), has = p && p.segs.length; $('#empty').style.display = has ? 'none' : ''; if (!has) { $('#tc').textContent = '00:00.0 / 00:00.0'; return; }
  render(T); $('#tc').textContent = `${fmt(T)} / ${fmt(p.D)}`; const sc = $('#scrub'); sc.max = p.D.toFixed(2); if (document.activeElement !== sc) sc.value = T; markWord(); markBeat();
  if (eng.pendingAsync && !asyncBusy && R.subtlePrepare) { asyncBusy = true; R.subtlePrepare(eng, T).finally(() => { asyncBusy = false; if (!playing) render(T); }); }
}
function seek(t) { const p = plan(); T = clamp(t, 0, Math.max(0, p.D - .01)); const g = segAt(T); if (!g) return; if (g.c.type === 'video') { const v = MED[g.c.id].el; v.pause(); v.currentTime = g.in + (T - g.start); v.onseeked = () => { v.onseeked = null; draw(); }; } else draw(); }
function stopAll() { for (const m of Object.values(MED)) if (m.el && m.el.pause) m.el.pause(); }
function play() {
  const p = plan(); if (!p.segs.length) return; if (T >= p.D - .05) T = 0; playing = true; $('#playB').innerHTML = ic('pause'); startSeg();
  if (P.music && MED[P.music.id]) { musicEl = musicEl || new Audio(); if (musicEl.src !== MED[P.music.id].url) musicEl.src = MED[P.music.id].url; musicEl.loop = true; musicEl.volume = clamp(P.s.music * 1.6); try { musicEl.currentTime = T % (musicEl.duration || 1e9); } catch (e) {} musicEl.play().catch(() => {}); }
  if (typeof dirVoPlay === 'function') dirVoPlay(T); sfxStart(T);
  const loop = () => { if (!playing) return; const g = curG;
    if (g.c.type === 'video') { const v = MED[g.c.id].el; T = g.start + (v.currentTime - g.in); if (v.currentTime >= g.out - .03 || v.ended) next(); }
    else { T = g.start + (performance.now() - imgT0) / 1000; if (T >= g.start + (g.out - g.in)) next(); }
    if (playing) { render(T); sfxTick(T); $('#tc').textContent = `${fmt(T)} / ${fmt(plan().D)}`; $('#scrub').value = T; markWord(); markBeat(); requestAnimationFrame(loop); } };
  const next = () => { const p2 = plan(), i = p2.segs.indexOf(curG); if (i < 0 || i >= p2.segs.length - 1) { pause(); T = 0; seek(0); return; } T = p2.segs[i + 1].start + .001; startSeg(); };
  requestAnimationFrame(loop);
}
function startSeg() { const g = curG = segAt(T); stopAll(); if (g.c.type === 'video') { const v = MED[g.c.id].el; v.muted = false; v.volume = 1; v.currentTime = g.in + (T - g.start); v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); } else imgT0 = performance.now() - (T - g.start) * 1000; }
function pause() { playing = false; stopAll(); sfxStop(); if (musicEl) musicEl.pause(); if (typeof dirVoPause === 'function') dirVoPause(); $('#playB').innerHTML = ic('play'); }
$('#playB').onclick = () => playing ? pause() : play();
$('#scrub').oninput = e => { pause(); seek(+e.target.value); };
addEventListener('keydown', e => { if (e.target.matches('input,textarea,select')) return; if (e.key === ' ') { e.preventDefault(); playing ? pause() : play(); } });

/* ---------- versions + chat ---------- */
function say(who, text, v, acts) { P.chat.push({ who, text, v, acts: !!acts, at: Date.now() }); if (P.chat.length > 200) P.chat.splice(0, P.chat.length - 200); save(); renderChat(true); }
function snap() { return { s: clone(P.s), manual: clone(P.manual), studio: P.studio ? clone(P.studio) : null, ai: clone(P.ai || null), dir: P.director ? { on: !!P.director.on, mode: P.director.mode, picks: clone(P.director.picks || {}) } : null, off: P.clips.map(c => [c.id, !!c.off]) }; }
function makeVersion(note) { const n = (P.versions[P.versions.length - 1]?.n || 0) + 1; P.versions.push(Object.assign({ n, note, at: Date.now(), file: null, dur: 0 }, snap())); P.cur = P.versions.length - 1; save(); renderVersions(); return n; }
function useVersion(i) { const v = P.versions[i]; if (!v) return; pause(); P.cur = i; P.s = Object.assign(clone(DEF), clone(v.s)); P.manual = clone(v.manual); P.ai = v.ai ? clone(v.ai) : null;
  if (v.studio !== undefined) P.studio = Object.assign(STDEF(), v.studio ? clone(v.studio) : {}); if (v.dir) P.director = Object.assign(DRDEF(), P.director || {}, clone(v.dir));
  if (v.off) { const m = new Map(v.off); P.clips.forEach(c => { if (m.has(c.id)) c.off = m.get(c.id); }); }
  const asp = cv.width + 'x' + cv.height; planDirty(); const [w, h] = R.ASPECTS[P.s.aspect]; if (asp !== w + 'x' + h) applyAspect(); save(); renderAll(); seek(0); }
function touchVersion() { const v = P.versions[P.cur]; if (v) { Object.assign(v, snap()); v.file = null; v.edited = true; } save(); renderVersions(); }
function summary() { const p = plan(), c = p.counts, bits = []; if (p.pauses) bits.push(`${p.pauses} jump cut${p.pauses > 1 ? 's' : ''} where pauses were`); if (c.filler) bits.push(`${c.filler} filler${c.filler > 1 ? 's' : ''}`); if (c.repeat) bits.push(`${c.repeat} false-start word${c.repeat > 1 ? 's' : ''}`); if (c.manual) bits.push(`${c.manual} word${c.manual > 1 ? 's' : ''} cut by hand`); if (c.length) bits.push(`${c.length} words over length`);
  return `${fmt(p.D)} long (from ${fmt(p.total)} of footage)${bits.length ? ' — cut ' + bits.join(', ') : ''}.`; }
const COLORS = { yellow: '#FFD60A', white: '#FFFFFF', pink: '#FF3D7F', green: '#5BE36B', blue: '#5BD6F5', purple: '#A78BFA', orange: '#FF8A1F', red: '#FF3B30' };
function findPhrase(phrase) { const q = phrase.toLowerCase().split(/\s+/).map(norm).filter(Boolean); if (!q.length) return null; for (const c of P.clips) { const ws = c.words || [], N = ws.map(w => norm(said(w))); for (let i = 0; i + q.length <= N.length; i++) { let ok = true; for (let k = 0; k < q.length; k++) if (N[i + k] !== q[k]) { ok = false; break; } if (ok) return { c, i, j: i + q.length - 1 }; } } return null; }
/* stickers and presets asked for in plain words: "Q&A sticker in the first 3 seconds", "remove the poll", "add Swiss Headline" */
function askExtras(raw) {
  if (!window.RSAsk) return null; const s = P.s, D = plan().D, rq = RSAsk.parse(raw, { D }); if (!rq.any) return null;
  const did = []; s.extras = (s.extras || []).slice();
  if (rq.remove) { const n0 = s.extras.length; s.extras = rq.remove.all ? s.extras.filter(x => !x.type.startsWith('st-')) : s.extras.filter(x => !rq.remove.keys.includes(x.type.slice(3))); did.push(n0 !== s.extras.length ? `removed ${rq.remove.all ? 'the stickers' : rq.remove.keys.map(k => 'the ' + RSAsk.label(k)).join(', ')}` : 'there were no stickers like that to remove'); }
  const yDef = s.cap && s.capY > .55 ? .5 : .66;
  /* a height that doesn't sit on another sticker showing at the same time */
  const freeY = (sp, want) => { const on = x => x.start < sp.end && x.end > sp.start, busy = s.extras.filter(x => x.type.startsWith('st-') && on(x)).map(x => x.params.y ?? .62).concat(s.extras.filter(x => !x.type.startsWith('st-') && on(x) && /Titles|Scenes/.test(R.FX[x.type]?.kind || '')).map(x => R.FX[x.type].anchor?.[1] ?? .3));
    if (s.hook && sp.start < 2.8) busy.push(s.capY < .5 ? .78 : .2); for (const y of [want, .3, .7, .46, .84, .16]) if (busy.every(b => Math.abs(b - y) > .17)) return y; return want; };
  for (const st of rq.stickers) {
    const sp = RSAsk.span(st.time, D, 3, .2), fields = Object.assign({}, st.fields);
    if (st.key === 'stat' && !fields.value) { /* only a number you actually say — never a made-up stat */
      const W = plan().words, i = W.findIndex(w => /^[$₹€£]?\d[\d,.]*[%kKmM]?[.,!?]?$/.test(w.w)); if (i < 0) { did.push('a stat card needs your number — say it in quotes, e.g. stat card "+40%" "more calls booked"'); continue; }
      fields.value = W[i].w.replace(/[.,!?]+$/, '') + (/^percent/i.test(W[i + 1]?.w || '') ? '%' : ''); fields.label = W.slice(i + 1, i + 5).map(w => w.w).filter(w => !/^percent/i.test(w)).join(' ').replace(/[.,!?;:]+$/, '');
      sp.start = Math.max(0, W[i].s - .1); sp.end = Math.min(D, sp.start + 3); }
    const params = Object.assign(fields, { y: st.pos.y ?? freeY(sp, yDef) }, st.pos.x != null ? { x: st.pos.x } : {});
    s.extras.push({ type: 'st-' + st.key, start: sp.start, end: sp.end, params }); did.push(`added ${/^[aeiou]/i.test(RSAsk.label(st.key)) ? 'an' : 'a'} ${RSAsk.label(st.key)} sticker ${RSAsk.fmt(sp.start)}–${RSAsk.fmt(sp.end)}${Object.keys(st.fields).length || st.key === 'stat' ? '' : ' (put its text in quotes to change it)'}`);
  }
  for (const pr of rq.presets) {
    const d = R.FX[pr.type]; let sp;
    if (d.whole || !d.dur) sp = { start: 0, end: D }; else if (!pr.time && d.script && plan().words.length) sp = R.vxAutoSpan(pr.type, plan().words, .2, D) || RSAsk.span(null, D, d.dur); else sp = RSAsk.span(pr.time, D, d.dur || 3, .2);
    if (d.whole) { s.extras = s.extras.filter(x => !R.FX[x.type]?.whole); if (s.cap) { s.cap = false; did.push('swapped your captions for ' + d.name); } else did.push(`added ${d.name} captions`); }
    else { did.push(`added ${d.name} ${RSAsk.fmt(sp.start)}–${RSAsk.fmt(sp.end)}`); if (s.hook && (d.kind === 'Titles' || d.kind === 'Scenes') && sp.start < 2.8) { s.hook = false; did.push(`it replaces the hook title, so they don't overlap`); } }
    s.extras.push({ type: pr.type, start: sp.start, end: sp.end, params: {} });
    if (/Titles|Scenes/.test(d.kind)) { const ay = d.anchor?.[1] ?? .3; for (const x of s.extras) if (x.type.startsWith('st-') && x.start < sp.end && x.end > sp.start && Math.abs((x.params.y ?? .62) - ay) < .17) { const keep = x.params.y; x.params.y = -9; x.params.y = freeY({ start: x.start, end: x.end }, keep === ay ? .66 : keep); if (Math.abs(x.params.y - ay) < .17) x.params.y = ay < .5 ? .7 : .3; } }
  }
  if (!did.length) return null; return { hit: true, did };
}
function interpret(text) {
  const raw = text.trim(), t = raw.toLowerCase(), s = P.s, did = []; let hit = false;
  { const ax = askExtras(raw); if (ax) return ax; }
  const on = (re) => re.test(t);
  if (on(/^(undo|go back|previous( version)?|revert)\b/)) { if (P.cur > 0) { useVersion(P.cur - 1); return { reply: `Back to v${P.versions[P.cur].n}.`, noVersion: true }; } return { reply: 'There is no earlier version yet.', noVersion: true }; }
  let m;
  if ((m = raw.match(/(?:remove|cut|delete|drop)\s+["“'](.+?)["”']/i))) { const f = findPhrase(m[1]); if (f) { const man = P.manual[f.c.id] = P.manual[f.c.id] || {}; for (let i = f.i; i <= f.j; i++) man[i] = true; did.push(`cut “${m[1]}”`); } else did.push(`couldn't find “${m[1]}” in the transcript`); hit = true; }
  if ((m = raw.match(/start (?:at|from|with)\s+["“'](.+?)["”']/i))) { const f = findPhrase(m[1]); if (f) { for (const c of P.clips) { if (c === f.c) break; P.manual[c.id] = Object.fromEntries((c.words || []).map((w, i) => [i, true])); } const man = P.manual[f.c.id] = P.manual[f.c.id] || {}; for (let i = 0; i < f.i; i++) man[i] = true; did.push(`starts at “${m[1]}”`); } else did.push(`couldn't find “${m[1]}”`); hit = true; }
  if ((m = raw.match(/end (?:at|on|with|after)\s+["“'](.+?)["”']/i))) { const f = findPhrase(m[1]); if (f) { let after = false; for (const c of P.clips) { if (after) { P.manual[c.id] = Object.fromEntries((c.words || []).map((w, i) => [i, true])); continue; } if (c === f.c) { const man = P.manual[c.id] = P.manual[c.id] || {}; (c.words || []).forEach((w, i) => { if (i > f.j) man[i] = true; }); after = true; } } did.push(`ends on “${m[1]}”`); } else did.push(`couldn't find “${m[1]}”`); hit = true; }
  if ((m = raw.match(/(?:hook|title)\s*(?:to|=|:|says?)?\s*["“'](.+?)["”']/i)) || (m = raw.match(/(?:hook|title)\s*:\s*(.+)$/i))) { s.hook = true; s.hookText = m[1].trim(); did.push(`hook set to “${s.hookText}”`); hit = true; }
  else if (on(/\b(no|remove|without|drop|hide)\b.*\b(hook|title)\b/)) { s.hook = false; did.push('removed the hook title'); hit = true; }
  else if (on(/\b(add|show)\b.*\b(hook|title)\b/)) { s.hook = true; did.push('added a hook title'); hit = true; }
  if (on(/false start|repeat|restart|stutter|retake|second take|repeated start/)) { s.falseStarts = !on(/\bkeep\b/); did.push(s.falseStarts ? 'cut false starts (kept the last take)' : 'kept the repeated takes'); hit = true; }
  if (on(/\b(fillers?|ums?|uhs?|ahs?)\b/)) { s.fillers = !on(/\bkeep\b/); did.push(s.fillers ? 'removed ums and uhs' : 'kept fillers'); hit = true; }
  if (on(/tight|snapp|faster pac|quicker|less pause|fewer pause|cut (the )?(silence|pause)|jump ?cut/)) { s.maxPause = +Math.max(.12, s.maxPause * .6).toFixed(2); did.push(`tightened pauses to ${s.maxPause.toFixed(2)}s`); hit = true; }
  else if (on(/slower|breathe|more pause|natural|keep (the )?pauses|less tight/)) { s.maxPause = +Math.min(1.4, s.maxPause * 1.6 + .1).toFixed(2); did.push(`kept pauses up to ${s.maxPause.toFixed(2)}s`); hit = true; }
  if ((m = t.match(/(\d{1,3})\s*(?:s\b|sec|secs|second)/)) && on(/under|max|shorter|cut to|make it|keep it|long|limit|reel|video|clip|short/)) { s.maxLen = clamp(+m[1], 5, 600); did.push(`kept it under ${s.maxLen}s, ending on a full sentence`); hit = true; }
  else if (on(/\bshorter\b/)) { const D = plan().D; s.maxLen = Math.max(6, Math.round(D * .75)); did.push(`trimmed to about ${s.maxLen}s`); hit = true; }
  else if (on(/full length|no (time )?limit|longer|keep everything/)) { s.maxLen = 0; did.push('removed the length limit'); hit = true; }
  if (on(/\b(no|remove|hide|without|turn off)\b.*\bcaptions?\b|\bcaptions? off\b/)) { s.cap = false; did.push('turned captions off'); hit = true; }
  else if (on(/\bcaptions?\b|\bsubtitles?\b|\btext\b/)) {
    if (on(/bigger|larger|huge|increase/)) { s.capSize = +Math.min(1.9, s.capSize * 1.2).toFixed(2); did.push('made captions bigger'); hit = true; }
    if (on(/smaller|tiny|decrease/)) { s.capSize = +Math.max(.5, s.capSize / 1.2).toFixed(2); did.push('made captions smaller'); hit = true; }
    if (on(/\b(top|higher|up)\b/)) { s.capY = .22; did.push('moved captions up'); hit = true; } else if (on(/\b(bottom|lower|down)\b/)) { s.capY = .8; did.push('moved captions down'); hit = true; } else if (on(/\b(middle|center|centre)\b/)) { s.capY = .5; did.push('centred the captions'); hit = true; }
    if (on(/\b(add|show|turn on|on)\b/) && !s.cap) { s.cap = true; did.push('turned captions on'); hit = true; }
  }
  if (on(/caption|subtitle|style|font/)) for (const cs of capStyles()) { const nm = cs.name.toLowerCase(); if (nm.length >= 4 && new RegExp(`\\b${nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(t)) { s.cap = true; s.capType = cs.type; s.capStyle = cs.style; did.push(`caption style: ${cs.name}`); hit = true; break; } }
  if (on(/upper ?case|all caps|capitals/)) { s.capUpper = true; did.push('uppercase captions'); hit = true; } else if (on(/lower ?case|normal case|sentence case/)) { s.capUpper = false; did.push('normal-case captions'); hit = true; }
  for (const [nm, hex] of Object.entries(COLORS)) if (new RegExp(`\\b${nm}\\b`).test(t) && on(/accent|highlight|colou?r|captions?/)) { s.capAccent = hex; did.push(`${nm} highlight`); hit = true; break; }
  if (on(/\b(no|stop|remove|without)\b.*\b(zoom|punch)/)) { s.zooms = 'off'; did.push('no punch-in zooms'); hit = true; }
  else if (on(/\bmore\b.*\b(zoom|punch)|\b(zoom|punch)\w*\b.*\bmore\b/)) { s.zooms = 'more'; did.push('more punch-in zooms'); hit = true; }
  else if (on(/\b(less|fewer)\b.*\b(zoom|punch)/)) { s.zooms = 'less'; did.push('fewer zooms'); hit = true; }
  else if (on(/\b(zoom|punch)/)) { s.zooms = 'auto'; did.push('punch-in zooms on key words'); hit = true; }
  if (on(/progress bar/)) { s.progress = !on(/\b(no|remove|hide|without)\b/); did.push(s.progress ? 'added a progress bar' : 'removed the progress bar'); hit = true; }
  if (on(/\bmusic\b/)) {
    if (on(/\b(no|remove|without|mute)\b/)) { s.music = 0; did.push('music off'); }
    else if (on(/louder|up|more/)) { s.music = +Math.min(.8, (s.music || .12) * 1.5).toFixed(2); did.push('music louder'); }
    else if (on(/quieter|softer|down|lower|less/)) { s.music = +Math.max(.03, s.music / 1.5).toFixed(2); did.push('music quieter'); }
    else if (!P.music) did.push('add a music file on the left and I\'ll mix it under your voice'); else { s.music = s.music || .18; did.push('music on, ducked under your voice'); }
    hit = true;
  }
  if (on(/clean|noise|denoise|background (noise|hum)|studio sound/)) { s.clean = !on(/\b(no|off|without)\b/); did.push(s.clean ? 'cleaning background noise from your voice' : 'voice cleaning off'); hit = true; }
  if (on(/\bsquare\b|1:1/)) { s.aspect = '1:1'; did.push('square 1:1'); hit = true; } else if (on(/4:5|portrait post|feed post/)) { s.aspect = '4:5'; did.push('4:5 feed format'); hit = true; } else if (on(/16:9|landscape|youtube|horizontal/)) { s.aspect = '16:9'; did.push('16:9 landscape'); hit = true; } else if (on(/9:16|vertical|tiktok|story format/)) { s.aspect = '9:16'; did.push('9:16 vertical'); hit = true; }
  if (on(/\b(match|copy|like)\b.*\b(reference|ref|that reel|this reel|the reel i)/) || on(/reference/)) { if (P.ref) { s.matchRef = !on(/\b(stop|don't|no)\b/); did.push(s.matchRef ? `matched the reference pacing (a change every ${P.ref.asl.toFixed(1)}s${s.maxLen ? '' : `, about ${Math.round(P.ref.dur)}s long`})` : 'stopped matching the reference'); } else did.push('add a reference reel on the left and I\'ll match its pacing'); hit = true; }
  if (on(/move (me|frame|subject|crop)\s*(left)|frame left/)) { s.frameX = +clamp(s.frameX + .08, -.4, .4).toFixed(2); did.push('framing moved'); hit = true; } else if (on(/move (me|frame|subject|crop)\s*(right)|frame right/)) { s.frameX = +clamp(s.frameX - .08, -.4, .4).toFixed(2); did.push('framing moved'); hit = true; }
  if (!hit && /^(ok |okay |please |pls |just |can you )*(make|edit|create|cut|render|build|go|start)( (me|my|a|an|the|this|it|first|new|full|good|nice|great|version|reel|video|edit|clip|short|now|for|instagram|please|pls|bro|yaar))*[.! ]*$/.test(t)) { hit = true; did.push(P.versions.length ? 'made a fresh cut' : 'made a first cut'); }
  return { hit, did };
}
async function ensureAnalysed() { if (P.clips.some(c => c.type === 'video' && !c.words && MED[c.id]?.ready)) await transcribeAll(); if (P.clips.some(c => c.type === 'video' && !c.cxDone && MED[c.id]?.ready)) await findSubjects(); planDirty(); }
let working = false;
async function handle(text) {
  text = String(text || ''); if (!text.trim() || working) return;
  const CE = window.ClaudeEdit;
  if (CE && CE.looksLikePlan(text)) return pastedPlan(text);
  if (/\b(premiere|resolve|final cut|fcpxml|\bedl\b|nle)\b/i.test(text) && typeof dirNLE === 'function') { say('you', text.trim()); dirNLE(/final cut|fcpxml/i.test(text) ? 'fcpxml' : 'edl'); return say('ed', 'Timeline saved for your editing app. It points at your original clips — keep them in a “sources” folder next to it (the project download packs both).'); }
  if (/^\s*(undo|go back|previous( version)?|revert)\s*[.!]?\s*$/i.test(text)) { say('you', text.trim()); if (P.cur > 0) { useVersion(P.cur - 1); return say('ed', `Back to v${P.versions[P.cur].n}.`); } return say('ed', 'There is no earlier version yet.'); }
  if (CL.on) return claudeTurn(text);   // a connected AI hears every message, never a keyword matcher
  say('you', text.trim());
  if (!P.clips.length) return say('ed', 'Add your clips first — press “Add clips” or drop them on the left. Talking clips work best.');
  working = true; try {
    await ensureAnalysed();
    const asp = P.s.aspect, r = await offline(text); if (r.noVersion) { say('ed', r.reply); return; }
    if (P.s.aspect !== asp) applyAspect();
    const hint = CL.on ? '' : `\n\nNo AI is connected, so I only catch simple requests. Connect one at the top of this chat and you can talk normally.`;
    if (!r.did.length) { say('ed', `I didn't get ${r.left.length ? `“${r.left.join('”, “')}”` : 'that'}.${hint || ' Try saying it another way.'}`); return; }
    planDirty(); const n = makeVersion(r.did.join(', ').slice(0, 90)); renderAll(); seek(0);
    say('ed', `${r.did.map(x => x[0].toUpperCase() + x.slice(1)).join('. ')}. ${summary()}${r.left.length ? `\nI didn't get: “${r.left.join('”, “')}”.${hint}` : ''}`, n, true);
  } catch (e) { console.error(e); say('ed', 'Something went wrong: ' + (e.message || e)); } finally { working = false; busy(null); }
}
/* one turn with Claude: it reads the transcript (and what's built so far) and sends back a full plan, which the app builds */
async function claudeTurn(text) {
  say('you', text.trim());
  if (!P.clips.some(c => c.type === 'video' && !c.backdrop)) return say('ed', 'Add your video clips first — press “Add clips” or drop them on the left.');
  working = true; $('#askT').disabled = true;
  try {
    if (P.clips.some(c => c.type === 'video' && !c.words && MED[c.id]?.ready)) thinking('Transcribing your clips — the first time also downloads the speech model…');
    await ensureAnalysed(); busy(null);
    const who = aiName();
    thinking(P.versions.length ? `${who} is changing the edit…` : `${who} is reading the transcript and planning the edit…`);
    const CE = window.ClaudeEdit, seen = part => { const n = (part.match(/"(?:fx|at)"\s*:/g) || []).length; if (n > 1) thinking(`${who} is editing… ${n} changes so far`); };
    const ed = await CE.ask(text, seen), keys = Object.keys(ed).filter(k => k !== 'reply');
    if (!keys.length) { thinking(null); return say('ed', ed.reply || 'Tell me what to change.'); }
    thinking('Building it…'); const before = snap(), res = await applyEdit(ed); let left = res.problems;
    if (left.length) { thinking(`Fixing ${left.length === 1 ? 'one thing' : left.length + ' things'} that didn't fit…`); try { const r2 = await applyEdit(await CE.repair(text, left)); left = r2.problems.concat(r2.did.length < left.length ? left : []); res.did.push(...r2.did); } catch (e) { console.warn(e); } }
    left = plainProblems(left); thinking(null);
    if (!res.did.length) { restoreSnap(before); return say('ed', `I couldn't make that change${left.length ? ': ' + left.join('; ') : ''}. Tell me the moment or the words it should happen on.`); }
    const p = plan(), n = makeVersion(text.trim().slice(0, 70)); renderAll(); seek(res.from || 0); setLow('board');
    say('ed', `${ed.reply ? ed.reply + '\n' : ''}${[...new Set(res.did)].map(x => '• ' + x).join('\n')}\n${fmt(p.D)} long now.${left.length ? '\nCheck this part, it may not be right: ' + left.join('; ') + '.' : ''}`, n, true);
  } catch (e) {
    console.error(e); thinking(null); busy(null);
    const m = e && /^bridge_/.test(e.code || '') ? e.message : e && e.code === 'rate_limited' ? (e.message && CL.via === 'bridge' ? e.message : 'Claude is busy right now — try again in a minute.') : e && e.code === 'not_granted' ? 'Claude needs your OK to help here — allow it when asked, then send again.' : e && e.code === 'unavailable' ? `${aiName()} isn't connected yet. Pick your AI at the top of this panel.` : CL.via === 'ai' ? (e.message || 'The AI didn\'t answer. Try again.') : e && e.code === 'no_plan' ? `${aiName()}'s answer came through broken twice. Send it once more, or pick a stronger model under Change AI.` : `That didn't work: ${e && e.message || e}. Try again, or say it another way.`;
    if (e && (e.code === 'unavailable' || /^bridge_/.test(e.code || ''))) { CL.on = false; checkClaude(); }
    say('ed', m);
  } finally { working = false; $('#askT').disabled = false; }
}
/* a plan pasted from a Claude chat (copy-brief flow on copies without Claude) */
async function pastedPlan(text) {
  say('you', 'Pasted a plan from Claude'); if (!P.clips.length) return say('ed', 'Add the same clips first, then paste the plan again.');
  working = true; try { await ensureAnalysed(); const ed = window.ClaudeEdit.usePasted(text), res = await applyEdit(ed), p = plan(), n = makeVersion('Pasted edit'); renderAll(); seek(0); setLow('board');
    say('ed', `${ed.reply ? ed.reply + '\n' : ''}${res.did.map(x => '• ' + x).join('\n')}\n${fmt(p.D)} long now.${res.problems.length ? '\nNot done: ' + plainProblems(res.problems).join('; ') + '.' : ''}`, n, true); }
  catch (e) { console.error(e); say('ed', 'That plan didn\'t fit these clips: ' + (e.message || e)); } finally { working = false; busy(null); }
}
$('#ask').onsubmit = e => { e.preventDefault(); const t = $('#askT').value; if (!t.trim()) return; $('#askT').value = ''; growAsk(); handle(t); };
const growAsk = () => { const a = $('#askT'); a.style.height = '44px'; a.style.height = Math.min(140, a.scrollHeight + 2) + 'px'; };
$('#askT').oninput = growAsk;
$('#askT').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#ask').requestSubmit(); } };

/* ---------- reference reel: measure its cut rhythm (on device) ---------- */
async function analyzeRef(file) {
  busy('Reading the reference reel…', 0); const url = URL.createObjectURL(file), v = document.createElement('video'); v.muted = true; v.src = url;
  await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 6000); }); const D = Math.min(v.duration || 0, 120); if (!D) { busy(null); return toast('Could not read that video'); }
  const cw = 48, ch = Math.max(8, Math.round(48 * (v.videoHeight || 16) / (v.videoWidth || 9))), c = new OffscreenCanvas(cw, ch), x = c.getContext('2d', { willReadFrequently: true }); let prev = null; const diffs = [], step = .1;
  for (let t = 0; t < D; t += step) { v.currentTime = t; await new Promise(r => { const tm = setTimeout(r, 1500); v.onseeked = () => { clearTimeout(tm); r(); }; }); x.drawImage(v, 0, 0, cw, ch); const d = x.getImageData(0, 0, cw, ch).data, g = new Float32Array(cw * ch); for (let i = 0, p = 0; i < d.length; i += 4, p++) g[p] = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; if (prev) { let s2 = 0; for (let i = 0; i < g.length; i++) s2 += Math.abs(g[i] - prev[i]); diffs.push({ t, d: s2 / g.length }); } prev = g; busy(`Reading the reference reel… ${Math.round(t / D * 100)}%`, t / D); }
  const sorted = diffs.map(d => d.d).sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)] || 1, thr = Math.max(14, med * 3.2), cuts = []; let last = -1;
  diffs.forEach((d, i) => { const peak = d.d > thr && d.d >= (diffs[i - 1]?.d || 0) && d.d >= (diffs[i + 1]?.d || 0); if (peak && d.t - last > .3) { cuts.push(+d.t.toFixed(2)); last = d.t; } });
  P.ref = { name: file.name, dur: +D.toFixed(2), cuts, asl: +(D / (cuts.length + 1)).toFixed(2) }; v.removeAttribute('src'); URL.revokeObjectURL(url); save(); busy(null); renderLeft();
  say('ed', `Reference read: ${cuts.length} cuts in ${D.toFixed(1)}s — a new shot every ${P.ref.asl.toFixed(1)}s on average. Say “match the reference” to pace your edit the same way.`);
}

/* ---------- export ---------- */
async function exportVersion(o) {
  const p = plan(); if (!p.segs.length) return toast('Add clips first'); if (!('VideoEncoder' in window)) return toast('Exporting needs Chrome or Edge', 4000);
  if (!o || o instanceof Event) return openExport();
  if (P.cur < 0) { makeVersion('first cut'); } pause(); const ver = P.versions[P.cur], fps = +o.fps || 30, N = Math.max(1, Math.round(p.D * fps)), [W, H] = R.ASPECTS[P.s.aspect];
  const F = XF.find(x => x.id === o.f) || XF[0], [OW, OH] = outSz(+o.res), webm = F.box === 'webm', ext = webm ? 'webm' : 'mp4';
  $('#bExport').disabled = true; working = true;
  try {
    busy(`Rendering v${ver.n}…`, 0);
    const vc = await encCfg(F, OW, OH, fps, o.q); if (!vc) throw new Error(`this browser can't encode ${F.label} at ${OW}×${OH}. Try H.264 or a smaller size`);
    if (OW !== W || OH !== H) R.setSize(OW, OH);   // draw every frame natively at the export size — text and graphics stay sharp at 4K / 5K
    const oc = document.createElement('canvas'); oc.width = OW; oc.height = OH; const E2 = new R.Engine(oc);
    const vids = {}; for (const g of p.segs) if (g.c.type === 'video' && !vids[g.c.id]) { const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = MED[g.c.id].url; await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 6000); }); vids[g.c.id] = v; }
    // audio first (so a failure shows early)
    const list = []; for (const g of p.segs) { if (g.c.type !== 'video') continue; let buf = await audioOf(g.c); if (!buf) continue; if (P.s.clean) { const m = MED[g.c.id]; if (!m.clean) { busy('Cleaning your voice…', 0); m.clean = await (await import('./audio.js')).denoise(buf, 1, f => busy('Cleaning your voice…', f)); } buf = m.clean; } list.push({ start: g.start, in: g.in, out: g.out, speed: 1, volume: 1, track: 'video', buf }); }
    if (P.music && P.s.music > 0) { const mm = MED[P.music.id]; let mb = mm.ab; if (mb === undefined) { try { mb = mm.ab = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await mm.blob.arrayBuffer()); } catch (e) { mb = mm.ab = null; } } if (mb) for (let st = 0; st < p.D; st += mb.duration) list.push({ start: st, in: 0, out: Math.min(mb.duration, p.D - st), speed: 1, volume: P.s.music, track: 'audio', buf: mb }); }
    if (typeof dirAudio === 'function') list.push(...await dirAudio(p));
    const stv = P.studio?.on ? studioVoice(p, list) : null; list.push(...await studioSfx(p));
    let mix = list.length ? await (await import('./audio.js')).renderMix(p.D, list, { enhance: P.s.enhance, duck: P.s.duck, duckAmt: .75, normalize: P.s.normalize && !((P.studio?.on || P.director?.on) && P.studio?.loud != null), fadeIn: .3, fadeOut: 1.2 }) : null;
    let loudInfo = null; if ((P.studio?.on || P.director?.on) && mix) { const r2 = studioLoud(mix); mix = r2.mix; loudInfo = r2.info; }
    let ac = null; if (mix && 'AudioEncoder' in window) for (const [cd, mc] of (webm ? [['opus', 'A_OPUS']] : [['mp4a.40.2', 'aac'], ['opus', 'opus']])) { try { if ((await AudioEncoder.isConfigSupported({ codec: cd, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 })).supported) { ac = { cd, mc }; break; } } catch (e) {} }
    if (mix && !ac) say('ed', 'This browser can\'t encode audio, so this render is silent. Chrome or Edge on your computer will include the sound.');
    const MX = webm ? WebMMuxer : Mp4Muxer;
    const muxer = new MX.Muxer({ target: new MX.ArrayBufferTarget(), video: { codec: F.mux, width: OW, height: OH, frameRate: fps }, ...(ac ? { audio: { codec: ac.mc, numberOfChannels: 2, sampleRate: 48000 } } : {}), ...(webm ? {} : { fastStart: 'in-memory' }) });
    let encErr = null; const ve = new VideoEncoder({ output: (c2, md) => muxer.addVideoChunk(c2, md), error: e => { encErr = e; console.error(e); } });
    ve.configure(vc);
    for (let i = 0; i < N; i++) {
      const t = i / fps, g = segAt(t); let el = MED[g.c.id].el;
      if (g.c.type === 'video') { el = vids[g.c.id]; const want = g.in + (t - g.start); if (Math.abs(el.currentTime - want) > .001) { el.currentTime = want; await new Promise(r => { const tm = setTimeout(r, 1500); el.onseeked = () => { clearTimeout(tm); r(); }; }); } }
      if (needMaskNow(p, t)) await stSeg(el); render(t, E2, el); if (E2.pendingAsync && R.subtlePrepare) { await R.subtlePrepare(E2, t); render(t, E2, el); }
      const fr = new VideoFrame(oc, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); ve.encode(fr, { keyFrame: i % (fps * 2) === 0 }); fr.close(); if (encErr) throw encErr;
      while (ve.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 4)); if (i % 5 === 0) busy(`Rendering v${ver.n}… ${Math.round(i / N * 100)}%`, i / N);
    }
    await ve.flush();
    if (mix && ac) { const ae = new AudioEncoder({ output: (c2, md) => muxer.addAudioChunk(c2, md), error: e => console.error(e) }); ae.configure({ codec: ac.cd, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 });
      const L = mix.getChannelData(0), Rr = mix.numberOfChannels > 1 ? mix.getChannelData(1) : L; for (let o = 0; o < mix.length; o += 4096) { const n2 = Math.min(4096, mix.length - o), d = new Float32Array(n2 * 2); d.set(L.subarray(o, o + n2), 0); d.set(Rr.subarray(o, o + n2), n2); const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n2, numberOfChannels: 2, timestamp: Math.round(o / 48000 * 1e6), data: d }); ae.encode(ad); ad.close(); } await ae.flush(); }
    muxer.finalize(); const blob = new Blob([muxer.target.buffer], { type: webm ? 'video/webm' : 'video/mp4' }); ver.ext = ext; ver.spec = `${F.label} · ${OW}×${OH} · ${fps} fps`; ver.file = 'r' + ver.n + '-' + uid(); ver.dur = +p.D.toFixed(2); ver.size = blob.size; await DB.put(ver.file, blob).catch(() => {}); save();
    for (const v of Object.values(vids)) v.removeAttribute('src');
    busy(null); renderVersions(); await dl(blob, `${slug()}-v${ver.n}.${ext}`);
    let extra = ''; if (P.studio?.on || P.director?.on) { const sy = studioSyncAfter(N, fps, mix, stv ? stv.maxErr : 0); extra = `\nLip sync checked: picture and voice line up before the render (${Math.round(sy.pre * 1000)} ms off) and after it (${Math.round(sy.drift * 1000)} ms length difference).${stv?.jcuts ? ` ${stv.jcuts} J-cut${stv.jcuts > 1 ? 's' : ''}.` : ''}${p.sfx?.length && P.studio.sfx ? ` ${p.sfx.length} sound effects.` : ''}${loudInfo ? ` Loudness ${loudInfo.lufs.toFixed(1)} LUFS.` : ''}`; }
    say('ed', `v${ver.n} rendered — ${F.label}, ${OW}×${OH}, ${fps} fps, ${(blob.size / 1048576).toFixed(1)} MB. “Download project” saves the project file, your source clips and every render together.${extra}`, ver.n);
  } catch (e) { console.error(e); busy(null); say('ed', 'The render failed: ' + (e.message || e)); } finally { if (R.W !== W || R.H !== H) { R.setSize(W, H); eng = new R.Engine(cv); } $('#bExport').disabled = false; working = false; draw(); }
}
const slug = () => (P.name || 'edit').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'edit';
async function dl(blob, name) {
  let cap = null; try { cap = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('downloads') : null; } catch (e) {}
  if (cap) { try { await cap.save({ filename: name, data: blob }); toast('Saved ' + name); } catch (e) { if (e && e.code !== 'declined') toast('Could not save: ' + (e.message || e.code), 4000); } return; }
  const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); toast('Downloading ' + name);
}
/* ---------- export options: format, size up to 5K, frame rate, quality ---------- */
const XF = [
  { id: 'h264', label: 'MP4 · H.264', note: 'Plays everywhere — best for Instagram', box: 'mp4', mux: 'avc', codecs: px => px > 8.9e6 ? ['avc1.64003C', 'avc1.640034'] : px > 2.2e6 ? ['avc1.640033', 'avc1.64003C'] : ['avc1.640028', 'avc1.4d0028', 'avc1.42003e'] },
  { id: 'hevc', label: 'MP4 · H.265 (HEVC)', note: 'About 40% smaller at the same quality', box: 'mp4', mux: 'hevc', codecs: px => px > 8.9e6 ? ['hvc1.1.6.L180.B0', 'hev1.1.6.L180.B0'] : px > 2.2e6 ? ['hvc1.1.6.L153.B0', 'hev1.1.6.L153.B0'] : ['hvc1.1.6.L123.B0', 'hev1.1.6.L123.B0'] },
  { id: 'av1', label: 'MP4 · AV1', note: 'Smallest files, newer phones', box: 'mp4', mux: 'av1', codecs: px => px > 8.9e6 ? ['av01.0.16M.08'] : px > 2.2e6 ? ['av01.0.12M.08'] : ['av01.0.08M.08', 'av01.0.04M.08'] },
  { id: 'vp9', label: 'WebM · VP9', note: 'For websites and Chrome', box: 'webm', mux: 'V_VP9', codecs: px => px > 8.9e6 ? ['vp09.00.60.08'] : px > 2.2e6 ? ['vp09.00.51.08'] : ['vp09.00.41.08', 'vp09.00.10.08'] },
  { id: 'webm-av1', label: 'WebM · AV1', note: 'Tiny web video', box: 'webm', mux: 'V_AV1', codecs: px => px > 8.9e6 ? ['av01.0.16M.08'] : px > 2.2e6 ? ['av01.0.12M.08'] : ['av01.0.08M.08'] },
];
const XRES = [['720', '720p'], ['1080', '1080p'], ['1440', '2K'], ['2160', '4K'], ['2880', '5K']], XFPS = ['24', '30', '60'], XQ = [['standard', 'Standard'], ['high', 'High'], ['max', 'Max']];
function outSz(short) { const [W, H] = R.ASPECTS[P.s.aspect], sc = short / Math.min(W, H); return [Math.round(W * sc / 2) * 2, Math.round(H * sc / 2) * 2]; }
function mbps(f, OW, OH, fps, q) { const bpp = { standard: .06, high: .1, max: .16 }[q] || .1, k = f.id === 'h264' ? 1 : .65; return Math.min(200, Math.max(2, OW * OH * fps * bpp * k / 1e6)); }
async function encCfg(f, OW, OH, fps, q) {
  for (const codec of f.codecs(OW * OH)) { const c = { codec, width: OW, height: OH, framerate: fps, bitrate: Math.round(mbps(f, OW, OH, fps, q) * 1e6), bitrateMode: 'variable' }; if (f.mux === 'avc') c.avc = { format: 'avc' };
    try { const r = await VideoEncoder.isConfigSupported(c); if (r.supported) return r.config || c; } catch (e) {} }
  return null;
}
let XO = (() => { try { return Object.assign({ f: 'h264', res: '1080', fps: '30', q: 'high' }, JSON.parse(LS.get('rs.auto.xo') || '{}')); } catch (e) { return { f: 'h264', res: '1080', fps: '30', q: 'high' }; } })();
const xSup = {};
async function openExport() {
  const box = $('#xsheet'); box.hidden = false; requestAnimationFrame(() => box.classList.add('on'));
  const p = plan(), draw2 = () => {
    const F = XF.find(x => x.id === XO.f) || XF[0], [OW, OH] = outSz(+XO.res), key = F.id + OW, ok = xSup[key], mb = mbps(F, OW, OH, +XO.fps, XO.q) * p.D / 8;
    const seg = (id, list, cur, dis) => `<div class="seg" id="${id}">${list.map(([v, l]) => `<button type="button" data-v="${v}" class="${v === cur ? 'on' : ''}" ${dis && dis(v) ? 'disabled title="Not supported in this browser"' : ''}>${l}</button>`).join('')}</div>`;
    $('#xbody').innerHTML = `<div class="field"><label>Format</label><div class="xf">${XF.map(f => { const s2 = xSup[f.id + '1080']; return `<button type="button" class="xfo ${f.id === XO.f ? 'on' : ''}" data-f="${f.id}" ${s2 === false ? 'disabled' : ''}><b>${f.label}</b><span>${s2 === false ? 'Not supported in this browser' : f.note}</span></button>`; }).join('')}</div></div>
      <div class="field"><label>Size <span>${OW} × ${OH}</span></label>${seg('xRes', XRES, XO.res)}</div>
      <div class="field"><label>Frame rate</label>${seg('xFps', XFPS.map(v => [v, v + ' fps']), XO.fps)}</div>
      <div class="field"><label>Quality <span>≈ ${mb < 1 ? (mb * 1024).toFixed(0) + ' KB' : mb.toFixed(mb < 10 ? 1 : 0) + ' MB'}</span></label>${seg('xQ', XQ, XO.q)}</div>
      ${(() => { const v = P.versions[P.cur]; return v?.file ? `<button type="button" class="btn sm full" id="xAgain">${ic('dl')}Download v${v.n} again${v.spec ? ' · ' + esc(v.spec) : ''}</button>` : ''; })()}
      <p class="desc" id="xWarn">${ok === false ? `This browser can't encode ${F.label} at ${OW}×${OH}. Try a smaller size or another format.` : +XO.res > 2160 ? 'Big renders take a while and need a fast computer. Your clips are drawn at full size, text stays sharp.' : 'Instagram plays H.264 MP4 best. Pick 1080p for Reels.'}</p>`;
    $('#xGo').disabled = ok === false;
    $$('#xbody [data-f]').forEach(b => b.onclick = () => { XO.f = b.dataset.f; check(); });
    $$('#xRes [data-v]').forEach(b => b.onclick = () => { XO.res = b.dataset.v; check(); });
    $$('#xFps [data-v]').forEach(b => b.onclick = () => { XO.fps = b.dataset.v; draw2(); });
    $$('#xQ [data-v]').forEach(b => b.onclick = () => { XO.q = b.dataset.v; draw2(); });
    if ($('#xAgain')) $('#xAgain').onclick = async () => { const v = P.versions[P.cur], b = await DB.get(v.file).catch(() => null); if (b) { closeExport(); dl(b, `${slug()}-v${v.n}.${v.ext || 'mp4'}`); } else { v.file = null; draw2(); toast('That render is gone — export it again'); } };
  };
  const check = async () => { LS.set('rs.auto.xo', JSON.stringify(XO)); draw2(); const F = XF.find(x => x.id === XO.f) || XF[0], [OW, OH] = outSz(+XO.res), k = F.id + OW; if (xSup[k] === undefined) { xSup[k] = !!(await encCfg(F, OW, OH, 30, 'high')); draw2(); } };
  draw2(); check();
  // which formats this browser can encode at all
  for (const f of XF) { const k = f.id + '1080'; if (xSup[k] === undefined) { const [a2, b2] = outSz(1080); xSup[f.id + a2] = xSup[k] = !!(await encCfg(f, a2, b2, 30, 'high')); } } draw2();
}
function closeExport() { const box = $('#xsheet'); box.classList.remove('on'); setTimeout(() => { box.hidden = true; }, 200); }
$('#xClose').onclick = closeExport; $('#xsheet').onclick = e => { if (e.target.id === 'xsheet') closeExport(); };
$('#xGo').onclick = () => { LS.set('rs.auto.xo', JSON.stringify(XO)); closeExport(); exportVersion(Object.assign({}, XO)); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#xsheet').hidden) closeExport(); });
function crc32(d) { let c, t = crc32.t; if (!t) { t = crc32.t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } } let crc = -1; for (let i = 0; i < d.length; i++) crc = (crc >>> 8) ^ t[(crc ^ d[i]) & 255]; return (crc ^ -1) >>> 0; }
function zip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const [name, data0] of files) { const data = typeof data0 === 'string' ? enc.encode(data0) : data0, nm = enc.encode(name), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true); parts.push(new Uint8Array(h.buffer), nm, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true); central.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + data.length; }
  const cs = central.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
async function downloadProject() {
  if (!P.clips.length) return toast('Add clips first'); busy('Packing the project…', 0); const files = [], root = slug() + '/';
  try {
    for (const c of P.clips) { const b = MED[c.id]?.blob || await DB.get(c.id); if (b) files.push([root + 'sources/' + c.name.replace(/[\\/]/g, '_'), new Uint8Array(await b.arrayBuffer())]); }
    if (P.music && MED[P.music.id]?.blob) files.push([root + 'sources/music-' + P.music.name.replace(/[\\/]/g, '_'), new Uint8Array(await MED[P.music.id].blob.arrayBuffer())]);
    for (const v of P.versions) if (v.file) { const b = await DB.get(v.file).catch(() => null); if (b) files.push([root + `exports/v${v.n}.mp4`, new Uint8Array(await b.arrayBuffer())]); }
    const p = plan(); files.push([root + 'project.json', JSON.stringify({ app: 'Reelsmith Auto Edit', ...P, chat: P.chat.slice(-60) }, null, 2)]);
    files.push([root + 'transcript.txt', P.clips.map(c => `# ${c.name}\n` + (c.words || []).map(said).filter(Boolean).join(' ')).join('\n\n')]);
    files.push([root + 'edit-decisions.txt', `Current edit (v${P.versions[P.cur]?.n || '-'}) — ${fmt(p.D)}\n\n` + p.segs.map((g, i) => `${String(i + 1).padStart(3)}  ${fmt(g.start)}  ${g.c.name}  ${g.in.toFixed(2)}s → ${g.out.toFixed(2)}s`).join('\n')]);
    { const [W0, H0] = R.ASPECTS[P.s.aspect], sg = p.segs.map(g => ({ name: g.c.name, start: g.start, in: g.in, out: g.out, type: g.c.type, mediaDur: g.c.type === 'image' ? 3600 : (g.c.dur || g.out) })); files.push([root + 'timeline.edl', window.Director.edl(sg, { fps: 30, title: P.name })], [root + 'timeline.fcpxml', window.Director.fcpxml(sg, { fps: 30, W: W0, H: H0, title: P.name })]); }
    if (P.director?.voId && MED[P.director.voId]?.blob) files.push([root + 'sources/voiceover.wav', new Uint8Array(await MED[P.director.voId].blob.arrayBuffer())]);
    const z = zip(files); dl(z, `${slug()}-project.zip`); toast(`Project saved: ${files.length} files`);
  } catch (e) { console.error(e); toast('Could not pack the project: ' + e.message, 4000); } finally { busy(null); }
}
$('#bExport').onclick = () => openExport(); $('#bZip').onclick = downloadProject;

/* ---------- UI: left (clips + recipe) ---------- */
const seg2 = (id, opts, v) => `<div class="seg" id="${id}">${opts.map(([k, l]) => `<button type="button" data-v="${esc(k)}" class="${String(k) === String(v) ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
const tog = (id, on, label) => `<div class="toggle ${on ? 'on' : ''}" id="${id}" role="switch" aria-checked="${!!on}" tabindex="0">${label}<i></i></div>`;
const rng = (id, label, v, min, max, step, fmtv) => `<div class="field"><label>${label} <span id="${id}V">${fmtv(v)}</span></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
let openG = JSON.parse(LS.get('rs.auto.open2') || '{}');
function renderLeft() {
  const s = P.s, styles = capStyles(), cur = s.capType + '|' + s.capStyle, L = $('#left'), hasClips = P.clips.length > 0;
  L.innerHTML = `<div class="sech"><h3>Clips</h3>${hasClips ? `<button class="btn sm" id="bAdd">${ic('plus')}Add</button>` : ''}</div>
    ${hasClips ? '' : `<div class="drop" id="dropL" role="button" tabindex="0">${ic('up')}<b>Drop videos or photos</b><span class="desc">Several takes? Add them all — Claude keeps the best one.</span></div>`}
    <div id="clipList">${P.clips.map((c, i) => `<div class="clip ${c.off ? 'off' : ''}" data-c="${c.id}"><canvas width="80" height="104"></canvas><div class="t"><b title="${esc(c.name)}">${esc(c.name)}</b><span>${c.type === 'image' ? 'Photo' : fmtS(c.dur)}${c.type === 'video' ? (c.words ? ` · ${c.words.length} words` : '') : ''}${c.off ? ' · left out' : ''}${MED[c.id]?.ready ? '' : ' · missing, add again'}</span></div>
      ${P.clips.length > 1 ? `<span class="mv"><button class="lb sm" data-up="${i}" aria-label="Move up" title="Move up" ${i ? '' : 'disabled'}>${ic('arrowup')}</button><button class="lb sm" data-dn="${i}" aria-label="Move down" title="Move down" ${i < P.clips.length - 1 ? '' : 'disabled'}>${ic('arrowdown')}</button></span>` : ''}<button class="lb" data-rm="${c.id}" aria-label="Remove clip" title="Remove">${ic('x')}</button></div>`).join('')}</div>
    ${hasClips ? `<button class="btn pri full" id="bMake" style="margin-top:6px">${ic('spark')}Make my reel</button>` : ''}
    <div class="lab">Music</div>
    ${P.music ? `<div class="mus">${ic('music')}<div class="t"><b>${esc(P.music.name)}</b><span>Ducked under your voice</span></div><button class="lb" id="musRm" aria-label="Remove music" title="Remove">${ic('x')}</button></div>${rng('rMus', 'Volume', s.music, 0, .8, .01, v => Math.round(v * 100) + '%')}` : `<button class="btn full" id="bMus">${ic('music')}Add your own track</button><p class="desc">Optional. Claude adds a matching score if you don't.</p>`}
    <div class="lab">Settings</div>
    <details class="grp" data-g="cut" ${openG.cut ? 'open' : ''}><summary>Cutting</summary><div>
      ${rng('rPause', 'Longest pause kept', s.maxPause, .1, 1.5, .01, v => (+v).toFixed(2) + 's')}
      ${tog('tFill', s.fillers, 'Remove ums & uhs')}${tog('tFS', s.falseStarts, 'Cut false starts')}
      ${rng('rLen', 'Max length', s.maxLen, 0, 180, 1, v => +v ? v + 's' : 'No limit')}
      <div class="field"><label>Punch-in zooms</label>${seg2('sZoom', [['off', 'Off'], ['less', 'Few'], ['auto', 'Auto'], ['more', 'More']], s.zooms)}</div>
      ${P.ref ? `<div class="mus" style="margin-top:6px">${ic('target')}<div class="t"><b>${esc(P.ref.name)}</b><span>A shot every ${P.ref.asl.toFixed(1)}s</span></div><button class="lb" id="refRm" aria-label="Remove reference" title="Remove">${ic('x')}</button></div>${tog('tRef', s.matchRef, 'Match its pacing')}` : `<button class="btn sm full" id="bRef" style="margin-top:4px">${ic('target')}Match a reel's pacing</button>`}</div></details>
    <details class="grp" data-g="look" ${openG.look ? 'open' : ''}><summary>Captions & format</summary><div>
      <div class="field"><label>Format</label>${seg2('sAsp', [['9:16', '9:16'], ['4:5', '4:5'], ['1:1', '1:1'], ['16:9', '16:9']], s.aspect)}</div>
      ${tog('tCap', s.cap, 'Captions')}
      <div class="field"><label>Caption style</label><select id="selCap">${CAP_TYPES.map(t => `<optgroup label="${t === 'pop-captions' ? 'Classic' : t === 'caption-studio' ? 'Designer' : 'Subtle'}">${styles.filter(x => x.type === t).map(x => `<option value="${x.type}|${esc(x.style)}" ${x.type + '|' + x.style === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
      ${rng('rCapS', 'Caption size', s.capSize, .5, 1.9, .05, v => Math.round(v * 100) + '%')}${rng('rCapY', 'Caption height', s.capY, .1, .9, .01, v => Math.round(v * 100) + '%')}
      ${tog('tHook', s.hook, 'Hook title')}<div class="field"><input type="text" id="iHook" placeholder="Hook text (Claude writes one)" value="${esc(s.hookText)}" aria-label="Hook text"></div>
      ${rng('rFX', 'Framing left / right', s.frameX, -.4, .4, .01, v => (+v).toFixed(2))}</div></details>
    <details class="grp" data-g="sound" ${openG.sound ? 'open' : ''}><summary>Sound</summary><div>
      ${tog('tEnh', s.enhance, 'Level & brighten voice')}${tog('tCln', s.clean, 'Remove background noise')}${tog('tNorm', s.normalize, 'Loudness for social')}${tog('tDuck', s.duck, 'Duck music under voice')}</div></details>`;
  // clip thumbs
  $$('#clipList .clip').forEach(row => { const c = clipById(row.dataset.c), m = MED[c.id], cvs = row.querySelector('canvas'); if (!m?.ready) return; const x = cvs.getContext('2d'); const drawT = el => { const iw = el.videoWidth || el.naturalWidth, ih = el.videoHeight || el.naturalHeight; if (!iw || !ih) return; const sc = Math.max(80 / iw, 104 / ih); x.drawImage(el, (80 - iw * sc) / 2, (104 - ih * sc) / 2, iw * sc, ih * sc); };
    if (c.type === 'image') drawT(m.el); else { const v = document.createElement('video'); v.muted = true; v.src = m.url; v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 3); }; v.onseeked = () => { drawT(v); v.removeAttribute('src'); }; } });
  const upd = (fn, struct) => { fn(); planDirty(); touchVersion(); if (struct) renderTrans(); renderBoard(); draw(); };
  if ($('#bAdd')) $('#bAdd').onclick = () => $('#fClips').click();
  if ($('#dropL')) { $('#dropL').onclick = () => $('#fClips').click(); $('#dropL').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#fClips').click(); } }; }
  if ($('#bMake')) $('#bMake').onclick = () => handle('Make my reel');
  $$('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; [P.clips[i - 1], P.clips[i]] = [P.clips[i], P.clips[i - 1]]; planDirty(); save(); renderAll(); draw(); });
  $$('[data-dn]').forEach(b => b.onclick = () => { const i = +b.dataset.dn; [P.clips[i + 1], P.clips[i]] = [P.clips[i], P.clips[i + 1]]; planDirty(); save(); renderAll(); draw(); });
  $$('[data-rm]').forEach(b => b.onclick = () => { if (!confirm('Remove this clip from the edit?')) return; const id = b.dataset.rm; P.clips = P.clips.filter(c => c.id !== id); delete P.manual[id]; DB.del(id).catch(() => {}); planDirty(); save(); renderAll(); if (P.clips.length) seek(0); else draw(); });
  if ($('#bRef')) $('#bRef').onclick = () => $('#fRef').click(); if ($('#refRm')) $('#refRm').onclick = () => { P.ref = null; P.s.matchRef = false; upd(() => {}, true); renderLeft(); };
  if ($('#bMus')) $('#bMus').onclick = () => $('#fMusic').click(); if ($('#musRm')) $('#musRm').onclick = () => { P.music = null; save(); renderLeft(); };
  const bindT = (id, k, struct) => { const el = $('#' + id); if (!el) return; const f = () => { upd(() => { P.s[k] = !P.s[k]; }, struct); el.classList.toggle('on', !!P.s[k]); el.setAttribute('aria-checked', !!P.s[k]); }; el.onclick = f; el.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); f(); } }; };
  bindT('tFill', 'fillers', true); bindT('tFS', 'falseStarts', true); bindT('tCap', 'cap'); bindT('tHook', 'hook'); bindT('tEnh', 'enhance'); bindT('tCln', 'clean'); bindT('tNorm', 'normalize'); bindT('tDuck', 'duck'); bindT('tRef', 'matchRef', true);
  const bindR = (id, k, struct) => { const el = $('#' + id); if (!el) return; const f = el.closest('.field').querySelector('label span'); el.oninput = () => { P.s[k] = +el.value; f.textContent = { rPause: v => v.toFixed(2) + 's', rLen: v => v ? v + 's' : 'No limit', rCapS: v => Math.round(v * 100) + '%', rCapY: v => Math.round(v * 100) + '%', rFX: v => v.toFixed(2), rMus: v => Math.round(v * 100) + '%' }[id](+el.value); planDirty(); if (!playing) draw(); }; el.onchange = () => { touchVersion(); if (struct) renderTrans(); renderBoard(); seek(Math.min(T, plan().D)); }; };
  bindR('rPause', 'maxPause', true); bindR('rLen', 'maxLen', true); bindR('rCapS', 'capSize'); bindR('rCapY', 'capY'); bindR('rFX', 'frameX'); bindR('rMus', 'music');
  const bindS = (id, fn) => $$(`#${id} [data-v]`).forEach(b => b.onclick = () => { $$(`#${id} [data-v]`).forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset.v); });
  bindS('sZoom', v => upd(() => { P.s.zooms = v; }));
  bindS('sAsp', v => { P.s.aspect = v; P.clips.forEach(c => c.cxDone = false); applyAspect(); touchVersion(); findSubjects().then(() => { planDirty(); renderBoard(); draw(); }); draw(); });
  $('#selCap').onchange = e => { const [t, st] = e.target.value.split('|'); upd(() => { P.s.capType = t; P.s.capStyle = st; P.s.cap = true; P.s.capOwn = true; P.s.capSet = null; }); renderLeft(); };
  $('#iHook').onchange = e => upd(() => { P.s.hookText = e.target.value; P.s.hook = true; });
  $$('details.grp').forEach(d => d.ontoggle = () => { openG[d.dataset.g] = d.open; LS.set('rs.auto.open2', JSON.stringify(openG)); });
}
/* ---------- transcript ---------- */
const WHY = { filler: ['var(--cut-filler)', 'Filler'], repeat: ['var(--cut-repeat)', 'False start'], manual: ['var(--cut-manual)', 'Cut by you'], length: ['var(--cut-length)', 'Over length'] };
let trMode = 'cut', trSel = null, trFix = null, trBack = null;   // transcript tab: cut words | fix words
const trEnd = (ws, i) => { while (ws[i + 1] && ws[i + 1].cap === '' && !ws[i + 1].hid) i++; return i; };   // a word plus the ones a correction joined to it
const trView = c => c.words.map(w => ({ w: said(w) || w.w, s: w.s, e: w.e, hide: w.cap === '' }));
const trText = (c, a, b) => { const l = c.words.slice(a, b + 1); return l.map(said).filter(Boolean).join(' ') || l.map(w => w.w).join(' '); };
/* put text on words a…b of a clip. Word numbers stay the same, so every cut, effect and card stays where it is */
function trPut(c, a, b, text) {
  const rs = plan().why[c.id] || [], all = []; for (let i = a; i <= b; i++) all.push(i); const on = all.filter(i => !rs[i]), ks = on.length ? on : all, src = ks.filter(i => c.words[i].cap !== ''), old = (src.length ? src : ks).map(i => ({ w: said(c.words[i]) || c.words[i].w, s: c.words[i].s, e: c.words[i].e }));
  const got = text.trim() ? R.alignWords(old, text, old[0].s, old[old.length - 1].e).filter(w => !w.hide) : [], put = {}; got.forEach(g => { let k = ks[0]; for (const i of ks) if (c.words[i].s <= (g.s + g.e) / 2) k = i; (put[k] = put[k] || []).push(g.w); });
  c.words = c.words.map((w, i) => { if (i < a || i > b) return w; const t = (put[i] || []).join(' '), o = { ...w, cap: t }; delete o.hid; if (t === w.w) delete o.cap; else if (!t && !got.length) o.hid = 1; return o; });
}
function trDone(msg) { planDirty(); touchVersion(); trSel = trFix = null; renderTrans(); renderBoard(); seek(Math.min(T, plan().D)); toast(msg); }
function trSave(all) {
  const { c: id, a, b } = trSel, c = P.clips.find(x => x.id === id), v = trFix.val.trim(); if (v === trFix.was) { trSel = trFix = null; return renderTrans(); }
  trBack = JSON.stringify(P.clips.map(x => [x.id, x.words])); let n = 1;
  if (all) for (const x of P.clips) { if (!x.words || x.off) continue; const W = trView(x); for (const h of R.findWords(W, trFix.was).reverse()) { h[1] = trEnd(x.words, h[1]); if (x.id === id && h[0] <= b && h[1] >= a) continue; const last = [h[0], h[1]]; while (last[1] > last[0] && W[last[1]].hide) last[1]--; trPut(x, h[0], h[1], R.fitText(W, last, v)); n++; } }
  trPut(c, a, b, v); trDone(n > 1 ? `Fixed in ${n} places` : v ? 'Text fixed. The video is the same' : 'Hidden from the captions. The video is the same');
}
function renderTrans() {
  const el = $('#trans'), p = P.clips.length ? plan() : null, y = el.scrollTop;
  if (!p || !P.clips.some(c => c.words)) { el.innerHTML = `<p class="desc">Your words show up here once the clips are transcribed. Click any word to cut it, bring it back or fix its spelling.</p>`; return; }
  const fix = trMode === 'fix';
  let h = `<div class="hd"><div class="seg" role="group" aria-label="What a click does"><button id="trCut" class="${fix ? '' : 'on'}" aria-pressed="${!fix}">Cut words</button><button id="trFixB" class="${fix ? 'on' : ''}" aria-pressed="${fix}">Fix words</button></div>${trBack ? '<button class="btn sm" id="trUndo">Undo last fix</button>' : ''}${fix ? '<span class="desc">Click a word, or drag across a few, and type what it should say. The video stays the same.</span>' : `<div class="legend">${Object.values(WHY).map(([c, l]) => `<span style="--c:${c}">${l}</span>`).join('')}</div>`}</div><div class="words ${fix ? 'fx' : ''}">`;
  for (const c of P.clips) { if (!c.words) continue; if (c.off) { h += `<span class="ch">${esc(c.name)} · left out of the edit</span><span class="offw">${esc(c.words.map(said).filter(Boolean).join(' '))}</span> `; continue; } const rs = p.why[c.id] || []; h += `<span class="ch">${esc(c.name)}</span>`;
    c.words.forEach((w, i) => { if (w.cap === '' && !w.hid) return; const r = rs[i], gap = i && w.s - c.words[i - 1].e > Math.max(.6, P.s.maxPause + .2) ? `<span class="gap" title="Pause shortened">${(w.s - c.words[i - 1].e).toFixed(1)}s</span> ` : ''; h += gap + `<span class="w ${r ? 'x' : ''} ${w.hid ? 'hid' : ''}" data-c="${c.id}" data-i="${i}" ${r ? `style="--c:${WHY[r]?.[0] || 'var(--dim)'}" title="${WHY[r]?.[1] || ''}"` : w.hid ? 'title="Hidden from the captions"' : ''}>${esc(said(w) || w.w)}</span> `; }); }
  el.innerHTML = h + '</div>'; el.scrollTop = y;
  $('#trCut').onclick = () => { trMode = 'cut'; trSel = trFix = null; renderTrans(); setHint(); }; $('#trFixB').onclick = () => { trMode = 'fix'; renderTrans(); setHint(); };
  if (trBack) $('#trUndo').onclick = () => { const m = new Map(JSON.parse(trBack)); P.clips.forEach(c => { if (m.has(c.id)) c.words = m.get(c.id); }); trBack = null; trDone('Undone'); };
  if (!fix) { el.querySelectorAll('.w').forEach(sp => sp.onclick = () => { const id = sp.dataset.c, i = +sp.dataset.i, ws = P.clips.find(c => c.id === id).words, r = (plan().why[id] || [])[i], man = P.manual[id] = P.manual[id] || {};
    for (let k = i; k <= trEnd(ws, i); k++) { if (r === 'manual') delete man[k]; else if (r) man[k] = false; else man[k] = true; }
    planDirty(); touchVersion(); renderTrans(); renderBoard(); const w = plan().words.find(x => x.clip === id && x.i === i); seek(w ? w.s : Math.min(T, plan().D)); }); return; }
  const box = el.querySelector('.words'), at = e => { const s = e.target.closest('.w'); return s && { c: s.dataset.c, i: +s.dataset.i }; }; let drag = null;
  box.onpointerdown = e => { if (e.target.closest('.txpop') || e.button > 0) return; const w = at(e); if (trFix && trFix.val.trim() && trFix.val.trim() !== trFix.was) { e.preventDefault(); return trSave(); } trFix = null; trSel = null; drag = w; if (w) trSel = { c: w.c, a: w.i, b: w.i }; trPaint(true); };
  box.onpointerover = e => { if (!drag || !(e.buttons & 1)) return; const w = at(e); if (w && w.c === drag.c) { trSel = { c: w.c, a: Math.min(drag.i, w.i), b: Math.max(drag.i, w.i) }; trPaint(true); } };
  box.onpointerup = () => { if (!drag) return; drag = null; trOpen(); }; box.onpointercancel = () => { drag = null; };
  trPaint();
}
function trOpen() { const c = P.clips.find(x => x.id === trSel.c); trSel.b = trEnd(c.words, trSel.b); pause(); const w = plan().words.find(x => x.clip === trSel.c && x.i >= trSel.a && x.i <= trSel.b); if (w) seek(w.s + .01); const t = trText(c, trSel.a, trSel.b); trFix = { was: t, val: t }; trPaint(); const f = $('#trT'); f.focus({ preventScroll: true }); f.select(); }
function trPaint(dragging) {
  const el = $('#trans'), box = el.querySelector('.words'); el.querySelectorAll('.w').forEach(s => s.classList.toggle('sl', !!trSel && s.dataset.c === trSel.c && +s.dataset.i >= trSel.a && +s.dataset.i <= trSel.b)); const o = el.querySelector('.txpop'); if (o) o.remove(); if (!trFix || dragging) return;
  const f = document.createElement('form'); f.className = 'txpop'; f.innerHTML = `<input type="text" id="trT" aria-label="Correct text" autocomplete="off" autocapitalize="off" spellcheck="true" value="${esc(trFix.val)}"><button class="btn sm pri" id="trOk">Save</button><button type="button" class="btn sm" id="trAll" hidden></button><button type="button" class="btn sm" id="trNext" title="Pick the next word too">+ next word</button>`; box.appendChild(f);
  const a = el.querySelector('.w.sl'); f.style.left = '0'; const l = Math.max(0, a.offsetLeft - 60); if (l + f.offsetWidth + 60 > box.clientWidth) { f.style.left = 'auto'; f.style.right = '0'; } else f.style.left = l + 'px'; f.style.top = a.offsetTop - f.offsetHeight - 5 + 'px'; f.scrollIntoView({ block: 'nearest' });
  const t = $('#trT'), all = $('#trAll'), c = P.clips.find(x => x.id === trSel.c); let n = 0; for (const x of P.clips) if (x.words && !x.off) n += R.findWords(trView(x), trFix.was).filter(h => !(x.id === c.id && h[0] <= trSel.b && h[1] >= trSel.a)).length;
  const upd = () => { trFix.val = t.value; const v = t.value.trim(); all.hidden = !(n && v && v !== trFix.was); all.textContent = `Fix all ${n + 1}`; $('#trOk').textContent = v ? 'Save' : 'Hide'; $('#trNext').hidden = v !== trFix.was || !c.words[trSel.b + 1]; }; t.oninput = upd; upd();
  t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { trSel = trFix = null; trPaint(); } }; f.onsubmit = e => { e.preventDefault(); trSave(); }; all.onclick = () => trSave(true); $('#trNext').onclick = () => { trSel.b++; trOpen(); };
}
function markWord() { const p = PL; if (!p) return; const w = p.words.find(x => T >= x.s && T < x.e); const prev = $('#trans .w.now'); if (prev && (!w || prev.dataset.c !== w.clip || +prev.dataset.i !== w.i)) prev.classList.remove('now'); if (w) { const e = $(`#trans .w[data-c="${w.clip}"][data-i="${w.i}"]`); if (e && !e.classList.contains('now')) { e.classList.add('now'); if (playing) e.scrollIntoView({ block: 'nearest' }); } } }
/* ---------- chat ---------- */
let thinkEl = null;
function msgHTML(m) {
  const lines = String(m.text || '').split('\n'), out = []; let ul = [];
  const flush = () => { if (ul.length) { out.push(`<ul>${ul.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`); ul = []; } };
  for (const l of lines) { const b = l.match(/^\s*[•\-]\s+(.*)$/); if (b) ul.push(b[1]); else { flush(); out.push(esc(l)); } }
  flush();
  return out.join('\n').replace(/\n(<ul>)/g, '$1').replace(/(<\/ul>)\n/g, '$1');
}
function renderChat(animateLast) {
  const c = $('#chat'), list = P.chat.length ? P.chat : [{ who: 'ed', text: CL.on ? 'Add your clips, then tell me what you want — the length, the feel, anything to keep or drop. I cut it, write the hook, add graphics, sound and music, and you watch it right here.' : 'Add your clips and tell me what you want. I can do the basics here: cut pauses and false starts, captions, a hook, length and music.' }];
  c.innerHTML = list.map((m, i) => `<div class="msg ${m.who}${animateLast && i === list.length - 1 ? ' enter' : ''}">${m.v ? `<span class="vtag">v${m.v}</span>` : ''}${msgHTML(m)}${m.acts ? `<div class="acts"><button class="btn sm" data-act="play">${ic('play')}Play</button><button class="btn sm" data-act="export">${ic('dl')}Export</button></div>` : ''}</div>`).join('');
  if (thinkEl) c.appendChild(thinkEl);
  c.scrollTop = c.scrollHeight;
  $$('#chat [data-act]').forEach(b => b.onclick = () => { if (b.dataset.act === 'play') { if (window.matchMedia('(max-width:900px)').matches) mobTab(''); seek(0); play(); } else exportVersion(); });
  renderSugg();
}
function renderSugg() {
  const has = P.versions.length > 0, clips = P.clips.length > 0;
  const list = !clips ? [] : !has ? ['Make my reel', 'Make it 30 seconds', 'Clean and premium', 'Text behind me for the hook'] : ['Captions yellow and bigger', 'Zoom when I say …', 'The start is boring', 'Too much, calm it down', 'Make it shorter', 'Undo'];
  $('#sugg').innerHTML = list.map(t => `<button type="button" data-s="${esc(t)}">${esc(t)}</button>`).join('');
  $$('#sugg [data-s]').forEach(b => b.onclick = () => { if (/…$/.test(b.dataset.s)) { const a = $('#askT'); a.value = b.dataset.s.slice(0, -1); a.focus(); } else handle(b.dataset.s); });
}
function thinking(text) {
  if (text == null) { if (thinkEl) { thinkEl.remove(); thinkEl = null; } return; }
  if (!thinkEl) { thinkEl = document.createElement('div'); thinkEl.className = 'msg ed think enter'; thinkEl.innerHTML = '<span class="dots"><i></i><i></i><i></i></span><span></span>'; $('#chat').appendChild(thinkEl); }
  thinkEl.lastChild.textContent = text; $('#chat').scrollTop = $('#chat').scrollHeight;
}
/* is Claude on this page? Inside claude.ai: yes, with the viewer's account. Anywhere else (Vercel, a local file):
   through Claude Code on this computer, once its launcher is running (bridge.js) — the Connect button sets that up. */
const CL = { on: false, checked: false, via: null, why: null, stage: 'idle', pick: false, busy: false, err: '', beat: 0 };
const AIC = () => window.AIConnect;
const aiName = () => { const A = AIC(); return A ? A.selected.short : 'Claude'; };
const inClaude = () => !!(window.claude && typeof window.claude.use === 'function');
const LIVE_URL = 'https://reelsmith-ai.vercel.app';
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#clPick')) { CL.pick = !CL.pick; CL.err = ''; renderClaude(); } });

async function checkClaude() {
  CL.on = !!(window.ClaudeEdit && await window.ClaudeEdit.available().catch(() => false)); CL.checked = true;
  CL.via = CL.on ? (window.ClaudeEdit.via && window.ClaudeEdit.via()) || 'claude' : null;
  CL.why = CL.on ? 'ok' : await window.ClaudeEdit?.why?.().catch(() => 'runtime');
  const A = AIC(), eng = A && A.planEngine(), B = window.RSBridge;
  if (!CL.on && eng && B && !(inClaude() && eng !== 'claude') && CL.why !== 'declined') {
    const s = B.state(); if (!['signin', 'missing', 'old', 'unpaired', 'blocked'].includes(CL.stage)) CL.stage = s.launched ? 'waiting' : 'idle';
    if (s.launched) startWatch(eng);
  } else if (B) B.stop();
  renderClaude(); if (CL.on && CL.via === 'bridge') beat();
  if (!P.chat.length) renderChat();
}
function startWatch(eng) {
  const B = window.RSBridge; if (!B) return;
  B.watch(async h => {
    const prev = CL.stage, e = B.engineOf(h, eng);
    if (!h.ok) { if (h.why === 'unpaired') CL.stage = 'unpaired'; else { const perm = await B.permission(); CL.stage = perm === 'denied' ? 'blocked' : 'waiting'; } }
    else if (!e || e.old) CL.stage = 'old';
    else if (!e.found) CL.stage = 'missing';
    else if (e.signedIn === false) CL.stage = 'signin';
    else { CL.stage = 'on'; await checkClaude(); if (CL.on) { CL.pick = false; renderClaude(); toast(`${aiName()} connected — Auto Edit now uses your ${AIC().selected.plan.account} plan`); } return; }
    if (CL.stage !== prev) renderClaude();
  }, 1500, eng);
}
function beat() {   // while connected through the launcher, notice when its window is closed
  clearInterval(CL.beat); if (CL.via !== 'bridge') return;
  CL.beat = setInterval(async () => { if (document.hidden || working) return; const h = await window.RSBridge.health(2500); if (!h.ok) { clearInterval(CL.beat); CL.on = false; CL.via = null; CL.stage = 'waiting'; renderClaude(); startWatch(AIC().planEngine()); toast(`${aiName()} disconnected — the launcher window was closed`); } }, 8000);
}
function connectPlan() {
  const B = window.RSBridge, A = AIC(), eng = A && A.planEngine(); if (!B || !eng) return;
  const l = B.download(eng); CL.howTo = l.how;
  toast(B.os() === 'win' ? 'Launcher downloaded — double-click “Reelsmith Connect.cmd”' : 'Launcher downloaded');
  CL.stage = 'waiting'; renderClaude(); startWatch(eng);
}

function renderClaude() {
  const A = AIC(), sel = A.selected, mode = A.mode(), plan = mode === 'plan' ? sel.plan : null;
  const st = $('#clStatus'), btn = $('#clConn'), n = $('#clNote');
  $('#clName').textContent = sel.name.replace(/ \(.*\)$/, '');
  const av = $('#clAv'); if (av) { av.textContent = sel.mono; av.dataset.ai = sel.id; }
  const pk = $('#clPick'); if (pk) { pk.textContent = CL.pick ? 'Done' : 'Change AI'; pk.hidden = !CL.on && !CL.pick; }
  btn.hidden = true;
  const waiting = plan && (CL.stage === 'waiting' || CL.stage === 'signin');
  st.className = 'status ' + (CL.on ? 'ok' : waiting ? 'wait' : 'off');
  st.textContent = CL.on ? 'Connected · ' + (CL.via === 'claude' ? 'your Claude account' : A.label().replace(/^[^·]+· /, ''))
    : plan ? (CL.why === 'declined' && plan.engine === 'claude' ? 'Sign in to Claude to connect' : CL.stage === 'waiting' ? `Waiting for ${plan.app}…` : CL.stage === 'signin' ? `Sign in to ${plan.app}` : 'Not connected')
    : mode === 'local' ? 'Set up Ollama' : 'Add your key';
  $('#askT').placeholder = CL.on ? 'Say it in your own words…' : 'e.g. make it 30 seconds, cut the false starts';
  if (CL.on && !CL.pick) { n.hidden = true; n.innerHTML = ''; return; }
  n.hidden = false; n.innerHTML = aiPicker(); wireAiPicker();
}

/* ---------- pick your AI ---------- */
function aiPicker() {
  const A = AIC(), sel = A.selected, c = A.config(sel.id), mode = A.mode(), B = window.RSBridge;
  const pills = A.PROVIDERS.map(p => `<button type="button" class="ai-pill${p.id === sel.id ? ' on' : ''}" data-ai="${p.id}" aria-pressed="${p.id === sel.id}"><span class="ai-mono" data-ai="${p.id}">${esc(p.mono)}</span>${esc(p.short)}</button>`).join('');
  const seg = sel.plan ? `<div class="ai-seg" role="radiogroup" aria-label="How to connect ${esc(sel.short)}">
      <button type="button" role="radio" data-mode="plan" aria-checked="${mode === 'plan'}" class="${mode === 'plan' ? 'on' : ''}">${esc(sel.plan.title)}<small>No key</small></button>
      <button type="button" role="radio" data-mode="key" aria-checked="${mode === 'key'}" class="${mode === 'key' ? 'on' : ''}">API key<small>Pay per use</small></button></div>` : '';
  let body = '';
  if (mode === 'plan') body = planBody(sel.plan, B);
  else if (CL.why === 'norelay' && mode === 'key') body = `<p><b>${esc(sel.short)} with a key</b> works on the live Reelsmith site. This copy runs inside Claude, which only lets pages talk to Claude.</p><a class="btn pri full" href="${LIVE_URL}/autoedit.html" target="_blank" rel="noopener">Open Reelsmith live</a>`;
  else if (mode === 'local') body = `<p>${esc(sel.note)}</p><p><a href="${sel.keyUrl}" target="_blank" rel="noopener">Get Ollama</a></p>
      <button class="btn pri full" id="aiCheck" type="button">${CL.busy ? 'Checking…' : 'Find Ollama on this computer'}</button>${c.models ? modelSel(sel, c) : ''}`;
  else body = `<p>Uses your own ${esc(sel.company)} API key, billed by ${esc(sel.company)}.${sel.note ? ' ' + esc(sel.note) : ''} <a href="${sel.keyUrl}" target="_blank" rel="noopener">Get a key</a></p>
      <div class="ai-key"><input type="password" id="aiKey" autocomplete="off" spellcheck="false" aria-label="${esc(sel.company)} API key" placeholder="Paste your key (${esc(sel.keyHint || '')})" value="${c.key ? '••••••••' + esc(c.key.slice(-4)) : ''}"><button class="btn sm pri" id="aiSave" type="button">${CL.busy ? 'Checking…' : c.key ? 'Check again' : 'Connect'}</button></div>
      ${c.models ? modelSel(sel, c) : ''}
      <p class="cc-fine">Your key stays in this browser. Requests go to ${esc(sel.company)} through Reelsmith's relay, which stores nothing.${c.key ? ` <button class="lnk" id="aiForget" type="button">Remove key</button>` : ''}</p>`;
  return `<b>Pick your AI</b><div class="ai-pills">${pills}</div>${seg}${CL.err ? `<p class="ai-err" role="alert">${esc(CL.err)}</p>` : ''}<div class="ai-body">${body}</div>`;
}
function planBody(pl, B) {
  if (CL.on) return `<p class="ai-ok"><i></i>Connected with your ${esc(pl.account)} plan. Ask away below.</p>`;
  if (pl.engine === 'claude' && inClaude()) return CL.why === 'declined' ? `<p><b>Sign in to Claude to connect.</b> Claude edits with your own Claude account: sign in (top right of this page), then send a message and allow it when asked.</p>` : `<p>${esc(pl.blurb)}</p>`;
  if (inClaude() || !B) return `<p>${esc(pl.blurb)}</p><p>Inside Claude, only Claude can run. Open Reelsmith live to use your ${esc(pl.account)} plan.</p><a class="btn pri full" href="${LIVE_URL}/autoedit.html" target="_blank" rel="noopener">Open Reelsmith live</a>`;
  const win = B.os() === 'win', file = win ? 'Reelsmith Connect.cmd' : 'reelsmith-connect.cjs';
  const again = `<button class="lnk" id="bConn" type="button">Download the launcher again</button>`;
  const firstRun = pl.engine === 'codex' ? 'The first time, it installs Codex if needed and opens a browser page to sign in with your ChatGPT account.'
    : pl.engine === 'google' ? 'The first time, install Google’s Antigravity CLI and sign in with Google once (the launcher shows you how).'
    : 'The first time, it installs Claude Code if needed and asks you to sign in with your Claude account.';
  const steps = `<ol class="cc-steps"><li>${win ? `Double-click <b>${file}</b> in your Downloads. If Chrome asks, choose <b>Keep</b>; if Windows asks, choose <b>Run</b> (or <b>More info → Run anyway</b>).` : esc(CL.howTo || B.launcher(pl.engine).how)}</li><li>${firstRun}</li><li>If the browser asks to let this site connect to <b>apps on this device</b>, click <b>Allow</b>.</li></ol>`;
  return ({
    idle: `<p>${esc(pl.blurb)} No API key, nothing extra to pay.</p><button class="btn pri full" id="bConn" type="button">${ic('spark')}Connect my ${esc(pl.account)} plan</button><p class="cc-fine">Downloads a small launcher made for this page. Double-click it and keep its window open while you edit.</p>`,
    waiting: `<p class="cc-live"><i></i>Waiting for ${esc(pl.app)}…</p>${steps}${again}`,
    signin: `<p class="cc-live"><i></i>${esc(pl.app)} found — sign in once</p><p>Look at the launcher window: it opened a browser page to sign in with your ${esc(pl.account)} account. This connects as soon as you're signed in.</p>`,
    missing: `<p><b>${esc(pl.app)} isn't on this computer yet.</b> ${pl.engine === 'google' ? 'Get it from <a href="https://antigravity.google/download" target="_blank" rel="noopener">antigravity.google/download</a>, open it once and sign in with Google, then close the launcher window and double-click it again.' : 'Close the launcher window, download it again below and double-click it: it offers to install ' + esc(pl.app) + '.'}</p>${again}`,
    old: `<p><b>Your launcher is an older version</b> that only knows Claude. Close its window, then get the new one and double-click it.</p><button class="btn pri full" id="bConn" type="button">${ic('dl')}Download the new launcher</button>`,
    unpaired: `<p>A launcher from another copy of Reelsmith is running. Get this page's launcher and double-click it — it pairs this page with the one that's running.</p><button class="btn pri full" id="bConn" type="button">${ic('dl')}Download the launcher</button>`,
    blocked: `<p><b>Your browser blocked the connection.</b> Click the icon at the left of the address bar → <b>Site settings</b> → allow <b>Local network access</b> (apps on this device), then reload this page.</p>`,
  })[CL.stage] || `<p>${esc(pl.blurb)}</p><button class="btn pri full" id="bConn" type="button">${ic('spark')}Connect my ${esc(pl.account)} plan</button>`;
}
function modelSel(p, c) {
  const list = (c.models || []).slice(0, 400);
  return `<label class="ai-model">Model<select id="aiModel">${list.map(m => `<option${m === c.model ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></label>`;
}
function wireAiPicker() {
  const A = AIC(), sel = A.selected;
  const reset = async () => { CL.err = ''; CL.on = false; CL.via = null; CL.stage = 'idle'; clearInterval(CL.beat); if (window.RSBridge) window.RSBridge.stop(); await checkClaude(); };
  $$('#clNote .ai-pill').forEach(b => b.onclick = () => { if (b.dataset.ai === sel.id) return; A.select(b.dataset.ai); reset(); });
  $$('#clNote [data-mode]').forEach(b => b.onclick = () => { if (A.mode() === b.dataset.mode) return; A.setMode(sel.id, b.dataset.mode); reset(); });
  const done = async fn => { CL.busy = true; CL.err = ''; renderClaude(); try { await fn(); await checkClaude(); if (CL.on) { CL.pick = false; toast(`${aiName()} connected · ${A.config(A.selected.id).model}`); } } catch (e) { CL.err = e.message || String(e); } finally { CL.busy = false; renderClaude(); } };
  const save = $('#aiSave'); if (save) save.onclick = () => { const v = $('#aiKey').value.trim(); if (v && !v.startsWith('••••')) A.setKey(sel.id, v); else if (!A.config(sel.id).key) { CL.err = 'Paste your key first'; return renderClaude(); } done(() => A.models(sel.id)); };
  const key = $('#aiKey'); if (key) key.onkeydown = e => { if (e.key === 'Enter') save.click(); };
  const chk = $('#aiCheck'); if (chk) chk.onclick = () => done(() => A.models(sel.id));
  const ms = $('#aiModel'); if (ms) ms.onchange = async () => { A.setModel(sel.id, ms.value); await checkClaude(); toast(`${aiName()} will use ${ms.value}`); };
  const fg = $('#aiForget'); if (fg) fg.onclick = async () => { A.forgetKey(sel.id); CL.on = false; await checkClaude(); toast('Key removed from this browser'); };
  const bc = $('#bConn'); if (bc) bc.onclick = connectPlan;
}

/* ---------- versions ---------- */
function renderVersions() {
  $('#vers').innerHTML = P.versions.map((v, i) => `<button class="${i === P.cur ? 'on' : ''} ${v.file ? 'done' : ''}" data-vi="${i}" title="${esc(v.note || '')}${v.file ? ' · rendered' : ''}${v.edited ? ' · edited by hand' : ''}">v${v.n}</button>`).join('');
  $$('#vers [data-vi]').forEach(b => b.onclick = () => useVersion(+b.dataset.vi));
  const cur = $('#vers .on'); if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('#bExport').innerHTML = `${ic('dl')}<span class="bl">Export</span>`; $('#bExport').onclick = () => openExport();
}

/* ---------- storyboard: every beat of the edit; click one to play from there ---------- */
let low = LS.get('rs.auto.low') || 'board', boardV = -1, boardIO = null, beatIx = -1;
function setLow(v) { low = v; LS.set('rs.auto.low', v); $$('.ltabs [data-low]').forEach(b => { b.classList.toggle('on', b.dataset.low === v); b.setAttribute('aria-selected', b.dataset.low === v); }); $('#board').hidden = v !== 'board'; $('#trans').hidden = v !== 'words'; setHint(); if (v === 'board') renderBoard(); }
function setHint() { $('#lowHint').textContent = low === 'board' ? (P.clips.length ? 'Click a beat to play from there' : '') : P.clips.some(c => c.words) ? (trMode === 'fix' ? 'Click a word to correct it' : 'Click a word to cut it or bring it back') : ''; }
$$('.ltabs [data-low]').forEach(b => b.onclick = () => setLow(b.dataset.low));
const GNAME = { none: 'Captions', title: 'Title', stat: 'Stat', list: 'List', quote: 'Quote', behind: 'Behind you', mg: 'Motion' };
function boardBeats() {
  const p = P.clips.length ? plan() : null; if (!p || !p.segs.length || !p.words.length) return [];
  if (p.beats && p.beats.length) return p.beats.map(b => ({ s: b.s, e: b.e, g: b.g || 'none', text: b.text, sfx: (b.sfx || []).map(x => x.type), t: b.g && b.g !== 'none' ? Math.min(p.D - .05, (b.start ?? b.s) + Math.min(1.1, ((b.end ?? b.e) - (b.start ?? b.s)) * .6)) : (b.s + b.e) / 2 }));
  return RS.beatsOf(p.words, []).map(b => ({ s: b.s, e: b.e, g: 'none', text: b.text, sfx: [], t: (b.s + b.e) / 2 }));
}
function renderBoard() {
  if (low !== 'board') return; const el = $('#board'), bs = boardBeats();
  if (boardIO) { boardIO.disconnect(); boardIO = null; } beatIx = -1;
  if (!bs.length) { el.innerHTML = `<p class="none">${P.clips.length ? (P.clips.some(c => c.words) ? 'No speech in the edit yet.' : 'Ask Claude for an edit — every beat shows up here and plays when you click it.') : 'Your storyboard shows up here: every beat of the edit, ready to play.'}</p>`; return; }
  boardV = planV;
  el.innerHTML = bs.map((b, i) => `<button class="beat" data-i="${i}" data-t="${b.t.toFixed(2)}" data-s="${b.s.toFixed(2)}" aria-label="${esc(GNAME[b.g] || 'Beat')} at ${fmt(b.s)}: ${esc(b.text)}"><span class="ph"><img alt=""><span class="tm">${fmt(b.s).replace(/^00:/, '0:')}</span><span class="ty ${b.g !== 'none' ? 'g' : ''}" title="${b.sfx.length ? 'Sound: ' + esc(b.sfx.join(', ')) : ''}">${esc(GNAME[b.g] || 'Captions')}</span></span><span class="tx">${esc(b.text)}</span></button>`).join('');
  $$('#board .beat').forEach(c => c.onclick = () => { pause(); seek(+c.dataset.s + .02); play(); });
  thumbQ = []; const my = planV;
  boardIO = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { boardIO.unobserve(e.target); thumbQ.push([e.target, my]); pumpThumbs(); } }, { root: el, rootMargin: '0px 400px' });
  $$('#board .beat').forEach(c => boardIO.observe(c));
  markBeat(true);
}
/* thumbnails are drawn one at a time on a separate engine, so the preview keeps playing smoothly */
let thumbQ = [], thumbBusy = false, thumbE = null, thumbVids = {};
async function pumpThumbs() {
  if (thumbBusy) return; thumbBusy = true;
  try {
    while (thumbQ.length) {
      const [card, v] = thumbQ.shift(); if (v !== planV || !card.isConnected) continue;
      if (playing) await new Promise(r => setTimeout(r, 120));
      const p = plan(), [W, H] = R.ASPECTS[P.s.aspect]; if (!thumbE || thumbE.out.width !== W || thumbE.out.height !== H) { const oc = document.createElement('canvas'); oc.width = W; oc.height = H; thumbE = new R.Engine(oc); }
      try { await stFrame(thumbE, Math.min(p.D - .04, +card.dataset.t), thumbVids); } catch (e) { console.warn(e); continue; }
      if (v !== planV || !card.isConnected) continue;
      const c = document.createElement('canvas'), w = 208; c.width = w; c.height = Math.round(w * H / W); c.getContext('2d').drawImage(thumbE.out, 0, 0, c.width, c.height);
      const img = card.querySelector('img'); img.onload = () => img.classList.add('in'); img.src = c.toDataURL('image/jpeg', .8);
    }
  } finally { thumbBusy = false; }
}
function markBeat(force) {
  if (low !== 'board') return; const cards = $('#board').children; if (!cards.length || !cards[0].dataset) return;
  let ix = -1; for (let i = 0; i < cards.length; i++) { const s0 = +cards[i].dataset.s; if (s0 <= T + .001) ix = i; else break; }
  if (ix === beatIx && !force) return; if (cards[beatIx]) cards[beatIx].classList.remove('on'); beatIx = ix;
  if (cards[ix]) { cards[ix].classList.add('on'); if (playing) cards[ix].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
}
function renderAll() { $('#pname').value = P.name; renderLeft(); renderTrans(); renderChat(); renderVersions(); setLow(low); fit(); }

/* ---------- files, drag & drop, header ---------- */
$('#fClips').onchange = e => { addClips([...e.target.files]); e.target.value = ''; };
$('#fRef').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) analyzeRef(f); };
$('#fMusic').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const id = 'm' + uid(); await DB.put(id, f); MED[id] = { url: URL.createObjectURL(f), blob: f, ready: true }; P.music = { id, name: f.name }; if (!P.s.music) P.s.music = .18; save(); renderLeft(); say('ed', `Music added: ${f.name}. I'll loop it under your voice and duck it while you talk.`); };
$('#bAdd0').onclick = () => $('#fClips').click();
['dragover', 'drop'].forEach(ev => addEventListener(ev, e => { if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); if (ev === 'drop') addClips([...e.dataTransfer.files]); }));
$('#pname').oninput = e => { P.name = e.target.value; save(); };
$('#bNewP').onclick = () => { if (P.clips.length && !confirm('Start a new edit? Download the current project first if you want to keep it.')) return; pause(); P = newProject(); save(); applyAspect(); renderAll(); draw(); };
const themeIc = () => { $('#bTheme').innerHTML = ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'); }; themeIc();
$('#bTheme').onclick = () => { window.ReelUI.setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); themeIc(); };
function mobTab(m) { document.body.classList.remove('show-left', 'show-right'); if (m) document.body.classList.add('show-' + m); $$('#mobTabs button').forEach(x => x.classList.toggle('on', x.dataset.m === m)); }
$$('#mobTabs button').forEach(b => b.onclick = () => mobTab(b.dataset.m));

/* ---------- boot ---------- */
(async () => {
  applyAspect(); renderAll(); $("#clConn").onclick = connectPlan; checkClaude();
  try { await R.loadFonts('vendor/fonts/'); await K.loadFonts(''); } catch (e) {}
  await restore(); planDirty(); renderAll(); if (P.clips.length) seek(0); else draw();
})();
/* Reel Studio inside Auto Edit: brand kit → style board → storyboard with notes → approve → render.
   Loaded after autoedit.js and uses its globals (P, plan, PL, render, eng, MED, seg …). */
/* ================= Reel Studio ================= */
const STDEF = () => ({ on: false, step: 1, brand: Object.assign({ name: '' }, RS.BRANDS.bold), vibe: 'bold', mode: 'lofi', variant: 'clean', custom: '', customBase: 'clean', board: false, approved: false, beats: {}, sfx: true, sfxVol: .45, jcut: true, loud: -14, answers: { vibe: 'bold', mood: 'dark', pop: '' } });
P.studio = Object.assign(STDEF(), P.studio || {}); P.studio.brand = Object.assign(STDEF().brand, P.studio.brand || {});

/* ---------- plan decoration ---------- */
function stBrand() { const S = P.studio, b = S.brand; return { head: b.head, body: b.body, bg: b.bg, fg: b.fg, acc: b.acc, acc2: b.acc2, v: S.variant === 'custom' ? S.customBase : S.variant, brand: b.name || P.name || 'Receipt' }; }
function stBeatKey(b) { const w = b.words[0]; return 'b' + w.clip + '-' + w.i; }
function studioDecorate(p) {
  const S = P.studio, B = stBrand(), mode = S.mode, hookEnd = p.hook ? Math.min(2.8, p.D) : 0;
  const cap = p.fx.findIndex(f => f.id === 'cap');
  if (cap >= 0 && !P.s.capOwn) { if (mode === 'showcase') p.fx.splice(cap, 1); else p.fx[cap] = { id: 'cap', type: 'rs-words', start: 0, end: p.D, lane: 0, params: Object.assign({}, B, { y: P.s.capY, size: P.s.capSize, upper: P.s.capUpper, n: mode === 'hifi' ? 2 : 3 }) }; }
  const hk = p.fx.findIndex(f => f.id === 'hook');
  if (hk >= 0) { const h = p.fx[hk]; p.fx[hk] = B.v === 'depth' ? { id: 'hook', type: 'rs-behind', start: 0, end: h.end, lane: 2, params: Object.assign({}, B, { text: p.hook, y: .16 }) } : { id: 'hook', type: 'rs-mg', start: 0, end: h.end, lane: 2, params: Object.assign({}, B, { text: p.hook, style: mode === 'showcase' ? 4 : 0, y: P.s.capY < .5 ? .7 : .24 }) }; }
  const beats = RS.beatsOf(p.words, S.breaks), sfx = []; if (p.hook) sfx.push({ t: 0, type: 'pop' });
  let lastG = -9;
  beats.forEach((b, i) => {
    b.key = stBeatKey(b); const o = S.beats[b.key] || {}, kind = RS.classify(b.text); b.kind = kind;
    let g = o.g;
    if (!g) {
      if (S.exact || b.s < hookEnd - .2) g = 'none';   // exact: only the graphics that were asked for
      else if (mode === 'showcase') g = 'mg';
      else if (kind === 'stat') g = 'stat';
      else if (kind === 'list') g = 'list';
      else if (mode === 'hifi' && kind === 'title' && b.s - lastG > 4) g = B.v === 'depth' ? 'behind' : 'title';
      else g = 'none';
    }
    const len = b.e - b.s, dflt = { stat: 2.6, list: Math.min(5, Math.max(3, len)), title: 2.2, quote: 3, behind: 2.4, mg: Math.max(1.2, len + .15) }[g] || 0;
    const start = b.s, end = Math.min(p.D, start + Math.max(.8, dflt + (o.dur || 0)));
    b.g = g; b.start = start; b.end = end; b.sfx = [];
    const P2 = Object.assign({}, B, o.acc ? { acc: o.acc } : {}), full = mode !== 'lofi';
    if (g === 'stat') { const st = o.big ? { big: o.big, label: o.text || '' } : RS.statOf(b.text); p.fx.push({ id: 's' + i, type: 'rs-card', start, end, lane: 6, params: Object.assign(P2, { kind: 'stat', big: st.big, text: st.label, full }) }); }
    else if (g === 'list') { const commas = b.text.split(/,|;/).map(s => s.trim()).filter(Boolean); const items = o.items ? [].concat(o.items).join(' | ') : commas.length >= 3 ? commas.slice(0, 5).join(' | ') : RS.listOf(b.text, beats, i); p.fx.push({ id: 's' + i, type: 'rs-card', start, end, lane: 6, params: Object.assign(P2, { kind: 'list', text: o.text || b.text, items: items || b.text, full }) }); }
    else if (g === 'title' || g === 'quote') p.fx.push({ id: 's' + i, type: 'rs-card', start, end, lane: 6, params: Object.assign(P2, { kind: g, text: o.text || b.text.replace(/[.,!]+$/, ''), full: mode === 'lofi' ? false : true }) });
    else if (g === 'behind') p.fx.push({ id: 's' + i, type: 'rs-behind', start, end, lane: 6, params: Object.assign(P2, { text: o.text ? o.text : RS.longest(b.text).length > 3 ? b.text.split(/\s+/).sort((a, c) => c.length - a.length).slice(0, 2).join(' ') : b.text, y: .18 }) });
    else if (g === 'mg') p.fx.push({ id: 's' + i, type: 'rs-mg', start, end, lane: 6, params: Object.assign(P2, { text: o.text || b.text, style: o.mg ?? (i % 8), y: .34 }) });
    if (g !== 'none') lastG = start;
    if (mode === 'showcase' && i > 0 && b.s > hookEnd) { const tr = o.tr || RS.TRANS[i % RS.TRANS.length], d = R.FX[tr]?.dur || .6; if (R.FX[tr]) p.fx.push({ id: 't' + i, type: tr, start: Math.max(0, b.s - d / 2), end: b.s + d / 2, lane: 7, params: {} }); b.tr = tr; if (S.sfx && o.sfx !== 'none') b.sfx.push({ t: Math.max(0, b.s - .25), type: 'whoosh' }); }
    if (o.zoom) p.fx.push({ id: 'zz' + i, type: 'punch-in', start: b.s, end: Math.min(p.D, b.s + 1.3), lane: 3, params: { amount: 1.18 } });
    if (S.sfx) { if (o.sfx && o.sfx !== 'none') b.sfx.push({ t: start, type: o.sfx }); else if (!o.sfx) {
      if (g === 'stat') { b.sfx.push({ t: start, type: full ? 'whoosh' : 'pop' }, { t: start + .15, type: 'tick' }, { t: start + .85, type: 'ding' }); }
      else if (g === 'list') { const n = (p.fx[p.fx.length - 1].params.items || '').split('|').filter(Boolean).length; b.sfx.push({ t: start, type: full ? 'whoosh' : 'pop' }); for (let j = 0; j < Math.min(5, n); j++) b.sfx.push({ t: start + .15 + j * .22, type: 'click' }); }
      else if (g === 'title' || g === 'quote') b.sfx.push({ t: start, type: full ? 'whoosh' : 'pop' });
      else if (g === 'behind') b.sfx.push({ t: start, type: 'boom' }); } }
    sfx.push(...b.sfx);
  });
  // captions step aside while a card or motion graphic is up (one text element on screen at a time)
  const capF = p.fx.find(f => f.id === 'cap'); if (capF) { const holes = p.fx.filter(f => (f.type === 'rs-card' || f.type === 'rs-mg') && f.id !== 'hook').map(f => [f.start, f.end]).sort((a, b) => a[0] - b[0]); if (holes.length) { const parts = []; let a = 0; for (const [s0, e0] of holes) { if (s0 > a + .05) parts.push([a, s0]); a = Math.max(a, e0); } if (a < p.D - .05) parts.push([a, p.D]); p.fx.splice(p.fx.indexOf(capF), 1, ...parts.map(([s0, e0], j) => Object.assign({}, capF, { id: 'cap' + (j ? j : ''), start: s0, end: e0 }))); } }
  p.beats = beats; p.sfx = sfx.filter(x => x.t < p.D - .05);
}

/* ---------- person mask for "text behind you" ---------- */
var stSegIn = document.createElement('canvas'), stMaskCv = document.createElement('canvas'), stMaskOk = false, stSegBusy = false;
/* effects that use your outline or face, even when they don't say so in a flag */
let PERSON = null, PERSONn = 0;
function usesPerson(type) { const ks = Object.keys(R.FX); if (!PERSON || ks.length !== PERSONn) { PERSONn = ks.length; PERSON = new Set(ks.filter(k => { const d = R.FX[k]; return !!d.mask || Object.values(d).some(v => typeof v === 'function' && /needPerson|\.head\b|headCam|env\.mask|\bmask\b/.test(v.toString())); })); } return PERSON.has(type); }
function stNeedsMask(p, t) { return p.fx.some(f => (f.ai ? usesPerson(f.type) : R.FX[f.type]?.mask) && t >= f.start - .05 && t < f.end); }
/* the cut-out runs for Studio, or for any preset you added that goes behind you */
function needMaskNow(p, t) { return stNeedsMask(p, t) && (P.studio?.on || p.fx.some(f => (f.ai ? usesPerson(f.type) : f.extra && R.FX[f.type]?.mask) && t >= f.start - .05 && t < f.end)); }
let stSegLock = Promise.resolve();
function stSeg(el) { const run = stSegLock.then(() => stSeg0(el)); stSegLock = run.then(r => r.done).catch(() => null); return run.then(r => r.mask, () => null); }
async function stSeg0(el) {
  // one inference at a time: the next send waits for the previous one to really finish (overlapping sends lock MediaPipe up)
  if (!await Promise.race([initSeg(), new Promise(r => setTimeout(() => r(false), 20000))])) return { mask: null, done: null };
  const sw = el.videoWidth || el.naturalWidth || el.width, sh = el.videoHeight || el.naturalHeight || el.height; if (!sw || !sh) return { mask: null, done: null };
  const k = Math.min(1, 512 / Math.max(sw, sh)); stSegIn.width = Math.round(sw * k); stSegIn.height = Math.round(sh * k); stSegIn.getContext('2d').drawImage(el, 0, 0, stSegIn.width, stSegIn.height);
  let res; const mask = new Promise(r => res = r), tm = setTimeout(() => res(null), 6000);
  seg.onResults(r => { clearTimeout(tm); const m = r.segmentationMask; if (stMaskCv.width !== sw || stMaskCv.height !== sh) { stMaskCv.width = sw; stMaskCv.height = sh; } const x = stMaskCv.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(m, 0, 0, sw, sh); stMaskOk = true; res(stMaskCv); });
  const done = seg.send({ image: stSegIn }).catch(() => { clearTimeout(tm); res(null); });
  return { mask, done: Promise.race([done, new Promise(r => setTimeout(r, 30000))]) };
}
let stMaskAt = -1, stMaskSrc = null;
function studioMask(e, el, t) {
  const p = PL; if (!p || !needMaskNow(p, t)) return null;
  // cut the person out once per new frame — re-running it on an unchanged paused frame kept the page busy forever
  const at = el && el.currentTime != null ? el.currentTime : t;
  if (e === eng && !stSegBusy && el && (el !== stMaskSrc || Math.abs(at - stMaskAt) > 1e-3)) { stSegBusy = true; stSeg(el).then(() => { stSegBusy = false; stMaskAt = at; stMaskSrc = el; if (!playing) draw(); }); }
  return stMaskOk ? stMaskCv : null;
}

/* ---------- audio: J-cuts, sound effects, loudness, sync check ---------- */
function studioVoice(p, list) {
  const S = P.studio, J = .12, F = .1; let jcuts = 0;
  const voice = list.filter(x => x.track === 'video'), segs = p.segs.filter(g => g.c.type === 'video');
  const segOf = it => segs.find(g => Math.abs(g.start - it.start) < 1e-6 && Math.abs(g.in - it.in) < 1e-6);
  voice.forEach(it => it.g = segOf(it));
  if (S.on && S.jcut) voice.forEach((it, k) => {
    const g = it.g; if (!g || k === 0) return; const prev = voice[k - 1], why = p.why[g.c.id] || [], ws = g.c.words || [];
    const pre = Math.min(J, it.in); if (pre < .03) return;
    if (ws.some((w, i) => why[i] && w.e > it.in - pre && w.s < it.in)) return; // never bring back a cut word
    it.start -= pre; it.in -= pre; const L = it.out - it.in, n = 24, c = new Float32Array(n); for (let i = 0; i < n; i++) { const tt = i / (n - 1) * L; c[i] = tt < pre ? Math.sin(Math.PI / 2 * tt / pre) : 1; } it.curve = c;
    if (prev) { const L2 = prev.out - prev.in, c2 = prev.curve ? Float32Array.from(prev.curve) : new Float32Array(24).fill(1); for (let i = 0; i < c2.length; i++) { const tt = i / (c2.length - 1) * L2; if (tt > L2 - F) c2[i] *= Math.cos(Math.PI / 2 * (tt - (L2 - F)) / F); } prev.curve = c2; }
    jcuts++;
  });
  // sync check before render: every piece of voice keeps the same offset as its picture
  let maxErr = 0; for (const it of voice) if (it.g) maxErr = Math.max(maxErr, Math.abs((it.start - it.in) - (it.g.start - it.g.in)));
  return { list, maxErr, jcuts };
}
const SIMPLE = /^(whoosh|pop|click|ding|riser|boom|tick)$/;
async function sfxBuf(type) { if (SIMPLE.test(type)) return RS.sfx(type); let b = null; try { b = window.ReelSounds ? await ReelSounds.buffer(type) : null; } catch (e) {} return b || RS.sfx('pop'); }
function sfxVol(s) { const S = P.studio; return S.sfxVol / .45 * (s.vol != null ? s.vol : .45 * (s.type === 'boom' ? .8 : s.type === 'tick' || s.type === 'click' ? .6 : 1)); }
async function studioSfx(p) { const S = P.studio; if (!S.sfx || !p.sfx || !p.sfx.length) return []; if (P.director?.on && P.director.mode === 'scenes') return []; const out = []; for (const s of p.sfx) { const b = await sfxBuf(s.type); out.push({ track: 'sfx', start: s.t, in: 0, out: Math.min(b.duration, 4), speed: 1, buf: b, volume: sfxVol(s) }); } return out; }
/* the preview plays the sounds too */
let sfxCtx = null, sfxOn = [], sfxLast = -1; const sfxReady = {};
function sfxWarm(p) { if (P.studio.sfx && p.sfx) for (const s of p.sfx) if (!sfxReady[s.type]) { sfxReady[s.type] = true; sfxBuf(s.type).then(b => { sfxReady[s.type] = b; }); } }
function sfxStart(t) { const p = plan(); if (!P.studio.sfx || !p.sfx?.length) return; sfxCtx = sfxCtx || new AudioContext(); sfxCtx.resume(); sfxWarm(p); sfxLast = t - .02; }
function sfxTick(t) { if (!sfxCtx || sfxLast < 0) return; const p = PL; if (!p || !p.sfx || !P.studio.sfx) return; if (t < sfxLast || t - sfxLast > .6) { sfxLast = t; return; } for (const s of p.sfx) if (s.t > sfxLast && s.t <= t) { const b = sfxReady[s.type]; if (!b || b === true) continue; const n = sfxCtx.createBufferSource(), g = sfxCtx.createGain(); g.gain.value = Math.min(1, sfxVol(s)); n.buffer = b; n.connect(g).connect(sfxCtx.destination); n.start(); sfxOn.push(n); } sfxLast = t; }
function sfxStop() { sfxLast = -1; for (const n of sfxOn) try { n.stop(); } catch (e) {} sfxOn = []; }
function studioLoud(mix) { const S = P.studio || {}; if (!(S.on || P.director?.on) || !mix || (S.loud ?? -14) == null || !window.Editroom) return { mix, info: null }; if (S.loud === undefined) S.loud = -14; const r = Editroom.toTarget(mix, S.loud, -1); return { mix: r.buf, info: r.after }; }
function studioSyncAfter(N, fps, mix, pre) { const vd = N / fps, ad = mix ? mix.length / 48000 : vd; return { drift: Math.abs(vd - ad), pre }; }

/* ---------- UI ---------- */
(function css() { const s = document.createElement('style'); s.id = 'stCss'; s.textContent = `
#studio{position:fixed;inset:0;z-index:60;background:var(--bg,#fff);display:none;flex-direction:column}
#studio.on{display:flex}
#studio .sthd{display:flex;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid var(--line);flex-wrap:wrap}
#studio .sthd h2{font-size:16px;margin:0}
#studio .steps{display:flex;gap:6px;margin-left:8px;flex-wrap:wrap}
#studio .steps button{all:unset;cursor:pointer;padding:6px 12px;border-radius:99px;font-size:12px;font-weight:700;border:1px solid var(--line);color:var(--mut,#666)}
#studio .steps button.on{background:var(--cta,#4f46e5);border-color:var(--cta,#4f46e5);color:#fff}
#studio .steps button:disabled{opacity:.45;cursor:default}
#studio .stbody{flex:1;overflow:auto;padding:18px}
#studio .stft{display:flex;gap:10px;justify-content:flex-end;align-items:center;padding:12px 18px;border-top:1px solid var(--line);flex-wrap:wrap}
#studio .grid2{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:18px;max-width:1180px;margin:0 auto}
#studio .card{border:1px solid var(--line);border-radius:14px;padding:16px;background:var(--bg2,transparent);margin-bottom:14px}
#studio .card h3{font-size:14px;margin:0 0 10px}
#studio .tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
#studio .tabs button{all:unset;cursor:pointer;padding:6px 10px;border-radius:8px;font-size:12px;font-weight:700;border:1px solid var(--line)}
#studio .tabs button.on{border-color:var(--cta,#4f46e5);color:var(--cta,#4f46e5);background:color-mix(in srgb,var(--cta,#4f46e5) 8%,transparent)}
#studio .row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
#studio .cols{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
#studio label.f{display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:700;color:var(--mut,#666)}
#studio input[type=color]{width:100%;height:36px;border:1px solid var(--line);border-radius:8px;padding:2px;background:none}
#studio select,#studio input[type=text],#studio textarea{width:100%;box-sizing:border-box}
#studio textarea{min-height:120px;font:12px/1.5 ui-monospace,monospace}
#studio .modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
#studio .mode{all:unset;cursor:pointer;border:1.5px solid var(--line);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:4px}
#studio .mode b{font-size:14px}#studio .mode span{font-size:12px;color:var(--mut,#666);line-height:1.35}
#studio .mode.on{border-color:var(--cta,#4f46e5);background:color-mix(in srgb,var(--cta,#4f46e5) 8%,transparent)}
#studio .chips{display:flex;gap:6px;flex-wrap:wrap}
#studio .chips button{all:unset;cursor:pointer;padding:6px 12px;border-radius:99px;font-size:12px;font-weight:700;border:1.5px solid var(--line)}
#studio .chips button.on{border-color:var(--cta,#4f46e5);color:var(--cta,#4f46e5)}
#studio .board{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;max-width:1100px;margin:0 auto}
#studio .board figure{margin:0;display:flex;flex-direction:column;gap:6px}
#studio .board canvas{width:100%;aspect-ratio:9/16;border-radius:12px;background:#111;display:block;box-shadow:0 6px 20px rgba(0,0,0,.15)}
#studio .board figcaption{font-size:12px;font-weight:700}
#studio .beats{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
#studio .beat{border:1px solid var(--line);border-radius:12px;padding:10px;display:grid;grid-template-columns:96px 1fr;gap:10px;align-items:start}
#studio .beat canvas{width:96px;aspect-ratio:9/16;border-radius:8px;background:#1a1a1a;display:block}
#studio .beat .bt{font-size:11px;color:var(--mut,#666);font-weight:700}
#studio .beat p{font-size:12.5px;margin:4px 0 6px;line-height:1.35}
#studio .beat select{font-size:11.5px;padding:4px 6px;margin-bottom:4px}
#studio .beat input{font-size:11.5px;padding:5px 7px}
#studio .beat .nr{font-size:11px;margin-top:4px;color:var(--cta,#4f46e5);font-weight:600}
#studio .beat .nr.bad{color:#d97706}
#studio .sw{display:flex;gap:6px;align-items:center;font-size:12px}
#studio .sw span{width:18px;height:18px;border-radius:50%;display:inline-block;box-shadow:inset 0 0 0 1px rgba(0,0,0,.2)}
@media (max-width:900px){#studio .grid2{grid-template-columns:1fr}#studio .board{grid-template-columns:repeat(2,minmax(0,1fr))}#studio .modes{grid-template-columns:1fr}#studio .cols{grid-template-columns:repeat(2,minmax(0,1fr))}}
`; document.head.appendChild(s); })();

const st = document.createElement('div'); st.id = 'studio'; st.setAttribute('role', 'dialog'); st.setAttribute('aria-label', 'Reel Studio'); document.body.appendChild(st);
let stTab = 'pick';
function openStudio(step) { if (!P.clips.length) return toast('Add your clips first'); P.studio = Object.assign(STDEF(), P.studio || {}); P.studio.on = true; if (step) P.studio.step = step; save(); st.classList.add('on'); stRender(); }
function closeStudio() { st.classList.remove('on'); planDirty(); renderAll(); draw(); }
const fontOpts = v => Object.entries(K.FONTS).filter(([, f]) => f.files || f.sty).map(([k, f]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(f.label)}</option>`).join('');
function stRender() {
  const S = P.studio, step = S.step;
  st.innerHTML = `<div class="sthd"><h2>${ic('wand')} Reel Studio</h2><div class="steps"><button data-s="1" class="${step === 1 ? 'on' : ''}">1 · Brand & look</button><button data-s="2" class="${step === 2 ? 'on' : ''}">2 · Style board</button><button data-s="3" class="${step === 3 ? 'on' : ''}" ${S.board ? '' : 'disabled'}>3 · Storyboard</button></div><span style="flex:1"></span><label class="sw" title="Use Reel Studio for this edit"><input type="checkbox" id="stOn" ${S.on ? 'checked' : ''}> Studio on</label><button class="btn ghost" id="stX">${ic('x')}Close</button></div>
    <div class="stbody" id="stBody"></div><div class="stft" id="stFt"></div>`;
  st.querySelectorAll('.steps button').forEach(b => b.onclick = () => { S.step = +b.dataset.s; save(); stRender(); });
  $('#stX').onclick = closeStudio; $('#stOn').onchange = e => { S.on = e.target.checked; save(); planDirty(); toast(S.on ? 'Reel Studio is on for this edit' : 'Reel Studio is off — plain Auto Edit look'); };
  ({ 1: stBrandStep, 2: stBoardStep, 3: stStoryStep })[step]();
}

/* step 1: brand & look */
function stBrandStep() {
  const S = P.studio, b = S.brand, body = $('#stBody');
  const tabs = [['pick', 'Pick it'], ['guide', 'Paste a brand guide'], ['q', 'Answer 4 questions'], ['ref', 'Reference videos'], ['web', 'From a website']];
  body.innerHTML = `<div class="grid2"><div>
    <div class="card"><h3>Your brand</h3><div class="tabs">${tabs.map(([k, n]) => `<button data-t="${k}" class="${stTab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div id="stTabB"></div></div>
    <div class="card"><h3>Fonts & colours</h3><div class="row"><label class="f">Brand name<input type="text" id="bName" value="${esc(b.name || '')}" placeholder="Shown on receipt-style cards"></label><span></span>
      <label class="f">Heading font<select id="bHead">${fontOpts(b.head)}</select></label><label class="f">Body font<select id="bBody">${fontOpts(b.body)}</select></label></div>
      <div class="cols" style="margin-top:10px">${[['bg', 'Card'], ['fg', 'Text'], ['acc', 'Accent'], ['acc2', 'Accent 2']].map(([k, n]) => `<label class="f">${n}<input type="color" data-c="${k}" value="${b[k]}"></label>`).join('')}</div></div></div>
    <div><div class="card"><h3>Editing mode</h3><div class="modes">${RS.MODES.map(([k, n, d]) => `<button class="mode ${S.mode === k ? 'on' : ''}" data-m="${k}"><b>${n}</b><span>${d}</span></button>`).join('')}</div></div>
    <div class="card"><h3>Style</h3><div class="chips">${RS.VARIANTS.map(([k, n]) => `<button data-v="${k}" class="${S.variant === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      ${S.variant === 'custom' ? `<label class="f" style="margin-top:10px">Describe it<input type="text" id="vDesc" value="${esc(S.custom)}" placeholder="e.g. dark neon, chunky type, glass cards"></label>` : `<p class="desc" style="margin:8px 0 0">${{ clean: 'Solid cards in your colours.', paper: 'Paper texture, serif headlines, tape and marker highlights.', depth: 'Headlines sit behind you; glass cards over a blurred frame.', receipt: 'Monospace receipt with dashed lines and a running total.' }[S.variant] || ''}</p>`}</div>
    <div class="card"><h3>Sound & timing</h3>${tog('tSfx', S.sfx, 'Sound effects under your voice')}${tog('tJ', S.jcut, 'J-cuts: your next line starts a beat before the cut')}
      <label class="f" style="margin-top:8px">Loudness<select id="sLoud">${[[-14, '−14 LUFS · Instagram, YouTube'], [-16, '−16 LUFS · softer'], ['', 'Leave as mixed']].map(([v, n]) => `<option value="${v}" ${(S.loud ?? '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div></div></div>`;
  const tb = $('#stTabB');
  if (stTab === 'pick') tb.innerHTML = `<div class="chips">${Object.keys(RS.BRANDS).map(k => `<button data-b="${k}" class="${S.vibe === k ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div><p class="desc" style="margin:8px 0 0">Start from a preset, then fine-tune fonts and colours below.</p>`;
  else if (stTab === 'guide') tb.innerHTML = `<textarea id="gTxt" placeholder="Paste a DESIGN.md, brand guide or any text with your hex colours and font names…"></textarea><button class="btn" id="gGo" style="margin-top:8px">Read it</button>`;
  else if (stTab === 'q') { const a = S.answers; tb.innerHTML = `<div class="row"><label class="f">1. How should it feel?<select id="q1">${[['bold', 'Bold & loud'], ['premium', 'Premium & calm'], ['playful', 'Playful'], ['calm', 'Soft & friendly'], ['tech', 'Techy']].map(([k, n]) => `<option value="${k}" ${a.vibe === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="f">2. Light or dark?<select id="q2">${[['dark', 'Dark'], ['light', 'Light']].map(([k, n]) => `<option value="${k}" ${a.mood === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="f">3. Your pop colour<input type="color" id="q3" value="${a.pop || b.acc}"></label>
    <label class="f">4. How busy?<select id="q4">${RS.MODES.map(([k, n]) => `<option value="${k}" ${S.mode === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><button class="btn" id="qGo" style="margin-top:10px">Use my answers</button>`; }
  else if (stTab === 'ref') tb.innerHTML = `<p class="desc" style="margin:0 0 8px">Add two or three reels whose look you like. I'll take their colours and their cut rhythm.</p><button class="btn" id="rGo">${ic('up')}Choose reference videos</button><input type="file" id="rF" accept="video/*" multiple hidden><div id="rOut" class="desc" style="margin-top:8px"></div>`;
  else tb.innerHTML = `<p class="desc" style="margin:0 0 8px">Most websites don't let another page read them, so this often can't work from the browser. If it fails, open your site, copy its colours or DESIGN.md, and use “Paste a brand guide”.</p><div style="display:flex;gap:8px"><input type="text" id="wUrl" placeholder="https://yourbrand.com"><button class="btn" id="wGo">Read</button></div>`;
  st.querySelectorAll('[data-t]').forEach(x => x.onclick = () => { stTab = x.dataset.t; stBrandStep(); });
  st.querySelectorAll('[data-b]').forEach(x => x.onclick = () => { S.vibe = x.dataset.b; Object.assign(b, RS.BRANDS[S.vibe]); stDone(); });
  const apply = (o, msg) => { const got = Object.keys(o).filter(k => k !== 'base'); Object.assign(b, Object.fromEntries(Object.entries(o).filter(([k]) => k in b))); if (o.base) { S.customBase = o.base; } stDone(); toast(got.length ? msg + ': ' + got.map(k => ({ head: 'heading font', body: 'body font', bg: 'card colour', fg: 'text colour', acc: 'accent', acc2: 'accent 2' }[k] || k)).join(', ') : 'I couldn\'t find colours or font names in that', 3500); };
  if ($('#gGo')) $('#gGo').onclick = () => apply(RS.parseGuide($('#gTxt').value), 'Picked up');
  if ($('#qGo')) $('#qGo').onclick = () => { S.answers = { vibe: $('#q1').value, mood: $('#q2').value, pop: $('#q3').value }; S.vibe = S.answers.vibe; Object.assign(b, RS.fromAnswers(S.answers)); S.mode = $('#q4').value; stDone(); toast('Brand set from your answers'); };
  if ($('#rGo')) { $('#rGo').onclick = () => $('#rF').click(); $('#rF').onchange = async e => { const fs = [...e.target.files].slice(0, 3); if (!fs.length) return; const pal = []; for (const f of fs) pal.push(...await stPalette(f)); if (fs[0]) await analyzeRef(fs[0]); const o = stPick(pal); Object.assign(b, o); stDone(); $('#rOut') && ($('#rOut').textContent = 'Colours taken from your references' + (P.ref ? ` · cut rhythm: a shot every ${P.ref.asl.toFixed(1)}s` : '')); }; }
  if ($('#wGo')) $('#wGo').onclick = async () => { const u = $('#wUrl').value.trim(); if (!u) return; try { const r = await fetch(/^https?:/.test(u) ? u : 'https://' + u); const html = await r.text(); let css = html; for (const m of html.matchAll(/<link[^>]+href="([^"]+\.css[^"]*)"/g)) { try { css += await (await fetch(new URL(m[1], r.url))).text(); } catch (e2) {} } apply(RS.parseGuide(css), 'Read from your site'); } catch (err) { toast('That site won\'t let the browser read it. Paste its colours or DESIGN.md instead.', 4500); stTab = 'guide'; stBrandStep(); } };
  $('#bName').onchange = e => { b.name = e.target.value; save(); }; $('#bHead').onchange = e => { b.head = e.target.value; save(); }; $('#bBody').onchange = e => { b.body = e.target.value; save(); };
  st.querySelectorAll('[data-c]').forEach(x => x.oninput = () => { b[x.dataset.c] = x.value.toUpperCase(); save(); });
  st.querySelectorAll('[data-m]').forEach(x => x.onclick = () => { S.mode = x.dataset.m; S.approved = false; stDone(); });
  st.querySelectorAll('[data-v]').forEach(x => x.onclick = () => { S.variant = x.dataset.v; S.approved = false; stDone(); });
  if ($('#vDesc')) $('#vDesc').onchange = e => { S.custom = e.target.value; const o = RS.describe(S.custom); S.customBase = o.base; delete o.base; Object.assign(b, o); stDone(); toast('Style described: ' + S.customBase + ' base' + (o.acc ? ', accent ' + o.acc : '')); };
  $('#tSfx').onclick = () => { S.sfx = !S.sfx; stDone(); }; $('#tJ').onclick = () => { S.jcut = !S.jcut; stDone(); };
  $('#sLoud').onchange = e => { S.loud = e.target.value === '' ? null : +e.target.value; save(); };
  $('#stFt').innerHTML = `<span class="desc" style="margin-right:auto">Next you'll see your footage in this style before anything is rendered.</span><button class="btn pri" id="toBoard">Build my style board →</button>`;
  $('#toBoard').onclick = () => { S.step = 2; S.board = false; S.approved = false; save(); stRender(); };
}
function stDone() { P.studio.board = false; P.studio.approved = false; save(); planDirty(); stBrandStep(); }
async function stPalette(file) {
  const url = URL.createObjectURL(file), v = document.createElement('video'); v.muted = true; v.src = url; await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 5000); }); const out = [];
  const c = new OffscreenCanvas(40, 72), x = c.getContext('2d', { willReadFrequently: true });
  for (const f of [.15, .4, .65, .9]) { v.currentTime = f * (v.duration || 1); await new Promise(r => { const t = setTimeout(r, 1500); v.onseeked = () => { clearTimeout(t); r(); }; }); x.drawImage(v, 0, 0, 40, 72); const d = x.getImageData(0, 0, 40, 72).data; for (let i = 0; i < d.length; i += 16) out.push([d[i], d[i + 1], d[i + 2]]); }
  v.removeAttribute('src'); URL.revokeObjectURL(url); return out;
}
function stPick(px) {
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase(), sat = c => (Math.max(...c) - Math.min(...c)) / 255, lum = c => (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255;
  const bins = {}; for (const c of px) { const k = c.map(v => v >> 5).join(','); (bins[k] = bins[k] || { n: 0, s: [0, 0, 0] }).n++; bins[k].s = bins[k].s.map((a, i) => a + c[i]); }
  const cs = Object.values(bins).map(b => ({ n: b.n, c: b.s.map(v => v / b.n) })).sort((a, b) => b.n - a.n);
  const vivid = cs.filter(x => sat(x.c) > .35 && lum(x.c) > .2).sort((a, b) => b.n * sat(b.c) - a.n * sat(a.c)), dark = cs.filter(x => lum(x.c) < .25);
  const o = {}; if (vivid[0]) o.acc = hex(vivid[0].c); if (vivid[1]) o.acc2 = hex(vivid[1].c); if (dark[0]) { o.bg = hex(dark[0].c); o.fg = '#FFFFFF'; } return o;
}

/* step 2: style board — your footage in the chosen look */
async function stBoardStep() {
  const S = P.studio; await ensureAnalysed(); planDirty(); const p = plan();
  $('#stBody').innerHTML = `<p class="desc" style="max-width:1100px;margin:0 auto 14px">Here's your own footage in this look — ${RS.MODES.find(m => m[0] === S.mode)[1]}, ${RS.VARIANTS.find(v => v[0] === S.variant)[1]}. Approve it, or go back and change the brand.</p><div class="board" id="brd">${['Hook', 'Captions', 'Card', S.mode === 'showcase' ? 'Motion graphic' : S.mode === 'hifi' ? 'Full-screen title' : 'Floating card'].map(n => `<figure><canvas width="270" height="480"></canvas><figcaption>${n}</figcaption></figure>`).join('')}</div>`;
  $('#stFt').innerHTML = `<button class="btn" id="bBack">← Change brand</button><span style="flex:1"></span><button class="btn pri" id="bOk">Approve the look →</button>`;
  $('#bBack').onclick = () => { S.step = 1; save(); stRender(); }; $('#bOk').onclick = () => { S.board = true; S.step = 3; save(); stRender(); };
  if (!p.segs.length) return; const cvs = [...$$('#brd canvas')], B = stBrand();
  const tCap = (p.words.find(w => w.s > 3) || p.words[0] || { s: 1 }).s + .2, beats = p.beats || [], firstCard = beats.find(b => b.g === 'stat' || b.g === 'list'), firstMode = beats.find(b => b.g !== 'none' && b !== firstCard && b.start > 2.8);
  const sample = (kind) => ({ id: 'smp', type: kind === 'mg' ? 'rs-mg' : 'rs-card', start: 0, end: 2.4, lane: 9, params: Object.assign({}, B, kind === 'mg' ? { text: 'Every line gets its own move', style: 1, y: .34 } : kind === 'title' ? { kind: 'title', text: 'This changes everything', full: true } : kind === 'float' ? { kind: 'stat', big: '3X', text: 'more leads in 30 days', full: false } : { kind: 'stat', big: '87%', text: 'of people skip the first 3 seconds', full: S.mode !== 'lofi' }) });
  const shots = [{ t: .9 }, { t: Math.min(tCap, p.D - .1) }, firstCard ? { t: Math.min(firstCard.start + 1.2, p.D - .1) } : { t: Math.min(4, p.D - .1), extra: sample('stat'), et: 1.3 }, firstMode ? { t: Math.min(firstMode.start + (firstMode.g === 'mg' ? .9 : 1.1), p.D - .1) } : { t: Math.min(6, p.D - .1), extra: sample(S.mode === 'showcase' ? 'mg' : S.mode === 'hifi' ? 'title' : 'float'), et: 1.1 }];
  const oc = document.createElement('canvas'), [W, H] = R.ASPECTS[P.s.aspect]; oc.width = W; oc.height = H; const E2 = new R.Engine(oc); const vids = {};
  for (let i = 0; i < shots.length; i++) { const sh = shots[i]; await stFrame(E2, sh.t, vids, sh.extra, sh.et); cvs[i].getContext('2d').drawImage(oc, 0, 0, cvs[i].width, cvs[i].height); }
  for (const v of Object.values(vids)) v.removeAttribute('src');
}
async function stFrame(E2, t, vids, extra, et) {
  const p = plan(), g = segAt(t); let el = MED[g.c.id]?.el; if (!el) return;
  if (g.c.type === 'video') { el = vids[g.c.id] || (vids[g.c.id] = Object.assign(document.createElement('video'), { muted: true, preload: 'auto', src: MED[g.c.id].url })); if (el.readyState < 2) await new Promise(r => { el.onloadeddata = r; el.onerror = r; setTimeout(r, 5000); }); el.currentTime = g.in + (t - g.start); await new Promise(r => { const tm = setTimeout(r, 1500); el.onseeked = () => { clearTimeout(tm); r(); }; }); }
  const fx = extra ? [...p.fx.filter(f => !(t >= f.start && t < f.end && f.lane >= 6)), Object.assign({}, extra, { start: t - et, end: t - et + extra.end })] : p.fx;
  const needM = fx.some(f => (f.ai ? usesPerson(f.type) : R.FX[f.type]?.mask) && t >= f.start && t < f.end), mk = needM ? await stSeg(el) : null;
  E2.project = Object.assign(R.Engine.blank(), { duration: p.D, fps: 30, accent: P.studio.brand.acc, words: p.words, fx }); E2.render(t, el, mk, null, placeFor(g, t));
}

/* step 3: storyboard — every beat before anything renders */
const NOTE_RULES = [
  [/\b(no|remove|drop|without)\b.*\b(card|graphic|text|title)\b/, o => { o.g = 'none'; return 'no graphic'; }],
  [/\b(number|stat|data)\b.*\bcard\b|\bdata card\b/, o => { o.g = 'stat'; return 'number card'; }],
  [/\blist\b/, o => { o.g = 'list'; return 'list card'; }], [/\bquote\b/, o => { o.g = 'quote'; return 'quote card'; }],
  [/\btitle\b|\bheadline\b/, o => { o.g = 'title'; return 'title card'; }], [/\bbehind\b/, o => { o.g = 'behind'; return 'text behind you'; }],
  [/\b(motion|animate|animation|graphic)\b/, o => { o.g = 'mg'; return 'motion graphic'; }],
  [/\btypewriter|typing\b/, o => { o.g = 'mg'; o.mg = 3; return 'typewriter move'; }], [/\bmarker|highlight\b/, o => { o.g = 'mg'; o.mg = 2; return 'marker move'; }], [/\bticker|scroll\b/, o => { o.g = 'mg'; o.mg = 5; return 'ticker move'; }], [/\bpunch|one word\b/, o => { o.g = 'mg'; o.mg = 4; return 'word punch'; }],
  [/\b(no|without|mute)\b.*\b(sound|sfx|whoosh|effect)\b|\bsilent\b/, o => { o.sfx = 'none'; return 'no sound'; }],
  [/\b(whoosh|pop|click|ding|riser|boom|tick)\b/, (o, m) => { o.sfx = m[1].replace('tick', 'tick'); return m[1] + ' sound'; }],
  [/\b(slower|longer|hold)\b/, o => { o.dur = (o.dur || 0) + .7; return 'holds longer'; }], [/\b(faster|shorter|quicker|snappier)\b/, o => { o.dur = (o.dur || 0) - .6; return 'shorter'; }],
  [/\b(zoom|punch in|closer)\b/, o => { o.zoom = true; return 'punch-in zoom'; }],
  [/\b(red|pink|yellow|orange|green|blue|purple|gold|teal|white|lime|mint)\b/, (o, m) => { o.acc = { red: '#FF3B30', pink: '#FF3D7F', yellow: '#FFD60A', orange: '#FF7A1A', green: '#22C55E', blue: '#3B82F6', purple: '#8B5CF6', gold: '#C9A86A', teal: '#14B8A6', white: '#FFFFFF', lime: '#B6F23F', mint: '#7EE7C7' }[m[1]]; return m[1] + ' accent'; }],
];
function stApplyNote(o, note) { const t = String(note || '').toLowerCase(), did = []; if (!t.trim()) return did; for (const [re, fn] of NOTE_RULES) { const m = t.match(re); if (m) did.push(fn(o, m)); } if (/\b(cut|delete|remove)\b.*\b(this|line|it|beat)\b|^cut$/.test(t)) did.push('cut'); return did; }
function stStoryStep() {
  const S = P.studio; planDirty(); const p = plan(), beats = p.beats || [];
  const gOpts = v => RS.GRAPHICS.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join(''), sOpts = v => [['', 'Auto sound'], ...RS.SFX].map(([k, n]) => `<option value="${k}" ${k === (v || '') ? 'selected' : ''}>${n}</option>`).join('');
  const mOpts = v => RS.MG.map((n, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${n}</option>`).join(''), tOpts = v => RS.TRANS.filter(k => R.FX[k]).map(k => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(R.FX[k].name)}</option>`).join('');
  $('#stBody').innerHTML = beats.length ? `<p class="desc" style="margin:0 0 12px">${beats.length} beats · ${fmt(p.D)}. Change a beat's graphic or sound, or write a note in plain words (“no card here”, “make it a list”, “whoosh”, “hold longer”, “red”, “cut this”). Nothing renders until you approve.</p><div class="beats" id="bts">${beats.map(b => { const o = S.beats[b.key] || {}; return `<div class="beat" data-k="${b.key}"><canvas width="108" height="192"></canvas><div><div class="bt">${fmt(b.s)} – ${fmt(b.e)} · ${b.g === 'none' ? 'captions only' : RS.GRAPHICS.find(x => x[0] === b.g)?.[1]}${b.sfx.length ? ' · ' + [...new Set(b.sfx.map(x => x.type))].join(', ') : ''}</div><p>${esc(b.text)}</p>
      <select data-f="g" aria-label="Graphic">${gOpts(o.g || '').replace('<option value="none"', `<option value="" ${o.g ? '' : 'selected'}>Auto: ${RS.GRAPHICS.find(x => x[0] === b.g)?.[1]}</option><option value="none"`)}</select>
      <select data-f="sfx" aria-label="Sound">${sOpts(o.sfx)}</select>${b.g === 'mg' ? `<select data-f="mg" aria-label="Motion">${mOpts(o.mg ?? (b.i % 8))}</select>` : ''}${S.mode === 'showcase' && b.tr ? `<select data-f="tr" aria-label="Transition">${tOpts(o.tr || b.tr)}</select>` : ''}
      <input type="text" data-f="note" placeholder="Note for this beat…" value="${esc(o.note || '')}">${o.noteDid ? `<div class="nr ${o.noteDid === '?' ? 'bad' : ''}">${o.noteDid === '?' ? 'I didn\'t catch that — try “no card”, “list”, “whoosh”, “longer”, “red”, “cut this”' : '✓ ' + esc(o.noteDid)}</div>` : ''}</div></div>`; }).join('')}</div>` : '<p class="desc">No speech found yet — add a talking clip, then come back.</p>';
  $('#stFt').innerHTML = `<button class="btn" id="bBack2">← Style board</button><span class="desc" style="margin-right:auto">${S.approved ? '✓ Approved' : 'Not approved yet'}</span><button class="btn" id="bPrev">Preview in the editor</button><button class="btn pri" id="bAppr">Approve & render</button>`;
  $('#bBack2').onclick = () => { S.step = 2; save(); stRender(); }; $('#bPrev').onclick = () => { closeStudio(); seek(0); };
  $('#bAppr').onclick = async () => { S.approved = true; save(); closeStudio(); makeVersion('Reel Studio · ' + RS.MODES.find(m => m[0] === S.mode)[1] + ' · ' + RS.VARIANTS.find(v => v[0] === S.variant)[1]); await exportVersion(); };
  const set = (k, fn) => { const o = S.beats[k] = S.beats[k] || {}; fn(o); S.approved = false; save(); planDirty(); stStoryStep(); };
  st.querySelectorAll('.beat').forEach(card => { const k = card.dataset.k, b = beats.find(x => x.key === k);
    card.querySelectorAll('select').forEach(s => s.onchange = () => set(k, o => { const f = s.dataset.f, v = s.value; if (f === 'mg') o.mg = +v; else if (v === '') delete o[f]; else o[f] = v; }));
    const ni = card.querySelector('[data-f=note]'); ni.onchange = () => { const txt = ni.value; set(k, o => { o.note = txt; const did = stApplyNote(o, txt); if (did.includes('cut')) { for (const w of b.words) (P.manual[w.clip] = P.manual[w.clip] || {})[w.i] = true; toast('Line cut — it’s gone from the edit', 3000); } o.noteDid = txt.trim() ? (did.length ? did.join(', ') : '?') : ''; }); }; });
  // thumbnails, nearest first
  const oc = document.createElement('canvas'), [W, H] = R.ASPECTS[P.s.aspect]; oc.width = W; oc.height = H; const E2 = new R.Engine(oc), vids = {};
  let chain = Promise.resolve(); rsLazy(st.querySelectorAll('.beat'), card => { chain = chain.then(async () => { if (!card.isConnected) return; const b = beats.find(x => x.key === card.dataset.k); if (!b) return; const t = Math.min(p.D - .05, b.g === 'none' ? (b.s + b.e) / 2 : b.start + Math.min(1.1, (b.end - b.start) * .6)); await stFrame(E2, t, vids); const c = card.querySelector('canvas'); c.getContext('2d').drawImage(oc, 0, 0, c.width, c.height); }); });
}

/* ---------- entry points ---------- */
/* Reel Studio's screens stay in the code for its engine, but Claude now drives the edit from the chat. */

/* ================= Director: describe it → first cut → direct it → export ================= */
const DRDEF = () => ({ on: false, step: 1, prompt: '', len: 30, mood: 'auto', vo: false, voice: 'af_heart', broll: true, scenes: [], mode: 'speech', approved: false, voId: null, voDur: 0, voWords: [], picks: {}, moments: null, subject: '' });
P.director = Object.assign(DRDEF(), P.director || {});
const voEl = new Audio(); let voURL = '';
async function dirVoLoad() { const D = P.director; if (!D.voId) return null; if (!MED[D.voId]) { const b = await DB.get(D.voId).catch(() => null); if (!b) return null; MED[D.voId] = { url: URL.createObjectURL(b), blob: b, ready: true }; } if (voURL !== MED[D.voId].url) { voURL = MED[D.voId].url; voEl.src = voURL; } return MED[D.voId]; }
function dirVoPlay(t) { const D = P.director; if (!D?.on || !D.voId || D.mode !== 'scenes') return; dirVoLoad().then(m => { if (!m || !playing) return; try { voEl.currentTime = t; } catch (e) {} voEl.play().catch(() => {}); }); }
function dirVoPause() { voEl.pause(); }

/* plan decoration for prompt-built scenes and web B-roll */
function directorDecorate(p) {
  const D = P.director, B = typeof stBrand === 'function' ? stBrand() : { head: 'Anton', body: 'Inter', bg: '#101014', fg: '#FFFFFF', acc: '#FFD60A', acc2: '#5BD6F5', v: 'clean' };
  if (D.mode === 'speech') { // web B-roll over the talking head
    for (const [k, pk] of Object.entries(D.picks || {})) { const b = (p.beats || []).find(x => x.key === k) || dirBeatAt(p, pk.t); if (!b || !pk.url) continue; const s0 = b.s ?? b.start, e0 = Math.min(p.D, s0 + Math.min(2.6, Math.max(1.4, (b.e ?? b.end) - s0))); p.fx.push({ id: 'br' + k, type: 'dr-pic', start: s0, end: e0, lane: 4, params: { src: pk.url, mode: 'full', credit: pk.credit || '', dim: 0 } }); }
    return;
  }
  // scenes built from the prompt: one backdrop clip, everything else is graphics
  const mat = DR.materialOf(D.prompt); p.fx = p.fx.filter(f => f.id !== 'hook' && !String(f.id).startsWith('cap'));
  p.fx.push({ id: 'dbg', type: 'dr-bg', start: 0, end: p.D, lane: 0, params: { a: B.bg, b: mix(B.bg, B.acc2, .35), c: B.acc } });
  const sfx = []; let t = 0;
  D.scenes.forEach((s, i) => {
    const st = t, en = Math.min(p.D, t + s.dur); t = en; const P2 = Object.assign({}, B);
    if (s.broll?.url) p.fx.push({ id: 'dp' + i, type: 'dr-pic', start: st, end: en, lane: 1, params: { src: s.broll.url, mode: 'full', credit: s.broll.credit || '' } });
    if (s.kind === 'shot' && s.shot && MED[s.shot]) p.fx.push({ id: 'ds' + i, type: 'dr-pic', start: st, end: en, lane: 2, params: { src: MED[s.shot].url, mode: (P.clips.find(c => c.id === s.shot)?.h || 0) > (P.clips.find(c => c.id === s.shot)?.w || 1) * 1.3 ? 'phone' : 'card' } });
    if (s.kind === 'title') { if (mat || i === 0 && /title/i.test(D.prompt)) p.fx.push({ id: 'dt' + i, type: 'dr-title', start: st, end: en, lane: 6, params: { text: s.text, mat: mat || 'chrome', font: B.head, y: .42, acc: B.acc } }); else p.fx.push({ id: 'dt' + i, type: 'rs-mg', start: st, end: en, lane: 6, params: Object.assign(P2, { text: s.text, style: [1, 0, 2, 6, 7, 3][i % 6], y: .42 }) }); }
    else if (s.kind === 'stat') p.fx.push({ id: 'dt' + i, type: 'rs-card', start: st, end: en, lane: 6, params: Object.assign(P2, { kind: 'stat', big: s.big || '', text: s.label || s.text, full: !s.broll?.url }) });
    else if (s.kind === 'list') p.fx.push({ id: 'dt' + i, type: 'rs-card', start: st, end: en, lane: 6, params: Object.assign(P2, { kind: 'list', text: s.text, items: (s.items || []).join(' | '), full: true }) });
    else if (s.kind === 'quote') p.fx.push({ id: 'dt' + i, type: 'rs-card', start: st, end: en, lane: 6, params: Object.assign(P2, { kind: 'quote', text: s.text, full: true }) });
    else if (s.kind === 'shot' && s.text) p.fx.push({ id: 'dt' + i, type: 'rs-mg', start: st + .2, end: en, lane: 6, params: Object.assign(P2, { text: s.text, style: 2, y: .86 }) });
    else if (s.kind === 'cta') p.fx.push({ id: 'dt' + i, type: 'dr-cta', start: st, end: en, lane: 6, params: { text: s.text, sub: s.sub || D.subject, font: B.head, fg: B.fg, acc: B.acc } });
    if (i > 0) { const tr = RS.TRANS[i % RS.TRANS.length]; if (R.FX[tr]) p.fx.push({ id: 'dtr' + i, type: tr, start: Math.max(0, st - .25), end: st + .25, lane: 7, params: {} }); sfx.push({ t: Math.max(0, st - .2), type: 'whoosh' }); }
    if (s.kind === 'stat') sfx.push({ t: st + .15, type: 'tick' }, { t: st + .85, type: 'ding' }); if (s.kind === 'list') (s.items || []).forEach((_, j) => sfx.push({ t: st + .15 + j * .22, type: 'click' })); if (s.kind === 'cta') sfx.push({ t: st + .3, type: 'pop' });
  });
  if (D.vo && D.voWords?.length) { p.words = D.voWords; p.fx.push({ id: 'cap', type: 'rs-words', start: 0, end: p.D, lane: 8, params: Object.assign({}, B, { y: .8, size: .8, n: 3 }) }); }
  p.sfx = sfx.filter(x => x.t < p.D - .05);
}
function mix(a, b, k) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), c = s => [(s >> 16) & 255, (s >> 8) & 255, s & 255], x = c(pa), y = c(pb); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
function dirBeatAt(p, t) { return (p.beats || []).find(b => t >= b.s && t < b.e); }
async function dirAudio(p) {
  const D = P.director, out = []; if (!D.on) return out;
  if (D.mode === 'scenes') { if (D.vo && D.voId) { const m = await dirVoLoad(); if (m) { if (m.ab === undefined) { try { m.ab = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await m.blob.arrayBuffer()); } catch (e) { m.ab = null; } } if (m.ab) out.push({ start: 0, in: 0, out: Math.min(m.ab.duration, p.D), speed: 1, volume: 1, track: 'video', buf: m.ab }); } }
    if (P.studio?.sfx !== false && p.sfx?.length) for (const s of p.sfx) out.push({ track: 'sfx', start: s.t, buf: await sfxBuf(s.type), volume: .4 }); }
  return out;
}

/* building */
function dirSpeech() { return P.clips.some(c => !c.off && !c.asShot && !c.backdrop && c.type === 'video' && (c.words || []).length > 3); }
async function dirBackdrop(len) {
  let c = P.clips.find(x => x.backdrop); const B = typeof stBrand === 'function' ? stBrand() : { bg: '#101014' };
  if (!c) { const [W, H] = R.ASPECTS[P.s.aspect], cv = Object.assign(document.createElement('canvas'), { width: W / 4, height: H / 4 }), x = cv.getContext('2d'); x.fillStyle = B.bg; x.fillRect(0, 0, cv.width, cv.height); const blob = await new Promise(r => cv.toBlob(r, 'image/png')); const n0 = P.clips.length; await addClips([new File([blob], 'Director backdrop.png', { type: 'image/png' })]); c = P.clips[n0]; if (!c) return null; c.backdrop = true; }
  c.dur = +len.toFixed(2); P.clips = [c, ...P.clips.filter(x => x !== c)]; return c;
}
async function dirScore(D, len, mood) {
  busy('Writing the music…', .2); const buf = await DR.score({ mood, D: len, seed: (Date.now() & 0xffff) }); const blob = DR.wav(buf), id = 'm' + uid(), name = `Score — ${DR.MOODS[mood].label} ${Math.round(len)}s.wav`;
  await DB.put(id, blob); MED[id] = { url: URL.createObjectURL(blob), blob, ready: true }; P.music = { id, name, generated: true, mood, len }; busy(null); return name;
}
async function dirBroll(queries, n) { const out = []; for (const q of queries) { try { const r = await DR.brollSearch(q, 8); const pick = r.find(x => (x.w || 1) >= (x.h || 1) * .5) || r[0]; if (pick) out.push(Object.assign(pick, { q })); } catch (e) { console.warn(e); break; } if (out.length >= n) break; } await DR.preload(out.map(x => x.url)); return out; }
async function dirBuild() {
  const D = P.director; D.on = true; D.approved = false; const prompt = D.prompt.trim(); if (!prompt) return toast('Describe the video first');
  const mood = D.mood === 'auto' ? DR.moodFromText(prompt) : D.mood; D.subject = DR.subjectOf(prompt);
  busy('Reading your footage…', 0); try { if (P.clips.length) await ensureAnalysed(); } finally { busy(null); }
  const notes = [];
  if (dirSpeech()) {
    D.mode = 'speech'; P.clips.forEach(c => { if (c.backdrop) c.off = true; });
    const r = interpret(prompt); P.studio = Object.assign(STDEF(), P.studio || {}); P.studio.on = true;
    P.studio.mode = /(showcase|motion|each line|every line)/i.test(prompt) ? 'showcase' : /(launch|product|demo|explainer|data|saas|dashboard|produced|hi-?fi)/i.test(prompt) ? 'hifi' : 'lofi'; P.studio.board = true; P.studio.approved = false;
    if (/\b\d{1,3}\s*(s|sec|second)/i.test(prompt)) { P.s.maxLen = DR.lengthOf(prompt, 30); }
    planDirty(); let p = plan(); notes.push(`Cut your talking clips${r.did?.length ? ' (' + r.did.join(', ') + ')' : ''}`, `Reel Studio look: ${RS.MODES.find(m => m[0] === P.studio.mode)[1]}`);
    if (D.broll) { busy('Finding B-roll on the web…', .3); const bs = (p.beats || []).filter(b => b.s > 2.5 && b.e - b.s > .9), cand = [...bs.filter(b => b.g === 'none'), ...bs.filter(b => b.g !== 'none' && b.g !== 'stat' && b.g !== 'list')]; const pickB = []; for (const b of cand.sort((x, y) => x.s - y.s)) { if (pickB.every(x => Math.abs(x.s - b.s) > 3)) pickB.push(b); if (pickB.length >= 4) break; } D.picks = {}; const found = await dirBroll(pickB.map(b => DR.brollQueries(b.text)[0] || D.subject), pickB.length); found.forEach((f, i) => { const b = pickB[i]; if (b) D.picks[b.key] = { url: f.url, credit: f.credit, q: f.q, t: b.s }; }); busy(null); if (found.length) notes.push(`${found.length} B-roll shots from the web (openly licensed, credited)`); else notes.push('No B-roll found right now'); }
    planDirty(); p = plan(); notes.push('Music: ' + await dirScore(D, p.D, mood)); P.s.music = .16;
  } else {
    D.mode = 'scenes'; const len = DR.lengthOf(prompt, D.len), shots = P.clips.filter(c => c.type === 'image' && !c.backdrop); shots.forEach(c => c.asShot = true); P.clips.filter(c => c.type === 'video').forEach(c => c.asShot = true);
    const sc = DR.writeScript(prompt, len, shots.map(c => ({ id: c.id }))); D.scenes = sc.scenes; D.subject = sc.subject;
    if (D.broll) { busy('Finding B-roll on the web…', .3); const tgt = D.scenes.filter(s => s.kind === 'title' || s.kind === 'quote').slice(0, 3); const pq = DR.brollQueries(prompt), found = await dirBroll(tgt.map((s, i) => i === 0 ? (pq[0] || D.subject) : (DR.brollQueries(s.text)[0] || pq[i] || pq[0] || D.subject)), tgt.length); found.forEach((f, i) => tgt[i].broll = { url: f.url, credit: f.credit, q: f.q }); busy(null); if (found.length) notes.push(`${found.length} B-roll shots from the web`); }
    if (D.vo) notes.push(await dirVoice(D)); else { D.voId = null; D.voWords = []; }
    const total = D.scenes.reduce((a, s) => a + s.dur, 0); await dirBackdrop(total); P.studio = Object.assign(STDEF(), P.studio || {}); P.studio.on = false;
    notes.push(`${D.scenes.length} scenes · ${fmt(total)}`); notes.push('Music: ' + await dirScore(D, total, mood)); P.s.music = D.vo ? .3 : .6; P.s.duck = true;
  }
  save(); planDirty(); makeVersion('Director: ' + prompt.slice(0, 60)); renderAll(); seek(0);
  say('ed', `First cut ready from “${prompt}”.\n• ${notes.join('\n• ')}\nPlay it, then direct it: change scenes in Director, or type changes here.`);
}
async function dirVoice(D) {
  const lines = DR.voiceLines(D.scenes); busy('Loading the voice (about 90 MB, first time only)…', 0);
  try {
    const parts = await DR.tts(lines, D.voice, (f, i, n) => busy(i ? `Recording line ${i} of ${n}…` : 'Loading the voice (about 90 MB, first time only)…', i ? i / n : f));
    const sr = (parts.find(Boolean) || { sr: 24000 }).sr, words = [];
    D.scenes.forEach((s, i) => { const a = parts[i], len = a ? a.pcm.length / sr : 0; s.dur = +Math.max(s.kind === 'shot' ? 2.4 : 1.6, len + .45).toFixed(2); });
    let total = D.scenes.reduce((x, s) => x + s.dur, 0); const want = DR.lengthOf(D.prompt, D.len); if (total < want * .9) { const add = (want - total) / D.scenes.length; D.scenes.forEach(s => s.dur = +(s.dur + add).toFixed(2)); total = D.scenes.reduce((x, s) => x + s.dur, 0); }
    const N = Math.ceil(total * sr), pcm = new Float32Array(N); let t = 0;
    D.scenes.forEach((s, i) => { const a = parts[i]; if (a) { const len = a.pcm.length / sr, o = Math.round((t + .1) * sr); pcm.set(a.pcm.subarray(0, Math.max(0, Math.min(a.pcm.length, N - o))), o);
      const ws = lines[i].split(/\s+/).filter(Boolean), chars = ws.reduce((x, w) => x + w.length + 1, 0); let c0 = 0; ws.forEach(w => { words.push({ w, s: +(t + .1 + c0 / chars * len).toFixed(3), e: +(t + .1 + (c0 + w.length) / chars * len).toFixed(3) }); c0 += w.length + 1; }); }
      t += s.dur; });
    const ab = new AudioBuffer({ length: N, numberOfChannels: 1, sampleRate: sr }); ab.copyToChannel(pcm, 0); const blob = DR.wav(ab), id = 'v' + uid(); await DB.put(id, blob); MED[id] = { url: URL.createObjectURL(blob), blob, ready: true }; D.voId = id; D.voWords = words; D.voDur = total;
    return `Voiceover recorded on your device (${DR.VOICES.find(v => v[0] === D.voice)?.[1] || D.voice})`;
  } catch (e) { console.error(e); D.vo = false; D.voId = null; D.voWords = []; return 'Voiceover could not load here (' + e.message.slice(0, 60) + ') — made it without narration'; } finally { busy(null); }
}

/* timeline for editing apps */
function dirNLE(kind) {
  const p = plan(); if (!p.segs.length) return toast('Nothing to export yet'); const [W, H] = R.ASPECTS[P.s.aspect];
  const segs = p.segs.map(g => ({ name: g.c.name, start: g.start, in: g.in, out: g.out, type: g.c.type, mediaDur: g.c.type === 'image' ? Math.max(g.out, 3600) : (g.c.dur || g.out) }));
  if (kind === 'edl') dl(new Blob([DR.edl(segs, { fps: 30, title: P.name })], { type: 'text/plain' }), slug() + '.edl'); else dl(new Blob([DR.fcpxml(segs, { fps: 30, W, H, title: P.name })], { type: 'application/xml' }), slug() + '.fcpxml');
  toast(kind === 'edl' ? 'EDL saved — import it in Premiere Pro or DaVinci Resolve, then relink to your clips' : 'FCPXML saved — open it in Final Cut Pro or DaVinci Resolve; keep it next to a “sources” folder with your clips', 5000);
}

/* best moments from long recordings */
function dirMoments() { const out = []; for (const c of P.clips) { if (c.type !== 'video' || !(c.words || []).length) continue; for (const m of DR.bestMoments(c.words, { min: 20, max: 60, n: 4 })) out.push(Object.assign(m, { clip: c.id, name: c.name })); } return out.sort((a, b) => b.score - a.score).slice(0, 6); }
function dirUseMoment(m) { for (const c of P.clips) { if (c.type !== 'video') continue; if (c.id !== m.clip) { c.off = true; continue; } c.off = false; const man = P.manual[c.id] = {}; (c.words || []).forEach((w, i) => { if (i < m.i0 || i > m.i1) man[i] = true; }); } P.s.maxLen = 0; save(); planDirty(); makeVersion('Best moment: ' + m.hook.slice(0, 50)); renderAll(); seek(0); say('ed', `Clipped the moment at ${fmt(m.s)}–${fmt(m.e)} from ${m.name}: “${m.hook.slice(0, 90)}…”. Say “back to the full recording” to undo.`); }
function dirFull() { for (const c of P.clips) { if (c.type === 'video' && !c.backdrop) c.off = false; P.manual[c.id] = {}; } save(); planDirty(); makeVersion('Full recording'); renderAll(); seek(0); }

/* UI */
(function css() { const src = document.getElementById('stCss'); if (!src) return; const s = document.createElement('style'); s.textContent = src.textContent.replaceAll('#studio', '#director') + `
#director .dex{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}#director .dex button{all:unset;cursor:pointer;font-size:12px;padding:6px 10px;border-radius:99px;border:1px solid var(--line)}#director .dex button:hover{border-color:var(--cta,#4f46e5)}
#director textarea.big{min-height:110px;font:15px/1.5 inherit;font-family:inherit}
#director .scn{display:grid;grid-template-columns:110px 1fr;gap:12px;border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:10px}
#director .scn .th{width:110px;aspect-ratio:9/16;border-radius:8px;background:#111 center/cover;position:relative}
#director .scn .f2{display:grid;grid-template-columns:120px 1fr 80px;gap:8px;align-items:center}
#director .mom{border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:8px;display:flex;gap:10px;align-items:center}
#director .mom p{margin:0;font-size:12.5px;flex:1}
#director .brg{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:8px}#director .brg img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;cursor:pointer;border:2px solid transparent}#director .brg img:hover{border-color:var(--cta,#4f46e5)}
`; document.head.appendChild(s); })();
const dv = document.createElement('div'); dv.id = 'director'; dv.setAttribute('role', 'dialog'); dv.setAttribute('aria-label', 'Director'); document.body.appendChild(dv);
const DEX = ['Make a 30-second launch video for our new dashboard', 'Turn my product demo into a launch video', 'Make this vertical for Reels and add captions', 'Chrome title for our launch', 'Make the intro faster and add captions', '15 second hype ad for my coaching program'];
function openDirector(step, prompt) { P.director = Object.assign(DRDEF(), P.director || {}); if (step) P.director.step = step; if (prompt) P.director.prompt = prompt; dv.classList.add('on'); drRender(); }
function closeDirector() { dv.classList.remove('on'); planDirty(); renderAll(); draw(); }
function drRender() {
  const D = P.director, s = D.step, hasScenes = D.mode === 'scenes' && D.scenes.length;
  dv.innerHTML = `<div class="sthd"><h2>${ic('film')} Director</h2><div class="steps"><button data-s="1" class="${s === 1 ? 'on' : ''}">1 · Describe it</button><button data-s="2" class="${s === 2 ? 'on' : ''}" ${hasScenes ? '' : 'disabled'}>2 · Direct the scenes</button><button data-s="3" class="${s === 3 ? 'on' : ''}">3 · Export & share</button></div><span style="flex:1"></span><button class="btn ghost" id="drX">${ic('x')}Close</button></div><div class="stbody" id="drBody"></div><div class="stft" id="drFt"></div>`;
  dv.querySelectorAll('.steps button').forEach(b => b.onclick = () => { D.step = +b.dataset.s; save(); drRender(); }); $('#drX').onclick = closeDirector;
  ({ 1: drDescribe, 2: drScenes, 3: drExport })[s]();
}
function drDescribe() {
  const D = P.director, speech = dirSpeech(), pics = P.clips.filter(c => c.type === 'image' && !c.backdrop).length, long = P.clips.reduce((a, c) => a + (c.type === 'video' ? c.dur || 0 : 0), 0) > 90;
  $('#drBody').innerHTML = `<div class="grid2"><div><div class="card"><h3>Describe the video you want</h3><textarea class="big" id="drP" placeholder="e.g. Make a 30-second launch video for our new dashboard">${esc(D.prompt)}</textarea><div class="dex">${DEX.map(x => `<button>${esc(x)}</button>`).join('')}</div>
      <p class="desc" style="margin:0">${speech ? `I'll use your ${P.clips.filter(c => c.type === 'video' && (c.words || []).length).length} talking clip(s): cut dead air, fillers and retakes, caption it, add graphics, B-roll and a score.` : pics ? `No talking clips, so I'll build scenes from your prompt and your ${pics} picture(s), with motion graphics and music.` : 'No footage yet — I\'ll build it from your prompt: titles, cards, web B-roll, music. Drop screenshots on the left to feature your product.'}</p></div>
    ${long && speech ? `<div class="card"><h3>Long recording? Find the best moments</h3><p class="desc" style="margin:0 0 8px">For podcasts and long takes: I'll score every 20–60 second stretch for hooks, numbers and complete thoughts.</p><button class="btn" id="drMom">Find best moments</button><div id="drMomL" style="margin-top:10px"></div></div>` : ''}</div>
    <div><div class="card"><h3>Options</h3><label class="f">Length (without your own footage)<select id="drLen">${[15, 30, 45, 60].map(v => `<option value="${v}" ${D.len === v ? 'selected' : ''}>${v} seconds</option>`).join('')}</select></label>
      <label class="f" style="margin-top:10px">Music<select id="drMood"><option value="auto">Match the prompt</option>${Object.entries(DR.MOODS).map(([k, m]) => `<option value="${k}" ${D.mood === k ? 'selected' : ''}>${m.label}</option>`).join('')}</select></label>
      <div style="margin-top:10px">${tog('drBr', D.broll, 'B-roll from the web (openly licensed, credited)')}${tog('drVo', D.vo, 'Voiceover on your device (no footage mode)')}</div>
      ${D.vo ? `<label class="f">Voice<select id="drVoice">${DR.VOICES.map(([k, n]) => `<option value="${k}" ${D.voice === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label><p class="desc" style="margin:6px 0 0">Downloads a free voice model (~90 MB) the first time, then runs offline.</p>` : ''}
      <p class="desc" style="margin:10px 0 0">Look and fonts come from Reel Studio's brand. <a href="#" id="drLook">Change the look</a></p></div></div></div>`;
  $('#drFt').innerHTML = `<span class="desc" style="margin-right:auto">After the first cut you direct it in chat, in the scene list, or with comments on the preview.</span><button class="btn pri" id="drGo">${ic('wand')}Build the first cut</button>`;
  $('#drP').oninput = e => { D.prompt = e.target.value; }; $('#drP').onchange = () => save();
  dv.querySelectorAll('.dex button').forEach(b => b.onclick = () => { D.prompt = b.textContent; save(); drDescribe(); });
  $('#drLen').onchange = e => { D.len = +e.target.value; save(); }; $('#drMood').onchange = e => { D.mood = e.target.value; save(); };
  $('#drBr').onclick = () => { D.broll = !D.broll; save(); drDescribe(); }; $('#drVo').onclick = () => { D.vo = !D.vo; save(); drDescribe(); }; if ($('#drVoice')) $('#drVoice').onchange = e => { D.voice = e.target.value; save(); };
  $('#drLook').onclick = e => { e.preventDefault(); dv.classList.remove('on'); openStudio(1); };
  if ($('#drMom')) $('#drMom').onclick = async () => { await ensureAnalysed(); const ms = dirMoments(); $('#drMomL').innerHTML = ms.length ? ms.map((m, i) => `<div class="mom"><b>${fmt(m.s)}</b><p>“${esc(m.hook.slice(0, 110))}”<br><span class="desc">${Math.round(m.e - m.s)}s · ${esc(m.name)}</span></p><button class="btn sm" data-m="${i}">Use this</button></div>`).join('') : '<p class="desc">No clear moments found.</p>'; $('#drMomL').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { dv.classList.remove('on'); dirUseMoment(ms[+b.dataset.m]); }); };
  $('#drGo').onclick = async () => { if (!D.prompt.trim()) return toast('Describe the video first'); dv.classList.remove('on'); try { await dirBuild(); } catch (e) { console.error(e); busy(null); toast('Director hit a problem: ' + e.message, 5000); } if (P.director.mode === 'scenes') { P.director.step = 2; } };
}
function drScenes() {
  const D = P.director, kinds = [['title', 'Title'], ['stat', 'Number card'], ['list', 'List'], ['quote', 'Quote'], ['shot', 'Screenshot'], ['cta', 'Call to action']], shots = P.clips.filter(c => c.type === 'image' && !c.backdrop);
  $('#drBody').innerHTML = `<p class="desc" style="margin:0 0 12px">${D.scenes.length} scenes · ${fmt(D.scenes.reduce((a, s) => a + s.dur, 0))}. Edit the words, the type of scene, its length and its B-roll. Nothing renders until you approve.</p>${D.scenes.map((s, i) => `<div class="scn" data-i="${i}"><div class="th" style="background-image:url('${s.broll?.url || (s.shot && MED[s.shot]?.url) || ''}')"></div><div>
    <div class="f2"><select data-f="kind">${kinds.map(([k, n]) => `<option value="${k}" ${s.kind === k ? 'selected' : ''}>${n}</option>`).join('')}</select><input type="text" data-f="text" value="${esc(s.text)}" placeholder="Words on screen"><input type="number" data-f="dur" min="1" max="15" step=".1" value="${s.dur}" title="Seconds"></div>
    ${s.kind === 'stat' ? `<div class="f2" style="margin-top:6px"><span class="desc">Big number</span><input type="text" data-f="big" value="${esc(s.big || '')}"><span></span></div>` : ''}${s.kind === 'list' ? `<div class="f2" style="margin-top:6px"><span class="desc">Items</span><input type="text" data-f="items" value="${esc((s.items || []).join(' | '))}" placeholder="One | Two | Three"><span></span></div>` : ''}${s.kind === 'shot' ? `<div class="f2" style="margin-top:6px"><span class="desc">Picture</span><select data-f="shot">${shots.map(c => `<option value="${c.id}" ${s.shot === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('') || '<option value="">Add pictures on the left</option>'}</select><span></span></div>` : ''}
    <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn sm" data-a="br">${ic('target')}${s.broll ? 'Change' : 'Add'} B-roll</button>${s.broll ? `<button class="btn sm ghost" data-a="nobr">Remove B-roll</button>` : ''}<button class="btn sm ghost" data-a="up" ${i ? '' : 'disabled'}>↑</button><button class="btn sm ghost" data-a="down" ${i < D.scenes.length - 1 ? '' : 'disabled'}>↓</button><button class="btn sm ghost" data-a="del">${ic('x')}Remove</button></div>${s.broll ? `<p class="desc" style="margin:6px 0 0;font-size:11px">B-roll: ${esc(s.broll.credit || '')}</p>` : ''}<div class="brs"></div></div></div>`).join('')}
    <button class="btn" id="drAdd">+ Add a scene</button>`;
  $('#drFt').innerHTML = `<span class="desc" style="margin-right:auto">${D.approved ? '✓ Approved' : 'Not approved yet'}${D.vo ? ' · voiceover re-records when you approve' : ''}</span><button class="btn" id="drPrev">Preview</button><button class="btn pri" id="drOk">Approve & render</button>`;
  let dirty = false; const ch = () => { dirty = true; D.approved = false; save(); };
  dv.querySelectorAll('.scn').forEach(el => { const i = +el.dataset.i, s = D.scenes[i];
    el.querySelectorAll('[data-f]').forEach(inp => inp.onchange = () => { const f = inp.dataset.f, v = inp.value; if (f === 'dur') s.dur = clamp(+v || 2, 1, 15); else if (f === 'items') s.items = v.split('|').map(x => x.trim()).filter(Boolean); else s[f] = v; if (f === 'kind') { if (v === 'list' && !s.items) s.items = ['One', 'Two', 'Three']; if (v === 'shot' && !s.shot) s.shot = shots[0]?.id; drScenes(); } ch(); });
    el.querySelector('[data-a=br]').onclick = async () => { const box = el.querySelector('.brs'), q = prompt('Search the web for B-roll:', s.broll?.q || DR.brollQueries(s.text)[0] || D.subject); if (!q) return; box.innerHTML = '<p class="desc">Searching…</p>'; try { const r = await DR.brollSearch(q, 8); box.innerHTML = r.length ? `<div class="brg">${r.map((x, j) => `<img src="${x.url}" crossorigin="anonymous" data-j="${j}" alt="${esc(x.title || q)}" title="${esc(x.credit)}">`).join('')}</div>` : '<p class="desc">Nothing found — try other words.</p>'; box.querySelectorAll('img').forEach(im => im.onclick = async () => { const x = r[+im.dataset.j]; s.broll = { url: x.url, credit: x.credit, q }; await DR.preload([x.url]); ch(); drScenes(); }); } catch (e) { box.innerHTML = `<p class="desc">${esc(e.message)}</p>`; } };
    if (el.querySelector('[data-a=nobr]')) el.querySelector('[data-a=nobr]').onclick = () => { delete s.broll; ch(); drScenes(); };
    el.querySelector('[data-a=up]').onclick = () => { D.scenes.splice(i - 1, 0, D.scenes.splice(i, 1)[0]); ch(); drScenes(); }; el.querySelector('[data-a=down]').onclick = () => { D.scenes.splice(i + 1, 0, D.scenes.splice(i, 1)[0]); ch(); drScenes(); };
    el.querySelector('[data-a=del]').onclick = () => { D.scenes.splice(i, 1); ch(); drScenes(); }; });
  $('#drAdd').onclick = () => { D.scenes.splice(Math.max(0, D.scenes.length - 1), 0, { kind: 'title', text: 'New scene', dur: 2.4 }); ch(); drScenes(); };
  const rebuild = async () => { if (D.vo) await dirVoice(D); const total = D.scenes.reduce((a, s) => a + s.dur, 0); await dirBackdrop(total); if (P.music?.generated) await dirScore(D, total, D.mood === 'auto' ? DR.moodFromText(D.prompt) : D.mood); save(); planDirty(); renderAll(); };
  $('#drPrev').onclick = async () => { await rebuild(); closeDirector(); seek(0); play(); };
  $('#drOk').onclick = async () => { await rebuild(); D.approved = true; save(); dv.classList.remove('on'); makeVersion('Director scenes approved'); await exportVersion(); };
}
function drExport() {
  $('#drBody').innerHTML = `<div class="grid2"><div><div class="card"><h3>Render</h3><p class="desc" style="margin:0 0 10px">MP4 in the editor's size (9:16 for Reels by default). Use “Export” in the top bar, or here.</p><button class="btn pri" id="drR">${ic('dl')}Render MP4</button></div>
    <div class="card"><h3>Send the timeline to your editing app</h3><p class="desc" style="margin:0 0 10px">Your cut as a timeline, pointing at your original clips. Put it next to the “sources” folder from “Download project”.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="drEdl">Premiere Pro / Resolve (EDL)</button><button class="btn" id="drFx">Final Cut Pro / Resolve (FCPXML)</button></div></div></div>
    <div><div class="card"><h3>Share for feedback</h3><p class="desc" style="margin:0">Sharing a link needs a server, which this free browser app doesn't have. Send the MP4, and add comments yourself with “Comment here” under the preview — each comment is pinned to its moment and applied there.</p></div></div></div>`;
  $('#drFt').innerHTML = ''; $('#drR').onclick = () => { dv.classList.remove('on'); exportVersion(); }; $('#drEdl').onclick = () => dirNLE('edl'); $('#drFx').onclick = () => dirNLE('fcpxml');
}
/* comments pinned to a moment */
function dirComment(text) {
  const t = T, p = plan(), b = (p.beats || []).find(x => t >= x.s - .1 && t < x.e + .1);
  say('you', `💬 at ${fmt(t)}: ${text}`);
  if (P.studio?.on && b && typeof stApplyNote === 'function') { const o = P.studio.beats[b.key] = P.studio.beats[b.key] || {}; const did = stApplyNote(o, text); if (did.includes('cut')) for (const w of b.words) (P.manual[w.clip] = P.manual[w.clip] || {})[w.i] = true; o.note = text; o.noteDid = did.join(', ') || '?'; P.studio.approved = false; save(); planDirty(); makeVersion('Comment at ' + fmt(t)); renderAll(); seek(t); return say('ed', did.length ? `Applied at ${fmt(b.s)}: ${did.join(', ')}.` : 'I didn\'t catch that one — try “no card”, “list”, “whoosh”, “longer”, “red”, “zoom”, “cut this”.'); }
  if (P.director?.mode === 'scenes' && P.director.scenes.length) { let acc = 0, i = 0; for (; i < P.director.scenes.length; i++) { acc += P.director.scenes[i].dur; if (t < acc) break; } const s = P.director.scenes[Math.min(i, P.director.scenes.length - 1)], l = text.toLowerCase(); const did = [];
    if (/longer|slower|hold/.test(l)) { s.dur += .8; did.push('longer'); } if (/shorter|faster|quicker/.test(l)) { s.dur = Math.max(1.2, s.dur - .6); did.push('shorter'); } if (/remove|delete|cut/.test(l)) { P.director.scenes.splice(P.director.scenes.indexOf(s), 1); did.push('scene removed'); } const q = l.match(/(?:say|text|title)[:\s]+["“]?([^"”]+)["”]?/); if (q) { s.text = q[1]; did.push('new words'); } if (/no b-?roll/.test(l)) { delete s.broll; did.push('B-roll removed'); }
    P.director.approved = false; save(); planDirty(); renderAll(); seek(t); return say('ed', did.length ? `Scene ${i + 1}: ${did.join(', ')}.` : 'For scenes I understand “longer”, “shorter”, “remove this”, “say: new words”, “no B-roll”.'); }
  handle(text);
}
(function dirBoot() {
  // old links (#director, #studio, #claude) all land on the same Claude-driven screen
  if (/^#(director|studio|claude)$/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} setTimeout(() => $('#askT').focus(), 600); }
})();


/* ---------- apply an edit plan (written by Claude) in one go: cuts, hook, style, beats, b-roll, music ---------- */
async function applyPlan(plan) {
  const ids = P.clips.map(c => c.id);
  for (let i = 0; i < 120 && !(planDirty(), plan_safe()); i++) await new Promise(r => setTimeout(r, 500));
  P.name = plan.name || P.name; if (plan.aspect && R.ASPECTS[plan.aspect]) P.s.aspect = plan.aspect;
  Object.assign(P.s, plan.settings || {});
  if (plan.hook === false) P.s.hook = false; else if (plan.hook) { P.s.hook = true; P.s.hookText = String(plan.hook); }
  if (plan.musicVolume != null) P.s.music = plan.musicVolume;
  P.manual = {};
  const mark = (rs, v) => (rs || []).forEach(([k, a, b]) => { const id = ids[k]; if (!id) return; P.manual[id] = P.manual[id] || {}; for (let i = a; i <= b; i++) P.manual[id][i] = v; });
  mark(plan.cut, true); mark(plan.uncut, false); P.clips.forEach((c, k) => { if (!c.backdrop) c.off = (plan.drop || []).includes(k); });
  P.studio = Object.assign(STDEF(), P.studio || {}, { on: true, board: true, approved: true, beats: {}, step: 3 });
  if (plan.brand) Object.assign(P.studio.brand, plan.brand); if (plan.mode) P.studio.mode = plan.mode; if (plan.variant) P.studio.variant = plan.variant;
  P.studio.breaks = (plan.beats || []).concat(plan.broll || []).concat((plan.breaks || []).map(at => ({ at }))).filter(o => o.at && ids[o.at[0]]).map(o => ids[o.at[0]] + '-' + o.at[1]);
  if (plan.sfx != null) P.studio.sfx = plan.sfx; if (plan.jcut != null) P.studio.jcut = plan.jcut; if (plan.loud !== undefined) P.studio.loud = plan.loud;
  planDirty(); let p = plan_();
  const beatOf = ([k, w]) => (p.beats || []).find(b => b.words.some(x => x.clip === ids[k] && x.i === w)) || (p.beats || []).find(b => b.words.some(x => x.clip === ids[k] && x.i >= w));
  const miss = [];
  for (const o of plan.beats || []) { const b = beatOf(o.at); if (!b) { miss.push(o.at); continue; } const v = Object.assign({}, o); delete v.at; P.studio.beats[b.key] = v; }
  P.director = Object.assign(DRDEF(), P.director || {}, { on: !!(plan.broll || []).length, mode: 'speech', picks: {} });
  for (const o of plan.broll || []) { const b = beatOf(o.at); if (!b) { miss.push(o.at); continue; } P.director.picks[b.key] = { url: o.url, credit: o.credit || '', t: b.s }; }
  if ((plan.broll || []).length) await DR.preload((plan.broll || []).map(o => o.url));
  planDirty(); p = plan_();
  if (plan.music && plan.music.mood && plan.music.mood !== 'none') await dirScore(P.director, p.D, plan.music.mood);
  save(); planDirty(); p = plan_(); try { renderAll(); } catch (e) {}
  return { D: p.D, beats: (p.beats || []).map(b => ({ s: +b.s.toFixed(2), e: +b.e.toFixed(2), g: b.g, text: b.text, sfx: (b.sfx || []).map(x => x.type), start: b.start, end: b.end })), miss, music: P.music && P.music.name };
}

/* ================= the edit language: what the AI (or the offline helper) asks for → the real edit ================= */
const AI0 = () => ({ fx: [], sounds: [], n: 0 });
const U = () => window.RSUnderstand;
const uClips = () => P.clips.map(c => ({ id: c.id, words: c.words && c.words.map(w => w.cap == null ? w : { ...w, w: w.cap }), skip: c.off || c.backdrop || c.type !== 'video' }));
const keptIn = p => (cid, i) => !(p.why[cid] || [])[i];
function restoreSnap(v) { P.s = Object.assign(clone(DEF), clone(v.s)); P.manual = clone(v.manual); P.ai = v.ai ? clone(v.ai) : null; if (v.studio) P.studio = Object.assign(STDEF(), clone(v.studio)); if (v.off) { const m = new Map(v.off); P.clips.forEach(c => { c.off = m.get(c.id); }); } planDirty(); renderAll(); draw(); }

/* "when" → anchors that keep pointing at the same words after later cuts */
function readAt(at, each, p) {
  if (at == null) return { a: [{ k: 't', t: 0 }] };
  if (Array.isArray(at) && at.length && at.every(x => Array.isArray(x) || typeof x === 'string')) { const o = []; for (const x of at) { const r = readAt(x, each, p); if (r.bad) return r; o.push(...r.a); } return { a: o }; }
  if (Array.isArray(at)) { const c = P.clips[Math.round(+at[0])], w = Math.round(+at[1]); if (c && c.words && c.words.length && w >= 0) return { a: [{ k: 'w', c: c.id, i: Math.min(w, c.words.length - 1) }] }; return { bad: `there is no word [${at}]` }; }
  if (typeof at === 'number') return { a: [{ k: 't', t: Math.max(0, at) }] };
  if (typeof at === 'object') return readAt(at.say || at.word || at.at || at.time || 0, each || at.each, p);
  const s = String(at).trim(), l = s.toLowerCase(); let m;
  if (/^(start|beginning|intro|hook)$/.test(l)) return { a: [{ k: 't', t: 0 }] }; if (/^(end|ending|outro|last)$/.test(l)) return { a: [{ k: 'end' }] }; if (/^(all|whole|whole video|entire|everywhere|full)$/.test(l)) return { a: [{ k: 'all' }] };
  if (/^(cuts?|every cut|all cuts)$/.test(l)) return { a: [{ k: 'cuts' }] }; if (/^(clips?|every clip)$/.test(l)) return { a: [{ k: 'clips' }] };
  if ((m = l.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/))) return { a: [{ k: 't', t: +m[1] * 60 + +m[2] }] }; if ((m = l.match(/^(\d+(?:\.\d+)?)\s*(s|sec|secs|seconds?)?$/))) return { a: [{ k: 't', t: +m[1] }] };
  const f = U().phrase(s, uClips(), keptIn(p), each); return f.length ? { a: f.map(x => ({ k: 'w', c: x.c, i: x.i, j: x.j })) } : { bad: `“${s}” isn't in what was said` };
}
function anchorT(a, p) {   // start time in the finished video
  if (a.k === 't') return Math.min(a.t, Math.max(0, p.D - .3)); if (a.k !== 'w') return 0;
  const ord = new Map(P.clips.map((c, i) => [c.id, i])), ci = ord.get(a.c) ?? 0; const w = p.words.find(x => ord.get(x.clip) > ci || (x.clip === a.c && x.i >= a.i)); return w ? w.s : Math.max(0, p.D - 1);
}
/* an effect stays with its words: if that line is cut, the effect goes too (and comes back when the line does) */
function alive(a, p) { return a.k !== 'w' || p.words.some(x => x.clip === a.c && x.i >= a.i - 1 && x.i <= (a.j ?? a.i) + 2); }
function anchorE(a, p) { if (a.k === 't') return Math.min(a.t, p.D); if (a.k !== 'w') return p.D; const last = a.j ?? a.i; let e = null; for (const x of p.words) if (x.clip === a.c && x.i <= last) e = x.e; return e == null ? p.D : e; }
function spansOf(x, p) {
  const d = R.FX[x.type], D = p.D, out = [], tr = U().isTrans(d), dl = d.dur || 0; x = Object.assign({}, x, { at: x.at.filter(a => alive(a, p)) });
  if (tr) { const L = x.dur || dl || .6; let ts = []; const k = x.at[0] && x.at[0].k; if (k === 'cuts' || k === 'all') { let l = -9; for (const g of p.segs.slice(1)) if (g.start - l >= 1.2) { ts.push(g.start); l = g.start; } } else if (k === 'clips') ts = p.segs.filter((g, i) => i && g.c !== p.segs[i - 1].c).map(g => g.start); else ts = x.at.map(a => a.k === 'end' ? D - L : anchorT(a, p)); for (const t of ts) out.push([Math.max(0, t - L / 2), Math.min(D, t + L / 2)]); return out; }
  for (const a of x.at) {
    if (a.k === 'all') { out.push([0, D]); continue; } if (a.k === 'cuts' || a.k === 'clips') { for (const g of p.segs.slice(1)) out.push([g.start, Math.min(D, g.start + (x.dur || dl || 1.5))]); continue; }
    if (a.k === 'end') { const L = Math.min(D, x.dur || dl || 3); out.push([D - L, D]); continue; }
    let st = Math.max(0, anchorT(a, p) - (a.k === 'w' ? .06 : 0)), en; if (x.dur) en = st + x.dur; else if (x.to) en = x.to.k === 'end' || x.to.k === 'all' ? D : Math.max(st + .4, anchorE(x.to, p) + .15);
    else if (U().whole(d)) en = D; else if (d.script && x.params.src !== 'custom' && p.words.length) { const sp = R.vxAutoSpan(x.type, p.words, st, D); if (sp) { st = sp.start; en = sp.end; } else en = st + (dl || 3); } else en = st + (dl || 3);
    if (st < D - .1) out.push([st, Math.min(D, Math.max(st + .3, en))]);
  }
  return out;
}
/* runs at the end of plan(): places the effects and sounds on the finished timeline */
function aiDecorate(p) {
  const A = P.ai; if (!A || !p.D) return; const U1 = U(), mine = [], holes = [];
  A.fx.forEach(x => { const d = R.FX[x.type]; if (!d) return; const lane = U1.isTrans(d) ? 7 : d.cat === 'Camera' || d.kind === 'VFX' ? 3 : d.cat === 'Look' ? 5 : 1;
    x.spans = spansOf(x, p); x.spans.forEach(([st, en], i) => { mine.push({ id: 'ai-' + x.id + (i ? '-' + i : ''), ref: x.id, type: x.type, start: st, end: en, lane, ai: true, extra: true, snd: x.sound, params: Object.assign({}, x.params) }); if (x.hide) holes.push([st, en]); }); });
  /* two big titles never sit on top of each other: the earlier one leaves when the next arrives */
  const bigs = mine.filter(f => U1.big(R.FX[f.type])).concat(p.fx.filter(f => f.type === 'rs-card' || f.type === 'rs-mg' || f.type === 'rs-behind')).sort((a, b) => a.start - b.start);
  bigs.forEach((f, i) => { const n = bigs[i + 1]; if (n && n.start < f.end && n.start - f.start > .7) f.end = n.start; });
  const hk = p.fx.find(f => f.id === 'hook'); if (hk && mine.some(f => U1.big(R.FX[f.type]) && f.start < .7)) p.fx.splice(p.fx.indexOf(hk), 1);
  p.fx.push(...mine);
  if (holes.length) { holes.sort((a, b) => a[0] - b[0]); for (const c of p.fx.filter(f => /^cap/.test(f.id))) { const parts = []; let a = c.start; for (const [s0, e0] of holes) { if (e0 <= a || s0 >= c.end) continue; if (s0 > a + .05) parts.push([a, s0]); a = Math.max(a, e0); } if (a < c.end - .05) parts.push([a, c.end]); p.fx.splice(p.fx.indexOf(c), 1, ...parts.map(([s0, e0], j) => Object.assign({}, c, { id: c.id + (j ? '_' + j : ''), start: s0, end: e0 }))); } }
  const ev = (p.sfx || []).slice(); if (window.ReelSounds) { for (const e of ReelSounds.autoEvents(mine.filter(f => !f.snd && f.type !== 'punch-in' && f.end - f.start < p.D * .8), p.D)) ev.push({ t: e.at, type: e.sound, vol: e.vol }); }
  mine.forEach(f => { if (f.snd && f.snd !== 'none') ev.push({ t: f.start, type: f.snd, vol: .5 }); });
  A.sounds.forEach(x => { for (const a of x.at.filter(a => alive(a, p))) { if (a.k === 'cuts' || a.k === 'clips') { let l = -9; for (const g of p.segs.slice(1)) if (g.start - l > 1.2) { ev.push({ t: Math.max(0, g.start - .1), type: x.name, vol: x.vol }); l = g.start; } } else ev.push({ t: a.k === 'end' ? Math.max(0, p.D - 1.5) : Math.max(0, anchorT(a, p) - .03), type: x.name, vol: x.vol }); } });
  p.sfx = ev.filter(x => x.t < p.D - .05).sort((a, b) => a.t - b.t);
}

/* the current edit, in the same words the AI answers in */
function atText(a) { return a.map(x => x.k === 'w' ? `[${P.clips.findIndex(c => c.id === x.c)},${x.i}]` : x.k === 't' ? x.t.toFixed(1) + 's' : x.k).join(' '); }
function beatList() { const p = plan(), S = P.studio; return !S.on ? [] : (p.beats || []).filter(b => S.beats[b.key] && (S.beats[b.key].g || S.beats[b.key].zoom || S.beats[b.key].sfx)).map((b, i) => ({ id: 'b' + (i + 1), b, o: S.beats[b.key] })); }
function describe() {
  const p = plan(), s = P.s, S = P.studio, A = P.ai || AI0(), L = [], first = !P.versions.length;
  L.push(first ? 'Nothing is edited yet: this is the first edit.' : `Version ${P.versions[P.cur]?.n || P.versions.length}. ${p.D.toFixed(1)} seconds long.`, `Footage: ${P.clips.map((c, i) => `clip ${i} "${c.name}" ${(c.dur || 0).toFixed(1)}s${c.off ? ' (dropped)' : ''}`).join(', ')}. Format ${s.aspect}.`);
  const cs = U().capStyles().find(c => c.type === s.capType && (c.style === s.capStyle || !c.style));
  L.push(`Captions: ${!s.cap ? 'off' : `${s.capOwn ? (cs ? cs.id + ' (' + cs.name + ')' : s.capType) : 'simple clean word captions (default)'}, size ${s.capSize}, y ${s.capY}, ${s.capUpper ? 'uppercase' : 'normal case'}${s.capAccent ? ', accent ' + s.capAccent : ''}${s.capSet ? ', ' + JSON.stringify(s.capSet) : ''}`}`);
  L.push(`Hook: ${s.hook ? `"${p.hook}"` : 'none'}. Auto zooms: ${s.zooms}. Pauses kept up to ${s.maxPause}s, ums ${s.fillers ? 'removed' : 'kept'}, repeated starts ${s.falseStarts ? 'removed' : 'kept'}. Length limit: ${s.maxLen || 'none'}. Progress bar: ${s.progress ? 'on' : 'off'}. Sound effects: ${S.sfx ? 'on' : 'off'}. Music: ${P.music && s.music > 0 ? `${P.music.name}, volume ${s.music}` : 'none'}. Card look: ${S.mode}/${S.variant}, accent ${S.brand.acc}.`);
  L.push('Effects: ' + (A.fx.length || (s.extras || []).length ? A.fx.map(x => `${x.id} = ${x.type} (${R.FX[x.type]?.name}) at ${atText(x.at)}${x.spans && x.spans.length ? ' → plays ' + x.spans.slice(0, 6).map(q => q[0].toFixed(1) + '–' + q[1].toFixed(1) + 's').join(', ') : ''}${Object.keys(x.params).length ? ' ' + JSON.stringify(x.params).slice(0, 300) : ''}`).concat((s.extras || []).map((x, i) => `x${i} = ${x.type} ${x.start.toFixed(1)}–${x.end.toFixed(1)}s`)).join('; ') : 'none'));
  L.push('Cards: ' + (beatList().map(({ id, b, o }) => `${id} = ${b.g} at ${b.s.toFixed(1)}s ${JSON.stringify(Object.assign({}, o, { g: undefined }))}`).join('; ') || 'none')); L.push('Sounds added: ' + (A.sounds.map(x => `${x.id} = ${x.name} at ${atText(x.at)}`).join('; ') || 'none'));
  L.push('', 'TRANSCRIPT. Each line: when it plays in the finished video, then wordNumber:word. Words in {braces} are cut and not in the video.');
  const at = {}; p.words.forEach(w => { at[w.clip + ':' + w.i] = w.s; });
  P.clips.forEach((c, k) => { if (c.type !== 'video' || c.backdrop) return; const ws = c.words || []; L.push(`## clip ${k}${c.off ? ' (dropped, not in the video)' : ''}`); if (!ws.length) return L.push('(no speech found)'); let line = [], t = null;
    ws.forEach((w, i) => { const k2 = at[c.id + ':' + i], cut = k2 === undefined; if (!cut && t == null) t = k2; if (said(w)) line.push(cut ? `{${i}:${said(w)}}` : `${i}:${said(w)}`); if (line.length && (line.length >= 16 || /[.?!]$/.test(said(w)) || i === ws.length - 1)) { L.push(`${t == null ? '(cut)' : t.toFixed(1) + 's'} ${line.join(' ')}`); line = []; t = null; } }); });
  return L.join('\n');
}

/* apply one edit. Returns {did: what really changed, problems: what didn't fit, from: where to look} */
async function applyEdit(ed) {
  for (let i = 0; i < 120 && !(planDirty(), plan_safe()) && !P.clips.every(c => c.off); i++) await new Promise(r => setTimeout(r, 500));
  const u = U(), s = P.s, did = [], problems = [], num = (v, a, b) => Math.min(b, Math.max(a, +v)), T1 = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`, newFx = [], ai = CL.on;
  if (ed.fresh) { P.manual = {}; P.ai = AI0(); s.extras = []; P.clips.forEach(c => { if (!c.backdrop) c.off = false; }); P.studio.beats = {}; P.studio.breaks = []; s.maxLen = 0; s.hook = false; s.capOwn = false; s.capSet = null; s.capAccent = ''; did.push('Started from a clean slate'); }
  const A = P.ai = P.ai || AI0(), S = P.studio; const bl = beatList();
  if (ai && !S.on) { Object.assign(S, { on: true, board: true, approved: true, exact: true, step: 3 }); if (ed.hook === undefined && P.versions.length) S.exact = true; }
  if (ai || ed.beats) S.exact = true; if (ed.beats && !S.on) Object.assign(S, { on: true, board: true, approved: true, step: 3 });
  /* format, pace */
  if (ed.aspect && R.ASPECTS[ed.aspect]) { if (s.aspect !== ed.aspect) { s.aspect = ed.aspect; applyAspect(); } did.push('Format ' + ed.aspect); }
  if (ed.pauses != null && isFinite(+ed.pauses)) { s.maxPause = +num(ed.pauses, .1, 1.6).toFixed(2); did.push(`Pauses kept up to ${s.maxPause}s`); }
  if (ed.fillers != null) { s.fillers = !!ed.fillers; did.push(s.fillers ? 'Ums and uhs removed' : 'Ums and uhs kept'); } if (ed.falseStarts != null) { s.falseStarts = !!ed.falseStarts; did.push(s.falseStarts ? 'Repeated starts removed' : 'Repeated takes kept'); }
  /* cuts */
  planDirty(); let p = plan(); const vids = P.clips.filter(c => c.type === 'video' && !c.backdrop), manual0 = clone(P.manual), off0 = P.clips.map(c => c.off);
  for (const [list, off] of [[ed.drop, true], [ed.undrop, false]]) for (const k of list || []) { const c = P.clips[Math.round(+k)]; if (c && c.type === 'video' && !c.backdrop) { c.off = off; did.push(`${off ? 'Dropped' : 'Brought back'} clip ${+k + 1}`); } }
  let nCut = 0; const range = r => { if (Array.isArray(r) && r.length >= 3 && isFinite(+r[0])) { const c = P.clips[Math.round(+r[0])], n = (c && c.words || []).length; const a = Math.round(+r[1]), b = Math.min(n - 1, Math.round(+r[2])); return c && n && a >= 0 && b >= a ? [[c.id, a, b]] : null; } if (r && r.sentence) { const f = u.phrase(r.sentence, uClips(), null, false)[0]; if (!f) return null; const ws = P.clips.find(x => x.id === f.c).words, stop = i => /[.!?]["”']?$/.test(ws[i].w); let a = f.i, b = f.j; while (a > 0 && !stop(a - 1)) a--; while (b < ws.length - 1 && !stop(b)) b++; return [[f.c, a, b]]; }
    const q = typeof r === 'string' ? r : r && (r.say || r.text); if (!q) return null; const f = u.phrase(q, uClips(), null, false); return f.length ? f.map(x => [x.c, x.i, x.j]) : null; };
  for (const [list, v] of [[ed.cut, true], [ed.restore, false]]) for (const r of list || []) { const g = range(r); if (!g) { problems.push(`${v ? 'cut' : 'restore'} ${JSON.stringify(r)}: those words aren't in the transcript`); continue; } for (const [c, a, b] of g) { P.manual[c] = P.manual[c] || {}; for (let i = a; i <= b; i++) P.manual[c][i] = v; nCut += b - a + 1; if (ed[v ? 'cut' : 'restore'].length <= 3) { const t = P.clips.find(x => x.id === c).words.slice(a, b + 1).map(w => w.w).join(' '); did.push(`${v ? 'Cut' : 'Brought back'} “${t.length > 60 ? t.slice(0, 57) + '…' : t}”`); } } }
  if (nCut && ((ed.cut || []).length > 3 || (ed.restore || []).length > 3)) did.push(`Cut ${(ed.cut || []).length} parts (${nCut} words)`);
  if (ed.length != null && isFinite(+ed.length)) { s.maxLen = +ed.length > 0 ? Math.round(num(ed.length, 3, 900)) : 0; }
  planDirty(); p = plan(); const kept = p.words.length;
  if ((ed.cut || ed.drop) && vids.some(c => (c.words || []).length) && (kept < 3 || p.D < 1.5)) { P.manual = manual0; P.clips.forEach((c, i) => { c.off = off0[i]; }); planDirty(); p = plan(); did.length = 0; problems.push('those cuts would remove almost the whole video, so they were not made'); }
  if (ed.length != null) { if (s.maxLen && p.D < s.maxLen * .6 && p.total > s.maxLen) problems.push(`the video is only ${p.D.toFixed(0)}s but ${s.maxLen}s was asked for: restore some sentences`); did.push(s.maxLen ? `Length ${T1(p.D)} (limit ${s.maxLen}s)` : 'No length limit'); }
  /* captions */
  if (ed.captions !== undefined) {
    const c = ed.captions; if (c === false || c === 'off' || c && c.off) { s.cap = false; did.push('Captions off'); }
    else { const o = typeof c === 'string' ? { style: c } : c === true ? {} : Object.assign({}, c), was = s.cap; s.cap = true; const bits = [];
      if (o.style) { const cs = u.caption(o.style); if (cs) { s.capType = cs.type; s.capStyle = cs.style || ''; s.capOwn = true; s.capSet = null; bits.push(cs.name.toLowerCase()); } else problems.push(`caption style "${o.style}" doesn't exist: use an id from CAPTION STYLES`); }
      const acc = u.color(o.accent), tc = u.color(o.color); if ((acc || tc || o.side || o.words || o.behind != null) && !s.capOwn) { s.capOwn = true; s.capSet = null; if (!CAP_TYPES.includes(s.capType) && !R.FX[s.capType]) { s.capType = 'pop-captions'; s.capStyle = 'bold'; } }
      const d = R.FX[s.capType], q = Object.assign({}, s.capSet); if (d.kind === 'Captions') q.src = 'script';
      if (acc) { s.capAccent = acc; if (d.params.c2) q.c2 = acc; bits.push('highlight ' + (typeof o.accent === 'string' && !o.accent.startsWith('#') ? o.accent : acc)); }
      if (tc) { const k = ['color', 'c1'].find(x => d.params[x]); if (k) q[k] = tc; else if (d.params.accent) { s.capAccent = tc; } bits.push('text ' + tc); }
      if (o.size != null) { const cur = s.capSize || 1; s.capSize = +num(o.size === '+' ? cur * 1.25 : o.size === '-' ? cur * .8 : +o.size || cur, .4, 2).toFixed(2); if (d.kind === 'Captions') q.size = s.capSize; bits.push('size ' + s.capSize + '×'); }
      if (o.y != null) { const y = typeof o.y === 'number' ? o.y : u.place(o.y)?.y; if (y != null) { s.capY = +num(y, .08, .92).toFixed(2); if (d.kind === 'Captions') q.y = s.capY; bits.push(s.capY < .4 ? 'at the top' : s.capY < .62 ? 'in the middle' : 'at the bottom'); } }
      if (o.upper != null) { s.capUpper = !!o.upper; bits.push(s.capUpper ? 'uppercase' : 'normal case'); } for (const k of ['side', 'words', 'behind', 'font', 'anim', 'shadow', 'highlights', 'look']) if (o[k] != null && d.params[k]) { const v = u.coerce(d.params[k], o[k]); if (v !== undefined) { q[k] = v; bits.push(k === 'side' ? 'on the ' + v : k === 'words' ? v + ' words at a time' : k === 'behind' ? (v ? 'behind you' : 'in front') : `${k} ${v}`); } }
      s.capSet = Object.keys(q).length ? q : null; did.push(bits.length ? 'Captions: ' + bits.join(', ') : was ? 'Captions on' : 'Captions back on'); }
  }
  /* hook, zooms, look */
  if (ed.hook !== undefined) { const h = ed.hook && typeof ed.hook === 'object' ? ed.hook.text : ed.hook; if (h === false || h === '' || h == null) { s.hook = false; did.push('No opening title'); } else { s.hook = true; s.hookText = h === true ? '' : String(h).slice(0, 80); did.push(s.hookText ? `Opening title “${s.hookText}”` : 'Opening title from your first line'); } }
  if (ed.zooms !== undefined) { const z = ed.zooms === false ? 'off' : ed.zooms === true ? 'auto' : String(ed.zooms); if (['off', 'less', 'auto', 'more'].includes(z)) { s.zooms = z; did.push({ off: 'Automatic zooms off', less: 'Fewer zooms', auto: 'Zooms on strong words', more: 'More zooms' }[z]); } }
  if (ed.progress != null) { s.progress = !!ed.progress; did.push('Progress bar ' + (s.progress ? 'on' : 'off')); } if (ed.sfx != null) { S.sfx = !!ed.sfx; did.push('Sound effects ' + (S.sfx ? 'on' : 'off')); }
  if (ed.voice) { if (ed.voice.clean != null) { s.clean = !!ed.voice.clean; did.push(s.clean ? 'Background noise removed when you export' : 'Voice cleaning off'); } if (ed.voice.enhance != null) s.enhance = !!ed.voice.enhance; }
  if (ed.look) { if (['lofi', 'hifi', 'showcase'].includes(ed.look.mode)) S.mode = ed.look.mode; if (['clean', 'paper', 'depth', 'receipt'].includes(ed.look.variant)) S.variant = ed.look.variant; did.push(`Card look: ${S.mode}, ${S.variant}`); }
  if (ed.brand) { let n = 0; for (const k of ['bg', 'fg', 'acc', 'acc2']) { const c = u.color(ed.brand[k]); if (c) { S.brand[k] = c; n++; } } for (const k of ['head', 'body']) if (['Anton', 'Serif', 'Poppins', 'Montserrat', 'Mono', 'Inter'].includes(ed.brand[k])) { S.brand[k] = ed.brand[k]; n++; } if (n) did.push('Colours and fonts updated'); }
  /* take things out */
  for (const r0 of ed.remove || []) {
    const r = String(r0 && r0.id || r0).trim(), n0 = A.fx.length + A.sounds.length + (s.extras || []).length + Object.keys(S.beats).length; let nm = r;
    if (/^(fx|effects|all|everything)$/i.test(r)) { A.fx = []; s.extras = []; nm = 'all effects'; } if (/^stickers?$/i.test(r)) { A.fx = A.fx.filter(x => !x.type.startsWith('st-')); s.extras = (s.extras || []).filter(x => !x.type.startsWith('st-')); nm = 'the stickers'; } if (/^(beats|cards|graphics|all|everything)$/i.test(r)) { S.beats = {}; nm = 'the cards'; } if (/^(sounds|all|everything)$/i.test(r)) A.sounds = []; if (/^transitions?$/i.test(r)) A.fx = A.fx.filter(x => !u.isTrans(R.FX[x.type]));
    if (/^captions?$/i.test(r)) { s.cap = false; did.push('Captions off'); continue; } if (/^hook$/i.test(r)) { s.hook = false; did.push('No opening title'); continue; } if (/^music$/i.test(r)) { s.music = 0; did.push('Music off'); continue; } if (/^zooms?$/i.test(r)) { s.zooms = 'off'; A.fx = A.fx.filter(x => x.type !== 'punch-in'); did.push('Zooms off'); continue; }
    const f = A.fx.find(x => x.id === r) || A.sounds.find(x => x.id === r); if (f) nm = f.name || R.FX[f.type].name; const xi = r.match(/^x(\d+)$/); if (xi && s.extras && s.extras[+xi[1]]) { nm = R.FX[s.extras[+xi[1]].type]?.name || r; s.extras.splice(+xi[1], 1); }
    A.fx = A.fx.filter(x => x.id !== r && x.type !== r); A.sounds = A.sounds.filter(x => x.id !== r); s.extras = (s.extras || []).filter(x => x.type !== r); const b = bl.find(x => x.id === r); if (b) { delete S.beats[b.b.key]; nm = 'the card at ' + T1(b.b.s); }
    if (R.FX[r]) nm = R.FX[r].name; const gone = n0 !== A.fx.length + A.sounds.length + (s.extras || []).length + Object.keys(S.beats).length; if (gone) did.push('Removed ' + nm); else if (!/^(fx|effects|beats|cards|graphics|stickers?|sounds|transitions?|all|everything)$/i.test(r) && !(r === 'punch-in' && s.zooms === 'off')) problems.push(`nothing called "${nm}" is in the edit to remove`);
  }
  /* effects */
  planDirty(); p = plan();
  for (const f0 of ed.fx || []) {
    const f = typeof f0 === 'string' ? { fx: f0 } : f0 || {}; let x = f.id ? A.fx.find(y => y.id === f.id) : null; const name = f.fx || f.type || f.effect || f.name; let type = x ? x.type : null;
    if (name) { const cap = u.CAP.includes(name) || R.FX[name]?.kind === 'Captions' || !!R.FX[name]?.whole; if (cap) { Object.assign(ed, {}); const r = await applyEdit({ captions: Object.assign({ style: R.FX[name]?.kind === 'Captions' ? name : (f.set && f.set.style) || name, accent: f.color }, f.set) }); did.push(...r.did); problems.push(...r.problems); continue; } const e = u.effect(name); if (!e) { problems.push(`effect "${name}" doesn't exist: pick the closest id from EFFECTS`); continue; } type = e.id; if (e.set) f.set = Object.assign({}, e.set, f.set); }
    if (!type) { problems.push(f.id ? `no effect with id ${f.id}` : 'an effect came without a name'); continue; }
    const d = R.FX[type]; if (u.needsFiles(type, d)) { problems.push(`${d.name} needs your own photos, which can't be added here: use another effect`); continue; }
    let at = null; if (f.at !== undefined || !x) { const r = readAt(f.at === undefined ? (u.isTrans(d) ? 'cuts' : u.whole(d) ? 'all' : 0) : f.at, f.each, p); if (r.bad) { problems.push(`${d.name}: ${r.bad}`); continue; } at = r.a; }
    let to; if (f.to != null) { const r = readAt(f.to, false, p); if (!r.bad) to = r.a[0]; }
    const a0 = (at || x.at)[0], gen = { text: f.text, color: f.color, textColor: f.textColor, size: f.size, pos: f.pos, behind: f.behind }; let spoken = ''; if (a0.k === 'w') { const ws = P.clips.find(c => c.id === a0.c).words; spoken = ws.slice(a0.i, (a0.j != null && a0.j > a0.i ? a0.j : Math.min(ws.length - 1, a0.i + 2)) + 1).map(said).filter(Boolean).join(' ').replace(/[.,!?;:]+$/, ''); }
    const st = u.settings(type, f.set || f.params || f.settings, gen, spoken), changed = f.text != null || Object.keys(f.set || f.params || {}).length > 0;
    if (!x || x.type !== type) { if (st.missing.length) { problems.push(`${d.name} (${type}) needs its text: send ${st.missing.join(', ')}`); continue; } }
    if (!x) { x = { id: 'f' + (++A.n), type, params: {}, at }; A.fx.push(x); } else if (x.type !== type) { x.type = type; x.params = {}; }
    for (const [k, v] of Object.entries(st.params)) { if (v === '' && x.params[k]) continue; if (k === 'src' && x.params.src && !changed) continue; x.params[k] = v; }
    if (at) x.at = at; if (f.to != null) x.to = to || null; if (f.dur != null && isFinite(+f.dur)) { x.dur = num(f.dur, .2, 900); x.to = null; } if (f.hideCaptions != null) x.hide = !!f.hideCaptions; if (f.sound != null) x.sound = f.sound === false || f.sound === 'none' ? 'none' : u.sound(f.sound) || undefined;
    if (type === 'punch-in' && a0.k === 'all') { x.at = [{ k: 't', t: 0 }]; } newFx.push([x, !!f.id]);
  }
  /* cards */
  if (ed.beats && ed.beats.length) {
    const add = []; for (const b0 of ed.beats) { const b = Object.assign({}, b0), old = b.id && bl.find(x => x.id === b.id); const v = {}; if (b.g != null) v.g = ['none', 'title', 'stat', 'list', 'quote', 'behind', 'mg'].includes(b.g) ? b.g : 'title'; if (b.text != null) v.text = String(b.text).slice(0, 120); if (b.big != null) v.big = String(b.big).slice(0, 12); if (Array.isArray(b.items)) v.items = b.items.map(x => String(x).slice(0, 40)).slice(0, 6); if (b.sfx != null) v.sfx = b.sfx; if (b.zoom != null) v.zoom = !!b.zoom; if (b.dur != null && isFinite(+b.dur)) v.dur = num(+b.dur - 2.4, -1.6, 6);
      if (v.g === 'behind' && S.variant !== 'depth') { const r = readAt(b.at, false, p); if (!r.bad) { const x = { id: 'f' + (++A.n), type: 'behind-me', params: { text: String(b.text || '').toUpperCase() }, at: r.a.slice(0, 1) }; A.fx.push(x); newFx.push([x, false]); continue; } }
      if (old && b.at === undefined) { S.beats[old.b.key] = Object.assign({}, old.o, v); did.push(`Changed the card at ${T1(old.b.s)}`); continue; }
      const r = readAt(b.at, false, p); if (r.bad) { problems.push(`card: ${r.bad}`); continue; } let a = r.a[0]; if (a.k !== 'w') { const t = a.k === 'end' ? p.D - 3 : a.t || 0, w = p.words.find(x => x.s >= t - .05) || p.words[p.words.length - 1]; if (!w) { problems.push('cards need spoken words to sit on'); continue; } a = { k: 'w', c: w.clip, i: w.i }; }
      if (old) delete S.beats[old.b.key]; add.push([a, Object.assign({}, old && old.o, v.g ? v : Object.assign({ g: 'title' }, v))]); }
    S.breaks = (S.breaks || []).concat(add.map(([a]) => a.c + '-' + a.i)); planDirty(); p = plan();
    for (const [a, v] of add) { const b = p.beats.find(b => b.words.some(x => x.clip === a.c && x.i === a.i)) || p.beats.find(b => b.words.some(x => x.clip === a.c && x.i >= a.i)); if (!b) { problems.push('a card points at words that were cut: choose a moment that is still in the video'); continue; } S.beats[b.key] = v; if (v.g !== 'none') did.push(`${{ stat: 'Number card', list: 'List card', quote: 'Quote card', title: 'Title card', mg: 'Moving text', behind: 'Text behind you' }[v.g]}${v.big || v.text ? ` “${v.big || v.text}”` : ''} at ${T1(b.s)}`); }
  }
  /* sounds and music */
  for (const q0 of ed.sounds || []) { const q = typeof q0 === 'string' ? { name: q0 } : q0; const old = q.id && A.sounds.find(x => x.id === q.id), nm = q.name ? u.sound(q.name) : old && old.name; if (!nm) { problems.push(`sound "${q.name}" doesn't exist: use one from SOUNDS`); continue; } const r = q.at === undefined && old ? { a: old.at } : readAt(q.at, q.each, p); if (r.bad) { problems.push(`sound ${nm}: ${r.bad}`); continue; } if (!r.a.some(a => alive(a, p))) { problems.push(`${nm} sound sits on words that are cut from the video: restore that line or use another moment`); continue; } const x = old || { id: 's' + (++A.n) }; Object.assign(x, { name: nm, at: r.a, vol: q.volume != null ? num(q.volume, .05, 1) : x.vol ?? .55 }); if (!old) A.sounds.push(x); S.sfx = true; did.push(`${nm} sound${r.a.length > 1 ? ' ×' + r.a.length : r.a[0].k === 'w' || r.a[0].k === 't' ? ' at ' + T1(anchorT(r.a[0], p)) : ''}`); }
  planDirty(); p = plan();
  if (ed.music !== undefined) { const m = ed.music; if (m === false || m === 'none' || m && m.mood === 'none') { s.music = 0; did.push('Music off'); } else { const mood = typeof m === 'string' ? m : m && m.mood, vol = m && m.volume; if (mood && DR.MOODS[mood]) { await dirScore(P.director, p.D, mood); did.push(`${mood[0].toUpperCase() + mood.slice(1)} music`); } else if (mood) problems.push(`music mood "${mood}": use upbeat, chill, cinematic, hype or corporate`); else if (!P.music) { await dirScore(P.director, p.D, 'chill'); did.push('Chill music'); } if (vol != null && isFinite(+vol)) { s.music = +num(vol, .02, .8).toFixed(2); if (!mood) did.push('Music volume ' + Math.round(s.music * 100) + '%'); } else if (!s.music) s.music = .18; } }
  else if (P.music && P.music.generated && s.music > 0 && (ed.cut || ed.restore || ed.length != null)) { const m = MED[P.music.id]; if (m && P.music.mood && Math.abs((P.music.len || 0) - p.D) > 4) await dirScore(P.director, p.D, P.music.mood); }
  /* cards whose first word was cut move to the next word still in the video */
  if (S.on) { const have = new Set((p.beats || []).map(b => b.key)); for (const [k, v] of Object.entries(S.beats)) if (!have.has(k) && v && v.g && v.g !== 'none') { const j = k.lastIndexOf('-'), cid = k.slice(1, j), i = +k.slice(j + 1), b = p.beats.find(b => b.words.some(x => x.clip === cid && x.i >= i)); delete S.beats[k]; if (b && !S.beats[b.key]) S.beats[b.key] = v; } }
  save(); planDirty(); p = plan(); let from = null;
  for (const [x, was] of newFx) { const d = R.FX[x.type], sp = x.spans || []; if (!sp.length) { problems.push(`${d.name} sits on words that are cut from the video: restore that line (and cut another) or use another moment, then send it again`); A.fx = A.fx.filter(y => y !== x); continue; } const all = sp.length === 1 && sp[0][1] - sp[0][0] > p.D * .9; did.push(`${was ? 'Changed ' : ''}${d.name}${all ? ' on the whole video' : ' at ' + sp.slice(0, 5).map(q => T1(U().isTrans(d) ? (q[0] + q[1]) / 2 : q[0])).join(', ') + (sp.length > 5 ? ` and ${sp.length - 5} more` : '')}`); if (from == null || sp[0][0] < from) from = sp[0][0]; }
  planDirty(); plan(); sfxWarm(PL); save(); try { renderAll(); } catch (e) { console.warn(e); }
  return { did, problems, from: from != null && !ed.fresh && P.versions.length ? Math.max(0, from - .6) : 0 };
}
/* problems are written for the AI; the creator only needs the first half */
const plainProblems = l => [...new Set(l.map(x => x.replace(/: (use|pick|send|choose|restore)\b.*$/, '').replace(/ \((?:vx|st)?-?[a-z0-9-]+\)/, '')))].slice(0, 4);
/* no AI connected: understand it here, part by part */
async function offline(text) {
  const { patch, left } = U().local(text), did = [], rest = [];
  for (const c of left) { const r = interpret(c); if (r.noVersion) return r; if (r.hit) did.push(...r.did); else rest.push(c); }
  if (patch) { const r = await applyEdit(patch); did.push(...r.did); rest.push(...plainProblems(r.problems)); }
  return { did, left: rest };
}

function plan_() { return plan(); }
function plan_safe() { try { return plan().segs.length; } catch (e) { return 0; } }

window.AUTOEDIT = { describe, applyEdit, offline, get P() { return P; }, plan, handle, seek, exportVersion, analyzeRef, downloadProject, addClips, interpret, studio: { open: openStudio, close: closeStudio, render: stRender, ensureAnalysed, planDirty, save, get PL() { return PL; } }, director: { open: openDirector, build: dirBuild, nle: dirNLE, moments: dirMoments, use: dirUseMoment, comment: dirComment, render: drRender, score: async (mood) => { const p = plan(); return dirScore(P.director, p.D, mood); } },
  frameAt: async (t, w = 540) => { const p = plan(), oc = document.createElement('canvas'), [W, H] = R.ASPECTS[P.s.aspect]; oc.width = W; oc.height = H; const E2 = new R.Engine(oc); await stFrame(E2, Math.min(p.D - .04, Math.max(0, t)), {}); const c = Object.assign(document.createElement('canvas'), { width: w, height: Math.round(w * H / W) }); c.getContext('2d').drawImage(oc, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .86); },
  downloadProject, makeVersion, renderAll, initSeg, stSeg, applyPlan, ui: { toast, busy, say } };
})();
