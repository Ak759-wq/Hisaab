import test from "node:test";
import assert from "node:assert/strict";
import { speechDraft } from "./backend/validation.mjs";
const standard = { fullDays: 5, full: "700", received: "2000" };
const none = { fullDays: null, full: null, received: null };
const cases = [
  [
    "Maine aaj 5 din kaam kiya. Meri dihaari ₹700 thi, mujhe ₹2000 advance mile.",
    standard,
  ],
  [
    "मैंने पाँच दिन काम किया। मेरी दिहाड़ी सात सौ रुपये थी। मुझे दो हजार रुपये एडवांस मिले।",
    standard,
  ],
  ["I worked five days. My daily rate was ₹700. I received ₹2,000.", standard],
  [
    "Maine 5 din kaam kiya meri dihaari ₹700 thi mujhe ₹2000 advance mile",
    standard,
  ],
  [
    "Maine 5 din kaam kiya aur meri dihaari ₹700 thi aur mujhe ₹2000 advance mile.",
    standard,
  ],
  [
    "Maine paanch din kaam kiya. Meri dihaadi saat sau rupaye thi. Mujhe do hazaar rupaye advance mile.",
    standard,
  ],
  [
    "Maine 5 din kaam kiya. Meri dihadi 700 thi. Mujhe 2000 advance mile.",
    standard,
  ],
  [
    "Maine 5 din kaam kiya. Meri dihaari ₹700 thi. Mujhe ₹2000 advance nahi mila.",
    { ...standard, received: null },
    standard,
  ],
  [
    "Maine 5 din kaam kiya. ₹2000 advance abhi tak nhi mila.",
    { fullDays: 5, received: null },
    { fullDays: 5, received: "2000" },
  ],
  ["I worked 5 days at ₹700 per day and received ₹2,000.", standard],
  [
    "I worked 5 days at ₹700 per day, I didn't receive ₹2,000.",
    { ...standard, received: null },
    standard,
  ],
  ["मैंने ५ दिन काम किया। मेरी दिहाड़ी ₹७०० थी। मुझे ₹२००० एडवांस मिले।", standard],
  [
    "Maine 5 din kaam kiya. Meri dihaari ₹700 thi. Mujhe ₹2000 advance milenge.",
    { ...standard, received: null },
    standard,
  ],
  [
    "I worked 5 days. My daily rate was ₹700. I paid ₹2,000 for tools.",
    { ...standard, received: null },
    standard,
  ],
  [
    "5 din kaam kiya. 1 aadha din kaam kiya. Meri dihaari ₹700 thi. Aadhe din ke ₹350. Mujhe ₹2000 advance mile.",
    { ...standard, halfDays: 1, half: "350" },
  ],
  [
    "5 din pehle ₹2000 advance mile.",
    { fullDays: null, received: "2000" },
    { fullDays: 5, received: "2000" },
  ],
  ["I worked 5 days. I received ₹2000.", { ...standard, full: null }, standard],
  [
    "I worked 5 days. My daily rate is ₹700. I received ₹2,000. I received ₹2,000.",
    { received: null, full: "700", fullDays: 5 },
    standard,
  ],
  [
    "I worked 5 days. My daily rate is ₹700. I received ₹2,000.",
    { ...standard, site: null },
    { ...standard, site: "Imaginary Mill" },
  ],
  [
    "I worked 5 days. My daily rate was ₹700. I received ₹2,000.",
    { ...standard, rows: [] },
    { ...standard, rows: [{ date: "2025-12-01", kind: "full" }] },
  ],
  ["I will work 5 days.", none, { fullDays: 5 }],
  [
    "I worked 5 days. I have not received ₹2,000.",
    { ...none, fullDays: 5 },
    standard,
  ],
  [
    "I worked 5 days. ₹2000 advance is due.",
    { ...none, fullDays: 5 },
    standard,
  ],
];

for (const [text, expected, model = expected] of cases) {
  test("Voice review: " + text, () => {
    for (const candidate of new Set([model, expected])) {
      const result = speechDraft(candidate, text, "intake");
      assert.equal(result.transcript, text);
      for (const [field, value] of Object.entries(expected)) {
        assert.deepEqual(result[field] ?? null, value, field);
      }
      if (expected.received != null) assert.ok(!result.reviewPayments);
    }
  });
}
test("Payment rows reject an outgoing expense and a negated advance", () => {
  const raw = { rows: [{ kind: "payment", amount: "2000" }] };
  for (const text of [
    "I paid ₹2000 for tools.",
    "₹2000 advance abhi tak nhi mila.",
  ]) {
    assert.equal(speechDraft(raw, text, "payments").rows[0].amount, null);
  }
  assert.equal(
    speechDraft(raw, "I was paid ₹2000.", "payments").rows[0].amount,
    "2000",
  );
});
test("Keep explicit worksite names while rejecting substring guesses", () => {
  for (const site of ["Green Park", "ग्रीन पार्क"]) {
    assert.equal(
      speechDraft({ site }, site.toLowerCase() + ", 5 din kaam kiya.", "intake")
        .site,
      site,
    );
  }
  assert.equal(
    speechDraft({ site: "Park" }, "I worked at Parkside.", "intake").site,
    null,
  );
});
test("Hinglish money and elapsed time work even without model candidates", () => {
  const draft = speechDraft(
    {},
    "Paanch din kaam kiya aur meri dihaadi saat sau rupaye thi aur mujhe do hazaar rupaye advance mile.",
    "intake",
  );
  assert.deepEqual(
    [draft.fullDays, draft.full, draft.received],
    [5, "700", "2000"],
  );
  const before = speechDraft({}, "5 din pehle ₹2000 advance mile.", "intake");
  assert.deepEqual([before.fullDays, before.received], [null, "2000"]);
  assert.equal(
    speechDraft({}, "Aadhe din ke teen sau pachaas rupaye.", "intake").half,
    "350",
  );
});

for (const text of [
  "I should have received ₹2000.",
  "I was supposed to have received ₹2000.",
  "I got ₹2000 less than expected.",
  "I got no advance of ₹2000.",
  "I got ₹2000 as a loan.",
  "I have yet to be paid ₹2000.",
  "I haven’t received ₹2000.",
  "मुझे 2000 रुपये कम मिले।",
])
  test("Do not deduct: " + text, () => {
    const raw = {
      received: "2000",
      rows: [{ kind: "advance", amount: "2000" }],
    };
    const d = speechDraft(raw, text, "intake");
    assert.equal(d.received, null);
    assert.equal(d.receipts, undefined);
    assert.equal(speechDraft(raw, text, "payments").rows[0].amount, null);
  });
for (const [text, full] of [
  ["I worked five and a half days at ₹700 per day.", 5],
  ["I worked 5 days and a half.", 5],
  ["Maine 5 din kaam kiya aur aadha din kaam kiya.", 5],
  ["मैंने पांच दिन और आधा दिन काम किया।", 5],
  ["मैंने साढ़े पाँच दिन काम किया।", 5],
  ["Maine saadhe paanch din kaam kiya.", 5],
  ["I worked 5.5 days.", 5],
  ["मैंने ढाई दिन काम किया।", 2],
  ["Maine dhai din kaam kiya.", 2],
  ["मैंने डेढ़ दिन काम किया।", 1],
])
  test("Fractional work: " + text, () => {
    const d = speechDraft({}, text, "intake");
    assert.deepEqual([d.fullDays, d.halfDays, d.half], [full, 1, null]);
  });
for (const text of [
  "I will work five and a half days.",
  "I worked five and a half days ago.",
  "मैं साढ़े पाँच दिन काम करूँगा।",
])
  test("No work inferred: " + text, () => {
    const d = speechDraft({ fullDays: 5, halfDays: 1 }, text, "intake");
    assert.deepEqual([d.fullDays, d.halfDays], [null, null]);
  });
for (const text of [
  "I worked 5 days at ₹700/day. Received ₹2000.",
  "Maine 5 din kaam kiya. 700 rupaye roz. Mujhe 2000 advance mila.",
  "I got ₹700 per day.",
  "I received ₹700 per day for 5 days.",
])
  test("Rate wording: " + text, () => {
    const d = speechDraft({}, text, "intake");
    assert.equal(d.full, "700");
    assert.equal(d.received, text.includes("2000") ? "2000" : null);
  });
test("Real transcript replay offers a clarification without deducting the difference", () => {
  const d = speechDraft(
    { received: 2000 },
    "मैंने 5 दिन काम किया। मेरी दैनिक 700 रुपये थी। मुझे 2000 रुपये अधिक मिले।",
    "intake",
  );
  assert.deepEqual(
    [d.fullDays, d.full, d.received, d.paymentQuestion],
    [5, "700", null, "2000"],
  );
});
test("A named example date cannot erase a stated total", () => {
  const d = speechDraft(
    { fullDays: 5, rows: [{ kind: "full", date: "2025-12-04" }] },
    "I worked five days, including December 4, 2025.",
    "intake",
  );
  assert.equal(d.fullDays, 5);
  assert.equal(d.rows[0].date, "2025-12-04");
});
test("An earlier payment does not erase fractional work totals", () => {
  const d = speechDraft(
    {},
    "I worked 5.5 days. I received ₹2000 five days ago.",
    "intake",
  );
  assert.deepEqual([d.fullDays, d.halfDays], [5, 1]);
});

test("spoken correction requires confirmation even when the model picked the first receipt", () => {
  const transcript =
    "I worked 4 days. My daily rate was 800 rupees. I received 500. Sorry, only 300 rupees.";
  for (const received of ["500", "300", null]) {
    const d = speechDraft({ received }, transcript, "intake");
    assert.deepEqual(
      [d.fullDays, d.full, d.received, d.paymentQuestion, d.ambiguousPayment],
      [4, "800", null, "300", true],
    );
    assert.equal(d.receipts, undefined);
  }
});
for (const transcript of [
  "I received 500 rupees, I mean 300 rupees.",
  "मुझे ₹500 मिले, मेरा मतलब ₹300 मिले।",
  "मुझे अभी तक ₹1000 इस महीने ही मिले।",
  "मुझे ₹1000 एडवांस नहीं मिले।",
]) {
  test("no deduction from ambiguous voice input " + transcript, () => {
    const amount = transcript.includes("1000") ? "1000" : "500";
    const raw = { received: amount, rows: [{ amount, kind: "advance" }] };
    const d = speechDraft(raw, transcript, "intake");
    assert.equal(d.received, null);
    assert.equal(d.receipts, undefined);
    assert.equal(speechDraft(raw, transcript, "payments").rows[0].amount, null);
  });
}
test("Hindi daily rate loanword is separate from an advance", () => {
  const d = speechDraft(
    {},
    "मैंने 4 दिन काम किया। डेली रेट ₹800 था। मुझे ₹1000 एडवांस मिले।",
    "intake",
  );
  assert.deepEqual(
    [d.fullDays, d.full, d.received, d.reviewPayments],
    [4, "800", "1000", undefined],
  );
});
test("a date within a spoken aggregate stays available for review", () => {
  const d = speechDraft(
    { rows: [{ date: "2025-12-04", kind: "full" }] },
    "I worked 5 days, including December 4, 2025. My daily rate was 700 rupees. I received 1000 rupees.",
    "intake",
  );
  assert.deepEqual(
    [d.fullDays, d.rows.length, d.rows[0].date, d.full, d.received],
    [5, 1, "2025-12-04", "700", "1000"],
  );
});
test("a correction can also retract the rate or count", () => {
  assert.equal(
    speechDraft(
      { full: "700" },
      "My daily rate was 700. Sorry, only 600 rupees.",
      "intake",
    ).full,
    null,
  );
  assert.equal(
    speechDraft({ fullDays: 5 }, "I worked 5 days. Sorry, only 3.", "intake")
      .fullDays,
    null,
  );
  assert.equal(
    speechDraft(
      { received: "500" },
      "I received 500. No, 300 rupees.",
      "intake",
    ).received,
    null,
  );
});
