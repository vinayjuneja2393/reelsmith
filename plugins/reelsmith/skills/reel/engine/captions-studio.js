/* Reelsmith — Caption Studio: page-based designer subtitles (magazine, stack, rise, sticker, duo, editorial,
   cinema, impact, block, highlighter, numeral, tape, giant, typewriter, split). Original implementations. */
(function (G) {
'use strict';
const R = G.Reelsmith, L = R.lib, { P, def, clamp, lerp, E, rng, hashStr, rr, font, hexA } = L;
const WH = () => [R.W, R.H], UU = () => Math.min(R.W, R.H) / 1080;

const STYLES = {
  magazine: { name: 'Magazine', words: 6, accent: '#ffffff', y: .66, desc: 'A tight justified stack like an ad: key words in big serif italic, glue words in small spaced capitals, every line the same width.' },
  stack: { name: 'Stack', words: 4, accent: '#FFD60A', y: .7, desc: 'A tilted, overlapping pile of words, each at its own size and angle; key words in the accent colour. The tilt mirrors on alternate pages.' },
  rise: { name: 'Rise', words: 1, accent: '#FFE08A', y: .36, behind: true, desc: 'One giant word climbs out from behind your shoulders letter by letter; the next word replaces it, and it sinks back at a pause.' },
  sticker: { name: 'Sticker', words: 5, accent: '#FF3D7F', y: .7, desc: 'Rounded bubbles, one per line, each offset like typed messages; the stack tilts a little more every page. Words go white as they are spoken.' },
  duo: { name: 'Duo', words: 4, accent: '#E9E43B', y: .62, desc: 'A big condensed caps headline word with a tiny spaced-out lead-in above and a bold italic tail below.' },
  editorial: { name: 'Editorial', words: 5, accent: '#5BE36B', y: .66, desc: 'A bold lowercase sans line with the key word three times larger in a high-contrast italic serif, overlapping. Lower-left third.' },
  cinema: { name: 'Cinema', words: 6, accent: '#F1E9DA', y: .84, desc: 'Tiny, wide-tracked serif capitals low in the frame that fade in and out slowly, like an arthouse trailer.' },
  impact: { name: 'Impact', words: 4, accent: '#FFFFFF', y: .72, desc: 'Heavy round caps; every letter bounces in along an arc with overshoot and a little tilt, on a hard offset shadow.' },
  block: { name: 'Block', words: 6, accent: '#FF3D7F', y: .68, desc: 'Every line sits in its own warm coloured block with depth; lines rise in with motion blur and pile up as a stack.' },
  highlighter: { name: 'Highlighter', words: 3, accent: '#FF3D7F', y: .72, desc: 'Bold caps with one flat box hopping from word to word as you speak; finished words turn lime; the hot word comes alone, large.' },
  numeral: { name: 'Numeral', words: 4, accent: '#FFE08A', y: .78, behind: true, desc: 'Numbers, years and names go giant behind you, digits rolling into place like an odometer; everything else stays small in front.' },
  tape: { name: 'Label Tape', words: 4, accent: '#111111', y: .7, desc: 'Each word punched onto its own label-maker strip, slightly crooked, stacking as you talk.' },
  giant: { name: 'Giant', words: 1, accent: '#FEBB22', y: .42, behind: true, desc: 'One word at a time, wall to wall, behind you. Key words switch to an outlined accent.' },
  typewriter: { name: 'Typewriter', words: 7, accent: '#3DFF8B', y: .74, desc: 'Monospace letters typed in on a dark glass card with a blinking cursor.' },
  split: { name: 'Split', words: 3, accent: '#FF6A1A', y: .7, desc: 'Heavy caps cut in two: the top half white, the bottom half your accent, sliding into place.' },
};
const STOP = new Set('a an the and or but so to of in on at for with is are was were be been it its this that these those i you we they he she me my your our their them his her as if then than just not no do does did have has had will would can could should from by about into up out over very really also too all any some there here what when where who why how which im youre dont cant its'.split(' '));
const clean = w => String(w || '').replace(/[^\p{L}\p{N}'%$₹-]/gu, '');
const isNum = w => /\d/.test(w);
function caseOf(s, mode, def) { const m = mode === 'auto' ? def : mode; return m === 'upper' ? s.toUpperCase() : m === 'lower' ? s.toLowerCase() : m === 'title' ? s.replace(/\b\p{L}/gu, c => c.toUpperCase()) : s; }
const STYLE_CASE = { magazine: 'as', stack: 'lower', rise: 'upper', sticker: 'lower', duo: 'upper', editorial: 'lower', cinema: 'upper', impact: 'upper', block: 'upper', highlighter: 'upper', numeral: 'upper', tape: 'upper', giant: 'upper', typewriter: 'as', split: 'upper' };

function pagesFor(env, n, style) {
  const key = 'cs-pages-' + style + '-' + n; if (env.cache[key]) return env.cache[key];
  const pages = R.groupWords(env.words, n, n * 9).map((g, i) => {
    const ws = g.words.map(w => ({ ...w, c: clean(w.w) }));
    let best = -1, bs = -1; ws.forEach((w, j) => { const lw = w.c.toLowerCase(); const sc = isNum(w.c) ? 100 : STOP.has(lw) ? -1 : w.c.length + (/^[A-Z]/.test(w.c) && j > 0 ? 3 : 0); if (sc > bs) { bs = sc; best = j; } });
    ws.forEach((w, j) => w.key = j === best && bs > 3);
    return Object.assign(g, { words: ws, i });
  });
  return (env.cache[key] = pages);
}
function measure(ctx, s, f, ls = 0) { ctx.font = f; ctx.letterSpacing = ls + 'px'; return ctx.measureText(s).width; }
function shadowOn(ctx, on, U, strength = 1) { if (!on) return; ctx.shadowColor = `rgba(0,0,0,${.55 * strength})`; ctx.shadowBlur = 26 * U; ctx.shadowOffsetY = 6 * U; }
function fadeIn(t, s, d = .12) { return clamp((t - s) / d); }

/* ---------- renderers: (ctx, page, t, o) where o = {U, A, S, Y, sh, hi, cs, W, H, flip} ---------- */
const DRAW = {
  magazine(ctx, g, t, o) {
    const { U, S, W, H } = o, target = W * .6, lines = []; let glue = [];
    const flushGlue = () => { if (glue.length) { lines.push({ k: 0, ws: glue }); glue = []; } };
    g.words.forEach(w => { if (w.key || (w.c.length > 7 && !STOP.has(w.c.toLowerCase()))) { flushGlue(); lines.push({ k: 1, ws: [w] }); } else { glue.push(w); if (glue.length >= 3) flushGlue(); } }); flushGlue();
    const built = lines.map(l => { const txt = l.ws.map(w => o.cs(w.c)).join(' '), fam = l.k ? 'Instrument Serif' : 'Inter', wt = l.k ? 400 : 800, sty = l.k ? 'italic' : '', ls = l.k ? 0 : 6 * U;
      const w0 = measure(ctx, l.k ? txt : txt.toUpperCase(), font(100, fam, wt, sty), ls * 1); const sz = Math.min(l.k ? 200 : 84, 100 * target / w0) * S * U; return { ...l, txt: l.k ? txt : txt.toUpperCase(), fam, wt, sty, sz, ls: ls * sz / 100 }; });
    const totalH = built.reduce((a, l) => a + l.sz * (l.k ? .86 : 1.05), 0); let y = o.Y * H - totalH / 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const l of built) { const a = Math.max(...l.ws.map(w => fadeIn(t, w.s - .03))); if (a > 0) { ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - E.out3(a)) * 18 * U); shadowOn(ctx, o.sh, U); ctx.font = font(l.sz, l.fam, l.wt, l.sty); ctx.letterSpacing = l.ls + 'px'; ctx.fillStyle = l.k && o.hi ? o.A : '#fff'; ctx.fillText(l.txt, W / 2, y); ctx.restore(); } y += l.sz * (l.k ? .86 : 1.05); }
  },
  stack(ctx, g, t, o) {
    const { U, S, W, H } = o, r = rng(hashStr('st' + g.i)), dir = g.i % 2 ? -1 : 1; let y = o.Y * H - g.words.length * 50 * U * S;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    g.words.forEach((w, j) => {
      const sz = (w.key ? 130 : 70 + r() * 40) * S * U, ang = dir * (-.12 + r() * .14), xo = (r() - .5) * W * .16, a = fadeIn(t, w.s - .02, .1); y += sz * .78;
      if (a <= 0) return; ctx.save(); ctx.translate(W * .6 + xo, y); ctx.rotate(ang); const sc = .6 + .4 * E.spring(Math.min(1, a * 1.3)); ctx.scale(sc, sc);
      shadowOn(ctx, o.sh, U, 1.2); ctx.font = font(sz, 'Inter', 900); ctx.fillStyle = w.key && o.hi ? o.A : '#fff'; ctx.fillText(o.cs(w.c), 0, 0); ctx.restore();
    });
  },
  rise(ctx, g, t, o) {
    const { U, S, W, H } = o, w = g.words[0]; if (!w) return; const txt = o.cs(w.c); if (!txt) return;
    let sz = 400 * S * U; ctx.font = font(sz, 'Anton', 400); const mw = ctx.measureText(txt).width; if (mw > W * .94) sz *= W * .94 / mw; ctx.font = font(sz, 'Anton', 400);
    const base = o.Y * H + sz * .35, tw = ctx.measureText(txt).width; let x = (W - tw) / 2; const end = g.end, letters = [...txt];
    // fast talkers: short words rise quicker, and a word only sinks back before a pause (otherwise the next word replaces it)
    const dur = Math.max(.08, end - w.s), upD = Math.min(.32, Math.max(.12, dur * .45)), stg = Math.min(.035, upD * .5 / letters.length), sinks = end - g.e > .5, sD = Math.min(.28, dur * .35);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, base + 2 * U); ctx.clip(); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; shadowOn(ctx, o.sh, U, .6);
    letters.forEach((ch, i) => { const cw = ctx.measureText(ch).width, up = E.out3(clamp((t - w.s - i * stg) / upD)), down = sinks ? E.in3(clamp((t - (end - sD) - i * .02) / sD)) : 0, off = (1 - up + down) * sz * .9;
      ctx.fillStyle = w.key && o.hi ? o.A : o.A2 || o.A; ctx.fillText(ch, x, base + off); x += cw; });
    ctx.restore();
  },
  sticker(ctx, g, t, o) {
    const { U, S, W, H } = o, lines = []; for (let i = 0; i < g.words.length; i += 2) lines.push(g.words.slice(i, i + 2));
    const sz = 66 * S * U, ph = sz * .55, bh = sz * 1.45; ctx.save(); ctx.translate(W * .5, o.Y * H); ctx.rotate(-(.03 + (g.i % 6) * .012)); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const tot = lines.length * (bh + 10 * U); let y = -tot / 2;
    lines.forEach((ln, li) => { const a = fadeIn(t, ln[0].s - .05, .12); if (a <= 0) { y += bh + 10 * U; return; }
      ctx.font = font(sz, 'Inter', 800); const parts = ln.map(w => o.cs(w.c)), wid = ctx.measureText(parts.join(' ')).width, x = -W * .3 + li * 34 * U;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - E.out3(a)) * 20 * U); if (o.sh) { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 20 * U; ctx.shadowOffsetY = 6 * U; }
      ctx.fillStyle = o.A; rr(ctx, x, y, wid + ph * 2, bh, bh / 2); ctx.fill(); ctx.shadowColor = 'transparent';
      let xx = x + ph; ln.forEach((w, k) => { ctx.fillStyle = t >= w.s ? '#fff' : 'rgba(20,10,16,.85)'; ctx.fillText(parts[k], xx, y + bh / 2); xx += ctx.measureText(parts[k] + ' ').width; }); ctx.restore(); y += bh + 10 * U; });
    ctx.restore();
  },
  duo(ctx, g, t, o) {
    const { U, S, W, H } = o, ki = Math.max(0, g.words.findIndex(w => w.key)), lead = g.words.slice(0, ki), key = g.words[ki], tail = g.words.slice(ki + 1);
    const cy = o.Y * H; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (lead.length) { const a = fadeIn(t, lead[0].s - .05, .25); ctx.save(); ctx.globalAlpha = a; shadowOn(ctx, o.sh, U); ctx.font = font(32 * S * U, 'Inter', 700); ctx.letterSpacing = 10 * U + 'px'; ctx.fillStyle = '#fff'; ctx.fillText(lead.map(w => w.c).join(' ').toUpperCase(), W / 2, cy - 110 * S * U); ctx.restore(); }
    if (key && t >= key.s - .02) { let sz = 190 * S * U; ctx.font = font(sz, 'Anton', 400); const s = o.cs(key.c), mw = ctx.measureText(s).width; if (mw > W * .86) sz *= W * .86 / mw; ctx.save(); shadowOn(ctx, o.sh, U); ctx.font = font(sz, 'Anton', 400); ctx.fillStyle = o.hi ? o.A : '#fff'; ctx.fillText(s, W / 2, cy); ctx.restore(); }
    if (tail.length) { const a = fadeIn(t, tail[0].s - .05, .25); ctx.save(); ctx.globalAlpha = a; shadowOn(ctx, o.sh, U); ctx.translate(W / 2, cy + 112 * S * U); ctx.transform(1, 0, -.2, 1, 0, 0); ctx.font = font(52 * S * U, 'Inter', 900); ctx.fillStyle = '#fff'; ctx.fillText(tail.map(w => w.c).join(' ').toLowerCase(), 0, 0); ctx.restore(); }
  },
  editorial(ctx, g, t, o) {
    const { U, S, W, H } = o, ki = g.words.findIndex(w => w.key), rest = g.words.filter((_, j) => j !== ki), key = g.words[ki];
    const x = W * .1, y = o.Y * H; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; const a = fadeIn(t, g.s - .05, .2);
    ctx.save(); ctx.globalAlpha = a; shadowOn(ctx, o.sh, U); ctx.font = font(60 * S * U, 'Inter', 900); ctx.fillStyle = '#fff'; ctx.fillText(rest.map(w => o.cs(w.c)).join(' '), x, y); ctx.restore();
    if (key) { const b = fadeIn(t, key.s - .05, .18); ctx.save(); ctx.globalAlpha = b; ctx.translate(0, (1 - E.out3(b)) * 14 * U); shadowOn(ctx, o.sh, U); let sz = 150 * S * U; ctx.font = font(sz, 'Playfair Display', 400, 'italic'); const mw = ctx.measureText(o.cs(key.c)).width; if (mw > W * .82) sz *= W * .82 / mw; ctx.font = font(sz, 'Playfair Display', 400, 'italic'); ctx.fillStyle = o.hi ? o.A : '#fff'; ctx.fillText(o.cs(key.c), x + 6 * U, y + sz * .78); ctx.restore(); }
  },
  cinema(ctx, g, t, o) {
    const { U, S, W, H } = o, a = Math.min(fadeIn(t, g.s - .1, .5), clamp((g.end + .05 - t) / .45)); if (a <= 0) return;
    const txt = g.words.map(w => w.c).join(' ').toUpperCase(); let sz = 36 * S * U, ls = 11 * U; ctx.font = font(sz, 'Instrument Serif', 400); ctx.letterSpacing = ls + 'px'; let mw = ctx.measureText(txt).width; if (mw > W * .88) { sz *= W * .88 / mw; ls *= W * .88 / mw; }
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; shadowOn(ctx, o.sh, U, .8); ctx.font = font(sz, 'Instrument Serif', 400); ctx.letterSpacing = ls + 'px'; ctx.fillStyle = o.A; ctx.fillText(txt, W / 2, o.Y * H); ctx.restore();
  },
  impact(ctx, g, t, o) {
    const { U, S, W, H } = o; let sz = 108 * S * U; ctx.font = font(sz, 'Inter', 900); const lines = [[]]; let lw = 0, sp = ctx.measureText(' ').width;
    g.words.forEach(w => { const ww = ctx.measureText(o.cs(w.c)).width; if (lw + ww > W * .8 && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push(w); lw += ww + sp; });
    let y = o.Y * H - (lines.length - 1) * sz * .55; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    lines.forEach(ln => { const txt = ln.map(w => o.cs(w.c)).join(' '), tw = ctx.measureText(txt).width; let x = (W - tw) / 2;
      ln.forEach(w => { [...o.cs(w.c)].forEach((ch, i) => { const cw = ctx.measureText(ch).width, k = clamp((t - w.s - i * .03) / .32); if (k > 0) { const e = E.spring(k), arc = Math.sin(k * Math.PI) * 40 * U * (1 - k);
        ctx.save(); ctx.translate(x + cw / 2, y - arc + (1 - e) * 60 * U); ctx.rotate((1 - e) * (i % 2 ? .3 : -.3)); ctx.scale(.4 + .6 * e, .4 + .6 * e);
        if (o.sh) { ctx.fillStyle = '#111'; ctx.fillText(ch, -cw / 2 + 6 * U, 7 * U); } ctx.fillStyle = w.key && o.hi ? o.A2 || '#FFD60A' : o.A; ctx.fillText(ch, -cw / 2, 0); ctx.restore(); } x += cw; }); x += sp; });
      y += sz * 1.1; });
  },
  block(ctx, g, t, o) {
    const { U, S, W, H } = o, lines = []; for (let i = 0; i < g.words.length; i += 2) lines.push(g.words.slice(i, i + 2));
    const sz = 62 * S * U, bh = sz * 1.3, pal = [o.A, o.A, '#16120e', '#FFD60A']; let y = o.Y * H - lines.length * bh / 2; ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
    lines.forEach((ln, li) => { const k = fadeIn(t, ln[0].s - .05, .2); if (k <= 0) { y += bh; return; } const e = E.out3(k), txt = ln.map(w => o.cs(w.c)).join(' ');
      ctx.font = font(sz, 'Inter', 900); const tw = ctx.measureText(txt).width, x2 = W * .88, x1 = x2 - tw - sz * .6, bg = pal[li % pal.length], yy = y + (1 - e) * 70 * U;
      ctx.save(); if (k < 1) ctx.filter = `blur(${(1 - e) * 6}px)`; ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x1 + 7 * U, yy + 7 * U, x2 - x1, bh - 4 * U); ctx.fillStyle = bg; ctx.fillRect(x1, yy, x2 - x1, bh - 4 * U);
      ctx.fillStyle = bg === '#FFD60A' || bg.toLowerCase() === '#ffffff' ? '#111' : '#fff'; ctx.fillText(txt, x2 - sz * .3, yy + bh / 2 - 2 * U); ctx.restore(); y += bh; });
  },
  highlighter(ctx, g, t, o) {
    const { U, S, W, H } = o, act = g.words.find(w => t >= w.s && t < w.e + .08) || null;
    if (act && act.key && o.hi) { let sz = 150 * S * U; ctx.font = font(sz, 'Inter', 900); const s = o.cs(act.c), mw = ctx.measureText(s).width; if (mw > W * .86) sz *= W * .86 / mw; ctx.font = font(sz, 'Inter', 900); const tw = ctx.measureText(s).width, y = o.Y * H;
      ctx.save(); ctx.textBaseline = 'middle'; ctx.fillStyle = o.A; ctx.fillRect((W - tw) / 2 - sz * .14, y - sz * .58, tw + sz * .28, sz * 1.12); ctx.fillStyle = '#fff'; ctx.fillText(s, (W - tw) / 2, y + sz * .04); ctx.restore(); return; }
    const sz = 72 * S * U; ctx.font = font(sz, 'Inter', 900); const parts = g.words.map(w => o.cs(w.c)), sp = ctx.measureText(' ').width, ws = parts.map(p => ctx.measureText(p).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (parts.length - 1);
    let x = (W - tot) / 2; const y = o.Y * H; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    g.words.forEach((w, i) => { if (t < w.s - .02) { x += ws[i] + sp; return; } const on = act === w; ctx.save(); shadowOn(ctx, o.sh && !on, U);
      if (on) { ctx.fillStyle = o.A; ctx.fillRect(x - sz * .12, y - sz * .58, ws[i] + sz * .24, sz * 1.12); }
      ctx.fillStyle = on ? '#fff' : t >= w.e ? '#C6F432' : '#fff'; ctx.fillText(parts[i], x, y + sz * .04); ctx.restore(); x += ws[i] + sp; });
  },
  numeral(ctx, g, t, o, stage) {
    const { U, S, W, H } = o, big = g.words.find(w => isNum(w.c) || (w.key && /^[A-Z]/.test(w.c))) || null;
    if (stage === 'behind' || (stage === 'top' && !o.behind)) {
      if (big && t >= big.s - .05) { const s = o.cs(big.c); let sz = 420 * S * U; ctx.font = font(sz, 'Anton', 400); const mw = ctx.measureText(s).width; if (mw > W * .94) sz *= W * .94 / mw; ctx.font = font(sz, 'Anton', 400);
        const tw = ctx.measureText(s).width, base = H * .4 + sz * .35; let x = (W - tw) / 2; ctx.save(); ctx.beginPath(); ctx.rect(0, base - sz * 1.05, W, sz * 1.12); ctx.clip(); ctx.textBaseline = 'alphabetic'; shadowOn(ctx, o.sh, U, .5);
        [...s].forEach((ch, i) => { const cw = ctx.measureText(ch).width, k = E.out3(clamp((t - big.s - i * .06) / .5)); ctx.fillStyle = o.A;
          if (/\d/.test(ch) && k < 1) { const n = +ch, roll = (1 - k) * 8, off = (roll % 1) * sz; for (let j = 0; j < 2; j++) ctx.fillText(String((n + Math.floor(roll) + j) % 10), x, base - off + j * sz * 1.0 - (j ? 0 : 0)); }
          else ctx.fillText(ch, x, base + (1 - k) * sz * .5); x += cw; }); ctx.restore(); }
    }
    if (stage === 'top') { const rest = g.words.filter(w => w !== big && t >= w.s - .02); if (!rest.length) return; ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; shadowOn(ctx, o.sh, U); ctx.font = font(48 * S * U, 'Inter', 800); ctx.letterSpacing = 2 * U + 'px'; ctx.fillStyle = '#fff'; ctx.fillText(rest.map(w => o.cs(w.c)).join(' '), W / 2, o.Y * H); ctx.restore(); }
  },
  tape(ctx, g, t, o) {
    const { U, S, W, H } = o, r = rng(hashStr('tp' + g.i)), sz = 54 * S * U; let y = o.Y * H - g.words.length * sz * .8; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    g.words.forEach(w => { y += sz * 1.6; const a = fadeIn(t, w.s - .02, .08); if (a <= 0) return; const s = o.cs(w.c); ctx.font = font(sz, 'Space Mono', 700); ctx.letterSpacing = 4 * U + 'px'; const tw = ctx.measureText(s).width;
      ctx.save(); ctx.translate(W / 2 + (r() - .5) * 60 * U, y); ctx.rotate((r() - .5) * .08); ctx.scale(1, .3 + .7 * E.out3(a)); if (o.sh) { ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 10 * U; ctx.shadowOffsetY = 4 * U; }
      ctx.fillStyle = w.key && o.hi ? '#E8231E' : o.A; ctx.fillRect(-tw / 2 - sz * .5, -sz * .7, tw + sz, sz * 1.4); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#f4f1ea'; ctx.fillText(s, -tw / 2, 2 * U); ctx.restore(); });
  },
  giant(ctx, g, t, o) {
    const { U, S, W, H } = o, w = g.words[0]; if (!w) return; const s = o.cs(w.c); let sz = 600 * S * U; ctx.font = font(sz, 'Anton', 400); const mw = ctx.measureText(s).width; if (mw > W * .96) sz *= W * .96 / mw;
    const k = E.out3(fadeIn(t, w.s - .03, .14)); ctx.save(); ctx.globalAlpha = k; ctx.font = font(sz, 'Anton', 400); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.translate(W / 2, o.Y * H); ctx.scale(1.15 - .15 * k, 1.15 - .15 * k);
    if (w.key && o.hi) { ctx.lineWidth = 8 * U; ctx.strokeStyle = o.A; ctx.strokeText(s, 0, 0); } else { shadowOn(ctx, o.sh, U, .6); ctx.fillStyle = '#fff'; ctx.fillText(s, 0, 0); } ctx.restore();
  },
  typewriter(ctx, g, t, o) {
    const { U, S, W, H } = o, full = g.words.map(w => w.w.replace(/\s+/g, '')).join(' '), sz = 46 * S * U; ctx.font = font(sz, 'Space Mono', 700);
    const dur = Math.max(.3, (g.e - g.s)), n = Math.round(clamp((t - g.s + .05) / dur) * full.length), s = o.cs(full.slice(0, n)), all = o.cs(full), tw = Math.min(W * .84, ctx.measureText(all).width);
    const lines = L.wrapLines(ctx, s, W * .8), allLines = L.wrapLines(ctx, all, W * .8), bh = allLines.length * sz * 1.3 + sz, bw = Math.min(W * .88, Math.max(...allLines.map(l => ctx.measureText(l).width)) + sz * 1.4), x = (W - bw) / 2, y = o.Y * H - bh / 2;
    ctx.save(); ctx.fillStyle = 'rgba(10,12,12,.72)'; rr(ctx, x, y, bw, bh, 16 * U); ctx.fill(); ctx.strokeStyle = hexA(o.A, .45); ctx.lineWidth = 2 * U; ctx.stroke(); ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillStyle = o.A;
    lines.forEach((l, i) => ctx.fillText(l, x + sz * .7, y + sz * .5 + i * sz * 1.3)); const li = Math.max(0, lines.length - 1), cx = x + sz * .7 + ctx.measureText(lines[li] || '').width; if ((t * 2.2 | 0) % 2 === 0) ctx.fillRect(cx + 2 * U, y + sz * .5 + li * sz * 1.3, sz * .55, sz); ctx.restore();
  },
  split(ctx, g, t, o) {
    const { U, S, W, H } = o, s = g.words.map(w => o.cs(w.c)).join(' '); let sz = 110 * S * U; ctx.font = font(sz, 'Inter', 900); const mw = ctx.measureText(s).width; if (mw > W * .9) sz *= W * .9 / mw; ctx.font = font(sz, 'Inter', 900);
    const k = E.out3(fadeIn(t, g.s - .05, .3)), y = o.Y * H, tw = ctx.measureText(s).width, x = (W - tw) / 2; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.save(); shadowOn(ctx, o.sh, U, .6); ctx.beginPath(); ctx.rect(0, 0, W, y); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillText(s, x - (1 - k) * 120 * U, y); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, H); ctx.clip(); ctx.fillStyle = o.A; ctx.fillText(s, x + (1 - k) * 120 * U, y); ctx.restore();
  },
};
const BEHIND_OK = new Set(['rise', 'numeral', 'giant', 'stack', 'magazine', 'duo', 'impact', 'split', 'editorial']);

function run(stage, ctx, p, env) {
  if (!env.words || !env.words.length) return;
  const style = STYLES[p.style] ? p.style : 'magazine', st = STYLES[style];
  const behind = p.behind && BEHIND_OK.has(style) && !!env.mask;
  if (style === 'numeral') { if (stage === 'behind' && !behind) return; }
  else if ((stage === 'behind') !== behind) return;
  const n = +p.words > 0 ? +p.words : st.words, pages = pagesFor(env, n, style), t = env.time, g = pages.find(g => t >= g.s - .05 && t < g.end); if (!g) return;
  const [W, H] = WH(), U = UU(), cm = p.case || 'auto', def = STYLE_CASE[style];
  const o = { U, W, H, S: +p.size || 1, Y: +p.y >= 0 ? +p.y : st.y, A: p.accent || st.accent, sh: p.shadow !== false, hi: p.highlights !== false, behind, cs: s => def === 'as' && cm === 'auto' ? s : caseOf(s, cm, def) };
  ctx.save(); DRAW[style](ctx, g, t, o, stage); ctx.restore();
}
def('caption-studio', {
  name: 'Caption Studio', cat: 'Text', dur: 0, desc: '15 designer subtitle styles that lay out a page at a time — Magazine, Stack, Rise, Sticker, Duo, Editorial, Cinema, Impact, Block, Highlighter, Numeral and more. Tweak accent, size, case, position, shadow, highlights and “behind you”.',
  params: {
    style: P('select', 'magazine', 'Style', { options: Object.keys(STYLES) }),
    accent: P('color', '', 'Accent', { swatches: ['#FFD60A', '#FFFFFF', '#FF3D7F', '#5BE36B', '#5BD6F5', '#A78BFA', '#FF8A1F', '#FFE08A'] }),
    size: P('range', 1, 'Size', { min: .5, max: 2, step: .05, pct: true }),
    case: P('select', 'auto', 'Case', { options: ['auto', 'upper', 'title', 'lower'], seg: true }),
    y: P('range', -1, 'Position', { min: -1, max: .95, step: .01, pct: true, autoLabel: 'Style default' }),
    words: P('number', 0, 'Words per page (0 = style default)', { min: 0, max: 10 }),
    shadow: P('bool', true, 'Shadow'), highlights: P('bool', true, 'Highlights'), behind: P('bool', false, 'Behind you'),
  },
  pre(env, p) { if (p.behind) env.needPerson = true; },
  behind(ctx, p, k, env) { run('behind', ctx, p, env); },
  top(ctx, p, k, env) { run('top', ctx, p, env); },
});
R.CAPTION_STUDIO = STYLES;
})(typeof window !== 'undefined' ? window : self);
