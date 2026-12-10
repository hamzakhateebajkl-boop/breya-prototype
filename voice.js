/* Speech in: the phone's speech recognition.
   Speech out: Breya's ElevenLabs voice through her small voice server, or the phone's own voices as a fallback. */
window.Voice = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  let voices = [];
  let rec = null;
  let speakToken = 0;
  let speaking = false;

  const load = () => { try { voices = synth ? synth.getVoices() : []; } catch (e) { voices = []; } };
  if (synth) {
    load();
    if (synth.addEventListener) synth.addEventListener('voiceschanged', load);
    else synth.onvoiceschanged = load;
  }

  const PREF = {
    en: ['Google UK English Female', 'Sonia', 'Libby', 'Serena', 'Kate', 'Martha', 'Samantha', 'Karen', 'Moira', 'Tessa', 'Aria', 'Jenny', 'Google US English'],
    ar: ['Google العربية', 'Hoda', 'Salma', 'Laila', 'Mariam', 'Maged']
  };

  function pick(lang) {
    if (!voices.length) load();
    const base = lang.slice(0, 2);
    const norm = v => (v.lang || '').toLowerCase().replace('_', '-');
    const pool = voices.filter(v => norm(v).startsWith(base));
    for (const name of PREF[base] || []) {
      const v = pool.find(x => x.name.includes(name));
      if (v) return v;
    }
    if (base === 'en') {
      const gb = pool.find(v => norm(v) === 'en-gb');
      if (gb) return gb;
    }
    return pool.find(v => v.localService) || pool[0] || null;
  }

  const chunks = text => (String(text).match(/[^.!?؟]+[.!?؟]*["”’']?\s*/g) || [String(text)]).map(s => s.trim()).filter(Boolean);

  function speakDevice(parts, rate, token, onStart) {
    return new Promise(resolve => {
      if (!synth || !parts.length) { if (token === speakToken) speaking = false; return resolve(!parts.length); }
      let i = 0;
      let guard = null;
      let finished = false;
      let told = false;
      const finish = ok => {
        if (finished) return;
        finished = true;
        clearTimeout(guard);
        if (token === speakToken) speaking = false;
        resolve(ok);
      };
      const next = () => {
        clearTimeout(guard);
        if (token !== speakToken) return finish(false);
        if (i >= parts.length) return finish(true);
        const p = parts[i++];
        const u = new SpeechSynthesisUtterance(p.t);
        const lang = p.lang === 'ar' ? 'ar-AE' : 'en-GB';
        u.lang = lang;
        const v = pick(lang);
        if (v) { u.voice = v; u.lang = v.lang; }
        u.rate = rate;
        u.pitch = 1.03;
        u.onend = next;
        u.onerror = next;
        guard = setTimeout(next, 2600 + p.t.length * 105 / rate);
        if (!told) { told = true; if (onStart) try { onStart('phone'); } catch (e) {} }
        try { synth.speak(u); } catch (e) { next(); }
      };
      speaking = true;
      setTimeout(next, 80);
    });
  }

  /* ---------- Breya's ElevenLabs voice ---------- */
  const CFG = window.BREYA_CONFIG || {};
  let server = String(CFG.voiceServer || '').replace(/\/+$/, '');
  try { // local testing only: ?voiceServer=http://127.0.0.1:8787
    const q = new URLSearchParams(location.search).get('voiceServer');
    if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) server = q.replace(/\/+$/, '');
  } catch (e) {}
  const cloud = { server, checked: !server, ready: false, down: false, fails: 0, voices: [], defaultVoice: '', model: '', why: '' };
  let statusFn = null;
  const status = () => ({ server: !!cloud.server, checked: cloud.checked, ready: cloud.ready && !cloud.down, down: cloud.down, why: cloud.why, voices: cloud.voices.slice(), defaultVoice: cloud.defaultVoice, model: cloud.model });
  const notify = () => { if (statusFn) try { statusFn(status()); } catch (e) {} };

  function timed(url, init, ms, outer) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), ms);
    if (outer) { if (outer.aborted) ac.abort(); else outer.addEventListener('abort', () => ac.abort()); }
    return fetch(url, Object.assign({}, init, { signal: ac.signal })).finally(() => clearTimeout(t));
  }

  async function initCloud() {
    if (!cloud.server) { cloud.checked = true; notify(); return status(); }
    try {
      const j = await (await timed(cloud.server + '/health', { cache: 'no-store' }, 6000)).json();
      cloud.voices = Array.isArray(j.voices) ? j.voices : [];
      cloud.defaultVoice = j.defaultVoice || (cloud.voices[0] && cloud.voices[0].key) || '';
      cloud.model = j.model || '';
      cloud.ready = !!j.configured && cloud.voices.length > 0;
      cloud.why = j.configured ? '' : 'not_configured';
      cloud.down = false; cloud.fails = 0;
    } catch (e) { cloud.ready = false; cloud.why = 'unreachable'; }
    cloud.checked = true;
    notify();
    return status();
  }

  const mem = new Map();
  const CACHE_NAME = 'breya-voice-v1';
  async function keyFor(s) {
    try {
      const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return Array.from(new Uint8Array(d)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
    } catch (e) {
      let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
      return 'h' + (h >>> 0).toString(16) + '-' + s.length;
    }
  }
  async function getAudio(text, lang, voice, outer) {
    const key = await keyFor([cloud.model, voice, lang, text].join('|'));
    if (mem.has(key)) return mem.get(key);
    const slot = new Request('https://breya-voice.cache/' + key);
    let store = null;
    if ('caches' in window) {
      try { store = await caches.open(CACHE_NAME); const hit = await store.match(slot); if (hit) { const b = await hit.blob(); if (b.size) { mem.set(key, b); return b; } } } catch (e) { store = null; }
    }
    const r = await timed(cloud.server + '/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang, voice }) }, 12000, outer);
    if (!r.ok) {
      let why = 'http_' + r.status;
      try { why = (await r.json()).error || why; } catch (e) {}
      const err = new Error('voice server: ' + why); err.why = why; throw err;
    }
    const blob = await r.blob();
    if (!blob.size) throw new Error('empty audio');
    mem.set(key, blob);
    if (mem.size > 300) mem.delete(mem.keys().next().value);
    if (store) store.put(slot, new Response(blob, { headers: { 'Content-Type': blob.type || 'audio/mpeg' } })).catch(() => {});
    return blob;
  }

  function cloudFailed(e) {
    cloud.fails++;
    const why = (e && e.why) || (e && e.name === 'AbortError' ? 'timeout' : 'network');
    if (['not_configured', 'forbidden', 'auth', 'quota', 'plan', 'permissions', 'voice'].includes(why) || cloud.fails >= 2) {
      cloud.down = true; cloud.why = why; notify();
      if (['timeout', 'network', 'upstream', 'busy'].includes(why)) setTimeout(() => { if (cloud.down) initCloud(); }, 60000);
    }
    if (window.console) console.warn('[Breya voice]', why);
  }

  /* One reusable audio element. Mobile browsers want it started from a tap first. */
  let player = null;
  let playing = null;
  let unlocked = false;
  const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
  const getPlayer = () => { if (!player) { player = new Audio(); player.preload = 'auto'; } return player; };
  function unlock() {
    if (unlocked) return;
    try { const p = getPlayer(); p.src = SILENT; const pr = p.play(); unlocked = true; if (pr && pr.catch) pr.catch(() => { unlocked = false; }); } catch (e) {}
  }
  function playBlob(blob, rate) {
    return new Promise(resolve => {
      const p = getPlayer();
      const url = URL.createObjectURL(blob);
      let done = false;
      let guard = setTimeout(() => end(false), 15000);
      function end(ok) {
        if (done) return;
        done = true;
        clearTimeout(guard);
        p.onended = p.onerror = p.onloadedmetadata = null;
        if (playing === end) playing = null;
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        resolve(ok);
      }
      playing = end;
      p.onended = () => end(true);
      p.onerror = () => end(false);
      p.onloadedmetadata = () => {
        if (isFinite(p.duration) && p.duration > 0) { clearTimeout(guard); guard = setTimeout(() => end(true), (p.duration / rate) * 1000 + 3000); }
      };
      p.src = url;
      p.defaultPlaybackRate = rate;
      p.playbackRate = rate;
      try { p.preservesPitch = true; } catch (e) {}
      const pr = p.play();
      if (pr && pr.catch) pr.catch(() => end(false));
    });
  }
  function stopAudio() {
    if (player) { try { player.pause(); } catch (e) {} }
    if (playing) playing(false);
  }

  /* First sentence alone so Breya starts quickly, then a sentence or two per request. */
  function cloudChunks(parts) {
    const out = [];
    for (const p of parts) {
      const last = out[out.length - 1];
      if (last && out.length > 1 && last.lang === p.lang && last.t.length + p.t.length < 240) last.t += ' ' + p.t;
      else out.push({ t: p.t, lang: p.lang });
    }
    return out;
  }
  const sentencesFrom = (list, from) => { const rest = []; for (let k = from; k < list.length; k++) for (const c of chunks(list[k].t)) rest.push({ t: c, lang: list[k].lang }); return rest; };

  let inflight = null;
  async function speakCloud(parts, opts, token) {
    speaking = true;
    const ac = new AbortController();
    inflight = ac;
    const list = cloudChunks(parts);
    const voice = opts.voice && cloud.voices.some(v => v.key === opts.voice) ? opts.voice : cloud.defaultVoice;
    const jobs = [];
    const want = i => { if (i < list.length && !jobs[i]) { jobs[i] = getAudio(list[i].t, list[i].lang, voice, ac.signal); jobs[i].catch(() => {}); } };
    want(0); want(1);
    let started = false;
    for (let i = 0; i < list.length; i++) {
      let blob;
      try { blob = await jobs[i]; }
      catch (e) {
        if (token !== speakToken) return false;
        cloudFailed(e);
        ac.abort();
        return speakDevice(sentencesFrom(list, i), opts.rate, token, started ? null : opts.onStart);
      }
      if (token !== speakToken) return false;
      want(i + 2);
      if (!started) { started = true; if (opts.onStart) try { opts.onStart('cloud'); } catch (e) {} }
      const ok = await playBlob(blob, opts.rate);
      if (token !== speakToken) return false;
      if (!ok) { ac.abort(); return speakDevice(sentencesFrom(list, i), opts.rate, token, null); }
    }
    cloud.fails = 0;
    if (token === speakToken) speaking = false;
    return true;
  }

  /* segs: [{t: 'text', lang: 'en'|'ar'}]
     opts: {rate, engine: 'cloud'|'phone', voice, onStart(engine)} */
  function speak(segs, opts = {}) {
    const rate = opts.rate || 1;
    const token = ++speakToken;
    stopAudio();
    if (inflight) { inflight.abort(); inflight = null; }
    try { if (synth) synth.cancel(); } catch (e) {}
    const parts = [];
    for (const s of segs) for (const c of chunks(s.t)) parts.push({ t: c, lang: s.lang || 'en' });
    if (!parts.length) return Promise.resolve(true);
    if (opts.engine !== 'phone' && cloud.ready && !cloud.down) return speakCloud(parts, Object.assign({}, opts, { rate }), token);
    return speakDevice(parts, rate, token, opts.onStart);
  }

  /* Warm the cache, e.g. the greeting while the start screen shows. */
  function prefetch(segs, voice) {
    if (!cloud.ready || cloud.down) return;
    const parts = [];
    for (const s of segs) for (const c of chunks(s.t)) parts.push({ t: c, lang: s.lang || 'en' });
    const v = voice && cloud.voices.some(x => x.key === voice) ? voice : cloud.defaultVoice;
    cloudChunks(parts).slice(0, 2).forEach(c => getAudio(c.t, c.lang, v).catch(() => {}));
  }

  function stopSpeaking() {
    speakToken++;
    speaking = false;
    stopAudio();
    if (inflight) { inflight.abort(); inflight = null; }
    try { if (synth) synth.cancel(); } catch (e) {}
  }

  function listen(o = {}) {
    if (!SR) { if (o.onError) o.onError('unsupported'); return false; }
    stop();
    const r = new SR();
    rec = r;
    r.lang = o.lang || 'en-US';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    let finalText = '';
    let lastInterim = '';
    r.onresult = e => {
      let interim = '';
      for (let k = e.resultIndex; k < e.results.length; k++) {
        const res = e.results[k];
        if (res.isFinal) finalText += res[0].transcript + ' ';
        else interim += res[0].transcript;
      }
      lastInterim = (finalText + interim).trim();
      if (o.onInterim) o.onInterim(lastInterim);
    };
    r.onerror = e => { if (e.error !== 'aborted' && o.onError) o.onError(e.error); };
    r.onend = () => {
      if (rec === r) rec = null;
      const t = (finalText.trim() || lastInterim).trim();
      if (r._aborted) { if (o.onEnd) o.onEnd(false); return; }
      if (t && o.onFinal) o.onFinal(t);
      if (o.onEnd) o.onEnd(!!t);
    };
    try { r.start(); } catch (e) { rec = null; if (o.onError) o.onError('start-failed'); return false; }
    return true;
  }

  function stop() {
    if (!rec) return;
    const r = rec;
    rec = null;
    r._aborted = true;
    try { r.abort(); } catch (e) {}
  }

  function finish() {
    if (rec) { try { rec.stop(); } catch (e) {} }
  }

  const ua = navigator.userAgent || '';
  return {
    canListen: !!SR,
    get canSpeak() { return !!synth || (cloud.ready && !cloud.down); },
    isSamsungBrowser: /SamsungBrowser/i.test(ua),
    isListening: () => !!rec,
    isSpeaking: () => speaking,
    speak, stopSpeaking, listen, stop, finish, pick,
    initCloud, prefetch, unlock,
    cloudStatus: status,
    onStatus: fn => { statusFn = fn; }
  };
})();
