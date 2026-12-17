import { isIP } from "node:net";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { config } from "../config.js";
import { log } from "../logger.js";

function isPrivateIpv4(host: string): boolean {
  if (isIP(host) !== 4) return false;
  const octets = host.split(".").map(Number);
  const a = octets[0]!;
  const b = octets[1]!;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b! >= 64 && b! <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b! >= 16 && b! <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19));
}

function isPrivateIpv6(host: string): boolean {
  const normalized = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (isIP(normalized) !== 6) return false;
  return normalized === "::" || normalized === "::1" ||
    normalized.startsWith("fc") || normalized.startsWith("fd") ||
    normalized.startsWith("fe8") || normalized.startsWith("fe9") ||
    normalized.startsWith("fea") || normalized.startsWith("feb") ||
    normalized.startsWith("::ffff:127.") || normalized.startsWith("::ffff:10.") ||
    normalized.startsWith("::ffff:192.168.");
}


export function assertSafeBrowserUrl(rawUrl: string): URL {
  const url = new URL(rawUrl);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only http and https URLs are allowed");
  if (url.username || url.password) throw new Error("URLs containing credentials are not allowed");
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") ||
    hostname === "metadata.google.internal" || hostname === "metadata") {
    throw new Error("Local and cloud metadata destinations are blocked");
  }
  if (isPrivateIpv4(hostname) || isPrivateIpv6(hostname)) {
    throw new Error("Private, loopback, link-local, and reserved IP destinations are blocked");
  }
  if (config.allowedHosts.length > 0 && !config.allowedHosts.some((host) => hostname === host || hostname.endsWith("." + host))) {
    throw new Error("Destination host is not in BROWSER_ALLOWED_HOSTS");
  }
  return url;
  }


export class BrowserRuntime {
  private browser: Browser | undefined;
  private context: BrowserContext | undefined;
  private readonly pages = new Map<string, Page>();

  async ensureStarted(): Promise<void> {
    if (this.browser?.isConnected()) return;
    this.browser = await chromium.launch({ headless: config.BROWSER_HEADLESS });
    this.context = await this.browser.newContext({ viewport: { width: 1440, height: 900 } });
    this.context.setDefaultNavigationTimeout(config.BROWSER_NAVIGATION_TIMEOUT_MS);
    this.context.setDefaultTimeout(config.BROWSER_ACTION_TIMEOUT_MS);

    // Apply URL policy to every browser request, including redirects and subresources.
    await this.context.route("**/*", async (route) => {
      try {
        this.assertAllowedUrl(route.request().url());
        await route.continue();
      } catch {
        await route.abort("blockedbyclient");
      }
    });

    this.pages.clear();
    log("info", "Chromium started");
  }

  async page(pageId = "default"): Promise<Page> {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(pageId)) throw new Error("pageId must be 1-64 letters, numbers, underscores, or hyphens");
    await this.ensureStarted();
    const existing = this.pages.get(pageId);
    if (existing && !existing.isClosed()) return existing;
    if (this.pages.size >= config.BROWSER_MAX_PAGES) throw new Error("Browser page limit reached");
    const page = await this.context!.newPage();
    this.pages.set(pageId, page);
    return page;
  }

  assertAllowedUrl(rawUrl: string): URL {
    return assertSafeBrowserUrl(rawUrl);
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
