import { describe, expect, it } from "vitest";

import { buildLlmsTxt } from "../src/llms.js";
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

describe("buildLlmsTxt", () => {
  it("generates a generic standard llms snapshot", () => {
    const profile = parseSiteProfile(createGenericProfileInput());

    const result = buildLlmsTxt(profile);

    const expected = [
      "# Atlas Utility",
      "https://atlas.example",
      "",
      "> Atlas Utility is a sample site profile used for SEO and GEO generator tests.",
      "",
      "## Important Notes",
      "- Example profile used for tests.",
      "",
      "## Primary Pages",
      "- /: Home",
      "- /about: About",
      "",
      "## Policies",
      "- /privacy: Privacy",
      "",
      "## Guides",
      "- /guides/getting-started: Getting Started",
      "",
    ].join("\n");

    expect(result).toBe(expected);
  });

  it("generates a generic standard llms snapshot consistently", () => {
    const profile = parseSiteProfile(createGenericProfileInput());

    const result = buildLlmsTxt(profile);

    expect(result).toContain("# Atlas Utility");
    expect(result).toContain("## Primary Pages");
  });

  it("includes important notes when provided", () => {
    const profile = parseSiteProfile(createGenericProfileInput());

    const result = buildLlmsTxt(profile);

    expect(result).toContain("## Important Notes");
    expect(result).toContain("Example profile used for tests.");
  });
});
