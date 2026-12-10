/* Breya voice server.
   Turns Breya's replies into speech with ElevenLabs. The ElevenLabs key is a
   Cloudflare secret (ELEVENLABS_API_KEY), so it never appears in the app's
   public code. Only Breya's own site may use it. */

const MAX_CHARS = 600;     // one reply chunk; Breya sends a sentence or two at a time
const PER_MINUTE = 40;     // best-effort cap per visitor
const hits = new Map();

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const allowed = [env.ALLOWED_ORIGINS, env.EXTRA_ORIGINS].join(',').split(',').map(s => s.trim()).filter(Boolean);
    const okOrigin = allowed.includes(origin);
    const cors = okOrigin
      ? {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Expose-Headers': 'X-Breya-Model',
          'Access-Control-Max-Age': '86400',
          Vary: 'Origin'
        }
      : { Vary: 'Origin' };

    if (request.method === 'OPTIONS') return new Response(null, { status: okOrigin ? 204 : 403, headers: cors });

    const voices = parseVoices(env.VOICES);

    if (url.pathname === '/' || url.pathname === '/health') {
      return json({
        ok: true,
        configured: Boolean(env.ELEVENLABS_API_KEY),
        model: env.MODEL_ID || 'eleven_flash_v2_5',
        defaultVoice: voices[env.DEFAULT_VOICE] ? env.DEFAULT_VOICE : Object.keys(voices)[0],
        voices: Object.entries(voices).map(([key, v]) => ({ key, label: v.label || key, desc: v.desc || '' }))
      }, 200, cors);
    }

    if (url.pathname !== '/tts') return json({ error: 'not_found' }, 404, cors);
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, cors);
    if (!okOrigin) return json({ error: 'forbidden' }, 403, cors);
    if (!env.ELEVENLABS_API_KEY) return json({ error: 'not_configured' }, 503, cors);
    if (limited(request.headers.get('CF-Connecting-IP') || 'unknown')) return json({ error: 'busy' }, 429, cors);

    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad_request' }, 400, cors); }
    const text = String((body && body.text) || '').replace(/\s+/g, ' ').trim();
    if (!text || text.length > MAX_CHARS) return json({ error: 'bad_text' }, 400, cors);
    const voice = voices[body.voice] || voices[env.DEFAULT_VOICE] || Object.values(voices)[0];
    if (!voice || !voice.id) return json({ error: 'no_voice' }, 500, cors);
    const lang = body.lang === 'ar' ? 'ar' : 'en';

    const models = [env.MODEL_ID || 'eleven_flash_v2_5', env.FALLBACK_MODEL_ID].filter((m, i, a) => m && a.indexOf(m) === i);
    let last = null;
    for (const model of models) {
      const r = await speech(env.ELEVENLABS_API_KEY, voice.id, model, text, lang);
      if (r.ok) {
        return new Response(r.body, {
          status: 200,
          headers: Object.assign({}, cors, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Breya-Model': model })
        });
      }
      last = { status: r.status, detail: (await r.text()).slice(0, 400) };
      // A bad key, an empty balance or a busy account won't be fixed by another model.
      if (r.status === 401 || r.status === 402 || r.status === 429) break;
    }
    return json({ error: reason(last), status: last.status, detail: last.detail }, 502, cors);
  }
};

function speech(key, voiceId, model, text, lang) {
  const body = { text, model_id: model };
  if (!/multilingual_v2/.test(model)) body.language_code = lang; // multilingual v2 rejects language_code
  return fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(voiceId) + '?output_format=mp3_44100_64', {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify(body)
  });
}

function reason(last) {
  const d = (last && last.detail || '').toLowerCase();
  if (/quota|credits|insufficient/.test(d)) return 'quota';
  if (/paid_plan|subscription|upgrade|payment/.test(d) || (last && last.status === 402)) return 'plan';
  if (/permission/.test(d)) return 'permissions';
  if (/voice/.test(d) && /not.?found|does not exist|invalid/.test(d)) return 'voice';
  if (last && last.status === 401) return 'auth';
  if (last && last.status === 429) return 'busy';
  return 'upstream';
}

function parseVoices(v) {
  if (!v) return {};
  if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return {}; } }
  return v;
}

function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(ip, recent);
  return recent.length > PER_MINUTE;
}

function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({}, headers, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  });
}
