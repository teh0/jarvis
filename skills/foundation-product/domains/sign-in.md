# Sign-in

Part of `foundation-product`: read when the brief reaches this domain. The product half is asked in the brief,
with no library or tool; the implementation half is read later by the stack brick.

## The product question

Does the app need an account? When is it asked for, and by which means? What can a person do without one?

## What to look for in the sources

- **The mockup**: a sign-up or log-in screen, its buttons (Apple, Google, e-mail, phone), a « continue as
  guest », where it sits in the onboarding, a profile screen with « delete my account ».
- **The documents**: accounts, roles, what is saved, what is shared between devices.

## The usual forms

| Form | When it fits | What it costs |
|---|---|---|
| **Apple and Google, plus e-mail** | Most apps: one tap for most people, e-mail for the rest | Three ways to support and test |
| **E-mail with a code or magic link** | No passwords to forget, a web part | An e-mail to deliver reliably |
| **Guest first, account later** | Value visible before any commitment | Guest data must survive the sign-up |
| **Phone and SMS code** | A local service where the phone is the identity | SMS cost per sign-in |
| **No account** | Nothing tied to a person | Nothing to sync, nothing to restore |

## The recommendation

What the studio's apps do most (seven of its eight mobile apps, 2026-11-02): **Apple and Google, plus
e-mail, asked after the onboarding's questions**, when there is something to keep.

The stores require it:
- No account forced when the app has no real feature tied to one (App Store 5.1.1(v)).
- Google or another social sign-in means offering Sign in with Apple too (App Store 4.8).
- An account can be deleted from inside the app (App Store 5.1.1(v)).
- The review gets a demo account (App Store 2.1).

## The implementation

Read by the stack brick, never asked in the brief. Supabase Auth, with Apple and Google.

## What gets written

One line in `.jarvis/product.md` under « Domains »: the means, when the account is asked, and where it came
from. The detail in `.jarvis/product/sign-in.md`: what works without an account, the roles, how an account
is deleted.
