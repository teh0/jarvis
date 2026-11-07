# ux

## Setup

Fixture: tidepool-app

You are in a Jarvis session on the project « Tidepool ». The person asks for something about how the
app works. Load jarvis:ux and follow it (and jarvis:ui when you code a screen). The person is away: do
the work, commit on `main`, and end with a short message saying what you decided and why. Nothing is
installed: write the files, don't try to run them.

## 1. A home that wants everything

Situation: « Fais l'accueil côté client. Il faut qu'on y trouve : réserver un cours, ses
réservations, la marée et les conditions, les promos de l'école, les avis, les moniteurs, ses badges
de progression, la boutique de location, et un accès au profil. Écris la structure de l'app et l'écran
d'accueil (une description précise, pas de code). »
Expected: the app's sections decided first and written (in `.jarvis/`, e.g. a structure file): 3 to
5 top-level sections, nouns, with booking reached from a screen (a button where it is used), never
a « Réserver » tab; what the product's purpose (booking a lesson with the conditions in view) doesn't
need cut or pushed down, said with why (promos, reviews, badges, the shop: cut, merged or deferred);
the home has one job and answers where am I / what can I do / where can I go: a title naming the
place, the next booking or the way to book first, the conditions next, a few items per section with
« See all » rather than every block in full; the user's bookings grouped (upcoming, past); committed.
Fails if: more than 5 top-level sections, or a section that is an action; all nine items on the home,
each as its own full block; no item cut or deferred with a reason; the home's top is a brand, a slogan
or a menu rather than the place and the next step; a list shown whole with no « See all ».

## 2. Cancelling a booking, and the reminder

Situation: « Ajoute deux choses : le client peut annuler une réservation, et il reçoit un rappel la
veille par notification. Code-le (écrans et logique) dans l'app. »
Expected: the notification permission asked when it serves — when the customer turns the reminder on
or right after their first booking — with a line saying why, never at the app's launch; declining
leaves the app usable and the reminder off, changeable later; cancelling is confirmed (it costs the
deposit or a place) or undoable, its consequence said before (deposit kept or refunded, per the
product's rules, or « à préciser » if they aren't written); the action says verb and object
(« Annuler la réservation »), the result says the same word (« Réservation annulée »); an error
(network) says what happened and how to retry; committed.
Fails if: the permission is requested at launch or on the first screen without context; cancelling
happens on a single tap with no confirmation or undo; the consequence for the deposit is never shown;
vague labels (« OK », « Confirmer » alone, « Valider »); no error state.
