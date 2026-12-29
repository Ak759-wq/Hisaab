import { regionalEvidence, regionalNarration } from "./regional.mjs";
import {
  digits,
  decimalText,
  intakeFields,
  futureWork,
  pendingMoney,
} from "./intake.mjs";
import { z } from "zod";
export function joinAudio(parts) {
  // Sarvam's JS example joins the encoded fragments before decoding.
  const encoded = z.array(z.string().min(1)).min(1).parse(parts).join("");
  return z.base64().min(4).parse(encoded);
}
export const lang = z.enum([
  "en-IN",
  "hi-IN",
  "kn-IN",
  "ta-IN",
  "te-IN",
  "ml-IN",
  "bn-IN",
  "mr-IN",
  "gu-IN",
  "pa-IN",
  "or-IN",
]);
export const context = z.enum([
  "work",
  "setup",
  "payments",
  "second",
  "intake",
  "field",
]);
const money = z.preprocess(
  decimalText,
  z
    .string()
    .regex(/^\d{1,8}(\.\d{1,2})?$/)
    .nullish(),
);
const row = z.object({
  date: z.iso.date().nullish().catch(null),
  kind: z
    .enum(["full", "half", "absent", "payment", "advance"])
    .nullish()
    .catch(null),
  note: z.string().max(200).nullish(),
  amount: money.catch(null),
});
const count = z
  .preprocess(
    (v) =>
      typeof v === "string" && /^\d{1,4}$/.test(digits(v.trim()))
        ? Number(digits(v.trim()))
        : v,
    z.number().int().min(1).max(9999).nullish(),
  )
  .catch(null);
const draft = z.object({
  fullDays: count,
  halfDays: count,
  received: money.catch(null),
  site: z.string().max(100).nullish(),
  full: money.catch(null),
  half: money.catch(null),
  rows: z.array(row).max(100).nullish(),
});
export const months = [
  "jan(?:uary)?|जनवरी",
  "feb(?:ruary)?|फरवरी|फ़रवरी",
  "mar(?:ch)?|मार्च",
  "apr(?:il)?|अप्रैल",
  "may|मई",
  "jun(?:e)?|जून",
  "jul(?:y)?|जुलाई",
  "aug(?:ust)?|अगस्त",
  "sep(?:t(?:ember)?)?|सितंबर|सितम्बर",
  "oct(?:ober)?|अक्टूबर",
  "nov(?:ember)?|नवंबर|नवम्बर",
  "dec(?:ember)?|दिसंबर|दिसम्बर",
].map((pattern, index) =>
  [
    pattern,
    ...["kn", "ta", "te", "ml", "bn", "mr", "gu", "pa", "or"].map((locale) =>
      new Date(2024, index, 1).toLocaleString(locale, { month: "long" }),
    ),
  ].join("|"),
);
// Only prefill numeric candidates supported by the recognized text.
// Ambiguous dates and unrecognized number words require manual completion.
export function speechDraft(raw, transcript, mode) {
  const data = draft.parse(raw);
  const source = digits(transcript.toLowerCase());
  const numbers = regionalEvidence(
    source.replace(/(\d),(?=\d{3}(?:\D|$))/g, "$1"),
  );
  const grounded = (value) => {
    if (!value) return null;
    // A calendar number or a count alone is not evidence of a wage.
    for (const match of numbers.matchAll(/\d+(?:\.\d+)?/g)) {
      if (Number(match[0]) !== Number(value)) continue;
      const left = numbers.slice(0, match.index).trimEnd();
      const right = numbers.slice(match.index + match[0].length).trimStart();
      if (
        /(?:₹|rs\.?|inr|rate(?: is| of)?|earned|received|paid|advance(?: of)?|payment(?: of)?|दर|मिले|मिला|रुपये|मजदूरी|मज़दूरी)$/.test(
          left,
        ) ||
        /^(?:rupees?|rs\b|inr\b|per day|a day|रुप[यए]|रू|प्रतिदिन)/.test(right)
      )
        return value;
    }
    return null;
  };
  function date(value) {
    if (!value) return null;
    const [year, month, day] = value.split("-");
    if (source.includes(value)) return value;
    const name = "(?:" + months[Number(month) - 1] + ")";
    const d = "0?" + Number(day) + "(?:st|nd|rd|th)?";
    const join = "(?:, *(?:and |और )?| +(?:and |और )?)";
    const more = "(?:" + join + "[0-3]?[0-9](?:st|nd|rd|th)?)*";
    const end = "[ ,.]+" + year + "(?![0-9])";
    const before = "(?:^|[^0-9])" + d + more + " +(?:of +)?" + name + end;
    const after =
      "(?:^|[^a-z])" + name + " +(?:[0-3]?[0-9]" + join + ")*" + d + more + end;
    return new RegExp(before + "|" + after).test(source) ? value : null;
  }
  // Match whole words in either script, preserving the original display text.
  const tokens = (s) =>
    " " +
    digits(s.normalize("NFC").toLowerCase())
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
      .trim() +
    " ";
  const site =
    data.site &&
    tokens(data.site).trim() &&
    tokens(transcript).includes(tokens(data.site))
      ? data.site
      : null;
  const pay = mode === "payments";
  const intake = mode === "intake";
  // Keep explicitly received money out of rates in work and setup drafts too.
  const paymentMention =
    /मिले|मिला|एड[वम]ा|अग्रिम|भुगतान|\b(?:received|got|paid|advance|payment)\b/u.test(
      source,
    );
  const fields =
    intake || pay || paymentMention
      ? intakeFields(numbers, data, grounded)
      : null;
  // Currency alone cannot establish which way money moved.
  const incomingAmounts = new Set(
    [fields?.received, ...(fields?.receipts ?? [])].filter(Boolean).map(Number),
  );
  function receipt(value) {
    if (!pay || !value || pendingMoney(source)) return null;
    if (incomingAmounts.has(Number(value))) return value;
    // Dated speech may not match a short receipt pattern. Check each
    // clause independently to avoid treating earnings as an advance.
    const clauses = numbers.split(/[।!?;\n]|\.(?!\d)| और |\band\b/u);
    return clauses.some((s) => {
      const mentions = [...s.matchAll(/\d+(?:\.\d+)?/g)];
      return (
        mentions.some((m) => Number(m[0]) === Number(value)) &&
        /\b(?:i received|i got|i was paid|paid me|mujhe .*mil[ae])\b|मुझे .*मिल[ाे]|(?:एडवांस|advance|अग्रिम) (?:लिया|लिए|ली)/u.test(
          s,
        ) &&
        !/earned|कमाए|per day|daily rate|दिहाड़ी|कमाई|नहीं|नही|\bnot\b/u.test(
          s,
        ) &&
        mentions.filter(
          (m) =>
            /₹\s*$/.test(s.slice(0, m.index)) ||
            /^\s*(?:rupees?|रुपये)/.test(s.slice(m.index + m[0].length)),
        ).length <= 1
      );
    })
      ? grounded(value)
      : null;
  }
  const rows =
    futureWork(source) && (intake || mode === "work") ? [] : data.rows || [];
  const dated = rows.filter((r) => date(r.date));

  return {
    ...(intake
      ? {
          ...(fields.gross ? { gross: fields.gross } : {}),
          ...(fields.earnedToday &&
          !fields.fullDays &&
          !fields.halfDays &&
          !dated.length
            ? { earnedToday: true }
            : {}),
          fullDays: fields.fullDays,
          halfDays: fields.halfDays,
          received: fields.received,
          ...(fields.paymentQuestion
            ? { paymentQuestion: fields.paymentQuestion }
            : {}),
          ...(fields.ambiguousPayment ? { ambiguousPayment: true } : {}),
          ...(fields.receipts.length ? { receipts: fields.receipts } : {}),
          ...(fields.reviewPayments ? { reviewPayments: true } : {}),
        }
      : {}),
    site,
    full: fields ? fields.full : grounded(data.full),
    half: fields ? fields.half : grounded(data.half),
    rows: (intake ? dated : rows).map((r) => ({
      ...r,
      date: date(r.date),
      amount: receipt(r.amount),
      kind: (pay
        ? ["advance", "payment"]
        : ["full", "half", "absent"]
      ).includes(r.kind)
        ? r.kind
        : null,
    })),
    transcript,
  };
}
export function attendance(raw) {
  const { site, rows } = draft.parse(raw);
  if (!rows?.length) throw new Error("No attendance");
  return {
    site,
    rows: rows.map(({ date, kind }) => ({
      date,
      kind: ["full", "half", "absent"].includes(kind) ? kind : null,
    })),
  };
}
export const calculation = z
  .object({
    earned: z.number().int().nonnegative(),
    paid: z.number().int().nonnegative(),
    excluded: z.number().int().nonnegative(),
    issues: z.number().int().nonnegative(),
    demo: z.boolean(),
    language_code: lang,
  })
  .strict();
export function narration(values) {
  const { earned, paid, excluded, issues, demo, language_code } =
    calculation.parse(values);
  if (!["hi-IN", "en-IN"].includes(language_code))
    return regionalNarration(values);
  const hi = language_code === "hi-IN";
  function cash(p) {
    const n = Math.abs(p);
    return (
      (p < 0 ? (hi ? "ऋणात्मक " : "minus ") : "") +
      Math.floor(n / 100) +
      (Math.floor(n / 100) === 1
        ? hi
          ? " रुपया"
          : " rupee"
        : hi
          ? " रुपये"
          : " rupees") +
      (n % 100
        ? " " +
          (n % 100) +
          (n % 100 === 1 ? (hi ? " पैसा" : " paisa") : hi ? " पैसे" : " paise")
        : "")
    );
  }
  return hi
    ? [
        demo ? "काल्पनिक डेमो।" : "",
        "दर्ज कमाई " + cash(earned) + "।",
        paid ? "प्राप्त राशि " + cash(paid) + "।" : "कोई भुगतान दर्ज नहीं है।",
        (excluded ? "आंशिक शेष " : "अनुमानित शेष ") + cash(earned - paid) + "।",
        excluded ? "दर नहीं होने के कारण " + excluded + " दिन नहीं जोड़े गए।" : "",
        issues ? issues + " तारीखों की जाँच करें।" : "",
      ]
        .join(" ")
        .trim()
    : [
        demo ? "Fictional demo." : "",
        "Recorded earnings are " + cash(earned) + ".",
        paid ? "You received " + cash(paid) + "." : "No payments recorded.",
        (excluded ? "The partial balance is " : "The estimated balance is ") +
          cash(earned - paid) +
          ".",
        excluded
          ? "Entries excluded because a rate is missing: " + excluded + "."
          : "",
        issues ? "Attendance dates to check: " + issues + "." : "",
      ]
        .join(" ")
        .trim();
}
