<h1 align="center"><img src="docs/mark.svg" width="44" alt=""> Hisaab · हिसाब</h1>

<p align="center">
  An 11-language wage tracker for daily-wage workers. Record work by voice, keep track of advances and check attendance against a second record.
</p>

<p align="center">
  <strong><a href="https://hisaab-beta-livid.vercel.app/">Open Hisaab</a></strong> ·
  <a href="#a-week-at-green-park">Try the demo</a> ·
  <a href="#from-speech-to-a-wage-record">Voice entry</a> ·
  <a href="#how-hisaab-uses-sarvam-ai">Sarvam AI</a> ·
  <a href="#run-locally">Run locally</a>
</p>

[![Hisaab home page with two construction workers overlooking a building site and options to start a record or explore the fictional demo](docs/screenshots/home.png)](https://hisaab-beta-livid.vercel.app/)

A worker remembers working five full days and a half-day. They also remember receiving ₹2,000 in advance. On payday, the attendance sheet shows an absence on a day they remember working. **How much do they expect to receive, and which entry should they ask about?**

Hisaab keeps the worker’s account of the week alongside the attendance sheet. The worker can start with a total, add dates as they remember them and take a copy of the calculation into a conversation about pay.

## A week at Green Park

[Open Hisaab](https://hisaab-beta-livid.vercel.app/) and choose **See how Hisaab works**. The fictional Green Park construction site opens on **My Hisaab**. You can explore every demo scenario without signing in, recording audio or using Sarvam credits.

| My Work | My Hisaab |
| :--- | :--- |
| [![Five full days and a half-day in the worker’s December record](docs/screenshots/work.png)](docs/screenshots/work.png) | [![Earnings of ₹3,850, an advance of ₹2,000 and an estimated balance of ₹1,850](docs/screenshots/balance.png)](docs/screenshots/balance.png) |
| Open **My Work** to check each date. The worker earned ₹700 a day from 1 to 5 December and ₹350 for a half-day on 6 December. | Open **Payments** to find the ₹2,000 advance. Return to **My Hisaab** to see how it changes the balance. |

Five full days earn ₹3,500. The half-day brings the week’s earnings to ₹3,850. After the advance, the worker expects **₹1,850**.

### What happened on 4 December?

Select **Needs clarification** or open **Compare Records**. Both records cover 4 December, but only one shows a full day of work.

![The worker recorded a full day on 4 December 2025. The second record shows an absence. Both entries can be edited.](docs/attendance-review.png)

The **₹700 difference** is the value of that day at the confirmed rate. The worker’s ₹1,850 estimate already includes it. Try editing either side to see how the calculation works.

- **Correct the second record to Full day.** Both records now agree. The worker’s estimate stays at ₹1,850.
- **Starting from the original demo, correct the worker’s record to Absent.** Both records now agree on an absence. The estimate falls to ₹1,150.

A difference gives the two people a specific date to check together. Either entry could be wrong. Hisaab cannot establish a legal entitlement to wages.

### Try the other scenarios

Use the **Fictional demo** menu above the worksite name to switch cases.

| Scenario | What to look for |
| :--- | :--- |
| Matching records | Open **Compare Records** and check that the same attendance on both sides produces no discrepancy. |
| Missing rate | The worker entered a half-day without its rate. Hisaab excludes that day from priced earnings until you supply the rate in **Site & rates**. |
| Duplicate payment | Review a second proposed ₹2,000 payment. Leave it out if it refers to the advance already recorded. Confirm it only if money changed hands twice. |

## From speech to a wage record

Choose **Tell us about your work** on the home page to start an empty personal record. Allow microphone access, record a short description and tap **Stop & send**. Stopping uploads the recording automatically. Choose **Discard recording** while recording to cancel. **Enter manually** is available if you prefer to type.

> मैंने पाँच दिन काम किया। मेरी दिहाड़ी सात सौ रुपये थी। मुझे दो हज़ार रुपये एडवांस मिले।
>
> I worked five days. My daily rate was ₹700. I received ₹2,000 in advance.

The review screen shows the transcript alongside editable fields. For this example, check that the draft has **5 full days**, a **₹700 daily rate** and **₹2,000 received**. The speaker gave no worksite or calendar dates, so those details can stay blank.

After confirmation, the estimated balance is **5 × ₹700 − ₹2,000 = ₹1,500**. This example has no half-day. Adding one at a confirmed ₹350 brings the balance to the ₹1,850 shown in the Green Park demo.

Use the microphone next to an individual field to change just that value. For a date, say the day, month and year together. You can always use the keyboard or calendar picker.

If you say “I worked four days and earned ₹2,000. I received ₹1,000 in advance,” the draft separates earnings from receipts. It shows a calculated average of ₹500 per full day and ₹1,000 remaining. Check that the same rate applies before saving.

### Why the review step matters

A single word can reverse the meaning of a payment. “मुझे ₹1,000 मिले” means the worker received ₹1,000. “मुझे ₹1,000 नहीं मिले” means the money never arrived. If speech recognition drops “नहीं”, the transcript can look convincing and still be wrong.

Check each amount against what actually happened. If a worker says “I received 500. Sorry, only 300 rupees,” Hisaab asks them to confirm the correction before counting the payment. To explore the review screen without a microphone, choose **My Work → Review sample draft** in the fictional demo.

## Hisaab on mobile

Use the header to choose **English**, **हिन्दी**, **ಕನ್ನಡ**, **தமிழ்**, **తెలుగు**, **മലയാളം**, **বাংলা**, **मराठी**, **ગુજરાતી**, **ਪੰਜਾਬੀ** or **ଓଡ଼ିଆ**. The app bundles these translations and remembers your language with a saved record. The same record stays open when you change languages. In the Green Park example, tap the highlighted date in the balance view to inspect the attendance difference.

| मेरा हिसाब · Wage breakdown | रिकॉर्ड मिलाएँ · Attendance check |
| :---: | :---: |
| <img src="docs/screenshots/hindi-balance.png" width="300" alt="Hindi mobile wage summary with an estimated balance of ₹1,850"> | <img src="docs/screenshots/hindi-comparison.png" width="300" alt="Hindi mobile comparison showing a full day and an absence on 4 December"> |

### Read the attendance calendar

Open **My Work** or your balance to see the mix of full days, half-days and absences. Pick a coloured date to see that day’s earnings. The arrows move between months with recorded work. Grey dates have no entry. Use **Add dates to** on an undated total to replace it with dated entries without adding extra earnings.

### Keep a copy or share a summary

**Review & export** lets you copy, download or print the record. **Share summary on WhatsApp** opens an editable preview. Worksite names and notes are omitted from the default message. Continuing opens WhatsApp with the text filled in. You choose the recipient and send the message yourself.

By default, closing or reloading the tab clears an unsaved record. **Save on this device** keeps a copy in the current browser. Anyone using that browser may be able to read it, and clearing browser data can erase it. **Delete saved record** removes the stored copy while leaving the current tab open. The fictional demo stays separate.

## How Hisaab uses Sarvam AI

Built for the Sarvam AI Hackathon, Hisaab uses Sarvam for speech, language and document processing. The worker reviews the results, and the application calculates the balance from confirmed entries.

| Service | Role in Hisaab | Server route |
| :--- | :--- | :--- |
| **Saaras v4** (`saaras:v4`) | Requests transcription in the selected language. | `POST /api/voice` |
| **Sarvam 105B** (`sarvam-105b`) | Extracts proposed work dates, full and half-days, wage rates and payments from the transcript. | `POST /api/voice` |
| **Sarvam Document AI** | Reads attendance from a JPG, PNG or single-page PDF. The worker can correct the extracted rows before comparison. | `POST /api/document` |
| **Bulbul** | Reads a short summary of confirmed earnings, payments and balance when the worker selects **Listen to my hisaab**. | `POST /api/tts` |

[View a fictional attendance sheet](docs/attendance-sheet.pdf) · [Listen to a sample Hindi summary](docs/hindi-summary.wav)

The optional services send the relevant audio, document or summary through Hisaab’s backend to Sarvam. The saved browser record excludes audio recordings, uploaded documents and API keys. Manual entry and comparison remain available without provider credentials.

## How the calculation works

The [ledger](src/ledger.ts) performs all currency calculations in integer paise. It totals full-day and half-day earnings separately, then subtracts confirmed payments and advances. Five rules matter when a record is incomplete.

| Situation | How Hisaab handles it |
| :--- | :--- |
| No payment is recorded | ₹2,000 earned leaves ₹2,000 outstanding. Adding a ₹500 advance reduces the balance to ₹1,500. Monthly earnings stay at ₹2,000. |
| A worker remembers five days and later identifies one date | The record contains one dated day and four undated days. Earnings still cover five days. |
| A date appears on only one side | The comparison identifies which record contains it. A missing entry does not imply absence. |
| The half-day rate is unknown | The app lists the unpriced work separately. A half-day rate can differ from half the full-day rate. |
| Two payments have the same amount | If their dates match or either date is missing, Hisaab asks the worker to check for a duplicate. |

Rates apply to the whole worksite record. Changing a rate can affect earlier entries, so check the revised breakdown before sharing it.

## Run locally

Use **Node.js 24** and npm. The fictional demo and manual workflow require no database or Sarvam account.

```sh
git clone https://github.com/Ak759-wq/Hisaab.git
cd Hisaab
npm ci
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000). For frontend development, leave Express running and start `npm run dev` in another terminal. Vite forwards API requests to Express.

### Enable the optional services

Copy [`.env.example`](.env.example) to `.env` for local development. Keep credentials on the server and out of Git and `VITE_` variables.

| Server variable | Purpose |
| :--- | :--- |
| `SARVAM_API_KEY` | Enables voice entry and authenticates all live Sarvam requests. |
| `SARVAM_DOCUMENT_AI` | Set to `true` to enable attendance extraction with an authorized account. |
| `SARVAM_TTS_MODEL` | Set privately to an approved model identifier for spoken summaries. |
| `SARVAM_TTS_SPEAKER` | Optionally select a compatible speaker. |

Restart the local server or redeploy after changing variables. [Production status](https://hisaab-beta-livid.vercel.app/api/status) reports which features are configured without contacting Sarvam. A configured feature still needs valid credentials, account access and available credits.

**Hosting costs.** Public visitors can consume credits through the enabled routes. Hisaab has no deployment-wide spending cap. Review the [deployment and credit guide](docs/development.md#request-limits-and-costs) before making a live instance public.

## Inside the project

The React and TypeScript interface uses Tailwind CSS and Vite. Express serves the local build. Vercel runs the same [API handler](api/%5Baction%5D.mjs) in production.

| Area | Where to start |
| :--- | :--- |
| Recording, upload and draft review | [Provider.tsx](src/Provider.tsx) · [Intake.tsx](src/Intake.tsx) |
| Checks against the original transcript | [intake.mjs](backend/intake.mjs) · [validation.mjs](backend/validation.mjs) |
| Wages, payments and attendance comparison | [ledger.ts](src/ledger.ts) · [Workspace.tsx](src/Workspace.tsx) |
| Opt-in browser storage | [device.ts](src/device.ts) |

### Tests

Run `npm test` for ledger, provider and [voice regression tests](voice-audit.test.mjs). These use fictional inputs and mocked provider responses. Run `npm run build` for the TypeScript check and production bundle.

With the local server running, use `npm run test:browser` for the English and Hindi journeys, `node regional.browser.mjs` for the other nine languages, and `node mock.browser.mjs` for simulated provider flows. See the [developer guide](docs/development.md#tests) for Chromium setup and test options.

### Language support

The nine additional translations are machine-assisted drafts. Native-speaker review is welcome, especially for wage and payment terminology. The language selector also sets the requested speech and document language. The regional browser tests use mocked provider responses, so they verify the application workflow without measuring live recognition quality or model availability. Use explicit dates, amounts and rates, and review each entry before confirming.
