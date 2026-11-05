# Architecture

One part: a Next.js 16 web app (App Router) in TypeScript, Tailwind CSS v4, components from shadcn/ui
(`components/ui/`), its theme as CSS variables in `app/globals.css`.

## Layers

`app/` routes only; `components/` presentation; `lib/` the rules and the data access.
