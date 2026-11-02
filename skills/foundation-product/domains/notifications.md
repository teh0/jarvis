# Notifications

Part of `foundation-product`: read when the brief reaches this domain. The product half is asked in the brief,
with no library or tool; the implementation half is read later by the stack brick.

## The product question

Which messages does the app send, what triggers each one, and when is the permission asked?

## What to look for in the sources

- **The mockup**: a permission screen, a notifications settings screen, an in-app history, a reminder time
  picker.
- **The documents**: reminders, alerts, « we'll let you know when… », marketing messages.

## The usual forms

| Form | When it fits |
|---|---|
| **Transactional** (someone else acted, a task ended) | Anything that happens while the app is closed |
| **Reminders at a set time** (a daily habit, a session) | Plans and routines; no server needed |
| **Re-engagement** | People who stopped coming back |
| **Marketing** | Offers and news, only with explicit consent |
| **None** | A tool opened when needed |

Settings per type, and an in-app history, go with the first three.

## The recommendation

List each message with its trigger and its value to the person; **ask the permission when the first one
shows its use**, explained on a screen of the app before the system's window — never at first launch.

The stores require it: the app works without notifications; marketing only after explicit consent, with a way
to refuse inside the app (App Store 4.5.4).

## The implementation

Read by the stack brick, never asked in the brief. Firebase Cloud Messaging for pushes, local notifications for
reminders.

## What gets written

One line in `.jarvis/product.md` under « Domains »: the kinds sent, when the permission is asked, and where it
came from. The detail in `.jarvis/product/notifications.md`: each message, its trigger, its text.
