/* Claude for Auto Edit.
   Inside Claude, the page asks Claude directly (the viewer's own Claude account) for an edit plan, the way a top
   short-form editor works: cut hard → hook → beats with graphics, sound and music. The plan is checked here and
   applied by AUTOEDIT.applyPlan, so the preview plays the real edit straight away.
   Anywhere else (e.g. a Vercel copy) there is no Claude on the page: brief() gives a text to paste into any Claude
   chat, and a plan pasted back into the chat box is applied the same way. */
(function () {
  'use strict';
  const AE = () => window.AUTOEDIT;
  const U = () => window.RSUnderstand;

  let sampleP = null, VIA = null;
  function native() {
    if (sampleP) return sampleP;
    const get = () => (window.claude && typeof window.claude.use === 'function') ? Promise.resolve(window.claude.use('sample')).catch(() => null) : null;
    const p = get(); if (p) return (sampleP = p);
    // Claude may attach itself to the page a moment after these scripts run — look again for a few seconds
    return (sampleP = new Promise(res => { let n = 0; const t = setInterval(() => { const q = get(); if (q || ++n > 40) { clearInterval(t); if (q) q.then(res, () => res(null)); else res(null); } }, 100); }));   // looked once: the answer is kept
  }
  native();
  // inside claude.ai: the viewer's Claude account. Anywhere else: Claude Code on this computer, when its launcher is running (bridge.js)
  async function sample() {
    const A = window.AIConnect, eng = A ? A.planEngine() : 'claude';
    if (!eng) {                                 // an AI with your own key (or Ollama): use it, or nothing until it's set up
      if (await A.ready()) { VIA = 'ai'; return (msgs, opts) => A.complete(msgs, opts); }
      VIA = null; return null;
    }
    if (eng === 'claude') { const n = await native(); if (n) { VIA = 'claude'; return n; } }
    if (window.RSBridge && await window.RSBridge.ready(eng).catch(() => false)) { VIA = 'bridge'; return window.RSBridge.sampler(eng); }
    VIA = null; return null;
  }

  /* ---------- what the AI reads ---------- */
  const RULES = `You are the video editor inside Reelsmith. The creator talks to you like a person talks to their editor: casual, short, typos, slang, swearing, Hindi, Hinglish, half sentences. They never need to know effect names. You work out what they mean and send back the changes; the app applies them to the real video at once.

HOW TO UNDERSTAND THEM
- Do exactly what they ask, all of it. A message often holds several requests; handle every one.
- Do ONLY what they ask when they ask for a specific change. Don't restyle, re-cut or add things they didn't mention.
- When the ask is open ("make my reel", "make it good", "edit kar de") build a complete, tasteful edit yourself.
- Vague or emotional words are real instructions. "boring" = more pace, zooms and a graphic or two. "too much" = remove the extras. "cheap / cringe" = calmer effects, cleaner captions. "premium / classy" = few effects, clean or serif captions, soft music. "viral / crazy" = fast cuts, bold captions, zooms, sounds. "nothing is happening here" = add something at that moment.
- Describe-it words map to the closest effect in the catalogue: "screen shakes" → impact-shake, "old tape look" → vhs, "blur the room" → vx-bg-blur, "my name comes up" → lower-third. Pick the closest one instead of asking.
- "it", "that", "this one", "the last thing" refer to what was changed most recently (see RECENT CHAT and THE EDIT NOW). "not like that" / "wrong" means your last change missed: fix that one, differently.
- "when I say X" → put it on the word X in the transcript. The transcript was made by a machine, so match by sound and meaning when the spelling differs.
- Never ask a question back unless nothing at all can be done. Make the best guess, do it, and say in "reply" what you chose.
- If they only ask something or chat, send only "reply".
- If something really can't be done here (for example adding photos, B-roll, AI voices, or a song they name), do the rest and say so plainly in "reply". Never claim something you didn't put in the JSON.

WHAT YOU SEND: one JSON object. Include ONLY the keys that change. Everything you leave out stays exactly as it is.
"reply": 1–3 short plain sentences, in the creator's own language and script (Hinglish if they wrote Hinglish): what you did.
"fresh": true only when they want to start over or want a completely different edit. It clears cuts, effects, graphics and sounds first.
"cut": more words to remove, as [clip, fromWord, toWord] (inclusive) or the exact spoken phrase as a string. Adds to the cuts already made. Never leave half a sentence.
"restore": words to bring back, same format. "drop"/"undrop": whole clips, by number.
"length": target seconds. YOU choose what goes: also send "cut" for the weakest sentences until the kept speech fits. 0 = no limit.
"pauses": longest silence kept, 0.12 (very tight) to 1.4 (natural). "fillers"/"falseStarts": true = remove ums / repeated starts.
"hook": the opening title. A string (5 words or fewer, from their strongest line, or their exact words), or false for none.
"captions": false, or {"style": id from CAPTION STYLES, "accent": colour of the spoken word, "color": text colour, "size": 0.6–1.8 (1 = normal), "y": 0.1 top … 0.72 lower … 0.9 bottom, "upper": true/false, "side": "left|center|right", "words": how many at a time, "behind": true}. Send only the parts that change.
"fx": effects to add or change. Each: {"fx": id from EFFECTS, "at": when, "dur": seconds, "text": the words on it, "set": {its own settings from the {…} list}, "color", "textColor", "size": 0.5–2 (1 = normal), "pos": "top|upper|middle|lower|bottom" plus "left|right", "behind": true, "sound": a sound name or "none", "hideCaptions": true}. To change one that exists, send its "id" and only the new parts. No id = add a new one.
"beats": clean text cards, added or changed the same way (with "id"): {"at", "g": "stat|list|title|quote|behind|none", "big": "3X", "text", "items": [..], "sfx": "whoosh|pop|click|ding|riser|boom|tick|none", "zoom": true}. stat = a number they say; list = 3+ things they list.
"zooms": automatic zoom-ins on strong words: "off", "less", "auto" or "more". For zooms at exact moments use fx punch-in there, and set zooms "off" if they want only those.
"sounds": [{"name": from SOUNDS, "at": when, "volume": 0.1–1}]. "sfx": false turns all sound effects off, true on.
"remove": ids to take out (like "f2", "b1", "s1"), an effect id for every one of that kind, or "fx", "beats", "stickers", "sounds" for all of them.
"music": false, or {"mood": "upbeat|chill|cinematic|hype|corporate", "volume": 0.05–0.5}. It is made by the app; a named song isn't possible.
"voice": {"clean": true} removes background noise. "aspect": "9:16", "4:5", "1:1" or "16:9". "progress": true/false for a progress bar.
"look": style of cards and hook: {"mode": "lofi" (cards over the speaker) | "hifi" (full-screen cards) | "showcase" (moving type), "variant": "clean|paper|depth|receipt"}. "brand": {"acc": accent, "bg", "fg" as #RRGGBB, "head"/"body": "Anton|Serif|Poppins|Montserrat|Mono|Inter"}.

WHEN ("at"): [clip, wordNumber] is the most exact, use it whenever something belongs to a word. Also: "the spoken words" as a string; add "each": true for every time they are said; a number = seconds in the finished video; "start"; "end"; "all" = whole video; transitions can use "cuts" (every cut) or "clips" (where one clip changes to the next). "to": same format, for where it ends (instead of "dur").

TASTE
- Words on screen come from what they said (tightened) or their exact text, kept exactly as written. Never invent facts, names, numbers, prices or handles. If a sticker needs something you don't know (a handle, a price), leave that part "".
- One big thing at a time: don't overlap two titles or cards, and don't cover the captions; use "pos" or "hideCaptions".
- In an open edit: hook, then something every 3–5 seconds, 3–6 effects per 30 seconds, not the same one twice in a row.

EXAMPLES (word numbers are only examples)
"captions yellow kar aur thode bade" → {"captions":{"accent":"#FFD60A","size":1.25},"reply":"Captions yellow aur bade kar diye."}
"zoom in every time i say money and shake it when i say broke" → {"fx":[{"fx":"punch-in","at":"money","each":true},{"fx":"impact-shake","at":"broke"}],"reply":"Zooms on every “money”, and a shake on “broke”."}
"the start is so boring yaar" → {"hook":"NOBODY TELLS YOU THIS","fx":[{"fx":"slow-push","at":0,"dur":3},{"fx":"behind-me","at":[0,3],"text":"THE TRUTH","hideCaptions":true}],"cut":[[0,0,4]],"reply":"Tightened the opening: straight into your strongest line, with a slow zoom and big words behind you."}
"remove that poll, and make the whole thing look like an old tape" → {"remove":["st-poll"],"fx":[{"fx":"vhs","at":"all"}],"reply":"Poll gone, old tape look on the whole video."}
"cut the part about pricing" → {"cut":[[0,48,77]],"reply":"Cut the pricing part."}`;

  function kitText() {
    const u = U(); return `EFFECTS (id: what you see {its own settings}; [list] = send an array)\n${u.catalogue()}\n\nCAPTION STYLES\n${u.capCatalogue()}\n\nSOUNDS\n${u.sounds().join(', ')}`;
  }
  function chatText() { const c = (AE().P.chat || []).slice(-9, -1).filter(m => m.text); return c.length ? 'RECENT CHAT\n' + c.map(m => (m.who === 'you' ? 'Creator: ' : 'You: ') + String(m.text).slice(0, 400)).join('\n') + '\n\n' : ''; }
  function brief(ask) {
    return `${RULES}\n\n${kitText()}\n\nTHE EDIT NOW\n${AE().describe()}\n\n${chatText()}THE CREATOR JUST SAID\n${String(ask || '').trim() || 'Make my reel.'}\n\nReturn ONLY the JSON object, no markdown.`;
  }

  /* ---------- reading what comes back ---------- */
  function parseJSON(t) {
    if (t && typeof t === 'object') return t; let s = String(t || '').replace(/```(?:json)?/gi, ''); const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) throw fail('no_plan'); s = s.slice(a, b + 1);
    try { return JSON.parse(s); } catch (e) {} // small slips models make: comments, trailing commas, curly quotes as delimiters
    try { return JSON.parse(s.replace(/^\s*\/\/.*$/gm, '').replace(/,\s*([}\]])/g, '$1')); } catch (e) { throw fail('no_plan'); }
  }
  function fail(code) { const e = new Error('The AI’s answer didn’t come through properly'); e.code = code; return e; }
  const KEYS = ['reply', 'fresh', 'cut', 'restore', 'drop', 'undrop', 'length', 'pauses', 'fillers', 'falseStarts', 'hook', 'captions', 'fx', 'beats', 'zooms', 'sounds', 'sfx', 'remove', 'music', 'voice', 'aspect', 'progress', 'look', 'brand'];
  /* older or looser shapes are welcome too */
  function tidy(raw) {
    if (Array.isArray(raw)) raw = { fx: raw }; const o = {}; for (const k of KEYS) if (raw[k] !== undefined && raw[k] !== null) o[k] = raw[k];
    for (const k of ['cut', 'restore', 'fx', 'beats', 'sounds', 'remove', 'drop', 'undrop']) if (o[k] !== undefined && !Array.isArray(o[k])) o[k] = [o[k]];
    for (const k of ['cut', 'restore']) if (o[k] && o[k].length === 3 && o[k].every(Number.isFinite)) o[k] = [o[k]];
    if ((raw.mode || raw.variant) && !o.look) o.look = { mode: raw.mode, variant: raw.variant }; if (raw.effects && !o.fx) o.fx = [].concat(raw.effects); if (raw.why && !o.reply) o.reply = [].concat(raw.why).join(' ');
    if (typeof o.reply !== 'string') o.reply = o.reply ? String(o.reply) : ''; return o;
  }
  function looksLikePlan(text) { const s = String(text || '').trim().replace(/^```(?:json)?\s*/i, ''); if (!s.startsWith('{')) return false; try { const o = parseJSON(s); return KEYS.some(k => o[k] !== undefined); } catch (e) { return false; } }

  /* ---------- one turn ---------- */
  async function talk(content, onText) {
    const s = await sample(); if (!s) { const e = new Error((window.AIConnect ? window.AIConnect.selected.short : 'Claude') + ' isn’t connected yet'); e.code = 'unavailable'; throw e; }
    let partial = ''; const r = await s([{ role: 'user', content }], { modelTier: 'complex', cache: false, onText: e => { partial = e.text || ''; if (onText) onText(partial); } });
    return (r && r.text) || partial;
  }
  async function ask(text, onText) {
    if (window.ReelSounds && window.ReelSounds.ready) await Promise.race([window.ReelSounds.ready, new Promise(r => setTimeout(r, 3000))]);
    const b = brief(text); let t = await talk(b, onText);
    try { return tidy(parseJSON(t)); } catch (e) { if (e.code !== 'no_plan') throw e; }
    if (t.trim() && !t.includes('{')) return { reply: t.trim().slice(0, 900) };   // it just answered in words
    t = await talk(b + '\n\nYour last answer was not valid JSON. Send the same edit again as one valid JSON object, nothing else.', onText); return tidy(parseJSON(t));
  }
  /* the app tried the edit and some parts didn't fit: let the AI correct just those */
  async function repair(text, problems, onText) {
    const t = await talk(`${RULES}\n\n${kitText()}\n\nTHE EDIT NOW (your changes are already in it)\n${AE().describe()}\n\nTHE CREATOR SAID\n${text}\n\nTHESE PARTS OF YOUR EDIT DIDN’T WORK\n${problems.map(p => '- ' + p).join('\n')}\n\nSend one JSON object with ONLY the corrected parts (don’t repeat what already worked, use "id" to change something that exists). Leave out "reply".`, onText);
    return tidy(parseJSON(t));
  }
  function usePasted(text) { return tidy(parseJSON(text)); }

  // why Claude isn't reachable: 'runtime' = this copy isn't running inside Claude; 'declined' = inside Claude but not allowed / signed out
  async function why() { const ok = await sample(); if (ok) return 'ok'; if (window.AIConnect && !window.AIConnect.planEngine()) return (window.AIConnect.selected.local || await window.AIConnect.relay()) ? 'setup' : 'norelay'; return (window.claude && typeof window.claude.use === 'function') ? 'declined' : 'runtime'; }
  window.ClaudeEdit = { available: async () => !!(await sample()), via: () => VIA, why, ask, repair, brief, tidy, parseJSON, looksLikePlan, usePasted };
})();
