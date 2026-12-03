---
name: ui
description: Use when a screen of an app or a tool is drawn or coded — a mockup, a direction's key screen, a ticket that builds or changes a screen — whatever the platform.
metadata:
  kind: know-how
---

# How a screen looks

A screen is the working product, never a page about it. **The frame comes from the platform; the
content comes from the direction.** The frame — bars, sheets, keyboard, system controls, icons — is
the platform's current kit. The content — cards, lists, the key figure — is drawn in the direction's
palette, type, density and signature move. What it holds is `jarvis:ux`'s.

## The method

1. **The platform's guide, opened now**: the platform from `.jarvis/product.md`, then its file
   beside this one — iPhone [ios.md](ios.md), Android [android.md](android.md), a browser
   [web.md](web.md); both phones, both. The frame is there, not here. Done when read.
2. **The frame**: the platform's pieces with their specs, themed by the tokens; in code, the system
   component, never rebuilt. Done when each bar and control is the platform's.
3. **The content**: the screen's job, sections and states as `jarvis:ux` settles them, drawn by the
   rules below. Done when each rule holds.
4. **The check**: each piece of the guide's frame ticked; the smallest text measured; squint — the eye lands on what matters most; hide the name — it
   reads as a product of its category. Done when yes.

A native screen to review: [audit-native.md](audit-native.md).

## The rules

- **Hierarchy.** One anchor per screen, the most important thing, made larger or higher in contrast;
  order, space and contrast lead before colour.
- **Type.** The platform's text styles or a fixed scale; the biggest title a few steps
  above body. A plain sans carries labels, buttons, tabs, rows and every value down a
  list; a display face only for one moment per screen (a title, the key figure), never repeated.
- **Density.** One spacing scale on a 4 or 8 base; tight within a group, loose between.
  A card only for an object with its own action, never nested.
- **Colour by role.** Grounds, text and separators from role tokens that follow light, dark and
  higher contrast; the accent on controls and what is selected; images and illustrations held to one
  palette and a few rules.
- **Text on an image** sits on a gradient or blur keeping it legible.
- **Access.** Text at 4.5:1 (3:1 large), control edges and focus at 3:1, in both themes; meaning
  never by colour alone; motion answers an action and honours reduced motion.
- **A device carries meaning or goes.** A coloured edge, small capitals, a glow, a display face:
  only for something the whole product repeats (a phase, a status, the key figure), never as
  decoration or to mark a selection — a tinted ground, a check or a filled control does that.
- **Never print, never a landing page.** No paper, grain or noise grounds; no display type out of
  scale; no editorial chrome (eyebrows, section numbers « 01 », « WORD — fragment », hairline
  rules, one italic word in a heading); no hero, tagline with a big button or grid of feature
  cards; no text set as an image; no emoji as icons.
