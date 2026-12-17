/* Reelsmith UI helpers: button labels always fit their box; light/dark theme. */
(function () {
  'use strict';
  const SEL = '.btn,.chip,.add,.rbtn,.ibtn,.setc>b';
  function wrap(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll(SEL).forEach(b => {
      for (const n of [...b.childNodes]) if (n.nodeType === 3 && n.textContent.trim()) { const s = document.createElement('span'); s.className = 'bl'; s.textContent = n.textContent; n.replaceWith(s); }
      if (!b.hasAttribute('title')) { const t = b.textContent.trim(); if (t.length > 12) b.setAttribute('title', t); }
    });
  }
  /* only look at nodes that were actually added (a full-page scan on every text change made playback stutter) */
  let pend = false, todo = new Set();
  const mo = new MutationObserver(recs => { for (const r of recs) for (const n of r.addedNodes) if (n.nodeType === 1) todo.add(n); if (pend || !todo.size) return; pend = true;
    requestAnimationFrame(() => { pend = false; const l = [...todo]; todo.clear(); for (const n of l) if (n.isConnected) { if (n.matches && n.matches(SEL)) wrap(n.parentNode); else wrap(n); } }); });
  const boot = () => { wrap(document.body); mo.observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  /* background work queue: runs small jobs (thumbnails) in ~8ms slices between frames.
     requestIdleCallback can starve completely while a page animates, which left galleries blank. */
  const Q = []; let sched = false;
  const pump = () => { sched = false; const end = performance.now() + 8; while (Q.length && performance.now() < end) { const f = Q.shift(); try { f(); } catch (e) { console.warn(e); } } if (Q.length) kick(); };
  const kick = () => { if (!sched) { sched = true; setTimeout(pump, 0); } };
  window.rsIdle = f => { Q.push(f); kick(); };
  /* render things only once they scroll near the screen, nearest first */
  const scroller = el => { for (let p = el && el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p; } return null; };
  window.rsLazy = (els, fn) => { els = [...els]; if (!els.length) return null; const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); const el = e.target; window.rsIdle(() => { if (el.isConnected) fn(el); }); } }, { root: scroller(els[0]), rootMargin: '400px 600px' }); for (const el of els) io.observe(el); return io; };
  window.ReelUI = { wrap, setTheme(v) { document.documentElement.dataset.theme = v; try { localStorage.setItem('rs.theme2', v); } catch (e) {} } };
})();
