/**
 * Optional Stagehand v4 lifecycle adapter.
 * Stagehand owns its own browser lifecycle; it is intentionally not mixed with
 * the Playwright runtime until a supported shared-browser bridge is available.
 */
import { config } from "../config.js";

export class StagehandAdapter {
  private instance: unknown;

  get enabled(): boolean { return config.STAGEHAND_ENABLED; }

  async initialize(): Promise<void> {
    if (!this.enabled) throw new Error("Stagehand is disabled. Set STAGEHAND_ENABLED=true to enable it.");
    if (this.instance) return;
    const sdk = await import("@browserbasehq/stagehand");
    const browser = await sdk.localBrowser.launch({ headless: config.BROWSER_HEADLESS });
    this.instance = await sdk.Stagehand.create({ browser });
  }

  async act(instruction: string): Promise<unknown> {
    if (!this.instance) await this.initialize();
    const stagehand = this.instance as { act?: (input: { instruction: string }) => Promise<unknown> };
    if (!stagehand.act) throw new Error("The installed Stagehand SDK does not expose the expected act() method.");
    return stagehand.act({ instruction });
  }

  async close(): Promise<void> {
    const instance = this.instance as { close?: () => Promise<void> } | undefined;
    await instance?.close?.();
    this.instance = undefined;
  }
}
