/* Editroom features inside Reelsmith's Reels editor: colour grade + looks + .cube LUTs, speed ramps, clip fades,
   cut transitions, markers, in/out range, ripple delete, close gaps, detach audio, reverse, freeze frame,
   track mixer with meters, loudness targets, beat-synced cuts, transcript search and a local "Magic" bar.
   Engine maths: editroom.js (port of Editroom, MIT, © 2026 Wonder Assembly LLC — vendor/editroom/LICENSE.txt).
   Loaded before app.js; everything here runs only when app.js calls it, so it can use app.js's globals. */
const ER = window.Editroom;
const erLUTS = {};
(() => { try { const o = JSON.parse(localStorage.getItem('rs.luts') || '{}'); for (const k in o) { const L = ER.parseCube(o[k]); if (L) erLUTS[k] = L; } } catch (e) {} })();
const erDB = db => Math.pow(10, db / 20);
const erMarkColors = [['white', '#EDEDEA'], ['yellow', '#F2B33D'], ['green', '#6CC08B'], ['blue', '#5B9BF0'], ['purple', '#B07CF0'], ['red', '#F0503C']];
const ER_RAMPS = [
  ['slowmid', 'Slow-mo middle', [.3, .42, .58, .7], 1, .3, 1],
  ['fastslow', 'Fast → slow', [0, 0, .45, .7], 2.5, 2.5, .4],
  ['slowfast', 'Slow → fast', [.3, .55, 1, 1], .4, 2.5, 2.5],
  ['bullet', 'Bullet time', [.38, .46, .54, .62], 1.6, .2, 1.6],
  ['hit', 'Speed-ramp hit', [.2, .4, .6, .8], 2.2, .5, 2.2],
];
let erBypass = false, erGradeClip = null, erSnapBeats = true;

/* ---------- time mapping (ramps + reverse) ---------- */
const erMemo = new Map();
function erLen(c) {
  const r = c.ramp; if (!r) return Math.max(.001, (c.out - c.in) / (c.speed || 1));
  const k = c.in + '|' + c.out + '|' + r.inFrom + '|' + r.inTo + '|' + r.outFrom + '|' + r.outTo + '|' + r.startSpeed + '|' + r.endSpeed + '|' + r.mid;
  let v = erMemo.get(k); if (v == null) { v = ER.Ramp.span(r, c.in, c.out, r.mid); if (erMemo.size > 600) erMemo.clear(); erMemo.set(k, v); } return Math.max(.001, v);
}
function erFwd(c, t) { const dt = t - c.start, r = c.ramp; return r ? ER.Ramp.source(r, c.in, dt, r.mid) : c.in + dt * (c.speed || 1); }
function erSrc(c, t) { const s = erFwd(c, t); return c.reversed ? c.in + c.out - s : s; }
function erRate(c, t) { if (!c.ramp) return c.speed || 1; return ER.Ramp.speed(c.ramp, erFwd(c, t), c.ramp.mid); }
function erTimeOfSrc(c, s) { const r = c.ramp; return c.start + (r ? ER.Ramp.span(r, c.in, s, r.mid) : (s - c.in) / (c.speed || 1)); }
function erSrcClamped(c, t) { const d = project.media[c.media]?.duration || 1e9; return clamp(erSrc(c, t), 0, Math.max(0, d - .04)); }
/* split a clip at timeline t → [left, right] source ranges, reverse-aware */
function erSplitRanges(c, t) { const s = erSrc(c, t); return c.reversed ? [{ in: s, out: c.out }, { in: c.in, out: s }] : [{ in: c.in, out: s }, { in: s, out: c.out }]; }
/* change a clip's timing, then keep captions, effects and later clips in step (ripple) */
function erRetime(c, mutate) {
  const before = JSON.parse(JSON.stringify(c)), bEnd = clipEnd(before); mutate(c); const d = clipEnd(c) - bEnd;
  const map = t => { if (t >= bEnd - 1e-6) return t + d; if (t > before.start && !before.reversed && !c.reversed) return erTimeOfSrc(c, erFwd(before, t)); return t; };
  for (const o of project.clips) if (o !== c && o.track === 'video' && o.start >= bEnd - 1e-3) o.start = +(o.start + d).toFixed(3);
  project.words = project.words.map(w => ({ ...w, s: +map(w.s).toFixed(3), e: +map(w.e).toFixed(3) }));
  project.fx = project.fx.map(f => ({ ...f, start: +map(f.start).toFixed(3), end: +map(f.end).toFixed(3) }));
  engine.cache = {};
}

/* ---------- neighbours, cut transitions, fades ---------- */
function erVideo() { return project.clips.filter(c => c.track === 'video').sort((a, b) => a.start - b.start); }
function erPrev(c) { const v = erVideo(), p = v[v.indexOf(c) - 1]; return p && Math.abs(clipEnd(p) - c.start) < .04 ? p : null; }
function erNext(c) { const v = erVideo(), n = v[v.indexOf(c) + 1]; return n && Math.abs(clipEnd(c) - n.start) < .04 ? n : null; }
function erHalf(c) { if (!c || !c.transIn || c.track !== 'video') return 0; const p = erPrev(c); return p ? Math.min(c.transIn.dur / 2, clipLen(c) / 2, clipLen(p) / 2) : 0; }
function erTransAt(t) { for (const c of erVideo()) { const h = erHalf(c); if (h > 0 && t >= c.start - h && t < c.start + h) return { a: erPrev(c), b: c, u: (t - (c.start - h)) / (2 * h), kind: c.transIn.kind }; } return null; }
function erWindow(c) { const n = c.track === 'video' ? erNext(c) : null; return [c.start - erHalf(c), clipEnd(c) + (n ? erHalf(n) : 0)]; }
function erFade(c, t) { return ER.fadeGain(c, t - c.start, clipLen(c)); }
function erXfade(c, t) { // equal-power crossfade weight for audio across a cut transition
  const h1 = erHalf(c), n = c.track === 'video' ? erNext(c) : null, h2 = n ? erHalf(n) : 0, e = clipEnd(c); let g = 1;
  if (h1 > 0 && t < c.start + h1) g *= Math.sin(Math.PI / 2 * clamp((t - (c.start - h1)) / (2 * h1), 0, 1));
  if (h2 > 0 && t > e - h2) g *= Math.cos(Math.PI / 2 * clamp((t - (e - h2)) / (2 * h2), 0, 1)); return g;
}

/* ---------- frame pipeline: grade → fade → transition ---------- */
const erCv = [document.createElement('canvas'), document.createElement('canvas')];
function erCanvas(i, w, h) { const c = erCv[i]; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; }
function erGraded(c, el) { return !erBypass && c.grade && !ER.isNeutral(c.grade) ? ER.gradeFrame(el, c.grade, erLUTS) : el; }
function erPaint(x, c, el, t, alpha) {
  const f = erGraded(c, el), fw = f.videoWidth || f.width, fh = f.videoHeight || f.height; if (!fw || !fh) return;
  const pl = placeOf(c), W = R.W, H = R.H; x.save(); x.globalAlpha = alpha * erFade(c, t);
  if (pl.fit === 'blur') { const cr = R.placeRect(fw, fh, { fit: 'fill' }); x.filter = 'blur(40px) brightness(.7)'; x.drawImage(f, cr.x - 80, cr.y - 80, cr.w + 160, cr.h + 160); x.filter = 'none'; }
  else if (pl.fit === 'fit') { x.fillStyle = pl.bg || '#000'; x.fillRect(0, 0, W, H); }
  const r = R.placeRect(fw, fh, pl.fit === 'blur' ? { ...pl, fit: 'fit' } : pl); x.drawImage(f, r.x, r.y, r.w, r.h); x.restore();
}
function erFrame(t, s) {
  const tr = erTransAt(t);
  if (tr) {
    const W = R.W, H = R.H, cv = erCanvas(0, W, H), x = cv.getContext('2d'), ea = clipEl(tr.a), eb = clipEl(tr.b), u = tr.u;
    x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    if (tr.kind === 'dip') { if (u < .5) { if (ea) erPaint(x, tr.a, ea, t, 1 - u * 2); } else if (eb) erPaint(x, tr.b, eb, t, u * 2 - 1); }
    else if (tr.kind === 'wipe') {
      if (ea) erPaint(x, tr.a, ea, t, 1); const e = u * u * (3 - 2 * u), xw = e * W;
      if (eb) { x.save(); x.beginPath(); x.rect(0, 0, xw, H); x.clip(); erPaint(x, tr.b, eb, t, 1); x.restore(); }
      x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(xw - 2, 0, 4, H);
    } else { if (ea) erPaint(x, tr.a, ea, t, 1); if (eb) erPaint(x, tr.b, eb, t, u * u * (3 - 2 * u)); }
    return { src: cv, mask: null, place: { fit: 'fill', zoom: 1, x: 0, y: 0, bg: '#000' } };
  }
  const c = s.clip; if (!c || !s.src) return { src: s.src, mask: s.mask, place: placeOf(c) };
  let f = erGraded(c, s.src); const g = erFade(c, t);
  if (g < .999) { const fw = f.videoWidth || f.width, fh = f.videoHeight || f.height, cv = erCanvas(1, fw, fh), x = cv.getContext('2d'); x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, fw, fh); x.globalAlpha = g; x.drawImage(f, 0, 0, fw, fh); x.globalAlpha = 1; f = cv; }
  return { src: f, mask: s.mask, place: placeOf(c) };
}
async function erSeekPartners(t) { const tr = erTransAt(t); if (!tr) return; for (const c of [tr.a, tr.b]) { const el = clipEl(c); if (el && el.tagName === 'VIDEO') await seekEl(el, erSrcClamped(c, t)); } }
function erSyncClip(c, el, play) {
  const want = erSrcClamped(c, curT);
  if (c.reversed) { if (!el.paused) el.pause(); if (Math.abs(el.currentTime - want) > .03) el.currentTime = want; return; }
  el.playbackRate = clamp(erRate(c, curT), .0625, 16);
  if (play) { if (Math.abs(el.currentTime - want) > (c.ramp ? .12 : .2)) el.currentTime = want; if (el.paused) el.play().catch(() => {}); }
}

/* ---------- audio: clip pieces for the mix ---------- */
const erRev = {};
function erReversed(id, buf) { if (erRev[id]?.src === buf) return erRev[id].buf; const out = new AudioBuffer({ length: buf.length, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate }); for (let ch = 0; ch < buf.numberOfChannels; ch++) { const a = buf.getChannelData(ch), b = out.getChannelData(ch), n = a.length; for (let i = 0; i < n; i++) b[i] = a[n - 1 - i]; } erRev[id] = { src: buf, buf: out }; return out; }
function erTrackGain(track) { const M = project.mix || {}, t = M[track] || {}, solo = ['video', 'audio'].some(k => M[k]?.solo); if (t.mute || (solo && !t.solo)) return 0; return erDB(t.gainDB || 0); }
function erAudioItems(c, buf) {
  const md = buf.duration, [ts, te] = erWindow(c), vol = (c.volume ?? 1) * erTrackGain(c.track), base = { volume: vol, muted: c.muted || vol === 0, track: c.track };
  const A = project.audio, mus = c.track === 'audio', len = clipLen(c), gfi = mus ? Math.min(A.fadeIn || 0, len / 2) : 0, gfo = mus ? Math.min(A.fadeOut || 0, len / 2) : 0;
  const auto = t => (gfi > 0 ? clamp((t - c.start) / gfi, 0, 1) : 1) * (gfo > 0 ? clamp((c.start + len - t) / gfo, 0, 1) : 1);
  const gain = t => erFade(c, t) * erXfade(c, t) * auto(t), shaped = !!(c.fadeIn || c.fadeOut || gfi || gfo || ts < c.start - 1e-4 || te > clipEnd(c) + 1e-4);
  base.ownFades = true;
  const curve = (a, b) => { if (!shaped) return null; const n = Math.max(2, Math.ceil((b - a) * 60)); const k = new Float32Array(n); for (let i = 0; i < n; i++) k[i] = gain(a + (b - a) * i / (n - 1)); return k; };
  if (!c.ramp && !c.reversed) {
    const sp = c.speed || 1; let a = ts, sIn = erSrc(c, a); if (sIn < 0) { a += -sIn / sp; sIn = 0; } let sOut = Math.min(erSrc(c, te), md), b = a + (sOut - sIn) / sp;
    if (b - a < .01) return []; return [{ ...base, start: Math.max(0, a), in: sIn, out: sOut, speed: sp, buf, curve: curve(a, b) }];
  }
  const rb = c.reversed ? erReversed(c.media, buf) : buf, out = [], step = .1;
  for (let a = ts; a < te - 1e-4; a += step) {
    const b = Math.min(te, a + step); let s0 = erSrc(c, a), s1 = erSrc(c, b); if (c.reversed) { s0 = md - s0; s1 = md - s1; }
    if (s0 < 0 || s1 > md || s1 - s0 < 1e-4) continue; out.push({ ...base, start: Math.max(0, a), in: s0, out: s1, speed: (s1 - s0) / (b - a), buf: rb, curve: curve(a, b) });
  }
  return out;
}
let erLoudInfo = null;
function erApplyLoudness(mix) { const tg = project.audio.loud; erLoudInfo = null; if (!mix || tg == null) return mix; const r = ER.toTarget(mix, tg, -1); if (r.before && r.after) erLoudInfo = { target: tg, before: r.before.lufs, after: r.after.lufs, peak: r.after.peakDB }; return r.buf; }
function erLoudTag() { return erLoudInfo ? ` · ${erLoudInfo.after.toFixed(1)} LUFS` : ''; }

/* meters */
let erAn = null, erMeterRAF = 0;
function erTapMeter(srcNode) {
  try { const sp = actx.createChannelSplitter(2); erAn = [actx.createAnalyser(), actx.createAnalyser()]; erAn.forEach(a => a.fftSize = 1024); srcNode.connect(sp); sp.connect(erAn[0], 0); sp.connect(erAn[1], 1); } catch (e) { erAn = null; }
  cancelAnimationFrame(erMeterRAF); const buf = new Float32Array(1024), hold = [0, 0];
  const loop = () => { const m = $('#erMeter'); if (!m) return; if (!playing || !erAn) { m.querySelectorAll('i').forEach(i => i.style.transform = 'scaleX(0)'); m.classList.remove('clip'); return; }
    let clip = false; erAn.forEach((a, k) => { a.getFloatTimeDomainData(buf); let pk = 0; for (let i = 0; i < buf.length; i++) pk = Math.max(pk, Math.abs(buf[i])); if (pk >= .99) clip = true; const db = pk > 0 ? 20 * Math.log10(pk) : -60; hold[k] = Math.max(db, hold[k] - .6); const el = m.children[k]; if (el) el.firstChild.style.transform = `scaleX(${clamp((hold[k] + 48) / 48, 0, 1)})`; });
    m.classList.toggle('clip', clip); erMeterRAF = requestAnimationFrame(loop); };
  erMeterRAF = requestAnimationFrame(loop);
}

/* ---------- markers + in/out ---------- */
function erMarkers() { return project.markers || (project.markers = []); }
function erAddMarker(t = curT, color = 'yellow', name = '') { const m = { id: uid('m'), t: +t.toFixed(3), color, name }; erMarkers().push(m); erMarkers().sort((a, b) => a.t - b.t); commit(); renderTimeline(); toast(`Marker at ${fmt(t)}`, 1600, { label: 'Name it', fn: () => erMarkerList(m.id) }); return m; }
function erJumpMarker(dir) { const l = erMarkers().map(m => m.t).concat(project.inP ?? [], project.outP ?? []).sort((a, b) => a - b); const t = dir > 0 ? l.find(x => x > curT + .01) : [...l].reverse().find(x => x < curT - .01); if (t != null) { stop(); seekTo(t); } else toast(dir > 0 ? 'No marker after the playhead' : 'No marker before the playhead'); }
function erSetIn(t = curT) { project.inP = +t.toFixed(3); if (project.outP != null && project.outP <= project.inP) project.outP = null; commit(); renderTimeline(); toast('In point ' + fmt(t), 1400); }
function erSetOut(t = curT) { project.outP = +t.toFixed(3); if (project.inP != null && project.inP >= project.outP) project.inP = null; commit(); renderTimeline(); toast('Out point ' + fmt(t), 1400); }
function erClearIO() { project.inP = project.outP = null; commit(); renderTimeline(); toast('In and out cleared', 1400); }
function erRulerExtra() {
  let h = ''; const io = [project.inP, project.outP];
  if (io[0] != null || io[1] != null) { const a = io[0] ?? 0, b = io[1] ?? duration(); h += `<div class="erio" style="left:${a * pxs}px;width:${Math.max(2, (b - a) * pxs)}px" title="Export range ${fmt(a)} → ${fmt(b)}"></div>`; if (io[0] != null) h += `<div class="eriob l" style="left:${io[0] * pxs}px" title="In (I)"></div>`; if (io[1] != null) h += `<div class="eriob r" style="left:${io[1] * pxs}px" title="Out (O)"></div>`; }
  for (const m of erMarkers()) { const col = (erMarkColors.find(c => c[0] === m.color) || erMarkColors[1])[1]; h += `<div class="ermk" data-mk="${m.id}" style="left:${m.t * pxs}px;--mc:${col}" title="${esc(m.name || 'Marker')} · ${fmt(m.t)} — click to jump, double-click to edit, Alt+click to remove"><b></b>${m.name && pxs > 30 ? `<span>${esc(m.name)}</span>` : ''}</div>`; }
  const bt = erBeatTimes(); if (bt.length && pxs > 18) for (const b of bt) h += `<div class="erbt" style="left:${b * pxs}px"></div>`;
  return h;
}
function erBindRuler() {
  $$('#rulerLane .ermk').forEach(el => { el.onpointerdown = e => { e.stopPropagation(); const m = erMarkers().find(x => x.id === el.dataset.mk); if (!m) return; if (e.altKey) { project.markers = erMarkers().filter(x => x !== m); commit(); renderTimeline(); return; } stop(); seekTo(m.t); }; el.ondblclick = e => { e.stopPropagation(); erMarkerList(el.dataset.mk); }; });
}
function erMarkerList(focusId) {
  const L = erMarkers(); if (!L.length) return toast('No markers yet — press M to add one at the playhead');
  modal(`<h3>Markers</h3><p class="desc">Name them, colour them, jump to them. Keys: <span class="kbd">M</span> add · <span class="kbd">;</span> previous · <span class="kbd">'</span> next.</p>
    <div class="ermlist">${L.map(m => `<div class="ermrow" data-id="${m.id}"><button class="btn sm" data-go>${fmt(m.t)}</button><input type="text" value="${esc(m.name || '')}" placeholder="Marker name" data-nm><div class="ermcols">${erMarkColors.map(([k, v]) => `<button title="${k}" data-col="${k}" style="background:${v}" class="${m.color === k ? 'on' : ''}"></button>`).join('')}</div><button class="ibtn" data-del title="Remove">${ic('trash')}</button></div>`).join('')}</div>
    <p style="display:flex;gap:8px;justify-content:flex-end;margin:14px 0 0"><button class="btn ghost" id="ermClr">Remove all</button><button class="btn pri" onclick="modal()">Done</button></p>`);
  $$('.ermrow').forEach(r => { const m = L.find(x => x.id === r.dataset.id); r.querySelector('[data-go]').onclick = () => { modal(); stop(); seekTo(m.t); }; const nm = r.querySelector('[data-nm]'); nm.onchange = () => { m.name = nm.value.trim(); commit(); renderTimeline(); }; if (m.id === focusId) setTimeout(() => nm.focus(), 30);
    r.querySelectorAll('[data-col]').forEach(b => b.onclick = () => { m.color = b.dataset.col; commit(); renderTimeline(); erMarkerList(m.id); }); r.querySelector('[data-del]').onclick = () => { project.markers = erMarkers().filter(x => x !== m); commit(); renderTimeline(); project.markers.length ? erMarkerList() : modal(); }; });
  $('#ermClr').onclick = () => { project.markers = []; commit(); renderTimeline(); modal(); };
}

/* ---------- edit operations ---------- */
function erSelClip() { const o = sel?.kind === 'clip' ? findSel() : null; return o || clipAt(curT); }
function erRippleDelete() {
  const c = sel?.kind === 'clip' ? findSel() : null; if (!c) return toast('Select a clip to ripple delete');
  if (c.track === 'video') { cutRanges([[c.start, clipEnd(c)]]); toast('Ripple deleted — the gap closed', 2500, { label: 'Undo', fn: undo }); return; }
  const len = clipLen(c), e = clipEnd(c); project.clips = project.clips.filter(x => x !== c); for (const o of project.clips) if (o.track === c.track && o.start >= e - 1e-3) o.start = +(o.start - len).toFixed(3);
  sel = null; commit(); renderAll(); seekTo(curT); toast('Ripple deleted', 2500, { label: 'Undo', fn: undo });
}
function erCloseGaps() {
  const v = erVideo(), gaps = []; let end = 0; for (const c of v) { if (c.start > end + .02) gaps.push([end, c.start]); end = Math.max(end, clipEnd(c)); }
  if (!gaps.length) return toast('No gaps between your clips'); const total = gaps.reduce((s, [a, b]) => s + b - a, 0); cutRanges(gaps); toast(`Closed ${gaps.length} gap${gaps.length > 1 ? 's' : ''} · ${total.toFixed(1)}s`);
}
function erDetach(c = erSelClip()) {
  if (!c || c.track !== 'video') return toast('Select a video clip'); const m = project.media[c.media]; if (!m || m.type !== 'video' || !media[c.media]?.audioBuf) return toast('This clip has no sound to detach');
  const a = { ...JSON.parse(JSON.stringify(c)), id: uid('c'), track: 'audio', detached: true, transIn: null, grade: undefined, volume: c.volume ?? 1 }; c.muted = true;
  const clash = project.clips.some(o => o.track === 'audio' && o.start < clipEnd(c) && clipEnd(o) > c.start); project.clips.push(a); commit(); renderAll(); select('clip', a.id);
  toast(clash ? 'Sound detached — it overlaps music on the Music track' : 'Sound detached to the Music track');
}
function erReverse(c = erSelClip()) { if (!c || project.media[c.media]?.type === 'image') return toast('Select a video or audio clip'); c.reversed = !c.reversed; engine.cache = {}; commit(); renderTimeline(); renderInsp(); seekTo(curT); toast(c.reversed ? 'Reversed — plays backwards (export is frame-exact)' : 'Playing forwards again'); }
async function erFreeze(len = 1) {
  const c = clipAt(curT); if (!c) return toast('Put the playhead over a clip'); const el = clipEl(c); if (!el) return; if (el.tagName === 'VIDEO') await seekEl(el, erSrcClamped(c, curT));
  const w = el.videoWidth || el.width, h = el.videoHeight || el.height, cv = Object.assign(document.createElement('canvas'), { width: w, height: h }); cv.getContext('2d').drawImage(el, 0, 0, w, h);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')), id = uid('i'), file = new File([blob], `freeze-${fmt(curT, false).replace(':', '-')}.png`, { type: 'image/png' }); await loadMedia(id, file, 'image');
  const t = curT; if (t > c.start + .05 && t < clipEnd(c) - .05) { const [l, r] = erSplitRanges(c, t), b = { ...JSON.parse(JSON.stringify(c)), id: uid('c'), start: +t.toFixed(3), ...r, transIn: null, fadeIn: 0 }; Object.assign(c, l, { fadeOut: 0 }); project.clips.push(b); }
  for (const o of project.clips) if (o.track === 'video' && o.start >= t - 1e-3) o.start = +(o.start + len).toFixed(3);
  project.words = project.words.map(w => w.s >= t ? { ...w, s: +(w.s + len).toFixed(3), e: +(w.e + len).toFixed(3) } : w);
  project.fx = project.fx.map(f => f.start >= t ? { ...f, start: +(f.start + len).toFixed(3), end: +(f.end + len).toFixed(3) } : f.end > t ? { ...f, end: +(f.end + len).toFixed(3) } : f);
  const fz = { id: uid('c'), media: id, track: 'video', start: +t.toFixed(3), in: 0, out: len, volume: 0, muted: true, speed: 1, fit: c.fit || 'fill', zoom: c.zoom || 1, x: c.x || 0, y: c.y || 0, grade: c.grade ? JSON.parse(JSON.stringify(c.grade)) : undefined, freeze: true };
  project.clips.push(fz); engine.cache = {}; commit(); renderAll(); select('clip', fz.id); seekTo(t + .02); toast(`Freeze frame · ${len}s`);
}
function erSetRamp(c, id) {
  const p = ER_RAMPS.find(r => r[0] === id);
  erRetime(c, o => { if (!p) { delete o.ramp; return; } const [, , pts, st, mid, en] = p; o.ramp = Object.assign(ER.Ramp.drawn(o.in, o.out, pts, st, en, mid) || {}, { mid, preset: id }); if (!o.ramp.inFrom && o.ramp.inFrom !== 0) delete o.ramp; });
  commit(); renderTimeline(); renderInsp(); seekTo(curT);
}
function erSetSpeed(c, v) { erRetime(c, o => { o.speed = v; delete o.ramp; }); }
function erRampSVG(c) {
  const len = clipLen(c), N = 60, pts = []; let mx = 1, mn = 1; for (let i = 0; i <= N; i++) { const v = erRate(c, c.start + len * i / N); pts.push(v); mx = Math.max(mx, v); mn = Math.min(mn, v); }
  const lo = Math.log2(Math.min(mn, .25)), hi = Math.log2(Math.max(mx, 4)), y = v => 6 + (1 - (Math.log2(v) - lo) / (hi - lo)) * 58, d = pts.map((v, i) => `${i ? 'L' : 'M'}${(i / N * 240).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  return `<svg class="erramp" viewBox="0 0 240 70" preserveAspectRatio="none"><line x1="0" x2="240" y1="${y(1)}" y2="${y(1)}" class="one"/><path d="${d}"/><text x="4" y="${y(1) - 3}">1×</text><text x="236" y="12" text-anchor="end">${mx.toFixed(1)}× max · ${mn.toFixed(2)}× min</text></svg>`;
}

/* ---------- beats ---------- */
function erMusicClip() { return project.clips.filter(c => c.track === 'audio' && !c.detached && media[c.media]?.audioBuf).sort((a, b) => a.start - b.start)[0]; }
async function erAnalyze(c, quiet) {
  const m = media[c.media]; if (!m?.audioBuf) return null; if (m.beats !== undefined) return m.beats;
  if (!quiet) toast('Finding the beat…', 1500); await new Promise(r => setTimeout(r, 30));
  const b = m.audioBuf, n = b.length, step = 2, x = new Float32Array(Math.floor(n / step)); const L = b.getChannelData(0), Rr = b.numberOfChannels > 1 ? b.getChannelData(1) : L;
  for (let i = 0; i < x.length; i++) { const j = i * step; x[i] = (L[j] + Rr[j] + L[j + 1] + Rr[j + 1]) / 4; }
  m.beats = ER.beats(x, b.sampleRate / step); if (m.beats) project.media[c.media].bpm = +m.beats.bpm.toFixed(1); return m.beats;
}
function erBeatTimes(bars) {
  const c = erMusicClip(); if (!c) return []; const bt = media[c.media]?.beats; if (!bt) return []; const sp = c.speed || 1, out = [];
  bt.beats.forEach((b, i) => { if (b < c.in || b > c.out) return; if (bars && (i - bt.barPhase) % 4 !== 0) return; out.push(+(c.start + (b - c.in) / sp).toFixed(3)); }); return out;
}
async function erCutToBeat() {
  const mc = erMusicClip(); if (!mc) return toast('Add a song to the Music track first'); const bt = await erAnalyze(mc); if (!bt) return toast('Could not find a steady beat in that song');
  const beats = erBeatTimes(), bars = erBeatTimes(true), v = erVideo(); if (!v.length) return toast('Add video clips first'); if (beats.length < 4) return toast('The song is too short to cut to');
  let shift = 0, moved = 0; const maps = [];
  for (let i = 0; i < v.length; i++) {
    const c = v[i], s0 = c.start, e0 = clipEnd(c); c.start = +(c.start + shift).toFixed(3); const end = clipEnd(c), per = 60 / bt.bpm;
    const near = (l, tol) => { const p = l.filter(b => b > c.start + .35); if (!p.length) return null; const b = p.reduce((a, x) => Math.abs(x - end) < Math.abs(a - end) ? x : a); return Math.abs(b - end) <= tol ? b : null; };
    const target = (i === v.length - 1 ? near(bars, per * 2.01) : null) ?? near(beats, per * .6);
    if (target == null) { maps.push([s0, e0, c.start - s0, clipEnd(c)]); continue; }
    const md = project.media[c.media]?.type === 'image' ? 3600 : project.media[c.media]?.duration || c.out;
    const want = target - c.start;
    if (project.media[c.media]?.type === 'image') c.out = +want.toFixed(3);
    else if (c.reversed) c.in = +clamp(c.out - want * (c.speed || 1), 0, c.out - .1).toFixed(3);
    else { let s = erSrc(c, c.start + want); c.out = +clamp(s, c.in + .1, md).toFixed(3); }
    if (Math.abs(clipEnd(c) - end) > .01) moved++; shift += clipEnd(c) - end; maps.push([s0, e0, c.start - s0, clipEnd(c)]);
  }
  const mapT = t => { for (const [s0, e0, d, ne] of maps) if (t >= s0 - 1e-6 && t < e0 + 1e-6) return Math.min(t + d, ne); return t + shift; };
  project.words = project.words.map(w => { const s = mapT(w.s), e = mapT(w.e); return { ...w, s: +s.toFixed(3), e: +Math.max(s + .02, e).toFixed(3) }; }).filter((w, i, a) => !a.slice(0, i).some(o => o.s === w.s && o.e === w.e && o.w === w.w));
  project.fx = project.fx.map(f => ({ ...f, start: +mapT(f.start).toFixed(3), end: +Math.max(mapT(f.start) + .1, mapT(f.end)).toFixed(3) }));
  engine.cache = {}; commit(); renderAll(); seekTo(curT); toast(`Cut to the beat · ${bt.bpm.toFixed(0)} BPM · ${moved} cut${moved === 1 ? '' : 's'} moved${bars.length ? ', ends on a bar' : ''}`, 3200, { label: 'Undo', fn: undo });
}
async function erBeatMarkers() { const mc = erMusicClip(); if (!mc) return toast('Add a song to the Music track first'); if (!await erAnalyze(mc)) return toast('Could not find a steady beat'); const b = erBeatTimes(true); project.markers = erMarkers().filter(m => !m.beat); for (const t of b) erMarkers().push({ id: uid('m'), t, color: 'purple', name: '', beat: true }); erMarkers().sort((a, c) => a.t - c.t); commit(); renderTimeline(); toast(`${b.length} bar markers added`); }
async function erMatchLevels() {
  const list = erVideo().filter(c => !c.muted && media[c.media]?.audioBuf), res = []; if (!list.length) return toast('No clips with sound');
  for (const c of list) { const b = media[c.media].audioBuf, a = Math.floor(Math.min(c.in, c.out) * b.sampleRate), z = Math.floor(Math.max(c.in, c.out) * b.sampleRate); if (z - a < b.sampleRate * .5) continue; const sl = new AudioBuffer({ length: z - a, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate }); for (let ch = 0; ch < b.numberOfChannels; ch++) sl.copyToChannel(b.getChannelData(ch).subarray(a, z), ch); const m = ER.measure(sl); if (m) res.push([c, m.lufs]); }
  if (!res.length) return toast('Clips are too short or silent to measure'); const target = -16;
  for (const [c, l] of res) c.volume = +clamp(erDB(target - l), .05, 2).toFixed(2); commit(); renderInsp(); toast(`Matched ${res.length} clip${res.length > 1 ? 's' : ''} to ${target} LUFS`);
}

/* ---------- Color panel ---------- */
function erGradeTarget() { const o = sel?.kind === 'clip' ? findSel() : null; return o && o.track === 'video' ? o : clipAt(curT); }
function erGradeOf(c) { return c.grade || (c.grade = JSON.parse(JSON.stringify(ER.NEUTRAL))); }
let erThumbSrc = null;
function erThumbBase(c) { const el = clipEl(c); if (!el) return null; const w = el.videoWidth || el.width, h = el.videoHeight || el.height; if (!w) return null; const cv = erThumbSrc || (erThumbSrc = Object.assign(document.createElement('canvas'), { width: 96, height: 120 })), x = cv.getContext('2d'), s = Math.max(96 / w, 120 / h); x.drawImage(el, (96 - w * s) / 2, (120 - h * s) / 2, w * s, h * s); return cv; }
function panelColor(L) {
  const c = erGradeTarget(), names = ['None', ...ER.LOOKS, ...Object.keys(erLUTS)];
  if (!c || project.media[c.media]?.type === 'audio') { L.innerHTML = `<div class="ph"><h2>Color</h2></div><div class="pbody"><div class="tip">${ic('palette')}<span>Select a video clip (or put the playhead over one) to grade it. Looks, LUTs, exposure, white balance and colour wheels — ported from Editroom.</span></div></div>`; return; }
  const g = erGradeOf(c), sl = (id, label, min, max, step, v, unit = '') => `<div class="field"><label>${label} <span id="${id}v">${(+v).toFixed(step < 1 ? 2 : 0)}${unit}</span></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
  L.innerHTML = `<div class="ph"><h2>Color</h2><span class="desc">${esc(project.media[c.media]?.name || '')}</span></div><div class="pbody">
    <div class="card"><h3>${ic('palette')}Looks</h3><div class="erlooks">${names.map(n => `<button class="erlook ${(g.look || 'None') === n ? 'on' : ''}" data-look="${esc(n)}"><canvas width="96" height="120"></canvas><span>${esc(n)}</span></button>`).join('')}</div>
      <div class="field" style="margin-top:10px;${g.look ? '' : 'opacity:.45;pointer-events:none'}"><label>Look intensity <span id="gIv">${Math.round((g.lookIntensity ?? 1) * 100)}%</span></label><input type="range" id="gI" min="0" max="1" step=".01" value="${g.lookIntensity ?? 1}"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="gLut">${ic('upload')}Import .cube LUT</button>${Object.keys(erLUTS).length ? `<button class="btn sm ghost" id="gLutClr">Remove LUTs</button>` : ''}</div><input type="file" id="gLutF" accept=".cube" hidden></div>
    <div class="card"><h3>${ic('sun')}Light & white balance</h3>
      ${sl('gE', 'Exposure', -2, 2, .05, g.exposure || 0, ' st')}${sl('gC', 'Contrast', -50, 50, 1, g.contrast || 0)}${sl('gS', 'Saturation', -100, 100, 1, g.saturation || 0)}${sl('gT', 'Temperature', -50, 50, 1, g.temperature || 0)}${sl('gN', 'Tint', -50, 50, 1, g.tint || 0)}</div>
    <div class="card"><h3>${ic('palette')}Colour wheels</h3><div class="erwheels">${['shadows', 'midtones', 'highlights'].map(k => `<div class="erwh"><div class="erw" data-w="${k}"><i></i></div><span>${k[0].toUpperCase() + k.slice(1)}</span></div>`).join('')}</div><p class="desc" style="margin:8px 0 0">Drag a dot to tint that range · double-click to reset.</p></div>
    <div class="card"><div class="acts" style="flex-wrap:wrap"><button class="btn" id="gCmp" title="Hold to see the original">Hold to compare</button><button class="btn" id="gCopy">${ic('copy')}Copy</button><button class="btn" id="gPaste" ${erGradeClip ? '' : 'disabled'}>Paste</button><button class="btn" id="gAll">Apply to all clips</button><button class="btn ghost" id="gRst">${ic('reset')}Reset</button></div></div>
    <div class="tip">${ic('palette')}<span>The grade runs on your GPU and goes into the export exactly as you see it. Colour engine from Editroom (MIT).</span></div></div>`;
  const paintThumbs = (tries) => { const el = clipEl(c), ok = el && (el.tagName !== 'VIDEO' || el.readyState >= 2), base = ok ? erThumbBase(c) : null;
    if (!base) { if (tries > 0) setTimeout(() => { if (tab === 'color' && L.querySelector('.erlook')) { if (el && el.tagName === 'VIDEO' && el.readyState < 2) seekEl(el, erSrcClamped(c, clamp(curT, c.start, clipEnd(c) - .05))).then(() => paintThumbs(tries - 1)); else paintThumbs(tries - 1); } }, 400); return; }
    L.querySelectorAll('.erlook').forEach(b => { const n = b.dataset.look, x = b.querySelector('canvas').getContext('2d'), f = n === 'None' ? base : ER.gradeFrame(base, { ...ER.NEUTRAL, look: n, lookIntensity: 1 }, erLUTS, 200); x.drawImage(f, 0, 0, 96, 120); }); };
  paintThumbs(8);
  L.querySelectorAll('.erlook').forEach(b => { const n = b.dataset.look;
    b.onclick = () => { g.look = n === 'None' ? null : n; if (g.look && g.lookIntensity == null) g.lookIntensity = 1; commit(); draw(); panelColor(L); }; });
  const live = () => { draw(); }, done = () => { commit(); renderInsp(); };
  const bindS = (id, key, dec) => { const el = $('#' + id); el.oninput = () => { g[key] = +el.value; $('#' + id + 'v').textContent = (+el.value).toFixed(dec) + (key === 'exposure' ? ' st' : ''); live(); }; el.onchange = done; el.ondblclick = () => { el.value = 0; el.oninput(); done(); }; };
  bindS('gE', 'exposure', 2); bindS('gC', 'contrast', 0); bindS('gS', 'saturation', 0); bindS('gT', 'temperature', 0); bindS('gN', 'tint', 0);
  $('#gI').oninput = e => { g.lookIntensity = +e.target.value; $('#gIv').textContent = Math.round(g.lookIntensity * 100) + '%'; live(); }; $('#gI').onchange = done;
  L.querySelectorAll('.erw').forEach(w => { const k = w.dataset.w, dot = w.firstElementChild, put = () => { const p = g[k] || { x: 0, y: 0 }; dot.style.left = (50 + p.x * 50) + '%'; dot.style.top = (50 - p.y * 50) + '%'; }; put();
    w.onpointerdown = e => { w.setPointerCapture(e.pointerId); const mv = ev => { const r = w.getBoundingClientRect(); let x = ((ev.clientX - r.left) / r.width - .5) * 2, y = -((ev.clientY - r.top) / r.height - .5) * 2; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } g[k] = { x: +x.toFixed(3), y: +y.toFixed(3) }; put(); live(); }; mv(e); w.onpointermove = mv; w.onpointerup = () => { w.onpointermove = null; done(); }; };
    w.ondblclick = () => { g[k] = { x: 0, y: 0 }; put(); live(); done(); }; });
  const cmp = $('#gCmp'); cmp.onpointerdown = () => { erBypass = true; draw(); }; cmp.onpointerup = cmp.onpointerleave = () => { if (erBypass) { erBypass = false; draw(); } };
  $('#gCopy').onclick = () => { erGradeClip = JSON.parse(JSON.stringify(g)); toast('Grade copied'); panelColor(L); };
  $('#gPaste').onclick = () => { if (!erGradeClip) return; c.grade = JSON.parse(JSON.stringify(erGradeClip)); commit(); draw(); panelColor(L); toast('Grade pasted'); };
  $('#gAll').onclick = () => { const n = erVideo().filter(o => project.media[o.media]?.type !== 'audio'); n.forEach(o => { if (o !== c) o.grade = JSON.parse(JSON.stringify(g)); }); commit(); draw(); toast(`Grade applied to ${n.length} clips`); };
  $('#gRst').onclick = () => { c.grade = JSON.parse(JSON.stringify(ER.NEUTRAL)); commit(); draw(); panelColor(L); renderInsp(); };
  $('#gLut').onclick = () => { $('#gLutF').value = ''; $('#gLutF').click(); };
  $('#gLutF').onchange = async e => { const f = e.target.files[0]; if (!f) return; const txt = await f.text(), Lc = ER.parseCube(txt); if (!Lc) return toast('That .cube file is not a 3D LUT this editor can read', 3500); const name = f.name.replace(/\.cube$/i, '').slice(0, 28); erLUTS[name] = Lc; try { const o = JSON.parse(localStorage.getItem('rs.luts') || '{}'); o[name] = txt; localStorage.setItem('rs.luts', JSON.stringify(o)); } catch (err) { toast('LUT loaded for this session (too big to remember)', 3000); } g.look = name; g.lookIntensity = 1; commit(); draw(); panelColor(L); toast(`LUT “${name}” applied`); };
  if ($('#gLutClr')) $('#gLutClr').onclick = () => { for (const k in erLUTS) delete erLUTS[k]; try { localStorage.removeItem('rs.luts'); } catch (e) {} project.clips.forEach(o => { if (o.grade?.look && !ER.LOOKS.includes(o.grade.look)) o.grade.look = null; }); commit(); draw(); panelColor(L); };
}

/* ---------- inspector sections for a clip ---------- */
function erInspClip(I, o, d, re) {
  const isV = o.track === 'video', isImg = d.type === 'image', prev = isV ? erPrev(o) : null, g = o.grade, graded = g && !ER.isNeutral(g);
  const curves = ER.CURVES.map(([k, n]) => `<option value="${k}">${n}</option>`).join(''), sel2 = (id, v) => `<select id="${id}">${curves.replace(`value="${v || 'linear'}"`, `value="${v || 'linear'}" selected`)}</select>`;
  let h = '';
  if (isV) h += `<div class="isec"><h4>Color <button class="btn sm" id="eCol">${ic('palette')}Open Color</button></h4><p class="desc" style="margin:0">${graded ? `${esc(g.look || 'Custom grade')}${g.look ? ` · ${Math.round((g.lookIntensity ?? 1) * 100)}%` : ''}${g.exposure ? ` · ${g.exposure > 0 ? '+' : ''}${(+g.exposure).toFixed(2)} st` : ''}` : 'No grade yet — looks, LUTs and wheels live in the Color tab.'}</p></div>`;
  if (isV && !isImg) h += `<div class="isec"><h4>Speed ramp</h4><div class="chips" style="flex-wrap:wrap">${[['', 'Off'], ...ER_RAMPS.map(r => [r[0], r[1]])].map(([k, n]) => `<button class="chip ${(o.ramp?.preset || '') === k ? 'on' : ''}" data-ramp="${k}">${n}</button>`).join('')}</div>${o.ramp ? erRampSVG(o) + `<p class="desc" style="margin:4px 0 0">Captions and later clips moved with the new length. Speed buttons above switch the ramp off.</p>` : ''}</div>`;
  h += `<div class="isec"><h4>Fades</h4><div class="two"><div class="field"><label>Fade in (s)</label><input type="number" id="eFi" min="0" max="10" step=".1" value="${o.fadeIn || 0}"></div><div class="field"><label>Curve</label>${sel2('eFic', o.fadeInCurve)}</div></div>
    <div class="two"><div class="field"><label>Fade out (s)</label><input type="number" id="eFo" min="0" max="10" step=".1" value="${o.fadeOut || 0}"></div><div class="field"><label>Curve</label>${sel2('eFoc', o.fadeOutCurve)}</div></div><p class="desc" style="margin:0">${isV ? 'Picture fades to black, sound fades with it.' : 'Sound fades with the chosen curve.'}</p></div>`;
  if (prev) h += `<div class="isec"><h4>Transition from previous clip</h4>${segCtl('eTk', ['none', 'dissolve', 'dip', 'wipe'], o.transIn?.kind || 'none', ['None', 'Dissolve', 'Dip', 'Wipe'])}${o.transIn ? `<div class="field" style="margin-top:8px"><label>Duration <span id="eTdv">${(o.transIn.dur).toFixed(2)}s</span></label><input type="range" id="eTd" min=".1" max="2" step=".05" value="${o.transIn.dur}"></div>` : ''}</div>`;
  if (!isImg) h += `<div class="isec"><h4>Edit</h4><div class="acts" style="flex-wrap:wrap"><button class="btn" id="eRip" title="Delete and close the gap (Shift+Delete)">${ic('trash')}Ripple delete</button>${isV && d.type === 'video' && media[o.media]?.audioBuf ? `<button class="btn" id="eDet">${ic('music')}Detach audio</button>` : ''}<button class="btn ${o.reversed ? 'on' : ''}" id="eRev">${ic('swap')}${o.reversed ? 'Reversed' : 'Reverse'}</button>${isV ? `<button class="btn" id="eFrz" title="Hold the frame under the playhead (F)">${ic('pause')}Freeze frame</button>` : ''}</div></div>`;
  else h += `<div class="isec"><div class="acts"><button class="btn" id="eRip">${ic('trash')}Ripple delete</button></div></div>`;
  const secs = I.querySelectorAll('.isec'), last = secs[secs.length - 1]; last.insertAdjacentHTML('beforebegin', h);
  if ($('#eCol')) $('#eCol').onclick = () => { tab = 'color'; renderLeft(); if (typeof setLeft === 'function') setLeft(true); };
  I.querySelectorAll('[data-ramp]').forEach(b => b.onclick = () => erSetRamp(o, b.dataset.ramp));
  const fd = (id, key) => { const el = $('#' + id); if (el) el.onchange = () => { o[key] = +clamp(+el.value || 0, 0, Math.max(0, clipLen(o) - (key === 'fadeIn' ? o.fadeOut || 0 : o.fadeIn || 0))).toFixed(2); re(); renderInsp(); }; };
  fd('eFi', 'fadeIn'); fd('eFo', 'fadeOut'); $('#eFic').onchange = e => { o.fadeInCurve = e.target.value; re(); }; $('#eFoc').onchange = e => { o.fadeOutCurve = e.target.value; re(); };
  if ($('#eTk')) bindSeg('eTk', v => { o.transIn = v === 'none' ? null : { kind: v, dur: o.transIn?.dur || .5 }; re(); renderInsp(); });
  if ($('#eTd')) { $('#eTd').oninput = e => { o.transIn.dur = +e.target.value; $('#eTdv').textContent = o.transIn.dur.toFixed(2) + 's'; draw(); }; $('#eTd').onchange = () => re(); }
  if ($('#eRip')) $('#eRip').onclick = erRippleDelete; if ($('#eDet')) $('#eDet').onclick = () => erDetach(o); if ($('#eRev')) $('#eRev').onclick = () => erReverse(o); if ($('#eFrz')) $('#eFrz').onclick = () => erFreeze(1);
}

/* ---------- Transitions tab: cut transitions block ---------- */
function erCutTransBlock(L) {
  const body = L.querySelector('.pbody'); if (!body) return; const cuts = erVideo().filter(c => erPrev(c)), on = cuts.filter(c => c.transIn).length;
  body.insertAdjacentHTML('afterbegin', `<div class="card ercut"><h3>${ic('swap')}Cut transitions <span class="desc" style="margin-left:auto">${on}/${cuts.length} cuts</span></h3><p class="desc" style="margin:0 0 10px">Real blends between two clips — the outgoing and incoming shots overlap, sound crossfades too.</p>
    <div class="erkinds">${ER.TRANSITIONS.map(([k, n]) => `<button class="erkind" data-k="${k}"><i class="ek-${k}"></i><span>${n}</span></button>`).join('')}</div>
    <div class="field" style="margin-top:10px"><label>Duration <span id="ctdv">0.50s</span></label><input type="range" id="ctd" min=".1" max="2" step=".05" value=".5"></div>
    <button class="btn pri" id="ctAll" style="width:100%" ${cuts.length ? '' : 'disabled'}>Apply to all cuts</button><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><button class="btn" id="ctOne" ${cuts.length ? '' : 'disabled'}>Nearest cut</button><button class="btn ghost" id="ctOff" ${on ? '' : 'disabled'}>Remove all</button></div>
    ${cuts.length ? '' : '<p class="desc" style="margin:8px 0 0">Split your video (S) or butt two clips together to get a cut.</p>'}</div>`);
  let kind = 'dissolve'; const pick = k => { kind = k; L.querySelectorAll('.erkind').forEach(b => b.classList.toggle('on', b.dataset.k === k)); }; pick(kind);
  L.querySelectorAll('.erkind').forEach(b => b.onclick = () => pick(b.dataset.k));
  $('#ctd').oninput = e => $('#ctdv').textContent = (+e.target.value).toFixed(2) + 's';
  $('#ctAll').onclick = () => { const d = +$('#ctd').value; cuts.forEach(c => c.transIn = { kind, dur: d }); commit(); renderLeft(); seekTo(curT); toast(`${ER.TRANSITIONS.find(x => x[0] === kind)[1]} on ${cuts.length} cut${cuts.length > 1 ? 's' : ''}`); };
  $('#ctOne').onclick = () => { const c = cuts.reduce((a, b) => Math.abs(b.start - curT) < Math.abs(a.start - curT) ? b : a); c.transIn = { kind, dur: +$('#ctd').value }; commit(); renderLeft(); seekTo(c.start); };
  $('#ctOff').onclick = () => { cuts.forEach(c => c.transIn = null); commit(); renderLeft(); seekTo(curT); };
}

/* ---------- Audio tab: mixer, loudness target, beats ---------- */
function erAudioBlock(L) {
  const body = L.querySelector('.pbody'); if (!body) return; const M = project.mix || (project.mix = {}), A = project.audio, mc = erMusicClip(), bpm = mc ? project.media[mc.media]?.bpm : null;
  const row = (k, n) => { const t = M[k] || {}; return `<div class="ermix" data-k="${k}"><b>${n}</b><input type="range" min="-24" max="12" step=".5" value="${t.gainDB || 0}"><span class="db">${(t.gainDB || 0) > 0 ? '+' : ''}${(t.gainDB || 0).toFixed(1)} dB</span><button class="ermb ${t.mute ? 'on m' : ''}" data-b="mute" title="Mute">M</button><button class="ermb ${t.solo ? 'on s' : ''}" data-b="solo" title="Solo">S</button></div>`; };
  const card = (html) => `<div class="card">${html}</div>`;
  const ld = card(`<h3>${ic('gauge')}Loudness target</h3><div class="field" style="margin:0"><select id="erLoud">${ER.LOUDNESS.map(([v, n]) => `<option value="${v ?? ''}" ${(A.loud ?? null) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div><p class="desc" style="margin:8px 0 0">${erLoudInfo ? `Mix measures <b>${erLoudInfo.after.toFixed(1)} LUFS</b> (was ${erLoudInfo.before.toFixed(1)}), peaks ${erLoudInfo.peak.toFixed(1)} dBFS.` : 'Measured with ITU-R BS.1770 and limited to −1 dBFS. Instagram and YouTube like −14.'}</p>`);
  const mix = card(`<h3>${ic('wave')}Mixer</h3>${row('video', 'Video')}${row('audio', 'Music')}<div class="ermeter big" id="erMeter2"><div><i></i></div><div><i></i></div></div><button class="btn sm" id="erMatch" style="margin-top:10px">Match clip levels</button>`);
  const beat = card(`<h3>${ic('music')}Beat sync</h3>${mc ? `<p class="desc" style="margin:0 0 10px">${bpm ? `<b>${Math.round(bpm)} BPM</b> · ` : ''}Cuts land on the music's beats and the edit ends on a bar.</p>` : '<p class="desc" style="margin:0 0 10px">Drop a song on the Music track first.</p>'}
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="erBeat" ${mc ? '' : 'disabled'}>Cut to the beat</button><button class="btn" id="erBm" ${mc ? '' : 'disabled'}>Add bar markers</button></div>
    <div class="toggle ${erSnapBeats ? 'on' : ''}" id="erSnapB" style="margin-top:10px"><span>Snap to beats</span><div class="sw2"></div></div>`);
  const ldCard = [...body.querySelectorAll('.card')].find(c => c.textContent.includes('Normalize'));
  if (ldCard) ldCard.insertAdjacentHTML('afterend', ld + mix + beat); else body.insertAdjacentHTML('beforeend', ld + mix + beat);
  if (A.loud != null && ldCard) ldCard.querySelector('.toggle')?.classList.add('dis');
  $('#erLoud').onchange = e => { const v = e.target.value; A.loud = v === '' ? null : +v; commit(); setTimeout(() => renderLeft(), 900); };
  body.querySelectorAll('.ermix').forEach(r => { const k = r.dataset.k, t = () => M[k] || (M[k] = {}), rg = r.querySelector('input');
    rg.oninput = () => { t().gainDB = +rg.value; r.querySelector('.db').textContent = (t().gainDB > 0 ? '+' : '') + t().gainDB.toFixed(1) + ' dB'; }; rg.onchange = () => commit(); rg.ondblclick = () => { rg.value = 0; rg.oninput(); commit(); };
    r.querySelectorAll('.ermb').forEach(b => b.onclick = () => { const key = b.dataset.b; t()[key] = !t()[key]; commit(); renderLeft(); }); });
  $('#erMatch').onclick = erMatchLevels; if (mc) { $('#erBeat').onclick = erCutToBeat; $('#erBm').onclick = erBeatMarkers; if (media[mc.media]?.beats === undefined) erAnalyze(mc, true).then(() => { if (tab === 'audio') renderLeft(); renderTimeline(); }); }
  $('#erSnapB').onclick = () => { erSnapBeats = !erSnapBeats; renderLeft(); };
}

/* ---------- command palette: Editroom actions, transcript search, local Magic ---------- */
function erPaletteItems() {
  const it = [], a = (id, label, sub, icon) => it.push({ k: 'er', id, label, sub, icon, color: '#6d5dfc' });
  a('color', 'Open Color', 'Looks, LUTs, exposure, white balance, wheels', 'palette');
  for (const n of ER.LOOKS) a('look:' + n, 'Look: ' + n, 'Grade the selected clip', 'palette');
  a('lookAll', 'Apply grade to all clips', 'Copy this clip’s colour everywhere', 'palette');
  for (const r of ER_RAMPS) a('ramp:' + r[0], 'Speed ramp: ' + r[1], 'Smooth speed change on the selected clip', 'gauge');
  for (const [k, n] of ER.TRANSITIONS) a('trans:' + k, n + ' on every cut', 'Cut transition with crossfaded sound', 'swap');
  a('marker', 'Add marker', 'M — at the playhead', 'flag'); a('markers', 'Markers…', 'Name, colour, jump', 'flag');
  a('in', 'Set in point', 'I', 'flag'); a('out', 'Set out point', 'O', 'flag'); a('clearIO', 'Clear in and out', 'Alt+X', 'flag');
  a('ripple', 'Ripple delete', 'Shift+Delete — remove and close the gap', 'trash'); a('gaps', 'Close gaps', 'Pull clips together', 'cut');
  a('detach', 'Detach audio', 'Move a clip’s sound to the Music track', 'music'); a('reverse', 'Reverse clip', 'Play backwards', 'swap'); a('freeze', 'Freeze frame', 'F — hold the frame for 1s', 'pause');
  a('beat', 'Cut to the beat', 'Snap cuts to the music', 'music'); a('beatMarkers', 'Add bar markers', 'From the song’s beat', 'music'); a('match', 'Match clip levels', 'Even loudness across clips', 'gauge');
  for (const [v, n] of ER.LOUDNESS) a('loud:' + (v ?? ''), 'Loudness: ' + n, 'Export loudness target', 'gauge');
  a('fadeEdit', 'Fade the whole edit in and out', 'Black fade at the start and end', 'film');
  return it;
}
function erTranscriptHits(q) {
  const W = project.words; if (!W.length || q.length < 2) return []; let txt = '', offs = []; W.forEach((w, i) => { offs.push(txt.length); txt += w.w.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, '') + ' '; });
  const hits = []; let p = txt.indexOf(q); while (p >= 0 && hits.length < 6) { let i = offs.findIndex((o, k) => o <= p && (offs[k + 1] ?? 1e9) > p); if (i < 0) i = 0; hits.push({ k: 'jump', id: 'w' + i, t: W[i].s, label: '“' + W.slice(Math.max(0, i - 2), i + 7).map(w => w.w).join(' ') + '”', sub: 'Said at ' + fmt(W[i].s, false) + ' · jump there', icon: 'search', color: '#22c55e' }); p = txt.indexOf(q, p + q.length); }
  for (const m of erMarkers()) if (m.name && m.name.toLowerCase().includes(q)) hits.push({ k: 'jump', id: m.id, t: m.t, label: 'Marker: ' + m.name, sub: fmt(m.t, false), icon: 'flag', color: '#F2B33D' });
  return hits;
}
const ER_MAGIC = [
  [/teal|orange|cinematic|movie/, 'look:Teal and orange', 'Cinematic teal & orange grade'], [/golden|sunset|warm glow/, 'look:Golden hour', 'Golden-hour grade'], [/film print|filmic|kodak/, 'look:Film print', 'Film print grade'],
  [/warm/, 'look:Warm film', 'Warm film grade'], [/pastel|soft|dreamy/, 'look:Pastel', 'Pastel grade'], [/bleach|gritty|desat/, 'look:Bleach bypass', 'Bleach bypass grade'],
  [/black and white|b&w|mono|grey|gray/, 'look:Mono', 'Black & white'], [/night|cool|cold|blue/, 'look:Cool night', 'Cool night grade'],
  [/bullet/, 'ramp:bullet', 'Bullet-time ramp'], [/slow ?mo|slow motion|slow down/, 'ramp:slowmid', 'Slow-mo in the middle'], [/ramp|speed up/, 'ramp:hit', 'Speed-ramp hit'],
  [/dissolve|crossfade|blend|smooth cut/, 'trans:dissolve', 'Dissolve every cut'], [/dip|fade to black between/, 'trans:dip', 'Dip to black on every cut'], [/wipe/, 'trans:wipe', 'Wipe on every cut'],
  [/beat|rhythm|on the music|music cut/, 'beat', 'Cut to the beat'], [/match|even|level|consistent volume/, 'match', 'Match clip levels'], [/loud|youtube|instagram loud|-14/, 'loud:-14', 'Loudness −14 LUFS'],
  [/gap/, 'gaps', 'Close gaps'], [/reverse|backward/, 'reverse', 'Reverse this clip'], [/freeze|hold frame/, 'freeze', 'Freeze frame'], [/fade/, 'fadeEdit', 'Fade the edit in and out'], [/color|colour|grade/, 'color', 'Open Color'],
];
function erMagic(q) { if (q.length < 3) return []; const seen = new Set(), out = []; for (const [re, id, label] of ER_MAGIC) if (re.test(q) && !seen.has(id)) { seen.add(id); out.push({ k: 'er', id, label: 'Magic: ' + label, sub: 'Local, free — no AI account needed', icon: 'wand', color: '#6d5dfc' }); } return out.slice(0, 3); }
async function erRun(id) {
  const c = erGradeTarget();
  if (id === 'color') { tab = 'color'; renderLeft(); return; }
  if (id.startsWith('look:')) { if (!c) return toast('Put the playhead over a clip'); const g = erGradeOf(c); g.look = id.slice(5); g.lookIntensity = g.lookIntensity ?? 1; commit(); draw(); if (tab === 'color') renderLeft(); return toast(g.look + ' applied'); }
  if (id === 'lookAll') { if (!c?.grade) return toast('Grade a clip first'); erVideo().forEach(o => { if (o !== c) o.grade = JSON.parse(JSON.stringify(c.grade)); }); commit(); draw(); return toast('Grade applied to all clips'); }
  if (id.startsWith('ramp:')) { const t = sel?.kind === 'clip' ? findSel() : clipAt(curT); if (!t || t.track !== 'video' || project.media[t.media]?.type !== 'video') return toast('Select a video clip'); return erSetRamp(t, id.slice(5)); }
  if (id.startsWith('trans:')) { const cuts = erVideo().filter(x => erPrev(x)); if (!cuts.length) return toast('No cuts yet — split your video (S) first'); cuts.forEach(x => x.transIn = { kind: id.slice(6), dur: .5 }); commit(); seekTo(curT); return toast(`${ER.TRANSITIONS.find(x => x[0] === id.slice(6))[1]} on ${cuts.length} cut${cuts.length > 1 ? 's' : ''}`); }
  if (id.startsWith('loud:')) { const v = id.slice(5); project.audio.loud = v === '' ? null : +v; commit(); return toast('Loudness: ' + ER.LOUDNESS.find(x => (x[0] ?? '') + '' === v)[1]); }
  if (id === 'fadeEdit') { const v = erVideo(); if (!v.length) return; v[0].fadeIn = .5; v[v.length - 1].fadeOut = .8; commit(); seekTo(curT); return toast('Fades added at the start and end'); }
  ({ marker: () => erAddMarker(), markers: () => erMarkerList(), in: () => erSetIn(), out: () => erSetOut(), clearIO: erClearIO, ripple: erRippleDelete, gaps: erCloseGaps, detach: () => erDetach(), reverse: () => erReverse(), freeze: () => erFreeze(1), beat: erCutToBeat, beatMarkers: erBeatMarkers, match: erMatchLevels })[id]?.();
}
/* keys — returns true when handled */
function erKey(e) {
  const k = e.key, mod = e.ctrlKey || e.metaKey; if (mod) return false;
  if (e.altKey && k.toLowerCase() === 'x') { erClearIO(); return true; } if (e.altKey) return false;
  if ((k === 'Delete' || k === 'Backspace') && e.shiftKey) { e.preventDefault(); erRippleDelete(); return true; }
  if (k === 'm') { erAddMarker(); return true; } if (k === 'M') { erMarkerList(); return true; }
  if (k === 'i' || k === 'I') { erSetIn(); return true; } if (k === 'o' || k === 'O') { erSetOut(); return true; }
  if (k === ';') { erJumpMarker(-1); return true; } if (k === "'") { erJumpMarker(1); return true; }
  if (k === 'f' || k === 'F') { erFreeze(1); return true; }
  return false;
}
