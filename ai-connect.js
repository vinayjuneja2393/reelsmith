/* Reelsmith — connect your own AI to Auto Edit.
   Two ways per AI:
   · My plan: no key. Claude uses your Claude account (inside Claude) or Claude Code; ChatGPT uses OpenAI's Codex
     signed in with your ChatGPT account; Gemini uses Google's Antigravity CLI (or Gemini CLI) signed in with Google.
     The apps run on your computer through the Reelsmith launcher (bridge.js).
   · API key: the key stays in this browser and goes to that AI company only through this site's relay (/api/ai),
     which keeps nothing. Ollama runs free on your own computer and is called straight from the browser. */
(function (G) {
  'use strict';
  const KEY = 'reelsmith-ai';
  const PROVIDERS = [
    { id: 'claude', name: 'Claude', short: 'Claude', mono: 'Cl', company: 'Anthropic', api: 'anthropic', keyUrl: 'https://console.anthropic.com/settings/keys', keyHint: 'sk-ant-…',
      plan: { engine: 'claude', title: 'My Claude plan', app: 'Claude Code', account: 'Claude', blurb: 'Pro or Max. Inside Claude it just works; anywhere else it runs through Claude Code on your computer.' },
      prefer: [/sonnet/, /opus/, /haiku/] },
    { id: 'openai', name: 'ChatGPT', short: 'ChatGPT', mono: 'Ch', company: 'OpenAI', keyUrl: 'https://platform.openai.com/api-keys', keyHint: 'sk-…',
      plan: { engine: 'codex', title: 'My ChatGPT plan', app: 'Codex', account: 'ChatGPT', blurb: 'Plus, Pro or Business. Runs through OpenAI’s Codex app on your computer, signed in with ChatGPT.' },
      prefer: [/^gpt-5(\.\d+)?-mini$/, /^gpt-5(\.\d+)?$/, /^gpt-4\.1$/, /^gpt-4o$/], skip: /audio|realtime|search|transcribe|tts|image|embedding|moderation|dall|whisper|instruct|codex|computer|babbage|davinci|-\d{4}-\d{2}-\d{2}$/ },
    { id: 'gemini', name: 'Gemini', short: 'Gemini', mono: 'Ge', company: 'Google',
      plan: { engine: 'google', title: 'My Google account', app: 'Antigravity CLI', account: 'Google', blurb: 'Free, or your Google AI plan. Runs through Google’s Antigravity CLI (or Gemini CLI) on your computer.' },
      keyUrl: 'https://aistudio.google.com/apikey', keyHint: 'AIza…', note: 'Google gives a free tier.',
      prefer: [/gemini-[\d.]+-flash$/, /gemini-[\d.]+-pro$/, /gemini-[\d.]+-flash/], skip: /embedding|aqa|imagen|veo|tts|image|audio|live|vision|learnlm|gemma/ },
    { id: 'grok', name: 'Grok', short: 'Grok', mono: 'Gr', company: 'xAI', keyUrl: 'https://console.x.ai', keyHint: 'xai-…',
      prefer: [/^grok-4(\.\d+)?(-fast)?$/, /^grok-4/, /^grok-3$/], skip: /image|vision|imagine/ },
    { id: 'deepseek', name: 'DeepSeek', short: 'DeepSeek', mono: 'Ds', company: 'DeepSeek', keyUrl: 'https://platform.deepseek.com/api_keys', keyHint: 'sk-…',
      prefer: [/^deepseek-chat$/, /deepseek/] },
    { id: 'openrouter', name: 'OpenRouter', short: 'OpenRouter', mono: 'Or', company: 'OpenRouter', keyUrl: 'https://openrouter.ai/keys', keyHint: 'sk-or-…', note: 'One key for hundreds of models, some free.',
      prefer: [/^openrouter\/auto$/] },
    { id: 'ollama', name: 'Ollama (free, on your PC)', short: 'Ollama', mono: 'Ol', local: true, keyUrl: 'https://ollama.com/download',
      note: 'Free and private. Install Ollama, run “ollama pull llama3.1”, and start it with OLLAMA_ORIGINS=* so this page may reach it.' },
  ];
  const byId = id => PROVIDERS.find(p => p.id === id) || PROVIDERS[0];

  function load() { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (s.sel === 'anthropic') { s.sel = 'claude'; s.cfg = s.cfg || {}; s.cfg.claude = Object.assign({}, s.cfg.anthropic, { mode: 'key' }); } return { sel: s.sel || 'claude', cfg: s.cfg || {} }; } catch (e) { return { sel: 'claude', cfg: {} }; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  let S = load();
  const cfg = id => (S.cfg[id] = S.cfg[id] || {});
  const api = p => p.api || p.id;
  /* 'plan' (no key, through the app on your computer) or 'key'; AIs without a plan option are always 'key' */
  const modeOf = id => { const p = byId(id); return p.local ? 'local' : !p.plan ? 'key' : cfg(id).mode === 'key' ? 'key' : 'plan'; };

  /* can this copy reach other AIs? Only where the relay exists (the live site), not inside Claude's viewer */
  let relayP = null;
  function relay() {
    if (relayP) return relayP;
    return (relayP = fetch('api/ai', { method: 'GET', cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => !!(j && j.ok)).catch(() => false));
  }

  /* ---------- models ---------- */
  const verNum = id => (String(id).match(/\d+(\.\d+)?/g) || ['0']).map(Number);
  const cmpVer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (y[i] || 0) - (x[i] || 0); if (d) return d; } return 0; };
  function pickDefault(p, ids) {
    for (const re of p.prefer || []) { const m = ids.filter(i => re.test(i)).sort(cmpVer); if (m.length) return m[0]; }
    return ids[0] || '';
  }
  async function models(id) {
    const p = byId(id), c = cfg(id);
    let ids = [];
    if (p.local) {
      const r = await fetch('http://localhost:11434/api/tags').catch(() => null);
      if (!r || !r.ok) throw new Error('Ollama isn’t reachable. Start it with OLLAMA_ORIGINS=* and allow local network access if the browser asks.');
      ids = ((await r.json()).models || []).map(m => m.name);
      if (!ids.length) throw new Error('Ollama has no models yet. Run: ollama pull llama3.1');
    } else {
      if (!c.key) throw new Error('Paste your key first');
      const r = await fetch('api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'models', provider: api(p), key: c.key }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `The key didn’t work (${r.status})`);
      ids = (j.models || []).map(m => m.id).filter(i => !(p.skip && p.skip.test(i)));
    }
    c.models = ids; if (!c.model || !ids.includes(c.model)) c.model = pickDefault(p, ids); save(S);
    return ids;
  }

  /* ---------- one request (messages → text), streamed ---------- */
  async function complete(msgs, opts = {}) {
    const id = S.sel, p = byId(id), c = cfg(id); let text = '';
    const push = t => { text += t; if (opts.onText) opts.onText({ text }); };
    if (p.local) {
      const r = await fetch('http://localhost:11434/api/chat', { method: 'POST', body: JSON.stringify({ model: c.model, messages: msgs, stream: true, options: { num_ctx: 16384 } }) }).catch(() => null);
      if (!r || !r.ok) throw new Error('Ollama didn’t answer. Is it running with OLLAMA_ORIGINS=* ?');
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) try { const o = JSON.parse(l); if (o.message && o.message.content) push(o.message.content); } catch (e) {} } }
      return { text };
    }
    const r = await fetch('api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'chat', provider: api(p), key: c.key, model: c.model, messages: msgs }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(`${p.short}: ${j.error || 'request failed (' + r.status + ')'}`); }
    const rd = r.body.getReader(), dec = new TextDecoder();
    for (;;) { const { done, value } = await rd.read(); if (done) break; push(dec.decode(value, { stream: true })); }
    const err = text.match(/\u0000ERROR:(.*)$/s); if (err) throw new Error(`${p.short}: ${err[1].trim()}`);
    return { text };
  }

  /* ready = the chosen AI, used with a key (or Ollama), is set up and reachable here. Plans are checked by bridge.js */
  async function ready() {
    const p = byId(S.sel), m = modeOf(p.id); if (m === 'plan') return false;
    if (m === 'local') return !!cfg(p.id).model;
    return !!(cfg(p.id).key && cfg(p.id).model && await relay());
  }

  G.AIConnect = {
    PROVIDERS, byId, relay, models, complete, ready,
    get selected() { return byId(S.sel); },
    mode: id => modeOf(id || S.sel),
    setMode(id, m) { cfg(id).mode = m === 'key' ? 'key' : 'plan'; save(S); },
    planEngine() { const p = byId(S.sel); return modeOf(p.id) === 'plan' ? p.plan.engine : null; },
    select(id) { S.sel = byId(id).id; save(S); },
    config: id => Object.assign({}, cfg(id)),
    setKey(id, key) { const c = cfg(id); c.key = String(key || '').trim(); delete c.models; save(S); },
    setModel(id, m) { cfg(id).model = m; save(S); },
    forget(id) { delete S.cfg[id]; save(S); },
    forgetKey(id) { const c = cfg(id); delete c.key; delete c.models; delete c.model; save(S); },
    label() { const p = byId(S.sel), m = modeOf(p.id); return m === 'plan' ? `${p.short} · ${p.plan.title.replace(/^My /, 'your ')}` : `${p.short}${cfg(p.id).model ? ' · ' + cfg(p.id).model : ''}`; },
  };
})(window);
