---
id: code-scanning
kind: extension
target: scan-intake
sources: []
verified: false
steps:
  - id: import-code-scans
    after: connect-scanners
    scene: { node: scanner, action: flow, label: "Code scans" }
---

## Bring in code scan results {#import-code-scans}

Results from source code scanning are brought in alongside infrastructure and cloud scans.
