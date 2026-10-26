# A new project

Nothing to read: the structure is decided with the person. **One repository, a folder per part: the
studio's rule**; a second repository is an exception only the person decides.

**The stack is asked brick by brick.** One question per brick the product needs (the app, the server,
the data…), all in one round; each option **one named technology** — never two joined (« Node +
Postgres ») nor left open (« Flutter or React Native ») —, with its `stacks`, its why and its cost, the
best for this product first (a studio recipe when there is one; without one, you know them: name
them). A bundle hides a choice: the person can't keep the app and change the data. A technology that
covers several bricks (Supabase: the server and the data) settles them; the brick that follows is
said, not asked.

**Then each part's architecture, asked the same way.** Once its stack is chosen, one question per part
on how its code is filed (by domain in layers, by type, flat…): two or three ways that suit its stack
and this product, each with its why and its cost, yours first. It sets the part's model domain; it
is the person's call, as the stack is, never decided for them.

The tooling follows the stacks: parts all in JS/TS share a workspace (pnpm, Turborepo); mixed stacks
keep each part's own tools, a common command at the root if it helps.

Once chosen, each part's `AGENTS.md` creates its folder, with the model domain the scaffold will
build. Until they choose, the piece is « À compléter »: the templates' examples are examples, never
defaults.
