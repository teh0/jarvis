# A new project

Nothing to read: the structure is decided with the person. **The repository is laid out as
`guides/repository.md` says — `apps/` for what runs, `packages/` for what is shared, one command at
the root: the studio's default**, put to the person as such; a second repository is an exception
only they decide.

**The stack is asked brick by brick.** One question per brick the product needs (the app, the server,
the data…), all in one round; each option **one named technology** — never two joined (« Node +
Postgres ») nor left open (« Flutter or React Native ») —, with its `stacks`, its why and its cost, the
best for this product first (a studio recipe when there is one; without one, you know them: name
them). A bundle hides a choice: the person can't keep the app and change the data. A technology that
covers several bricks (Supabase: the server and the data) settles them; the brick that follows is
said, not asked.

**Then each part's architecture, asked the same way.** Once its stack is chosen, one question per part
on how its code is filed: the studio's guides that suit this part and this product, two or three, each
an option with its why, its cost, its `preview` (`architecture/clean-light`, `architecture/mvvm-modular`,
`architecture/feature-first`) and its `guide` (its path under `skills/`), yours first — the person sees
the layers and can read the guide in the card. It sets the part's model domain; it is the person's
call, as the stack is, never decided for them.

The tooling follows the stacks, the guide's one command at the root holding them together: each part
keeps its own tools, the root calls them.

Once chosen, each part's `AGENTS.md` creates its folder, with the model domain the scaffold will
build. Until they choose, the piece is « À compléter »: the templates' examples are examples, never
defaults.
