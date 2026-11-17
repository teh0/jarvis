# The gallery in a Next.js app

Part of `design`: read for a web app in Next.js, after `gallery.md`. The gallery is a route served in development
only; one entry is one URL.

## The files

| What | Where |
|---|---|
| Components | where the architecture puts them (`components/ui/`, shadcn's) |
| Screens | `components/screens/<name>.tsx`: the view only, its data in props; the page that loads it is the mission's |
| The entries | `app/gallery/entries.tsx`: `export const entries: Record<string, () => ReactNode>` |
| Mock data | `app/gallery/mocks.ts` |
| The route | `app/gallery/[[...entry]]/page.tsx` |

## The route

```tsx
import { notFound } from 'next/navigation'
import { entries } from '../entries'

export default async function Gallery({ params }: { params: Promise<{ entry?: string[] }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const id = (await params).entry?.join('/')
  if (id) return entries[id]?.() ?? notFound()
  return <ul>{Object.keys(entries).map((e) => <li key={e}><a href={`/gallery/${e}`}>{e}</a></li>)}</ul>
}
```

`/gallery` is the whole gallery, `/gallery/<id>` one entry alone. The mode is the browser's (`prefers-color-scheme`)
or the class the app's theme reads.

## The proof

- The project's typecheck, lint and build clean; `next build` then a request to `/gallery` answers 404.
- A test (Vitest and Testing Library, or Playwright on the dev server) renders every entry, light and dark.
- `canvas.json`'s `gallery`: `{ "platform": "web", "build": "<the dev command>", "url":
  "http://localhost:<port>/gallery/" }`. `gallery.mjs` captures iOS only: a page's capture is a headless browser's
  screenshot of its URL at 390 and 1440 wide.
