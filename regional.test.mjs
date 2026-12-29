import { test } from "node:test";
import assert from "node:assert/strict";
import { speechDraft, narration } from "./backend/validation.mjs";
import { fieldValue } from "./backend/fields.mjs";
import { cases } from "./regional.samples.mjs";
for (const [lang, text, amount, half, currency] of cases)
  test(lang + " work and payment", () => {
    const d = speechDraft({}, text, "intake");
    assert.deepEqual([d.fullDays, d.full, d.received], [5, "700", "2000"]);
    assert.equal(fieldValue("amount", amount), "700");
    assert.equal(fieldValue("kind", half), "half");
    assert.equal(
      fieldValue(
        "date",
        "4 " +
          new Date(2025, 11, 4).toLocaleDateString(lang, { month: "long" }) +
          " 2025",
      ),
      "2025-12-04",
    );
    assert.ok(
      narration({
        language_code: lang + "-IN",
        demo: false,
        earned: 350000,
        paid: 200000,
        excluded: 0,
        issues: 0,
      }).includes("1500 " + currency),
    );
  });
