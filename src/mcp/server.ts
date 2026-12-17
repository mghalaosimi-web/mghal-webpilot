import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { BrowserRuntime } from "../browser/runtime.js";
import { StagehandAdapter } from "../browser/stagehand.js";
import { TaskRunner, type TaskStep } from "../tasks/runner.js";
import { log } from "../logger.js";

const text = (value: unknown) => ({ content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });
const selectorSchema = z.string().min(1).max(1_000);

export function createMcpServer(browser: BrowserRuntime, tasks: TaskRunner, stagehand: StagehandAdapter): McpServer {
  const server = new McpServer({ name: "mghal-webpilot", version: "0.1.0" });

  server.registerTool("browser_navigate", {
    description: "Navigate the selected browser page to an HTTP or HTTPS URL.",
    inputSchema: z.object({ url: z.string().url(), pageId: z.string().default("default") })
  }, async ({ url, pageId }) => {
    try {
      const safeUrl = browser.assertAllowedUrl(url);
      const page = await browser.page(pageId);
      await page.goto(safeUrl.toString(), { waitUntil: "domcontentloaded" });
      return text({ url: page.url(), title: await page.title() });
    } catch (error) { return text({ error: error instanceof Error ? error.message : String(error) }); }
  });

  server.registerTool("browser_click", {
    description: "Click the first element matching a CSS selector.",
    inputSchema: z.object({ selector: selectorSchema, pageId: z.string().default("default") })
  }, async ({ selector, pageId }) => {
    try { await (await browser.page(pageId)).locator(selector).first().click(); return text({ success: true }); }
    catch (error) { return text({ error: error instanceof Error ? error.message : String(error) }); }
  });

  server.registerTool("browser_type", {
    description: "Fill an input or editable element matching a CSS selector.",
    inputSchema: z.object({ selector: selectorSchema, value: z.string().max(20_000), pageId: z.string().default("default") })
  }, async ({ selector, value, pageId }) => {
    try { await (await browser.page(pageId)).locator(selector).first().fill(value); return text({ success: true }); }
    catch (error) { return text({ error: error instanceof Error ? error.message : String(error) }); }
  });

  server.registerTool("browser_snapshot", {
    description: "Return the visible text content of the current page, capped at 20,000 characters.",
    inputSchema: z.object({ pageId: z.string().default("default") })
  }, async ({ pageId }) => {
    try { const page = await browser.page(pageId); return text({ url: page.url(), title: await page.title(), text: (await page.locator("body").innerText()).slice(0, 20_000) }); }
    catch (error) { return text({ error: error instanceof Error ? error.message : String(error) }); }
  });

  server.registerTool("browser_screenshot", {
    description: "Capture a screenshot of the current page and return it as an image.",
    inputSchema: z.object({ pageId: z.string().default("default"), fullPage: z.boolean().default(false) })
  }, async ({ pageId, fullPage }) => {
    try {
      const image = await (await browser.page(pageId)).screenshot({ fullPage, type: "png" });
      return { content: [{ type: "image" as const, data: image.toString("base64"), mimeType: "image/png" }] };
    } catch (error) { return text({ error: error instanceof Error ? error.message : String(error) }); }
  });

  server.registerTool("browser_extract", {
    description: "Extract text from elements matching a CSS selector.",
    inputSchema: z.object({ selector: selectorSchema, pageId: z.string().default("default"), limit: z.number().int().min(1).max(100).default(20) })
  }, async ({ selector, pageId, limit }) => {
    try { const values = await (await browser.page(pageId)).locator(selector).allInnerTexts(); return text(values.slice(0, limit)); }
    catch (error) { return text({ error: error instanceof Error ? error.message : String(error) }); }
  });

  server.registerTool("browser_ai_act", {
    description: "Use Stagehand AI to perform an instruction in its separately managed browser session. Requires STAGEHAND_ENABLED=true and a configured model API key.",
    inputSchema: z.object({ instruction: z.string().min(1).max(4_000) })
  }, async ({ instruction }) => {
    try { return text(await stagehand.act(instruction)); }
    catch (error) { return text({ error: error instanceof Error ? error.message : String(error) }); }
  });

  server.registerTool("browser_run_task", {
    description: "Run an ordered browser task with up to 30 steps. Navigation is restricted by the configured host allowlist when set.",
    inputSchema: z.object({
      pageId: z.string().default("default"),
      steps: z.array(z.discriminatedUnion("action", [
        z.object({ action: z.literal("navigate"), url: z.string().url() }),
        z.object({ action: z.literal("click"), selector: selectorSchema }),
        z.object({ action: z.literal("type"), selector: selectorSchema, text: z.string().max(20_000) }),
        z.object({ action: z.literal("snapshot") }),
        z.object({ action: z.literal("extract"), selector: selectorSchema })
      ])).min(1).max(30)
    })
  }, async ({ pageId, steps }) => text(await tasks.run(steps as TaskStep[], pageId)));

  server.registerTool("browser_task_status", {
    description: "Get the status and step results of a task.",
    inputSchema: z.object({ taskId: z.string().uuid() })
  }, async ({ taskId }) => text(tasks.get(taskId) ?? { error: "Task not found" }));

  server.registerTool("browser_task_logs", {
    description: "List recent in-memory browser task records.",
    inputSchema: z.object({})
  }, async () => text(tasks.recent()));

  server.registerTool("browser_close", {
    description: "Close a browser page or all Chromium resources.",
    inputSchema: z.object({ pageId: z.string().optional(), all: z.boolean().default(false) })
  }, async ({ pageId, all }) => {
    try {
      if (all) {
        const errors: string[] = [];
        try { await stagehand.close(); } catch (error) { errors.push(`Stagehand: ${String(error)}`); }
        try { await browser.close(); } catch (error) { errors.push(`Chromium: ${String(error)}`); }
        if (errors.length) return text({ success: false, errors });
      } else await browser.closePage(pageId ?? "default");
      return text({ success: true, closed: all ? "browser" : pageId ?? "default" });
    } catch (error) { log("error", "Browser close failed", { error: String(error) }); return text({ error: String(error) }); }
  });

  return server;
}
