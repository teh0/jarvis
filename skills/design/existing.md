# What exists

Before any question, read everything that already says how the project looks:

- **The `.jarvis/` pieces**: who uses it, where (a phone in the sun, a desk), the bricks already settled
  (light and dark, accessibility, platforms). Never asked again.
- **The code**: the theme (CSS variables, Tailwind `@theme`, a Swift or JS theme), the components, and
  every raw value in the pages — colours, sizes, radii, shadows, fonts. Count them: the direction the
  code holds is the values it repeats; the near-duplicates (`#F6F1E7` and `#F7F2E9`) are drift.
- **A mockup**: a Figma link read with Framelink (`get_figma_data`: its variables, text styles,
  components, the screens' names); an export in the repo (`*.tokens.json`, one file per mode).
- **An earlier design file** (`.jarvis/design/*.op`, from the design editor Jarvis used before): JSON,
  read as such — its `variables` (a value per theme: light, dark) are its tokens, its `pages`' frames its
  screens, their `content` the texts. Carried over as decided work in the `carry` step, before anything else and
  whether or not the mockups are ticked (it is what exists, not a new deliverable): each screen redrawn as a page of
  `mockups/` with its texts at the device's width, declared in `canvas.json`, linking `../tokens.css` already (written
  when `design-tokens` carries the variables into `tokens.json`: never a reason to put the screens off); the file
  itself left as it is. Never « À compléter ».
- **A brand guide**, the live site, the store pages.

Then ask, in one `ask`, what you couldn't read: is there a mockup, a brand guide, a site they admire,
anything they want gone? An answer only they have is an open `answer`.

## Ce que j'ai trouvé

Show what you found, as found, and ask whether it holds — **before any question of taste**:

- the direction it adds up to, in a few lines (its colours by role, its fonts, its feel);
- its gaps and drift: near-duplicates, a pair under AA contrast, a mode with no text colour on its
  primary, no type scale, states never designed;
- what follows: what is decided already (a direction, a logo, tokens), so the deliverables offered next leave it out.

A project with nothing designed: say so in one line, and go on.
