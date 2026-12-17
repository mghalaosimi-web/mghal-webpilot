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
- Chromium installed by Playwright: `npx playwright install chromium`
- A model provider API key only when enabling Stagehand.

## Quick start

```bash
npm install
npx playwright install chromium
cp .env.example .env
npm run typecheck
npm test
npm run build
npm start
```

The server uses MCP stdio transport. Configure an MCP-compatible host with command `node` and the absolute path to `dist/index.js`.

## MCP tools

- `browser_navigate`, `browser_click`, `browser_type`
- `browser_snapshot`, `browser_screenshot`, `browser_extract`
- `browser_ai_act` (optional Stagehand session)
- `browser_run_task`, `browser_task_status`, `browser_task_logs`
- `browser_close`

## Configuration

Copy `.env.example` to `.env`.

- `BROWSER_ALLOWED_HOSTS`: comma-separated host allowlist. Strongly recommended for production.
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

Initial engineering foundation. Playwright MCP tools, task execution, URL policy, and optional Stagehand adapter are implemented. Run CI and integration tests before production deployment.

## Identity

Part of the **M.GH.AL Technology Ecosystem**.

Developed and maintained by Mohammed Ghaleb Alaosimi.
