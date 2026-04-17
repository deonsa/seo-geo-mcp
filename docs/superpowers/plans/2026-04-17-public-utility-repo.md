# Public Utility Repo Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert `seo-geo-mcp` into a public, brand-neutral utility repo while keeping the published package API stable for existing consumers.

**Architecture:** Keep the runtime generators, schema, and MCP tool names intact. Remove brand-specific fixtures and docs, replace them with generic in-repo sample data, and update the two consumer repos only at the package-manifest boundary so they continue to consume the same shared API.

**Tech Stack:** TypeScript, Vitest, Node.js, pnpm, npm package manifests.

---

## Chunk 1: Publicize and neutralize `seo-geo-mcp`

**Files:**
- Modify: `README.md`
- Modify: `packages/core/README.md`
- Modify: `docs/architecture.md`
- Modify: `packages/core/package.json`
- Modify: `packages/core/tests/site-profile.test.ts`
- Modify: `packages/core/tests/llms.test.ts`
- Modify: `packages/core/tests/discovery.test.ts`
- Modify: `apps/mcp-server/tests/tools.test.ts`
- Delete: legacy brand-specific example fixtures

- [ ] **Step 1: Replace the example fixtures with inline generic profiles in tests**
- [ ] **Step 2: Update README and architecture docs to remove brand-specific wording**
- [ ] **Step 3: Bump the core package version for the public release**
- [ ] **Step 4: Delete the example fixtures directory contents**
- [ ] **Step 5: Run `pnpm -r test` and `pnpm -r typecheck` in this repo**

## Chunk 2: Keep consumer repos on the stable package surface

**Files:**
- Modify: consumer package manifests for the two downstream sites

- [ ] **Step 1: Relax the core package dependency range in both consumers**
- [ ] **Step 2: Verify the consumer manifests still point at `@deonsa/seo-geo-core`**
- [ ] **Step 3: Run targeted dependency-sensitive checks in both repos**
