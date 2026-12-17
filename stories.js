/* Reelsmith Stories — build Instagram Story sets: sequences of 9:16 slides with photo/video backgrounds,
   text, stickers and screenshot overlays; templates with strategy notes; PNG / MP4 / ZIP export; JSON backup. */
(() => {
'use strict';
const W = 1080, H = 1920;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const uid = () => Math.random().toString(36).slice(2, 9);
const ic = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
function toast(m, ms = 2400) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms); }
function modal(html) { $('#modal').classList.toggle('on', !!html); if (html) $('#mbox').innerHTML = html; }
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') modal(); });

/* ---------------- media store (IndexedDB) ---------------- */
const DB = (() => { let p; const open = () => p || (p = new Promise((res, rej) => { try { const r = indexedDB.open('reelsmith-stories', 1); r.onupgradeneeded = () => r.result.createObjectStore('media'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('media', mode), s = t.objectStore('media'), r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); };
  return { put: (k, v) => tx('readwrite', s => s.put(v, k)).catch(() => {}), get: k => tx('readonly', s => s.get(k)).catch(() => null) }; })();
const MEDIA = {}; // id -> {type, url, el, name, blob}
async function addMedia(file) {
  const id = 'm' + uid(), type = file.type.startsWith('video') ? 'video' : 'image';
  await DB.put(id, file); return loadMediaBlob(id, file, type, file.name);
}
function loadMediaBlob(id, blob, type, name) {
  return new Promise(res => {
    const url = URL.createObjectURL(blob), m = MEDIA[id] = { id, type, url, name, blob, ready: false };
    if (type === 'video') { const v = document.createElement('video'); v.src = url; v.muted = true; v.playsInline = true; v.preload = 'auto'; v.loop = true; m.el = v; v.onloadeddata = () => { m.ready = true; res(m); redraw(true); }; v.onerror = () => res(m); }
    else { const im = new Image(); im.onload = () => { m.ready = true; res(m); redraw(true); }; im.onerror = () => res(m); im.src = url; m.el = im; }
  });
}
async function ensureMedia(id) { if (!id || MEDIA[id]) return MEDIA[id]; MEDIA[id] = { id, type: 'image', ready: false }; const b = await DB.get(id); if (!b) { MEDIA[id].missing = true; return null; } return loadMediaBlob(id, b, b.type && b.type.startsWith('video') ? 'video' : 'image', b.name || id); }
async function dataUrlToMedia(d, name) { const b = await (await fetch(d)).blob(); const id = 'm' + uid(); await DB.put(id, b); await loadMediaBlob(id, b, b.type.startsWith('video') ? 'video' : 'image', name || id); return id; }

/* ---------------- themes ---------------- */
const THEMES = {
  clean: { name: 'Clean white', aka: 'Clean White', font: 'Inter', weight: 800, color: '#ffffff', tagBg: '#FF5A1F', tagColor: '#ffffff', accent: '#FFD84D', bg: '#0d0d0f' },
  yellow: { name: 'Yellow tag', aka: 'Yellow Tag', font: 'Inter', weight: 800, color: '#ffffff', tagBg: '#FFE14D', tagColor: '#111111', accent: '#FFE14D', bg: '#111111' },
  editorial: { name: 'Elegant cream', aka: 'Editorial', font: 'Serif', weight: 400, color: '#F6F1E7', tagBg: '#F6F1E7', tagColor: '#141210', accent: '#E8C27A', bg: '#141210' },
  condensed: { name: 'Tall bold letters', aka: 'Bold Condensed', font: 'Anton', weight: 400, color: '#ffffff', tagBg: '#FF1D67', tagColor: '#ffffff', accent: '#FF1D67', bg: '#0b0b0d' },
  amber: { name: 'Amber bold', aka: 'Amber Brand', font: 'Inter', weight: 900, color: '#ffffff', tagBg: '#FEBB22', tagColor: '#111111', accent: '#FEBB22', bg: '#0f0d08' },
  paper: { name: 'Paper white', aka: 'Paper', font: 'Inter', weight: 800, color: '#141414', tagBg: '#141414', tagColor: '#ffffff', accent: '#E8471C', bg: '#F3EFE6' },
};
const FONTMAP = { Inter: ['Inter', ''], Anton: ['Anton', ''], Serif: ['Instrument Serif', ''], SerifI: ['Instrument Serif', 'italic'], Mono: ['Space Mono', ''], Hand: ['Caveat', ''] };
const SWATCH = ['#ffffff', '#111111', '#FEBB22', '#FFE14D', '#FF5A1F', '#FF1D67', '#5BE36B', '#5BD6F5', '#4040ee', '#A78BFA', '#F3EFE6'];

/* ---------------- element factories ---------------- */
const T = (text, o = {}) => Object.assign({ id: uid(), type: 'text', text, x: .5, y: .3, w: .8, size: 46, font: 'theme', weight: 0, color: '', box: 'none', boxColor: '', align: 'left' }, o);
const ST = (type, o = {}) => Object.assign({ id: uid(), x: .5, y: .6 }, window.ReelKit.stickerDefaults(type), o);
const OV = (o = {}) => Object.assign({ id: uid(), type: 'overlay', media: '', x: .5, y: .5, w: .62, ratio: .56, radius: 18, shadow: true, label: 'YOUR SCREENSHOT', sub: 'Replace with a real, permissioned proof' }, o);
const STICKER_NAMES = new Proxy({}, { get: (_, k) => window.ReelKit.STICKERS[k]?.name || 'Sticker' });
const S = (title, els, bg = {}) => ({ id: uid(), title, bg: Object.assign({ type: 'color', color: '', media: '', dim: .35, blur: 0, mono: false }, bg), els, dur: 6 });
const PHOTO = { type: 'image', dim: .42, slot: true };

/* ---------------- story-set templates (with strategy notes) ---------------- */
const SETS = {
  five: { name: 'Teach 5 points, then invite', aka: 'Five Checkpoints', desc: 'Teach the five things a buyer needs to believe, show proof, then invite.', count: 8,
    notes: { title: 'Five checkpoints', summary: 'Hook, teach five checkpoints, prove it, invite the right people.', steps: ['Open on a face shot and a bold promise.', 'One checkpoint per slide — short, specific, numbered.', 'Swap every [bracket] for your real words and proof.', 'Close with one action: DM a keyword.'], why: 'Numbered sequences keep people tapping forward; teaching before asking builds the trust that makes the DM feel natural.' },
    build: () => [
      S('Hook — five checkpoints', [T('Hear me out on this.', { y: .52, size: 58, weight: 900 }), T('If you want [dream outcome], you need these five checkpoints.\n\nThey helped me get [result] through [method].\n\nHere are the requirements ↓', { y: .67, size: 40 })], PHOTO),
      S('Clarity', [T('#1', { y: .2, size: 110, font: 'Anton' }), T('Create *CLARITY* around:\n\nWho you are for.\nWhat you help them do.\nWhy it matters right now.', { y: .42, size: 46 })]),
      S('Attention', [T('#2', { y: .2, size: 110, font: 'Anton' }), T('Earn *attention* before you ask for anything.\n\nShow the problem in their words, not yours.', { y: .42, size: 46 })]),
      S('Right attention', [T('#3', { y: .2, size: 110, font: 'Anton' }), T('Not all attention is equal.\n\nSpeak to the *one person* who can actually buy — [ideal customer].', { y: .42, size: 46 })]),
      S('Desire', [T('#4', { y: .2, size: 110, font: 'Anton' }), T('Make the outcome *feel real*.\n\nPaint the after: [what life looks like once it works].', { y: .42, size: 46 })]),
      S('Proof', [T('When [client] applied this, they achieved [verified result].', { y: .16, size: 42 }), OV({ y: .42, w: .66, label: 'YOUR FIRST PROOF SCREENSHOT' }), OV({ x: .6, y: .58, w: .56, label: 'YOUR FOLLOW-UP PROOF', sub: 'Replace with a customer message' }), T('This is the process I use with [ideal customers].', { y: .78, size: 40 })]),
      S('Presentation', [T('#5', { y: .2, size: 110, font: 'Anton' }), T('When you combine clarity, the right attention and desire, you can [repeatable outcome].\n\nThat is what [your method] is designed to help you do.', { y: .44, size: 44 })]),
      S('Presentation + next step', [T('Here is the next step.', { y: .3, size: 56, weight: 900 }), T('If you want help with this, without guessing what to post, *DM me [KEYWORD]* and we will see if it is the right fit.', { y: .45, size: 42 }), ST('dm', { y: .72, keyword: 'KEYWORD' })], PHOTO),
    ] },
  proof: { name: 'Show a result', aka: 'Proof Stack', desc: 'Lead with a result, explain the shift, invite action.', count: 3,
    notes: { title: 'Results stack', summary: 'Show proof, explain the shift, invite action.', steps: ['Replace the sample with real, permissioned proof.', 'Explain the problem and what changed.', 'Invite the right person to take the next step.'], why: 'Proof first answers “does this work?” before anyone asks, so the invite lands as an offer, not a pitch.' },
    build: () => [
      S('No more spending hours on Stories', [T('no more spending hours on Stories', { y: .14, size: 58, weight: 900 }), T('edit and publish them in 10 minutes', { y: .25, size: 38, box: 'tag' }), OV({ y: .48, w: .7, label: 'PASTE A CLIENT RESULT', sub: 'DM, testimonial or analytics' }), T('the hardest part about making Stories was that *I was the bottleneck*', { y: .78, size: 40, box: 'tag', boxColor: '#FF5A1F' })], PHOTO),
      S('What changed', [T('What changed', { y: .2, size: 64, weight: 900 }), T('Before: [old way, and what it cost].\n\nAfter: [new way, and the result].', { y: .42, size: 44 }), ST('reply', { y: .66, text: 'does this come with templates?' })], PHOTO),
      S('Stories content made easy', [T('stories content made easy', { y: .2, size: 46, box: 'tag', boxColor: '#ffffff', color: '#111' }), ST('reply', { y: .32 }), T('Now you can get all your questions and content done in just 10 minutes a week.', { y: .8, size: 38, box: 'tag', boxColor: '#FFE14D', color: '#111', align: 'center' })], PHOTO),
    ] },
  qa: { name: 'Questions & answers', aka: 'Q&A Story Set', desc: 'Collect questions with a sticker, answer three, invite.', count: 5,
    notes: { title: 'Q&A loop', summary: 'Ask, answer, invite — questions become content.', steps: ['Post slide 1 alone first and collect questions.', 'Answer the best three — one per slide with the reply sticker.', 'Finish with a soft invite.'], why: 'Answering real questions shows you listen, and every answer doubles as proof you know the topic.' },
    build: () => [
      S('Ask me anything', [T('Ask me anything about [topic]', { y: .3, size: 60, weight: 900, align: 'center' }), ST('question', { y: .55, title: 'Ask me anything' })], PHOTO),
      S('Answer 1', [ST('reply', { y: .22, text: '[question 1]' }), T('[Your answer in 2–3 short lines.]', { y: .5, size: 46 })], PHOTO),
      S('Answer 2', [ST('reply', { y: .22, text: '[question 2]' }), T('[Your answer in 2–3 short lines.]', { y: .5, size: 46 })], PHOTO),
      S('Answer 3', [ST('reply', { y: .22, text: '[question 3]' }), T('[Your answer in 2–3 short lines.]', { y: .5, size: 46 })], PHOTO),
      S('Invite', [T('Want this done for you?', { y: .35, size: 60, weight: 900, align: 'center' }), ST('dm', { y: .55, keyword: 'HELP' })]),
    ] },
  edu: { name: 'Teach a tip, then plug', aka: 'Educational Plug', desc: 'Teach one useful idea, then plug the thing that does it faster.', count: 5,
    notes: { title: 'Teach then plug', summary: 'Give the win away, sell the shortcut.', steps: ['Name one common mistake.', 'Show the fix in three steps.', 'Plug your offer as the shortcut.'], why: 'When the free lesson works, the paid shortcut sells itself.' },
    build: () => [
      S('Mistake', [T('The #1 mistake I see with [topic]', { y: .4, size: 64, weight: 900 }), T('(and the 3-step fix)', { y: .55, size: 40, box: 'tag' })], PHOTO),
      S('Step 1', [T('Step 1', { y: .2, size: 90, font: 'Anton' }), T('[What to do first, in one sentence.]', { y: .38, size: 46 })]),
      S('Step 2', [T('Step 2', { y: .2, size: 90, font: 'Anton' }), T('[What to do next.]', { y: .38, size: 46 }), OV({ y: .66, w: .7, label: 'EXAMPLE SCREENSHOT' })]),
      S('Step 3', [T('Step 3', { y: .2, size: 90, font: 'Anton' }), T('[Finish line.]', { y: .38, size: 46 })]),
      S('Plug', [T('Want the shortcut?', { y: .32, size: 60, weight: 900 }), T('[Offer] does all three for you.', { y: .45, size: 44 }), ST('link', { y: .62, label: 'Get it here' })], PHOTO),
    ] },
  unexpected: { name: 'Surprising result story', aka: 'Unexpected Result', desc: 'A surprising outcome, the story behind it, the lesson.', count: 5,
    notes: { title: 'Plot twist', summary: 'Open on the surprise, earn it with the story.', steps: ['Lead with the number or moment.', 'Tell how it happened in two slides.', 'Land one lesson and a poll.'], why: 'Curiosity gaps make people tap forward; the poll turns readers into replies.' },
    build: () => [
      S('The result', [T('I did not expect this', { y: .3, size: 62, weight: 900 }), T('[surprising result]', { y: .42, size: 52, box: 'tag' })], PHOTO),
      S('Context', [T('Quick context:', { y: .2, size: 54, weight: 900 }), T('[Where you started and what you tried.]', { y: .36, size: 44 })], PHOTO),
      S('The turn', [T('Then this happened:', { y: .2, size: 54, weight: 900 }), OV({ y: .5, w: .72, label: 'THE MOMENT', sub: 'Screenshot or photo' })]),
      S('Lesson', [T('The lesson:', { y: .26, size: 54, weight: 900 }), T('[One line you want them to remember.]', { y: .4, size: 48 })], PHOTO),
      S('Poll', [ST('poll', { y: .5, q: 'Have you seen this too?', a: 'Yes!', b: 'Not yet' })], PHOTO),
    ] },
  teardown: { name: 'Website review, 3 fixes', aka: 'Website Teardown', desc: 'Review a coach or creator site: 3 fixes, before/after, invite.', count: 6,
    notes: { title: 'Teardown', summary: 'Show your eye for detail on a real page, then offer the fix.', steps: ['Get permission before featuring someone’s site.', 'One fix per slide with the screenshot.', 'End with a free audit offer.'], why: 'Teardowns prove expertise on real work — the best portfolio for a designer.' },
    build: () => [
      S('Teardown', [T('I tore down [client]’s website', { y: .3, size: 62, weight: 900 }), T('3 fixes that would double bookings', { y: .42, size: 40, box: 'tag' })], PHOTO),
      S('Fix 1', [T('Fix 1 — the hero', { y: .14, size: 50, weight: 900 }), OV({ y: .42, w: .8, ratio: .62, label: 'HERO SCREENSHOT' }), T('[What is wrong and the fix.]', { y: .72, size: 40 })]),
      S('Fix 2', [T('Fix 2 — proof', { y: .14, size: 50, weight: 900 }), OV({ y: .42, w: .8, ratio: .62, label: 'PROOF SECTION' }), T('[What is wrong and the fix.]', { y: .72, size: 40 })]),
      S('Fix 3', [T('Fix 3 — the call to action', { y: .14, size: 50, weight: 900 }), OV({ y: .42, w: .8, ratio: .62, label: 'CTA SCREENSHOT' }), T('[What is wrong and the fix.]', { y: .72, size: 40 })]),
      S('Before / after', [T('Before → after', { y: .12, size: 56, weight: 900 }), OV({ x: .3, y: .45, w: .46, ratio: 1.6, label: 'BEFORE' }), OV({ x: .72, y: .5, w: .46, ratio: 1.6, label: 'AFTER' })]),
      S('Free audit', [T('Want me to look at yours?', { y: .32, size: 58, weight: 900 }), ST('dm', { y: .52, keyword: 'AUDIT' })], PHOTO),
    ] },
  launch: { name: 'Launch countdown', aka: 'Offer Launch', desc: 'Countdown, problem, offer, proof, scarcity, DM.', count: 6,
    notes: { title: 'Launch week', summary: 'Build anticipation, then open the doors.', steps: ['Post the countdown 2–3 days before.', 'Problem → offer → proof on launch day.', 'Close with a real deadline.'], why: 'A countdown sticker reminds people automatically, and a real deadline gives a reason to act now.' },
    build: () => [
      S('Countdown', [T('Something new is coming', { y: .3, size: 60, weight: 900, align: 'center' }), ST('countdown', { y: .52 })], PHOTO),
      S('Problem', [T('If [problem] keeps happening…', { y: .4, size: 58, weight: 900 })], PHOTO),
      S('Offer', [T('Introducing [offer]', { y: .3, size: 62, weight: 900 }), T('[What it does in one line.]', { y: .44, size: 44, box: 'tag' })], PHOTO),
      S('Proof', [OV({ y: .4, w: .74, label: 'RESULT SCREENSHOT' }), T('[Client] got [result].', { y: .72, size: 44 })]),
      S('Scarcity', [T('[N] spots · closes [day]', { y: .45, size: 58, weight: 900, align: 'center' })], PHOTO),
      S('DM', [T('Want in?', { y: .36, size: 70, weight: 900, align: 'center' }), ST('dm', { y: .55, keyword: 'IN' })], PHOTO),
    ] },
  blank: { name: 'Blank', aka: 'Blank Story Set', desc: 'One empty slide — build from scratch.', count: 1, notes: { title: 'Blank', summary: 'Start from scratch.', steps: ['Add a background, text and stickers.'], why: '' }, build: () => [S('New slide', [T('Your text here', { y: .45, size: 56, weight: 900, align: 'center' })], PHOTO)] },
};

/* ---------------- state ---------------- */
let set = null, cur = 0, selId = null, playing = false;
const INDEX_KEY = 'rs.story.index';
const index = () => { try { return JSON.parse(LS.get(INDEX_KEY) || '[]'); } catch (e) { return []; } };
function save() {
  if (!set) return; set.updated = Date.now();
  if (!LS.set('rs.story.' + set.id, JSON.stringify(set))) toast('Browser storage is full — download a backup (.json)', 3500);
  const ix = index().filter(x => x.id !== set.id); ix.unshift({ id: set.id, name: set.name, n: set.slides.length, updated: set.updated }); LS.set(INDEX_KEY, JSON.stringify(ix.slice(0, 30)));
}
function newSet(tid) {
  const t = SETS[tid] || SETS.blank; set = { id: 's' + uid(), name: t.name, template: tid, theme: 'clean', notes: t.notes, slides: t.build(), created: Date.now() };
  cur = 0; selId = null; save(); renderAll(); toast(`${t.name} created — ${set.slides.length} slide${set.slides.length > 1 ? 's' : ''}`);
}
async function openSet(id) { try { const s = JSON.parse(LS.get('rs.story.' + id)); if (!s) return; set = s; cur = 0; selId = null; await Promise.all(set.slides.flatMap(sl => [sl.bg.media, ...sl.els.map(e => e.media)]).filter(Boolean).map(ensureMedia)); renderAll(); } catch (e) { toast('Could not open that set'); } }
const theme = () => THEMES[set.theme] || THEMES.clean;
const slide = () => set.slides[cur];
const findEl = id => slide().els.find(e => e.id === id);

/* ---------------- rendering: shared kit (text, stickers) + Reels engine (video, captions, looks) ---------------- */
const K = window.ReelKit, R = window.Reelsmith;
const BG_DEF = { fit: 'fill', zoom: 1, px: 0, py: 0, flip: false, bri: 1, con: 1, sat: 1, warm: 0, trimIn: 0, trimOut: 0, speed: 1, volume: 1, muted: false };
const bgv = (bg, k) => bg[k] ?? BG_DEF[k];
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function textSpec(el, th) {
  const k = !el.font || el.font === 'theme' ? th.font : el.font, bg = el.bg || el.box || 'none', bgC = el.bgColor || el.boxColor || th.tagBg, boxed = ['tag', 'card', 'pill', 'bar', 'frost'].includes(bg);
  const color = el.color || (boxed ? (bgC === th.tagBg ? th.tagColor : K.ink(bgC)) : th.color);
  return Object.assign({}, el, { font: k, weight: +el.weight || (k === 'Inter' ? th.weight : 0), bg, bgColor: bgC, color, accent: el.accent || th.accent, shadow: el.shadow ?? (th === THEMES.paper ? 0 : .45) });
}
const isVideoSlide = sl => MEDIA[sl.bg.media]?.type === 'video';
function slideDur(sl) { const m = MEDIA[sl.bg.media]; if (m && m.type === 'video' && m.el && m.el.duration) { const a = bgv(sl.bg, 'trimIn'), b = sl.bg.trimOut || m.el.duration; return Math.max(.2, (b - a) / bgv(sl.bg, 'speed')); } return sl.dur || 6; }
const srcTime = (sl, t) => bgv(sl.bg, 'trimIn') + t * bgv(sl.bg, 'speed');
function outWords(sl) { const a = bgv(sl.bg, 'trimIn'), sp = bgv(sl.bg, 'speed'); return (sl.words || []).map(w => ({ ...w, s: +((w.s - a) / sp).toFixed(3), e: +((w.e - a) / sp).toFixed(3) })).filter(w => w.e > 0); }
const fxS = f => Math.max(0, f.start || 0), fxE = (f, D) => f.end == null ? D : Math.min(D, f.end);
function slideFx(sl, D) { const out = []; (sl.vfx || []).forEach((f, i) => { if (R && R.FX[f.type] && fxS(f) < fxE(f, D)) out.push({ id: f.id, type: f.type, start: fxS(f), end: fxE(f, D), lane: 1 + i, params: f.params || {} }); }); for (const [k, side] of [['tin', 0], ['tout', 1]]) { const tr = sl[k]; if (tr && R && R.FX[tr.type]) { const dd = tr.dur || .8; out.push({ id: k + sl.id, type: tr.type, start: side ? D - dd / 2 : -dd / 2, end: side ? D + dd / 2 : dd / 2, lane: 90 + side, params: tr.params || {} }); } }
  if (sl.capTop === false && sl.cap && (sl.words || []).length && R && R.FX[sl.cap.type]) out.push({ id: 'cap-' + sl.id, type: sl.cap.type, start: 0, end: D, lane: 0, params: sl.cap.params || {} }); return out; }
let eng = null, engSig = '', asyncBusy = false, asyncTries = 0;
function getEng() { if (!eng && R) { const c = document.createElement('canvas'); c.width = W; c.height = H; eng = new R.Engine(c); } return eng; }
const pf = document.createElement('canvas'), pfx = pf.getContext('2d');
function prefilter(sl, m) {
  const bg = sl.bg, el = m.el, iw = m.type === 'video' ? el.videoWidth : el.naturalWidth, ih = m.type === 'video' ? el.videoHeight : el.naturalHeight, sc = Math.min(1, 1280 / Math.max(iw, ih)), fw = Math.max(2, Math.round(iw * sc)), fh = Math.max(2, Math.round(ih * sc));
  if (pf.width !== fw || pf.height !== fh) { pf.width = fw; pf.height = fh; }
  const cover = Math.max(W / fw, H / fh), blur = (bg.blur || 0) / cover, dim = bg.dim ?? .35;
  pfx.save(); pfx.setTransform(1, 0, 0, 1, 0, 0); pfx.globalCompositeOperation = 'source-over'; pfx.clearRect(0, 0, fw, fh); if (bgv(bg, 'flip')) pfx.setTransform(-1, 0, 0, 1, fw, 0);
  pfx.filter = [`brightness(${(bgv(bg, 'bri') * (1 - dim)).toFixed(3)})`, `contrast(${bgv(bg, 'con')})`, `saturate(${bgv(bg, 'sat')})`, bg.mono ? 'grayscale(1)' : '', blur > .2 ? `blur(${blur.toFixed(2)}px)` : ''].join(' ').trim();
  const pad = blur > .2 ? blur * 3 : 0; pfx.drawImage(el, -pad, -pad, fw + pad * 2, fh + pad * 2); pfx.filter = 'none';
  const wm = bgv(bg, 'warm'); if (wm) { pfx.setTransform(1, 0, 0, 1, 0, 0); pfx.globalCompositeOperation = 'soft-light'; pfx.fillStyle = wm > 0 ? `rgba(255,140,30,${(wm * .7).toFixed(3)})` : `rgba(40,130,255,${(-wm * .7).toFixed(3)})`; pfx.fillRect(0, 0, fw, fh); }
  pfx.restore(); return pf;
}
/* a finish for plain colour slides: soft key light, a faint accent glow, gentle vignette and fine grain — flat fills look unfinished */
let GRAIN = null;
function bgFinish(ctx, col, th) {
  const m = /^#?([\da-f]{6})/i.exec(col || ''), n = m ? parseInt(m[1], 16) : 0, light = m ? ((n >> 16 & 255) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255 > .6 : false, hx = K.hexA;
  ctx.save();
  let g = ctx.createRadialGradient(W * .5, H * .06, 0, W * .5, H * .06, H * .95); g.addColorStop(0, light ? 'rgba(255,255,255,.38)' : 'rgba(255,255,255,.085)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  g = ctx.createRadialGradient(W * .95, H * .97, 0, W * .95, H * .97, W * 1.05); g.addColorStop(0, hx(th.accent || '#ffffff', light ? .1 : .13)); g.addColorStop(1, hx(th.accent || '#ffffff', 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  g = ctx.createRadialGradient(W / 2, H * .5, H * .32, W / 2, H * .5, H * .78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, light ? 'rgba(60,40,20,.07)' : 'rgba(0,0,0,.34)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (!GRAIN) { GRAIN = document.createElement('canvas'); GRAIN.width = GRAIN.height = 256; const x = GRAIN.getContext('2d'), d = x.createImageData(256, 256); let sd = 7; for (let i = 0; i < d.data.length; i += 4) { sd = (sd * 1664525 + 1013904223) >>> 0; const v = sd >>> 24; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }
  ctx.globalAlpha = light ? .035 : .045; ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = ctx.createPattern(GRAIN, 'repeat'); ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
function drawBg(ctx, sl, th, opts = {}) {
  const bg = sl.bg, m = MEDIA[bg.media]; ctx.fillStyle = bg.color || th.bg; ctx.fillRect(0, 0, W, H);
  const ready = m && m.ready && m.el && (m.type === 'video' ? m.el.videoWidth : m.el.naturalWidth);
  const fxPlain = !ready && R ? slideFx(sl, slideDur(sl)) : [];
  if (!ready && !fxPlain.length) {
    if (!(bg.slot && bg.type !== 'color') && set.finish !== false) bgFinish(ctx, bg.color || th.bg, th);
    if (bg.slot && bg.type !== 'color') { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2a2e'); g.addColorStop(1, '#141416'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.font = '700 30px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ADD A PHOTO OR VIDEO', W / 2, H * .84); }
    if (bg.slot) { const d = bg.dim ?? .35; if (d > 0) { ctx.fillStyle = `rgba(0,0,0,${d})`; ctx.fillRect(0, 0, W, H); } } return;
  }
  const src = ready ? prefilter(sl, m) : solidFrame(sl), D = slideDur(sl), fx = slideFx(sl, D), place = { fit: bgv(bg, 'fit'), zoom: bgv(bg, 'zoom'), x: bgv(bg, 'px'), y: bgv(bg, 'py'), bg: bg.color || th.bg }, E = fx.length ? getEng() : null;
  if (!E) { // fast path: framing only
    if (place.fit === 'blur') { const cv2 = Math.max(W / src.width, H / src.height); ctx.save(); ctx.filter = 'blur(40px) brightness(.7)'; ctx.drawImage(src, (W - src.width * cv2) / 2 - 80, (H - src.height * cv2) / 2 - 80, src.width * cv2 + 160, src.height * cv2 + 160); ctx.restore(); }
    const r = R ? R.placeRect(src.width, src.height, place) : { x: 0, y: 0, w: W, h: H }; ctx.drawImage(src, r.x, r.y, r.w, r.h); return;
  }
  const t = clamp(opts.bgT ?? 0, 0, Math.max(0, D - .001)), sig = sl.id + '|' + JSON.stringify(fx) + '|' + (sl.words || []).length + '|' + bgv(bg, 'trimIn') + '|' + bgv(bg, 'speed');
  if (sig !== engSig) { engSig = sig; E.cache = {}; E.stores = {}; E.freezes = {}; asyncTries = 0; }
  E.project = Object.assign(R.Engine.blank(), { duration: D, fps: 30, accent: th.accent, words: outWords(sl), fx });
  E.render(t, src, null, null, place); ctx.drawImage(E.out, 0, 0, W, H);
  if (E.pendingAsync && !opts.noAsync && !asyncBusy && asyncTries < 6 && R.subtlePrepare) { asyncBusy = true; asyncTries++; R.subtlePrepare(E, t).finally(() => { asyncBusy = false; redraw(true); }); }
}
let capEng = null, capSig = '', capBusy = false, capTries = 0; const blank2 = document.createElement('canvas'); blank2.width = blank2.height = 2;
function drawCaps(ctx, sl, th, opts = {}) {
  if (sl.capTop === false || !(sl.cap && (sl.words || []).length && R && R.FX[sl.cap.type])) return;
  if (!capEng) { const c = document.createElement('canvas'); c.width = W; c.height = H; capEng = new R.Engine(c); }
  const D = slideDur(sl), fx = [{ id: 'cap-' + sl.id, type: sl.cap.type, start: 0, end: D, lane: 0, params: sl.cap.params || {} }], t = clamp(opts.bgT ?? 0, 0, Math.max(0, D - .001)), sig = sl.id + JSON.stringify(fx) + (sl.words || []).length + bgv(sl.bg, 'trimIn') + bgv(sl.bg, 'speed');
  if (sig !== capSig) { capSig = sig; capEng.cache = {}; capEng.stores = {}; capTries = 0; }
  capEng.project = Object.assign(R.Engine.blank(), { duration: D, fps: 30, accent: th.accent, words: outWords(sl), fx });
  capEng.cctx.clearRect(0, 0, W, H); capEng.octx.clearRect(0, 0, W, H);
  capEng.render(t, blank2, null, null, { fit: 'fill', zoom: 1, x: 0, y: 0, bg: 'transparent' }); ctx.drawImage(capEng.out, 0, 0, W, H);
  if (capEng.pendingAsync && !opts.noAsync && !capBusy && capTries < 6 && R.subtlePrepare) { capBusy = true; capTries++; R.subtlePrepare(capEng, t).finally(() => { capBusy = false; redraw(); }); }
}
function drawOverlay(ctx, el, o) {
  const w = el.w * W, m = MEDIA[el.media], ratio = m && m.ready && m.el.naturalWidth ? m.el.naturalHeight / m.el.naturalWidth : el.ratio, h = w * ratio, cx0 = el.x * W, cy0 = el.y * H, A = K.anim(el, o.t, o.d), x = -w / 2, y = -h / 2;
  ctx.save(); ctx.translate(cx0 + A.dx * W, cy0 + A.dy * W); ctx.rotate(((el.rot || 0) + A.rot) * Math.PI / 180); ctx.scale(A.sx * (el.flip ? -1 : 1), A.sy); ctx.globalAlpha *= clamp((el.opacity ?? 1) * A.a); if (A.blur > .3) ctx.filter = `blur(${A.blur.toFixed(1)}px)`;
  if (el.shadow) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14; }
  rr(ctx, x, y, w, h, el.radius); ctx.fillStyle = '#1d1f22'; ctx.fill(); ctx.shadowColor = 'transparent';
  if (m && m.ready) { ctx.save(); rr(ctx, x, y, w, h, el.radius); ctx.clip(); ctx.drawImage(m.el, x, y, w, h); ctx.restore(); if (el.border) { ctx.lineWidth = el.border; ctx.strokeStyle = el.borderColor || '#ffffff'; rr(ctx, x, y, w, h, el.radius); ctx.stroke(); } }
  else { ctx.setLineDash([14, 10]); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; rr(ctx, x + 6, y + 6, w - 12, h - 12, Math.max(0, el.radius - 4)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.max(20, w * .042)}px Inter`; ctx.fillText(el.label, 0, -14, w - 40); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = `600 ${Math.max(16, w * .028)}px Inter`; ctx.fillText(el.sub, 0, 22, w - 40); }
  ctx.restore(); return K.aabb(cx0, cy0, x, y, w, h, el.rot);
}
let hits = [];
function elKind(el) { return el.type === 'text' ? 'Text' : el.type === 'overlay' ? 'Overlay' : (K.STICKERS[el.type]?.name || 'Sticker'); }
function drawSlide(ctx, sl, opts = {}) {
  const th = theme(); ctx.save(); drawBg(ctx, sl, th, opts); const hs = [], D = slideDur(sl), T = opts.T ?? opts.t;
  for (const el of sl.els) { if (el.hidden) continue; const s0 = elS(el), e0 = elE(el, D), inWin = T == null || (T >= s0 - 1e-3 && T <= e0 + 1e-3); if (!inWin && !(opts.edit && el.id === opts.sel)) continue;
    const o = { W, H, base: W, t: opts.t != null ? opts.t - s0 : undefined, d: e0 - s0, accent: th.accent, tagBg: th.tagBg, tagColor: th.tagColor }; let b = null; ctx.save(); if (!inWin) ctx.globalAlpha = .3; try { b = el.type === 'text' ? K.drawText(ctx, textSpec(el, th), o) : el.type === 'overlay' ? drawOverlay(ctx, el, o) : K.drawSticker(ctx, el, o); } catch (e) { console.error(e); } ctx.restore(); hs.push({ id: el.id, locked: !!el.locked, ...(b || { x: el.x * W - 20, y: el.y * H - 20, w: 40, h: 40 }) }); }
  drawCaps(ctx, sl, th, opts);
  if (opts.edit) {
    for (const h of hs) { const el = sl.els.find(e => e.id === h.id), ph = el.type === 'text' && /\[[^\]]+\]/.test(el.text); if (h.id === opts.sel) { ctx.strokeStyle = '#8b7cff'; ctx.lineWidth = 4; ctx.setLineDash([]); ctx.strokeRect(h.x - 8, h.y - 8, h.w + 16, h.h + 16); if (!el.locked) { ctx.fillStyle = '#fff'; for (const [cx2, cy2] of [[h.x - 8, h.y - 8], [h.x + h.w + 8, h.y - 8], [h.x - 8, h.y + h.h + 8], [h.x + h.w + 8, h.y + h.h + 8]]) { ctx.fillRect(cx2 - 12, cy2 - 12, 24, 24); ctx.strokeRect(cx2 - 12, cy2 - 12, 24, 24); } } ctx.fillStyle = '#8b7cff'; ctx.font = '700 26px Inter'; const lbl = elKind(el) + (el.locked ? ' · locked' : ''); const lw = ctx.measureText(lbl).width + 24; ctx.fillRect(h.x - 8, h.y - 50, lw, 38); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(lbl, h.x + 4, h.y - 31); }
      else if (ph) { ctx.strokeStyle = 'rgba(139,124,255,.7)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeRect(h.x - 6, h.y - 6, h.w + 12, h.h + 12); ctx.setLineDash([]); } }
    if (opts.guide) { ctx.strokeStyle = 'rgba(255,29,103,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); }
  }
  ctx.restore(); return hs;
}
const elS = el => Math.max(0, el.start || 0), elE = (el, D) => el.end == null ? D : Math.min(D, el.end);
let ph = 0, tlSelFx = null;
function staticBgT(sl) { const m = MEDIA[sl.bg.media]; if (m && m.type === 'video' && m.el) return Math.max(0, (m.el.currentTime - bgv(sl.bg, 'trimIn')) / bgv(sl.bg, 'speed')); return 0; }

/* ---------------- main canvas ---------------- */
let sidesDrawn = false;
const cv = $('#cv'), cx = cv.getContext('2d'); let guide = false, rafPending = false;
function redraw(thumbsToo) { if (!set) return; if (rafPending) return; rafPending = true; requestAnimationFrame(() => { rafPending = false; hits = drawSlide(cx, slide(), { edit: true, sel: selId, guide, bgT: ph, T: ph }); if (thumbsToo || !sidesDrawn) { drawSides(); sidesDrawn = true; } placePh(); if (thumbsToo) drawThumbs(); }); }
function fit() {
  const row = $('#stageRow'), r = row.getBoundingClientRect(), avH = r.height - 44; let w = avH * W / H, h = avH; const sides = r.width - 44 >= w * 2.1 + 56;
  $$('.side').forEach(e => e.style.display = sides ? '' : 'none'); const avW = sides ? (r.width - 44 - 56) / 2.1 : r.width - 44; if (w > avW) { w = avW; h = w * H / W; }
  cv.style.width = w + 'px'; cv.style.height = h + 'px'; $$('.side canvas').forEach(c => { c.width = 270; c.height = 480; c.style.width = (w * .55) + 'px'; c.style.height = (h * .55) + 'px'; }); redraw();
}
addEventListener('resize', fit);
const offFull = document.createElement('canvas'); offFull.width = W; offFull.height = H; const offX = offFull.getContext('2d');
function renderSmall(sl, canvas) { drawSlide(offX, sl, { bgT: staticBgT(sl) }); const c = canvas.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(offFull, 0, 0, canvas.width, canvas.height); }
function drawSides() { const p = set.slides[cur - 1], n = set.slides[cur + 1]; $('#prevSide').style.visibility = p ? 'visible' : 'hidden'; $('#nextSide').style.visibility = n ? 'visible' : 'hidden'; if (p) renderSmall(p, $('#prevSide canvas')); if (n) renderSmall(n, $('#nextSide canvas')); }
$('#prevSide').onclick = () => go(cur - 1); $('#nextSide').onclick = () => go(cur + 1);
function go(i) { if (!set) return; stopPlay(); sidesDrawn = false; cur = clamp(i, 0, set.slides.length - 1); selId = null; tlSelFx = null; ph = 0; const m = MEDIA[slide().bg.media]; if (m && m.type === 'video' && m.el) { try { m.el.currentTime = bgv(slide().bg, 'trimIn'); } catch (e) {} m.el.onseeked = () => { m.el.onseeked = null; redraw(); }; } renderAll(); }
$('#bPrev').onclick = () => go(cur - 1); $('#bNext').onclick = () => go(cur + 1);
function toCanvas(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
let drag = null;
cv.addEventListener('pointerdown', e => {
  const p = toCanvas(e); const selH = hits.find(h => h.id === selId && !h.locked);
  if (selH) { const corners = [[selH.x - 8, selH.y - 8], [selH.x + selH.w + 8, selH.y - 8], [selH.x - 8, selH.y + selH.h + 8], [selH.x + selH.w + 8, selH.y + selH.h + 8]]; const ci = corners.findIndex(([x, y]) => Math.hypot(p.x - x, p.y - y) < 46); if (ci >= 0) { const el = findEl(selId); drag = { mode: 'scale', el, p0: p, w0: el.w, size0: el.size, cxp: el.x * W }; cv.setPointerCapture(e.pointerId); return; } }
  const hit = [...hits].reverse().find(h => !h.locked && p.x >= h.x - 10 && p.x <= h.x + h.w + 10 && p.y >= h.y - 10 && p.y <= h.y + h.h + 10);
  if (!hit) { selId = null; renderInspector(); redraw(); return; }
  selId = hit.id; const el = findEl(hit.id); drag = { mode: 'move', el, p0: p, x0: el.x, y0: el.y, moved: false }; cv.setPointerCapture(e.pointerId); renderInspector(); redraw();
});
cv.addEventListener('pointermove', e => {
  if (!drag) { const p = toCanvas(e), selH = hits.find(h => h.id === selId); let c = 'default'; if (selH && [[selH.x - 8, selH.y - 8], [selH.x + selH.w + 8, selH.y - 8], [selH.x - 8, selH.y + selH.h + 8], [selH.x + selH.w + 8, selH.y + selH.h + 8]].some(([x, y]) => Math.hypot(p.x - x, p.y - y) < 46)) c = 'nwse-resize'; else if (hits.some(h => p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h)) c = 'move'; cv.style.cursor = c; return; }
  const p = toCanvas(e), el = drag.el;
  if (drag.mode === 'move') { let nx = drag.x0 + (p.x - drag.p0.x) / W, ny = drag.y0 + (p.y - drag.p0.y) / H; guide = Math.abs(nx - .5) < .012; if (guide) nx = .5; el.x = clamp(nx, -.2, 1.2); el.y = clamp(ny, -.1, 1.1); drag.moved = true; }
  else { const d0 = Math.abs(drag.p0.x - drag.cxp) || 1, d1 = Math.abs(p.x - drag.cxp), k = clamp(d1 / d0, .2, 4); el.w = clamp(drag.w0 * k, .12, 1.4); if (el.type === 'text') el.size = clamp(Math.round(drag.size0 * k), 14, 260); }
  redraw();
});
cv.addEventListener('pointerup', () => { if (drag) { drag = null; guide = false; save(); redraw(); drawThumbs(); renderInspector(); } });
cv.addEventListener('dblclick', () => { const el = selId && findEl(selId); if (el && el.type === 'text') { const ta = $('#eText'); if (ta) { ta.focus(); ta.select(); } } });
cv.addEventListener('keydown', e => { const el = selId && findEl(selId); if (!el) return; const st = e.shiftKey ? .02 : .004; if (e.key === 'Delete' || e.key === 'Backspace') { removeEl(el.id); e.preventDefault(); } else if (e.key.startsWith('Arrow')) { if (e.key === 'ArrowLeft') el.x -= st; if (e.key === 'ArrowRight') el.x += st; if (e.key === 'ArrowUp') el.y -= st; if (e.key === 'ArrowDown') el.y += st; e.preventDefault(); save(); redraw(); } });
addEventListener('keydown', e => { if (e.target.matches('input,textarea,select')) return; if (e.key === 'ArrowRight' && !selId) go(cur + 1); if (e.key === 'ArrowLeft' && !selId) go(cur - 1); if (e.key === 'Escape') { selId = null; renderInspector(); redraw(); } });

/* video playback */
const bPlay = $('#bPlay');
function stopPlay() { playing = false; const m = set && MEDIA[slide()?.bg.media]; if (m && m.type === 'video') m.el.pause(); bPlay.innerHTML = `${ic('play')}Play`; tlPlayIcon(); if (set) redraw(); }
let playT = 0;
bPlay.onclick = () => {
  if (playing) return stopPlay(); const sl = slide(), m = MEDIA[sl.bg.media], vid = m && m.type === 'video' && m.el; playing = true; bPlay.innerHTML = `${ic('pause')}Pause`; tlPlayIcon();
  const D = slideDur(sl), a = bgv(sl.bg, 'trimIn'), sp = bgv(sl.bg, 'speed'); if (ph >= D - .05) ph = 0; const t0 = performance.now() - ph * 1000;
  if (vid) { const v = m.el, b = sl.bg.trimOut || v.duration; v.loop = false; v.playbackRate = sp; v.volume = clamp(bgv(sl.bg, 'volume')); v.muted = !!sl.bg.muted; v.currentTime = srcTime(sl, ph); v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); }
  const loop = () => { if (!playing || slide() !== sl) return;
    if (vid) { const v = m.el, b = sl.bg.trimOut || v.duration; if (v.currentTime >= b - .03 || v.ended) { v.currentTime = a; if (v.paused) v.play().catch(() => {}); } playT = Math.max(0, (v.currentTime - a) / sp); }
    else playT = ((performance.now() - t0) / 1000) % D;
    ph = Math.min(playT, D); hits = drawSlide(cx, sl, { edit: true, sel: selId, t: playT, d: D, bgT: playT, T: playT }); placePh(); requestAnimationFrame(loop); };
  loop();
};

/* ---------------- left: sequence ---------------- */
let stab = LS.get('rs.story.tab') || 'slides';
const RAIL = [['slides', 'layers', 'Slides'], ['script', 'text', 'Script'], ['captions', 'cc', 'Captions'], ['text', 'type', 'Text'], ['stickers', 'sticker', 'Stickers'], ['effects', 'wand', 'Effects'], ['transitions', 'swap', 'Transitions'], ['templates', 'grid', 'Templates'], ['options', 'sliders', 'Options']];
function setTab(t, openMobile) { stab = t; LS.set('rs.story.tab', t); renderLeft(); if (openMobile && innerWidth <= 900) { document.body.classList.remove('show-right'); document.body.classList.add('show-left'); $$('#mobTabs button').forEach(x => x.classList.toggle('on', x.dataset.m === 'left')); } }
function renderLeft() {
  $('#rail').innerHTML = RAIL.map(([k, i, l]) => `<button class="rb ${k === stab ? 'on' : ''}" data-tab="${k}" aria-label="${l}" ${k === stab ? 'aria-current="page"' : ''}>${ic(i)}<span>${l}</span></button>`).join('');
  $$('#rail [data-tab]').forEach(b => b.onclick = () => setTab(b.dataset.tab));
  const L = $('#left'); L.scrollTop = 0; ({ slides: panelSlides, script: panelScript, captions: panelCaptions, text: panelText, stickers: panelStickers, effects: panelEffects, transitions: panelTransitions, templates: panelTemplates, options: panelOptions }[stab] || panelSlides)(L);
}
const ph2 = (title, extra = '') => `<div class="lph"><h3>${title}</h3>${extra}</div>`;
function panelSlides(L) {
  const n = set.notes || {};
  L.innerHTML = ph2('Slides', `<button class="btn sm ib" id="bAddSlide" title="Add slide" aria-label="Add slide">${ic('plus')}</button>`) + `<button class="btn pri full" id="bNew">${ic('plus')}Create Story Set</button><div style="text-align:center;margin:8px 0 18px"><button class="btn ghost sm" id="bImp">${ic('up')}Import Story Set (.json)</button></div>
  <h4>Your sequence</h4>
  <div class="seq" id="seq">${set.slides.map((s, i) => `<div class="slide ${i === cur ? 'on' : ''}" draggable="true" data-i="${i}" tabindex="0"><span class="n">${String(i + 1).padStart(2, '0')}</span><canvas width="80" height="142"></canvas><div><b>${esc(String(i + 1).padStart(2, '0') + ' / ' + s.title)}</b>${MEDIA[s.bg.media]?.type === 'video' ? '<span class="vid">VIDEO</span>' : ''}</div><button class="kebab" data-k="${i}" aria-label="Slide options">${ic('more')}</button></div>`).join('')}</div>
  ${n.title ? `<h4>Strategy notes</h4><div class="notes"><b>${esc(n.title)}</b><span class="desc">${esc(n.summary || '')}</span>${n.steps?.length ? `<ol>${n.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}${n.why ? `<details><summary>Why this works</summary><p>${esc(n.why)}</p></details>` : ''}</div>` : ''}
`;
  $('#bNew').onclick = openCreate; $('#bImp').onclick = () => { $('#fJson').value = ''; $('#fJson').click(); };
  $('#bAddSlide').onclick = () => { set.slides.splice(cur + 1, 0, S('New slide', [T('Your text here', { y: .45, size: 56, weight: 900, align: 'center' })], PHOTO)); cur++; selId = null; save(); renderAll(); };
  $$('.slide').forEach(d => {
    d.onclick = e => { if (e.target.closest('.kebab')) return; go(+d.dataset.i); if (innerWidth <= 900) document.body.classList.remove('show-left'); };
    d.onkeydown = e => { if (e.key === 'Enter') go(+d.dataset.i); };
    d.ondragstart = e => { d.classList.add('drag'); e.dataTransfer.setData('text/plain', d.dataset.i); };
    d.ondragend = () => d.classList.remove('drag');
    d.ondragover = e => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over');
    d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); const from = +e.dataTransfer.getData('text/plain'), to = +d.dataset.i; if (from === to) return; const [s] = set.slides.splice(from, 1); set.slides.splice(to, 0, s); cur = to; save(); renderAll(); };
  });
  $$('.kebab').forEach(b => b.onclick = e => { e.stopPropagation(); const i = +b.dataset.k; menu(b, [['Duplicate', 'copy', () => { const c = JSON.parse(JSON.stringify(set.slides[i])); c.id = uid(); c.els.forEach(x => x.id = uid()); set.slides.splice(i + 1, 0, c); cur = i + 1; save(); renderAll(); }], ['Move up', 'up', () => { if (i > 0) { [set.slides[i - 1], set.slides[i]] = [set.slides[i], set.slides[i - 1]]; cur = i - 1; save(); renderAll(); } }], ['Rename', 'wand', () => { const v = prompt('Slide name', set.slides[i].title); if (v) { set.slides[i].title = v; save(); renderLeft(); } }], ['Delete slide', 'trash', () => { if (set.slides.length < 2) return toast('A set needs at least one slide'); set.slides.splice(i, 1); cur = Math.min(cur, set.slides.length - 1); save(); renderAll(); }, 'danger']]); });
  drawThumbs();
}

/* ---------------- left panels ---------------- */
const needMedia = (L, title, what) => { L.innerHTML = ph2(title) + `<div class="empty"><b>${what}</b><p class="desc">Add a video to this slide first.</p><button class="btn pri" id="eAdd">${ic('up')}Add photo or video</button></div>`; $('#eAdd').onclick = () => { $('#fBg').value = ''; $('#fBg').click(); }; };
const SAMPLE = [['THIS', 0, .4], ['CHANGED', .4, .8], ['MY', .8, 1.1], ['WHOLE', 1.1, 1.5], ['BUSINESS', 1.5, 2.2]].map(([w, s0, e0]) => ({ w, s: s0, e: e0 }));
let thE = null, thQ = [], thBusy = false; const thOut = document.createElement('canvas'); thOut.width = 216; thOut.height = 384; const frameSnap = document.createElement('canvas'); frameSnap.width = 270; frameSnap.height = 480; let frameKey = '';
const solid = document.createElement('canvas'); solid.width = 54; solid.height = 96;
function solidFrame(sl) { const x = solid.getContext('2d'), th = theme(), g = x.createLinearGradient(0, 0, 0, 96); g.addColorStop(0, sl.bg.color || th.bg); g.addColorStop(1, sl.bg.color || th.bg); x.fillStyle = g; x.fillRect(0, 0, 54, 96); return solid; }
function snapFrame() { const sl = slide(), m = MEDIA[sl.bg.media], k = (m?.id || 'none') + '|' + ph.toFixed(1) + '|' + (sl.bg.color || ''); if (k === frameKey) return; frameKey = k; const x = frameSnap.getContext('2d'); const ready = m && m.ready && m.el && (m.type === 'video' ? m.el.videoWidth : m.el.naturalWidth); const src = ready ? prefilter(sl, m) : null;
  if (src) { const r = R ? R.placeRect(src.width, src.height, { fit: bgv(sl.bg, 'fit') === 'fit' ? 'fit' : 'fill', zoom: bgv(sl.bg, 'zoom'), x: bgv(sl.bg, 'px'), y: bgv(sl.bg, 'py') }) : { x: 0, y: 0, w: W, h: H }; x.fillStyle = '#000'; x.fillRect(0, 0, 270, 480); x.drawImage(src, r.x / 4, r.y / 4, r.w / 4, r.h / 4); }
  else { const g = x.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, '#3a3550'); g.addColorStop(1, '#14121c'); x.fillStyle = g; x.fillRect(0, 0, 270, 480); }
  for (const k2 in thCache) delete thCache[k2]; }
const thCache = {};
function queueFxThumbs(root) { thQ = [...root.querySelectorAll('canvas[data-th]')]; if (!thBusy) pumpThumbs(); }
async function pumpThumbs() {
  thBusy = true;
  while (thQ.length) { const cv2 = thQ.shift(); if (!cv2.isConnected) continue; const key = cv2.dataset.th; if (!thCache[key]) { try { thCache[key] = await renderFxThumb(key); } catch (e) { thCache[key] = null; } } if (thCache[key]) cv2.getContext('2d').drawImage(thCache[key], 0, 0, cv2.width, cv2.height); await new Promise(r => rsIdle(r)); }
  thBusy = false;
}
async function renderFxThumb(key) {
  if (!R) return null; if (!thE) thE = new R.Engine(thOut); const [kind, type, style] = key.split('|'), d = R.FX[type]; if (!d) return null; const sl = slide();
  let fx, words = [], t, D = 3;
  if (kind === 'cap') { words = (sl.words || []).length ? outWords(sl) : SAMPLE; const w2 = words[Math.min(2, words.length - 1)]; t = w2 ? w2.s + .12 : .9; D = Math.max(3, (words[words.length - 1]?.e || 2) + 1); fx = [{ id: 'th', type, start: 0, end: D, params: { style } }]; }
  else if (kind === 'tr') { D = .8; t = D * .42; fx = [{ id: 'th', type, start: 0, end: D, params: {} }]; }
  else { D = d.dur || 3; t = D * .55; fx = [{ id: 'th', type, start: 0, end: D, params: {} }]; }
  thE.cache = {}; thE.stores = {}; thE.freezes = {}; thE.project = Object.assign(R.Engine.blank(), { duration: D, fps: 30, accent: theme().accent, words, fx });
  const go2 = () => thE.render(t, frameSnap, null, null, { fit: 'fill', zoom: 1, x: 0, y: 0, bg: '#000' }); go2(); if (thE.pendingAsync && R.subtlePrepare) { await R.subtlePrepare(thE, t); go2(); }
  const c = document.createElement('canvas'); c.width = 108; c.height = 192; c.getContext('2d').drawImage(thOut, 0, 0, 108, 192); return c;
}
function panelScript(L) {
  const sl = slide(), m = MEDIA[sl.bg.media]; if (!m || m.type !== 'video') return needMedia(L, 'Script', 'The script comes from your video');
  const ws = outWords(sl), D = slideDur(sl);
  L.innerHTML = ph2('Script', ws.length ? `<span class="desc">${ws.length} words</span>` : '') + (ws.length ? `<p class="desc" style="margin:0 0 10px">Click a word to jump there. The words drive your captions.</p><div class="script" id="scr">${ws.map((w, i) => w.s < D ? `<span data-wi="${i}" class="${ph >= w.s && ph < w.e ? 'now' : ''}">${esc(w.w)}</span>` : '').join(' ')}</div>
    <div class="field" style="margin-top:14px"><label>Edit words <span>fix typos — timing is kept</span></label><textarea id="scrEd">${esc(sl.words.map(w => w.w).join(' '))}</textarea></div>
    <div class="grid2"><button class="btn sm" id="scrFill">${ic('wand')}Cut fillers</button><button class="btn sm" id="scrRe">${ic('cc')}Redo</button></div><p class="desc" id="capSt" style="margin:8px 0 0"></p>`
    : `<div class="empty"><b>Turn your speech into a script</b><p class="desc">Runs on this device. The speech model downloads once (about 50 MB).</p><button class="btn pri" id="scrAuto">${ic('cc')}Transcribe this video</button><p class="desc" id="capSt"></p></div><div class="field"><label>Or type what you say</label><textarea id="capType2" placeholder="Type the words…"></textarea></div><button class="btn sm full" id="capTypeGo2">Use typed words</button>`);
  $$('#scr [data-wi]').forEach(x => x.onclick = () => { stopPlay(); setPh(ws[+x.dataset.wi].s + .01); });
  if ($('#scrAuto')) $('#scrAuto').onclick = () => autoCaption(sl).then(() => renderLeft());
  if ($('#scrRe')) $('#scrRe').onclick = () => autoCaption(sl).then(() => renderLeft());
  if ($('#capTypeGo2')) $('#capTypeGo2').onclick = () => { const t = $('#capType2').value.trim(); if (!t) return toast('Type the words first'); sl.words = spreadWords(sl, t); sl.cap = sl.cap || { type: 'pop-captions', params: { style: 'bold' } }; save(); renderInspector(); renderLeft(); redraw(true); };
  if ($('#scrEd')) $('#scrEd').onchange = e => { const w2 = e.target.value.split(/\s+/).filter(Boolean); if (w2.length === sl.words.length) sl.words = sl.words.map((w, i) => ({ ...w, w: w2[i] })); else { const a = sl.words[0]?.s ?? 0, b = sl.words[sl.words.length - 1]?.e ?? a + w2.length * .4, st = (b - a) / Math.max(1, w2.length); sl.words = w2.map((w, i) => ({ w, s: +(a + i * st).toFixed(3), e: +(a + (i + .92) * st).toFixed(3) })); toast('Word count changed — timing re-spread evenly'); } save(); renderInspector(); renderLeft(); redraw(true); };
  if ($('#scrFill')) $('#scrFill').onclick = () => { const F2 = /^(um+|uh+|erm|hmm+|ah+|like|basically|actually|literally|so+)[,.!?]*$/i, n0 = sl.words.length; sl.words = sl.words.filter(w => !F2.test(w.w.trim())); save(); renderInspector(); renderLeft(); redraw(true); toast(n0 - sl.words.length ? `Removed ${n0 - sl.words.length} filler word${n0 - sl.words.length > 1 ? 's' : ''} from the captions` : 'No filler words found'); };
}
function markScript() { if (stab !== 'script') return; const sl = slide(), ws = outWords(sl); let hit = -1; for (let i = 0; i < ws.length; i++) if (ph >= ws[i].s && ph < ws[i].e) { hit = i; break; } $$('#scr .now').forEach(x => x.classList.remove('now')); const e2 = hit >= 0 && document.querySelector(`#scr [data-wi="${hit}"]`); if (e2) e2.classList.add('now'); }
function panelCaptions(L) {
  const sl = slide(), m = MEDIA[sl.bg.media]; if (!m || m.type !== 'video') return needMedia(L, 'Captions', 'Captions come from your video');
  snapFrame(); const has = (sl.words || []).length, cur2 = sl.cap ? sl.cap.type + '|' + (sl.cap.params?.style ?? R.FX[sl.cap.type].params.style.def) : '';
  const grp = (type, label) => { const d = R && R.FX[type]; if (!d) return ''; const st = d.params.style; return `<div class="kgh">${label} <em class="cnt">${st.options.length}</em></div><div class="cgrid">${st.options.map((o, i) => { const k = type + '|' + o, lbl = st.labels ? st.labels[i] : (type === 'caption-studio' && R.CAPTION_STUDIO?.[o]?.name) || String(o).replace(/(^|-)(\w)/g, (q, a, b) => (a ? ' ' : '') + b.toUpperCase()); return `<button class="cc ${k === cur2 ? 'on' : ''}" data-cap="${esc(k)}" title="${esc(lbl)}"><canvas width="108" height="192" data-th="cap|${esc(k)}"></canvas><span>${esc(lbl)}</span></button>`; }).join('')}</div>`; };
  L.innerHTML = ph2('Captions', sl.cap ? `<button class="btn sm ghost" id="capOff">Hide</button>` : '') + (has ? '' : `<div class="empty sm"><p class="desc" style="margin:0 0 10px">Pick a style, then transcribe — or type the words in Script.</p><button class="btn pri full" id="capGo">${ic('cc')}Auto-caption this video</button><p class="desc" id="capSt"></p></div>`)
    + grp('pop-captions', 'Classic') + grp('caption-studio', 'Caption Studio') + grp('subtle-captions', 'Subtle');
  $$('[data-cap]').forEach(b => b.onclick = () => { const [type, style] = b.dataset.cap.split('|'); sl.cap = { type, params: Object.assign(sl.cap && sl.cap.type === type ? sl.cap.params : {}, { style }) }; sl.capPrev = sl.cap; save(); $$('[data-cap].on').forEach(x => x.classList.remove('on')); b.classList.add('on'); openState.captions = true; renderInspector(); redraw(true); if (!has) toast('Style picked — now transcribe or type your words'); });
  if ($('#capGo')) $('#capGo').onclick = () => autoCaption(sl).then(() => renderLeft());
  if ($('#capOff')) $('#capOff').onclick = () => { sl.capPrev = sl.cap; sl.cap = null; save(); renderLeft(); renderInspector(); redraw(true); };
  queueFxThumbs(L);
}
function panelText(L) {
  L.innerHTML = ph2('Text', `<span class="desc">${K.PRESETS.length} styles</span>`) + `<div class="grid2" style="margin-bottom:12px"><button class="btn sm" id="aHead">${ic('plus')}Heading</button><button class="btn sm" id="aBody">${ic('plus')}Body</button><button class="btn sm" id="aTag">${ic('plus')}Tag line</button><button class="btn sm" id="aCard">${ic('plus')}Card</button></div><div class="kg">${K.PRESETS.map(p => `<button class="kt" data-tp="${p.id}" title="${esc(p.name)}"><canvas width="240" height="170" data-key="t:${p.id}"></canvas><span>${esc(p.name)}</span></button>`).join('')}</div><p class="desc" style="margin:12px 0 0">Click a style to add it at the playhead. Wrap words in *stars* to colour them with the accent.</p>`;
  const sl = slide(), add = e2 => { e2.start = +ph.toFixed(2) < slideDur(sl) - .5 && ph > .05 ? +ph.toFixed(2) : 0; sl.els.push(e2); selId = e2.id; save(); renderInspector(); redraw(true); };
  $('#aHead').onclick = () => add(T('Your headline', { y: .3, size: 62, weight: 900 }));
  $('#aBody').onclick = () => add(T('Your text here. Add *accent* words with stars.', { y: .45, size: 42 }));
  $('#aTag').onclick = () => add(T('tag line', { y: .6, size: 40, box: 'tag' }));
  $('#aCard').onclick = () => add(T('A short note on a card', { y: .6, size: 40, box: 'card', boxColor: '#ffffff', color: '#111111', align: 'center' }));
  $$('[data-tp]').forEach(b => b.onclick = () => { const p = K.PRESETS.find(x => x.id === b.dataset.tp); add(Object.assign(T(''), { y: .45 }, JSON.parse(JSON.stringify(p.s)), { font: p.s.font || 'theme' })); });
  fillThumbs();
}
let stQ2 = '';
function panelStickers(L) {
  const q = stQ2.toLowerCase(), list = d => !q || (d.name + ' ' + (d.aka || '') + ' ' + d.key + ' ' + d.group).toLowerCase().includes(q);
  L.innerHTML = ph2('Stickers', `<span class="desc">${Object.keys(K.STICKERS).length}</span>`) + `<input type="text" id="stq2" placeholder="Search stickers…" value="${esc(stQ2)}" style="margin-bottom:12px">` + K.STICKER_GROUPS.map(g => { const l = Object.values(K.STICKERS).filter(d => d.group === g && list(d)); return l.length ? `<div class="kgh">${g}</div><div class="kg three">${l.map(d => `<button class="kt" data-sk="${d.key}" title="${esc(d.name)}"><canvas width="240" height="170" data-key="s:${d.key}"></canvas><span>${esc(d.name)}</span></button>`).join('')}</div>` : ''; }).join('');
  const sl = slide(); $$('[data-sk]').forEach(b => b.onclick = () => { const e2 = ST(b.dataset.sk, { y: .62 }); if (ph > .05 && ph < slideDur(sl) - .5) e2.start = +ph.toFixed(2); sl.els.push(e2); selId = e2.id; save(); renderInspector(); redraw(true); });
  const inp = $('#stq2'); inp.oninput = () => { stQ2 = inp.value; const p2 = inp.selectionStart; renderLeft(); const i2 = $('#stq2'); i2.focus(); i2.setSelectionRange(p2, p2); };
  fillThumbs();
}
let fxCat2 = 'All', fxQ2 = '';
function addEffect(type) { const sl = slide(); sl.vfx = sl.vfx || []; const id = 'v' + uid(), dd = R.FX[type].dur, D0 = slideDur(sl), st = dd ? Math.max(0, Math.min(ph, D0 - Math.min(dd, D0))) : 0; sl.vfx.push({ id, type, params: {}, start: +st.toFixed(2), end: dd ? +Math.min(D0, st + dd).toFixed(2) : null }); tlSelFx = id; subOpen['fx:' + id] = true; openState.looks = true; save(); renderInspector(); if (dd && Math.abs(ph - st) > .01) setPh(st); else redraw(true); toast(`${R.FX[type].name} added${dd ? ' at the playhead' : ' to the whole slide'}`, 1600); }
function panelEffects(L) {
  snapFrame(); const all = EFFECTS(), q = fxQ2.toLowerCase(), list = all.filter(d => (fxCat2 === 'All' || FXCAT[d.cat] === fxCat2) && (!q || (d.name + ' ' + (d.aka || '') + ' ' + d.desc + ' ' + d.id).toLowerCase().includes(q)));
  L.innerHTML = ph2('Effects', `<span class="desc">${all.length}</span>`) + `<input type="text" id="fxq2" placeholder="Search effects…" value="${esc(fxQ2)}" style="margin-bottom:10px"><div class="chips" style="margin-bottom:12px">${['All', ...Object.values(FXCAT)].map(c => `<button class="chip ${c === fxCat2 ? 'on' : ''}" data-fc="${c}">${c}</button>`).join('')}</div>
    <div class="cgrid">${list.map(d => `<button class="cc" data-fx="${d.id}" title="${esc(d.desc || d.name)}"><canvas width="108" height="192" data-th="fx|${d.id}"></canvas><span>${esc(d.name)}</span></button>`).join('') || '<p class="desc">Nothing matches.</p>'}</div><p class="desc" style="margin:12px 0 0">Short effects land at the playhead — move and trim them on the timeline.</p>`;
  $$('[data-fc]').forEach(b => b.onclick = () => { fxCat2 = b.dataset.fc; renderLeft(); });
  $$('[data-fx]').forEach(b => b.onclick = () => addEffect(b.dataset.fx));
  const inp = $('#fxq2'); inp.oninput = () => { fxQ2 = inp.value; const p2 = inp.selectionStart; renderLeft(); const i2 = $('#fxq2'); i2.focus(); i2.setSelectionRange(p2, p2); };
  queueFxThumbs(L);
}
let trSide = 'tin';
function panelTransitions(L) {
  snapFrame(); const sl = slide(), list = Object.values(R ? R.FX : {}).filter(d => d.cat === 'Transition'), cur3 = sl[trSide];
  const curRow = (k, label) => `<div class="trcur"><span>${label}</span><b>${sl[k] && R.FX[sl[k].type] ? esc(R.FX[sl[k].type].name) : 'None'}</b>${sl[k] ? `<button class="lb" data-trrm="${k}" aria-label="Remove ${label}">${ic('x')}</button>` : ''}</div>`;
  L.innerHTML = ph2('Transitions', `<span class="desc">${list.length}</span>`) + `<div class="field"><label>Apply to</label>${seg('trSide', [['tin', 'Start of slide'], ['tout', 'End of slide']], trSide)}</div>${curRow('tin', 'Start')}${curRow('tout', 'End')}
    ${cur3 ? `<div class="field" style="margin-top:12px"><label>Length <span>${(cur3.dur || .8).toFixed(2)}s</span></label><input type="range" id="trDur" min=".2" max="2" step=".05" value="${cur3.dur || .8}"></div>` : ''}
    <div class="cgrid" style="margin-top:12px">${list.map(d => `<button class="cc ${cur3 && cur3.type === d.id ? 'on' : ''}" data-tr="${d.id}" title="${esc(d.desc || d.name)}"><canvas width="108" height="192" data-th="tr|${d.id}"></canvas><span>${esc(d.name)}</span></button>`).join('')}</div>
    <p class="desc" style="margin:12px 0 0">Start transitions play as the slide opens; end transitions play as it finishes — so slides flow into each other when you post them back to back.</p>`;
  bindSeg('trSide', v => { trSide = v; renderLeft(); });
  $$('[data-tr]').forEach(b => b.onclick = () => { sl[trSide] = { type: b.dataset.tr, dur: sl[trSide]?.dur || .8 }; save(); renderLeft(); renderTimeline(); setPh(trSide === 'tin' ? 0 : Math.max(0, slideDur(sl) - .45)); });
  $$('[data-trrm]').forEach(b => b.onclick = () => { delete sl[b.dataset.trrm]; save(); renderLeft(); renderTimeline(); redraw(true); });
  if ($('#trDur')) { $('#trDur').oninput = e => { sl[trSide].dur = +e.target.value; e.target.previousElementSibling.lastElementChild.textContent = sl[trSide].dur.toFixed(2) + 's'; redraw(); }; $('#trDur').onchange = () => { save(); renderTimeline(); }; }
  queueFxThumbs(L);
}
function panelTemplates(L) {
  const ix = index();
  L.innerHTML = ph2('Templates') + `<p class="desc" style="margin:0 0 12px">Proven story sequences. Each one opens as a new set — your current set stays in Recent.</p><div class="tgrid">${Object.entries(SETS).map(([k, s]) => `<button class="setc" data-set="${k}"><b>${esc(s.name)}</b><span>${esc(s.desc)}</span><em>${s.count} slide${s.count > 1 ? 's' : ''}</em></button>`).join('')}</div>
    <h4 style="margin-top:22px">Recent story sets</h4><div class="recent">${ix.map(x => `<button data-open="${x.id}" class="${x.id === set.id ? 'on' : ''}"><canvas width="60" height="60"></canvas><b style="font-size:12.5px">${esc(x.name)}</b><span>${x.n} slide${x.n > 1 ? 's' : ''}</span></button>`).join('')}</div>`;
  $$('[data-set]').forEach(b => b.onclick = () => { newSet(b.dataset.set); stab = 'slides'; renderLeft(); });
  $$('[data-open]').forEach(b => b.onclick = () => openSet(b.dataset.open));
  const x0 = $$('.recent canvas'); x0.forEach((c, i) => { const x = c.getContext('2d'); if (ix[i]?.id === set.id) { drawSlide(offX, set.slides[0]); x.drawImage(offFull, 0, H * .2, W, W, 0, 0, 60, 60); } else { x.fillStyle = '#888'; x.fillRect(0, 0, 60, 60); } });
}
function panelOptions(L) {
  const th = document.documentElement.dataset.theme || 'light';
  L.innerHTML = ph2('Options') + `<div class="field"><label>Appearance</label>${seg('optTheme', [['light', 'Light'], ['dark', 'Dark']], th)}</div>
    <div class="toggle ${tlOpen ? 'on' : ''}" id="optTl">Show timeline<i></i></div>
    <h4 style="margin-top:20px">Story style</h4><div class="themes">${Object.entries(THEMES).map(([k, t]) => `<button class="theme ${set.theme === k ? 'on' : ''}" data-th="${k}"><div class="pv" style="background:${t.bg}"><span style="font:${t.font === 'Anton' ? '400 15px Anton' : t.font === 'Serif' ? 'italic 400 17px \'Instrument Serif\'' : '800 13px Inter'};color:${t.color}">Hear me out</span><span style="align-self:flex-start;font:800 10px Inter;padding:2px 6px;border-radius:4px;background:${t.tagBg};color:${t.tagColor}">tag line</span></div><b>${t.name}</b></button>`).join('')}</div>
    <h4 style="margin-top:20px">Export & files</h4><div class="optlist"><button class="btn pri full" id="oZip">${ic('dl')}Download all slides (.zip)</button><button class="btn full" id="oOne">${ic('dl')}Download this slide</button><button class="btn full" id="oPlan">${ic('cal')}Schedule reminders</button><button class="btn full" id="oBak">${ic('copy')}Back up this set (.json)</button><button class="btn full" id="oImp">${ic('up')}Open a backup (.json)</button></div>`;
  bindSeg('optTheme', v => setTheme(v));
  $('#optTl').onclick = () => { tlOpen = !tlOpen; LS.set('rs.story.tl', tlOpen ? '1' : '0'); renderTimeline(); fit(); renderLeft(); };
  $$('[data-th]').forEach(b => b.onclick = () => { set.theme = b.dataset.th; save(); renderLeft(); renderInspector(); redraw(true); toast(`${THEMES[set.theme].name} applied to all slides`); });
  $('#oZip').onclick = downloadAll; $('#oOne').onclick = () => $('#bPng').click(); $('#oPlan').onclick = openPlan; $('#oBak').onclick = backupJson; $('#oImp').onclick = () => { $('#fJson').value = ''; $('#fJson').click(); };
}
function setTheme(v) { document.documentElement.dataset.theme = v; LS.set('rs.theme2', v); const b = $('#bTheme'); if (b) b.innerHTML = ic(v === 'dark' ? 'sun' : 'moon'); if (stab === 'options') renderLeft(); }

function drawThumbs() {
  $$('.slide canvas').forEach((c, i) => { const sl = set.slides[i]; if (sl) renderSmall(sl, c); });
  const ix = index(); $$('.recent canvas').forEach((c, i) => { const x = c.getContext('2d'), id = ix[i]?.id; if (id === set.id) { drawSlide(offX, set.slides[0]); x.drawImage(offFull, 0, H * .2, W, W, 0, 0, 60, 60); } else { x.fillStyle = '#222'; x.fillRect(0, 0, 60, 60); } });
}
function menu(anchor, items) {
  $$('.menu').forEach(m => m.remove()); const r = anchor.getBoundingClientRect(), m = document.createElement('div'); m.className = 'menu';
  m.innerHTML = items.map(([l, i, , cls], k) => `<button data-k="${k}" class="${cls || ''}">${ic(i)}${l}</button>`).join(''); document.body.appendChild(m);
  m.style.left = Math.min(innerWidth - 200, r.left) + 'px'; m.style.top = Math.min(innerHeight - m.offsetHeight - 8, r.bottom + 4) + 'px';
  m.querySelectorAll('button').forEach(b => b.onclick = () => { m.remove(); items[+b.dataset.k][2](); });
  setTimeout(() => addEventListener('pointerdown', function off(e) { if (!m.contains(e.target)) { m.remove(); removeEventListener('pointerdown', off); } }), 0);
}
function openCreate() {
  modal(`<div class="mhead"><div><h3>Create Story Set</h3><p class="desc" style="margin:0">Pick a proven sequence. Every [bracket] is a spot for your words.</p></div><button class="btn ib" onclick="document.getElementById('modal').classList.remove('on')" aria-label="Close">${ic('x')}</button></div>
  <div class="setgrid">${Object.entries(SETS).map(([k, s]) => `<button class="setc" data-set="${k}"><b>${esc(s.name)}</b><span>${esc(s.desc)}</span><em>${s.count} slide${s.count > 1 ? 's' : ''}</em></button>`).join('')}</div>`);
  $$('[data-set]').forEach(b => b.onclick = () => { modal(); newSet(b.dataset.set); });
}
$('#fJson').onchange = async e => {
  try { const j = JSON.parse(await e.target.files[0].text()); const s = j.set || j; if (!s.slides) throw 0;
    s.id = 's' + uid(); s.theme = THEMES[s.theme] ? s.theme : 'clean'; s.notes = s.notes || {};
    for (const sl of s.slides) { sl.id = sl.id || uid(); sl.bg = Object.assign({ type: 'color', color: '', media: '', dim: .35, blur: 0, mono: false }, sl.bg || {}); sl.els = (sl.els || []).map(el => el.type === 'text' ? T(el.text, el) : el.type === 'overlay' ? OV(el) : ST(el.type, el));
      if (sl.bg.data) { sl.bg.media = await dataUrlToMedia(sl.bg.data); delete sl.bg.data; } for (const el of sl.els) if (el.data) { el.media = await dataUrlToMedia(el.data); delete el.data; } }
    set = s; cur = 0; selId = null; save(); renderAll(); toast(`Imported “${s.name}” — ${s.slides.length} slides`);
  } catch (err) { toast('That file is not a Story Set backup'); }
};

/* ---------------- timeline (Reels-style) ---------------- */
const TL = $('#tl'), fmtT = t => { t = Math.max(0, t); const m = Math.floor(t / 60), x = t - m * 60; return `${String(m).padStart(2, '0')}:${x.toFixed(1).padStart(4, '0')}`; };
let tlOpen = LS.get('rs.story.tl') !== '0';
function tlPlayIcon() { const b = $('#tlPlay'); if (b) b.innerHTML = ic(playing ? 'pause' : 'play'); }
function placePh() { if (!TL || !set) return; markScript(); const D = slideDur(slide()), p = clamp(ph / D); TL.style.setProperty('--p', p); const tc = $('#tlTc'); if (tc) tc.textContent = `${fmtT(ph)} / ${fmtT(D)}`; }
function setPh(t, noSeek) {
  const sl = slide(), D = slideDur(sl); ph = clamp(t, 0, D); placePh(); const m = MEDIA[sl.bg.media];
  if (!noSeek && m && m.type === 'video' && m.el && !playing) { try { m.el.currentTime = srcTime(sl, Math.min(ph, D - .001)); } catch (e) {} m.el.onseeked = () => { m.el.onseeked = null; redraw(); }; } else redraw();
}
const stripCache = {}, peakCache = {};
async function peaksFor(m) { if (peakCache[m.id]) return peakCache[m.id]; peakCache[m.id] = 'busy'; try { const buf = await new OfflineAudioContext(1, 8000, 8000).decodeAudioData(await m.blob.arrayBuffer()); const d = buf.getChannelData(0), n = Math.ceil(buf.duration * 50), out = new Float32Array(n), step = d.length / n; for (let i = 0; i < n; i++) { let mx = 0; for (let j = Math.floor(i * step), e = Math.floor((i + 1) * step); j < e; j += 4) mx = Math.max(mx, Math.abs(d[j])); out[i] = mx; } peakCache[m.id] = out; } catch (e) { peakCache[m.id] = null; } return peakCache[m.id]; }
const stripJobs = {};
function drawStrip(cv2, sl) {
  const m = MEDIA[sl.bg.media], c = cv2.getContext('2d'), w = cv2.width, h = cv2.height; c.fillStyle = '#121a2e'; c.fillRect(0, 0, w, h); if (!m || !m.ready) return;
  const a = bgv(sl.bg, 'trimIn'), b = m.type === 'video' ? (sl.bg.trimOut || m.el.duration || 1) : 1, n = clamp(Math.ceil(w / Math.max(20, h * .5625)), 1, 10), tw = w / n, key = `${m.id}|${a}|${b}|${w}|${h}`; cv2.dataset.key = key;
  const wave = cx2 => { const pk = peakCache[m.id]; if (!pk || pk === 'busy') return; cx2.fillStyle = 'rgba(255,255,255,.6)'; const i0 = a * 50, i1 = b * 50; for (let x = 0; x < w; x += 2) { const v = pk[Math.floor(i0 + (i1 - i0) * x / w)] || 0, hh = Math.max(1, v * h * .4); cx2.fillRect(x, h - 3 - hh, 1.4, hh); } };
  const paint = src => { const cur2 = TL.querySelector(`canvas.strip[data-key="${CSS.escape(key)}"]`) || (cv2.isConnected ? cv2 : null); if (!cur2) return; const x2 = cur2.getContext('2d'); x2.drawImage(src, 0, 0); if (m.type === 'video') wave(x2); };
  if (stripCache[key]) return paint(stripCache[key]);
  if (stripJobs[key]) return;
  const off = document.createElement('canvas'); off.width = w; off.height = h; const ox = off.getContext('2d'); ox.fillStyle = '#121a2e'; ox.fillRect(0, 0, w, h);
  const cover = (src, sw, sh, x) => { const sc = Math.max(tw / sw, h / sh), dw = sw * sc, dh = sh * sc; ox.save(); ox.beginPath(); ox.rect(x, 0, tw - 1.5, h); ox.clip(); ox.globalAlpha = .9; ox.drawImage(src, x + (tw - dw) / 2, (h - dh) / 2, dw, dh); ox.restore(); };
  if (m.type !== 'video') { for (let i = 0; i < n; i++) cover(m.el, m.el.naturalWidth, m.el.naturalHeight, i * tw); stripCache[key] = off; return paint(off); }
  stripJobs[key] = (async () => { const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = m.url; await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 4000); });
    if (m.blob) peaksFor(m); for (let i = 0; i < n; i++) { v.currentTime = a + (b - a) * (i + .5) / n; await new Promise(r => { const t = setTimeout(r, 1500); v.onseeked = () => { clearTimeout(t); r(); }; }); if (v.videoWidth) { cover(v, v.videoWidth, v.videoHeight, i * tw); paint(off); } }
    v.removeAttribute('src'); v.load(); if (m.blob) await peaksFor(m); stripCache[key] = off; delete stripJobs[key]; paint(off); })();
}
function renderTimeline() {
  if (!TL || !set) return; const sl = slide(), D = slideDur(sl), m = MEDIA[sl.bg.media], vid = m && m.type === 'video', cap = (sl.words || []).length && sl.cap;
  TL.classList.toggle('shut', !tlOpen); document.body.classList.toggle('tl-shut', !tlOpen);
  const step = D <= 8 ? 1 : D <= 20 ? 2 : D <= 40 ? 5 : 10; let ticks = ''; for (let t = 0; t <= D + 1e-6; t += step / 2) { const major = Math.abs(t / step - Math.round(t / step)) < 1e-6; ticks += `<i class="${major ? 'mj' : ''}" style="left:${t / D * 100}%">${major ? `<b>${t < 60 ? t.toFixed(0) + 's' : fmtT(t)}</b>` : ''}</i>`; }
  const bar = (k, id, s0, e0, cls, label, ic2, extra = '') => `<div class="tb ${cls} ${(k === 'el' && id === selId) || (k === 'fx' && id === tlSelFx) ? 'on' : ''}" data-k="${k}" data-id="${id}" style="left:${s0 / D * 100}%;width:${Math.max(.5, (e0 - s0) / D * 100)}%"><span class="hl"></span>${ic2 ? ic(ic2) : ''}<em>${esc(label)}</em>${extra}<span class="hr"></span></div>`;
  let rows = '';
  rows += `<div class="tr base"><div class="th2">${ic(vid ? 'film' : m ? 'image' : 'layers')}<span>${vid ? 'Video' : m ? 'Photo' : 'Background'}</span>${vid ? `<button class="lb ${sl.bg.muted ? 'on' : ''}" id="tlMute" title="${sl.bg.muted ? 'Unmute' : 'Mute'}" aria-label="Mute video">${ic(sl.bg.muted ? 'volx' : 'vol')}</button>` : ''}</div><div class="tt">${bar('base', 'base', 0, D, vid ? 'vid' : 'pho', vid ? `${m.name || 'Video'} · ${D.toFixed(1)}s` : `${D.toFixed(1)}s`, '', `<canvas class="strip"></canvas>`)}</div></div>`;
  [...sl.els].reverse().forEach(e => { const kind = e.type === 'text' ? 'txt' : e.type === 'overlay' ? 'ovl' : 'stk'; rows += `<div class="tr ${e.hidden ? 'off' : ''} ${e.id === selId ? 'sel' : ''}"><div class="th2" data-sel="${e.id}">${ic(e.type === 'text' ? 'type' : e.type === 'overlay' ? 'image' : 'sticker')}<span>${esc(elLabel(e))}</span></div><div class="tt">${bar('el', e.id, elS(e), elE(e, D), kind, elLabel(e))}</div></div>`; });
  (sl.vfx || []).forEach(f => { if (!R || !R.FX[f.type]) return; rows += `<div class="tr"><div class="th2" data-fxsel="${f.id}">${ic('wand')}<span>${esc(R.FX[f.type].name)}</span></div><div class="tt">${bar('fx', f.id, fxS(f), fxE(f, D), 'fx', R.FX[f.type].name)}</div></div>`; });
  if (sl.tin || sl.tout) rows += `<div class="tr"><div class="th2" data-trsel="1">${ic('swap')}<span>Transitions</span></div><div class="tt">${sl.tin && R?.FX[sl.tin.type] ? `<div class="tb trn" data-k="trn" style="left:0;width:${Math.min(50, (sl.tin.dur || .8) / 2 / D * 100)}%"><em>${esc(R.FX[sl.tin.type].name)}</em></div>` : ''}${sl.tout && R?.FX[sl.tout.type] ? `<div class="tb trn" data-k="trn" style="right:0;left:auto;width:${Math.min(50, (sl.tout.dur || .8) / 2 / D * 100)}%"><em>${esc(R.FX[sl.tout.type].name)}</em></div>` : ''}</div></div>`;
  if (cap) rows += `<div class="tr"><div class="th2" data-capsel="1">${ic('cc')}<span>Captions</span></div><div class="tt caps">${outWords(sl).filter(w => w.s < D).map(w => { const s1 = Math.max(0, w.s); return `<i style="left:${s1 / D * 100}%;width:${Math.max(.3, (Math.min(D, w.e) - s1) / D * 100)}%" title="${esc(w.w)}">${esc(w.w)}</i>`; }).join('')}</div></div>`;
  TL.innerHTML = `<div class="tlbar"><button class="btn ib" id="tlPlay" aria-label="Play or pause">${ic(playing ? 'pause' : 'play')}</button><span class="tc" id="tlTc"></span><span class="tlhint">Drag clips to move · drag their edges to trim · click the ruler to scrub</span><button class="btn sm" id="tlAddFx">${ic('wand')}Effect</button><button class="btn sm" id="tlAddTxt">${ic('type')}Text</button><button class="btn sm" id="tlAddSt">${ic('sticker')}Sticker</button><button class="btn ib" id="tlFold" aria-label="${tlOpen ? 'Hide' : 'Show'} timeline" title="${tlOpen ? 'Hide' : 'Show'} timeline">${ic(tlOpen ? 'down' : 'upc')}</button></div>
    <div class="tlbody"><div class="tlrows"><div class="tr ruler"><div class="th2">${set.slides.length > 1 ? `Slide ${cur + 1}` : 'Time'}</div><div class="tt" id="tlRuler">${ticks}</div></div>${rows}<div class="tlph"><i></i></div></div></div>`;
  placePh();
  const sc = TL.querySelector('.tb.vid canvas, .tb.pho canvas'); if (sc) { const r = sc.parentElement.getBoundingClientRect(); sc.width = Math.max(10, Math.round(r.width)); sc.height = Math.max(10, Math.round(r.height)); drawStrip(sc, sl); }
  $('#tlPlay').onclick = () => bPlay.onclick(); $('#tlFold').onclick = () => { tlOpen = !tlOpen; LS.set('rs.story.tl', tlOpen ? '1' : '0'); renderTimeline(); fit(); };
  $('#tlAddFx').onclick = () => setTab('effects', true); $('#tlAddTxt').onclick = () => setTab('text', true); $('#tlAddSt').onclick = () => setTab('stickers', true);
  if ($('#tlMute')) $('#tlMute').onclick = () => { sl.bg.muted = !sl.bg.muted; save(); renderInspector(); };
  TL.querySelectorAll('[data-sel]').forEach(x => x.onclick = () => { selId = x.dataset.sel; tlSelFx = null; renderInspector(); redraw(); });
  TL.querySelectorAll('[data-fxsel]').forEach(x => x.onclick = () => selectFx(x.dataset.fxsel));
  TL.querySelectorAll('[data-capsel]').forEach(x => x.onclick = () => setTab('captions', true)); TL.querySelectorAll('[data-trsel]').forEach(x => x.onclick = () => setTab('transitions', true));
}
function selectFx(id) { tlSelFx = id; selId = null; openState.looks = true; subOpen['fx:' + id] = true; renderInspector(); redraw(); document.querySelector(`details[data-sub="fx:${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
let tlDrag = null;
TL && TL.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !set) return; const sl = slide(), D = slideDur(sl), tt = e.target.closest('.tt'); if (!tt) return;
  const r = tt.getBoundingClientRect(), pxs = r.width / D, b = e.target.closest('.tb');
  if (!b || tt.id === 'tlRuler' || (b.dataset.k === 'base' && !e.target.classList.contains('hl') && !e.target.classList.contains('hr'))) { stopPlay(); tlDrag = { mode: 'scrub', r, D }; setPh((e.clientX - r.left) / pxs); TL.setPointerCapture(e.pointerId); return; }
  if (b.dataset.k === 'trn') { setTab('transitions', true); return; }
  const k = b.dataset.k, id = b.dataset.id, edge = e.target.classList.contains('hl') ? 'l' : e.target.classList.contains('hr') ? 'r' : 'm';
  const obj = k === 'el' ? findEl(id) : k === 'fx' ? (sl.vfx || []).find(f => f.id === id) : null; if (k === 'el' && obj?.locked && edge === 'm') { selId = id; renderInspector(); redraw(); return; }
  stopPlay(); const s0 = obj ? (k === 'el' ? elS(obj) : fxS(obj)) : 0, e0 = obj ? (k === 'el' ? elE(obj, D) : fxE(obj, D)) : D, m = MEDIA[sl.bg.media];
  tlDrag = { mode: edge, k, id, obj, b, x0: e.clientX, pxs, D, s0, e0, tin: bgv(sl.bg, 'trimIn'), tout: sl.bg.trimOut || (m && m.type === 'video' ? m.el.duration : 0), dur0: sl.dur || 6, moved: false, vid: m && m.type === 'video' };
  if (k === 'el') { selId = id; tlSelFx = null; } else if (k === 'fx') { tlSelFx = id; selId = null; }
  TL.querySelectorAll('.tb.on').forEach(x => x.classList.remove('on')); if (k !== 'base') b.classList.add('on'); TL.setPointerCapture(e.pointerId); redraw();
});
TL && TL.addEventListener('pointermove', e => {
  const d = tlDrag; if (!d) return; const sl = slide();
  if (d.mode === 'scrub') { setPh((e.clientX - d.r.left) / (d.r.width / d.D)); return; }
  let dt = (e.clientX - d.x0) / d.pxs; if (Math.abs(e.clientX - d.x0) > 2) d.moved = true; if (!d.moved) return;
  const snaps = [0, d.D, ph, ...sl.els.flatMap(x => x.id === d.id ? [] : [elS(x), elE(x, d.D)]), ...(sl.vfx || []).flatMap(x => x.id === d.id ? [] : [fxS(x), fxE(x, d.D)])], snap = t => { const hit = snaps.find(v => Math.abs(v - t) * d.pxs < 7); return hit ?? Math.round(t * 20) / 20; };
  if (d.k === 'base') {
    if (d.vid) { const sp = bgv(sl.bg, 'speed'), m = MEDIA[sl.bg.media], full = m.el.duration || d.tout;
      if (d.mode === 'l') { sl.bg.trimIn = +clamp(d.tin + dt * sp, 0, d.tout - .3).toFixed(2); d.b.style.left = ((sl.bg.trimIn - d.tin) / sp / d.D * 100) + '%'; d.b.style.width = ((d.tout - sl.bg.trimIn) / sp / d.D * 100) + '%'; try { m.el.currentTime = sl.bg.trimIn; } catch (er) {} }
      else if (d.mode === 'r') { const v = clamp(d.tout + dt * sp, d.tin + .3, full); sl.bg.trimOut = v >= full - .02 ? 0 : +v.toFixed(2); d.b.style.width = ((v - d.tin) / sp / d.D * 100) + '%'; try { m.el.currentTime = v - .04; } catch (er) {} }
      m.el.onseeked = () => { m.el.onseeked = null; redraw(); };
    } else if (d.mode === 'r') { sl.dur = clamp(Math.round((d.dur0 + dt) * 2) / 2, 1, 60); d.b.style.width = (sl.dur / d.D * 100) + '%'; d.b.querySelector('em').textContent = sl.dur.toFixed(1) + 's'; }
    return;
  }
  const o = d.obj; if (!o) return; const len = d.e0 - d.s0;
  if (d.mode === 'm') { let ns = snap(clamp(d.s0 + dt, 0, d.D - len)); const ne = snap(ns + len); if (Math.abs(ne - (ns + len)) > 1e-6 && Math.abs(ne - (d.s0 + dt + len)) * d.pxs < 7) ns = ne - len; ns = clamp(ns, 0, d.D - len); o.start = +ns.toFixed(2); o.end = ns + len >= d.D - .02 ? null : +(ns + len).toFixed(2); }
  else if (d.mode === 'l') { o.start = +clamp(snap(d.s0 + dt), 0, d.e0 - .2).toFixed(2); }
  else { const v = clamp(snap(d.e0 + dt), d.s0 + .2, d.D); o.end = v >= d.D - .02 ? null : +v.toFixed(2); }
  const S0 = d.k === 'el' ? elS(o) : fxS(o), E0 = d.k === 'el' ? elE(o, d.D) : fxE(o, d.D); d.b.style.left = (S0 / d.D * 100) + '%'; d.b.style.width = ((E0 - S0) / d.D * 100) + '%';
  if (d.mode === 'm' || d.mode === 'l') { if (ph < S0 || ph > E0) setPh(S0 + .01); else redraw(); } else redraw();
});
TL && TL.addEventListener('pointerup', () => { const d = tlDrag; tlDrag = null; if (!d) return; if (d.mode === 'scrub') return; const sl = slide();
  if (d.k === 'base' && d.moved) { const D = slideDur(sl); for (const x of sl.els) { if (x.end != null && x.end > D) x.end = null; if ((x.start || 0) > D - .2) x.start = Math.max(0, D - 1); } for (const x of sl.vfx || []) { if (x.end != null && x.end > D) x.end = null; if ((x.start || 0) > D - .2) x.start = Math.max(0, D - 1); } ph = Math.min(ph, D); if (d.vid) setPh(d.mode === 'l' ? 0 : ph); }
  save(); renderInspector(); redraw(true); if (d.k === 'fx' && !d.moved) selectFx(d.id); });
addEventListener('resize', () => { clearTimeout(renderTimeline.h); renderTimeline.h = setTimeout(renderTimeline, 150); });
addEventListener('keydown', e => { if (!set || e.target.matches('input,textarea,select') || e.target === cv) return;
  if (e.key === ' ') { e.preventDefault(); bPlay.onclick(); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && tlSelFx) { e.preventDefault(); const sl = slide(); sl.vfx = (sl.vfx || []).filter(f => f.id !== tlSelFx); tlSelFx = null; save(); renderInspector(); redraw(true); toast('Effect removed'); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && selId) { e.preventDefault(); removeEl(selId); } });

/* ---------------- right: inspector ---------------- */
function sw(id, v) { return `<div class="sw" id="${id}">${SWATCH.map(c => `<button style="background:${c}" data-v="${c}" class="${String(v).toLowerCase() === c.toLowerCase() ? 'on' : ''}" aria-label="${c}"></button>`).join('')}<input type="color" value="${/^#[\da-f]{6}$/i.test(v) ? v : '#ffffff'}" aria-label="Custom colour"></div>`; }
function bindSw(id, cb) { const w = $('#' + id); if (!w) return; w.querySelectorAll('[data-v]').forEach(b => b.onclick = () => cb(b.dataset.v)); w.querySelector('input').oninput = e => cb(e.target.value, true); }
function seg(id, opts, v) { return `<div class="chips" id="${id}">${opts.map(([k, l]) => `<button class="chip ${k === v ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div>`; }
function bindSeg(id, cb) { const el = $('#' + id); if (!el) return; el.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; el.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); cb(b.dataset.v); }; }
const openState = { theme: false, slide: true, video: true, captions: true, looks: false, layers: true, text: false, stickers: false, overlay: false };
const subOpen = {};
function sec(key, title, body) { return `<div class="isec"><details data-s="${key}" ${openState[key] ? 'open' : ''}><summary>${title}</summary><div>${body}</div></details></div>`; }
function elLabel(el) { return el.type === 'text' ? el.text.replace(/\*/g, '').split('\n')[0] || 'Text' : el.type === 'overlay' ? (MEDIA[el.media]?.name || el.label || 'Overlay') : elKind(el); }
/* field schema → html + binding */
const fR = (k, label, min, max, step, fmt) => ({ k, t: 'range', label, min, max, step, fmt }), fS = (k, label, opts) => ({ k, t: 'select', label, opts }), fG = (k, label, opts) => ({ k, t: 'seg', label, opts }), fC = (k, label) => ({ k, t: 'color', label }), fT = (k, label, area) => ({ k, t: area ? 'area' : 'text', label }), fB = (k, label) => ({ k, t: 'toggle', label });
const pct = v => Math.round(v * 100) + '%', x2 = v => (+v).toFixed(2), secs = v => (+v).toFixed(2) + 's';
function fieldHTML(f, v, id) {
  switch (f.t) {
    case 'range': return `<div class="field"><label>${f.label} <span>${f.fmt ? f.fmt(+v) : v}</span></label><input type="range" id="${id}" min="${f.min}" max="${f.max}" step="${f.step}" value="${v}"></div>`;
    case 'select': return `<div class="field"><label>${f.label}</label><select id="${id}">${f.opts.map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
    case 'seg': return `<div class="field"><label>${f.label}</label>${seg(id, f.opts, String(v))}</div>`;
    case 'color': return `<div class="field"><label>${f.label}</label>${sw(id, v || '#ffffff')}</div>`;
    case 'area': return `<div class="field"><label>${f.label}</label><textarea id="${id}">${esc(v)}</textarea></div>`;
    case 'toggle': return `<div class="toggle ${v ? 'on' : ''}" id="${id}">${f.label}<i></i></div>`;
    default: return `<div class="field"><label>${f.label}</label><input type="text" id="${id}" value="${esc(v)}"></div>`;
  }
}
function bindField(f, id, get, setv) {
  const el = $('#' + id); if (!el) return;
  if (f.t === 'range') { el.oninput = () => { el.previousElementSibling.lastElementChild.textContent = f.fmt ? f.fmt(+el.value) : el.value; setv(+el.value, true); }; el.onchange = () => setv(+el.value, false); }
  else if (f.t === 'select') el.onchange = () => setv(el.value, false);
  else if (f.t === 'seg') bindSeg(id, v => setv(v, false));
  else if (f.t === 'color') bindSw(id, (v, live) => setv(v, live));
  else if (f.t === 'toggle') el.onclick = () => setv(!get(), false);
  else { el.oninput = () => setv(el.value, true); el.onchange = () => setv(el.value, false); }
}
function engFields(defs, skip = []) {
  return Object.entries(defs).filter(([k, s]) => !skip.includes(k) && s.type !== 'asset').map(([k, s]) => s.type === 'select' ? fS(k, s.label, s.options.map((o, i) => [o, s.labels ? s.labels[i] : o])) : s.type === 'range' ? fR(k, s.label, s.min, s.max, s.step, s.pct ? pct : v => (+v).toFixed(s.step < .1 ? 2 : s.step < 1 ? 1 : 0)) : s.type === 'color' ? fC(k, s.label) : s.type === 'bool' ? fB(k, s.label) : fT(k, s.label, s.label === 'Text' || /Lines|Items|Quote/.test(s.label) || String(s.def).includes('\n')));
}
const KFONTS = Object.entries(K.FONTS).map(([k, f]) => [k, f.label]);
const ANIM_F = [fS('anim', 'Animate in', K.ANIMS), fS('out', 'Animate out', K.OUTS), fS('idle', 'Loop motion', K.IDLES), fR('inDur', 'In speed', .1, 2, .05, secs)];
const XF_F = [fR('rot', 'Rotation', -180, 180, 1, v => v + '°'), fR('opacity', 'Opacity', 0, 1, .01, pct)];
function textGroups(el) {
  const fill = el.fill || 'solid', bg = el.bg || el.box || 'none';
  return [['Text', [fT('text', 'Text', true)]],
    ['Font', [fS('font', 'Font', [['theme', 'Story style'], ...KFONTS]), fS('weight', 'Weight', [['0', 'Auto'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['700', 'Bold'], ['800', 'Extra bold'], ['900', 'Black']]), fR('size', 'Size', 14, 300, 1), fG('align', 'Align', [['left', 'Left'], ['center', 'Center'], ['right', 'Right']]), fS('case', 'Case', K.CASES)]],
    ['Colour & fill', [fC('color', 'Text colour'), fG('fill', 'Fill', K.FILLS), ...(fill === 'gradient' ? [fC('color2', 'Gradient end'), fR('gradAngle', 'Gradient angle', 0, 360, 5, v => v + '°')] : []), fC('accent', 'Accent for *starred* words')]],
    ['Background', [fS('bg', 'Style', K.BGS), ...(bg !== 'none' ? [fC('bgColor', 'Colour'), fR('bgOpacity', 'Opacity', 0, 1, .01, pct), fR('radius', 'Corner radius', -1, 80, 1, v => v < 0 ? 'Auto' : v)] : [])]],
    ['Outline, shadow & glow', [fR('stroke', 'Outline', 0, 1.5, .01, x2), fC('strokeColor', 'Outline colour'), fR('shadow', 'Shadow', 0, 1, .01, pct), fR('glow', 'Glow', 0, 1, .01, pct), fC('glowColor', 'Glow colour')]],
    ['Spacing', [fR('track', 'Letter spacing', -.08, .5, .005, v => (+v).toFixed(3)), fR('lineH', 'Line height', 0, 2.2, .02, v => v ? (+v).toFixed(2) : 'Auto'), fR('w', 'Box width', .15, 1, .01, pct)]]];
}
function stickerGroups(el) { const d = K.STICKERS[el.type]; if (!d) return []; return [['Content', d.fields.map(([k, l, , kind]) => Array.isArray(kind) ? fS(k, l, kind.map(x => [x, x])) : fT(k, l, /line/i.test(l)))], ['Look', [fC('color', 'Colour'), ...(d.skins ? [fG('skin', 'Style', [['', 'Light'], ['dark', 'Dark'], ['glass', 'Glass']])] : []), fR('w', 'Size', .08, 1.4, .01, pct), fR('shadow', 'Shadow', 0, .8, .01, pct), fB('flip', 'Mirror')]]].filter(g => g[1].length); }
function overlayGroups() { return [['Look', [fR('w', 'Width', .15, 1.2, .01, pct), fR('radius', 'Corner radius', 0, 80, 1), fB('shadow', 'Shadow'), fR('border', 'Border', 0, 20, 1), fC('borderColor', 'Border colour'), fB('flip', 'Mirror')]]]; }
const TDEF = { fill: 'solid', color2: '#FF1D67', gradAngle: 90, bgOpacity: 1, radius: -1, stroke: 0, strokeColor: '#111111', glow: 0, glowColor: '#FF2BD6', track: 0, lineH: 0, case: 'none', align: 'center', font: 'theme', rot: 0, opacity: 1, anim: 'none', out: 'none', idle: 'none', inDur: .5, border: 0, borderColor: '#ffffff' };
function elVal(el, k) {
  const th = theme();
  if (el.type === 'text') { if (k === 'bg') return el.bg || el.box || 'none'; if (k === 'bgColor') return el.bgColor || el.boxColor || th.tagBg; if (k === 'color') return el.color || textSpec(el, th).color; if (k === 'accent') return el.accent || th.accent; if (k === 'shadow') return el.shadow ?? textSpec(el, th).shadow; if (k === 'weight') return String(el.weight || 0); }
  else if (k === 'color') return el.color || K.STICKERS[el.type]?.color || '#ffffff';
  if (k === 'shadow' && el.type !== 'overlay' && el.shadow == null) return .28;
  if (k === 'start') return +elS(el).toFixed(2); if (k === 'end') return +elE(el, slideDur(slide())).toFixed(2);
  return el[k] ?? TDEF[k] ?? '';
}
function setEl(el, k, v) { if (k === 'start' || k === 'end') { const D = slideDur(slide()); if (k === 'start') el.start = Math.min(+v, elE(el, D) - .2); else el.end = +v >= D - .02 ? null : Math.max(+v, elS(el) + .2); renderTimeline(); return; } if (k === 'bg') { el.bg = v; delete el.box; } else if (k === 'bgColor') { el.bgColor = v; delete el.boxColor; } else if (k === 'weight') el.weight = +v; else el[k] = v; }
function alignEl(el, how) { const h = hits.find(x => x.id === el.id); if (!h) return; const mx = W * .06;
  if (how === 'l') el.x += (mx - h.x) / W; if (how === 'c') el.x += (W / 2 - (h.x + h.w / 2)) / W; if (how === 'r') el.x += (W - mx - (h.x + h.w)) / W;
  if (how === 't') el.y += (H * .12 - h.y) / H; if (how === 'm') el.y += (H / 2 - (h.y + h.h / 2)) / H; if (how === 'b') el.y += (H * .84 - (h.y + h.h)) / H; }
function elEditor(el) {
  const D = slideDur(slide()), groups = el.type === 'text' ? textGroups(el) : el.type === 'overlay' ? overlayGroups(el) : stickerGroups(el); groups.push(['Timing', [fR('start', 'Starts at', 0, D, .05, secs), fR('end', 'Ends at', 0, D, .05, secs)]], ['Position & transform', XF_F], ['Animation', ANIM_F]);
  let h = el.type === 'overlay' ? (el.media ? `<button class="btn sm full" id="eOvRe" style="margin-bottom:8px">${ic('up')}Replace image</button>` : `<button class="dash" id="eOvUp">${ic('up')}Upload screenshot</button><div class="field" style="margin-top:12px"><label>Placeholder label</label><input type="text" id="eLbl" value="${esc(el.label)}"></div>`) : '';
  groups.forEach(([title, fs], gi) => { const open = subOpen[title] ?? gi === 0; h += `<details class="sub" data-sub="${title}" ${open ? 'open' : ''}><summary>${title}</summary><div>${fs.map(f => fieldHTML(f, elVal(el, f.k), 'k_' + f.k)).join('')}${title === 'Position & transform' ? `<div class="field"><label>Align on slide</label><div class="chips" id="kAlign">${[['l', 'Left'], ['c', 'Centre'], ['r', 'Right'], ['t', 'Top'], ['m', 'Middle'], ['b', 'Bottom']].map(([k, l]) => `<button class="chip" data-al="${k}">${l}</button>`).join('')}</div></div>` : ''}${title === 'Animation' ? '<p class="desc" style="margin:2px 0 0">Plays when you press Play and in video exports.</p>' : ''}</div></details>`; });
  return { h, groups };
}
function bindElEditor(el, groups) {
  const RE = ['fill', 'bg', 'flip', 'shadow'];
  for (const [, fs] of groups) for (const f of fs) bindField(f, 'k_' + f.k, () => !!el[f.k], (v, live) => { setEl(el, f.k, v); save(); redraw(!live); if (!live && (f.t === 'toggle' || (RE.includes(f.k) && f.t !== 'range') || f.k === 'text')) renderInspector(); });
  $$('#kAlign [data-al]').forEach(b => b.onclick = () => { alignEl(el, b.dataset.al); save(); redraw(true); });
  if ($('#eLbl')) $('#eLbl').oninput = e => { el.label = e.target.value; save(); redraw(); };
  for (const b of ['#eOvUp', '#eOvRe']) if ($(b)) $(b).onclick = () => { ovTarget = el; $('#fOv').value = ''; $('#fOv').click(); };
}
/* thumbnails for galleries (cached) */
const thumbCache = {}; let thumbQ = [], thumbBusy = false;
K.loadFonts('').then(() => { for (const k in thumbCache) delete thumbCache[k]; if (set) { renderInspector(); redraw(true); } });
function fillThumbs() { thumbQ = $$('#left .kt canvas, #right .kt canvas'); if (thumbBusy) return; thumbBusy = true; const step = () => { const c = thumbQ.shift(); if (!c) { thumbBusy = false; return; } const key = c.dataset.key; if (!thumbCache[key]) { const t = document.createElement('canvas'); t.width = 240; t.height = 170; try { K.thumb(t, key.startsWith('t:') ? { kind: 'text', s: K.PRESETS.find(p => p.id === key.slice(2)).s } : { kind: 'st', key: key.slice(2) }, '#16161b'); } catch (e) {} thumbCache[key] = t; } c.getContext('2d').drawImage(thumbCache[key], 0, 0); (thumbCache[key] && thumbQ.length && thumbCache[thumbQ[0].dataset.key]) ? step() : rsIdle(step); }; step(); }
/* captions */
let asrMod = null, asrBusy = false;
async function autoCaption(sl) {
  const m = MEDIA[sl.bg.media]; if (!m || m.type !== 'video' || !m.blob) return toast('Add a video with sound first'); if (asrBusy) return; asrBusy = true;
  const st = t => { const e = $('#capSt'); if (e) e.textContent = t; else toast(t, 1500); };
  try { asrMod = asrMod || await import('./asr.js'); st('Reading the audio…');
    const buf = await new OfflineAudioContext(1, 16000, 16000).decodeAudioData(await m.blob.arrayBuffer()); let data = buf.getChannelData(0);
    if (buf.numberOfChannels > 1) { const r2 = buf.getChannelData(1), mix = new Float32Array(data.length); for (let i = 0; i < data.length; i++) mix[i] = (data[i] + r2[i]) / 2; data = mix; }
    const words = await asrMod.transcribe(data, p => st(p.stage === 'model' ? `Loading speech model… ${Math.round(p.p * 100)}%` : `Listening… ${Math.round(p.p * 100)}%`));
    sl.words = words; if (!sl.cap) sl.cap = { type: 'pop-captions', params: { style: 'bold' } }; save(); renderInspector(); redraw(true); toast(words.length ? `${words.length} words — captions added` : 'No speech found', 3000);
  } catch (e) { console.error(e); toast('Captions failed: ' + (e.message || e), 4000); st('Something went wrong — try again, or type the words below.'); } finally { asrBusy = false; }
}
function spreadWords(sl, text) { const ws = String(text).split(/\s+/).filter(Boolean), m = MEDIA[sl.bg.media], a = bgv(sl.bg, 'trimIn'), b = sl.bg.trimOut || m?.el?.duration || a + ws.length * .4, step = (b - a) / Math.max(1, ws.length); return ws.map((w, i) => ({ w, s: +(a + i * step).toFixed(3), e: +(a + (i + .92) * step).toFixed(3) })); }
const NOFX = new Set(['pop-captions', 'caption-studio', 'subtle-captions', 'kit-text']);
const EFFECTS = () => Object.values(R ? R.FX : {}).filter(d => !d.mask && !NOFX.has(d.id) && d.cat !== 'Transition' && d.cat !== 'Sticker' && !Object.values(d.params || {}).some(p => p.type === 'asset'));
const FXCAT = { Look: 'Looks', Camera: 'Camera moves', Text: 'Titles', Overlay: 'Overlays & UI', Frame: 'Frames & sets' };
function capOptions(sl) {
  const g = (type, label) => { const d = R && R.FX[type]; if (!d) return ''; const st = d.params.style; return `<optgroup label="${label}">${st.options.map((o, i) => `<option value="${type}|${esc(o)}" ${sl.cap && sl.cap.type === type && String(sl.cap.params?.style ?? st.def) === String(o) ? 'selected' : ''}>${esc(st.labels ? st.labels[i] : (type === 'caption-studio' && R.CAPTION_STUDIO?.[o]?.name) || String(o).replace(/(^|-)(\w)/g, (m, a, b) => (a ? ' ' : '') + b.toUpperCase()))}</option>`).join('')}</optgroup>`; };
  return g('pop-captions', 'Classic') + g('caption-studio', 'Caption Studio') + g('subtle-captions', 'Subtle');
}
function renderInspector() {
  const sl = slide(), el = selId && findEl(selId), th = theme(), m = MEDIA[sl.bg.media], vid = m?.type === 'video', phs = set.slides.reduce((a, s) => a + s.els.filter(e => e.type === 'text' && /\[[^\]]+\]/.test(e.text)).length, 0);
  const R0 = $('#right'), scroll = R0.scrollTop; let h = '', ed = null;
  if (el) { ed = elEditor(el); h += `<div class="isec selsec"><h4>${ic(el.type === 'text' ? 'type' : el.type === 'overlay' ? 'image' : 'sticker')}${esc(elKind(el))}<button class="btn sm ghost" id="eDone">Done</button></h4>${ed.h}<div class="grid2" style="margin-top:10px"><button class="btn sm" id="eFwd">Bring forward</button><button class="btn sm" id="eBack">Send back</button><button class="btn sm" id="eDup">${ic('copy')}Duplicate</button><button class="btn sm danger" id="eDel">${ic('trash')}Delete</button></div></div>`; }
  h += sec('layers', `Layers <em class="cnt">${sl.els.length}</em>`, `<div class="layers" id="lyrs">${[...sl.els].reverse().map(e => `<div class="lyr ${e.id === selId ? 'on' : ''} ${e.hidden ? 'off' : ''}" draggable="true" data-ly="${e.id}"><span class="grip" aria-hidden="true"></span>${ic(e.type === 'text' ? 'type' : e.type === 'overlay' ? 'image' : 'sticker')}<span class="nm">${esc(elLabel(e))}</span><button class="lb" data-eye="${e.id}" title="${e.hidden ? 'Show' : 'Hide'}" aria-label="${e.hidden ? 'Show' : 'Hide'} layer">${ic(e.hidden ? 'eyeoff' : 'eye')}</button><button class="lb ${e.locked ? 'on' : ''}" data-lock="${e.id}" title="${e.locked ? 'Unlock' : 'Lock'}" aria-label="${e.locked ? 'Unlock' : 'Lock'} layer">${ic(e.locked ? 'lock' : 'unlock')}</button></div>`).join('') || '<p class="desc" style="margin:0">Nothing on this slide yet — add text or a sticker below.</p>'}</div>${sl.els.length > 1 ? '<p class="desc" style="margin:8px 0 0">Top of the list sits in front. Drag rows to reorder.</p>' : ''}`);
  h += sec('slide', `Slide ${cur + 1} · background`, `<div class="field"><label>Slide name</label><input type="text" id="sName" value="${esc(sl.title)}"></div>
    ${m ? `<div class="el on" style="margin-bottom:10px"><span>${esc(m.name || (vid ? 'Video' : 'Photo'))}</span><em>${m.type}</em><button class="kebab" id="bgRm" aria-label="Remove background media">${ic('x')}</button></div>` : ''}
    <button class="dash" id="bgUp">${ic('up')}${m ? 'Replace' : 'Add'} photo or video</button>
    <div class="field" style="margin-top:14px"><label>Background colour</label>${sw('bgC', sl.bg.color || th.bg)}</div>
    ${!vid ? `<div class="field"><label>Duration when posted as video <span>${sl.dur}s</span></label><input type="range" id="sDur" min="1" max="60" step=".5" value="${sl.dur}"></div><div class="toggle ${sl.asVideo ? 'on' : ''}" id="sAsV">Export as animated video (MP4)<i></i></div>` : `<p class="desc">Video slides export as MP4 (up to 60s) with sound, captions and animations.</p>`}`);
  const bgF = m ? [['Framing', [fG('fit', 'Fit', [['fill', 'Fill'], ['fit', 'Fit'], ['blur', 'Fit + blur']]), fR('zoom', 'Zoom', 1, 3, .01, v => (+v).toFixed(2) + '×'), fR('px', 'Move left / right', -.5, .5, .005, x2), fR('py', 'Move up / down', -.5, .5, .005, x2), fB('flip', 'Mirror')]],
    ['Colour', [fR('bri', 'Brightness', .3, 1.7, .01, pct), fR('con', 'Contrast', .5, 1.6, .01, pct), fR('sat', 'Saturation', 0, 2, .01, pct), fR('warm', 'Warmth', -1, 1, .01, v => (v > 0 ? '+' : '') + Math.round(v * 100)), fR('dim', 'Darken', 0, .85, .01, pct), fR('blur', 'Blur', 0, 40, 1, v => v + 'px'), fB('mono', 'Black & white')]],
    ...(vid ? [['Trim, speed & sound', [fR('trimIn', 'Start at', 0, Math.max(.1, m.el.duration || 1), .05, secs), fR('trimOut', 'End at', 0, Math.max(.1, m.el.duration || 1), .05, v => v ? secs(v) : 'End'), fS('speed', 'Speed', [['.25', '0.25×'], ['.5', '0.5×'], ['.75', '0.75×'], ['1', '1×'], ['1.25', '1.25×'], ['1.5', '1.5×'], ['2', '2×'], ['3', '3×']]), fR('volume', 'Volume', 0, 1, .01, pct), fB('muted', 'Mute')]]] : [])] : [];
  const bgVal = k => k === 'speed' ? String(bgv(sl.bg, k)) : k === 'dim' ? (sl.bg.dim ?? .35) : k === 'blur' ? (sl.bg.blur || 0) : k === 'mono' ? !!sl.bg.mono : bgv(sl.bg, k);
  if (m) h += sec('video', `${vid ? 'Video' : 'Photo'} · framing, colour${vid ? ', trim & sound' : ''}`, bgF.map(([t, fs], i) => `<details class="sub" data-sub="bg:${t}" ${(subOpen['bg:' + t] ?? i === 0) ? 'open' : ''}><summary>${t}</summary><div>${fs.map(f => fieldHTML(f, bgVal(f.k), 'b_' + f.k)).join('')}${t.startsWith('Trim') ? `<div class="field"><label>Length on the story <span>${slideDur(sl).toFixed(1)}s</span></label></div>` : ''}</div></details>`).join('') );
  if (vid) {
    const cap = sl.cap, has = (sl.words || []).length;
    const capF = cap && R && R.FX[cap.type] ? engFields(R.FX[cap.type].params, ['style']) : [];
    h += sec('captions', `Captions ${has ? `<em class="cnt">${has} words</em>` : ''}`, !has ? `<button class="btn full" id="capAuto">${ic('cc')}Auto-caption this video</button><p class="desc" id="capSt" style="margin:8px 0 12px">Runs on this device. The speech model downloads once (about 50 MB).</p><div class="field"><label>Or type what you say</label><textarea id="capType" placeholder="Type the words…"></textarea></div><button class="btn sm" id="capTypeGo">Use typed words</button>`
      : `<div class="toggle ${cap ? 'on' : ''}" id="capOn">Show captions<i></i></div>${cap ? `<div class="toggle ${sl.capTop !== false ? 'on' : ''}" id="capTop" style="margin-top:6px">On top of text & stickers<i></i></div>` : ''}${cap ? `<div class="field" style="margin-top:10px"><label>Style <span>66 styles</span></label><select id="capSel">${capOptions(sl)}</select></div>${capF.map(f => fieldHTML(f, cap.params?.[f.k] ?? R.FX[cap.type].params[f.k].def ?? '', 'c_' + f.k)).join('')}` : ''}
      <div class="field" style="margin-top:6px"><label>Words <span>edit typos — timing is kept</span></label><textarea id="capWords">${esc(sl.words.map(w => w.w).join(' '))}</textarea></div><div class="grid2"><button class="btn sm" id="capAuto">${ic('cc')}Re-transcribe</button><button class="btn sm danger" id="capRm">${ic('trash')}Remove</button></div><p class="desc" id="capSt" style="margin:8px 0 0"></p>`);
  }
  if (R) { const all = EFFECTS(), D0 = slideDur(sl); h += sec('looks', `Effects ${(sl.vfx || []).length ? `<em class="cnt">${sl.vfx.length}</em>` : ''}`, `${(sl.vfx || []).map((f, i) => `<details class="sub ${tlSelFx === f.id ? 'hl' : ''}" data-sub="fx:${f.id}" ${(subOpen['fx:' + f.id] ?? true) ? 'open' : ''}><summary>${esc(R.FX[f.type]?.name || f.type)} <em class="cnt">${fxS(f).toFixed(1)}–${fxE(f, D0).toFixed(1)}s</em><button class="lb" data-vrm="${i}" aria-label="Remove effect">${ic('x')}</button></summary><div>${engFields(R.FX[f.type]?.params || {}).map(fl => fieldHTML(fl, f.params[fl.k] ?? R.FX[f.type].params[fl.k].def ?? '', `v${i}_` + fl.k)).join('')}</div></details>`).join('')}
    <button class="btn full" id="vBrowse" style="margin-top:10px">${ic('wand')}Browse ${all.length} effects</button>`); }
  h += sec('overlay', 'Overlay graphic', `<button class="dash" id="ovUp">${ic('up')}Upload screenshot or graphic</button><p class="desc" style="margin:10px 0 0">Select a graphic to move or resize it on the slide. Drag a corner to scale.</p><button class="add" id="ovSlot" style="margin-top:10px">${ic('plus')}Empty placeholder</button>`);
  h += `<div class="isec">${phs ? `<div class="ph-warn">${ic('wand')}<span><b>${phs}</b> text block${phs > 1 ? 's' : ''} still have [brackets] to fill in before posting.</span></div>` : '<p class="desc" style="margin:0">No [brackets] left — ready to post.</p>'}</div>`;
  R0.innerHTML = h; R0.scrollTop = scroll; renderTimeline();
  $$('#right details[data-s]').forEach(d => d.ontoggle = () => { openState[d.dataset.s] = d.open; if (d.open) fillThumbs(); });
  $$('#right details[data-sub]').forEach(d => d.ontoggle = () => subOpen[d.dataset.sub] = d.open);
  fillThumbs();
  const add = e2 => { sl.els.push(e2); selId = e2.id; save(); renderInspector(); redraw(true); };
  if (el) { bindElEditor(el, ed.groups); $('#eDone').onclick = () => { selId = null; renderInspector(); redraw(); }; $('#eDel').onclick = () => removeEl(el.id); $('#eDup').onclick = () => { const c = JSON.parse(JSON.stringify(el)); c.id = uid(); c.y += .04; c.locked = false; add(c); };
    $('#eFwd').onclick = () => { const i = sl.els.indexOf(el); if (i < sl.els.length - 1) { sl.els.splice(i, 1); sl.els.splice(i + 1, 0, el); save(); renderInspector(); redraw(true); } };
    $('#eBack').onclick = () => { const i = sl.els.indexOf(el); if (i > 0) { sl.els.splice(i, 1); sl.els.splice(i - 1, 0, el); save(); renderInspector(); redraw(true); } }; }
  // layers
  $$('[data-ly]').forEach(row => { row.onclick = e => { if (e.target.closest('.lb')) return; selId = row.dataset.ly; renderInspector(); redraw(); };
    row.ondragstart = e => { e.dataTransfer.setData('text/plain', row.dataset.ly); row.classList.add('drag'); }; row.ondragend = () => row.classList.remove('drag');
    row.ondragover = e => { e.preventDefault(); row.classList.add('over'); }; row.ondragleave = () => row.classList.remove('over');
    row.ondrop = e => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'), from = sl.els.findIndex(x => x.id === id), to = sl.els.findIndex(x => x.id === row.dataset.ly); if (from < 0 || to < 0 || from === to) return; const [it] = sl.els.splice(from, 1); sl.els.splice(to, 0, it); save(); renderInspector(); redraw(true); }; });
  $$('[data-eye]').forEach(b => b.onclick = () => { const e2 = findEl(b.dataset.eye); e2.hidden = !e2.hidden; if (e2.hidden && selId === e2.id) selId = null; save(); renderInspector(); redraw(true); });
  $$('[data-lock]').forEach(b => b.onclick = () => { const e2 = findEl(b.dataset.lock); e2.locked = !e2.locked; save(); renderInspector(); redraw(); });
  // galleries
  // slide + background
  $('#sName').oninput = e => { sl.title = e.target.value; save(); }; $('#sName').onchange = () => renderLeft();
  $('#bgUp').onclick = () => { $('#fBg').value = ''; $('#fBg').click(); };
  if ($('#bgRm')) $('#bgRm').onclick = () => { stopPlay(); sl.bg.media = ''; save(); renderAll(); };
  bindSw('bgC', (v, live) => { sl.bg.color = v; save(); redraw(!live); });
  if ($('#sDur')) $('#sDur').oninput = e => { sl.dur = +e.target.value; e.target.previousElementSibling.lastElementChild.textContent = sl.dur + 's'; ph = Math.min(ph, sl.dur); save(); renderTimeline(); };
  if ($('#sAsV')) $('#sAsV').onclick = () => { sl.asVideo = !sl.asVideo; save(); renderInspector(); toast(sl.asVideo ? 'This slide exports as an animated MP4' : 'This slide exports as a PNG'); };
  for (const [, fs] of bgF) for (const f of fs) bindField(f, 'b_' + f.k, () => !!sl.bg[f.k], (v, live) => {
    if (f.k === 'speed') v = +v; sl.bg[f.k] = v;
    if (vid && (f.k === 'trimIn' || f.k === 'trimOut')) { const D0 = m.el.duration || 0; if (f.k === 'trimOut' && v && v <= bgv(sl.bg, 'trimIn') + .2) sl.bg.trimOut = Math.min(D0, bgv(sl.bg, 'trimIn') + .2); if (f.k === 'trimIn' && sl.bg.trimOut && v >= sl.bg.trimOut - .2) sl.bg.trimIn = Math.max(0, sl.bg.trimOut - .2); try { m.el.currentTime = f.k === 'trimIn' ? sl.bg.trimIn : Math.max(0, (sl.bg.trimOut || D0) - .05); } catch (e) {} m.el.onseeked = () => { m.el.onseeked = null; redraw(); }; }
    if (f.k.startsWith('trim') || f.k === 'speed') ph = Math.min(ph, slideDur(sl)); save(); redraw(!live); if (live) renderTimeline(); if (!live && (f.t === 'toggle' || f.t === 'seg' || f.t === 'select' || f.k.startsWith('trim'))) renderInspector(); });
  // captions
  if ($('#capAuto')) $('#capAuto').onclick = () => autoCaption(sl);
  if ($('#capTypeGo')) $('#capTypeGo').onclick = () => { const t = $('#capType').value.trim(); if (!t) return toast('Type the words first'); sl.words = spreadWords(sl, t); sl.cap = sl.cap || { type: 'pop-captions', params: { style: 'bold' } }; save(); renderInspector(); redraw(true); toast('Captions added — timing is spread evenly'); };
  if ($('#capOn')) $('#capOn').onclick = () => { sl.cap = sl.cap ? null : (sl.capPrev || { type: 'pop-captions', params: { style: 'bold' } }); if (!sl.cap) sl.capPrev = undefined; save(); renderInspector(); redraw(true); };
  if ($('#capTop')) $('#capTop').onclick = () => { sl.capTop = sl.capTop === false ? true : false; save(); renderInspector(); redraw(true); };
  if ($('#capSel')) $('#capSel').onchange = e => { const [type, style] = e.target.value.split('|'); sl.cap = { type, params: Object.assign(sl.cap && sl.cap.type === type ? sl.cap.params : {}, { style }) }; sl.capPrev = sl.cap; save(); renderInspector(); redraw(true); };
  if (sl.cap && R && R.FX[sl.cap.type]) for (const f of engFields(R.FX[sl.cap.type].params, ['style'])) bindField(f, 'c_' + f.k, () => !!(sl.cap.params?.[f.k] ?? R.FX[sl.cap.type].params[f.k].def), (v, live) => { sl.cap.params = sl.cap.params || {}; sl.cap.params[f.k] = v; sl.capPrev = sl.cap; save(); redraw(!live); if (!live && f.t === 'toggle') renderInspector(); });
  if ($('#capWords')) $('#capWords').onchange = e => { const ws = e.target.value.split(/\s+/).filter(Boolean); if (ws.length === sl.words.length) sl.words = sl.words.map((w, i) => ({ ...w, w: ws[i] })); else { const a = sl.words[0]?.s ?? 0, b = sl.words[sl.words.length - 1]?.e ?? a + ws.length * .4, st = (b - a) / Math.max(1, ws.length); sl.words = ws.map((w, i) => ({ w, s: +(a + i * st).toFixed(3), e: +(a + (i + .92) * st).toFixed(3) })); toast('Word count changed — timing re-spread evenly'); } save(); redraw(true); renderInspector(); };
  if ($('#capRm')) $('#capRm').onclick = () => { sl.words = []; sl.cap = null; save(); renderInspector(); redraw(true); };
  // looks
  (sl.vfx || []).forEach((fx, i) => { for (const f of engFields(R.FX[fx.type]?.params || {})) bindField(f, `v${i}_` + f.k, () => !!(fx.params[f.k] ?? R.FX[fx.type].params[f.k].def), (v, live) => { fx.params[f.k] = v; save(); redraw(!live); if (!live && f.t === 'toggle') renderInspector(); }); });
  $$('[data-vrm]').forEach(b => b.onclick = e => { e.preventDefault(); if (sl.vfx[+b.dataset.vrm]?.id === tlSelFx) tlSelFx = null; sl.vfx.splice(+b.dataset.vrm, 1); save(); renderInspector(); redraw(true); });
  if ($('#vBrowse')) $('#vBrowse').onclick = () => setTab('effects', true);
  if ($('#vAdd')) $('#vAdd').onclick = () => { sl.vfx = sl.vfx || []; const id = 'v' + uid(), type = $('#vAddSel').value, dd = R.FX[type].dur, D0 = slideDur(sl), st = dd ? Math.max(0, Math.min(ph, D0 - Math.min(dd, D0))) : 0; sl.vfx.push({ id, type, params: {}, start: +st.toFixed(2), end: dd ? +Math.min(D0, st + dd).toFixed(2) : null }); tlSelFx = id; if (dd && Math.abs(ph - st) > .01) setPh(st); subOpen['fx:' + id] = true; openState.looks = true; save(); renderInspector(); redraw(true); };
  $('#ovUp').onclick = () => { $('#fOv').value = ''; $('#fOv').click(); };
  $('#ovSlot').onclick = () => add(OV({ y: .5 }));
}
function removeEl(id) { const sl = slide(); sl.els = sl.els.filter(e => e.id !== id); if (selId === id) selId = null; save(); renderInspector(); redraw(true); }
function renderInspectorKeepFocus() { const a = document.activeElement?.id; renderInspector(); if (a && $('#' + a)) $('#' + a).focus(); }
let ovTarget = null;
$('#fBg').onchange = async e => { const f = e.target.files[0]; if (!f) return; stopPlay(); const m = await addMedia(f); const sl = slide(); sl.bg.media = m.id; sl.bg.type = m.type; frameKey = ''; save(); renderAll(); toast(m.type === 'video' ? 'Video added — it exports as MP4 with sound' : 'Photo added'); };
$('#fOv').onchange = async e => { const f = e.target.files[0]; if (!f) return; const m = await addMedia(f); const sl = slide(); if (ovTarget && sl.els.includes(ovTarget)) { ovTarget.media = m.id; selId = ovTarget.id; } else { const o = OV({ media: m.id, y: .5 }); sl.els.push(o); selId = o.id; } ovTarget = null; save(); renderInspector(); redraw(true); };

/* ---------------- export ---------------- */
async function saveBlob(blob, fname) {
  let dl = null; try { dl = window.claude && await claude.use('downloads'); } catch (e) {}
  if (dl) { try { await dl.save({ filename: fname, data: blob }); toast('Saved ' + fname); } catch (e) { if (e.code !== 'declined') toast('Could not save: ' + (e.message || e.code), 4000); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove();
}
const slug = s => String(s || 'story').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 40) || 'story';
async function slidePng(sl) { const c = document.createElement('canvas'); c.width = W; c.height = H; drawSlide(c.getContext('2d'), sl, { bgT: staticBgT(sl), noAsync: true }); return new Promise(r => c.toBlob(r, 'image/png')); }
async function slideMp4(sl, onP) {
  const m = MEDIA[sl.bg.media], vid = m && m.type === 'video' && m.el; if (!('VideoEncoder' in window)) throw new Error('This browser cannot encode video — use Chrome or Edge');
  const D = Math.min(60, slideDur(sl)), fps = 30, N = Math.max(1, Math.round(D * fps)), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  let audio = null; if (vid && !sl.bg.muted && m.blob) { try { audio = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await m.blob.arrayBuffer()); } catch (e) { audio = null; } }
  const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: fps }, ...(audio ? { audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 } } : {}), fastStart: 'in-memory' });
  const ve = new VideoEncoder({ output: (ch, md) => muxer.addVideoChunk(ch, md), error: e => console.error(e) });
  let cfg = { codec: 'avc1.640028', width: W, height: H, bitrate: 10e6, framerate: fps, avc: { format: 'avc' } }; if (!(await VideoEncoder.isConfigSupported(cfg)).supported) cfg.codec = 'avc1.42003e'; ve.configure(cfg);
  const v = vid ? m.el : null, wasMuted = v && v.muted; if (v) { v.pause(); v.muted = true; }
  for (let i = 0; i < N; i++) {
    const t = i / fps; if (v) { v.currentTime = srcTime(sl, t); await new Promise(r => { const tm = setTimeout(r, 1500); v.onseeked = () => { clearTimeout(tm); r(); }; }); }
    drawSlide(x, sl, { t, d: D, bgT: t, T: t, noAsync: true }); const pend = [eng, capEng].filter(e => e && e.pendingAsync); if (pend.length && R.subtlePrepare) { for (const e of pend) await R.subtlePrepare(e, t); drawSlide(x, sl, { t, d: D, bgT: t, T: t, noAsync: true }); }
    const fr = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); ve.encode(fr, { keyFrame: i % 60 === 0 }); fr.close(); while (ve.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 4)); onP && onP(i / N);
  }
  await ve.flush(); if (v) { v.muted = wasMuted; v.onseeked = null; }
  if (audio) { let ok = false; try { ok = (await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 })).supported; } catch (e) {}
    if (ok) { const rs = new OfflineAudioContext(2, Math.ceil(D * 48000), 48000), src = rs.createBufferSource(), g = rs.createGain(); src.buffer = audio; src.playbackRate.value = bgv(sl.bg, 'speed'); g.gain.value = bgv(sl.bg, 'volume'); src.connect(g); g.connect(rs.destination); const a = bgv(sl.bg, 'trimIn'); src.start(0, a, Math.max(.05, (sl.bg.trimOut || audio.duration) - a)); const buf = await rs.startRendering();
      const ae = new AudioEncoder({ output: (ch, md) => muxer.addAudioChunk(ch, md), error: e => console.error(e) }); ae.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 });
      const L = buf.getChannelData(0), Rr = buf.getChannelData(1); for (let o = 0; o < buf.length; o += 4096) { const n = Math.min(4096, buf.length - o), d = new Float32Array(n * 2); d.set(L.subarray(o, o + n), 0); d.set(Rr.subarray(o, o + n), n); const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(o / 48000 * 1e6), data: d }); ae.encode(ad); ad.close(); } await ae.flush(); } }
  muxer.finalize(); return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}
function crc32(d) { let c, t = crc32.t; if (!t) { t = crc32.t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } } let crc = -1; for (let i = 0; i < d.length; i++) crc = (crc >>> 8) ^ t[(crc ^ d[i]) & 255]; return (crc ^ -1) >>> 0; }
function zip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const [name, data0] of files) { const data = typeof data0 === 'string' ? enc.encode(data0) : data0, nm = enc.encode(name), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true); parts.push(new Uint8Array(h.buffer), nm, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true); central.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + data.length; }
  const cs = central.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
function progress(title) { modal(`<h3>${title}</h3><p class="desc" id="pp">Preparing…</p><div class="prog"><i id="pb"></i></div>`); return (txt, f) => { $('#pp').textContent = txt; $('#pb').style.width = Math.round(f * 100) + '%'; }; }
const isVid = sl => isVideoSlide(sl) || !!sl.asVideo;
$('#bPng').onclick = async () => { const sl = slide(); try { if (isVid(sl)) { const p = progress('Rendering video slide'); const b = await slideMp4(sl, f => p('Frame ' + Math.round(f * 100) + '%', f)); modal(); saveBlob(b, `${String(cur + 1).padStart(2, '0')}-${slug(sl.title)}.mp4`); } else saveBlob(await slidePng(sl), `${String(cur + 1).padStart(2, '0')}-${slug(sl.title)}.png`); } catch (e) { modal(); toast(e.message || 'Export failed', 4000); } };
async function downloadAll() {
  const p = progress('Exporting story set'), files = [];
  try { for (let i = 0; i < set.slides.length; i++) { const sl = set.slides[i], base = `${String(i + 1).padStart(2, '0')}-${slug(sl.title)}`; p(`Slide ${i + 1} of ${set.slides.length}`, i / set.slides.length);
      if (isVid(sl)) { const b = await slideMp4(sl, f => p(`Slide ${i + 1} (video) ${Math.round(f * 100)}%`, (i + f) / set.slides.length)); files.push([base + '.mp4', new Uint8Array(await b.arrayBuffer())]); }
      else files.push([base + '.png', new Uint8Array(await (await slidePng(sl)).arrayBuffer())]); }
    files.push(['story-set.json', JSON.stringify(cleanSet(), null, 1)]); modal(); saveBlob(zip(files), slug(set.name) + '-stories.zip');
  } catch (e) { modal(); toast(e.message || 'Export failed', 4000); }
}
function cleanSet() { const s = JSON.parse(JSON.stringify(set)); return { app: 'reelsmith-stories', v: 1, ...s }; }
async function backupJson() {
  const s = cleanSet(); toast('Packing images…', 1500);
  const toData = async id => { const m = MEDIA[id]; if (!m || m.type === 'video' || !m.blob) return null; return new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(m.blob); }); };
  for (const sl of s.slides) { if (sl.bg.media) { const d = await toData(sl.bg.media); if (d) sl.bg.data = d; } for (const el of sl.els) if (el.media) { const d = await toData(el.media); if (d) el.data = d; } }
  saveBlob(new Blob([JSON.stringify(s)], { type: 'application/json' }), slug(set.name) + '.story-set.json');
}
$('#bDl').onclick = e => menu(e.currentTarget, [['All slides (.zip)', 'dl', downloadAll], ['This slide', 'dl', () => $('#bPng').click()], ['Backup set (.json)', 'copy', backupJson], ['Schedule reminders', 'cal', openPlan]]);
async function copyForClaude() { const s = cleanSet(); s.slides.forEach(sl => { if (sl.bg.media) sl.bg.media = MEDIA[sl.bg.media]?.name || 'photo'; sl.els.forEach(el => { if (el.media) el.media = MEDIA[el.media]?.name || 'image'; }); }); const txt = 'Edit my Reelsmith story set:\n```json\n' + JSON.stringify(s) + '\n```'; try { await navigator.clipboard.writeText(txt); toast('Copied — paste it to Claude with what to change'); } catch (e) { modal(`<h3>Copy this to Claude</h3><textarea style="min-height:240px;margin-top:10px" onclick="this.select()">${esc(txt)}</textarea><div class="mfoot"><button class="btn" onclick="document.getElementById('modal').classList.remove('on')">Done</button></div>`); } }
if ($('#bTheme')) { $('#bTheme').innerHTML = ic((document.documentElement.dataset.theme || 'light') === 'dark' ? 'sun' : 'moon'); $('#bTheme').onclick = () => setTheme((document.documentElement.dataset.theme || 'light') === 'dark' ? 'light' : 'dark'); }
function openPlan() {
  const d = new Date(Date.now() + 36e5), pad = n => String(n).padStart(2, '0');
  modal(`<div class="mhead"><div><h3>Schedule Stories</h3><p class="desc" style="margin:0">Instagram doesn’t let other apps post Stories from a browser page, so this sets calendar reminders — one per slide — and gives you the files to post.</p></div><button class="btn ib" onclick="document.getElementById('modal').classList.remove('on')" aria-label="Close">${ic('x')}</button></div>
  <div class="field"><label>Stories to send</label><select id="pWhich"><option value="all">Entire set (${set.slides.length} slides)</option>${set.slides.map((s, i) => `<option value="${i}">Slide ${i + 1} · ${esc(s.title)}</option>`).join('')}</select></div>
  <div class="grid2"><div class="field"><label>Date</label><input type="date" id="pDate" value="${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}"></div><div class="field"><label>Time</label><input type="time" id="pTime" value="${pad(d.getHours())}:00"></div></div>
  <div class="field"><label>Gap between slides <span id="pGapV">1 min</span></label><input type="range" id="pGap" min="0" max="120" step="1" value="1"></div>
  <p class="desc">Timezone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}. Each reminder pops up on your phone or computer calendar with the slide name.</p>
  <div class="mfoot"><button class="btn" id="pFiles">${ic('dl')}Slides (.zip)</button><button class="btn pri" id="pGo">${ic('cal')}Download reminders (.ics)</button></div>`);
  $('#pGap').oninput = e => $('#pGapV').textContent = e.target.value + ' min';
  $('#pFiles').onclick = () => downloadAll();
  $('#pGo').onclick = () => {
    const which = $('#pWhich').value, idx = which === 'all' ? set.slides.map((_, i) => i) : [+which], start = new Date($('#pDate').value + 'T' + $('#pTime').value), gap = +$('#pGap').value;
    const f = dt => dt.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); let ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Reelsmith//Stories//EN\r\n';
    idx.forEach((i, k) => { const t0 = new Date(start.getTime() + k * gap * 60000), t1 = new Date(t0.getTime() + 5 * 60000), sl = set.slides[i]; ics += `BEGIN:VEVENT\r\nUID:${set.id}-${i}-${t0.getTime()}@reelsmith\r\nDTSTAMP:${f(new Date())}\r\nDTSTART:${f(t0)}\r\nDTEND:${f(t1)}\r\nSUMMARY:Post Story ${i + 1}/${set.slides.length} — ${sl.title.replace(/[,;\\]/g, ' ')}\r\nDESCRIPTION:${set.name.replace(/[,;\\]/g, ' ')} · file ${String(i + 1).padStart(2, '0')}-${slug(sl.title)}\r\nBEGIN:VALARM\r\nTRIGGER:PT0M\r\nACTION:DISPLAY\r\nDESCRIPTION:Post your Story\r\nEND:VALARM\r\nEND:VEVENT\r\n`; });
    ics += 'END:VCALENDAR\r\n'; modal(); saveBlob(new Blob([ics], { type: 'text/calendar' }), slug(set.name) + '-reminders.ics');
  };
}
$('#bPlan').onclick = openPlan;
$('#setName').oninput = e => { set.name = e.target.value || 'Untitled set'; save(); }; $('#setName').onchange = () => renderLeft();

/* ---------------- mobile tabs ---------------- */
$$('#mobTabs button').forEach(b => b.onclick = () => { document.body.classList.remove('show-left', 'show-right'); if (b.dataset.m) document.body.classList.add('show-' + b.dataset.m); $$('#mobTabs button').forEach(x => x.classList.toggle('on', x === b)); });

/* ---------------- boot ---------------- */
/* plain-words sticker requests for the slide you're on (or every slide / slide 3) */
function askStories(text) {
  const A = window.RSAsk; if (!A || !set) return false; const t = String(text || '').trim(); if (!t) return false;
  const rq = A.parse(t, { presets: false }), low = t.toLowerCase();
  if (!rq.any) { toast('Try “Q&A sticker”, “poll: Which one? / A / B”, “countdown at the top”, “follow card on every slide” or “remove stickers”', 4600); return false; }
  const m = low.match(/\bslide (\d+)\b/), every = /\b(every|all|each) slides?\b|\bon all\b/.test(low);
  const targets = every ? set.slides : [set.slides[m ? Math.max(0, Math.min(set.slides.length - 1, +m[1] - 1)) : cur]], did = [];
  for (const sl of targets) {
    if (rq.remove) { const n0 = sl.els.length; sl.els = sl.els.filter(e => !(K.STICKERS[e.type] && (rq.remove.all || rq.remove.keys.includes(e.type)))); if (n0 !== sl.els.length) did.push(`removed ${n0 - sl.els.length} sticker${n0 - sl.els.length > 1 ? 's' : ''}`); }
    /* on the slide you're looking at, pick a height that doesn't cover what's already there */
    const boxes = sl === slide() ? (hits || []).map(h => [h.y / cx.canvas.height, (h.y + h.h) / cx.canvas.height]) : [], taken = [];
    const freeY = want => { for (const y of [want, .62, .78, .44, .28, .88]) { const a0 = y - .09, b0 = y + .09; if (!boxes.concat(taken).some(([a, b]) => a < b0 && b > a0)) return y; } return want; };
    rq.stickers.forEach((st, i) => { const yy = st.pos.y ?? freeY(.62); taken.push([yy - .09, yy + .09]); const e2 = ST(st.key, Object.assign({ y: yy }, st.pos.x != null ? { x: st.pos.x } : {}, st.fields));
      if (st.time && st.time.start != null && !st.time.fromEnd) { e2.start = st.time.start; if (st.time.end != null) e2.end = st.time.end; }
      sl.els.push(e2); if (sl === slide()) selId = e2.id; });
  }
  if (rq.stickers.length) did.unshift(`Added ${rq.stickers.map(s2 => A.label(s2.key)).join(', ')}${targets.length > 1 ? ` to ${targets.length} slides` : m ? ` to slide ${+m[1]}` : ''}`);
  if (rq.remove && !did.length) did.push('No stickers like that here');
  save(); renderInspector(); redraw(true); toast(did.join(' · ').replace(/^removed/, 'Removed') + (rq.stickers.length && !Object.keys(rq.stickers[0].fields).length ? ' — edit its text on the right' : ''), 3200); return true;
}
{ const f = document.getElementById('askBar'); if (f) f.onsubmit = e => { e.preventDefault(); const i = document.getElementById('askIn'); if (askStories(i.value)) i.value = ''; }; }
function renderAll() { $('#setName').value = set.name; $('#cnt').textContent = `${cur + 1} / ${set.slides.length}`; $('#slideTag').textContent = `${String(cur + 1).padStart(2, '0')} / ${set.slides.length} · click to edit`; bPlay.hidden = false; if (!playing) bPlay.innerHTML = `${ic('play')}Play`; renderLeft(); renderInspector(); fit(); }
window.REELSMITH_STORIES = { get set() { return set; }, get eng() { return eng; }, drawSlide, slideFx, slideDur, newSet, go, select: id => { selId = id; renderInspector(); redraw(); }, slidePng, slideMp4, downloadAll, backupJson, MEDIA, addMedia, THEMES, SETS };
(async () => {
  try { await Promise.all(['400 20px Inter', '500 20px Inter', '600 20px Inter', '800 20px Inter', '900 20px Inter', '700 20px Inter', '20px Anton', '20px "Instrument Serif"', 'italic 20px "Instrument Serif"', '700 20px "Space Mono"', '700 20px Caveat'].map(f => document.fonts.load(f))); } catch (e) {}
  if (window.Reelsmith) window.Reelsmith.loadFonts('vendor/fonts/').then(() => set && redraw(true)).catch(() => {});
  const ix = index(); if (ix.length && LS.get('rs.story.' + ix[0].id)) await openSet(ix[0].id); else newSet('five');
})();
})();
