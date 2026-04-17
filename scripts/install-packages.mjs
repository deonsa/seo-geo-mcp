import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, "..");
const SKILL_SOURCE = resolve(REPO_ROOT, "skills/seo-geo-mcp");
const MCP_ENTRYPOINT = resolve(REPO_ROOT, "apps/mcp-server/dist/index.js");
const HOME_DIR = homedir();
const MODE = process.argv[2] ?? "all";

const TARGETS = {
  agents: resolve(HOME_DIR, ".agents/skills/seo-geo-mcp"),
  claude: resolve(HOME_DIR, ".claude/skills/seo-geo-mcp"),
  opencode: resolve(HOME_DIR, ".config/opencode/skills/seo-geo-mcp"),
};

const OPENCODE_CONFIG = resolve(HOME_DIR, ".config/opencode/opencode.json");

function assertBuildReady() {
  if (!existsSync(MCP_ENTRYPOINT)) {
    throw new Error(`Build the MCP server first: missing ${MCP_ENTRYPOINT}`);
  }
}

function installSkill(targetPath) {
  mkdirSync(dirname(targetPath), { recursive: true });
  cpSync(SKILL_SOURCE, targetPath, { recursive: true, force: true });
}

function loadOpenCodeConfig() {
  return existsSync(OPENCODE_CONFIG)
    ? JSON.parse(readFileSync(OPENCODE_CONFIG, "utf8"))
    : { $schema: "https://opencode.ai/config.json" };
}

function registerOpenCodeConfig() {
  mkdirSync(dirname(OPENCODE_CONFIG), { recursive: true });
  const currentConfig = loadOpenCodeConfig();

  currentConfig.mcp = currentConfig.mcp ?? {};
  currentConfig.mcp["seo-geo-mcp"] = {
    command: ["node", MCP_ENTRYPOINT],
    enabled: true,
    type: "local",
  };

  writeFileSync(OPENCODE_CONFIG, `${JSON.stringify(currentConfig, null, 2)}\n`, "utf8");
}

function installForMode(mode) {
  switch (mode) {
    case "agents":
      installSkill(TARGETS.agents);
      return [TARGETS.agents];
    case "claude":
      installSkill(TARGETS.claude);
      return [TARGETS.claude];
    case "opencode": {
      installSkill(TARGETS.opencode);
      installSkill(TARGETS.agents);
      registerOpenCodeConfig();
      return [TARGETS.opencode, TARGETS.agents, OPENCODE_CONFIG];
    }
    case "all":
      installSkill(TARGETS.opencode);
      installSkill(TARGETS.agents);
      installSkill(TARGETS.claude);
      registerOpenCodeConfig();
      return [TARGETS.opencode, TARGETS.agents, TARGETS.claude, OPENCODE_CONFIG];
    default:
      throw new Error(
        `Unknown install mode "${mode}". Use one of: agents, claude, opencode, all.`,
      );
  }
}

assertBuildReady();

const installedTargets = installForMode(MODE);

for (const target of installedTargets) {
  if (target === OPENCODE_CONFIG) {
    console.log(`Registered MCP in ${target}`);
  } else {
    console.log(`Installed skill to ${target}`);
  }
}
