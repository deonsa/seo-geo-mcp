import type { SiteProfile, SiteRoute } from "./site-profile.js";
import { getIndexableRoutes } from "./site-profile.js";

function formatPriority(priority: number): string {
  return priority.toFixed(1);
}

function getCanonicalUrl(profile: SiteProfile, route: SiteRoute): string {
  const path = route.canonicalPath ?? route.path;
  if (path === "/") {
    return `${profile.site.baseUrl}/`;
  }
  return `${profile.site.baseUrl}${path}`;
}

export function buildRobotsTxt(profile: SiteProfile): string {
  const lines: string[] = [`User-agent: ${profile.robots.userAgent}`];

  for (const allow of profile.robots.allow) {
    lines.push(`Allow: ${allow}`);
  }

  for (const disallow of profile.robots.disallow) {
    lines.push(`Disallow: ${disallow}`);
  }

  if (profile.robots.crawlDelay) {
    lines.push(`Crawl-delay: ${profile.robots.crawlDelay}`);
  }

  const sitemaps = [
    `${profile.site.baseUrl}/sitemap.xml`,
    ...profile.robots.additionalSitemaps,
  ].filter((value, index, values) => values.indexOf(value) === index);

  for (const sitemap of sitemaps) {
    lines.push(`Sitemap: ${sitemap}`);
  }

  return `${lines.join("\n")}\n`;
}

export function buildSitemapXml(profile: SiteProfile): string {
  const routes = getIndexableRoutes(profile);
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const route of routes) {
    lines.push("  <url>");
    lines.push(`    <loc>${getCanonicalUrl(profile, route)}</loc>`);
    if (route.lastModified) {
      lines.push(`    <lastmod>${route.lastModified}</lastmod>`);
    }
    if (route.changeFrequency) {
      lines.push(`    <changefreq>${route.changeFrequency}</changefreq>`);
    }
    lines.push(`    <priority>${formatPriority(route.priority ?? 0.5)}</priority>`);
    lines.push("  </url>");
  }

  lines.push("</urlset>");
  return `${lines.join("\n")}\n`;
}
