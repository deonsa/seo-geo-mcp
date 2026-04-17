import { z } from "zod";

import { AbsoluteUrlSchema, PathSchema, normalizeBaseUrl, parseSiteProfile, type SiteProfile } from "./site-profile.js";

const SearchConsoleAuthSchema = z.object({
  siteUrl: z.string().trim().min(1),
  accessToken: z.string().trim().min(1),
});

const AnalyticsAuthSchema = z.object({
  propertyId: z.string().trim().min(1),
  accessToken: z.string().trim().min(1),
});

const CrawlConfigSchema = z.object({
  maxPages: z.number().int().positive().default(25),
  includePaths: z.array(PathSchema).default(["/"]),
  excludePaths: z.array(PathSchema).default([]),
});

export const AuditTargetSchema = z
  .object({
    baseUrl: AbsoluteUrlSchema.optional(),
    repoPath: z.string().trim().min(1).optional(),
    frameworkHint: z.enum(["generic", "nextjs", "astro", "static"]).optional(),
    crawl: CrawlConfigSchema.default({
      maxPages: 25,
      includePaths: ["/"],
      excludePaths: [],
    }),
    integrations: z
      .object({
        searchConsole: SearchConsoleAuthSchema.optional(),
        analytics: AnalyticsAuthSchema.optional(),
      })
      .default({}),
    desiredProfile: z.unknown().optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.baseUrl && !value.repoPath) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["baseUrl"],
        message: "Audit target requires baseUrl or repoPath",
      });
    }
  });

export type AuditTarget = Omit<z.infer<typeof AuditTargetSchema>, "desiredProfile"> & {
  desiredProfile?: SiteProfile;
};

export function parseAuditTarget(input: unknown): AuditTarget {
  const target = AuditTargetSchema.parse(input);

  return {
    ...target,
    baseUrl: target.baseUrl ? normalizeBaseUrl(target.baseUrl) : undefined,
    desiredProfile: target.desiredProfile ? parseSiteProfile(target.desiredProfile) : undefined,
    crawl: {
      ...target.crawl,
      includePaths: target.crawl.includePaths.map((path) => path.trim()),
      excludePaths: target.crawl.excludePaths.map((path) => path.trim()),
    },
  };
}
