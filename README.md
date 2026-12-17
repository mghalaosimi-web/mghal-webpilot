# M.GH.AL WebPilot

**Your Browser. Your Intelligence. Your Automation.**

M.GH.AL WebPilot is an independent browser automation and MCP platform in the M.GH.AL Technology Ecosystem.

## Architecture

- **Playwright** provides deterministic Chromium automation.
- **Stagehand v4** provides optional AI-assisted browser actions and extraction in its own managed local browser session.
- **MCP** exposes tools to compatible AI hosts over stdio.
- **Task Runner** executes ordered browser steps and records outcomes.
- **Security layer** validates browser destinations, applies request-level URL checks, and supports an explicit host allowlist.

## Requirements

- Node.js 22+
- npm 10+
- Chromium installed by Playwright
- A model provider API key only when enabling Stagehand

## Quick start

Clone the repository, then run:

```bash
npm install --legacy-peer-deps
npm run setup
```

The setup command installs Playwright Chromium, runs typecheck and tests, and builds the server.

## Connect to VS Code

The repository includes `.vscode/mcp.json`. Open the repository folder in VS Code with MCP support enabled, then start the `mghal-webpilot` server from the MCP controls.

The default local configuration opens visible Chromium and allows the official portfolio host `mghalaosimi-web.vercel.app`. Edit `BROWSER_ALLOWED_HOSTS` in `.vscode/mcp.json` to authorize other sites you own or are permitted to test.

See [Local Setup](docs/LOCAL-SETUP.md) for first-use calls and configuration details.

## AI-driven browser engine

The project also exposes [Vercel Labs agent-browser](https://github.com/vercel-labs/agent-browser) as an optional upstream MCP server. It is Apache-2.0 licensed and provides a persistent Chromium session, accessibility snapshots, semantic actions, screenshots, recordings, and other browser tools. The connected AI host supplies the reasoning; no second paid hosted agent is needed.

See [Agent Browser MCP Engine](docs/AGENT-BROWSER-MCP.md) for installation, allowlist configuration, and the important distinction between a local MCP host and a direct ChatGPT connection.

## MCP tools

- `browser_navigate`, `browser_click`, `browser_type`
- `browser_snapshot`, `browser_screenshot`, `browser_extract`
- `browser_ai_act` (optional Stagehand session)
- `browser_run_task`, `browser_task_status`, `browser_task_logs`
- `browser_close`

## Configuration

Copy `.env.example` to `.env` when running outside a host-managed MCP configuration.

- `BROWSER_ALLOWED_HOSTS`: comma-separated host allowlist.
- `BROWSER_HEADLESS`: run Chromium without a visible window.
- `STAGEHAND_ENABLED`: opt in to Stagehand.
- `STAGEHAND_MODEL` and `STAGEHAND_MODEL_API_KEY`: Stagehand model configuration.

## Security

- Browser-control tools can interact with real accounts and submit forms. Use only with trusted MCP clients.
- The Playwright runtime blocks requests to localhost, private/link-local IP literals, and cloud metadata hostnames. Stagehand currently uses its own SDK-managed browser context and does not yet share this request interceptor; only enable `browser_ai_act` with trusted instructions and an isolated network environment.
- Configure `BROWSER_ALLOWED_HOSTS` to constrain destinations further.
- The URL guard does not replace network-level egress controls or DNS-resolution protections. For production, run the browser in an isolated container/network with outbound firewall rules.
- Do not expose the MCP process or browser debugging endpoints to an untrusted network.
- Never commit API keys, cookies, or authenticated browser profiles.
- WebPilot does not bypass CAPTCHAs, authentication, paywalls, or access controls.

## Development

```bash
npm run dev
npm run typecheck
npm test
npm run build
```

## Project status

Playwright MCP tools, ordered task execution, URL policy, optional Stagehand adapter, and Chromium interaction integration tests are implemented. CI verifies typecheck, tests, Chromium installation, and build. Local MCP-host connection and testing against a user's live website must be performed from the user's development environment.

## Identity

Part of the **M.GH.AL Technology Ecosystem**.

Developed and maintained by Mohammed Ghaleb Alaosimi.
