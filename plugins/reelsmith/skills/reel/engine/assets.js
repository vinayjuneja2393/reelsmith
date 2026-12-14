/* Reelsmith — your asset library.
   Connect a folder of your own graphics, video overlays and sounds (any size). Nothing is uploaded or copied:
   Chrome and Edge remember the folder itself; other browsers keep it for this visit only.
   Every file gets a plain name and a category you can search ("light leak", "film burn", "arrow", "whoosh"). */
(function (G) {
  'use strict';
  const DB = 'reelsmith-assets', ST = 'kv';
  const EXT = { image: /\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i, video: /\.(mp4|mov|webm|m4v|mkv|avi)$/i, audio: /\.(mp3|wav|m4a|aac|ogg|flac|aif|aiff)$/i };
  const SKIP_UNUSED = /\.(prproj|aep|aepx|mogrt|drp|drfx|setting|cube|3dl|lut|zip|rar|7z|psd|ai|eps|pdf|txt|rtf|docx?|url|ini|db|ds_store|ffx|prfpset|plist|xml|json|ttf|otf)$/i;

  /* categories: first match wins. Words are matched against the folder path and file name. */
  const VISUAL = [
    ['Light leaks', /light.?leak|\bleaks?\b|\bll\d*\b/], ['Film burns', /burn/], ['Lens flares', /flare/],
    ['Green screen', /green.?screen|chroma|\bgs\b/], ['Transitions', /transition|\bwipe|swipe|whip|zoom.?trans|\btrans\b/],
    ['Glitch', /glitch|datamosh|distort|\brgb\b|pixel.?sort/], ['VHS & retro', /\bvhs|retro|camcorder|\brec\b|\bcrt\b|vintage|tape.?(effect|overlay)/],
    ['Film grain & dust', /grain|dust|scratch|noise|old.?film|film.?(texture|overlay)|super.?8|16mm|8mm/],
    ['Smoke & fog', /smoke|fog|mist|haze|steam|cloud/], ['Fire, sparks & explosions', /fire|flame|spark(?!le)|explos|blast|ember|muzzle/],
    ['Particles & bokeh', /particle|bokeh|glitter|sparkle|confetti|snow|magic|stars?\b/],
    ['Social media', /subscribe|\blike\b|likes|follow|instagram|youtube|tiktok|social|notification|\bbell\b|comment|\bshare\b|swipe.?up|link.?in.?bio/],
    ['Emojis & icons', /emoji|\bicons?\b|sticker/], ['Hand-drawn doodles', /doodle|hand.?drawn|scribble|sketch|marker|chalk|crayon/],
    ['Shapes & arrows', /arrow|circle|shape|underline|highlight|pointer|cursor|\bline\b|lines|box|bracket/],
    ['Paper & textures', /paper|texture|grunge|crumpl|cardboard|torn|rip|fabric|concrete|canvas/],
    ['Frames & borders', /frame|border|viewfinder|polaroid|vignette|mask/], ['Text & titles', /title|text|typo|lower.?third|caption|quote/],
    ['Countdowns & numbers', /countdown|timer|number|counter/], ['Memes & reactions', /meme|reaction|funny|\blol\b|wow/],
    ['Backgrounds', /background|\bbg\b|backdrop|gradient|wallpaper/],
  ];
  const AUDIO = [
    ['Whooshes', /whoosh|swoosh|swish|woosh|swipe|pass.?by|\bwhip/], ['Hits & booms', /\bhit|impact|boom|punch|slam|thud|bass.?drop|\bdrop\b|kick|braam/],
    ['Risers', /riser|rise|build|uplift|tension|swell/], ['Typing', /typing|keyboard|typewriter|keys?\b/],
    ['Camera', /camera|shutter|snap|flash/], ['Clicks & buttons', /click|\bui\b|button|interface|\btap\b|mouse|switch|toggle/],
    ['Pops', /\bpops?\b|bubble|bloop|plop/], ['Dings & notifications', /ding|notif|\bbell\b|chime|message|alert|ping/],
    ['Glitch & digital', /glitch|digital|data|error|static|computer|robot|sci.?fi/], ['Cash & money', /cash|coin|money|register|ka.?ching/],
    ['Funny & meme sounds', /meme|funny|fart|boing|cartoon|laugh|bruh|vine|sus/], ['Transitions', /transition|zoom|rewind|reverse|tape/],
    ['Ambience', /ambien|room.?tone|crowd|rain|wind|nature|city|birds|ocean|forest/], ['Music', /music|\bbeat|loop|track|song|bgm|lo.?fi|instrumental/],
  ];
  const DROP = new Set(['4k', '2k', 'hd', 'uhd', 'fhd', 'sd', '1080', '1080p', '720p', '2160p', '4096', 'prores', 'prores422', 'proress', 'alpha', 'final', 'copy', 'fpx', 'mov', 'mp4', 'png', 'free', 'sfx', 'fx', 'vfx', 'pack', 'bundle', 'new', 'hq', 'the', 'by']);
  const EXPAND = { ll: 'light leak', fb: 'film burn', trans: 'transition', txt: 'text', bg: 'background', gs: 'green screen', ui: 'UI', vhs: 'VHS', rgb: 'RGB', sfx: '' };

  function plainName(file, cat) {
    let n = file.replace(/\.[^.]+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-.+()[\]{}]+/g, ' ');
    let w = n.toLowerCase().split(/\s+/).filter(Boolean).filter(t => !DROP.has(t) && !/^v\d+$/.test(t) && !(/^\d{4,}$/.test(t)) && !/^[a-f0-9]{8,}$/.test(t));
    w = w.map(t => EXPAND[t] !== undefined ? EXPAND[t] : t).filter(Boolean);
    let s = w.join(' ').replace(/\s+/g, ' ').trim();
    if (!s || /^\d+$/.test(s)) s = singular(cat) + (s ? ' ' + s : '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function singular(cat) { return cat.replace(/ & .*/, '').replace(/,.*/, '').replace(/es$/, '').replace(/s$/, '').replace(/^Other /, ''); }
  function categorize(kind, path) {
    const p = path.toLowerCase().replace(/[_\-.]+/g, ' ');
    for (const [c, re] of (kind === 'audio' ? AUDIO : VISUAL)) if (re.test(p)) return c;
    return kind === 'audio' ? 'Other sounds' : kind === 'video' ? 'Other video overlays' : 'Other graphics';
  }
  const kindOf = name => EXT.image.test(name) ? 'image' : EXT.video.test(name) ? 'video' : EXT.audio.test(name) ? 'audio' : null;

  /* how a category goes on the video by default */
  const SCREEN = new Set(['Light leaks', 'Film burns', 'Lens flares', 'Film grain & dust', 'Smoke & fog', 'Fire, sparks & explosions', 'Particles & bokeh']);
  const PLACE = new Set(['Shapes & arrows', 'Hand-drawn doodles', 'Emojis & icons', 'Social media', 'Text & titles', 'Countdowns & numbers', 'Memes & reactions', 'Green screen']);
  function defaults(it) {
    if (SCREEN.has(it.cat)) return { blend: 'screen', fit: 'cover', opacity: .9 };
    if (it.cat === 'Paper & textures') return { blend: 'multiply', fit: 'cover', opacity: .8 };
    if (PLACE.has(it.cat)) return { blend: 'normal', fit: 'place', size: .5, pop: true };
    return { blend: 'normal', fit: 'cover', opacity: 1 };
  }

  /* ---------- storage: folder handle + index (no file copies) ---------- */
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function kv(mode, fn) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction(ST, mode), s = t.objectStore(ST), q = fn(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); }
  const kget = k => kv('readonly', s => s.get(k)).catch(() => null), kset = (k, v) => kv('readwrite', s => s.put(v, k)).catch(() => null);

  let dir = null, items = [], skipped = 0, files = null, folderName = '', state = 'none';   // none | ready | needs-permission | scanning
  const listeners = new Set(); const emit = () => listeners.forEach(f => { try { f(); } catch (e) {} });

  async function init() {
    const saved = await kget('index'); if (saved) { items = saved.items || []; skipped = saved.skipped || 0; folderName = saved.folder || ''; }
    dir = await kget('dir');
    if (dir && dir.queryPermission) state = (await dir.queryPermission({ mode: 'read' })) === 'granted' ? 'ready' : 'needs-permission';
    else state = items.length ? 'needs-permission' : 'none';
    pushSounds(); emit();
  }
  const canKeep = () => typeof showDirectoryPicker === 'function';

  async function walkHandle(h, base, out, onCount) {
    for await (const [name, e] of h.entries()) {
      const path = base ? base + '/' + name : name;
      if (e.kind === 'directory') { if (!name.startsWith('.') && !/^__macosx$/i.test(name)) await walkHandle(e, path, out, onCount); }
      else if (!name.startsWith('.')) { const k = kindOf(name); if (k) out.push({ path, kind: k }); else skipped++; if (onCount && out.length % 50 === 0) onCount(out.length); }
    }
  }
  function build(raw) {
    const seen = {};
    items = raw.map(r => {
      const file = r.path.split('/').pop(), cat = categorize(r.kind, r.path); let name = plainName(file, cat);
      const key = (cat + '|' + name).toLowerCase(); seen[key] = (seen[key] || 0) + 1; if (seen[key] > 1) name += ' ' + seen[key];
      return { path: r.path, kind: r.kind, cat, name, file, size: r.size || 0 };
    }).sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name, undefined, { numeric: true }));
  }
  async function connect(onCount) {               // needs a click
    if (canKeep()) {
      let h; try { h = await showDirectoryPicker({ id: 'reelsmith-assets', mode: 'read' }); } catch (e) { return false; }
      state = 'scanning'; emit(); dir = h; folderName = h.name; skipped = 0; const raw = []; await walkHandle(h, '', raw, onCount); build(raw);
      await kset('dir', h); await kset('index', { items, skipped, folder: folderName }); state = 'ready'; files = null; pushSounds(); emit(); return true;
    }
    return null;                                    // caller falls back to <input webkitdirectory>
  }
  async function fromInput(fileList) {            // browsers without folder access: this visit only
    files = new Map(); skipped = 0; const raw = [];
    for (const f of fileList) { const path = (f.webkitRelativePath || f.name).split('/').slice(1).join('/') || f.name, k = kindOf(f.name); if (k) { raw.push({ path, kind: k, size: f.size }); files.set(path, f); } else skipped++; }
    folderName = ((fileList[0] && fileList[0].webkitRelativePath) || '').split('/')[0] || 'Your folder'; build(raw); state = 'ready'; dir = null; pushSounds(); emit();
  }
  async function reconnect() { if (!dir) return false; const p = await dir.requestPermission({ mode: 'read' }); state = p === 'granted' ? 'ready' : 'needs-permission'; emit(); return p === 'granted'; }
  async function rescan(onCount) { if (!dir || state !== 'ready') return false; state = 'scanning'; emit(); skipped = 0; const raw = []; await walkHandle(dir, '', raw, onCount); build(raw); await kset('index', { items, skipped, folder: folderName }); state = 'ready'; pushSounds(); emit(); return true; }
  async function forget() { dir = null; files = null; items = []; skipped = 0; folderName = ''; state = 'none'; await kset('dir', null); await kset('index', null); thumbs.clear(); pushSounds(); emit(); }

  async function getFile(it) {
    if (typeof it === 'string') it = items.find(x => x.path === it); if (!it) return null;
    if (files) return files.get(it.path) || null;
    if (!dir || state !== 'ready') return null;
    let h = dir; const parts = it.path.split('/');
    try { for (const p of parts.slice(0, -1)) h = await h.getDirectoryHandle(p); return await (await h.getFileHandle(parts[parts.length - 1])).getFile(); } catch (e) { return null; }
  }

  /* ---------- thumbnails (made when shown, kept for this visit) ---------- */
  const thumbs = new Map(), pending = new Map();
  function thumb(it) {
    if (thumbs.has(it.path)) return Promise.resolve(thumbs.get(it.path));
    if (pending.has(it.path)) return pending.get(it.path);
    const pr = (async () => {
      const f = await getFile(it); if (!f) return null; const c = document.createElement('canvas'); c.width = 160; c.height = 160; const x = c.getContext('2d');
      const draw = (src, w, h) => { const s = Math.min(160 / w, 160 / h); x.drawImage(src, (160 - w * s) / 2, (160 - h * s) / 2, w * s, h * s); };
      try {
        if (it.kind === 'image') { const b = await createImageBitmap(f); draw(b, b.width, b.height); b.close && b.close(); }
        else if (it.kind === 'video') {
          const v = document.createElement('video'), url = URL.createObjectURL(f); v.muted = true; v.preload = 'auto'; v.src = url;
          await new Promise((r, j) => { v.onloadeddata = r; v.onerror = j; setTimeout(r, 6000); });
          await new Promise(r => { v.onseeked = r; v.currentTime = Math.min((v.duration || 1) * .35, 3); setTimeout(r, 3000); });
          if (v.videoWidth) draw(v, v.videoWidth, v.videoHeight); it.dur = v.duration; v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url);
        } else return null;
      } catch (e) { return null; }
      const u = c.toDataURL('image/jpeg', .7); thumbs.set(it.path, u); return u;
    })();
    pending.set(it.path, pr); pr.finally(() => pending.delete(it.path)); return pr;
  }

  /* ---------- search ---------- */
  function search(q, cat) {
    const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter(it => (!cat || cat === 'All' || it.cat === cat || (cat === 'Sounds' && it.kind === 'audio') || (cat === 'Graphics' && it.kind !== 'audio'))
      && words.every(w => (it.name + ' ' + it.cat + ' ' + it.path).toLowerCase().includes(w)));
  }
  function categories() { const m = {}; for (const it of items) m[it.cat] = (m[it.cat] || 0) + 1; return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0])); }

  /* your sounds join the Sound effects list (Audio tab, auto sounds) */
  function pushSounds() { if (G.ReelSounds && G.ReelSounds.setExternal) G.ReelSounds.setExternal(items.filter(i => i.kind === 'audio').map(i => ({ name: i.name, cat: i.cat, get: () => getFile(i) }))); }

  G.ReelAssets = { init, connect, fromInput, reconnect, rescan, forget, getFile, thumb, search, categories, defaults, canKeep, plainName, categorize, onChange: f => listeners.add(f),
    get items() { return items; }, get state() { return state; }, get folder() { return folderName; }, get skipped() { return skipped; } };
  if (typeof indexedDB !== 'undefined' && typeof document !== 'undefined') init();
})(typeof window !== 'undefined' ? window : globalThis);
