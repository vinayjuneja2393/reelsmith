/* Editroom engine for Reelsmith — a JavaScript port of the colour grade, looks, LUTs, speed ramps, fade curves,
   BS.1770 loudness meter and beat tracker from Editroom by Wonder Assembly LLC (MIT licence,
   https://github.com/robbietilton/Editroom — see vendor/editroom/LICENSE.txt). The maths follow the Swift
   originals (Model/ColorGrade.swift, Model/SpeedRamp.swift, Model/Project.swift, Engine/Loudness.swift,
   Magic/MediaAnalyzer.swift); the WebGL grading, the limiter and the glue are Reelsmith's own. */
(function (G) {
'use strict';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/* ---------------- colour grade (Model/ColorGrade.swift) ---------------- */
const NEUTRAL = { look: null, lookIntensity: 1, exposure: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0, shadows: { x: 0, y: 0 }, midtones: { x: 0, y: 0 }, highlights: { x: 0, y: 0 } };
const isNeutral = g => !g || (!g.look && !g.exposure && !g.contrast && !g.saturation && !g.temperature && !g.tint && !['shadows', 'midtones', 'highlights'].some(k => g[k] && (g[k].x || g[k].y)));
function wheelOffset(p) { if (!p) return [0, 0, 0]; const m = Math.min(1, Math.hypot(p.x, p.y)) * .22; if (!(m > 0)) return [0, 0, 0]; const a = Math.atan2(p.y, p.x), third = 2 * Math.PI / 3; return [Math.cos(a) * m, Math.cos(a - third) * m, Math.cos(a + third) * m]; }
function recipe(o = {}) { return Object.assign({ exposure: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0, shadows: [0, 0, 0], midtones: [0, 0, 0], highlights: [0, 0, 0], lift: [0, 0, 0], fade: 0, custom: null }, o); }
function applyRecipe(R, c) {
  if (R.custom) return R.custom(c); let [r, g, b] = c; const gain = Math.pow(2, R.exposure); r *= gain; g *= gain; b *= gain;
  const t = R.temperature / 50 * .12, ti = R.tint / 50 * .1; r += t; b -= t; g -= ti;
  const l = clamp(.2126 * r + .7152 * g + .0722 * b), sh = 1 - l, mid = 4 * l * (1 - l);
  r += R.shadows[0] * sh + R.midtones[0] * mid + R.highlights[0] * l + R.lift[0]; g += R.shadows[1] * sh + R.midtones[1] * mid + R.highlights[1] * l + R.lift[1]; b += R.shadows[2] * sh + R.midtones[2] * mid + R.highlights[2] * l + R.lift[2];
  const k = 1 + R.contrast / 50 * .6; r = (r - .5) * k + .5; g = (g - .5) * k + .5; b = (b - .5) * k + .5;
  if (R.fade) { r = r * (1 - R.fade) + R.fade; g = g * (1 - R.fade) + R.fade; b = b * (1 - R.fade) + R.fade; }
  const l2 = .2126 * r + .7152 * g + .0722 * b, s = 1 + R.saturation / 100; return [l2 + (r - l2) * s, l2 + (g - l2) * s, l2 + (b - l2) * s];
}
const LM = (() => { // LookMath
  const luma = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2], each = (c, f) => [f(c[0]), f(c[1]), f(c[2])];
  const contrast = (c, k) => each(c, x => { x = clamp(x); const s = x * x * (3 - 2 * x); return clamp(x + k * (s - x) * 2); });
  const fade = (c, f) => each(c, x => f + (1 - f) * x), saturate = (c, s) => { const l = luma(c); return each(c, x => clamp(l + s * (x - l))); };
  const add = (c, t, w = 1) => [clamp(c[0] + t[0] * w), clamp(c[1] + t[1] * w), clamp(c[2] + t[2] * w)];
  const split = (c, sh, hi) => { const l = clamp(luma(c)); return add(add(c, sh, (1 - l) * (1 - l)), hi, l * l); };
  const toHSV = c => { const mx = Math.max(...c), mn = Math.min(...c), d = mx - mn; let h = 0; if (d > 1e-6) { if (mx === c[0]) h = 60 * (((c[1] - c[2]) / d) % 6); else if (mx === c[1]) h = 60 * ((c[2] - c[0]) / d + 2); else h = 60 * ((c[0] - c[1]) / d + 4); } if (h < 0) h += 360; return [h, mx > 0 ? d / mx : 0, mx]; };
  const fromHSV = (h, s, v) => { const C = v * s, X = C * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - C; if (h < 60) return [C + m, X + m, m]; if (h < 120) return [X + m, C + m, m]; if (h < 180) return [m, C + m, X + m]; if (h < 240) return [m, X + m, C + m]; if (h < 300) return [X + m, m, C + m]; return [C + m, m, X + m]; };
  const hueBand = (c, center, width, shift, sat, value = 1) => { let [h, s, v] = toHSV(c); let d = Math.abs(h - center); if (d > 180) d = 360 - d; if (d >= width) return c; const w = (.5 + .5 * Math.cos(d / width * Math.PI)) * Math.min(1, s * 2.5); h = (h + shift * w + 360) % 360; s = clamp(s * (1 + (sat - 1) * w)); v = clamp(v * (1 + (value - 1) * w)); return fromHSV(h, s, v); };
  const P = [.1260, .0872, .1130, .9273, 4.3723, 1.1754, -6.7912, .8993, -3.0058, 1.0943, -.2338, -.1982, -.2908, -.1016, -.0275, -.0710, .1846, .8248, 1.0324, 1.0304];
  return {
    filmPrint(c0) { let c = add(each(c0, x => clamp(x)), [P[0], P[1], P[2]]); c = each(c, x => Math.pow(clamp(x), P[3])); c = hueBand(c, 28, 22, P[4], P[5]); c = hueBand(c, 110, 60, P[6], P[7]); c = hueBand(c, 210, 45, P[8], P[9]); c = split(c, [P[10], P[11], P[12]], [P[13], P[14], P[15]]); c = contrast(c, P[16]); c = saturate(c, P[17]); c = hueBand(c, 356, 20, 0, P[18], P[19]); return fade(c, .035); },
    goldenHour(c) { c = split(c, [-.012, 0, .03], [.085, .04, -.06]); c = contrast(c, .08); return saturate(c, 1.08); },
    bleachBypass(c) { c = saturate(each(c, x => clamp(x)), .42); c = contrast(c, .42); return add(c, [-.01, 0, .008]); },
    pastel(c) { c = each(c, x => Math.pow(clamp(x), .8)); c = contrast(c, -.36); c = fade(c, .14); c = split(c, [.03, 0, .05], [.01, 0, .012]); return saturate(c, .8); },
  };
})();
const LOOKS = [
  ['Warm film', recipe({ contrast: 8, saturation: -8, temperature: 18, lift: [.02, 0, -.02], fade: .03 })],
  ['Golden hour', recipe({ custom: LM.goldenHour })], ['Film print', recipe({ custom: LM.filmPrint })],
  ['Teal and orange', recipe({ contrast: 12, saturation: 10, shadows: [-.05, .01, .05], highlights: [.06, .01, -.05] })],
  ['Pastel', recipe({ custom: LM.pastel })], ['Bleach bypass', recipe({ custom: LM.bleachBypass })],
  ['Mono', recipe({ contrast: 14, saturation: -100 })], ['Cool night', recipe({ exposure: -.25, contrast: 6, saturation: -15, temperature: -22 })],
];
const lookNamed = n => (LOOKS.find(l => l[0] === n) || [])[1] || null;

/* .cube LUT (CubeLUT) */
function parseCube(text) {
  let size = 0; const vals = [];
  for (const raw of String(text).split(/\r?\n/)) { const line = raw.trim(); if (!line || line[0] === '#') continue; const p = line.split(/\s+/); if (p[0] === 'LUT_3D_SIZE' && p[1]) size = parseInt(p[1], 10) || 0; else if (p.length === 3) { const r = +p[0], g = +p[1], b = +p[2]; if (isFinite(r) && isFinite(g) && isFinite(b)) vals.push(r, g, b); } }
  if (size < 2 || size > 256 || vals.length !== size * size * size * 3) return null; return { size, data: new Float32Array(vals) };
}
function sampleCube(L, c) {
  const n = L.size - 1, sp = v => { const p = clamp(v) * n, i = Math.min(L.size - 2, Math.floor(p)); return [i, i + 1, p - i]; };
  const [r0, r1, fr] = sp(c[0]), [g0, g1, fg] = sp(c[1]), [b0, b1, fb] = sp(c[2]), at = (r, g, b, k) => L.data[((b * L.size + g) * L.size + r) * 3 + k], out = [0, 0, 0];
  for (let k = 0; k < 3; k++) { const c00 = at(r0, g0, b0, k) * (1 - fr) + at(r1, g0, b0, k) * fr, c10 = at(r0, g1, b0, k) * (1 - fr) + at(r1, g1, b0, k) * fr, c01 = at(r0, g0, b1, k) * (1 - fr) + at(r1, g0, b1, k) * fr, c11 = at(r0, g1, b1, k) * (1 - fr) + at(r1, g1, b1, k) * fr; out[k] = (c00 * (1 - fg) + c10 * fg) * (1 - fb) + (c01 * (1 - fg) + c11 * fg) * fb; }
  return out;
}
/* GradeBaker: whole grade → one 32³ cube */
const DIM = 32, bakeCache = new Map();
function bake(grade, luts = {}) {
  if (isNeutral(grade)) return null; const key = JSON.stringify(grade); if (bakeCache.has(key)) return bakeCache.get(key);
  let lookR = null, lookL = null; if (grade.look) { lookR = lookNamed(grade.look); if (!lookR && luts[grade.look]) lookL = luts[grade.look]; }
  const user = recipe({ exposure: grade.exposure || 0, contrast: grade.contrast || 0, saturation: grade.saturation || 0, temperature: grade.temperature || 0, tint: grade.tint || 0, shadows: wheelOffset(grade.shadows), midtones: wheelOffset(grade.midtones), highlights: wheelOffset(grade.highlights) });
  const mix = clamp(grade.lookIntensity ?? 1), out = new Uint8Array(DIM * DIM * DIM * 4); let i = 0;
  for (let b = 0; b < DIM; b++) for (let g = 0; g < DIM; g++) for (let r = 0; r < DIM; r++) {
    let c = [r / (DIM - 1), g / (DIM - 1), b / (DIM - 1)];
    if (mix > 0 && (lookR || lookL)) { const lk = lookR ? applyRecipe(lookR, c) : sampleCube(lookL, c); c = [c[0] + (lk[0] - c[0]) * mix, c[1] + (lk[1] - c[1]) * mix, c[2] + (lk[2] - c[2]) * mix]; }
    c = applyRecipe(user, c); out[i++] = Math.round(clamp(c[0]) * 255); out[i++] = Math.round(clamp(c[1]) * 255); out[i++] = Math.round(clamp(c[2]) * 255); out[i++] = 255;
  }
  if (bakeCache.size > 120) bakeCache.clear(); bakeCache.set(key, out); return out;
}
/* WebGL2 grader (Reelsmith): source frame + baked cube → graded canvas, one lookup per pixel */
let gl = null, glCv = null, prog = null, texSrc = null, tex3 = null, lastCubeKey = '', glFail = false;
function initGL() {
  if (gl || glFail) return !!gl; try { glCv = document.createElement('canvas'); gl = glCv.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true }); } catch (e) { gl = null; } if (!gl) { glFail = true; return false; }
  const vs = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
  const fs = `#version 300 es
precision highp float; precision highp sampler3D; in vec2 uv; out vec4 o; uniform sampler2D src; uniform sampler3D lut;
void main(){ vec4 c = texture(src, uv); float n = ${DIM}.; vec3 q = clamp(c.rgb,0.,1.) * ((n-1.)/n) + .5/n; o = vec4(texture(lut, q).rgb, c.a); }`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  try { prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link'); }
  catch (e) { console.warn('grade gl', e); gl = null; glFail = true; return false; }
  gl.useProgram(prog); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  texSrc = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texSrc); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  tex3 = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, tex3); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  gl.uniform1i(gl.getUniformLocation(prog, 'src'), 0); gl.uniform1i(gl.getUniformLocation(prog, 'lut'), 1); return true;
}
let cpuCv = null;
function gradeFrame(src, grade, luts, maxSide = 1920) {
  const cube = bake(grade, luts); if (!cube) return src; const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height; if (!sw || !sh) return src;
  const sc = Math.min(1, maxSide / Math.max(sw, sh)), w = Math.max(2, Math.round(sw * sc)), h = Math.max(2, Math.round(sh * sc));
  if (initGL()) {
    if (glCv.width !== w || glCv.height !== h) { glCv.width = w; glCv.height = h; } gl.viewport(0, 0, w, h);
    const key = JSON.stringify(grade); if (key !== lastCubeKey) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, tex3); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, DIM, DIM, DIM, 0, gl.RGBA, gl.UNSIGNED_BYTE, cube); lastCubeKey = key; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texSrc); try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) { return src; }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return glCv;
  }
  // CPU fallback (slow, small frames only)
  cpuCv = cpuCv || document.createElement('canvas'); const s2 = Math.min(1, 640 / Math.max(sw, sh)); cpuCv.width = Math.round(sw * s2); cpuCv.height = Math.round(sh * s2); const x = cpuCv.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, cpuCv.width, cpuCv.height);
  const im = x.getImageData(0, 0, cpuCv.width, cpuCv.height), d = im.data, n = DIM - 1;
  for (let i = 0; i < d.length; i += 4) { const r = Math.round(d[i] / 255 * n), g = Math.round(d[i + 1] / 255 * n), b = Math.round(d[i + 2] / 255 * n), j = ((b * DIM + g) * DIM + r) * 4; d[i] = cube[j]; d[i + 1] = cube[j + 1]; d[i + 2] = cube[j + 2]; }
  x.putImageData(im, 0, 0); return cpuCv;
}

/* ---------------- speed ramp (Model/SpeedRamp.swift) ---------------- */
const Ramp = {
  blend(a, b, u) { const e = u * u * (3 - 2 * u); return Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * e); },
  speed(R, s, mid) { if (s < R.inTo) { if (s <= R.inFrom) return R.startSpeed; return Ramp.blend(R.startSpeed, mid, (s - R.inFrom) / (R.inTo - R.inFrom)); } if (s > R.outFrom) { if (s >= R.outTo) return R.endSpeed; return Ramp.blend(mid, R.endSpeed, (s - R.outFrom) / (R.outTo - R.outFrom)); } return mid; },
  piece(R, a, b, mid) { if (b <= a) return 0; const va = Ramp.speed(R, a, mid), vb = Ramp.speed(R, b, mid), vm = Ramp.speed(R, (a + b) / 2, mid); if (Math.abs(va - vb) < 1e-12 && Math.abs(va - vm) < 1e-12) return (b - a) / va; const n = 24, h = (b - a) / n; let sum = 1 / va + 1 / vb; for (let i = 1; i < n; i++) sum += (i % 2 === 0 ? 2 : 4) / Ramp.speed(R, a + i * h, mid); return sum * h / 3; },
  span(R, s0, s1, mid) { if (s1 < s0) return -Ramp.span(R, s1, s0, mid); let total = 0, a = s0; for (const m of [R.inFrom, R.inTo, R.outFrom, R.outTo, s1]) { if (m <= a) continue; const b = Math.min(m, s1); total += Ramp.piece(R, a, b, mid); a = b; if (a >= s1) break; } return total; },
  solve(R, a, b, time, mid) { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (Math.abs(Ramp.span(R, a, a + (b - a) * m, mid)) < time) lo = m; else hi = m; } return a + (b - a) * (lo + hi) / 2; },
  source(R, s0, dt, mid) {
    if (Math.abs(dt) < 1e-12) return s0; const fwd = dt > 0, marks = [R.inFrom, R.inTo, R.outFrom, R.outTo]; let left = Math.abs(dt), a = s0;
    const stops = fwd ? marks.filter(m => m > s0).sort((x, y) => x - y) : marks.filter(m => m < s0).sort((x, y) => y - x);
    for (const m of stops) { const t = Math.abs(Ramp.span(R, a, m, mid)); if (t >= left) return Ramp.solve(R, a, m, left, mid); left -= t; a = m; }
    const v = Ramp.speed(R, fwd ? a + 1e-9 : a - 1e-9, mid); return a + (fwd ? 1 : -1) * left * v;
  },
  drawn(s0, s1, pts, start, end, mid) {
    const L = s1 - s0, [p1, p2, p3, p4] = pts, hasIn = p2 - p1 > .001, hasOut = p4 - p3 > .001; if (!(hasIn || hasOut) || L <= 0) return null; const at = f => s0 + L * clamp(f);
    const inFrom = hasIn ? at(p1) : s0, inTo = hasIn ? at(p2) : s0, outFrom = hasOut ? Math.max(inTo, at(p3)) : s1, outTo = hasOut ? Math.max(inTo, at(p4)) : s1;
    return { inFrom, inTo, outFrom, outTo, startSpeed: hasIn ? start : mid, endSpeed: hasOut ? end : mid, pts: [p1, p2, p3, p4] };
  },
};

/* ---------------- fades (Model/Project.swift FadeCurve) ---------------- */
const CURVES = [['linear', 'Linear'], ['easeIn', 'Exponential'], ['easeOut', 'Logarithmic'], ['smooth', 'S-Curve']];
function curve(kind, x) { x = clamp(x); switch (kind) { case 'easeIn': return x * x * x; case 'easeOut': return 1 - Math.pow(1 - x, 3); case 'smooth': return x * x * (3 - 2 * x); default: return x; } }
function fadeGain(c, t, len) { let g = 1; if (c.fadeIn > 0 && t < c.fadeIn) g *= curve(c.fadeInCurve, t / c.fadeIn); if (c.fadeOut > 0 && t > len - c.fadeOut) g *= curve(c.fadeOutCurve, (len - t) / c.fadeOut); return clamp(g); }

/* ---------------- loudness (Engine/Loudness.swift, ITU-R BS.1770) ---------------- */
function biquad(b0, b1, b2, a1, a2) { let z1 = 0, z2 = 0; return x => { const y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; }; }
function measure(buf) {
  if (!buf || buf.sampleRate !== 48000) return null; const L = buf.getChannelData(0), Rr = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  const f = () => [biquad(1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, .73248077421585), biquad(1, -2, 1, -1.99004745483398, .99007225036621)];
  const [l0, l1] = f(), [r0, r1] = f(), step = 4800, steps = []; let acc = 0, cnt = 0, peak = 0;
  for (let i = 0; i < L.length; i++) { const a = L[i], b = Rr[i]; peak = Math.max(peak, Math.abs(a), Math.abs(b)); const x = l1(l0(a)), y = r1(r0(b)); acc += x * x + y * y; if (++cnt === step) { steps.push(acc / step); acc = 0; cnt = 0; } }
  if (steps.length < 4) return null; const blocks = []; for (let k = 0; k <= steps.length - 4; k++) blocks.push((steps[k] + steps[k + 1] + steps[k + 2] + steps[k + 3]) / 4);
  const lufs = p => -.691 + 10 * Math.log10(Math.max(p, 1e-12)), abs = blocks.filter(b => lufs(b) > -70); if (!abs.length) return null;
  const rel = lufs(abs.reduce((a, b) => a + b, 0) / abs.length) - 10, gated = abs.filter(b => lufs(b) > rel); if (!gated.length) return null;
  return { lufs: lufs(gated.reduce((a, b) => a + b, 0) / gated.length), peakDB: peak > 0 ? 20 * Math.log10(peak) : -120 };
}
/* Reelsmith: gain to a target, then a soft limiter so peaks stay under the ceiling (dBFS). */
function toTarget(buf, target, ceilingDB = -1) {
  const m = measure(buf); if (!m || target == null) return { buf, before: m, after: m }; const g = Math.pow(10, (target - m.lufs) / 20), ceil = Math.pow(10, ceilingDB / 20), knee = ceil * .8;
  const out = new AudioBuffer({ length: buf.length, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate });
  for (let ch = 0; ch < buf.numberOfChannels; ch++) { const s = buf.getChannelData(ch), d = out.getChannelData(ch); for (let i = 0; i < s.length; i++) { let v = s[i] * g; const a = Math.abs(v); if (a > knee) { const over = (a - knee) / (ceil - knee); v = Math.sign(v) * (knee + (ceil - knee) * Math.tanh(over)); } d[i] = v; } }
  return { buf: out, before: m, after: measure(out) };
}

/* ---------------- beats (Magic/MediaAnalyzer.swift) ---------------- */
function fftMag(re, im) { // in-place radix-2, returns magnitudes of first half
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ar = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, ai = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k + len / 2] = re[i + k] - ar; im[i + k + len / 2] = im[i + k] - ai; re[i + k] += ar; im[i + k] += ai; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  const m = new Float32Array(n / 2); for (let k = 0; k < n / 2; k++) m[k] = Math.hypot(re[k], im[k]); return m;
}
function beats(x, rate) {
  const n = 1024, hop = 512; if (x.length <= n * 8 || x.length < rate * 6) return null;
  const win = new Float32Array(n); for (let i = 0; i < n; i++) win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / n);
  const frames = Math.floor((x.length - n) / hop), half = n / 2, lowBins = Math.max(2, Math.floor(150 / (rate / n)));
  let prev = new Float32Array(half); const flux = new Float32Array(frames), low = new Float32Array(frames), rms = new Float32Array(frames), re = new Float64Array(n), im = new Float64Array(n);
  for (let f = 0; f < frames; f++) { let lv = 0; for (let i = 0; i < n; i++) { const v = x[f * hop + i] * win[i]; re[i] = v; im[i] = 0; lv += v * v; } rms[f] = Math.sqrt(lv / n); const mag = fftMag(re, im); let total = 0, bass = 0; for (let k = 1; k < half; k++) { const v = Math.log1p(100 * mag[k]), d = v - prev[k]; if (d > 0) { total += d; if (k < lowBins) bass += d; } prev[k] = v; } flux[f] = total; low[f] = bass; }
  const fps = rate / hop, detrend = a => { const r = Math.max(1, Math.floor(fps * .25)), out = new Float32Array(a.length), pre = new Float64Array(a.length + 1); for (let i = 0; i < a.length; i++) pre[i + 1] = pre[i] + a[i]; for (let i = 0; i < a.length; i++) { const lo = Math.max(0, i - r), hi = Math.min(a.length, i + r + 1); out[i] = Math.max(0, a[i] - (pre[hi] - pre[lo]) / (hi - lo)); } return out; };
  const env = detrend(flux), bassEnv = detrend(low); let best = { bpm: 120, score: -Infinity };
  for (let b10 = 700; b10 <= 1800; b10 += 2) { const bpm = b10 / 10, lag = 60 / bpm * fps, l0 = Math.floor(lag), fr = lag - l0; let s = 0, c = 0; for (let i = 0; i < env.length - l0 - 1; i++) { s += env[i] * (env[i + l0] * (1 - fr) + env[i + l0 + 1] * fr); c++; } const oct = Math.log2(bpm / 120), w = s / Math.max(1, c) * Math.exp(-.5 * oct * oct / (.81)); if (w > best.score) best = { bpm, score: w }; }
  const period = 60 / best.bpm * fps; let envTop = 1e-6, bassTop = 1e-6; for (let i = 0; i < env.length; i++) { envTop = Math.max(envTop, env[i]); bassTop = Math.max(bassTop, bassEnv[i]); } const pulse = Array.from(env, (v, i) => v / envTop + bassEnv[i] / bassTop);
  let phase = 0, ps = -1; for (let p = 0; p < period; p += .5) { let s = 0; for (let t = p; Math.floor(t) < pulse.length; t += period) s += pulse[Math.floor(t)]; if (s > ps) { ps = s; phase = p; } }
  let bf = [phase], t = phase; while (true) { const pr = t + period; if (Math.floor(pr) >= pulse.length - 1) break; const lo = Math.max(0, Math.floor(pr - period * .08)), hi = Math.min(pulse.length - 1, Math.floor(pr + period * .08)); let at = pr, top = 0; for (let i = lo; i <= hi; i++) if (pulse[i] > top) { top = pulse[i]; at = i; } t = top > 0 ? pr + (at - pr) * .5 : pr; bf.push(t); }
  if (bf.length > 8) { const k = bf.length, mi = (k - 1) / 2, mt = bf.reduce((a, b) => a + b, 0) / k; let num = 0, den = 0; bf.forEach((b, i) => { num += (i - mi) * (b - mt); den += (i - mi) * (i - mi); }); const slope = num / den, ic = mt - slope * mi, fit = bf.map((_, i) => ic + slope * i), res = Math.sqrt(bf.reduce((a, b, i) => a + (b - fit[i]) ** 2, 0) / k) / fps; bf = res < .03 ? fit.filter(v => v >= 0) : bf.map((_, i) => { const lo = Math.max(0, i - 1), hi = Math.min(bf.length - 1, i + 1); let s = 0; for (let j = lo; j <= hi; j++) s += bf[j]; return s / (hi - lo + 1); }); }
  const bpm = 60 / (bf.length > 1 ? (bf[bf.length - 1] - bf[0]) / (bf.length - 1) / fps : 60 / best.bpm);
  let barPhase = 0, bs = -1; for (let m = 0; m < 4; m++) { let s = 0; bf.forEach((b, i) => { if (i % 4 !== m) return; const k = clamp(Math.round(b), 0, bassEnv.length - 1); s += bassEnv[k] + .25 * env[k]; }); if (s > bs) { bs = s; barPhase = m; } }
  const off = (n / 2) / rate; return { duration: x.length / rate, bpm, beats: bf.map(b => b / fps + off), barPhase };
}

G.Editroom = { NEUTRAL, isNeutral, LOOKS: LOOKS.map(l => l[0]), lookNamed, parseCube, bake, gradeFrame, Ramp, CURVES, curve, fadeGain, measure, toTarget, beats, TRANSITIONS: [['dissolve', 'Dissolve'], ['dip', 'Dip to black'], ['wipe', 'Wipe']], LOUDNESS: [[null, 'As mixed'], [-14, '−14 LUFS · web, YouTube'], [-16, '−16 LUFS · podcasts'], [-23, '−23 LUFS · broadcast']] };
})(typeof window !== 'undefined' ? window : self);
