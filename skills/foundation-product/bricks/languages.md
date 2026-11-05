# Languages

Part of `foundation-product`: read when the brief reaches this domain. The product half is asked in the brief,
with no library or tool; the implementation half is read later by the stack brick.

## The product question

In which languages does the app launch, which come later, and who translates — the interface and the content?

## What to look for in the sources

- **The mockup**: its language, a language picker, texts in several languages.
- **The documents**: the markets, the countries, the audience.

## The usual forms

| Form | When it fits |
|---|---|
| **One language, texts extracted** | One market now, maybe more later: costs almost nothing |
| **Two languages** (e.g. French and English) | A second market known from the start |
| **The phone's language, with a choice in the settings** | Several markets |
| **Content translated too** | The content itself is the product (articles, programmes) |

## The recommendation

**Every text extracted from the first screen**, even with one language (seven of the studio's eight mobile
apps, 2026-11-02): adding a language later is then a translation, not a rewrite. The phone's language by
default.

For a French audience, the interface and the terms are in French (French law, to confirm per project).

## The implementation

Read by the stack brick, never asked in the brief. `easy_localization` in the app.

## What gets written

One line in `.jarvis/product.md` under « Domains »: the languages at launch and later, and where it came from.
