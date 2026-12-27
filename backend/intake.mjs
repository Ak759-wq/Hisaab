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
    .replace(/हज़ार/g, "हजार")
    .replace(
      /(?<![\p{L}\p{M}])(?:एक|दो|तीन|चार|पाँच|छह|सात|आठ|नौ|दस)(?![\p{L}\p{M}])/gu,
      (w) => String(units.indexOf(w)),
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
  function field(candidate, patterns, cues) {
    const mentions = sentences.filter((s) => cues.test(s));
    if (
      mentions.length > 1 ||
      mentions.some((s) =>
        /नहीं|नही|बाकी|बकाया|\b(?:not|never|unpaid|pending)\b/u.test(s),
      )
    )
      return null;
    for (const pattern of patterns) {
      const match = mentions[0]?.match(pattern);
      if (match)
        return candidate == null || Number(candidate) === Number(match[1])
          ? match[1]
          : null;
    }
    // A number mentioned only in a different clause cannot substantiate this field.
    if (
      mentions.length &&
      !Array.from(mentions[0].matchAll(/\d+(?:\.\d+)?/g)).some(
        (m) => Number(m[0]) === Number(candidate),
      )
    )
      return null;
    return grounded(candidate);
  }
  const days = sentences
    .map((s) =>
      s.match(
        /^(?:मैंने |हमने )?(\d{1,4}) (?:पूरे )?दिन काम किया(?: था| है)?$|^i worked (\d{1,4}) (?:full )?days?$/u,
      ),
    )
    .filter(Boolean);
  const dayStatements = sentences.filter((s) =>
    /\d+ (?:पूरे )?दिन|\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten) (?:full )?days?\b/u.test(
      s,
    ),
  );
  const ambiguousCount =
    dayStatements.length > 1 ||
    dayStatements.some((s) => /नहीं|नही|\b(?:not|never)\b/u.test(s));
  const count =
    days.length === 1 && !ambiguousCount
      ? Number(days[0][1] || days[0][2])
      : null;
  return {
    count: count || null,
    ambiguousCount,
    full: field(
      data.full,
      [dayRate, perDay, workedAt],
      /दिहाड़ी|दिहाडी|मजदूरी|मज़दूरी|रोज|प्रतिदिन|प्रति दिन|daily |per day|a day/u,
    ),
    received: field(
      data.received,
      [payment, paid],
      /मिले|मिला|मिलने|प्राप्त|भुगतान|एडवांस|अडवांस|अग्रिम|\b(?:received|got|paid|advance)\b/u,
    ),
  };
}
