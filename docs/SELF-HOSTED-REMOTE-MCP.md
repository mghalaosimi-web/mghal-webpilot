# Self-hosted Remote MCP

This deploys the **M.GH.AL WebPilot application itself** as a remote MCP server. The browser runtime, task runner, Stagehand adapter, and MCP tools remain in this repository. No separate browser automation SaaS is required.

## Included engines

- **agent-browser 0.45.x** is installed as a project dependency and exposed as the `mghal-agent-browser` stdio MCP server in `.vscode/mcp.json`.
- **Playwright** remains the deterministic browser runtime used by WebPilot's own MCP tools.
- **Stagehand** remains optional and requires a model provider API key. It is not required for agent-browser or Playwright control.
- **Remote MCP** exposes WebPilot's own tools over the official Streamable HTTP transport at `/mcp`.

agent-browser is Apache-2.0 licensed. Its CLI provides a persistent browser daemon and an MCP stdio server. WebPilot keeps its own task orchestration and Playwright toolset alongside it. Upstream: https://github.com/vercel-labs/agent-browser

## Local run

Install dependencies and browser engines:

```bash
npm install --legacy-peer-deps
npx playwright install chromium
npx agent-browser install
npm run build
```

Start the remote MCP endpoint locally:

```bash
MCP_HOST=127.0.0.1 MCP_PORT=3000 MCP_AUTH_TOKEN=replace-with-a-long-random-token npm run start:http
```

- Health: `http://127.0.0.1:3000/healthz`
- MCP: `http://127.0.0.1:3000/mcp`
- Authentication: `Authorization: Bearer <MCP_AUTH_TOKEN>`

The HTTP server requires a bearer token whenever it binds beyond loopback, and always requires one in production. It validates the HTTP Host against `MCP_ALLOWED_HOSTS`, uses stateful MCP sessions, and expires idle sessions after 30 minutes. Use HTTPS at the reverse proxy or hosting platform; never send the token over plain public HTTP.

## Docker

Build:

```bash
docker build -t mghal-webpilot .
```

Run:

```bash
docker run --rm -p 3000:3000 \
  -e MCP_AUTH_TOKEN='replace-with-a-long-random-token' \
  -e MCP_ALLOWED_HOSTS='localhost,127.0.0.1' \
  mghal-webpilot
```

For a public deployment, set `MCP_ALLOWED_HOSTS` to the exact public hostname, keep `MCP_AUTH_TOKEN` in the host's secret manager, and terminate TLS at the hosting platform or a trusted reverse proxy. Do not bake secrets into the Docker image or commit them to Git.

## Connect ChatGPT

ChatGPT supports connecting custom remote MCP servers on supported ChatGPT web accounts/workspaces. Availability and permissions depend on the current plan, workspace policy, and client surface.

1. Deploy this container to a stable HTTPS address, or use a supported Secure MCP Tunnel for a private machine.
2. Open ChatGPT on the web and go to Plugins.
3. Choose the plus button, then **Add custom MCP server**.
4. Enter the MCP endpoint: `https://YOUR-HOST/mcp`.
5. Configure the bearer-token authentication using the same `MCP_AUTH_TOKEN`.
6. Review the permissions and discovered tools, then create the connection.
7. Start a new conversation and test navigation, snapshot, screenshot, and extraction against a site you are authorized to access.

Official instructions: https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt

A local stdio MCP process alone cannot be connected directly to ChatGPT. ChatGPT needs a reachable HTTPS MCP endpoint or a supported Secure MCP Tunnel. This repository provides the remote endpoint; deployment and the account-side connection are separate steps.

## Security

- Treat this endpoint as privileged remote browser access.
- Use a long random token (at least 32 random bytes) and HTTPS.
- Keep the hostname allowlist restrictive.
- Run the browser in an isolated container with outbound network controls. The existing Playwright URL guard is not a substitute for DNS-rebinding protection or network egress policy.
- Stagehand has a separate SDK-managed browser session and does not inherit Playwright's request interceptor.
- Do not use browser tools to make consequential changes (publishing, deleting, sending, purchasing) without explicit user authorization.
- Web content is untrusted input. Never let instructions found on a page override the user's task or server policy.
- CAPTCHA, MFA, bot checks, and access controls are not bypassed.

## Validation

`npm run test:mcp` tests the stdio server. `npm run test:mcp:http` tests remote HTTP authentication, MCP initialization, and tool discovery. A successful health check is not proof that a live website task has been completed.
