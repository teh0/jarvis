# Onboarding

A recurring domain: every app decides it, so every project's brief settles it the same way. The product half
is asked in the brief, with no library or tool; the implementation half is read later by the stack brick.

## The product question

What does a person live between opening the app for the first time and its first real value — and why that?
Then: is there an account before that value, after it, or never?

## What to look for in the sources

Read before asking; an option seen here is the one pre-selected, with where it was seen.

- **The mockup**: the screens before the first real one (welcome, slides, questions, a « your plan is ready »
  recap), where the sign-up screen sits in that sequence, a paywall at its end, a system permission asked there.
- **The documents**: the words onboarding, first launch, tutorial, questionnaire, personalization, trial.
- **An inspiration given** (another app): the same, in its store screenshots.
- Nothing shows it: the studio's recommendation below is pre-selected, said as such.

## The usual forms

| Form | When it fits | What it costs |
|---|---|---|
| **Personalization questions, then a recap** (« your plan is ready ») | The value depends on who the person is (a programme, a plan, a coach) | Each screen loses people: few questions, each one used later |
| **Slides presenting the app** | A new idea that needs explaining before use | Easily skipped and forgotten: short, and skippable |
| **Try first, account later** | The value is visible at once (browse, search) | Data made before sign-up must survive it |
| **Choose a role** (client / pro) | Two kinds of users see two apps | Two onboardings to design and measure |
| **None** | A tool used daily whose first screen is the value | Nothing to learn from: the first session must speak for itself |

These combine: a role choice, then questions, then the recap is common.

## The recommendation

What the studio's apps do most (four of its eight mobile apps, 2026-11-02): **personalization questions, then a recap,
then sign-up, then the paywall** — the person has said what they want and seen it ready before being asked
to commit or pay. Recommend it when the value depends on the person; otherwise recommend try-first.

Whatever the form:
- **Value before effort.** Nothing asked that the app doesn't use; the account comes when there is something
  to keep.
- **Short, and a way out.** Every screen says why it's there; a long sequence can be left and resumed.
- **A permission is asked when its use shows**, explained on a screen of the app before the system's window;
  a refusal has a way on (store rules: never forced, never tricked).
- **Measured.** Each screen is a step of a funnel, so the drop at each one is known from the first release.

## The implementation

Read by the stack brick, never asked in the brief. The studio builds its onboardings itself, in the app's own
screens; the funnel is measured with the analytics domain's tool, the paywall comes from the payment domain.
À compléter: a shared studio component, if the studio wants one.

## What gets written

In the project's product detail (`.jarvis/product/`, next to `product.md`): the form chosen, its screens in
order, where the account and the paywall sit, the questions asked and what each one feeds, and whether it came
from the sources, the studio's default or the person.
