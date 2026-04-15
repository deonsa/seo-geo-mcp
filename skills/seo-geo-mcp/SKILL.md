---
name: seo-geo-mcp
description: Use when working on SEO, GEO, AI search optimization, llms.txt, metadata, schema, robots.txt, sitemap generation, or site/page auditing
---

# SEO GEO MCP

## Overview

Use the installed SEO/GEO MCP tools before hand-writing outputs. The MCP is the source of truth for site profile validation, robots, sitemap, and `llms.txt` generation.

## When to Use

- generating `robots.txt`
- generating `sitemap.xml`
- generating `llms.txt`
- validating a site SEO/GEO profile
- auditing or reviewing public-site discovery output

## Workflow

1. Validate the profile with `site_profile_validate`.
2. Generate the needed artifact with the matching MCP tool.
3. Summarize warnings and next actions.

## Tools

- `site_profile_validate`
- `robots_generate`
- `sitemap_generate`
- `llms_txt_generate`

## Rule

Do not improvise these generated artifacts if the MCP can produce them.
