import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  handleAnalyticsFetch,
  handleAuditTargetValidate,
  handlePageAudit,
  handleRemediationPlanGenerate,
  handleRepoAudit,
  handleSearchConsoleFetch,
  handleSiteAudit,
  handleSiteDiscover,
} from "../src/tools/audit.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.fetch = originalFetch;
});

describe("audit tool handlers", () => {
  it("validates and normalizes an audit target", async () => {
    const result = await handleAuditTargetValidate({
      target: {
        baseUrl: "https://atlas.example/",
        repoPath: "/workspace/site",
        crawl: {
          maxPages: 5,
          includePaths: ["/"],
        },
      },
    });

    expect(result.ok).toBe(true);
    expect(result.ok && result.normalizedTarget.baseUrl).toBe("https://atlas.example");
    expect(result.ok && result.normalizedTarget.crawl.maxPages).toBe(5);
  });

  it("discovers live site artifacts and pages", async () => {
    const responses = new Map<string, Response>([
      [
        "https://atlas.example/robots.txt",
        new Response("User-agent: *\nAllow: /\nSitemap: https://atlas.example/sitemap.xml\n", { status: 200 }),
      ],
      [
        "https://atlas.example/sitemap.xml",
        new Response(`<?xml version="1.0"?><urlset><url><loc>https://atlas.example/</loc></url></urlset>`, {
          status: 200,
        }),
      ],
      ["https://atlas.example/llms.txt", new Response("# Atlas Utility\n", { status: 200 })],
      [
        "https://atlas.example/",
        new Response(
          `<html><head><title>Home</title><meta name="description" content="Home page" /></head><body><h1>Home</h1></body></html>`,
          { status: 200, headers: { "content-type": "text/html" } },
        ),
      ],
    ]);

    globalThis.fetch = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      return responses.get(url)?.clone() ?? new Response("Not Found", { status: 404 });
    }) as typeof globalThis.fetch;

    const result = await handleSiteDiscover({
      target: {
        baseUrl: "https://atlas.example",
        crawl: {
          maxPages: 5,
          includePaths: ["/"],
          excludePaths: [],
        },
      },
    });

    expect(result.discovery.robotsTxt).toContain("Sitemap:");
    expect(result.pages).toHaveLength(1);
  });

  it("audits a single page from inline HTML", async () => {
    const result = await handlePageAudit({
      target: {
        baseUrl: "https://atlas.example",
      },
      url: "https://atlas.example/about",
      html: `<html><head><title></title></head><body><p>Short</p></body></html>`,
    });

    expect(result.findings.some((finding) => finding.id === "metadata.missing-title")).toBe(true);
    expect(result.scorecard.overall).toBeLessThan(100);
  });

  it("audits a repo using the repo collector", async () => {
    const root = mkdtempSync(join(tmpdir(), "seo-geo-mcp-repo-"));
    mkdirSync(join(root, "app"), { recursive: true });
    writeFileSync(join(root, "package.json"), JSON.stringify({ dependencies: { next: "15.0.0" } }));
    writeFileSync(join(root, "app", "page.tsx"), "export default function Page() { return null; }");

    try {
      const result = await handleRepoAudit({
        target: {
          repoPath: root,
          frameworkHint: "nextjs",
        },
      });

      expect(result.repo?.framework).toBe("nextjs");
      expect(result.findings.some((finding) => finding.category === "implementation")).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("fetches normalized Search Console and GA4 signals", async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            rows: [
              {
                keys: ["https://atlas.example/about"],
                clicks: 4,
                impressions: 80,
                ctr: 0.05,
                position: 9,
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            rows: [
              {
                dimensionValues: [{ value: "/about" }],
                metricValues: [{ value: "50" }, { value: "0.44" }],
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ) as typeof globalThis.fetch;

    const searchConsole = await handleSearchConsoleFetch({
      siteUrl: "sc-domain:atlas.example",
      accessToken: "token-1",
      request: {
        startDate: "2026-04-01",
        endDate: "2026-04-17",
      },
    });
    const analytics = await handleAnalyticsFetch({
      propertyId: "properties/123456",
      accessToken: "token-2",
      baseUrl: "https://atlas.example",
      request: {
        startDate: "2026-04-01",
        endDate: "2026-04-17",
      },
    });

    expect(searchConsole.signals[0]?.source).toBe("search_console");
    expect(analytics.signals[0]?.source).toBe("ga4");
  });

  it("runs a combined site audit and generates a remediation plan", async () => {
    const root = mkdtempSync(join(tmpdir(), "seo-geo-mcp-site-"));
    mkdirSync(join(root, "app"), { recursive: true });
    writeFileSync(join(root, "package.json"), JSON.stringify({ dependencies: { next: "15.0.0" } }));
    writeFileSync(join(root, "app", "page.tsx"), "export default function Page() { return null; }");

    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("User-agent: *\nAllow: /\n", { status: 200, headers: { "content-type": "text/plain" } }),
      )
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          `<html><head><title></title></head><body><p>Short page without metadata.</p></body></html>`,
          { status: 200, headers: { "content-type": "text/html" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            rows: [
              {
                keys: ["https://atlas.example/"],
                clicks: 0,
                impressions: 320,
                ctr: 0,
                position: 14,
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ) as typeof globalThis.fetch;

    try {
      const audit = await handleSiteAudit({
        target: {
          baseUrl: "https://atlas.example",
          repoPath: root,
          integrations: {
            searchConsole: {
              siteUrl: "sc-domain:atlas.example",
              accessToken: "token-1",
            },
          },
          desiredProfile: {
            site: {
              name: "Atlas Utility",
              baseUrl: "https://atlas.example",
              defaultLocale: "en",
              title: { default: "Atlas Utility", template: "%s | Atlas Utility" },
              description: "Atlas Utility description",
              keywords: ["seo"],
            },
            search: { enabled: false },
            routes: [{ path: "/", name: "Home", type: "website", index: true }],
            robots: { userAgent: "*", allow: ["/"], disallow: [], additionalSitemaps: [] },
            llms: { summary: "Atlas Utility summary", notes: [], sections: [] },
          },
        },
      });
      const remediation = await handleRemediationPlanGenerate({
        target: {
          baseUrl: "https://atlas.example",
          desiredProfile: {
            site: {
              name: "Atlas Utility",
              baseUrl: "https://atlas.example",
              defaultLocale: "en",
              title: { default: "Atlas Utility", template: "%s | Atlas Utility" },
              description: "Atlas Utility description",
              keywords: ["seo"],
            },
            search: { enabled: false },
            routes: [{ path: "/", name: "Home", type: "website", index: true }],
            robots: { userAgent: "*", allow: ["/"], disallow: [], additionalSitemaps: [] },
            llms: { summary: "Atlas Utility summary", notes: [], sections: [] },
          },
        },
        findings: audit.findings,
      });

      expect(audit.findings.length).toBeGreaterThan(0);
      expect(audit.scorecard.overall).toBeLessThan(100);
      expect(remediation.generatedArtifacts.sitemapXml).toContain("<urlset");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
