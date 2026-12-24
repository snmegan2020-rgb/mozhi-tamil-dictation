# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Mozhi converts speech, audio files and Tanglish (Romanized Tamil) into Tamil Unicode script. It is a React 19 SPA plus a single-file Express server (`server.ts`) that proxies Google Gemini. It originated in Google AI Studio.

## Commands

```bash
npm install
npm run dev      # tsx server.ts: API, WebSocket and Vite middleware together on http://localhost:3000
npm run lint     # tsc --noEmit (type-check only; there is no ESLint)
npm run build    # vite build -> dist/ (frontend only; the server is not compiled)
NODE_ENV=production npm start   # node server.ts, serving dist/
```

- There is no test framework or test script.
- Requires `GEMINI_API_KEY` in `.env` (copy `.env.example`). `PORT` is optional, default 3000.
- `npm start` runs TypeScript directly in Node, so it needs a version with type stripping on by default (22.18+), although the README says Node 20+. `npm run dev` uses `tsx` and does not have this constraint.
- In PowerShell, set the variable separately: `$env:NODE_ENV = 'production'; npm start`.
- Don't use `npm run preview` to exercise features: it serves only the frontend, without `/api`.
- Server changes need a manual restart; `tsx` is not in watch mode.

## Architecture

### Live dictation (spans `src/hooks/useLiveDictation.ts`, `server.ts`, `DictationStudio.tsx`)

The browser captures the mic at 16 kHz, encodes PCM16 as base64, and sends `{type: "audio", data}` over a WebSocket to `/api/live?mode=...`. The server bridges each client socket to its own Gemini Live session and translates Gemini events into this JSON protocol, which both ends must agree on:

- `ready`: the client starts sending audio only after this
- `interim`: replaces the provisional text
- `source_interim`: the recognized source speech, `en_to_ta` only
- `final`: appended to the document
- `turn_complete`, `error`, `closed`

Modes (`DictationMode` in `src/types/tamil.ts`):

- `tamil` and `auto` use the live transcription model; they differ only in the language hint.
- `en_to_ta` uses a separate live translation model, and takes its `final` text from the output transcription.
- `browser_tamil` never touches the server; it uses the browser's SpeechRecognition API inside the same hook.

### REST endpoints (`server.ts`)

- `/api/transcribe-audio`: two sequential model calls, raw transcription and then refinement into structured JSON.
- `/api/tamil/convert`: one endpoint for all text operations, with `action` selecting the prompt. Unknown actions fall through to `transliterate`. The studio's polish/gloss buttons and the converter tab share it.
- `/api/tamil/tts`: returns base64 audio; input is truncated to 2,000 characters.
- `/api/download-source`: zips this project for users. New root-level files must be added to its `rootFiles` list to be included. It embeds its own copies of the `start-local.*` scripts, so change those in both places.

Gemini model IDs are hardcoded at each call site. The JSON response shapes are defined three times and must be kept in sync: the `responseSchema`, the `res.json` mapping, and the interfaces in `src/types/tamil.ts`.

### Client state

`App.tsx` owns all documents and is the only place that persists them (`localStorage`, keys `mozhi_*_v1`); there is no database or state library. Views are switched by `activeTab`, not a router, and inactive views unmount, which discards their local state and stops any active dictation. The converter and audio views hand results to the studio through `handleSendToStudio`, which creates a new document if the active one already has text.

### Conventions and constraints

- Dark mode is class-based (`.dark` on the root element). Tailwind v4 is configured in `src/index.css`; there is no Tailwind config file.
- Tamil text should use the `font-tamil-sans` / `font-tamil-serif` classes according to the `fontStyle` prop.
- In `vite.config.ts`, keep the `copy-unbundled-src-assets` plugin and the `DISABLE_HMR` handling; comments there mark both as do-not-modify.
- The PWA service worker is also enabled in dev (`devOptions`), so a stale UI may be a caching issue.

### Known issues

- Stopping dictation closes the socket immediately, so trailing speech may not be transcribed.
- The server binds to `0.0.0.0` and the API has no authentication.
