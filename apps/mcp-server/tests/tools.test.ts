import { describe, expect, it } from "vitest";

import {
  handleLlmsTxtGenerate,
  handleRobotsGenerate,
  handleSiteProfileValidate,
  handleSitemapGenerate,
} from "../src/tools/generate.js";

function createGenericProfileInput() {
  return {
    site: {
      name: "Atlas Utility",
      baseUrl: "https://atlas.example",
      defaultLocale: "en",
      title: {
        default: "Atlas Utility",
        template: "%s | Atlas Utility",
      },
      description: "Atlas Utility is a sample site profile used to test SEO and GEO generators.",
      keywords: ["seo", "geo", "utility"],
    },
    organization: {
      name: "Atlas Utility",
      url: "https://atlas.example",
      logo: "https://atlas.example/logo.png",
      sameAs: [],
    },
    search: {
      enabled: false,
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
      },
      {
        path: "/about",
        name: "About",
        type: "page",
        index: true,
        priority: 0.8,
        changeFrequency: "monthly",
        description: "About this sample utility site.",
      },
      {
        path: "/privacy",
        name: "Privacy",
        type: "page",
        index: true,
        priority: 0.4,
        changeFrequency: "yearly",
        description: "Privacy policy for Atlas Utility.",
      },
      {
        path: "/guides/getting-started",
        name: "Getting Started",
        type: "article",
        index: true,
        changeFrequency: "monthly",
        description: "Getting started guide for Atlas Utility.",
      },
      {
        path: "/preview",
        name: "Preview",
        type: "page",
        index: false,
        priority: 0.2,
        changeFrequency: "never",
        description: "Private preview surface not intended for indexing.",
      },
    ],
    robots: {
      userAgent: "*",
      allow: ["/"],
      disallow: ["/preview"],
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
        {
          name: "Policies",
          paths: ["/privacy"],
        },
        {
          name: "Guides",
          paths: ["/guides/getting-started"],
        },
      ],
    },
  };
}

describe("generate tool handlers", () => {
  it("returns normalized profile for valid public utility input", async () => {
    const profile = createGenericProfileInput();

    const result = await handleSiteProfileValidate({ profile });

    expect(result.ok).toBe(true);
    expect(result.ok && result.normalizedProfile.site.baseUrl).toBe("https://atlas.example");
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
    const profile = createGenericProfileInput();

    const result = await handleRobotsGenerate({ profile });

    expect(result.robotsTxt).toContain("User-agent: *");
    expect(result.robotsTxt).toContain("Sitemap: https://atlas.example/sitemap.xml");
    expect(Array.isArray(result.warnings)).toBe(true);
  });

  it("returns sitemap xml and url count", async () => {
    const profile = createGenericProfileInput();

    const result = await handleSitemapGenerate({ profile });

    expect(result.sitemapXml).toContain("<urlset");
    expect(result.sitemapXml).toContain("https://atlas.example/about");
    expect(result.urlCount).toBe(4);
  });

  it("returns standard llms text by default", async () => {
    const profile = createGenericProfileInput();

    const result = await handleLlmsTxtGenerate({ profile });

    expect(result.llmsTxt).toContain("# Atlas Utility");
    expect(result.llmsTxt).toContain("## Primary Pages");
  });
});
