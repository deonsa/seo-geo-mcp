import type { AuditTarget } from "./audit-target.js";
import type { AuditFinding, RemediationPlan } from "./audit-types.js";
import { buildRobotsTxt, buildSitemapXml } from "./discovery.js";
import { buildLlmsTxt } from "./llms.js";

function severityRank(severity: AuditFinding["severity"]): number {
  if (severity === "high") return 0;
  if (severity === "medium") return 1;
  if (severity === "low") return 2;
  return 3;
}

function titleForFinding(finding: AuditFinding): string {
  if (finding.id.includes("sitemap")) return "Publish sitemap.xml";
  if (finding.id.includes("robots")) return "Publish robots.txt";
  if (finding.id.includes("llms")) return "Publish llms.txt";
  if (finding.category === "metadata") return "Improve page metadata";
  if (finding.category === "structured-data") return "Add JSON-LD";
  if (finding.category === "content" || finding.category === "geo") return "Improve page content structure";
  return "Resolve implementation gap";
}

function actionKindForFinding(finding: AuditFinding): RemediationPlan["prioritizedActions"][number]["kind"] {
  if (finding.id.includes("sitemap") || finding.id.includes("robots") || finding.id.includes("llms")) {
    return "publish_artifact";
  }
  if (finding.category === "metadata") return "update_metadata";
  if (finding.category === "structured-data") return "add_schema";
  if (finding.category === "implementation") return "fix_implementation";
  return "improve_content";
}

function artifactForFinding(
  finding: AuditFinding,
): RemediationPlan["prioritizedActions"][number]["artifact"] | undefined {
  if (finding.id.includes("sitemap")) return "sitemap.xml";
  if (finding.id.includes("robots")) return "robots.txt";
  if (finding.id.includes("llms")) return "llms.txt";
  if (finding.category === "metadata") return "metadata";
  if (finding.category === "structured-data") return "schema";
  return undefined;
}

export function generateRemediationPlan(input: {
  target: AuditTarget;
  findings: AuditFinding[];
}): RemediationPlan {
  const profile = input.target.desiredProfile;
  const sortedFindings = [...input.findings].sort(
    (left, right) => severityRank(left.severity) - severityRank(right.severity),
  );

  const metadataSpec = profile
    ? {
        routes: Object.fromEntries(
          profile.routes.map((route) => {
            const canonicalUrl =
              route.canonicalPath && route.canonicalPath !== "/"
                ? `${profile.site.baseUrl}${route.canonicalPath}`
                : route.path === "/"
                  ? `${profile.site.baseUrl}/`
                  : `${profile.site.baseUrl}${route.path}`;

            const title =
              route.path === "/"
                ? profile.site.title.default
                : route.name && profile.site.title.template
                  ? profile.site.title.template.replace("%s", route.name)
                  : route.name;

            return [
              route.path,
              {
                title,
                description: route.description ?? profile.site.description,
                canonicalUrl,
                alternates: (route.alternates ?? []).map((alternate) => ({
                  locale: alternate.locale,
                  url:
                    alternate.url ??
                    (alternate.path === "/"
                      ? `${profile.site.baseUrl}/`
                      : `${profile.site.baseUrl}${alternate.path ?? ""}`),
                })),
              },
            ];
          }),
        ),
      }
    : undefined;

  const schemaSpec = profile
    ? {
        site: profile.site.schema
          ? {
              intents: profile.site.schema.intents,
              entityName: profile.site.schema.entityName,
            }
          : undefined,
        routes: Object.fromEntries(
          profile.routes.map((route) => [route.path, route.schema?.intents ?? []]),
        ),
      }
    : { routes: {} };

  return {
    summary:
      sortedFindings.length > 0
        ? `${sortedFindings.length} prioritized SEO/GEO issues require remediation.`
        : "No remediation actions are required.",
    prioritizedActions: sortedFindings.map((finding) => ({
      findingId: finding.id,
      title: titleForFinding(finding),
      kind: actionKindForFinding(finding),
      target: finding.target,
      artifact: artifactForFinding(finding),
      content: finding.recommendation,
    })),
    generatedArtifacts: {
      robotsTxt: profile ? buildRobotsTxt(profile) : undefined,
      sitemapXml: profile ? buildSitemapXml(profile) : undefined,
      llmsTxt: profile ? buildLlmsTxt(profile, "full") : undefined,
      metadataSpec,
      schemaSpec,
    },
    implementationGuidance: Array.from(new Set(sortedFindings.map((finding) => finding.recommendation))),
  };
}
