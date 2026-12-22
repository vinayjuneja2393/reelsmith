/* Reelsmith — understands plain requests for stickers and presets, shared by Auto Edit and Stories.
   "Q&A sticker in the first 3 seconds", "add a poll at the end asking 'which one?' 'A' 'B'", "remove the stickers",
   "Sticky Note at 0:05", "countdown for Friday at the top". Returns what to add/remove; each page applies it. */
(function (G) {
  'use strict';
  const K = () => G.ReelKit, R = () => G.Reelsmith;
  /* aliases → sticker keys, most specific first. weak ones need an add-verb or the word "sticker" */
  const A = (re, key, weak) => ({ re, key, weak: !!weak });
  const ALIAS = [
    A(/\bq\s*(?:&|and|n)\s*a\s*(?:answer|reply)|\byou asked\b|\banswer(?:ing)? (?:a|the|your) question/, 'qa-answer'),
    A(/\bask me (?:anything )?pill\b/, 'ask-pill'),
    A(/\bq\s*(?:&|and|n)\s*a\b|\bqna\b|\bquestions? (?:box|sticker)\b|\bask me (?:anything|a question)\b/, 'question'),
    A(/\bpoll results?\b|\bpoll (?:with )?(?:percent|%|results)/, 'poll-result'),
    A(/\b(?:4|four)[- ]?options? poll\b|\bpoll (?:with )?(?:4|four) options\b|\bmultiple[- ]choice\b/, 'poll4'),
    A(/\byes\s*(?:\/|or)\s*no\b/, 'yesno'),
    A(/\bpoll\b/, 'poll'), A(/\bquiz\b|\btrivia\b/, 'quiz'), A(/\bemoji slider\b|\bslider\b/, 'slider'),
    A(/\bcount ?down\b/, 'countdown'), A(/\badd yours\b/, 'addyours'),
    A(/\bdm (?:me )?(?:keyword|sticker)\b|\bkeyword sticker\b|\bdm me\b/, 'dm'),
    A(/\blink sticker\b|\blink\b/, 'link', true), A(/\bmention\b/, 'mention', true), A(/\bhashtag\b/, 'hashtag', true), A(/\blocation\b/, 'location', true),
    A(/\bmusic sticker\b|\bsong sticker\b|\bnow playing\b/, 'music'), A(/\btime sticker\b|\bclock sticker\b/, 'time'),
    A(/\bcomment (?:reply|bubble|sticker)\b|\breply to (?:a |the )?comment\b|\breplying to\b/, 'reply'),
    A(/\b(?:quick )?reactions?\b|\bemoji (?:bar|reactions?)\b/, 'reactions', true),
    A(/\bfollow (?:button|card|sticker)\b|\bsubscribe\b/, 'follow'), A(/\bfollow\b/, 'follow', true),
    A(/\blike (?:heart|button|sticker)\b|\bheart (?:sticker|pop)\b|\bdouble[- ]tap\b/, 'like'),
    A(/\bpinned comment\b/, 'pinned'), A(/\bviews? (?:count|counter|sticker)\b/, 'views'), A(/\bviews\b/, 'views', true),
    A(/\bsave (?:this|sticker|for later)\b|\bbookmark\b/, 'save'), A(/\bsend (?:this )?to a friend\b|\bshare (?:sticker|this)\b/, 'share'),
    A(/\bpart (?:\d+|one|two|three)\b|\bseries tag\b/, 'part'), A(/\bcollab\b/, 'collab'), A(/\bwatch (?:till|until|to) the end\b/, 'watch'),
    A(/\bproduct\b|\bshop(?:ping)? tag\b/, 'product', true), A(/\breminder\b|\bremind me\b|\bnotify me\b/, 'remind'),
    A(/\bstory (?:top )?bar\b|\bprogress bars? at the top\b/, 'storybar'), A(/\bstory ring\b|\bring avatar\b/, 'ring'), A(/\bhighlight (?:circle|cover)\b/, 'highlight'),
    A(/\bnote bubble\b/, 'note'), A(/\btyping(?: dots)?\b/, 'typing', true), A(/\bvoice (?:note|message)\b/, 'voice'), A(/\b(?:send )?message bar\b|\breply bar\b/, 'replybar'),
    A(/\bclose friends\b/, 'closefriends'), A(/\bprofile card\b/, 'profile'), A(/\bweather\b|\btemperature\b/, 'weather'), A(/\byour turn\b|\bnominate\b/, 'nominate'),
    A(/\bnew post\b/, 'newpost'), A(/\bpro tip\b/, 'tip'), A(/\bmyth\b/, 'mythfact'), A(/\bstat(?:s|istic)?(?: card)?\b|\bnumber card\b/, 'stat'),
    A(/\bnotification\b/, 'notification'), A(/\bchecklist\b/, 'checklist'), A(/\brating\b|\bstar rating\b/, 'rating'), A(/\bsticky note sticker\b/, 'sticky'),
    A(/\bspeech bubble\b/, 'speech'), A(/\btimer\b/, 'timer'), A(/\bprice tag\b/, 'price'), A(/\b(?:cta|call to action) button\b/, 'button'), A(/\bswipe up\b/, 'swipe'),
    A(/\btap here\b/, 'tap'), A(/\blive badge\b/, 'badge'), A(/\bquote\b/, 'quote', true), A(/\bbefore (?:and |\/ ?|& ?)?after\b/, 'beforeafter'),
    A(/\bchat bubbles?\b|\bimessage\b|\btext messages?\b/, 'imessage'), A(/\bpost card\b|\btweet\b/, 'tweet'), A(/\bcalendar\b/, 'date'),
    A(/\bemoji\b/, 'emoji', true), A(/\barrow\b/, 'arrow', true), A(/\bcircle doodle\b/, 'circle'), A(/\bburst badge\b/, 'burst'),
  ];
  const ADDV = /\b(add|put|show|insert|place|give|include|want|need|stick|drop in|throw in|use|with)\b/;
  const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
  const norm = t => String(t || '').toLowerCase().replace(/[’']/g, "'").replace(/\b1st\b/g, 'first').replace(/\blast\b/g, 'last')
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty)\b(?=\s*(?:s\b|sec|secs|seconds?))/g, m => NUMW[m]);
  const secs = s => { s = String(s).trim(); const m = /^(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(s); return m ? +m[1] * 60 + +m[2] : parseFloat(s); };
  /* when: returns {start, end} or {start, len} or null */
  function when(t, D) {
    let m; const S = '(?:s|sec|secs|seconds?)?';
    if (/\b(whole|entire|full) (video|reel|thing|clip)\b|\bthroughout\b|\ball the way\b/.test(t)) return { start: 0, end: D || 9999 };
    if ((m = t.match(new RegExp(`\\b(?:from|between)\\s*(\\d+(?::\\d+)?(?:\\.\\d+)?)\\s*${S}\\s*(?:to|and|-|–|till|until)\\s*(\\d+(?::\\d+)?(?:\\.\\d+)?)\\s*${S}`)))) return { start: secs(m[1]), end: secs(m[2]) };
    if ((m = t.match(/\b(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(?:s|sec|secs|seconds)\b/))) return { start: +m[1], end: +m[2] };
    if ((m = t.match(/\b(?:very )?first\s*(\d+(?:\.\d+)?)\s*(?:s|sec|secs|seconds?)\b/))) return { start: 0, end: +m[1] };
    if ((m = t.match(/\blast\s*(\d+(?:\.\d+)?)\s*(?:s|sec|secs|seconds?)\b/))) return { start: Math.max(0, (D || 0) - +m[1]), end: D || +m[1], fromEnd: +m[1] };
    if ((m = t.match(/\bat\s*(\d+:\d{1,2}(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:s|sec|secs|seconds?)\b)/))) { const len = (m = t.match(/\bfor\s*(\d+(?:\.\d+)?)\s*(?:s|sec|secs|seconds?)\b/)) ? +m[1] : 3; const at = secs(t.match(/\bat\s*(\d+:\d{1,2}(?:\.\d+)?|\d+(?:\.\d+)?)/)[1]); return { start: at, end: at + len }; }
    const len = (m = t.match(/\bfor\s*(\d+(?:\.\d+)?)\s*(?:s|sec|secs|seconds?)\b/)) ? +m[1] : null;
    if (/\b(at|near|by|towards?) the (very )?end\b|\bending\b|\boutro\b|\bend of (the )?(video|reel)\b|\bat the end\b/.test(t)) { const l = len || 3.5; return { start: Math.max(0, (D || l) - l), end: D || l, fromEnd: l }; }
    if (/\b(middle|halfway|half way)\b/.test(t) && !/\b(middle|centre|center) of the (screen|frame)\b/.test(t)) { const l = len || 3; return { start: Math.max(0, (D || 6) / 2 - l / 2), end: (D || 6) / 2 + l / 2 }; }
    if (/\b(at the (very )?(start|beginning)|intro|opening|first seconds?|right away|straight away)\b/.test(t)) return { start: 0, end: len || 3 };
    if (len) return { start: null, len };
    return null;
  }
  function where(t) {
    const o = {}; if (/\b(top|upper|above my head|higher)\b/.test(t)) o.y = .2; else if (/\b(bottom|lower|below)\b/.test(t)) o.y = .8; else if (/\b(middle|centre|center) of the (screen|frame)\b|\bcent(?:er|re)d?\b/.test(t)) o.y = .5;
    if (/\bleft\b/.test(t)) o.x = .3; else if (/\bright\b/.test(t) && !/\bright away\b/.test(t)) o.x = .7; return o;
  }
  const quoted = raw => { const out = []; const re = /["“”]([^"“”]+)["“”]|'([^']{2,})'|‘([^’]+)’/g; let m; while ((m = re.exec(raw))) out.push((m[1] || m[2] || m[3]).trim()); return out; };
  function saying(raw) { const m = raw.match(/\b(?:saying|that says|which says|says|asking|with the (?:text|question|words?)|reading|titled|called)\s*:?\s*(.+?)(?=\s+(?:at|from|in the|for|on the|between|and put|top|bottom)\b|[.!?]?$)/i); return m ? m[1].replace(/^["“'‘]|["”'’]$/g, '').trim() : null; }
  /* the fields to fill from quoted or "saying …" text, in order */
  function fill(key, raw) {
    const d = K() && K().STICKERS[key]; if (!d) return {}; const q = quoted(raw), out = {};
    let vals = q.length ? q : []; if (!vals.length) { const s = saying(raw); if (s) vals = s.split(/\s*[\/|]\s*/).filter(Boolean); }
    if (!vals.length && /^(poll|poll4|yesno)$/.test(key)) { const m = raw.match(/\bpoll\b[^:]*:\s*(.+)$/i); if (m) vals = m[1].split(/\s*[\/|]\s*/).filter(Boolean); }
    const textFields = d.fields.filter(f => !Array.isArray(f[3])).map(f => f[0]); vals.slice(0, textFields.length).forEach((v, i) => out[textFields[i]] = v);
    return out;
  }
  function stickerKeys(t, skipNames) {
    const hits = [], sticker = /\bstickers?\b/.test(t), add = ADDV.test(t);
    let rest = t;
    for (const a of ALIAS) { const m = rest.match(a.re); if (!m) continue; if (a.weak && !sticker && !add) continue; if (!hits.includes(a.key)) hits.push(a.key); rest = rest.replace(a.re, ' '); }
    /* a sticker's own name counts only with "sticker" or an add-verb, and never when it is a preset's name (unless you say sticker) */
    if (!hits.length && K() && (sticker || add)) for (const d of Object.values(K().STICKERS)) for (const n of [d.name, d.aka]) { const nm = String(n || '').toLowerCase(); if (nm.length >= 5 && t.includes(nm) && (sticker || !skipNames.has(nm))) { if (!hits.includes(d.key)) hits.push(d.key); break; } }
    return hits;
  }
  function presetHits(t) {
    const Rs = R(); if (!Rs || !Rs.FX) return []; const out = [];
    for (const [id, d] of Object.entries(Rs.FX)) { if (d.cat !== 'Preset' || d.kind === 'VFX' && !/\b(blur|zoom|lock)\b/.test(t)) continue; for (const n of [d.name, d.aka]) { const nm = String(n || '').toLowerCase(); if (nm.length >= 4 && new RegExp('\\b' + nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t)) { out.push(id); break; } } }   /* plain name or the old one */
    return out;
  }
  /* parse one request. ctx: { D (length in seconds), stickers: true/false, presets: true/false } */
  function parse(raw, ctx = {}) {
    const t = norm(raw), res = { stickers: [], presets: [], remove: null, any: false };
    const rm = /\b(remove|delete|clear|drop|take (?:off|out|away)|get rid of|no more|without|hide)\b/.test(t);
    const pre0 = ctx.presets === false ? [] : presetHits(t), preNames = new Set(pre0.map(id => R().FX[id].name.toLowerCase()));
    const keys = ctx.stickers === false ? [] : stickerKeys(t, preNames);
    if (rm && (/\b(all )?(the )?stickers?\b/.test(t) || keys.length)) { res.remove = { all: !keys.length || /\ball\b/.test(t), keys }; res.any = true; return res; }
    const tm = when(t, ctx.D), pos = where(t);
    keys.forEach((key, i) => { const fields = i === 0 ? fill(key, raw) : {}; res.stickers.push({ key, fields, pos, time: tm }); });
    const pre = pre0.filter(id => !keys.some(k => K().STICKERS[k] && K().STICKERS[k].name.toLowerCase() === R().FX[id].name.toLowerCase()));
    pre.forEach(id => res.presets.push({ type: id, time: tm, pos }));
    res.any = !!(res.stickers.length || res.presets.length);
    return res;
  }
  /* a span on a timeline of length D */
  function span(time, D, defLen = 3, defStart = .25) {
    let s = defStart, e = defStart + defLen;
    if (time) { if (time.start != null) s = time.start; if (time.end != null) e = time.end; else e = s + (time.len || defLen); if (time.start == null && time.len) e = s + time.len; }
    if (D) { s = Math.max(0, Math.min(s, Math.max(0, D - .4))); e = Math.max(s + .4, Math.min(e, D)); }
    return { start: +s.toFixed(2), end: +e.toFixed(2) };
  }
  const label = key => (K() && K().STICKERS[key] ? K().STICKERS[key].name : key);
  const fmt = s => { s = Math.max(0, s); const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`; };
  const EXAMPLES = ['Q&A sticker in the first 3 seconds', 'poll at the end: Which one? / Option A / Option B', 'add a countdown at the top saying "Launch Friday"', 'emoji slider at 0:05', 'follow card for the last 4 seconds', 'remove the stickers'];
  G.RSAsk = { _when: t => when(norm(t), 0), parse, span, label, fmt, EXAMPLES, ALIAS };
})(typeof window !== 'undefined' ? window : globalThis);
