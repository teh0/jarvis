---
name: foundation-sign-in
description: Use when a project's sign-in piece (`.jarvis/test-accounts.md`, how an agent gets into each part with a test account) is missing, silent on a part, or wrong — a project coming into Jarvis, or a demo that couldn't get in.
---

# The sign-in piece

How an agent gets into each part to see a result: which account, where its secret lives, the steps.
The shape is `test-accounts.md` next to this file; `foundation` holds the rules every piece follows.
Signing in at every demo is `demo`'s job; this skill writes the way in, once, proven.

## 1. Read how each part lets people in

For each part with a sign-in: the methods the code offers (e-mail and password, magic link, Apple,
Google, anonymous, SMS code), the screen and its exact labels, what checks access after (a role, a
scope, a profile row), and which environment it signs into (`guardrails.md` says where commands land).

## 2. The account comes from the person

An account is never made up, nor a secret's name. Look first: `secret_list` (Jarvis's vault, this
project's and every project's, and the names in the project's `.env` files), then the repo (`README`,
`.env.example`, seeds, test fixtures). Then ask, per part: which test account, on which environment,
with which rights. A password the person gives goes through `secret_request`, and the piece names the
secret and where it lives (the vault, `project` or `global`, or its `.env` file). No test account
exists: say so, recommend creating one (on which environment, with which rights), and the part stays
« À compléter ».

## 3. Prove it once

Sign in for real, following your own steps: the app through `jarvis:simulator`, a web part through
`preview`. Write the steps as gestures with the labels seen on screen, and what shows once in. A
step an agent can't pass alone (a code by SMS or e-mail, Face ID, a captcha) gets its way through
from the person, or the part says « needs the person here ».

## Done when

Each part with a sign-in has its account and the secret's stored name, and steps you followed and
got in with; or it is « À compléter », with why.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll name the secret `TEST_PASSWORD`, they'll create it" | A made-up name points nowhere. Find it, or ask for it. |
| "The steps are clear from the code" | Labels move and redirects surprise. Sign in once, then write. |
| "I'll add a safety rule while I'm here" | Rules live in `guardrails.md`. This file says how to get in. |
| "Two accounts would be cleaner (free, premium)" | The person chooses the accounts. Recommend, don't invent. |
