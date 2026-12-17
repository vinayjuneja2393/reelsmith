/* Reelsmith in-page speech-to-text (Whisper tiny.en, word timestamps). Everything is served from this page's own files. */
const BASE = new URL('vendor/asr/', document.baseURI).href;
const CHUNKS = {
  'models/whisper/onnx/encoder_model_quantized.onnx': ['models/whisper/onnx/enc.0.png'],
  'models/whisper/onnx/decoder_model_merged_quantized.onnx': ['models/whisper/onnx/dec.0.png', 'models/whisper/onnx/dec.1.png'],
};
async function joinChunks(list, onBytes) {
  const parts = [];
  for (const p of list) { const r = await fetch(BASE + p); if (!r.ok) throw new Error('missing ' + p); const b = new Uint8Array(await r.arrayBuffer()); parts.push(b); onBytes && onBytes(b.length); }
  const total = parts.reduce((a, b) => a + b.length, 0), out = new Uint8Array(total); let o = 0; for (const b of parts) { out.set(b, o); o += b.length; }
  return out.buffer;
}
let pipePromise = null, loadedBytes = 0;
const TOTAL = 52e6;
const origFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input.url;
  if (url && url.startsWith(BASE)) {
    const rel = url.slice(BASE.length).split('?')[0];
    if (CHUNKS[rel]) { const buf = await joinChunks(CHUNKS[rel], n => { loadedBytes += n; progressCb && progressCb({ stage: 'model', p: Math.min(1, loadedBytes / TOTAL) }); }); return new Response(buf, { status: 200, headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(buf.byteLength) } }); }
  }
  return origFetch(input, init);
};
let progressCb = null;
async function load() {
  if (pipePromise) return pipePromise;
  pipePromise = (async () => {
    const T = await import(BASE + 'transformers.min.js');
    const env = T.env;
    env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = BASE + 'models/'; env.useBrowserCache = false;
    env.backends.onnx.wasm.wasmPaths = BASE; env.backends.onnx.wasm.numThreads = 1; env.backends.onnx.wasm.proxy = false;
    env.backends.onnx.wasm.wasmBinary = await joinChunks(['ortwasm.0.png', 'ortwasm.1.png'], n => { loadedBytes += n; progressCb && progressCb({ stage: 'model', p: Math.min(1, loadedBytes / TOTAL) }); });
    return await T.pipeline('automatic-speech-recognition', 'whisper', { dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, device: 'wasm' });
  })();
  pipePromise.catch(() => { pipePromise = null; loadedBytes = 0; });
  return pipePromise;
}
/* audio: Float32Array mono 16 kHz. Returns [{w, s, e}] */
export async function transcribe(audio, onProgress) {
  progressCb = onProgress;
  const asr = await load();
  const words = [], chunk = 16000 * 28, n = Math.ceil(audio.length / chunk);
  for (let i = 0; i < n; i++) {
    onProgress && onProgress({ stage: 'listen', p: i / n });
    const a = i * chunk, part = audio.subarray(a, Math.min(audio.length, a + chunk + 16000));   // 1 s overlap
    let peak = 0; for (let j = 0; j < part.length; j += 64) peak = Math.max(peak, Math.abs(part[j])); if (peak < .01) continue;
    const r = await asr(part, { return_timestamps: 'word' });
    const off = a / 16000, limit = (i + 1) * 28;
    for (const c of r.chunks || []) {
      const s = off + (c.timestamp[0] ?? 0), e = off + (c.timestamp[1] ?? c.timestamp[0] + .3), w = String(c.text).trim();
      if (!w || (i < n - 1 && s >= limit) || (words.length && s < words[words.length - 1].s + .01)) continue;
      words.push({ w, s: +s.toFixed(3), e: +Math.max(s + .05, e).toFixed(3) });
    }
  }
  onProgress && onProgress({ stage: 'listen', p: 1 });
  return words;
}
export function preload(onProgress) { progressCb = onProgress; return load(); }
