/**
 * Stagehand v4 adapter. It owns a separate local browser lifecycle in this release.
 * The adapter is intentionally isolated from the deterministic Playwright runtime.
 */
import { config } from "../config.js";
import { assertSafeBrowserUrl } from "./runtime.js";

export class StagehandAdapter {
  private instance: { act: (instruction: string) => Promise<unknown>; close: () => Promise<void> } | undefined;
  private browserHandle: { close: () => Promise<void> } | undefined;
  private initializing: Promise<void> | undefined;

  get enabled(): boolean { return config.STAGEHAND_ENABLED; }

  async initialize(): Promise<void> {
    if (!this.enabled) throw new Error("Stagehand is disabled. Set STAGEHAND_ENABLED=true to enable it.");
    if (this.instance) return;
    if (this.initializing) return this.initializing;

    this.initializing = (async () => {
      const sdk = await import("@browserbasehq/stagehand");
      const browser = await sdk.localBrowser.launch({ headless: config.BROWSER_HEADLESS });
      try {
        await browser.context.route("**/*", async (route) => {
          try {
            assertSafeBrowserUrl(route.request().url());
            await route.continue();
          } catch {
            await route.abort("blockedbyclient");
          }
        });
        const stagehand = await sdk.Stagehand.create({
          browser,
          model: {
            modelName: config.STAGEHAND_MODEL as `openai/${string}` | `anthropic/${string}` | `google/${string}` | `groq/${string}` | `cerebras/${string}`,
            apiKey: config.STAGEHAND_MODEL_API_KEY
          }
        });
        this.browserHandle = browser;
        this.instance = stagehand;
      } catch (error) {
        await browser.close();
        throw error;
      }
    })();

    try {
      await this.initializing;
    } finally {
      this.initializing = undefined;
    }
  }

  async act(instruction: string): Promise<unknown> {
    if (!instruction.trim()) throw new Error("Stagehand instruction cannot be empty.");
    if (!this.instance) await this.initialize();
    return this.instance!.act(instruction);
  }

  async close(): Promise<void> {
    const instance = this.instance;
    const browser = this.browserHandle;
    this.instance = undefined;
    this.browserHandle = undefined;
    if (instance) await instance.close();
    else if (browser) await browser.close();
  }
}
