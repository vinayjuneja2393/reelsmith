/* Claude for Auto Edit.
   Inside Claude, the page asks Claude directly (the viewer's own Claude account) for an edit plan, the way a top
   short-form editor works: cut hard → hook → beats with graphics, sound and music. The plan is checked here and
   applied by AUTOEDIT.applyPlan, so the preview plays the real edit straight away.
   Anywhere else (e.g. a Vercel copy) there is no Claude on the page: brief() gives a text to paste into any Claude
   chat, and a plan pasted back into the chat box is applied the same way. */
(function () {
  'use strict';
  const AE = () => window.AUTOEDIT;
  const G = ['none', 'title', 'stat', 'list', 'quote', 'behind', 'mg'];
  const SFX = ['none', 'whoosh', 'pop', 'click', 'ding', 'riser', 'boom', 'tick'];
  const MOODS = ['upbeat', 'chill', 'cinematic', 'hype', 'corporate', 'none'];
  const FONTS = ['Anton', 'Serif', 'Poppins', 'Montserrat', 'Mono', 'Inter'];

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

  const DEF = () => ({ msgs: [], plan: null, why: [], sig: '' });
  function st() { const P = AE().P; if (!P.claudeEdit || typeof P.claudeEdit !== 'object') P.claudeEdit = DEF(); const d = DEF(); for (const k in d) if (P.claudeEdit[k] === undefined) P.claudeEdit[k] = d[k]; return P.claudeEdit; }
  const sig = () => AE().P.clips.map(c => c.id + ':' + (c.words ? c.words.length : 'x') + (c.backdrop ? 'b' : '')).join('|');

  /* ---------- what Claude reads ---------- */
  function transcript() {
    const P = AE().P, out = [];
    P.clips.forEach((c, k) => {
      if (c.type !== 'video' || c.backdrop) return; const ws = c.words || [];
      out.push(`## clip ${k} · ${(c.dur || 0).toFixed(1)}s · ${ws.length} words`);
      let line = [], t0 = null;
      ws.forEach((w, i) => { if (t0 == null) t0 = w.s; line.push(`${i}:${w.w}`); if (line.length >= 14 || /[.?!]$/.test(w.w) || i === ws.length - 1) { out.push(`[${t0.toFixed(2)}s] ${line.join(' ')}`); line = []; t0 = null; } });
      if (!ws.length) out.push('(no speech found)');
    });
    return out.join('\n');
  }
  function cutsNow() {   // word cuts currently in the edit (from Claude's last plan or clicks in the transcript)
    const P = AE().P, out = [];
    P.clips.forEach((c, k) => { const m = P.manual[c.id] || {}; let a = -1; (c.words || []).forEach((w, i) => { const on = m[i] === true; if (on && a < 0) a = i; if ((!on || i === c.words.length - 1) && a >= 0) { out.push([k, a, on ? i : i - 1]); a = -1; } }); });
    return out;
  }
  function brief(ask) {
    const P = AE().P, b = P.studio && P.studio.brand, s = P.s;
    return `You are the editor of a vertical (9:16) talking-head reel for Instagram, made in the Reelsmith editor. You write the edit plan; the app executes it exactly and the creator watches it straight away.

HOW TO EDIT
1. Cut hard. Remove false starts, restarted sentences, repeated takes (keep the best, usually the last complete one) and lines that don't serve the point. Cuts are word ranges [clip, fromWord, toWord], inclusive, using the word numbers in the transcript. Drop a whole clip with "drop" when it is a duplicate take or unusable. Never leave a sentence half-cut. The app already removes pauses longer than ${(s.maxPause || .35).toFixed(2)}s${s.fillers ? ' and ums/uhs' : ''} by itself, so don't spend cuts on those.
2. If the creator gives a length, also cut the least important sentences until the kept speech is close to it.
3. Hook: at most 5 words, from the speaker's strongest line (or the creator's exact words if they give one). A bold claim or a curiosity gap. With look "depth" the hook shows as giant words behind the speaker, so keep it to 1–3 words. Use false only if the creator asks for no hook.
4. Graphics ("beats"): only where they add meaning, at most one every 4 seconds, usually 3–6 per 30 seconds.
   - "stat": a number or result. Give "big" (like "3X", "$12k", "90%") and "text" (a short label).
   - "list": 3+ items that are said. Give "items" (3–5, each 4 words or fewer).
   - "title": the key idea in 7 words or fewer. "quote": a memorable sentence of 14 words or fewer.
   - "behind": 1–3 giant words behind the speaker (look "depth" only).
   - "mg": kinetic type, mainly for "showcase".
   - Text on graphics comes from the speaker's words (tightened) or the creator's exact text. Never invent facts or numbers. Keep text the creator gives exactly as written.
   - "at" is [clip, wordNumber] of the first word of the sentence the graphic belongs to; that word must stay in the edit.
5. Sound: "sfx" per graphic, one of ${SFX.join(', ')}. Whoosh for cards, pop or click for small things, boom for a big reveal, ding for a result.
6. "zoom": true on 2–4 emphasis lines per minute (a punch-in).
7. Style: "mode" is "lofi" (selfie style: word captions and cards over the speaker), "hifi" (produced: full-screen data cards) or "showcase" (kinetic type and transitions, for demos and launches). "variant" is "clean", "paper", "depth" or "receipt". Pick what fits the ask.
8. Music: "music.mood" is one of ${MOODS.join(', ')}; "musicVolume" 0.12–0.3 (lower under serious talk).
9. "brand": only if the creator asks for colours or fonts. Fonts: ${FONTS.join(', ')}. Colours #RRGGBB (head, body, bg, fg, acc, acc2).
10. "why": 3–5 short, plain sentences telling the creator what you did and why.

Return ONLY one JSON object, no markdown, in this shape:
{"name":"short-file-name","mode":"lofi","variant":"clean","hook":"5 WORDS MAX","cut":[[0,0,3]],"drop":[],"beats":[{"at":[0,12],"g":"stat","big":"3X","text":"more leads","sfx":"whoosh","zoom":false}],"music":{"mood":"upbeat"},"musicVolume":0.2,"brand":null,"why":["..."]}

WHAT THE CREATOR WANTS
${String(ask || '').trim() || 'A strong, clean, engaging reel.'}
Current brand: ${b ? `${b.head}/${b.body}, background ${b.bg}, text ${b.fg}, accent ${b.acc}` : 'default'}

TRANSCRIPT (wordNumber:word, start times in seconds)
${transcript()}`;
  }
  function revision(ask) {
    const S = st(), A = AE(), p = A.plan();
    const beats = (p.beats || []).map(b => ({ at: b.s.toFixed(1) + 's', g: b.g, text: b.text })).slice(0, 40);
    return `Change the edit: ${String(ask).trim()}

Right now: ${p.D.toFixed(1)}s long. Cuts in the edit (keep them unless the change says otherwise): ${JSON.stringify(cutsNow())}. Beats as built: ${JSON.stringify(beats)}.
Return the whole updated plan as one JSON object in the same shape. "cut" replaces all cuts, so include the ones to keep.`;
  }

  /* ---------- check what comes back ---------- */
  function parseJSON(t) {
    if (t && typeof t === 'object') return t; const s = String(t || ''); const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('The AI didn’t send back a plan — try again'); return JSON.parse(s.slice(a, b + 1));
  }
  function looksLikePlan(text) { const s = String(text || '').trim().replace(/^```(?:json)?\s*/i, ''); if (!s.startsWith('{')) return false; try { const o = parseJSON(s); return !!(o && (o.beats || o.cut || o.hook !== undefined)); } catch (e) { return false; } }
  function clean(raw) {
    const P = AE().P, n = P.clips.length, W = k => (P.clips[k] && P.clips[k].words || []).length;
    const int = v => Number.isFinite(+v) ? Math.round(+v) : -1, okAt = at => Array.isArray(at) && int(at[0]) >= 0 && int(at[0]) < n && int(at[1]) >= 0 && int(at[1]) < W(int(at[0]));
    const o = {};
    o.name = String(raw.name || P.name || 'reel').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'reel';
    o.mode = ['lofi', 'hifi', 'showcase'].includes(raw.mode) ? raw.mode : 'lofi';
    o.variant = ['clean', 'paper', 'depth', 'receipt'].includes(raw.variant) ? raw.variant : 'clean';
    o.hook = raw.hook === false ? false : String(raw.hook || '').trim().split(/\s+/).slice(0, 6).join(' ').slice(0, 48) || false;
    o.cut = (Array.isArray(raw.cut) ? raw.cut : []).map(r => Array.isArray(r) ? r.map(int) : null).filter(r => r && r[0] >= 0 && r[0] < n && r[1] >= 0 && r[2] >= r[1] && r[1] < W(r[0])).map(r => [r[0], r[1], Math.min(r[2], W(r[0]) - 1)]);
    const vids = P.clips.map((c, k) => c.type === 'video' && !c.backdrop ? k : -1).filter(k => k >= 0);
    o.drop = (Array.isArray(raw.drop) ? raw.drop : []).map(int).filter(k => vids.includes(k)); if (o.drop.length >= vids.length) o.drop = [];
    const cutSet = new Set(); o.cut.forEach(([k, a, b]) => { for (let i = a; i <= b; i++) cutSet.add(k + ':' + i); });
    let lastK = -1, lastT = -9; o.beats = [];
    (Array.isArray(raw.beats) ? raw.beats : []).filter(b => b && okAt(b.at)).map(b => ({ at: [int(b.at[0]), int(b.at[1])], b })).sort((x, y) => x.at[0] - y.at[0] || x.at[1] - y.at[1]).forEach(({ at, b }) => {
      if (o.drop.includes(at[0])) return; let w = at[1]; while (cutSet.has(at[0] + ':' + w) && w < W(at[0]) - 1) w++; if (cutSet.has(at[0] + ':' + w)) return;
      const t = (P.clips[at[0]].words[w] || {}).s || 0; if (at[0] === lastK && t - lastT < 2.5) return; lastK = at[0]; lastT = t;
      const v = { at: [at[0], w], g: G.includes(b.g) ? b.g : 'title' };
      if (v.g === 'behind' && o.variant !== 'depth') v.g = 'title';
      if (b.text) v.text = String(b.text).slice(0, 90); if (b.big) v.big = String(b.big).slice(0, 10);
      if (Array.isArray(b.items)) v.items = b.items.map(x => String(x).slice(0, 32)).filter(Boolean).slice(0, 5);
      if (SFX.includes(b.sfx)) v.sfx = b.sfx; if (b.zoom === true) v.zoom = true; o.beats.push(v);
    });
    const mood = raw.music && raw.music.mood; o.music = { mood: MOODS.includes(mood) ? mood : 'chill' };
    o.musicVolume = Math.min(.35, Math.max(.08, +raw.musicVolume || .2)); o.sfx = true; o.jcut = true; o.loud = -14;
    const br = raw.brand && typeof raw.brand === 'object' ? raw.brand : null, hex = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : null;
    if (br) { o.brand = {}; ['bg', 'fg', 'acc', 'acc2'].forEach(k => { if (hex(br[k])) o.brand[k] = br[k]; }); ['head', 'body'].forEach(k => { if (FONTS.includes(br[k])) o.brand[k] = br[k]; }); if (!Object.keys(o.brand).length) delete o.brand; }
    o.why = (Array.isArray(raw.why) ? raw.why : []).map(x => String(x).slice(0, 240)).filter(Boolean).slice(0, 5);
    return o;
  }

  /* ---------- one turn: ask → plan ---------- */
  async function ask(text, onText) {
    const s = await sample(); if (!s) { const e = new Error((window.AIConnect ? window.AIConnect.selected.short : 'Claude') + ' isn’t connected yet'); e.code = 'unavailable'; throw e; }
    const S = st(), now = sig();
    if (S.sig !== now || !S.plan) { S.msgs = []; }   // clips changed: start over with a fresh brief
    const fresh = !S.msgs.length;
    const msgs = fresh ? [{ role: 'user', content: brief(text) }] : S.msgs.concat([{ role: 'user', content: revision(text) }]);
    let partial = '';
    const r = await s(msgs, { modelTier: 'complex', cache: false, onText: e => { partial = e.text || ''; if (onText) onText(partial); } });
    const raw = parseJSON(r && r.text || partial), plan = clean(raw);
    const all = msgs.concat([{ role: 'assistant', content: JSON.stringify(raw) }]);
    S.msgs = all.length > 6 ? all.slice(0, 2).concat(all.slice(-4)) : all;   // keep the brief (it has the transcript) + the latest turns
    S.plan = plan; S.why = plan.why; S.sig = now;
    return { plan, fresh };
  }
  function usePasted(text) { const plan = clean(parseJSON(text)); const S = st(); S.plan = plan; S.why = plan.why; S.msgs = []; S.sig = sig(); return plan; }

  // why Claude isn't reachable: 'runtime' = this copy isn't running inside Claude; 'declined' = inside Claude but not allowed / signed out
  async function why() { const ok = await sample(); if (ok) return 'ok'; if (window.AIConnect && !window.AIConnect.planEngine()) return (window.AIConnect.selected.local || await window.AIConnect.relay()) ? 'setup' : 'norelay'; return (window.claude && typeof window.claude.use === 'function') ? 'declined' : 'runtime'; }
  window.ClaudeEdit = { available: async () => !!(await sample()), via: () => VIA, why, ask, brief, clean, parseJSON, looksLikePlan, usePasted };
})();
