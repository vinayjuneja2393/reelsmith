/* Reelsmith AI relay (Vercel Edge Function).
   Forwards one request to the AI company the user picked, with the user's own key, and streams the answer back as
   plain text. Nothing is stored or logged. */
export const config = { runtime: 'edge' };

const OPENAI_LIKE = {
  openai: 'https://api.openai.com/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
  grok: 'https://api.x.ai/v1',
  deepseek: 'https://api.deepseek.com',
  openrouter: 'https://openrouter.ai/api/v1',
};
const ANTHROPIC = 'https://api.anthropic.com/v1';
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function upstreamError(r) {
  let t = ''; try { t = await r.text(); } catch (e) {}
  let msg = t; try { const j = JSON.parse(t); msg = (j.error && (j.error.message || j.error)) || j.message || (Array.isArray(j) && j[0] && j[0].error && j[0].error.message) || t; } catch (e) {}
  if (r.status === 401 || r.status === 403) msg = 'The key was refused. Check it, or make a new one. (' + String(msg).slice(0, 160) + ')';
  if (r.status === 429) msg = 'Too many requests or no credit left on this key. (' + String(msg).slice(0, 160) + ')';
  return json({ error: String(msg).slice(0, 400) }, r.status);
}

function sseToText(body, pick) {
  const dec = new TextDecoder(), enc = new TextEncoder(); let buf = '';
  return new ReadableStream({
    async start(ctl) {
      const rd = body.getReader();
      try {
        for (;;) {
          const { done, value } = await rd.read(); if (done) break;
          buf += dec.decode(value, { stream: true }); let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
            if (!line.startsWith('data:')) continue; const d = line.slice(5).trim(); if (!d || d === '[DONE]') continue;
            try { const o = JSON.parse(d); if (o.error) { ctl.enqueue(enc.encode('\u0000ERROR: ' + (o.error.message || JSON.stringify(o.error)))); continue; } const t = pick(o); if (t) ctl.enqueue(enc.encode(t)); } catch (e) {}
          }
        }
      } catch (e) { ctl.enqueue(enc.encode('\u0000ERROR: the connection dropped')); }
      ctl.close();
    },
  });
}

export default async function handler(req) {
  if (req.method === 'GET') return json({ ok: true, providers: [...Object.keys(OPENAI_LIKE), 'anthropic'] });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let b; try { b = await req.json(); } catch (e) { return json({ error: 'bad request' }, 400); }
  const { action, provider, key, model, messages } = b || {};
  if (!key || typeof key !== 'string') return json({ error: 'missing key' }, 400);

  if (provider === 'anthropic') {
    const h = { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' };
    if (action === 'models') {
      const r = await fetch(`${ANTHROPIC}/models?limit=100`, { headers: h }); if (!r.ok) return upstreamError(r);
      const j = await r.json(); return json({ models: (j.data || []).map(m => ({ id: m.id, name: m.display_name || m.id })) });
    }
    const r = await fetch(`${ANTHROPIC}/messages`, { method: 'POST', headers: h, body: JSON.stringify({ model, max_tokens: 16000, stream: true, messages }) });
    if (!r.ok) return upstreamError(r);
    return new Response(sseToText(r.body, o => o.type === 'content_block_delta' && o.delta && o.delta.type === 'text_delta' ? o.delta.text : ''), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  }

  const base = OPENAI_LIKE[provider]; if (!base) return json({ error: 'unknown AI: ' + provider }, 400);
  const h = { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  if (provider === 'openrouter') { h['HTTP-Referer'] = 'https://github.com/vinayjuneja2393/reelsmith'; h['X-Title'] = 'Reelsmith'; }
  if (action === 'models') {
    const r = await fetch(`${base}/models`, { headers: h }); if (!r.ok) return upstreamError(r);
    const j = await r.json(); const list = (j.data || j.models || []).map(m => ({ id: String(m.id || m.name || '').replace(/^models\//, ''), name: m.name || m.id }));
    return json({ models: list.filter(m => m.id) });
  }
  const r = await fetch(`${base}/chat/completions`, { method: 'POST', headers: h, body: JSON.stringify({ model, messages, stream: true }) });
  if (!r.ok) return upstreamError(r);
  return new Response(sseToText(r.body, o => (o.choices && o.choices[0] && o.choices[0].delta && o.choices[0].delta.content) || ''), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}
