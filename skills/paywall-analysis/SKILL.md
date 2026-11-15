---
name: paywall-analysis
description: Use when an app's paywall has been captured and must be described for the studio's catalogue — in an app's analysis, or on captures the person brings.
metadata:
  kind: step
---

# Analyse a paywall

How an app asks for money: described field by field, so the catalogue answers « paywalls with a 7-day trial and an
exit offer in fitness », and the angle of a new app starts from what works elsewhere.

## The method

1. **Read every capture of the paywall**: each of its pages, scrolled whole, at 0, 5 and 10 s for its close button,
   and what opened when it was closed — `screens.json` and the images.
2. **Fill each field of [grid.md](grid.md)** with one of its values. A field you can't see is `unknown`, never `no`.
   The selected plan is read from the element's state, not guessed from its colour; a close button is often an
   unlabelled image — look for it on the capture. Prices are copied exactly, with
   their currency.
3. **Every value points to its screens.** An interpreted value says `"confidence": "inferred"`. Codes stay as the grid writes them; `note` and `summary` are read on the catalogue's screen, so they are
   written in the person's language.
4. **One paywall, one object**: an app with a paywall at the end of onboarding and another at a locked feature
   writes two, in `paywall.json` (`"paywalls": [ … ]`), then three lines for a person: what it does well, what it
   does badly, the one idea worth taking.

Done when every field of each paywall has a value, `unknown` included, and each value but `unknown` has its screens.

## The shape

```json
{
  "app": "com.calm.calmapp", "version": "7.2", "country": "FR", "device": "iPhone 14 Pro Max", "captured_at": "2026-11-14",
  "paywalls": [{
    "fields": {
      "placement": { "value": "onboarding-end", "screens": ["paywall/01.png"] },
      "plans": { "value": [{ "period": "year", "price": "69,99 €", "selected": true, "badge": "best-value" }, { "period": "month", "price": "14,99 €" }], "screens": ["paywall/01.png"] },
      "close": { "value": "delayed", "delay_s": 5, "screens": ["paywall/01-0s.png", "paywall/01-5s.png"] }
    },
    "summary": { "good": "…", "bad": "…", "take": "…" }
  }]
}
```

## Handing back

`paywall.json` written, and its three lines for the person, to the step that called you.

## Never infer

Conversion, test variants, prices in another country, reminders really sent, how easy cancelling is, a hard paywall
when closing wasn't tried: not seen, not written.
