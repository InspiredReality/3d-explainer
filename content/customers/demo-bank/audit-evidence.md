---
id: audit-evidence
kind: extension
target: ticketing
sources: []
verified: false
steps:
  - id: attach-audit-evidence
    scene: { node: ticket, action: pulse, label: "Audit evidence" }
---

## Attach audit evidence {#attach-audit-evidence}

Each ticket gets evidence attached so auditors can trace the fix.
