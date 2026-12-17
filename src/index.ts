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
  try {
    await stagehand.close();
    await browser.close();
    await transport.close();
  } catch (error) {
    log("error", "Shutdown encountered an error", { error: error instanceof Error ? error.message : String(error) });
    process.exitCode = 1;
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

log("info", "Starting M.GH.AL WebPilot MCP server");
await server.connect(transport);
