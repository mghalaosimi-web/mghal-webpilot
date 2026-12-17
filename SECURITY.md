# Security Policy

## Supported versions

Security fixes are applied to the latest development line.

## Reporting a vulnerability

Do not disclose browser-control vulnerabilities in public issues. Contact the repository maintainer privately through the GitHub organization profile and include reproduction steps, impact, and affected versions.

## Operational guidance

- Keep the MCP stdio process under the control of a trusted MCP host.
- Do not expose the process or browser debugging interfaces to public networks.
- Set BROWSER_ALLOWED_HOSTS for constrained deployments.
- Treat browser sessions and page contents as sensitive.
- Never commit API keys, cookies, browser profiles, or authentication state.
- Browser actions may have side effects. Require human review for payments, account changes, submissions, and destructive actions.
