import type { FileMap } from './parser';

/** Small in-memory content set for unit tests. Not the demo content. */
export function fixtureFiles(): FileMap {
  return {
    'baseline/manifest.json': JSON.stringify({ baselineVersion: 1, modules: ['alpha', 'beta'] }),
    'baseline/questionnaire.json': JSON.stringify({
      version: 1,
      questions: [
        { id: 'flag', type: 'boolean', label: 'Flag?', default: false },
        { id: 'flag2', type: 'boolean', label: 'Flag 2?', default: false },
        { id: 'tool', type: 'single', label: 'Tool?', options: ['a', 'b'], default: 'a' },
        { id: 'kinds', type: 'multi', label: 'Kinds?', options: ['x', 'y'], default: ['x'] },
      ],
    }),
    'baseline/rules.json': JSON.stringify({ rules: [] }),
    'baseline/modules/alpha.md': `---
id: alpha
kind: module
version: 2
title: Alpha
vars:
  days: 10
sources: []
verified: false
steps:
  - id: one
    scene: { node: sla, action: pulse, label: "{{days}} days" }
    quiz:
      question: How many days?
      options: ["{{days}}", "99"]
      answer: 0
  - id: two
---

## First {#one}

Due in {{days}} days.

## Second {#two}

Done.
`,
    'baseline/modules/beta.md': `---
id: beta
kind: module
version: 1
title: Beta
vars:
  who: the team
sources: []
verified: false
steps:
  - id: only
---

## Only {#only}

Owned by {{who}}.
`,
    'baseline/variants/ext-a.md': `---
id: ext-a
kind: extension
target: alpha
sources: []
verified: false
steps:
  - id: extra
    after: one
---

## Extra {#extra}

Extra step.
`,
    'baseline/variants/ext-b.md': `---
id: ext-b
kind: extension
target: alpha
sources: []
verified: false
steps:
  - id: tail
    after: nowhere
---

## Tail {#tail}

Tail step.
`,
    'customers/c1/profile.json': JSON.stringify({ id: 'c1', name: 'C1', baselineVersion: 1, answers: {}, changes: [] }),
    'customers/c1/replace-alpha.md': `---
id: alpha
kind: module
version: 1
title: Alpha custom
vars:
  days: 3
sources: []
verified: false
steps:
  - id: custom
---

## Custom {#custom}

Custom flow, {{days}} days.
`,
    'customers/c1/ext.md': `---
id: c1-ext
kind: extension
target: alpha
sources: []
verified: false
steps:
  - id: audit
---

## Audit {#audit}

Audit.
`,
  };
}
