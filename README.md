# seo-geo-mcp

`seo-geo-mcp` is a TypeScript monorepo for auditing, generating, and remediating SEO/GEO site signals:

- live site discovery and page extraction
- local repo inspection for framework-specific SEO/GEO implementation
- Google Search Console and GA4 signal ingestion
- shared audit findings, scoring, and remediation planning
- `robots.txt`, `sitemap.xml`, and `llms.txt` generation from a site profile

It contains:

- a framework-agnostic core package
- an MCP server that exposes the core as tools
- editor and agent instruction packages for OpenCode, Claude Code, Cursor, Continue, and GitHub Copilot

## What This Repo Is For

Use this repo when you want one MCP and one shared core to:

1. inspect a deployed site
2. inspect the source repo
3. enrich the audit with external search/analytics signals
4. generate fix-ready artifacts and implementation guidance

The core still supports schema-driven generation, but the repo is now organized around an audit pipeline:

1. collect evidence
2. evaluate it with shared SEO/GEO rules
3. return structured findings, scores, and remediation outputs

## Packages

### `packages/core`

Framework-agnostic SEO/GEO schemas, rules, generators, and remediation utilities.

Exports:

- `parseSiteProfile`
- `parseAuditTarget`
- `runPageAudit`
- `runRepoAudit`
- `runSiteAudit`
- `generateRemediationPlan`
- `buildRobotsTxt`
- `buildSitemapXml`
- `buildLlmsTxt`
- `getIndexableRoutes`

This package owns:

- the profile schema
- the audit target schema
- normalized finding and score types
- rule evaluation and scoring
- normalization logic
- artifact generators

### `packages/collectors`

Collectors for:

- live crawl and artifact discovery
- HTML metadata extraction into normalized page snapshots
- repo inspection and framework detection

### `packages/connectors`

Google data connectors for:

- Search Console page/query signals
- GA4 landing-page signals

### `apps/mcp-server`

An MCP server that orchestrates collectors, connectors, and the shared core rules.

Tools:

- `site_profile_validate`
- `audit_target_validate`
- `site_discover`
- `page_audit`
- `site_audit`
- `repo_audit`
- `search_console_fetch`
- `analytics_fetch`
- `remediation_plan_generate`
- `robots_generate`
- `sitemap_generate`
- `llms_txt_generate`

### `skills/seo-geo-mcp`

The canonical skill source used by the install scripts.

The skill tells agents to validate a profile before generating discovery files and to treat the MCP output as the source of truth.

### Editor and Platform Packages

This repo also includes checked-in instruction packages for common editor and agent ecosystems:

- `AGENTS.md`
- `CLAUDE.md`
- `.github/copilot-instructions.md`
- `.cursor/rules/seo-geo-mcp.mdc`
- `.continue/rules/seo-geo-mcp.md`

For packaging or publishing, the `install:cursor` and `install:copilot` scripts copy the source instruction files into `dist/instructions/` while preserving their expected folder shapes.

## Quick Start

### Install

```bash
pnpm install
```

### Run tests

```bash
pnpm test
```

### Typecheck

```bash
pnpm typecheck
```

### Build

```bash
pnpm build
```

### Run the MCP server locally

```bash
pnpm dev:mcp
```

## Using the Core Package

```ts
import {
  generateRemediationPlan,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  parseAuditTarget,
  parseSiteProfile,
  runSiteAudit,
} from "@deonsa/seo-geo-core";

const profile = parseSiteProfile(inputProfile);
const target = parseAuditTarget({
  baseUrl: "https://example.com",
  desiredProfile: inputProfile,
});

const robotsTxt = buildRobotsTxt(profile);
const sitemapXml = buildSitemapXml(profile);
const llmsTxt = buildLlmsTxt(profile);
const audit = runSiteAudit({ target, pages: [] });
const remediation = generateRemediationPlan({ target, findings: audit.findings });
```

The core validates inputs with Zod, normalizes URLs and paths, scores findings by category, and can emit generated artifacts from the desired profile.

## MCP Tool Flow

The MCP server is designed around this flow:

1. validate an audit target or site profile
2. discover pages/artifacts from a live site
3. inspect the repo
4. fetch external signals
5. run the combined audit
6. generate remediation outputs

Typical tool sequence:

1. `audit_target_validate`
2. `site_discover`
3. `repo_audit`
4. `site_audit`
5. `remediation_plan_generate`

## Profile Shape

At a high level, a site profile contains:

- `site`: name, base URL, locale, metadata defaults, alternates, schema defaults, content sections, template groups
- `organization`: optional organization metadata
- `search`: optional search configuration
- `routes`: the pages and content types that should feed discovery output plus route-level alternates, social metadata, schema intent, template assignment, and content grouping
- `robots`: robots directives and extra sitemap URLs
- `llms`: summary, notes, and grouped route sections for `llms.txt`

Important behavior:

- `baseUrl` is normalized to remove a trailing slash
- route paths are normalized to remove trailing slashes
- route priority is inferred when it is omitted
- `robots.txt` always includes the primary sitemap URL
- `llms.txt` can emit a standard or full listing

## Repository Layout

```text
.
├── apps/mcp-server       # MCP transport and orchestration layer
├── packages/core         # Schema + rules + generators + remediation
├── packages/collectors   # Crawl, parsing, and repo inspection
├── packages/connectors   # External signal ingestion
├── skills/seo-geo-mcp    # Skill source copied by install scripts
├── scripts               # Skill install/uninstall helpers
└── docs                  # Architecture notes and tool contracts
```

## Scripts

From the repo root:

- `pnpm build` - build all workspace packages
- `pnpm test` - run the full test suite
- `pnpm lint` - run TypeScript checks for all packages
- `pnpm typecheck` - alias for workspace type checking
- `pnpm dev:mcp` - run the MCP server in watch mode
- `pnpm install:agents` - install the skill into `~/.agents/skills`
- `pnpm install:claude` - install the skill into `~/.claude/skills`
- `pnpm install:opencode` - install the skill into OpenCode-compatible locations and register the MCP server
- `pnpm install:all` - install every supported global skill location
- `pnpm install:cursor` - package the Cursor rule into `dist/instructions/cursor/.cursor/rules/seo-geo-mcp.mdc`
- `pnpm install:copilot` - package the Copilot instructions into `dist/instructions/copilot/.github/copilot-instructions.md`
- `pnpm uninstall:agents` - remove the `~/.agents/skills` copy
- `pnpm uninstall:claude` - remove the `~/.claude/skills` copy
- `pnpm uninstall:opencode` - remove the OpenCode-compatible copies and unregister the MCP server
- `pnpm uninstall:all` - remove every supported global skill location

## Publishing and Consumption

The core package is published as `@deonsa/seo-geo-core`.
The MCP server package is `@deonsa/seo-geo-mcp-server`.

Downstream apps should depend on the core package and feed it their own site profile data.
The repo does not ship product-specific fixtures anymore; it is intended as a general utility that can be reused across sites.

## Contributor Notes

- Keep the package surface stable unless you are deliberately planning a breaking release.
- Add new profile fields in `packages/core/src/site-profile.ts` first, then cover them with tests.
- Update `apps/mcp-server/src/tools/audit.ts` and `apps/mcp-server/src/tools/generate.ts` when contracts change.
- Treat the skill source as documentation for usage behavior, not as product-specific logic.

## Tests

The repo uses Vitest for unit coverage across:

- profile parsing and normalization
- audit target parsing, findings, scoring, and remediation planning
- HTML extraction, crawl behavior, and repo detection
- Search Console and GA4 signal normalization
- `robots.txt` generation
- `sitemap.xml` generation
- `llms.txt` generation
- MCP tool handler behavior

Run the full suite with:

```bash
pnpm test
```

## Related Docs

- [Architecture](./docs/architecture.md)
- [Tool Contracts](./docs/tool-contracts.md)
- [Contributing](./CONTRIBUTING.md)
- [License](./LICENSE)
