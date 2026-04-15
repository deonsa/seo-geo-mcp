import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { buildRobotsTxt, buildSitemapXml } from "../src/discovery.js";
import { parseSiteProfile } from "../src/site-profile.js";

const TEST_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(TEST_DIR, "../../..");

function readJsonFixture<T = unknown>(relativePath: string): T {
  return JSON.parse(readFileSync(resolve(REPO_ROOT, relativePath), "utf8")) as T;
}

function readTextFixture(relativePath: string): string {
  return readFileSync(resolve(REPO_ROOT, relativePath), "utf8");
}

describe("discovery generators", () => {
  it("generates Edspress robots snapshot", () => {
    const profile = parseSiteProfile(readJsonFixture("examples/edspress-marketing/profile.json"));

    const result = buildRobotsTxt(profile);
    const expected = readTextFixture("examples/edspress-marketing/expected-robots.txt");

    expect(result).toBe(expected);
  });

  it("generates Edspress sitemap snapshot", () => {
    const profile = parseSiteProfile(readJsonFixture("examples/edspress-marketing/profile.json"));

    const result = buildSitemapXml(profile);
    const expected = readTextFixture("examples/edspress-marketing/expected-sitemap.xml");

    expect(result).toBe(expected);
  });

  it("excludes routes marked noindex from sitemap output", () => {
    const profile = parseSiteProfile(readJsonFixture("examples/edspress-marketing/profile.json"));

    const result = buildSitemapXml(profile);

    expect(result).not.toContain("https://edspress.com/preview");
    expect(result).toContain("https://edspress.com/about");
  });
});
