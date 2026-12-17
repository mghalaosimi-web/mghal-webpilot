import { spawnSync } from "node:child_process";

const isWindows = process.platform === "win32";
const npm = isWindows ? "npm.cmd" : "npm";
const npx = isWindows ? "npx.cmd" : "npx";

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", shell: isWindows });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(npx, ["playwright", "install", "chromium"]);
run(npx, ["agent-browser", "install"]);
run(npm, ["run", "typecheck"]);
run(npm, ["test"]);
run(npm, ["run", "build"]);
run(npm, ["run", "test:mcp"]);
console.log("\nM.GH.AL WebPilot setup completed. Open this folder in VS Code and start the mghal-webpilot MCP server.");
