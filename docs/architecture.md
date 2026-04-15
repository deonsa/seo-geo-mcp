# Architecture

`packages/core` owns the framework-agnostic profile schema and generators.

`apps/mcp-server` exposes the core through MCP tools.

`skills/seo-geo-mcp` is the source-of-truth skill copied into global OpenCode skill storage by install scripts.
