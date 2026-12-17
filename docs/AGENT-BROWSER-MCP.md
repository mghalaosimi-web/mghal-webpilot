# Agent Browser MCP Engine

M.GH.AL WebPilot now includes an optional second browser engine: **Vercel Labs agent-browser**.

- Upstream: https://github.com/vercel-labs/agent-browser
- License: Apache-2.0
- Role: real Chromium browser control exposed directly as MCP tools over stdio.
- This is a browser-control engine, not an LLM. The connected AI host supplies the reasoning, plans steps, inspects snapshots, and decides the next action. This avoids paying for a second hosted AI agent merely to operate the browser.

## Why this engine

agent-browser provides a persistent browser daemon and a broad MCP surface for navigation, accessibility snapshots, semantic interactions, tabs, frames, screenshots, recordings, downloads, network inspection, and session/auth management. It is a better fit for host-driven browser use than duplicating every low-level browser command in WebPilot.

The existing custom WebPilot MCP server remains available for deterministic Playwright tasks, its task runner, and the existing URL policy. Stagehand remains an optional AI-assisted adapter; it is not required when the MCP host itself is the reasoning model.

## Run it

The repository's `.vscode/mcp.json` defines two MCP servers:

1. `mghal-webpilot` — existing TypeScript/Playwright task tools.
2. `mghal-agent-browser` — upstream agent-browser MCP server, launched through `npx`.

The first MCP launch downloads the npm package if needed. Install its browser once:

```bash
npx -y agent-browser@latest install
```

Then restart the MCP servers in the compatible MCP host.

## Allowing real websites

The checked-in VS Code configuration starts with the portfolio host in `AGENT_BROWSER_ALLOWED_DOMAINS`:

```text
mghalaosimi-web.vercel.app
```

Before testing another website you own or are authorized to assess, add its hostname to that comma-separated allowlist in `.vscode/mcp.json`, then restart the MCP server. Do not remove the allowlist casually: the browser can interact with authenticated accounts and submit forms.

## Important integration boundary

A local stdio MCP server is available to MCP-capable desktop hosts that can launch local processes. It does **not** automatically become a tool inside the ChatGPT Android app or this conversation. For ChatGPT to call it directly, a supported remote MCP connection is required, and the account/client must support connecting to that server. This repository change does not claim that remote connection has been deployed or that ChatGPT has been connected.

## Evidence and limitations

- agent-browser is open source under Apache-2.0.
- Browser execution is local; browsing public websites still requires an internet connection.
- No Browserbase subscription or hosted browser is required for local Chrome execution.
- Website logins, CAPTCHA, MFA, bot checks, and access controls are not bypassed.
- Do not use it to submit purchases, send messages, publish content, delete data, or make other consequential changes without explicit user authorization.
- MCP tool availability is not proof of a successful live-site task. Verify each task from its returned browser state, screenshots, and logs.
