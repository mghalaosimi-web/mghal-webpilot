import { randomUUID } from "node:crypto";
import { BrowserRuntime } from "../browser/runtime.js";
import { log } from "../logger.js";

export type TaskStep =
  | { action: "navigate"; url: string }
  | { action: "click"; selector: string }
  | { action: "type"; selector: string; text: string }
  | { action: "snapshot" }
  | { action: "extract"; selector: string };

export interface TaskRecord {
  id: string;
  status: "running" | "completed" | "failed";
  startedAt: string;
  finishedAt?: string;
  steps: Array<{ index: number; action: string; status: "completed" | "failed"; output?: unknown; error?: string }>;
}

const MAX_TASK_HISTORY = 100;
const MAX_EXTRACT_ITEMS = 100;
const MAX_EXTRACT_ITEM_LENGTH = 2_000;

export class TaskRunner {
  private readonly tasks = new Map<string, TaskRecord>();
  private readonly activePages = new Set<string>();

  constructor(private readonly browser: BrowserRuntime) {}

  async run(steps: TaskStep[], pageId = "default"): Promise<TaskRecord> {
    if (steps.length < 1 || steps.length > 30) throw new Error("A task must contain between 1 and 30 steps");
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(pageId)) throw new Error("pageId must be 1-64 letters, numbers, underscores, or hyphens");
    if (this.activePages.has(pageId)) throw new Error("A task is already running on this page. Use a different pageId or wait for it to finish.");

    while (this.tasks.size >= MAX_TASK_HISTORY) {
      const oldestFinished = [...this.tasks.entries()].find(([, value]) => value.status !== "running");
      if (!oldestFinished) throw new Error("Maximum concurrent task capacity reached");
      this.tasks.delete(oldestFinished[0]);
    }

    this.activePages.add(pageId);
    const task: TaskRecord = { id: randomUUID(), status: "running", startedAt: new Date().toISOString(), steps: [] };
    this.tasks.set(task.id, task);
    log("info", "Task started", { taskId: task.id, pageId, stepCount: steps.length });

    try {
      for (const [index, step] of steps.entries()) {
        try {
          const page = await this.browser.page(pageId);
          let output: unknown;
          switch (step.action) {
            case "navigate": {
              const url = this.browser.assertAllowedUrl(step.url);
              await page.goto(url.toString(), { waitUntil: "domcontentloaded" });
              output = { url: page.url(), title: await page.title() };
              break;
            }
            case "click":
              await page.locator(step.selector).first().click();
              break;
            case "type":
              await page.locator(step.selector).first().fill(step.text);
              break;
            case "snapshot":
              output = (await page.locator("body").innerText()).slice(0, 20_000);
              break;
            case "extract": {
              const values = await page.locator(step.selector).allInnerTexts();
              output = values.slice(0, MAX_EXTRACT_ITEMS).map((value) => value.slice(0, MAX_EXTRACT_ITEM_LENGTH));
              break;
            }
          }
          task.steps.push({ index, action: step.action, status: "completed", ...(output === undefined ? {} : { output }) });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          task.steps.push({ index, action: step.action, status: "failed", error: message });
          throw error;
        }
      }
      task.status = "completed";
    } catch (error) {
      task.status = "failed";
      log("error", "Task failed", { taskId: task.id, error: error instanceof Error ? error.message : String(error) });
    } finally {
      task.finishedAt = new Date().toISOString();
      this.activePages.delete(pageId);
    }
    return task;
  }

  get(id: string): TaskRecord | undefined { return this.tasks.get(id); }
  recent(): TaskRecord[] { return [...this.tasks.values()].slice(-50).reverse(); }
}
