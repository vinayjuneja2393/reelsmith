/* Reelsmith — turns what people say into exact edits. Shared by the connected AI and the offline helper.
   · catalogue(): every effect, caption style, sticker and sound this page really has, written short enough for an AI to read
   · effect(): "shake", "vhs vibe", "Hard camera shake" or an id → the effect
   · settings(): loose settings (colour names, "top left", 1.5x, "Neon glow") → the effect's real parameters
   · phrase(): finds words in the transcript even when they're spelled or heard a little differently
   · local(): understands plain English and Hinglish without any AI, clause by clause */
(function (G) {
  'use strict';
  const RX = () => G.Reelsmith, FX = () => RX().FX;
  const CAP = ['pop-captions', 'caption-studio', 'subtle-captions'];
  const COLOR = { yellow: '#FFD60A', gold: '#E8B84A', white: '#FFFFFF', black: '#000000', pink: '#FF3D7F', green: '#22C55E', lime: '#B6F23F', mint: '#7EE7C7', blue: '#3B82F6', cyan: '#22D3EE', sky: '#5BD6F5', navy: '#1E3A8A', purple: '#A78BFA', violet: '#8B5CF6', orange: '#FF8A1F', red: '#FF3B30', maroon: '#7F1D1D', teal: '#14B8A6', cream: '#F5EFE0', beige: '#E8DCC4', brown: '#8B5E3C', grey: '#9CA3AF', gray: '#9CA3AF', silver: '#D1D5DB', magenta: '#E11D9B', coral: '#FF7A66', peach: '#FFB48A' };
  const color = v => { const s = String(v == null ? '' : v).trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(s)) return s.toUpperCase(); if (/^#[0-9a-f]{3}$/.test(s)) return ('#' + [...s.slice(1)].map(c => c + c).join('')).toUpperCase(); for (const w of s.split(/[^a-z]+/).reverse()) if (COLOR[w]) return COLOR[w]; return null; };
  /* photos or files of your own are needed for these, and Auto Edit has no place to pick them */
  const needsFiles = (id, d) => /^(split-react|picture-pop|my-asset|vx-scene-photos)$/.test(id) || d.kind === 'Carousels';
  const isCaption = (id, d) => CAP.includes(id) || (d && d.kind === 'Captions') || !!(d && d.whole);
  const hidden = id => /^(rs-|dr-|kit-text$)/.test(id);
  const usable = () => Object.entries(FX()).filter(([id, d]) => !hidden(id) && !needsFiles(id, d) && !isCaption(id, d));
  const big = d => !!d && (d.kind === 'Titles' || d.kind === 'Scenes');
  const isTrans = d => !!d && d.cat === 'Transition';
  const whole = d => !!d && (!d.dur || d.cat === 'Look');
  const joiner = p => { const s = String(p.def || ''); if (s.includes('\n')) return '\n'; if ((s.match(/,/g) || []).length >= 2 || (/:/.test(s) && /,/.test(s))) return ', '; return null; };
  /* settings every effect shares, so the catalogue needn't repeat them */
  const SHARED = new Set('speed size theme follow ox oy scale match mblur grain shadow opacity rot w idle out anim look src behind x y pos skin side'.split(' '));

  /* ---------- the catalogue the AI reads ---------- */
  function capStyles() {
    const out = [];
    for (const t of CAP) { const d = FX()[t]; if (!d) continue; const st = d.params.style; st.options.forEach((o, i) => out.push({ id: t.replace('-captions', '').replace('caption-', '') + ':' + o, type: t, style: o, name: String((st.labels || [])[i] || o), aka: String((st.aka || [])[i] || o) })); }
    for (const [id, d] of Object.entries(FX())) if (d.kind === 'Captions') out.push({ id, type: id, style: null, name: d.name, aka: d.aka || '' });
    return out;
  }
  let catText = null;
  function catalogue() {
    if (catText) return catText; const groups = {};
    for (const [id, d] of usable()) {
      const ps = Object.entries(d.params || {}).filter(([k, p]) => !SHARED.has(k) && !['color', 'asset', 'assets'].includes(p.type)).map(([k, p]) => {
        if (p.type === 'text') { const j = joiner(p); return k + (j ? '[list]' : ''); }
        if (p.type === 'select') return k + '=' + p.options.join('/'); if (p.type === 'bool') return k + '=true/false';
        return k + (p.min != null ? ` ${p.min}–${p.max}` : ' number'); });
      const g = d.cat === 'Preset' ? (d.kind === 'VFX' ? 'Camera' : d.kind) : d.cat; (groups[g] = groups[g] || []).push(`${id}: ${d.name}${ps.length ? ' {' + ps.join(', ') + '}' : ''}`);
    }
    return (catText = Object.entries(groups).map(([g, l]) => `[${g}]\n${l.join('\n')}`).join('\n'));
  }
  const capCatalogue = () => capStyles().map(c => `${c.id} = ${c.name}`).join('; ');
  const sounds = () => (G.ReelSounds ? G.ReelSounds.list().map(s => s.name) : []);

  /* ---------- names ---------- */
  const STOP = new Set('a an the of in on at to and or with your you my me it its is as for from by that this into out up some like effect effects style vibe look kind type sticker preset'.split(' '));
  const stem = w => w.replace(/(ings|ing|ers|er|ed|es|s)$/, m => w.length - m.length >= 3 ? '' : m).replace(/(.)\1$/, '$1');
  const toks = s => String(s || '').toLowerCase().replace(/[^a-z0-9ऀ-ॿ]+/g, ' ').split(' ').filter(w => w && !STOP.has(w)).map(stem);
  /* how people ask for things → the effect that does it (first match wins) */
  const SAY = [
    [/\bshak(e|es|ing|y)\b|\bearthquake\b|\bimpact\b|\bjhatka\b/, 'impact-shake'], [/\bslow(ly)? (zoom|push)|\bzoom (in )?slow|\bcreep in\b/, 'slow-push'], [/\bzoom blur\b/, 'zoom-blur'],
    [/\bvertigo\b|\bdolly\b/, 'dolly-zoom'], [/\bzoom out\b/, 'slow-push', { dir: 'out' }], [/\bzoom(s|ing|ed)?\b|\bpunch[- ]?in\b|\bcloser\b/, 'punch-in'],
    [/\bblur(ry|red)? (the |my )?(background|bg|room|behind)|\b(background|bg|room|piche|peeche)( ko)? blur/, 'vx-bg-blur'], [/\bspotlight\b/, 'spotlight'], [/\bconfetti\b|\bcelebrat|\bparty\b/, 'confetti'],
    [/\bblack (and|n|&) white\b|\bb ?& ?w\b|\bmonochrome\b|\bgr[ae]yscale\b/, 'color-grade', { look: 'mono' }], [/\bwarm(er)? (look|tone|colou?rs?|filter|grade)?/, 'color-grade', { look: 'warm' }], [/\bteal (and|&|n) orange\b|\bcinematic (look|colou?rs?|grade|feel)\b/, 'color-grade', { look: 'teal-orange' }], [/\bmoody\b|\bnight look\b|\bdark(er)? (look|mood|vibe)\b/, 'color-grade', { look: 'night' }], [/\bvibrant\b|\bpunchy colou?rs?\b|\bcolou?rs? pop\b/, 'color-grade', { look: 'punch' }], [/\bmatte\b|\bfaded\b/, 'color-grade', { look: 'matte' }],
    [/\bvhs rewind\b|\brewind\b/, 'vhs-rewind'], [/\bvhs\b|\b(80s|90s)\b|\bretro tape\b|\bcamcorder look\b/, 'vhs'], [/\bold (film|movie)\b|\b8 ?mm\b|\bvintage\b/, 'film-8mm'], [/\bgrain(y)?\b/, 'film-grain'], [/\b(black|cinema|movie|letterbox) bars?\b|\bletterbox/, 'cinema-bars'], [/\bstop[- ]?motion\b|\bchoppy\b/, 'stutter'],
    [/\bfreeze( frame)?\b/, 'freeze-sticker'], [/\bneon (outline|glow|edge)|\bglow around\b|\boutline (around )?me\b/, 'neon-outline'], [/\bghost\b|\becho\b|\btrail\b/, 'echo-trail'], [/\bclones?\b|\bcopies of me\b/, 'clone-row'], [/\bprogress (bar|line)\b/, 'progress-bar'],
    [/\btransitions?\b.*\bswipe|\bwhip\b|\bswipe (transition|cut)/, 'whip-pan'], [/\bglitch(y)? (word|text|title)/, 'vx-glitch'], [/\bglitch/, 'glitch'], [/\bflash\b/, 'flash'], [/\bspin (cut|transition)/, 'spin-cut'], [/\bpaper tear|\btorn paper/, 'paper-tear'], [/\blight leak/, 'light-leak'], [/\bfade (to|through) (black|white)|\bfade transition/, 'dip'],
    [/\bsticky note\b/, 'vx-sticky'], [/\bneon (sign|word|text)/, 'vx-neon-script'], [/\b(news|breaking)\b/, 'vx-ticker'], [/\bnumbers? (count|roll|going|goes)|\bcount(s|ing)? up\b|\brolling numbers?/, 'number-roll'], [/\b(name|lower)[- ]?(tag|bar|third)\b|\bmy name\b/, 'lower-third'], [/\bcheck ?list\b/, 'checklist'], [/\bbar chart\b|\bgraph\b|\bchart\b/, 'bar-chart'],
    [/\b(text|words?|title|headline)\b.*\b(behind|piche|peeche)\b|\bbehind (me|my head|him|her)\b/, 'behind-me'], [/\bnewspaper\b/, 'front-page'], [/\bmagazine cover\b/, 'magazine-cover'], [/\bnotebook\b/, 'vx-scene-notebook'], [/\bpolaroid\b/, 'polaroid'], [/\btype ?writer\b|\btyping\b|\btypes? (it )?out\b/, 'type-on'], [/\bbig (title|headline|text|word)/, 'slam-title'],
    [/\btransitions?\b/, 'whip-pan'],
  ];
  function effect(q) {
    const s = String(q || '').trim(), F = FX(); if (F[s]) return { id: s, score: 1 }; const l = s.toLowerCase(); if (F[l]) return { id: l, score: 1 }; if (F['st-' + l]) return { id: 'st-' + l, score: 1 };
    for (const [id, d] of Object.entries(F)) if (!hidden(id) && (String(d.name).toLowerCase() === l || String(d.aka || '').toLowerCase() === l)) return { id, score: 1 };
    const say = SAY.find(([re, id]) => re.test(l.replace(/-/g, ' ')) && F[id]); if (say) return { id: say[1], set: say[2], score: .9 };
    const T = [...new Set(toks(s.replace(/-/g, ' ')))]; if (!T.length) return null; let best = null;
    for (const [id, d] of usable()) {
      const N = new Set(toks(d.name + ' ' + (d.aka || '') + ' ' + id.replace(/^(vx|st)-/, '').replace(/-/g, ' '))), DS = new Set(toks(d.desc)); let hit = 0; for (const t of T) hit += N.has(t) ? 1 : DS.has(t) ? .35 : 0;
      const sc = hit / T.length * .8 + (hit ? Math.min(1, hit / Math.max(1, toks(d.name).length)) * .2 : 0); if (!best || sc > best.score) best = { id, score: sc };
    }
    return best && best.score >= .5 ? best : null;
  }
  function caption(q) {
    const s = String(q || '').trim().toLowerCase(); if (!s) return null; const L = capStyles(); let m = L.find(c => c.id === s || c.name.toLowerCase() === s || c.type + ':' + c.style === s) || L.find(c => c.style === s || c.aka.toLowerCase() === s); if (m) return m;
    const T = [...new Set(toks(s.replace(/[-:]/g, ' ')))].filter(t => !['caption', 'subtitl', 'text', 'word'].includes(t)); if (!T.length) return null; let best = null, bs = 0; for (const c of L) { const N = new Set(toks(c.name + ' ' + c.aka + ' ' + (c.style || ''))); const sc = T.filter(t => N.has(t)).length / T.length; if (sc > bs) { bs = sc; best = c; } } return bs >= .5 ? best : null;
  }
  function sound(q) {
    const s = String(q || '').trim().toLowerCase(); if (!s) return null; const L = sounds(), ex = L.find(n => n.toLowerCase() === s); if (ex) return ex; const T = toks(s.replace(/\bsounds?\b/g, '')); let b = null, bs = 0;
    for (const n of L) { const N = new Set(toks(n)), sc = T.length ? T.filter(t => N.has(t)).length / T.length - N.size * .01 : 0; const v = sc + (sc && n.toLowerCase().startsWith(s.replace(/\s*sounds?$/, '')) ? .02 : 0); if (v > bs) { bs = v; b = n; } } if (bs >= .45) return b; const m = s.match(/whoosh|pop|click|ding|riser|boom|tick/); return m ? m[0] : null;
  }

  /* ---------- settings ---------- */
  function place(v) {
    if (v == null) return null; if (typeof v === 'number') return { y: v }; if (Array.isArray(v)) return { x: +v[0], y: +v[1] }; if (typeof v === 'object') return { x: v.x, y: v.y };
    const s = String(v).toLowerCase(), o = {}; if (/upper/.test(s)) o.y = .3; else if (/\btop\b|high|above|upar/.test(s)) o.y = .2; else if (/lower/.test(s)) o.y = .7; else if (/bottom|low\b|below|niche|neeche/.test(s)) o.y = .8; else if (/middle|cent|mid\b/.test(s)) o.y = .5;
    if (/left/.test(s)) o.x = .28; else if (/right/.test(s)) o.x = .72; return o.x == null && o.y == null ? null : o;
  }
  function coerce(p, v) {
    if (v == null) return undefined;
    if (p.type === 'color') return color(v) || undefined; if (p.type === 'bool') return typeof v === 'string' ? /^(true|yes|on|1)$/i.test(v) : !!v;
    if (p.type === 'number' || p.type === 'range') { let n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.-]/g, '')); if (!isFinite(n)) return undefined; if (p.min != null) n = Math.max(p.min, n); if (p.max != null) n = Math.min(p.max, n); return n; }
    if (p.type === 'select') { const s = String(v).toLowerCase(), o = p.options.findIndex((x, i) => [x, (p.labels || [])[i], (p.aka || [])[i]].some(y => y != null && String(y).toLowerCase() === s)); if (o >= 0) return p.options[o]; const k = p.options.find(x => s.includes(String(x).toLowerCase())); return k; }
    if (p.type === 'text') { const j = joiner(p) || ', '; return (Array.isArray(v) ? v.map(x => typeof x === 'object' && x ? Object.values(x).join(': ') : String(x)).join(j) : j === '\n' ? String(v).replace(/\s*\|\s*/g, '\n') : String(v)).slice(0, 400); }
    return undefined;
  }
  /* stickers whose own wording is fine as it is (“Save this”, “Tap here” …) */
  const STOCK = /^st-(save|swipe|tap|share|watch|closefriends|badge|replybar|ask-pill|typing|like|reactions|yesno|slider|countdown|remind|newpost|music|voice|timer)$/;
  /* set: the effect's own settings; gen: {text, color, textColor, size, pos, behind} that work on any effect. Returns {params, missing} */
  function settings(id, set, gen, spoken) {
    const d = FX()[id], P = d.params || {}, out = {}, given = new Set(); gen = Object.assign({}, gen); set = Object.assign({}, set);
    for (const k of ['text', 'color', 'textColor', 'size', 'pos', 'behind']) if (set[k] !== undefined && !(k in P)) { if (gen[k] === undefined) gen[k] = set[k]; delete set[k]; }
    if (gen.pos === undefined && set.pos !== undefined && P.pos && coerce(P.pos, set.pos) === undefined) { gen.pos = set.pos; delete set.pos; }
    for (const [k, v] of Object.entries(set)) { const p = P[k]; if (!p) continue; const c = coerce(p, v); if (c !== undefined) { out[k] = c; if (p.type === 'text') given.add(k); } }
    const texts = Object.keys(P).filter(k => P[k].type === 'text');
    if (gen.text != null && texts.length) { const main = ['keyword', 'text', 'word', 'key', 'big', 'title', 'headline', 'l1', 'head', 'q', 'label', 'caption', 'items', 'words', 'value', 'prompt', 'name', 'handle', 'tag', 'place', 'price'].find(k => texts.includes(k)) || texts[0]; const list = Array.isArray(gen.text) ? gen.text : null; if (list && !joiner(P[main]) && texts.length > 1) list.forEach((t, i) => { if (texts[i]) { out[texts[i]] = String(t); given.add(texts[i]); } }); else if (!given.has(main)) { out[main] = coerce(P[main], gen.text); given.add(main); } }
    if (P.src && P.src.type === 'select') { if (given.size) { out.src = 'custom'; for (const k of texts) if (!given.has(k)) out[k] = ''; if ('to' in out || 'num' in out) out.src = 'custom'; } else out.src = ('to' in out || 'num' in out) ? 'custom' : 'script'; if (out.src === 'custom') for (const k of texts) if (!given.has(k)) out[k] = ''; }
    const col = color(gen.color), tc = color(gen.textColor); if (col) { const k = d.cat === 'Preset' ? (P.c2 ? 'c2' : 'c1') : ['color', 'accent', 'hi', 'tint'].find(x => P[x]); if (k && P[k] && out[k] === undefined) out[k] = col; } if (tc && P.c1 && out.c1 === undefined) out.c1 = tc;
    if (gen.size != null && isFinite(+gen.size)) { const m = Math.max(.3, Math.min(3, +gen.size)), k = P.scale ? 'scale' : id.startsWith('st-') && P.w ? 'w' : P.size ? 'size' : null; if (k && out[k] === undefined) out[k] = coerce(P[k], (+P[k].def || 1) * m); }
    if (gen.behind != null && P.behind && out.behind === undefined) out.behind = !!gen.behind;
    const pl = place(gen.pos);
    if (pl) { if (P.pos && P.pos.type === 'select' && pl.y != null && out.pos === undefined) out.pos = coerce(P.pos, pl.y < .37 ? 'high' : pl.y < .62 ? 'mid' : 'low'); if (P.oy) { const a = d.anchor || [.5, .4]; if (pl.y != null) out.oy = coerce(P.oy, pl.y - a[1]); if (pl.x != null) out.ox = coerce(P.ox, pl.x - a[0]); } else { if (P.y && pl.y != null && out.y === undefined) out.y = coerce(P.y, pl.y); if (P.x && pl.x != null && out.x === undefined) out.x = coerce(P.x, pl.x); } if (P.side && pl.x != null) out.side = pl.x < .4 ? 'left' : pl.x > .6 ? 'right' : 'center'; }
    /* never let the demo text of an effect reach the video */
    const missing = []; if (!P.src) { const ask = texts.filter(k => !given.has(k) && String(P[k].def || '') !== '' && !/^(emoji|emojis|prefix|suffix|unit|clock|ampm|hint|btn|done|ago|note|of|n|lead|app|yes|no|stars|cur|ampm)$/.test(k) && !STOCK.test(id)); if (ask.length && !given.size && spoken) { const k = ask.includes('text') ? 'text' : ask[0]; if (texts.length <= 2) { out[k] = spoken; given.add(k); } } for (const k of ask) if (!given.has(k)) { if (given.size) out[k] = ''; else missing.push(k); } }
    return { params: out, missing };
  }

  /* ---------- finding what was said ---------- */
  const NUM = { zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', hundred: '100', thousand: '1000', percent: '%' };
  const nw = w => { const x = String(w).toLowerCase().replace(/[^\p{L}\p{N}%']/gu, '').replace(/['’]/g, ''); return NUM[x] || x; };
  function near(a, b) { if (a === b) return 1; if (!a || !b) return 0; if (a.length > 3 && b.length > 3 && (a.startsWith(b) || b.startsWith(a)) && Math.abs(a.length - b.length) <= 3) return .9; const n = a.length, m = b.length; if (Math.abs(n - m) > 3) return 0; let p = Array.from({ length: m + 1 }, (_, i) => i); for (let i = 1; i <= n; i++) { const c = [i]; for (let j = 1; j <= m; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } const s = 1 - p[m] / Math.max(n, m); return s >= .7 ? s : 0; }
  /* clips: [{id, words, skip}], kept(clipId, i) → is the word still in the edit. Returns [{c, i, j}] */
  function phrase(q, clips, kept, each) {
    const Q = String(q || '').split(/\s+/).map(nw).filter(Boolean); if (!Q.length) return []; const found = [];
    for (const c of clips) { if (c.skip) continue; const W = (c.words || []).map(w => nw(w.w)); for (let i = 0; i < W.length; i++) { if (!near(Q[0], W[i]) && !(Q.length > 2 && near(Q[1], W[i + 1]))) continue; let s = 0, k = 0, j = i; for (; k < Q.length && j < W.length; k++, j++) { const v = near(Q[k], W[j]); if (!v && near(Q[k], W[j + 1])) { j++; s += .8; } else s += v; } s /= Q.length; if (s >= (Q.length === 1 ? .8 : .72)) found.push({ c: c.id, i, j: Math.min(j - 1, W.length - 1), s: s + (!kept || kept(c.id, i) ? 1 : 0) }); } }
    if (!found.length) return []; const top = Math.max(...found.map(f => f.s)); const good = found.filter(f => f.s >= top - .12); if (!each) return [good[0]]; const out = []; for (const f of good) { const l = out[out.length - 1]; if (!l || l.c !== f.c || f.i > l.j) out.push(f); } return out;
  }

  /* ---------- plain English / Hinglish without an AI ---------- */
  const HI = [[/\bhata(o|a|do|de|na| do| de)?\b|\bnikal(o| do| de)?\b|\bmat (rakho|dalo|lagao)\b|\bnahi chahiye\b/g, 'remove'], [/\b(laga|daal|dal|jod)(o|a|do|de|na| do| de)?\b|\bchahiye\b/g, 'add'], [/\bbad[ae]\b|\bbad[iy]\b/g, 'bigger'], [/\bch+h?ot[aei]\b/g, 'smaller'], [/\bp[ei]+l[aei]\b/g, 'yellow'], [/\bla+l\b/g, 'red'], [/\bn[ei]+l[aei]\b/g, 'blue'], [/\bhar[ae]\b/g, 'green'], [/\bsafed\b/g, 'white'], [/\bkal[ae]\b/g, 'black'], [/\bshuru(aat)?( me(i?n)?)?\b/g, 'at the start'], [/\b(aakh?ir|end)( me(i?n)?)\b/g, 'at the end'], [/\bpi+ch+h?e\b|\bpeech+h?e\b/g, 'behind'], [/\bupar\b/g, 'top'], [/\bn[ei]+ch+e\b/g, 'bottom'], [/\bbe+ch( me(i?n)?)?\b/g, 'middle'], [/\bga+n[ae]\b/g, 'music'], [/\btez\b/g, 'faster'], [/\bdhee?re\b/g, 'slower'], [/\baur\b/g, 'and'], [/\bphir\b|\bfir\b/g, 'then'], [/\bkar(o| do| de|na)?\b/g, ''], [/\b(yaar|bhai|bro|man|please|pls|plz|na|zara|thoda|mujhe)\b/g, '']];
  function hinglish(t) { let s = t; s = s.replace(/\bjab(?:hi)? (?:bhi )?(?:main|mai|me|mein|m)\s+["“']?(.+?)["”']?\s+(?:bol|kah|keh)\w*(?:\s+(?:hu|hoon|hun|tab|to))*\b/gi, (_, w) => `whenever i say "${w.trim()}" `); const q = []; s = s.replace(/["“][^"”]*["”]/g, m => { q.push(m); return ` \u0001${q.length - 1}\u0001 `; }); let l = s.replace(/[A-Z]/g, c => c.toLowerCase()); for (const [re, to] of HI) l = l.replace(re, to); return l.replace(/\u0001(\d+)\u0001/g, (_, i) => q[+i]).replace(/\s+/g, ' ').trim(); }
  function moment(t) {
    let m; const o = { rest: t };
    if ((m = t.match(/\b(whenever|every time|each time|when|where|once|as|on|at|while)\s+(?:i|he|she|we|they|you)\s+(?:say|says|said|mention|mentions|talk about|talks about)\s+(?:the word\s+|the words\s+)?(?:["“'](.+?)["”']|([^,.;"]+?)(?=\s+(?:add|put|show|make|with|then|and|zoom|shake|blur|flash|tab|to)\b|[,.;]|$))/i))) { o.at = (m[2] || m[3]).trim(); o.each = /whenever|every|each/i.test(m[1]); }
    else if ((m = t.match(/\b(?:on|at|after|over)\s+(?:the (?:word|words|part|line)\s+)?["“'](.+?)["”']/i))) { o.at = m[1].trim(); }
    else { const w = G.RSAsk ? G.RSAsk._when && G.RSAsk._when(t) : null; if (w) { if (w.fromEnd) { o.at = 'end'; o.dur = w.fromEnd; } else if (w.end >= 9999) o.at = 'all'; else { if (w.start != null) o.at = w.start; if (w.len) o.dur = w.len; else if (w.end != null) o.dur = w.end - w.start; } return Object.assign(o, { rest: t }); } }
    if (m) o.rest = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); if (/\b(on )?(every|all|each)( the)? cuts?\b|\bbetween (the )?(cuts|clips)\b/.test(t)) o.at = 'cuts'; return o;
  }
  const saidText = t => { const q = [...t.matchAll(/["“]([^"”]+)["”]/g)].map(m => m[1].trim()); if (q.length) return q; const m = t.match(/\b(?:saying|that says|says|reading|with the text|text)\s*:?\s+(.+)$/i); return m ? [m[1].trim()] : []; };
  function clauses(text) { const keep = []; const s = String(text).replace(/["“][^"”]*["”]/g, m => { keep.push(m); return `\u0001${keep.length - 1}\u0001`; }); return s.split(/\s*(?:[;\n]|[.!?](?=\s|$)|,\s*(?:and\s+|then\s+|also\s+)?|\b(?:and then|and also|then|also|plus)\b|\band\b(?=\s+(?:add|put|make|remove|cut|delete|show|use|give|zoom|shake|blur|change|turn|keep|no|start|end|captions?|music|the captions?|a|an|some|when|whenever)\b))\s*/i).map(x => x.replace(/\u0001(\d+)\u0001/g, (_, i) => keep[+i]).trim()).filter(Boolean); }
  /* a feeling instead of an instruction */
  const VIBE = [
    [/\b(premium|classy|elegant|luxury|clean(er)?|minimal|professional|cringe|cheap|too much|calm(er)?|simple)\b/, { zooms: 'less', captions: { style: 'pop:clean', size: 1 }, music: { mood: 'chill', volume: .14 } }],
    [/\b(viral|crazy|hype|energetic|energy|boring|engaging|punchy|exciting|dynamic|mast|dhamaka)\b/, { zooms: 'more', pauses: .18, hook: true, captions: { style: 'pop:hormozi' }, music: { mood: 'hype', volume: .18 } }],
    [/\b(cinematic|film(ic)?|movie)\b/, { zooms: 'less', fx: [{ fx: 'color-grade', at: 'all', set: { look: 'teal-orange' } }, { fx: 'cinema-bars', at: 'all' }], captions: { style: 'pop:serif' }, music: { mood: 'cinematic', volume: .2 } }],
    [/\b(better|good|nice|improve|best|a+c+h+h?[aei]|badhiya|sahi|theek)\b/, { zooms: 'auto', pauses: .28, hook: true, music: { mood: 'upbeat', volume: .16 } }],
  ];
  /* returns {patch, left}: patch in the same shape the AI writes; left = the parts nobody understood */
  function local(text, now) {
    const patch = {}, left = [], add = (k, v) => (patch[k] = patch[k] || []).push(v); let lastCap = false, pend = null, any = false;
    for (let c of clauses(hinglish(text))) {
      const mo = moment(c), t = mo.rest.toLowerCase(), txt = saidText(mo.rest), rm = /\b(remove|delete|no more|no|without|hide|turn off|get rid of|take (off|out|away)|drop|don'?t want)\b/.test(t);
      if (!t.replace(/[^a-z0-9]/g, '') && mo.at != null) { if (patch.fx && patch.fx.length) { const f = patch.fx[patch.fx.length - 1]; if (f.at == null || f._d) { f.at = mo.at; f.each = mo.each; delete f._d; } } else pend = mo; continue; }
      const when = mo.at != null ? mo : pend; const col = color((t.match(new RegExp('\\b(' + Object.keys(COLOR).join('|') + ')\\b')) || [])[0]), pos = place(t);
      const capTalk = /\b(captions?|subtitles?|subs)\b/.test(t) || (/\b(font|words on (the )?screen)\b/.test(t)) || (lastCap && !SAY.some(([re]) => re.test(t)) && (col || /\b(bigger|smaller|larger|uppercase|lowercase)\b/.test(t)));
      if (capTalk) {
        const C = {}; if (rm && !/\b(shadow|highlight|uppercase)\b/.test(t)) { patch.captions = false; any = true; lastCap = false; continue; }
        const styleQ = t.replace(/\b(captions?|subtitles?|subs|make|the|bigger|smaller|larger|colou?r|top|bottom|middle|left|right|add|use|want|to|in|with|style|at|font|uppercase|lowercase|caps|all|change|like|give|me|my|please)\b/g, ' ').replace(new RegExp('\\b(' + Object.keys(COLOR).join('|') + ')\\b', 'g'), ' ').trim(); const cs = styleQ.length > 2 ? caption(styleQ) : null;
        if (cs) C.style = cs.id; if (col) C.accent = col; if (/\bbigger|larger|huge\b/.test(t)) C.size = '+'; else if (/\bsmaller|tiny\b/.test(t)) C.size = '-'; if (pos && pos.y != null) C.y = pos.y; if (pos && pos.x != null) C.side = pos.x < .5 ? 'left' : 'right'; if (/\b(uppercase|all caps|capital)/.test(t)) C.upper = true; else if (/\b(lowercase|small letters|sentence case)/.test(t)) C.upper = false; if (/\bbehind\b/.test(t)) C.behind = true;
        const nm = t.match(/\b(one|two|three|four|\d) words?( at a time)?\b/); if (nm) C.words = +(NUM[nm[1]] || nm[1]);
        if (Object.keys(C).length || /\b(add|show|turn on|want)\b/.test(t)) { patch.captions = Object.assign(patch.captions || {}, C); any = true; lastCap = true; continue; }
      }
      const qt = mo.rest.match(/["“]([^"”]+)["”]/), wantsCut = /^(?:.*\b)?(cut|remove|delete|skip|drop)\b/.test(t) && !/\b(sticker|caption|title|hook|text|card|effect)\b/.test(t);
      if (wantsCut && qt) { add('cut', qt[1]); any = true; continue; }
      const about = wantsCut && c.match(/\b(?:part|bit|line|sentence|section|thing)s? (?:about|where i (?:say|talk about|mention)|on|with)\s+(?:the )?(.+)$/i); if (about) { add('cut', { sentence: about[1].replace(/["“”]/g, '') }); any = true; continue; }
      if (/\b(bring back|restore|put back|undo the cut)\b/.test(t) && qt) { add('restore', qt[1]); any = true; continue; }
      const sd = t.match(/\b(whoosh|pop|click|ding|riser|boom|cash|camera shutter|shutter|typing|glitch) (sound|sfx|noise)\b|\bsound(?: effect)? (?:of )?(?:a )?(\w+)/); if (sd && !rm) { add('sounds', { name: sd[1] || sd[3], at: when ? when.at : 0, each: when && when.each }); any = true; pend = null; continue; }
      if (/\b(sound effects?|sfx)\b/.test(t)) { patch.sfx = !rm; any = true; continue; }
      if (rm && /\b(effects?|everything|all effects|graphics|cards?)\b/.test(t)) { patch.remove = (patch.remove || []).concat(/cards?|graphics/.test(t) ? ['beats'] : ['fx']); any = true; continue; }
      let hit = null; const st = G.RSAsk ? G.RSAsk.parse(mo.rest, { D: 30, presets: false }) : null;
      if (st && st.remove) { patch.remove = (patch.remove || []).concat(st.remove.all ? ['stickers'] : st.remove.keys.map(k => 'st-' + k)); any = true; continue; }
      if (st && st.stickers.length) for (const s of st.stickers) hit = { fx: 'st-' + s.key, set: s.fields };
      if (!hit) for (const [re, id, set] of SAY) if (re.test(t)) { hit = { fx: id, set: Object.assign({}, set) }; break; }
      if (hit && rm) { patch.remove = (patch.remove || []).concat([hit.fx]); if (hit.fx === 'punch-in') patch.zooms = 'off'; any = true; continue; }
      if (hit && hit.fx === 'progress-bar') { patch.progress = true; any = true; continue; }
      if (hit && hit.fx === 'punch-in' && (!when || /\b(more|less|fewer)\b/.test(t))) { patch.zooms = /\bmore\b/.test(t) ? 'more' : /\b(less|fewer)\b/.test(t) ? 'less' : 'auto'; any = true; continue; }
      if (!hit && /\b(add|put|show|use|want|give|need|insert)\b/.test(t)) { const e = effect(t.replace(/\b(add|put|show|use|want|give|need|insert|i|me)\b/g, ' ').replace(/["“][^"”]*["”]/g, ' ')); if (e && e.score >= .62) hit = { fx: e.id }; }
      if (hit) { const d = FX()[hit.fx]; hit.at = when ? when.at : isTrans(d) ? 'cuts' : whole(d) ? 'all' : 0; if (!when) hit._d = true; if (when && when.each) hit.each = true; if (when && when.dur) hit.dur = when.dur; if (txt.length && !Object.keys(hit.set || {}).length) hit.text = txt.length > 1 ? txt : txt[0]; if (col) hit.color = col; if (pos && !/\bbehind\b/.test(t)) hit.pos = pos; if (/\bbigger|huge\b/.test(t)) hit.size = 1.35; else if (/\bsmaller|tiny\b/.test(t)) hit.size = .7; add('fx', hit); any = true; pend = null; lastCap = false; continue; }
      const vibe = VIBE.find(([re]) => re.test(t)); if (vibe && !rm) { const v = JSON.parse(JSON.stringify(vibe[1])); for (const k in v) if (patch[k] === undefined) patch[k] = v[k]; any = true; continue; }
      left.push(c); lastCap = false;
    }
    (patch.fx || []).forEach(f => { delete f._d; }); return { patch: any ? patch : null, left };
  }
  G.RSUnderstand = { catalogue, capCatalogue, capStyles, sounds, effect, caption, sound, settings, coerce, color, place, phrase, local, hinglish, isTrans, whole, big, isCaption, needsFiles, CAP };
})(typeof window !== 'undefined' ? window : globalThis);
