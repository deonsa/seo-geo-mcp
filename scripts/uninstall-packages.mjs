import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { homedir } from "node:os";

const HOME_DIR = homedir();
const MODE = process.argv[2] ?? "all";

const TARGETS = {
  agents: resolve(HOME_DIR, ".agents/skills/seo-geo-mcp"),
  claude: resolve(HOME_DIR, ".claude/skills/seo-geo-mcp"),
  opencode: resolve(HOME_DIR, ".config/opencode/skills/seo-geo-mcp"),
};

const OPENCODE_CONFIG = resolve(HOME_DIR, ".config/opencode/opencode.json");

function uninstallSkill(targetPath) {
  if (existsSync(targetPath)) {
    rmSync(targetPath, { recursive: true, force: true });
  }
}

function unregisterOpenCodeConfig() {
  if (!existsSync(OPENCODE_CONFIG)) {
    return;
  }

  const currentConfig = JSON.parse(readFileSync(OPENCODE_CONFIG, "utf8"));
  if (currentConfig.mcp?.["seo-geo-mcp"]) {
    delete currentConfig.mcp["seo-geo-mcp"];
  }
  if (currentConfig.mcp && Object.keys(currentConfig.mcp).length === 0) {
    delete currentConfig.mcp;
  }
  writeFileSync(OPENCODE_CONFIG, `${JSON.stringify(currentConfig, null, 2)}\n`, "utf8");
}

function uninstallForMode(mode) {
  switch (mode) {
    case "agents":
      uninstallSkill(TARGETS.agents);
      return [TARGETS.agents];
    case "claude":
      uninstallSkill(TARGETS.claude);
      return [TARGETS.claude];
    case "opencode":
      uninstallSkill(TARGETS.opencode);
      uninstallSkill(TARGETS.agents);
      unregisterOpenCodeConfig();
      return [TARGETS.opencode, TARGETS.agents, OPENCODE_CONFIG];
    case "all":
      uninstallSkill(TARGETS.opencode);
      uninstallSkill(TARGETS.agents);
      uninstallSkill(TARGETS.claude);
      unregisterOpenCodeConfig();
      return [TARGETS.opencode, TARGETS.agents, TARGETS.claude, OPENCODE_CONFIG];
    default:
      throw new Error(
        `Unknown uninstall mode "${mode}". Use one of: agents, claude, opencode, all.`,
      );
  }
}

const removedTargets = uninstallForMode(MODE);

for (const target of removedTargets) {
  if (target === OPENCODE_CONFIG) {
    console.log(`Unregistered MCP from ${target}`);
  } else {
    console.log(`Removed skill from ${target}`);
  }
}
