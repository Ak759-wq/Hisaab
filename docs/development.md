# Hisaab developer guide

[Back to Hisaab](../README.md)

## Run locally

The frontend uses React, TypeScript, Tailwind CSS and Vite. Express serves the same API handler locally that Vercel runs in production. Manual entry and the fictional demo work without a database or provider credentials.

Use Node.js 24 and npm.

```sh
git clone https://github.com/Ak759-wq/Hisaab.git
cd Hisaab
npm ci
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000). For frontend development, keep Express running and start `npm run dev` in a second terminal. Vite forwards `/api` requests to Express.

## Sarvam setup

For local development, copy [`.env.example`](../.env.example) to `.env`, fill in the desired server variables and restart Express. Keep secrets out of Git, browser code, logs and `VITE_` variables.

| Server variable | When to set it |
| --- | --- |
| `SARVAM_API_KEY` | Required for live provider calls. This alone enables the voice entry route. |
| `SARVAM_DOCUMENT_AI` | Set to `true` to enable attendance extraction on an authorized account. |
| `SARVAM_TTS_MODEL` | Set to an approved model identifier on the server to enable spoken summaries. |
| `SARVAM_TTS_SPEAKER` | Optional compatible speaker. Leave blank for the provider default. |

### Deploy on Vercel

Use the repository root, Vite preset, Node.js 24, `npm run build` and output directory `dist`. Include the source and `api/` directory so Vercel builds the server routes. Add the variables to the intended environment in **Settings → Environment Variables**, mark sensitive values accordingly and redeploy.

Check [production status](https://hisaab-beta-livid.vercel.app/api/status) or run the following locally.

```sh
curl http://localhost:3000/api/status
```

`GET /api/status` reports configuration without contacting Sarvam. A true flag cannot confirm key validity, credits or account access. Use the production domain for demos. A deployment-specific URL keeps serving that particular build.

### Request limits and costs

| Route | Input and provider activity |
| --- | --- |
| `POST /api/voice` | Stopping sends the clip automatically. Single-field dictation uses one transcription request only. Recordings also stop as they approach the 1.5 MB upload limit. Sarvam may reject long clips. Whole entries use one transcription request, then one extraction request only after a usable transcript. |
| `POST /api/document` | JPG, PNG or single-page PDF up to 4 MB. One submission, one to six status checks and one result fetch on success. |
| `POST /api/tts` | One request for a new spoken summary of confirmed totals. |

Microphone access requires HTTPS or localhost. Provider calls have a 90-second overall deadline. Voice requests have no automatic retries. The `X-Provider-Requests` response header counts outgoing provider attempts, including document status checks. HTTP request counts do not determine exact credit cost.

**Public visitors can consume credits.** Hisaab has no request quota, cooldown or spending cap. Sarvam account limits still apply. Monitor usage in the provider dashboard.

## Tests

The automated suites use fictional data and mocked provider responses. No Sarvam key is needed. The automated tests cover wage calculations, missing rates, duplicate receipts, planned work, pending payments, extraction and provider errors. The [voice regression suite](../voice-audit.test.mjs) also checks Hinglish number words, half-day rates, elapsed time, outgoing expenses and unsupported worksite names.

```sh
npm test
npm run build
```

With `npm start` running, open a second terminal for the Chromium tests.

```sh
npm run test:browser
node mock.browser.mjs
```

Set `CHROMIUM_PATH` if Chromium is outside `/usr/bin/chromium`. Set `APP_URL` to test another local origin. The browser suites cover English desktop and Hindi mobile journeys, microphone denial, draft correction, device storage, attendance comparison and WhatsApp preview. They intercept the WhatsApp handoff without sending a message.

## Code map

| Area | Start here |
| --- | --- |
| Voice capture and review | [Provider](../src/Provider.tsx) · [Intake](../src/Intake.tsx) |
| Wage calculations and record comparison | [Ledger](../src/ledger.ts) · [Workspace](../src/Workspace.tsx) |
| Opt-in browser storage | [Device storage](../src/device.ts) |
| Server routes | [API handler](../api/%5Baction%5D.mjs) |
| Transcript checks | [Intake parser](../backend/intake.mjs) · [Validation](../backend/validation.mjs) |
