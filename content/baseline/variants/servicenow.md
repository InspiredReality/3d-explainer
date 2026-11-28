---
id: servicenow
kind: extension
target: ticketing
sources:
  - https://help.nucleussec.com/docs/servicenow-app.md
verified: false
steps:
  - id: map-servicenow-fields
    after: group-findings
    scene: { node: ticket, action: pulse, label: "Map to {{ticketTool}}" }
---

## Map fields to ServiceNow {#map-servicenow-fields}

Ticket fields are mapped to the matching {{ticketTool}} fields before tickets are created.
