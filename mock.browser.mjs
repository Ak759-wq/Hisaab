import { speechDraft } from "./backend/validation.mjs";
// Local browser-only fixtures. Every API request is intercepted, including unknown routes.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--disable-gpu", "--no-sandbox", "--use-fake-device-for-media-stream"],
});
try {
  const p = await browser.newPage({
    permissions: ["microphone"],
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(30000);
  p.setDefaultNavigationTimeout(60000);
  let mixed = false;
  let payments = false;
  let roman = false;
  let replay;
  const posted = [];
  let allowed = true;
  await p.addInitScript(() => {
    window.micCalls = 0;
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = (opts) => {
      window.micCalls++;
      if (!window.allowMic)
        return Promise.reject(
          new DOMException("Permission denied", "NotAllowedError"),
        );
      return original(opts);
    };
  });
  await p.route("**/api/**", async (route) => {
    const request = route.request(),
      action = new URL(request.url()).pathname.split("/").at(-1);
    if (request.method() === "POST") posted.push(action);
    const fixtures = {
      status: {
        voice: allowed,
        document: true,
        tts: true,
        protection: "none",
      },
      voice: roman
        ? speechDraft(
            { fullDays: 5, full: "700", received: "2000" },
            "Maine aaj 5 din kaam kiya. Meri dihaari ₹700 thi, mujhe ₹2000 advance mile.",
            "intake",
          )
        : payments
          ? speechDraft(
              {},
              "मैंने पाँच दिन काम किया। मेरी दिहाड़ी सात सौ रुपये थी। मुझे एक हजार रुपये और पाँच सौ रुपये मिले।",
              "intake",
            )
          : mixed
            ? speechDraft(
                { full: "700" },
                "मैंने पूरे दिन और एक आधा दिन काम किया। दिहाड़ी 700 रुपये थी। आधे दिन के 350 रुपये। मुझे 2000 रुपये एडमांस मिले।",
                "intake",
              )
            : {
                transcript:
                  "Fictional test. Full day on 4 December 2025 at 700 rupees.",
                full: "700",
                rows: [{ kind: "half", date: "2025-12-04" }],
              },
      document: { rows: [{ kind: "full", date: "2025-12-04" }] },
    };
    if (action === "voice" && replay) return route.fulfill(replay);
    if (!Object.hasOwn(fixtures, action)) return route.abort();
    return route.fulfill({ json: fixtures[action] });
  });
  async function stop() {
    const button = p.locator(".is-recording");
    await button.waitFor();
    await p.waitForTimeout(750);
    await button.click();
  }
  const click = (s) => p.locator(s).first().click();
  const tab = (i) => p.locator(".tabs button").nth(i).click();
  const save = () => click("dialog .pill");
  p.on("dialog", (d) => d.accept());
  await p.goto(process.env.APP_URL || "http://localhost:3000");
  await p.locator("header .pill").first().waitFor({ timeout: 60000 });
  await click("header .pill");
  await p.locator(".speak").waitFor();
  assert.equal(await p.evaluate(() => window.micCalls), 0);
  await click(".speak .provider button");
  await p.getByText("Microphone unavailable", { exact: false }).waitFor();
  await click(".manual-entry");
  await p.locator("[name=fullDays]").fill("1");
  await click(".entry-nav button");
  await p.evaluate(() => {
    window.allowMic = true;
  });
  await click(".speak .provider button");
  await p.getByText("Discard recording").click();
  await p.getByText("Tap to speak").waitFor();
  assert.deepEqual(posted, []);
  await click(".speak .provider button");
  await stop();
  await p.getByText("Fictional test. Full day", { exact: false }).waitFor();
  assert.equal(await p.locator(".answer").count(), 0);
  await p.locator(".intake select").selectOption("full");
  await p.locator("[name=received]").fill("0");
  await click(".submit-entry");
  await p.locator(".answer").waitFor();
  assert.match(await p.locator(".answer").innerText(), /₹700/);
  await click(".result-actions .pill");
  await tab(3);
  await p.locator(".provider input[type=file]").setInputFiles({
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("test fixture"),
  });
  await p.getByText("Uploaded sheet", { exact: false }).waitFor();
  assert.equal(await p.locator(".flag").count(), 0);
  await p.locator("dialog select").selectOption("absent");
  await save();
  await p.locator(".flag").waitFor();
  assert.match(await p.locator(".flag").innerText(), /Uploaded record/);
  assert.match(await p.locator(".impact").innerText(), /₹700/);
  assert.deepEqual(posted, ["voice", "document"]);
  mixed = true;
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.setViewportSize({ width: 390, height: 850 });
  await p.locator(".language select").selectOption("hi");
  await click(".pitch .pill");
  await p.evaluate(() => {
    window.allowMic = true;
  });
  await click(".speak .provider button");
  await stop();
  await p.locator(".voice-check").waitFor();
  assert.match(await p.locator(".voice-check").innerText(), /कितने पूरे दिन/);
  await click(".submit-entry");
  assert.equal(await p.locator(".answer").count(), 0);
  assert.equal(await p.evaluate(() => document.activeElement.name), "fullDays");
  for (const [key, val] of Object.entries({
    fullDays: "",
    halfDays: "1",
    full: "700",
    half: "350",
    received: "2000",
  })) {
    const input = p.locator("[name=" + key + "]");
    assert.equal(await input.inputValue(), val);
    assert.ok(await input.isEditable());
  }
  await p.locator("[name=fullDays]").fill("5");
  assert.equal(await p.locator(".voice-check").count(), 0);
  await click(".submit-entry");
  await p.locator(".dates button").last().click();
  assert.equal(await p.locator(".answer").count(), 0);
  await click(".submit-entry");
  await p.locator(".answer").waitFor();
  assert.match(await p.locator(".answer").innerText(), /₹1,850/);
  assert.deepEqual(posted, ["voice", "document", "voice"]);
  console.log(
    "Mixed Hindi replay: one clarification, ₹1,850 after confirmation",
  );
  console.log("Mocked browser drafts reviewed, corrected and confirmed");

  payments = true;
  await p.reload({ waitUntil: "domcontentloaded" });
  await click("header .pill");
  await p.evaluate(() => {
    window.allowMic = true;
  });
  await click(".speak .provider button");
  await stop();
  await p.locator(".receipts").waitFor();
  assert.equal(await p.locator("[name=receipt0]").inputValue(), "1000");
  assert.equal(await p.locator("[name=receipt1]").inputValue(), "500");
  await click(".submit-entry");
  await p.locator(".intake [role=alert]").waitFor();
  await p.locator(".confirm-receipts input").check();
  await click(".submit-entry");
  await p.locator(".dates button").last().click();
  await click(".submit-entry");
  await p.locator(".answer").waitFor();
  assert.match(await p.locator(".answer").innerText(), /₹2,000/);
  console.log(
    "Separate receipts blocked before review, confirmed balance ₹2,000",
  );

  roman = true;
  await p.reload({ waitUntil: "domcontentloaded" });
  await click("header .pill");
  await p.evaluate(() => {
    window.allowMic = true;
  });
  await click(".speak .provider button");
  await stop();
  await p.locator("[name=fullDays]").waitFor();
  for (const [name, value] of Object.entries({
    fullDays: "5",
    full: "700",
    received: "2000",
    halfDays: "",
    site: "",
  })) {
    const input = p.locator('[name="' + name + '"]');
    assert.equal(await input.inputValue(), value, name);
    assert.ok(await input.isEditable());
  }
  assert.equal(await p.locator(".voice-check, .answer").count(), 0);
  await click(".submit-entry");
  await p.locator(".dates button").last().click();
  await click(".submit-entry");
  await p.locator(".answer").waitFor();
  assert.match(await p.locator(".answer").innerText(), /₹1,500/);
  console.log(
    "Roman Hindi autofilled 5, ₹700, ₹2000; confirmed balance ₹1,500",
  );

  async function playDraft(transcript, raw = {}, failed = false) {
    const draft = speechDraft(raw, transcript, "intake");
    replay = {
      status: failed ? 502 : 200,
      json: { ...draft, ...(failed ? { error: "processing_failed" } : {}) },
    };
    const before = posted.length;
    await p.reload({ waitUntil: "domcontentloaded" });
    await click("header .pill");
    await p.evaluate(() => {
      window.allowMic = true;
    });
    await click(".speak .provider button");
    await stop();
    await p.locator(".intake.review").waitFor();
    assert.equal(posted.length, before + 1);
    assert.equal(await p.locator(".answer").count(), 0);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await playDraft(
    "मैंने 5 दिन काम किया। मेरी दैनिक 700 रुपये थी। मुझे 2000 रुपये अधिक मिले।",
    { received: "2000" },
  );
  const field = (name) => p.locator('[name="' + name + '"]');
  assert.equal(await field("full").inputValue(), "700");
  assert.equal(await field("received").inputValue(), "");
  await p.getByText("I confirm my total received was ₹2000").click();
  assert.equal(await field("received").inputValue(), "2000");
  await click(".submit-entry");
  await p.locator(".dates button").last().click();
  await click(".submit-entry");
  await p.locator(".answer").waitFor();
  assert.match(await p.locator(".answer").innerText(), /₹1,500/);
  console.log("Ambiguous amount only applied after user review");
  await playDraft(
    "I worked five days, including December 4, 2025. Daily rate ₹700. I received ₹2000.",
    { fullDays: 5, rows: [{ kind: "full", date: "2025-12-04" }] },
  );
  assert.equal(await field("fullDays").inputValue(), "5");
  await field("fullDays").fill("0");
  await click(".submit-entry");
  await p.locator("[role=alert]").waitFor();
  await field("fullDays").fill("५");
  await click(".submit-entry");
  await p.locator(".answer").waitFor();
  assert.match(await p.locator(".answer").innerText(), /₹1,500/);
  await click(".device .remember");
  const saved = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("hisaab.record.v1")),
  );
  assert.equal(saved.book.work.length, 2);
  assert.deepEqual(
    saved.book.work.map((r) => r.count ?? 1),
    [1, 4],
  );
  assert.equal(saved.book.work[0].date, "2025-12-04");
  await click(".forget");
  console.log("Five days with one known date saved once");
  await playDraft(
    "I worked five and a half days at ₹700/day. Half-day rate ₹350. I received ₹2000.",
    {},
    true,
  );
  assert.match(
    await p.locator(".intake").innerText(),
    /Automatic extraction failed/,
  );
  assert.equal(await field("halfDays").inputValue(), "1");
  await click(".submit-entry");
  await p.locator(".dates button").last().click();
  await click(".submit-entry");
  await p.locator(".answer").waitFor();
  assert.match(await p.locator(".answer").innerText(), /₹1,850/);
  console.log("Recovery draft after extraction error checked");
  await playDraft(
    "Maine 4 din kaam kiya aur ₹2000 kamaye aur maine ₹1000 advance liya.",
    { full: "2000", received: "2000" },
  );
  assert.equal(await field("full").inputValue(), "500");
  assert.equal(await field("received").inputValue(), "1000");
  assert.match(await p.locator(".pay-chart").innerText(), /₹1,000/);
  await p.getByText("+ Add dates", { exact: true }).click();
  assert.equal(await p.locator(".date-fields .field-mic").count(), 8);
  replay = {
    status: 200,
    json: { transcript: "4 December 2025", value: "2025-12-04" },
  };
  const before = posted.length;
  await click(".date-fields .field-mic");
  await stop();
  await p.locator(".day-grid button.full").waitFor();
  assert.equal(posted.length, before + 1);
  assert.equal(
    await p.locator("[type=date]").first().inputValue(),
    "2025-12-04",
  );
  for (let i = 1; i < 4; i++)
    await p
      .locator("[type=date]")
      .nth(i)
      .fill("2025-12-0" + (4 + i));
  assert.equal(await p.locator(".day-grid button.full").count(), 4);
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click(".submit-entry");
  await p.locator(".answer").waitFor();
  assert.match(await p.locator(".answer").innerText(), /₹1,000/);
  await click(".day-grid button.full");
  assert.match(await p.locator(".selected-day").innerText(), /₹500/);
  console.log(
    "Gross wages, field voice, auto-send, live attendance and balance passed",
  );
} finally {
  await browser.close();
}
