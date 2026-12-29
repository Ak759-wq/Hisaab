import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
for (const hi of [false, true]) {
  const p = await b.newPage({
    viewport: { width: hi ? 390 : 1440, height: 900 },
  });
  p.setDefaultTimeout(25000);
  const calls = [];
  await p.route("**/api/**", (route) => {
    const req = route.request();
    calls.push(req.method());
    if (req.method() !== "GET") return route.abort();
    return route.fulfill({
      json: {
        voice: false,
        document: false,
        tts: false,
        protection: "none",
      },
    });
  });
  p.on("pageerror", (e) => {
    throw e;
  });
  let rejectDuplicate = false;
  p.on("dialog", (d) => (rejectDuplicate ? d.dismiss() : d.accept()));
  const stored = () =>
    p.evaluate(() => localStorage.getItem("hisaab.record.v1"));
  await p.addInitScript(() => {
    window.open = (url) => {
      window.reviewedURL = url;
      return null;
    };
  });
  const click = (s) => p.locator(s).first().click(),
    tab = (i) => p.locator(".tabs button").nth(i).click(),
    save = () => click("dialog .pill");
  const check = async (txt) =>
    assert.ok((await p.locator("body").innerText()).includes(txt), txt);
  await p.goto(process.env.APP_URL || "http://localhost:3000");
  if (hi) await p.locator(".language select").selectOption("hi");
  for (const title of hi
    ? ["खेती", "कपड़ा उद्योग", "निर्माण कार्य"]
    : ["Agriculture", "Textiles", "Construction"]) {
    await click(".controls button:last-child");
    assert.equal(
      await p
        .locator(".scene-name")
        .innerText()
        .then((x) => x.toLowerCase()),
      title.toLowerCase(),
    );
  }
  await click(".difference button");
  assert.equal(
    await p.locator(".difference button").getAttribute("aria-expanded"),
    "true",
  );
  await click(".difference button");
  assert.equal(
    await p.locator(".difference button").getAttribute("aria-expanded"),
    "false",
  );
  await click(".pitch .under");
  await check("₹1,850");
  await check("₹700");
  await tab(0);
  await click(".paper .provider button");
  await check(hi ? "काल्पनिक आवाज़" : "Simulated transcript");
  await click("dialog .bar button");
  await tab(1);
  await check("₹2,000");
  await tab(2);
  assert.deepEqual(calls, []);
  await check("₹1,850");

  await click(".paper .pill");
  await check("₹3,850");
  await click("dialog .bar button");
  await tab(3);
  await check(hi ? "अनुपस्थित" : "Absent");
  await check(hi ? "4 दिसंबर" : "4 December");
  await check("₹700");
  assert.equal(await p.locator(".flag").count(), 1);
  await click(".flag button");
  await p.locator("dialog select").selectOption("absent");
  await save();
  await tab(2);
  await check("₹1,150");
  assert.deepEqual(calls, []);
  await p.reload();
  if (hi) await p.locator(".language select").selectOption("hi");
  await p.locator(".pitch .pill").focus();
  await p.keyboard.press("Enter");
  await p.locator(".speak button:disabled").waitFor();
  await check(hi ? "बताइए आपने कहाँ काम किया" : "Tell me where you worked");
  await p.locator(".manual-entry").focus();
  await p.keyboard.press("Enter");
  assert.equal(await p.locator(".intake input").count(), 7);
  for (const input of await p.locator(".intake input").all())
    assert.equal(await input.inputValue(), "");
  const fill = async (name, value) =>
    p.locator('[name="' + name + '"]').fill(value);
  await fill("site", "Example private site");
  await fill("fullDays", "5");
  await fill("full", "700");
  await fill("received", "2000");
  await click(".submit-entry");
  await check(hi ? "तारीखें याद हैं" : "which dates");
  await p.locator(".dates button").last().click();
  assert.equal(await p.locator(".answer").count(), 0);
  assert.equal(await p.locator("[name=half]").inputValue(), "");
  assert.equal(await p.locator("[type=date]").count(), 0);
  await click(".submit-entry");
  await check("₹1,500");
  await check("₹3,500");
  assert.equal(await stored(), null);
  await click(".device .skip");
  assert.equal(await stored(), null);
  await click(".device .remember");
  assert.equal(await stored(), null);
  await click(".device .remember");
  await p.locator(".device .forget").waitFor();
  const first = await stored();
  assert.equal(JSON.parse(first).book.full, "700");
  assert.doesNotMatch(first, /transcript|audio|document|SARVAM|base64/i);
  await click(".workspace header .brand");
  await click(".pitch .under");
  await check("₹1,850");
  assert.equal(await stored(), first);
  await p.reload();
  await check("₹1,500");
  await check(hi ? "सहेजा रिकॉर्ड हटाएँ" : "Delete saved record");
  await click(".result summary");
  await check("5 × ₹700");
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click(".session-note button");
  await click(".share-start");
  const area = p.locator(".share-review textarea");
  const msg = await area.inputValue();
  assert.ok(msg.includes("₹1,500") && !msg.includes("Example private site"));
  assert.ok(msg.includes(hi ? "अनुमान" : "Estimate"));
  assert.equal(await p.evaluate(() => window.reviewedURL), undefined);
  const edited = msg + "\n" + (hi ? "सही है?" : "Please check & confirm");
  await area.fill(edited);
  await click(".share-review > button");
  const target = new URL(await p.evaluate(() => window.reviewedURL));
  assert.equal(target.origin, "https://wa.me");
  assert.equal(target.searchParams.get("text"), edited);
  const dl = p.waitForEvent("download");
  await click("dialog a");
  assert.equal((await dl).suggestedFilename(), "Hisaab.txt");
  await click("dialog .bar button");
  await p.locator(".result-actions button").nth(2).click();
  await check(hi ? "बिना तारीख" : "without dates");
  assert.equal(await p.locator(".comparison").count(), 0);
  await tab(0);
  await click(".line button");
  await click("fieldset > button");
  assert.equal(await p.locator("dialog input[type=date]").count(), 5);
  for (let i = 0; i < 5; i++)
    await p
      .locator("dialog input[type=date]")
      .nth(i)
      .fill("2025-12-0" + (i + 1));
  await save();
  await tab(2);
  await check("₹1,500");
  await tab(3);
  await click(".paper .pill");
  await p.locator("dialog [type=date]").fill("2025-12-04");
  await p.locator("dialog select").selectOption("absent");
  await save();
  await check("₹700");
  assert.equal(await p.locator(".flag .sources button").count(), 2);
  await check(hi ? "4 दिसंबर" : "4 December");
  assert.equal(JSON.parse(await stored()).book.work.length, 5);
  await p.locator(".flag .sources button").last().click();
  await p.locator("dialog select").selectOption("full");
  await save();
  assert.equal(await p.locator(".flag").count(), 0);
  await click(".back-answer");
  await p.locator(".result-actions button").nth(1).click();
  await p.locator("dialog select").selectOption("advance");
  await p.locator("dialog input").nth(1).fill("2000");
  rejectDuplicate = true;
  await save();
  assert.equal(JSON.parse(await stored()).book.payments.length, 1);
  rejectDuplicate = false;
  await p.locator("dialog input").nth(1).fill("25.50");
  await save();
  await check("₹1,474.50");
  await p.reload();
  await check("₹1,474.50");
  await click(".forget");
  assert.equal(await stored(), null);
  await p.reload();
  await p.locator(".pitch").waitFor();
  assert.equal(await stored(), null);
  assert.ok(calls.every((method) => method === "GET"));
  await p.close();
  console.log(hi ? "Hindi" : "English", "passed");
}
await b.close();
