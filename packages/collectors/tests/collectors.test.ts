import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { crawlSite, extractPageSnapshotFromHtml, inspectRepo } from "../src/index.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.fetch = originalFetch;
});

describe("collectors", () => {
  it("extracts a normalized page snapshot from HTML", () => {
    const snapshot = extractPageSnapshotFromHtml({
      url: "https://atlas.example/about",
      html: `
        <html>
          <head>
            <title>About Atlas</title>
            <meta name="description" content="About Atlas Utility" />
            <link rel="canonical" href="https://atlas.example/about" />
            <meta property="og:title" content="About Atlas" />
            <meta property="og:description" content="About Atlas Utility" />
            <meta property="og:image" content="https://atlas.example/og.png" />
            <meta name="twitter:card" content="summary_large_image" />
            <link rel="alternate" hreflang="ja-JP" href="https://atlas.example/ja/about" />
            <script type="application/ld+json">{"@type":"AboutPage"}</script>
          </head>
          <body>
            <h1>About Atlas</h1>
            <p>Atlas Utility helps teams ship technical SEO and GEO improvements with less manual work.</p>
            <section data-content-section="company-overview">
              <p>Detailed coverage of product, team, and operating model.</p>
            </section>
            <a href="/docs">Docs</a>
            <a href="https://atlas.example/pricing">Pricing</a>
          </body>
        </html>
      `,
    });

    expect(snapshot.path).toBe("/about");
    expect(snapshot.title).toBe("About Atlas");
    expect(snapshot.metaDescription).toBe("About Atlas Utility");
    expect(snapshot.canonicalUrl).toBe("https://atlas.example/about");
    expect(snapshot.alternates[0]?.locale).toBe("ja-jp");
    expect(snapshot.structuredData).toHaveLength(1);
    expect(snapshot.internalLinks).toContain("https://atlas.example/docs");
    expect(snapshot.openGraph?.image).toBe("https://atlas.example/og.png");
  });

  it("crawls a site, discovering pages and artifacts from mocked fetch responses", async () => {
    const responses = new Map<string, Response>([
      [
        "https://atlas.example/robots.txt",
        new Response("User-agent: *\nAllow: /\nSitemap: https://atlas.example/sitemap.xml\n", { status: 200 }),
      ],
      [
        "https://atlas.example/sitemap.xml",
        new Response(
          `<?xml version="1.0" encoding="UTF-8"?><urlset><url><loc>https://atlas.example/</loc></url><url><loc>https://atlas.example/about</loc></url></urlset>`,
          { status: 200 },
        ),
      ],
      [
        "https://atlas.example/llms.txt",
        new Response("# Atlas Utility\nhttps://atlas.example\n", { status: 200 }),
      ],
      [
        "https://atlas.example/",
        new Response(
          `<html><head><title>Home</title><meta name="description" content="Home page" /></head><body><h1>Home</h1><a href="/about">About</a></body></html>`,
          { status: 200, headers: { "content-type": "text/html" } },
        ),
      ],
      [
        "https://atlas.example/about",
        new Response(
          `<html><head><title>About</title><meta name="description" content="About page" /><link rel="canonical" href="https://atlas.example/about" /></head><body><h1>About</h1></body></html>`,
          { status: 200, headers: { "content-type": "text/html" } },
        ),
      ],
    ]);

    globalThis.fetch = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const response = responses.get(url);
      if (!response) {
        return new Response("Not Found", { status: 404 });
      }
      return response.clone();
    }) as typeof globalThis.fetch;

    const result = await crawlSite({
      baseUrl: "https://atlas.example",
      crawl: {
        maxPages: 5,
        includePaths: ["/"],
        excludePaths: [],
      },
    });

    expect(result.discovery.robotsTxt).toContain("Sitemap:");
    expect(result.discovery.sitemapXml).toContain("<urlset");
    expect(result.discovery.llmsTxt).toContain("# Atlas Utility");
    expect(result.pages).toHaveLength(2);
    expect(result.pages.map((page) => page.path)).toContain("/about");
  });

  it("detects repo framework and implementation hooks for Next.js projects", () => {
    const root = mkdtempSync(join(tmpdir(), "seo-geo-collectors-"));

    mkdirSync(join(root, "app"), { recursive: true });
    writeFileSync(
      join(root, "package.json"),
      JSON.stringify({
        name: "example-site",
        dependencies: {
          next: "15.0.0",
        },
      }),
    );
    writeFileSync(join(root, "app", "layout.tsx"), "export const metadata = { title: 'Example' };\n");
    writeFileSync(join(root, "app", "page.tsx"), "export default function Page() { return null; }\n");
    writeFileSync(join(root, "app", "robots.ts"), "export default function robots() { return {}; }\n");
    writeFileSync(join(root, "app", "sitemap.ts"), "export default function sitemap() { return []; }\n");

    try {
      const result = inspectRepo(root);

      expect(result.framework).toBe("nextjs");
      expect(result.metadataFiles.some((file) => file.endsWith("app/layout.tsx"))).toBe(true);
      expect(result.robotsImplementation).toBe(true);
      expect(result.sitemapImplementation).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
