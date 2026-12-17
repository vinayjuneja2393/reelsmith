/* Reelsmith — preset pack 3: more titles, scenes and caption looks. Original designs; every one reads your script. */
(function (G) {
'use strict';
const R = G.Reelsmith, X = R.VX, L = R.lib, Q = X.P2;
const { P, clamp, lerp, E, rng, rr, font, hexA } = L;
const { preset, say, whole, metrics, LOOK, SPEED, TXT, STYLE, VFX, SRC, top, phrases, big, upw, capw, strong, bare, wscore, isW, txtOf, untilStop, fromStop, clause, ink, mix, shade, isLight } = X;
const { toW, firstT, since, wrap, keyIdx, grabFrame, withScene, personFrame, personCut, grid, fillText, marker, scribble, around, cap, capNow, capY, lineWidths, state, CAPS, SCENE, sceneP } = Q;
const WH = () => [R.W, R.H], SC = () => X.sc();
Object.assign(X.LOOK_NAMES, { glitch: 'Glitch', draw: 'Draw On', scroll: 'Scroll', drop: 'Drop In', flip: 'Flip', float: 'Float', zoom: 'Zoom', stamp: 'Stamp', tick: 'Tick', grow: 'Grow' });
const T0 = (o, v, d = 0) => (isW(v) && v.length ? (o.tr - v[0].t0) * o.sp : o.t - d);
const items = (o, S, keys, gap = .5, d0 = .3) => S ? S : keys.map((k, i) => ({ text: o.p[k], t0: d0 + i * gap })).filter(x => String(x.text || '').trim());
const atT = (o, it) => (o.tr - it.t0) * o.sp;
const mkItems = (ws, n, maxW = 6) => phrases(ws, n).map(g => ({ text: g.slice(0, maxW).map(w => strong(w.w)).join(' '), t0: g[0].t0, t1: g[Math.min(g.length, maxW) - 1].t1 }));
const itemsText = (S, keys) => { const o = {}; keys.forEach(k => o[k] = ''); (S.items || []).forEach((x, i) => { if (i < keys.length) o[keys[i]] = x.text; }); return o; };

/* =========================== TITLES =========================== */
preset('vx-glitch', {
  name: 'Glitch Word', kind: 'Titles', dur: 3, anchor: [.5, .3], thumb: { at: 1.6, y: .3 }, say: [2, 6],
  desc: 'Your strongest word slams in with an RGB glitch and scanlines, a small line above it.',
  params: Object.assign({ look: LOOK(['glitch', 'stamp']), speed: SPEED(), src: SRC(), pre: TXT('this is how you', 'Small line'), key: TXT('Scale', 'Glitch word') }, STYLE('#ffffff', '#00E5FF', { c3: P('color', '#FF2E63', 'Split 2', { group: 'Style' }) }, 'Split 1'), VFX(false)),
  script(ws) { const a = around(ws, 4, 0); return { pre: a.pre, key: [a.key] }; },
  draw(c, o) {
    const p = o.p, kv = toW(o.S ? o.S.key : p.key, .3), t = since(o, kv), q = clamp(t / .25); if (q <= 0 && !o.S) return;
    say(c, toW(o.S ? o.S.pre : p.pre, 0), 0, -170, o, { f: font(54, 'Space Mono', 700), fill: ink(p), align: 'center', look: 'type', st: .02, ld: .05, maxW: 900 });
    if (q <= 0) return; const txt = txtOf(kv).toUpperCase(), f = font(230, 'Anton', 400), m = metrics(c, txt, f, 0), k = Math.min(1, 940 / m.w), r = rng(Math.floor(o.env.time * 24) + 3);
    const burst = p.look === 'glitch' ? Math.max(1 - t / .5, r() > .93 ? .7 : 0) : 0, sc = p.look === 'stamp' ? lerp(1.5, 1, E.out3(q)) : 1;
    c.save(); c.globalAlpha = o.out * clamp(q * 3); c.scale(k * sc, k * sc);
    if (burst > 0) { const dx = (r() - .5) * 60 * burst + 14 * burst; c.save(); c.globalCompositeOperation = 'lighter'; whole(c, txt, -dx, 70, f, hexA(p.c3, .85)); whole(c, txt, dx, 70 + (r() - .5) * 10 * burst, f, hexA(p.c2, .85)); c.restore(); }
    whole(c, txt, 0, 70, f, ink(p));
    if (burst > .2) { c.save(); c.globalAlpha *= .6; for (let i = 0; i < 4; i++) { const y = -140 + r() * 220, h = 6 + r() * 26; c.fillStyle = hexA(r() > .5 ? p.c2 : p.c3, .5); c.fillRect(-m.w / 2 + (r() - .5) * 60, y, m.w, h); } c.restore(); }
    c.restore();
  },
});

preset('vx-circled', {
  name: 'Circled Word', kind: 'Titles', dur: 3.8, anchor: [.5, .3], thumb: { at: 2.6, y: .3 }, say: [3, 9],
  desc: 'A clean line of what you say; your strongest word gets circled by hand in marker, with a little arrow.',
  params: Object.assign({ look: LOOK(['draw', 'fade']), speed: SPEED(), src: SRC(), pre: TXT('The one thing that', 'Before'), key: TXT('changed', 'Circled word'), post: TXT('everything', 'After') }, STYLE('#ffffff', '#FF3B30', {}, 'Marker'), VFX(false)),
  script(ws) { const a = around(ws, 3, 2); return { pre: a.pre, key: [a.key], post: a.post }; },
  draw(c, o) {
    const p = o.p, f = font(84, 'Inter', 800), V = k => toW(o.S ? o.S[k] : p[k], { pre: 0, key: .45, post: .8 }[k]), pre = V('pre'), kv = V('key'), post = V('post');
    const all = [...pre, ...kv, ...post], ww = metrics(c, txtOf(all), f, -2).w, kk = Math.min(1, 940 / (ww || 1)); c.save(); c.scale(kk, kk);
    let x = -ww / 2; const sp = metrics(c, ' ', f, 0).w || 22; const seg = v => { if (!v.length) return null; const r = say(c, v, x, 0, o, { f, fill: ink(p), align: 'left', look: 'glide', st: .02, ls: -2 }); const w = metrics(c, txtOf(v), f, -2).w; const out = { x, w }; x += w + sp; return out; };
    seg(pre); const kr = seg(kv); seg(post);
    if (kr) { const q = p.look === 'draw' ? E.io3(clamp((since(o, kv) - .1) / .5)) : clamp(since(o, kv) / .3); if (q > 0) { const cx = kr.x + kr.w / 2, rx = kr.w / 2 + 34, ry = 72; c.save(); c.globalAlpha = o.out; c.strokeStyle = p.c2; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); const n = 50, end = Math.floor(n * 1.12 * q); for (let i = 0; i <= end; i++) { const a = -Math.PI * .85 + i / n * Math.PI * 2, j = 1 + Math.sin(i * .7) * .03; const X2 = cx + Math.cos(a) * rx * j, Y = -28 + Math.sin(a) * ry * j; i ? c.lineTo(X2, Y) : c.moveTo(X2, Y); } c.stroke();
      if (q > .85) { const aq = clamp((q - .85) / .15); c.beginPath(); c.moveTo(cx + rx + 30, 110); c.quadraticCurveTo(cx + rx + 90 * aq, 40, cx + rx + 6, 30); c.stroke(); } c.restore(); } }
    c.restore();
  },
});

preset('vx-ticker', {
  name: 'News Ticker', kind: 'Titles', dur: 5, anchor: [.5, .78], thumb: { at: 3, y: .78 }, say: [5, 16],
  desc: 'A breaking-news lower third: label box, your headline, and a ticker below scrolling everything you say.',
  params: Object.assign({ look: LOOK(['slide', 'fade']), speed: SPEED(), src: SRC(), label: TXT('BREAKING', 'Label'), head: TXT('Websites that book calls', 'Headline'), tick: TXT('Clear offer · fast pages · one call to action · proof above the fold', 'Ticker') }, STYLE('#111111', '#E8321E', { bar: P('color', '#ffffff', 'Bar', { group: 'Style' }) }, 'Label'), VFX(false)),
  script(ws) { return { head: clause(ws, 7), tick: ws.map(x => x.w).join(' · ').replace(/[.,!?] ·/g, ' ·') }; },
  toText(S) { return { head: txtOf(S.head), tick: S.tick }; },
  draw(c, o) {
    const p = o.p, F = o.F, q = E.out3(clamp(o.t / .45)), x0 = F.x0, w = F.w, sl = p.look === 'slide' ? (1 - q) * -w : 0;
    c.save(); c.globalAlpha = o.out * (p.look === 'fade' ? q : 1); c.translate(sl, 0);
    c.fillStyle = p.bar; c.fillRect(x0, -60, w, 120); const lf = font(46, 'Inter', 900); c.font = lf; const lw = c.measureText(String(p.label).toUpperCase()).width + 60; c.fillStyle = p.c2; c.fillRect(x0, -60, lw, 120); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(String(p.label).toUpperCase(), x0 + 30, 2);
    c.fillStyle = '#111'; c.fillRect(x0, 60, w, 64); c.restore();
    say(c, toW(o.S ? o.S.head : p.head, .3), x0 + lw + 30 + sl, 18, o, { f: font(54, 'Inter', 800), fill: p.c1, align: 'left', look: 'fade', st: .02, maxW: w - lw - 60 });
    c.save(); c.beginPath(); c.rect(x0, 60, w, 64); c.clip(); c.globalAlpha = o.out; const tf = font(32, 'Inter', 700), txt = String(o.S ? o.S.tick : p.tick) + '   ·   '; c.font = tf; const tw = c.measureText(txt).width || 1, off = (o.t * 120) % tw; c.fillStyle = '#fff'; c.textBaseline = 'middle'; for (let x = x0 - off + sl; x < x0 + w; x += tw) c.fillText(txt, x, 93); c.restore();
  },
});

preset('vx-chat', {
  name: 'Chat Thread', kind: 'Titles', dur: 5.5, anchor: [.5, .55], thumb: { at: 4, y: .55 }, say: [6, 20], sents: 4,
  desc: 'Each thing you say pops up as the next chat bubble, alternating sides like a DM thread.',
  params: Object.assign({ look: LOOK(['pop', 'slide']), speed: SPEED(), src: SRC(), m1: TXT('how do I get clients?', 'Message 1'), m2: TXT('fix your website first', 'Message 2'), m3: TXT('wait, really?', 'Message 3'), m4: TXT('it is your best salesperson', 'Message 4') }, STYLE('#111111', '#3B82F6', { c3: P('color', '#E9E9EB', 'Other bubble', { group: 'Style' }) }, 'Your bubble'), VFX(false)),
  script(ws) { return { items: mkItems(ws, 4, 9) }; }, toText(S) { return itemsText(S, ['m1', 'm2', 'm3', 'm4']); },
  draw(c, o) {
    const p = o.p, list = items(o, o.S && o.S.items, ['m1', 'm2', 'm3', 'm4'], .7), f = font(42, 'Inter', 600), shown = list.filter(it => atT(o, it) > 0); if (!shown.length) return;
    const rows = shown.map((it, i) => { c.font = f; const ls = wrap(c, String(it.text).split(' ').map(w => ({ w })), f, 560).map(l => l.map(x => x.w).join(' ')), bw = Math.max(...ls.map(l => c.measureText(l).width)) + 56, bh = ls.length * 52 + 34; return { it, ls, bw, bh, me: list.indexOf(it) % 2 === 1 }; });
    let y = 0; for (let i = rows.length - 1; i >= 0; i--) { const r2 = rows[i], q = clamp(atT(o, r2.it) / .3), x = r2.me ? 470 - r2.bw : -470; y -= r2.bh + 16; const sc = p.look === 'pop' ? Math.max(.01, E.outBack(q)) : 1, dx = p.look === 'slide' ? (1 - E.out3(q)) * (r2.me ? 200 : -200) : 0;
      c.save(); c.globalAlpha = o.out * clamp(q * 3); c.translate(x + r2.bw / 2 + dx, y + r2.bh / 2); c.scale(sc, sc); c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 16 * SC(); rr(c, -r2.bw / 2, -r2.bh / 2, r2.bw, r2.bh, 32); c.fillStyle = r2.me ? p.c2 : p.c3; c.fill(); c.shadowColor = 'transparent';
      c.font = f; c.textBaseline = 'middle'; c.fillStyle = r2.me ? (isLight(p.c2) ? '#111' : '#fff') : '#111'; r2.ls.forEach((l, j) => c.fillText(l, -r2.bw / 2 + 28, -r2.bh / 2 + 43 + j * 52)); c.restore(); }
  },
});

preset('vx-search', {
  name: 'Search Bar', kind: 'Titles', dur: 4, anchor: [.5, .25], thumb: { at: 2.6, y: .27 }, say: [3, 9],
  desc: 'A search box types out what you say, letter by letter, then drops suggestions from the rest of your words.',
  params: Object.assign({ look: LOOK(['type', 'fade']), speed: SPEED(), src: SRC(), q: TXT('how to get clients as a designer', 'Search'), s1: TXT('without cold calls', 'Suggestion 1'), s2: TXT('on instagram', 'Suggestion 2') }, STYLE('#111111', '#4F7BFF', { box: P('color', '#ffffff', 'Box', { group: 'Style' }) }, 'Icon'), VFX(false)),
  script(ws) { const c1 = clause(ws, 7), rest = ws.slice(c1.length); return { q: c1, s1: untilStop(rest, 4), s2: untilStop(rest.slice(untilStop(rest, 4).length), 4) }; },
  toText(S) { return { q: txtOf(S.q), s1: txtOf(S.s1), s2: txtOf(S.s2) }; },
  draw(c, o) {
    const p = o.p, qv = toW(o.S ? o.S.q : p.q, .2, .14), w = 880, h = 120, q0 = E.out3(clamp(o.t / .35)); if (q0 <= 0) return;
    let typed = ''; for (const wd of qv) { const t = (o.tr - wd.t0) * o.sp; const k = p.look === 'type' ? clamp(t / .28) : t > 0 ? 1 : 0; const part = wd.w.slice(0, Math.ceil(wd.w.length * k)); if (part) typed += (typed ? ' ' : '') + part; }
    c.save(); c.globalAlpha = o.out * q0; c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 30 * SC(); rr(c, -w / 2, -h / 2, w, h, h / 2); c.fillStyle = p.box; c.fill(); c.shadowColor = 'transparent';
    c.strokeStyle = p.c2; c.lineWidth = 8; c.beginPath(); c.arc(-w / 2 + 64, -6, 20, 0, 7); c.stroke(); c.beginPath(); c.moveTo(-w / 2 + 79, 9); c.lineTo(-w / 2 + 94, 24); c.stroke();
    const f = font(44, 'Inter', 600); c.font = f; c.textBaseline = 'middle'; c.fillStyle = p.c1; let tt = typed; while (c.measureText(tt).width > w - 170 && tt.length > 4) tt = tt.slice(1); c.fillText(tt, -w / 2 + 120, 2); if (Math.floor(o.env.time * 2.5) % 2 === 0) c.fillRect(-w / 2 + 124 + c.measureText(tt).width, -24, 4, 50);
    const sug = [o.S ? o.S.s1 : p.s1, o.S ? o.S.s2 : p.s2].map((v, i) => ({ v: toW(v, 1.4 + i * .3) })).filter(x => txtOf(x.v).trim()); const last = qv.length ? qv[qv.length - 1].t0 : 0, dq = E.out3(clamp(((o.tr - last) * o.sp - .5) / .35));
    if (dq > 0 && sug.length) { const dh = sug.length * 86 + 20; c.globalAlpha = o.out * dq; rr(c, -w / 2 + 30, h / 2 + 12, w - 60, dh * dq, 24); c.fillStyle = p.box; c.fill(); c.save(); c.beginPath(); c.rect(-w / 2, h / 2, w, dh * dq + 20); c.clip();
      sug.forEach((sg, i) => { const yy = h / 2 + 62 + i * 86; c.fillStyle = '#9a9aa3'; c.font = font(34, 'Inter', 500); c.fillText('↗', -w / 2 + 70, yy); c.fillStyle = p.c1; c.fillText(txtOf(qv).split(' ').slice(0, 3).join(' ') + ' ' + txtOf(sg.v), -w / 2 + 120, yy, w - 200); }); c.restore(); }
    c.restore();
  },
});

preset('vx-notifs', {
  name: 'Notification Stack', kind: 'Titles', dur: 5, anchor: [.5, .2], thumb: { at: 3.6, y: .24 }, say: [5, 16], sents: 3,
  desc: 'Phone notifications drop in from the top, one for each thing you say, stacking up.',
  params: Object.assign({ look: LOOK(['drop', 'fade']), speed: SPEED(), src: SRC(), app: TXT('Reminder', 'App name'), n1: TXT('Post your first reel', 'Note 1'), n2: TXT('Reply to every comment', 'Note 2'), n3: TXT('Send the proposal', 'Note 3') }, STYLE('#111111', '#34C759', {}, 'App icon'), VFX(false)),
  script(ws) { return { items: mkItems(ws, 3, 7) }; }, toText(S) { return itemsText(S, ['n1', 'n2', 'n3']); },
  draw(c, o) {
    const p = o.p, list = items(o, o.S && o.S.items, ['n1', 'n2', 'n3'], .6), w = 880, h = 150;
    list.forEach((it, i) => { const q = clamp(atT(o, it) / .4); if (q <= 0) return; const later = list.slice(i + 1).filter(x => atT(o, x) > 0).length, y = later * (h + 22) - (p.look === 'drop' ? (1 - E.out3(q)) * 260 : 0), s = 1 - later * .04;
      c.save(); c.globalAlpha = o.out * (p.look === 'fade' ? E.out3(q) : clamp(q * 3)) * (1 - later * .12); c.translate(0, y); c.scale(s, s); c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 30 * SC(); rr(c, -w / 2, -h / 2, w, h, 40); c.fillStyle = 'rgba(245,245,247,.96)'; c.fill(); c.shadowColor = 'transparent';
      rr(c, -w / 2 + 30, -38, 76, 76, 18); c.fillStyle = p.c2; c.fill(); c.fillStyle = '#fff'; c.font = font(40, 'Inter', 900); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(p.app || 'A')[0].toUpperCase(), -w / 2 + 68, 2); c.textAlign = 'left';
      c.fillStyle = '#6b6b70'; c.font = font(26, 'Inter', 600); c.fillText(String(p.app).toUpperCase(), -w / 2 + 132, -30); c.textAlign = 'right'; c.fillText('now', w / 2 - 34, -30); c.textAlign = 'left'; c.fillStyle = p.c1; c.font = font(40, 'Inter', 700); c.fillText(String(it.text), -w / 2 + 132, 22, w - 170); c.restore(); });
  },
});

preset('vx-terminal', {
  name: 'Terminal', kind: 'Titles', dur: 5, anchor: [.5, .3], thumb: { at: 3.6, y: .32 }, say: [5, 16], sents: 3,
  desc: 'A code window types out what you say as commands, line by line, with a blinking cursor.',
  params: Object.assign({ look: LOOK(['type', 'fade']), speed: SPEED(), src: SRC(), l1: TXT('npm run build-the-offer', 'Line 1'), l2: TXT('git commit -m "show proof"', 'Line 2'), l3: TXT('deploy --to clients', 'Line 3') }, STYLE('#E6EDF3', '#3FB950', { win: P('color', '#0D1117', 'Window', { group: 'Style' }) }, 'Prompt'), VFX(false)),
  script(ws) { return { items: mkItems(ws, 3, 7).map(x => Object.assign(x, { text: x.text.toLowerCase().replace(/[.,!?]+$/, '') })) }; }, toText(S) { return itemsText(S, ['l1', 'l2', 'l3']); },
  draw(c, o) {
    const p = o.p, list = items(o, o.S && o.S.items, ['l1', 'l2', 'l3'], .9), w = 900, h = 120 + list.length * 74, q0 = E.out3(clamp(o.t / .35)); if (q0 <= 0) return;
    c.save(); c.globalAlpha = o.out * q0; c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 40 * SC(); rr(c, -w / 2, -h / 2, w, h, 24); c.fillStyle = p.win; c.fill(); c.shadowColor = 'transparent';
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((col, i) => { c.beginPath(); c.arc(-w / 2 + 44 + i * 34, -h / 2 + 40, 11, 0, 7); c.fillStyle = col; c.fill(); });
    const f = font(38, 'Space Mono', 700); c.font = f; c.textBaseline = 'middle'; let cur = null;
    list.forEach((it, i) => { const t = atT(o, it); if (t <= 0) return; const txt = String(it.text), dur = Math.max(.4, ((it.t1 ?? it.t0 + 1) - it.t0) * o.sp), n = p.look === 'type' ? Math.ceil(txt.length * clamp(t / dur)) : txt.length, y = -h / 2 + 110 + i * 74;
      c.fillStyle = p.c2; c.fillText('❯', -w / 2 + 40, y); c.fillStyle = p.c1; const shown = txt.slice(0, n); c.fillText(shown, -w / 2 + 84, y, w - 130); cur = { x: -w / 2 + 84 + Math.min(c.measureText(shown).width, w - 130), y }; });
    if (cur && Math.floor(o.env.time * 2.4) % 2 === 0) { c.fillStyle = p.c1; c.fillRect(cur.x + 6, cur.y - 20, 20, 40); }
    c.restore();
  },
});

preset('vx-stamp', {
  name: 'Stamp', kind: 'Titles', dur: 2.8, anchor: [.5, .62], thumb: { at: 1.6, y: .6 }, say: [1, 4],
  desc: 'Your strongest word is slammed down as an inked rubber stamp, tilted, with a little bounce.',
  params: Object.assign({ look: LOOK(['stamp', 'fade']), speed: SPEED(), src: SRC(), text: TXT('Approved', 'Stamp') }, STYLE('#E8321E', '#E8321E', {}, 'Ink'), VFX(false)),
  script(ws) { const a = around(ws, 0, 0); return { text: [a.key] }; },
  draw(c, o) {
    const p = o.p, v = toW(o.S ? o.S.text : p.text, .1), t = since(o, v) + (o.S ? 0 : .1), q = clamp(t / .28); if (q <= 0) return;
    const txt = txtOf(v).toUpperCase(), f = font(130, 'Anton', 400), m = metrics(c, txt, f, 6), w = Math.min(m.w, 760) + 110, h = 230, sc = p.look === 'stamp' ? (q < 1 ? lerp(2.2, .94, E.in3(q)) : 1 - Math.max(0, .06 - (t - .28) * .3)) : 1, r = rng(5);
    c.save(); c.globalAlpha = o.out * (p.look === 'fade' ? E.out3(q) : clamp(q * 2)); c.rotate(-.12); c.scale(sc, sc);
    c.strokeStyle = p.c1; c.lineWidth = 12; rr(c, -w / 2, -h / 2, w, h, 26); c.stroke(); c.lineWidth = 4; rr(c, -w / 2 + 18, -h / 2 + 18, w - 36, h - 36, 16); c.stroke();
    whole(c, txt, 0, 46, f, p.c1, 'center', 6, 760);
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 90; i++) { c.globalAlpha = .5 + r() * .5; c.beginPath(); c.arc((r() - .5) * w, (r() - .5) * h, 2 + r() * 7, 0, 7); c.fill(); } c.restore();
  },
});

preset('vx-flipboard', {
  name: 'Flip Board', kind: 'Titles', dur: 3.6, anchor: [.5, .3], thumb: { at: 2.4, y: .3 }, say: [1, 5],
  desc: 'Split-flap tiles spin through letters and settle on your strongest word, like an airport board.',
  params: Object.assign({ look: LOOK(['flip', 'fade']), speed: SPEED(), src: SRC(), text: TXT('LAUNCH', 'Word') }, STYLE('#F5F5F0', '#1C1C1E', {}, 'Tiles'), VFX(false)),
  script(ws) { const a = around(ws, 0, 0); return { text: [a.key] }; },
  draw(c, o) {
    const p = o.p, v = toW(o.S ? o.S.text : p.text, .1), t0 = since(o, v) + (o.S ? 0 : .1); if (t0 <= 0) return;
    const txt = bare(txtOf(v)).toUpperCase().slice(0, 10) || 'WORD', n = txt.length, tw = Math.min(110, 900 / n - 10), th = tw * 1.45, AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', x0 = -(n * (tw + 10) - 10) / 2;
    c.save(); c.globalAlpha = o.out * clamp(t0 / .2);
    for (let i = 0; i < n; i++) { const done = t0 > .35 + i * .09, r = rng(i * 7 + Math.floor(t0 * 18)), ch = p.look === 'flip' && !done ? AB[Math.floor(r() * AB.length)] : txt[i], x = x0 + i * (tw + 10);
      rr(c, x, -th / 2, tw, th, 10); c.fillStyle = p.c2; c.fill(); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, -2, tw, 4); c.font = font(th * .72, 'Space Mono', 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = p.c1; c.fillText(ch, x + tw / 2, 4); }
    c.restore();
  },
});

preset('vx-bubbles', {
  name: 'Bubble Words', kind: 'Titles', dur: 4.5, anchor: [.5, .45], thumb: { at: 3, y: .45 }, say: [5, 14],
  desc: 'Your key words pop up as round bubbles that float upwards as you say them.',
  params: Object.assign({ look: LOOK(['float', 'pop']), speed: SPEED(), src: SRC(), words: TXT('Clarity, Proof, Speed, Trust', 'Words (comma-separated)') }, STYLE('#111111', '#FFD23F', { c3: P('color', '#7CE0C3', 'Bubble 2', { group: 'Style' }) }, 'Bubble 1'), VFX(false)),
  script(ws) { const seen = new Set(), out = []; for (const x of ws) { const b = bare(x.w); if (wscore(x) < 4 || seen.has(b)) continue; seen.add(b); out.push({ text: capw(big(x)).w, t0: x.t0 }); if (out.length >= 6) break; } return { items: out.length ? out : [{ text: capw(big(ws[top(ws, 1)[0]])).w, t0: ws[top(ws, 1)[0]].t0 }] }; },
  toText(S) { return { words: S.items.map(x => x.text).join(', ') }; },
  draw(c, o) {
    const p = o.p, list = o.S ? o.S.items : String(p.words || '').split(',').map(s => s.trim()).filter(Boolean).map((w, i) => ({ text: w, t0: .2 + i * .45 })), cols = [p.c2, p.c3, '#FF8FB1', '#9DB7FF'];
    list.forEach((it, i) => { const t = atT(o, it); if (t <= 0) return; const r = rng(i * 11 + 2), f = font(52, 'Inter', 800); c.font = f; const rad = Math.max(90, c.measureText(it.text).width / 2 + 40), x = ((i % 4) - 1.5) * 235 + (r() - .5) * 40, y = 300 + (i % 2) * 120 - (p.look === 'float' ? t * 110 : 0), sc = Math.max(.01, E.outBack(clamp(t / .35))), col = cols[i % cols.length];
      c.save(); c.globalAlpha = o.out * clamp(1.6 - (260 - y) / 900); c.translate(x + Math.sin(t * 2 + i) * 14, y); c.scale(sc, sc); c.beginPath(); c.arc(0, 0, rad, 0, 7); c.fillStyle = col; c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 20 * SC(); c.fill(); c.shadowColor = 'transparent';
      c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(-rad * .35, -rad * .45, rad * .25, rad * .12, -.6, 0, 7); c.fill(); c.fillStyle = isLight(col) ? '#111' : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(it.text, 0, 3, rad * 1.8); c.restore(); });
  },
});

preset('vx-tapes', {
  name: 'Crossed Tapes', kind: 'Titles', dur: 4, anchor: [.5, .5], thumb: { at: 2.2, y: .5 }, say: [2, 8],
  desc: 'Two caution-tape bands cross the frame in an X, each scrolling a phrase of yours in opposite directions.',
  params: Object.assign({ look: LOOK(['scroll', 'wipe']), speed: SPEED(), src: SRC(), a: TXT('Stop guessing', 'Tape 1'), b: TXT('Start booking', 'Tape 2') }, STYLE('#111111', '#FFD60A', { c3: P('color', '#111111', 'Tape 2', { group: 'Style' }) }, 'Tape 1'), VFX(true)),
  split: p => p.behind ? 'behind' : 'front',
  script(ws) { const g = phrases(ws, 2); return { a: g[0].slice(0, 4), b: (g[1] || g[0]).slice(0, 4) }; },
  draw(c, o) {
    const p = o.p, F = o.F, q = E.io3(clamp(o.t / .5)), L2 = Math.hypot(F.w, F.h) * 1.1;
    [[o.S ? o.S.a : p.a, .3, p.c2, 1], [o.S ? o.S.b : p.b, -.3, p.c3, -1]].forEach(([v, ang, col, dir], k) => { const txt = txtOf(toW(v)).toUpperCase() + '   ✦   ', vis = T0(o, toW(v, k * .4), k * .4) > -0.01 || !o.S; if (!vis) return;
      c.save(); c.globalAlpha = o.out; c.rotate(ang); const wq = p.look === 'wipe' ? clamp((o.t - k * .25) / .5) : 1; c.beginPath(); c.rect(-L2 / 2, -60, L2 * E.io3(wq), 120); c.clip(); c.fillStyle = col; c.fillRect(-L2 / 2, -60, L2, 120);
      c.fillStyle = isLight(col) ? '#111' : (k ? p.c2 : '#fff'); c.font = font(64, 'Anton', 400); c.textBaseline = 'middle'; const tw = c.measureText(txt).width || 1, off = ((o.t * 160 * dir) % tw + tw) % tw; for (let x = -L2 / 2 - tw + off; x < L2 / 2; x += tw) c.fillText(txt, x, 4); c.restore(); });
    void q;
  },
});

preset('vx-swoosh', {
  name: 'Swoosh Underline', kind: 'Titles', dur: 4, anchor: [.5, .26], thumb: { at: 2.8, y: .27 }, say: [4, 10],
  desc: 'A clean two-line sentence; your strongest words get a brush-stroke underline swept under them as you say them.',
  params: Object.assign({ look: LOOK(['draw', 'fade']), speed: SPEED(), src: SRC(), text: TXT('Your website should book calls while you sleep', 'Sentence') }, STYLE('#ffffff', '#FF7A1A', {}, 'Swoosh'), VFX(false)),
  script(ws) { return { text: clause(ws, 10) }; },
  draw(c, o) {
    const p = o.p, words = toW(o.S ? o.S.text : p.text, .1, .14), keys = new Set(top(words.map(w => Object.assign({ raw: w.w }, w)), 2)), f = font(80, 'Inter', 800), lines = wrap(c, words.map((w, i) => Object.assign({}, w, { i })), f, 900).slice(0, 3), lh = 104, y0 = -((lines.length - 1) * lh) / 2;
    lines.forEach((ln, li) => { c.font = f; const sp = c.measureText(' ').width, tot = ln.reduce((a, w) => a + c.measureText(w.w).width, 0) + sp * (ln.length - 1); let x = -tot / 2; const y = y0 + li * lh;
      for (const w of ln) { const ww = c.measureText(w.w).width; if (keys.has(w.i)) { const qq = p.look === 'draw' ? E.io3(clamp(((o.tr - w.t0) * o.sp - .15) / .4)) : clamp((o.tr - w.t0) * o.sp / .3); if (qq > 0) { c.save(); c.globalAlpha = o.out; c.fillStyle = p.c2; c.beginPath(); c.moveTo(x - 8, y + 14); c.quadraticCurveTo(x + ww * qq * .5, y + 30, x + ww * qq + 10, y + 10); c.lineTo(x + ww * qq + 6, y + 24); c.quadraticCurveTo(x + ww * qq * .5, y + 44, x - 6, y + 28); c.closePath(); c.fill(); c.restore(); } }
        say(c, [w], x, y, o, { f, fill: ink(p), align: 'left', look: 'glide', st: .02, ls: -2 }); x += ww + sp; } });
  },
});

preset('vx-top3', {
  name: 'Top 3 Countdown', kind: 'Titles', dur: 6, anchor: [.5, .3], thumb: { at: 4.6, y: .32 }, say: [6, 22], sents: 3,
  desc: 'A 3-2-1 countdown list: each thing you say lands as the next number, the newest one biggest.',
  params: Object.assign({ look: LOOK(['drop', 'fade']), speed: SPEED(), src: SRC(), title: TXT('Top 3 mistakes', 'Title'), i1: TXT('No clear offer', 'Number 3'), i2: TXT('Slow pages', 'Number 2'), i3: TXT('No proof', 'Number 1') }, STYLE('#ffffff', '#FFD23F'), VFX(false)),
  script(ws) { return { title: [], items: mkItems(ws, 3, 5) }; }, toText(S) { return Object.assign({ title: '' }, itemsText(S, ['i1', 'i2', 'i3'])); },
  draw(c, o) {
    const p = o.p, list = items(o, o.S && o.S.items, ['i1', 'i2', 'i3'], .7, .5), I = ink(p);
    if (!o.S && p.title) say(c, toW(p.title, 0), -420, -220, o, { f: font(52, 'Inter', 800), fill: I, align: 'left', look: 'fade', st: .02, maxW: 840 });
    let last = -1; list.forEach((it, i) => { if (atT(o, it) > 0) last = i; });
    list.forEach((it, i) => { const q = clamp(atT(o, it) / .35); if (q <= 0) return; const n = list.length - i, y = -110 + i * 130, hi = i === last;
      c.save(); c.globalAlpha = o.out * (p.look === 'fade' ? E.out3(q) : clamp(q * 3)); c.translate(p.look === 'drop' ? 0 : 0, p.look === 'drop' ? (1 - E.out3(q)) * -60 : 0);
      c.font = font(hi ? 120 : 96, 'Anton', 400); c.fillStyle = hi ? p.c2 : hexA(I, .55); c.textBaseline = 'alphabetic'; c.fillText(String(n), -420, y + 40); c.font = font(hi ? 64 : 54, 'Inter', 800); c.fillStyle = hi ? I : hexA(I, .7); c.fillText(String(it.text), -330, y + 30, 760); c.restore(); });
  },
});

preset('vx-checkoff', {
  name: 'Check It Off', kind: 'Titles', dur: 6, anchor: [.5, .3], thumb: { at: 4.8, y: .32 }, say: [6, 22], sents: 4,
  desc: 'A checklist where each line appears as you start saying it and ticks itself off when you finish.',
  params: Object.assign({ look: LOOK(['tick', 'fade']), speed: SPEED(), src: SRC(), i1: TXT('Clear offer', 'Item 1'), i2: TXT('Fast pages', 'Item 2'), i3: TXT('Proof up top', 'Item 3'), i4: TXT('One button', 'Item 4') }, STYLE('#111111', '#22C55E', { card: P('color', '#ffffff', 'Card', { group: 'Style' }) }, 'Tick'), VFX(false)),
  script(ws) { return { items: mkItems(ws, 4, 5) }; }, toText(S) { return itemsText(S, ['i1', 'i2', 'i3', 'i4']); },
  draw(c, o) {
    const p = o.p, list = items(o, o.S && o.S.items, ['i1', 'i2', 'i3', 'i4'], .7, .4).map(x => Object.assign({ t1: x.t1 ?? x.t0 + .5 }, x)), w = 820, h = 70 + list.length * 96, q0 = E.out3(clamp(o.t / .35)); if (q0 <= 0) return;
    c.save(); c.globalAlpha = o.out * q0; c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 30 * SC(); rr(c, -w / 2, -h / 2, w, h, 30); c.fillStyle = p.card; c.fill(); c.shadowColor = 'transparent';
    list.forEach((it, i) => { const t = atT(o, it); if (t <= 0) return; const y = -h / 2 + 82 + i * 96, done = p.look === 'tick' ? clamp(((o.tr - it.t1) * o.sp) / .25) : 1, a = clamp(t / .25);
      c.globalAlpha = o.out * q0 * a; rr(c, -w / 2 + 40, y - 28, 56, 56, 14); c.fillStyle = done > 0 ? p.c2 : '#EEE'; c.fill();
      if (done > 0) { c.strokeStyle = '#fff'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-w / 2 + 54, y); c.lineTo(-w / 2 + 54 + 10 * Math.min(1, done * 2), y + 10 * Math.min(1, done * 2)); if (done > .5) c.lineTo(-w / 2 + 64 + 18 * (done - .5) * 2, y + 10 - 20 * (done - .5) * 2); c.stroke(); }
      c.fillStyle = done >= 1 ? '#8E8E93' : p.c1; c.font = font(46, 'Inter', 700); c.textBaseline = 'middle'; c.fillText(String(it.text), -w / 2 + 124, y + 2, w - 170); if (done >= 1) { const tw = Math.min(c.measureText(String(it.text)).width, w - 170); c.fillRect(-w / 2 + 124, y + 2, tw, 4); } });
    c.restore();
  },
});

preset('vx-pullquote', {
  name: 'Pull Quote', kind: 'Titles', dur: 5, anchor: [.5, .62], thumb: { at: 3.6, y: .6 }, say: [6, 16],
  desc: 'Giant quote marks and an elegant serif quote of what you say, word by word, signed with your name.',
  params: Object.assign({ look: LOOK(['fade', 'lift']), speed: SPEED(), src: SRC(), text: TXT('People don’t buy websites. They buy the calls it books.', 'Quote'), by: TXT('— Vinay Juneja', 'Signed') }, STYLE('#ffffff', '#FFC062', {}, 'Quote marks'), VFX(false)),
  script(ws) { return { text: clause(ws, 16) }; },
  draw(c, o) {
    const p = o.p, words = toW(o.S ? o.S.text : p.text, .3, .14), f = font(70, 'Instrument Serif', 400, 'italic'), lines = wrap(c, words, f, 880).slice(0, 5), lh = 80, y0 = -((lines.length - 1) * lh) / 2;
    const [W, H] = WH(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const g = c.createLinearGradient(0, H * .3, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.65)'); c.globalAlpha = o.out * clamp(o.t / .4); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
    c.save(); c.globalAlpha = o.out * E.out3(clamp(o.t / .4)); c.font = font(320, 'Instrument Serif', 400); c.fillStyle = p.c2; c.textBaseline = 'alphabetic'; c.fillText('“', -470, y0 + 90); c.restore();
    lines.forEach((ln, i) => say(c, ln, -400, y0 + i * lh + 40, o, { f, fill: p.c1, align: 'left', look: p.look === 'lift' ? 'rise' : 'fade', st: .015, maxW: 900 }));
    const lastT = words.length ? words[words.length - 1].t0 : 0; c.save(); c.globalAlpha = o.out * clamp(((o.tr - lastT) * o.sp - .3) / .4); c.font = font(36, 'Inter', 600); c.fillStyle = hexA(p.c1, .75); c.fillText(String(p.by), -400, y0 + lines.length * lh + 70); c.restore();
  },
});

preset('vx-labelmaker', {
  name: 'Label Maker', kind: 'Titles', dur: 3.6, anchor: [.5, .3], thumb: { at: 2.4, y: .3 }, say: [3, 7],
  desc: 'Each word you say is punched out on its own strip of embossed label tape, slightly askew.',
  params: Object.assign({ look: LOOK(['stamp', 'fade']), speed: SPEED(), src: SRC(), text: TXT('Do the hard thing first', 'Text') }, STYLE('#ffffff', '#111111', {}, 'Tape'), VFX(false)),
  script(ws) { return { text: clause(ws, 6) }; },
  draw(c, o) {
    const p = o.p, words = toW(o.S ? o.S.text : p.text, .1, .16), f = font(62, 'Space Mono', 700), lines = wrap(c, words.map(w => Object.assign({}, w, { w: w.w.toUpperCase() })), f, 820), lh = 112, y0 = -((lines.length - 1) * lh) / 2;
    lines.forEach((ln, li) => { c.font = f; const ws2 = ln.map(w => c.measureText(w.w).width + 44), tot = ws2.reduce((a, b) => a + b, 0) + 16 * (ln.length - 1); let x = -tot / 2;
      ln.forEach((w, j) => { const t = (o.tr - w.t0) * o.sp, q = clamp(t / .2), r = rng(li * 9 + j * 3 + 1); if (q > 0) { const sc = p.look === 'stamp' ? lerp(1.4, 1, E.out3(q)) : 1; c.save(); c.globalAlpha = o.out * clamp(q * 3); c.translate(x + ws2[j] / 2, y0 + li * lh); c.rotate((r() - .5) * .08); c.scale(sc, sc);
        rr(c, -ws2[j] / 2, -42, ws2[j], 84, 6); c.fillStyle = p.c2; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 10 * SC(); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(-ws2[j] / 2, -42, ws2[j], 10);
        c.font = f; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(0,0,0,.5)'; c.fillText(w.w, 1, 5); c.fillStyle = p.c1; c.fillText(w.w, 0, 3); c.restore(); } x += ws2[j] + 16; }); });
  },
});

preset('vx-zoomthru', {
  name: 'Zoom Through', kind: 'Titles', dur: 2.6, anchor: [.5, .4], thumb: { at: .9, y: .4 }, say: [1, 5],
  desc: 'Your strongest word rushes from far away straight past the camera, a small line waiting behind it.',
  params: Object.assign({ look: LOOK(['zoom', 'grow']), speed: SPEED(), src: SRC(), key: TXT('Faster', 'Big word'), pre: TXT('make it', 'Small line') }, STYLE('#ffffff', '#3BE3A0'), VFX(true)),
  split: p => p.behind ? 'split' : 'front',
  script(ws) { const a = around(ws, 3, 0); return { key: [a.key], pre: a.pre }; },
  draw(c, o) {
    const p = o.p, kv = toW(o.S ? o.S.key : p.key, .15), t = since(o, kv) + (o.S ? 0 : .15);
    if (X.parts(o, 'front')) say(c, toW(o.S ? o.S.pre : p.pre, 0), 0, -220, o, { f: font(56, 'Inter', 700), fill: ink(p), align: 'center', look: 'fade', st: .02, maxW: 800 });
    if (t <= 0 || !X.parts(o, 'behind')) return; const txt = txtOf(kv).toUpperCase(), f = font(200, 'Anton', 400), m = metrics(c, txt, f, 0), k = Math.min(1, 900 / m.w);
    const u = p.look === 'zoom' ? clamp(t / 1.1) : clamp(t / .6), s = p.look === 'zoom' ? (u < .55 ? lerp(.05, 1, E.out3(u / .55)) : 1 + Math.pow((u - .55) / .45, 3) * 7) : E.outBack(u), a = p.look === 'zoom' ? clamp(1.6 - u * 1.5) * clamp(u * 6) : clamp(u * 3);
    c.save(); c.globalAlpha = o.out * a; c.scale(k * s, k * s); if (p.look === 'zoom' && u > .55) c.filter = `blur(${((u - .55) * 20 * SC()).toFixed(1)}px)`; whole(c, txt, 0, 70, f, ink(p)); c.restore();
  },
});

/* =========================== SCENES =========================== */
preset('vx-scene-versus', Object.assign(SCENE(), {
  name: 'This vs That', dur: 5, thumb: { at: 3.2, y: .45, person: true }, say: [5, 16], sents: 2,
  desc: 'A split page: a red ✕ column for the first thing you say, a green ✓ column for the second, you cut out in front.',
  params: sceneP({ a: TXT('Posting and praying', 'Left (✕)'), b: TXT('A page that books calls', 'Right (✓)'), c2: P('color', '#22C55E', 'Good', { group: 'Style' }), c3: P('color', '#EF4444', 'Bad', { group: 'Style' }) }),
  script(ws) { const g = phrases(ws, 2); return { a: g[0].slice(0, 6), b: (g[1] || []).slice(0, 6) }; },
  draw(c, o) {
    const p = o.p; withScene(c, o, (x, W, H) => { x.fillStyle = hexA(p.c3, 1); x.fillRect(0, 0, W / 2, H); x.fillStyle = p.c2; x.fillRect(W / 2, 0, W / 2, H); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, W, H); }, (c, o, snap) => { const F = o.F;
      [[o.S ? o.S.a : p.a, -270, '✕', 0], [o.S ? o.S.b : p.b, 270, '✓', .6]].forEach(([v, cx, mk, d]) => { const w2 = toW(v, d, .12), q = clamp(T0(o, w2, d) / .3); if (q <= 0) return; c.save(); c.globalAlpha = E.out3(q); c.beginPath(); c.arc(cx, -700, 56, 0, 7); c.fillStyle = '#fff'; c.fill(); c.font = font(64, 'Inter', 900); c.fillStyle = cx < 0 ? p.c3 : p.c2; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(mk, cx, -696); c.restore();
        const ls = wrap(c, w2, font(58, 'Inter', 800), 440).slice(0, 4); ls.forEach((ln, i) => say(c, ln, cx, -560 + i * 70, o, { f: font(58, 'Inter', 800), fill: '#fff', align: 'center', look: 'glide', st: .02, maxW: 460 })); });
      personCut(c, o, snap, .62); });
  },
}));

preset('vx-scene-notebook', Object.assign(SCENE(), {
  name: 'Notebook Page', dur: 5, thumb: { at: 3.4, y: .45, person: true }, say: [5, 16],
  desc: 'A lined notebook page: what you say is written out by hand line by line, with you taped on as a photo.',
  params: sceneP({ text: TXT('Three things that changed my business: a clear offer, fast pages and one button', 'Notes'), paper: P('color', '#FBF8F0', 'Paper', { group: 'Style' }), c2: P('color', '#2B4BB5', 'Ink', { group: 'Style' }) }),
  script(ws) { return { text: ws.slice(0, 22) }; },
  draw(c, o) {
    const p = o.p; withScene(c, o, (x, W, H) => { x.fillStyle = p.paper; x.fillRect(0, 0, W, H); const g = Math.round(H / 26); x.strokeStyle = 'rgba(80,120,200,.25)'; x.lineWidth = Math.max(1, W / 540); for (let y = g * 3; y < H; y += g) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); } x.strokeStyle = 'rgba(220,60,60,.45)'; x.beginPath(); x.moveTo(W * .12, 0); x.lineTo(W * .12, H); x.stroke(); }, (c, o, snap) => {
      const words = toW(o.S ? o.S.text : p.text, .3, .16), f = font(66, 'Caveat', 700), lines = wrap(c, words, f, 640).slice(0, 9), lh = 1920 / 26;
      lines.forEach((ln, i) => say(c, ln, -400, -960 + lh * 4 + i * lh - 10, o, { f, fill: p.c2, align: 'left', look: 'fade', st: .02, ld: .3, maxW: 660 }));
      const pw = 360, ph = 440, pq = E.out3(clamp((o.t - .4) / .5)); c.save(); c.globalAlpha = pq; c.translate(300, 380); c.rotate(.05); c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 24 * SC(); c.fillStyle = '#fff'; c.fillRect(-pw / 2, -ph / 2, pw, ph + 60); c.shadowColor = 'transparent'; personFrame(c, o, snap, 'rect', -pw / 2 + 18, -ph / 2 + 18, pw - 36, ph - 36, 2);
      c.fillStyle = 'rgba(245,235,190,.8)'; c.save(); c.translate(0, -ph / 2 - 4); c.rotate(-.04); c.fillRect(-80, -20, 160, 40); c.restore(); c.restore(); });
  },
}));

preset('vx-scene-window', Object.assign(SCENE(), {
  name: 'Desktop Window', dur: 5, thumb: { at: 3, y: .45, person: true }, say: [3, 10],
  desc: 'A soft desktop wallpaper with you inside an app window; the window title and caption come from what you say.',
  params: sceneP({ title: TXT('client-call.mov', 'Window title'), cap: TXT('This is how I pitch', 'Caption'), c2: P('color', '#6D5BFF', 'Wallpaper', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 3, 2); return { title: [Object.assign({}, a.key, { w: bare(a.key.w) + '.mov' })], cap: [...a.pre, a.key, ...a.post] }; },
  draw(c, o) {
    const p = o.p; withScene(c, o, (x, W, H) => { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, shade(p.c2, .35)); g.addColorStop(.6, p.c2); g.addColorStop(1, shade(p.c2, -.4)); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(W * .2, H * .2, W * .5, 0, 7); x.fill(); }, (c, o, snap) => {
      const w = 900, h = 1000, y = -560, q = E.outBack(clamp((o.t - .15) / .5)); c.save(); c.translate(0, y + h / 2); c.scale(q, q); c.translate(0, -(y + h / 2));
      c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 50 * SC(); rr(c, -w / 2, y, w, h, 26); c.fillStyle = '#1E1E22'; c.fill(); c.shadowColor = 'transparent'; ['#FF5F57', '#FEBC2E', '#28C840'].forEach((col, i) => { c.beginPath(); c.arc(-w / 2 + 40 + i * 32, y + 36, 10, 0, 7); c.fillStyle = col; c.fill(); });
      c.font = font(28, 'Inter', 600); c.fillStyle = '#B0B0B8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txtOf(toW(o.S ? o.S.title : p.title)), 0, y + 36); c.textAlign = 'left'; personFrame(c, o, snap, 'rect', -w / 2 + 14, y + 72, w - 28, h - 86, 14, .8); c.restore();
      say(c, toW(o.S ? o.S.cap : p.cap, .4), 0, y + h + 140, o, { f: font(70, 'Inter', 800), fill: '#fff', align: 'center', look: 'glide', st: .02, ls: -2, maxW: 920 });
      const cq = E.io3(clamp((o.t - .8) / .9)), cx = lerp(380, 120, cq), cy = lerp(500, 120, cq); if (cq > 0) { c.save(); c.translate(cx, cy); c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 56); c.lineTo(15, 42); c.lineTo(26, 64); c.lineTo(36, 59); c.lineTo(25, 38); c.lineTo(44, 38); c.closePath(); c.fill(); c.stroke(); c.restore(); } });
  },
}));

preset('vx-scene-phone', Object.assign(SCENE(), {
  name: 'Phone Frame', dur: 5, thumb: { at: 3, y: .45, person: true }, say: [3, 10],
  desc: 'You inside a phone on a clean page, with a bold headline from what you say above it.',
  params: sceneP({ head: TXT('Built for your phone', 'Headline'), bg: P('color', '#EDEBE6', 'Page', { group: 'Style' }), c2: P('color', '#FF5A1F', 'Accent', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 3, 2); return { head: [...a.pre, a.key, ...a.post], key: a.key }; },
  draw(c, o) {
    const p = o.p; withScene(c, o, (x, W, H) => { x.fillStyle = p.bg; x.fillRect(0, 0, W, H); }, (c, o, snap) => {
      const words = toW(o.S ? o.S.head : p.head, .2, .12), f = font(92, 'Inter', 900), lines = wrap(c, words, f, 880).slice(0, 3); lines.forEach((ln, i) => say(c, ln, 0, -770 + i * 104, o, { f, fill: '#111', align: 'center', look: 'glide', st: .02, ls: -3, maxW: 920 }));
      const pw = 560, ph = 1100, y = -770 + lines.length * 104 + 40, q = E.out3(clamp((o.t - .2) / .6)); c.save(); c.globalAlpha = q; c.translate(0, (1 - q) * 120);
      c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 50 * SC(); rr(c, -pw / 2, y, pw, ph, 80); c.fillStyle = '#111'; c.fill(); c.shadowColor = 'transparent'; personFrame(c, o, snap, 'rect', -pw / 2 + 18, y + 18, pw - 36, ph - 36, 64, .55);
      rr(c, -70, y + 34, 140, 36, 18); c.fillStyle = '#111'; c.fill(); c.fillStyle = p.c2; rr(c, pw / 2 - 30, y + 260, 10, 110, 5); c.fill(); c.restore(); });
  },
}));

preset('vx-scene-wordwall', Object.assign(SCENE(), {
  name: 'Word Wall', dur: 4.5, thumb: { at: 2.6, y: .5, person: true }, say: [2, 8],
  desc: 'Your strongest word repeated in giant rows behind you, rows sliding in opposite directions, you standing in front.',
  params: sceneP({ word: TXT('Focus', 'Word'), bg: P('color', '#0E0E10', 'Wall', { group: 'Style' }), c2: P('color', '#FFD23F', 'Word', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 0, 0); return { word: [a.key] }; },
  draw(c, o) {
    const p = o.p, txt = (txtOf(toW(o.S ? o.S.word : p.word)).toUpperCase() || 'WORD') + ' ';
    withScene(c, o, (x, W, H) => { x.fillStyle = p.bg; x.fillRect(0, 0, W, H); const fs = Math.round(H / 7.5); x.font = `400 ${fs}px Anton`; x.textBaseline = 'middle'; const tw = x.measureText(txt).width || 1;
      for (let r = 0; r < 9; r++) { const y = (r + .5) * H / 8.2, dir = r % 2 ? 1 : -1, off = ((o.t * 120 * dir + r * 137) % tw + tw) % tw; x.fillStyle = r % 3 === 1 ? p.c2 : 'rgba(255,255,255,.14)'; for (let xx = -tw + off; xx < W + tw; xx += tw) x.fillText(txt, xx, y); } }, (c, o, snap) => {
      const [W, H] = WH(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (o.env.mask) c.drawImage(o.env.person, 0, 0); else c.drawImage(snap, W * .2, H * .25, W * .6, H * .75, W * .2, H * .25, W * .6, H * .75); c.restore(); });
  },
}));

preset('vx-scene-spotlight', Object.assign(SCENE(), {
  name: 'Spotlight', dur: 4, thumb: { at: 2.4, y: .4, person: true }, say: [2, 8],
  desc: 'The room goes dark except a soft spotlight on you; your strongest word glows above in warm light.',
  params: Object.assign({ look: LOOK(['fade', 'wipeup']), speed: SPEED(), src: SRC(), word: TXT('Listen', 'Word'), c2: P('color', '#FFD9A0', 'Light', { group: 'Style' }) }),
  script(ws) { const a = around(ws, 2, 1); return { word: [a.key] }; },
  draw(c, o) {
    const p = o.p, [W, H] = WH(), q = Math.min(E.out3(clamp(o.tr * o.sp / .5)), clamp(o.rem / .4)); if (q <= 0) return; const hc = o.env.headCam || { x: W / 2, y: H * .33, w: Math.min(W, H) * .3 };
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const g = c.createRadialGradient(hc.x, hc.y + hc.w * .6, hc.w * .5, hc.x, hc.y + hc.w * .6, hc.w * 2.6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.55, hexA('#000000', .55 * q)); g.addColorStop(1, hexA('#000000', .9 * q)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'soft-light'; c.fillStyle = hexA(p.c2, .35 * q); c.beginPath(); c.arc(hc.x, hc.y + hc.w * .5, hc.w * 1.4, 0, 7); c.fill(); c.restore();
    const wv = toW(o.S ? o.S.word : p.word, .2), t = since(o, wv) + (o.S ? 0 : .2); if (t <= 0) return; c.save(); c.globalAlpha = q * clamp(t / .4); c.shadowColor = hexA(p.c2, .9); c.shadowBlur = 50 * SC(); whole(c, txtOf(wv), 0, o.F.y0 + 300, font(150, 'Instrument Serif', 400, 'italic'), p.c2, 'center', 0, 940); c.restore();
  },
}));

/* =========================== CAPTIONS =========================== */
cap('vx-cap-label', {
  name: 'Label Tape', thumb: { at: 1.3, y: .74, person: true, zoom: 1.35 }, desc: 'Every word punched out on black label tape; the word you are saying lights up.',
  params: Object.assign({ look: LOOK(['stamp', 'fade']), speed: SPEED() }, CAPS(3, .74), STYLE('#ffffff', '#FFD23F', {}, 'Now')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 3, 24); if (!n) return; const { g, t, vis } = n, p = o.p, f = font(54, 'Space Mono', 700), y = capY(o); c.font = f; const ws2 = g.words.map(w => c.measureText(w.w.toUpperCase()).width + 36), tot = ws2.reduce((a, b) => a + b, 0) + 12 * (g.words.length - 1), k = Math.min(1, o.F.w * .92 / tot); let x = -tot / 2;
    c.save(); c.translate(0, y); c.scale(k, k); c.globalAlpha = vis * o.out;
    g.words.forEach((w, i) => { const q = clamp((t - w.s) / .15), st = state(w, t); if (q > 0 || st === 'next') { const r = rng(i * 5 + Math.round(g.s * 10)); c.save(); c.translate(x + ws2[i] / 2, 0); c.rotate((r() - .5) * .06); if (st !== 'next' && p.look === 'stamp') { const sc = lerp(1.3, 1, E.out3(q)); c.scale(sc, sc); }
      c.globalAlpha *= st === 'next' ? .35 : 1; rr(c, -ws2[i] / 2, -38, ws2[i], 76, 6); c.fillStyle = '#111'; c.fill(); c.font = f; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = st === 'now' ? p.c2 : p.c1; c.fillText(w.w.toUpperCase(), 0, 3); c.restore(); } x += ws2[i] + 12; });
    c.restore();
  },
});

cap('vx-cap-one', {
  name: 'One Word Pop', thumb: { at: 1.3, y: .62, person: true, zoom: 1.35 }, desc: 'One word at a time, huge in the middle, bouncing in the moment you say it.',
  params: Object.assign({ look: LOOK(['pop', 'slap']), speed: SPEED() }, CAPS(1, .62), STYLE('#ffffff', '#FFD23F', {}, 'Strong words')),
  draw(c, o) {
    const n = capNow(o, 1, 18); if (!n) return; const { g, t, vis } = n, p = o.p, w = g.words[0], q = clamp((t - w.s) / .18), txt = strong(w.w).toUpperCase(), strongW = wscore({ w: w.w, raw: w.w }) >= 5;
    const f = font(strongW ? 190 : 150, 'Anton', 400), m = metrics(c, txt, f, 0), k = Math.min(1, o.F.w * .9 / m.w), sc = p.look === 'slap' ? lerp(1.5, 1, E.out3(q)) : Math.max(.01, E.outBack(q));
    c.save(); c.translate(0, capY(o)); c.scale(k * sc, k * sc); c.globalAlpha = vis * o.out * clamp(q * 3); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 24 * SC(); c.lineWidth = 10; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.font = f; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(txt, 0, 0); c.shadowColor = 'transparent'; c.fillStyle = strongW ? p.c2 : p.c1; c.fillText(txt, 0, 0); c.restore();
  },
});

cap('vx-cap-outline', {
  name: 'Outline Fill', thumb: { at: 1.4, y: .74, person: true, zoom: 1.35 }, desc: 'Heavy outlined words that fill in solid as you say them.',
  params: Object.assign({ look: LOOK(['fill', 'fade']), speed: SPEED() }, CAPS(3, .74), STYLE('#ffffff', '#ffffff', {}, 'Fill')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 3, 22); if (!n) return; const { g, t, vis } = n, p = o.p, f = font(96, 'Anton', 400), up = g.words.map(w => Object.assign({}, w, { w: w.w.toUpperCase() })), m = lineWidths(c, up, f, .9), k = Math.min(1, o.F.w * .92 / m.tot); let x = -m.tot / 2;
    c.save(); c.translate(0, capY(o)); c.scale(k, k); c.globalAlpha = vis * o.out; c.font = f; c.textBaseline = 'middle'; c.lineWidth = 4; c.lineJoin = 'round';
    up.forEach((w, i) => { const q = p.look === 'fill' ? clamp((t - w.s) / Math.max(.1, w.e - w.s)) : t >= w.s ? 1 : 0; c.strokeStyle = p.c1; c.strokeText(w.w, x, 0); if (q > 0) { c.save(); c.beginPath(); c.rect(x - 4, -70, (m.wd[i] + 8) * q, 140); c.clip(); c.fillStyle = p.c2; c.fillText(w.w, x, 0); c.restore(); } x += m.wd[i] + m.sp; });
    c.restore();
  },
});

cap('vx-cap-grad', {
  name: 'Gradient Sweep', thumb: { at: 1.3, y: .74, person: true, zoom: 1.35 }, desc: 'Bold captions with a warm gradient sweeping across each word as you say it.',
  params: Object.assign({ look: LOOK(['sweep', 'fade']), speed: SPEED() }, CAPS(4, .74), STYLE('#FF8A3D', '#FF3D7F', { c3: P('color', '#FFD23F', 'Gradient 3', { group: 'Style' }) }, 'Gradient 2')),
  draw(c, o) {
    const n = capNow(o, +o.p.words || 4, 26); if (!n) return; const { g, t, vis } = n, p = o.p, f = font(72, 'Inter', 900), m = lineWidths(c, g.words, f, 1), k = Math.min(1, o.F.w * .92 / m.tot); let x = -m.tot / 2;
    c.save(); c.translate(0, capY(o)); c.scale(k, k); c.globalAlpha = vis * o.out; c.font = f; c.textBaseline = 'middle'; c.letterSpacing = '-2px'; c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 14 * SC();
    g.words.forEach((w, i) => { const q = clamp((t - w.s) / .3); if (q <= 0) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillText(w.w, x, 0); } else { const gr = c.createLinearGradient(x - m.wd[i] * (1 - q) * 2, 0, x + m.wd[i], 0); gr.addColorStop(0, p.c3); gr.addColorStop(.5, p.c1); gr.addColorStop(1, p.c2); c.fillStyle = p.look === 'sweep' ? gr : p.c1; c.fillText(w.w, x, 0); } x += m.wd[i] + m.sp; });
    c.restore();
  },
});

})(typeof window !== 'undefined' ? window : globalThis);
