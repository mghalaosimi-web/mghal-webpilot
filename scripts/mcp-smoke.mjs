import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const child = spawn(process.execPath, ["dist/index.js"], {
  stdio: ["pipe", "pipe", "pipe"],
  env: { ...process.env, BROWSER_HEADLESS: "true", STAGEHAND_ENABLED: "false" }
});

let stdoutBuffer = "";
let stderrBuffer = "";
const pending = new Map();
let nextId = 1;

child.stdout.setEncoding("utf8");
child.stderr.setEncoding("utf8");
child.stdout.on("data", (chunk) => {
  stdoutBuffer += chunk;
  let newline;
  while ((newline = stdoutBuffer.indexOf("\n")) >= 0) {
    const line = stdoutBuffer.slice(0, newline).trim();
    stdoutBuffer = stdoutBuffer.slice(newline + 1);
    if (!line) continue;
    let message;
    try { message = JSON.parse(line); } catch { continue; }
    if (message.id !== undefined && pending.has(message.id)) {
      pending.get(message.id).resolve(message);
      pending.delete(message.id);
    }
  }
});
child.stderr.on("data", (chunk) => { stderrBuffer += chunk; });

function request(method, params = {}) {
  const id = nextId++;
  const promise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Timed out waiting for MCP response to ${method}. stderr: ${stderrBuffer.slice(-3000)}`));
    }, 15_000);
    pending.set(id, {
      resolve: (message) => { clearTimeout(timer); resolve(message); }
    });
  });
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  return promise;
}

function notify(method, params = {}) {
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n");
}

try {
  const initialized = await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "mghal-webpilot-smoke", version: "0.1.0" }
  });
  if (initialized.error) throw new Error(JSON.stringify(initialized.error));
  notify("notifications/initialized");

  const listed = await request("tools/list");
  if (listed.error) throw new Error(JSON.stringify(listed.error));
  const names = (listed.result?.tools ?? []).map((tool) => tool.name);
  for (const required of ["browser_navigate", "browser_snapshot", "browser_screenshot", "browser_run_task", "browser_close"]) {
    if (!names.includes(required)) throw new Error(`Missing MCP tool: ${required}`);
  }

  const logs = await request("tools/call", { name: "browser_task_logs", arguments: {} });
  if (logs.error || logs.result?.isError) throw new Error(`browser_task_logs failed: ${JSON.stringify(logs)}`);

  const closed = await request("tools/call", { name: "browser_close", arguments: { all: true } });
  if (closed.error || closed.result?.isError) throw new Error(`browser_close failed: ${JSON.stringify(closed)}`);

  console.log(`MCP stdio smoke test passed: initialized, discovered ${names.length} tools, called browser_task_logs and browser_close.`);
} catch (error) {
  console.error(error);
  console.error(stderrBuffer.slice(-3000));
  process.exitCode = 1;
} finally {
  child.stdin.end();
  if (child.exitCode === null) {
    child.kill("SIGTERM");
    await Promise.race([
      new Promise((resolve) => child.once("exit", resolve)),
      delay(3_000)
    ]);
  }
}
