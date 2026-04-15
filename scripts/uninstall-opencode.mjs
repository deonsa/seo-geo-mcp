import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const SKILL_TARGET = resolve(process.env.HOME ?? "", ".agents/skills/seo-geo-mcp");
const OPENCODE_CONFIG = resolve(process.env.HOME ?? "", ".config/opencode/opencode.json");

if (existsSync(SKILL_TARGET)) {
  rmSync(SKILL_TARGET, { recursive: true, force: true });
}

if (existsSync(OPENCODE_CONFIG)) {
  const currentConfig = JSON.parse(readFileSync(OPENCODE_CONFIG, "utf8"));
  if (currentConfig.mcp?.["seo-geo-mcp"]) {
    delete currentConfig.mcp["seo-geo-mcp"];
  }
  writeFileSync(OPENCODE_CONFIG, `${JSON.stringify(currentConfig, null, 2)}\n`, "utf8");
}

console.log("Removed seo-geo-mcp OpenCode install");
