/* Breya prototype: screens, filters, actions and the voice loop. */
(() => {
  const D = window.BREYA_DATA;
  const CO = D.companies;
  const CO_ORDER = ['btl', 'okz', 'san'];
  const KEY = 'breya.proto.v1';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- icons ---------- */
  const P = {
    today: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    urgent: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/>',
    approvals: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
    wa: '<path d="M4 20.5 5.3 16A8.5 8.5 0 1 1 8.6 19z"/><path d="M9 8.6c0 3.4 2.9 6.3 6.3 6.3l1.1-1.6-2-1-1 .8a5 5 0 0 1-2.6-2.6l.8-1-1-2z"/>',
    call: '<path d="M5 4h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.3 6.3l1.4-2.2L20 15.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
    missed: '<path d="M5 4h3.5l1.7 4.3-2.2 1.4a11 11 0 0 0 6.3 6.3l1.4-2.2L20 15.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/><path d="m15 3 6 6M21 3l-6 6"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    send: '<path d="M4 12 20 4l-6 16-3-7z"/><path d="m11 13 9-9"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    mute: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M4 4l16 16"/>',
    speaker: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    keypad: '<circle cx="6" cy="6" r="1.3"/><circle cx="12" cy="6" r="1.3"/><circle cx="18" cy="6" r="1.3"/><circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/><circle cx="12" cy="18" r="1.3"/>'
  };
  const ic = (n, fill) => '<svg viewBox="0 0 24 24" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[n] + '</svg>';
  const CH = { email: ['Email', 'email'], wa: ['WhatsApp', 'wa'], call: ['Call', 'call'], missed: ['Missed call', 'missed'] };

  /* ---------- state ---------- */
  const base = JSON.parse(JSON.stringify(D.items));
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { saved = {}; }
  const prefs = Object.assign({ lang: 'en', speak: true, rate: 1, auto: true, started: false, engine: 'cloud', voice: '' }, saved.prefs || {});
  let items = base.map(it => Object.assign(it, (saved.items || {})[it.id] || {}));
  const S = { tab: 'today', today: { co: 'all' }, urgent: { co: 'all', ch: 'all' }, inbox: { co: 'all', ch: 'all', st: 'needs', q: '' }, inboxLimit: 40 };
  const loadTime = Date.now();

  function persist() {
    const over = {};
    for (const it of items) {
      const b = D.items.find(x => x.id === it.id);
      const diff = {};
      for (const k of ['status', 'draft', 'later', 'remindAt', 'note', 'doneNote']) if (it[k] !== (b ? b[k] : undefined)) diff[k] = it[k];
      if (Object.keys(diff).length) over[it.id] = diff;
    }
    try { localStorage.setItem(KEY, JSON.stringify({ prefs, items: over })); } catch (e) {}
  }

  /* ---------- time (Dubai) ---------- */
  const TZ = 'Asia/Dubai';
  const dubaiParts = d => {
    const o = {};
    for (const p of new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d)) o[p.type] = p.value;
    return { h: +o.hour, m: +o.minute };
  };
  const nowMin = () => { const p = dubaiParts(new Date()); return p.h * 60 + p.m; };
  const hhmm = mins => { const t = ((mins % 1440) + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  function ago(it) {
    const m = it.mins + Math.floor((Date.now() - loadTime) / 60000);
    if (m < 1) return 'now';
    if (m < 60) return m + ' min';
    const at = nowMin() - m;
    return at >= 0 ? hhmm(at) : 'Yesterday';
  }
  function greeting() { const h = dubaiParts(new Date()).h; return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
  function greetingAr() { const h = dubaiParts(new Date()).h; return h < 12 ? 'صباح الخير' : 'مساء الخير'; }
  const dateLine = () => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  /* ---------- queries ---------- */
  const chOk = (it, ch) => ch === 'all' || (ch === 'calls' ? (it.ch === 'call' || it.ch === 'missed') : it.ch === ch);
  const coOk = (it, co) => co === 'all' || it.co === co;
  const urgentList = (co = 'all', ch = 'all') => items.filter(i => i.urgent && i.status === 'needs' && !i.later && coOk(i, co) && chOk(i, ch))
    .sort((a, b) => (a.rank - b.rank) || (CO_ORDER.indexOf(a.co) - CO_ORDER.indexOf(b.co)));
  const needsList = (co = 'all', ch = 'all') => items.filter(i => i.status === 'needs' && coOk(i, co) && chOk(i, ch))
    .sort((a, b) => ((b.urgent && !b.later) - (a.urgent && !a.later)) || (a.urgent && b.urgent ? a.rank - b.rank : a.mins - b.mins));
  const approvals = () => items.filter(i => i.status === 'needs' && i.draft).sort((a, b) => (b.urgent - a.urgent) || (a.rank || 9) - (b.rank || 9) || a.mins - b.mins);
  function counts() {
    const c = { total: items.length, needs: 0, waiting: 0, done: 0, urgent: { all: 0 }, byCo: {}, needsByCo: {}, apprByCo: {}, approvals: 0 };
    for (const co of CO_ORDER) { c.urgent[co] = 0; c.byCo[co] = 0; c.needsByCo[co] = 0; c.apprByCo[co] = 0; }
    for (const i of items) {
      c[i.status]++;
      c.byCo[i.co]++;
      if (i.status === 'needs') {
        c.needsByCo[i.co]++;
        if (i.urgent && !i.later) { c.urgent.all++; c.urgent[i.co]++; }
        if (i.draft) { c.approvals++; c.apprByCo[i.co]++; }
      }
    }
    return c;
  }
  const get = id => items.find(i => i.id === id);

  /* ---------- pieces ---------- */
  const initials = n => n.split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '·';
  const coStyle = co => '--c:' + CO[co].color;

  function chipsCompany(scope, sel, countFn) {
    const all = countFn('all');
    let h = '<button class="chip" data-act="fco" data-scope="' + scope + '" data-v="all" aria-pressed="' + (sel === 'all') + '">All <span class="n">' + all + '</span></button>';
    for (const co of CO_ORDER) h += '<button class="chip co" style="' + coStyle(co) + '" data-act="fco" data-scope="' + scope + '" data-v="' + co + '" aria-pressed="' + (sel === co) + '"><i class="dot"></i>' + CO[co].name + ' <span class="n">' + countFn(co) + '</span></button>';
    return '<div class="chips" role="group" aria-label="Company">' + h + '</div>';
  }
  function chipsChannel(scope, sel, countFn) {
    const opts = [['all', 'All channels'], ['email', 'Email'], ['wa', 'WhatsApp'], ['calls', 'Calls']];
    return '<div class="chips" role="group" aria-label="Channel">' + opts.map(([v, l]) =>
      '<button class="chip" data-act="fch" data-scope="' + scope + '" data-v="' + v + '" aria-pressed="' + (sel === v) + '">' + (v !== 'all' ? ic(v === 'calls' ? 'call' : v) : '') + l + ' <span class="n">' + countFn(v) + '</span></button>').join('') + '</div>';
  }

  function card(it, i = 0) {
    const [chLabel, chIc] = CH[it.ch];
    let acts = '';
    if (it.status === 'needs') {
      if (it.ch === 'call' || it.ch === 'missed') {
        acts = '<button class="btn call" data-act="call" data-id="' + it.id + '">' + ic('call') + (it.ch === 'missed' ? 'Call back' : 'Call now') + '</button>' +
          '<button class="btn" data-act="remind" data-id="' + it.id + '">' + ic('clock') + 'Remind me</button>' +
          (it.ch === 'missed' ? '<button class="btn ghost" data-act="message" data-id="' + it.id + '">Message</button>' : '<button class="btn ghost" data-act="done" data-id="' + it.id + '">Done</button>');
      } else if (it.draft) {
        acts = '<button class="btn primary" data-act="approve" data-id="' + it.id + '">' + ic('send') + (it.ch === 'wa' ? 'Send reply' : 'Approve & send') + '</button>' +
          '<button class="btn" data-act="edit" data-id="' + it.id + '">' + ic('edit') + 'Edit</button>' +
          '<button class="btn ghost" data-act="later" data-id="' + it.id + '">Later</button>';
      } else {
        acts = '<button class="btn" data-act="edit" data-id="' + it.id + '">' + ic('edit') + 'Reply</button><button class="btn ghost" data-act="done" data-id="' + it.id + '">Mark done</button>';
      }
    }
    const draftLang = it.draft_lang === 'ar' ? ' dir="rtl" class="ar"' : '';
    return '<article class="card" style="' + coStyle(it.co) + ';--i:' + Math.min(i, 5) + '" data-open="' + it.id + '" id="c-' + it.id + '">' +
      '<div class="ctop"><span class="coname"><i></i>' + esc(CO[it.co].name) + '</span><span class="chan">' + ic(chIc) + chLabel + '</span><time>' + ago(it) + '</time></div>' +
      '<h3>' + esc(it.from) + (it.org ? ' <span class="org">· ' + esc(it.org) + '</span>' : '') + '</h3>' +
      '<p class="need">' + esc(it.need) + '</p>' +
      (it.urgent && it.why ? '<span class="why">' + ic('flag') + esc(it.why) + '</span>' : '') +
      (it.remindAt ? '<span class="tag later">' + ic('clock') + 'Reminder ' + esc(it.remindAt) + '</span>' : '') +
      (it.later ? '<span class="tag later">Later</span>' : '') +
      (it.draft && it.status === 'needs' ? '<div class="draft"><label><span class="orb"></span>Breya\'s draft</label><p' + draftLang + '>' + esc(it.draft) + '</p></div>' : '') +
      (it.status !== 'needs' ? '<span class="tag">' + ic('check') + esc(it.doneNote || (it.status === 'done' ? 'Done' : 'Waiting on others')) + '</span>' : '') +
      (acts ? '<div class="acts">' + acts + '</div>' : '') + '</article>';
  }

  function row(it) {
    const [, chIc] = CH[it.ch];
    const st = it.status === 'needs' ? (it.urgent && !it.later ? '<span class="u">Urgent · </span>' : '') + esc(it.need) : esc(it.doneNote || it.need);
    return '<div class="row" role="button" tabindex="0" data-open="' + it.id + '" id="c-' + it.id + '" style="' + coStyle(it.co) + '">' +
      '<span class="av">' + esc(initials(it.from)) + '</span><span class="rmain"><span class="r1"><b>' + esc(it.from) + '</b><time>' + ago(it) + '</time></span>' +
      '<span class="r2">' + ic(chIc) + '<span>' + esc(it.title) + '</span></span><span class="r3">' + st + '</span></span></div>';
  }

  /* ---------- views ---------- */
  function viewToday() {
    const c = counts();
    const f = S.today;
    const list = needsList(f.co, 'all');
    const show = list.slice(0, 8);
    const nm = nowMin();
    let nextSet = false;
    const ag = D.agenda.map(e => {
      const [h, m] = e.at.split(':').map(Number);
      const past = h * 60 + m + 45 < nm;
      const next = !past && !nextSet; if (next) nextSet = true;
      return '<div class="ev' + (past ? ' past' : '') + (next ? ' next' : '') + '" style="' + coStyle(e.co) + '"><b>' + e.at + '</b><span>' + esc(e.title) + '</span><small><i></i>' + esc(e.where) + '</small></div>';
    }).join('');
    return '<p class="eyebrow">' + greeting() + ', Ahmad · ' + dateLine() + '</p>' +
      '<h1 class="hl"><span class="grad">' + c.total + ' items</span> today, <span class="u">' + c.urgent.all + ' urgent</span>.</h1>' +
      '<p class="sub">' + c.needs + ' need you · ' + c.waiting + ' waiting on others · ' + c.done + ' done</p>' +
      '<button class="askbar" data-act="voice"><span>Speak or type to Breya…</span><span class="mic">' + ic('mic') + '</span></button>' +
      '<div class="chips">' + ['Start my briefing', 'Show me BTL urgent', 'Read my WhatsApp', 'What\'s my next meeting?', 'Remind me to call Omar at 4'].map(s =>
        '<button class="chip say" data-act="say" data-v="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>' +
      '<div class="sec"><h2>On your calendar</h2><span class="meta">Dubai time</span></div><div class="agenda">' + ag + '</div>' +
      '<div class="sec"><h2>Needs you</h2><span class="meta">' + list.length + ' items</span></div>' +
      '<div class="filters">' + chipsCompany('today', f.co, co => needsList(co, 'all').length) + '</div><div class="list" style="margin-top:14px">' +
      (show.length ? show.map(card).join('') : empty('Nothing needs you here.')) + '</div>' +
      (list.length > show.length ? '<button class="more" data-act="seeall">See all ' + list.length + ' in Inbox</button>' : '');
  }

  function viewUrgent() {
    const f = S.urgent;
    const list = urgentList(f.co, f.ch);
    const total = urgentList().length;
    return '<h1 class="page-h">Urgent</h1><p class="sub">' + total + ' items need you today, across email, WhatsApp and calls. Sorted by deadline.</p>' +
      '<div class="filters">' + chipsCompany('urgent', f.co, co => urgentList(co, f.ch).length) + chipsChannel('urgent', f.ch, ch => urgentList(f.co, ch).length) + '</div>' +
      '<div class="list" style="margin-top:16px">' + (list.length ? list.map(card).join('') : empty(total ? 'Nothing urgent with these filters.' : 'All urgent items are handled. Well done.')) + '</div>';
  }

  function inboxList() {
    const f = S.inbox;
    const q = f.q.trim().toLowerCase();
    return items.filter(i => i.status === f.st && coOk(i, f.co) && chOk(i, f.ch) &&
      (!q || (i.from + ' ' + i.title + ' ' + i.need + ' ' + (i.org || '')).toLowerCase().includes(q)))
      .sort((a, b) => f.st === 'needs' ? ((b.urgent && !b.later) - (a.urgent && !a.later)) || a.mins - b.mins : a.mins - b.mins);
  }
  function viewInbox() {
    const f = S.inbox;
    const c = counts();
    const list = inboxList();
    const st = [['needs', 'Needs you', c.needs], ['waiting', 'Waiting', c.waiting], ['done', 'Done today', c.done]];
    const cnt = (co, ch) => items.filter(i => i.status === f.st && coOk(i, co) && chOk(i, ch)).length;
    return '<h1 class="page-h">Inbox</h1><p class="sub">Every email, WhatsApp message and call from your three companies: ' + c.total + ' today.</p>' +
      '<label class="search">' + ic('search') + '<input id="q" type="search" placeholder="Search people or subjects" value="' + esc(f.q) + '" autocomplete="off"></label>' +
      '<div class="seg three">' + st.map(([v, l, n]) => '<button data-act="fst" data-v="' + v + '" aria-pressed="' + (f.st === v) + '">' + l + ' · ' + n + '</button>').join('') + '</div>' +
      '<div class="filters">' + chipsCompany('inbox', f.co, co => cnt(co, f.ch)) + chipsChannel('inbox', f.ch, ch => cnt(f.co, ch)) + '</div>' +
      '<div class="list" id="ilist">' + (list.length ? list.slice(0, S.inboxLimit).map(row).join('') : empty('No items match.')) + '</div>' +
      (list.length > S.inboxLimit ? '<button class="more" data-act="inboxmore">Show ' + Math.min(40, list.length - S.inboxLimit) + ' more</button>' : '');
  }

  function viewApprovals() {
    const list = approvals();
    return '<h1 class="page-h">Approvals</h1><p class="sub">Replies Breya drafted. Nothing is sent until you approve it.</p>' +
      '<div class="list" style="margin-top:16px">' + (list.length ? list.map(card).join('') : empty('Nothing is waiting for your approval.')) + '</div>';
  }

  const empty = t => '<div class="empty"><span class="orb"></span>' + esc(t) + '</div>';

  function render(keepScroll) {
    const y = window.scrollY;
    const v = { today: viewToday, urgent: viewUrgent, inbox: viewInbox, approvals: viewApprovals }[S.tab]();
    $('#view').innerHTML = v;
    const c = counts();
    for (const b of document.querySelectorAll('.dock .tab')) b.setAttribute('aria-current', b.dataset.v === S.tab ? 'page' : 'false');
    const bu = $('#b-urgent'), ba = $('#b-appr');
    bu.textContent = c.urgent.all; bu.hidden = !c.urgent.all;
    ba.textContent = c.approvals; ba.hidden = !c.approvals;
    if (keepScroll) window.scrollTo(0, y);
    const q = $('#q');
    if (q) q.addEventListener('input', () => { S.inbox.q = q.value; S.inboxLimit = 40; const l = $('#ilist'); const list = inboxList(); l.innerHTML = list.length ? list.slice(0, S.inboxLimit).map(row).join('') : empty('No items match.'); });
  }

  function go(tab, filters) {
    if (filters && S[tab]) Object.assign(S[tab], filters);
    const changed = S.tab !== tab;
    S.tab = tab;
    if (tab === 'inbox') S.inboxLimit = 40;
    render();
    if (changed || filters) window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  /* ---------- toast ---------- */
  let toastT;
  function toast(msg, small) {
    const t = $('#toast');
    t.innerHTML = esc(msg) + (small ? '<small>' + esc(small) + '</small>' : '');
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), 3200);
  }

  /* ---------- actions ---------- */
  function approve(id, fromVoice) {
    const it = get(id);
    if (!it) return;
    it.status = 'done';
    it.later = false;
    it.doneNote = it.ch === 'wa' ? 'Reply sent on WhatsApp' : 'Approved and sent';
    persist();
    render(true);
    toast(it.ch === 'wa' ? 'Reply sent to ' + it.from.split(' ')[0] : 'Sent from ' + CO[it.co].mailbox, 'Prototype: nothing really leaves the app.');
    if (!fromVoice) closeSheet();
  }
  function setDraft(id, text) { const it = get(id); if (!it) return; it.draft = text; if (!it.draft_lang || /[a-z]/i.test(text)) { it.draft_lang = /[؀-ۿ]/.test(text) ? 'ar' : 'en'; } persist(); render(true); }
  function later(id) { const it = get(id); it.later = true; persist(); render(true); toast('Moved to later', 'Breya will bring it back in 2 hours.'); closeSheet(); }
  function markDone(id, note) { const it = get(id); it.status = 'done'; it.doneNote = note || 'Marked done'; persist(); render(true); closeSheet(); }
  function remind(id, when, silent) {
    const it = get(id); if (!it) return;
    it.remindAt = when; it.urgent = true; it.rank = it.rank || 9;
    if (it.ch !== 'missed') it.ch = 'call';
    if (it.status !== 'needs') it.status = 'needs';
    persist(); render(true);
    if (!silent) toast('Reminder set: call ' + it.from.split(' ')[0] + ' ' + (/^\d/.test(when) ? 'at ' : '') + when, 'It sits in your Urgent tab.');
  }
  function focusItem(id) {
    const it = get(id); if (!it) return;
    const el = document.getElementById('c-' + id);
    if (!el) {
      if (S.tab === 'urgent' && it.urgent) { S.urgent = { co: it.co, ch: 'all' }; render(); }
      else if (S.tab === 'approvals' && it.draft) render();
      else { S.tab = it.urgent && it.status === 'needs' ? 'urgent' : 'inbox'; if (S.tab === 'urgent') S.urgent = { co: it.co, ch: 'all' }; else Object.assign(S.inbox, { co: it.co, ch: 'all', st: it.status, q: '' }); render(); }
    }
    const e2 = document.getElementById('c-' + id);
    document.querySelectorAll('.focus').forEach(x => x.classList.remove('focus'));
    if (e2) { e2.classList.add('focus'); e2.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }

  /* ---------- sheets ---------- */
  function openSheet(html, onMount) {
    closeSheet(true);
    const s = document.createElement('div');
    s.className = 'sheet'; s.id = 'sheet';
    s.innerHTML = '<div class="scrim" data-act="close-sheet"></div><div class="panel" role="dialog" aria-modal="true"><div class="grab"></div>' + html + '</div>';
    document.body.appendChild(s);
    if (onMount) onMount(s);
  }
  function closeSheet() { const s = $('#sheet'); if (s) s.remove(); }

  function openItem(id) {
    const it = get(id); if (!it) return;
    const [chLabel, chIc] = CH[it.ch];
    const isCall = it.ch === 'call' || it.ch === 'missed';
    let acts = '';
    if (it.status === 'needs') {
      if (isCall) acts = '<button class="btn call wide" data-act="call" data-id="' + id + '">' + ic('call') + (it.ch === 'missed' ? 'Call back' : 'Call now') + '</button><div class="acts"><button class="btn" data-act="remind" data-id="' + id + '">' + ic('clock') + 'Remind me</button><button class="btn" data-act="message" data-id="' + id + '">Send a message</button><button class="btn ghost" data-act="done" data-id="' + id + '">Done</button></div>';
      else if (it.draft) acts = '<button class="btn primary wide" data-act="approve" data-id="' + id + '">' + ic('send') + (it.ch === 'wa' ? 'Send reply on WhatsApp' : 'Approve & send') + '</button><div class="acts"><button class="btn" data-act="edit" data-id="' + id + '">' + ic('edit') + 'Edit</button><button class="btn" data-act="later" data-id="' + id + '">Later</button><button class="btn ghost danger" data-act="decline" data-id="' + id + '">Decline</button></div>';
      else acts = '<button class="btn primary wide" data-act="edit" data-id="' + id + '">' + ic('edit') + 'Reply</button><div class="acts"><button class="btn ghost" data-act="done" data-id="' + id + '">Mark done</button></div>';
    }
    const bodyDir = /[؀-ۿ]/.test(it.body || '') ? ' dir="rtl" class="ar"' : '';
    const draftDir = it.draft_lang === 'ar' ? ' dir="rtl" class="ar"' : '';
    openSheet(
      '<div class="ctop" style="' + coStyle(it.co) + '"><span class="coname"><i></i>' + esc(CO[it.co].name) + '</span><span class="chan">' + ic(chIc) + chLabel + '</span><time>' + ago(it) + '</time></div>' +
      '<h2>' + esc(it.from) + '</h2><p class="lead">' + esc(it.org || '') + (it.phone ? ' · ' + esc(it.phone) : '') + '</p>' +
      '<div class="box breya"><label><span class="orb"></span>Breya\'s summary</label><p>' + esc(it.need) + (it.urgent && it.why ? ' <span class="u">Urgent: ' + esc(it.why) + '.</span>' : '') + (isCall || it.ch !== 'email' && it.ch !== 'wa' ? '' : '') + '</p></div>' +
      (it.last ? '<div class="box"><label>Last conversation</label><p>' + esc(it.last) + '</p></div>' : '') +
      (it.body ? '<div class="box"><label>' + (it.ch === 'wa' ? 'WhatsApp message' : 'Email') + '</label><p' + bodyDir + '>' + esc(it.body) + '</p></div>' : '<div class="box"><label>Subject</label><p>' + esc(it.title) + '</p></div>') +
      (it.draft && it.status === 'needs' ? '<div class="box breya"><label><span class="orb"></span>Breya\'s draft reply</label><p' + draftDir + '>' + esc(it.draft) + '</p>' + (it.draft_en ? '<p style="margin-top:8px;color:var(--ink3);font-size:13px">In English: ' + esc(it.draft_en) + '</p>' : '') + '</div>' : '') +
      (it.status !== 'needs' ? '<div class="box"><label>Status</label><p>' + esc(it.doneNote || (it.status === 'waiting' ? 'Waiting on others' : 'Done')) + '</p></div>' : '') +
      '<div style="margin-top:16px">' + acts + '</div>');
  }

  let dictRec = null;
  function openEdit(id, fresh) {
    const it = get(id); if (!it) return;
    const text = fresh ? (it.ch === 'missed' ? 'Sorry I missed your call, ' + it.from.split(' ')[0] + '. I will call you back shortly.' : '') : (it.draft || '');
    openSheet('<h2>' + (it.draft ? 'Edit reply' : 'Reply') + ' to ' + esc(it.from.split(' ')[0]) + '</h2><p class="lead">' + (it.ch === 'wa' || it.ch === 'missed' ? 'Sends on WhatsApp' : 'Sends from ' + esc(CO[it.co].mailbox)) + ' when you approve it.</p>' +
      '<textarea class="edit" id="edtext"' + (/[؀-ۿ]/.test(text) ? ' dir="rtl"' : '') + '>' + esc(text) + '</textarea>' +
      '<div class="acts"><button class="btn" id="dict">' + ic('mic') + 'Dictate</button><button class="btn" data-act="savedraft" data-id="' + id + '">Save draft</button></div>' +
      '<button class="btn primary wide" style="margin-top:12px" data-act="sendedit" data-id="' + id + '">' + ic('send') + 'Approve & send</button>', s => {
      const ta = $('#edtext', s);
      $('#dict', s).addEventListener('click', () => {
        if (!Voice.canListen) { toast('Dictation needs Chrome', 'Open this link in Chrome to use the microphone.'); return; }
        const b = $('#dict', s);
        if (Voice.isListening()) { Voice.finish(); return; }
        Voice.stopSpeaking();
        const before = ta.value.trim();
        b.innerHTML = ic('mic') + 'Listening… tap to stop';
        dictRec = Voice.listen({ lang: prefs.lang === 'ar' ? 'ar-AE' : 'en-US',
          onInterim: t => { ta.value = (before ? before + ' ' : '') + t; },
          onError: e => toast(micError(e)),
          onEnd: () => { b.innerHTML = ic('mic') + 'Dictate'; } });
      });
    });
  }

  function openRemind(id) {
    const it = get(id);
    const opts = ['in an hour', 'at 4:00 pm', 'at 6:00 pm', 'tomorrow at 9:00 am'];
    openSheet('<h2>Remind me to call ' + esc(it.from.split(' ')[0]) + '</h2><p class="lead">The reminder appears in Urgent with a Call now button.</p>' +
      opts.map(o => '<button class="btn wide" style="margin-top:8px;justify-content:flex-start" data-act="setremind" data-id="' + id + '" data-v="' + o + '">' + ic('clock') + o.charAt(0).toUpperCase() + o.slice(1) + '</button>').join(''));
  }

  function voiceBlock() {
    const st = Voice.cloudStatus();
    const cloudOn = prefs.engine !== 'phone';
    const chosen = st.voices.some(v => v.key === prefs.voice) ? prefs.voice : st.defaultVoice;
    let note;
    if (!st.server) note = 'The ElevenLabs voice is not connected yet, so Breya uses the phone\'s voice.';
    else if (!st.checked) note = 'Connecting to the ElevenLabs voice…';
    else if (st.ready) note = cloudOn ? 'ElevenLabs voice. Tap a name to hear it.' : 'Breya uses the phone\'s own voice.';
    else note = st.why === 'not_configured' ? 'The ElevenLabs voice is almost ready: its key is not added yet. Using the phone\'s voice.' : 'The ElevenLabs voice is not answering, so Breya uses the phone\'s voice.';
    const btns = (st.ready ? st.voices : []).map(v => '<button data-act="voicepick" data-v="' + esc(v.key) + '" title="' + esc(v.desc || '') + '" aria-pressed="' + (cloudOn && v.key === chosen) + '">' + esc(v.label) + '</button>').join('') +
      '<button data-act="voicepick" data-v="phone" aria-pressed="' + (!cloudOn || !st.ready) + '">Phone</button>';
    const n = (st.ready ? st.voices.length : 0) + 1;
    return '<div class="setting" id="voiceset" style="display:block"><div><b>Breya\'s voice</b><small>' + esc(note) + '</small></div>' +
      '<div class="seg" style="grid-template-columns:repeat(' + n + ',1fr)">' + btns + '</div></div>';
  }
  function refreshVoiceBlock() { const el = $('#voiceset'); if (el) el.outerHTML = voiceBlock(); }
  function speakOpts(extra) {
    return Object.assign({ rate: prefs.rate, engine: prefs.engine, voice: prefs.voice }, extra || {});
  }
  function sampleLine() {
    return [{ t: prefs.lang === 'ar' ? greetingAr() + ' يا أستاذ أحمد. أنا بريا.' : greeting() + ', sir. I am Breya.', lang: prefs.lang }];
  }

  function openSettings() {
    const st = Voice.cloudStatus();
    if (st.server && st.checked && !st.ready) Voice.initCloud();
    const sw = (k, on) => '<button class="switch" role="switch" data-act="pref" data-v="' + k + '" aria-checked="' + on + '"></button>';
    openSheet('<h2>Settings</h2><p class="lead">Ahmad Manna · BTL Promotion, Okazzi, Sanadeeg</p>' +
      '<div class="setting"><div><b>Breya speaks her replies</b><small>Turn off to read them instead</small></div>' + sw('speak', prefs.speak) + '</div>' +
      '<div class="setting"><div><b>Listen after a question</b><small>Breya opens the mic when she asks you something</small></div>' + sw('auto', prefs.auto) + '</div>' +
      '<div class="setting"><div><b>Language</b><small>What Breya listens for and speaks</small></div><div class="seg two"><button data-act="lang" data-v="en" aria-pressed="' + (prefs.lang === 'en') + '">English</button><button class="ar" data-act="lang" data-v="ar" aria-pressed="' + (prefs.lang === 'ar') + '">العربية</button></div></div>' +
      voiceBlock() +
      '<div class="setting" style="display:block"><div><b>Speaking speed</b></div><div class="seg three">' + [[0.85, 'Slower'], [1, 'Normal'], [1.15, 'Faster']].map(([v, l]) => '<button data-act="rate" data-v="' + v + '" aria-pressed="' + (prefs.rate === v) + '">' + l + '</button>').join('') + '</div></div>' +
      '<div class="acts" style="margin-top:16px"><button class="btn" data-act="testvoice">' + ic('speaker') + 'Test Breya\'s voice</button>' + (installEvt ? '<button class="btn primary" data-act="install">Install app</button>' : '') + '<button class="btn ghost danger" data-act="reset">Reset demo</button></div>' +
      '<div class="box" style="margin-top:18px"><label>About this prototype</label><p>Sample data only. Breya understands a set of requests about it. No messages are sent, and calls are simulated. Breya\'s voice comes from ElevenLabs: only the words she says are sent to make her voice.' + (Voice.canListen ? '' : ' Voice input is not available in this browser. Open the link in Chrome.') + '</p></div>' +
      '<p class="credit">Designed by <b>hamzeh<span>.ai</span></b></p>');
  }

  /* ---------- simulated call ---------- */
  let callTimer = null;
  function startCall(id) {
    const it = get(id); if (!it) return;
    closeVoice(); closeSheet(); Voice.stopSpeaking();
    const el = document.createElement('div');
    el.className = 'callscr'; el.id = 'call'; el.style.cssText = coStyle(it.co);
    el.innerHTML = '<span class="av ring">' + esc(initials(it.from)) + '</span><h2>' + esc(it.from) + '</h2><div class="who">' + esc(it.org || CO[it.co].name) + '</div>' +
      '<div class="num">' + esc(it.phone || '+971 50 000 0000') + '</div><div class="status" id="cstat">Calling…</div>' +
      '<div class="box breya reason"><label><span class="orb"></span>Why you\'re calling</label><p>' + esc(it.need) + (it.last ? ' ' + esc(it.last) : '') + '</p></div>' +
      '<div class="spacer"></div><div class="keys"><button class="k" data-act="ckey">' + '<span>' + ic('mute') + '</span>Mute</button><button class="k" data-act="ckey"><span>' + ic('keypad') + '</span>Keypad</button><button class="k" data-act="ckey"><span>' + ic('speaker') + '</span>Speaker</button></div>' +
      '<button class="end" data-act="endcall" data-id="' + id + '" aria-label="End call">' + ic('call', true) + '</button><div class="proto">Prototype: the call is simulated. The live app opens your phone\'s dialler.</div>';
    document.body.appendChild(el);
    let sec = 0;
    callTimer = setTimeout(function tick() {
      sec++;
      const st = $('#cstat');
      if (!st) return;
      $('.av', el).classList.remove('ring');
      st.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      callTimer = setTimeout(tick, 1000);
    }, 2400);
  }
  function endCall(id) {
    clearTimeout(callTimer);
    const c = $('#call'); if (c) c.remove();
    const it = get(id);
    openSheet('<h2>How did it go?</h2><p class="lead">Add a note to ' + esc(it.from) + "'s conversation. Breya uses it for follow-ups.</p>" +
      '<div class="chips" style="margin:0 0 10px;padding:0;flex-wrap:wrap">' + ['Agreed, send a follow-up', 'Call again tomorrow', 'No answer'].map(s => '<button class="chip" data-act="noteqk" data-v="' + s + '">' + s + '</button>').join('') + '</div>' +
      '<textarea class="edit" id="edtext" placeholder="Type or dictate a note" style="min-height:110px"></textarea>' +
      '<div class="acts"><button class="btn" id="dict">' + ic('mic') + 'Dictate</button></div><button class="btn primary wide" style="margin-top:12px" data-act="savenote" data-id="' + id + '">Save note</button>', s => {
      const ta = $('#edtext', s);
      $('#dict', s).addEventListener('click', () => {
        if (!Voice.canListen) { toast('Dictation needs Chrome'); return; }
        if (Voice.isListening()) { Voice.finish(); return; }
        const b = $('#dict', s); const before = ta.value.trim();
        b.innerHTML = ic('mic') + 'Listening… tap to stop';
        Voice.listen({ lang: prefs.lang === 'ar' ? 'ar-AE' : 'en-US', onInterim: t => { ta.value = (before ? before + ' ' : '') + t; }, onError: e => toast(micError(e)), onEnd: () => { b.innerHTML = ic('mic') + 'Dictate'; } });
      });
    });
  }

  /* ---------- voice panel ---------- */
  const V = { open: false, state: 'idle' };
  function micError(e) {
    if (e === 'not-allowed' || e === 'service-not-allowed') return 'Microphone is blocked. Allow it for this site in Chrome (tap the lock icon next to the address), then try again.';
    if (e === 'no-speech') return "I didn't hear anything. Tap me and try again.";
    if (e === 'network') return 'Voice needs an internet connection.';
    if (e === 'audio-capture') return 'No microphone found.';
    if (e === 'unsupported') return Voice.isSamsungBrowser ? 'Voice works in Chrome. Open this link in Chrome, or type below.' : 'Voice input is not available in this browser. Open the link in Chrome, or type below.';
    return 'Voice stopped (' + e + '). Tap me to try again.';
  }
  function setV(state, hint) {
    V.state = state;
    const orb = $('#vorb .orb');
    orb.classList.remove('listening', 'thinking', 'speaking');
    if (state !== 'idle') orb.classList.add(state);
    $('#dockorb .orb').className = 'orb' + (state !== 'idle' ? ' ' + state : '');
    const lab = { idle: 'Breya', listening: 'Listening…', thinking: 'Thinking…', speaking: 'Breya is speaking' }[state];
    const st = $('#vstate');
    st.innerHTML = '<i></i>' + lab;
    st.classList.toggle('on', state === 'listening');
    $('#vhint').textContent = hint != null ? hint : state === 'listening' ? 'Speak now. Tap the orb when you finish.' : state === 'speaking' ? 'Tap the orb to interrupt' : Voice.canListen ? 'Tap the orb to talk' : 'Type below. Voice works in Chrome.';
  }
  function bubble(kind, text, rtl) {
    const log = $('#vlog');
    const b = document.createElement('div');
    b.className = 'b ' + kind;
    if (rtl) { b.dir = 'rtl'; b.classList.add('ar'); }
    b.textContent = text;
    log.appendChild(b);
    log.scrollTop = log.scrollHeight;
  }
  function openVoice(listenNow) {
    const v = $('#voice');
    if (!V.open) { v.hidden = false; V.open = true; }
    if (!$('#vlog').children.length) bubble('note', 'Breya can brief you, filter by company, read messages and drafts, send what you approve, and call people.');
    if (listenNow) listen(); else setV('idle');
  }
  function closeVoice() {
    if (!V.open) return;
    Voice.stop(); Voice.stopSpeaking();
    $('#voice').hidden = true; V.open = false; setV('idle');
  }
  function listen() {
    Voice.stopSpeaking();
    if (!Voice.canListen) { setV('idle', micError('unsupported')); $('#vin').focus(); return; }
    $('#interim').textContent = '';
    setV('listening');
    const ok = Voice.listen({
      lang: prefs.lang === 'ar' ? 'ar-AE' : 'en-US',
      onInterim: t => { $('#interim').textContent = t; },
      onFinal: t => { $('#interim').textContent = ''; ask(t); },
      onError: e => { setV('idle', micError(e)); },
      onEnd: got => { if (!got && V.state === 'listening') setV('idle'); }
    });
    if (!ok) setV('idle');
  }
  function textOf(r) { return r.segs.map(s => s.t).join(' '); }
  async function respond(r) {
    const txt = textOf(r);
    const isAr = r.segs.length && r.segs.every(s => s.lang === 'ar');
    bubble('br', txt, isAr);
    if (r.suggest) $('#vchips').hidden = false;
    if (prefs.speak && Voice.canSpeak) {
      if (V.state !== 'speaking') setV('thinking');
      await Voice.speak(r.segs, speakOpts({ onStart: () => { if (V.state === 'thinking' || V.state === 'idle') setV('speaking'); } }));
    }
    if (V.state === 'speaking' || V.state === 'thinking') setV('idle');
    if (r.close) { setTimeout(closeVoice, 400); return; }
    if (r.listen && prefs.auto && V.open && V.state === 'idle' && Voice.canListen && prefs.speak) listen();
  }
  function ask(text) {
    if (!text || !text.trim()) return;
    if (!V.open) openVoice(false);
    bubble('me', text, /[؀-ۿ]/.test(text));
    setV('thinking');
    setTimeout(() => {
      let r;
      try { r = Brain.handle(text); } catch (e) { console.error(e); r = { segs: [{ t: 'Sorry, something went wrong. Please try again.', lang: 'en' }] }; }
      respond(r);
    }, 380);
  }

  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (!a) {
      const o = e.target.closest('[data-open]');
      if (o) openItem(o.dataset.open);
      return;
    }
    const { act, id, v, scope } = a.dataset;
    switch (act) {
      case 'tab': go(v); break;
      case 'voice': openVoice(true); break;
      case 'vorb': if (V.state === 'listening') Voice.finish(); else listen(); break;
      case 'vclose': closeVoice(); break;
      case 'say': ask(v); break;
      case 'fco': S[scope].co = v; if (scope === 'inbox') S.inboxLimit = 40; render(true); break;
      case 'fch': S[scope].ch = v; if (scope === 'inbox') S.inboxLimit = 40; render(true); break;
      case 'fst': S.inbox.st = v; S.inboxLimit = 40; render(true); break;
      case 'seeall': go('inbox', { co: S.today.co, ch: 'all', st: 'needs', q: '' }); break;
      case 'inboxmore': S.inboxLimit += 40; render(true); break;
      case 'approve': approve(id); break;
      case 'edit': openEdit(id); break;
      case 'message': openEdit(id, true); break;
      case 'later': later(id); break;
      case 'decline': markDone(id, 'Declined by you'); toast('Declined', 'Breya will not send this reply.'); break;
      case 'done': markDone(id, 'Marked done'); break;
      case 'call': startCall(id); break;
      case 'remind': openRemind(id); break;
      case 'setremind': remind(id, v); closeSheet(); break;
      case 'savedraft': setDraft(id, $('#edtext').value.trim()); closeSheet(); toast('Draft saved', 'It is waiting in Approvals.'); break;
      case 'sendedit': { const t = $('#edtext').value.trim(); if (!t) { toast('Write a reply first'); break; } Voice.stop(); setDraft(id, t); approve(id); break; }
      case 'endcall': endCall(id); break;
      case 'ckey': a.setAttribute('aria-pressed', a.getAttribute('aria-pressed') !== 'true'); break;
      case 'noteqk': { const ta = $('#edtext'); ta.value = (ta.value ? ta.value + ' ' : '') + v + '.'; break; }
      case 'savenote': { const it = get(id); Voice.stop(); it.note = $('#edtext').value.trim(); it.status = 'done'; it.doneNote = 'Called' + (it.note ? ': ' + it.note : ''); persist(); render(true); closeSheet(); toast('Call note saved', 'Added to ' + it.from + "'s conversation."); break; }
      case 'close-sheet': Voice.stop(); closeSheet(); break;
      case 'settings': openSettings(); break;
      case 'pref': prefs[v] = !prefs[v]; persist(); a.setAttribute('aria-checked', prefs[v]); if (v === 'speak' && !prefs.speak) Voice.stopSpeaking(); break;
      case 'lang': prefs.lang = v; persist(); openSettings(); Brain.reset(); toast(v === 'ar' ? 'Breya listens and speaks in Arabic' : 'Breya listens and speaks in English'); break;
      case 'rate': prefs.rate = +v; persist(); openSettings(); break;
      case 'testvoice': Voice.unlock(); Voice.speak(sampleLine(), speakOpts()); break;
      case 'voicepick':
        Voice.unlock();
        if (v === 'phone') prefs.engine = 'phone'; else { prefs.engine = 'cloud'; prefs.voice = v; }
        persist(); refreshVoiceBlock();
        Voice.speak(sampleLine(), speakOpts());
        break;
      case 'install': if (installEvt) { installEvt.prompt(); installEvt = null; } break;
      case 'reset': try { localStorage.removeItem(KEY); } catch (err) {} location.reload(); break;
      case 'start': start(); break;
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if ($('#sheet')) closeSheet(); else closeVoice(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-open]')) { e.preventDefault(); openItem(e.target.dataset.open); }
  });
  $('#vform').addEventListener('submit', e => {
    e.preventDefault();
    const inp = $('#vin');
    const t = inp.value.trim();
    if (!t) return;
    inp.value = '';
    Voice.stop();
    ask(t);
  });

  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });

  /* ---------- start ---------- */
  function start() {
    Voice.unlock();
    try { sessionStorage.setItem('breya.started', '1'); } catch (e) {}
    $('#splash').classList.add('gone');
    setTimeout(() => { $('#splash').hidden = true; }, 500);
    openVoice(false);
    respond(Brain.greet());
  }
  let seen = false;
  try { seen = sessionStorage.getItem('breya.started') === '1'; } catch (e) {}
  if (seen) $('#splash').hidden = true;
  $('#vchips').innerHTML = ['Start my briefing', 'Show me Okazzi urgent', 'Read my WhatsApp', 'Call Omar', 'What needs approval?'].map(s => '<button class="chip say" data-act="say" data-v="' + esc(s) + '">' + esc(s) + '</button>').join('');

  window.App = { prefs, items: () => items, get, urgent: urgentList, needs: needsList, approvals, counts, nav: go, focus: focusItem, approve, setDraft, remind, startCall,
    greeting, greetingAr, agenda: () => D.agenda.map(e => { const [h, m] = e.at.split(':').map(Number); return Object.assign({ past: h * 60 + m < nowMin() }, e); }) };

  let voiceDownTold = false;
  Voice.onStatus(st => {
    refreshVoiceBlock();
    if (st.down && !voiceDownTold && prefs.engine !== 'phone') { voiceDownTold = true; toast('Using the phone\'s voice for now', 'Breya\'s ElevenLabs voice is not answering.'); }
  });
  document.addEventListener('pointerdown', () => Voice.unlock(), { once: true, capture: true });
  Voice.initCloud().then(st => {
    if (st.ready && prefs.speak && prefs.engine !== 'phone' && !$('#splash').hidden) Voice.prefetch(Brain.greet().segs, prefs.voice);
  });

  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
