'use strict';
/* Reelsmith — VFX editor layer on top of app.js:
   Presets panel (live previews, favourites, light/dark/glass, accent swatches), the preset inspector
   (Essential / VFX / Timing), copy & paste, matte view, preview mute and preview zoom. */
(() => {
const VX = window.VXUI = {};
const LIB = R.VFX_LIB, LN = R.VFX_LOOKNAME || (k => k);
const KIND_LABEL = { Titles: 'Reels Titles', Scenes: 'Scenes', Captions: 'Captions', Carousels: 'Carousels', VFX: 'VFX' };
const KINDS = ['Titles', 'Scenes', 'Captions', 'Carousels', 'VFX'];
const CAP_TYPES = new Set(['pop-captions', 'caption-studio', 'subtle-captions']);
const SW = ['#FF6A2B', '#4F7BFF', '#3BE3A0', '#9B6BFF', '#FF3B5C'];
const GROUP_ORDER = ['Look', 'Sequence', 'Items', 'Text', 'Media', 'Cards', 'Orbit', 'Motion', 'Camera', 'Background', 'Style'];
let filt = LS.get('rs.vx.f') || 'All', query = '', vTheme = LS.get('rs.vx.theme') || 'light', vSw = LS.get('rs.vx.sw') || '', itab = 'ess';
let favs; try { favs = new Set(JSON.parse(LS.get('rs.vx.fav') || '[]')); } catch (e) { favs = new Set(); }
const saveFavs = () => LS.set('rs.vx.fav', JSON.stringify([...favs]));
const isPreset = id => R.FX[id] && R.FX[id].cat === 'Preset';

/* ---------- params a preset starts with (panel theme, accent swatch, your images for cards) ---------- */
/* how much of the upper frame you fill: in a close-up, text set behind you would vanish behind your head */
function closeUp() {
  const c = project.clips.find(c => c.track === 'video' && media[c.media]?.posterMask); if (!c) return false;
  const pm = media[c.media].posterMask, x = new OffscreenCanvas(24, 40).getContext('2d', { willReadFrequently: true }); x.drawImage(pm, 0, 0, 24, 40);
  const d = x.getImageData(0, 0, 24, 40).data; let on = 0, n = 0; for (let y = 5; y < 24; y++) for (let k = 0; k < 24; k++) { n++; if (d[(y * 24 + k) * 4 + 3] > 128) on++; }
  return on / n > .5;
}
function startParams(type) {
  const d = R.FX[type], ps = d.params || {}, o = {};
  if (d.kind === 'Titles' && ps.behind && ps.behind.def === true && closeUp()) { o.behind = false; VX.frontNote = true; }
  if (ps.theme) o.theme = vTheme;
  if (vSw && ps.c2) o.c2 = vSw;
  if (ps.media) { const ids = Object.entries(project.media).filter(([id, m]) => m.type === 'image' || (m.type === 'video' && !project.clips.some(c => c.media === id))).map(([id]) => id); if (ids.length) o.media = ids.join(','); }
  return o;
}
const hasVoice = () => project.clips.some(c => c.track === 'video' && media[c.media]?.audioBuf);
const spokenText = (f, n = 99) => R.shownWords(project.words).filter(w => w.s >= f.start - .08 && w.s < f.end - .05).slice(0, n).map(w => w.w).join(' ');
VX.add = (type, at) => {
  const d = R.FX[type], W = R.shownWords(project.words); at = at ?? curT; let f = null;
  /* caption looks run the whole video and swap with each other instead of stacking */
  if (d.whole) {
    const old = project.fx.filter(x => R.FX[x.type]?.whole); project.fx = project.fx.filter(x => !old.includes(x));
    f = addFx(type, 0, Object.assign(startParams(type), old[0] ? { y: old[0].params?.y, words: old[0].params?.words } : {}));
    Object.keys(f.params).forEach(k => f.params[k] === undefined && delete f.params[k]);
    if (old.length) { compactLanes(); commit(); renderTimeline(); toast(`Captions switched to ${d.name}`, 2000); }
    if (project.fx.some(x => CAP_TYPES.has(x.type))) setTimeout(() => toast('You also have captions from the Captions tab — remove one so they don’t double up', 4200), old.length ? 2100 : 1700);
    if (!W.length && hasVoice() && !asrBusy) { toast('Reading what you say — captions appear in a moment', 3000); runAsr({ captions: false }); renderInsp(); if (tab === 'presets') renderLeft(); }
    else if (!W.length) toast('Add a video with your voice and the captions will follow it', 3000);
    if (MQ_PHONE.matches) setLeft(false); return f;
  }
  if (d.script && W.length) {
    const sp = R.vxAutoSpan(type, W, at, duration());
    if (sp) { f = R.fxi(type, sp.start, sp.end, startParams(type)); let l = 0; while (!laneFree(l, f.start, f.end)) l++; f.lane = l; project.fx.push(f); commit(); select('fx', f.id); seekTo(f.start + (f.end - f.start) * .72);
      const said = spokenText(f, 9); toast(said ? `${d.name} reads “${said}${spokenText(f).length > said.length ? '…' : ''}”` : `${d.name} added`, 2600);
      if (VX.frontNote && !LS.get('rs.vx.frontnote')) { LS.set('rs.vx.frontnote', '1'); setTimeout(() => toast('You fill the frame, so big text sits in front of you. Turn on Behind in the VFX tab to put it behind.', 4500), 2700); } VX.frontNote = false; }
  }
  if (!f) {
    f = addFx(type, at, startParams(type));
    if (d.script && !W.length && hasVoice()) { f.fitSay = 1; commit(); if (!asrBusy) { toast('Reading what you say — the title will switch to your words in a moment', 3200); runAsr({ captions: false }); renderInsp(); if (tab === 'presets') renderLeft(); } }
    else if (d.script && !W.length) toast('Add a video with your voice and the title will use your words', 3000);
  }
  if (MQ_PHONE.matches) setLeft(false); return f;
};
/* after the script arrives, titles dropped before it snap to the sentence they were put on */
function refit() {
  let n = 0;
  for (const f of project.fx) { if (!f.fitSay) continue; delete f.fitSay; const sp = R.vxAutoSpan(f.type, R.shownWords(project.words), f.start, duration()); if (!sp) continue; f.start = sp.start; f.end = sp.end; if (!laneFree(f.lane ?? 0, f.start, f.end, f.id)) { let l = 0; while (!laneFree(l, f.start, f.end, f.id)) l++; f.lane = l; } n++; }
  if (n) { compactLanes(); commit(); }
  renderTimeline(); renderInsp(); seekTo(curT);
  if (project.words.length) toast(n ? `${n === 1 ? 'Your title now follows' : n + ' titles now follow'} what you say` : 'Titles now read what you say', 2600);
}
{ const _asr = runAsr; runAsr = async function (opts) { const had = project.words.length; await _asr(opts); if (project.words.length && project.words.length !== had) refit(); else if (sel && sel.kind === 'fx') renderInsp(); }; }
VX.label = f => {
  const d = R.FX[f.type]; if (!d) return '';
  if (d.script && R.vxSrc(f) === 'script' && project.words.length) { const t = spokenText(f, 8); return t ? '“' + t + '”' : 'no words here'; }
  const e = Object.entries(d.params).find(([k, s]) => s.type === 'text' && String(f.params?.[k] ?? s.def).trim()); return e ? String(f.params?.[e[0]] ?? e[1].def).replace(/\n/g, ' ') : '';
};

/* ---------- thumbnails ---------- */
const TH = { e: null, cache: {}, bg: {} };
function backdrop(kind, person) {
  const key = kind + (person ? 'p' : '') + R.W + 'x' + R.H; if (TH.bg[key]) return TH.bg[key];
  const W = R.W, H = R.H, src = new OffscreenCanvas(W, H), x = src.getContext('2d');
  if (kind === 'dark') { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e9e8e4'); g.addColorStop(1, '#cfccc5'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  else if (kind === 'glass') { x.fillStyle = '#1b1530'; x.fillRect(0, 0, W, H); x.filter = 'blur(120px)'; [['#ff5ad9', .2, .25], ['#4f7bff', .8, .4], ['#3be3a0', .35, .7], ['#ff9a3d', .75, .85]].forEach(([c, px, py]) => { x.fillStyle = c; x.beginPath(); x.arc(W * px, H * py, W * .38, 0, 7); x.fill(); }); x.filter = 'none'; }
  else { const g = x.createRadialGradient(W / 2, H * .4, 40, W / 2, H * .45, H * .7); g.addColorStop(0, '#1d1e22'); g.addColorStop(1, '#0b0b0d'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  let mask = null;
  if (person && PH && PHM) { x.save(); x.globalAlpha = kind === 'dark' ? .9 : .75; const tmp = new OffscreenCanvas(W, H), t = tmp.getContext('2d'); t.drawImage(PHM, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = kind === 'dark' ? '#8d8a84' : '#3a3b42'; t.fillRect(0, 0, W, H); x.drawImage(tmp, 0, 0); x.restore(); mask = PHM; }
  return (TH.bg[key] = { src, mask });
}
function thumbAsset(id) { const m = media[id]; if (!m) return null; return m.type === 'image' ? m.el : m.poster || m.thumb || null; }
function renderThumb(type, time, cv) {
  const d = R.FX[type]; if (!d) return; const dur = d.dur || 3, th = d.thumb || {};
  const e = TH.e || (TH.e = new R.Engine(Object.assign(document.createElement('canvas'), { width: 360, height: 640 })));
  e.out.width = 360; e.out.height = Math.round(360 * R.H / R.W);
  let bg = backdrop(vTheme, !!th.person || d.kind === 'VFX');
  if (d.kind === 'VFX') { const ts = thumbSource(); if (ts.key && !ts.key.startsWith('ph')) bg = { src: ts.src, mask: ts.mask }; }
  const p = Object.assign(startParams(type), d.params.theme ? { theme: vTheme } : {}, d.script ? { src: 'custom' } : {});
  e.project = { duration: dur || 3, accent: project.accent, words: SAMPLE_WORDS, fps: 30, cuts: [], fx: [{ id: 'vxth', type, start: 0, end: dur || 3, params: p }] };
  e.cache = {}; e.stores = {}; e.freezes = {};
  try { e.render(time, bg.src, bg.mask, thumbAsset, null); } catch (err) { console.warn(type, err); }
  const c = cv.getContext('2d'), oh = e.out.height, z = th.zoom || 1, ow = e.out.width / z, ch = ow * cv.height / cv.width, cy = (th.y ?? .45) * oh;
  c.clearRect(0, 0, cv.width, cv.height); c.drawImage(e.out, (e.out.width - ow) / 2, clamp(cy - ch / 2, 0, oh - ch), ow, ch, 0, 0, cv.width, cv.height);
}
const thKey = type => type + vTheme + vSw + R.W + 'x' + R.H + (R.FX[type]?.kind === 'VFX' ? thumbSource().key : '') + Object.keys(project.media).length;
function paintThumb(card) {
  const type = card.dataset.vx, cv = card.querySelector('canvas'), d = R.FX[type]; if (!cv || !d) return; const k = thKey(type);
  if (!TH.cache[k]) { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; renderThumb(type, d.thumb?.at ?? (d.dur || 3) * .55, c); TH.cache[k] = c; }
  cv.getContext('2d').drawImage(TH.cache[k], 0, 0);
}
let anim = null;
function animCard(card) {
  stopAnim(); const type = card.dataset.vx, d = R.FX[type], dur = d.dur || 3, cv = card.querySelector('canvas'), t0 = performance.now(); let last = 0;
  const f = now => { if (now - last > 66) { last = now; renderThumb(type, ((now - t0) / 1000) % (dur + .5), cv); } anim = requestAnimationFrame(f); }; anim = requestAnimationFrame(f); card.classList.add('playing');
}
function stopAnim(card) { if (anim) cancelAnimationFrame(anim); anim = null; document.querySelectorAll('.vxc.playing').forEach(c => { c.classList.remove('playing'); paintThumb(c); }); }

/* ---------- Presets panel ---------- */
function scriptBar() {
  if (!project.clips.some(c => c.track === 'video')) return '';
  if (project.words.length) return `<div class="vxsb ok">${ic('mic')}<span>Titles use your words · ${project.words.length} words read</span></div>`;
  if (asrBusy) return `<div class="vxsb">${ic('mic')}<span>Reading your video — titles switch to your words when it's done</span></div>`;
  const voice = project.clips.some(c => c.track === 'video' && media[c.media]?.audioBuf);
  return voice ? `<div class="vxsb">${ic('mic')}<span>Titles can use your words</span><button class="btn sm" id="vxRead">Read my video</button></div>` : '';
}
function cardHTML(id) {
  const d = R.FX[id]; const dep = d.mask && !d.noDepth;
  return `<div class="vxc" draggable="true" data-vx="${id}" tabindex="0" title="${esc(d.desc)}">
    <div class="vth"><canvas width="300" height="232"></canvas><span class="vk">${esc(KIND_LABEL[d.kind] || d.kind)}</span>${dep ? '<span class="vdep">Depth</span>' : ''}
      <button class="vstar ${favs.has(id) ? 'on' : ''}" aria-label="Favourite ${esc(d.name)}" title="Favourite">${ic('star')}</button>
      <button class="vadd" aria-label="Add ${esc(d.name)} at the playhead" title="Add at playhead">${ic('plus')}</button></div>
    <div class="vn">${esc(d.name)}</div></div>`;
}
VX.panel = L => {
  const kinds = KINDS, ql = query.toLowerCase();
  const match = id => { const d = R.FX[id]; return !ql || (d.name + ' ' + (d.aka || '') + ' ' + d.desc + ' ' + d.kind).toLowerCase().includes(ql); };
  let body = '';
  const sec = (title, ids) => ids.length ? `<div class="vxsec"><b>${esc(title)}</b><span>${ids.length}</span></div><div class="vxgrid">${ids.map(cardHTML).join('')}</div>` : '';
  if (filt === 'Favourites') { const ids = [...favs].filter(id => isPreset(id) && match(id)); body = ids.length ? sec('Favourites', ids) : `<div class="vxempty">${ic('star')}<b>No favourites yet</b><span>Tap the star on any preset to keep it here.</span></div>`; }
  else for (const k of kinds) if ((filt === 'All' || filt === k) && LIB[k]) body += sec(k === 'Captions' ? 'Caption looks' : k, LIB[k].filter(match));
  if (!body) body = `<div class="vxempty">${ic('search')}<b>Nothing matches “${esc(query)}”</b></div>`;
  L.innerHTML = `<div class="vxtop"><div class="search vxs">${ic('search')}<input type="text" id="vxq" placeholder="Search presets…" value="${esc(query)}" aria-label="Search presets"></div><button class="ibtn sm" id="vxUp" title="Import images for carousels" aria-label="Import images">${ic('upload')}</button></div>
    <div class="pbody vxbody">
      <div class="vxchips" role="tablist">${['All', 'Favourites', ...KINDS].map(c => `<button class="vchip ${c === filt ? 'on' : ''}" data-f="${c}" role="tab" aria-selected="${c === filt}">${c}</button>`).join('')}</div>
      <div class="vxstyle"><div class="vseg" id="vxTheme">${['light', 'dark', 'glass'].map(t => `<button data-t="${t}" class="${t === vTheme ? 'on' : ''}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
        <div class="vsw">${SW.map(c => `<button data-c="${c}" class="${c.toLowerCase() === vSw.toLowerCase() ? 'on' : ''}" style="--c:${c}" aria-label="Accent ${c}" title="Accent colour for new presets"></button>`).join('')}</div></div>
      ${scriptBar()}
      <div class="vxlogo" data-vx-logo><div class="vxlth">${ic('plus')}<small>yourstudio.com</small></div><div><b>Logo end card</b><span>Your logo and handle to close</span></div><em>2.6s</em></div>
      ${body}
    </div>`;
  const q = $('#vxq'); q.oninput = () => { query = q.value; const pos = q.selectionStart; renderLeft(); const q2 = $('#vxq'); q2.focus(); q2.setSelectionRange(pos, pos); };
  $('#vxUp').onclick = () => { $('#fMedia').value = ''; $('#fMedia').click(); };
  L.querySelectorAll('.vchip').forEach(b => b.onclick = () => { filt = b.dataset.f; LS.set('rs.vx.f', filt); renderLeft(); });
  $('#vxTheme').onclick = e => { const t = e.target.closest('[data-t]')?.dataset.t; if (!t || t === vTheme) return; vTheme = t; LS.set('rs.vx.theme', t); renderLeft(); };
  L.querySelector('.vsw').onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; vSw = vSw.toLowerCase() === c.toLowerCase() ? '' : c; LS.set('rs.vx.sw', vSw); renderLeft(); };
  L.querySelector('[data-vx-logo]').onclick = () => VX.add('vx-logo-end', Math.max(0, duration() - 2.6));
  if ($('#vxRead')) $('#vxRead').onclick = () => { runAsr({ captions: false }); renderLeft(); };
  L.querySelectorAll('.vxc').forEach(card => {
    const type = card.dataset.vx;
    card.querySelector('.vadd').onclick = e => { e.stopPropagation(); VX.add(type); };
    card.querySelector('.vstar').onclick = e => { e.stopPropagation(); favs.has(type) ? favs.delete(type) : favs.add(type); saveFavs(); e.currentTarget.classList.toggle('on', favs.has(type)); if (filt === 'Favourites') renderLeft(); };
    card.onclick = e => { if (e.target.closest('button')) return; VX.add(type); };
    card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); VX.add(type); } };
    card.ondragstart = e => { const params = startParams(type); e.dataTransfer.setData('text/reelsmith', JSON.stringify({ kind: 'fx', type, params })); e.dataTransfer.effectAllowed = 'copy'; dragPayload = { kind: 'fx', type, params }; stopAnim(); };
    card.ondragend = () => dragPayload = null;
    if (matchMedia('(hover:hover)').matches) { card.onmouseenter = () => animCard(card); card.onmouseleave = () => stopAnim(card); }
  });
  rsLazy(L.querySelectorAll('.vxc'), paintThumb);
};

/* ---------- inspector ---------- */
const pv = (o, k, s) => o.params[k] !== undefined && o.params[k] !== '' ? o.params[k] : s.def;
function fmtVal(s, v) { if (s.pct) return Math.round(v * 100) + '%'; const n = +v; const t = Math.abs(n) >= 10 || s.step >= 1 ? String(Math.round(n * 100) / 100) : n.toFixed(2).replace(/0$/, ''); return t + (s.unit || ''); }
function rowCtl(o, k, s) {
  const v = pv(o, k, s), id = 'vp_' + k;
  if (s.ui === 'chips') return `<div class="vrow col"><label>${esc(s.label)}</label><div class="vchips2" id="${id}">${s.options.map((x, i) => `<button data-v="${esc(x)}" class="${String(x) === String(v) ? 'on' : ''}">${esc(s.labels ? s.labels[i] : x)}</button>`).join('')}</div></div>`;
  if (s.type === 'select' && s.options.length <= 3 && (k === 'speed' || k === 'theme')) return `<div class="vrow col"><label>${esc(s.label)}</label><div class="vchips2 seg3" id="${id}">${s.options.map((x, i) => `<button data-v="${esc(x)}" class="${String(x) === String(v) ? 'on' : ''}">${esc(s.labels ? s.labels[i] : x)}</button>`).join('')}</div></div>`;
  if (s.type === 'select') return `<div class="vrow"><label>${esc(s.label)}</label><select id="${id}">${s.options.map((x, i) => `<option value="${esc(x)}" ${String(x) === String(v) ? 'selected' : ''}>${esc(s.labels ? s.labels[i] : x)}</option>`).join('')}</select></div>`;
  if (s.type === 'range' || s.type === 'number') { const min = s.min ?? 0, max = s.max ?? 100, u = clamp((+v - min) / ((max - min) || 1), 0, 1); return `<div class="vrow scrub" id="${id}" data-k="${k}" tabindex="0" role="slider" aria-label="${esc(s.label)}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${v}" style="--u:${u}"><label>${esc(s.label)}</label><output>${fmtVal(s, v)}</output></div>`; }
  if (s.type === 'bool') return `<div class="vrow tg ${v ? 'on' : ''}" id="${id}" role="switch" aria-checked="${!!v}" tabindex="0"><label>${esc(s.label)}</label><i></i></div>`;
  if (s.type === 'color') return `<div class="vrow"><label>${esc(s.label)}</label><div class="vcol"><span class="vdot" style="background:${esc(v)}"><input type="color" id="${id}c" value="${esc(String(v).slice(0, 7))}" aria-label="${esc(s.label)} colour"></span><input type="text" id="${id}" value="${esc(String(v).toUpperCase())}" maxlength="9" spellcheck="false"></div></div>`;
  if (s.type === 'asset') { const opts = Object.entries(project.media).filter(([, m]) => m.type !== 'audio'); return `<div class="vrow"><label>${esc(s.label)}</label><div class="vcol"><select id="${id}"><option value="">None</option>${opts.map(([mid, m]) => `<option value="${mid}" ${mid === v ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select><button class="ibtn sm" id="${id}up" title="Import" aria-label="Import image">${ic('upload')}</button></div></div>`; }
  if (s.type === 'assets') return mediaCtl(o, k, s, v);
  return `<div class="vrow txt"><label title="${esc(s.label)}">${esc(s.label)}</label><input type="text" id="${id}" value="${esc(v)}" placeholder="${esc(s.hint || '')}" spellcheck="false"></div>${s.hint ? `<p class="vhint">${esc(s.hint)}</p>` : ''}`;
}
function mediaCtl(o, k, s, v) {
  const ids = String(v || '').split(',').filter(Boolean), n = clamp(Math.round(+pv(o, 'cards', R.FX[o.type].params.cards || { def: 6 })), 2, 12);
  const slots = Array.from({ length: n }, (_, i) => { const id = ids.length ? ids[i % ids.length] : null; return `<div class="vslot" data-i="${i}">${id && project.media[id] ? `<canvas width="72" height="54" data-m="${id}"></canvas>` : ''}<b>${i + 1}</b></div>`; }).join('');
  return `<div class="vrow col"><label>${esc(s.label)}</label><div class="vmedia"><button class="vselm" id="vp_${k}">${ic('image')}<span>${ids.length ? ids.length + ' selected' : 'Select media'}</span>${ic('right').replace('class="i"', 'class="i" style="width:12px;height:12px;transform:rotate(90deg)"')}</button><div class="vslots">${slots}</div>${ids.length ? '' : '<p class="vhint">Empty slots use colour cards. Pick images or clips from this project, or upload new ones.</p>'}</div></div>`;
}
function groupsOf(d) { const g = {}; for (const [k, s] of Object.entries(d.params)) { const n = s.group || 'Settings'; (g[n] = g[n] || []).push([k, s]); } return g; }
/* Text group for titles that can read the script */
function textGroup(o, d, rows) {
  const src = R.vxSrc(o), W = R.shownWords(project.words), T = src === 'script' && W.length ? R.vxScriptText(o, W) : null;
  const seg = `<div class="vrow col"><label>Text from</label><div class="vchips2 seg2" id="vxSrc"><button data-v="script" class="${src === 'script' ? 'on' : ''}">${ic('mic')}Script (auto)</button><button data-v="custom" class="${src === 'custom' ? 'on' : ''}">${ic('type')}My text</button></div></div>`;
  if (src === 'custom') return seg + rows.filter(([k]) => k !== 'src').map(([k, s]) => rowCtl(o, k, s)).join('');
  if (!W.length) return seg + `<div class="vnote">${ic('mic')}<div><b>${asrBusy ? 'Reading your video…' : 'No script yet'}</b><span id="asrSt">${asrBusy ? 'Listening to what you say' : hasVoice() ? 'Free speech-to-text runs right here in your browser. The title switches to your words when it finishes.' : 'Add a video with your voice to the timeline first.'}</span><div class="pbar" id="asrBar" style="display:${asrBusy ? 'block' : 'none'}"><i></i></div>${asrBusy || !hasVoice() ? '' : `<button class="btn sm pri" id="vxAsr">${ic('mic')}Read my video</button>`}</div></div>`;
  if (!T || T.empty) return seg + `<div class="vnote">${ic('mic')}<div><b>No words spoken here</b><span>Drag this title over a part where you talk, or switch to My text.</span><button class="btn sm" id="vxFit">${ic('cut')}Snap to what I say at the playhead</button></div></div>`;
  const said = spokenText(o);
  return seg + `<div class="vsay">“${esc(said)}”<small>Words appear the moment you say them. Move or stretch the title and they follow. Tap a line to change it.</small></div>` +
    rows.filter(([k, s]) => k !== 'src' && !s.onlyCustom && (s.type === 'text' || s.type === 'number')).map(([k, s]) => `<div class="vrow txt auto"><label title="${esc(s.label)}">${esc(s.label)}</label><input type="text" data-auto="${k}" value="${esc(T[k] ?? '')}" readonly title="Tap to change it — the title switches to My text" spellcheck="false"></div>`).join('');
}
function toCustom(o, d) { const T = R.vxScriptText(o, R.shownWords(project.words)); if (T && !T.empty) for (const [k, v] of Object.entries(T)) o.params[k] = v; o.params.src = 'custom'; }
function bindScript(o, d) {
  const seg = $('#vxSrc'); if (!seg) return;
  seg.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = b.dataset.v; if (v === R.vxSrc(o)) return; if (v === 'custom') toCustom(o, d); else o.params.src = 'script'; engine.cache = {}; commit(); renderTimeline(); renderInsp(); draw(); };
  document.querySelectorAll('#insp [data-auto]').forEach(inp => { inp.onclick = inp.onfocus = () => { const k = inp.dataset.auto; toCustom(o, d); engine.cache = {}; commit(); renderTimeline(); renderInsp(); draw(); const el = $('#vp_' + k); if (el) { el.focus(); el.select && el.select(); } toast('Switched to My text — type away', 1600); }; });
  if ($('#vxAsr')) $('#vxAsr').onclick = () => { o.fitSay = 1; runAsr({ captions: false }); renderInsp(); };
  if ($('#vxFit')) $('#vxFit').onclick = () => { const sp = R.vxAutoSpan(o.type, R.shownWords(project.words), curT, duration()); if (!sp) return toast('No words after the playhead'); o.start = sp.start; o.end = sp.end; if (!laneFree(o.lane ?? 0, o.start, o.end, o.id)) { let l = 0; while (!laneFree(l, o.start, o.end, o.id)) l++; o.lane = l; } engine.cache = {}; commit(); renderTimeline(); renderInsp(); seekTo(o.start + (o.end - o.start) * .72); };
}
VX.insp = (I, o, d) => {
  const g = groupsOf(d), hasVfx = !!g.VFX && !d.noDepth || (g.VFX && d.noDepth), tabs = [['ess', 'sliders', 'Essential'], ...(g.VFX ? [['vfx', 'spark', 'VFX']] : []), ['time', 'clock', 'Timing']];
  if (!tabs.some(t => t[0] === itab)) itab = 'ess';
  let body = '';
  if (itab === 'ess') {
    const names = Object.keys(g).filter(n => n !== 'VFX').sort((a, b) => (GROUP_ORDER.indexOf(a) + 1 || 99) - (GROUP_ORDER.indexOf(b) + 1 || 99));
    body = `<div class="vsec"><div class="vsh">${ic('sliders')}<b>Essential</b></div>` + names.map(n => { const rows = n === 'Text' && d.script ? textGroup(o, d, g[n]) : g[n].filter(([k, s]) => !(s.onlyCustom && d.script && R.vxSrc(o) === 'script')).map(([k, s]) => rowCtl(o, k, s)).join(''); return rows ? `<div class="vgrp"><h5>${esc(n)}</h5>${rows}</div>` : ''; }).join('') + '</div>';
  } else if (itab === 'vfx') {
    const V = Object.fromEntries(g.VFX); const r = k => V[k] ? rowCtl(o, k, V[k]) : '';
    const fol = V.follow ? pv(o, 'follow', V.follow) : false, beh = V.behind ? pv(o, 'behind', V.behind) : false;
    body = `<div class="vsec"><div class="vsh">${ic('spark')}<b>VFX</b></div>
      ${V.follow ? `<div class="vcard"><div class="vch"><b>Follow</b><em>Person</em>${rowCtl(o, 'follow', Object.assign({}, V.follow, { label: '' }))}</div><p class="vhint">${fol ? 'Moves and scales with you as you move around the frame.' : 'Stays put in the frame.'}</p>${r('ox')}${r('oy')}${r('scale')}</div>` : `<div class="vcard"><div class="vch"><b>Position</b></div>${r('ox')}${r('oy')}${r('scale')}</div>`}
      ${V.behind ? `<div class="vcard"><div class="vch"><b>Behind</b><em>Person</em>${rowCtl(o, 'behind', Object.assign({}, V.behind, { label: '' }))}</div><p class="vhint">${beh ? 'You stand in front — it passes behind your cut-out.' : 'Drawn over everything.'}</p>${beh ? `<div class="vrow" style="margin-top:10px"><label>Cut-out edges</label></div>${matteCtl('vxMt')}` : ''}</div>` : ''}
      ${V.match || V.mblur || V.grain ? `<div class="vcard"><div class="vch"><b>Look</b></div>${r('match')}${r('mblur')}${r('grain')}</div>` : ''}</div>`;
  } else {
    body = `<div class="vsec"><div class="vsh">${ic('clock')}<b>Timing</b></div><div class="vgrp">
      <div class="vrow"><label>Start</label><input type="number" step=".05" id="vxS" value="${o.start}"></div>
      <div class="vrow"><label>Length</label><input type="number" step=".05" id="vxL" value="${(o.end - o.start).toFixed(2)}"></div>
      <div class="vacts"><button class="btn sm" id="vxToPh">To playhead</button><button class="btn sm" id="vxFull">Whole video</button></div></div></div>`;
  }
  I.innerHTML = `<div class="vxi"><div class="vxrail" role="tablist">${tabs.map(([t, icn, l]) => `<button data-vt="${t}" class="${t === itab ? 'on' : ''}" title="${l}" aria-label="${l}" role="tab" aria-selected="${t === itab}">${ic(icn)}</button>`).join('')}</div>
    <div class="vxpane"><div class="vxhd"><div><b>${d.kind === 'VFX' ? 'Effect' : 'Sequence'} · ${esc(d.name)}</b><small>Selected layer · ${fmt(o.start)} → ${fmt(o.end)}</small></div><button class="ibtn sm" id="vxReset" title="Reset settings" aria-label="Reset settings">${ic('reset')}</button></div>
    ${body}
    <div class="vfoot"><button class="btn sm" id="vxGo">${ic('play')}Preview</button><button class="btn sm ib" id="vxDup" title="Duplicate (Ctrl+D)" aria-label="Duplicate">${ic('copy')}</button><button class="btn sm ib danger" id="vxDel" title="Delete (Del)" aria-label="Delete">${ic('trash')}</button></div></div></div>`;
  I.querySelectorAll('.vxrail [data-vt]').forEach(b => b.onclick = () => { itab = b.dataset.vt; renderInsp(); }); bindMatte('vxMt');
  const re = () => { engine.cache = {}; commit(); renderTimeline(); seekTo(curT); };
  const setP = (k, v, live) => { o.params[k] = v; engine.cache = {}; if (live) draw(); else { commit(); renderTimeline(); draw(); } };
  for (const [k, s] of Object.entries(d.params)) {
    const el = $('#vp_' + k); if (!el) continue;
    if (el.classList.contains('vchips2')) el.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); setP(k, b.dataset.v); if (k === 'look') { seekTo(o.start + .02); } };
    else if (s.type === 'select') el.onchange = () => { setP(k, el.value); renderInsp(); };
    else if (s.type === 'range' || s.type === 'number') bindScrub(el, s, () => +pv(o, k, s), (v, live) => setP(k, v, live));
    else if (s.type === 'bool') { const tog = () => { const v = !pv(o, k, s); setP(k, v); if (k === 'follow' || k === 'behind') renderInsp(); else { el.classList.toggle('on', v); el.setAttribute('aria-checked', v); } }; el.onclick = tog; el.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tog(); } }; }
    else if (s.type === 'color') { const ci = $('#vp_' + k + 'c'), dot = ci.parentElement; ci.oninput = () => { el.value = ci.value.toUpperCase(); dot.style.background = ci.value; setP(k, ci.value, true); }; ci.onchange = () => setP(k, ci.value); el.onchange = () => { const v = /^#?[0-9a-f]{3,8}$/i.test(el.value.trim()) ? '#' + el.value.trim().replace('#', '') : pv(o, k, s); el.value = String(v).toUpperCase(); dot.style.background = v; ci.value = String(v).slice(0, 7); setP(k, v); }; }
    else if (s.type === 'asset') { el.onchange = () => setP(k, el.value); $('#vp_' + k + 'up').onclick = () => { pickFor = { o, k }; $('#fMedia').value = ''; $('#fMedia').click(); }; }
    else if (s.type === 'assets') { el.onclick = e => { e.stopPropagation(); mediaMenu(el, o, k); }; I.querySelectorAll('.vslot canvas[data-m]').forEach(c => { const src = thumbAsset(c.dataset.m) || media[c.dataset.m]?.thumb; if (src) { const x = c.getContext('2d'), sw = src.width || src.videoWidth, sh = src.height || src.videoHeight, sc = Math.max(72 / sw, 54 / sh); x.drawImage(src, (72 - sw * sc) / 2, (54 - sh * sc) / 2, sw * sc, sh * sc); } }); }
    else { el.oninput = () => { if (d.script && k !== 'src' && !o.params.src) o.params.src = 'custom'; setP(k, el.value, true); }; el.onchange = () => { commit(); renderTimeline(); }; }
  }
  bindScript(o, d);
  if ($('#vxS')) {
    $('#vxS').onchange = e => { const Ln = o.end - o.start; o.start = +clamp(+e.target.value, 0, duration() - .1).toFixed(3); o.end = +Math.min(duration(), o.start + Ln).toFixed(3); re(); renderInsp(); };
    $('#vxL').onchange = e => { o.end = +clamp(o.start + +e.target.value, o.start + .1, duration()).toFixed(3); re(); renderInsp(); };
    $('#vxToPh').onclick = () => { const Ln = o.end - o.start; o.start = +clamp(curT, 0, Math.max(0, duration() - Ln)).toFixed(3); o.end = +(o.start + Ln).toFixed(3); re(); renderInsp(); };
    $('#vxFull').onclick = () => { o.start = 0; o.end = +duration().toFixed(3); re(); renderInsp(); };
  }
  $('#vxReset').onclick = () => { const keep = o.params.media ? { media: o.params.media } : {}; o.params = keep; re(); renderInsp(); toast('Settings reset'); };
  $('#vxGo').onclick = () => { seekTo(o.start); setTimeout(() => { play(); const end = o.end; const chk = () => { if (!playing) return; if (curT >= end) stop(); else requestAnimationFrame(chk); }; chk(); }, 120); };
  $('#vxDup').onclick = duplicateSel; $('#vxDel').onclick = deleteSel;
};
/* drag a value row sideways to change it (Shift = fine), arrows nudge, double-click to type */
function bindScrub(el, s, get, set) {
  const min = s.min ?? (s.type === 'number' ? -1e6 : 0), max = s.max ?? (s.type === 'number' ? 1e6 : 1), step = s.step || (s.type === 'number' ? 1 : .01), out = el.querySelector('output');
  const show = v => { out.textContent = fmtVal(s, v); el.style.setProperty('--u', clamp((v - min) / ((max - min) || 1), 0, 1)); el.setAttribute('aria-valuenow', v); };
  const q = v => { v = clamp(v, min, max); return +(Math.round(v / step) * step).toFixed(4); };
  el.onpointerdown = e => {
    if (e.button !== 0 || e.target.tagName === 'INPUT') return; e.preventDefault(); const x0 = e.clientX, v0 = get(), w = el.clientWidth || 200; let moved = false, v = v0; el.setPointerCapture(e.pointerId); el.classList.add('drag');
    const span = isFinite(max - min) && max - min < 1e5 ? max - min : 100;
    el.onpointermove = ev => { const dx = ev.clientX - x0; if (Math.abs(dx) > 2) moved = true; v = q(v0 + dx / w * span * (ev.shiftKey ? .2 : 1)); show(v); set(v, true); };
    el.onpointerup = () => { el.onpointermove = el.onpointerup = null; el.classList.remove('drag'); if (moved) set(v, false); };
  };
  el.ondblclick = () => { const inp = document.createElement('input'); inp.type = 'number'; inp.step = step; inp.value = get(); inp.className = 'vnum'; out.replaceWith(inp); inp.focus(); inp.select(); const done = ok => { const v = ok ? q(+inp.value) : get(); inp.replaceWith(out); show(v); if (ok) set(v, false); }; inp.onkeydown = e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); }; inp.onblur = () => done(true); };
  el.onkeydown = e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); e.stopPropagation(); const v = q(get() + (e.key === 'ArrowRight' ? 1 : -1) * step * (e.shiftKey ? 10 : 1)); show(v); set(v, false); };
}
function mediaMenu(btn, o, k) {
  const m = $('#moreMenu'); const cur = new Set(String(o.params[k] || '').split(',').filter(Boolean));
  const list = Object.entries(project.media).filter(([, x]) => x.type !== 'audio');
  m.dataset.for = 'vxmedia'; m.innerHTML = `<div class="vmh">Media on canvas</div>${list.length ? list.map(([id, x]) => `<button data-m="${id}" class="${cur.has(id) ? 'on' : ''}">${ic(cur.has(id) ? 'check' : x.type === 'image' ? 'image' : 'film')}<span>${esc(x.name)}</span></button>`).join('') : '<p class="vhint" style="padding:6px 12px">Nothing imported yet.</p>'}<button data-up="1">${ic('upload')}<span>Upload media…</span></button>${cur.size ? `<button data-clr="1">${ic('x')}<span>Clear (use colour cards)</span></button>` : ''}`;
  const r = btn.getBoundingClientRect(); m.style.width = Math.max(240, r.width) + 'px'; m.style.left = Math.max(8, Math.min(innerWidth - 248, r.left)) + 'px'; m.style.right = 'auto'; m.style.top = (r.bottom + 6) + 'px'; m.style.bottom = 'auto'; m.style.transformOrigin = 'top left'; m.classList.add('on');
  m.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    if (b.dataset.up) { m.classList.remove('on'); VX.pickMulti = { o, k }; $('#fMedia').value = ''; $('#fMedia').click(); return; }
    if (b.dataset.clr) cur.clear(); else { const id = b.dataset.m; cur.has(id) ? cur.delete(id) : cur.add(id); }
    o.params[k] = [...cur].join(','); engine.cache = {}; commit(); draw(); m.classList.remove('on'); m.onclick = null; renderInsp();
  };
}
/* uploads picked from a media list go straight into that preset */
{ const fm = $('#fMedia'), prev = fm.onchange; fm.addEventListener('cancel', () => { VX.pickMulti = null; }); fm.onchange = async e => { if (!VX.pickMulti) return prev(e); const files = [...e.target.files]; const pk = VX.pickMulti; VX.pickMulti = null; if (!files.length) return; const ids = await importFiles(files); const cur = String(pk.o.params[pk.k] || '').split(',').filter(Boolean); pk.o.params[pk.k] = [...cur, ...ids].join(','); engine.cache = {}; commit(); renderInsp(); draw(); toast(`${ids.length} added to the cards`); }; }


/* ---------- project inspector (nothing selected) + VFX shortcuts on a video clip ---------- */
const CLIPFX = [['vx-camera-lock', 'Camera Lock', 'Steadies the shot and keeps you locked in frame'], ['vx-zoom', 'Smart Zoom', 'Push in on your face over this clip'], ['vx-bg-blur', 'Background Blur', 'Blur the room behind you']];
{ const _ri = renderInsp; renderInsp = function () {
  const o = findSel();
  if (!o && !multi) return projInsp($('#insp'));
  _ri();
  if (sel && sel.kind === 'clip' && o && o.track === 'video') {
    const I = $('#insp'), first = I.querySelector('.isec'); if (!first) return;
    const has = t => project.fx.find(f => f.type === t && f.start < clipEnd(o) - .05 && f.end > o.start + .05);
    const box = document.createElement('div'); box.className = 'isec vxclip';
    box.innerHTML = `<h4>VFX</h4>${CLIPFX.map(([t, n, dsc]) => `<div class="vrow tg ${has(t) ? 'on' : ''}" data-cf="${t}" role="switch" aria-checked="${!!has(t)}" tabindex="0"><label title="${esc(dsc)}">${esc(n)}</label><i></i></div>`).join('')}<div class="vrow tg ${VX.matte ? 'on' : ''}" data-cf="matte" role="switch" aria-checked="${VX.matte}" tabindex="0"><label>Objects · Person matte</label><i></i></div><p class="vhint">Turn one on, then click it on the timeline to fine-tune it.</p>`;
    first.after(box);
    box.querySelectorAll('[data-cf]').forEach(r => { const go = () => { const t = r.dataset.cf; if (t === 'matte') { setMatte(!VX.matte); renderInsp(); return; } const f = has(t); if (f) { project.fx = project.fx.filter(x => x !== f); commit(); renderTimeline(); seekTo(curT); renderInsp(); toast(R.FX[t].name + ' removed', 1400); } else { const len = R.FX[t].dur ? Math.min(R.FX[t].dur, clipLen(o)) : clipLen(o), st = R.FX[t].dur ? clamp(curT, o.start, clipEnd(o) - len) : o.start; const n = R.fxi(t, +st.toFixed(3), +(st + len).toFixed(3), {}); let l = 0; while (!laneFree(l, n.start, n.end)) l++; n.lane = l; project.fx.push(n); commit(); renderTimeline(); seekTo(curT); renderInsp(); toast(R.FX[t].name + ' on — click it on the timeline to tune it', 2200); } }; r.onclick = go; r.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); go(); } }; });
  }
}; }
/* ---------- person cut-out: edge style (natural / wide / tight / off) and which model this device runs ---------- */
const MATTE_OPTS = [['natural', 'Natural'], ['wide', 'Wide'], ['tight', 'Tight'], ['off', 'Off']];
const MATTE_HINT = { natural: 'Solid inside, clean edge that follows your outline.', wide: 'Keeps more around you — hair, headphones, glasses frames. Use it if they get cut off.', tight: 'Trims closer — use it if bits of the room show around you.', off: 'The raw cut-out, as before.' };
function matteCtl(id) {
  const m = project.matte || 'natural', mode = window.ReelsmithSeg, info = window.ReelsmithSegInfo;
  const st = mode === 'hd' ? `HD model · ${info ? info.delegate : ''}` : mode === 'basic' ? 'Basic model · this device was too slow for HD' : 'Loads when an effect needs you';
  return `<div class="vseg" id="${id}" role="radiogroup" aria-label="Cut-out edges">${MATTE_OPTS.map(([k, l]) => `<button data-mt="${k}" class="${k === m ? 'on' : ''}" role="radio" aria-checked="${k === m}">${l}</button>`).join('')}</div>
    <p class="vhint" style="margin-top:8px">${MATTE_HINT[m]}</p><p class="vhint">${ic('person')} ${esc(st)}</p>`;
}
function bindMatte(id) { const el = $('#' + id); if (!el) return; el.onclick = e => { const b = e.target.closest('[data-mt]'); if (!b) return; project.matte = b.dataset.mt === 'natural' ? undefined : b.dataset.mt; engine.cache = {}; commit(); renderInsp(); draw(); }; }
function projInsp(I) {
  const D = duration(), cuts = project.fx.filter(f => R.FX[f.type]?.cat === 'Preset').length;
  I.innerHTML = `<div class="vxpane"><div class="vxhd"><div><b>Project</b><small>${R.W} × ${R.H} · ${project.aspect} · ${fmt(D)}</small></div></div>
    <div class="vsec">
      <div class="vgrp"><h5>Project · Brand accent</h5>${swatchCtl('accSw', project.accent)}<p class="vhint" style="margin-top:8px">Caption highlights, cards, bars and buttons use it. Presets keep their own colours.</p></div>
      <div class="vgrp"><h5>Project · Canvas</h5><div class="vrow"><label>Format</label><button class="btn sm" id="pjFmt" style="justify-content:space-between">${R.W}×${R.H} · ${project.aspect}</button></div>
        <div class="vrow tg ${VX.matte ? 'on' : ''}" id="pjMatte" role="switch" aria-checked="${VX.matte}" tabindex="0"><label>Matte view</label><i></i></div>
        <div class="vrow tg ${VX.mute ? 'on' : ''}" id="pjMute" role="switch" aria-checked="${VX.mute}" tabindex="0"><label>Mute preview</label><i></i></div></div>
      <div class="vgrp"><h5>Project · Person cut-out</h5>${matteCtl('pjMt')}</div>
      <div class="vgrp"><h5>Project · Overview</h5><dl class="kv"><dt>Length</dt><dd>${fmt(D)}</dd><dt>Clips</dt><dd>${project.clips.length}</dd><dt>Presets</dt><dd>${cuts}</dd><dt>Other effects</dt><dd>${project.fx.length - cuts}</dd><dt>Words</dt><dd>${project.words.length}</dd><dt>Studio Sound</dt><dd>${project.audio.studio ? 'On' : 'Off'}</dd></dl></div>
      <div class="vgrp"><button class="btn sm" id="bKeys" style="width:100%;justify-content:flex-start">${ic('list')}Keyboard shortcuts<span class="kbd" style="margin-left:auto">?</span></button></div>
      <div class="vtip">${ic('cube')}<span>Pick a preset on the left, then click it on the timeline — its Quick Look, text, colours and VFX (follow you, go behind you) open here.</span></div>
    </div></div>`;
  bindSwatches('accSw', (v, live) => { project.accent = v; draw(); if (!live) { commit(); renderInsp(); } });
  $('#bKeys').onclick = showKeys; $('#pjFmt').onclick = e => { e.stopPropagation(); $('#ratio').click(); };
  $('#pjMatte').onclick = () => { setMatte(!VX.matte); renderInsp(); }; bindMatte('pjMt'); $('#pjMute').onclick = () => { $('#bVol').click(); renderInsp(); };
}

/* ---------- copy / paste ---------- */
let board = null;
VX.copy = () => { const o = findSel(); if (!o || !sel || sel.kind === 'word') return toast('Select an effect or a clip to copy'); board = { kind: sel.kind, data: JSON.parse(JSON.stringify(o)) }; toast('Copied — paste at the playhead with Ctrl V', 1800); };
VX.paste = () => {
  if (!board) return toast('Nothing copied yet'); const c = JSON.parse(JSON.stringify(board.data));
  if (board.kind === 'fx') { const len = c.end - c.start; c.id = uid(c.type); c.start = +clamp(curT, 0, Math.max(0, duration() - len)).toFixed(3); c.end = +Math.min(duration(), c.start + len).toFixed(3); let l = 0; while (!laneFree(l, c.start, c.end)) l++; c.lane = l; project.fx.push(c); commit(); select('fx', c.id); }
  else { c.id = uid('c'); c.start = fitSlot(c.track, curT, clipLen(c), null); project.clips.push(c); commit(); select('clip', c.id); }
  renderTimeline(); seekTo(curT); toast('Pasted at the playhead', 1500);
};
$('#bCopyX').onclick = VX.copy; $('#bPaste').onclick = VX.paste;
document.addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || busy || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
  if (window.getSelection && String(window.getSelection())) return;
  const k = e.key.toLowerCase(); if (k === 'c') { e.preventDefault(); VX.copy(); } else if (k === 'v') { e.preventDefault(); VX.paste(); }
});

/* ---------- timeline tool buttons ---------- */
$('#bAddMedia').onclick = () => { $('#fMedia').value = ''; $('#fMedia').click(); };
$('#bAddText').onclick = () => { filt = 'Titles'; LS.set('rs.vx.f', filt); tab = 'presets'; renderLeft(); if (MQ_PHONE.matches) setLeft(true); toast('Pick a title — it lands at the playhead', 2000); };
$('#bMark').onclick = () => { try { erAddMarker(); } catch (e) { toast('Markers need a clip on the timeline'); } };

/* ---------- matte view: dims the room and tints you, so you can check the cut-out ---------- */
R.lib.def('vx-matte-view', { name: 'Matte view', cat: 'Hidden', mask: true, dur: 0, params: {},
  top(ctx, p, k, env) { const W = R.W, H = R.H; ctx.fillStyle = 'rgba(6,8,8,.74)'; ctx.fillRect(0, 0, W, H); if (!env.mask) return; const t = env.tmp.getContext('2d'); t.save(); t.globalCompositeOperation = 'copy'; t.drawImage(env.person, 0, 0); t.globalCompositeOperation = 'source-atop'; t.globalAlpha = .42; t.fillStyle = '#3BE3A0'; t.fillRect(0, 0, W, H); t.restore(); ctx.drawImage(env.tmp, 0, 0); } });
VX.matte = false;
const matteFx = { id: '__matte', type: 'vx-matte-view', start: 0, end: 1e6, params: {}, lane: -1 };
{ const _sync = syncEngine; syncEngine = function () { _sync(); if (VX.matte && !busy) engine.project.fx = project.fx.concat([matteFx]); }; }
{ const _need = needSeg; needSeg = t => (VX.matte && !busy) || _need(t); }
function setMatte(on) { VX.matte = on; ['#bMatte', '#bMatte2'].forEach(s => $(s)?.classList.toggle('on', on)); if (on) initSeg().then(() => seekTo(curT)); else seekTo(curT); toast(on ? 'Matte view on — your cut-out is tinted green' : 'Matte view off', 1600); }
$('#bMatte').onclick = () => setMatte(!VX.matte); $('#bMatte2').onclick = () => setMatte(!VX.matte);

/* ---------- preview sound ---------- */
VX.mute = LS.get('rs.vx.mute') === '1';
{ const _sa = startAudio; startAudio = function () { _sa(); if (VX.mute && mixSrc) { try { mixSrc.disconnect(); } catch (e) {} } }; }
const volIcon = () => { $('#bVol').innerHTML = ic(VX.mute ? 'volx' : 'vol'); $('#bVol').classList.toggle('on', VX.mute); $('#bVol').title = VX.mute ? 'Unmute preview sound' : 'Mute preview sound'; };
$('#bVol').onclick = () => { VX.mute = !VX.mute; LS.set('rs.vx.mute', VX.mute ? '1' : '0'); volIcon(); if (playing) startAudio(); }; volIcon();

/* ---------- preview zoom ---------- */
let vz = 1; const ZS = [.5, .75, 1, 1.25, 1.5, 2];
function setVZ(z) { vz = z; const st = $('#stage'); st.style.transform = z === 1 ? '' : `scale(${z})`; st.style.transformOrigin = '50% 50%'; $('#stageWrap').classList.toggle('zoomed', z > 1); $('#bVZr').textContent = Math.round(z * 100) + '%'; }
$('#bVZi').onclick = () => setVZ(ZS.find(z => z > vz) || vz); $('#bVZo').onclick = () => setVZ([...ZS].reverse().find(z => z < vz) || vz); $('#bVZr').onclick = () => setVZ(1);
$('#bAspectQ').onclick = e => { e.stopPropagation(); $('#ratio').click(); };

/* first visit with nothing loaded: open on Media so importing is one click away */
if (!project.clips.length) { tab = LS.get('rs.vx.seen') ? 'presets' : 'media'; LS.set('rs.vx.seen', '1'); }
{ const _auto = autoPlace; autoPlace = function (ids) { const had = project.clips.some(c => c.track === 'video'), was = tab; _auto(ids); const first = !had && project.clips.some(c => c.track === 'video'); if (first || was === 'presets') setTimeout(() => { tab = 'presets'; renderLeft(); }, 0); setTimeout(autoRead, 1200); }; }
/* titles set to read the script start reading as soon as there is a voice to read */
function autoRead() { if (asrBusy || project.words.length || !hasVoice()) return; if (!project.fx.some(f => R.FX[f.type]?.script && R.vxSrc(f) === 'script')) return; toast('Reading what you say so your titles use your words…', 3000); runAsr({ captions: false }); if (sel && sel.kind === 'fx') renderInsp(); if (tab === 'presets') renderLeft(); }
VX.autoRead = autoRead;
{ const _dec = decodeAudio; decodeAudio = async function (id) { await _dec(id); setTimeout(() => { autoRead(); if (tab === 'presets') renderLeft(); }, 300); }; }
})();
