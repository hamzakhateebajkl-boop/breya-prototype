/* Breya's demo brain: understands a set of spoken requests about the sample data.
   The live product replaces this file with a language model on a server. */
window.Brain = (() => {
  const D = window.BREYA_DATA;
  const CO_ORDER = ['btl', 'okz', 'san'];
  const ctx = { pending: null, queue: [], pos: -1, lastId: null };

  const ar = () => window.App.prefs.lang === 'ar';
  const L = (en, a) => (ar() && a ? a : en);
  const seg = (t, lang) => ({ t, lang: lang || (ar() ? 'ar' : 'en') });
  const reply = (segs, extra = {}) => ({ segs: segs.filter(s => s && s.t), ...extra });
  const say = (en, a, extra) => reply([seg(L(en, a))], extra);
  const coName = co => (ar() ? D.companies[co].ar : D.companies[co].short);
  const AR_OF = Object.fromEntries(Object.entries(D.arNames).map(([a, e]) => [e, a]));
  const first = it => it.from.split(' ')[0];
  const firstL = it => (ar() && AR_OF[first(it)]) || first(it);

  function norm(s) {
    return String(s).toLowerCase().replace(/[’`]/g, "'").replace(/[.,!?؟،:;]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function lev(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }

  const CO_WORDS = {
    btl: ['btl', 'b t l', 'b.t.l', 'bt l', 'b tl', 'bee tee el', 'btl promotion', 'btl promotions', 'beetle', 'bethel', 'bti', 'btel', 'بي تي ال', 'بي تي إل', 'بيتيال'],
    okz: ['okazzi', 'okazi', 'okazy', 'okazee', 'okasi', 'ok azzi', 'ok azi', 'oh kazi', 'occasi', 'okazaki', 'kazi', 'اوكازي', 'أوكازي', 'عكازي', 'اكازي'],
    san: ['sanadeeg', 'sanadig', 'sanadeek', 'sanadik', 'sana deeg', 'sanadeep', 'sanadi', 'sandig', 'sanadeegh', 'sanadique', 'صناديق', 'سناديق', 'سناديج']
  };

  function findCo(t) {
    const tokens = t.split(' ');
    for (const co of CO_ORDER) {
      for (const w of CO_WORDS[co]) {
        if (w.includes(' ') || /[\u0600-\u06FF]/.test(w)) { if (t.includes(w)) return co; continue; }
        if (tokens.includes(w)) return co;
      }
    }
    for (const co of ['okz', 'san']) {
      const target = co === 'okz' ? 'okazzi' : 'sanadeeg';
      for (let i = 0; i < tokens.length; i++) {
        const cands = [tokens[i], tokens[i] + (tokens[i + 1] || '')];
        for (const c of cands) if (c.length >= 5 && lev(c, target) <= 2) return co;
      }
    }
    return null;
  }

  function findCh(t) {
    if (/whats ?app|what's app|واتس|الواتس/.test(t)) return 'wa';
    if (/\be-?mails?\b|\bmails?\b|ايميل|إيميل|الإيميل|بريد/.test(t)) return 'email';
    if (/\bcalls\b|\bmissed\b|phone calls|مكالمات|اتصالات/.test(t)) return 'calls';
    return null;
  }

  function findItemByPerson(t) {
    const all = window.App.items();
    let name = null;
    for (const [a, en] of Object.entries(D.arNames)) if (t.includes(a)) { name = en.toLowerCase(); break; }
    const candidates = [];
    for (const it of all) {
      const f = first(it).toLowerCase();
      if (f.length < 3) continue;
      const hit = name ? f === name : new RegExp('\\b' + f + '\\b').test(t);
      if (hit) candidates.push(it);
    }
    if (!candidates.length) return null;
    const open = candidates.filter(i => i.status === 'needs');
    const pool = open.length ? open : candidates;
    pool.sort((a, b) => (b.urgent - a.urgent) || ((b.draft ? 1 : 0) - (a.draft ? 1 : 0)) || a.mins - b.mins);
    return pool[0];
  }

  const RX = {
    yes: /^(yes|yeah|yep|yup|sure|ok|okay|go ahead|go on|please|please do|do it|send it|send|correct|right|of course|absolutely|definitely|alright|sounds good|let's go|let's do it|نعم|ايوه|أيوه|اي|إي|ايه|تمام|اكيد|أكيد|ماشي|يلا|طيب|موافق|أرسل|ارسل|أرسله|ارسله|اقرأ|اقرأه|اقراه)(?=\s|$)/,
    no: /^(no|nope|not now|later|cancel|skip|don't|do not|leave it|never mind|nah|لا|مش الحين|بعدين|خلاص|اترك|لاحقا|لاحقاً)(?=\s|$)/,
    stop: /^(stop|quiet|be quiet|shut up|enough|توقف|اسكت|خلاص)$/,
    help: /\bhelp\b|what can you do|how does this work|ساعدني|ماذا تستطيع|شو بتقدري/,
    hello: /^(hi|hello|hey|good (morning|afternoon|evening)|morning|evening|hey breya|hi breya|hello breya|مرحبا|اهلا|أهلا|صباح|مساء|السلام)/,
    thanks: /\bthank|\bthanks\b|cheers|شكرا|شكراً|مشكور|يعطيك/,
    brief: /brief|briefing|start|what's urgent|what is urgent|anything urgent|what needs me|needs me|need me|catch me up|update me|what's new|what do i have|my day|ملخص|الموجز|ابدأ|ابدا|نبدأ|شو عندي|ماذا عندي|ايش عندي/,
    urgent: /urgent|عاجل/,
    next: /^(next|next one|skip|another|go on|continue|التالي|اللي بعده|بعده|كمل|كملي)(?=\s|$)/,
    read: /\bread\b|tell me|what does it say|what did (he|she|they) say|اقرأ|اقرا|اقريلي|شو قال|ماذا قال/,
    approve: /\bapprove\b|\bsend\b|\bconfirm\b|\bgo ahead\b|وافق|أرسل|ارسل|اعتمد/,
    replyTo: /^(?:reply|respond|answer|text|message|write back) to (\w+)(?:\s+(?:and )?(?:say|saying|that|tell (?:him|her|them)))?\s*(.*)$/,
    call: /\b(call|ring|phone|dial)\b|اتصل|اتصلي|كلم|كلمي/,
    remind: /\bremind\b|ذكرني|ذكريني/,
    show: /\b(show|open|filter|go to|see|list|display|pull up)\b|اعرض|اعرضي|افتح|افتحي|وريني|ورجيني/,
    schedule: /meeting|calendar|schedule|agenda|appointment|next on|اجتماع|موعد|مواعيد|جدول/,
    approvals: /approvals?|drafts?|waiting for (my )?approval|الموافقات|المسودات/,
    inbox: /\binbox\b|everything|all (my )?(items|messages)|الوارد|كل الرسائل/,
    summarise: /summar|overview|how is|how's|what's happening|update on|ملخص|لخص|لخصي|وضع/,
    howMany: /how many|count|كم/,
    today: /\b(home|today)\b|الرئيسية|اليوم/
  };

  /* ---------- reading items ---------- */
  function lineFor(it, prefix) {
    if (ar() && it.need_ar) return [seg((prefix ? prefix + ': ' : '') + it.need_ar, 'ar')];
    const lead = it.ch === 'wa' ? 'on WhatsApp' : it.ch === 'email' ? 'by email' : '';
    let head = '';
    if (prefix) head = prefix + (lead ? ', ' + lead : '') + ': ';
    else if (lead) head = lead.charAt(0).toUpperCase() + lead.slice(1) + ': ';
    const crafted = it.urgent || it.draft;
    return [seg(head + it.need + (crafted ? '' : ' It is about: ' + it.title + '.'), 'en')];
  }

  function questionFor(it) {
    const pron = it.gender === 'f' ? L('her', 'بها') : it.gender === 'm' ? L('him', 'به') : L('them', 'بهم');
    if (it.draft) { ctx.pending = { type: 'readDraft', id: it.id }; return seg(L("I've drafted a reply. Shall I read it?", 'جهزت لك رداً. أقرأه لك؟')); }
    if (it.ch === 'call') { ctx.pending = { type: 'call', id: it.id }; return seg(L('Shall I call ' + pron + ' now?', 'أتصل ' + pron + ' الآن؟')); }
    if (it.ch === 'missed') { ctx.pending = { type: 'call', id: it.id }; return seg(L('Shall I call ' + pron + ' back?', 'أعاود الاتصال ' + pron + '؟')); }
    ctx.pending = { type: 'next' };
    return seg(L('Shall I go to the next one?', 'ننتقل للتالي؟'));
  }

  function readItem(id, prefix) {
    const it = window.App.get(id);
    if (!it) return nextItem();
    ctx.lastId = id;
    window.App.focus(id);
    const intro = prefix && /[.:]\s*$/.test(prefix) ? prefix : null;
    return reply([intro ? seg(intro) : null, ...lineFor(it, intro ? '' : prefix), questionFor(it)], { listen: true });
  }

  function readDraft(id) {
    const it = window.App.get(id);
    if (!it || !it.draft) return nextItem();
    ctx.lastId = id;
    window.App.focus(id);
    const where = it.ch === 'wa' ? L('on WhatsApp', 'على واتساب') : L('from ' + D.companies[it.co].mailbox, 'من بريد ' + coName(it.co));
    const segs = [seg(L("Here's my draft.", 'هذا ردي المقترح.'))];
    if (it.draft_lang === 'ar' && !ar()) {
      segs.push(seg("It's in Arabic. In English, it says: " + it.draft_en, 'en'));
    } else {
      segs.push(seg(/[.!?؟]$/.test(it.draft.trim()) ? it.draft : it.draft + '.', it.draft_lang || 'en'));
    }
    segs.push(seg(L('Shall I send it ' + where + '?', 'أرسله ' + where + '؟')));
    ctx.pending = { type: 'send', id };
    return reply(segs, { listen: true });
  }

  function send(id) {
    const it = window.App.get(id);
    if (!it) return say('That one is already handled.', 'تم التعامل معه بالفعل.');
    window.App.approve(id, true);
    const done = seg(L("Done. It's sent.", 'تم الإرسال.'));
    if (!ctx.queue.includes(id)) { ctx.pending = null; return reply([done]); }
    const nxt = nextItem(true);
    return reply([done, ...nxt.segs], { listen: nxt.listen });
  }

  function startQueue(list, intro) {
    ctx.queue = list.map(i => i.id);
    ctx.pos = 0;
    if (!list.length) { ctx.pending = null; return say('Nothing waiting there. Nice.', 'لا يوجد شيء هنا.'); }
    return readItem(ctx.queue[0], intro);
  }

  function startCompany(co) {
    const list = window.App.urgent(co, 'all');
    window.App.nav('urgent', { co, ch: 'all' });
    if (!list.length) return say(coName(co) + ' has nothing urgent.', coName(co) + ' ليس لديها شيء عاجل.');
    const intro = L(D.companies[co].short + ' has ' + list.length + ' urgent ' + (list.length === 1 ? 'item' : 'items') + '.',
      coName(co) + ' لديها ' + list.length + ' أمور عاجلة.');
    ctx.queue = list.map(i => i.id); ctx.pos = 0;
    const r = readItem(ctx.queue[0], L('First', 'أولاً'));
    return reply([seg(intro), ...r.segs], { listen: true });
  }

  function nextItem(chained) {
    ctx.pos++;
    while (ctx.pos < ctx.queue.length) {
      const it = window.App.get(ctx.queue[ctx.pos]);
      if (it && it.status === 'needs') return readItem(it.id, L('Next', 'التالي'));
      ctx.pos++;
    }
    const lastCo = ctx.queue.length ? (window.App.get(ctx.queue[0]) || {}).co : null;
    const rest = CO_ORDER.filter(c => c !== lastCo && window.App.urgent(c, 'all').length);
    if (lastCo && rest.length) {
      ctx.pending = { type: 'startCo', co: rest[0] };
      return reply([seg(L("That's everything urgent for " + D.companies[lastCo].short + '. Shall I continue with ' + D.companies[rest[0]].short + '?',
        'انتهينا من العاجل في ' + coName(lastCo) + '. نكمل مع ' + coName(rest[0]) + '؟'))], { listen: true });
    }
    ctx.pending = null;
    ctx.queue = [];
    const left = window.App.urgent('all', 'all').length;
    if (!left) return say("That's all your urgent items handled. Well done, sir.", 'انتهت كل الأمور العاجلة. أحسنت يا أستاذ أحمد.');
    return say("That's the end of that list.", 'هذه نهاية القائمة.');
  }

  /* ---------- briefing and summaries ---------- */
  function briefing() {
    const c = window.App.counts();
    const u = c.urgent;
    const parts = CO_ORDER.filter(co => u[co]).map(co => u[co] + L(' for ' + D.companies[co].short, ' ل' + coName(co)));
    const list = parts.length > 1 ? parts.slice(0, -1).join(L(', ', '، ')) + L(' and ', ' و') + parts[parts.length - 1] : parts[0] || '';
    window.App.nav('urgent', { co: 'all', ch: 'all' });
    if (!u.all) { ctx.pending = null; return say('You have ' + c.total + " items today and nothing urgent. I'll keep watching.", 'عندك ' + c.total + ' رسالة اليوم ولا شيء عاجل.'); }
    const firstCo = CO_ORDER.find(co => u[co]);
    ctx.pending = { type: 'startCo', co: firstCo };
    return reply([
      seg(L('You have ' + c.total + ' items today. ' + u.all + ' are urgent: ' + list + '.',
        'عندك ' + c.total + ' رسالة اليوم. ' + u.all + ' منها عاجلة: ' + list + '.')),
      seg(L(c.approvals + ' replies are drafted and waiting for your OK.', 'و' + c.approvals + ' ردود جاهزة بانتظار موافقتك.')),
      seg(L('Shall I start with ' + D.companies[firstCo].short + '?', 'نبدأ ب' + coName(firstCo) + '؟'))
    ], { listen: true });
  }

  function summarise(co) {
    const c = window.App.counts();
    const top = window.App.urgent(co, 'all')[0];
    ctx.pending = top ? { type: 'startCo', co } : null;
    return reply([
      seg(L(D.companies[co].name + ' today: ' + c.byCo[co] + ' items, ' + c.urgent[co] + ' urgent, ' + c.apprByCo[co] + ' replies waiting for your OK.',
        coName(co) + ' اليوم: ' + c.byCo[co] + ' رسالة، ' + c.urgent[co] + ' عاجلة، و' + c.apprByCo[co] + ' ردود بانتظار موافقتك.')),
      ...(top ? lineFor(top, L('The most urgent', 'الأكثر إلحاحاً')) : []),
      top ? seg(L('Shall I go through the urgent ones?', 'نراجع الأمور العاجلة؟')) : null
    ], { listen: !!top });
  }

  function schedule() {
    const a = window.App.agenda();
    const upcoming = a.filter(e => !e.past);
    if (!upcoming.length) return say('Your calendar is clear for the rest of today.', 'لا مواعيد أخرى اليوم.');
    const e = upcoming[0];
    const after = upcoming[1];
    return say('Your next meeting is at ' + e.at + ': ' + e.title + ', ' + e.where + '.' + (after ? ' After that, ' + after.title + ' at ' + after.at + '.' : ''),
      'موعدك القادم الساعة ' + e.at + ': ' + e.title + '.');
  }

  function parseTime(t) {
    const m = t.match(/\bat (\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/) || t.match(/الساعة (\d{1,2})/);
    if (m) {
      let h = +m[1];
      const min = m[2] || '00';
      const ap = (m[3] || '').replace(/\./g, '');
      if (!ap && h >= 1 && h <= 7) h += 12;
      if (ap === 'pm' && h < 12) h += 12;
      if (ap === 'am' && h === 12) h = 0;
      const h12 = ((h + 11) % 12) + 1;
      return h12 + ':' + min + (h >= 12 ? ' pm' : ' am');
    }
    if (/in an hour|in one hour|بعد ساعة/.test(t)) return 'in an hour';
    if (/tomorrow|بكرة|غدا|غداً/.test(t)) return 'tomorrow at 9:00 am';
    if (/later|بعدين|لاحقا/.test(t)) return 'in two hours';
    return null;
  }

  /* ---------- the main entry ---------- */
  function handle(raw) {
    const t = norm(raw);
    if (!t) return say("Sorry, I didn't catch that.", 'عذراً، لم أسمع جيداً.');
    const p = ctx.pending;

    if (RX.stop.test(t)) { ctx.pending = null; return say('Okay.', 'حاضر.'); }

    // Words dictated for a reply
    if (p && p.type === 'dictate') {
      ctx.pending = null;
      if (RX.no.test(t) && t.split(' ').length <= 2) return say('Okay, I left the reply as it was.', 'حاضر، تركت الرد كما هو.');
      const text = raw.trim().charAt(0).toUpperCase() + raw.trim().slice(1);
      window.App.setDraft(p.id, /[.!?؟]$/.test(text) ? text : text + '.');
      return readDraft(p.id);
    }

    // Yes / no to the question Breya just asked
    if (p && isPlainYes(t)) return onYes(p);
    if (p && RX.no.test(t)) return onNo(p);
    if (p && RX.next.test(t)) { ctx.pending = null; return ctx.queue.length ? nextItem() : briefing(); }

    if (RX.help.test(t)) {
      ctx.pending = null;
      return say('I can brief you on your day, show urgent items by company or channel, read messages and my drafts, send replies when you approve them, call people, and set call reminders. Try: show me BTL urgent.',
        'أستطيع أن أعطيك ملخص اليوم، وأعرض الأمور العاجلة لكل شركة، وأقرأ الرسائل والردود، وأرسل الردود بعد موافقتك، وأتصل بالناس.');
    }

    // Reply to X saying Y
    const rt = t.match(RX.replyTo);
    if (rt) {
      const it = findItemByPerson(rt[1]);
      if (!it) return say("I couldn't find " + rt[1] + ' in today\'s messages.', 'لم أجد ' + rt[1] + ' في رسائل اليوم.');
      const body = raw.replace(/^.*?\b(?:say|saying|that|tell (?:him|her|them))\b\s*/i, '').trim();
      if (!rt[2] || !body || body === raw) {
        ctx.pending = { type: 'dictate', id: it.id };
        ctx.lastId = it.id;
        window.App.focus(it.id);
        return say('What would you like to say to ' + first(it) + '?', 'ماذا تريد أن تقول ل' + firstL(it) + '؟', { listen: true });
      }
      const text = body.charAt(0).toUpperCase() + body.slice(1);
      window.App.setDraft(it.id, /[.!?]$/.test(text) ? text : text + '.');
      return readDraft(it.id);
    }

    // Reminders
    if (RX.remind.test(t)) {
      const it = findItemByPerson(t);
      const when = parseTime(t) || 'in two hours';
      if (!it) return say('Who should I remind you to call?', 'من تريد أن أذكرك بالاتصال به؟');
      window.App.remind(it.id, when);
      ctx.pending = null;
      return say('Okay. I\'ll remind you to call ' + it.from + ' ' + (/^\d/.test(when) ? 'at ' : '') + when + '. It\'s in your Urgent tab.',
        'حاضر. سأذكرك بالاتصال ب' + firstL(it) + '.');
    }

    // Call someone
    if (RX.call.test(t) && !/\bcalls\b|مكالمات/.test(t)) {
      const it = findItemByPerson(t) || (/\b(him|her|them)\b|back/.test(t) && ctx.lastId ? window.App.get(ctx.lastId) : null);
      if (it) { ctx.pending = null; window.App.startCall(it.id); return say('Calling ' + it.from + '.', 'جارٍ الاتصال ب' + firstL(it) + '.', { close: true }); }
      if (!findCo(t) && !findCh(t)) return say("Who should I call? Say a name, like: call Omar.", 'بمن أتصل؟ قل الاسم، مثل: اتصل بعمر.');
    }

    // Approve / send a reply
    if (RX.approve.test(t) && !RX.show.test(t)) {
      const it = findItemByPerson(t) || (ctx.lastId ? window.App.get(ctx.lastId) : null);
      if (it && it.draft && it.status === 'needs') return readDraft(it.id);
    }

    // Approvals list
    if (RX.approvals.test(t)) {
      const list = window.App.approvals();
      window.App.nav('approvals');
      if (!list.length) return say('Nothing is waiting for your approval.', 'لا شيء بانتظار موافقتك.');
      ctx.queue = list.map(i => i.id); ctx.pos = 0;
      ctx.pending = { type: 'readDraft', id: list[0].id };
      return say(list.length + ' replies are waiting for your approval. The first is to ' + list[0].from + '. Shall I read it?',
        list.length + ' ردود بانتظار موافقتك. الأول إلى ' + firstL(list[0]) + '. أقرأه؟', { listen: true });
    }

    const co = findCo(t);
    const ch = findCh(t);

    if (!co && !ch && RX.brief.test(t) && !RX.inbox.test(t)) return briefing();

    // Read messages: "read my WhatsApp", "read the BTL ones"
    if (RX.read.test(t) && (co || ch)) {
      const urgentOnly = window.App.urgent(co || 'all', ch || 'all');
      const list = urgentOnly.length ? urgentOnly : window.App.needs(co || 'all', ch || 'all');
      window.App.nav(urgentOnly.length ? 'urgent' : 'inbox', { co: co || 'all', ch: ch || 'all', st: 'needs' });
      if (!list.length) return say('Nothing there needs you.', 'لا شيء هنا يحتاجك.');
      ctx.queue = list.map(i => i.id); ctx.pos = 0;
      const r = readItem(ctx.queue[0], L('First', 'أولاً'));
      return reply([seg(L(list.length + (urgentOnly.length ? ' urgent' : '') + (list.length === 1 ? ' item.' : ' items.'), list.length + ' رسائل.')), ...r.segs], { listen: true });
    }
    if (RX.read.test(t) && ctx.lastId) {
      const it = window.App.get(ctx.lastId);
      if (it && it.draft && /draft|reply|رد/.test(t)) return readDraft(it.id);
      if (it) return readItem(it.id);
    }

    if (RX.next.test(t) && ctx.queue.length) return nextItem();

    // Summaries of one company
    if (co && RX.summarise.test(t) && !RX.show.test(t)) return summarise(co);

    if (RX.schedule.test(t)) return schedule();

    if (RX.howMany.test(t)) {
      const c = window.App.counts();
      if (ch) {
        const n = window.App.needs(co || 'all', ch).length, u = window.App.urgent(co || 'all', ch).length;
        return say((co ? D.companies[co].short + ' has ' : 'You have ') + n + ' ' + chName(ch) + (n === 1 ? ' item' : ' items') + ' that need you, ' + u + ' urgent.',
          'عندك ' + n + ' رسائل تحتاجك، ' + u + ' منها عاجلة.');
      }
      if (co) return say(D.companies[co].short + ' has ' + c.byCo[co] + ' items today, ' + c.urgent[co] + ' urgent.', coName(co) + ' لديها ' + c.byCo[co] + ' رسالة اليوم، ' + c.urgent[co] + ' عاجلة.');
      return say('You have ' + c.total + ' items today: ' + c.needs + ' need you, ' + c.urgent.all + ' of them urgent.', 'عندك ' + c.total + ' رسالة اليوم، ' + c.urgent.all + ' منها عاجلة.');
    }

    // Show / filter
    if (co || ch || RX.urgent.test(t) || RX.inbox.test(t) || (RX.show.test(t) && RX.today.test(t))) {
      if (RX.today.test(t) && !co && !ch && !RX.urgent.test(t)) { window.App.nav('today'); return say("Here's your day.", 'هذا يومك.'); }
      const wantUrgent = RX.urgent.test(t) || (!RX.inbox.test(t) && window.App.urgent(co || 'all', ch || 'all').length > 0);
      if (wantUrgent) {
        const list = window.App.urgent(co || 'all', ch || 'all');
        window.App.nav('urgent', { co: co || 'all', ch: ch || 'all' });
        const label = (co ? D.companies[co].short + ' has ' : 'You have ') + list.length + ' urgent' + (ch ? ' ' + chName(ch) : '') + (list.length === 1 ? ' item' : ' items');
        if (!list.length) { ctx.pending = null; return say(label + '.', 'لا يوجد شيء عاجل هنا.'); }
        ctx.queue = list.map(i => i.id); ctx.pos = -1;
        ctx.pending = { type: 'readQueue' };
        return say(label + '. Shall I read them to you?', (co ? coName(co) + ' لديها ' : 'عندك ') + list.length + ' أمور عاجلة. أقرأها لك؟', { listen: true });
      }
      const list = window.App.needs(co || 'all', ch || 'all');
      window.App.nav('inbox', { co: co || 'all', ch: ch || 'all', st: 'needs' });
      ctx.queue = list.map(i => i.id); ctx.pos = -1;
      ctx.pending = list.length ? { type: 'readQueue' } : null;
      return say('Here are ' + list.length + (co ? ' ' + D.companies[co].short : '') + (ch ? ' ' + chName(ch) : '') + ' items that need you. Shall I read them?',
        'هذه ' + list.length + ' رسائل تحتاجك. أقرأها؟', { listen: list.length > 0 });
    }

    if (RX.brief.test(t)) return briefing();

    if (RX.hello.test(t)) {
      const c = window.App.counts();
      ctx.pending = { type: 'brief' };
      return say(window.App.greeting() + ', sir. You have ' + c.urgent.all + ' urgent items. Shall we start the briefing?',
        window.App.greetingAr() + ' يا أستاذ أحمد. عندك ' + c.urgent.all + ' أمور عاجلة. نبدأ الملخص؟', { listen: true });
    }

    if (RX.thanks.test(t)) { ctx.pending = null; return say("You're welcome, sir.", 'العفو يا أستاذ أحمد.'); }

    if (p && RX.read.test(t)) return onYes(p);

    return say("Sorry, I can't do that in this prototype yet. You can say: start my briefing, show me BTL urgent, read my WhatsApp, or call Omar.",
      'عذراً، لا أستطيع ذلك في هذه النسخة التجريبية. جرّب: ابدأ الملخص، أو اعرض العاجل لبي تي إل، أو اتصل بعمر.', { suggest: true });
  }

  function isPlainYes(t) {
    if (!RX.yes.test(t)) return false;
    const rest = t.replace(RX.yes, '').trim();
    if (!rest) return true;
    if (rest.split(' ').length > 4) return false;
    return !findCo(rest) && !RX.call.test(rest) && !findItemByPerson(rest) && !RX.show.test(rest);
  }

  const chName = ch => ({ wa: 'WhatsApp', email: 'email', calls: 'call' }[ch] || '');

  function onYes(p) {
    ctx.pending = null;
    switch (p.type) {
      case 'brief': return briefing();
      case 'startCo': return startCompany(p.co);
      case 'readQueue': ctx.pos = 0; return readItem(ctx.queue[0], L('First', 'أولاً'));
      case 'readDraft': return readDraft(p.id);
      case 'send': return send(p.id);
      case 'call': { const it = window.App.get(p.id); window.App.startCall(p.id); return say('Calling ' + (it ? it.from : '') + '.', 'جارٍ الاتصال' + (it ? ' ب' + firstL(it) : '') + '.', { close: true }); }
      case 'next': return nextItem();
      default: return say('Okay.', 'حاضر.');
    }
  }

  function onNo(p) {
    ctx.pending = null;
    if (p.type === 'readDraft' || p.type === 'send') {
      ctx.pending = { type: 'next' };
      return say("Okay, I'll keep it in Approvals. Shall I go to the next one?", 'حاضر، سأبقيه في الموافقات. ننتقل للتالي؟', { listen: true });
    }
    if (p.type === 'call') {
      const it = window.App.get(p.id);
      if (it) window.App.remind(it.id, 'in two hours', true);
      ctx.pending = { type: 'next' };
      return say("Okay, I'll remind you in two hours. Next one?", 'حاضر، سأذكرك بعد ساعتين. التالي؟', { listen: true });
    }
    return say("Okay. Tap me when you need me.", 'حاضر. أنا هنا متى احتجتني.');
  }

  function greet() {
    const c = window.App.counts();
    ctx.pending = { type: 'brief' };
    return reply([
      seg(L(window.App.greeting() + ', sir.', window.App.greetingAr() + ' يا أستاذ أحمد.')),
      seg(L('Shall we start the briefing?', 'نبدأ الملخص؟'))
    ], { listen: true, counts: c });
  }

  function reset() { ctx.pending = null; ctx.queue = []; ctx.pos = -1; ctx.lastId = null; }

  return { handle, greet, reset, ctx, _findCo: findCo, _norm: norm };
})();
