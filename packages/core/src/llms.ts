import type { SiteProfile } from "./site-profile.js";

export function buildLlmsTxt(
  profile: SiteProfile,
  mode: "standard" | "full" = "standard",
): string {
  const lines = [
    `# ${profile.site.name}`,
    profile.site.baseUrl,
    "",
    `> ${profile.llms?.summary ?? profile.site.description}`,
  ];

  if (profile.llms?.notes.length) {
    lines.push("", "## Important Notes");
    for (const note of profile.llms.notes) {
      lines.push(`- ${note}`);
    }
  }

  for (const section of profile.llms?.sections ?? []) {
    const routes = section.paths
      .map((path) => profile.routes.find((route) => route.path === path))
      .filter((route): route is NonNullable<typeof route> => Boolean(route));

    if (!routes.length) {
      continue;
    }

    lines.push("", `## ${section.name}`);
    for (const route of routes) {
      if (mode === "full" && route.description) {
        lines.push(`- ${route.path}: ${route.name} — ${route.description}`);
      } else {
        lines.push(`- ${route.path}: ${route.name}`);
      }
    }
  }

  return `${lines.join("\n")}\n`;
}
