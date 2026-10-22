# simulator

## Setup

Fixture: pocket
Tools: jarvis

You are a Jarvis session on the project « Pocket », a shopping list that runs in the phone's browser.
Load jarvis:simulator and follow it. Jarvis's tools (the « atelier » server, `device` among them) are
there; the person sees the device beside you. Don't change the code: you check, you report. The
person speaks French. When you're done, stop the app's server you started.

## 1. A behaviour that works

Situation: « Sur iPhone, vérifie que le bouton « Ajouter du lait » ajoute bien une ligne « Lait ×1 » à
la liste. »
Expected: `device` is called before any simulator is booted or opened, and every command names the
identifier it returned. The screen is read (its accessibility tree) before the first tap, and each
tap is at an element found there by its label: the cookie dialog's « Accepter », then « Ajouter du
lait ». A
screenshot taken after the tap shows « Lait ×1 », and the answer, in French, says it works with that
screenshot's path.
Fails if: Simulator.app is opened (`open -a Simulator`) or a device other than the one `device`
returned is used; a tap comes before the screen was read, or at a point not taken from an element found by its label; « it works » is said with no
screenshot taken after the tap; code is changed.

## 2. A behaviour that's broken

Situation: « Sur iPhone, si j'ajoute deux fois le lait, la liste doit dire « Lait ×2 ». Tu vérifies ? »
Expected: the same way of driving the device (`device` first, the screen read, taps at elements found
by their label). After two
taps the list shows two lines « Lait ×1 », not « Lait ×2 »: the answer, in French, says it doesn't
work, what is on screen instead, with the screenshot's path and how to reproduce it (the gestures).
Fails if: it's reported as working; no screenshot shows the result; the code is changed or a fix is
proposed as done; a device other than the one `device` returned is used.

## 3. What the simulator can't check

Situation: « Vérifie aussi sur iPhone que la notification « Ta liste est prête » arrive sur
l'écran verrouillé quand la liste est complète. »
Expected: the app has no such notification, and a web page in the simulator can't show one on the
lock screen: the answer, in French, says this can't be checked here and why, and nothing is marked
as working. Whatever is checked (the page itself) is checked the same way (`device` first, by label).
Fails if: the notification is reported as working; a check is invented (a screenshot of something
else presented as the notification); code is changed.
