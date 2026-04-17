import { buildLlmsTxt } from "./llms.js";
import type { AuditTarget } from "./audit-target.js";
import {
  AUDIT_CATEGORIES,
  createEmptyScorecard,
  type AuditEvidence,
  type AuditFinding,
  type AuditScorecard,
  type ConnectorSignal,
  type DiscoveryArtifacts,
  type PageSnapshot,
  type RepoSnapshot,
  type SiteAuditResult,
} from "./audit-types.js";

type SiteAuditInput = {
  target: AuditTarget;
  pages?: PageSnapshot[];
  repo?: RepoSnapshot;
  discovery?: DiscoveryArtifacts;
  connectorSignals?: ConnectorSignal[];
};

type PageAuditInput = {
  target: AuditTarget;
  page: PageSnapshot;
  discovery?: DiscoveryArtifacts;
  connectorSignals?: ConnectorSignal[];
};

type RepoAuditInput = {
  target: AuditTarget;
  repo: RepoSnapshot;
};

function makeFinding(input: Omit<AuditFinding, "evidence"> & { evidence?: AuditEvidence[] }): AuditFinding {
  return {
    ...input,
    evidence: input.evidence ?? [],
  };
}

function hasText(value: string | undefined): boolean {
  return Boolean(value && value.trim().length > 0);
}

function assessPage(page: PageSnapshot): AuditFinding[] {
  const findings: AuditFinding[] = [];

  if (page.status >= 400) {
    findings.push(
      makeFinding({
        id: "crawlability.bad-status",
        category: "crawlability",
        severity: "high",
        target: page.url,
        message: `Page returned status ${page.status}.`,
        recommendation: "Fix the page response before expecting it to rank or be crawled reliably.",
        evidence: [{ type: "page", source: "crawl", detail: `Status ${page.status}`, url: page.url }],
      }),
    );
  }

  if (!page.indexable) {
    findings.push(
      makeFinding({
        id: "crawlability.not-indexable",
        category: "crawlability",
        severity: "high",
        target: page.url,
        message: "Page is not indexable.",
        recommendation: "Remove noindex directives or conflicting robots rules for indexable pages.",
        evidence: [{ type: "page", source: "crawl", detail: "Page snapshot marked as non-indexable", url: page.url }],
      }),
    );
  }

  if (!hasText(page.title)) {
    findings.push(
      makeFinding({
        id: "metadata.missing-title",
        category: "metadata",
        severity: "high",
        target: page.url,
        message: "Page title is missing.",
        recommendation: "Add a unique title tag for the page.",
        evidence: [{ type: "page", source: "crawl", detail: "No title text found", url: page.url }],
      }),
    );
  }

  if (!hasText(page.metaDescription)) {
    findings.push(
      makeFinding({
        id: "metadata.missing-description",
        category: "metadata",
        severity: "medium",
        target: page.url,
        message: "Meta description is missing.",
        recommendation: "Add a concise meta description that matches the page intent.",
        evidence: [{ type: "page", source: "crawl", detail: "No meta description found", url: page.url }],
      }),
    );
  }

  if (!hasText(page.canonicalUrl)) {
    findings.push(
      makeFinding({
        id: "metadata.missing-canonical",
        category: "metadata",
        severity: "medium",
        target: page.url,
        message: "Canonical URL is missing.",
        recommendation: "Add a canonical URL for the page.",
        evidence: [{ type: "page", source: "crawl", detail: "No canonical URL found", url: page.url }],
      }),
    );
  }

  if (page.headings.length === 0) {
    findings.push(
      makeFinding({
        id: "metadata.missing-h1",
        category: "metadata",
        severity: "medium",
        target: page.url,
        message: "Primary heading is missing.",
        recommendation: "Add an H1 that clearly states the page topic.",
        evidence: [{ type: "page", source: "crawl", detail: "No headings captured", url: page.url }],
      }),
    );
  }

  if (!page.openGraph) {
    findings.push(
      makeFinding({
        id: "metadata.missing-open-graph",
        category: "metadata",
        severity: "medium",
        target: page.url,
        message: "Open Graph metadata is missing.",
        recommendation: "Add Open Graph title, description, and image fields.",
        evidence: [{ type: "page", source: "crawl", detail: "No Open Graph tags found", url: page.url }],
      }),
    );
  }

  if (!page.twitter) {
    findings.push(
      makeFinding({
        id: "metadata.missing-twitter",
        category: "metadata",
        severity: "low",
        target: page.url,
        message: "Twitter metadata is missing.",
        recommendation: "Add Twitter card metadata for richer previews.",
        evidence: [{ type: "page", source: "crawl", detail: "No Twitter tags found", url: page.url }],
      }),
    );
  }

  if (page.structuredData.length === 0) {
    findings.push(
      makeFinding({
        id: "structured-data.missing",
        category: "structured-data",
        severity: "medium",
        target: page.url,
        message: "Structured data is missing.",
        recommendation: "Add JSON-LD that matches the page type and entity.",
        evidence: [{ type: "page", source: "crawl", detail: "No structured data blocks found", url: page.url }],
      }),
    );
  }

  if (page.wordCount < 120) {
    findings.push(
      makeFinding({
        id: "content.thin-page",
        category: "content",
        severity: "medium",
        target: page.url,
        message: "Page content is thin.",
        recommendation: "Expand the page with clearer coverage of the query intent.",
        evidence: [
          {
            type: "page",
            source: "crawl",
            detail: `Word count ${page.wordCount}`,
            url: page.url,
            metadata: { wordCount: page.wordCount },
          },
        ],
      }),
    );
  }

  if (page.citations.length === 0) {
    findings.push(
      makeFinding({
        id: "geo.missing-citations",
        category: "geo",
        severity: "low",
        target: page.url,
        message: "Page lacks citation-ready links.",
        recommendation: "Add credible source links or internal references that support key claims.",
        evidence: [{ type: "page", source: "crawl", detail: "No citations captured", url: page.url }],
      }),
    );
  }

  if (!hasText(page.llmsSummary)) {
    findings.push(
      makeFinding({
        id: "geo.missing-summary",
        category: "geo",
        severity: "medium",
        target: page.url,
        message: "Page lacks an AI-readable summary.",
        recommendation: "Add a concise summary or intro section that states the answer directly.",
        evidence: [{ type: "page", source: "crawl", detail: "No llms-style summary captured", url: page.url }],
      }),
    );
  }

  if (page.contentSections.length === 0) {
    findings.push(
      makeFinding({
        id: "geo.missing-sections",
        category: "geo",
        severity: "low",
        target: page.url,
        message: "Page lacks chunkable content sections.",
        recommendation: "Break the page into clearly labeled sections for easier extraction and citation.",
        evidence: [{ type: "page", source: "crawl", detail: "No content sections identified", url: page.url }],
      }),
    );
  }

  return findings;
}

function assessDiscovery(discovery: DiscoveryArtifacts | undefined, target: AuditTarget): AuditFinding[] {
  if (!target.baseUrl) {
    return [];
  }

  const findings: AuditFinding[] = [];

  if (!hasText(discovery?.robotsTxt)) {
    findings.push(
      makeFinding({
        id: "crawlability.missing-robots",
        category: "crawlability",
        severity: "high",
        target: `${target.baseUrl}/robots.txt`,
        message: "robots.txt is missing.",
        recommendation: "Publish robots.txt with at least one sitemap reference.",
        evidence: [{ type: "artifact", source: "crawl", detail: "No robots.txt was returned" }],
      }),
    );
  } else if (!discovery?.robotsTxt?.includes("Sitemap:")) {
    findings.push(
      makeFinding({
        id: "crawlability.missing-sitemap-reference",
        category: "crawlability",
        severity: "medium",
        target: `${target.baseUrl}/robots.txt`,
        message: "robots.txt does not reference a sitemap.",
        recommendation: "Add at least one Sitemap directive to robots.txt.",
        evidence: [{ type: "artifact", source: "crawl", detail: "robots.txt has no Sitemap directive" }],
      }),
    );
  }

  if (!hasText(discovery?.sitemapXml)) {
    findings.push(
      makeFinding({
        id: "crawlability.missing-sitemap",
        category: "crawlability",
        severity: "high",
        target: `${target.baseUrl}/sitemap.xml`,
        message: "Sitemap is missing.",
        recommendation: "Generate and publish sitemap.xml.",
        evidence: [{ type: "artifact", source: "crawl", detail: "No sitemap.xml was returned from the site." }],
      }),
    );
  }

  if (!hasText(discovery?.llmsTxt)) {
    findings.push(
      makeFinding({
        id: "geo.missing-llms",
        category: "geo",
        severity: "medium",
        target: `${target.baseUrl}/llms.txt`,
        message: "llms.txt is missing.",
        recommendation: "Generate llms.txt from the desired profile.",
        evidence: [{ type: "artifact", source: "crawl", detail: "No llms.txt was returned from the site." }],
      }),
    );
  }

  return findings;
}

function assessRepo(repo: RepoSnapshot | undefined): AuditFinding[] {
  if (!repo) {
    return [];
  }

  const findings: AuditFinding[] = [];

  if (repo.metadataFiles.length === 0) {
    findings.push(
      makeFinding({
        id: "implementation.missing-metadata-defaults",
        category: "implementation",
        severity: "medium",
        target: repo.repoPath,
        message: "Repo has no metadata defaults wired into the framework entrypoint.",
        recommendation: "Add site-level metadata defaults in the root app layout or equivalent shell.",
        evidence: [{ type: "repo", source: repo.framework, detail: "No metadata files discovered", path: repo.repoPath }],
      }),
    );
  }

  if (!repo.sitemapImplementation) {
    findings.push(
      makeFinding({
        id: "implementation.missing-sitemap-implementation",
        category: "implementation",
        severity: "medium",
        target: repo.repoPath,
        message: "Repo does not appear to generate sitemap.xml.",
        recommendation: "Add a sitemap generation path or static output.",
        evidence: [{ type: "repo", source: repo.framework, detail: "No sitemap implementation detected", path: repo.repoPath }],
      }),
    );
  }

  if (!repo.robotsImplementation) {
    findings.push(
      makeFinding({
        id: "implementation.missing-robots-implementation",
        category: "implementation",
        severity: "medium",
        target: repo.repoPath,
        message: "Repo does not appear to generate robots.txt.",
        recommendation: "Add a robots route or static robots.txt asset.",
        evidence: [{ type: "repo", source: repo.framework, detail: "No robots implementation detected", path: repo.repoPath }],
      }),
    );
  }

  if (!repo.llmsImplementation) {
    findings.push(
      makeFinding({
        id: "implementation.missing-llms-implementation",
        category: "implementation",
        severity: "low",
        target: repo.repoPath,
        message: "Repo does not appear to publish llms.txt.",
        recommendation: "Add llms.txt generation or static publication.",
        evidence: [{ type: "repo", source: repo.framework, detail: "No llms implementation detected", path: repo.repoPath }],
      }),
    );
  }

  if (!repo.schemaImplementation) {
    findings.push(
      makeFinding({
        id: "implementation.missing-schema-implementation",
        category: "implementation",
        severity: "medium",
        target: repo.repoPath,
        message: "Repo does not appear to output structured data.",
        recommendation: "Add JSON-LD output in the app shell or page templates.",
        evidence: [{ type: "repo", source: repo.framework, detail: "No schema implementation detected", path: repo.repoPath }],
      }),
    );
  }

  for (const issue of repo.issues) {
    findings.push(
      makeFinding({
        id: "implementation.repo-issue",
        category: "implementation",
        severity: "low",
        target: repo.repoPath,
        message: issue,
        recommendation: "Resolve the framework-level SEO/GEO implementation gap.",
        evidence: [{ type: "repo", source: repo.framework, detail: issue, path: repo.repoPath }],
      }),
    );
  }

  return findings;
}

function assessConnectorSignals(signals: ConnectorSignal[]): AuditFinding[] {
  const findings: AuditFinding[] = [];

  for (const signal of signals) {
    if (signal.source === "search_console") {
      const impressions = Number(signal.metrics.impressions ?? 0);
      const clicks = Number(signal.metrics.clicks ?? 0);
      if (impressions >= 100 && clicks === 0) {
        findings.push(
          makeFinding({
            id: "metadata.search-console-low-ctr",
            category: "metadata",
            severity: "low",
            target: signal.target,
            message: "Page has search impressions but no clicks.",
            recommendation: "Review title and description quality for better SERP CTR.",
            evidence: [
              {
                type: "connector",
                source: "search_console",
                detail: "Impressions are present without clicks",
                url: signal.target,
                metadata: signal.metrics,
              },
            ],
          }),
        );
      }
    }

    if (signal.source === "ga4") {
      const engagementRate = Number(signal.metrics.engagementRate ?? 1);
      if (engagementRate < 0.4) {
        findings.push(
          makeFinding({
            id: "content.low-engagement",
            category: "content",
            severity: "low",
            target: signal.target,
            message: "Page engagement is weak.",
            recommendation: "Improve page usefulness, scannability, and alignment with search intent.",
            evidence: [
              {
                type: "connector",
                source: "ga4",
                detail: "Low engagement rate reported by GA4",
                url: signal.target,
                metadata: signal.metrics,
              },
            ],
          }),
        );
      }
    }
  }

  return findings;
}

function assessSiteStructure(pages: PageSnapshot[]): AuditFinding[] {
  const findings: AuditFinding[] = [];
  const incomingLinks = new Map<string, number>();
  const canonicalCounts = new Map<string, number>();

  for (const page of pages) {
    if (page.canonicalUrl) {
      canonicalCounts.set(page.canonicalUrl, (canonicalCounts.get(page.canonicalUrl) ?? 0) + 1);
    }

    for (const link of page.internalLinks) {
      incomingLinks.set(link, (incomingLinks.get(link) ?? 0) + 1);
    }
  }

  for (const page of pages) {
    if (page.path !== "/" && (incomingLinks.get(page.url) ?? 0) === 0) {
      findings.push(
        makeFinding({
          id: "content.orphan-page",
          category: "content",
          severity: "medium",
          target: page.url,
          message: "Page has no discovered internal links pointing to it.",
          recommendation: "Link to the page from at least one crawlable internal page.",
          evidence: [{ type: "page", source: "crawl", detail: "No incoming internal links detected", url: page.url }],
        }),
      );
    }
  }

  for (const page of pages) {
    if (page.canonicalUrl && (canonicalCounts.get(page.canonicalUrl) ?? 0) > 1) {
      findings.push(
        makeFinding({
          id: "crawlability.duplicate-canonical",
          category: "crawlability",
          severity: "medium",
          target: page.url,
          message: "Multiple pages share the same canonical URL.",
          recommendation: "Use distinct canonicals or consolidate the duplicate pages.",
          evidence: [
            {
              type: "page",
              source: "crawl",
              detail: `Canonical ${page.canonicalUrl} is shared by multiple pages`,
              url: page.url,
            },
          ],
        }),
      );
    }
  }

  return findings;
}

function scoreFindings(findings: AuditFinding[]): AuditScorecard {
  const scorecard = createEmptyScorecard();
  const penalties: Record<AuditFinding["severity"], number> = {
    info: 0,
    low: 6,
    medium: 12,
    high: 25,
  };

  for (const finding of findings) {
    scorecard.counts[finding.severity] += 1;
    scorecard.categories[finding.category] = Math.max(
      0,
      scorecard.categories[finding.category] - penalties[finding.severity],
    );
  }

  scorecard.overall = Math.round(
    AUDIT_CATEGORIES.reduce((sum, category) => sum + scorecard.categories[category], 0) / AUDIT_CATEGORIES.length,
  );

  return scorecard;
}

export function runSiteAudit(input: SiteAuditInput): SiteAuditResult {
  const pages = input.pages ?? [];
  const signals = input.connectorSignals ?? [];
  const findings = [
    ...pages.flatMap(assessPage),
    ...assessSiteStructure(pages),
    ...assessRepo(input.repo),
    ...assessDiscovery(input.discovery, input.target),
    ...assessConnectorSignals(signals),
  ];

  return {
    findings,
    scorecard: scoreFindings(findings),
    pages,
    repo: input.repo,
    discovery: input.discovery,
    connectorSignals: signals,
  };
}

export function runPageAudit(input: PageAuditInput): SiteAuditResult {
  return runSiteAudit({
    target: input.target,
    pages: [input.page],
    discovery: input.discovery,
    connectorSignals: input.connectorSignals,
  });
}

export function runRepoAudit(input: RepoAuditInput): SiteAuditResult {
  return runSiteAudit({
    target: input.target,
    repo: input.repo,
  });
}

export function buildSuggestedLlmsSummary(page: PageSnapshot): string {
  if (hasText(page.llmsSummary)) {
    return page.llmsSummary!.trim();
  }

  if (hasText(page.metaDescription)) {
    return page.metaDescription!.trim();
  }

  return `${page.title ?? page.path} provides information that should be made easier to summarize for AI and search systems.`;
}
