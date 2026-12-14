#!/usr/bin/env node
/* Reelsmith MCP server: edit talking-head videos into finished Instagram reels from any MCP app
   (Claude Desktop, Claude Code, Cursor, …). Runs on your own computer; nothing is uploaded.
   Zero dependencies: MCP over stdio (newline-delimited JSON-RPC 2.0). */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { RS, SKILL, findPython } = require('./setup.js');
const VERSION = '1.0.0', PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

/* ---------------- jobs (setup, transcribe and renders take minutes) ---------------- */
const jobs = new Map(); let jobN = 0;
function startJob(kind, cmd, args, extra = {}) {
  const id = `${kind}-${++jobN}`, j = { id, kind, state: 'running', started: Date.now(), log: '', ...extra };
  const p = cp.spawn(cmd, args, { cwd: extra.cwd || RS, env: { ...process.env, PYTHONUNBUFFERED: '1', PYTHONUTF8: '1' }, windowsHide: true });
  const add = b => { j.log = (j.log + b.toString()).replace(/\r/g, '\n').slice(-20000); };
  p.stdout.on('data', add); p.stderr.on('data', add);
  p.on('error', e => { j.state = 'failed'; add('\n' + e.message); });
  p.on('close', code => { j.state = code === 0 ? 'done' : 'failed'; j.ended = Date.now(); if (j.after) try { j.after(j); } catch (e) { add('\n' + e.message); } });
  j.proc = p; jobs.set(id, j); return j;
}
const tail = (s, n = 25) => s.split('\n').filter(l => l.trim() && !/^frame\s/.test(l)).slice(-n).join('\n');
const secs = j => Math.round(((j.ended || Date.now()) - j.started) / 1000);

/* ---------------- helpers ---------------- */
const ready = () => fs.existsSync(path.join(RS, 'READY'));
function needReady() { if (!ready()) throw new Error('Reelsmith is not installed on this computer yet. Call the `setup` tool first (1-3 minutes, once).'); }
function python() { try { return JSON.parse(fs.readFileSync(path.join(RS, 'python.json'), 'utf8')); } catch (e) { return findPython() || ['python3', []]; } }
const abs = p => path.resolve(String(p).replace(/^~(?=$|[\\/])/, os.homedir()));
function mustExist(p, what) { const a = abs(p); if (!fs.existsSync(a)) throw new Error(`${what} not found: ${a}`); return a; }
function readRef(name) {
  for (const d of [path.join(RS, 'references'), path.join(SKILL, 'references')]) { const f = path.join(d, name.replace(/\.md$/, '') + '.md'); if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8'); }
  return null;
}
function runNode(args) { const r = cp.spawnSync(process.execPath, args, { cwd: RS, encoding: 'utf8', maxBuffer: 32 << 20, windowsHide: true }); if (r.status !== 0) throw new Error((r.stderr || r.stdout || 'failed').slice(-1500)); return r.stdout; }
const text = t => ({ content: [{ type: 'text', text: t }] });

/* ---------------- tools ---------------- */
const TOOLS = [
  { name: 'setup', description: 'Install the Reelsmith renderer on this computer (once, 1-3 minutes; safe to run again to update). Needs Node 18+, Python 3.9+ and ffmpeg. Returns a job id: check it with `job`.',
    inputSchema: { type: 'object', properties: {} } },
  { name: 'guide', description: 'How to edit a reel with Reelsmith. Call with no topic first, then read the topics you need. Topics: start (the workflow), recipes (how to write recipe.json), templates, captions, presets, effects, stickers, transitions, sounds, my-assets.',
    inputSchema: { type: 'object', properties: { topic: { type: 'string' } } } },
  { name: 'search_effects', description: 'Find effects, caption styles, stickers, transitions and templates by plain words, e.g. "word behind me", "purple stacked captions", "poll".',
    inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'effect_settings', description: 'All settings of one effect id (from search_effects), with defaults and allowed values.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'list_sounds', description: 'Sound effects you can use in a recipe ("sfx"), optionally filtered by words like whoosh, click, boom.',
    inputSchema: { type: 'object', properties: { query: { type: 'string' } } } },
  { name: 'my_assets', description: 'Your own graphics, video overlays and sounds (light leaks, film burns, arrows, textures, whooshes…). action "add" indexes a folder on this computer (files stay where they are; run again after adding files), "search" finds assets by plain words, "list" shows categories. Use an asset in a recipe as {"type":"my-asset","params":{"asset":"<its name>"}}; sounds work by name in "sfx".',
    inputSchema: { type: 'object', properties: { action: { type: 'string', enum: ['add', 'search', 'list', 'remove'] }, folder: { type: 'string' }, query: { type: 'string' } }, required: ['action'] } },
  { name: 'transcribe', description: 'Transcribe a video with word timings (needed to put captions and effects on words). Writes words.json next to the video. Returns a job id.',
    inputSchema: { type: 'object', properties: { video: { type: 'string', description: 'path to the video' }, model: { type: 'string', enum: ['base', 'small', 'medium'], description: 'base is faster, small (default) is better' } }, required: ['video'] } },
  { name: 'render', description: 'Render the reel (or preview stills) from a recipe. Returns a job id: check it with `job` until done. Full renders take about 2-6 minutes per 30 s of video at 1080p.',
    inputSchema: { type: 'object', properties: {
      video: { type: 'string', description: 'path to the video (or several, joined in order; "path@in-out" trims)' , },
      videos: { type: 'array', items: { type: 'string' }, description: 'several clips joined in order (instead of video)' },
      recipe: { description: 'the recipe: a JSON object, JSON text, or a path to recipe.json (see guide topic "recipes")' },
      words: { type: 'string', description: 'words.json from transcribe (otherwise it transcribes again)' },
      out: { type: 'string', description: 'output path; default <video>.reel.mp4 (or .jpg for stills)' },
      stills: { type: 'string', description: 'comma-separated seconds, e.g. "1.5,4.2,8": renders just those frames as one picture to check before the full render' },
      template: { type: 'string' }, aspect: { type: 'string', enum: ['9:16', '4:5', '1:1', '16:9'] }, res: { type: 'integer', enum: [720, 1080, 1440, 2160] },
      studio: { type: 'boolean', description: 'clean up the voice' }, autoSfx: { type: 'boolean', description: 'a fitting sound effect on every effect' },
      music: { type: 'string', description: 'path to a music file' }, musicVolume: { type: 'number' }, extraArgs: { type: 'array', items: { type: 'string' } } },
      required: [] } },
  { name: 'job', description: 'Status of a setup, transcribe or render job: running/done/failed, recent log, and the output (stills come back as an image).',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, wait: { type: 'integer', description: 'seconds to wait for it to finish before answering (max 50)' } }, required: ['id'] } },
];

async function call(name, a = {}) {
  switch (name) {
    case 'setup': {
      const running = [...jobs.values()].find(j => j.kind === 'setup' && j.state === 'running');
      const j = running || startJob('setup', process.execPath, [path.join(__dirname, 'setup.js')], { cwd: os.homedir() });
      return text(`Setup started (job ${j.id}). It takes 1-3 minutes the first time. Check it with job {"id":"${j.id}","wait":50}.`);
    }
    case 'guide': {
      const topic = (a.topic || 'start').toLowerCase().trim();
      if (topic === 'start') {
        const sk = fs.readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8').replace(/^---[\s\S]*?---\n/, '');
        return text(`Reelsmith via MCP. Workflow: 1) setup (once) → 2) transcribe the video → 3) read guide "recipes" and the topic you need, use search_effects / effect_settings / list_sounds → 4) write the recipe → 5) render with stills to check → 6) full render → 7) job until done.\nWhere the skill text below says to run render.py or setup.sh, use this server's tools instead.\n\n${sk}`);
      }
      const t = readRef(topic); if (!t) return text(`No topic "${topic}". Topics: start, recipes, templates, captions, presets, effects, stickers, transitions, sounds.`);
      return text(t);
    }
    case 'search_effects': needReady(); return text(runNode([path.join(RS, 'catalog.js'), '--search', String(a.query)]));
    case 'effect_settings': needReady(); return text(runNode([path.join(RS, 'catalog.js'), '--fx', String(a.id)]));
    case 'list_sounds': {
      const f = [path.join(RS, 'sounds', 'sounds.json'), path.join(SKILL, 'engine', 'sounds', 'sounds.json')].find(fs.existsSync);
      const all = JSON.parse(fs.readFileSync(f, 'utf8')), q = String(a.query || '').toLowerCase().split(/\s+/).filter(Boolean);
      const hit = all.filter(s => q.every(w => (s.name + ' ' + s.category).toLowerCase().includes(w)));
      const by = {}; for (const s of hit) (by[s.category] = by[s.category] || []).push(`${s.name} (${s.seconds}s)`);
      return text(Object.entries(by).map(([c, l]) => `${c}: ${l.join(', ')}`).join('\n') || 'No sound matches. Try whoosh, hit, boom, click, pop, shutter, ding, glitch, typing, cash, riser.');
    }
    case 'my_assets': {
      needReady(); const act = a.action, arg = act === 'search' ? String(a.query || '') : act === 'list' ? '' : abs(a.folder || '');
      if ((act === 'add' || act === 'remove') && !a.folder) throw new Error('Give the folder.');
      return text(runNode([path.join(RS, 'assets-cli.js'), act, ...(arg ? [arg] : [])]));
    }
    case 'transcribe': {
      needReady(); const v = mustExist(a.video, 'Video'), out = v.replace(/\.[^.\\/]+$/, '') + '.words.json'; const [P, PRE] = python();
      const j = startJob('transcribe', P, [...PRE, path.join(RS, 'render.py'), '--video', v, '--transcribe-only', '--words-out', out, '--out', out, '--whisper', a.model || 'small'], { output: out });
      return text(`Transcribing (job ${j.id}). Words will be saved to ${out}. Check with job {"id":"${j.id}","wait":50}.`);
    }
    case 'render': {
      needReady(); const [P, PRE] = python();
      const vids = (a.videos && a.videos.length ? a.videos : [a.video]).filter(Boolean); if (!vids.length) throw new Error('Give `video` (a path) or `videos`.');
      const vargs = []; for (const v of vids) { const m = String(v).match(/^(.*?)(@[\d.:,\-]+)?$/); mustExist(m[1], 'Video'); vargs.push('--video', abs(m[1]) + (m[2] || '')); }
      const first = abs(String(vids[0]).replace(/@[\d.:,\-]+$/, '')), base = first.replace(/\.[^.\\/]+$/, '');
      const args = [...PRE, path.join(RS, 'render.py'), ...vargs];
      if (a.recipe != null) {
        let r = a.recipe, file;
        if (typeof r === 'string' && !r.trim().startsWith('{')) file = mustExist(r, 'Recipe');
        else { if (typeof r === 'string') r = JSON.parse(r); file = base + '.recipe.input.json'; fs.writeFileSync(file, JSON.stringify(r, null, 1)); }
        args.push('--recipe', file);
      }
      const words = a.words ? mustExist(a.words, 'Words file') : (fs.existsSync(base + '.words.json') ? base + '.words.json' : null);
      if (words) args.push('--words', words);
      const out = a.out ? abs(a.out) : base + (a.stills ? '.check.jpg' : '.reel.mp4');
      if (a.stills) args.push('--stills', String(a.stills));
      if (a.template) args.push('--template', a.template); if (a.aspect) args.push('--aspect', a.aspect); if (a.res) args.push('--res', String(a.res));
      if (a.studio) args.push('--studio'); if (a.autoSfx) args.push('--auto-sfx');
      if (a.music) args.push('--music', mustExist(a.music, 'Music'), ...(a.musicVolume != null ? ['--music-volume', String(a.musicVolume)] : []));
      if (Array.isArray(a.extraArgs)) args.push(...a.extraArgs.map(String));
      args.push('--out', out);
      const j = startJob(a.stills ? 'stills' : 'render', P, args, { output: out });
      return text(`${a.stills ? 'Rendering stills' : 'Rendering'} (job ${j.id}) → ${out}. Check with job {"id":"${j.id}","wait":50}.`);
    }
    case 'job': {
      const j = jobs.get(String(a.id)); if (!j) throw new Error(`No job ${a.id}. Jobs: ${[...jobs.keys()].join(', ') || 'none'}`);
      const until = Date.now() + Math.min(50, Math.max(0, a.wait | 0)) * 1000;
      while (j.state === 'running' && Date.now() < until) await new Promise(r => setTimeout(r, 1000));
      const head = `${j.id}: ${j.state} after ${secs(j)} s` + (j.output && j.state === 'done' ? `\noutput: ${j.output}` : '');
      const content = [{ type: 'text', text: `${head}\n\n${tail(j.log)}` }];
      if (j.state === 'done' && /\.(jpe?g|png)$/i.test(j.output || '') && fs.existsSync(j.output)) {
        const b = fs.readFileSync(j.output); if (b.length < 4.5e6) content.push({ type: 'image', data: b.toString('base64'), mimeType: /png$/i.test(j.output) ? 'image/png' : 'image/jpeg' });
      }
      if (j.kind === 'transcribe' && j.state === 'done') content[0].text += `\n\nwords: ${j.output}`;
      return { content, isError: j.state === 'failed' };
    }
  }
  throw new Error('Unknown tool ' + name);
}

/* ---------------- MCP over stdio ---------------- */
const send = m => process.stdout.write(JSON.stringify(m) + '\n');
const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
const error = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });
async function handle(m) {
  if (m.id === undefined) return;                       // notifications
  try {
    if (m.method === 'initialize') {
      const want = m.params && m.params.protocolVersion;
      return reply(m.id, { protocolVersion: PROTOCOLS.includes(want) ? want : PROTOCOLS[1], capabilities: { tools: {} },
        serverInfo: { name: 'reelsmith', title: 'Reelsmith', version: VERSION },
        instructions: 'Reelsmith edits talking-head videos into finished Instagram reels on this computer. Start with the `guide` tool (no topic), run `setup` once, then transcribe → recipe → render stills → render.' });
    }
    if (m.method === 'ping') return reply(m.id, {});
    if (m.method === 'tools/list') return reply(m.id, { tools: TOOLS });
    if (m.method === 'tools/call') {
      try { return reply(m.id, await call(m.params.name, m.params.arguments || {})); }
      catch (e) { return reply(m.id, { content: [{ type: 'text', text: e.message }], isError: true }); }
    }
    if (m.method === 'resources/list') return reply(m.id, { resources: [] });
    if (m.method === 'prompts/list') return reply(m.id, { prompts: [] });
    error(m.id, -32601, 'Method not found: ' + m.method);
  } catch (e) { error(m.id, -32603, e.message); }
}
let buf = '';
process.stdin.on('data', d => {
  buf += d; let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue;
    let m; try { m = JSON.parse(line); } catch (e) { error(null, -32700, 'Parse error'); continue; }
    (Array.isArray(m) ? m : [m]).forEach(handle);
  }
});
process.stdin.on('end', () => { for (const j of jobs.values()) if (j.state === 'running') try { j.proc.kill(); } catch (e) {} process.exit(0); });
