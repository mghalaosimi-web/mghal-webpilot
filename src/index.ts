import "dotenv/config";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { BrowserRuntime } from "./browser/runtime.js";
import { createMcpServer } from "./mcp/server.js";
import { TaskRunner } from "./tasks/runner.js";
import { StagehandAdapter } from "./browser/stagehand.js";
import { log } from "./logger.js";

const browser = new BrowserRuntime();
const tasks = new TaskRunner(browser);
const stagehand = new StagehandAdapter();

log("info", "Starting M.GH.AL WebPilot MCP server");
serveStdio(() => createMcpServer(browser, tasks, stagehand));
