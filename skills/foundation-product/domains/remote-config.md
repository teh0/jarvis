# Remote config

Part of `foundation-product`: read when the brief reaches this domain. The product half is asked in the brief,
with no library or tool; the implementation half is read later by the stack brick.

## The product question

What do we want to change without publishing a new version?

## What to look for in the sources

- **The documents**: texts or prices the client wants to edit, features to switch on by country or date,
  seasonal content.
- **The mockup**: banners, promotions, content that clearly changes often.

## The usual forms

| Form | When it fits |
|---|---|
| **Texts and visuals** | Banners, promotions, wording tested |
| **Switching a feature on or off** | A launch by stages, an emergency switch |
| **Parameters** | Prices shown, an order, a limit |
| **Targeted** by version or country | Several markets, old versions to handle |

## The recommendation

**A few switches from the first release**: the minimum supported version and maintenance (they drive the
utility pages), plus whatever the client wants to edit, read at launch with a safe default when offline.

The stores require it: no new feature downloaded that escapes review (App Store 2.3.1, 2.5.2).

## The implementation

Read by the stack brick, never asked in the brief. A settings table in the project's database, edited from
its back-office (seven of the studio's eight mobile apps, 2026-11-02).

## What gets written

One line in `.jarvis/product.md` under « Domains »: what can change remotely, and where it came from.
