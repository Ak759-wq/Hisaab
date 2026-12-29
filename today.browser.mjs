// Real browser, local app and API handler. Intercept only provider calls.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import api from "./api/[action].mjs";
let transcript = "Aaj maine ₹2000 kamaye aur ₹1000 advance liya.";
process.env.SARVAM_API_KEY = "offline-fixture";
const calls = [];
globalThis.fetch = async (url) => {
  const path = new URL(url).pathname;
  calls.push(path);
  if (path === "/speech-to-text") return Response.json({ transcript });
  if (path === "/v2/chat/completions")
    return Response.json({
      choices: [
        {
          message: {
            content: transcript.startsWith("I earned")
              ? JSON.stringify({ received: "2000" })
              : "{}",
          },
        },
      ],
    });
  throw Error("Unexpected outbound request");
};
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-gpu", "--use-fake-device-for-media-stream"],
});
try {
  const p = await b.newPage({
    permissions: ["microphone"],
    timezoneId: "Asia/Kolkata",
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(60000);
  await p.route("**/api/**", async (route) => {
    const req = route.request();
    const r = await api.fetch(
      new Request(req.url(), {
        method: req.method(),
        headers: req.headers(),
        body: req.postDataBuffer(),
      }),
    );
    return route.fulfill({ status: r.status, json: await r.json() });
  });
  await p.goto(process.env.APP_URL || "http://localhost:3000");
  await p.locator("header .pill").first().click();
  await p.locator(".speak .provider button").click();
  await p.locator(".is-recording").waitFor();
  await p.waitForTimeout(950);
  await p.locator(".is-recording").click();
  await p.locator(".intake.review").waitFor();
  const field = (name) => p.locator('[name="' + name + '"]');
  assert.equal(await field("gross").inputValue(), "2000");
  assert.equal(await field("received").inputValue(), "1000");
  assert.equal(await field("site").inputValue(), "");
  assert.equal(await p.locator(".voice-check").count(), 0);
  assert.equal(await p.locator(".intake select").inputValue(), "");
  const today = await p.evaluate(() => new Date().toLocaleDateString("sv-SE"));
  assert.equal(await p.locator("[type=date]").inputValue(), today);
  assert.equal(await p.locator(".answer").count(), 0);
  assert.equal(
    await p
      .locator(".pay-chart .chart-key span")
      .last()
      .innerText()
      .then((x) => x.includes("₹1,000")),
    true,
  );
  if (process.env.REVIEW_SCREENSHOT)
    await p.screenshot({ path: process.env.REVIEW_SCREENSHOT, fullPage: true });
  await p.locator(".today-choice button").last().click();
  assert.equal(await field("half").inputValue(), "2000");
  await p.locator(".today-choice button").first().click();
  assert.equal(await field("full").inputValue(), "2000");
  assert.equal(await field("half").inputValue(), "");
  await p.locator(".submit-entry").click();
  await p.locator(".answer").waitFor();
  assert.match(await p.locator(".answer h2").innerText(), /₹1,000/);
  assert.match(await p.locator(".month-nav").innerText(), /Earned ₹2,000/);
  assert.deepEqual(calls, ["/speech-to-text", "/v2/chat/completions"]);
  console.log(
    "Confirmed: ₹2,000 earnings, ₹1,000 advance, ₹1,000 balance, date " + today,
  );

  transcript = "I earned 2000 today.";
  for (const paid of [null, false, true]) {
    await p.reload();
    await p.locator("header .pill").first().click();
    await p.locator(".speak .provider button").click();
    await p.locator(".is-recording").waitFor();
    await p.waitForTimeout(950);
    await p.locator(".is-recording").click();
    await p.locator(".intake.review").waitFor();
    assert.equal(await field("gross").inputValue(), "2000");
    assert.equal(await field("received").inputValue(), "");
    await p.locator(".today-choice button").first().click();
    if (paid === null) {
      assert.equal(await p.locator(".voice-check").count(), 0);
      await p.locator(".submit-entry").click();
      await p.locator(".answer").waitFor();
      assert.equal(await p.locator(".answer h2").innerText(), "₹2,000");
      assert.match(
        await p.locator(".answer p").innerText(),
        /No payments recorded/,
      );
      assert.match(await p.locator(".month-nav").innerText(), /Earned ₹2,000/);
      assert.equal(
        await p.locator(".result .two-fields strong").last().innerText(),
        "₹0",
      );
      console.log(
        "Blank payment: ₹2,000 balance and monthly earnings, ₹0 recorded payments",
      );
      continue;
    }
    await field("received").fill("2000");
    await p.locator(".submit-entry").click();
    assert.equal(await p.locator(".answer").count(), 0);
    await p
      .locator(paid ? ".confirm-full-payment" : ".nothing-received")
      .click();
    await p.locator(".submit-entry").click();
    await p.locator(".answer").waitFor();
    assert.equal(
      await p.locator(".answer h2").innerText(),
      paid ? "₹0" : "₹2,000",
    );
    if (paid) await p.locator(".review-paid").click();
    console.log("Verified earnings-only draft, explicit full payment:", paid);
  }

  transcript =
    "Maine 5 din kaam kiya, meri roz ki mazdoori ₹700 hai aur mujhe ₹2000 advance mile hain.";
  await p.reload();
  await p.locator("header .pill").first().click();
  await p.locator(".speak .provider button").click();
  await p.locator(".is-recording").waitFor();
  await p.waitForTimeout(950);
  await p.locator(".is-recording").click();
  await p.locator(".intake.review").waitFor();
  for (const [name, value] of Object.entries({
    fullDays: "5",
    full: "700",
    gross: "3500",
    received: "2000",
  })) {
    assert.equal(await field(name).inputValue(), value, name);
    assert.ok(await field(name).isEditable());
  }
  assert.equal(await p.locator(".voice-check").count(), 0);
  await field("full").fill("800");
  assert.equal(await field("gross").inputValue(), "4000");
  await field("full").fill("700");
  await p.locator(".submit-entry").click();
  await p.locator(".dates button").last().click();
  await p.locator(".submit-entry").click();
  await p.locator(".answer").waitFor();
  assert.equal(await p.locator(".answer h2").innerText(), "₹1,500");
  console.log("Multi-day transcript confirmed 5 × ₹700 − ₹2,000 = ₹1,500");
} finally {
  await b.close();
}
