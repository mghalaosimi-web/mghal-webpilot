import { spawn } from "node:child_process";
import { once } from "node:events";

const port = 43000 + (process.pid % 1000);
const token = "webpilot-http-smoke-token-0123456789abcdef";
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["dist/http.js"], {
  env: {
    ...process.env,
    NODE_ENV: "test",
    MCP_HOST: "127.0.0.1",
    MCP_PORT: String(port),
    MCP_AUTH_TOKEN: token,
    MCP_ALLOWED_HOSTS: "127.0.0.1,localhost",
    BROWSER_HEADLESS: "true",
    BROWSER_ALLOWED_HOSTS: ""
  },
  stdio: ["ignore", "pipe", "pipe"]
});
let output = "";
child.stdout.on("data", (chunk) => { output += chunk.toString(); });
child.stderr.on("data", (chunk) => { output += chunk.toString(); });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitForHealth() {
  for (let i = 0; i < 60; i += 1) {
    if (child.exitCode !== null) throw new Error(`HTTP MCP exited early:\n${output}`);
    try {
      const response = await fetch(`${base}/healthz`);
      if (response.ok) return;
    } catch { /* server is still starting */ }
    await sleep(250);
  }
  throw new Error(`HTTP MCP did not become healthy:\n${output}`);
}

try {
  await waitForHealth();

  const unauthorized = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "webpilot-http-smoke", version: "1.0.0" } } })
  });
  if (unauthorized.status !== 401) throw new Error(`Expected unauthenticated request to return 401, got ${unauthorized.status}`);

  const initialize = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "webpilot-http-smoke", version: "1.0.0" } } })
  });
  if (!initialize.ok) throw new Error(`MCP initialize failed: ${initialize.status} ${await initialize.text()}`);
  const sessionId = initialize.headers.get("mcp-session-id");
  if (!sessionId) throw new Error("MCP initialize did not return a session ID");
  const initializedBody = await initialize.json();
  if (initializedBody.error || !initializedBody.result?.serverInfo) throw new Error(`Invalid initialize result: ${JSON.stringify(initializedBody)}`);

  const commonHeaders = {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "mcp-session-id": sessionId,
    "mcp-protocol-version": "2025-06-18"
  };
  await fetch(`${base}/mcp`, {
    method: "POST",
    headers: commonHeaders,
    body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })
  });

  const tools = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: commonHeaders,
    body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })
  });
  if (!tools.ok) throw new Error(`tools/list failed: ${tools.status} ${await tools.text()}`);
  const toolsBody = await tools.json();
  const names = (toolsBody.result?.tools ?? []).map((tool) => tool.name);
  for (const required of ["browser_navigate", "browser_snapshot", "browser_screenshot", "browser_run_task"]) {
    if (!names.includes(required)) throw new Error(`Missing MCP tool ${required}; received: ${names.join(", ")}`);
  }

  await fetch(`${base}/mcp`, { method: "DELETE", headers: commonHeaders });
  console.log(`Remote MCP smoke test passed: bearer auth, initialize, session continuity, tools/list (${names.length} tools).`);
} finally {
  child.kill("SIGTERM");
  await Promise.race([once(child, "exit"), sleep(5_000)]);
  if (child.exitCode === null) child.kill("SIGKILL");
}
