import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { config } from "../config.js";
import { log } from "../logger.js";

export class BrowserRuntime {
  private browser?: Browser;
  private context?: BrowserContext;
  private readonly pages = new Map<string, Page>();

  async ensureStarted(): Promise<void> {
    if (this.browser?.isConnected()) return;
    this.browser = await chromium.launch({ headless: config.BROWSER_HEADLESS });
    this.context = await this.browser.newContext({ viewport: { width: 1440, height: 900 } });
    this.context.setDefaultNavigationTimeout(config.BROWSER_NAVIGATION_TIMEOUT_MS);
    this.context.setDefaultTimeout(config.BROWSER_ACTION_TIMEOUT_MS);
    this.pages.clear();
    log("info", "Chromium started");
  }

  async page(pageId = "default"): Promise<Page> {
    await this.ensureStarted();
    const existing = this.pages.get(pageId);
    if (existing && !existing.isClosed()) return existing;
    if (this.pages.size >= config.BROWSER_MAX_PAGES) throw new Error("Browser page limit reached");
    const page = await this.context!.newPage();
    this.pages.set(pageId, page);
    return page;
  }

  assertAllowedUrl(rawUrl: string): URL {
    const url = new URL(rawUrl);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only http and https URLs are allowed");
    if (url.username || url.password) throw new Error("URLs containing credentials are not allowed");
    if (config.allowedHosts.length > 0 && !config.allowedHosts.some((host) => url.hostname === host || url.hostname.endsWith("." + host))) {
      throw new Error("Destination host is not in BROWSER_ALLOWED_HOSTS");
    }
    return url;
  }

  async closePage(pageId = "default"): Promise<void> {
    const page = this.pages.get(pageId);
    if (page && !page.isClosed()) await page.close();
    this.pages.delete(pageId);
  }

  async close(): Promise<void> {
    await this.browser?.close();
    this.browser = undefined;
    this.context = undefined;
    this.pages.clear();
    log("info", "Chromium closed");
  }

  getPageIds(): string[] { return [...this.pages.keys()]; }
}
