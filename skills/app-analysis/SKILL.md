---
name: app-analysis
description: Use when the person launches `@app-analysis`, or `@copycat` reaches an app — an existing app, given by its store link, walked on the person's iPhone and analysed for the studio's catalogue of onboardings and paywalls.
---

# Analyse an app

What an existing app proves people want, and how it turns a first launch into a subscription — seen on the real app,
never guessed from its store page.

## The flow

`flow.yaml` beside this file, walked with `jarvis:flow`. A step whose `when` fails: passed, with why.

| Step | What it does |
|---|---|
| `store` | Apple's lookup (`https://itunes.apple.com/lookup?id=<id>&country=fr`): name, bundle id, price, rating and count, category, version, description, store screenshots. Never scraped. |
| `market` | Its reviews (the store's RSS of recent reviews, `research` for the rest): what people praise, what annoys them, what they miss, what they find too expensive. Its promise and who it speaks to. |
| `capture` | On the iPhone (`phone_*` tools), from a fresh first launch: first launch and sign-up, onboarding, paywall, core, settings. [walk.md](walk.md) says how. |
| `onboarding` | `jarvis:onboarding-analysis` on the captured onboarding. |
| `paywall` | `jarvis:paywall-analysis` on each paywall met. |
| `publish` | `catalogue_publish` with the app's folder: the studio's catalogue, shared by every Jarvis, gets the analysis and its screens. |
| `board` | The design canvas: the app's screens copied into `.jarvis/design/apps/<app-slug>/`, a section per flow added to `canvas.json` (as `jarvis:design` lays it out, the sections already there kept), in order, each frame titled by what it does. |

## Where it goes

`.jarvis/apps/<app-slug>/` in the project of the session: `store.json`, `market.md`, `screens/<flow>/<nn>-<what>.png`
with `screens.json` (each screen: flow, order, file, its elements' text, captured at), `onboarding.json`,
`paywall.json`. Every analysis records the device, the country, the date and the app's version: an app shows other
screens elsewhere, later, or to another test group.

## Done when

Every step done or passed with why; the files above written and published; one paragraph to the person: who the app is for, how
it turns a launch into money, the three things people complain about most.

## What doesn't bend

- **Never pay**: the phone tools refuse it; a payment sheet showing is a stop, said to the person.
- **The access given by the person only**: a sign-up uses the email and password they gave, nothing invented.
