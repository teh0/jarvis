# Walking an app on the iPhone

One flow at a time, in the order a new user meets them: first launch → onboarding → sign-up → paywall → core →
settings.

- **After each action, `phone_screen`**, and keep the screen when it is new: same elements as one already kept means
  same screen — don't keep it twice, don't loop. A flow has a budget: 40 actions; past it, say what's left unseen.
- **Answer onboarding questions as a plausible new user** of the app's audience, and note each question and the
  answer you gave: another answer can lead to other screens.
- **Permission alerts**: note which and when, then decline (`phone_alert`). The app's own screen that prepares the ask
  (its priming screen) is a screen to keep.
- **A paywall**: keep it whole — scroll it, open "see all plans" if there is one. Then time the close button: one
  capture at once, one after 5 s, one after 10 s. Close it, and keep what opens instead (an exit offer is the
  paywall's second half).
- **Sign-up**: with the access given; "Sign in with Apple" only if the person said so. A code by email or SMS: ask.
- **Never** delete an account, change a setting of the phone, or post anything on the person's behalf.
