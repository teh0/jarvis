# Attribution

Part of `foundation-product`: read when the brief reaches this domain. The product half is asked in the brief,
with no library or tool; the implementation half is read later by the stack brick.

## The product question

Will the app be advertised, and must we know which campaign each install came from?

## What to look for in the sources

- **The documents**: a launch plan, ads (social networks, search), influencers, a marketing budget, tracked
  links.
- **The mockup**: a tracking permission screen in the onboarding.

## The usual forms

| Form | When it fits | What it costs |
|---|---|---|
| **None** | No paid acquisition planned | Nothing; added later if ads start |
| **Ad networks' own measurement** (social networks) | One or two channels | Each network's tool in the app |
| **A measurement partner** | Several paid channels compared | A tool, and the tracking window below |
| **Tracked links only** | Partners, influencers, e-mails | Links to set up per channel |

## The recommendation

Decide it now even if ads come later: **it changes the onboarding and the legal texts.** What the studio's
apps do most (five of its eight mobile apps, 2026-11-02): a measurement partner, with the tracking window
explained on a screen of the onboarding.

The stores and the law require it: tracking people across apps needs Apple's tracking window (App Store
5.1.2(i)) and consent (CNIL).

## The implementation

Read by the stack brick, never asked in the brief. Adjust (or AppsFlyer), plus the ad networks' SDKs when a
campaign uses them.

## What gets written

One line in `.jarvis/product.md` under « Domains »: the channels planned, and where it came from.
