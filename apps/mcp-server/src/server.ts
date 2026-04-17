import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  handleAnalyticsFetch,
  handleAuditTargetValidate,
  handlePageAudit,
  handleRemediationPlanGenerate,
  handleRepoAudit,
  handleSearchConsoleFetch,
  handleSiteAudit,
  handleSiteDiscover,
  handleLlmsTxtGenerate,
  handleRobotsGenerate,
  handleSiteProfileValidate,
  handleSitemapGenerate,
} from "./tools/index.js";

function jsonContent(structuredContent: unknown) {
  return [{ type: "text" as const, text: JSON.stringify(structuredContent, null, 2) }];
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "seo-geo-mcp",
    version: "0.1.0",
  });

  server.registerTool(
    "site_profile_validate",
    {
      description: "Validate and normalize a site SEO/GEO profile",
      inputSchema: { profile: z.unknown() },
      outputSchema: {
        ok: z.boolean(),
        normalizedProfile: z.unknown().optional(),
        warnings: z.array(z.string()).optional(),
        errors: z
          .array(
            z.object({
              path: z.string(),
              message: z.string(),
            }),
          )
          .optional(),
      },
    },
    async ({ profile }) => {
      const structuredContent = await handleSiteProfileValidate({ profile });
      return {
        content: jsonContent(structuredContent),
        structuredContent,
      };
    },
  );

  server.registerTool(
    "robots_generate",
    {
      description: "Generate robots.txt content from a site profile",
      inputSchema: { profile: z.unknown() },
      outputSchema: {
        robotsTxt: z.string(),
        warnings: z.array(z.string()),
      },
    },
    async ({ profile }) => {
      const structuredContent = await handleRobotsGenerate({ profile });
      return {
        content: [{ type: "text", text: structuredContent.robotsTxt }],
        structuredContent,
      };
    },
  );

  server.registerTool(
    "sitemap_generate",
    {
      description: "Generate sitemap XML from a site profile",
      inputSchema: { profile: z.unknown() },
      outputSchema: {
        sitemapXml: z.string(),
        urlCount: z.number(),
        warnings: z.array(z.string()),
      },
    },
    async ({ profile }) => {
      const structuredContent = await handleSitemapGenerate({ profile });
      return {
        content: [{ type: "text", text: structuredContent.sitemapXml }],
        structuredContent,
      };
    },
  );

  server.registerTool(
    "llms_txt_generate",
    {
      description: "Generate llms.txt content from a site profile",
      inputSchema: {
        profile: z.unknown(),
        mode: z.enum(["standard", "full"]).optional(),
      },
      outputSchema: {
        llmsTxt: z.string(),
        warnings: z.array(z.string()),
      },
    },
    async ({ profile, mode }) => {
      const structuredContent = await handleLlmsTxtGenerate({ profile, mode });
      return {
        content: [{ type: "text", text: structuredContent.llmsTxt }],
        structuredContent,
      };
    },
  );

  server.registerTool(
    "audit_target_validate",
    {
      description: "Validate and normalize an SEO/GEO audit target",
      inputSchema: { target: z.unknown() },
      outputSchema: {
        ok: z.boolean(),
        normalizedTarget: z.unknown().optional(),
        warnings: z.array(z.string()).optional(),
        errors: z
          .array(
            z.object({
              path: z.string(),
              message: z.string(),
            }),
          )
          .optional(),
      },
    },
    async ({ target }) => {
      const structuredContent = await handleAuditTargetValidate({ target });
      return {
        content: jsonContent(structuredContent),
        structuredContent,
      };
    },
  );

  server.registerTool(
    "site_discover",
    {
      description: "Crawl a live site and collect pages plus discovery artifacts",
      inputSchema: { target: z.unknown() },
      outputSchema: {
        pages: z.array(z.unknown()),
        discovery: z.object({
          robotsTxt: z.string().optional(),
          sitemapXml: z.string().optional(),
          llmsTxt: z.string().optional(),
        }),
        warnings: z.array(z.string()),
      },
    },
    async ({ target }) => {
      const structuredContent = await handleSiteDiscover({ target });
      return {
        content: jsonContent(structuredContent),
        structuredContent,
      };
    },
  );

  server.registerTool(
    "page_audit",
    {
      description: "Audit a single page from a URL or provided HTML",
      inputSchema: {
        target: z.unknown(),
        url: z.url().optional(),
        html: z.string().optional(),
      },
      outputSchema: {
        findings: z.array(z.unknown()),
        scorecard: z.unknown(),
        pages: z.array(z.unknown()),
        repo: z.unknown().optional(),
        discovery: z.unknown().optional(),
        connectorSignals: z.array(z.unknown()),
      },
    },
    async ({ target, url, html }) => {
      const structuredContent = await handlePageAudit({ target, url, html });
      return {
        content: jsonContent(structuredContent),
        structuredContent,
      };
    },
  );

  server.registerTool(
    "site_audit",
    {
      description: "Run a combined SEO/GEO site audit across crawl, repo, and connector evidence",
      inputSchema: {
        target: z.unknown(),
      },
      outputSchema: {
        findings: z.array(z.unknown()),
        scorecard: z.unknown(),
        pages: z.array(z.unknown()),
        repo: z.unknown().optional(),
        discovery: z.unknown().optional(),
        connectorSignals: z.array(z.unknown()),
      },
    },
    async ({ target }) => {
      const structuredContent = await handleSiteAudit({ target });
      return {
        content: jsonContent(structuredContent),
        structuredContent,
      };
    },
  );

  server.registerTool(
    "repo_audit",
    {
      description: "Audit a local repo for SEO/GEO implementation readiness",
      inputSchema: {
        target: z.unknown(),
      },
      outputSchema: {
        findings: z.array(z.unknown()),
        scorecard: z.unknown(),
        pages: z.array(z.unknown()),
        repo: z.unknown().optional(),
        discovery: z.unknown().optional(),
        connectorSignals: z.array(z.unknown()),
      },
    },
    async ({ target }) => {
      const structuredContent = await handleRepoAudit({ target });
      return {
        content: jsonContent(structuredContent),
        structuredContent,
      };
    },
  );

  server.registerTool(
    "search_console_fetch",
    {
      description: "Fetch Search Console page signals from the Google Search Console API",
      inputSchema: {
        siteUrl: z.string(),
        accessToken: z.string(),
        request: z.object({
          startDate: z.string(),
          endDate: z.string(),
          dimensions: z.array(z.string()).optional(),
          rowLimit: z.number().optional(),
        }),
      },
      outputSchema: {
        signals: z.array(z.unknown()),
      },
    },
    async ({ siteUrl, accessToken, request }) => {
      const structuredContent = await handleSearchConsoleFetch({ siteUrl, accessToken, request });
      return {
        content: jsonContent(structuredContent),
        structuredContent,
      };
    },
  );

  server.registerTool(
    "analytics_fetch",
    {
      description: "Fetch GA4 landing-page signals from the Analytics Data API",
      inputSchema: {
        propertyId: z.string(),
        accessToken: z.string(),
        baseUrl: z.url(),
        request: z.object({
          startDate: z.string(),
          endDate: z.string(),
        }),
      },
      outputSchema: {
        signals: z.array(z.unknown()),
      },
    },
    async ({ propertyId, accessToken, baseUrl, request }) => {
      const structuredContent = await handleAnalyticsFetch({ propertyId, accessToken, baseUrl, request });
      return {
        content: jsonContent(structuredContent),
        structuredContent,
      };
    },
  );

  server.registerTool(
    "remediation_plan_generate",
    {
      description: "Generate artifact outputs and implementation guidance from SEO/GEO findings",
      inputSchema: {
        target: z.unknown(),
        findings: z.array(z.unknown()),
      },
      outputSchema: {
        summary: z.string(),
        prioritizedActions: z.array(z.unknown()),
        generatedArtifacts: z.unknown(),
        implementationGuidance: z.array(z.string()),
      },
    },
    async ({ target, findings }) => {
      const structuredContent = await handleRemediationPlanGenerate({ target, findings });
      return {
        content: jsonContent(structuredContent),
        structuredContent,
      };
    },
  );

  return server;
}
