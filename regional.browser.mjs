// Real browser, local app and API handler. Intercept only provider calls.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import api from "./api/[action].mjs";
import { cases } from "./regional.samples.mjs";
let transcript, locale;
process.env.SARVAM_API_KEY = "offline-fixture";
const calls = [];
globalThis.fetch = async (url, opts) => {
  const path = new URL(url).pathname;
  calls.push(path);
  if (path === "/speech-to-text") {
    assert.equal(opts.body.get("language_code"), locale + "-IN");
    return Response.json({ transcript });
  }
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
  p.setDefaultTimeout(15000);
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
  for (const [lang, text] of cases) {
    locale = lang;
    transcript = text;
    await p.goto(process.env.APP_URL || "http://localhost:3000");
    await p.evaluate(() => localStorage.clear());
    await p.reload();
    const select = p.locator(".language select");
    await select.selectOption(lang);
    await p.waitForSelector("html[lang=" + lang + "]");
    const layout = async (section) => {
      await p.evaluate(() => document.fonts.ready);
      const width = await p.evaluate(() => document.body.scrollWidth);
      assert.ok(width <= 390, lang + " overflow on " + section);
      console.log(lang, section, width);
      if (process.env.SHOTS)
        await p.screenshot({
          path: process.env.SHOTS + "/" + lang + section + ".png",
        });
    };
    await layout("home");
    await p.locator(".pitch .pill").click();
    await p.locator(".speak .provider button").click();
    await p.locator(".is-recording").waitFor();
    await p.waitForTimeout(950);
    await p.locator(".is-recording").click();
    await p.locator(".intake.review").waitFor();
    for (const [name, val] of Object.entries({
      fullDays: "5",
      full: "700",
      gross: "3500",
      received: "2000",
    }))
      assert.equal(await p.locator('[name="' + name + '"]').inputValue(), val);
    await layout("review");
    await p.locator(".submit-entry").click();
    await p.locator(".dates button").last().click();
    await p.locator(".submit-entry").click();
    assert.equal(await p.locator(".answer h2").innerText(), "₹1,500");
    await layout("answer");
    await p.locator(".device .remember").click();
    await p.locator(".device .forget").waitFor();
    await p.reload();
    assert.equal(await select.inputValue(), lang);
    assert.equal(await p.locator(".answer h2").innerText(), "₹1,500");
    await p.locator(".result-actions .pill").last().click();
    await p.locator(".tabs button").last().click();
    await layout("compare");
    await p.evaluate(() => localStorage.clear());
  }
} finally {
  await b.close();
}
