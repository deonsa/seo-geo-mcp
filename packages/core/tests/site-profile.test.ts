import { describe, expect, it } from "vitest";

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

describe("parseSiteProfile", () => {
  it("accepts a minimal valid public utility profile", () => {
    const result = parseSiteProfile(createGenericProfileInput());

    expect(result.site.baseUrl).toBe("https://atlas.example");
    expect(result.routes.some((route: { path: string }) => route.path === "/preview")).toBe(true);
    expect(result.routes.find((route: { path: string }) => route.path === "/preview")?.index).toBe(false);
  });

  it("accepts richer valid profile features", () => {
    const profile = {
      ...createGenericProfileInput(),
      routes: [
        ...createGenericProfileInput().routes,
        {
          path: "/blog",
          name: "Blog",
          type: "category",
          index: true,
        },
        {
          path: "/blog/tag/seo",
          name: "SEO",
          type: "tag",
          index: true,
        },
      ],
    };
    const result = parseSiteProfile(profile);

    expect(result.robots.crawlDelay).toBeUndefined();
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
