# The project's design, kept true

Part of `ui`: read when the person changes how something looks, or when code disagrees with `.jarvis/design/`.
`design.md` holds the decisions, `tokens.json` the values; the code derives from them. Change the code alone and the
next session draws the old look.

## A decision or a tweak

- **A decision** holds beyond the screen in view: a colour, a face, a weight or size given to a kind of thing, a
  density, an icon set, how a list or a destructive action looks — « passe sur un bleu plus profond », « plus de
  cartes dans les listes », « les heures en gras partout ». Said about one screen, it is still one.
- **A tweak** is one screen's arrangement: this title bolder here, this button lower. Its code only, on the roles
  already there; nothing in `.jarvis/design/`.
- **Unsure**: ask in one line (« Partout, ou seulement ici ? »).

## A decision: tried on screen, recorded on their yes

The person judges on the app, not on a card.

1. **Apply your pick now**, no question first. A value goes through `tokens.json` — the palette step, the roles
   pointing to it, both modes — and the files generated from it, never edited (`tokens.css` by `canvas.mjs`, beside
   the `design` skill), each new pair's contrast computed (REQUIRED: `design-tokens`, its steps 3 and 5); the code
   on roles only, every screen the decision reaches. Never a raw value in a screen: each try is one value to change.
   Tell the person where to look; try again on their feedback.
2. **Nothing recorded before their yes** (« c'est bon », « parfait », moving on): `design.md` untouched, nothing
   committed as a decision. A session that ends without it says what is tried and still pending.
3. **On their yes, one commit**: `design.md`'s subject rewritten in place — what, why, decided by the person; a new
   subject above « Set aside »; the replaced choice moved to « Set aside » with why (its form: `design`'s
   `common.md`, « `design.md` ») — with the final tokens, generated files and code.

## Code off a decision

A raw value, a set-aside choice, another icon set: a defect, never the new style (`slop.md`, its last rule) — never
copied into new code, tokens or `design.md`. On the screen you are changing, fix it and say so; elsewhere, name it
with its file in your hand-back, left as it is.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll swap the old name for the new one in its sentence" | Its why and who were the old choice's. Rewrite the subject: the new why, who decided. |
| "Nothing in `design.md` is against it" | Silence there is the gap: the decision goes in. |
| "A component carries the rule, `design.md` needn't" | The next session reads `design.md`, not your component. Write it. |
| "I'll show the options in a card first" | They judge on the screen. Apply your pick; try again on their word. |
| "They asked for it, I'll write it in `design.md` now" | A try isn't a decision yet. Their yes on the screen records it. |
| "They said it suits them; I'll ask whether to write it down" | That yes is the answer. Write it, in one commit. |
