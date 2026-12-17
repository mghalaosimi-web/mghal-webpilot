# M.GH.AL WebPilot — Local Setup

This guide configures WebPilot as a local MCP server for VS Code.

## Requirements

- Node.js 22 or newer
- npm 10 or newer
- VS Code with MCP server support enabled

## Install

From the repository root:

```bash
npm install --legacy-peer-deps
npx playwright install chromium
npm run typecheck
npm test
npm run build
```

## Connect in VS Code

The repository includes `.vscode/mcp.json`. Open the repository folder in VS Code. Start `mghal-webpilot` for the custom Playwright tools and `mghal-agent-browser` for the bundled agent-browser tool catalog. Both binaries are installed from this repository's dependencies; no global agent-browser install is required.

The config starts Chromium in visible mode and initially allows only:

- `mghalaosimi-web.vercel.app`

To test another website, change `BROWSER_ALLOWED_HOSTS` in `.vscode/mcp.json` to the exact host, without a scheme or path. For multiple hosts, separate them with commas.

## First test

After the server starts, use the MCP client to call:

1. `browser_navigate` with `https://mghalaosimi-web.vercel.app`
2. `browser_snapshot` to read the visible page text.
3. `browser_screenshot` to capture the page.
4. `browser_close` with `all: true` when finished.

For a selector-based interaction, use `browser_click` or `browser_type`. Use only pages and accounts you own or are authorized to test.

## Other MCP hosts

The server is a standard MCP stdio process. A compatible host can launch it with:

- Command: `node`
- Argument: absolute path to this repository's `dist/index.js`
- Working directory: repository root (recommended)

Build first with `npm run build`. Do not expose the stdio process over a public network.

## Remote MCP endpoint\n\nTo expose this project over authenticated Streamable HTTP, copy `.env.example` to `.env`, set a long random `MCP_AUTH_TOKEN`, then run `npm run build` and `npm run start:http`. The endpoint is `http://127.0.0.1:3000/mcp` for local testing. For ChatGPT, deploy with HTTPS and follow [Self-hosted Remote MCP](SELF-HOSTED-REMOTE-MCP.md).\n\n## Optional Stagehand

Stagehand is disabled by default. To enable AI-assisted actions, set:

```env
STAGEHAND_ENABLED=true
STAGEHAND_MODEL=openai/gpt-4.1
STAGEHAND_MODEL_API_KEY=your_api_key
```

Stagehand uses a separate browser session and does not currently share Playwright's request interceptor. Use it only with trusted instructions and an isolated network environment.

## Troubleshooting

- If VS Code does not list the server, ensure MCP support is enabled and reload the workspace.
- If Chromium is missing, run `npx playwright install chromium`.
- If navigation is blocked, verify the exact hostname is included in `BROWSER_ALLOWED_HOSTS`.
- If the MCP server fails to start, run `npm run build` and inspect the VS Code MCP server output.
