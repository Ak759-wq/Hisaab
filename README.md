# Hisaab · हिसाब

**A voice-first wage tracker for daily-wage workers, in Hindi and English.**

[Open Hisaab](https://hisaab-beta-livid.vercel.app/) · [Try the demo](#try-the-demo) · [Run locally](#run-locally) · [Sarvam setup](#sarvam-setup)

A worker remembers five full days, one half-day and a ₹2,000 advance. The attendance sheet marks one of those days absent. Hisaab helps the worker estimate the balance and find the date to check with the other record holder.

Speak or type, check the draft and compare attendance side by side. The fictional demo and manual entry work without a login, database or API key.

## Try the demo

1. [Open the app](https://hisaab-beta-livid.vercel.app/) and select **See how Hisaab works**. Choose **हिन्दी** to switch languages. The fictional Green Park record uses no Sarvam credits.
2. Open **My Hisaab** and check the estimate.

   | Entry | Calculation | Amount |
   | --- | --- | ---: |
   | Five full days | 5 × ₹700 | ₹3,500 |
   | One half-day | 1 × ₹350 | ₹350 |
   | Advance received | Deduct once | −₹2,000 |
   | **Estimated balance** | **₹3,850 − ₹2,000** | **₹1,850** |

3. Open **Compare Records**. On 4 December, the worker recorded a full day and the second record says absent. Select **Edit** on the second record, change it to **Full day** and confirm. The discrepancy clears. The worker’s balance stays the same because their own entry did not change.

![The fictional 4 December comparison shows Full day beside Absent, with an estimated ₹700 difference and an Edit button for each source.](docs/attendance-review.png)

The ₹700 is an estimate at the confirmed daily rate. A mismatch alone cannot establish who is correct or what is legally owed. The demo also includes matching records, a missing rate and a possible duplicate payment.

## From speech to a confirmed record

Choose **Tell us about your work**. Tap **Enter manually** for a free walkthrough, or **Tap to speak** to record with microphone permission. Sending a recording to Sarvam requires separate approval and may use credits.

> मैंने पाँच दिन काम किया। मेरी दिहाड़ी सात सौ रुपये थी। मुझे दो हजार रुपये एडवांस मिले।
>
> I worked five days at ₹700 a day and received a ₹2,000 advance.

Review the transcript and editable fields. If you only know the total, choose **No, continue with the total** and confirm. The expected balance is **5 × ₹700 − ₹2,000 = ₹1,500**.

- **Missing details.** If a recording mentions full days but drops the count, the review screen asks how many. Leave unknown rates blank. Enter zero for money received only if you received nothing.
- **Dates.** Totals are enough for a balance. Attendance comparison requires dates including the year. In **My Work**, edit an undated total and choose **Replace total with dates** to avoid counting the same work twice.
- **Payments.** Check each receipt in a voice draft and confirm that the payments are separate, or enter a single total. Leave promised payments out of the amount received. Add only later payments. Hisaab flags equal amounts on the same date or when either date is unknown. Confirm a repeat only if it was a separate payment.
- **Rates.** One record covers one worksite. A changed rate applies to every day of that type. Hisaab never derives a half-day rate by dividing the full-day rate.

## How Sarvam fits in

| Stage | Responsibility | Verification |
| --- | --- | --- |
| Speech | Saaras v4 transcribes the approved recording. | Tested live with fictional Hindi audio. |
| Extraction | Sarvam 105B proposes work details. The backend checks them against the transcript. | Live tests covered mixed workdays and separate ₹1,000 and ₹500 payments. Missing counts still require review. |
| Review and calculation | The worker corrects and confirms the draft. Hisaab calculates earnings and subtracts receipts in integer paise. | Tested in English and Hindi. |
| Attendance upload | Optional Document AI extracts an editable attendance draft from an image or single-page PDF. | Tested live with one fictional three-row PDF. All dates and attendance types matched. |
| Spoken summary | Optional text-to-speech reads confirmed totals when requested. | Tested live with a Hindi wage summary. The returned audio played to completion in Chromium. |

**Why the review step matters.** In a mixed-day test, the transcript omitted the word “five.” Replaying it after the fix recovered one half-day, the ₹700 and ₹350 rates, and ₹2,000 received. The worker still had to enter the missing five full days. Confirming those entries produced ₹1,850.

## Saving and sharing

- **Continue without saving** keeps the record in the current tab. Reloading or closing the tab clears it.
- **Save on this device** stores the confirmed personal record, subsequent confirmed edits and language in browser local storage. Return using the same browser and [production URL](https://hisaab-beta-livid.vercel.app/). Anyone with access to that browser may see it. Browser data can be lost or cleared.
- **Delete saved record** removes the browser copy while leaving the current session open. **Clear my data** also closes the active record. The fictional demo stays separate.
- **Review & export** lets you copy, download or print a summary. **Share summary on WhatsApp** opens an editable preview without worksite names or notes by default. Continuing passes the text to WhatsApp. You choose the recipient and send it yourself.

The saved record includes confirmed entries, notes and the worksite label. It excludes API keys, recordings, transcripts and document files. Deleting a record does not remove downloaded copies, browser history or messages already shared.

## Run locally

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
| `POST /api/voice` | Up to 28 seconds in the recorder and 1.5 MB per upload. One transcription request, then one extraction request only after a usable transcript. |
| `POST /api/document` | JPG, PNG or single-page PDF up to 4 MB. One submission, one to six status checks and one result fetch on success. |
| `POST /api/tts` | One request for a new spoken summary of confirmed totals. |

Microphone access requires HTTPS or localhost. Provider calls have a 90-second overall deadline. Voice requests have no automatic retries. The `X-Provider-Requests` response header counts outgoing provider attempts, including document status checks. HTTP request counts do not determine exact credit cost.

**Public visitors can consume credits.** The `instance` limiter allows three attempts per feature per hour with a 10-second cooldown. Concurrent server instances have independent counters, and restarts reset them. There is no deployment-wide spending cap. Monitor usage in the provider dashboard.

## Tests

The automated suites use fictional data and intercepted provider responses. They need no Sarvam key.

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
| Server routes and limits | [API handler](api/%5Baction%5D.mjs) · [Rate limiter](backend/budget.mjs) |
| Transcript checks | [Intake parser](backend/intake.mjs) · [Validation](backend/validation.mjs) |
