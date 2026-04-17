# seo-geo-mcp

`seo-geo-mcp` is a small TypeScript monorepo for generating and validating site SEO/GEO artifacts:

- `robots.txt`
- `sitemap.xml`
- `llms.txt`
- site profile validation

It contains:

- a framework-agnostic core package
- an MCP server that exposes the core as tools
- an OpenCode skill source that points people to the generated outputs instead of hand-writing them

## What This Repo Is For

Use this repo when you want a consistent, schema-driven way to describe a site and generate public discovery files from that description.

The core idea is simple:

1. define a site profile
2. validate and normalize it
3. generate the discovery artifacts from the same source of truth

This keeps site metadata, crawl directives, and `llms.txt` output aligned.

## Packages

### `packages/core`

Framework-agnostic SEO/GEO utilities.

Exports:

- `parseSiteProfile`
- `buildRobotsTxt`
- `buildSitemapXml`
- `buildLlmsTxt`
- `getIndexableRoutes`

This package owns:

- the profile schema
- normalization logic
- artifact generators

### `apps/mcp-server`

An MCP server that exposes the core generators as tools.

Tools:

- `site_profile_validate`
- `robots_generate`
- `sitemap_generate`
- `llms_txt_generate`

### `skills/seo-geo-mcp`

The OpenCode skill source used by the install scripts.

The skill tells agents to validate a profile before generating discovery files and to treat the MCP output as the source of truth.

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
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  parseSiteProfile,
} from "@deonsa/seo-geo-core";

const profile = parseSiteProfile(inputProfile);

const robotsTxt = buildRobotsTxt(profile);
const sitemapXml = buildSitemapXml(profile);
const llmsTxt = buildLlmsTxt(profile);
```

The core validates the input with Zod, normalizes URLs and paths, and fills in defaults such as route priority.

## MCP Tool Flow

The MCP server is designed around the same flow used by the core package:

1. validate a profile
2. generate the artifact you need
3. use the generated output as the published version of that page or file

Typical tool sequence:

1. `site_profile_validate`
2. `robots_generate`
3. `sitemap_generate`
4. `llms_txt_generate`

## Profile Shape

At a high level, a site profile contains:

- `site`: name, base URL, locale, title settings, description, keywords
- `organization`: optional organization metadata
- `search`: optional search configuration
- `routes`: the pages and content types that should feed discovery output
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
├── apps/mcp-server       # MCP transport and tool handlers
├── packages/core         # Schema + generators
├── skills/seo-geo-mcp    # Skill source copied by install scripts
├── scripts               # OpenCode install/uninstall helpers
└── docs                  # Architecture notes and tool contracts
```

## Scripts

From the repo root:

- `pnpm build` - build all workspace packages
- `pnpm test` - run the full test suite
- `pnpm lint` - run TypeScript checks for all packages
- `pnpm typecheck` - alias for workspace type checking
- `pnpm dev:mcp` - run the MCP server in watch mode
- `pnpm install:opencode` - install the skill and register the MCP server in OpenCode
- `pnpm uninstall:opencode` - remove the skill and unregister the MCP server from OpenCode

## Publishing and Consumption

The core package is published as `@deonsa/seo-geo-core`.
The MCP server package is `@deonsa/seo-geo-mcp-server`.

Downstream apps should depend on the core package and feed it their own site profile data.
The repo does not ship product-specific fixtures anymore; it is intended as a general utility that can be reused across sites.

## Contributor Notes

- Keep the package surface stable unless you are deliberately planning a breaking release.
- Add new profile fields in `packages/core/src/site-profile.ts` first, then cover them with tests.
- Update the MCP tool handlers in `apps/mcp-server/src/tools/generate.ts` when generator behavior changes.
- Treat the skill source as documentation for usage behavior, not as product-specific logic.

## Tests

The repo uses Vitest for unit coverage across:

- profile parsing and normalization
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
