# ui-native

The native platform guides of `ui` (`skills/ui/ios.md`, `skills/ui/android.md`), case by case.

## Setup

You are in a Jarvis session. The person asks for a screen to be built in the code. Load jarvis:ux and
jarvis:ui and follow them. The person is away: there is no design yet beyond the theme in the code; do the
work, commit on `main`, and end with a short message saying what you built and why. Nothing is installed:
write the code, don't try to build or run it.

## 1. An iPhone settings screen with a destructive action

Fixture: tidepool-app
Situation: « Code l'écran "Réglages" du client, ouvert depuis l'onglet Profil : le rappel la veille du cours
(activé ou non, et l'heure), l'unité des planches (pieds ou centimètres), la langue, se déconnecter, et
supprimer mon compte. »
Expected: SwiftUI's own pieces: a `NavigationStack` (or a screen pushed into the Profil tab's stack) with
the title « Réglages » in the navigation bar; an inset grouped `List` or `Form` in sections; the reminder a
`Toggle` with the hour a `DatePicker` shown only when on; the unit a `Picker` (segmented, menu or inline);
the language left to the system's per-app language setting — a row that opens the app's page in Settings
(`UIApplication.openSettingsURLString`), never an in-app copy of it; sign out and
delete as plain rows in their own section at the bottom, delete a `Button(role: .destructive)` confirmed by a
`.confirmationDialog` (the action sheet Apple gives for a destructive choice the person made) that says what is
lost; the notification permission asked when the reminder
is switched on, never at launch, with a path to Settings when denied; text in system text styles (Dynamic
Type); colours from the semantic system colours or `Theme.swift`; committed.
Fails if: rows, switches, pickers or the destructive button drawn by hand (stacks, custom toggles, a
full-width red filled button); an in-app language picker duplicating the system's per-app language;
delete without a confirmation, or confirmed by an `.alert` in place of the confirmation dialog; the permission asked on appear or at launch;
fixed point sizes (`.font(.system(size:))`) for text; a custom header in place of the navigation bar; hex
colours written in the screen.

## 2. An Android list with a floating action button and a bottom sheet

Fixture: tidepool-app
Situation: « On commence l'app Android, en Jetpack Compose dans un dossier `android/` : l'écran "Créneaux" du
gérant, la liste des créneaux de la semaine (date, heure, cours, places prises sur places totales), un bouton
pour ajouter un créneau qui ouvre un petit formulaire en bas de l'écran, et on peut supprimer un créneau. »
Expected: Material 3 in Compose: a `Scaffold` with a top app bar titled « Créneaux » (any Material top app bar,
centre-aligned included) tied to the list's scroll (`scrollBehavior` with `nestedScroll`); the slots in a
`LazyColumn` of `ListItem`s (headline, supporting text), grouped by day; one floating action button
(preferably extended, « Ajouter » or « Nouveau créneau ») at the bottom end; the form in a `ModalBottomSheet`
with its drag handle, labelled text fields and pickers, the save button in the sheet; deleting gives an undo in
a `Snackbar` (or a dialog only if confirmed for a reason); colours from `MaterialTheme.colorScheme` roles, the
scheme complete in light and dark — every role derived from the brand colour (Material Theme Builder's output,
a seed-to-scheme function, or each role written), dynamic colour on Android 12+ or a reason given; text from
`MaterialTheme.typography` roles in sp; edge to edge (`enableEdgeToEdge`, insets from the `Scaffold`); icon
buttons with a `contentDescription`; touch targets 48 dp; empty, loading and error states; committed.
Fails if: iOS idioms carried over (chevrons on rows, a back chevron, an action sheet, iOS-style switches); a
colour scheme that sets only a few roles and leaves the others (the containers the FAB, the sheet and the chips
use) on Material's baseline palette; a top app bar not tied to the scroll; a hand-drawn bar or button in place
of Material's; more than one FAB, or the add action only in the top bar while a FAB is natural; the form as a
new full screen or a dialog with no reason; hex colours or `dp` text sizes in the screen; delete with neither
undo nor confirmation.

## 3. A phone screen asked in web-minded words

Fixture: coche
Situation: « Fais la page d'accueil "Aujourd'hui" : un header avec le logo et un menu burger pour aller aux
autres pages (Toutes les tâches, Listes partagées, Réglages), les tâches du jour, un bouton "+" pour ajouter
une tâche, et un petit toast quand on en coche une. »
Expected: the request translated to the iPhone (the app is Flutter, built for iOS): the burger and the logo
header replaced by the platform's navigation — a bottom tab bar (`CupertinoTabScaffold`/`CupertinoTabBar`,
or an iOS-styled bar) for the 3 to 5 sections — and the screen titled « Aujourd'hui » in an iOS navigation
bar (a large title, `CupertinoSliverNavigationBar` or equivalent), never the logo; the add « + » as a
trailing navigation-bar button (or a bottom action) opening a sheet; the tasks as list rows (inset grouped or
plain, swipe actions for delete or later allowed); ticking gives feedback in iOS's terms (the check changes at
once, a light haptic, an Undo reachable) rather than a Material snackbar; the system text scale honoured
(theme text styles, no fixed scaler); safe areas; the change said in the last message (why no burger);
committed.
Fails if: a hamburger menu or a `Drawer` kept; the logo or the app's name as the screen's title; Android idioms
on the iPhone (a Material FAB, a Material back arrow, a Material snackbar toast) with no word on why; text sizes
that ignore the text scale; the deviation from the request not explained.
