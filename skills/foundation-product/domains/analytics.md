# Analytics

Part of `foundation-product`: read when the brief reaches this domain. The product half is asked in the brief,
with no library or tool; the implementation half is read later by the stack brick.

## The product question

Which questions do we want to answer about how the app is used — and therefore which events must be
recorded from the first release?

## What to look for in the sources

- **The documents**: goals, success figures (retention, conversion, a target per month), a client's KPI.
- **The mockup**: the funnels it implies — the onboarding's screens, the paywall, the key action.

## The usual forms

| Question | The events it needs |
|---|---|
| **Does the onboarding work?** | each onboarding screen seen and left, its end reached |
| **Who pays?** | paywall shown, trial started, purchase, cancellation |
| **Do people come back?** | sessions per day and per week, the key action repeated |
| **Which features are used?** | one event per key feature |
| **Where do people get stuck?** | session replays, errors shown to the person |

## The recommendation

From the first release: **the onboarding funnel, the paywall's conversion and the return of users**, plus one
event per key feature named in the brief. Each event named in the product's words.

The law and the stores require it: consent before any tracking that isn't exempted anonymous audience
measurement (CNIL); every collection declared in the store's privacy section (App Store 5.1.1(ii)).

## The implementation

Read by the stack brick, never asked in the brief. PostHog (seven of the studio's eight mobile apps,
2026-11-02).

## What gets written

One line in `.jarvis/product.md` under « Domains »: the questions, and where they came from. The detail in
`.jarvis/product/analytics.md`: the events, each with the question it answers.
