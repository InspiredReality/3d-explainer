---
id: change-approval
kind: extension
target: ticketing
sources: []
verified: false
steps:
  - id: approve-change
    after: create-ticket
    scene: { node: approval, action: highlight, label: "Change approval" }
---

## Approve the change {#approve-change}

A change approver reviews the ticket before remediation starts.
