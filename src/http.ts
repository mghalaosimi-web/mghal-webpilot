import "dotenv/config";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import type { McpServer } from "@modelcontextprotocol/server";
import { BrowserRuntime } from "./browser/runtime.js";
import { createMcpServer } from "./mcp/server.js";
import { TaskRunner } from "./tasks/runner.js";
import { StagehandAdapter } from "./browser/stagehand.js";
import { config } from "./config.js";
import { log } from "./logger.js";

const browser = new BrowserRuntime();
const tasks = new TaskRunner(browser);
const stagehand = new StagehandAdapter();

type McpSession = {
  server: McpServer;
  transport: NodeStreamableHTTPServerTransport;
  lastSeenAt: number;
};
const sessions = new Map<string, McpSession>();

function secureTokenEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function isLoopback(address = ""): boolean {
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function isAuthorized(req: IncomingMessage): boolean {
  const authorization = req.headers.authorization ?? "";
  const match = /^Bearer (.+)$/i.exec(authorization);
  if (config.MCP_AUTH_TOKEN) return Boolean(match && secureTokenEqual(match[1] ?? "", config.MCP_AUTH_TOKEN));
  return config.NODE_ENV !== "production" && isLoopback(req.socket.remoteAddress);
}

function isAllowedHost(req: IncomingMessage): boolean {
  const rawHost = req.headers.host?.toLowerCase();
  if (!rawHost) return false;
  const hostname = rawHost.startsWith("[") ? rawHost.slice(1, rawHost.indexOf("]")) : (rawHost.split(":")[0] ?? "");
  return config.mcpAllowedHosts.length === 0 || config.mcpAllowedHosts.includes(hostname);
}

async function handleMcpRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!isAllowedHost(req)) {
    sendJson(res, 421, { error: "Misdirected Request", message: "Host is not allowed." });
    return;
  }
  if (!isAuthorized(req)) {
    res.writeHead(401, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "www-authenticate": "Bearer" });
    res.end(JSON.stringify({ error: "Unauthorized" }));
    return;
  }

  const requestedSessionId = req.headers["mcp-session-id"];
  if (Array.isArray(requestedSessionId)) {
    sendJson(res, 400, { error: "Invalid MCP session header." });
    return;
  }

  let session = requestedSessionId ? sessions.get(requestedSessionId) : undefined;
  if (requestedSessionId && !session) {
    sendJson(res, 404, { error: "MCP session not found or expired." });
    return;
  }

  let isNewSession = false;
  if (!session) {
    const mcp = createMcpServer(browser, tasks, stagehand);
    const transport = new NodeStreamableHTTPServerTransport({ sessionIdGenerator: () => randomUUID(), enableJsonResponse: true });
    session = { server: mcp, transport, lastSeenAt: Date.now() };
    transport.onclose = () => {
      const id = transport.sessionId;
      if (id) sessions.delete(id);
      void mcp.close().catch((error) => log("warn", "MCP session cleanup failed", { error: String(error) }));
    };
    try {
      await mcp.connect(transport);
      isNewSession = true;
    } catch (error) {
      log("error", "Unable to initialize remote MCP session", { error: String(error) });
      sendJson(res, 500, { error: "Unable to initialize MCP session." });
      return;
    }
  }

  session.lastSeenAt = Date.now();
  try {
    await session.transport.handleRequest(req, res);
    if (isNewSession && session.transport.sessionId) {
      sessions.set(session.transport.sessionId, session);
    }
  } catch (error) {
    log("error", "Remote MCP request failed", { error: error instanceof Error ? error.message : String(error) });
    if (!res.headersSent) sendJson(res, 500, { error: "MCP request failed" });
    else if (!res.writableEnded) res.end();
    if (isNewSession) {
      try { await session.transport.close(); } catch { /* preserve the original request error */ }
    }
  }
}

const httpServer = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/healthz" && req.method === "GET") {
    sendJson(res, 200, { status: "ok", service: "mghal-webpilot", transport: "streamable-http" });
    return;
  }
  if (url.pathname !== "/mcp") {
    sendJson(res, 404, { error: "Not Found" });
    return;
  }
  if (!["GET", "POST", "DELETE"].includes(req.method ?? "")) {
    res.writeHead(405, { allow: "GET, POST, DELETE" });
    res.end();
    return;
  }
  void handleMcpRequest(req, res);
});

const sessionReaper = setInterval(() => {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [id, session] of sessions) {
    if (session.lastSeenAt < cutoff) {
      sessions.delete(id);
      void session.transport.close().catch((error) => log("warn", "Expired MCP session cleanup failed", { sessionId: id, error: String(error) }));
    }
  }
}, 60_000);
sessionReaper.unref();

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  clearInterval(sessionReaper);
  log("info", "Shutting down remote WebPilot", { signal });
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  for (const [id, session] of sessions) {
    try { await session.transport.close(); } catch (error) { log("warn", "MCP session shutdown failed", { sessionId: id, error: String(error) }); }
  }
  sessions.clear();
  for (const [name, close] of [
    ["Stagehand", () => stagehand.close()],
    ["Chromium", () => browser.close()]
  ] as const) {
    try { await close(); log("info", `${name} closed`); }
    catch (error) { log("error", `${name} shutdown failed`, { error: String(error) }); process.exitCode = 1; }
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

if (config.NODE_ENV === "production" && !config.MCP_AUTH_TOKEN) {
  throw new Error("MCP_AUTH_TOKEN is required in production. Refusing to expose browser tools without authentication.");
}
if (config.MCP_HOST !== "127.0.0.1" && config.MCP_HOST !== "localhost" && !config.MCP_AUTH_TOKEN) {
  throw new Error("MCP_AUTH_TOKEN is required when binding the remote MCP server beyond loopback.");
}

httpServer.listen(config.MCP_PORT, config.MCP_HOST, () => {
  log("info", "M.GH.AL WebPilot Streamable HTTP MCP server listening", {
    host: config.MCP_HOST,
    port: config.MCP_PORT,
    endpoint: "/mcp",
    authenticated: Boolean(config.MCP_AUTH_TOKEN)
  });
});
