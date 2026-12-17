import { afterEach, describe, expect, it } from "vitest";
import { BrowserRuntime } from "../src/browser/runtime.js";

describe("Chromium runtime integration", () => {
  const runtime = new BrowserRuntime();

  afterEach(async () => {
    await runtime.close();
  });

  it("launches Chromium, creates a page, captures a screenshot, and closes cleanly", async () => {
    const page = await runtime.page("integration");
    expect(page.isClosed()).toBe(false);

    const screenshot = await page.screenshot({ type: "png" });
    expect(screenshot.byteLength).toBeGreaterThan(100);

    await runtime.closePage("integration");
    expect(page.isClosed()).toBe(true);
  });
});
