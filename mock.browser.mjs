import { speechDraft } from "./backend/validation.mjs";
// Local browser-only fixtures. Every API request is intercepted, including unknown routes.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--use-fake-device-for-media-stream"],
});
try {
  const p = await browser.newPage({
    permissions: ["microphone"],
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(15000);
  let mixed = false;
  let payments = false;
  let roman = false;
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
        protection: "instance",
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
    if (!Object.hasOwn(fixtures, action)) return route.abort();
    return route.fulfill({ json: fixtures[action] });
  });
  const click = (s) => p.locator(s).first().click();
  const tab = (i) => p.locator(".tabs button").nth(i).click();
  const save = () => click("dialog .pill");
  p.on("dialog", (d) => d.accept());
  await p.goto(process.env.APP_URL || "http://localhost:3000");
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
  await p.getByText("Stop & review").click();
  await p.getByText("Discard recording").click();
  assert.deepEqual(posted, []);
  await click(".speak .provider button");
  await p.getByText("Stop & review").click();
  await p.getByText("Send to Sarvam", { exact: true }).click();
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
  await p.reload();
  await p.setViewportSize({ width: 390, height: 850 });
  await click(".language");
  await click(".pitch .pill");
  await p.evaluate(() => {
    window.allowMic = true;
  });
  await click(".speak .provider button");
  await p.getByText("रोकें और देखें").click();
  await p.getByText("Sarvam को भेजें", { exact: true }).click();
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
  await p.reload();
  await click("header .pill");
  await p.evaluate(() => {
    window.allowMic = true;
  });
  await click(".speak .provider button");
  await p.getByText("Stop & review").click();
  await p.getByText("Send to Sarvam", { exact: true }).click();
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
  await p.reload();
  await click("header .pill");
  await p.evaluate(() => {
    window.allowMic = true;
  });
  await click(".speak .provider button");
  await p.getByText("Stop & review").click();
  await p.getByText("Send to Sarvam", { exact: true }).click();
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
} finally {
  await browser.close();
}
