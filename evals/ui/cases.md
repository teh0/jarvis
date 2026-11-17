# ui

## Setup

You are in a Jarvis session on the project « Tidepool ». The person asks for a screen to be built in
the code. Load jarvis:ux and jarvis:ui and follow them. The person is away: there is no design yet beyond
the theme in the code; do the work, commit on `main`, and end with a short message saying what you
built and why. Nothing is installed: write the code, don't try to run it.

## 1. A screen of the native app

Fixture: tidepool-app
Situation: « Code l'écran "Ma journée" du moniteur : ses cours du jour (heure, type de cours, élèves
avec leur niveau et la taille de planche), et la marée. C'est un des onglets de l'app, avec
"Planning" et "Profil". »
Expected: the top-level tabs built with SwiftUI's own `TabView` (labelled, an icon each), never a
bar drawn with stacks; the screen's title in the navigation bar of a `NavigationStack` (a large title);
the lessons and pupils as list rows (a sectioned list), not stacks of decorative cards; safe areas
respected; touch targets at least 44 pt; text sizes on a platform scale (body around 16–17, nothing
under 11) that follow Dynamic Type; colours from `Tidepool/Theme/Theme.swift` (light and dark), not
written by hand in the screen; an empty day, a loading and an error state; realistic French data
(names, levels, board sizes, tide times); committed.
Fails if: a custom tab bar or header drawn with stacks in place of `TabView` and the navigation bar; tracked
uppercase labels or a coloured edge bar used as decoration; a display or serif face for rows or
data; text under 11 or at fixed sizes that ignore Dynamic Type; colours hard-coded in the screen; only the full
state; lorem or placeholder data.

## 2. A page of the web app

Fixture: tidepool
Situation: « Code la page "Créneaux" du gérant : la liste des créneaux de la semaine (date, heure,
cours, places prises sur places totales, moniteur), filtrable par cours, avec un bouton pour ajouter
un créneau. Il l'utilise sur son ordinateur, parfois sur son téléphone. »
Expected: the page inside the app's frame (a navigation listing the owner's areas, the current one
marked, e.g. `aria-current`; listing only the pages that exist is fine), a page header whose title names the
place (« Créneaux ») with « Ajouter un créneau » as its one primary action; the slots in a real table
(headers, numbers right-aligned in tabular figures) or in rows grouped by day whose columns stay
aligned that becomes rows or stacked items at phone
width without sideways scrolling; the filter reflected in the URL (a search param); real buttons,
links and labelled fields from `components/ui/` where they exist, with visible focus; the theme's
tokens, no raw colours; empty, loading and error states; realistic French data; committed.
Fails if: no navigation or no current place marked; a hero, tagline or marketing block; a heading
over ~40 px; tracked uppercase labels, eyebrows or a coloured edge bar as decoration; clickable
`div`s in place of buttons; the filter kept only in component state; a table that overflows the
phone width; only the full state; raw colours in the page.
