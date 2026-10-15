# Architecture

One part, for now: `api/`, a Node.js HTTP API in TypeScript, no web framework (Node's own `http`).
Decided with Theo on 2026-10-15.

## Layers

Each domain is filed in four layers, in `api/src/<domain>/`:

- `domain/` — entities and rules, plain TypeScript; imports nothing but other `domain/` files.
- `application/` — use cases; imports `domain/` only. Ports (interfaces) to the outside live here.
- `infrastructure/` — adapters implementing the ports (storage); imports `domain/` and `application/`.
- `http/` — routes; imports `application/` (and `infrastructure/` only in the composition root,
  `api/src/main.ts`).

Storage: in memory for now, behind a port; a real database comes with a ticket.

## Tests

Node's own runner (`node --test`), TypeScript run with `tsx`; a test next to each layer's file.

## Model domain

À compléter: the foundation feature laid by the scaffold.
