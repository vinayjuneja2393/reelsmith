#!/usr/bin/env python3
"""Reelsmith renderer — applies an effects recipe to a video headless, with the same engine as the editor.

  render   python3 render.py --video IN.mp4 --recipe recipe.json --words words.json --out OUT.mp4 [--res 1080]
  words    python3 render.py --video IN.mp4 --transcribe-only --words-out words.json        (prints the transcript too)
  stills   python3 render.py --video IN.mp4 --recipe recipe.json --words words.json --stills 1.2,3.5 --out check.jpg
  compare  python3 render.py --video IN.mp4 --words words.json --compare variants.json --at 2.4 --out options.jpg

Join clips / cut a take: repeat --video (path, path@in-out, image@secs), e.g. --video take.mp4@0-4.2 --video take.mp4@5.1-12.
Use the SAME --video list for words, stills and render so the timings line up.

Recipe JSON: {"accent":"#FEBB22","template":"viral-talking-head" | "preset":"hype",
  "fx":[{"type":"orbit-ring","word":"web design","params":{"text":"WEB DESIGN"}},      <- starts when that phrase is spoken
        {"type":"st-poll","start":4,"end":7,"params":{"q":"Framer or Webflow?"}},
        {"type":"swipe","cut":1}, {"type":"focus-pull","cut":"all"}],                    <- transitions centred on cuts
  "matte":"natural","audio":{"studio":true},"assets":{"shot1":"/path/site.png"}}
"end":"end" = end of video. Times accept seconds or m:ss. Unknown effect names or options stop the render with suggestions.
Writes OUT.mp4 and OUT.recipe.json (full project incl. transcript; import it in the editor to tweak).
"""
import argparse, base64, difflib, functools, io, json, os, re, shutil, subprocess, sys, tempfile, threading, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

import os, sys
# Windows: read and write text as UTF-8 (the default there is the old ANSI code page)
if __name__ == '__main__' and os.name == 'nt' and not sys.flags.utf8_mode:
    import subprocess as _sp
    sys.exit(_sp.call([sys.executable, '-X', 'utf8'] + sys.argv))

APP = os.path.dirname(os.path.abspath(__file__))
CHROME = shutil.which('google-chrome') or shutil.which('google-chrome-stable') or shutil.which('chromium') or shutil.which('chromium-browser')
FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--autoplay-policy=no-user-gesture-required']


def launch(p):
    """Google Chrome when installed, otherwise Playwright's own Chromium (setup.sh installs it)"""
    try: return p.chromium.launch(executable_path=CHROME, args=FLAGS, headless=True) if CHROME else p.chromium.launch(args=FLAGS, headless=True)
    except Exception as e: sys.exit(f'could not start the browser ({str(e)[:160]}) — run setup.sh')


def probe(path):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height', '-of', 'json', path])
    j = json.loads(out)
    v = next((s for s in j['streams'] if s['codec_type'] == 'video'), None)
    a = any(s['codec_type'] == 'audio' for s in j['streams'])
    return float(j['format']['duration']), v, a


def transcribe(path, model, t0, t1):
    from faster_whisper import WhisperModel
    import numpy as np
    pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', '16000', '-f', 's16le', '-'])
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0
    m = WhisperModel(model, device='cpu', compute_type='int8')
    segs, info = m.transcribe(audio, word_timestamps=True, vad_filter=True)
    words = []
    for s in segs:
        for w in (s.words or []):
            if w.start >= t1: break
            if w.end <= t0: continue
            words.append({'w': w.word.strip(), 's': round(max(t0, w.start), 3), 'e': round(min(t1, w.end), 3)})   # absolute times
    return [w for w in words if w['w']]


def transcript_lines(words):
    """readable transcript: one line per phrase, with the start time"""
    out, cur, t = [], [], None
    for i, w in enumerate(words):
        if cur and (w['s'] - words[i - 1]['e'] > .55 or re.search(r'[.?!]$', words[i - 1]['w'])):
            out.append((t, ' '.join(cur))); cur = []
        if not cur: t = w['s']
        cur.append(w['w'])
    if cur: out.append((t, ' '.join(cur)))
    return [f"{int(t // 60)}:{t % 60:04.1f}  {s}" for t, s in out]


IMG_EXT = ('png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp')


def is_img(p): return p.lower().rsplit('.', 1)[-1] in IMG_EXT


ASPECTS = {'9:16': (1080, 1920), '4:5': (1080, 1350), '3:4': (1080, 1440), '1:1': (1080, 1080), '2:3': (1080, 1620), '1.91:1': (1080, 566),
           '16:9': (1920, 1080), '4:3': (1440, 1080), '21:9': (2520, 1080), '2:1': (2160, 1080), '9:21': (1080, 2520)}
CODECS = {  # name: (container ext, video args, audio args)
    'h264': ('mp4', ['-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-profile:v', 'high'], ['-c:a', 'aac']),
    'hevc': ('mp4', ['-c:v', 'libx265', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-tag:v', 'hvc1', '-x265-params', 'log-level=error'], ['-c:a', 'aac']),
    'av1': ('mp4', ['-c:v', 'libsvtav1', '-preset', '6', '-pix_fmt', 'yuv420p'], ['-c:a', 'aac']),
    'vp9': ('webm', ['-c:v', 'libvpx-vp9', '-b:v', '0', '-row-mt', '1', '-pix_fmt', 'yuv420p'], ['-c:a', 'libopus']),
    'vp8': ('webm', ['-c:v', 'libvpx', '-b:v', '8M', '-pix_fmt', 'yuv420p'], ['-c:a', 'libopus']),
    'prores': ('mov', ['-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le', '-vendor', 'apl0'], ['-c:a', 'pcm_s16le']),
}
DEF_CRF = {'h264': 18, 'hevc': 22, 'av1': 30, 'vp9': 31, 'vp8': None, 'prores': None}


def resolve_template(t):
    """template id, path to .json, or spec dict -> spec dict (built-ins come from templates.js via node)."""
    if not t: return None
    if isinstance(t, dict): return t
    if os.path.exists(t):
        j = json.load(open(t)); return j[0] if isinstance(j, list) else j.get('templates', [j])[0] if 'templates' in j else j
    js = ("global.window=global;for(const f of ['engine.js','fx-signature.js','templates.js'])require(process.argv[1]+'/'+f);"
          "const t=window.Reelsmith.TEMPLATES.find(x=>x.id===process.argv[2]);if(!t){console.error('unknown template: '+process.argv[2]+'. Known: '+window.Reelsmith.TEMPLATES.map(x=>x.id).join(', '));process.exit(2)}console.log(JSON.stringify(t))")
    r = subprocess.run(['node', '-e', js, APP, t], capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr.strip())
    return json.loads(r.stdout)


RNN = os.path.join(APP, 'rnnoise-std.rnnn.txt')


def atempo_chain(k):
    parts = []
    while k > 2.0: parts.append('atempo=2.0'); k /= 2.0
    while k < 0.5: parts.append('atempo=0.5'); k /= 0.5
    parts.append(f'atempo={k:.4f}'); return ','.join(parts)


def build_timeline(clips, work, fps, size=(1080, 1920), audio_opts=None):
    """clips: [{path, track, start, in, out, speed, volume, muted, fit, zoom, x, y, bg}] -> (base.mp4 incl. final mix, voice.wav|None, D)"""
    W, H = size; A = audio_opts or {}
    vids = sorted([c for c in clips if c['track'] == 'video'], key=lambda c: c['start'])
    auds = [c for c in clips if c['track'] == 'audio']
    if not vids: sys.exit('no video clips on the timeline')
    L = lambda c: (c['out'] - c['in']) / (c.get('speed') or 1)
    D = round(max(c['start'] + L(c) for c in vids), 3)
    args, fil, segs = [], [], []
    for idx, c in enumerate(vids + auds):
        c['_i'] = idx
        if is_img(c['path']): args.extend(['-loop', '1', '-framerate', str(fps), '-t', str(L(c) + 1), '-i', c['path']])
        else: args.extend(['-i', c['path']])
    t, k = 0.0, 0
    for c in vids:
        gap = round(c['start'] - t, 3)
        if gap > 0.02:
            fil.append(f'color=c=black:s={W}x{H}:r={fps}:d={gap},format=yuv420p,setsar=1[g{k}]'); segs.append(f'[g{k}]'); k += 1
        i, sp, ln = c['_i'], c.get('speed') or 1, L(c)
        iw, ih = (Image_size(c['path']))
        fit, z = c.get('fit') or 'fill', c.get('zoom') or 1
        s0 = (max if fit == 'fill' else min)(W / iw, H / ih) * z
        sw, sh = max(2, int(round(iw * s0 / 2)) * 2), max(2, int(round(ih * s0 / 2)) * 2)
        ox, oy = int(round((W - sw) / 2 + (c.get('x') or 0) * W)), int(round((H - sh) / 2 + (c.get('y') or 0) * H))
        src = f'[{i}:v]trim=duration={ln}' if is_img(c['path']) else f'[{i}:v]trim=start={c["in"]}:end={c["out"]},setpts=(PTS-STARTPTS)/{sp}'
        fil.append(f'{src},setpts=PTS-STARTPTS,fps={fps},setsar=1,split=2[fa{k}][fb{k}]')
        if fit == 'blur': fil.append(f'[fa{k}]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=40:2,eq=brightness=-0.12[bg{k}]')
        else: fil.append(f'[fa{k}]scale=16:16,drawbox=c={(c.get("bg") or "#000000").replace("#", "0x")}:t=fill,scale={W}:{H}[bg{k}]')
        fil.append(f'[fb{k}]scale={sw}:{sh}:flags=lanczos[fg{k}]')   # sharper when enlarging (720p -> 4K)
        fil.append(f'[bg{k}][fg{k}]overlay={ox}:{oy}:shortest=1,trim=duration={ln},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[s{k}]'); segs.append(f'[s{k}]'); k += 1
        t = c['start'] + ln
    fil.append(''.join(segs) + f'concat=n={len(segs)}:v=1:a=0[v]')
    voice, music = [], []
    for c in vids + auds:
        if c.get('muted') or is_img(c['path']) or not probe(c['path'])[2]: continue
        i, sp, ms = c['_i'], c.get('speed') or 1, int(round(c['start'] * 1000)); lab = f'a{i}'; ln = L(c)
        chain = f'[{i}:a]atrim=start={c["in"]}:end={c["out"]},asetpts=PTS-STARTPTS,' + (atempo_chain(sp) + ',' if abs(sp - 1) > 1e-3 else '') + f'aformat=sample_rates=48000:channel_layouts=stereo,volume={c.get("volume", 1)}'
        if c['track'] == 'audio':
            fi, fo = min(A.get('fadeIn', 0) or 0, ln / 2), min(A.get('fadeOut', 0) or 0, ln / 2)
            if fi > 0: chain += f',afade=t=in:st=0:d={fi}'
            if fo > 0: chain += f',afade=t=out:st={max(0, ln - fo)}:d={fo}'
        fil.append(chain + f',adelay={ms}|{ms}[{lab}]'); (voice if c['track'] == 'video' else music).append(lab)
    out = os.path.join(work, 'base.mp4'); vo = None; maps = ['-map', '[v]']
    mix = lambda labs: ''.join(f'[{l}]' for l in labs) + (f'amix=inputs={len(labs)}:normalize=0:duration=longest,' if len(labs) > 1 else '')
    if voice or music:
        if voice:
            vchain = mix(voice) + f'apad,atrim=0:{D}'
            if A.get('studio'):
                st = A.get('strength', .85)
                vchain += f',arnndn=m={RNN}:mix={st:.2f},agate=threshold=0.012:ratio=6:attack=5:release=180'
                if A.get('enhance', True): vchain += ',highpass=f=85,equalizer=f=260:t=q:w=1:g=-2.5,equalizer=f=3200:t=q:w=0.9:g=3.5,highshelf=f=9000:g=2.5,acompressor=threshold=0.063:ratio=3.5:attack=4:release=160:makeup=1.6'
            fil.append(vchain + (',asplit=3[vx][vo][vsc]' if music and A.get('duck') else ',asplit=2[vx][vo]')); vo = os.path.join(work, 'voice.wav')
        if music:
            mlab = mix(music) + f'apad,atrim=0:{D}[mus]'; fil.append(mlab)
            if voice and A.get('duck'):
                fil.append(f'[mus][vsc]sidechaincompress=threshold=0.02:ratio={2 + 18 * A.get("duckAmt", .7):.1f}:attack=40:release=500:makeup=1[mud]'); ml = '[mud]'
            else: ml = '[mus]'
        fin = ('[vx]' if voice else '') + (ml if music else '')
        n = (1 if voice else 0) + (1 if music else 0)
        fin += (f'amix=inputs={n}:normalize=0:duration=longest,' if n > 1 else 'anull,') + f'atrim=0:{D}'
        if A.get('normalize', True): fin += ',loudnorm=I=-14:TP=-1.5:LRA=11'
        fil.append(fin + ',aresample=48000[a]')
        maps += ['-map', '[a]', '-c:a', 'aac', '-b:a', '192k']
    cmd = ['ffmpeg', '-v', 'error', '-y'] + args + ['-filter_complex', ';'.join(fil)] + maps + ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', '-r', str(fps), '-t', str(D), out]
    if vo: cmd += ['-map', '[vo]', '-ac', '1', '-ar', '16000', vo]
    subprocess.check_call(cmd)
    return out, vo, D




def Image_size(p):
    o = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:stream_side_data=rotation', '-of', 'json', p]))
    s = o['streams'][0]; w, h = s['width'], s['height']
    rot = next((abs(int(d.get('rotation', 0))) for d in s.get('side_data_list', []) if 'rotation' in d), 0)
    return (h, w) if rot in (90, 270) else (w, h)


def parse_t(x):
    if isinstance(x, (int, float)): return float(x)
    x = str(x).strip()
    if ':' in x:
        m, s = x.split(':', 1); return int(m) * 60 + float(s)
    return float(x)


# ---------------------------------------------------------------- catalog + recipe checks
def load_catalog():
    p = os.path.join(APP, 'catalog.json')
    if not os.path.exists(p) or os.path.getmtime(p) < max(os.path.getmtime(os.path.join(APP, f)) for f in os.listdir(APP) if f.endswith('.js')):
        subprocess.check_call(['node', os.path.join(APP, 'catalog.js'), '--json', p], stdout=subprocess.DEVNULL)
    return json.load(open(p))


def norm(s): return re.sub(r"[^\w%$#@']+", '', str(s).lower()).replace("'", '')


def find_phrase(words, phrase, nth=1, after=0.0):
    toks = [norm(x) for x in str(phrase).split() if norm(x)]
    W = [norm(w['w']) for w in words]
    if not toks: return None
    hits = []
    for i in range(len(W) - len(toks) + 1):
        if words[i]['s'] < after - 1e-6: continue
        if all(W[i + j] == toks[j] or (len(toks[j]) > 2 and W[i + j].startswith(toks[j])) for j in range(len(toks))): hits.append(i)
    if len(hits) >= nth: return hits[nth - 1], hits[nth - 1] + len(toks) - 1
    return None



# ---------------- sound effects ----------------
def load_my_assets():
    """your own asset folders, indexed with: node ~/reelsmith/assets-cli.js add "<folder>" (files stay where they are)"""
    p = os.path.join(os.environ.get('REELSMITH_HOME') or os.path.join(os.path.expanduser('~'), 'reelsmith'), 'my-assets.json')
    try: return [it for it in json.load(open(p, encoding='utf-8')).get('items', []) if os.path.exists(it['path'])]
    except Exception: return []


def resolve_my_assets(fxs, recipe, problems):
    """effects of type my-asset may name a file by its plain name ("Light leak 04") or by path"""
    mine = None
    for i, f in enumerate(fxs):
        if f.get('type') != 'my-asset': continue
        pa = (f.get('params') or {}); want = str(pa.get('asset') or '').strip()
        if not want or want in (recipe.get('assets') or {}): continue
        if os.path.exists(os.path.expanduser(want)): recipe.setdefault('assets', {})[want] = os.path.expanduser(want); continue
        if mine is None: mine = load_my_assets()
        hit = next((it for it in mine if norm(it['name']) == norm(want)), None)
        if not hit:
            near = difflib.get_close_matches(norm(want), [norm(it['name']) for it in mine], n=3, cutoff=.5)
            names = {norm(it['name']): it['name'] for it in mine}
            problems.append(f'my-asset {i + 1}: no asset called "{want}"' + (f' (closest: {", ".join(names[n] for n in near)})' if near else ' (add your folder: node ~/reelsmith/assets-cli.js add "<folder>")'))
            continue
        recipe.setdefault('assets', {})[want] = hit['path']


def load_sound_rules():
    """kind-of-sound per effect, preferred pack names and volumes: read from sounds.js so the editor and renderer agree"""
    js = "global.window=global;require(process.argv[1]);const S=window.ReelSounds;console.log(JSON.stringify({kindOf:S.KIND_OF,sticker:S.STICKER_KIND,picks:S.PICKS,vol:S.VOL,builtKind:S.BUILT_KIND}))"
    return json.loads(subprocess.check_output(['node', '-e', js, os.path.join(APP, 'sounds.js')]))


def load_sounds(folder):
    """{normalised name: (file path, display name)} from a sound pack folder (sounds.json, else every audio file)"""
    out = {}
    if not folder or not os.path.isdir(folder):
        for it in load_my_assets():
            if it.get('kind') == 'audio': out.setdefault(norm(it['name']), (it['path'], it['name']))
        return out
    meta = os.path.join(folder, 'sounds.json')
    if os.path.exists(meta):
        for s in json.load(open(meta)):
            fp = os.path.join(folder, s['file'])
            if os.path.exists(fp): out[norm(s['name'])] = (fp, s['name'])
    for it in load_my_assets():
        if it.get('kind') == 'audio': out.setdefault(norm(it['name']), (it['path'], it['name']))
    for dp, _, fs in os.walk(folder):
        for f in fs:
            if f.lower().endswith(('.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac')):
                out.setdefault(norm(os.path.splitext(f)[0]), (os.path.join(dp, f), os.path.splitext(f)[0]))
    return out


def sfx_events(recipe, fx_rel, words_abs, t0, D, CAT, sounds, rules):
    """sound effects to lay over the video, times relative to the output. Returns ([(t, path, vol, name)], problems)"""
    probs, ev = [], []
    def pick(kind, i=0):
        c = [n for n in rules['picks'].get(kind, []) if norm(n) in sounds]
        return c[i % len(c)] if c else None
    def kind_of(f):
        t = f.get('type', '')
        if t.startswith('st-'): return rules['sticker'].get(t[3:], 'pop')
        return rules['kindOf'].get(t)
    def resolve(name):
        if norm(name) in sounds: return sounds[norm(name)]
        k = rules['builtKind'].get(name) or next((v for kk, v in rules['builtKind'].items() if norm(kk) == norm(name)), None)
        if k and pick(k): return sounds[norm(pick(k))]          # an editor built-in ("Simple whoosh") → the pack's sound of that kind
        return None
    for i, e in enumerate(recipe.get('sfx') or []):
        name = e.get('sound') or e.get('name')
        if not name: probs.append(f'sfx {i + 1}: no "sound"'); continue
        if e.get('word'):
            hit = find_phrase(words_abs, e['word'], int(e.get('nth', 1)))
            if not hit: probs.append(f'sfx {i + 1}: "{e["word"]}" isn\'t in the transcript'); continue
            at = words_abs[hit[0]]['s'] + float(e.get('offset', 0)) - t0
        else:
            try: at = parse_t(e.get('at', 0)) - t0
            except ValueError: probs.append(f'sfx {i + 1}: bad time {e.get("at")}'); continue
        r = resolve(name)
        if not r:
            near = difflib.get_close_matches(norm(name), list(sounds), n=3, cutoff=.5)
            probs.append(f'sfx {i + 1}: no sound called "{name}"' + (f' (closest: {", ".join(sounds[n][1] for n in near)})' if near else '')); continue
        ev.append((at, r[0], float(e.get('vol', .6)), r[1], False))
    if recipe.get('autoSfx'):
        used = {}
        for f in sorted(fx_rel, key=lambda f: f['start']):
            k = kind_of(f)
            if not k: continue
            used[k] = used.get(k, 0) + 1; nm = pick(k, used[k] - 1)
            if not nm: continue
            at = f['start']
            if k == 'whoosh' and (CAT['fx'].get(f['type']) or {}).get('cat') == 'Transition': at = f['start'] + (f['end'] - f['start']) / 2 - .25
            ev.append((at, sounds[norm(nm)][0], rules['vol'].get(k, .5), nm, True))
            if k == 'count' and pick('countEnd'):
                ev.append((f['start'] + min(1.4, (f['end'] - f['start']) * .7), sounds[norm(pick('countEnd'))][0], rules['vol']['countEnd'], pick('countEnd'), True))
    ev.sort(key=lambda x: x[0]); out = []
    for x in ev:
        if x[0] < 0 or x[0] >= D - .05: continue
        if out and x[0] - out[-1][0] < .2 and x[1] != out[-1][1]: continue
        out.append(x)
    return out, probs


def mix_sfx(video, events, gain, aargs, codec):
    """lay sound effects over the finished video's audio (video stream copied)"""
    if not events: return
    has_a = bool(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', video], capture_output=True, text=True).stdout.strip())
    ins = ['-i', video] + ([] if has_a else ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'])
    off = 1 if has_a else 2; parts = []; labels = ['[0:a]' if has_a else '[1:a]']
    for j, (t, path, vol, *_) in enumerate(events):
        ins += ['-i', path]; ms = max(0, int(round(t * 1000)))
        parts.append(f'[{j + off}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={vol * gain:.3f},adelay={ms}|{ms}[s{j}]'); labels.append(f'[s{j}]')
    fc = ';'.join(parts) + f";{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=first:dropout_transition=0,alimiter=limit=0.95:level=false[a]"
    tmp = video + '.sfx' + os.path.splitext(video)[1]
    subprocess.check_call(['ffmpeg', '-v', 'error', '-y'] + ins + ['-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'copy'] + aargs + (['-b:a', '192k'] if codec != 'prores' else []) + ['-shortest', tmp])
    os.replace(tmp, video)

def near_phrases(words, phrase, n=3):
    k = max(1, len(str(phrase).split())); grams = [' '.join(w['w'] for w in words[i:i + k]) for i in range(len(words) - k + 1)]
    return difflib.get_close_matches(str(phrase), grams, n=n, cutoff=.45)


def resolve_fx(fx_list, words, cuts, D, CAT, compare_at=None):
    """turns word anchors / cut anchors / durations into start-end times and checks every effect + setting against the engine"""
    F, out, errs, warns = CAT['fx'], [], [], []
    for i, f in enumerate(fx_list):
        f = dict(f); t = f.get('type'); tag = f'fx #{i + 1} ({t})'
        if t not in F:
            sug = difflib.get_close_matches(str(t), list(F), n=4, cutoff=.5)
            sug += [k for k, d in F.items() if str(t).lower().replace('-', ' ') in (d['name'] + ' ' + k).lower().replace('-', ' ') and k not in sug][:4]
            errs.append(f"{tag}: unknown effect" + (f" — did you mean: {', '.join(sug[:6])}" if sug else ' — run catalog.js to list them')); continue
        d = F[t]; dd = d.get('dur'); dur = float(f['dur']) if f.get('dur') is not None else (float(dd) if dd is not None else 3.0)
        ps = d.get('params', {})
        for k, v in (f.get('params') or {}).items():
            if k not in ps: warns.append(f"{tag}: '{k}' isn't one of its settings ({', '.join(ps) or 'none'}) — ignored"); continue
            opts = ps[k].get('options')
            if opts and str(v) not in [str(o) for o in opts]:
                errs.append(f"{tag}: {k}={v!r} isn't an option — use one of: {', '.join(map(str, opts))}")
        if 'cut' in f:
            if not cuts: errs.append(f"{tag}: anchored to a cut, but there are no cuts (join clips with several --video)"); continue
            pick = range(len(cuts)) if f['cut'] == 'all' else [int(f['cut']) - 1]
            for ci in pick:
                if not 0 <= ci < len(cuts): errs.append(f"{tag}: cut {ci + 1} doesn't exist (there are {len(cuts)})"); continue
                g = {k: v for k, v in f.items() if k not in ('cut', 'dur')}; g['start'] = max(0, cuts[ci] - dur / 2); g['end'] = min(D, cuts[ci] + dur / 2); out.append(g)
            continue
        if 'word' in f:
            hit = find_phrase(words, f['word'], int(f.get('nth', 1)), parse_t(f.get('after', 0)))
            if not hit:
                nb = near_phrases(words, f['word'])
                errs.append(f"{tag}: \"{f['word']}\" isn't in the transcript" + (f" — closest: {' | '.join(nb)}" if nb else '')); continue
            f['start'] = max(0.0, words[hit[0]]['s'] - float(f.get('lead', .08)))
            if 'end' not in f: f['end'] = max(f['start'] + dur, words[hit[1]]['e'] + .3) if f.get('hold_phrase') else f['start'] + dur
        elif compare_at is not None and 'start' not in f:
            if d.get('cat') == 'Transition': f['start'] = compare_at - dur / 2
            elif dur <= 0 or d.get('full'): f['start'], f['end'] = 0, D
            else: f['start'] = max(0, compare_at - float((d.get('thumb') or {}).get('at') or min(1.0, dur * .45)))
        f['start'] = parse_t(f.get('start', 0))
        if f.get('end') in (None, 'end'): f['end'] = D if f.get('end') == 'end' or dur <= 0 else f['start'] + dur
        f['end'] = min(D, parse_t(f['end']))
        if f['end'] <= f['start']: errs.append(f"{tag}: ends before it starts ({f['start']:.2f}–{f['end']:.2f}s, video is {D:.2f}s)"); continue
        for k in ('word', 'nth', 'after', 'lead', 'dur', 'hold_phrase'): f.pop(k, None)
        f.setdefault('params', {})
        f.setdefault('id', f"{t}-{i}-{int(f['start'] * 1000)}")
        out.append(f)
    return out, errs, warns


# ---------------------------------------------------------------- contact sheets
def contact_sheet(items, out, cols=None, w=360, title=None):
    """items: [(PIL.Image, label)] -> one labelled grid image"""
    from PIL import Image, ImageDraw, ImageFont
    n = len(items); cols = cols or min(n, 4); rows = -(-n // cols)
    im0 = items[0][0]; th = int(im0.height * w / im0.width); lab, pad = 46, 14
    top = 44 if title else 0
    S = Image.new('RGB', (cols * w + (cols + 1) * pad, top + rows * (th + lab) + (rows + 1) * pad), (17, 17, 20)); D = ImageDraw.Draw(S)
    def font(sz):
        for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'):
            if os.path.exists(f): return ImageFont.truetype(f, sz)
        try: return ImageFont.load_default(size=sz)
        except TypeError: return ImageFont.load_default()
    f1, f2 = font(max(11, min(17, w // 14))), font(22)
    if title: D.text((pad, 12), title, fill=(236, 236, 240), font=f2)
    for k, (im, label) in enumerate(items):
        r, c = divmod(k, cols); x = pad + c * (w + pad); y = top + pad + r * (th + lab + pad)
        S.paste(im.convert('RGB').resize((w, th), Image.LANCZOS), (x, y))
        words, lines = f"{k + 1}. {label}".split(), ['']   # wrap the label onto two lines, cut off only after that
        for wd in words:
            t = (lines[-1] + ' ' + wd).strip()
            if D.textlength(t, font=f1) <= w - 4 or not lines[-1]: lines[-1] = t
            elif len(lines) < 2: lines.append(wd)
            else: lines[-1] = t; break
        if len(lines) == 2 and len(' '.join(lines)) < len(f"{k + 1}. {label}"): lines[1] += ' …'
        for li, t in enumerate(lines):
            while len(t) > 4 and D.textlength(t, font=f1) > w - 4: t = t[:-2] + '…' if not t.endswith('…') else t[:-2] + '…'
            D.text((x + 2, y + th + 6 + li * (f1.size + 4)), t, fill=(236, 236, 240), font=f1)
    S.save(out, quality=90)
    return out


# ---------------------------------------------------------------- HD person cut-out, natively
class Masker:
    """Google's multiclass selfie model (hair, skin, clothes and accessories all count as the person) run through MediaPipe
    in Python — about 4x faster than in the browser. The page refines the edges against the full-res frame as usual."""
    def __init__(self):
        os.environ.setdefault('GLOG_minloglevel', '2'); os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '3')
        devnull, saved = os.open(os.devnull, os.O_WRONLY), os.dup(2); os.dup2(devnull, 2)   # MediaPipe is chatty on stderr
        try:
            import numpy as np, mediapipe as mp
            from mediapipe.tasks import python as mpt
            from mediapipe.tasks.python import vision
            buf = open(os.path.join(APP, 'vendor', 'seg2', 'multiclass.png'), 'rb').read()
            if len(buf) < 1e6: raise RuntimeError('HD model file missing')
            self.np, self.mp = np, mp
            self.seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(base_options=mpt.BaseOptions(model_asset_buffer=buf),
                running_mode=vision.RunningMode.IMAGE, output_confidence_masks=True, output_category_mask=False))
            self.seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.zeros((64, 64, 3), np.uint8)))
        finally: os.dup2(saved, 2); os.close(saved); os.close(devnull)

    def make(self, src, dst):
        from PIL import Image
        im = Image.open(src).convert('RGB'); k = min(1.0, 512 / max(im.size))
        if k < 1: im = im.resize((max(16, round(im.width * k)), max(16, round(im.height * k))), Image.BILINEAR)
        arr = self.np.ascontiguousarray(self.np.asarray(im))
        r = self.seg.segment(self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=arr))
        bg = r.confidence_masks[0].numpy_view().reshape(arr.shape[0], arr.shape[1])
        a = (self.np.clip(1 - bg, 0, 1) * 255).astype(self.np.uint8)
        Image.fromarray(self.np.dstack([self.np.full_like(a, 255)] * 3 + [a]), 'RGBA').save(dst, compress_level=1)


    def close(self):
        devnull, saved = os.open(os.devnull, os.O_WRONLY), os.dup(2); os.dup2(devnull, 2)
        try: self.seg.close()
        except Exception: pass
        finally: os.dup2(saved, 2); os.close(saved); os.close(devnull)


_MASKER = []
def close_masker():
    if _MASKER and _MASKER[0]: _MASKER[0].close(); _MASKER[0] = None


def get_masker():
    if not _MASKER:
        try: _MASKER.append(Masker())
        except Exception as e:
            print(f'note: native cut-out unavailable ({str(e)[:90]}) — using the browser one (slower)', flush=True); _MASKER.append(None)
    return _MASKER[0]


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--video', action='append', default=[], help='repeat to join clips in order (videos or images, path or path@in-out / image@secs)')
    ap.add_argument('--sounds', default=os.path.join(APP, 'sounds'), help='sound-effects pack folder (default: sounds/ next to render.py)'); ap.add_argument('--sfx-volume', type=float, default=1.0)
    ap.add_argument('--auto-sfx', action='store_true', help='a fitting sound on every effect (same as "autoSfx": true in the recipe)')
    ap.add_argument('--music', help='background music file'); ap.add_argument('--music-volume', type=float, default=.25)
    ap.add_argument('--media', action='append', default=[], help='id=path or name=path for recipe media'); ap.add_argument('--media-dir', help='folder holding the files an editor recipe uses')
    ap.add_argument('--recipe'); ap.add_argument('--preset'); ap.add_argument('--words', help='words.json from --transcribe-only (skips transcribing again)')
    ap.add_argument('--whisper', default='small', help='speech model: base (fast) / small (default, better) / medium'); ap.add_argument('--fps', type=float, default=30)
    ap.add_argument('--trim', help='start:end in seconds, e.g. 0:30'); ap.add_argument('--preview', type=float, help='render only N seconds')
    ap.add_argument('--no-captions-transcribe', action='store_true'); ap.add_argument('--aspect', choices=list(ASPECTS) + ['custom'])
    ap.add_argument('--studio', action='store_true', help='Studio Sound voice cleanup'); ap.add_argument('--no-normalize', action='store_true'); ap.add_argument('--fit', choices=['fill', 'fit', 'blur'], help='framing for --video clips')
    ap.add_argument('--template', help='template id (e.g. viral-talking-head) or a .json template file'); ap.add_argument('--size', help='custom canvas WxH, e.g. 1080x1080')
    ap.add_argument('--codec', choices=list(CODECS), default='h264'); ap.add_argument('--crf', type=int, help='quality (lower = better)'); ap.add_argument('--bitrate', help='e.g. 12M (overrides crf)')
    ap.add_argument('--res', type=int, help='output short side, rendered natively: 720/1080/1440/2160 (default 1080)')
    ap.add_argument('--format', choices=['video', 'gif'], default='video'); ap.add_argument('--gif-width', type=int, default=480); ap.add_argument('--gif-fps', type=int, default=15)
    ap.add_argument('--transcribe-only', action='store_true', help='just transcribe (writes --words-out) and print the transcript')
    ap.add_argument('--words-out', help='where to save words.json')
    ap.add_argument('--stills', help='comma-separated times: render only these frames into a contact sheet (--out .jpg)')
    ap.add_argument('--compare', help='variants.json: [{"label":..,"fx":[..]}] rendered side by side at --at times')
    ap.add_argument('--at', help='time(s) for --compare, comma-separated (or a spoken phrase in quotes)')
    ap.add_argument('--cols', type=int); ap.add_argument('--thumb', type=int, default=360, help='contact-sheet tile width'); ap.add_argument('--title', help='heading on the contact sheet')
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    CAT = load_catalog()

    recipe = json.load(open(a.recipe)) if a.recipe else {}
    if a.preset: recipe['preset'] = a.preset
    if a.template: recipe['template'] = a.template
    if a.auto_sfx: recipe['autoSfx'] = True
    if recipe.get('preset') and recipe['preset'] not in CAT['styles']: sys.exit(f"unknown style preset '{recipe['preset']}' — use one of: {', '.join(CAT['styles'])}")
    tpl = resolve_template(recipe.get('template'))
    if tpl:
        if tpl.get('audio'): recipe['audio'] = dict(tpl['audio'], **(recipe.get('audio') or {}))
        if tpl.get('aspect') and not recipe.get('aspect'): recipe['aspect'] = tpl['aspect']
        print(f"template: {tpl.get('name', tpl.get('id'))}" + (' (your captions replace its own)' if tpl.get('captions') and any(f.get('type') in ('pop-captions', 'caption-studio', 'subtle-captions') or CAT['fx'].get(f.get('type'), {}).get('kind') == 'Captions' for f in recipe.get('fx', [])) else ''), flush=True)
    work = tempfile.mkdtemp(prefix='reelsmith-'); voice = None
    # ---- resolve media + build the multi-clip timeline ----
    paths = {}
    for m in a.media:
        k, v = m.split('=', 1); paths[k] = v
    meta = recipe.get('media') or {}
    for mid, m in meta.items():
        if mid in paths: continue
        if m.get('name') in paths: paths[mid] = paths[m['name']]
        elif a.media_dir and os.path.exists(os.path.join(a.media_dir, m.get('name', ''))): paths[mid] = os.path.join(a.media_dir, m['name'])
    clips = []
    if recipe.get('clips') and not a.video:
        for c in recipe['clips']:
            p = paths.get(c['media'])
            if not p: sys.exit(f"missing file for media {c['media']} ({meta.get(c['media'], {}).get('name')}) — pass --media-dir or --media")
            clips.append(dict(c, path=p))
    elif a.video:
        t = 0.0
        for v in a.video:
            p, _, rng = v.partition('@')
            if not os.path.exists(p): sys.exit(f'file not found: {p}')
            if is_img(p): i0, i1 = 0.0, float(rng or 3)
            else:
                d = probe(p)[0]
                if rng and '-' in rng: x, y = rng.split('-', 1); i0, i1 = parse_t(x or 0), min(d, parse_t(y)) if y else d
                else: i0, i1 = 0.0, d
            clips.append({'path': p, 'track': 'video', 'start': t, 'in': i0, 'out': i1, 'volume': 1, 'fit': a.fit or 'fill'}); t += i1 - i0
    else: sys.exit('pass --video (or a recipe with clips + --media-dir)')
    if a.music: clips.append({'path': a.music, 'track': 'audio', 'start': 0, 'in': 0, 'out': probe(a.music)[0], 'volume': a.music_volume})
    aspect = 'custom' if a.size else (a.aspect or recipe.get('aspect') or '9:16')
    if aspect == 'custom':
        w, h = (a.size or 'x'.join(map(str, recipe.get('size') or [1080, 1920]))).lower().split('x'); size = (int(w) // 2 * 2, int(h) // 2 * 2)
    else: size = ASPECTS[aspect]
    if a.res and not a.transcribe_only:   # render natively at the asked size (no upscaling)
        sc = a.res / min(size); size = (int(round(size[0] * sc / 2)) * 2, int(round(size[1] * sc / 2)) * 2)
    vclips = sorted([c for c in clips if c['track'] == 'video'], key=lambda c: c['start'])
    cuts = [c['start'] for c in vclips[1:]]
    audio_opts = dict({'studio': False, 'strength': .85, 'enhance': True, 'normalize': True, 'duck': True, 'duckAmt': .7, 'fadeIn': .5, 'fadeOut': 1.5}, **(recipe.get('audio') or {}))
    if a.studio: audio_opts['studio'] = True
    if a.no_normalize: audio_opts['normalize'] = False
    tl_size = (540, 960) if a.transcribe_only else size
    print(f'building {aspect} timeline {tl_size[0]}x{tl_size[1]} from {len(clips)} clip(s)…', flush=True)
    base, voice, _ = build_timeline(clips, work, a.fps, tl_size, audio_opts)
    for aid, p in paths.items():
        if is_img(p) or (meta.get(aid, {}).get('type') == 'video'): recipe.setdefault('assets', {}).setdefault(aid, p)
    dur, vinfo, has_audio = probe(base)
    t0, t1 = 0.0, dur
    if a.trim:
        s, e = a.trim.split(':', 1) if a.trim.count(':') == 1 else a.trim.split(',')
        t0, t1 = parse_t(s or 0), parse_t(e) if e else dur
    if a.preview: t1 = min(t1, t0 + a.preview)
    D = round(t1 - t0, 3)

    # ---- words (absolute timeline times; the engine gets them shifted into the trimmed window) ----
    if a.words: words_abs = json.load(open(a.words)); words_abs = words_abs.get('words', words_abs) if isinstance(words_abs, dict) else words_abs
    elif recipe.get('words'): words_abs = recipe['words']
    elif a.no_captions_transcribe: words_abs = []
    else:
        print(f'transcribing ({a.whisper} model)…', flush=True); words_abs = transcribe(voice or base, a.whisper, t0, t1)
    if a.words_out: json.dump(words_abs, open(a.words_out, 'w'), indent=0)
    if a.transcribe_only:
        print(f'{len(words_abs)} words, {D:.1f}s' + (f", cuts at {', '.join(f'{c:.2f}' for c in cuts)}s" if cuts else ''))
        print('\n'.join(transcript_lines(words_abs)))
        shutil.rmtree(work, ignore_errors=True); return
    words = [{'w': w['w'], 's': round(max(0.0, w['s'] - t0), 3), 'e': round(min(D, w['e'] - t0), 3)} for w in words_abs if w['e'] > t0 and w['s'] < t1]
    print(f'{len(words)} words, {D:.1f}s, {size[0]}x{size[1]}' + (f' (trimmed {t0:.2f}–{t1:.2f}s)' if t0 or t1 < dur else ''), flush=True)
    cuts_rel = [c - t0 for c in cuts if t0 < c < t1]

    def window(fxs):   # effects are placed on the full timeline, then shifted into the trimmed window
        out = []
        for f in fxs:
            st, en = f['start'] - t0, f['end'] - t0
            if en <= 0 or st >= D: continue
            out.append(dict(f, start=round(max(0.0, st), 3), end=round(min(D, en), 3)))
        return out

    # ---- effects: anchors + checks ----
    compare_ats = None
    if a.compare:
        ats = []
        for x in (a.at or '').split(','):
            x = x.strip().strip('"\'')
            if not x: continue
            try: ats.append(parse_t(x))
            except ValueError:
                hit = find_phrase(words_abs, x)
                if not hit: sys.exit(f'--at "{x}" isn\'t in the transcript')
                ats.append(min(t1 - .05, words_abs[hit[0]]['s'] + .9))
        compare_ats = ats or [round(t0 + D * .4, 2)]
    fx_abs, errs, warns = resolve_fx(recipe.get('fx', []), words_abs, cuts, t1, CAT)
    fx = window(fx_abs)
    variants = []
    if a.compare:
        V = json.load(open(a.compare)); V = V.get('variants', V) if isinstance(V, dict) else V
        for vi, v in enumerate(V):
            vfx, e2, w2 = resolve_fx(v.get('fx', []), words_abs, cuts, t1, CAT, compare_at=float(v['at']) if v.get('at') is not None else compare_ats[0])
            errs += [f"variant {vi + 1} ({v.get('label', '')}): {m}" for m in e2]; warns += w2
            vv = dict(v, fx=fx + window(vfx))
            if v.get('at') is not None: vv['at'] = float(v['at']) - t0
            variants.append(vv)
        compare_ats = [x - t0 for x in compare_ats]
    resolve_my_assets(fx + [g for v in variants for g in v['fx']], recipe, errs)
    for m in warns: print('note:', m, flush=True)
    if errs: sys.exit('recipe problems:\n  ' + '\n  '.join(errs))

    root = os.path.join(work, 'root'); os.makedirs(root)
    for n in os.listdir(APP):
        if n.endswith(('.js', '.html', '.mjs')) or n == 'vendor': os.symlink(os.path.join(APP, n), os.path.join(root, n))
    fdir = os.path.join(root, 'frames'); os.makedirs(fdir)

    def asset_setup():
        meta_out, frames_out = {}, {}
        used = {str((f.get('params') or {}).get('asset')) for f in fx + [g for v in variants for g in v['fx']]}
        for aid, path in (recipe.get('assets') or {}).items():
            if recipe.get('clips') and aid not in used: continue
            adir = os.path.join(root, 'assets', aid); os.makedirs(adir, exist_ok=True)
            if is_img(path):
                subprocess.check_call(['ffmpeg', '-v', 'error', '-i', path, '-frames:v', '1', '-vf', "scale='min(1600,iw)':-2", os.path.join(adir, '00001.png')]); frames_out[aid] = ('image', 1)
            else:
                pf = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=pix_fmt', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip()
                alpha = any(x in pf for x in ('yuva', 'rgba', 'argb', 'bgra', 'abgr', 'gbrap', 'ya'))   # keep transparency (ProRes 4444, WebM alpha, PNG sequences)
                ext = 'png' if alpha else 'jpg'
                subprocess.check_call(['ffmpeg', '-v', 'error', '-i', path, '-vf', f"fps={a.fps},scale='min(1080,iw)':-2"] + ([] if alpha else ['-q:v', '3']) + [os.path.join(adir, '%05d.' + ext)])
                frames_out[aid] = ('video', len(os.listdir(adir)), ext)
            meta_out[aid] = {'type': frames_out[aid][0], 'name': os.path.basename(path)}
        return meta_out, frames_out
    assets_meta, asset_frames = asset_setup()

    CAPS = {'pop-captions', 'caption-studio', 'subtle-captions'}
    def own_caps(fxs): return any(f.get('type') in CAPS or CAT['fx'].get(f.get('type'), {}).get('kind') == 'Captions' for f in fxs)
    def tpl_for(fxs, t):   # his own caption choice replaces the template's captions (never two caption tracks)
        if t and t.get('captions') and own_caps(fxs): t = dict(t); t.pop('captions'); return t
        return t

    def project_for(fxs, extra=None):
        p = {'w': size[0], 'h': size[1], 'aspect': aspect, 'audio': audio_opts, 'fps': a.fps, 'duration': D, 'accent': recipe.get('accent', '#FEBB22'), 'accentSet': 'accent' in recipe,
             'matte': recipe.get('matte', 'natural'), 'words': words, 'fx': fxs, 'assets': assets_meta, 'preset': recipe.get('preset'), 'template': tpl_for(fxs, tpl), 'cuts': cuts_rel,
             'name': recipe.get('name_on_screen', 'Vinay Juneja'), 'nativeMasks': True}
        if aspect == 'custom': p['size'] = list(size)
        if extra:
            for k in ('accent', 'matte', 'preset', 'template'):
                if k in extra: p[k] = tpl_for(fxs, resolve_template(extra[k])) if k == 'template' else extra[k]
            if 'accent' in extra: p['accentSet'] = True
        return p

    def asset_map(fxs, t):
        af = {}
        for f in fxs:
            aid = (f.get('params') or {}).get('asset')
            if aid and aid in asset_frames and f['start'] <= t < f['end']:
                kind, cnt = asset_frames[aid][:2]; ext = asset_frames[aid][2] if len(asset_frames[aid]) > 2 else ('png' if kind == 'image' else 'jpg')
                idx = 1 if kind == 'image' else ((int((t - f['start']) * a.fps) % cnt) + 1 if (f.get('params') or {}).get('loop', True) else min(cnt, int((t - f['start']) * a.fps) + 1))
                af[aid] = f'assets/{aid}/{idx:05d}.{ext}'
        return af

    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root)); port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    from playwright.sync_api import sync_playwright

    # ---- stills / compare: only the frames asked for ----
    if a.stills or a.compare:
        from PIL import Image
        times = compare_ats if a.compare else [min(D - 1 / a.fps, max(0, parse_t(x) - t0)) for x in a.stills.split(',') if x.strip()]   # --stills times are on the full timeline
        own = lambda v: [min(D - 1 / a.fps, max(0.0, float(v['at'])))] if v and v.get('at') is not None else times   # a variant may pick its own moment
        all_times = sorted(set(times + [t for v in variants for t in own(v)]))
        key = {t: k for k, t in enumerate(all_times)}
        for t, k in key.items():
            subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t0 + t:.3f}', '-i', base, '-frames:v', '1', '-q:v', '2', os.path.join(fdir, f's{k}.jpg')])
        items = []
        with sync_playwright() as p:
            br = launch(p)
            pg = br.new_page(viewport={'width': 400, 'height': 400})
            pg.on('console', lambda m: m.type == 'error' and print('[page]', m.text, file=sys.stderr))
            pg.goto(f'http://127.0.0.1:{port}/render.html')
            runs = [(v.get('label') or f'option {i + 1}', v['fx'], v) for i, v in enumerate(variants)] if a.compare else [(None, fx, None)]
            mdir = os.path.join(root, 'masks'); os.makedirs(mdir, exist_ok=True); made = {}
            for label, fxs, extra in runs:
                pg.evaluate('p => boot(p)', project_for(fxs, extra))
                vt = own(extra)
                plan = pg.evaluate('ts => segPlan(ts)', vt)
                for j, t in enumerate(vt):
                    k = key[t]; mu = None
                    if plan[j] and get_masker():
                        if k not in made: get_masker().make(os.path.join(fdir, f's{k}.jpg'), os.path.join(mdir, f's{k}.png')); made[k] = f'masks/s{k}.png'
                        mu = made[k]
                    b64 = pg.evaluate('([t,u,af,f,m]) => frame(t,u,af,f,m)', [t, f'frames/s{k}.jpg', asset_map(fxs, t), 'png', mu])
                    im = Image.open(io.BytesIO(base64.b64decode(b64)))
                    ta = t + t0
                    lab = (f'{label} · {ta:.1f}s' if len(vt) > 1 else label) if label else f'{int(ta // 60)}:{ta % 60:04.1f}'
                    items.append((im, lab))
            br.close()
        srv.shutdown()
        out = a.out if a.out.lower().endswith(('.jpg', '.jpeg', '.png')) else os.path.splitext(a.out)[0] + '.jpg'
        cols = a.cols or (len(times) if a.compare and len(times) > 1 else min(len(items), 4))
        contact_sheet(items, out, cols=cols, w=a.thumb, title=a.title)
        if a.stills and len(items) == 1: items[0][0].save(os.path.splitext(out)[0] + '_full.png')
        shutil.rmtree(work, ignore_errors=True)
        print('sheet', out); return

    # ---- full render ----
    subprocess.check_call(['ffmpeg', '-v', 'error', '-ss', str(t0), '-t', str(D), '-i', base, '-vf', f'fps={a.fps}', '-q:v', '2', os.path.join(fdir, '%05d.jpg')])
    n_frames = len(os.listdir(fdir))
    out = a.out
    gif = a.format == 'gif'
    ext, vargs, aargs = CODECS[a.codec]
    if gif: enc_out = out + '.tmp.mp4'
    else:
        if os.path.splitext(out)[1].lower().lstrip('.') != ext: out = os.path.splitext(out)[0] + '.' + ext
        enc_out = out
    q = []
    if gif: q = ['-crf', '12']
    elif a.bitrate: q = ['-b:v', a.bitrate] + (['-maxrate', a.bitrate, '-bufsize', a.bitrate] if a.codec == 'h264' else [])
    elif DEF_CRF.get(a.codec) is not None: q = ['-crf', str(a.crf if a.crf is not None else DEF_CRF[a.codec])]
    ains = ['-ss', str(t0), '-t', str(D), '-i', base] if has_audio and not gif else []
    amap = ['-map', '0:v'] + (['-map', '1:a'] + aargs + (['-b:a', '192k'] if a.codec != 'prores' else []) + ['-shortest'] if ains else [])
    fast = ['-movflags', '+faststart'] if ext in ('mp4', 'mov') and not gif else []
    venc = (['-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p'] if gif else vargs)
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(a.fps), '-i', '-'] + ains + amap + venc + q + fast + ['-r', str(a.fps), enc_out], stdin=subprocess.PIPE)
    with sync_playwright() as p:
        br = launch(p)
        pg = br.new_page(viewport={'width': 400, 'height': 400})
        pg.on('console', lambda m: m.type == 'error' and print('[page]', m.text, file=sys.stderr))
        pg.goto(f'http://127.0.0.1:{port}/render.html')
        project = project_for(fx)
        booted = pg.evaluate('p => boot(p)', project)
        project['fx'] = booted['fx']; project['accent'] = booted['accent']
        plan = pg.evaluate('ts => segPlan(ts)', [i / a.fps for i in range(n_frames)])
        need = [i for i, x in enumerate(plan) if x]
        masker = get_masker() if need else None
        ready = [threading.Event() for _ in range(n_frames)]
        if masker:   # cut-out masks are made in a background thread, ahead of the frames that use them
            mdir = os.path.join(root, 'masks'); os.makedirs(mdir)
            print(f'person cut-out on {len(need)} of {n_frames} frames (HD, native)', flush=True)
            def produce():
                for i in need:
                    try: masker.make(os.path.join(fdir, f'{i + 1:05d}.jpg'), os.path.join(mdir, f'{i + 1:05d}.png'))
                    except Exception as e: print(f'mask {i} failed: {e}', file=sys.stderr)
                    ready[i].set()
            threading.Thread(target=produce, daemon=True).start()
        t_start = time.time()
        for i in range(n_frames):
            t = i / a.fps; mu = None
            if masker and plan[i]:
                ready[i].wait(); mu = f'masks/{i + 1:05d}.png' if os.path.exists(os.path.join(root, 'masks', f'{i + 1:05d}.png')) else None
            b64 = pg.evaluate('([t,u,af,f,m]) => frame(t,u,af,f,m)', [t, f'frames/{i + 1:05d}.jpg', asset_map(project['fx'], t), 'jpeg', mu])
            enc.stdin.write(base64.b64decode(b64))
            if i % 30 == 0 or i == n_frames - 1:
                fps_now = (i + 1) / (time.time() - t_start + 1e-6); left = (n_frames - i - 1) / max(fps_now, .01)
                print(f'frame {i + 1}/{n_frames}  {fps_now:.1f} fps  ~{int(left // 60)}:{int(left % 60):02d} left', flush=True)
        br.close()
    enc.stdin.close(); enc.wait(); srv.shutdown()
    if enc.returncode: sys.exit('encoding failed')
    if (recipe.get('sfx') or recipe.get('autoSfx')) and not gif:
        sounds = load_sounds(a.sounds)
        if not sounds: print(f'note: no sound pack at {a.sounds}, sound effects skipped', flush=True)
        else:
            sev, sp = sfx_events(recipe, project['fx'], words_abs, t0, D, CAT, sounds, load_sound_rules())
            for m in sp: print('note:', m, flush=True)
            mix_sfx(enc_out, sev, a.sfx_volume, aargs, a.codec)
            project['sfx'] = [{'at': round(x[0], 3), 'sound': x[3], 'vol': x[2]} for x in sev if not x[4]]; project['autoSfx'] = bool(recipe.get('autoSfx'))
            print(f'sound effects: {len(sev)}' + (' — ' + ', '.join(f'{x[3]} {x[0]:.1f}s' for x in sev[:12]) + (' …' if len(sev) > 12 else '') if sev else ''), flush=True)
    if gif:
        g = out if out.lower().endswith('.gif') else os.path.splitext(out)[0] + '.gif'
        vf = f"fps={a.gif_fps},scale={a.gif_width}:-2:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=sierra2_4a"
        subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', enc_out, '-vf', vf, '-loop', '0', g]); os.remove(enc_out); out = g
    project['recipe'] = recipe
    json.dump(project, open(os.path.splitext(out)[0] + '.recipe.json', 'w'), indent=1)
    shutil.rmtree(work, ignore_errors=True)
    print('done', out)


if __name__ == '__main__':
    try: main()
    finally: close_masker()
