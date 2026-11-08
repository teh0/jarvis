# The boards

What the person is shown is itself designed: a board that reads as a page of documentation (cards
with paragraphs, grey boxes, badges) tells them nothing of a world. Drawn from designers' boards on
Behance and studio case studies (veille of 2026-11-07); whatever the medium, the design tool or a
page opened as a file.

## In the design file

- **One page per part**, named in the person's language after its step (« Moodboard », « Structure »,
  « Directions », « Composants »): `add_page`, then `rename_page`. Each board goes on its part's page.
- **A photo is embedded**: an `image` node whose `src` is the image itself as a data URL
  (`data:image/jpeg;base64,…`), resized first to about twice the size it is shown at. The tool
  renders neither a file path nor a web address: an empty frame in `get_screenshot` means the image
  did not load, never that the tool can't hold photos.

## The moodboard: the world

The product's universe, never its screens.

- **8 to 12 images, of the world**: 2–3 places, 2 materials or textures, 2–3 objects, 1–2 people seen
  in their gesture, 1 found piece of print or type. No app screen; the references of screens have
  their own board.
- **One light, one temperature**: an image that breaks it goes.
- **One composition**: a tight grid (8–12 px gutters) or an edge-to-edge mosaic in a margin; one
  hero image on a quarter to a third of the board, two or three medium, the rest small; portrait,
  landscape and square mixed, every edge on the grid.
- **Beside it, at most a fifth of the width**: 3 to 5 flat swatches drawn from the images, each with
  its hex; at most 2 type specimens (« Aa 012 » and the name).
- **Words**: the feel's adjectives, a few, set large in the specimen's type; a short title. No
  paragraph, no caption, no label on an image; sources stay in `moodboard.md`.
- Ground: off-white, cream or the palette's darkest. Straight edges, no card, border or shadow.
  It fits the window it is shown in: nothing cut at its edges.
- Done when images fill at least 85 % of it and it reads as one place, not a gallery.

## The screens of its kind

The references of how the category works (store pages, real screens): a board of their own, a grid
of screens at one size, each with its source and one line of what it teaches. It feeds the
structure and the frame, never the mood.

## The structure map

- **A node is a screen**, drawn as a small grey wireframe of its real layout (bars, list, button),
  at the device's ratio; its name above, short and bold, a number badge in the one accent colour.
- **One axis**: the main path on one line, left to right; branches below; sections labelled in
  small type above their screens, not boxed.
- **Links**: thin, grey, square with rounded elbows, an arrowhead; solid for the path, dashed for
  the optional, a two-line legend if both appear. A decision is a diamond.
- Grey and white with one accent; notes beside a node, two lines at most, never inside.
- Done when no line crosses another and no box holds a list of its content.

## A direction's board

- **One template, filled once per direction**: no slot moves between them.
- In order of size: the key screen in the direction, about half the board; its name, big, and its
  number; a strip of 4–8 mood images; 4–5 swatches with hex; the type (title, subtitle, two lines of
  body, names in small grey); a primary and a secondary button; its adjectives in its own type.
- What it risks: one or two lines in a corner, apart from the visuals.
- Nothing cut at its edges, at the width it is shown.
- Then one board with the directions side by side at equal size: name, key screen, palette strip.
- Done when the directions differ in palette, type and imagery, never in layout, and each can be
  named at a glance.
