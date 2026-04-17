import { describe, expect, it } from "vitest";

import {
  generateRemediationPlan,
  parseAuditTarget,
  parseSiteProfile,
  runPageAudit,
  runRepoAudit,
  runSiteAudit,
  type AuditFinding,
  type PageSnapshot,
} from "../src/index.js";

function createExtendedProfileInput() {
  return {
    site: {
      name: "Atlas Utility",
      baseUrl: "https://atlas.example/",
      defaultLocale: "EN-US",
      title: {
        default: "Atlas Utility",
        template: "%s | Atlas Utility",
      },
      description: "Atlas Utility is a sample site profile used to test SEO and GEO generators.",
      keywords: ["seo", "geo", "utility"],
      metadata: {
        siteName: "Atlas Utility",
        defaultTitleSuffix: "Atlas Utility",
        defaultSocialImage: "https://atlas.example/og.png",
        twitterCard: "summary_large_image",
      },
      alternates: [
        {
          locale: "en-US",
          path: "/",
          isDefault: true,
        },
        {
          locale: "ja-JP",
          path: "/ja",
        },
      ],
      schema: {
        intents: ["Organization", "WebSite"],
        entityName: "Atlas Utility",
        citationUrls: ["https://atlas.example/about"],
      },
      content: {
        sections: [
          {
            id: "docs",
            name: "Documentation",
            kind: "reference",
            paths: ["/guides/getting-started"],
          },
        ],
      },
      templates: [
        {
          id: "marketing",
          name: "Marketing Pages",
          paths: ["/", "/about"],
        },
      ],
    },
    organization: {
      name: "Atlas Utility",
      url: "https://atlas.example",
      logo: "https://atlas.example/logo.png",
      sameAs: [],
    },
    search: {
      enabled: true,
      target: "https://atlas.example/search?q={search_term_string}",
    },
    routes: [
      {
        path: "/",
        name: "Home",
        type: "website",
        index: true,
        priority: 1,
        changeFrequency: "weekly",
        description: "Homepage for Atlas Utility.",
        template: "marketing",
        locale: "en-US",
        alternates: [
          {
            locale: "ja-JP",
            path: "/ja",
          },
        ],
        social: {
          openGraphImage: "https://atlas.example/og.png",
          twitterCard: "summary_large_image",
        },
        schema: {
          intents: ["WebSite"],
          entityName: "Atlas Utility",
          citationUrls: ["https://atlas.example/about"],
        },
        contentSections: ["docs"],
      },
      {
        path: "/about",
        name: "About",
        type: "page",
        index: true,
        priority: 0.8,
        description: "About this sample utility site.",
        template: "marketing",
        locale: "en-US",
      },
    ],
    robots: {
      userAgent: "*",
      allow: ["/"],
      disallow: [],
      additionalSitemaps: [],
    },
    llms: {
      summary: "Atlas Utility is a sample site profile used for SEO and GEO generator tests.",
      notes: ["Example profile used for tests."],
      sections: [
        {
          name: "Primary Pages",
          paths: ["/", "/about"],
        },
      ],
    },
  };
}

function createPageSnapshot(overrides: Partial<PageSnapshot> = {}): PageSnapshot {
  return {
    url: "https://atlas.example/",
    path: "/",
    status: 200,
    statusCategory: "ok",
    indexable: true,
    canonicalUrl: "https://atlas.example/",
    title: "Atlas Utility",
    metaDescription: "Atlas Utility home page",
    headings: ["Ship faster"],
    openGraph: {
      title: "Atlas Utility",
      description: "Atlas Utility home page",
      image: "https://atlas.example/og.png",
    },
    twitter: {
      card: "summary_large_image",
      title: "Atlas Utility",
      description: "Atlas Utility home page",
    },
    alternates: [
      {
        locale: "en-us",
        url: "https://atlas.example/",
        isDefault: true,
      },
    ],
    structuredData: [{ "@type": "WebSite" }],
    internalLinks: ["https://atlas.example/about"],
    wordCount: 220,
    contentSections: ["overview", "faq"],
    citations: ["https://atlas.example/about"],
    llmsSummary: "Atlas Utility helps teams ship SEO and GEO improvements.",
    rawHtml: "<html></html>",
    ...overrides,
  };
}

describe("extended core audit surface", () => {
  it("parses an audit target with normalized site and integration inputs", () => {
    const result = parseAuditTarget({
      baseUrl: "https://atlas.example/",
      repoPath: "/workspace/site",
      frameworkHint: "nextjs",
      crawl: {
        maxPages: 10,
        includePaths: ["/", "/docs"],
      },
      integrations: {
        searchConsole: {
          siteUrl: "sc-domain:atlas.example",
          accessToken: "token-1",
        },
        analytics: {
          propertyId: "properties/123456",
          accessToken: "token-2",
        },
      },
      desiredProfile: createExtendedProfileInput(),
    });

    expect(result.baseUrl).toBe("https://atlas.example");
    expect(result.frameworkHint).toBe("nextjs");
    expect(result.crawl.maxPages).toBe(10);
    expect(result.integrations.searchConsole?.siteUrl).toBe("sc-domain:atlas.example");
    expect(result.desiredProfile?.site.defaultLocale).toBe("en-us");
  });

  it("supports extended site profile fields for metadata, alternates, schema, content, and templates", () => {
    const result = parseSiteProfile(createExtendedProfileInput());

    expect(result.site.metadata?.twitterCard).toBe("summary_large_image");
    expect(result.site.alternates?.[0]?.locale).toBe("en-us");
    expect(result.site.schema?.intents).toContain("Organization");
    expect(result.site.content?.sections[0]?.id).toBe("docs");
    expect(result.site.templates?.[0]?.id).toBe("marketing");
    expect(result.routes[0]?.social?.twitterCard).toBe("summary_large_image");
    expect(result.routes[0]?.contentSections).toContain("docs");
  });

  it("builds findings and category scores from page, repo, and connector evidence", () => {
    const result = runSiteAudit({
      target: parseAuditTarget({
        baseUrl: "https://atlas.example",
        repoPath: "/workspace/site",
        desiredProfile: createExtendedProfileInput(),
      }),
      pages: [
        createPageSnapshot(),
        createPageSnapshot({
          url: "https://atlas.example/about",
          path: "/about",
          title: "",
          metaDescription: "",
          openGraph: undefined,
          twitter: undefined,
          structuredData: [],
          headings: [],
          wordCount: 40,
          internalLinks: [],
          citations: [],
          llmsSummary: "",
        }),
      ],
      repo: {
        repoPath: "/workspace/site",
        framework: "nextjs",
        metadataFiles: ["/workspace/site/app/layout.tsx"],
        routeFiles: ["/workspace/site/app/page.tsx"],
        sitemapImplementation: false,
        robotsImplementation: false,
        llmsImplementation: false,
        schemaImplementation: false,
        issues: [],
      },
      discovery: {
        robotsTxt: "User-agent: *\nAllow: /\n",
        sitemapXml: "",
        llmsTxt: "",
      },
      connectorSignals: [
        {
          source: "search_console",
          target: "https://atlas.example/about",
          capturedAt: "2026-04-17T00:00:00.000Z",
          metrics: {
            impressions: 250,
            clicks: 0,
            ctr: 0,
            position: 18.4,
          },
        },
      ],
    });

    expect(result.findings.length).toBeGreaterThan(0);
    expect(result.findings.some((finding) => finding.category === "metadata")).toBe(true);
    expect(result.findings.some((finding) => finding.category === "geo")).toBe(true);
    expect(result.findings.some((finding) => finding.category === "crawlability")).toBe(true);
    expect(result.scorecard.overall).toBeLessThan(100);
    expect(result.scorecard.categories.metadata).toBeLessThan(100);
  });

  it("supports focused page and repo audit flows", () => {
    const pageResult = runPageAudit({
      target: parseAuditTarget({
        baseUrl: "https://atlas.example",
      }),
      page: createPageSnapshot({
        title: "",
        metaDescription: "",
      }),
    });
    const repoResult = runRepoAudit({
      target: parseAuditTarget({
        repoPath: "/workspace/site",
        frameworkHint: "astro",
      }),
      repo: {
        repoPath: "/workspace/site",
        framework: "astro",
        metadataFiles: [],
        routeFiles: [],
        sitemapImplementation: false,
        robotsImplementation: true,
        llmsImplementation: false,
        schemaImplementation: false,
        issues: ["No metadata defaults found."],
      },
    });

    expect(pageResult.findings.some((finding) => finding.id === "metadata.missing-title")).toBe(true);
    expect(repoResult.findings.some((finding) => finding.category === "implementation")).toBe(true);
  });

  it("generates a remediation plan with artifact outputs and prioritized actions", () => {
    const findings: AuditFinding[] = [
      {
        id: "crawlability.missing-sitemap",
        category: "crawlability",
        severity: "high",
        target: "https://atlas.example/sitemap.xml",
        message: "Sitemap is missing.",
        recommendation: "Generate and publish sitemap.xml.",
        evidence: [
          {
            type: "artifact",
            source: "crawl",
            detail: "No sitemap.xml was returned from the site.",
          },
        ],
      },
      {
        id: "geo.missing-llms",
        category: "geo",
        severity: "medium",
        target: "https://atlas.example/llms.txt",
        message: "llms.txt is missing.",
        recommendation: "Generate llms.txt from the desired profile.",
        evidence: [
          {
            type: "artifact",
            source: "crawl",
            detail: "No llms.txt was returned from the site.",
          },
        ],
      },
    ];

    const plan = generateRemediationPlan({
      target: parseAuditTarget({
        baseUrl: "https://atlas.example",
        desiredProfile: createExtendedProfileInput(),
      }),
      findings,
    });

    expect(plan.prioritizedActions).toHaveLength(2);
    expect(plan.generatedArtifacts.sitemapXml).toContain("<urlset");
    expect(plan.generatedArtifacts.llmsTxt).toContain("# Atlas Utility");
    expect(plan.generatedArtifacts.metadataSpec?.routes["/"]?.title).toBe("Atlas Utility");
  });
});
