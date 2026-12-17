# M.GH.AL WebPilot

**Your Browser. Your Intelligence. Your Automation.**

M.GH.AL WebPilot is an independent browser-automation and MCP platform in the M.GH.AL Technology Ecosystem. It combines deterministic browser control with optional AI-assisted page understanding.

## Architecture

- **Playwright** — deterministic Chromium automation and browser lifecycle.
- **Stagehand** — optional AI-assisted browser understanding and extraction.
- **MCP** — exposes browser capabilities to compatible AI hosts over stdio.
- **Task runner** — executes ordered steps and records task outcomes.
- **Logging** — structured operational logs with secret redaction.

Playwright is the deterministic browser runtime. Stagehand v4 is exposed through an isolated AI-action adapter with its own managed browser lifecycle; it is not silently attached to the Playwright page. Enable it explicitly with `STAGEHAND_ENABLED=true` and configure `STAGEHAND_MODEL` and `STAGEHAND_MODEL_API_KEY` for the chosen provider.

## Requirements

- Node.js 22+
- npm 10+
- Chromium installed by Playwright (`npx playwright install chromium`)
- An AI provider key and model identifier only when enabling Stagehand features.

## Quick start

```bash
npm install
npx playwright install chromium
cp .env.example .env
npm run build
npm start
```

The default MCP transport is stdio. Configure the server in an MCP-compatible host using the command `node` and the absolute path to `dist/index.js`. Do not expose a browser-control server to an untrusted network.

## MCP tools

- `browser_navigate`
- `browser_click`
- `browser_type`
- `browser_snapshot`
- `browser_screenshot`
- `browser_extract`
- `browser_ai_act` (optional Stagehand session; enabled explicitly)\n- `browser_run_task`
- `browser_task_status`
- `browser_task_logs`
- `browser_close`

## Configuration

See [.env.example](.env.example). Browser sessions are local and in-memory in this initial release. Persistent authenticated profiles, remote browser hosting, and multi-tenant session isolation are intentionally not enabled by default.

## Security model

- Only navigate to destinations you trust.
- Do not use this server with untrusted MCP clients.
- Browser actions can submit forms or change remote state. Review workflows before running them.
- Secrets are read from environment variables and must never be committed.
- The server does not bypass CAPTCHAs, authentication, paywalls, or site access controls.

## Development

```bash
npm run dev
npm run typecheck
npm test
```

## Project status

Initial engineering foundation. Core Playwright tools and MCP stdio transport are implemented in this repository; Stagehand integration remains an optional adapter and requires provider configuration before AI operations can run.

## Identity

Part of the **M.GH.AL Technology Ecosystem**.

Developed and maintained by Mohammed Ghaleb Alaosimi.
