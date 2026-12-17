/**
 * Optional Stagehand v4 lifecycle adapter.
 * Stagehand owns its own browser lifecycle; it is intentionally not mixed with
 * the Playwright runtime until a supported shared-browser bridge is available.
 */
import { config } from "../config.js";

export class StagehandAdapter {
  private instance: unknown;
  private browserHandle: { close?: () => Promise<void> } | undefined;

  get enabled(): boolean { return config.STAGEHAND_ENABLED; }

  async initialize(): Promise<void> {
    if (!this.enabled) throw new Error("Stagehand is disabled. Set STAGEHAND_ENABLED=true to enable it.");
    if (this.instance) return;
    const sdk = await import("@browserbasehq/stagehand");
    const browser = await sdk.localBrowser.launch({ headless: config.BROWSER_HEADLESS });
    try {
      this.instance = await sdk.Stagehand.create({
        browser,
        model: config.STAGEHAND_MODEL,
        modelApiKey: config.STAGEHAND_MODEL_API_KEY
      });
      this.browserHandle = browser;
    } catch (error) {
      await browser.close();
      throw error;
    }
  }

  async act(instruction: string): Promise<unknown> {
    if (!this.instance) await this.initialize();
    const stagehand = this.instance as { act?: (instruction: string) => Promise<unknown> };
    if (!stagehand.act) throw new Error("The installed Stagehand SDK does not expose the expected act() method.");
    return stagehand.act(instruction);
  }

  async close(): Promise<void> {
    const instance = this.instance as { close?: () => Promise<void> } | undefined;
    await instance?.close?.();
    await this.browserHandle?.close?.();
    this.instance = undefined;
    this.browserHandle = undefined;
  }
}
