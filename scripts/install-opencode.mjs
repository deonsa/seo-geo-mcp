import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, "..");
const SKILL_SOURCE = resolve(REPO_ROOT, "skills/seo-geo-mcp");
const SKILL_TARGET = resolve(process.env.HOME ?? "", ".agents/skills/seo-geo-mcp");
const OPENCODE_CONFIG = resolve(process.env.HOME ?? "", ".config/opencode/opencode.json");
const MCP_ENTRYPOINT = resolve(REPO_ROOT, "apps/mcp-server/dist/index.js");

if (!existsSync(MCP_ENTRYPOINT)) {
  throw new Error(`Build the MCP server first: missing ${MCP_ENTRYPOINT}`);
}

mkdirSync(dirname(SKILL_TARGET), { recursive: true });
cpSync(SKILL_SOURCE, SKILL_TARGET, { recursive: true, force: true });

mkdirSync(dirname(OPENCODE_CONFIG), { recursive: true });
const currentConfig = existsSync(OPENCODE_CONFIG)
  ? JSON.parse(readFileSync(OPENCODE_CONFIG, "utf8"))
  : { $schema: "https://opencode.ai/config.json" };

currentConfig.mcp = currentConfig.mcp ?? {};
currentConfig.mcp["seo-geo-mcp"] = {
  command: ["node", MCP_ENTRYPOINT],
  enabled: true,
  type: "local",
};

writeFileSync(OPENCODE_CONFIG, `${JSON.stringify(currentConfig, null, 2)}\n`, "utf8");

console.log(`Installed skill to ${SKILL_TARGET}`);
console.log(`Registered MCP in ${OPENCODE_CONFIG}`);
