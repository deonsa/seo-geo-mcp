import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { buildLlmsTxt } from "../src/llms.js";
import { parseSiteProfile } from "../src/site-profile.js";

const TEST_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(TEST_DIR, "../../..");

function readJsonFixture<T = unknown>(relativePath: string): T {
  return JSON.parse(readFileSync(resolve(REPO_ROOT, relativePath), "utf8")) as T;
}

function readTextFixture(relativePath: string): string {
  return readFileSync(resolve(REPO_ROOT, relativePath), "utf8");
}

describe("buildLlmsTxt", () => {
  it("generates Edspress standard llms snapshot", () => {
    const profile = parseSiteProfile(readJsonFixture("examples/edspress-marketing/profile.json"));

    const result = buildLlmsTxt(profile);
    const expected = readTextFixture("examples/edspress-marketing/expected-llms.txt");

    expect(result).toBe(expected);
  });

  it("generates IELTSTutor standard llms snapshot", () => {
    const profile = parseSiteProfile(readJsonFixture("examples/ieltstutor-vite/profile.json"));

    const result = buildLlmsTxt(profile);
    const expected = readTextFixture("examples/ieltstutor-vite/expected-llms.txt");

    expect(result).toBe(expected);
  });

  it("includes important notes when provided", () => {
    const profile = parseSiteProfile(readJsonFixture("examples/ieltstutor-vite/profile.json"));

    const result = buildLlmsTxt(profile);

    expect(result).toContain("## Important Notes");
    expect(result).toContain("AI feedback is educational guidance");
    expect(result).toContain("support@ieltstutor.ai");
  });
});
