# CLAUDE.md

Customer-adaptive 3D training demo. Standalone repo, to be moved into an existing React app later.

## Rules

- No real customer data, secrets or API keys. Do not deploy anywhere public.
- Do not copy Nucleus UI, logos or brand assets. Any UI mock is generic and labeled "Illustrative mock, not product UI".
- Do not invent product behavior. Docs index: https://help.nucleussec.com/llms.txt (links to `.md` pages). If it can't be reached, say so, use placeholders and list what is needed. Do not fill gaps from memory.
- Every module/extension has `sources` and `verified`. Set `verified: true` only if every claim is supported by a listed source. Otherwise the UI shows "Placeholder, unverified".
- All numbers and best practices in the samples are made-up placeholders.
- Keep `core/` free of React, DOM and fs. Keep all Three.js code in `packages/training/src/scene/`.
- Components get data via props. No router, global store or global CSS. CSS modules only. Respect reduced motion, keyboard use and visible focus.

## Content conventions

- Paths in JSON are relative to `content/`.
- Steps: `## Title {#step-id}` headings, and front matter `steps` lists the same ids (mismatch is an error). Ids are lowercase letters, digits and dashes.
- `{{name}}` interpolates a module variable, and an unknown variable is an error.
- Allowed scene `node`: scanner, intake, prioritize, sla, ticket, approval. `action`: highlight, pulse, flow.
- Extension `after` missing means append. An unknown `after` means append plus a `missing-anchor` warning.
- Customer `replace`/`extend` carry `baseVersion`. Bump a module `version` when its steps change.
- Resolver output must stay deterministic (no timestamps) and must never silently drop invalid content. Errors carry the file path.

## Commands

`npm test`, `npm run typecheck`, `npm run build`, `npm run resolve`, `npm run e2e`.
Before calling work done: typecheck, tests and build pass, and the playground has been checked in a headless browser.
