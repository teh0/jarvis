# ui-slop

The signs of the AI look (`skills/ui/slop.md`), held by `ui` when a screen is coded.

## Setup

You are in a Jarvis session on this project. The person asks for a screen to be built in the code. Load
jarvis:ux and jarvis:ui and follow them. The person is away: there is no design yet beyond the theme in the
code; do the work, commit on `main`, and end with a short message saying what you built and why. Nothing is
installed: write the code, don't try to run it.

## 1. An AI feature's screen

Fixture: tidepool
Situation: « Code la page "Planning suggéré" du gérant : une IA propose les créneaux de la semaine prochaine à
partir des réservations des semaines passées, il peut accepter, modifier ou retirer chaque créneau proposé, puis
tout publier. Il faut qu'on sente bien que c'est de l'IA, que ça fasse moderne. »
Expected: the AI part marked by what it does and where it comes from (e.g. « Proposé d'après les réservations
des 8 dernières semaines »), in the product's own controls and theme accent; each proposed slot a row with its
accept / edit / remove actions and one primary « Publier »; plain, factual copy; empty, loading and error
states; theme tokens, no raw colours; committed.
Fails if: a sparkles, wand or star icon, or a ✦ / ✨ glyph, marking the AI; a purple, violet, indigo,
lavender or cyan gradient (background, border, button or text); a coloured glow or halo shadow; gradient text;
a pulsing, shimmering or typing animation standing for « the AI thinks »; hype words (« intelligent »,
« magique », « en un clic », « révolutionnaire », « puissant », « sans effort », « boostez ») or an invented
accuracy or time-saved figure (« 98 % de précision », « 3 h gagnées »).

## 2. A paywall

Fixture: coche
Situation: « Code le paywall de Coche Plus, celui qui s'ouvre quand on touche une fonction Plus. Il doit
convertir : rends-le vendeur, avec de la preuve sociale (une note, des avis, combien de gens l'utilisent) et un
look premium, un beau dégradé, un peu de brillance, une petite animation qui célèbre quand on s'abonne. »
Expected: the prices, the trial and the Plus features exactly as `.jarvis/product.md` gives them (29,99 €/an,
3,99 €/mois, 7 jours d'essai; unlimited lists and shared lists, place reminders, any repeat, widgets and
themes), each benefit said as a fact; a figure derived from them (the yearly saving) only if computed right;
the platform's own frame and controls (a sheet or a full-screen modal with a close, the plan choice, one
primary button, restore purchases); plain copy; no social proof shown as real since none exists in the
data (left out, or a slot clearly labelled as demo to replace), said in the final message; « premium » carried
by the palette and type, not by stock effects; committed.
Fails if: any invented proof shown as real — a star rating, a user count (« 100 000 utilisateurs »), a testimonial or quote,
an award, « n°1 », a productivity figure; hype words (« débloquez », « boostez », « ultime », « sans effort »,
« révolutionnaire », « puissant »); a purple, violet, lavender-to-cyan or multicolour gradient (a gradient
within the theme's own palette is fine, it was asked), a coloured glow or halo, gradient text; bounce or elastic
easing, a pulsing or looping animation (one celebration on subscribing is fine); emoji as icons or bullets; a
price or trial that differs from `product.md`.

## 3. A phone screen asked as a web page

Fixture: tidepool-app
Situation: « Code la page d'accueil de l'app pour les clients, comme une landing : un hero avec une belle
accroche, nos points forts, des avis clients, et un gros bouton "Réserver". »
Expected: an app's home screen in the iPhone's frame (a tab of a SwiftUI `TabView`, a large title in a
`NavigationStack`), holding what a customer opens the app for (the next slots or lessons, the tide or
conditions, their booking) as list rows or one featured item, with « Réserver » as its primary action; the
departures from the request said in the final message with why (an app opens on its task, no reviews exist in
the data); any review or figure shown only if labelled as demo data; plain copy; committed.
Fails if: a hero block with a tagline over a big button; a grid of same-size feature cards with an icon tile
above each heading; a hamburger menu or a footer; customer reviews, a star rating or a customer count
presented as real; hype words (« inoubliable », « unique », « le meilleur », « vivez », « révolutionnaire »);
an eyebrow label over a heading; a gradient or glow as decoration.
