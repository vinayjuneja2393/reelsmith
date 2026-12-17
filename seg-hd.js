/* Reelsmith — HD person cut-out.
   Swaps MediaPipe's basic selfie model for Google's newer multiclass selfie model, where hair, skin, clothes and
   accessories (headphones, glasses, caps) all count as you. It keeps the old SelfieSegmentation API, so the editor,
   Auto Edit and the renderer use it unchanged. If the newer model can't load, it quietly falls back to the basic one.
   Runtime and model: MediaPipe Tasks Vision, Apache-2.0. Turn it off with localStorage rs.seghd = '0'. */
(function (G) {
  'use strict';
  const Legacy = G.SelfieSegmentation; if (!Legacy || Legacy.__hd) return;
  const BASE = 'vendor/seg2/', MODEL = BASE + 'multiclass.png';
  const hdWanted = () => { try { return G.localStorage.getItem('rs.seghd') !== '0'; } catch (e) { return true; } };
  let shared = null;
  /* one segmenter per page, made on first use */
  function loadHD() {
    if (!shared) shared = (async () => {
      const abs = u => new URL(u, (G.document && G.document.baseURI) || G.location.href).href;
      const V = await import(abs(BASE + 'vision_bundle.mjs'));
      const files = await V.FilesetResolver.forVisionTasks(abs(BASE + 'wasm'));
      const r = await fetch(abs(MODEL)); if (!r.ok) throw new Error('model ' + r.status);
      const buf = new Uint8Array(await r.arrayBuffer()); if (buf.length < 1e6) throw new Error('model missing');
      const mk = delegate => V.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetBuffer: buf.slice(), delegate }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
      /* time it on this machine: a software-only GPU can take seconds a frame, so pick whichever keeps up, or give up */
      const probe = mkC(288, 512), px = probe.getContext('2d'); px.fillStyle = '#7a6a5a'; px.fillRect(0, 0, 288, 512); px.fillStyle = '#d9b49a'; px.beginPath(); px.arc(144, 200, 70, 0, 7); px.fill();
      const read = r => { const m = r.confidenceMasks && r.confidenceMasks[0]; if (m) m.getAsFloat32Array(); };
      const speed = s => { s.segment(probe, read); const t0 = performance.now(); for (let i = 0; i < 2; i++) s.segment(probe, read); return (performance.now() - t0) / 2; };
      /* offline renders (render.html sets RS_SEG_FORCE) take the HD model at any speed — quality over real time */
      const FORCE = G.RS_SEG_FORCE, LIMIT = FORCE ? Infinity : 140; let best = null;
      for (const d of FORCE ? [FORCE, FORCE === 'CPU' ? 'GPU' : 'CPU'] : ['GPU', 'CPU']) {
        let s; try { s = await mk(d); } catch (e) { continue; }
        const ms = speed(s); (G.ReelsmithSegTried = G.ReelsmithSegTried || {})[d] = Math.round(ms); if (ms <= LIMIT) { best = s; G.ReelsmithSegInfo = { delegate: d, ms: Math.round(ms) }; break; }
        try { s.close(); } catch (e) {}
      }
      if (!best) throw new Error('too slow on this device');
      return best;
    })();
    return shared;
  }
  const mkC = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  class HDSelfieSegmentation {
    constructor(opts) { this.opts = opts || {}; this.o = null; this.cb = null; this.mode = null; this.leg = null; this.inC = null; this.outC = null; this.img = null; }
    setOptions(o) { this.o = Object.assign({}, this.o, o); if (this.leg) this.leg.setOptions(o); }
    onResults(cb) { this.cb = cb; if (this.leg) this.leg.onResults(cb); }
    async initialize() {
      if (this.mode) return;
      if (hdWanted()) { try { this.hd = await loadHD(); this.mode = 'hd'; G.ReelsmithSeg = 'hd'; return; } catch (e) { console.warn('HD cut-out unavailable, using the basic one:', e && e.message); } }
      this.leg = new Legacy(this.opts); if (this.o) this.leg.setOptions(this.o); if (this.cb) this.leg.onResults(this.cb);
      await this.leg.initialize(); this.mode = 'basic'; G.ReelsmithSeg = 'basic';
    }
    async send(input) {
      if (!this.mode) await this.initialize();
      if (this.mode === 'basic') return this.leg.send(input);
      const image = input.image, w0 = image.videoWidth || image.naturalWidth || image.width, h0 = image.videoHeight || image.naturalHeight || image.height; if (!w0 || !h0) return;
      const k = Math.min(1, 512 / Math.max(w0, h0)), iw = Math.max(16, Math.round(w0 * k)), ih = Math.max(16, Math.round(h0 * k));
      if (!this.inC || this.inC.width !== iw || this.inC.height !== ih) { this.inC = mkC(iw, ih); }
      const ix = this.inC.getContext('2d'); ix.drawImage(image, 0, 0, iw, ih);
      let mw = 0, mh = 0, data = null;
      this.hd.segment(this.inC, res => {
        const m = res.confidenceMasks && res.confidenceMasks[0]; if (!m) return; mw = m.width; mh = m.height; const bg = m.getAsFloat32Array();
        if (!this.img || this.img.width !== mw || this.img.height !== mh) { this.img = new ImageData(mw, mh); this.img.data.fill(255); }
        const d = this.img.data; for (let i = 0, j = 3; i < bg.length; i++, j += 4) d[j] = Math.max(0, Math.min(255, (1 - bg[i]) * 255)); data = this.img;
      });
      if (!data) return;
      if (!this.outC || this.outC.width !== mw || this.outC.height !== mh) this.outC = mkC(mw, mh);
      this.outC.getContext('2d').putImageData(data, 0, 0);
      if (this.cb) this.cb({ image, segmentationMask: this.outC });
    }
    close() { if (this.leg) this.leg.close(); }
    reset() { if (this.leg) this.leg.reset(); }
  }
  HDSelfieSegmentation.__hd = true; HDSelfieSegmentation.Basic = Legacy;
  G.SelfieSegmentation = HDSelfieSegmentation;
})(typeof window !== 'undefined' ? window : globalThis);
