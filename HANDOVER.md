# Breya handover: from approved prototype to the real assistant

**Who this is for:** the Claude session that runs Mr. Ahmad's private executive-assistant app (called "the backend" below).
**From:** hamzeh.ai, who designed Breya and built this prototype.

This repository is public, so this file contains no server addresses, accounts or keys. The person handing this over will give you those separately. Ask them for anything listed in section 9.

---

## 1. What Breya is

Breya is a voice-first executive assistant for Mr. Ahmad, CEO of three companies: **BTL Promotion**, **Okazzi** and **Sanadeeg**. He gets more than 100 items a day across email, WhatsApp and calls.

This repository is the **approved prototype**. Mr. Ahmad has signed off the design and behaviour. Today it runs on sample data with a scripted "brain":
https://hamzakhateebajkl-boop.github.io/breya-prototype/

**The goal: the backend does the work, Breya is what he sees and hears.**

- **Back end:** the backend you already built. It supplies the data, the AI and the sending.
- **Front end:** Breya, exactly as designed here. Its screens, look, motion and voice are the approved UI and UX.
- **Don't redesign Breya** or rebuild it in the backend's own UI framework. Serve these files as they are and connect them to the backend through the three seams in section 4. Change only what sections 4 and 6 call for.
- **If the backend already has its own screens,** Breya replaces them for Mr. Ahmad. Keep the old screens only as an admin view, if at all.
- **Sending** goes through the backend, and only after Mr. Ahmad approves.

## 2. Approved behaviour (keep it; change it only with Mr. Ahmad's OK)

- **Four tabs plus voice:** Today, Urgent, a voice button in the middle, Inbox, Approvals. Settings opens from his initials ("AM") in the header.
- **Today:** his counts (in the demo, "118 items today, 14 urgent"), what needs him, today's agenda.
- **Filters** everywhere by company (BTL, Okazzi, Sanadeeg), channel (email, WhatsApp, calls) and status (needs you, waiting on others, done).
- **Urgent** is its own tab: email, WhatsApp and calls together, ranked, with "Call now".
- **Approvals:** Breya drafts replies. **Nothing is sent until he approves**, either by tapping Approve, or by saying yes after Breya reads the draft aloud and asks "Shall I send it?". Each draft shows which mailbox or WhatsApp it will go from.
- **Languages:** English and Arabic, both spoken and understood. He is addressed as "sir" in English and "أستاذ أحمد" in Arabic.
- **Voice:** ElevenLabs voices Alicia (default), Talia and Elara, picked in Settings, with the phone's own voice as fallback.
- **Calls:** the prototype simulates calls. In the live app, "Call now" opens the phone's dialler (`tel:` link) and shows why he's calling.

## 3. File map

| File | What it does | Live version |
|---|---|---|
| `index.html` | Page shell. `window.BREYA_CONFIG.voiceServer` sets the voice server address. | Keep, including `voiceServer` (section 5). |
| `app.css` | All styling (approved design). | Keep as is. |
| `app.js` | Screens, filters, sheets, approvals, call screen. Exposes `window.App`. | Keep the UI; replace the local-only actions (seam C). |
| `data.js` | **Sample data** (`window.BREYA_DATA`). | Replace with data from the backend (seam A). |
| `brain.js` | **Scripted brain** (`window.Brain`) that understands a fixed set of requests. | Replace with the backend's AI (seam B). |
| `voice.js` | Speech in (browser speech recognition) and speech out (voice server, phone voice fallback). | Keep. |
| `sw.js` | Offline shell (service worker). | Change caching rules (section 6). |
| `manifest.webmanifest`, `icons/` | Installable app on Android (Chrome, Add to Home screen). | Keep. |
| `voice-server/` | The voice server: a Cloudflare Worker in front of ElevenLabs. | Stays where it is (section 5). For reference only. |

## 4. The three seams to replace

The endpoint names below are suggestions. Use the backend's own API style if it already has one.

### Seam A: data (`data.js`)

Load the state from the backend instead of `window.BREYA_DATA`, e.g. `GET /api/breya/state`, returning the same shape:

```js
{
  companies: { btl: { id, name, short, color, mailbox, ar }, okz: {...}, san: {...} },
  items: [ /* one per email, WhatsApp message or call */ ],
  agenda: [ { at: '09:30', title, co, where } ],
  arNames: { 'ليلى': 'Layla' }   // Arabic spellings of contact first names, for speech matching
}
```

Item fields used by the screens and the brain:

| Field | Meaning |
|---|---|
| `id` | Stable id from the backend |
| `co` | `btl`, `okz` or `san` |
| `ch` | `email`, `wa` (WhatsApp), `call` or `missed` |
| `status` | `needs` (needs him), `waiting` (waiting on others) or `done` |
| `urgent`, `rank` | Urgent flag, and order inside the Urgent tab |
| `mins` | Minutes since it arrived |
| `from`, `org`, `gender` | Sender, their company or role, and `m`/`f`/`n` for Arabic grammar |
| `title` | Subject or topic |
| `need`, `need_ar` | One sentence: what he needs to do (English, Arabic) |
| `why` | Why it's urgent, e.g. "Deadline today · key client" |
| `body` | The message itself |
| `draft`, `draft_lang`, `draft_en` | Breya's draft reply, its language, and an English version when the draft is Arabic |
| `phone`, `last` | Number to call, and the last related exchange (shown on the call screen) |
| `later`, `doneNote` | Snoozed flag, and a note once handled |

`app.js` builds every count and filter from `items`, so nothing else in the UI needs to change. `persist()` in `app.js` currently saves state in the browser. With real data, the backend is the source of truth: reload state from it, and keep only preferences on the device.

### Seam B: the brain (`brain.js`)

Replace the scripted brain with a call to the backend's AI, e.g. `POST /api/breya/ask` with `{ text, lang }`, keeping the reply shape `app.js` already plays:

```js
{
  segs: [ { t: 'Layla needs the revised quote today.', lang: 'en' } ],  // spoken and shown, one bubble per segment
  listen: true,      // open the mic again after speaking (Breya asked a question)
  close: false,      // close the voice panel after speaking
  actions: [ { type: 'focus', id: 'u1' } ]   // new: UI actions for app.js to run
}
```

The scripted brain calls `window.App` directly. A server brain should return `actions` instead, and `app.js` runs them. Actions it needs: `focus` (open an item), `nav` (tab plus filters), `call` (`App.startCall`), `remind`, and `approve`, which goes through seam C.

Keep the conversation flow the client approved; `brain.js` is the reference:
- **Briefing:** Urgent first, ranked, company by company; one item at a time, then "next one?".
- **"Shall I send it?":** read the draft aloud first. Only a clear yes counts as approval.
- **Requests he can make:** read my WhatsApp, show me Okazzi urgent, what needs approval, call Omar, remind me in two hours, change the draft.
- Short spoken sentences, a sentence or two per segment. Arabic replies in Arabic.
- `greet()` starts the session: "Good afternoon, sir. Shall we start the briefing?"

Conversation state (what Breya just asked, the briefing queue) moves to the server, kept per login session.

### Seam C: actions that change things (`app.js`)

Today `approve`, `setDraft`, `later`, `markDone` and `remind` only change the screen ("Prototype: nothing really leaves the app"). In the live app they call the backend:

- `approve(id)`: `POST /api/breya/items/{id}/approve` with the draft text. **The backend sends the reply** from the right company mailbox or WhatsApp number, then returns the new status. The backend must refuse to send anything that did not come through this call.
- `setDraft(id, text)`, `later(id)`, `markDone(id)`, `remind(id, when)`: matching backend calls.
- `startCall(id)`: open `tel:` with the number. Keep the "Why you're calling" panel.

### Demo-only text to remove

These lines only make sense in the demo. Remove them in the live app, and change nothing else in the design:

- `index.html`: the "Prototype" pill in the header, the splash line about sample data, and "Clickable prototype with sample data" in the page description.
- `app.js`: "Prototype: nothing really leaves the app." in the sent message, the "About this prototype" box in Settings, and "Prototype: the call is simulated…" on the call screen.

## 5. Voice

`voice.js` uses two endpoints on `BREYA_CONFIG.voiceServer`:

- `GET /health` returns `{ ok, configured, model, defaultVoice, voices: [{ key, label, desc }] }`. Settings builds the voice picker from it.
- `POST /tts` with `{ text, lang, voice }` returns `audio/mpeg` and an `X-Breya-Model` header. On failure it returns JSON `{ error }`. For `not_configured`, `forbidden`, `auth`, `quota`, `plan`, `permissions` or `voice`, the app switches to the phone's voice straight away. For passing problems (`busy`, `upstream`, a timeout or no network) it switches after two failures and tries the server again a minute later. Keep these error names so the app's fallback keeps working.

`voice-server/src/index.js` is the working version: ElevenLabs model `eleven_v4_turbo` with fallback `eleven_flash_v2_5`, output `mp3_44100_64`, at most 600 characters per request. The voice IDs are in `voice-server/wrangler.toml`.

**Decided: keep the voice server as it is.** It runs on hamzeh.ai's Cloudflare and ElevenLabs accounts, and hamzeh.ai covers the voice. So:
- Leave `voiceServer` in `index.html` unchanged, and don't port these routes or ask for the ElevenLabs key.
- The server already accepts requests from the backend's address. That address is kept in the Worker secret `EXTRA_ORIGINS`, so it isn't listed in this public repository. If Breya moves to another address, ask hamzeh.ai to add it.
- The server checks only the browser's Origin header, not Mr. Ahmad's login. The ElevenLabs key has a monthly credit limit, so misuse can't spend past it. If Breya falls back to the phone's voice with `quota`, tell hamzeh.ai.

Notes:
- The voices are ElevenLabs Voice Library ("Infinity") voices. Using them through the API needs a paid ElevenLabs plan. The free plan returns `plan`.
- ElevenLabs' old default voices stop working on 31 December 2026, so don't switch to them.
- Never put the ElevenLabs key in front-end code.

## 6. Security and privacy (it's real data now)

- **Login:** serve Breya only behind the backend's login, for Mr. Ahmad alone. No public link with real data.
- **Service worker:** `sw.js` caches every same-origin GET request. Exclude `/api/` and anything with personal data, or emails will be stored on the phone and shown out of date. Rename `CACHE` when you change it, so phones pick up the new version.
- **On the phone:** `app.js` saves state under the `breya.proto.v1` key in localStorage, and `voice.js` caches spoken audio in Cache Storage (`breya-voice-v1`), which with real data means spoken email content. Clear both on logout.
- **Third parties:** the text Breya speaks goes through hamzeh.ai's voice server, which doesn't store or log it, to ElevenLabs. Speech recognition in Chrome on Android uses Google's speech service. Mr. Ahmad should know both.
- **Logs:** don't log message bodies or drafts.

## 7. Suggested order of work

1. Push the backend's code to its private repository, so it doesn't live only on the server.
2. Add Breya to the backend's web app as its own path or as the main screen, behind login. Copy these files unchanged first.
3. **Seam A** (read-only real data). Check on his phone that counts, filters and Urgent match his real inbox.
4. **Voice:** nothing to build. Check that Breya speaks with the ElevenLabs voice on the live address.
5. **Seam B:** the AI brain, in English and Arabic.
6. **Seam C:** approvals and sending, last. Test with a test recipient first, and get Mr. Ahmad's OK before the first real message goes out.
7. Install on his Android phone: open it in Chrome, then Add to Home screen.

## 8. Done when

- He signs in on his phone and Today shows his real counts and agenda.
- Filters and the Urgent tab work on real items, across all three companies.
- Breya briefs him by voice in English and Arabic, reads messages and drafts, and opens the dialler for calls.
- Nothing is sent without his approval, and every send goes from the right mailbox or number.
- If the voice server can't be reached, Breya falls back to the phone's voice without errors.

## 9. Ask the person handing this over

- The backend's address and how Breya should be served (own path or main screen).
- Access to the Figma design file, if you need the full screen set.

---

Designed by hamzeh.ai
