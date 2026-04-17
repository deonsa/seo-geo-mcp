# Tool Contracts

Backward-compatible generation tools:

- `site_profile_validate`
- `robots_generate`
- `sitemap_generate`
- `llms_txt_generate`

Audit and remediation tools:

- `audit_target_validate`
- `site_discover`
- `page_audit`
- `site_audit`
- `repo_audit`
- `search_console_fetch`
- `analytics_fetch`
- `remediation_plan_generate`

Contract shape:

- validation tools return `ok`, normalized output, and validation errors when applicable
- discovery and fetch tools return structured evidence payloads
- audit tools return `findings`, `scorecard`, collected evidence, and connector signals
- remediation tools return prioritized actions plus generated artifacts/specs
