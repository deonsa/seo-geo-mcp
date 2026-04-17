export const AUDIT_CATEGORIES = [
  "crawlability",
  "metadata",
  "structured-data",
  "content",
  "geo",
  "implementation",
] as const;

export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];
export type AuditSeverity = "info" | "low" | "medium" | "high";
export type EvidenceType = "page" | "repo" | "connector" | "artifact" | "rule";

export type AuditEvidence = {
  type: EvidenceType;
  source: string;
  detail: string;
  url?: string;
  path?: string;
  metadata?: Record<string, unknown>;
};

export type AuditFinding = {
  id: string;
  category: AuditCategory;
  severity: AuditSeverity;
  target: string;
  message: string;
  recommendation: string;
  evidence: AuditEvidence[];
};

export type AuditScorecard = {
  overall: number;
  categories: Record<AuditCategory, number>;
  counts: Record<AuditSeverity, number>;
};

export type PageSnapshot = {
  url: string;
  path: string;
  status: number;
  statusCategory: "ok" | "redirect" | "client_error" | "server_error";
  indexable: boolean;
  canonicalUrl?: string;
  title?: string;
  metaDescription?: string;
  headings: string[];
  openGraph?: {
    title?: string;
    description?: string;
    image?: string;
  };
  twitter?: {
    card?: string;
    title?: string;
    description?: string;
  };
  alternates: Array<{
    locale: string;
    url: string;
    isDefault?: boolean;
  }>;
  structuredData: Array<Record<string, unknown>>;
  internalLinks: string[];
  wordCount: number;
  contentSections: string[];
  citations: string[];
  llmsSummary?: string;
  rawHtml?: string;
};

export type RepoSnapshot = {
  repoPath: string;
  framework: "generic" | "nextjs" | "astro" | "static";
  metadataFiles: string[];
  routeFiles: string[];
  sitemapImplementation: boolean;
  robotsImplementation: boolean;
  llmsImplementation: boolean;
  schemaImplementation: boolean;
  issues: string[];
};

export type ConnectorSignal = {
  source: "search_console" | "ga4";
  target: string;
  capturedAt: string;
  metrics: Record<string, number | string>;
};

export type DiscoveryArtifacts = {
  robotsTxt?: string;
  sitemapXml?: string;
  llmsTxt?: string;
};

export type SiteAuditResult = {
  findings: AuditFinding[];
  scorecard: AuditScorecard;
  pages: PageSnapshot[];
  repo?: RepoSnapshot;
  discovery?: DiscoveryArtifacts;
  connectorSignals: ConnectorSignal[];
};

export type RemediationAction = {
  findingId: string;
  title: string;
  kind: "publish_artifact" | "update_metadata" | "add_schema" | "improve_content" | "fix_implementation";
  target: string;
  artifact?: "robots.txt" | "sitemap.xml" | "llms.txt" | "metadata" | "schema";
  content?: string;
};

export type RemediationPlan = {
  summary: string;
  prioritizedActions: RemediationAction[];
  generatedArtifacts: {
    robotsTxt?: string;
    sitemapXml?: string;
    llmsTxt?: string;
    metadataSpec?: {
      routes: Record<
        string,
        {
          title: string;
          description?: string;
          canonicalUrl: string;
          alternates: Array<{ locale: string; url: string }>;
        }
      >;
    };
    schemaSpec?: {
      site?: {
        intents: string[];
        entityName?: string;
      };
      routes: Record<string, string[]>;
    };
  };
  implementationGuidance: string[];
};

export function createEmptyScorecard(): AuditScorecard {
  return {
    overall: 100,
    categories: Object.fromEntries(AUDIT_CATEGORIES.map((category) => [category, 100])) as Record<
      AuditCategory,
      number
    >,
    counts: {
      info: 0,
      low: 0,
      medium: 0,
      high: 0,
    },
  };
}
