# Utility pages

Part of `foundation-product`: read when the brief reaches this domain. The product half is asked in the brief,
with no library or tool; the implementation half is read later by the stack brick.

## The product question

What does a person see when we must stop them: a version too old, maintenance, no network, an error?

## What to look for in the sources

- **The mockup**: an update screen, a maintenance screen, an offline or error state.
- **The documents**: availability promises, planned maintenance, old versions to retire.

## The usual forms

| Page | When it shows |
|---|---|
| **Update required** | The version is below the minimum supported: blocks, with a link to the store |
| **Update suggested** | A newer version exists: can be dismissed |
| **Maintenance** | The service is down on purpose: a message, a time to come back |
| **No network** | What still works offline, and a retry |
| **Error** | Something failed: what happened and an action, never a dead end |

## The recommendation

**All five from the first release**, driven by the remote config (the minimum version, maintenance on or
off): they are cheap to build early and impossible to ship once the old versions are out (an app that can't be
told to update can't be fixed).

## The implementation

Read by the stack brick, never asked in the brief. Built by the studio in the app, driven by the remote config
domain's settings.

## What gets written

One line in `.jarvis/product.md` under « Domains »: the pages kept, and where it came from.
