import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(16000);
  let attempts, scenario;
  const unexpected = [];
  await page.route("**/api/**", (route) => {
    const req = route.request();
    if (req.method() !== "GET" || !req.url().endsWith("/api/status")) {
      unexpected.push(req.method());
      return route.abort();
    }
    attempts++;
    if (attempts === 1 && scenario !== "disabled") return route.abort();
    if (attempts === 2 && scenario !== "automatic")
      return route.fulfill({ status: 503, body: "temporarily unavailable" });
    return route.fulfill({
      json: { voice: scenario !== "disabled", document: true, tts: true },
    });
  });
  for (scenario of ["automatic", "manual", "online", "disabled"]) {
    attempts = 0;
    await page.goto(process.env.APP_URL || "http://localhost:3000", {
      waitUntil: "domcontentloaded",
    });
    await page.locator(".pitch .pill").click();
    const mic = page.locator(".speak .provider button").first();
    if (scenario === "disabled") {
      await page.getByText("Voice unavailable", { exact: true }).waitFor();
      assert.ok(await mic.isDisabled());
      assert.equal(attempts, 1);
    } else {
      if (scenario !== "automatic") {
        await page
          .getByText("Check connection again", { exact: true })
          .waitFor();
        assert.ok(await page.locator(".manual-entry").isEnabled());
        assert.equal(attempts, 2);
        if (scenario === "manual") await mic.click();
        else
          await page.evaluate(() => window.dispatchEvent(new Event("online")));
      }
      await page.getByText("Tap to speak", { exact: true }).waitFor();
      assert.ok(await mic.isEnabled());
      assert.equal(attempts, scenario === "automatic" ? 2 : 3);
    }
    assert.deepEqual(unexpected, []);
    console.log(scenario, "passed", attempts, "status checks, no POSTs");
  }
} finally {
  await browser.close();
}
