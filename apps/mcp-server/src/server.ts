import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  handleLlmsTxtGenerate,
  handleRobotsGenerate,
  handleSiteProfileValidate,
  handleSitemapGenerate,
} from "./tools/generate.js";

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
        content: [{ type: "text", text: JSON.stringify(structuredContent, null, 2) }],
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

  return server;
}
