# Contributing

## Scope

This repository is a shared SEO/GEO utility. Changes should preserve the
generic package surface unless a breaking release is intentional.

## Before You Open a PR

- Run `pnpm test`
- Run `pnpm typecheck`
- Update tests for any behavior change
- Avoid reintroducing product-specific fixtures or examples

## Code Layout

- `packages/core` contains the schema and generators
- `apps/mcp-server` contains the MCP transport and tool handlers
- `skills/seo-geo-mcp` contains the OpenCode skill source

## Change Guidelines

- Add new profile fields in `packages/core/src/site-profile.ts`
- Keep generated outputs deterministic
- Prefer small, focused changes that preserve backwards compatibility
- If you change a public artifact shape, update the README and tests in the same PR

## Releases

This repo publishes `@deonsa/seo-geo-core` and `@deonsa/seo-geo-mcp-server`.
If you change the core API, bump the package version and verify downstream
consumers still work with the updated release.

