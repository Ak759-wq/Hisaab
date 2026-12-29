import { regionalField } from "./regional.mjs";
import { digits, words, pendingMoney } from "./intake.mjs";
import { months } from "./validation.mjs";
import { z } from "zod";
export const fieldTypes = ["text", "date", "amount", "count", "kind"];
function parseDate(text) {
  const ordinals =
    "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth".split(
      " ",
    );
  const s = text
    .replace(/\b[a-z]+\b/g, (w) =>
      ordinals.includes(w) ? String(ordinals.indexOf(w) + 1) : w,
    )
    .replace(/(\d)(?:st|nd|rd|th)\b/g, "$1")
    .replace(/,/g, "")
    .replace(/\s+/g, " ");
  if (z.iso.date().safeParse(s).success) return s;
  function date(y, m, d) {
    const iso = [y, m.padStart(2, "0"), d.padStart(2, "0")].join("-");
    return z.iso.date().safeParse(iso).success ? iso : null;
  }
  const numeric = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (numeric) return date(numeric[3], numeric[2], numeric[1]);
  for (const [i, pattern] of months.entries()) {
    const match = s.match(
      new RegExp(
        "^(?:on |the |तारीख )?(?:(\\d{1,2}) (?:of )?(?:" +
          pattern +
          ")|(?:" +
          pattern +
          ") (\\d{1,2})) (\\d{4})$",
        "u",
      ),
    );
    if (match) return date(match[3], String(i + 1), match[1] || match[2]);
  }
  return null;
}
export function fieldValue(field, transcript) {
  const clean = transcript
    .trim()
    .replace(/[।.!]+$/u, "")
    .trim();
  if (field === "text") return clean || null;
  const s = words(regionalField(digits(clean.toLowerCase())))
    .replace(/\s+/g, " ")
    .trim();
  if (field === "date") return parseDate(s);
  if (field === "kind") {
    const types = {
      full: /^(?:full(?: day)?|पूरा दिन|पूरे दिन|pura दिन|present|हाज़िर|हाजिर)$/,
      half: /^(?:half(?:[- ]day)?|आधा दिन|आधे दिन)$/,
      absent: /^(?:absent|छुट्टी|अनुपस्थित|गैरहाजिर)$/,
      payment: /^(?:payment|भुगतान|पेमेंट)$/,
      advance: /^(?:advance|एडवांस|अग्रिम)$/,
      received: /^(?:received|मिले)$/,
    };
    return Object.keys(types).find((k) => types[k].test(s)) ?? null;
  }
  if (pendingMoney(s)) return null;
  const n = s
    .replace(/^zero$/, "0")
    .replace(/^शून्य$/, "0")
    .replace(/(\d) (hundred|thousand)\b/g, (_, v, u) =>
      String(+v * (u === "hundred" ? 100 : 1000)),
    );
  if (field === "count")
    return (
      n.match(/^(\d{1,4})(?: (?:full |half |पूरे |आधे )?(?:days?|दिन))?$/u)?.[1] ??
      null
    );
  if (field === "amount")
    return (
      n
        .replace(/(\d),(?=\d{3}\b)/g, "$1")
        .match(
          /^(?:₹|rs\.?|inr)?\s*(\d{1,8}(?:\.\d{1,2})?)(?: (?:rupees?|रुपये|रुपए|रुपया|रु))?$/u,
        )?.[1] ?? null
    );
  return null;
}
