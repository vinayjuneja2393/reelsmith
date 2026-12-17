/* Reelsmith audio: Studio Sound (RNNoise + gate), voice enhance, music ducking, fades, loudness. */
const SR = 48000;
let rnPromise = null;
function rn() { return rnPromise || (rnPromise = import('./vendor/rnnoise.js').then(m => m.Rnnoise.load())); }
const yieldUI = () => new Promise(r => setTimeout(r, 0));

/* resample any AudioBuffer to mono 48 kHz Float32Array */
export async function toMono48(buf) {
  const len = Math.ceil(buf.duration * SR), ctx = new OfflineAudioContext(1, Math.max(1, len), SR);
  const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.start(); return (await ctx.startRendering()).getChannelData(0);
}
/* RNNoise denoise + soft noise gate. strength 0..1 */
export async function denoise(buf, strength = 1, onProgress) {
  const R = await rn(), st = R.createDenoiseState(), N = R.frameSize; // 480
  const dry = await toMono48(buf), out = new Float32Array(dry.length), frame = new Float32Array(N);
  let gate = 1;
  for (let i = 0, f = 0; i + N <= dry.length; i += N, f++) {
    for (let j = 0; j < N; j++) frame[j] = dry[i + j] * 32768;
    const vad = st.processFrame(frame);
    const target = vad > .5 ? 1 : vad > .2 ? .45 : .06; gate += (target - gate) * (target > gate ? .6 : .06);
    const g = 1 - strength * (1 - gate), dryMix = Math.pow(1 - strength, 2) * .6;
    for (let j = 0; j < N; j++) out[i + j] = ((frame[j] / 32768) * (1 - dryMix) + dry[i + j] * dryMix) * g;
    if (f % 400 === 0) { onProgress && onProgress(i / dry.length); await yieldUI(); }
  }
  st.destroy();
  const ab = new AudioBuffer({ length: out.length, numberOfChannels: 1, sampleRate: SR }); ab.copyToChannel(out, 0); return ab;
}
function enhanceChain(ctx, on) {
  const input = ctx.createGain(); if (!on) { input.connect(ctx.destination); return input; }
  const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 85, Q: .7 });
  const mud = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 260, Q: 1, gain: -2.5 });
  const pres = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 3200, Q: .9, gain: 3.5 });
  const air = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 9000, gain: 2.5 });
  const comp = new DynamicsCompressorNode(ctx, { threshold: -24, knee: 8, ratio: 3.5, attack: .004, release: .16 });
  const make = ctx.createGain(); make.gain.value = 1.6;
  input.connect(hp).connect(mud).connect(pres).connect(air).connect(comp).connect(make).connect(ctx.destination); return input;
}
/* Build the full timeline mix.
   clips: [{start, in, out, speed, volume, muted, track, buf}] (buf = AudioBuffer to use, already cleaned if wanted)
   opts: {enhance, duck, duckAmt, fadeIn, fadeOut, normalize, voiceOnly} */
/* per-clip gain curve (fades, cut-transition crossfades) — Editroom fade curves, applied over the clip's timeline span */
function shape(ctx, c) { const n = ctx.createGain(); if (c.curve && c.curve.length > 1) { try { n.gain.setValueCurveAtTime(c.curve, Math.max(0, c.start), Math.max(.005, (c.out - c.in) / (c.speed || 1))); } catch (e) {} } return n; }
export async function renderMix(D, clips, opts = {}) {
  const len = Math.max(1, Math.ceil(D * SR));
  const voices = clips.filter(c => c.track === 'video' && c.buf && !c.muted), music = clips.filter(c => c.track === 'audio' && c.buf && !c.muted);
  let voice = null;
  if (voices.length) {
    const vctx = new OfflineAudioContext(2, len, SR), inp = enhanceChain(vctx, opts.enhance);
    for (const c of voices) { const s = vctx.createBufferSource(); s.buffer = c.buf; s.playbackRate.value = c.speed || 1; const g = vctx.createGain(); g.gain.value = c.volume ?? 1; s.connect(g).connect(shape(vctx, c)).connect(inp); s.start(Math.max(0, c.start), c.in, (c.out - c.in)); }
    voice = await vctx.startRendering();
  }
  if (opts.voiceOnly) return voice;
  // voice envelope for ducking (20 ms hops)
  let env = null; const hop = SR / 50;
  if (voice && opts.duck && music.length) {
    const d = voice.getChannelData(0), n = Math.ceil(d.length / hop); env = new Float32Array(n); let peak = 1e-6;
    for (let i = 0; i < n; i++) { let a = 0; for (let j = i * hop, e = Math.min(d.length, j + hop); j < e; j += 2) a += d[j] * d[j]; env[i] = Math.sqrt(a / (hop / 2)); peak = Math.max(peak, env[i]); }
    let hold = 0; for (let i = 0; i < n; i++) { const on = env[i] > peak * .12; hold = on ? 15 : Math.max(0, hold - 1); env[i] = on || hold > 0 ? 1 : 0; }
  }
  const ctx = new OfflineAudioContext(2, len, SR);
  if (voice) { const s = ctx.createBufferSource(); s.buffer = voice; s.connect(ctx.destination); s.start(0); }
  for (const c of music) {
    const s = ctx.createBufferSource(); s.buffer = c.buf; s.playbackRate.value = c.speed || 1; const g = ctx.createGain(), dk = ctx.createGain(), L = (c.out - c.in) / (c.speed || 1), vol = c.volume ?? 1;
    const fi = c.ownFades ? 0 : Math.min(opts.fadeIn || 0, L / 2), fo = c.ownFades ? 0 : Math.min(opts.fadeOut || 0, L / 2);
    g.gain.setValueAtTime(fi > 0 ? 0 : vol, c.start); if (fi > 0) g.gain.linearRampToValueAtTime(vol, c.start + fi);
    if (fo > 0) { g.gain.setValueAtTime(vol, Math.max(c.start + fi, c.start + L - fo)); g.gain.linearRampToValueAtTime(0, c.start + L); }
    if (env) { const lo = 1 - (opts.duckAmt ?? .7); let last = -1; dk.gain.setValueAtTime(1, 0); for (let i = 0; i < env.length; i++) { const v = env[i] ? lo : 1; if (v !== last) { dk.gain.setTargetAtTime(v, i / 50, v < last ? .05 : .25); last = v; } } }
    s.connect(g).connect(shape(ctx, c)).connect(dk).connect(ctx.destination); s.start(Math.max(0, c.start), c.in, c.out - c.in);
  }
  // sound effects sit under the voice: not ducked, not processed
  for (const c of clips.filter(c => c.track === 'sfx' && c.buf && !c.muted)) { const s = ctx.createBufferSource(); s.buffer = c.buf; const g = ctx.createGain(); g.gain.value = c.volume ?? .5; s.connect(g).connect(ctx.destination); s.start(Math.max(0, c.start)); }
  const mix = await ctx.startRendering();
  if (opts.normalize) {
    const ch = [mix.getChannelData(0), mix.getChannelData(1)]; let sum = 0, cnt = 0, peak = 1e-6;
    for (let i = 0; i < ch[0].length; i += 4) { const v = (Math.abs(ch[0][i]) + Math.abs(ch[1][i])) / 2; peak = Math.max(peak, Math.abs(ch[0][i]), Math.abs(ch[1][i])); if (v > .003) { sum += v * v; cnt++; } }
    const rms = Math.sqrt(sum / Math.max(1, cnt)), g = Math.min(.12 / Math.max(rms, 1e-5), .93 / peak);
    for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g;
  }
  return mix;
}
/* mono 16 kHz Float32Array of an AudioBuffer for speech recognition */
export async function to16k(buf) {
  const ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * 16000)), 16000), s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.start(); return (await ctx.startRendering()).getChannelData(0);
}
