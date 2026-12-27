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
      voice: {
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
  console.log("Mocked browser drafts reviewed, corrected and confirmed");
} finally {
  await browser.close();
}
