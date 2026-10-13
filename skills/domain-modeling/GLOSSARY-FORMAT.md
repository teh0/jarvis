# GLOSSARY.md Format

> Adapted from Matt Pocock (MIT). One file, `.jarvis/glossary.md`: the domains first, then one
> section per domain. It replaces his `GLOSSARY.md` / `GLOSSARY-MAP.md` pair.

## Structure

```md
# Glossary

## Domains

- **Ordering** — receives and tracks customer orders. Lives in `app/lib/features/ordering/`.
- **Billing** — invoices and payments. Lives in `backend/billing/`.

## Relationships

- **Ordering → Billing**: Ordering emits `OrderPlaced`; Billing invoices it.

## Ordering

**Order**:
{One or two sentences: what it IS}
_Avoid_: Purchase, transaction

## Billing

**Invoice**:
A request for payment sent to a customer after delivery.
_Avoid_: Bill, payment request
```

## Rules

- **Be opinionated.** When multiple words exist for the same concept, pick the best one and list the others under `_Avoid_`.
- **Keep definitions tight.** One or two sentences max. Define what it IS, not what it does.
- **Only include terms specific to this project's context.** General programming concepts (timeouts, error types, utility patterns) don't belong even if the project uses them extensively. Before adding a term, ask: is this a concept unique to this context, or a general programming concept? Only the former belongs.
- **Group terms under subheadings** when natural clusters emerge. If all terms belong to a single cohesive area, a flat list is fine.

## Domains

Every term belongs to one domain. A project small enough to have one domain still names it. When the
current topic's domain is unclear, ask. "Relationships" is optional: write it when two domains talk.
