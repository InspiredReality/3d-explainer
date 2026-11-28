---
id: prioritization
kind: module
version: 1
title: Deciding what to fix first (team triage)
vars:
  triageDay: Monday
sources: []
verified: false
steps:
  - id: weekly-triage
    scene: { node: prioritize, action: highlight, label: "Triage: {{triageDay}}" }
  - id: assign-priority
    scene: { node: prioritize, action: pulse }
---

## Weekly triage {#weekly-triage}

The engineering team triages new findings together every {{triageDay}}.

## Assign a priority {#assign-priority}

The team assigns each finding a priority by hand instead of using the baseline ranking.
