import { describe, expect, it } from "vitest";

describe("project baseline", () => {
  it("uses the M.GH.AL WebPilot package identity", async () => {
    const packageJson = await import("../package.json", { with: { type: "json" } });
    expect(packageJson.default.name).toBe("@mghal/webpilot");
  });
});
