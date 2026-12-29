import test from "node:test";
delete process.env.VERCEL;
globalThis.fetch = () => {
  throw Error("No network in unit tests");
};
import assert from "node:assert/strict";
import {
  speechDraft,
  attendance,
  narration,
  joinAudio,
} from "./backend/validation.mjs";
import api from "./api/[action].mjs";
import { demo, total } from "./src/ledger.ts";

test("base64 fragments reassemble before validation", () => {
  const encoded = Buffer.from([0, 1, 2, 3, 4]).toString("base64");
  assert.equal(joinAudio([encoded]), encoded);
  assert.equal(joinAudio([encoded.slice(0, 3), encoded.slice(3)]), encoded);
  assert.throws(() => joinAudio([]));
  assert.throws(() => joinAudio(["invalid!"]));
});

test("missing dates, years, amounts and rates stay blank", () => {
  const entry = {
    rows: [{ date: "2025-12-05", kind: "half", amount: "750" }],
    half: "375",
    full: "750",
  };
  for (const text of [
    "I worked 5 days in December 2025",
    "I worked on 5 December",
    "I worked five days",
  ]) {
    const draft = speechDraft(entry, text, "work");
    assert.equal(draft.rows[0].date, null);
    assert.equal(draft.rows[0].amount, null);
    assert.equal(draft.half, null);
    assert.equal(draft.full, null);
  }
  assert.equal(
    speechDraft(entry, "I received 200 rupees", "payments").rows[0].amount,
    null,
  );
});
test("English and Hindi numeric evidence can ground candidates", () => {
  const rows = [1, 2, 3].map((day) => ({
    date: "2025-12-0" + day,
    kind: "full",
  }));
  for (const text of [
    "I worked on 1, 2 and 3 December 2025 at ₹700 per day",
    "१, २ और ३ दिसंबर २०२५ को काम किया। ७०० रुपये",
  ]) {
    const data = speechDraft({ rows, full: "700", half: "350" }, text, "work");
    assert.equal(data.full, "700");
    assert.equal(data.half, null);
    assert.deepEqual(
      data.rows.map((r) => r.date),
      rows.map((r) => r.date),
    );
    assert.equal(data.transcript, text);
  }
});
test("attendance rejects empty sheets and leaves unknown dates or status for review", () => {
  assert.throws(() => attendance({ rows: [] }));
  const { rows } = attendance({
    rows: [
      { kind: "payment", date: "2025-02-30", amount: "2000" },
      { date: "2025-12-04", kind: "absent" },
    ],
  });
  assert.deepEqual(rows, [
    { date: null, kind: null },
    { date: "2025-12-04", kind: "absent" },
  ]);
});
test("spoken summary uses ledger totals, exact paise, missing rates and demo disclosure", () => {
  const { earned, paid } = total(demo());
  const args = {
    earned,
    paid,
    excluded: 0,
    issues: 1,
    language_code: "en-IN",
    demo: true,
  };
  const text = narration(args);
  for (const phrase of [
    "Fictional demo",
    "3850 rupees",
    "2000 rupees",
    "1850 rupees",
    "check: 1",
  ])
    assert.ok(text.includes(phrase));
  assert.match(narration({ ...args, language_code: "hi-IN" }), /1850 रुपये/);
  assert.match(
    narration({ ...args, paid: earned + 101, excluded: 1 }),
    /partial balance is minus 1 rupee 1 paisa/,
  );
  assert.throws(() => narration({ ...args, text: "arbitrary text" }));
});
const request = (path, body) =>
  api.fetch(
    new Request("http://localhost/api/" + path, {
      method: "POST",
      headers: { "X-Hisaab": "1" },
      body,
    }),
  );
test("no credentials means explicit failures and no data", async () => {
  delete process.env.SARVAM_API_KEY;
  const status = await api.fetch(new Request("http://localhost/api/status"));
  assert.deepEqual(await status.json(), {
    protection: "none",
    voice: false,
    tts: false,
    document: false,
  });
  for (const name of ["voice", "document", "tts"]) {
    const r = await request(name, "");
    assert.equal(r.status, 503);
    assert.deepEqual(await r.json(), { error: "unconfigured" });
  }
});
test("Vercel handler rejects invalid multipart, oversized uploads and freeform TTS before provider access", async () => {
  process.env.SARVAM_API_KEY = "local-validation-only";
  process.env.SARVAM_DOCUMENT_AI = "true";
  process.env.SARVAM_TTS_MODEL = "local-validation-only";
  const f = new FormData();
  f.set("context", "second");
  f.set("language", "en-IN");
  assert.equal((await request("document", f)).status, 400);
  f.set("file", new Blob(["invalid"], { type: "text/plain" }), "input.txt");
  assert.equal((await request("document", f)).status, 415);
  f.set(
    "file",
    new Blob([new Uint8Array(4000001)], { type: "image/jpeg" }),
    "input.jpg",
  );
  assert.equal((await request("document", f)).status, 413);
  f.set("file", new Blob(["invalid"], { type: "image/jpeg" }), "input.jpg");
  assert.equal((await request("voice", f)).status, 415);
  assert.equal(
    (
      await request(
        "tts",
        JSON.stringify({ text: "hi", language_code: "en-IN" }),
      )
    ).status,
    400,
  );
});

function offline(t) {
  const calls = [];
  process.env.SARVAM_API_KEY = "unit-test-only";
  process.env.SARVAM_DOCUMENT_AI = "true";
  process.env.SARVAM_TTS_MODEL = "unit-test-only";
  process.env.VERCEL = "1";
  const fixtures = {};
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url).pathname;
    calls.push({ path, options });
    const item = fixtures[path];
    if (item === undefined) throw new Error("Unexpected request");
    if (item instanceof Response) return item;
    return Response.json(item);
  });
  return { fixtures, calls };
}
function upload(type, bytes) {
  const f = new FormData();
  f.append("file", new Blob([bytes], { type }), "fictional");
  f.append("language", "en-IN");
  f.append("context", type.startsWith("audio") ? "work" : "second");
  return f;
}
const audio = () =>
  upload("audio/webm", Buffer.from("1a45dfa300000001", "hex"));
const summaryBody = JSON.stringify({
  earned: 385000,
  paid: 200000,
  issues: 1,
  excluded: 0,
  demo: false,
  language_code: "en-IN",
});

test("mock voice chain produces editable candidates without a guessed rate", async (t) => {
  const { fixtures, calls } = offline(t);
  const transcript = "I worked on 4 December 2025 for 700 rupees.";
  fixtures["/speech-to-text"] = { transcript };
  fixtures["/v2/chat/completions"] = {
    choices: [
      {
        message: {
          content: JSON.stringify({
            full: "700",
            half: "350",
            rows: [{ date: "2025-12-04", kind: "full" }],
          }),
        },
      },
    ],
  };
  const result = await request("voice", audio());
  assert.equal(result.status, 200);
  const data = await result.json();
  assert.equal(data.transcript, transcript);
  assert.equal(data.full, "700");
  assert.equal(data.half, null);
  assert.equal(data.rows[0].date, "2025-12-04");
  assert.deepEqual(
    calls.map((c) => c.path),
    ["/speech-to-text", "/v2/chat/completions"],
  );
  assert.equal(calls[0].options.body.get("model"), "saaras:v4");
  assert.equal(JSON.parse(calls[1].options.body).model, "sarvam-105b");
});
test("mock one-page document submits once and polls before reading the result", async (t) => {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const { fixtures, calls } = offline(t);
  const root = "/doc-ai/v1/job/";
  fixtures[root + "extract"] = { job_id: "sample" };
  fixtures[root + "sample/status"] = { status: "completed" };
  fixtures[root + "sample/results"] = {
    result: { rows: [{ date: "2025-12-04", kind: "absent" }] },
  };
  const data = await (
    await request("document", upload("application/pdf", await pdf.save()))
  ).json();
  assert.equal(data.rows[0].kind, "absent");
  assert.deepEqual(
    calls.map((c) => c.path),
    [root + "extract", root + "sample/status", root + "sample/results"],
  );
  pdf.addPage();
  assert.equal(
    (await request("document", upload("application/pdf", await pdf.save())))
      .status,
    400,
  );
  assert.equal(calls.length, 3);
});
test("mock TTS receives confirmed calculation only and rejects demo requests", async (t) => {
  const { fixtures, calls } = offline(t);
  fixtures["/text-to-speech"] = { audios: ["UklGRg=="] };
  const result = await (await request("tts", summaryBody)).json();
  assert.match(result.text, /1850 rupees/);
  assert.equal(result.audio, "UklGRg==");
  assert.equal(
    (await request("tts", summaryBody.replace("false", "true"))).status,
    400,
  );
  assert.deepEqual(
    calls.map((c) => c.path),
    ["/text-to-speech"],
  );
});
test("four immediate manual attempts reach the provider without an app cooldown", async (t) => {
  const { calls, fixtures } = offline(t);
  fixtures["/speech-to-text"] = new Response(null, { status: 401 });
  const attempt = async () => (await request("voice", audio())).status;
  for (let i = 0; i < 4; i++) {
    assert.equal(await attempt(), 502);
  }
  assert.equal(calls.length, 4);
  assert.ok(
    calls.every(
      (c) => c.path === "/speech-to-text" && c.options.redirect === "error",
    ),
  );
});
test("no second provider call after transcription rate limit", async (t) => {
  const { fixtures, calls } = offline(t);
  fixtures["/speech-to-text"] = new Response(null, { status: 429 });
  assert.equal((await request("voice", audio())).status, 429);
  assert.deepEqual(
    calls.map((c) => c.path),
    ["/speech-to-text"],
  );
});

test("mocked intake keeps supported amounts and totals without inventing dates", async (t) => {
  const { fixtures, calls } = offline(t);
  fixtures["/speech-to-text"] = {
    transcript:
      "I worked five days at 700 rupees a day and received 2,000 rupees.",
  };
  fixtures["/v2/chat/completions"] = {
    choices: [
      {
        message: {
          content: JSON.stringify({
            fullDays: 5,
            halfDays: 3,
            full: "700",
            half: "350",
            received: "2000",
            rows: [{ date: "2025-12-04", kind: "full" }],
          }),
        },
      },
    ],
  };
  const f = audio();
  f.set("context", "intake");
  const result = await (await request("voice", f)).json();
  assert.equal(result.fullDays, 5);
  assert.equal(result.halfDays, null);
  assert.equal(result.full, "700");
  assert.equal(result.half, null);
  assert.equal(result.received, "2000");
  assert.deepEqual(result.rows, []);
  assert.equal(calls.length, 2);
  const hindi = speechDraft(
    { fullDays: 5, full: "700", received: "2000" },
    "पाँच दिन ७०० रुपये रोज़, २००० रुपये मिले",
    "intake",
  );
  assert.equal(hindi.fullDays, 5);
  assert.equal(hindi.received, "2000");
});

test("production with only the Sarvam key reports voice configured but sends nothing", async (t) => {
  const { calls } = offline(t);
  for (const key of [
    "SARVAM_DOCUMENT_AI",
    "SARVAM_TTS_MODEL",
    "SARVAM_TTS_SPEAKER",
  ])
    delete process.env[key];

  const status = await api.fetch(new Request("http://localhost/api/status"));
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), {
    voice: true,
    document: false,
    tts: false,
    protection: "none",
  });
  assert.deepEqual(calls, []);
});
test("Hindi intake retains explicit single amounts even when candidates are omitted or numeric", () => {
  const heard =
    "मैंने 5 दिन काम किया। मेरी दिहाड़ी 700 रुपये थी। मुझे 2000 रुपये एडमास मिले।";
  for (const fields of [
    { full: null, received: null },
    { full: 700, received: 2000 },
  ]) {
    const d = speechDraft({ fullDays: 5, ...fields }, heard, "intake");
    assert.deepEqual([d.fullDays, d.full, d.received], [5, "700", "2000"]);
  }
  const ambiguous = speechDraft(
    {},
    heard + " मुझे 300 रुपये मिले। मेरी दिहाड़ी 800 रुपये थी।",
    "intake",
  );
  assert.equal(ambiguous.received, null);
  assert.equal(ambiguous.full, null);
  assert.equal(
    speechDraft({ full: 900 }, "मेरी दिहाड़ी 700 रुपये थी।", "intake").full,
    null,
  );
  assert.equal(
    speechDraft({}, "मुझे 2000 रुपये नहीं मिले।", "intake").received,
    null,
  );
});
test("partial intake recovers spoken Hindi amounts and counts without changing the transcript", () => {
  for (const [transcript, expected] of [
    [
      "मैंने पाँच दिन काम किया। मेरी दिहाड़ी सात सौ रुपये थी। मुझे दो हजार रुपये एडवांस मिले।",
      [5, "700", "2000"],
    ],
    [
      "मैंने तीन दिन काम किया मेरी दिहाड़ी आठ सौ थी मुझे एक हज़ार पाँच सौ रुपये मिले",
      [3, "800", "1500"],
    ],
    [
      "मैंने ६ दिन काम किया, मेरी दिहाड़ी ₹ ९०० है और मुझे २,५०० रुपये मिले।",
      [6, "900", "2500"],
    ],
    [
      "I worked 4 days. My daily rate was ₹800. I received 1,000 rupees.",
      [4, "800", "1000"],
    ],
  ]) {
    const draft = speechDraft({}, transcript, "intake");
    assert.deepEqual([draft.fullDays, draft.full, draft.received], expected);
    assert.equal(draft.transcript, transcript);
    assert.equal(draft.half, null);
    assert.deepEqual(draft.rows, []);
  }
});
test("model money formats are normalized, while ambiguous and contradictory fields stay empty", () => {
  const text = "मैंने ५ दिन काम किया। मेरी दिहाड़ी 700 रुपये थी। मुझे 2,000 रुपये मिले।";
  let d = speechDraft(
    { fullDays: "५", full: "₹ ७००", received: "2,000 rupees" },
    text,
    "intake",
  );
  assert.deepEqual([d.fullDays, d.full, d.received], [5, "700", "2000"]);
  d = speechDraft({ full: 2000, received: 700 }, text, "intake");
  assert.deepEqual([d.full, d.received], [null, null]);
  for (const t of [
    "मुझे 700 रुपये नहीं मिले।",
    "मुझे 700 रुपये मिले और मुझे 500 रुपये मिले।",
    "मुझे 700 रुपये मिलने बाकी हैं।",
  ]) {
    assert.equal(speechDraft({ received: 700 }, t, "intake").received, null);
  }
  assert.equal(
    speechDraft({}, "मैंने पाँच दिन काम किया और तीन दिन काम किया।", "intake")
      .fullDays,
    null,
  );
});
test("partial English extraction keeps the rate and payment separate", () => {
  const d = speechDraft(
    { fullDays: "5" },
    "I worked five days at 700 rupees a day and received 2,000 rupees.",
    "intake",
  );
  assert.deepEqual([d.fullDays, d.full, d.received], [5, "700", "2000"]);
  assert.equal(
    speechDraft({ fullDays: 5 }, "मैंने 5 दिन काम नहीं किया।", "intake").fullDays,
    null,
  );
});

test("mixed-day intake recovers four explicit fields and never fills a dropped count", async (t) => {
  const { fixtures, calls } = offline(t);
  fixtures["/speech-to-text"] = {
    transcript:
      "मैंने पूरे दिन और एक आधा दिन काम किया। दिहाड़ी 700 रुपये थी। आधे दिन के 350 रुपये। मुझे 2000 रुपये एडमांस मिले।",
  };
  fixtures["/v2/chat/completions"] = {
    choices: [
      {
        message: {
          content: JSON.stringify({
            fullDays: 5,
            full: "700",
            half: null,
            received: null,
          }),
        },
      },
    ],
  };
  const input = audio();
  input.set("context", "intake");
  input.set("language", "hi-IN");
  const d = await (await request("voice", input)).json();
  assert.deepEqual(
    [d.fullDays, d.halfDays, d.full, d.half, d.received],
    [null, 1, "700", "350", "2000"],
  );
  assert.equal(d.transcript, fixtures["/speech-to-text"].transcript);
  assert.deepEqual(
    calls.map((c) => c.path),
    ["/speech-to-text", "/v2/chat/completions"],
  );
});
test("mixed full and half days work with Hindi number words and English", () => {
  for (const s of [
    "मैंने पाँच पूरे दिन और एक आधा दिन काम किया। दिहाड़ी सात सौ रुपये थी। आधे दिन के तीन सौ पचास रुपये। मुझे दो हजार रुपये एडवांस मिले।",
    "I worked five full days and one half day. My daily rate was 700 rupees. Half-day rate was 350 rupees. I received 2,000 rupees.",
    "मैंने ५ दिन और १ आधा दिन काम किया। दिहाड़ी ₹७०० थी। आधे दिन के ₹३५०। मुझे २,००० रुपये एडवान्स मिले।",
  ]) {
    const d = speechDraft({}, s, "intake");
    assert.deepEqual(
      [d.fullDays, d.halfDays, d.full, d.half, d.received],
      [5, 1, "700", "350", "2000"],
    );
  }
});
test("never reuse receipts as rates or guess a half rate from a full rate", () => {
  for (const s of ["मुझे 2000 रुपये मिले।", "I received 2000 rupees."]) {
    const d = speechDraft(
      { full: 2000, half: 2000, received: 2000 },
      s,
      "intake",
    );
    assert.deepEqual([d.full, d.half, d.received], [null, null, "2000"]);
  }
  const d = speechDraft(
    { half: 350, received: 700 },
    "मैंने पाँच पूरे दिन और एक आधा दिन काम किया। दिहाड़ी 700 रुपये थी।",
    "intake",
  );
  assert.deepEqual([d.full, d.half, d.received], ["700", null, null]);
  assert.equal(
    speechDraft({}, "I received 700 rupees 5 days ago.", "intake").fullDays,
    null,
  );
  assert.equal(
    speechDraft({}, "I worked one half day and two half days.", "intake")
      .halfDays,
    null,
  );
});

test("payment amounts cannot change worksite rates", () => {
  for (const mode of ["work", "setup", "intake"]) {
    const result = speechDraft(
      { full: "2000", half: "2000" },
      "मुझे 2000 रुपये मिले।",
      mode,
    );
    assert.deepEqual([result.full, result.half], [null, null]);
  }
  const model = speechDraft(
    {},
    "I worked 5 days at 700 rupees per day and received 2000 rupees.",
    "intake",
  );
  assert.deepEqual(
    [model.fullDays, model.full, model.received],
    [5, "700", "2000"],
  );
});
test("future and leave days cannot be credited as completed work", () => {
  for (const s of [
    "मैं पाँच दिन काम करूँगा।",
    "I will work five days.",
    "मैंने पाँच दिन छुट्टी ली।",
  ]) {
    assert.equal(speechDraft({ fullDays: 5 }, s, "intake").fullDays, null);
  }
  assert.equal(
    speechDraft({}, "मैंने पाँच दिन काम किया, दो दिन छुट्टी थी।", "intake").fullDays,
    5,
  );
  assert.equal(
    speechDraft({}, "I worked five days and a half day.", "intake").halfDays,
    1,
  );
  assert.deepEqual(
    speechDraft(
      { rows: [{ date: "2025-12-04", kind: "full" }] },
      "I will work on 4 December 2025.",
      "work",
    ).rows,
    [],
  );
});
test("promised and outstanding payments are never automatically deducted", () => {
  for (const s of [
    "मुझे 500 रुपये मिलने हैं।",
    "I was promised an advance of 500 rupees.",
    "I have not yet received 500 rupees.",
  ]) {
    assert.equal(speechDraft({ received: "500" }, s, "intake").received, null);
    assert.equal(
      speechDraft({ rows: [{ amount: "500", kind: "advance" }] }, s, "payments")
        .rows[0].amount,
      null,
    );
  }
  assert.equal(
    speechDraft(
      {},
      "5 दिन काम किया, 700 रुपये रोज, 2000 रुपये एडवांस लिया।",
      "intake",
    ).received,
    "2000",
  );
});
test("separate receipts require individual review instead of a partial deduction", () => {
  for (const s of [
    "मुझे 1000 रुपये और 500 रुपये मिले।",
    "I received 1,000 rupees and 500 rupees.",
    "मुझे 1000 रुपये मिले। मुझे 500 रुपये मिले।",
  ]) {
    const d = speechDraft({ received: "500" }, s, "intake");
    assert.equal(d.received, null);
    assert.deepEqual(d.receipts, ["1000", "500"]);
  }
});

test("adjacent payment clauses do not repeat the middle amount", () => {
  const d = speechDraft(
    {},
    "I received 1000 rupees and 500 rupees and I received 200 rupees.",
    "intake",
  );
  assert.deepEqual(d.receipts, ["1000", "500", "200"]);
  const repeat = speechDraft(
    {},
    "I received 500 rupees and 500 rupees.",
    "intake",
  );
  assert.deepEqual(repeat.receipts, ["500", "500"]);
  assert.equal(repeat.received, null);
});

test("Roman Hindi binds days, daily rate and advance to separate fields", () => {
  const transcript =
    "Maine aaj 5 din kaam kiya. Meri dihaari ₹700 thi, mujhe ₹2000 advance mile.";
  for (const candidate of [
    {},
    { fullDays: 5, full: "700", received: "2000" },
  ]) {
    const d = speechDraft(candidate, transcript, "intake");
    assert.equal(d.transcript, transcript);
    assert.equal(d.fullDays, 5);
    assert.equal(d.full, "700");
    assert.equal(d.received, "2000");
    assert.ok(!d.reviewPayments);
    assert.equal(d.halfDays, null);
    assert.deepEqual(d.rows, []);
  }
});
test("Roman Hindi rejects unworked days and unreceived advances", () => {
  for (const transcript of [
    "5 din chhutti thi. Mujhe ₹2000 advance nahi mile.",
    "5 din kaam karna hai. Mujhe ₹2000 advance milenge.",
    "5 din kaam karunga. Mujhe ₹2000 advance milenge.",
    "5 din pehle mujhe ₹2000 advance milna tha.",
  ]) {
    const d = speechDraft(
      { fullDays: 5, received: "2000" },
      transcript,
      "intake",
    );
    assert.equal(d.fullDays, null);
    assert.equal(d.received, null);
    assert.equal(d.full, null);
  }
});

test("Extraction failure retains a reviewable transcript and never retries", async (t) => {
  const { calls, fixtures } = offline(t);
  fixtures["/speech-to-text"] = {
    transcript: "I worked 5 days at ₹700/day. I received ₹2000.",
  };
  fixtures["/v2/chat/completions"] = new Response(null, { status: 429 });
  const f = audio();
  f.set("context", "intake");
  const r = await request("voice", f);
  const d = await r.json();
  assert.equal(r.status, 429);
  assert.equal(calls.length, 2);
  assert.deepEqual(
    [d.fullDays, d.full, d.received, d.error],
    [5, "700", "2000", "rate_limit"],
  );
});

for (const [code, response] of [
  [
    "extraction_truncated",
    { choices: [{ finish_reason: "length", message: { content: "" } }] },
  ],
  [
    "extraction_invalid",
    { choices: [{ message: { content: "malformed output" } }] },
  ],
  ["extraction_provider_error", new Response(null, { status: 500 })],
])
  test("Voice review survives " + code, async (t) => {
    const { calls, fixtures } = offline(t);
    fixtures["/speech-to-text"] = {
      transcript:
        "मैंने 5 दिन काम किया। मेरी दैनिक 700 रुपये थी। मुझे 2000 रुपये अधिक मिले।",
    };
    fixtures["/v2/chat/completions"] = response;
    const f = audio();
    f.set("context", "intake");
    const r = await request("voice", f);
    assert.equal(r.status, 502);
    assert.equal(calls.length, 2);
    const options = JSON.parse(calls[1].options.body);
    assert.equal(options.reasoning_effort, null);
    assert.equal(options.max_tokens, 512);
    const d = await r.json();
    assert.deepEqual(
      [d.error, d.fullDays, d.full, d.received, d.paymentQuestion],
      [code, 5, "700", null, "2000"],
    );
  });

// Fictional Hindi transcripts observed in the production recheck. The model
// candidates here are deliberately simulated, including misleading values.
for (const [name, transcript, candidate, expected] of [
  [
    "advance misheard as more",
    "मैंने 5 दिन काम किया। मेरी दैनिक 700 रुपये थी। मुझे 2000 रुपये अधिक मिले।",
    { fullDays: 5, received: "2000" },
    { fullDays: 5, full: "700", received: null, paymentQuestion: "2000" },
  ],
  [
    "two receipts stay separate",
    "मैंने 5 दिन काम किया। मेरी दिहाड़ी 700 रुपये थी। मुझे 1000 रुपये और 500 रुपये मिले।",
    { fullDays: 5, full: "700", received: "1500" },
    { fullDays: 5, full: "700", received: null, receipts: ["1000", "500"] },
  ],
  [
    "missing full-day count cannot be supplied by the model",
    "मैंने पूरे दिन और एक आधा दिन काम किया। दिहाड़ी 700 रुपये थी। आधे दिन के 350 रुपये। मुझे 2000 रुपये एडमांस मिले।",
    { fullDays: 5, halfDays: 1 },
    { fullDays: null, halfDays: 1, full: "700", half: "350", received: "2000" },
  ],
]) {
  test("Hindi API replay: " + name, async (t) => {
    const { calls, fixtures } = offline(t);
    fixtures["/speech-to-text"] = { transcript };
    fixtures["/v2/chat/completions"] = {
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify(candidate) },
        },
      ],
    };
    const form = audio();
    form.set("language", "hi-IN");
    form.set("context", "intake");
    const r = await request("voice", form);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("X-Provider-Requests"), "2");
    assert.deepEqual(
      calls.map((c) => c.path),
      ["/speech-to-text", "/v2/chat/completions"],
    );
    assert.equal(calls[0].options.body.get("language_code"), "hi-IN");
    const payload = JSON.parse(calls[1].options.body);
    assert.equal(payload.messages.at(-1).content, transcript);
    assert.equal(payload.reasoning_effort, null);
    assert.equal(payload.temperature, 0);
    const draft = await r.json();
    assert.equal(draft.transcript, transcript);
    assert.deepEqual(draft.rows, []);
    for (const [field, value] of Object.entries(expected))
      assert.deepEqual(draft[field], value, field);
  });
}
for (const [name, fixture] of [
  ["empty transcript", { transcript: " " }],
  [
    "upstream gateway failure",
    new Response("upstream details", { status: 502 }),
  ],
]) {
  test("Saaras stops before extraction on " + name, async (t) => {
    const { calls, fixtures } = offline(t);
    fixtures["/speech-to-text"] = fixture;
    const form = audio();
    form.set("context", "intake");
    const response = await request("voice", form);
    assert.equal(response.status, 502);
    assert.equal(response.headers.get("X-Provider-Requests"), "1");
    assert.deepEqual(
      calls.map((c) => c.path),
      ["/speech-to-text"],
    );
    assert.deepEqual(await response.json(), { error: "processing_failed" });
  });
}

for (const [field, transcript, expected] of [
  ["date", "4 December 2025", "2025-12-04"],
  ["date", "चार दिसंबर २०२५।", "2025-12-04"],
  ["date", "December 4th, 2025.", "2025-12-04"],
  ["date", "31 February 2026", null],
  ["date", "4 December", null],
  ["amount", "₹1,000", "1000"],
  ["amount", "सात सौ रुपये", "700"],
  ["amount", "500 or 300", null],
  ["count", "चार दिन", "4"],
  ["kind", "आधा दिन", "half"],
  ["kind", "Advance", "advance"],
  ["text", "Green Park.", "Green Park"],
])
  test("Single field voice: " + transcript, async (t) => {
    const { calls, fixtures } = offline(t);
    fixtures["/speech-to-text"] = { transcript };
    const f = audio();
    f.set("context", "field");
    f.set("field", field);
    const r = await request("voice", f);
    assert.equal(calls[0].options.body.has("keyterms"), false);
    assert.equal(calls[0].options.body.get("mode"), "transcribe");
    assert.equal(r.status, 200);
    assert.deepEqual(
      calls.map((c) => c.path),
      ["/speech-to-text"],
    );
    assert.equal((await r.json()).value, expected);
  });
for (const phrase of [
  "Maine 4 din kaam kiya aur ₹2000 kamaye aur maine ₹1000 advance liya.",
  "मैंने चार दिन काम किया और दो हजार रुपये कमाए और मैंने एक हजार रुपये एडवांस लिया।",
  "I worked four days and earned 2000 rupees and received 1000 rupees.",
])
  test("Gross and advance: " + phrase, () => {
    const d = speechDraft({ full: "2000", received: "2000" }, phrase, "intake");
    assert.deepEqual(
      [d.fullDays, d.gross, d.full, d.received, d.reviewPayments],
      [4, "2000", null, "1000", undefined],
    );
  });
test("uncertain advance after gross pay requires an explicit choice", () => {
  const lead = "मैंने 4 दिन काम किया और ₹2000 कमाए। मैंने ₹1000 ";
  const d = speechDraft({ received: "1000" }, lead + "एंड मंथ लिया।", "intake");
  assert.deepEqual(
    [d.gross, d.received, d.ambiguousPayment, d.paymentQuestion],
    ["2000", null, true, "1000"],
  );
  for (const end of ["उधार लिया।", "लोन लिया।", "नहीं लिया।", "खर्च किया।"]) {
    const x = speechDraft({}, lead + end, "intake");
    assert.equal(x.received, null);
    assert.equal(x.paymentQuestion, undefined);
  }
});

for (const [spoken, expected] of [
  ["एडवांस लिया", "1000"],
  ["advance लिया", "1000"],
  ["एडवांस liya", "1000"],
  ["advance liya", "1000"],
  ["एंड मंथ लिया", null],
  ["एडवांस नहीं लिया", null],
  ["एडवांस मिलने हैं", null],
])
  test("Saaras wage vocabulary and safe confirmation: " + spoken, async (t) => {
    const { calls, fixtures } = offline(t);
    const transcript =
      "मैंने 4 दिन काम किया और ₹2000 कमाए मैंने ₹1000 " + spoken + "।";
    fixtures["/speech-to-text"] = { transcript };
    fixtures["/v2/chat/completions"] = {
      choices: [
        {
          message: {
            content: JSON.stringify({ received: "1000", fullDays: 4 }),
          },
        },
      ],
    };
    const f = audio();
    f.set("context", "intake");
    f.set("language", "hi-IN");
    const res = await request("voice", f);
    assert.equal(res.status, 200);
    const draft = await res.json();
    assert.deepEqual(
      calls.map((c) => c.path),
      ["/speech-to-text", "/v2/chat/completions"],
    );
    const hints = calls[0].options.body.getAll("keyterms");
    assert.equal(hints.length, 1);
    const terms = JSON.parse(hints[0]);
    assert.ok(["advance", "एडवांस", "दिहाड़ी"].every((k) => terms.includes(k)));
    assert.ok(terms.every((k) => !/[0-9०-९]/.test(k)));
    assert.equal(draft.gross, "2000");
    assert.equal(draft.transcript, transcript);
    assert.equal(draft.received, expected);
    if (spoken === "एंड मंथ लिया") assert.equal(draft.paymentQuestion, "1000");
    else assert.equal(draft.paymentQuestion, undefined);
  });
for (const [transcript, amount, expected] of [
  ["मैंने ₹1000 advance दिया।", "1000", null],
  ["मैंने ₹300 खर्च किए।", "300", null],
  ["I returned ₹500 to the contractor.", "500", null],
  ["I received ₹1000 and returned ₹500.", "500", null],
  ["I earned ₹2000 and got ₹1000.", "2000", null],
  ["I received ₹1000 on 4 December 2025.", "1000", "1000"],
  ["I took a ₹1000 advance.", "1000", "1000"],
  ["Maine ₹1000 advance diya.", "1000", null],
  ["मुझे ₹1000 advance मिला।", "1000", "1000"],
  ["मुझे ₹1000 advance मिलना है।", "1000", null],
])
  test("Payment direction: " + transcript, () => {
    const d = speechDraft(
      { rows: [{ kind: "advance", amount }] },
      transcript,
      "payments",
    );
    assert.equal(d.rows[0].amount, expected);
  });
for (const [transcript, lang] of [
  [
    "मैंने 4 दिन काम किया। Total earnings ₹2,000 थी। मैंने ₹1,000 advance लिया।",
    "hi-IN",
  ],
  ["मैंने 4 दिन काम किया। ₹2000 कमाए और ₹1000 advance में लिए।", "hi-IN"],
  ["I worked 4 days. I earned ₹2000. I took a ₹1000 advance.", "en-IN"],
])
  test("Mixed earnings and advance: " + transcript, async (t) => {
    const { calls, fixtures } = offline(t);
    fixtures["/speech-to-text"] = { transcript };
    fixtures["/v2/chat/completions"] = {
      choices: [{ message: { content: "{}" } }],
    };
    const form = audio();
    form.set("context", "intake");
    form.set("language", lang);
    const r = await request("voice", form);
    const d = await r.json();
    assert.equal(r.status, 200);
    assert.equal(
      calls[0].options.body.get("mode"),
      lang === "hi-IN" ? "codemix" : "transcribe",
    );
    assert.equal(calls.length, 2);
    assert.deepEqual(
      [d.fullDays, d.gross, d.received, d.transcript],
      [4, "2000", "1000", transcript],
    );
  });
test("Separate advance and payment in Hindi with English terms", () => {
  const d = speechDraft(
    {},
    "मैंने 5 दिन काम किया। Daily rate ₹700 था। मुझे ₹1000 advance मिला और ₹500 payment मिला।",
    "intake",
  );
  assert.deepEqual(d.receipts, ["1000", "500"]);
  assert.equal(d.received, null);
});
for (const [text, today, received] of [
  ["I earned 2000", false, null],
  ["I earned ₹2,000 today.", true, null],
  ["Aaj maine ₹2000 kamaye.", true, null],
  ["आज मैंने ₹2000 कमाए।", true, null],
  ["Aaj maine ₹2000 kamaye aur ₹1000 advance liya.", true, "1000"],
  ["Maine aaj 2000 kamaye aur 1000 advance liya.", true, "1000"],
  ["आज मैंने ₹2,000 कमाए और ₹1,000 एडवांस लिया।", true, "1000"],
  ["Today I earned ₹2000 and received ₹1000 as an advance.", true, "1000"],
  ["Maine ₹2000 kamaye aur ₹1000 advance liya.", false, "1000"],
  ["Aaj maine ₹2000 kamaye aur ₹1000 advance nahi liya.", true, null],
  ["Aaj maine ₹2000 kamaye aur ₹1000 advance diya.", true, null],
])
  test("Earnings without a stated shift: " + text, () => {
    for (const raw of [{}, { received: "2000", full: "2000", fullDays: 1 }]) {
      const d = speechDraft(raw, text, "intake");
      assert.deepEqual(
        [
          d.gross,
          d.received,
          !!d.earnedToday,
          d.fullDays,
          d.halfDays,
          d.full,
          d.half,
          d.site,
          d.rows,
        ],
        ["2000", received, today, null, null, null, null, null, []],
      );
    }
  });

for (const transcript of [
  "Maine 5 din kaam kiya, meri roz ki mazdoori ₹700 hai aur mujhe ₹2000 advance mile hain.",
  "Maine paanch din kaam kiya meri roj ki majduri saat sau rupaye hai aur mujhe do hazaar rupaye advance mile hain.",
  "मैंने पाँच दिन काम किया, मेरी रोज़ की मज़दूरी सात सौ रुपये है और मुझे दो हजार रुपये एडवांस मिले हैं।",
])
  test("Recover multi-day wages from transcript: " + transcript, () => {
    for (const model of [
      {},
      { fullDays: 5 },
      { received: "2000", full: "700" },
    ]) {
      const d = speechDraft(model, transcript, "intake");
      assert.deepEqual(
        [d.fullDays, d.full, d.received, d.rows],
        [5, "700", "2000", []],
      );
    }
  });
test("An unpaid advance isn't a receipt", () => {
  const d = speechDraft(
    {},
    "Maine 3 din kaam kiya, meri roz ki mazdoori ₹500 hai aur mujhe ₹1000 advance nahi mile hain.",
    "intake",
  );
  assert.deepEqual([d.fullDays, d.full, d.received], [3, "500", null]);
});
