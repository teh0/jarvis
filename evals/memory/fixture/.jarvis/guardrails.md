# Guardrails

- Never run `firebase deploy` without the person's yes on that deploy. There is one Firebase project and it is production.
- Never apply SQL to the database except as `release.md` says. It is production: households' plans live there.
- Until `.jarvis/test-accounts.md` names an account, ask which one to sign in with.
