import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  BROWSER_HEADLESS: z.string().default("true").transform((v) => v !== "false"),
  BROWSER_NAVIGATION_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
  BROWSER_ACTION_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  BROWSER_MAX_PAGES: z.coerce.number().int().min(1).max(20).default(5),
  BROWSER_ALLOWED_HOSTS: z.string().default(""),
  STAGEHAND_ENABLED: z.string().default("false").transform((v) => v === "true"),
  STAGEHAND_MODEL_API_KEY: z.string().optional(),
  STAGEHAND_MODEL: z.string().default("openai/gpt-4.1"),
  MCP_HOST: z.string().default(process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1"),
  MCP_PORT: z.coerce.number().int().min(1).max(65535).default(Number(process.env.PORT ?? 3000)),
  MCP_AUTH_TOKEN: z.string().default(""),
  MCP_ALLOWED_HOSTS: z.string().default("localhost,127.0.0.1")
});

const parsed = schema.parse(process.env);

export const config = {
  ...parsed,
  allowedHosts: parsed.BROWSER_ALLOWED_HOSTS.split(",").map((host) => host.trim().toLowerCase()).filter(Boolean),
  mcpAllowedHosts: parsed.MCP_ALLOWED_HOSTS.split(",").map((host) => host.trim().toLowerCase()).filter(Boolean)
};

if (config.STAGEHAND_ENABLED && !config.STAGEHAND_MODEL_API_KEY) {
  throw new Error("STAGEHAND_MODEL_API_KEY is required when STAGEHAND_ENABLED=true");
}
