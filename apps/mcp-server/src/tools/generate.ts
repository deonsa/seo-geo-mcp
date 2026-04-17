import {
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  parseSiteProfile,
} from "../../../../packages/core/src/index.js";
import { ZodError, z } from "zod";

const GenerateRequestSchema = z.object({
  profile: z.unknown(),
});

const LlmsRequestSchema = z.object({
  profile: z.unknown(),
  mode: z.enum(["standard", "full"]).optional(),
});

type ValidationError = {
  path: string;
  message: string;
};

function errorsFrom(error: ZodError): ValidationError[] {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

export async function handleSiteProfileValidate(input: { profile: unknown }) {
  try {
    const request = GenerateRequestSchema.parse(input);
    const normalizedProfile = parseSiteProfile(request.profile);
    return {
      ok: true as const,
      normalizedProfile,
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

export async function handleRobotsGenerate(input: { profile: unknown }) {
  const request = GenerateRequestSchema.parse(input);
  const profile = parseSiteProfile(request.profile);
  return {
    robotsTxt: buildRobotsTxt(profile),
    warnings: [],
  };
}

export async function handleSitemapGenerate(input: { profile: unknown }) {
  const request = GenerateRequestSchema.parse(input);
  const profile = parseSiteProfile(request.profile);
  return {
    sitemapXml: buildSitemapXml(profile),
    urlCount: profile.routes.filter((route) => route.index).length,
    warnings: [],
  };
}

export async function handleLlmsTxtGenerate(input: { profile: unknown; mode?: "standard" | "full" }) {
  const request = LlmsRequestSchema.parse(input);
  const profile = parseSiteProfile(request.profile);
  return {
    llmsTxt: buildLlmsTxt(profile, request.mode ?? "standard"),
    warnings: [],
  };
}
