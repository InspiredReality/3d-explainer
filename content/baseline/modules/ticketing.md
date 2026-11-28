---
id: ticketing
kind: module
version: 1
title: Sending work to be fixed
vars:
  ticketTool: Jira
  assignTo: the central team
sources:
  - https://help.nucleussec.com/docs/external-tickets.md
  - https://help.nucleussec.com/docs/ticketing-rules.md
  - https://help.nucleussec.com/docs/jira-ticketing-integration.md
verified: false
steps:
  - id: group-findings
    scene: { node: ticket, action: highlight, label: "Group findings" }
  - id: create-ticket
    scene: { node: ticket, action: flow, label: "{{ticketTool}} ticket" }
    quiz:
      question: Who is each ticket assigned to?
      options: ["{{assignTo}}", "Nobody"]
      answer: 0
---

## Group findings {#group-findings}

Related findings are grouped so one ticket covers one piece of work.

## Create the ticket {#create-ticket}

A {{ticketTool}} ticket is created and assigned to {{assignTo}}.
