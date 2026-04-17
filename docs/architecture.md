# Architecture

`packages/core` owns the framework-agnostic profile schema, audit target schema, normalized finding types, scoring rules, remediation generation, and artifact generators.

`packages/collectors` owns live-site collection and local repo inspection:

- HTML extraction into normalized page snapshots
- `robots.txt`, `sitemap.xml`, and `llms.txt` discovery
- framework detection for generic, Next.js, Astro, and static sites

`packages/connectors` owns authenticated external signal ingestion:

- Google Search Console normalization
- GA4 normalization

`apps/mcp-server` is the orchestration boundary. It validates inputs, calls collectors and connectors, then passes normalized evidence into `packages/core` for scoring and remediation.

`skills/seo-geo-mcp` is the source-of-truth skill copied into global skill storage by install scripts.

Repository-level instruction packages are also checked in for common editor and agent ecosystems:

- `AGENTS.md`
- `CLAUDE.md`
- `.github/copilot-instructions.md`
- `.cursor/rules/seo-geo-mcp.mdc`
- `.continue/rules/seo-geo-mcp.md`

The packaging wrappers copy the Cursor and Copilot source files into `dist/instructions/` with their expected folder shapes so the generated bundle can be published without rewriting the sources.
