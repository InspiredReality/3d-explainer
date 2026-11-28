---
id: scan-intake
kind: module
version: 1
title: Bringing scan data in
vars:
  scanSchedule: daily
sources:
  - https://help.nucleussec.com/docs/data-ingestion.md
  - https://help.nucleussec.com/docs/automation-workflows.md
verified: false
steps:
  - id: connect-scanners
    scene: { node: scanner, action: highlight, label: "Scanners" }
  - id: ingest-results
    scene: { node: intake, action: flow, label: "Ingest {{scanSchedule}}" }
    quiz:
      question: How often does the placeholder baseline ingest scan results?
      options: ["{{scanSchedule}}", "never"]
      answer: 0
  - id: review-import
    scene: { node: intake, action: pulse }
---

## Connect your scanners {#connect-scanners}

Scanners are the source of vulnerability findings. Each one is connected before its results can be brought in.

## Ingest results {#ingest-results}

Scan results flow into the platform on a {{scanSchedule}} schedule (placeholder value).

## Review the import {#review-import}

After an import, check that the expected assets and findings arrived.
