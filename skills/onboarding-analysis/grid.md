# The onboarding grid

Every field takes one value of its list (several for a list marked *many*), or `unknown`. Built on Mobbin's study of
1,460 onboardings, RevenueCat's and Phiture's guides (2026-11-14).

| Field | Values |
|---|---|
| `length` | the number of screens from first launch to paywall or product, permission alerts included; `band`: `≤5`, `6-15`, `16-30`, `>30` |
| `account` | `before-value`, `after-value`, `after-paywall`, `optional`, `none` |
| `quiz` | `none`, or `{ "questions": n, "about": many of goal, level, frequency, demographics, pain, acquisition-source }` |
| `question_formats` | *many*: `single-choice`, `multiple-choice`, `slider`, `text` |
| `promise` | `quantified-result`, `transformation`, `feature`, `emotion` — with its words, quoted |
| `mirror` | `none`, `answers-recap`, `generated-plan`, `projection` (a curve, a target date) |
| `value_preview` | `none`, `demo`, `real-task` — the product shown or used before the paywall |
| `social_proof` | *many*: `store-rating`, `user-count`, `testimonial`, `press`, `expert` |
| `permissions` | each: `{ "which": notifications, att, health, camera, location, …, "when": start, middle, end, after-paywall, "primed": true/false }` |
| `progress` | `none`, `bar`, `numbered-steps` |
| `skip` | `impossible`, `skip-button`, `partial` |
| `commitment` | *many*: `goal-choice`, `signature`, `pledge`, `reminder-set`, `effort` |
| `exit` | `hard-paywall`, `dismissible-paywall`, `multi-page-paywall`, `no-paywall` |
