/* Script text ↔ timed words. Correcting text never moves the video: words that stay keep their exact timing,
   changed words share the time of the words they replace, and words you leave out are hidden, not cut. */
(() => {
const R = window.Reelsmith = window.Reelsmith || {};
const norm = s => { const t = String(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ''); return t || String(s).trim().toLowerCase(); };
const toks = s => String(s || '').split(/\s+/).filter(Boolean);
const r3 = v => +v.toFixed(3);

/* the words the captions may show (hidden ones left out), one stable array per word list */
const shownC = new WeakMap();
R.shownWords = ws => { if (!ws || !ws.length) return ws || []; let o = shownC.get(ws); if (!o || o.n !== ws.length) { o = { n: ws.length, v: ws.some(w => w.hide) ? ws.filter(w => !w.hide) : ws }; shownC.set(ws, o); } return o.v; };
/* a key that changes when any word's text or time changes, so nothing drawn from old text is reused */
const keyC = new WeakMap(); let keyN = 0; const keyS = new Map();
R.wordsKey = ws => { if (!ws || !ws.length) return '0'; let k = keyC.get(ws); if (k) return k; const s = ws.map(w => w.w + '|' + w.s + '|' + w.e).join('~'); k = keyS.get(s); if (!k) { k = 'k' + (++keyN); if (keyS.size > 400) keyS.clear(); keyS.set(s, k); } keyC.set(ws, k); return k; };

function lev(a, b) { if (a === b) return 0; const n = a.length, m = b.length; if (!n || !m) return n || m; let p = Array.from({ length: m + 1 }, (_, j) => j); for (let i = 1; i <= n; i++) { const c = [i]; for (let j = 1; j <= m; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[m]; }
const unlike = (a, b) => lev(a, b) / Math.max(a.length, b.length, 1);
/* share [s,e] between texts, longer words get more time */
function share(list, s, e) { const tot = list.reduce((a, w) => a + w.length + 2, 0), span = Math.max(.002 * list.length, e - s); let t = s; return list.map(w => { const d = span * (w.length + 2) / tot, o = { w, s: r3(t), e: r3(t + d) }; t += d; return o; }); }

/* replaced words: "in Spark" → "Inspark", "studio" → "design studio" … pair them up by likeness */
function pair(old, nw) {
  const n = old.length, m = nw.length; if (n === m) return nw.map((w, i) => ({ w, s: old[i].s, e: old[i].e }));
  if (n <= 60 && m <= 60) {
    const O = old.map(w => norm(w.w)), N = nw.map(norm), INF = 1e9, C = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(INF)), P = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null)); C[0][0] = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if (C[i][j] >= INF) continue; const go = (a, b) => { if (i + a > n || j + b > m) return; const c = C[i][j] + unlike(O.slice(i, i + a).join(''), N.slice(j, j + b).join('')) * Math.max(a, b) + .12 * (a + b - 2); if (c < C[i + a][j + b]) { C[i + a][j + b] = c; P[i + a][j + b] = [a, b]; } }; go(1, 1); for (let k = 2; k <= 4; k++) { go(k, 1); go(1, k); } }
    if (C[n][m] < INF) { const out = []; let i = n, j = m; while (i > 0) { const [a, b] = P[i][j]; out.unshift(...share(nw.slice(j - b, j), old[i - a].s, old[i - 1].e)); i -= a; j -= b; } return out; }
  }
  return share(nw, old[0].s, old[n - 1].e);
}

/* old: shown words in order · text: what they should say · lo/hi: free time around them. Returns shown + newly hidden words in time order */
R.alignWords = (old, text, lo = 0, hi = null) => {
  const N = toks(text), n = old.length, m = N.length;
  if (!n) return m ? share(N, lo, hi != null && hi > lo ? hi : lo + .35 * m) : [];
  if (hi == null || hi < old[n - 1].e) hi = old[n - 1].e; if (lo > old[0].s) lo = old[0].s;
  const O = old.map(w => norm(w.w)), K = N.map(norm); let a = 0, z = 0;
  while (a < n && a < m && O[a] === K[a]) a++; while (z < n - a && z < m - a && O[n - 1 - z] === K[m - 1 - z]) z++;
  const hits = []; for (let i = 0; i < a; i++) hits.push([i, i]);
  const p = n - a - z, q = m - a - z;
  if (p && q && p * q < 6e6) {
    const L = Array.from({ length: p + 1 }, () => new Uint16Array(q + 1)); for (let i = p - 1; i >= 0; i--) for (let j = q - 1; j >= 0; j--) L[i][j] = O[a + i] === K[a + j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    for (let i = 0, j = 0; i < p && j < q;) { if (O[a + i] === K[a + j]) { hits.push([a + i, a + j]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  }
  for (let i = z; i > 0; i--) hits.push([n - i, m - i]); hits.push([n, m]);
  const out = []; let pi = 0, pj = 0, late = null;
  for (const [i, j] of hits) {
    const ob = old.slice(pi, i), nb = N.slice(pj, j);
    if (ob.length && nb.length) out.push(...pair(ob, nb));
    else if (ob.length) ob.forEach(w => out.push(Object.assign({}, w, { hide: 1 })));
    else if (nb.length) { /* words the transcript missed */
      let k = out.length - 1; while (k >= 0 && out[k].hide) k--; const pv = out[k] || null, s0 = pv ? pv.e : lo, s1 = i < n ? old[i].s : hi, room = s1 - s0;
      if (room >= .16 * nb.length) { const use = Math.min(room, .5 * nb.length), st = pv ? s0 + (i < n ? (room - use) / 2 : 0) : s1 - use; out.push(...share(nb, st, st + use)); }
      else if (pv) { /* no gap: borrow time from the words before, enough for each to be read */
        const grp = [pv], end = Math.max(pv.e, s1); for (k--; k >= 0 && (end - grp[0].s) < .11 * (grp.length + nb.length) && grp.length < 12; k--) if (!out[k].hide) { if (grp[0].s - out[k].e > .3) break; grp.unshift(out[k]); }
        const g = share([...grp.map(w => w.w), ...nb], grp[0].s, end); grp.forEach((w, i) => Object.assign(w, { s: g[i].s, e: g[i].e })); out.push(...g.slice(grp.length)); }
      else late = nb;
    }
    if (i < n) { const w = Object.assign({}, old[i], { w: N[j] }); delete w.hide; if (late) { const g = share([...late, w.w], lo, w.e); out.push(...g.slice(0, -1)); w.s = g[g.length - 1].s; late = null; } out.push(w); }
    pi = i + 1; pj = j + 1;
  }
  return out.map((w, i) => [w, i]).sort((x, y) => x[0].s - y[0].s || x[1] - y[1]).map(x => x[0]);
};
/* change words a…b of the full list (hidden ones included) */
R.rewriteWords = (ws, a, b, text, end) => {
  const cut = ws.slice(a, b + 1), vis = cut.filter(w => !w.hide), hid = vis.length ? cut.filter(w => w.hide) : [], pv = ws[a - 1], nx = ws[b + 1];
  const got = R.alignWords(vis.length ? vis : cut, text, pv ? pv.e : Math.max(0, cut[0].s - .5), nx ? nx.s : Math.min(end ?? Infinity, cut[cut.length - 1].e + .5));
  const mid = hid.length ? got.concat(hid).sort((x, y) => x.s - y.s) : got; return { words: ws.slice(0, a).concat(mid, ws.slice(b + 1)), a, b: a + mid.length - 1 };
};
/* the whole script typed as text: hidden words stay hidden */
R.retypeWords = (ws, text, end) => { const vis = ws.filter(w => !w.hide), hid = ws.filter(w => w.hide), got = R.alignWords(vis, text, 0, end ?? null); return hid.length ? got.concat(hid).map((w, i) => [w, i]).sort((x, y) => x[0].s - y[0].s || x[1] - y[1]).map(x => x[0]) : got; };
R.scriptText = ws => { let t = '', n = 0; R.shownWords(ws).forEach((w, i, l) => { t += w.w; n++; if (i === l.length - 1) return; if (/[.!?…]["'”’)]*$/.test(w.w) && n >= 4) { t += '\n'; n = 0; } else t += ' '; }); return t; };

/* find a word or phrase, whatever its capitals and punctuation → [[first,last],…] in the full list */
R.findWords = (ws, phrase) => { const q = toks(phrase).map(norm).filter(Boolean), out = []; if (!q.length) return out; const idx = [], W = []; ws.forEach((w, i) => { if (!w.hide) { idx.push(i); W.push(norm(w.w)); } }); for (let i = 0; i + q.length <= W.length; i++) { let k = 0; while (k < q.length && W[i + k] === q[k]) k++; if (k === q.length) { out.push([idx[i], idx[i + k - 1]]); i += k - 1; } } return out; };
const tail = s => (String(s).match(/[.,!?;:…]+["'”’)]*$/) || [''])[0], sentEnd = s => /[.!?…]["'”’)]*$/.test(s);
/* put `text` in place of every range; each place keeps its own full stop or comma, and its capital at the start of a sentence */
R.fitText = (ws, r, text) => { let t = text.trim(); if (!t) return t; let p = r[0] - 1; while (p >= 0 && ws[p].hide) p--; const my = tail(t); t = t.slice(0, t.length - my.length) + tail(ws[r[1]].w); if ((p < 0 || sentEnd(ws[p].w)) && /^\p{Lu}/u.test(ws[r[0]].w)) t = t.charAt(0).toUpperCase() + t.slice(1); return t; };
R.replaceRanges = (ws, ranges, text, exact, end) => {
  const keep = exact ? exact.join() : null; let n = 0;
  for (const r of ranges.slice().sort((x, y) => y[0] - x[0])) { ws = R.rewriteWords(ws, r[0], r[1], r.join() === keep ? text.trim() : R.fitText(ws, r, text), end).words; n++; }
  return { words: ws, n };
};
/* capitals after a full stop, and "i" → "I" */
R.fixCaps = ws => { let st = true, n = 0; const words = ws.map(w => { if (w.hide) return w; let t = w.w; if (/^i(['’](m|ll|ve|d|re|s))?[.,!?…]*$/.test(t)) t = 'I' + t.slice(1); if (st && !/\p{Lu}/u.test(t)) t = t.replace(/^(["'“‘(]*)(\p{Ll})/u, (m, a, b) => a + b.toUpperCase()); st = sentEnd(w.w); if (t === w.w) return w; n++; return Object.assign({}, w, { w: t }); }); return { words, n }; };
R.cycleCaps = t => { const l = t.search(/\p{L}/u); if (l < 0) return t; const up = t.toUpperCase(), lo = t.toLowerCase(), cap = lo.slice(0, l) + lo.charAt(l).toUpperCase() + lo.slice(l + 1); return t === lo ? cap : t === up && up !== cap ? lo : t === cap ? (up === cap ? lo : up) : lo; };
R.cyclePunct = t => { const o = ['', '.', '?', '!', ','], m = t.match(/[.,!?]+$/), c = m ? m[0].slice(-1) : '', b = m ? t.slice(0, -m[0].length) : t; return b + o[(o.indexOf(c) + 1) % o.length]; };
})();
