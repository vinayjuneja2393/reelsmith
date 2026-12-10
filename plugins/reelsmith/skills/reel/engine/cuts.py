#!/usr/bin/env python3
"""Jump cuts from the transcript: removes pauses longer than --gap and any time ranges / words you name, then prints the
--video arguments for render.py and writes the matching (shifted) words file, so nothing needs transcribing again.

  python3 cuts.py --video take.mp4 --words words.json --gap 0.45 [--remove 12.4-13.1,20-21.5] [--drop-words "um,uh"] --out-words words_cut.json
  -> prints:  --video take.mp4@0.00-4.32 --video take.mp4@4.80-9.95 ...   (paste into render.py, with --words words_cut.json)
words.json must come from the uncut video (render.py --video take.mp4 --transcribe-only --words-out words.json).
"""
import argparse, json, re, subprocess, sys
import os as _os, sys as _sys, subprocess as _sp
if __name__ == '__main__' and _os.name == 'nt' and not _sys.flags.utf8_mode:
    _sys.exit(_sp.call([_sys.executable, '-X', 'utf8'] + _sys.argv))


def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode().strip())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--video', required=True); ap.add_argument('--words', required=True)
    ap.add_argument('--gap', type=float, default=0.45, help='cut pauses longer than this (seconds); 0 = keep pauses')
    ap.add_argument('--pad', type=float, default=0.08, help='breathing room kept around speech')
    ap.add_argument('--remove', default='', help='extra ranges to cut, e.g. 12.4-13.1,20-21.5 (false starts, retakes)')
    ap.add_argument('--drop-words', default='', help='filler words to cut wherever they stand alone, e.g. "um,uh,erm"')
    ap.add_argument('--start', type=float, default=None, help='begin at this time (default: first word - pad)')
    ap.add_argument('--end', type=float, default=None, help='finish at this time (default: last word + pad)')
    ap.add_argument('--min-seg', type=float, default=0.25, help='drop kept pieces shorter than this')
    ap.add_argument('--out-words', required=True)
    a = ap.parse_args()
    W = json.load(open(a.words)); W = W.get('words', W) if isinstance(W, dict) else W
    D = dur(a.video)
    fill = {x.strip().lower() for x in a.drop_words.split(',') if x.strip()}
    rm = []
    for r in a.remove.split(','):
        if '-' in r:
            x, y = r.split('-', 1); rm.append((float(x), float(y)))
    norm = lambda s: re.sub(r"[^\w']", '', s.lower())
    inside = lambda w: any(x <= (w['s'] + w['e']) / 2 <= y for x, y in rm)
    kept = [i for i, w in enumerate(W) if norm(w['w']) not in fill and not inside(w)]
    if not kept: sys.exit('nothing left to keep')
    keepw = [W[i] for i in kept]
    t0 = a.start if a.start is not None else max(0.0, keepw[0]['s'] - a.pad)
    t1 = a.end if a.end is not None else min(D, keepw[-1]['e'] + a.pad + .15)
    # pieces of speech: split where the pause is long, or where words / ranges were removed in between
    segs, cur = [], [t0, None]
    for j in range(1, len(kept)):
        p, w = W[kept[j - 1]], W[kept[j]]
        removed = kept[j] - kept[j - 1] > 1 or any(x < w['s'] and y > p['e'] for x, y in rm)
        if removed or (a.gap > 0 and w['s'] - p['e'] > a.gap):
            cur[1] = p['e'] + a.pad if removed else min(p['e'] + a.pad, (p['e'] + w['s']) / 2)
            segs.append(cur); cur = [max(w['s'] - a.pad, cur[1]), None]
    cur[1] = t1; segs.append(cur)
    segs = [s for s in segs if s[1] - s[0] >= a.min_seg]
    # shift the kept words onto the joined timeline
    out, at = [], 0.0
    for s0, s1 in segs:
        for w in keepw:
            if s0 - 1e-3 <= w['s'] and w['e'] <= s1 + 1e-3: out.append({'w': w['w'], 's': round(w['s'] - s0 + at, 3), 'e': round(w['e'] - s0 + at, 3)})
        at += s1 - s0
    json.dump(out, open(a.out_words, 'w'), indent=0)
    args = ' '.join(f'--video {a.video}@{s0:.2f}-{s1:.2f}' for s0, s1 in segs)
    print(args)
    print(f'# {len(segs)} pieces, {at:.1f}s (from {D:.1f}s), {len(out)} words -> {a.out_words}', file=sys.stderr)


if __name__ == '__main__':
    main()
