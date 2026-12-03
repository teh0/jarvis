# Architecture

One part: a Next.js 16 web app (App Router) in TypeScript, Tailwind CSS v4, components from shadcn/ui
(`components/ui/`), its theme in `app/theme.css`, generated from `.jarvis/design/tokens.json` by `node tool/tokens/tokens.mjs`.

## Layers

`app/` routes only; `components/` presentation; `lib/` the rules and the data access.
