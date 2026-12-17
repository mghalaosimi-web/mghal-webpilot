import { describe, expect, it } from "vitest";
import { TaskRunner } from "../src/tasks/runner.js";
import type { BrowserRuntime } from "../src/browser/runtime.js";

describe("TaskRunner", () => {
  it("runs a snapshot task and retains its result", async () => {
    const fakePage = {
      locator: () => ({
        innerText: async () => "WebPilot test page"
      })
    };
    const fakeBrowser = { page: async () => fakePage } as unknown as BrowserRuntime;
    const runner = new TaskRunner(fakeBrowser);
    const task = await runner.run([{ action: "snapshot" }], "unit-test");

    expect(task.status).toBe("completed");
    expect(task.steps[0]?.output).toBe("WebPilot test page");
    expect(runner.get(task.id)).toBe(task);
  });

  it("rejects invalid page identifiers", async () => {
    const fakeBrowser = {} as BrowserRuntime;
    const runner = new TaskRunner(fakeBrowser);
    await expect(runner.run([{ action: "snapshot" }], "../unsafe")).rejects.toThrow(/pageId/);
  });

  it("rejects empty and oversized task plans", async () => {
    const fakeBrowser = {} as BrowserRuntime;
    const runner = new TaskRunner(fakeBrowser);
    await expect(runner.run([])).rejects.toThrow(/between 1 and 30/);
    await expect(runner.run(Array.from({ length: 31 }, () => ({ action: "snapshot" as const })))).rejects.toThrow(/between 1 and 30/);
  });
});
