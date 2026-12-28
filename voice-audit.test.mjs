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
