---
id: remediation-sla
kind: module
version: 1
title: Remediation deadlines
vars:
  criticalDays: 15
  highDays: 30
sources:
  - https://help.nucleussec.com/docs/sla-management.md
verified: false
steps:
  - id: set-deadlines
    scene: { node: sla, action: pulse, label: "Critical: {{criticalDays}}d" }
    quiz:
      question: How many days are allowed for critical findings?
      options: ["{{criticalDays}}", "{{highDays}}"]
      answer: 0
  - id: track-deadlines
    scene: { node: sla, action: highlight, label: "High: {{highDays}}d" }
---

## Set deadlines {#set-deadlines}

Critical findings are due in {{criticalDays}} days. High findings are due in {{highDays}} days.

## Track deadlines {#track-deadlines}

Findings are watched against these deadlines so overdue work is easy to spot.
