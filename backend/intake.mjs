// Read only explicit statements. Keep the original transcript for the review screen.
export function digits(text) {
  return text.replace(/[०-९০-৯૦-૯੦-੯୦-୯೦-೯௦-௯౦-౯൦-൯]/g, (d) =>
    String((d.charCodeAt(0) % 128) - 102),
  );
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
// Saaras can return Hindi in Latin script. Normalize only for evidence
// checks, so the review screen still shows exactly what the worker said.
const romanUnits = new Map([
  ["ek", 1],
  ["do", 2],
  ["teen", 3],
  ["chaar", 4],
  ["char", 4],
  ["paanch", 5],
  ["panch", 5],
  ["chhe", 6],
  ["chhah", 6],
  ["saat", 7],
  ["aath", 8],
  ["nau", 9],
  ["das", 10],
]);
function romanHindi(text) {
  if (
    !/\b(?:aur|aaj|ma[zj]d(?:oo?|u)ri|kamaye|kamaya|liya|din|diha+[rd]i|mujhe|mujhko|rupaye|rupay|rupye|sau|ha[zj]aa?r|nhi|nahin|nahi|mile|mila)\b/.test(
      text,
    )
  )
    return text;
  return (
    text
      // Restrict number words such as "do" to numeric phrases.
      .replace(
        /\b[a-z]+(?= (?:sau|hazaar|hazar|hajaar|hajar|(?:poore |pure |aadha |adha |aadhe |adhe )?din)\b)/g,
        (w) => String(romanUnits.get(w) ?? w),
      )
      .replace(/(\d) sau (?:pachas|pachaas)\b/g, "$1 सौ पचास")
      .replace(/(\d) sau\b/g, "$1 सौ")
      .replace(/(\d) ha[zj]aa?r\b/g, "$1 हजार")
      .replace(/\b(?:roz|roj)(?:ana)?\b/g, "रोज")
      .replace(/\bma[zj]d(?:oo?|u)ri\b/g, "मजदूरी")
      .replace(/\bhain\b/g, "हैं")
      .replace(/(mile|मिले) the\b/g, "$1 थे")
      .replace(/\bsaa?dhe\b/g, "साढ़े")
      .replace(/\bdhai din\b/g, "ढाई दिन")
      .replace(/\baur\b/g, "और")
      .replace(/\baa?dh[ae] din (?:ke|ka|ki)\b/g, "आधे दिन के")
      .replace(/\b(?:poore|pure) din\b/g, "पूरे दिन")
      .replace(/\b(?:aadha|adha|aadhe|adhe) din\b/g, "आधा दिन")
      .replace(/\bdin\b/g, "दिन")
      .replace(/\bkiya\b/g, "किया")
      .replace(/\bmeri\b/g, "मेरी")
      .replace(/\bdiha+[rd]i\b/g, "दिहाड़ी")
      .replace(/\bthi\b/g, "थी")
      .replace(/\bkarna hai\b/g, "करना है")
      .replace(/\bhai\b/g, "है")
      .replace(/\b(?:mujhe|mujhko)\b/g, "मुझे")
      .replace(/\b(?:rupaye|rupay|rupye|rupees?)\b/g, "रुपये")
      .replace(/\badvance(?= (?:mile\b|mila\b|मिले|मिला))/g, "एडवांस")
      .replace(/\bmile\b/g, "मिले")
      .replace(/\bmila\b/g, "मिला")
      .replace(/\b(?:nhi|nahi|nahin)\b/g, "नहीं")
      .replace(/\b(?:baaki|baki)\b/g, "बाकी")
      .replace(/\b(?:chutti|chhutti)\b/g, "छुट्टी")
      .replace(/\bpehle\b/g, "पहले")
      .replace(/\bbaad\b/g, "बाद")
  );
}

export function words(text) {
  return romanHindi(text)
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

const planned =
  /करूँगा|करूंगा|करूँगी|करूंगी|करेंगे|करना है|करने वाला|करने वाली|करना होगा|अगले|आने वाले|\b(?:will|would|planning|plan to|scheduled|karunga|karungi|karenge|agle|karna hai|tomorrow|going to|next|promised)\b/u;
// A shortfall, loan or hypothetical receipt is not a payment.
const unclearMoney =
  /\b(?:should have|could have|would have|supposed to|meant to|yet to|expected|shortfall|less than|more than|short by|no (?:advance|payment|money|wages?)|loan|borrowed|still waiting|didn['’]t|haven['’]t|hasn['’]t|not received|did not|no money|not been paid)\b|अधिक मिले|ज़्यादा मिले|ज्यादा मिले|कम मिले|उधार|मिलना था|नहीं मिला/u;
const pending =
  /नहीं लि(?:या|ए)|नही लि(?:या|ए)|मिलने (?:हैं|है|थे|था|वाले|वाला)|मिलना|मिलेगा|मिलेंगे|बाकी|बकाया|देना है|नहीं मिल|नही मिल|\b(?:nhi|nahi|nahin)\b|\b(?:i|we) (?:paid|spent|gave|sent)\b|\b(?:milega|milenge|milna|milne|will|promised|pending|unpaid|due|owed|expecting|not yet|to receive|haven't|never|not paid)\b/u;
export const futureWork = (text) => planned.test(text);
// Corrections may mention both amounts. Neither is a separate receipt.
const correction =
  /\b(?:sorry|i mean|correction|make that|rather than|no[ ,]+(?:only )?₹?\d+)\b|मेरा मतलब|माफ़? कीजिए|असल में|नहीं[, ]+₹?\d/u;
const needsReview = (text) =>
  unclearMoney.test(text) ||
  correction.test(text) ||
  /अभी तक [^।.!?]{0,60}इस महीने ही मिले/u.test(text);
// A receipt and a refund in the same statement need separate review.
const outgoing =
  /\b(?:returned|repaid|refunded|paid back|gave back|kharch|wapas|vaapas|diya|lautaya)\b|वापस|लौटा|खर्च|चुकाया|मैंने [^।.!?]{0,80}(?:दिया|दिए|दिये|भेजे)/u;
export const pendingMoney = (text) =>
  pending.test(text) || needsReview(text) || outgoing.test(text);

export function intakeFields(text, data, grounded) {
  const normalized = words(text.replace(/[ \t]+/g, " ").replace(/₹\s*/g, "₹"))
    .replace(/(\d)\s*\/\s*day\b/g, "$1 per day")
    .replace(/(\d)\s*\/\s*दिन/gu, "$1 प्रति दिन")
    .replace(/\bmaine\b/g, "मैंने")
    .replace(/\badvance नहीं (?:liya|lia|liye)\b/gu, "एडवांस नहीं लिया")
    .replace(/\badvance में (?=लिया|लिए|ली|मिले|मिला)/gu, "एडवांस ")
    .replace(/एडवांस में (?=लिया|लिए|ली|मिले|मिला)/gu, "एडवांस ")
    .replace(/\bpayment (?=मिला|मिले)/gu, "")
    .replace(
      /\bi took (?:a |an )?(₹?\d+(?:\.\d+)?(?: rupees?)?) advance(?=$|[.,!])/g,
      "i received $1 advance",
    )
    .replace(
      /\btotal earnings (₹?\d+(?:\.\d+)?(?: रुपये)?) (?:थी|थे|है)(?=$|[।.,!])/gu,
      "कुल कमाई $1",
    )
    .replace(
      /\badvance\b(?= (?:liya\b|lia\b|liye\b|लिया|लिए|ली|मिले|मिला))/gu,
      "एडवांस",
    )
    .replace(/(एडवांस|अग्रिम) (?:liya|lia|liye)\b/gu, "$1 लिया")
    .replace(/(कमाए|कमाये|कमाया|\bkamaye) (?=मैंने ₹?\d)/gu, "$1। ")
    .replace(/रोज़?(?:ाना)? (?:की |ki )?(?=मज़?दूरी|दिहाड़ी)/gu, "")
    .replace(/डेली (?:रेट|वेज)/gu, "दैनिक दर")
    .replace(/(?:मेरी |मेरा )?दैनिक (?=₹?\d+(?: रुपये)? (?:थी|है))/gu, "दैनिक दर ")
    .replace(
      /\b(\d{1,4}) (?:days? and a half\b|and a half days?\b)/g,
      "$1 days and 1 half day",
    )
    .replace(/\b(\d{1,4})\.5 days?\b/g, "$1 days and 1 half day")
    .replace(/साढ़े (\d{1,4}) दिन/gu, "$1 दिन और 1 आधा दिन")
    .replace(/ढाई दिन/gu, "2 दिन और 1 आधा दिन")
    .replace(/डेढ़ दिन/gu, "1 दिन और 1 आधा दिन")
    .replace(
      /(^| और |मैंने |maine |[।,;.]\s*)आधा दिन(?! (?:के|की|का|दर|मजदूरी|कीमत|पहले|बाद)(?: |$))/gu,
      (_, prefix) => prefix + "1 आधा दिन",
    )
    .replace(
      /\b(?:i )?(?:received|got|was paid) (₹?\d+(?:\.\d+)?(?: rupees?)?) (?:per day|a day)\b/g,
      "$1 per day",
    )
    .replace(/(per day) for (\d+ days?)\b/g, "$1, $2");
  const sentences = normalized
    // Split a trailing rate so it is independent of either count.
    .replace(
      /(\d+) days and 1 half day at (?=₹?\d)/g,
      "$1 days and 1 half day, ",
    )
    .replace(/\b(?:a|an) half[- ]day\b(?! (?:rate|wage))/g, "1 half day")
    .split(
      /[।!?\n,;]|\.(?!\d)| और |\band\b|(?<=किया|थी|है) (?=मेरी |मुझे |दिहाड़ी )/u,
    )
    .map((s) => s.trim());
  const amount = String.raw`₹?(\d{1,8}(?:\.\d{1,2})?)(?: (?:रुपये|रुपए|रुपया|रु|rupees?))?`;
  const dayRate = new RegExp(
    "^(?:मेरी |मेरा |mera |meri |my )?(?:दिहाड़ी|दिहाडी|दैनिक मजदूरी|दैनिक दर|मज़दूरी|मजदूरी|daily (?:rate|wage))(?: थी| है| is| was|:)? " +
      amount +
      "(?: थी| था| है| tha| thi| hai| रुपये प्रतिदिन)?$",
    "u",
  );
  const perDay = new RegExp(
    "^" + amount + " (?:रोज़|रोज|प्रतिदिन|प्रति दिन|per day|a day)$",
    "u",
  );
  const workedAt = new RegExp(
    "^(?:i )?worked (?:[0-9]{1,4}|one|two|three|four|five|six|seven|eight|nine|ten) (?:full )?days? at " +
      amount +
      " (?:per day|a day)$",
    "u",
  );
  // A time reference qualifies the receipt, never the work count.
  const payment = new RegExp(
    "^(?:[0-9]{1,4} दिन पहले )?(?:मुझे |मुझको )?(?:(?:एडवांस|अग्रिम|अडवांस) (?:में )?)?" +
      amount +
      " (?:(?:एडवांस|अग्रिम|एडमास|अडवांस) )?मिल(?:े|ा)(?: थे| हैं| था| है)?$",
    "u",
  );
  const tookAdvance = new RegExp(
    "^(?:मैंने )?" + amount + " (?:एडवांस|अग्रिम) (?:लिया|लिए|ली)(?: था| थे)?$",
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
  // A correction immediately after a rate or count invalidates that
  // clause, while a later corrected payment leaves the work intact.
  const revised = new Set();
  let previous = "";
  for (const clause of sentences) {
    if (!clause) continue;
    if (previous && clause.search(correction) === 0) revised.add(previous);
    previous = clause;
  }
  function field(candidate, patterns, role) {
    const mentions = sentences.filter(role);
    if (mentions.length !== 1 || uncertain.test(mentions[0])) return null;
    const clause = mentions[0];
    if (revised.has(clause) || correction.test(clause)) return null;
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
  // Only split explicit receipts. Never silently count the first or last amount
  // in a list or assume that equal amounts are separate payments.
  const receiptPatterns = [payment, tookAdvance, paid];
  const byClause = new Map();
  const justMoney = new RegExp("^" + amount + "$", "u");
  const currency = /₹|रुपये|रुपए|rupees?/u;
  let unsafe = false;
  for (let i = 0; i < sentences.length; i++) {
    const s = sentences[i];
    if (!receivedCue.test(s)) continue;
    if (pending.test(s) || uncertain.test(s)) {
      unsafe = true;
      continue;
    }
    const direct = receiptPatterns.map((re) => s.match(re)).find(Boolean);
    if (!direct) {
      unsafe = true;
      continue;
    }
    const before = sentences[i - 1]?.replace(/^(?:मुझे|मुझको) /u, "");
    const after = sentences[i + 1];
    // Index by transcript clause, so a middle receipt shared by two
    // conjunctions is included once. Equal separate receipts still need review.
    if (before && currency.test(before) && justMoney.test(before))
      byClause.set(i - 1, before.match(justMoney)[1]);
    byClause.set(i, direct[1]);
    if (after && currency.test(after) && justMoney.test(after))
      byClause.set(i + 1, after.match(justMoney)[1]);
  }
  const parts = [...byClause.values()];
  // Gross earnings are separate from cash already received.
  const grossPatterns = [
    new RegExp(
      "^(?:मैंने |maine )?(?:कुल |kul |total )?" +
        amount +
        " (?:कमाए|कमाये|कमाया|कमाई की|kamaa?(?:ye|ya|e|ye the))(?: थे| हैं)?$",
      "u",
    ),
    new RegExp(
      "^(?:i )?(?:earned|made|total earnings (?:were|was)) (?:a total of )?" +
        amount +
        "(?: in total| total)?$",
      "u",
    ),
    new RegExp("^(?:मेरी )?(?:कुल )?कमाई " + amount + "(?: थी| है)?$", "u"),
  ];
  const grossClauses = sentences.flatMap((s) => {
    // Strip a relative day only for matching the earnings clause. Keep the
    // original clause so it cannot be counted again as an incoming payment.
    const clause = s
      .replace(
        /^(?:(?:आज|aa?j|today) |(मैंने|i) (?:आज|aa?j|today) )/u,
        (_, subject) => (subject ? subject + " " : ""),
      )
      .replace(/ (?:आज|aa?j|today)$/u, "");
    const m = grossPatterns.map((p) => clause.match(p)).find(Boolean);
    return m ? [{ s, amount: m[1], today: clause !== s }] : [];
  });
  const gross =
    grossClauses.length === 1 &&
    !planned.test(normalized) &&
    !correction.test(normalized) &&
    // Negating a separate advance does not retract the stated earnings.
    !/\b(?:not|would|could|should|if)\b|नहीं|अगर/u.test(
      normalized.replace(/(?:एडवांस|अग्रिम) नहीं (?:लिया|लिए|मिला|मिले)/gu, ""),
    )
      ? grossClauses[0]
      : undefined;
  const moneyMentions = sentences.filter(
    (s) =>
      s !== gross?.s &&
      currency.test(s) &&
      !dailyCue.test(s) &&
      !halfCue.test(s) &&
      /\d/.test(s),
  );
  const many = parts.length > 1 || moneyMentions.length > 1;
  const receipts =
    many &&
    !unsafe &&
    !pendingMoney(normalized) &&
    parts.length >= 2 &&
    parts.length <= 10 &&
    parts.length >= moneyMentions.length &&
    parts.every((v) => Number(v) > 0)
      ? parts
      : [];
  // "Paid" alone doesn't tell us which way money moved.
  const incoming =
    /मिले|मिला|प्राप्त|(?:एडवांस|अग्रिम) (?:लिया|लिए|ली)|\b(?:received|got|was paid|were paid|paid me|paid us)\b/u;
  const received =
    many || pendingMoney(normalized) || !incoming.test(normalized)
      ? null
      : field(
          gross && parts.length === 1 ? null : data.received,
          receiptPatterns,
          (s) => receivedCue.test(s),
        );
  // A lone "I took ₹…" after explicit earnings can be a mistranscribed
  // advance. Offer the amount for confirmation, never as a deduction.
  const possibleReceipt =
    gross &&
    !received &&
    !many &&
    !pendingMoney(normalized) &&
    !/कर्ज|क़र्ज़|ऋण|लोन|खर्च|वापस|जमा|किराया|उधार/u.test(normalized)
      ? moneyMentions[0]?.match(
          /^मैंने ₹?(\d{1,8})(?: रुपये)?(?: [\p{L}\p{M}]+){0,2} (?:लिया|लिए|ली)$/u,
        )?.[1]
      : undefined;
  // A full-day count and a half-day count can coexist. Never sum multiple
  // statements or fill a number dropped by the speech recognizer.
  // Keep both halves of a fractional count together when checking time
  // qualifiers. A separate "advance five days ago" must not erase the work.
  const countClauses = normalized
    .split(/[।!?\n,;]|\.(?!\d)/u)
    .flatMap((sentence) => {
      const clause = sentence.replace(
        /\b(?:a|an) half[- ]day\b(?! (?:rate|wage))/g,
        "1 half day",
      );
      if (
        /(?:\b1 half day|\b1 आधा दिन)/.test(clause) &&
        (planned.test(clause) ||
          /\b(?:ago|later|off|leave|did not work|didn['’]t work|never worked)\b|काम नहीं|काम नही|छुट्टी|पहले|बाद/u.test(
            clause,
          ))
      )
        return [];
      return clause.split(/ और |\band\b/u);
    });
  function count(pattern, candidate) {
    const matches = countClauses.flatMap((s) =>
      Array.from(s.matchAll(pattern), (m) => ({ n: Number(m[1]), s })),
    );
    const worked = matches.filter(
      ({ s }) =>
        !planned.test(s) &&
        !/(?:छुट्टी|छुट्टियाँ|अनुपस्थित|पहले|बाद|हर दिन|\b(?:ago|later|within|after|next|off|absent|leave|holiday|holidays)\b)/u.test(
          s,
        ),
    );
    if (worked.length !== 1 || uncertain.test(worked[0].s)) return null;
    const statement = worked[0];
    if (revised.has(statement.s.trim()) || correction.test(statement.s))
      return null;
    if (/\bper \d+ (?:full |half )?days?\b/.test(statement.s)) return null;
    const n = statement.n;
    return n > 0 && (candidate == null || candidate === n) ? n : null;
  }
  return {
    gross: gross?.amount,
    earnedToday: gross?.today,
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
    received,
    receipts,
    reviewPayments: many && !receipts.length && !correction.test(normalized),
    ambiguousPayment:
      !received &&
      !receipts.length &&
      (!!possibleReceipt || needsReview(normalized)),
    // "More" might be a difference, not a receipt. Never deduct this suggestion.
    paymentQuestion:
      possibleReceipt ??
      (!pending.test(normalized) &&
      sentences.filter((s) => receivedCue.test(s)).length === 1
        ? normalized.match(
            /\bi (?:received|got) ₹?\d{1,8}(?: rupees?)?[., ]+(?:sorry|i mean|make that)[, ]+(?:only )?₹?(\d{1,8})(?: rupees?)?[.! ]*$/u,
          )?.[1]
        : undefined) ??
      (!many &&
      !received &&
      sentences.filter((s) => receivedCue.test(s)).length === 1
        ? sentences
            .find((s) => receivedCue.test(s))
            ?.match(/^मुझे ₹?(\d{1,8}) रुपये अधिक मिले$/u)?.[1]
        : undefined),
  };
}
