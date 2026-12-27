# Hisaab

[Open the production app](https://hisaab-beta-livid.vercel.app/) · Use this stable URL for the demo and for returning to saved records.

Daily-wage workers can keep a dated record, subtract advances and payments once, and compare attendance with another source. A difference is a question to clarify. This estimate does not establish liability or serve as verified evidence.

## Run locally

Use Node.js 24 and npm. From the project directory run

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000. Express serves the built React, TypeScript and Tailwind frontend and the optional Sarvam endpoints on the same origin. For frontend development, keep the server running on 3000 and run `npm run dev` in another terminal. Vite proxies /api to Express. No login, database or key is required for manual use.

## Try it

Choose English (default) or हिन्दी. Select **See how Hisaab works** for the fictional Green Park site, December 2025. Five days at ₹700 plus one at ₹350 give ₹3,850. The ₹2,000 advance leaves ₹1,850. Open Compare Records to see the ₹700 difference on 4 December. Change the second entry to Full day to resolve the mismatch. Editing your own day also recalculates earnings.

The scenario selector replaces the current case after confirmation. Try six matching dates, an unknown half-day rate (excluded until set), and a possible duplicate ₹2,000 advance awaiting review. All four cases use fictional entries. Fictional drafts are labelled and require no provider call. **Tell us about your work** opens a blank personal record. Read the storage notice before speaking or typing. The microphone only starts when tapped. Sending to Sarvam requires a separate confirmation.

For a manual walkthrough, enter 5 full days, ₹700 per day and ₹2,000 received. Review, choose **No, continue with the total**, then confirm. Check the ₹1,500 balance and expand the calculation. Use **See details** to open the dashboard. From My Work, edit an undated total and choose **Replace total with dates** to convert it without adding those earnings twice. An undated total never creates comparison dates.

Leave unknown amounts blank. Enter zero for money received only if nothing was received. Rates apply to all days of their respective type. The starting receipt is one total, so only add new payments later. Personal records start in tab memory. After confirmation, **Save on this device** opts into saving future confirmed edits in this browser. **Continue without saving** keeps the record in memory. Use **Review & export** to copy, download or print before leaving. The browser may suppress exit warnings, especially on phones.

## Optional Sarvam setup

Copy .env.example to .env on the server, fill only the options you need and restart Express. Never prefix secrets with VITE_. Leave values blank to disable optional features.

| Variable | Purpose |
| --- | --- |
| SARVAM_API_KEY | Server subscription key. Enables Saaras v4 transcription followed by Sarvam 105B structured draft extraction. |
| SARVAM_DOCUMENT_AI | Set to true with an authorized key to enable Document AI Extract. Use a fictional PNG, JPEG or single-page PDF up to 4 MB with a site, full dates including years, and attendance. Only attendance is imported. |
| SARVAM_TTS_MODEL | Set to your account's approved identifier for Sarvam’s latest TTS model to enable optional audio on the calculation and summary. |
| SARVAM_TTS_SPEAKER | Optional compatible speaker identifier. Leave blank for provider default. |

The public [speech](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe), [chat](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2), [document](https://docs.sarvam.ai/doc-ai/getting-started/quickstart-api) contracts informed the implementation. Live provider requests, account entitlements and private model compatibility remain unverified. Audio uses the public REST contract. A different private contract would require adapter changes. A configured key does not guarantee access.

## Vercel

Use the directory containing package.json and vercel.json as the Vercel project root. Use the Vite preset with Node.js 24. The static output is dist. Keep api, backend and src in the project. Deploying only dist omits all API routes. The Web handler in api/[action].mjs serves /api/status, /api/voice, /api/document and /api/tts. Express is used only for local hosting. Vercel function duration is set to 120 seconds to accommodate the 90-second provider deadline. The 4 MB file limit leaves room for form headers under Vercel’s 4.5 MB default request limit.

In Project Settings → Environment Variables add the variables listed above to the intended environments, mark the key and private configuration as sensitive and redeploy. Keep .env local. Do not put configuration in client code or build logs. The status endpoint returns configuration flags only. It cannot validate provider credentials. The status route is safe to check without triggering any paid request. The protection value `instance` indicates an in-memory rate limiter.

## Credit protection

- The fictional demo has no API calls. Open My Work and choose Review sample draft for a labelled simulation of 7 December. Cancel to preserve the sample balance. Review & export offers copy, download and print before closing the tab.
- Each running server instance allows three attempts per feature per hour with a 10-second cooldown, including failed calls. Cold starts reset counters and concurrent instances have independent limits. This cannot guarantee a deployment-wide spending cap. No extra database is required.
- Limits count actions rather than provider charges. Public visitors can use the allowance. Set a provider-side spending cap where available. A 1.5 MB audio limit, 4 MB single-page file limit, file signature checks and a 90-second provider timeout also apply. There are no automatic resubmissions.
- A single live voice check takes two Sarvam HTTP requests (Saaras and 105B). Optional spoken playback needs one additional TTS request. The smallest successful check of all three features uses six Sarvam HTTP requests. Voice takes two, document extraction takes submission plus one to six status reads plus one results fetch, and narration takes one. The maximum for those three successful actions is eleven requests. Billing may vary by provider, length and content. Agree a budget before live tests.

## Live verification after configuration

Use a blank record with fictional details and a secure browser context. Check each confirmation against the actual input.

1. Select Tell us about your work, choose Tap to speak, grant microphone permission and say “I worked a full day at Green Park on 4 December 2025 at 700 rupees per day and received 200 rupees.” Stop and review the transcript, date, type and rates. Correct the draft if necessary and confirm once. Unrecognized number words and ambiguous dates may require typing. Existing rates remain visible when a new rate cannot be extracted. A confirmed rate change applies to the entire site.
2. Choose Compare another record and choose Upload attendance sheet. Use a printed fictional sheet with that site, 4 December 2025 and Absent. Check each extracted field before confirming. Confirm a ₹700 difference for a ₹700 full day. Overlapping second-record dates require replacement approval. Other dates remain in place.
3. Return to your balance and choose Listen to my hisaab. Compare the audio to confirmed earnings, payments and balance. Confirm silence before clicking. If autoplay protection blocks playback after loading, use the audio controls. Choose one language for the first check. No sample audio or automatic demo fallback is supplied.

## Limits and privacy

- One site and one pair of rates per tab session. Rate edits apply to all dates. Use full dates including year. Undated totals are supported for calculations. Comparison uses only dated entries. A total of up to 100 days can be converted to individual dates in one edit. Amounts are INR with up to eight whole digits and two decimals, computed in integer paise. A possible duplicate means the same amount on the same date or either date unknown. Only explicitly confirmed separate payments count twice.
- Without consent, closing or reloading loses the record. With consent the last confirmed personal record and language are restored from localStorage on this origin. Other users of this browser can read the record. Browser data can be cleared or lost. **Delete saved record** removes the browser copy and keeps the current tab open without saving. Clear my data removes the active record too. Demo entries, raw audio, transcripts and document files are never included in the saved record. Confirmed entries, notes and worksite labels are included.
- **Share summary on WhatsApp** previews editable estimates and differences without worksite labels or notes. Continuing opens a WhatsApp URL containing that text. Choose the recipient and send in WhatsApp. A browser history or downloaded copy may remain after deleting local data.
- Only explicit provider actions send recordings, transcribed text, uploaded documents or the spoken calculation through the backend to Sarvam. The app does not write these to disk or a database. Provider handling is subject to its policies. Use fictional examples. Do not include identity or banking information.
- Speech needs microphone permission on HTTPS or localhost and a supported MediaRecorder format. Recording stops after 28 seconds. Include the year when speaking. Review all drafts for errors. Extraction allows up to 100 rows. Audio uses the calculated earnings, receipts, excluded count and number of attendance questions. Names, notes, dates and worksite labels are omitted. Requests time out and can fall back to manual entry.
- Verified locally with the built Express app and Chromium. For a private host, use the same build and start commands, HTTPS and server-side environment variables. The server respects PORT. For wider use consider stronger access controls and provider cost monitoring.

## Verification

`npm test` runs ledger, provider validation and request-handler tests. `npm run build` type-checks and builds. With the app running, `npm run test:browser` runs English desktop and Hindi mobile flows, including device storage, comparison and an intercepted WhatsApp link. No message leaves the browser in these tests. Set CHROMIUM_PATH if Chromium is outside /usr/bin/chromium and APP_URL for a different local origin.

Run `node mock.browser.mjs` against localhost:3000 to test the voice and document review dialogs using intercepted, fictional API responses and a synthetic microphone. No Sarvam key is needed.
