import { describe, expect, it } from "vitest";
import { BrowserRuntime } from "../src/browser/runtime.js";

describe("BrowserRuntime URL policy", () => {
  const runtime = new BrowserRuntime();

  it("accepts public HTTP and HTTPS destinations", () => {
    expect(runtime.assertAllowedUrl("https://example.com/path").hostname).toBe("example.com");
    expect(runtime.assertAllowedUrl("http://example.org").protocol).toBe("http:");
  });

  it.each([
    "file:///etc/passwd",
    "javascript:alert(1)",
    "http://localhost",
    "http://127.0.0.1",
    "http://10.0.0.1",
    "http://192.168.1.1",
    "http://169.254.169.254",
    "http://[::1]",
    "http://metadata.google.internal"
  ])("blocks unsafe destination %s", (url) => {
    expect(() => runtime.assertAllowedUrl(url)).toThrow();
  });

  it("rejects URL credentials", () => {
    expect(() => runtime.assertAllowedUrl("https://user:pass@example.com")).toThrow(/credentials/);
  });
});
