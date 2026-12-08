# Diagram and steps cards build in step with their comment, beat by beat

A diagram or steps card has one comment, and it builds evenly up to 60% of the card while the voice explains the parts
in its own order and pace. Nothing ties the voice to what appears. The diagram also builds in screen order, so a
participant's label can show long after its box.

**Now:** a diagram or steps card can take `beats`, one sentence each. Each beat is spoken as its own step while the
card shows the part it names; the card stays until the last beat is spoken. A diagram builds in its source's order,
and a part's box and label appear together. A card without beats builds as before.

```ts
await card.diagram({ title: "Who talks to whom", diagram: `sequenceDiagram …`, beats: [
  { through: 7,  say: "AiCA sends the browser to Keycloak." },
  { through: 10, say: "Keycloak checks the password against LDAP and returns a one-time code." },
] });
await card.steps({ title: "On the way to production", steps: ["Export", "Wait for Keycloak", "Cut-over"], beats: [
  "First, the export and a guide for the client's Keycloak.",
  "Then the services wait until Keycloak is ready.",
  "Last, the production config and the cut-over.",
] });
```

Out of scope: beats on code, terminal and table cards (a follow-up if wanted).
