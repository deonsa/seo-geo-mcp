import { z } from "zod";

const AbsoluteUrlSchema = z
  .url()
  .refine((value) => value.startsWith("http://") || value.startsWith("https://"), {
    message: "Must be an absolute http(s) URL",
  });

const PathSchema = z.string().min(1).refine((value) => value.startsWith("/"), {
  message: "Path must start with /",
});

const LocaleSchema = z.string().trim().min(2).max(20);

const RouteTypeSchema = z.enum([
  "website",
  "page",
  "article",
  "category",
  "tag",
  "product",
  "course",
  "docs",
]);

const ChangeFrequencySchema = z.enum([
  "always",
  "hourly",
  "daily",
  "weekly",
  "monthly",
  "yearly",
  "never",
]);

const TitleConfigSchema = z
  .object({
    default: z.string().trim().min(1),
    template: z.string().trim().min(1).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.template && !value.template.includes("%s")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["template"],
        message: "Title template must include %s",
      });
    }
  });

const SiteSchema = z.object({
  name: z.string().trim().min(1),
  baseUrl: AbsoluteUrlSchema,
  defaultLocale: LocaleSchema.default("en"),
  title: TitleConfigSchema,
  description: z.string().trim().min(1),
  twitter: z.string().trim().min(1).optional(),
  keywords: z.array(z.string().trim().min(1)).default([]),
});

const OrganizationSchema = z
  .object({
    name: z.string().trim().min(1),
    url: AbsoluteUrlSchema,
    logo: AbsoluteUrlSchema.optional(),
    sameAs: z.array(AbsoluteUrlSchema).default([]),
  })
  .optional();

const SearchSchema = z
  .object({
    enabled: z.boolean().default(false),
    target: AbsoluteUrlSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.enabled && !value.target) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["target"],
        message: "Search target is required when search is enabled",
      });
    }
    if (value.enabled && value.target && !value.target.includes("{search_term_string}")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["target"],
        message: "Search target must include {search_term_string}",
      });
    }
  })
  .default({ enabled: false });

export const RouteSchema = z.object({
  path: PathSchema,
  canonicalPath: PathSchema.optional(),
  name: z.string().trim().min(1),
  type: RouteTypeSchema,
  index: z.boolean().default(true),
  priority: z.number().min(0).max(1).optional(),
  changeFrequency: ChangeFrequencySchema.optional(),
  lastModified: z.iso.date().optional(),
  description: z.string().trim().min(1).optional(),
  keywords: z.array(z.string().trim().min(1)).default([]),
});

const RobotsSchema = z
  .object({
    userAgent: z.string().trim().min(1).default("*"),
    allow: z.array(PathSchema).default(["/"]),
    disallow: z.array(PathSchema).or(z.array(z.string().trim().min(1))).default([]),
    crawlDelay: z.number().int().positive().optional(),
    additionalSitemaps: z.array(AbsoluteUrlSchema).default([]),
  })
  .default({
    userAgent: "*",
    allow: ["/"],
    disallow: [],
    additionalSitemaps: [],
  });

const LlmsSectionSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().min(1).optional(),
  paths: z.array(PathSchema).min(1),
});

const LlmsSchema = z
  .object({
    summary: z.string().trim().min(1),
    notes: z.array(z.string().trim().min(1)).default([]),
    sections: z.array(LlmsSectionSchema).default([]),
  })
  .optional();

export const SiteProfileSchema = z.object({
  site: SiteSchema,
  organization: OrganizationSchema,
  search: SearchSchema,
  routes: z.array(RouteSchema).min(1),
  robots: RobotsSchema,
  llms: LlmsSchema,
});

export type SiteRoute = z.infer<typeof RouteSchema>;
export type SiteProfile = z.infer<typeof SiteProfileSchema>;

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}

function normalizePath(path: string): string {
  const trimmed = path.trim();
  if (trimmed === "/") {
    return "/";
  }
  return trimmed.replace(/\/+$/, "");
}

function defaultPriority(route: SiteRoute): number {
  if (route.path === "/" || route.type === "website") return 1;
  if (route.type === "page") return 0.8;
  if (route.type === "article") return 0.7;
  if (route.type === "product") return 0.7;
  if (route.type === "course") return 0.7;
  if (route.type === "docs") return 0.6;
  if (route.type === "category") return 0.5;
  if (route.type === "tag") return 0.3;
  return 0.6;
}

export function parseSiteProfile(input: unknown): SiteProfile {
  const profile = SiteProfileSchema.parse(input);

  return {
    ...profile,
    site: {
      ...profile.site,
      baseUrl: normalizeBaseUrl(profile.site.baseUrl),
      defaultLocale: profile.site.defaultLocale.toLowerCase(),
    },
    routes: profile.routes
      .map((route) => ({
        ...route,
        path: normalizePath(route.path),
        canonicalPath: route.canonicalPath ? normalizePath(route.canonicalPath) : undefined,
        priority: route.priority ?? defaultPriority(route),
      }))
      .sort((left, right) => left.path.localeCompare(right.path)),
  };
}

export function getIndexableRoutes(profile: SiteProfile): SiteRoute[] {
  return profile.routes.filter((route) => route.index);
}
