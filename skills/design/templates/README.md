# Templates of the deliverables without a skill yet

The templates of `deliverables.yaml`'s deliverables whose `design-<id>` skill doesn't exist yet, one folder each,
filled with the fictional example of every design template (Halte, a mountain-hut booking app). Copied into
`.jarvis/design/<deliverable>/`, every slot (an HTML comment) filled, the example replaced entirely. Read
`common.md` first: the chrome, the tokens linked, the AI look.

## brand/ — the brand guide (charte graphique)

Nine pages of 1600 × 1000, numbered in reading order, sharing `brand.css` (the neutral chrome, the page grid, the
lockup and the signpost tag). Each page links `tokens.css` (`../tokens.css` in the project) and reads every colour,
face and size from it; values shown on the page (hex, contrast, type measures) are printed from it by script.

| Page | Holds |
|---|---|
| `01-couverture` | the lockup, the title, the contents, the version and who validated it, the photograph that says the brand |
| `02-idee-et-voix` | the idea in ≤ 8 words, three traits « X, pas Y », « on écrit / on n'écrit pas » on real moments, writing rules |
| `03-logo` | the two main uses, the five rules everyone needs, the logo's own board embedded live (`../logo/logo.html`): never redrawn |
| `04-couleur` | the colours in their proportion, their token roles, text-on-ground pairs with computed contrast, the forbidden ones crossed |
| `05-typographie` | the faces, the six text styles of the tokens with real words, the brand's typographic signature |
| `06-photographie` | five « oui » photographs and three « non », each named; rules on subject, people, light, room for type |
| `07-icones-panneau-grille` | the icon set and its stroke, the one graphic device with its construction, the key screen with its grid laid over |
| `08-sur-le-telephone` | home screen (icon among the category's real apps, widget), store page, a notification in the voice |
| `09-dans-le-monde` | the print piece the brand needs most (here the trailhead poster), social posts, the key e-mail, a small piece |

A page per subject the brand has: drop one it doesn't (no widget, no print), never leave it empty; add an
applications page when the brand prints a lot. Images in `brand/images/`, each from the research.

**What the pros do, and what we take**

- **One subject per spread, rules beside the proof.** NASA's *Graphics Standards Manual* (Danne & Blackburn,
  1975; [Wikimedia scan](https://commons.wikimedia.org/wiki/File:NASA_Graphics_Standards_Manual.pdf)): a small
  running title, a few columns of rules, then the thing at full size — the colour page is two giant swatches.
  Taken: the left column of rules, the proof large on the right, swatches as big blocks, the folio.
- **The standard order.** Identity, voice, logo, colour, type, imagery, icons, applications: the order of most
  guides ([ManyPixels, 25 guides](https://www.manypixels.co/blog/brand-design/brand-guides); the
  [Canmore Kananaskis guide](https://www.explorecanmore.ca/content/uploads/2025/07/TCK-Brand-Guidelines.pdf), 19
  pages, 16:9). Taken: the order. Left: their full-page section dividers, which say nothing.
- **Voice as contrasts and rewrites.** Mailchimp's [voice and tone](https://styleguide.mailchimp.com/voice-and-tone/)
  pairs traits (« weird but not inappropriate ») and judges copy in its context; guides that teach best show
  before/after copy. Taken: « X, pas Y », and real moments of the product, each with why the wrong one is wrong.
  Dropbox's [guide](https://brand.dropbox.com/voice-and-tone) gives only positive examples: not enough to judge.
- **Colour with its share and its role.** Guides give proportions and roles, not only swatches
  ([Dropbox colour](https://brand.dropbox.com/color): core, accents, greys). Taken: the proportion strip (already the
  directions'), the token role of each colour, contrast computed rather than claimed.
- **Photography by do and don't on real pictures.** Tourism guides name the category's clichés: staged poses,
  extreme angles, artificial colour, no sense of place ([Yukon](https://guide.yukon.ca/en/content/brand-standard/photography-guidelines),
  [Colorado](https://oedit.colorado.gov/sites/coedit/files/2020-12/colorado_tourism_office_photo_guidelines.pdf)).
  Taken: three « non » that are this category's (the summit pose, the group jump, HDR skies).
- **Applications in context.** Guides end on the system at work on real pieces; NASA shows signs, vehicles,
  uniforms. For an app the real pieces are the home screen, the store page (as the
  [App Store draws it](https://apps.apple.com/fr/app/komoot-rando-v%C3%A9lo-et-gps/id447374873): icon, name,
  subtitle, ratings, captioned screenshots) and what reaches people outside it. Taken: the OS's chrome drawn as the
  OS does, only the brand's parts from the tokens.
- **The logo once.** Guides repeat the logo rules; here the logo has its board. Taken: five rules and the board
  embedded, so it stays one source.

Example images: `refuge-crete`, `frontale`, `panneau`, `refuge-tel-quel` (Unsplash, the moodboard's);
`dortoir` ([Alpenverein Austria](https://commons.wikimedia.org/wiki/File:STH_Matratzenlager_(c)_Alpenverein_Austria.jpg)),
`salle` ([Tölzer Hütte](https://commons.wikimedia.org/wiki/File:Gaststube_T%C3%B6lzer_H%C3%BCtte_(2).jpg)),
`non-saut` ([Jump of happiness](https://commons.wikimedia.org/wiki/File:Jump_of_happiness.jpg)),
`non-sommet` ([Kilimanjaro summit](https://commons.wikimedia.org/wiki/File:Lascar_Jumping_at_the_summit_of_the_the_tallest_freestanding_mountain_on_earth_(3408927879).jpg)),
`non-hdr` ([Cradle Mountain HDR](https://commons.wikimedia.org/wiki/File:Cradle_Mountain_Dove_Lake_HDR_Stevage.jpg)),
Wikimedia Commons under their CC licences; the app icons are the benchmark's; icons Lucide (ISC).
