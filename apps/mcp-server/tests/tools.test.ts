import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  handleLlmsTxtGenerate,
  handleRobotsGenerate,
  handleSiteProfileValidate,
  handleSitemapGenerate,
} from "../src/tools/generate.js";

const TEST_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(TEST_DIR, "../../..");

function readJsonFixture<T = unknown>(relativePath: string): T {
  return JSON.parse(readFileSync(resolve(REPO_ROOT, relativePath), "utf8")) as T;
}

describe("generate tool handlers", () => {
  it("returns normalized profile for valid Edspress input", async () => {
    const profile = readJsonFixture("examples/edspress-marketing/profile.json");

    const result = await handleSiteProfileValidate({ profile });

    expect(result.ok).toBe(true);
    expect(result.ok && result.normalizedProfile.site.baseUrl).toBe("https://edspress.com");
    expect(Array.isArray(result.warnings)).toBe(true);
  });

  it("returns validation errors for invalid profile", async () => {
    const result = await handleSiteProfileValidate({
      profile: {
        site: {
          name: "Broken",
          baseUrl: "https://example.com",
          defaultLocale: "en",
          title: { default: "Broken", template: "%s | Broken" },
          description: "Broken profile",
          keywords: [],
        },
        routes: [
          {
            path: "about",
            name: "About",
            type: "page",
            index: true,
          },
        ],
        robots: {
          userAgent: "*",
          allow: ["/"],
          disallow: [],
          additionalSitemaps: [],
        },
        search: { enabled: false },
      },
    });

    expect(result.ok).toBe(false);
    expect((result.ok ? [] : result.errors).length).toBeGreaterThan(0);
    expect((result.ok ? [] : result.errors)[0]?.path).toBeTruthy();
  });

  it("returns robots text for valid profile", async () => {
    const profile = readJsonFixture("examples/edspress-marketing/profile.json");

    const result = await handleRobotsGenerate({ profile });

    expect(result.robotsTxt).toContain("User-agent: *");
    expect(result.robotsTxt).toContain("Sitemap: https://edspress.com/sitemap.xml");
    expect(Array.isArray(result.warnings)).toBe(true);
  });

  it("returns sitemap xml and url count", async () => {
    const profile = readJsonFixture("examples/edspress-marketing/profile.json");

    const result = await handleSitemapGenerate({ profile });

    expect(result.sitemapXml).toContain("<urlset");
    expect(result.sitemapXml).toContain("https://edspress.com/about");
    expect(result.urlCount).toBe(4);
  });

  it("returns standard llms text by default", async () => {
    const profile = readJsonFixture("examples/edspress-marketing/profile.json");

    const result = await handleLlmsTxtGenerate({ profile });

    expect(result.llmsTxt).toContain("# Edspress");
    expect(result.llmsTxt).toContain("## Primary Pages");
  });
});
