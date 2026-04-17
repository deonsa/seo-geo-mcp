import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import type { AuditTarget, PageSnapshot, RepoSnapshot } from "../../core/src/index.js";

function decodeHtml(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function stripTags(text: string): string {
  return decodeHtml(text.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function matchTag(html: string, pattern: RegExp): string | undefined {
  const match = pattern.exec(html);
  return match?.[1] ? decodeHtml(match[1].trim()) : undefined;
}

function matchAll(html: string, pattern: RegExp): string[] {
  return Array.from(html.matchAll(pattern), (match) => decodeHtml((match[1] ?? "").trim())).filter(Boolean);
}

function resolveUrl(baseUrl: string, href: string): string {
  return new URL(href, baseUrl).toString();
}

function classifyStatus(status: number): PageSnapshot["statusCategory"] {
  if (status >= 500) return "server_error";
  if (status >= 400) return "client_error";
  if (status >= 300) return "redirect";
  return "ok";
}

function extractMetaTag(html: string, key: string, attribute: "name" | "property" = "name"): string | undefined {
  const pattern = new RegExp(
    `<meta[^>]*${attribute}=["']${key}["'][^>]*content=["']([^"']+)["'][^>]*>`,
    "i",
  );
  const reversePattern = new RegExp(
    `<meta[^>]*content=["']([^"']+)["'][^>]*${attribute}=["']${key}["'][^>]*>`,
    "i",
  );
  return matchTag(html, pattern) ?? matchTag(html, reversePattern);
}

function extractLinks(html: string): Array<Record<string, string>> {
  return Array.from(html.matchAll(/<(a|link)\s+([^>]+)>/gi), (match) => {
    const attributes = match[2] ?? "";
    return Object.fromEntries(
      Array.from(attributes.matchAll(/([a-z:-]+)=["']([^"']+)["']/gi), (attributeMatch) => [
        attributeMatch[1].toLowerCase(),
        attributeMatch[2],
      ]),
    );
  });
}

function extractStructuredData(html: string): Array<Record<string, unknown>> {
  return Array.from(html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi))
    .map((match) => match[1]?.trim())
    .filter((value): value is string => Boolean(value))
    .flatMap((value) => {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        return [];
      }
    })
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
}

function extractCitations(html: string, baseUrl: string): string[] {
  const origin = new URL(baseUrl).origin;
  return extractLinks(html)
    .filter((link) => link.href)
    .map((link) => resolveUrl(baseUrl, link.href))
    .filter((href) => !href.startsWith(origin))
    .filter((href, index, values) => values.indexOf(href) === index);
}

export function extractPageSnapshotFromHtml(input: {
  url: string;
  html: string;
  status?: number;
}): PageSnapshot {
  const url = new URL(input.url);
  const title = matchTag(input.html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const metaDescription = extractMetaTag(input.html, "description");
  const canonicalUrl = matchTag(input.html, /<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i);
  const headings = matchAll(input.html, /<h1[^>]*>([\s\S]*?)<\/h1>/gi);
  const alternates = extractLinks(input.html)
    .filter((link) => link.rel?.toLowerCase() === "alternate" && link.hreflang && link.href)
    .map((link) => ({
      locale: link.hreflang.toLowerCase(),
      url: resolveUrl(input.url, link.href),
      isDefault: link.hreflang.toLowerCase() === "x-default",
    }));
  const internalLinks = extractLinks(input.html)
    .filter((link) => link.href)
    .map((link) => resolveUrl(input.url, link.href))
    .filter((href) => href.startsWith(url.origin))
    .filter((href, index, values) => values.indexOf(href) === index);
  const contentSections = Array.from(
    input.html.matchAll(/data-content-section=["']([^"']+)["']/gi),
    (match) => match[1]?.trim(),
  ).filter((value): value is string => Boolean(value));
  const paragraphs = matchAll(input.html, /<p[^>]*>([\s\S]*?)<\/p>/gi);
  const llmsSummary = paragraphs[0];
  const wordCount = stripTags(input.html).split(/\s+/).filter(Boolean).length;
  const robotsDirective = extractMetaTag(input.html, "robots");
  const status = input.status ?? 200;

  return {
    url: input.url,
    path: url.pathname || "/",
    status,
    statusCategory: classifyStatus(status),
    indexable: !robotsDirective?.toLowerCase().includes("noindex"),
    canonicalUrl,
    title,
    metaDescription,
    headings,
    openGraph:
      extractMetaTag(input.html, "og:title", "property") ||
      extractMetaTag(input.html, "og:description", "property") ||
      extractMetaTag(input.html, "og:image", "property")
        ? {
            title: extractMetaTag(input.html, "og:title", "property"),
            description: extractMetaTag(input.html, "og:description", "property"),
            image: extractMetaTag(input.html, "og:image", "property"),
          }
        : undefined,
    twitter:
      extractMetaTag(input.html, "twitter:card") ||
      extractMetaTag(input.html, "twitter:title") ||
      extractMetaTag(input.html, "twitter:description")
        ? {
            card: extractMetaTag(input.html, "twitter:card"),
            title: extractMetaTag(input.html, "twitter:title"),
            description: extractMetaTag(input.html, "twitter:description"),
          }
        : undefined,
    alternates,
    structuredData: extractStructuredData(input.html),
    internalLinks,
    wordCount,
    contentSections,
    citations: extractCitations(input.html, input.url),
    llmsSummary,
    rawHtml: input.html,
  };
}

function parseSitemapXml(xml: string): string[] {
  return Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/gi), (match) => match[1]?.trim()).filter(
    (value): value is string => Boolean(value),
  );
}

async function fetchText(url: string): Promise<{ status: number; text: string; contentType?: string }> {
  const response = await fetch(url);
  return {
    status: response.status,
    text: await response.text(),
    contentType: response.headers.get("content-type") ?? undefined,
  };
}

export async function crawlSite(input: Pick<AuditTarget, "baseUrl" | "crawl">): Promise<{
  pages: PageSnapshot[];
  discovery: {
    robotsTxt?: string;
    sitemapXml?: string;
    llmsTxt?: string;
  };
  warnings: string[];
}> {
  if (!input.baseUrl) {
    throw new Error("crawlSite requires baseUrl");
  }

  const baseUrl = input.baseUrl;
  const warnings: string[] = [];
  const discovery: { robotsTxt?: string; sitemapXml?: string; llmsTxt?: string } = {};
  const includePaths = input.crawl.includePaths ?? ["/"];
  const excludePaths = new Set(input.crawl.excludePaths ?? []);
  const queue = includePaths.map((path) => resolveUrl(baseUrl, path));
  const visited = new Set<string>();
  const pages: PageSnapshot[] = [];

  try {
    const robots = await fetchText(`${baseUrl}/robots.txt`);
    if (robots.status < 400) {
      discovery.robotsTxt = robots.text;
    }
  } catch {
    warnings.push("Unable to fetch robots.txt");
  }

  try {
    const sitemap = await fetchText(`${baseUrl}/sitemap.xml`);
    if (sitemap.status < 400) {
      discovery.sitemapXml = sitemap.text;
      for (const loc of parseSitemapXml(sitemap.text)) {
        if (!queue.includes(loc)) {
          queue.push(loc);
        }
      }
    }
  } catch {
    warnings.push("Unable to fetch sitemap.xml");
  }

  try {
    const llms = await fetchText(`${baseUrl}/llms.txt`);
    if (llms.status < 400) {
      discovery.llmsTxt = llms.text;
    }
  } catch {
    warnings.push("Unable to fetch llms.txt");
  }

  while (queue.length > 0 && pages.length < input.crawl.maxPages) {
    const nextUrl = queue.shift()!;
    if (visited.has(nextUrl)) {
      continue;
    }

    visited.add(nextUrl);

    const url = new URL(nextUrl);
    if (excludePaths.has(url.pathname)) {
      continue;
    }

    const response = await fetchText(nextUrl);
    if (response.status >= 400) {
      continue;
    }

    if (!response.contentType?.includes("html") && !response.text.includes("<html")) {
      continue;
    }

    const snapshot = extractPageSnapshotFromHtml({
      url: nextUrl,
      html: response.text,
      status: response.status,
    });
    pages.push(snapshot);

    for (const href of snapshot.internalLinks) {
      const path = new URL(href).pathname;
      if (!excludePaths.has(path) && !visited.has(href) && !queue.includes(href)) {
        queue.push(href);
      }
    }
  }

  return {
    pages,
    discovery,
    warnings,
  };
}

function walkFiles(root: string): string[] {
  if (!existsSync(root)) {
    return [];
  }

  const entries = readdirSync(root).flatMap((entry) => {
    const fullPath = join(root, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      if (entry === "node_modules" || entry === ".git" || entry === "dist") {
        return [];
      }
      return walkFiles(fullPath);
    }
    return [fullPath];
  });

  return entries;
}

function detectFramework(repoPath: string): RepoSnapshot["framework"] {
  const packageJsonPath = join(repoPath, "package.json");
  if (existsSync(packageJsonPath)) {
    try {
      const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8")) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const deps = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies,
      };
      if (deps.next) return "nextjs";
      if (deps.astro) return "astro";
    } catch {
      return "generic";
    }
  }

  if (existsSync(join(repoPath, "app")) || existsSync(join(repoPath, "pages"))) {
    return "nextjs";
  }

  if (existsSync(join(repoPath, "src", "pages")) || existsSync(join(repoPath, "src", "content"))) {
    return "astro";
  }

  if (walkFiles(repoPath).some((file) => file.endsWith(".html"))) {
    return "static";
  }

  return "generic";
}

export function inspectRepo(repoPath: string): RepoSnapshot {
  const files = walkFiles(repoPath);
  const framework = detectFramework(repoPath);
  const metadataFiles = files.filter((file) =>
    /(layout|head)\.(tsx|ts|jsx|js|astro|html|mdx?)$/i.test(file),
  );
  const routeFiles = files.filter((file) =>
    /(page|index)\.(tsx|ts|jsx|js|astro|html|mdx?)$/i.test(file) || /src\/pages\//.test(file),
  );
  const sitemapImplementation = files.some((file) => /sitemap(\.|$)/i.test(file));
  const robotsImplementation = files.some((file) => /robots(\.|$)/i.test(file) || file.endsWith("robots.txt"));
  const llmsImplementation = files.some((file) => /llms(\.|$)/i.test(file) || file.endsWith("llms.txt"));
  const schemaImplementation = files.some((file) => {
    if (!/\.(tsx|ts|jsx|js|astro|html|mdx?)$/i.test(file)) {
      return false;
    }
    try {
      const contents = readFileSync(file, "utf8");
      return /application\/ld\+json|schema\.org|jsonLd/i.test(contents);
    } catch {
      return false;
    }
  });

  const issues: string[] = [];
  if (metadataFiles.length === 0) {
    issues.push("No metadata defaults found.");
  }

  return {
    repoPath,
    framework,
    metadataFiles,
    routeFiles,
    sitemapImplementation,
    robotsImplementation,
    llmsImplementation,
    schemaImplementation,
    issues,
  };
}
