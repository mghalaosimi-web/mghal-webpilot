import "dotenv/config";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { BrowserRuntime } from "./browser/runtime.js";
import { createMcpServer } from "./mcp/server.js";
import { TaskRunner } from "./tasks/runner.js";
import { log } from "./logger.js";

const browser = new BrowserRuntime();
const tasks = new TaskRunner(browser);

log("info", "Starting M.GH.AL WebPilot MCP server");
serveStdio(() => createMcpServer(browser, tasks));
