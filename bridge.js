/* Reelsmith ↔ Claude Code on this computer.
   Copies of Reelsmith outside claude.ai (Vercel, a local file) have no Claude on the page. This connects them to
   Claude Code running on the user's own computer, which uses their own Claude plan (no API key, nothing to pay):
   the page builds a personal launcher (a .cmd for Windows) with this page's address and a secret token baked in;
   double-clicking it starts a tiny local server (127.0.0.1:47819) that only answers this page, and runs
   `claude -p` with every tool switched off for each edit plan. */
(function () {
  'use strict';
  const PORT = 47819, BASE = 'http://127.0.0.1:' + PORT, KEY = 'rs.bridge';
  const NODE_SRC = "/*RS-NODE*/\n/* Reelsmith <-> Claude Code bridge.\n   Lets the Reelsmith page you downloaded this from ask Claude Code on THIS computer for edit plans,\n   using your own Claude plan. It only listens on this computer (127.0.0.1), only answers your\n   Reelsmith page (checked by its address and a secret token), and runs Claude with every tool\n   switched off, so Claude can only write text. It never reads, changes or uploads your files. */\n'use strict';\nconst http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), readline = require('readline');\n\nconst PORT = 47819, VERSION = 1;\nconst ORIGIN = '__RS_ORIGIN__', TOKEN = '__RS_TOKEN__';\nconst WIN = process.platform === 'win32';\nconst DIR = WIN ? path.join(process.env.LOCALAPPDATA || os.homedir(), 'Reelsmith') : path.join(os.homedir(), '.reelsmith');\nconst CFG = path.join(DIR, 'bridge.json'), WORK = path.join(DIR, 'work'), SYS = path.join(DIR, 'system-prompt.txt');\nconst C = { dim: s => '\\x1b[90m' + s + '\\x1b[0m', ok: s => '\\x1b[32m' + s + '\\x1b[0m', warn: s => '\\x1b[33m' + s + '\\x1b[0m', bad: s => '\\x1b[31m' + s + '\\x1b[0m', b: s => '\\x1b[1m' + s + '\\x1b[0m' };\nconst say = (...a) => console.log(...a);\nconst time = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });\n\n/* ---------- pairing: every Reelsmith page that downloaded a launcher gets its own token ---------- */\nfunction loadPairs() { try { const j = JSON.parse(fs.readFileSync(CFG, 'utf8')); return Array.isArray(j.pairs) ? j.pairs.filter(p => p && typeof p.origin === 'string' && typeof p.token === 'string' && p.token.length >= 24) : []; } catch (e) { return []; } }\nfunction savePairs(p) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(CFG, JSON.stringify({ pairs: p.slice(-12) }, null, 2)); }\nfunction pair() { if (!/^[a-f0-9]{32,}$/.test(TOKEN)) return; const p = loadPairs().filter(x => x.origin !== ORIGIN); p.push({ origin: ORIGIN, token: TOKEN }); savePairs(p); }\nfunction allowed(origin, token) { return loadPairs().some(p => p.origin === origin && (token === undefined || safeEq(p.token, token))); }\nfunction safeEq(a, b) { a = String(a || ''); b = String(b || ''); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }\n\n/* ---------- finding and running Claude Code ---------- */\nfunction findClaude() {\n  const c = [];\n  try { cp.execFileSync(WIN ? 'where' : 'which', WIN ? ['claude'] : ['-a', 'claude'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split(/\\r?\\n/).map(s => s.trim()).filter(Boolean).forEach(s => c.push(s)); } catch (e) {}\n  c.push(path.join(os.homedir(), '.local', 'bin', WIN ? 'claude.exe' : 'claude'));\n  if (WIN && process.env.APPDATA) c.push(path.join(process.env.APPDATA, 'npm', 'claude.cmd'));\n  const ok = c.filter(p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } });\n  if (WIN) return ok.find(p => /\\.exe$/i.test(p)) || ok.find(p => /\\.(cmd|bat)$/i.test(p)) || null;\n  return ok[0] || null;\n}\nlet CLAUDE = null;\nconst q = a => (a === '' ? '\"\"' : /[\\s\"&|<>^%*]/.test(a) ? '\"' + a.replace(/\"/g, '\"\"') + '\"' : a);\nfunction spawnClaude(args, opts) {\n  const shell = WIN && /\\.(cmd|bat)$/i.test(CLAUDE);\n  if (shell) return cp.spawn('\"' + CLAUDE + '\" ' + args.map(q).join(' '), [], Object.assign({ shell: true, windowsHide: true }, opts));\n  return cp.spawn(CLAUDE, args, Object.assign({ windowsHide: true }, opts));\n}\nfunction run(args, ms) {\n  return new Promise(res => {\n    let out = '', err = '', done = false; const fin = code => { if (done) return; done = true; res({ code, out, err }); };\n    let p; try { p = spawnClaude(args, { cwd: WORK }); } catch (e) { return fin(-1); }\n    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d); p.on('error', () => fin(-1)); p.on('close', fin); p.stdin.end();\n    setTimeout(() => { try { p.kill(); } catch (e) {} fin(-2); }, ms || 30000);\n  });\n}\nfunction interactive(args) { return new Promise(res => { const p = spawnClaude(args, { stdio: 'inherit', cwd: WORK }); p.on('error', () => res(-1)); p.on('close', res); }); }\nfunction ask(question) { return new Promise(res => { const r = readline.createInterface({ input: process.stdin, output: process.stdout }); r.question(question, a => { r.close(); res(String(a || '').trim()); }); }); }\n\nlet HELP = '', CVER = '', SIGNED = null;\nconst has = f => HELP.includes(f);\nfunction claudeArgs() {\n  const a = ['-p', '--output-format', 'stream-json', '--verbose'];\n  if (has('--include-partial-messages')) a.push('--include-partial-messages');\n  if (/--tools\\b/.test(HELP.replace(/--(allowed|disallowed)Tools/gi, ''))) a.push('--tools', '');\n  if (has('--disallowedTools')) a.push('--disallowedTools', 'Bash,Edit,Write,MultiEdit,NotebookEdit,Read,Glob,Grep,WebFetch,WebSearch,Task,mcp__*');\n  if (has('--strict-mcp-config')) a.push('--strict-mcp-config');\n  if (has('--no-session-persistence')) a.push('--no-session-persistence');\n  if (has('--disable-slash-commands')) a.push('--disable-slash-commands');\n  if (has('--max-turns')) a.push('--max-turns', '2');\n  if (has('--system-prompt-file')) a.push('--system-prompt-file', SYS); else if (has('--append-system-prompt')) a.push('--append-system-prompt', 'You are inside the Reelsmith video editor. Reply with exactly what the message asks for. You have no tools.');\n  return a;\n}\nasync function checkSignedIn() { if (!/\\bauth\\b/.test(HELP)) return null; const r = await run(['auth', 'status'], 30000); return r.code === 0 ? true : r.code === 1 ? false : null; }\n\n/* ---------- the server ---------- */\nlet busy = null;\nfunction cors(res, origin) {\n  res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin');\n  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Reelsmith-Token'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');\n  res.setHeader('Access-Control-Allow-Private-Network', 'true'); res.setHeader('Access-Control-Max-Age', '600');\n}\nfunction json(res, code, o) { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); }\nfunction readBody(req, max) { return new Promise((res, rej) => { let n = 0; const ch = []; req.on('data', d => { n += d.length; if (n > max) { rej(new Error('too big')); req.destroy(); } else ch.push(d); }); req.on('end', () => res(Buffer.concat(ch).toString('utf8'))); req.on('error', rej); }); }\n\nconst server = http.createServer(async (req, res) => {\n  const host = String(req.headers.host || '').toLowerCase(), origin = req.headers.origin;\n  if (host !== '127.0.0.1:' + PORT && host !== 'localhost:' + PORT) { res.writeHead(421); return res.end(); }   // blocks DNS-rebinding tricks\n  const url = (req.url || '/').split('?')[0];\n  if (req.method === 'GET' && url === '/ping') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('reelsmith-bridge'); }\n  if (!origin || !allowed(origin)) { res.writeHead(403, { 'Content-Type': 'text/plain' }); return res.end('This page is not paired with this computer.'); }\n  cors(res, origin);\n  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }\n  if (!allowed(origin, req.headers['x-reelsmith-token'])) return json(res, 401, { error: 'token' });\n  if (req.method === 'GET' && url === '/health') {\n    if (SIGNED === false && !busy) SIGNED = await checkSignedIn();\n    return json(res, 200, { ok: true, app: 'reelsmith-bridge', v: VERSION, claude: CVER || null, found: !!CLAUDE, signedIn: SIGNED, busy: !!busy });\n  }\n  if (req.method === 'POST' && url === '/ask') {\n    if (!CLAUDE) return json(res, 503, { error: 'not_installed' });\n    if (busy) return json(res, 409, { error: 'busy' });\n    let body; try { body = JSON.parse(await readBody(req, 4 * 1024 * 1024)); } catch (e) { return json(res, 400, { error: 'bad_request' }); }\n    const prompt = String(body.prompt || ''), system = String(body.system || '');\n    if (!prompt.trim()) return json(res, 400, { error: 'empty' });\n    fs.writeFileSync(SYS, system || 'You are inside the Reelsmith video editor. Reply with exactly what the message asks for.');\n    const t0 = Date.now(); busy = { t0 };\n    say(C.dim(time()) + '  ' + C.b('Claude is planning an edit') + C.dim('  (' + Math.round(prompt.length / 1024) + ' KB from ' + origin + ')'));\n    res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });\n    res.write(JSON.stringify({ type: 'bridge_start', claude: CVER }) + '\\n');\n    let p, err = '', closed = false, buf = '';\n    try { p = spawnClaude(claudeArgs(), { cwd: WORK }); } catch (e) { busy = null; res.end(JSON.stringify({ type: 'bridge_exit', code: -1, stderr: String(e.message || e) }) + '\\n'); return; }\n    res.on('close', () => { closed = true; if (p && p.exitCode === null) { try { p.kill(); } catch (e) {} } });\n    p.stdout.setEncoding('utf8');\n    p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line && !closed) res.write(line + '\\n'); } });\n    p.stderr.on('data', d => { err += d; if (err.length > 20000) err = err.slice(-20000); });\n    p.on('error', e => { err += String(e.message || e); });\n    p.on('close', code => {\n      busy = null; if (buf.trim() && !closed) res.write(buf.trim() + '\\n');\n      const secs = ((Date.now() - t0) / 1000).toFixed(0);\n      if (/log\\s?in|logged out|authenticat|api key|credential|unauthori/i.test(err)) { SIGNED = false; say(C.warn('   Claude Code is not signed in. Close this window and double-click the launcher again to sign in.')); }\n      say(closed ? C.dim('   Stopped (the page cancelled it).') : code === 0 ? C.ok('   Done in ' + secs + 's') : C.bad('   Claude Code stopped with an error') + C.dim(' ' + err.trim().split('\\n').slice(-2).join(' ').slice(0, 200)));\n      if (!closed) res.end(JSON.stringify({ type: 'bridge_exit', code, stderr: err.trim().slice(-1500) }) + '\\n');\n    });\n    p.stdin.on('error', () => {}); p.stdin.end(prompt, 'utf8');\n    return;\n  }\n  json(res, 404, { error: 'not_found' });\n});\n\nfunction alreadyRunning() {\n  return new Promise(res => { const r = http.get({ host: '127.0.0.1', port: PORT, path: '/ping', timeout: 2500 }, x => { let s = ''; x.on('data', d => s += d); x.on('end', () => res(s === 'reelsmith-bridge')); }); r.on('error', () => res(false)); r.on('timeout', () => { r.destroy(); res(false); }); });\n}\n\nasync function main() {\n  process.title = 'Reelsmith - Claude connection';\n  say(''); say(C.b('  Reelsmith  x  Claude Code')); say(C.dim('  Connects Auto Edit to Claude Code on this computer, using your own Claude plan.')); say('');\n  fs.mkdirSync(WORK, { recursive: true }); pair();\n  CLAUDE = findClaude();\n  if (!CLAUDE) {\n    say(C.warn('  Claude Code is not installed on this computer yet.'));\n    say('  It comes with Claude Pro and Max plans, and installs in about a minute.');\n    const a = await ask('  Install it now? (Y/N) ');\n    if (/^y/i.test(a)) {\n      say('');\n      const r = WIN ? cp.spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', 'irm https://claude.ai/install.ps1 | iex'], { stdio: 'inherit' })\n        : cp.spawnSync('bash', ['-lc', 'curl -fsSL https://claude.ai/install.sh | bash'], { stdio: 'inherit' });\n      if (r.status !== 0) say(C.bad('  The installer did not finish.'));\n      CLAUDE = findClaude();\n    }\n    if (!CLAUDE) { say(''); say('  Install Claude Code (' + (WIN ? 'in PowerShell: irm https://claude.ai/install.ps1 | iex' : 'curl -fsSL https://claude.ai/install.sh | bash') + '),'); say('  then double-click this launcher again.'); return void await ask(C.dim('  Press Enter to close. ')); }\n  }\n  const v = await run(['--version'], 30000); CVER = (v.out.match(/\\d+\\.\\d+\\.\\d+/) || [''])[0];\n  const h = await run(['--help'], 30000); HELP = h.out + '\\n' + h.err;\n  say('  ' + C.ok('Claude Code found') + C.dim('  ' + (CVER ? 'v' + CVER : '') + '  ' + CLAUDE));\n  SIGNED = await checkSignedIn();\n  if (SIGNED === false) {\n    say(''); say(C.warn('  Sign in to Claude Code once with your Claude account (a browser window opens).'));\n    await interactive(['auth', 'login']); SIGNED = await checkSignedIn();\n    say(SIGNED === false ? C.bad('  Still not signed in. Run \"claude\" in a terminal, sign in, then double-click this launcher again.') : C.ok('  Signed in.'));\n  }\n  server.on('error', async e => {\n    if (e.code === 'EADDRINUSE') {\n      if (await alreadyRunning()) { say(''); say(C.ok('  Reelsmith is already connected in another window.') + ' This page is paired with it too.'); say(C.dim('  This window will close.')); setTimeout(() => process.exit(0), 5000); return; }\n      say(C.bad('  Port ' + PORT + ' is used by another app on this computer. Close it and try again.')); await ask(C.dim('  Press Enter to close. ')); process.exit(1);\n    }\n    say(C.bad('  Could not start: ' + e.message)); await ask(C.dim('  Press Enter to close. ')); process.exit(1);\n  });\n  server.listen(PORT, '127.0.0.1', () => {\n    say(''); say('  ' + C.ok(C.b('Connected.')) + ' Go back to Reelsmith - Auto Edit now uses your Claude plan.');\n    say(C.dim('  Keep this window open while you edit. Close it to disconnect.')); say('');\n  });\n}\nmain().catch(async e => { say(C.bad('  Something went wrong: ' + (e && e.message || e))); await ask(C.dim('  Press Enter to close. ')); });\n";
  const WIN_HEAD = [
    '@echo off',
    'setlocal',
    'title Reelsmith - Claude connection',
    'set "RS_SELF=%~f0"',
    'set "RS_DIR=%LOCALAPPDATA%\\Reelsmith"',
    'if not exist "%RS_DIR%" mkdir "%RS_DIR%"',
    'set "RS_JS=%RS_DIR%\\bridge.cjs"',
    'where node >nul 2>nul',
    'if errorlevel 1 goto nonode',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:RS_SELF); $m=\'/*RS\'+\'-NODE*/\'; $i=$t.LastIndexOf($m); [IO.File]::WriteAllText($env:RS_JS, $t.Substring($i))"',
    'if errorlevel 1 goto failed',
    'node "%RS_JS%"',
    'echo.',
    'pause',
    'exit /b',
    ':nonode',
    'echo.',
    'echo   Reelsmith needs Node.js to talk to Claude Code. It is free and installs once.',
    'echo.',
    'choice /c YN /m "  Install Node.js now"',
    'if errorlevel 2 goto nonode_manual',
    'winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements',
    'echo.',
    'echo   Done. Double-click this launcher again to connect.',
    'echo.',
    'pause',
    'exit /b',
    ':nonode_manual',
    'echo.',
    'echo   Get Node.js (the LTS version) from https://nodejs.org, then double-click this launcher again.',
    'echo.',
    'pause',
    'exit /b',
    ':failed',
    'echo   Could not unpack the launcher. Download it again from Reelsmith.',
    'pause',
    'exit /b',
    ''
  ].join('\r\n');

  const LS = { get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} } };
  function state() {
    let s = LS.get();
    if (!s || !/^[a-f0-9]{32,}$/.test(s.token || '') || s.origin !== location.origin) {
      const b = new Uint8Array(24); crypto.getRandomValues(b);
      s = { token: Array.from(b, x => x.toString(16).padStart(2, '0')).join(''), origin: location.origin, launched: false };
      LS.set(s);
    }
    return s;
  }
  const os = () => /Win/i.test(navigator.platform || navigator.userAgent) ? 'win' : /Mac/i.test(navigator.platform || '') ? 'mac' : 'other';

  /* the personal launcher: Windows .cmd (unpacks the Node bridge next to it and runs it) or, elsewhere, the bridge itself */
  function launcher() {
    const s = state(), js = NODE_SRC.replace('__RS_ORIGIN__', s.origin.replace(/\\/g, '\\\\').replace(/'/g, "\\'")).replace('__RS_TOKEN__', s.token);
    if (os() === 'win') return { name: 'Reelsmith Claude.cmd', text: WIN_HEAD + js.replace(/\r?\n/g, '\r\n'), how: 'Double-click “Reelsmith Claude.cmd” in your Downloads.' };
    return { name: 'reelsmith-claude.cjs', text: js, how: 'Open Terminal and run:  node ~/Downloads/reelsmith-claude.cjs' };
  }
  function download() {
    const l = launcher(), s = state(); s.launched = true; LS.set(s);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([l.text], { type: 'application/octet-stream' })); a.download = l.name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    return l;
  }

  /* ---------- is it running? ---------- */
  let last = null;
  async function health(ms) {
    const s = state(), ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms || 2500);
    try {
      const r = await fetch(BASE + '/health', { headers: { 'X-Reelsmith-Token': s.token }, signal: ctl.signal, cache: 'no-store', targetAddressSpace: 'loopback' });
      if (r.status === 401 || r.status === 403) return (last = { ok: false, why: 'unpaired' });
      const j = await r.json(); return (last = j && j.app === 'reelsmith-bridge' ? Object.assign({ ok: true }, j) : { ok: false, why: 'other' });
    } catch (e) { return (last = { ok: false, why: ctl.signal.aborted ? 'timeout' : 'offline' }); }
    finally { clearTimeout(t); }
  }
  async function permission() { for (const name of ['loopback-network', 'local-network-access', 'local-network']) { try { const p = await navigator.permissions.query({ name }); return p.state; } catch (e) {} } return null; }
  let watching = null;
  function watch(cb, every) {   // poll until connected, or until stop()
    stop(); const w = { alive: true, t: 0 };
    const tick = async () => { if (!w.alive) return; const h = await health(2000); if (!w.alive) return; cb(h); if (h.ok && h.signedIn !== false) { w.alive = false; return; } w.t = setTimeout(tick, document.hidden ? 4000 : (every || 1500)); };
    w.stop = () => { w.alive = false; clearTimeout(w.t); }; watching = w; tick(); return w;
  }
  function stop() { if (watching) watching.stop(); watching = null; }
  const ready = async () => { const s = LS.get(); if (!s || !s.launched || s.origin !== location.origin) return false; const h = last && last.ok ? last : await health(1800); return !!(h.ok && h.signedIn !== false); };

  /* ---------- asking: same shape as Claude-in-artifact sampling, so Auto Edit doesn't care which one it got ---------- */
  const SYSTEM = 'You are Claude, working inside the Reelsmith video editor through the creator\'s own Claude Code. Answer the latest message directly. When it asks for a JSON plan, reply with only that one JSON object: no prose before or after it and no code fences. You have no tools in this session; never try to read files or run commands.';
  const textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => typeof x === 'string' ? x : x && x.type === 'text' ? x.text : '').join('') : String(c || '');
  function flatten(msgs) {
    if (msgs.length === 1) return textOf(msgs[0].content);
    return 'This is a continuing conversation; the earlier turns are here for context.\n\n' + msgs.map((m, i) => (i === msgs.length - 1 ? '### Latest message from the creator (answer this)\n' : m.role === 'assistant' ? '### Your earlier reply\n' : '### Earlier message from the creator\n') + textOf(m.content)).join('\n\n');
  }
  function fail(msg, code) { const e = new Error(msg); e.code = code; return e; }
  function sampler() {
    return async function (msgs, opts) {
      opts = opts || {}; const s = state();
      let r;
      try { r = await fetch(BASE + '/ask', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Reelsmith-Token': s.token }, body: JSON.stringify({ system: SYSTEM, prompt: flatten(msgs) }), signal: opts.signal, targetAddressSpace: 'loopback' }); }
      catch (e) { last = null; throw fail('Claude Code isn’t reachable — is the Reelsmith launcher window still open?', 'bridge_offline'); }
      if (r.status === 409) throw fail('Claude Code is still busy with the last request — try again in a moment.', 'rate_limited');
      if (!r.ok) throw fail(r.status === 503 ? 'Claude Code isn’t installed on this computer.' : 'Claude Code refused the request (' + r.status + ').', r.status === 401 || r.status === 403 ? 'bridge_unpaired' : 'bridge_error');
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '', full = '', result = null, exit = null;
      const onLine = line => {
        let o; try { o = JSON.parse(line); } catch (e) { return; }
        if (o.type === 'stream_event' && o.event && o.event.type === 'content_block_delta' && o.event.delta && o.event.delta.type === 'text_delta') { text += o.event.delta.text || ''; if (opts.onText) opts.onText({ text }); }
        else if (o.type === 'assistant' && o.message && Array.isArray(o.message.content)) { const t = o.message.content.filter(c => c && c.type === 'text').map(c => c.text).join(''); if (t) { full += (full ? '\n' : '') + t; if (!text && opts.onText) opts.onText({ text: full }); } }
        else if (o.type === 'result') result = o;
        else if (o.type === 'bridge_exit') exit = o;
      };
      for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) onLine(l); } }
      if (buf.trim()) onLine(buf.trim());
      const err = (result && result.is_error ? String(result.result || result.subtype || '') : '') + ' ' + (exit && exit.code ? exit.stderr || '' : '');
      if (/log\s?in|logged out|authenticat|api key|credential|unauthori/i.test(err)) { if (last) last.signedIn = false; throw fail('Claude Code isn’t signed in — double-click the launcher again and sign in with your Claude account.', 'bridge_signin'); }
      if (/usage limit|rate limit|limit reached|overloaded|429/i.test(err)) throw fail('Your Claude plan’s usage limit is reached for now — try again when it resets.', 'rate_limited');
      const out = (result && !result.is_error && typeof result.result === 'string' && result.result) || full || text;
      if (!out.trim()) throw fail(err.trim() ? 'Claude Code stopped: ' + err.trim().split('\n').pop().slice(0, 160) : 'Claude Code sent back nothing — try again.', 'bridge_error');
      return { text: out };
    };
  }
  function forget() { const s = LS.get(); if (s) { s.launched = false; LS.set(s); } last = null; stop(); }

  window.RSBridge = { PORT, os, state, launcher, download, health, permission, watch, stop, ready, sampler, forget, get last() { return last; } };
})();
