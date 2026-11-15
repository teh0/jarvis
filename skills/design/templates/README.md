# Board templates

Pages for the design canvas (`docs/design/canvas.md`): copy one into `.jarvis/design/`, fill its slots, keep
the rest. Each slot is marked by an HTML comment saying what goes there and its rules. The example fill (a
mountain-hut booking app, `tokens.json` / `tokens.css`) shows the level expected; replace all of it.

| File | Size | When |
|---|---|---|
| `moodboard.html` | 1600 × 1000 | The world of the product. Default: a tight bento, edge to edge — photos, specimen, palette and words are all cells of one grid. |
| `moodboard-aere.html` | 1600 × 1000 | Same content, airier: photos at their own ratio in staggered columns, palette tiles beside. When the world is calm or the photos must not be cropped. Pick one per project, not both. |
| `direction.html` | 1600 × 1000 | One design direction, as a studio pitch board: name and idea, the key screen on its colour, type, colour in proportion, 2–3 details, why and risk. The same file for every direction — only slots change. |
| `system.html` | 1440 × 3600 | The design system sheet. Reads only `tokens.css`: roles, palette, type, measures and motion print themselves; fill only the type samples and the components' words. `?mode=dark` or `<html data-mode="dark">` shows dark mode. Raise the viewport height if the tokens are more. |

## Filling

- Link `tokens.css` relative to where the page lands (`../tokens.css` from a sub-folder).
- **Images**: real photographs of the world, found in the research (direct image URLs, e.g.
  `images.unsplash.com/photo-…?w=1200&q=80&auto=format`, or files beside the page). Look at each before
  placing it; crop with `object-position` on what matters. Never an app screen on a moodboard.
- **Palette on a moodboard**: eyedropped from the photos shown, each colour saying which photo it comes
  from. The tokens may refine them later; the moodboard stays honest.
- **Words**: in the person's language, the product's real names, numbers and prices. Captions say why an
  image is here (what it gives the product), never what it shows.
- **Fonts and colours of the direction** come from the research and the moodboard, never from a default.
- The board's chrome (header, captions, labels, white or near-black ground, system sans and mono) is
  neutral on purpose: the product's identity is the only identity on the board. Never restyle it.
- Render the page at its size and look at it before showing it: nothing cut, no hole in the grid, no
  image that failed to load.

## Never

The « AI look » the templates exist to avoid:

- **The house style of the model**: cream, beige or warm off-white grounds; an « elegant » serif for
  headlines (Fraunces, Tiempos, Instrument Serif and the like); terracotta, rust or clay accents; a muted
  earthy palette; soft rounded cards. Only when the research leads there, never by default.
- Illustrations drawn for the board instead of photos: SVG objects, radial gradients standing for light,
  striped awnings in CSS, grey placeholder boxes.
- Every element boxed: rounded cards, pills, soft shadows everywhere, a badge rotated « for fun ».
- Same-size thumbnails in a row; everything centred; no hierarchy of scale.
- Invented labels in spaced capitals laid over the content (« DIRECTION A — WARM EDITORIAL »), decorative
  « MOODBOARD » titles, emoji, a round badge in the middle of a mosaic.
- A left accent bar, rainbow strips, purple-to-blue gradients.
- Pangrams and lorem; « Title », « Button ».
- A direction shown as a bare landing page with no name, no why, no type and no colour.
