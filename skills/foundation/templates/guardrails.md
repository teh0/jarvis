# Guardrails

<!-- What no agent does on this project, the one that releases included. Each line: the rule,
then why. Only what could hurt production or other people's work; style belongs to
`architecture.md`. The studio's guardrails (production first, backward compatibility, data, nothing
leaves without a person, no secret) already hold for every project: don't repeat them, only what
is this project's own. This comment is for the writer: don't copy it. -->

- Never <action>. <Why, in one sentence: what breaks, for whom.>
- Only <step> may <action>. <Why.>

<!-- Examples:
- Never run a migration or deploy to production unless the ticket asks. Production data is live.
- Never commit a rewritten lockfile (`pubspec.lock`, `package-lock.json`) unless the ticket asks.
  A newer local tool rewrites it and breaks CI and other machines.
- Only the release changes the version number.
-->
