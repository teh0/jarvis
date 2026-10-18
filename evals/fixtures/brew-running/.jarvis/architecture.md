# Architecture

One part: a web app served by Node's own `http` (`src/web/server.js`), plain JavaScript modules in
the browser, no framework, no build. Decided with the person on 2026-10-17.

## Layers

`src/<domain>/domain/` (rules, imports nothing outside `domain/`), `src/<domain>/application/`
(use cases, imports `domain/`), `src/web/` (pages and the server, imports `application/`).
Storage: the browser's `localStorage`, behind a port in `application/`.

## Tests

Node's own runner (`node --test`), a test per use case in `test/`.

## Model domain

À compléter: the first feature fills `src/timer/`.
