# Hisaab · हिसाब

Hisaab helps daily-wage workers keep their own record of work, advances and payments. Speak or type in **Hindi or English** to estimate how much remains unpaid and check where an attendance sheet differs from your record.

[Open Hisaab](https://hisaab-beta-livid.vercel.app/) · [Developer guide](docs/development.md)

## Try the fictional demo

Choose **See how Hisaab works** on the home page. The demo opens a sample record for the Green Park construction site. It requires no sign-in and uses no Sarvam credits.

1. Open **My Hisaab**. Five full days at ₹700 and one half-day at ₹350 add up to ₹3,850. After a ₹2,000 advance, the **estimated balance is ₹1,850**.
2. Open **Compare Records**. The worker marked 4 December as a full day. The second record marked it absent.
3. Edit the second record to **Full day** and confirm. The difference clears. The balance stays at ₹1,850 because the worker’s own entries haven’t changed.

![Hisaab compares both records for 4 December 2025 and flags a ₹700 difference for review. Each record has its own Edit button.](docs/attendance-review.png)

The ₹700 is already included in the worker’s estimate. The comparison shows which date to check together, without deciding which record is correct.

## Start your own record

Select **Tell us about your work** and describe your work in your own words.

> मैंने पाँच दिन काम किया। मेरी दिहाड़ी सात सौ रुपये थी। मुझे दो हज़ार रुपये एडवांस मिले।
>
> I worked five days at ₹700 a day and received a ₹2,000 advance.

Review the transcript and edit the fields before confirming. For this entry, Hisaab calculates **5 × ₹700 − ₹2,000 = ₹1,500**. You can add dates later to compare attendance without counting those days again.

Use **Review & export** to download or copy a summary. You can also edit a WhatsApp message before choosing a recipient and sending it yourself.

## How Hisaab uses Sarvam AI

Built for the Sarvam AI Hackathon, Hisaab uses four services to help workers record and review their wages.

| Task | Model or service | Result |
| --- | --- | --- |
| Transcribe speech | Saaras v4 | A transcript the worker can check |
| Extract work details | Sarvam 105B | Editable days, dates, rates and payments |
| Read an attendance sheet | Sarvam Document AI | Entries to review from a photo or single-page PDF |
| Read the balance aloud | Bulbul | A spoken summary on request |

**The worker confirms the entries.** Hisaab’s [wage calculator](src/ledger.ts) uses integer paise for the arithmetic. If a half-day rate is missing, Hisaab flags the gap instead of assuming half the full-day rate.

## Privacy and storage

By default, reloading or closing the tab clears the record. **Save on this device** keeps a copy in the current browser. Anyone using that browser may see it, and clearing browser data can erase it. **Delete saved record** removes the stored copy.

Voice, document and playback requests send the relevant recording, file or summary to Sarvam through the server. Manual entry works without these services.

## Run locally

With Node.js 24 and npm installed, run the following from the repository root.

```sh
npm ci
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000). The demo and manual entry work without an API key. The [developer guide](docs/development.md) covers optional Sarvam setup, tests, credit usage and Vercel deployment.
