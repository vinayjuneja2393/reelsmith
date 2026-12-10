#!/usr/bin/env node
/* Reelsmith setup (Windows, macOS, Linux): installs the renderer into ~/reelsmith (or $REELSMITH_HOME) and checks it works.
   Safe to run again: refreshes the engine and skips downloads that are already there.
   Needs: Node 18+, Python 3.9+, ffmpeg. Everything else is fetched. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');

const SKILL = path.join(__dirname, '..', 'skills', 'reel');
const RS = process.env.REELSMITH_HOME || path.join(os.homedir(), 'reelsmith');
const WIN = process.platform === 'win32';

function run(cmd, args, opts = {}) {
  // Windows: only npm is a .cmd script that needs the shell; everything else is an .exe and runs without it (no quoting surprises)
  const r = cp.spawnSync(cmd, args, { encoding: 'utf8', shell: WIN && cmd === 'npm', maxBuffer: 64 << 20, windowsHide: true, ...opts });
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || ''), status: r.status, error: r.error };
}
const have = (cmd, arg = '-version') => run(cmd, [arg]).ok;

function findPython() {
  const tries = WIN ? [['python', []], ['py', ['-3']], ['python3', []]] : [['python3', []], ['python', []]];   // the Python on PATH first: py -3 may pick a newer one without wheels
  for (const [c, pre] of tries) {
    const r = run(c, [...pre, '-c', 'import sys; print(1 if sys.version_info >= (3, 9) else 0)']);
    if (r.ok && r.out.trim().endsWith('1')) return [c, pre];
  }
  return null;
}

async function download(url, dest) {
  const res = await fetch(url); if (!res.ok) throw new Error(`${res.status} ${url}`);
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

function npmGet(tmp, spec) {          // npm pack + untar into tmp/package
  fs.rmSync(path.join(tmp, 'package'), { recursive: true, force: true });
  for (const f of fs.readdirSync(tmp)) if (f.endsWith('.tgz')) fs.rmSync(path.join(tmp, f));
  if (!run('npm', ['pack', spec, '--silent'], { cwd: tmp }).ok) return false;
  const tgz = fs.readdirSync(tmp).find(f => f.endsWith('.tgz'));
  return !!tgz && run('tar', ['xzf', tgz], { cwd: tmp }).ok;
}

function splitSounds(dir) {           // the sound pack ships as one joined MP3 per group
  const idx = JSON.parse(fs.readFileSync(path.join(dir, 'pack.json'), 'utf8')), blobs = {};
  for (const x of idx) {
    blobs[x.from] = blobs[x.from] || fs.readFileSync(path.join(dir, x.from));
    const out = path.join(dir, ...x.file.split('/')); fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, blobs[x.from].subarray(x.offset, x.offset + x.bytes));
  }
  for (const b of Object.keys(blobs)) fs.rmSync(path.join(dir, b));
  fs.rmSync(path.join(dir, 'pack.json')); return idx.length;
}

async function setup(say = console.log) {
  const fail = m => { throw new Error('SETUP FAILED: ' + m); };
  say(`Reelsmith setup -> ${RS}`);
  fs.mkdirSync(RS, { recursive: true });
  // keep downloaded models, refresh everything else
  fs.cpSync(path.join(SKILL, 'engine'), RS, { recursive: true, force: true });
  fs.cpSync(path.join(SKILL, 'references'), path.join(RS, 'references'), { recursive: true, force: true });
  const sd = path.join(RS, 'sounds');
  if (fs.existsSync(path.join(sd, 'pack.json'))) {
    for (const f of fs.readdirSync(sd)) if (fs.statSync(path.join(sd, f)).isDirectory()) fs.rmSync(path.join(sd, f), { recursive: true, force: true });
    say(`${splitSounds(sd)} sound effects ready`);
  }

  for (const t of ['ffmpeg', 'ffprobe']) if (!have(t)) fail(`'${t}' is not installed. Install ffmpeg first: ${WIN ? 'winget install Gyan.FFmpeg' : process.platform === 'darwin' ? 'brew install ffmpeg' : 'sudo apt install ffmpeg'}`);
  if (!have('npm', '--version')) fail("'npm' is not installed (it comes with Node.js: https://nodejs.org)");
  const py = findPython(); if (!py) fail(`Python 3.9+ is not installed: ${WIN ? 'winget install Python.Python.3.12' : 'https://www.python.org/downloads/'}`);
  const [P, PRE] = py, pyrun = (args, o) => run(P, [...PRE, ...args], { env: { ...process.env, PYTHONUTF8: '1' }, ...o });
  fs.writeFileSync(path.join(RS, 'python.json'), JSON.stringify(py));
  say('Python: ' + pyrun(['-c', 'import sys; print(sys.version.split()[0], sys.executable)']).out.trim());

  const missing = mods => pyrun(['-c', 'import importlib.util as u, sys; print(" ".join(p for p in sys.argv[1:] if u.find_spec(p) is None))', ...mods]).out.trim().split(/\s+/).filter(Boolean);
  let pipLog = '';
  const pipInstall = pkgs => [[], ['--user'], ['--break-system-packages']].some(extra => { const r = pyrun(['-m', 'pip', 'install', '-q', ...extra, ...pkgs]); pipLog = r.out; return r.ok; });
  let req = missing(['faster_whisper', 'PIL', 'numpy', 'playwright']);
  if (req.length) {
    const pkgs = req.map(m => ({ faster_whisper: 'faster-whisper', PIL: 'pillow' }[m] || m));
    say('installing Python packages: ' + pkgs.join(' ')); pipInstall(pkgs);
    req = missing(['faster_whisper', 'PIL', 'numpy', 'playwright']); if (req.length) fail('could not install: ' + req.join(' ') + '\n' + pipLog.slice(-1500));
  }
  if (missing(['mediapipe']).length) { say('installing mediapipe (HD person cut-out)'); if (!pipInstall(['mediapipe'])) say("note: mediapipe didn't install - the person cut-out will run in the browser (slower)"); }

  const chrome = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].some(c => !WIN && run('which', [c]).ok);
  if (!chrome) { say("installing Playwright's Chromium (once)"); if (!pyrun(['-m', 'playwright', 'install', 'chromium']).ok) fail('could not install a browser'); }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reelsmith-'));
  try {
    const seg = path.join(RS, 'vendor', 'seg');
    if (!fs.existsSync(path.join(seg, 'selfie_segmentation_solution_simd_wasm_bin.wasm'))) {
      say('fetching the basic cut-out (@mediapipe/selfie_segmentation)');
      if (!npmGet(tmp, '@mediapipe/selfie_segmentation@0.1.1675465747')) fail('npm could not fetch @mediapipe/selfie_segmentation');
      fs.mkdirSync(seg, { recursive: true }); const pk = path.join(tmp, 'package');
      for (const f of fs.readdirSync(pk)) if (f === 'selfie_segmentation.js' || /wasm_bin\.js$|\.wasm$/.test(f)) fs.copyFileSync(path.join(pk, f), path.join(seg, f));
      fs.copyFileSync(path.join(pk, 'selfie_segmentation.binarypb'), path.join(seg, 'graph.png'));
      fs.copyFileSync(path.join(pk, 'selfie_segmentation.tflite'), path.join(seg, 'model.png')); fs.writeFileSync(path.join(seg, 'simd-data.txt'), '');
    }
    const seg2 = path.join(RS, 'vendor', 'seg2');
    if (!fs.existsSync(path.join(seg2, 'wasm', 'vision_wasm_internal.wasm'))) {
      say('fetching the HD cut-out runtime (@mediapipe/tasks-vision 0.10.21)');
      if (!npmGet(tmp, '@mediapipe/tasks-vision@0.10.21')) fail('npm could not fetch @mediapipe/tasks-vision');
      fs.mkdirSync(path.join(seg2, 'wasm'), { recursive: true }); const pk = path.join(tmp, 'package');
      fs.copyFileSync(path.join(pk, 'vision_bundle.mjs'), path.join(seg2, 'vision_bundle.mjs'));
      for (const f of fs.readdirSync(path.join(pk, 'wasm'))) if (f.startsWith('vision_wasm_internal.')) fs.copyFileSync(path.join(pk, 'wasm', f), path.join(seg2, 'wasm', f));
    }
    const mc = path.join(seg2, 'multiclass.png');
    if (!fs.existsSync(mc) || fs.statSync(mc).size < 1e6) {
      say('fetching the HD cut-out model (selfie_multiclass_256x256)');
      try { await download('https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite', mc); }
      catch (e) { fs.rmSync(mc, { force: true }); say("note: couldn't download the HD model - renders will use the basic cut-out"); }
    }
    const rn = path.join(RS, 'rnnoise-std.rnnn.txt');
    if (!fs.existsSync(rn)) { try { await download('https://raw.githubusercontent.com/richardpl/arnndn-models/master/std.rnnn', rn); } catch (e) { say('note: voice clean-up unavailable (model download failed)'); } }

    const cat = run(process.execPath, [path.join(RS, 'catalog.js'), '--json', path.join(RS, 'catalog.json'), '--md', path.join(RS, 'references')]);
    if (!cat.ok) fail('the engine did not load in Node:\n' + cat.out.slice(-800));
    say('test render (one frame)');
    const S = path.join(tmp, 'smoke'); fs.mkdirSync(S);
    const ff = run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=540x960:d=1.5:r=30', '-f', 'lavfi', '-i', 'sine=f=220:d=1.5', '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', path.join(S, 't.mp4')]);
    if (!ff.ok) fail('ffmpeg cannot encode H.264:\n' + ff.out.slice(-400));
    fs.writeFileSync(path.join(S, 'w.json'), '[{"w":"Hello","s":0.1,"e":0.6},{"w":"there","s":0.6,"e":1.1}]');
    fs.writeFileSync(path.join(S, 'r.json'), '{"fx":[{"type":"caption-studio","start":0,"end":"end","params":{"style":"magazine"}},{"type":"behind-me","start":0,"end":1.4,"params":{"text":"OK"}},{"type":"st-poll","start":0,"end":1.4}]}');
    const sm = pyrun([path.join(RS, 'render.py'), '--video', path.join(S, 't.mp4'), '--words', path.join(S, 'w.json'), '--recipe', path.join(S, 'r.json'), '--stills', '0.9', '--out', path.join(S, 'smoke.jpg')]);
    if (!sm.ok) fail('test render failed:\n' + sm.out.slice(-1200));
    if (/native cut-out unavailable/.test(sm.out)) say('note: person cut-out runs in the browser (mediapipe missing) - renders are slower');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  fs.writeFileSync(path.join(RS, 'READY'), new Date().toISOString());
  const c = JSON.parse(fs.readFileSync(path.join(RS, 'catalog.json'), 'utf8'));
  const n = v => Array.isArray(v) ? v.length : Object.keys(v || {}).length;
  say(`READY  (${n(c.fx)} effects, ${n(c.templates)} templates)`);
  return { home: RS, python: py };
}

module.exports = { setup, findPython, RS, SKILL };
if (require.main === module) setup().catch(e => { console.error(e.message); process.exit(1); });
