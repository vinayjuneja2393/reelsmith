// End-to-end check of the MCP server: initialize, setup, transcribe, stills, a short render with sound effects.
const cp = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');
const server = path.join(__dirname, '..', 'plugins', 'reelsmith', 'mcp', 'server.js');
const srv = cp.spawn(process.execPath, [server], { stdio: ['pipe', 'pipe', 'inherit'] });
let buf = '', id = 0; const wait = {};
srv.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (wait[m.id]) wait[m.id](m); } });
const rpc = (method, params) => new Promise(r => { const n = ++id; wait[n] = r; srv.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const call = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result;
const txt = r => r.content.filter(c => c.type === 'text').map(c => c.text).join('\n');
const jobOf = r => txt(r).match(/job (\S+)\)/)[1];
async function finish(r, label) {
  const jid = jobOf(r);
  for (let i = 0; i < 40; i++) { const s = await call('job', { id: jid, wait: 50 }); const t = txt(s);
    if (!/: running/.test(t)) { console.log(`--- ${label}\n${t}`); if (/: failed/.test(t)) throw new Error(label + ' failed'); return s; } }
  throw new Error(label + ' timed out');
}
(async () => {
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'ci', version: '1' } });
  console.log('server', init.result.serverInfo.name, init.result.protocolVersion);
  const tools = (await rpc('tools/list')).result.tools.map(t => t.name); console.log('tools', tools.join(' '));
  await finish(await call('setup', {}), 'setup');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-')), vid = path.join(dir, 'clip.mp4');
  cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=540x960:r=30:d=4', '-f', 'lavfi', '-i', 'sine=f=220:d=4', '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', vid]);
  await finish(await call('transcribe', { video: vid, model: 'base' }), 'transcribe');
  const ad = path.join(dir, 'My Pack', 'Elements'); fs.mkdirSync(ad, { recursive: true });
  cp.execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=white:s=300x120', '-frames:v', '1', path.join(ad, 'ARROW_hand-drawn_01_4K.png')]);
  console.log(txt(await call('my_assets', { action: 'add', folder: path.join(dir, 'My Pack') })));
  const found = txt(await call('my_assets', { action: 'search', query: 'arrow' })); console.log(found); if (!/Arrow hand drawn 01/.test(found)) throw new Error('asset search failed');
  const recipe = { autoSfx: true, fx: [{ type: 'my-asset', start: 0.5, end: 3, params: { asset: 'Arrow hand drawn 01', fit: 'place', size: 0.4, y: 0.3 } }, { type: 'caption-studio', start: 0, end: 'end', params: { style: 'magazine' } }, { type: 'punch-in', start: 1, end: 1.4 }, { type: 'st-poll', start: 2, end: 3.5 }] };
  const st = await finish(await call('render', { video: vid, recipe, stills: '1.2,2.5' }), 'stills');
  if (!st.content.some(c => c.type === 'image')) throw new Error('stills returned no picture');
  await finish(await call('render', { video: vid, recipe, res: 720 }), 'render');
  const out = path.join(dir, 'clip.reel.mp4'); if (!fs.existsSync(out) || fs.statSync(out).size < 10000) throw new Error('no video written');
  console.log('OK', out, fs.statSync(out).size, 'bytes'); srv.stdin.end(); process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
