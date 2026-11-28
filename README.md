# Customer-adaptive training demo

React components that play interactive 3D how-to lessons about vulnerability management. Each customer starts from a shared baseline, adapted by questionnaire answers and customer-specific changes.

Temporary standalone repo. All customers, numbers and best practices are fictional placeholders. Not product UI, and no Nucleus branding or assets are used. Nothing is deployed anywhere.

## Setup

```bash
npm install
npm run dev        # playground at http://localhost:5173
npm run resolve    # writes generated/<id>/workflow.json
npm test           # unit + component tests (vitest)
npm run build      # typecheck + production build
npm run e2e        # Playwright smoke test (see note below)
```

E2E uses Playwright's Chromium. Run `npx playwright install chromium`, or point `PLAYWRIGHT_CHROMIUM_PATH` at an existing Chromium binary.

## Layout

| Path | What |
| --- | --- |
| `packages/training/src/core` | Schemas, parser, `resolve()`. No React, DOM or fs. |
| `packages/training/src/repository` | `ContentRepository` + bundled (Vite) and Node (fs) versions |
| `packages/training/src/components` | `LessonPlayer`, `Questionnaire`, `WorkflowDiff`, `WarningList` |
| `packages/training/src/scene` | All Three.js code (lazy-loaded) |
| `content/` | Baseline, rules, questionnaire, customers |
| `apps/playground` | Demo app |

Public API is `packages/training/src/index.ts`. Components take data through props and use CSS modules, with no router, store or global CSS. `react` and `react-dom` are peer dependencies.

## Add a customer

1. Create `content/customers/<id>/profile.json` (copy `demo-bank`). `answers` use the question ids in `baseline/questionnaire.json`.
2. Add `changes`: `set` (variables), `extend` (add steps) or `replace` (swap a whole module). Give each a `why`. For `extend` and `replace` add `baseVersion` so staleness is detected.
3. Put any referenced `.md` files in the same folder. Paths in JSON are relative to `content/`.
4. `npm run resolve` to check. It exits non-zero on errors.

## Add a module or extension

- Module: `content/baseline/modules/<id>.md`, then add the id to `baseline/manifest.json`. Each step is `## Title {#step-id}`, and front matter lists the same ids with a `scene` (`node`: scanner, intake, prioritize, sla, ticket, approval; `action`: highlight, pulse, flow). `{{name}}` inserts a variable, and an unknown variable is an error.
- Extension: `content/baseline/variants/<id>.md` with `kind: extension`, `target`, and steps with an optional `after`. Hook it up with a rule in `baseline/rules.json`.
- A new `node` needs a station shape in `scene/PipelineScene.tsx`, a label in `src/stations.ts` and an entry in `NODE_IDS`.

## Resolver rules (short)

Layers: baseline, rules (matched against answers), customer changes. Highest `replace` wins. Lower-layer `extend`s are dropped with `dropped-extension`. `set` goes in layer order. Same-layer collisions are resolved by rule `priority` with a `conflict` warning, and equal priority (or any customer collision) is an error. A customer change with an old `baseVersion` gives `stale-change` and is still applied. A profile on a different baseline gives `baseline-mismatch`. Output has no timestamps.

## 5-minute demo script

1. **Baseline (0:00).** Open the playground on Baseline. Press *Presentation mode*; the 3D pipeline plays the four modules. Point at the "Placeholder, unverified" badge. *Show 2D view* is the fallback.
2. **Live change (1:30).** Pause. Tick "Are any assets in PCI scope?". The right panel shows `criticalDays 15 → 7` and why. Tick "Do fixes need change approval?". An approval gate station appears in the scene. Press Reset.
3. **Demo Bank (2:30).** Select it. Step to the ticketing module: ServiceNow mapping, approval and audit-evidence steps. The right panel lists each with its reason (rule vs customer change).
4. **Demo SaaS (3:30).** Select it. Asset owner gets the tickets, `highDays` is 21, and prioritization is the customer's own triage.
5. **Warnings (4:15).** Show `stale-change` (customer file written for prioritization v1, baseline is v2) and `dropped-extension` (the internet-facing rule was overridden by the replacement).
6. **Custom (4:45).** Pick Custom: your answers, no customer changes.

## Known limitations

- Content is placeholder and unverified (see below). No claim here is a statement of product behavior.
- The playground previews edits in memory only; nothing is written to files.
- 3D needs WebGL. Without it, or if the scene throws, the 2D diagram is shown.
- Labels in 3D are canvas-texture sprites, not selectable text. The step text and caption are the accessible version.
- The Three.js bundle is large (~250 kB gzip), loaded only when the 3D view is used.
- Tested in headless Chromium only (software GL).

## When we get the Nucleus repo, check

- React version (this uses 19 with `@react-three/fiber` 9 and drei 10; for React 18 use fiber 8 and drei 9, all 3D code is in `src/scene/`)
- Build tool (Vite-only pieces: `repository/bundled.ts` and CSS modules)
- Styling system and how to map the `--training-*` CSS variables onto it
- Component library and which controls could replace ours
- Auth and how customer content would be scoped
- Hosting and how content is delivered (a database-backed `ContentRepository` would replace the file ones)
- Which real components could replace the generic diagram

## Unverified or placeholder items

- Every module and extension has `verified: false`. All numbers (SLA days, risk threshold, scan schedule, triage day) are made up.
- `sources` lists the Nucleus help pages consulted: data ingestion, SLA management, prioritize, external tickets, ServiceNow (Basic and App), automation workflows. Some pages are marked stale by the docs themselves. The SLA page is only a video. I found no page on change approval. `ticketing-rules` and `jira-ticketing-integration` were downloaded but not read.
- Extensions and customer files have `sources: []`.
- Questionnaire wording, rules, step text and quiz answers are illustrative.
- Customers are fictional.
