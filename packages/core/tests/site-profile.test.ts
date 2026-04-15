import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { parseSiteProfile } from "../src/site-profile.js";

const TEST_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(TEST_DIR, "../../..");

function readJsonFixture<T = unknown>(relativePath: string): T {
  return JSON.parse(readFileSync(resolve(REPO_ROOT, relativePath), "utf8")) as T;
}

describe("parseSiteProfile", () => {
  it("accepts minimal valid Edspress profile", () => {
    const profile = readJsonFixture("examples/edspress-marketing/profile.json");
    const result = parseSiteProfile(profile);

    expect(result.site.baseUrl).toBe("https://edspress.com");
    expect(result.routes.some((route: { path: string }) => route.path === "/preview")).toBe(true);
    expect(result.routes.find((route: { path: string }) => route.path === "/preview")?.index).toBe(false);
  });

  it("accepts richer valid IELTSTutor profile", () => {
    const profile = readJsonFixture("examples/ieltstutor-vite/profile.json");
    const result = parseSiteProfile(profile);

    expect(result.robots.crawlDelay).toBe(1);
    expect(result.llms?.notes.length).toBeGreaterThan(0);
    expect(result.routes.some((route: { type: string }) => route.type === "category")).toBe(true);
    expect(result.routes.some((route: { type: string }) => route.type === "tag")).toBe(true);
  });

  it("normalizes trailing slashes in baseUrl and route paths", () => {
    const input = {
      site: {
        name: "Example",
        baseUrl: "https://example.com/",
        defaultLocale: "EN-US",
        title: {
          default: "Example",
          template: "%s | Example",
        },
        description: "Example site",
        keywords: [],
      },
      routes: [
        {
          path: "/about/",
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
      search: {
        enabled: false,
      },
    };

    const result = parseSiteProfile(input);

    expect(result.site.baseUrl).toBe("https://example.com");
    expect(result.site.defaultLocale).toBe("en-us");
    expect(result.routes[0]?.path).toBe("/about");
  });
});
