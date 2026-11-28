---
id: internet-facing
kind: extension
target: prioritization
sources: []
verified: false
steps:
  - id: boost-internet-facing
    after: review-risk
    scene: { node: prioritize, action: highlight, label: "Internet-facing first" }
---

## Put internet-facing assets first {#boost-internet-facing}

Findings on internet-facing assets are moved to the front of the queue.
