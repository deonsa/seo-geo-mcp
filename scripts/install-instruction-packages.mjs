import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, "..");
const DIST_ROOT = resolve(REPO_ROOT, "dist/instructions");
const MODE = process.argv[2] ?? "all";

const PACKAGES = {
  cursor: {
    source: resolve(REPO_ROOT, ".cursor/rules/seo-geo-mcp.mdc"),
    target: resolve(DIST_ROOT, "cursor/.cursor/rules/seo-geo-mcp.mdc"),
  },
  copilot: {
    source: resolve(REPO_ROOT, ".github/copilot-instructions.md"),
    target: resolve(DIST_ROOT, "copilot/.github/copilot-instructions.md"),
  },
};

function packageInstruction(name) {
  const entry = PACKAGES[name];
  if (!entry) {
    throw new Error(`Unknown instruction package "${name}". Use cursor, copilot, or all.`);
  }
  if (!existsSync(entry.source)) {
    throw new Error(`Missing source instruction file: ${entry.source}`);
  }

  mkdirSync(dirname(entry.target), { recursive: true });
  copyFileSync(entry.source, entry.target);
  return entry.target;
}

function packageMode(mode) {
  switch (mode) {
    case "cursor":
      return [packageInstruction("cursor")];
    case "copilot":
      return [packageInstruction("copilot")];
    case "all":
      return [packageInstruction("cursor"), packageInstruction("copilot")];
    default:
      throw new Error(`Unknown mode "${mode}". Use cursor, copilot, or all.`);
  }
}

for (const target of packageMode(MODE)) {
  console.log(`Packaged instruction files in ${target}`);
}
