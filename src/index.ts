import "dotenv/config";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { BrowserRuntime } from "./browser/runtime.js";
import { createMcpServer } from "./mcp/server.js";
import { TaskRunner } from "./tasks/runner.js";
import { StagehandAdapter } from "./browser/stagehand.js";
import { log } from "./logger.js";

const browser = new BrowserRuntime();
const tasks = new TaskRunner(browser);
const stagehand = new StagehandAdapter();
const server = createMcpServer(browser, tasks, stagehand);
const transport = new StdioServerTransport();

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  log("info", "Shutting down WebPilot", { signal });

  const cleanup: Array<[string, () => Promise<void>]> = [
    ["Stagehand", () => stagehand.close()],
    ["Chromium", () => browser.close()],
    ["MCP transport", () => transport.close()]
  ];
  let failed = false;

  for (const [name, close] of cleanup) {
    try {
      await close();
      log("info", `${name} closed`);
    } catch (error) {
      failed = true;
      log("error", `${name} shutdown failed`, { error: error instanceof Error ? error.message : String(error) });
    }
  }

  if (failed) process.exitCode = 1;
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

log("info", "Starting M.GH.AL WebPilot MCP server");
await server.connect(transport);
