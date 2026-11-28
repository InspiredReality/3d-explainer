---
id: prioritization
kind: module
version: 2
title: Deciding what to fix first
vars:
  riskThreshold: 700
sources:
  - https://help.nucleussec.com/docs/prioritize.md
  - https://help.nucleussec.com/docs/prioritize-1.md
verified: false
steps:
  - id: review-risk
    scene: { node: prioritize, action: highlight, label: "Risk score" }
  - id: rank-findings
    scene: { node: prioritize, action: pulse, label: "Focus: score {{riskThreshold}}+" }
    quiz:
      question: Which findings does the placeholder baseline look at first?
      options: ["Score {{riskThreshold}} and above", "Everything equally"]
      answer: 0
---

## Review risk, not just severity {#review-risk}

Raw severity alone is not enough. Risk context helps separate what matters from noise.

## Rank the findings {#rank-findings}

Start with findings at or above a score of {{riskThreshold}} (placeholder threshold).
