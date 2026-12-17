import { afterEach, describe, expect, it } from "vitest";
import { BrowserRuntime } from "../src/browser/runtime.js";

describe("Chromium runtime integration", () => {
  const runtime = new BrowserRuntime();

  afterEach(async () => {
    await runtime.close();
  });

  it("launches Chromium, interacts with a page, extracts text, captures a screenshot, and closes cleanly", async () => {
    const page = await runtime.page("integration");
    expect(page.isClosed()).toBe(false);

    await page.setContent(`
      <!doctype html>
      <html>
        <body>
          <label for="name">Name</label>
          <input id="name" />
          <button id="submit" onclick="document.querySelector('#result').textContent = 'Ready: ' + document.querySelector('#name').value">Run</button>
          <output id="result">Waiting</output>
        </body>
      </html>
    `);

    await page.locator("#name").fill("M.GH.AL");
    await page.locator("#submit").click();
    expect(await page.locator("#result").innerText()).toBe("Ready: M.GH.AL");
    expect((await page.locator("body").innerText())).toContain("Ready: M.GH.AL");

    const screenshot = await page.screenshot({ type: "png" });
    expect(screenshot.byteLength).toBeGreaterThan(100);

    await runtime.closePage("integration");
    expect(page.isClosed()).toBe(true);
  });
});
