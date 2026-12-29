# Hisaab · हिसाब

**A voice-first wage tracker for daily-wage workers in Hindi and English.** Built for the Sarvam AI Hackathon.

[Open Hisaab](https://hisaab-beta-livid.vercel.app/) · [Try the demo](#try-the-demo) · [Sarvam models](#sarvam-models-and-services) · [Run locally](#run-locally) · [Tests](#tests)

A worker remembers five full days, a half-day and a ₹2,000 advance. The attendance sheet marks one of those days absent. How much is left to be paid, and which date should they check?

Hisaab lets workers speak or type their entries, check what the app understood and compare attendance side by side. **The worker confirms the facts. Hisaab calculates the balance in integer paise.** The language model never decides the amount owed.

## Try the demo

No login, API key or credits required. Choose **हिन्दी** at any time to switch languages.

1. [Open the app](https://hisaab-beta-livid.vercel.app/) and select **See how Hisaab works** to load the fictional Green Park record.
2. In **My Hisaab**, check the estimate. Five days at ₹700 plus a half-day at ₹350 earn ₹3,850. Subtract the ₹2,000 advance to get **₹1,850**.
3. Open **Compare Records**. On 4 December, the worker recorded a full day while the second record says absent. The estimated difference is **₹700**.
4. Select **Edit** on the second record, change it to **Full day** and confirm. The discrepancy clears. The balance stays the same because the worker’s own entry did not change.

![Hisaab shows the worker’s full day and the second record’s absence on 4 December, with an estimated ₹700 difference and an Edit button for each source.](docs/attendance-review.png)

A difference is a reason to check both records. It does not establish who is correct or what is legally owed. The demo also includes matching records, an unknown half-day rate and a possible duplicate payment.

## Sarvam models and services

| Sarvam model or service | What it does in Hisaab | Server route |
| --- | --- | --- |
| **Saaras v4** · `saaras:v4` | Transcribes a Hindi or English recording after the worker approves sending it. | `POST /api/voice` |
| **Sarvam 105B** · `sarvam-105b` | Extracts candidate dates, full and half-days, rates and receipts from the transcript. Hisaab checks the draft against the words spoken. | `POST /api/voice` |
| **Sarvam Document AI** · Extract, basic mode | Turns an attendance photo or single-page PDF into editable dates and attendance entries. The worker reviews them before comparison. | `POST /api/document` |
| **Bulbul** · Sarvam text-to-speech | Reads the confirmed earnings, receipts and estimated balance when the worker selects **Listen to my hisaab**. | `POST /api/tts` |

Document AI uses the [documented default model](https://docs.sarvam.ai/doc-ai/extract/configuration.md), `sarvam-vision-v1`. The request sets `mode=basic` and leaves the model unpinned. The speech synthesis version and speaker are configured on the server.

### What happens when speech recognition misses a number?

In one Hindi test, the recording said **“पाँच पूरे दिन”** (five full days). The transcript said **“पूरे दिन”** (full days). The missing word represented ₹3,500 of work at the stated rate.

Replaying the transcript after the fix recovered one half-day, the ₹700 and ₹350 rates, and ₹2,000 received. Hisaab left the full-day count blank and asked **“आपने कितने पूरे दिन काम किया?”** Once the worker entered five and confirmed, the estimate was ₹1,850.

## Walk through a voice entry

Choose **Tell us about your work**. Select **Enter manually** to try this example without credits. For live speech, switch to Hindi, select **Tap to speak**, allow microphone access and say the following.

> मैंने पाँच दिन काम किया। मेरी दिहाड़ी सात सौ रुपये थी। मुझे एक हजार रुपये और पाँच सौ रुपये मिले।
>
> I worked five days at ₹700 a day. I received two payments of ₹1,000 and ₹500.

Stop recording, play back the clip if needed and select **Send to Sarvam** or **Discard recording**. If you send it, wait for processing. Review the transcript and check that the two payments were separate. If you only know the total days, choose **No, continue with the total**. Confirm the draft to calculate the balance.

| Confirmed entry | Calculation | Amount |
| --- | --- | ---: |
| Work | 5 × ₹700 | ₹3,500 |
| Money received | ₹1,000 + ₹500 | −₹1,500 |
| **Estimated balance** | **₹3,500 − ₹1,500** | **₹2,000** |

### Live test results

These examples used fictional data. Open the files below to review the results without calling Sarvam.

| Test | Observed result |
| --- | --- |
| Hindi voice entry | A 7.1-second synthetic recording returned five days, ₹700 per day and both payments separately. Replaying the response in the browser produced ₹2,000 after confirmation. |
| [Attendance sheet · PDF](docs/attendance-sheet.pdf) | Document AI extracted all three entries correctly. It read 3 December 2025 as full, 4 December as absent and 5 December as half. |
| [Hindi spoken summary · WAV](docs/hindi-summary.wav) | The returned 8.56-second recording played to completion in Chromium. The summary used ₹3,500 earned, ₹1,500 received and ₹2,000 remaining. |

The three checks used six provider requests in total. Voice used two, Document AI used three including one status check, and speech synthesis used one. Exact credit usage was unavailable. Transcription accuracy can vary with the speaker, audio quality and phrasing.

### Voice API recheck after HTTP 502

The previously failing 5.71-second clip and two other synthetic Hindi recordings each returned HTTP 200 on [the updated build](https://github.com/Ak759-wq/Hisaab/commit/27c26ed4ab7f40cad7fb5677b5e10ea23cf731f1). Each upload made one Saaras request and one Sarvam 105B request. The times below measure the complete upload and response. They include network and application time.

| Fictional input | Time | Review in a 390 px browser | Balance after confirmation |
| --- | ---: | --- | ---: |
| Five days and a ₹2,000 advance | 3.99 s | The transcript said “अधिक” (more). The reviewer confirmed ₹2,000 as the total received. | ₹1,500 |
| Five days and two receipts | 3.16 s | The reviewer verified that ₹1,000 and ₹500 were separate payments. | ₹2,000 |
| Five full days and one half-day | 4.52 s | The transcript omitted the full-day count. The reviewer supplied five. | ₹1,850 |

The browser tests replayed the returned drafts without calling Sarvam again. Only the two-receipt example had every required value before review. These three observations measure the combined workflow and cannot isolate either model’s accuracy. The original failure did not identify a cause. The [offline API tests](provider.test.mjs) use the same transcripts with simulated model candidates and check that unusable audio responses stop before extraction.

### Keeping the estimate accurate

- **Workdays.** Check completed work separately from planned shifts and leave. Correct any missing or misheard counts before confirming.
- **Dates.** Totals are enough for a balance. Comparison requires dates including the year. In **My Work**, edit an undated total and choose **Replace total with dates** to avoid counting the same work twice.
- **Payments.** Include only money already received. Review separate receipts or enter one total. Hisaab flags equal payments when the dates match or either date is unknown.
- **Rates.** One record covers one worksite. Rate changes apply to every day of that type. Hisaab leaves unknown rates blank and never assumes a half-day pays half the daily rate.

### When the transcript is incomplete

- If a worker says five days and names one of them, the review shows both the total and the known date. Confirming saves one dated day and four undated days. Only known dates enter attendance comparisons.
- If the transcript says “₹2,000 more”, the amount could be a difference. Hisaab asks the worker to confirm the total received and leaves the deduction blank until they do.
- If transcription succeeds but structured extraction fails, the review screen shows the failure and any fields recovered directly from the transcript. There is no automatic retry.

## Saving and sharing

- **Continue without saving** keeps the record in the current tab. Reloading or closing the tab clears it.
- **Save on this device** stores the confirmed personal record, subsequent confirmed edits and language in browser local storage. Return using the same browser and [production URL](https://hisaab-beta-livid.vercel.app/). Anyone with access to that browser may see it. Browser data can be lost or cleared.
- **Delete saved record** removes the browser copy while leaving the current session open. **Clear my data** also closes the active record. The fictional demo stays separate.
- **Review & export** lets you copy, download or print a summary. **Share summary on WhatsApp** opens an editable preview without worksite names or notes by default. Continuing passes the text to WhatsApp. You choose the recipient and send it yourself.

The saved record includes confirmed entries, notes and the worksite label. It excludes API keys, recordings, transcripts and document files. Deleting a record does not remove downloaded copies, browser history or messages already shared.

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

For local development, copy [`.env.example`](.env.example) to `.env`, fill in the desired server variables and restart Express. Keep secrets out of Git, browser code, logs and `VITE_` variables.

| Server variable | When to set it |
| --- | --- |
| `SARVAM_API_KEY` | Required for live provider calls. This alone enables the voice entry route. |
| `SARVAM_DOCUMENT_AI` | Set to `true` to enable attendance extraction on an authorized account. |
| `SARVAM_TTS_MODEL` | Set privately to an account-approved identifier to enable spoken summaries. |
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
| `POST /api/voice` | Stop recording manually. Recordings also stop as they approach the 1.5 MB upload limit. Sarvam may reject long clips. One transcription request, then one extraction request only after a usable transcript. |
| `POST /api/document` | JPG, PNG or single-page PDF up to 4 MB. One submission, one to six status checks and one result fetch on success. |
| `POST /api/tts` | One request for a new spoken summary of confirmed totals. |

Microphone access requires HTTPS or localhost. Provider calls have a 90-second overall deadline. Voice requests have no automatic retries. The `X-Provider-Requests` response header counts outgoing provider attempts, including document status checks. HTTP request counts do not determine exact credit cost.

**Public visitors can consume credits.** Hisaab has no request quota, cooldown or spending cap. Sarvam account limits still apply. Monitor usage in the provider dashboard.

## Tests

The automated suites use fictional data and mocked provider responses. No Sarvam key is needed. The automated tests cover wage calculations, missing rates, duplicate receipts, planned work, pending payments, extraction and provider errors. The [voice regression suite](voice-audit.test.mjs) also checks Hinglish number words, half-day rates, elapsed time, outgoing expenses and unsupported worksite names.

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
| Voice capture and review | [Provider](src/Provider.tsx) · [Intake](src/Intake.tsx) |
| Wage calculations and record comparison | [Ledger](src/ledger.ts) · [Workspace](src/Workspace.tsx) |
| Opt-in browser storage | [Device storage](src/device.ts) |
| Server routes | [API handler](api/%5Baction%5D.mjs) |
| Transcript checks | [Intake parser](backend/intake.mjs) · [Validation](backend/validation.mjs) |
