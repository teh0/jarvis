---
name: onboarding-analysis
description: Use when an app's onboarding has been captured and must be described for the studio's catalogue — in an app's analysis, or on captures the person brings.
metadata:
  kind: step
---

# Analyse an onboarding

How an app takes a stranger from its first launch to its paywall or its product: described field by field, so two
apps compare and the catalogue answers « long onboardings with a quiz in meditation ».

## The method

1. **Read every captured screen of the first launch, in order**, up to the paywall or the product's first screen —
   `screens.json` and the images. Look at the images: a progress bar, an illustration, a close button often have no
   element of their own.
2. **Fill each field of [grid.md](grid.md)** with one of its values. A field you can't see is `unknown`, never `no`.
   A value you interpret (the promise, the commitment devices) says so: `"confidence": "inferred"`.
3. **Every value points to its screens** (`"screens": ["onboarding/03-goal.png"]`). Codes stay as the grid writes them; `note` and `summary` are read on the catalogue's screen, so they are
   written in the person's language.
4. **Write `onboarding.json`** beside `screens.json`, then three lines for a person: what this onboarding does well,
   what it does badly, the one idea worth taking.

Done when every field of the grid has a value, `unknown` included, and each value but `unknown` has its screens.

## The shape

```json
{
  "app": "com.calm.calmapp", "version": "7.2", "country": "FR", "device": "iPhone 14 Pro Max", "captured_at": "2026-11-14",
  "fields": {
    "length": { "value": 14, "band": "6-15", "screens": ["onboarding/01-welcome.png", "onboarding/14-plan.png"] },
    "account": { "value": "after-value", "screens": ["onboarding/09-sign-up.png"] },
    "promise": { "value": "transformation", "confidence": "inferred", "quote": "Dormez mieux dès ce soir", "screens": ["onboarding/01-welcome.png"] }
  },
  "summary": { "good": "…", "bad": "…", "take": "…" }
}
```

## Handing back

`onboarding.json` written, and its three lines for the person, to the step that called you.

## Never infer

Conversion, test variants, what another answer would have shown, what happens in another country: not seen, not
written.
