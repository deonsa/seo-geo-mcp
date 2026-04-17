import {
  generateRemediationPlan,
  parseAuditTarget,
  runPageAudit,
  runRepoAudit,
  runSiteAudit,
} from "../../../../packages/core/src/index.js";
import type {
  AuditTarget,
  ConnectorSignal,
  PageSnapshot,
  RemediationPlan,
  SiteAuditResult,
} from "../../../../packages/core/src/index.js";
import { crawlSite, extractPageSnapshotFromHtml, inspectRepo } from "../../../../packages/collectors/src/index.js";
import { fetchAnalyticsSignals, fetchSearchConsoleSignals } from "../../../../packages/connectors/src/index.js";
import { ZodError, z } from "zod";

const AuditTargetRequestSchema = z.object({
  target: z.unknown(),
});

const PageAuditRequestSchema = z
  .object({
    target: z.unknown(),
    url: z.url().optional(),
    html: z.string().trim().min(1).optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.url && !value.html) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["url"],
        message: "Page audit requires url or html",
      });
    }
  });

const SearchConsoleFetchRequestSchema = z.object({
  siteUrl: z.string().trim().min(1),
  accessToken: z.string().trim().min(1),
  request: z.object({
    startDate: z.string().trim().min(1),
    endDate: z.string().trim().min(1),
    dimensions: z.array(z.string()).optional(),
    rowLimit: z.number().int().positive().optional(),
  }),
});

const AnalyticsFetchRequestSchema = z.object({
  propertyId: z.string().trim().min(1),
  accessToken: z.string().trim().min(1),
  baseUrl: z.url(),
  request: z.object({
    startDate: z.string().trim().min(1),
    endDate: z.string().trim().min(1),
  }),
});

const RemediationRequestSchema = z.object({
  target: z.unknown(),
  findings: z.array(
    z.object({
      id: z.string(),
      category: z.enum(["crawlability", "metadata", "structured-data", "content", "geo", "implementation"]),
      severity: z.enum(["info", "low", "medium", "high"]),
      target: z.string(),
      message: z.string(),
      recommendation: z.string(),
      evidence: z.array(
        z.object({
          type: z.enum(["page", "repo", "connector", "artifact", "rule"]),
          source: z.string(),
          detail: z.string(),
          url: z.string().optional(),
          path: z.string().optional(),
          metadata: z.record(z.string(), z.unknown()).optional(),
        }),
      ),
    }),
  ),
});

type ValidationError = {
  path: string;
  message: string;
};

type AuditTargetValidateResult =
  | {
      ok: true;
      normalizedTarget: AuditTarget;
      warnings: string[];
    }
  | {
      ok: false;
      errors: ValidationError[];
    };

type DiscoveryArtifacts = {
  robotsTxt?: string;
  sitemapXml?: string;
  llmsTxt?: string;
};

type SiteDiscoverResult = {
  pages: PageSnapshot[];
  discovery: DiscoveryArtifacts;
  warnings: string[];
};

type SignalFetchResult = {
  signals: ConnectorSignal[];
};

function errorsFrom(error: ZodError): ValidationError[] {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

function defaultDateRange(): { startDate: string; endDate: string } {
  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - 28);
  return {
    startDate: startDate.toISOString().slice(0, 10),
    endDate: endDate.toISOString().slice(0, 10),
  };
}

export async function handleAuditTargetValidate(input: { target: unknown }): Promise<AuditTargetValidateResult> {
  try {
    const request = AuditTargetRequestSchema.parse(input);
    const normalizedTarget = parseAuditTarget(request.target);
    return {
      ok: true as const,
      normalizedTarget,
      warnings: [],
    };
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        ok: false as const,
        errors: errorsFrom(error),
      };
    }
    throw error;
  }
}

export async function handleSiteDiscover(input: { target: unknown }): Promise<SiteDiscoverResult> {
  const request = AuditTargetRequestSchema.parse(input);
  const target = parseAuditTarget(request.target);
  if (!target.baseUrl) {
    throw new Error("site_discover requires target.baseUrl");
  }

  const result = await crawlSite(target);
  return {
    ...result,
  };
}

export async function handlePageAudit(input: { target: unknown; url?: string; html?: string }): Promise<SiteAuditResult> {
  const request = PageAuditRequestSchema.parse(input);
  const target = parseAuditTarget(request.target);
  const url = request.url ?? target.baseUrl;
  if (!url) {
    throw new Error("page_audit requires a url or target.baseUrl");
  }
  const pageUrl = url;

  let html = request.html;
  if (!html) {
    html = await fetch(pageUrl).then(async (response) => {
      if (!response.ok) {
        throw new Error(`Unable to fetch ${pageUrl}: ${response.status}`);
      }
      return response.text();
    });
  }
  if (typeof html !== "string") {
    throw new Error("page_audit could not resolve page HTML");
  }
  const pageHtml: string = html;

  const page = extractPageSnapshotFromHtml({ url: pageUrl, html: pageHtml });
  return runPageAudit({
    target,
    page,
  });
}

export async function handleRepoAudit(input: { target: unknown }): Promise<SiteAuditResult> {
  const request = AuditTargetRequestSchema.parse(input);
  const target = parseAuditTarget(request.target);
  if (!target.repoPath) {
    throw new Error("repo_audit requires target.repoPath");
  }

  const repo = inspectRepo(target.repoPath);
  return runRepoAudit({
    target,
    repo,
  });
}

export async function handleSearchConsoleFetch(input: {
  siteUrl: string;
  accessToken: string;
  request: {
    startDate: string;
    endDate: string;
    dimensions?: string[];
    rowLimit?: number;
  };
}): Promise<SignalFetchResult> {
  const request = SearchConsoleFetchRequestSchema.parse(input);
  return {
    signals: await fetchSearchConsoleSignals(request),
  };
}

export async function handleAnalyticsFetch(input: {
  propertyId: string;
  accessToken: string;
  baseUrl: string;
  request: {
    startDate: string;
    endDate: string;
  };
}): Promise<SignalFetchResult> {
  const request = AnalyticsFetchRequestSchema.parse(input);
  return {
    signals: await fetchAnalyticsSignals(request),
  };
}

export async function handleSiteAudit(input: { target: unknown }): Promise<SiteAuditResult> {
  const request = AuditTargetRequestSchema.parse(input);
  const target = parseAuditTarget(request.target);
  const connectorSignals = [];

  const discoveryResult = target.baseUrl ? await crawlSite(target) : { pages: [], discovery: {}, warnings: [] };
  const repo = target.repoPath ? inspectRepo(target.repoPath) : undefined;

  if (target.integrations.searchConsole) {
    connectorSignals.push(
      ...(await fetchSearchConsoleSignals({
        ...target.integrations.searchConsole,
        request: {
          ...defaultDateRange(),
          dimensions: ["page"],
          rowLimit: 50,
        },
      })),
    );
  }

  if (target.integrations.analytics && target.baseUrl) {
    connectorSignals.push(
      ...(await fetchAnalyticsSignals({
        ...target.integrations.analytics,
        baseUrl: target.baseUrl,
        request: defaultDateRange(),
      })),
    );
  }

  return runSiteAudit({
    target,
    pages: discoveryResult.pages,
    repo,
    discovery: discoveryResult.discovery,
    connectorSignals,
  });
}

export async function handleRemediationPlanGenerate(input: {
  target: unknown;
  findings: unknown[];
}): Promise<RemediationPlan> {
  const request = RemediationRequestSchema.parse(input);
  const target = parseAuditTarget(request.target);

  return generateRemediationPlan({
    target,
    findings: request.findings,
  });
}
