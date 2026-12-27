// Read only explicit statements. Keep the original transcript for the review screen.
export function digits(text) {
  return text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 2406));
}
export function decimalText(value) {
  if (typeof value === "number") return String(value);
  if (typeof value !== "string") return value;
  const s = digits(value.trim())
    .replace(/^(?:₹|inr|rs\.?)\s*/i, "")
    .replace(/\s*(?:rupees?|रुपये|रुपए)$/i, "");
  return /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(s)
    ? s.replaceAll(",", "")
    : s;
}

const units = "शून्य एक दो तीन चार पाँच छह सात आठ नौ दस".split(" ");
function words(text) {
  return text
    .normalize("NFD")
    .replace(/पांच/g, "पाँच")
    .replace(/(?<![\p{L}\p{M}])छः(?![\p{L}\p{M}])/gu, "छह")
    .replace(/(?:एड|अड)(?:वां|मां|वा|मा|वान्|मान्)स/g, "एडवांस")
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (w) =>
      String(
        "zero one two three four five six seven eight nine ten"
          .split(" ")
          .indexOf(w),
      ),
    )
    .replace(/हज़ार/g, "हजार")
    .replace(
      /(?<![\p{L}\p{M}])(?:एक|दो|तीन|चार|पाँच|छह|सात|आठ|नौ|दस)(?![\p{L}\p{M}])/gu,
      (w) => String(units.indexOf(w)),
    )
    .replace(
      /(\d) सौ (दस|बीस|तीस|चालीस|पचास|साठ|सत्तर|अस्सी|नब्बे)(?![\p{L}\p{M}])/gu,
      (_, n, tail) =>
        String(
          +n * 100 +
            10 *
              "शून्य दस बीस तीस चालीस पचास साठ सत्तर अस्सी नब्बे"
                .split(" ")
                .indexOf(tail),
        ),
    )
    .replace(/(?<![\d.])(\d{1,2}) हजार (\d) सौ(?![\p{L}\p{M}])/gu, (_, th, h) =>
      String(+th * 1000 + +h * 100),
    )
    .replace(/(?<![\d.])(\d{1,2}) (हजार|सौ)(?![\p{L}\p{M}])/gu, (_, n, scale) =>
      String(n * (scale === "सौ" ? 100 : 1000)),
    );
}

export function intakeFields(text, data, grounded) {
  const normalized = words(text.replace(/[ \t]+/g, " ").replace(/₹\s*/g, "₹"));
  const sentences = normalized
    .split(
      /[।!?\n,;]|\.(?!\d)| और |\band\b|(?<=किया|थी|है) (?=मेरी |मुझे |दिहाड़ी )/u,
    )
    .map((s) => s.trim());
  const amount = String.raw`₹?(\d{1,8}(?:\.\d{1,2})?)(?: (?:रुपये|रुपए|रुपया|रु|rupees?))?`;
  const dayRate = new RegExp(
    "^(?:मेरी |मेरा |my )?(?:दिहाड़ी|दिहाडी|दैनिक मजदूरी|मज़दूरी|मजदूरी|daily (?:rate|wage))(?: थी| है| is| was|:)? " +
      amount +
      "(?: थी| है| रुपये प्रतिदिन)?$",
    "u",
  );
  const perDay = new RegExp(
    "^" + amount + " (?:रोज़|रोज|प्रतिदिन|प्रति दिन|per day|a day)$",
    "u",
  );
  const workedAt = new RegExp(
    "^i worked (?:[0-9]{1,4}|one|two|three|four|five|six|seven|eight|nine|ten) (?:full )?days? at " +
      amount +
      " (?:per day|a day)$",
    "u",
  );
  const payment = new RegExp(
    "^(?:मुझे |मुझको )?(?:(?:एडवांस|अग्रिम|अडवांस) (?:में )?)?" +
      amount +
      " (?:(?:एडवांस|अग्रिम|एडमास|अडवांस) )?मिल(?:े|ा)(?: थे| हैं| था| है)?$",
    "u",
  );
  const paid = new RegExp(
    "^(?:i )?(?:received|got|was paid) (?:an advance of )?" +
      amount +
      "(?: (?:as )?(?:an )?advance)?$",
    "u",
  );
  const halfRate = new RegExp(
    "^(?:आध[ेा] दिन (?:के|का|की)(?: दर| दिहाड़ी| मज़दूरी)?|half[- ]day (?:rate|wage))(?: थी| है| is| was|:)? " +
      amount +
      "(?: थी| है)?$",
    "u",
  );
  const perHalf = new RegExp(
    "^" + amount + " (?:for (?:a )?half[- ]day|per half[- ]day|आधे दिन के लिए)$",
    "u",
  );
  const receivedCue =
    /मिले|मिला|मिलने|प्राप्त|भुगतान|एडवांस|अग्रिम|\b(?:received|got|paid|advance|payment)\b/u;
  const halfCue =
    /आध[ेा] दिन (?:के|का|की)(?= |$)|half[- ]day (?:rate|wage)|(?:for (?:a )?|per )half[- ]day|आधे दिन के लिए/u;
  const dailyCue =
    /दिहाड़ी|दिहाडी|मजदूरी|मज़दूरी|रोज|प्रतिदिन|प्रति दिन|daily |per day|a day|full[- ]day rate|दैनिक दर/u;
  const uncertain =
    /नहीं|नही|बाकी|बकाया|मिलेंगे|मिलना|\b(?:not|never|unpaid|pending|owed|didn't)\b/u;
  function field(candidate, patterns, role) {
    const mentions = sentences.filter(role);
    if (mentions.length !== 1 || uncertain.test(mentions[0])) return null;
    const clause = mentions[0];
    for (const pattern of patterns) {
      const match = clause.match(pattern);
      if (match)
        return candidate == null || Number(candidate) === Number(match[1])
          ? match[1]
          : null;
    }
    if (!candidate) return null;
    // Reject cross-role guesses, even when both numbers appear in the transcript.
    if (
      receivedCue.test(clause) &&
      (dailyCue.test(clause) || halfCue.test(clause))
    )
      return null;
    const amounts = Array.from(clause.matchAll(/\d+(?:\.\d+)?/g));
    if (amounts.length !== 1 || Number(amounts[0][0]) !== Number(candidate))
      return null;
    return grounded(candidate);
  }
  // A full-day count and a half-day count can coexist. Never sum multiple
  // statements or fill a number dropped by the speech recognizer.
  function count(pattern, candidate) {
    const matches = sentences.flatMap((s) =>
      Array.from(s.matchAll(pattern), (m) => ({ n: Number(m[1]), s })),
    );
    if (matches.length !== 1 || uncertain.test(matches[0].s)) return null;
    if (
      /\b(?:ago|later|off|absent|leave|within|after|next)\b|छुट्टी|अनुपस्थित|पहले|बाद|हर दिन/u.test(
        matches[0].s,
      )
    )
      return null;
    if (/\bper \d+ (?:full |half )?days?\b/.test(matches[0].s)) return null;
    const n = matches[0].n;
    return n > 0 && (candidate == null || candidate === n) ? n : null;
  }
  return {
    fullDays: count(
      /(?:^|\s)(\d{1,4}) (?:full[- ]days?\b|days?\b|(?:पूरे |पूरा )?दिन(?![\p{L}\p{M}]))/gu,
      data.fullDays,
    ),
    halfDays: count(
      /(?:^|\s)(\d{1,4}) (?:half[- ]days?\b|आध[ेा] दिन(?![\p{L}\p{M}]))/gu,
      data.halfDays,
    ),
    full: field(
      data.full,
      [dayRate, perDay, workedAt],
      (s) => dailyCue.test(s) && !halfCue.test(s),
    ),
    half: field(data.half, [halfRate, perHalf], (s) => halfCue.test(s)),
    received: field(data.received, [payment, paid], (s) => receivedCue.test(s)),
  };
}
