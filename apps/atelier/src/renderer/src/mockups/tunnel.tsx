import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUp, Folder, Plus, Search, X } from 'lucide-react'
import { Theme } from '@/components/theme'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Shortcut } from '@/components/design/misc'
import StackLogo from '../StackLogo'
import './mockup.css'

/**
 * Mockup — the one tunnel to bring a project into Jarvis (Theo, 2026-10-15): no more « add » vs
 * « create ». Screen by screen, one step each: the question top left, the middle to talk or to fill
 * in. Step 1: the repositories. ?m=empty | chosen.
 */

type Repo = { name: string; slug: string; local: string; stacks: string[]; pushed: string }

const ORG: Repo[] = [
  { name: 'appwin-v2', slug: 'Les-Ignobles/appwin-v2', local: '~/Sites/les-ignobles/internal/appwin-v2', stacks: ['Next.js', 'NestJS'], pushed: '2 h' },
  { name: 'appwin-infra', slug: 'Les-Ignobles/appwin-infra', local: '~/Sites/les-ignobles/internal/appwin-infra', stacks: ['Terraform', 'Kubernetes'], pushed: '5 h' },
  { name: 'fitnesscamp-app', slug: 'Les-Ignobles/fitnesscamp-app', local: '~/Sites/les-ignobles/clients/fitness-camp/fitnesscamp-app', stacks: ['Flutter'], pushed: '1 j' },
  { name: 'fitnesscamp-backend', slug: 'Les-Ignobles/fitnesscamp-backend', local: '~/Sites/les-ignobles/clients/fitness-camp/fitnesscamp-backend', stacks: ['Firebase'], pushed: '1 j' },
  { name: 'basta', slug: 'Basta-Batch-Cooking/basta', local: '~/Sites/les-ignobles/clients/basta/basta', stacks: ['Flutter', 'Supabase', 'Next.js'], pushed: '1 j' },
  { name: 'craftsman-app', slug: 'Les-Ignobles/craftsman-app', local: '~/Sites/les-ignobles/clients/artisans-et-vous/craftsman-app', stacks: ['Flutter'], pushed: '4 j' },
]

function Mockup(): React.JSX.Element {
  const m = new URLSearchParams(location.search).get('m') ?? 'empty'
  const [chosen, setChosen] = useState<Repo[]>(m === 'chosen' ? ORG.slice(0, 2) : [])
  const [query, setQuery] = useState('')

  const add = (r: Repo): void => {
    if (chosen.some((c) => c.slug === r.slug)) return
    setChosen((l) => [...l, r])
  }
  const shown = ORG.filter((r) => !chosen.some((c) => c.slug === r.slug) && r.name.includes(query.trim().toLowerCase()))

  return (
    <div className="dark fixed inset-0 overflow-hidden bg-[#050505] text-foreground">
      {/* The way out, quiet. */}
      <Button variant="ghost" size="icon" className="absolute top-3 left-3 z-10 size-7 text-muted-foreground">
        <X className="size-4" />
      </Button>

      <div className="grid h-full grid-cols-[minmax(0,1fr)_minmax(0,600px)_minmax(0,1fr)]">
        <div />

        {/* The middle: what you fill in, and the line to talk. */}
        <main className="flex min-h-0 flex-col justify-center gap-4 py-24">
          {/* The step's question, at the head of the column. */}
          <div className="mb-4 flex flex-col gap-2">
            <h1 className="text-[28px] leading-[34px] font-semibold">Où est le code du projet ?</h1>
            <p className="text-lecture text-muted-foreground">Choisis son dossier sur ton Mac, ou ses dossiers s’il a plusieurs dépôts. Rien encore ? On le crée.</p>
          </div>
          {chosen.length > 0 && (
            <div className="flex flex-col divide-y rounded-lg border">
              {chosen.map((r, i) => (
                <div key={r.slug} className="group/row anim-arrive flex h-14 items-center gap-3 px-3">
                  <Folder className="size-4 shrink-0 text-muted-foreground" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-2 text-ui font-medium">
                      {r.name}
                      {i === 0 ? <Badge>Principal</Badge> : <Badge variant="outline" className="text-muted-foreground">Secondaire</Badge>}
                    </span>
                    <span className="truncate font-mono text-note text-muted-foreground">{r.local}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {r.stacks.map((s) => (
                      <StackLogo key={s} stack={s} size={14} />
                    ))}
                  </span>
                  {i > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-note text-muted-foreground opacity-0 group-hover/row:opacity-100"
                      onClick={() => setChosen((l) => [r, ...l.filter((x) => x.slug !== r.slug)])}
                    >
                      Rendre principal
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={() => setChosen((l) => l.filter((x) => x.slug !== r.slug))}>
                    <X className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
          {chosen.length > 1 && (
            <p className="-mt-1 px-1 text-note text-muted-foreground">
              Le principal porte la fondation (<span className="font-mono">.jarvis/</span>) et les sessions partent de lui ; elles voient aussi les secondaires, qui gardent leurs propres règles.
            </p>
          )}

          {/* The repositories found on this Mac: Jarvis works local first. */}
          <div className="flex flex-col rounded-lg border">
            <div className="flex h-10 items-center gap-2 border-b px-3">
              <Search className="size-3.5 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Chercher sur ton Mac"
                className="min-w-0 flex-1 bg-transparent text-ui outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div className="flex max-h-[232px] flex-col overflow-y-auto py-1">
              {shown.slice(0, chosen.length ? 3 : 6).map((r) => (
                <button key={r.slug} type="button" onClick={() => add(r)} className="group flex h-8 items-center gap-2.5 px-3 text-left text-ui hover:bg-accent/50">
                  <Folder className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="shrink-0">{r.name}</span>
                  <span className="min-w-0 flex-1 truncate font-mono text-note text-muted-foreground">{r.local.replace(/\/[^/]+$/, '/')}</span>
                  <span className="font-mono text-note text-muted-foreground">{r.pushed}</span>
                  <Plus className="size-3.5 text-muted-foreground opacity-0 group-hover:opacity-100" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui text-muted-foreground">
              <Folder className="size-3.5" />
              Un autre dossier…
            </Button>
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui text-muted-foreground">
              <Plus className="size-3.5" />
              Un dossier neuf
            </Button>
          </div>

          {/* Or say it: Jarvis finds them. */}
          <div className="mt-2 flex items-center gap-2 rounded-lg border bg-surface-travail px-3">
            <input placeholder="Ou dis-le : « appwin, avec son infra »" className="h-11 min-w-0 flex-1 bg-transparent text-lecture outline-none placeholder:text-muted-foreground" />
            <Button size="icon" variant="ghost" className="size-7 text-muted-foreground">
              <ArrowUp className="size-4" />
            </Button>
          </div>

          <div className="flex justify-end">
            <Button size="sm" className="h-8 gap-1 text-ui" disabled={chosen.length === 0}>
              Continuer <Shortcut keys="⌘↵" />
            </Button>
          </div>
        </main>

      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Theme>
      <Mockup />
    </Theme>
  </StrictMode>,
)
