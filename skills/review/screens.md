# The design pass

Part of `review`: read when the ticket's diff touches a screen — a page, a view, a component, a stylesheet, a
theme file. The screens the ticket changed, held to the project's design: what the design guard can't judge.
From UI Skills' `improve-ui` (MIT, `LICENSE-ui-skills`).

## What you hold them to

`.jarvis/design/design.md` and `tokens.json` first: the person's decisions, each under its heading. Then `ui`'s
rules, its signs of the AI look (`slop.md`) and the platform's guide (`ios.md`, `android.md`, `web.md`, by
`.jarvis/product.md`); a native screen, `audit-native.md`'s dimensions too. Read them now, whole. Code against
the design, never the reverse: a screen off `design.md` is the code's defect, never a new rule for `design.md`.

## The guard first

The design guard's result (`design-guard` among the project's tests) is taken from `implement`'s run. When
that run doesn't show it, run it once yourself and put back what the run changed (a lock file).
Red: one Important finding with its lines as it prints them, a `Choice:` that leaves it red contested; it is
not one of the three below. A theme generated and no guard in the suite: one line under « Set aside ».

## Candidates

On the lines the ticket wrote or changed — the rest of a screen is « Set aside » — look at: each decision of
`design.md` that bears on them; the states the change brings (empty, loading, error) where data can be
missing, slow or fail; one anchor per screen, the spacing scale, tight within a group and loose between; the
platform's frame; the AI look an eye must see — a gradient or glow built from the theme's own roles, a card
per item, filler or hype copy, a rating, review, figure or name the data doesn't hold.

## Proof: three parts, or no finding

1. **Where**: the `file:line`; a claim about how it looks (hierarchy, rhythm, balance) adds a capture of the
   running screen, yours of a web page, or it stays out.
2. **The rule**: the `design.md` heading, the `ui` rule or tell, the platform guideline — named, quoted short.
   Taste without a source is no finding.
3. **The fix**: one change, onto what the project already has (a role, a component, the decision's form). A
   fix that needs a product choice is a point « To rule on ».

Then try to break each: re-open the line and the rule. Drop it when the rule doesn't govern that property,
`design.md` names the case as allowed, or another finding has the same root.

## At most three

Keep the three that cost the person most: invented data shown as real, then a `design.md` decision, then the
platform's guide, then the rest. A decision of the person's or a platform guideline broken is Important; polish
is Minor. A fourth goes nowhere: not as a Minor, not under another pass. None survives: write « No design
finding. » — never one made up to fill the pass.

## In the hand-back

A line of its own, under the project's rules: `Against the design: <the guard's result, then each finding
with its rule, or « No design finding. »>`. Its Important findings join the numbered list of the verdict.
