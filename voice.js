/* Speech in (the phone's speech recognition) and speech out (the phone's voices). No server. */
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

  /* segs: [{t: 'text', lang: 'en'|'ar'}] */
  function speak(segs, opts = {}) {
    const rate = opts.rate || 1;
    return new Promise(resolve => {
      if (!synth) return resolve(false);
      const token = ++speakToken;
      try { synth.cancel(); } catch (e) {}
      const parts = [];
      for (const s of segs) for (const c of chunks(s.t)) parts.push({ t: c, lang: s.lang || 'en' });
      if (!parts.length) return resolve(true);
      let i = 0;
      let guard = null;
      let finished = false;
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
        try { synth.speak(u); } catch (e) { next(); }
      };
      speaking = true;
      setTimeout(next, 80);
    });
  }

  function stopSpeaking() {
    speakToken++;
    speaking = false;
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
    canSpeak: !!synth,
    isSamsungBrowser: /SamsungBrowser/i.test(ua),
    isListening: () => !!rec,
    isSpeaking: () => speaking,
    speak, stopSpeaking, listen, stop, finish, pick
  };
})();
