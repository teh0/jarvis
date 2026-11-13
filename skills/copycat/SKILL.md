---
name: copycat
description: Use when the person launches `@copycat`, and in that session on every answer — one or more existing apps, given by their store links, remade as a new app to test their market, from walking them on the person's phone to the app built.
---

# Remake an app

The point isn't the copy: it is what the existing apps prove people want, and what we do better — in the product and
in how it is sold.

## The flow

`flow.yaml` beside this file, walked with `jarvis:flow`. A step whose `when` fails: passed, with why. The person
stops the flow four times only: the access, the angle, the stack (in `foundation`), the design's direction.

| Step | What it does |
|---|---|
| `access` | Asks once for the email and password used to sign up or in on the apps, kept as secrets, never written. |
| `apps` | Each link's store facts, from Apple's lookup, never scraped. |
| `market` | Reviews, promises, store pages, prices: what people want, what annoys them, what is missing. |
| `capture` | The phone walks each app, flow by flow (first launch, sign-up, paywall, core, settings): a capture and the screen's elements each. |
| `board` | The design tool: a page per app, its screens by flow, in order, annotated. |
| `angle` | What every app has (the expected minimum), what we leave, what we do better, our promise, price and store page. |
| `project` | The project's foundation, its brief filled from the angle; the stack asked as for any new project. |
| `design` | Our own look from real references (`jarvis:design`): never the original's name, logo, images or words. |
| `build` | Tickets cut, then built one after the other with no gate between them; each batch seen on the simulator. |
| `compare` | Our app beside the captured one, flow by flow: what is missing goes back to `build`. |

## Done when

The last step done: our app built and compared, what is still missing said. End with the angle, what was decided and
by whom, what's open.

## What doesn't bend

- **Never pay.** On the phone, never touch what buys, subscribes, starts a trial or restores a purchase; Apple's
  payment sheet showing is a stop, said to the person.
- **Never the original's identity**: its name, logo, images, texts and store screenshots stay references, never assets
  of our app.
