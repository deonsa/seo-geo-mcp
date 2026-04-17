import { describe, expect, it } from "vitest";

import { buildRobotsTxt, buildSitemapXml } from "../src/discovery.js";
import { parseSiteProfile } from "../src/site-profile.js";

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

describe("discovery generators", () => {
  it("generates a generic robots snapshot", () => {
    const profile = parseSiteProfile(createGenericProfileInput());

    const result = buildRobotsTxt(profile);

    const expected = [
      "User-agent: *",
      "Allow: /",
      "Disallow: /preview",
      "Sitemap: https://atlas.example/sitemap.xml",
      "",
    ].join("\n");

    expect(result).toBe(expected);
  });

  it("generates a generic sitemap snapshot", () => {
    const profile = parseSiteProfile(createGenericProfileInput());

    const result = buildSitemapXml(profile);

    const expected = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      "  <url>",
      "    <loc>https://atlas.example/</loc>",
      "    <changefreq>weekly</changefreq>",
      "    <priority>1.0</priority>",
      "  </url>",
      "  <url>",
      "    <loc>https://atlas.example/about</loc>",
      "    <changefreq>monthly</changefreq>",
      "    <priority>0.8</priority>",
      "  </url>",
      "  <url>",
      "    <loc>https://atlas.example/guides/getting-started</loc>",
      "    <changefreq>monthly</changefreq>",
      "    <priority>0.7</priority>",
      "  </url>",
      "  <url>",
      "    <loc>https://atlas.example/privacy</loc>",
      "    <changefreq>yearly</changefreq>",
      "    <priority>0.4</priority>",
      "  </url>",
      "</urlset>",
      "",
    ].join("\n");

    expect(result).toBe(expected);
  });

  it("excludes routes marked noindex from sitemap output", () => {
    const profile = parseSiteProfile(createGenericProfileInput());

    const result = buildSitemapXml(profile);

    expect(result).not.toContain("https://atlas.example/preview");
    expect(result).toContain("https://atlas.example/about");
  });
});
