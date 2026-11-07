---
name: ux
description: Use when deciding what a product's screens are and how people move through them — its sections, each screen's job and content, a flow — before anything is drawn, and when a ticket adds a screen or a flow.
metadata:
  kind: know-how
---

# How the product works for the person

Every feature asks for time, attention and trust: the product keeps what earns them. A screen answers at a glance: **where am I, what can I do,
where can I go next.** Sources: Apple's WWDC25–26 design sessions, Impeccable.

## The method

1. **Everything it does**: from `.jarvis/product.md` and the code, every feature and flow, nothing
   judged yet; then when and where its users reach for it (one hand on a beach, a desk). Done when the list and the contexts are written.
2. **Rank, cut, group**: the purpose in one sentence; each item ranked by how often and how
   urgently its users need it. The top earns the first places; the rare goes a level deeper; what
   the purpose doesn't need is cut or deferred — even when asked for, said with why. Name each thing
   as users say it (`.jarvis/glossary.md`); a section that only groups another merges into it.
   Done when each item has its rank and its place.
3. **The sections**: the top-level destinations, as few as work (3 to 5), nouns, never actions; an
   action lives in the screen where it is used. Done when each has its name.
4. **Each screen**: its one job, what it shows first, its actions, where it leads; laid out by
   [layout.md](layout.md). Done when each screen has its line.
5. **The check**, screen by screen: where am I (a title naming the place, never a brand or a menu
   first), what can I do (the actions visible and named), where can I go (the next step, the way
   back). Done when each answers all three.

## The rules

- **Simple is not minimal.** Everything behind one menu is not simple. Each element earns its place;
  the redundant goes; sometimes simple adds context (the time left, one's own rank).
- **People stay in control.** No forced path; undo wherever it fits; a destructive action confirmed
  or undoable, what it costs said before; an interruption only before a real mistake.
- **Asked when it serves.** A permission or a personal detail when its feature needs it, with why;
  never at launch.
- **Familiar.** A known icon or metaphor keeps its meaning; what looks the same behaves the same; an
  action stays in the same place from screen to screen.
- **Lived in.** The product's real data, plausible for its users, in one reusable sample file; the
  edges thought through: nothing yet, one, many, a list without end, a long text (cut or wrapped,
  chosen).
- **Every state.** Each key screen full, empty (what will be here, the one action to start),
  loading (a skeleton of the real layout), in error (what happened, how to retry). Each control
  pressed, disabled, loading, in error; each action that can fail has its failure designed.
- **Words.** Actions say verb and object, the same word through the flow; places are nouns; fields
  have labels; an error says what and how to fix it, in plain language.
